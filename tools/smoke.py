"""npm run smoke: the built app in headless Chrome. Runs spec 9.2 and 9.3 over many seeds with the real fonts,
taps the controls at both phone sizes, and checks exports. Any failure prints the spec that caused it."""
import base64, io, json, os, sys, time
from PIL import Image
from common import ROOT, SMALL, browser, copies, done, few, few_of, few_step, mine, open_app, over, served
from finishcases import FINISHES, r7_cases, r19_specs
import appcheck, exportcheck, fontcheck, jpcheck, keptpixels, renderers, tilescheck

# The seed count: the first argument, else 200, or 20 in the row gate (GATE_TIER=small, tools/common.py). A check that
# asserts a share over many seeds (a percentage, a coverage of 300 shuffles) runs only with SMALL off: its ceiling was
# measured at the full count. Every rule that must hold on each design is checked at both tiers.
N = int(sys.argv[1]) if len(sys.argv) > 1 else few(200, 20)
# the first text layer list of a run over lists (layerMix, src/engine/proof.ts): 0 to 47 are one level throughout, so the
# short run of the row gate starts at 44, at the last level alone and then the mixed lists
LISTS = 44 if SMALL else 0
STYLES = ['swiss', 'pomo', 'brutal', 'vapor']
# styles whose row enforces the variety tests of spec 8.0 (R5: Swiss, R6: Postmodern, R8: Brutalist, R9: Vaporwave)
ENFORCED = ['swiss', 'pomo', 'brutal', 'vapor']
FORMATS = ['1:1', '3:4', '9:16', 'A']
SIZES = {'1:1': (1080, 1080), '3:4': (1080, 1440), '9:16': (1080, 1920), 'A': (1080, 1527)}
fails = []
# R25: the run in parts, for a machine that cannot hold one 90-minute run. RSTR_SMOKE_PARTS names the parts to run,
# comma-separated: e1 (9.2 unpinned, picked, palettes, text layers, transforms), e2 (graphic ends, knock-outs, ghost,
# copier, fallback, 9.3, marks), e3 (finishes and Glitch against R7), e4 (export times, 9.2.6, variety, full width,
# weights, Advanced), e5 (photo), library (R29: the Kept fixture's pixels and the own-palette picks, 9.2 with library palettes,
# the Colour tab's switch and filter), moods (R30: 9.2 and 9.3 for every mood and energy, and the Mood and Colour tabs),
# logo (R31: 9.2 with a test SVG and PNG over 300 seeds per style and format, the cleaned SVG, One colour and By colour
# on pixels, 3:1 on pixels or a plate, the A3 edge, determinism, the Logo page and Simple),
# tiles (R38: Tiles' 9.2 and tile rules over N seeds per format and mode, with a photo, picked, per palette, with marks;
# eight layers of every level under its flag ceiling; 9.3; the photo on pixels; variety; the Modules, layout and Focus
# controls in the app), japanese (R32: Japanese titles across and vertical, the line rule, no Japanese file requested
# by a design with none), track (R20: the title's tracking at each end of its range in Brutalist Heavy, Postmodern ice
# cream, Vaporwave and Bauhaus Dessau, 9.2 over N seeds per format with every pairing's real fonts), bauhaus (R33: Bauhaus' 9.2 per format,
# mode and dialect, with the photo in each treatment, picked, per palette, per pairing with its real fonts, marks, a logo;
# variety; 9.3; the mood shares; the tile, Dialect and three controls in the app), export (every size and type, the paths, the failures, the full-size photo), strips (B4, out of
# export: a strip against the whole canvas, marks and finishes at the export size), fonts, bench, app. Unset: every part, as before; a part runs exactly as it
# does in the whole run, nothing in it changed. A pass needs every part to pass on the same commit.
PARTS = [x for x in os.environ.get('RSTR_SMOKE_PARTS', '').split(',') if x]
def part_on(part):
    return not PARTS or part in PARTS


# These parts have sections that need nothing of one another (tools/common.py), so a run of one of them alone goes over the cores.
# The others run on one page, as the whole run does: e4, bench and fonts measure times or the memory, e5 picks its cases by a running
# count, and the rest are short.
WIDE = {'app', 'e1', 'e2', 'e3', 'export', 'logo', 'strips', 'tiles'}
CORES = min(4, os.cpu_count() or 1)
if __name__ == '__main__' and PARTS and set(PARTS) <= WIDE and CORES > 1 and not os.environ.get('RSTR_SMOKE_CLAIMS'):
    wrong = copies(CORES, [os.path.abspath(__file__), *sys.argv[1:]])
    for w in wrong:
        print('FAIL', w)
    print(f'smoke: FAILED, {len(wrong)} problems' if wrong else f'smoke: passed (parts {",".join(PARTS)} only)')
    sys.exit(1 if wrong else 0)
# Fallbacks allowed when a layout or motif is picked, at N = 200 (review R2 S1). Until R9 a picked Vaporwave sky
# title could not always fit (196 at 1:1, 6 at 3:4 and 9:16); R9 keeps it above the sun, so none now. The runs
# draw seeds 0..N-1, so for N <= 200 these counts are a ceiling; above, scaled.
# Unpicked and per-palette runs allow none: a fallback there means a palette or form cut every candidate.
PICKED_FALLBACKS = {}
# Row R19 (spec 9.4): the R7 build's mean change against Clean over the 100 seeds per style of finishcases.r19_specs
# (commit e41f8ef measured on 27 Nov 2026 by tools/finishbase.py; per seed in tests/fixtures/finish-r7.json): Grain
# and Grunge over the page, VHS outside the held text. The thresholds: Grain at least 9 (and 7 on every seed),
# Grunge 14 with 6% of the middle past 24 levels, VHS 1.8 times R7; any figure under 1.5 times R7's is raised to it.
R7_BASE = {'swiss': {'grain': 6.42, 'grunge': 9.62, 'vhs': 9.05}, 'pomo': {'grain': 6.15, 'grunge': 8.87, 'vhs': 9.47},
           'brutal': {'grain': 6.05, 'grunge': 9.05, 'vhs': 9.36}, 'vapor': {'grain': 6.53, 'grunge': 9.26, 'vhs': 10.96}}
R19_MIN = {'grain': 9, 'grain_each': 7, 'grunge': 14, 'grunge_mid': 0.06, 'vhs': 1.8}
# The R7 build's 9:16 export times and one 3:4 Grunge render under a 4x CPU throttle, on the machine R19 was built on,
# are the fixture's `bench` (median of three, ms; tools/finishbase.py --bench, review R19 S2). The build was timed twice
# (`benchRuns`); the second run is the one compared with. R7's own record of the throttled render: 1.24 s.
# Review R19 E1: the guard's limit (under 5% of text items put back) is tested per style and per finish. Until R20
# Vaporwave under Grain and Grunge was held to measured ceilings (16 and 20 of 286: its chrome title's cells read 3.00
# to 3.40 on Clean); R20 runs the title's outline inside the contours too under those finishes (spec 8.4, 9.4), and
# every style and finish is held to 5%.
# R20 (Carried R20 (from R23), R20 (from R26) item 1): the export times are held to EXPORT_WARN_X times the R7 build's
# figures (R19 set 2x). Those figures were timed on another machine (the fixture's `bench`); the same build timed here
# five times a case, back to back, on 17 Dec 2026 (2 cores) gave 1.57 to 2.13 x for clean Swiss Zurich (whose 41 to 56
# ms are 26 to 38 ms of JPEG encoding, the browser's own step: convertToBlob at quality 0.92, nothing of the engine's)
# and 2.38 and 2.80 x for Grunge Brutalist Heavy (its Grunge effect 329 and 379 ms; the quiet mask round the type 56
# ms of it), with no code changed between the runs. Past 2x is the machine, not the engine; over 3x still prints WARN.
# 3x also hides a real slowdown of up to 50% on those cases; the close of R20 says so in the changelog (review R20 S2).
EXPORT_WARN_X = 3
# Review R20 E1: the least share of the chrome title's fill (each title, and each cell its inner outline is drawn in) that
# Grain and Grunge's inner outline must leave as Clean drew it: finish.ts INNER_KEEP
CHROME_KEEP = 0.6
# Review R20 S1: the 4x-throttle 3:4 Grunge render was not timed again in R20, so its WARN stays at R19's 2x
# (it read 2.02x in bundle 14 and 2.16x in the R20 review's run, over the line: the WARN prints).
THROTTLE_WARN_X = 2
# Review bundle 6 M3: the most of a style's layers the layer run may flag with real fonts, per format (spec 8.6).
# review R27 S6: the most any one layout of Raw or Neo may take of that dialect's 300 shuffles (each draws one in three)
DIALECT_LAYOUT_BAR = 0.45
FLAG_CEILING = {'swiss': 0.09, 'pomo': 0.09, 'brutal': 0.12, 'vapor': 0.11}
# review R30 M6: fallbacks of a mood design that its twin with no mood (its palette, layout and transform pinned) falls
# back on too, per mood and photo case; the real-font figure measured at R30 was 0 of 600 designs each
MOODS_INHERITED_MAX = 0
# R31: seeds per style and format of the logo's 9.2 run (spec 9.4: 300), the designs per style of its pixel reads, the
# most designs of a run that may find no room for the logo (it is then not drawn and the Scene says so), and the share of
# a logo's opaque pixels that may read under 3:1 with no plate (edges of graphics behind it, blended by antialiasing)
LOGO_N = int(os.environ.get('RSTR_LOGO_N', few(300, 20)))
LOGO_PX = few(6, 2)
# no room: measured with real fonts on 13 Dec 2026 at 16 of 600 Brutalist 3:4 designs (2.7%: wall, repeat and
# table-first, whose type fills the page by design), none in the other styles; the ceiling is 3% per style and format
LOGO_NONE_MAX = 0.03
LOGO_LOW_SHARE = 0.01
# R38 (spec 8.12): the most of Tiles' layers the eight-layer run may flag with the real fonts, per format, and the least
# text size. Measured with the real fonts on 14 Dec 2026: 0, 0, 2 and 0 of 1200 layers flagged in 1:1, 3:4, 9:16 and A
# (0.2% at most); the ceiling is that plus a margin, so it cannot grow unseen.
TILES_FLAG_CEILING = 0.02
# R33 (spec 9.3): how often the type seed may move the photo and the logo in Bauhaus with the real fonts, as
# PHOTO_TYPE_MOVES and LOGO_TYPE_MOVES bound it on the stub (tests/proof.test.ts, tests/logofix.test.ts): measured at
# N = 200 on 22 Dec 2026 (review R33 S1), 0 and 26 of 400 (the logo keeps off the set text, whose quads the pairing
# changes, spec 8.10); the runs draw the same designs each time, so growth shows
BAUHAUS_TYPE_MOVES = {'photo': 0, 'logo': 26}
# R34 (spec 9.3): the same for De Stijl; its photo and its logo have a field of their own, whatever the pairing. And the most
# layers flagged where a design has eight of one level (spec 8.6), measured with the real fonts: 0 of 4800 on 25 Dec 2026
DESTIJL_TYPE_MOVES = {'photo': 0, 'logo': 0}
DESTIJL_FLAGGED = 0.01
# R35, the same for Constructivist: the moves of the photo and of the logo, and the flagged share of eight layers of one level in one format:
# measured with the real fonts over 150 designs a format 23.1% at 1:1 and 6 to 8% in the others (27 Dec 2026); the 18 designs of the small run vary more
CONSTRUCTIVIST_TYPE_MOVES = {'photo': 0, 'logo': 0}
CONSTRUCTIVIST_FLAGGED = 0.3
# R36, the same for Art Deco: measured with the real fonts over 150 designs a format 16.9% at 1:1 and 4 to 6% in the others (27 Dec 2026)
ARTDECO_TYPE_MOVES = {'photo': 0, 'logo': 0}
ARTDECO_FLAGGED = 0.22
# R37, the same for Punk / Zine: measured with the real fonts over 150 designs a format 28.4% at 1:1, where eight headlines or eight texts of
# three lines have no room, and 9% at 3:4 (28 Dec 2026)
PUNK_TYPE_MOVES = {'photo': 0, 'logo': 0}
PUNK_FLAGGED = 0.33
# R36 (spec 8.16): the share of pixels of a design's left half that are its right half reflected, the least over n designs; and
# over the first few that have a graphic on the axis, the share with the mirror taken out of the Scene (what a broken mirror gives)
MIRROR_JS = """([format, n]) => { let least = 1, plain = 1, spec = null;
  const alike = (sc) => { const c = document.createElement('canvas'); c.width = sc.w; c.height = sc.h; const x = c.getContext('2d', { willReadFrequently: true }); window.__rstr.paintScene(x, sc);
    const d = x.getImageData(0, 0, sc.w, sc.h).data, W = sc.w; let ok = 0, all = 0;
    for (let y = 0; y < sc.h; y += 2) for (let q = 0; q < W / 2; q++) { const a = (y * W + q) * 4, b = (y * W + W - 1 - q) * 4; all++; if (Math.abs(d[a] - d[b]) <= 8 && Math.abs(d[a + 1] - d[b + 1]) <= 8 && Math.abs(d[a + 2] - d[b + 2]) <= 8) ok++; } return ok / all; };
  for (let i = 0; i < n; i++) { const s = window.__rstr.spec(); s.style = 'artdeco'; s.format = format; s.mode = i % 2 ? 'dark' : 'light'; s.finish = 'clean'; s.marks = 'off'; s.photo = null; s.logo = undefined; s.pick = { ...s.pick, mood: null, palette: null, layout: null, motif: null, elements: null, pairing: null, dialect: null }; s.params = { 'draw.layout': 2, 'draw.paper': 2 };
    s.seeds = { layout: 900 + i * 7919, colour: 5 + i * 104729, graphic: 7 + i * 1299709, type: 9 + i }; s.text = s.text.map((l) => ({ ...l, on: false }));
    const sc = window.__rstr.scene(s), v = alike(sc); if (v < least) { least = v; spec = s; }
    if (i < 12) plain = Math.min(plain, alike({ ...sc, items: sc.items.map((g) => (g.kind === 'graphic' ? { ...g, mirror: undefined, flip: undefined } : g)) })); }
  return { n, least, plain, spec }; }"""
# The treatments a photo can be given by hand (spec 8.9, 8.12): the smoke run draws Tiles in each (review R38 S5)
TREATMENTS = ['colour', 'mono', 'duotone', 'halftone', 'threshold', 'posterise', 'dither', 'tile']


def fail(msg, spec=None):
    fails.append(msg)
    print('FAIL', msg)
    if spec is not None:
        print('  spec:', json.dumps(spec, ensure_ascii=False))


def variety_ok(v):
    """The variety tests of spec 8.0. In the row gate the run is 60 shuffles, which shows a repeat; the coverage of every
    layout, graphic, palette and pairing and the top layout's share are read over 300, at the full tier only."""
    return v['pass']['sixty'] if SMALL else all(v['pass'].values())


def fallback_check(label, r, ceiling):
    if r['fallbacks'] > ceiling:
        fail(f'{label}: {r["fallbacks"]} fallbacks, at most {ceiling} expected')
        for spec in r['fallbackSpecs'][:3]:
            print('  fell back:', json.dumps(spec, ensure_ascii=False))


fontcheck.require_bundle('smoke')
with served() as url, browser() as b:
    pg, errors = open_app(b, url)
    t0 = time.time()
    # R21: every pairing's real fonts, from the bundle tools/fetch_fonts.py wrote, before the first check
    bundled = fontcheck.preload(pg, fail)
    # the finish fixture, read here so each part of the run below can be run alone (RSTR_SMOKE_PARTS)
    base7 = json.load(open(os.path.join(ROOT, 'tests', 'fixtures', 'finish-r7.json')))
    R7_BENCH = base7['bench']
    if part_on('e1'):
        # 9.2, rules 1 to 5, over N seed sets per style x format x mode, each with every text variant
        for style in STYLES:
            for fmt in FORMATS:
                if not mine(f'9.2 {style} {fmt}'):
                    continue
                r = pg.evaluate('(o) => window.__rstr.proof.invariants(o)', {'styles': [style], 'formats': [fmt], 'n': N})
                print(f'9.2 {style:6} {fmt:4}  {r["count"]} designs, {r["fallbacks"]} fallbacks, {len(r["failures"])} failing')
                fallback_check(f'9.2 {style} {fmt}', r, 0)
                for f in r['failures'][:5]:
                    fail(f'9.2 {style} {fmt}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
        # 9.2 with every value of pick.layout and pick.motif: a picked spec is tested like a seeded one
        for style in STYLES:
            for fmt in FORMATS:
                if not mine(f'9.2 picked {style} {fmt}'):
                    continue
                r = pg.evaluate('(o) => window.__rstr.proof.invariants(o)', {'styles': [style], 'formats': [fmt], 'n': few(N, 3), 'picks': 'each', 'variants': 'cycle'})
                print(f'9.2 {style:6} {fmt:4}  picked: {r["count"]} designs, {r["fallbacks"]} fallbacks, {len(r["failures"])} failing')
                rec = PICKED_FALLBACKS.get((style, fmt), 0)
                fallback_check(f'9.2 picked {style} {fmt}', r, rec if N <= 200 else -(-rec * N // 200))
                for f in r['failures'][:5]:
                    fail(f'9.2 picked {style} {fmt}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
        # 9.2 with every palette picked, in light and dark (row R2)
        for style in STYLES:
            for fmt in FORMATS:
                if not mine(f'9.2 palettes {style} {fmt}'):
                    continue
                r = pg.evaluate('(o) => window.__rstr.proof.invariants(o)', {'styles': [style], 'formats': [fmt], 'n': few(max(18, N // 8), 2), 'palettes': True, 'variants': 'cycle'})
                print(f'9.2 {style:6} {fmt:4}  each palette, light and dark: {r["count"]} designs, {r["fallbacks"]} fallbacks, {len(r["failures"])} failing')
                fallback_check(f'9.2 palette {style} {fmt}', r, 0)
                for f in r['failures'][:5]:
                    fail(f'9.2 palette {style} {fmt}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
        # 9.2 over text layers with the real fonts (spec 8.6, R17): 1 to 8 layers in every mix of levels, N lists per
        # style and format (review R17 E2: every count in both modes in each 16), every layer drawn or flagged, never
        # dropped; fallbacks reported (a list whose slots fit no candidate draws the style's own fallback, flags listed)
        t1 = time.time()
        for style in STYLES:
            for fmt in FORMATS:
                if not mine(f'9.2 layers {style} {fmt}'):
                    continue
                r = pg.evaluate('(o) => window.__rstr.proof.layers(o)', {'styles': [style], 'formats': [fmt], 'n': N, 'start': LISTS})
                print(f'9.2 {style:6} {fmt:4}  layers: {r["count"]} designs, {r["layers"]} layers, {r["flagged"]} flagged, {r["fallbacks"]} fallbacks ({len(r["layerFallbacks"])} from the layers), {len(r["failures"])} failing, {len(r["drawnOrFlagged"])} neither drawn nor flagged')
                for f in r['failures'][:5]:
                    fail(f'9.2 layers {style} {fmt}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
                for d in r['drawnOrFlagged'][:5]:
                    fail(f'9.2 layers {style} {fmt}: a layer neither drawn nor flagged: {d}')
                # Carried R12 (from R17): no list falls back where its slots alone would not
                for d in r['layerFallbacks'][:5]:
                    fail(f'9.2 layers {style} {fmt}: a fallback the layers caused: {d}')
                # review bundle 6 M3: a ceiling on the flagged share with real fonts, per style (bundle 6 measured at most
                # Swiss 7.3%, Postmodern 7.0%, Brutalist 10.6%, Vaporwave 9.3% of layers; each ceiling about 1.5 points over)
                if not SMALL and r['layers'] and r['flagged'] / r['layers'] > FLAG_CEILING[style]:
                    fail(f'9.2 layers {style} {fmt}: {r["flagged"]} of {r["layers"]} layers flagged ({100 * r["flagged"] / r["layers"]:.1f}%), over the real-font ceiling of {100 * FLAG_CEILING[style]:.0f}%')
        # R25: the layer lists in each Swiss dialect alone, the flagged share under Swiss's ceiling (spec 8.1, 8.6)
        for d in ['zurich', 'basel', 'programme', 'now']:
            for fmt in FORMATS:
                if not mine(f'9.2 layers swiss {d} {fmt}'):
                    continue
                r = pg.evaluate('(o) => window.__rstr.proof.layers(o)', {'styles': ['swiss'], 'formats': [fmt], 'n': N, 'start': LISTS, 'dialect': d})
                print(f'9.2 swiss {d:9} {fmt:4}  layers: {r["count"]} designs, {r["layers"]} layers, {r["flagged"]} flagged, {r["fallbacks"]} fallbacks ({len(r["layerFallbacks"])} from the layers), {len(r["failures"])} failing, {len(r["drawnOrFlagged"])} neither drawn nor flagged')
                for f in r['failures'][:5]:
                    fail(f'9.2 layers swiss {d} {fmt}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
                for x in r['drawnOrFlagged'][:5]:
                    fail(f'9.2 layers swiss {d} {fmt}: a layer neither drawn nor flagged: {x}')
                for x in r['layerFallbacks'][:5]:
                    fail(f'9.2 layers swiss {d} {fmt}: a fallback the layers caused: {x}')
                if not SMALL and r['layers'] and r['flagged'] / r['layers'] > FLAG_CEILING['swiss']:
                    fail(f'9.2 layers swiss {d} {fmt}: {r["flagged"]} of {r["layers"]} layers flagged ({100 * r["flagged"] / r["layers"]:.1f}%), over Swiss\'s real-font ceiling of {100 * FLAG_CEILING["swiss"]:.0f}%')
        # review R27 S2: Neo titles on four lines with the real fonts (spec 8.3: four only in the widest faces), counted
        for fmt in FORMATS:
            if not mine(f'neo title lines {fmt}'):
                continue
            r = pg.evaluate('(o) => window.__rstr.proof.neoLines(o)', {'formats': [fmt], 'n': few(max(8, N // 25), 1), 'variants': 'cycle', 'pairings': True})
            print(f'neo title lines {fmt:4}: {r["count"]} designs, {r["titled"]} titled, {r["four"]} on four lines ({100 * r["four"] / max(1, r["titled"]):.1f}%) {r["pairings"]}')
        # R27: the layer lists in each Brutalist dialect alone, the flagged share under Brutalist's ceiling (spec 8.3, 8.6)
        for d in ['heavy', 'raw', 'neo']:
            for fmt in FORMATS:
                if not mine(f'9.2 layers brutal {d} {fmt}'):
                    continue
                r = pg.evaluate('(o) => window.__rstr.proof.layers(o)', {'styles': ['brutal'], 'formats': [fmt], 'n': N, 'start': LISTS, 'dialect': d})
                print(f'9.2 brutal {d:9} {fmt:4}  layers: {r["count"]} designs, {r["layers"]} layers, {r["flagged"]} flagged, {r["fallbacks"]} fallbacks ({len(r["layerFallbacks"])} from the layers), {len(r["failures"])} failing, {len(r["drawnOrFlagged"])} neither drawn nor flagged')
                for f in r['failures'][:5]:
                    fail(f'9.2 layers brutal {d} {fmt}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
                for x in r['drawnOrFlagged'][:5]:
                    fail(f'9.2 layers brutal {d} {fmt}: a layer neither drawn nor flagged: {x}')
                for x in r['layerFallbacks'][:5]:
                    fail(f'9.2 layers brutal {d} {fmt}: a fallback the layers caused: {x}')
                if not SMALL and r['layers'] and r['flagged'] / r['layers'] > FLAG_CEILING['brutal']:
                    fail(f'9.2 layers brutal {d} {fmt}: {r["flagged"]} of {r["layers"]} layers flagged ({100 * r["flagged"] / r["layers"]:.1f}%), over Brutalist\'s real-font ceiling of {100 * FLAG_CEILING["brutal"]:.0f}%')
        # review R17 S6: the layer lists also through marks light and full (no mark on a text item, labels from the spec),
        # with a photo (9.2 and the "It shows" run inside it), and below through the finishes and the copier pass
        LN = few(max(25, N // 8), 4)
        for style in STYLES:
            for fmt in FORMATS:
                for label, o in [('marks light', {'marks': 'light'}), ('marks full', {'marks': 'full'}), ('photo', {'photo': {'id': 'test-portrait', 'treatment': None, 'place': None}})]:
                    if not mine(f'9.2 layers {label} {style} {fmt}'):
                        continue
                    if label == 'photo':
                        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-portrait', 3000, 4000, 7])
                    r = pg.evaluate('(o) => window.__rstr.proof.invariants(o)', {'styles': [style], 'formats': [fmt], 'n': LN, 'start': 400, 'variants': 'cycle', 'layers': True, **o})
                    print(f'9.2 {style:6} {fmt:4}  layers, {label}: {r["count"]} designs, {r["fallbacks"]} fallbacks, {len(r["failures"])} failing')
                    for f in r['failures'][:5]:
                        fail(f'9.2 layers {label} {style} {fmt}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
        print(f'layers: {time.time() - t1:.0f} s')
        # 9.2 with each transform forced on Swiss (spec 8.0): a tilted or turned page keeps every text item legal
        for fmt in FORMATS:
            for tr in ['tilt', 'quarter']:
                if not mine(f'9.2 swiss {fmt} {tr}'):
                    continue
                r = pg.evaluate('(o) => window.__rstr.proof.invariants(o)', {'styles': ['swiss'], 'formats': [fmt], 'n': few(max(20, N // 4), 7), 'variants': 'cycle', 'params': {'layout.transform': tr}})
                print(f'9.2 swiss  {fmt:4}  {tr} forced: {r["count"]} designs, {r["fallbacks"]} fallbacks, {len(r["failures"])} failing')
                fallback_check(f'9.2 swiss {fmt} {tr}', r, 0)
                for f in r['failures'][:5]:
                    fail(f'9.2 swiss {fmt} {tr}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
    if part_on('e2'):
        # R26 (spec 8.3): the cropped title with the real fonts, N seeds per format through its waiver of rule 1 (the
        # limits, one side, 9:16 at a side only), at least 60% of every glyph on the canvas, rules 2 to 5, no fallback
        t2 = time.time()
        for fmt in FORMATS:
            if not mine(f'cropped {fmt}'):
                continue
            r = pg.evaluate('(o) => window.__rstr.proof.cropped(o)', {'n': N, 'formats': [fmt], 'variants': 'cycle'})
            print(f'cropped brutal {fmt:4}: {r["count"]} designs, {r["titled"]} with a title, {r["cropped"]} cropped {r["sides"]}, {r["glyphs"]} glyphs, {len(r["lowGlyph"])} under 60%, {r["fallbacks"]} fallbacks, {len(r["failures"])} failing')
            if r['fallbacks']:
                fail(f'cropped brutal {fmt}: {r["fallbacks"]} fallbacks')
            for f in r['failures'][:5]:
                fail(f'cropped brutal {fmt}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
            for x in r['lowGlyph'][:5]:
                fail(f'cropped brutal {fmt}: {x["line"]} keeps {100 * x["share"]:.0f}% of its width on the canvas', x['spec'])
            if fmt == '9:16' and any(k in r['sides'] for k in ('top', 'bottom')):
                fail(f'cropped brutal 9:16: cropped at the top or bottom {r["sides"]}')
        if mine('outlined lines'):
            # R26 (spec 8.3): an outlined line reaches 3:1 as drawn, read on pixels: every pixel its stroke covers against the
            # same pixel painted without it; the 10th percentile of every line at 3:1 or more, and (review R26 S4) no more
            # than LOW_SHARE of a line's covered pixels under 3:1. Review R26 E2: an outlined line or repeat paints nothing
            # more than SPILL_TOL px outside its box. With a photo too, one in four designs per format (review R26 S4).
            LOW_SHARE = 0.01
            no = nl = npx = nlow = nspill = nphoto = 0
            worst = 99
            pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-portrait', 3000, 4000, 7])
            for fmt in FORMATS:
                for i in range(few(max(8, N // 10), 4)):
                    photo = i % 4 == 3
                    spec = pg.evaluate('([f, i, ph]) => { const x = window.__rstr.spec(); x.style = "brutal"; x.format = f; x.mode = i % 2 ? "dark" : "light"; x.seeds = {layout: 2600 + i * 7919, colour: 2610 + i * 104729, graphic: 2620 + i, type: 2630 + i * 31}; x.params = {"type.fill": "outline"}; x.pick.dialect = "heavy"; x.pick.layout = ["wall", "repeat", "cells", null][i % 4]; if (ph) x.photo = {id: "test-portrait", treatment: null, place: null}; return x; }', [fmt, i, photo])
                    r = pg.evaluate('(s) => window.__rstr.outline(s)', spec)
                    nspill += r['spill']
                    for p in r['parts']:
                        if p['spill']:
                            fail(f'outline brutal {fmt}: {p["part"]} paints {p["spill"]} px more than 1.5 px outside its box', spec)
                    if not r['items']:
                        continue
                    no += 1
                    nl += r['items']
                    npx += r['px']
                    nlow += r['low']
                    nphoto += 1 if photo else 0
                    worst = min(worst, r['worst'])
                    for p in r['parts']:
                        if p['p10'] < 3:
                            fail(f'outline brutal {fmt}: {p["part"]} reads {p["p10"]:.2f}:1 at its 10th percentile on pixels, under 3:1', spec)
                        if p['px'] and p['low'] / p['px'] > LOW_SHARE:
                            fail(f'outline brutal {fmt}: {p["part"]} has {p["low"]} of {p["px"]} covered pixels under 3:1, over {100 * LOW_SHARE:.0f}%', spec)
            print(f'outlined lines on pixels: {nl} lines in {no} designs ({nphoto} with a photo), lowest 10th percentile {worst:.2f}:1, {nlow} of {npx} covered pixels under 3:1, {nspill} px outside a box ({time.time() - t2:.0f} s with the cropped run)')
            # the floors that show the run tested something: counted at the full tier; at small, more than none
            if nphoto < few(4, 1):
                fail(f'outline brutal: only {nphoto} designs with a photo drew an outlined line')
            if no < few(8, 1):
                fail(f'outline brutal: only {no} designs drew an outlined line')
        # 9.2 with every graphic parameter at both ends of its range (row R13), every text variant, no fallback; and
        # at the pixel level (review R13 S2): inside every text item's mask, a graphic shows only where the Scene
        # puts one behind it, and only in colours it declared. Each end is also painted once at 9:16 for time.
        nends = ndone = npix = 0
        for style in STYLES:
            for g in pg.evaluate('(s) => window.__rstr.proof.graphics(s)', style):
                for k, R in g['params'].items():
                    for v in [R['min'], R['max']]:
                        nends += 1
                        if not mine(f'end {style} {g["name"]} {k} {v}'):
                            continue
                        ndone += 1
                        o = {'styles': [style], 'n': 2, 'start': 60, 'params': {f'g.{g["name"]}.{k}': v, 'graphics.cut': 2}, 'pick': g['pick']}
                        if SMALL:   # one design in each mode: the next format, and a title of one, three or eight words, for the next end
                            o |= {'n': 1, 'start': 63 + nends % 3, 'variants': 'cycle', 'formats': few_of(FORMATS, nends)}
                        r = pg.evaluate('(o) => window.__rstr.proof.invariants(o)', o)
                        if r['fallbacks']:
                            fail(f'9.2 {style} {g["name"]}.{k}={v}: {r["fallbacks"]} of {r["count"]} fell back', r['fallbackSpecs'][0])
                        for f in r['failures'][:3]:
                            fail(f'9.2 {style} {g["name"]}.{k}={v}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
                        for fmt in few_of(FORMATS, nends):
                            for i in range(few(2, 1)):
                                spec = pg.evaluate('([s, f, i, o]) => { const x = window.__rstr.spec(); x.style = s; x.format = f; x.mode = i ? "dark" : "light"; x.params = o.params; x.pick = { ...x.pick, ...o.pick }; x.seeds = {layout: 61 + i, colour: 62 + i, graphic: 63 + i, type: 64 + i}; return x; }', [style, fmt, i, o])
                                t1 = time.time()
                                px = pg.evaluate('(s) => window.__rstr.graphicLeak(s)', spec)
                                took = time.time() - t1
                                npix += 1

                                def again(s=spec):
                                    t = time.time()
                                    pg.evaluate('(s) => window.__rstr.graphicLeak(s)', s)
                                    return time.time() - t
                                if px['leaks'] or px['stray']:
                                    fail(f'pixels {style} {fmt} {g["name"]}.{k}={v}: {px["leaks"]} graphic pixels inside text where the Scene has none, {px["stray"]} of an undeclared colour', spec)
                                if fmt == '9:16' and i == 0 and over(took, 6, again):
                                    fail(f'paint {style} {g["name"]}.{k}={v}: {took:.1f} s for two 9:16 renders', spec)
        print(f'graphic parameter ends: {ndone} of {nends} ends, each checked for 9.2 over 2 seed sets x 3 formats x 2 modes x every text variant, no fallback; {npix} pixel checks (graphics inside text masks), none failed' if not fails else f'graphic parameter ends: {nends} ends, {npix} pixel checks')
        # knock-outs: stars and grid in a marker colour never show inside any text item's mask, with and without the layer
        nk = 0
        for fmt in FORMATS:
            for lay in ['title-sky', 'title-floor', 'tunnel', 'windows', None]:
                if not mine(f'knock {fmt} {lay}'):
                    continue
                for i in range(few(4, 1)):
                    spec = pg.evaluate('([f, l, i]) => { const x = window.__rstr.spec(); x.style = "vapor"; x.format = f; x.pick.layout = l; x.seeds = {layout: 500 + i, colour: 600 + i, graphic: 700 + i, type: 800 + i}; return x; }', [fmt, lay, i])
                    r = pg.evaluate('(s) => window.__rstr.knock(s)', spec)
                    for path, k in r.items():
                        nk += 1
                        if k['graphics'] == 0 or k['masked'] == 0:
                            fail(f'knock vapor {fmt} {path}: nothing to test ({k})', spec)
                        elif k['leaks']:
                            fail(f'knock vapor {fmt} {path}: {k["leaks"]} marker pixels inside text', spec)
        print(f'knock-outs: {nk} Vaporwave renders, marker never inside text checked')
        if mine('ghost'):
            # spec 8.2 (review R6 E1): the photocopy ghost shows, paper edge on: at least 2% of the hot word's ink box in
            # the spot colour outside the word's fill and halo
            ng, low = 0, []
            for fmt in FORMATS:
                for i in range(few(8, 2)):
                    spec = pg.evaluate('([f, i]) => { const x = window.__rstr.spec(); x.style = "pomo"; x.format = f; x.mode = i % 2 ? "dark" : "light"; x.pick.dialect = "photocopy"; x.seeds = {layout: 900 + i, colour: 910 + i, graphic: 920 + i, type: 930 + i}; return x; }', [fmt, i])
                    r = pg.evaluate('(s) => window.__rstr.ghostShows(s)', spec)
                    if r is None:
                        continue
                    ng += 1
                    if r['share'] < 0.02:
                        low.append(r['share'])
                        fail(f'ghost pomo {fmt}: shows on {r["share"] * 100:.1f}% of the word\'s ink box, under 2%', spec)
            print(f'photocopy ghost: {ng} designs, the ghost shows on at least 2% of its word in {ng - len(low)}')
        # 9.2 for photocopy with the paper edge off (review R6 M6): rule 4 waived for the title words only, the rest held
        for fmt in FORMATS:
            if not mine(f'paper edge off {fmt}'):
                continue
            r = pg.evaluate('(o) => window.__rstr.proof.invariants(o)', {'styles': ['pomo'], 'formats': [fmt], 'n': few(max(20, N // 4), 7), 'variants': 'cycle', 'pick': {'dialect': 'photocopy'}, 'params': {'pomo.paperEdge': False}})
            print(f'9.2 pomo   {fmt:4}  photocopy, paper edge off: {r["count"]} designs, {r["fallbacks"]} fallbacks, {len(r["failures"])} failing')
            fallback_check(f'9.2 pomo {fmt} paper edge off', r, 0)
            for f in r['failures'][:5]:
                fail(f'9.2 pomo {fmt} paper edge off: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
        # review bundle 3 M5: the copier pass keeps photocopy text legible, read on pixels (every text item since review
        # R15 S3: the caption's faintest copy, title words before). Each item's
        # fill, in cells, against its paper halo (or a boxed word's paper against its toner box), on the Clean render
        # (pass included) and on the Scene drawn without the pass: no cell at needRatio without the pass may fall under
        # it with the pass. Cells already under it without the pass fail too (review R12 M5: none was read at R12; a
        # boxed word's are named as such). N seed sets per format, light and dark, every text variant in turn (the 9.2 photocopy
        # designs at one text variant each, for time). A paper wash over the Clean render must fail it.
        t1 = time.time()
        for fmt in FORMATS:
            if not mine(f'copier {fmt}'):
                continue
            nw = ncell = nd = nbefore = nboxed = 0
            for spec in pg.evaluate('(o) => window.__rstr.specs(o)', {'styles': ['pomo'], 'formats': [fmt], 'n': few(N, 7), 'variants': 'cycle', 'pick': {'dialect': 'photocopy'}}):
                r = pg.evaluate('(s) => window.__rstr.copierProof(s)', spec)
                if r is None:
                    fail(f'copier {fmt}: no copier pass on a photocopy design', spec)
                    continue
                nd += 1
                nw += r['words']
                ncell += r['cells']
                nbefore += len(r['before'])
                if r['low']:
                    fail(f'copier {fmt}: text under its ratio after the copier pass: {r["low"][:3]}', spec)
                # Carried R12 (from bundle 3): a boxed word's paper letters on its toner box, read without the pass too
                bx = [x for x in r['before'] if x['boxed']]
                nboxed += len(bx)
                if bx:
                    fail(f'copier {fmt}: a boxed word under its ratio on its toner box (before the pass): {bx[:3]}', spec)
                # review R12 M5: every format read 0 cells under their ratio before the pass at R12, so any such cell fails
                elif r['before']:
                    fail(f'copier {fmt}: text under its ratio before the pass: {r["before"][:3]}', spec)
            print(f'copier pass {fmt:4}  {nd} photocopy designs, {nw} text items, {ncell} cells read with and without the pass; {nbefore} cells under their ratio before the pass (must be 0), {nboxed} of them a boxed word\'s' + ('' if not fails else ' (failures above)'))
            # review R17 S6: the same over text layer lists
            nw = ncell = nd = nbefore = nboxed = 0
            for spec in pg.evaluate('(o) => window.__rstr.specs(o)', {'styles': ['pomo'], 'formats': [fmt], 'n': few(max(25, N // 8), 4), 'start': 64, 'variants': 'cycle', 'layers': True, 'pick': {'dialect': 'photocopy'}}):
                r = pg.evaluate('(s) => window.__rstr.copierProof(s)', spec)
                if r is None:
                    fail(f'copier layers {fmt}: no copier pass on a photocopy design', spec)
                    continue
                nd += 1
                nw += r['words']
                ncell += r['cells']
                nbefore += len(r['before'])
                if r['low']:
                    fail(f'copier layers {fmt}: text under its ratio after the copier pass: {r["low"][:3]}', spec)
                bx = [x for x in r['before'] if x['boxed']]
                nboxed += len(bx)
                if bx:
                    fail(f'copier layers {fmt}: a boxed word under its ratio on its toner box (before the pass): {bx[:3]}', spec)
                elif r['before']:
                    fail(f'copier layers {fmt}: text under its ratio before the pass: {r["before"][:3]}', spec)
            print(f'copier pass {fmt:4}  layers: {nd} photocopy designs, {nw} text items, {ncell} cells; {nbefore} cells under their ratio before the pass (must be 0), {nboxed} of them a boxed word\'s')
        if mine('copier, the test of the test'):
            nwash = 0
            for i in range(3):
                spec = pg.evaluate('(i) => { const x = window.__rstr.spec(); x.style = "pomo"; x.format = "1:1"; x.pick.dialect = "photocopy"; x.seeds = {layout: 70 + i, colour: 71 + i, graphic: 72 + i, type: 73 + i}; return x; }', i)
                r = pg.evaluate('(s) => window.__rstr.copierProof(s, 0.85)', spec)
                nwash += bool(r and r['low'])
                if not (r and r['low']):
                    fail('copier check: a paper wash over the render did not fail it', spec)
            print(f'copier check, the test of the test: a paper wash at 0.85 fails {nwash} of 3; {time.time() - t1:.0f} s')
        # the fallback: text far too long for any candidate still draws a legal design
        long = ' '.join(['Antidisestablishmentarianism'] * 14)
        nfb = nlong = 0
        for style in STYLES:
            for fmt in FORMATS:
                if not mine(f'fallback {style} {fmt}'):
                    continue
                for i in range(few(6, 2)):
                    spec = pg.evaluate('([s, f, i, L]) => { const x = window.__rstr.spec(); x.style = s; x.format = f; x.seeds = {layout: 100 + i, colour: 200 + i, graphic: 300 + i, type: 400 + i}; const by = (lv) => x.text.find((l) => l.level === lv); by("headline").v = L; by("subhead").v = L; by("caption").v = L; by("data").v = [{k: L, v: L}, {k: "When", v: L}, {k: "X", v: "Y"}]; return x; }', [style, fmt, i, long])
                    r = pg.evaluate('(s) => window.__rstr.solve(s)', spec)
                    nlong += 1
                    nfb += r['layout'] == 'fallback'
                    f = pg.evaluate('(s) => window.__rstr.check(s)', spec)
                    if f:
                        fail(f'fallback {style} {fmt}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f[:4]), spec)
        print(f'fallback: {nlong} of {len(STYLES) * len(FORMATS) * few(6, 2)} over-long designs, {nfb} fell back, all checked')
        # 9.3: independence of the four streams, in light and dark; switching the mode moves no box either
        for style in STYLES:
            if not mine(f'9.3 {style}'):
                continue
            r = pg.evaluate('(o) => window.__rstr.proof.independence(o)', {'styles': [style], 'n': few(max(20, N // 4), 7), 'variants': 'cycle'})
            print(f'9.3 {style:6} streams, light and dark: {r["count"]} designs, {len(r["failures"])} failing; the type seed changed the pairing and moved text in {r["typeMoved"]}')
            for f in r['failures'][:5]:
                fail(f'9.3 {style}: {f["facet"]}', f['spec'])
        # only pairings whose fonts are loaded take part here; the real-font type check runs in the online font
        # checks below (it fails if the type seed moves nothing), else only the stub-measure unit test covers it
        print('9.3 type seed: only loaded pairings take part here (with the bundle in place, R21: every pairing); the per-pairing real-font type check runs with the font checks')
        # 9.3: the same spec drawn twice gives identical pixels; Postmodern once per dialect, so the copier pass (which
        # reads and writes canvas pixels) is always drawn (review R6 M7)
        for style in STYLES:
            for fmt in FORMATS:
                if not mine(f'9.3 pixels {style} {fmt}'):
                    continue
                for i, d in [(i, d) for i in range(few(4, 2)) for d in (['icecream', 'photocopy'] if style == 'pomo' else [None])]:
                    spec = pg.evaluate('([s, f, i, d]) => { const x = window.__rstr.spec(); x.style = s; x.format = f; x.mode = i % 2 ? "dark" : "light"; x.seeds = {layout: 11 + i, colour: 23 + i, graphic: 37 + i, type: 41 + i}; if (d) x.pick.dialect = d; return x; }', [style, fmt, i, d])
                    a = pg.evaluate('(s) => window.__rstr.pixels(s)', spec)
                    c = pg.evaluate('(s) => window.__rstr.pixels(s)', spec)
                    if a != c:
                        fail(f'9.3 {style} {fmt}: the same spec drew different pixels', spec)
        print('9.3 pixels: same spec, same pixels checked')
        # row R7, marks (spec 7.2): 9.2 with marks at light and full over N seed sets per style and format, light and
        # dark; no mark on a text item, no micro label beyond the spec (both folded into the invariants run)
        for level in ['light', 'full']:
            for style in STYLES:
                for fmt in FORMATS:
                    if not mine(f'marks {level} {style} {fmt}'):
                        continue
                    r = pg.evaluate('(o) => window.__rstr.proof.invariants(o)', {'styles': [style], 'formats': [fmt], 'n': N, 'variants': 'cycle', 'marks': level})
                    print(f'marks {level:5} {style:6} {fmt:4}  {r["count"]} designs, {r["fallbacks"]} fallbacks, {len(r["failures"])} failing')
                    fallback_check(f'marks {level} {style} {fmt}', r, 0)
                    for f in r['failures'][:5]:
                        fail(f'marks {level} {style} {fmt}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
        # R20 (Carried R20 (from R8)): every Brutalist design gets three free marks at light, with the real fonts, over N
        # seed sets per format, light and dark, unpinned and in Heavy (whose full-bleed accent bar took the edge strip
        # from one design in 600 before R20's third round of marks); a design with fewer is named with the marks it got.
        # Review R20 M3: at full too (the same rounds place the free marks; the containers are not counted)
        for level, pick in [(lv, p) for lv in ['light', 'full'] for p in [{}, {'dialect': 'heavy'}]]:
            for fmt in FORMATS:
                if not mine(f'free marks {level} {pick} {fmt}'):
                    continue
                r = pg.evaluate('''(o) => { const out = []; let n = 0; for (const s of window.__rstr.specs(o)) { if (n++ % 2) s.mode = 'dark';
                  const sc = window.__rstr.scene(s), k = new Set(sc.items.filter((i) => i.kind === 'graphic' && i.layer === 'mark' && !['bar', 'card', 'label'].includes(String(i.params.kind))).map((g) => g.params.mark));
                  if (k.size < 3) out.push({ spec: s, frame: sc.frame, transform: sc.transform, kinds: [...k] }); } return { n, few: out }; }''', {'styles': ['brutal'], 'formats': [fmt], 'n': N, 'variants': 'cycle', 'marks': level, 'modes': ['light'], 'pick': pick})
                print(f'marks {level:5} brutal {fmt:4} {pick.get("dialect", "unpinned"):8}  {r["n"]} designs, {len(r["few"])} with fewer than three free marks')
                for x in r['few'][:5]:
                    fail(f'marks {level} brutal {fmt}: {len(x["kinds"])} free marks ({", ".join(x["kinds"]) or "none"}) in {x["frame"]} {x["transform"]}', x['spec'])
    if part_on('track'):
        # R20 (Carried R20 (from R10), spec 10.3 Type): the title's tracking in Brutalist Heavy, Postmodern ice cream,
        # Vaporwave and Bauhaus Dessau (review R33 M7) at each end of its range passes 9.2 over N seed sets in every format with every text variant, light
        # and dark, with every pairing's real fonts (every pairing of the style drawn), and causes no fallback
        for style, pick, rng_ in [('brutal', {'dialect': 'heavy'}, 'HEAVY'), ('pomo', {'dialect': 'icecream'}, 'POMO'), ('vapor', {}, 'VAPOR'), ('bauhaus', {'dialect': 'dessau'}, 'DESSAU')]:
            R = pg.evaluate('(k) => window.__rstr.trackRanges()[k]', rng_)
            want = len(pg.evaluate('(s) => window.__rstr.fonts.pairings(s)', style))
            for v in [R['min'], R['max']]:
                for fmt in FORMATS:
                    r = pg.evaluate('(o) => window.__rstr.proof.invariants(o)', {'styles': [style], 'formats': [fmt], 'n': N, 'params': {'type.track': v}, 'pick': pick})
                    print(f'track {style:6} {v:+.2f} em {fmt:4}  {r["count"]} designs, {len(r["pairings"])} of {want} pairings, {r["fallbacks"]} fallbacks, {len(r["failures"])} failing')
                    fallback_check(f'track {style} {v} {fmt}', r, 0)
                    if not SMALL and len(r['pairings']) != want:   # a coverage of 200 seeds
                        fail(f'track {style} {v} {fmt}: {len(r["pairings"])} of {want} pairings drawn')
                    for f in r['failures'][:5]:
                        fail(f'track {style} {v} {fmt}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
    if part_on('e3'):
        # (the full tier holds a share over all of them: one section there; the row gate takes them one by one)
        if SMALL or mine('finishes on R7 seeds'):
            # row R7, finishes (spec 7.1), every style x format x finish, light and dark, Postmodern in both dialects, marks
            # on for half, and the designs review R7 found broken (E1: Glitch slid the info window from under its text;
            # E2: Grain and Grunge greyed the photocopy title words): the same spec gives the same pixels; with VHS and
            # Glitch every pixel of every text item's fill and of the ring round its ink is Clean's, and no item is taken
            # too low even before the guard (so the guard is a net, not the fix); after the guard no finish takes any cell
            # of a text item under 3:1 that Clean has at 3:1 or more, nor an item Clean reads under 3:1 lower by over 5%
            # row R19: the same seeds through all five finishes (Clean included), from tools/finishcases.py
            cases = few_step(r7_cases(pg, ['clean'] + FINISHES), 7)
            nf, nrest, worst = 0, 0, 0
            put_back = {f: [0, 0] for f in ['clean'] + FINISHES}
            for i, spec in enumerate(cases):
                if SMALL and not mine(f'finish on R7 seed {i}'):
                    continue
                fin, style, fmt = spec['finish'], spec['style'], spec['format']
                a = pg.evaluate('(s) => window.__rstr.pixels(s)', spec)
                c = pg.evaluate('(s) => window.__rstr.pixels(s)', spec)
                if a != c:
                    fail(f'finish {fin} {style} {fmt}: the same spec drew different pixels', spec)
                r = pg.evaluate('(s) => window.__rstr.finishProof(s)', spec)
                nf += 1
                nrest += r['restored']
                put_back[fin][0] += r['restored']; put_back[fin][1] += r['items']
                if fin in ['vhs', 'glitch']:
                    worst = max(worst, r['maxDelta'])
                    if r['inkDiff']:
                        fail(f'finish {fin} {style} {fmt}: {r["inkDiff"]} pixels of text fill differ from Clean ({r["byPart"]})', spec)
                    if r['ringDiff']:
                        fail(f'finish {fin} {style} {fmt}: {r["ringDiff"]} pixels of the ring round text differ from Clean', spec)
                    if r['rawLow']:
                        fail(f'finish {fin} {style} {fmt}: the effect took text too low before the guard: {r["rawLow"][:3]}', spec)
                if r['low']:
                    fail(f'finish {fin} {style} {fmt}: too low after the finish: {r["low"][:3]}', spec)
            for fin, (n, items) in put_back.items():
                if not SMALL and items and n >= 0.05 * items:
                    fail(f'finish {fin}: the guard put back {n} of {items} text items on R7\'s seeds (5% or more)')
            print('finishes, R7 seeds: the guard put back ' + ', '.join(f'{f} {n}/{i} ({100 * n / max(1, i):.1f}%)' for f, (n, i) in put_back.items()))
            print(f'finishes: {nf} designs, same pixels twice; VHS and Glitch leave every text fill pixel and every ring pixel as Clean (largest channel difference over the whole ink {worst}/255, none allowed on the fill) and take no item too low before the guard; no text taken too low (read in cells); the guard put back {nrest} items')
        # row R19 (spec 9.4): Grain, Grunge and VHS at strength 1 over 100 seeds per style against Clean on the same
        # design (finishstats.ts); thresholds R19_MIN, each the spec's figure or 1.5 times the R7 build's, whichever is
        # higher (R7_BASE, measured on commit e41f8ef: tests/fixtures/finish-r7.json). Every finish: the guard puts back
        # fewer than 5% of text items, per style. Then Glitch's pixels on R7's test seeds are the R7
        # build's, hash for hash.
        t19 = time.time()
        for style in STYLES:
            if not mine(f'R19 {style}'):
                continue
            b7 = base7['styles'][style]
            mean = lambda a: sum(a) / len(a)
            r7 = {'grain': mean(b7['grain']), 'grunge': mean(b7['grunge']), 'vhs': mean(b7['vhs'])}
            for k, v in R7_BASE[style].items():
                if abs(r7[k] - v) > 0.01:
                    fail(f'R19 {style}: the R7 baseline of {k} in smoke.py ({v}) is not the fixture\'s ({r7[k]:.2f})')
            thr = {'grain': max(R19_MIN['grain'], 1.5 * r7['grain']), 'grunge': max(R19_MIN['grunge'], 1.5 * r7['grunge']), 'vhs': R19_MIN['vhs'] * r7['vhs']}
            got = {f: [] for f in FINISHES}
            items, back = 0, {f: 0 for f in FINISHES}
            for spec in r19_specs(pg, style, few(100, 8)):
                r = pg.evaluate('(s) => window.__rstr.finishStats(s)', spec)
                items += r['items']
                for f in FINISHES:
                    got[f].append(r['stats'][f]); back[f] += r['stats'][f]['restored']
                if r['stats']['grain']['mean'] < R19_MIN['grain_each']:
                    fail(f'R19 {style}: Grain changes the brightness by {r["stats"]["grain"]["mean"]:.2f} on one seed, under {R19_MIN["grain_each"]}', spec)
            g, u, v = mean([x['mean'] for x in got['grain']]), mean([x['mean'] for x in got['grunge']]), mean([x['outside'] for x in got['vhs']])
            mid, rest = mean([x['mid'] for x in got['grunge']]), mean([x['rest'] for x in got['grunge']])
            each = sum(1 for x in got['grunge'] if x['mid'] < R19_MIN['grunge_mid'] or x['mid'] < 0.5 * x['rest'])
            print(f'R19 {style:6} grain {g:5.2f} (min {min(x["mean"] for x in got["grain"]):.2f}; needs {thr["grain"]:.2f}, R7 {r7["grain"]:.2f})  grunge {u:5.2f} (needs {thr["grunge"]:.2f}, R7 {r7["grunge"]:.2f}), inside {100 * mid:.1f}% of pixels past 24 levels against {100 * rest:.1f}% outside ({each} seeds short on their own)  vhs outside text {v:5.2f} (needs {thr["vhs"]:.2f}, R7 {r7["vhs"]:.2f})  guard put back ' + ', '.join(f'{f} {back[f]}/{items}' for f in FINISHES) + f'  ({time.time() - t19:.0f} s)')
            # the thresholds are means and shares over the 100 seeds: at the full tier only
            if SMALL:
                continue
            if g < thr['grain']:
                fail(f'R19 {style}: Grain changes the brightness by {g:.2f} on average, under {thr["grain"]:.2f}')
            if u < thr['grunge']:
                fail(f'R19 {style}: Grunge changes the brightness by {u:.2f} on average, under {thr["grunge"]:.2f}')
            if mid < R19_MIN['grunge_mid'] or mid < 0.5 * rest:
                fail(f'R19 {style}: Grunge marks {100 * mid:.1f}% of the middle of the page against {100 * rest:.1f}% of the rest (needs {100 * R19_MIN["grunge_mid"]:.0f}% and half the rest)')
            if v < thr['vhs']:
                fail(f'R19 {style}: VHS changes the brightness outside the text by {v:.2f} on average, under {thr["vhs"]:.2f}')
            # the guard's limit per style and per finish (review R19 E1); R7's figure on the same seeds alongside
            for f in FINISHES:
                r7n = sum(b7['restored'][f])
                print(f'R19 {style:6} {f:6} the guard put back {back[f]}/{items} ({100 * back[f] / max(1, items):.1f}%; R7 {r7n}/{items}, {100 * r7n / max(1, items):.1f}%)')
                if not back[f] < 0.05 * items:
                    fail(f'R19 {style}: the guard put back {back[f]} of {items} text items under {f} (5% or more)')
        if mine('glitch against its baselines'):
            # R21: the R7 build drew with the core fonts only (no bundle, Google out of reach), so the comparison runs in a page
            # that has only those. The longer pairing lists of R21 send the type seed of some cases to another pairing, so each
            # case is pinned to the pairing the R7 build drew (fixture glitchPairings, read by tools/r7pairings.py from a build
            # of 336ad3e; review R21 S7) and all of R7's cases are compared, none exempt.
            gctx = b.new_context(viewport={'width': 412, 'height': 915})
            fontcheck.hide_bundle(gctx)
            for h in (fontcheck.CSS_HOST, fontcheck.FILE_HOST):
                gctx.route(h + '/**', lambda r: r.abort())
            gpg, _ = open_app(b, url, ctx=gctx)
            # R22: the ten constructed graphics joined the Swiss and Brutalist lists, so the graphic stream of most of R7's
            # Swiss and Brutalist cases now picks another graphic; this page draws with the lists as they were before R22
            other = renderers.changes(gpg, fail)['glitch']   # the cases that this browser build draws otherwise (item 106)
            gpg.evaluate('() => window.__rstr.graphic.before22(true)')
            gcases = r7_cases(gpg, ['glitch'], kept=True)
            gpairs = base7.get('glitchPairings', [])
            if len(gpairs) != len(gcases):
                fail(f'R19: the fixture pins {len(gpairs)} pairings for R7\'s {len(gcases)} Glitch cases (run tools/r7pairings.py)')
            for spec, pid in zip(gcases, gpairs):
                spec['pick']['pairing'] = pid
                # R25: the Swiss cases in Zurich, the dialect the baseline was drawn in (a Zurich design reads its layout
                # stream as before R25; unpinned, the layout seed now draws Basel, Programme or Now for some of them)
                if spec['style'] == 'swiss':
                    spec['pick']['dialect'] = 'zurich'
                # R27: the Brutalist cases in Heavy, the dialect the R26 baseline was drawn in (unpinned, the layout seed now
                # draws Raw or Neo for some of them)
                if spec['style'] == 'brutal':
                    spec['pick']['dialect'] = 'heavy'
            # R24 changes every Swiss Scene (twelve layouts, the grid of 4 to 12 columns, text set by its ink on column lines,
            # the lower-case roll, six more palettes): the R7 build's Swiss pixels cannot be drawn again, so the comparison runs
            # on the other three styles' cases, whose Scenes R24 does not change (the finish code is the same for every style)
            # R26 changes every Brutalist Scene the same way (eleven layouts rolled, 14 palettes, the line fills): its cases
            # are compared with the baseline tools/glitchbase.py brutal recorded on the R26 build, as Swiss's are since R24
            keep = few_step([i for i, spec in enumerate(gcases) if spec['style'] not in ('swiss', 'brutal')], 5)
            hashes = [gpg.evaluate('(s) => window.__rstr.pixels(s)', gcases[i]) for i in keep]
            bw = base7.get('glitchBrutalR26')
            bidx = [i for i, spec in enumerate(gcases) if spec['style'] == 'brutal']
            bhashes = few_step([(j, gcases[i]) for j, i in enumerate(bidx)], 5)
            bhashes = [(j, gpg.evaluate('(s) => window.__rstr.pixels(s)', x)) for j, x in bhashes]
            if not bw or bw['cases'] != bidx:
                fail(f'R26: no Brutalist Glitch baseline for these {len(bidx)} cases in finish-r7.json (run tools/glitchbase.py brutal)')
            else:
                bmoved = [bidx[j] for j, a in bhashes if a != other.get(bidx[j], bw['hashes'][j])]
                if bmoved:
                    fail(f'R26: Glitch drew other pixels than the R26 baseline on {len(bmoved)} of {len(bhashes)} Brutalist cases (cases {bmoved[:8]})')
                else:
                    print(f'R26: Glitch drew the R26 baseline\'s pixels on all {len(bhashes)} Brutalist cases')
            # review R24 M5: the Swiss cases against the baseline tools/glitchbase.py recorded on the R24 review build (the
            # Glitch code is unchanged since R7), so Glitch is checked on all of R7's cases again
            sw = base7.get('glitchSwissR24')
            sidx = [i for i, spec in enumerate(gcases) if spec['style'] == 'swiss']
            shashes = few_step([(j, gcases[i]) for j, i in enumerate(sidx)], 5)
            shashes = [(j, gpg.evaluate('(s) => window.__rstr.pixels(s)', x)) for j, x in shashes]
            gctx.close()
            if not sw or sw['cases'] != sidx:
                fail(f'R24 M5: no Swiss Glitch baseline for these {len(sidx)} cases in finish-r7.json (run tools/glitchbase.py)')
            else:
                smoved = [sidx[j] for j, a in shashes if a != other.get(sidx[j], sw['hashes'][j])]
                if smoved:
                    fail(f'R24 M5: Glitch drew other pixels than the R24 review baseline on {len(smoved)} of {len(shashes)} Swiss cases (cases {smoved[:8]})')
                else:
                    print(f'R24 M5: Glitch drew the R24 review baseline\'s pixels on all {len(shashes)} Swiss cases')
            want = [other.get(i, base7['glitch'][i]) for i in keep if i < len(base7['glitch'])]
            moved = [keep[j] for j, (a, b2) in enumerate(zip(hashes, want)) if a != b2]
            if len(gcases) != len(base7['glitch']) or moved:
                fail(f'R19: Glitch drew other pixels than the R7 build on {len(moved)} of R7\'s {len(hashes)} Postmodern and Vaporwave test seeds (cases {moved[:8]})')
            else:
                print(f'R19: Glitch drew the R7 build\'s pixels on all {len(hashes)} of R7\'s Postmodern and Vaporwave test seeds ({len(gcases) - len(keep)} Swiss and Brutalist cases against their own baselines, since R24 and R26), each with the pairing R7 drew')
        if mine('chrome title'):
            # review R20 E1: Vaporwave's chrome title keeps its fill under Grain and Grunge. Its inner outline is drawn only in
            # the cells Clean reads under INNER_TARGET, at the narrowest width that reaches it while leaving INNER_KEEP of the
            # cell's fill as Clean drew it (finish.ts chromeCells). Read at 1x per cell (window.__rstr.chromeProof): over the
            # R19 seeds and over every pairing (title-sky, 3:4, light and dark), every cell drawn keeps at least CHROME_KEEP of
            # its fill and every title at least CHROME_KEEP of its whole fill; the cells raised and the lowest ratio are printed
            tc = time.time()
            cases = [dict(x, finish=f) for x in r19_specs(pg, 'vapor', few(100, 8)) for f in ['grain', 'grunge']]
            cases += [pg.evaluate('([p, m, f]) => { const x = window.__rstr.spec(); x.style = "vapor"; x.format = "3:4"; x.mode = m; x.finish = f; x.marks = "off"; x.seeds = {layout: 7, colour: 7, graphic: 7, type: 7}; x.pick = {palette: null, pairing: p, motif: null, layout: "title-sky", dialect: null}; x.params = {}; return x; }', [pid, m, f])
                      for k, pid in enumerate(pg.evaluate('() => window.__rstr.fonts.pairings("vapor")')) for m in few_of(['light', 'dark'], k) for f in few_of(['grain', 'grunge'], k // 2)]
            agg = {'titles': 0, 'cells': 0, 'low': 0, 'raised': 0, 'drawn': 0}
            kmin, cmin, dmin = 1, 1, 99
            for spec in cases:
                c = pg.evaluate('(s) => window.__rstr.chromeProof(s)', spec)
                if not c:
                    continue
                agg['titles'] += 1
                for k in ['cells', 'low', 'raised', 'drawn']:
                    agg[k] += c[k]
                kmin, cmin, dmin = min(kmin, c['kept']), min(cmin, c['keptMin']), min(dmin, c['minDrawn'])
                if c['kept'] < CHROME_KEEP or (c['drawn'] and c['keptMin'] < CHROME_KEEP - 0.005):
                    fail(f'R20 chrome title: keeps {100 * c["kept"]:.0f}% of its fill ({100 * c["keptMin"]:.0f}% in its worst cell) under {spec["finish"]}, under {100 * CHROME_KEEP:.0f}%', spec)
            print(f'R20 chrome title under Grain and Grunge: {agg["titles"]} titles, {agg["cells"]} cells read, {agg["low"]} under the target on Clean, {agg["raised"]} of them raised to it, inner outline in {agg["drawn"]} cells; least fill kept {100 * kmin:.0f}% of a title, {100 * cmin:.0f}% of a cell drawn; lowest cell as drawn {dmin:.2f}:1 ({time.time() - tc:.0f} s)')
    if part_on('e4'):
        # row R7: export time for the largest format (9:16, 1080 x 1920) by stage, every finish (R19 added Grain and VHS)
        # and style, and Postmodern photocopy with the copier pass timed on its own (Carried R7 from R6), against the R7
        # build's figures (R7_BENCH, timed on another machine, the one R19 was built on; R19 held them to twice, R20 to
        # EXPORT_WARN_X times for these 9:16 exports, with its reasons above and a line in the changelog); the four tiles
        # Swiss is pinned to Zurich, the design R7 timed: since R25 the layout seed draws one of four dialects, and these
        # seeds drew Programme `matrix` with twelve ridges cells, another design, not a slower engine (review R25 S8).
        # Basel, Programme and Now get a line each (Clean) with no R7 figure to compare with
        benches = [(fin, style, d) for fin in ['clean', 'grain', 'grunge', 'vhs', 'glitch'] for style, d in [('swiss', 'zurich'), ('pomo', 'icecream'), ('pomo', 'photocopy'), ('brutal', 'heavy'), ('vapor', None)]]
        benches += [('clean', 'swiss', d) for d in ['basel', 'programme', 'now']]
        # R27: Brutalist pinned to Heavy, the design R7 timed; Raw and Neo a line each (Clean)
        benches += [('clean', 'brutal', d) for d in ['raw', 'neo']]
        for fin, style, d in benches:
                spec = pg.evaluate('([s, d, fin]) => { const x = window.__rstr.spec(); x.style = s; x.format = "9:16"; x.finish = fin; x.marks = "full"; x.seeds = {layout: 7, colour: 8, graphic: 9, type: 10}; if (d) x.pick.dialect = d; return x; }', [style, d, fin])
                runs = [pg.evaluate('(s) => window.__rstr.bench(s)', spec) for _ in range(few(3, 1))]
                t = sorted(runs, key=lambda x: x['total'])[len(runs) // 2]
                # R7's key for Swiss names no dialect: it drew Zurich
                key = f'{fin} {style} {"" if d in ("zurich", "heavy") else d or ""}'.strip()
                was, runs7 = (R7_BENCH.get(key), [r['bench'][key] for r in base7['benchRuns'] if key in r['bench']]) if (style != 'swiss' or d == 'zurich') and (style != 'brutal' or d == 'heavy') else (None, [])
                print(f'export 9:16 {fin:6} {style:6} {d or "":9}  total {t["total"]:6.0f} ms' + (f' ({t["total"] / was:.2f} x R7\'s {was} ms; R7 timed at {", ".join(map(str, runs7))})' if was else '') + f' (scene {t["scene"]:.0f}, paint {t["paint"]:.0f}, effect {t["effect"]:.0f}, text {t["text"]:.0f}, guard {t["guard"]:.0f}, jpeg {t["encode"]:.0f})' + (f'; copier pass alone {t["pass"]:.0f} ms' if t['pass'] else ''))
                if over(t['total'], 8000, lambda: pg.evaluate('(s) => window.__rstr.bench(s)', spec)['total']):
                    fail(f'export 9:16 {fin} {style}: {t["total"]:.0f} ms', spec)
                if was and t['total'] > EXPORT_WARN_X * was:
                    print(f'WARN export 9:16 {fin} {style} {d or ""}: {t["total"] / was:.2f} x the R7 build (over {EXPORT_WARN_X}x needs a changelog line, row R20)')
        for fin in ['clean', 'grunge', 'glitch']:
            spec = pg.evaluate('(fin) => { const x = window.__rstr.spec(); x.format = "3:4"; x.finish = fin; x.seeds = {layout: 7, colour: 8, graphic: 9, type: 10}; return x; }', fin)
            ts = [pg.evaluate('(s) => window.__rstr.tiles(s)', spec) for _ in range(3)][1:]
            best = [min(a, b) for a, b in zip(*ts)]
            print(f'style tiles 3:4 {fin:6}  ' + ', '.join(f'{s} {v:.0f}' for s, v in zip(STYLES, best)) + f' ms; four in {sum(best):.0f} ms (tiles draw Clean)')
        # the same under a 4x CPU throttle, closer to a phone (review R7 S3), and one stage render with Grunge and Clean
        cdp = pg.context.new_cdp_session(pg)
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        try:
            for fin in ['clean', 'grunge']:
                spec = pg.evaluate('(fin) => { const x = window.__rstr.spec(); x.format = "3:4"; x.finish = fin; x.seeds = {layout: 7, colour: 8, graphic: 9, type: 10}; return x; }', fin)
                ts = pg.evaluate('(s) => window.__rstr.tiles(s)', spec)
                b3 = pg.evaluate('(s) => window.__rstr.bench(s)', spec)
                th = R7_BENCH.get('throttle4 3:4 grunge') if fin == 'grunge' else None
                print(f'4x throttle 3:4 {fin:6}  four tiles in {sum(ts):.0f} ms (largest {max(ts):.0f}); one render {b3["total"]:.0f} ms' + (f' ({b3["total"] / th:.2f} x the R7 build\'s {th} ms, timed on another machine; timed at {", ".join(str(r["bench"]["throttle4 3:4 grunge"]) for r in base7["benchRuns"])}; R7\'s own record 1.24 s)' if th else ''))
                if th and b3['total'] > THROTTLE_WARN_X * th:
                    print(f'WARN 4x throttle 3:4 grunge: {b3["total"] / th:.2f} x the R7 build (over {THROTTLE_WARN_X}x)')
        finally:
            cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1})
        # 9.2 rule 6: exports are JPEG or PNG of exactly the format's pixels
        for style in STYLES:
            for fmt in FORMATS:
                for kind in ['image/jpeg', 'image/png']:
                    spec = pg.evaluate('([s, f]) => { const x = window.__rstr.spec(); x.style = s; x.format = f; return x; }', [style, fmt])
                    r = pg.evaluate('([s, k]) => window.__rstr.exportImage(s, k)', [spec, kind])
                    im = Image.open(io.BytesIO(base64.b64decode(r['url'].split(',')[1])))
                    want = 'JPEG' if kind == 'image/jpeg' else 'PNG'
                    if im.size != SIZES[fmt] or im.format != want:
                        fail(f'9.2.6 {style} {fmt} {kind}: got {im.format} {im.size}', spec)
        print('9.2.6 exports checked')
        # the variety tests of spec 8.0, per style and format: reported, enforced from each style's own row (R5, R6, R8, R9)
        for style in STYLES:
            for fmt in FORMATS:
                v = pg.evaluate('([s, f, n]) => window.__rstr.proof.variety(s, f, n)', [style, fmt, few(300, 60)])
                miss = {k: x for k, x in v['missing'].items() if x}
                res = lambda ok: 'pass' if ok else 'FAIL'
                print(f'variety {style:6} {fmt:4}  60 shuffles: {v["repeats60"]} repeats ({res(v["pass"]["sixty"])}); 300 shuffles: missing {miss or "nothing"} ({res(v["pass"]["coverage"])}); top layout {v["top"]["layout"]} {v["top"]["share"] * 100:.0f}% ({res(v["pass"]["share"])})')
                if style in ENFORCED and not variety_ok(v):
                    fail(f'variety {style} {fmt}: {v["pass"]}')
        # review bundle 4 M5: spec 8.3's full-width rule (every title line of four words or fewer spans the inner width
        # within 1%) with each Brutalist face, as tests/brutal.test.ts checks it on the stub measure. R21 (Carried R3 item
        # 5): every pairing with its real fonts, N seed sets in every format, no fallback; the share of titles of two to
        # four words that keep one word per line is reported per face. A pairing whose fonts are not loaded is skipped and
        # reported, and with the bundle in place that is a failure.
        nwide = 0
        t1 = time.time()
        for pid in pg.evaluate('() => window.__rstr.fonts.pairings("brutal")'):
            if not pg.evaluate('(id) => window.__rstr.fonts.available(id)', pid):
                print(f'full width brutal {pid}: fonts not loaded, skipped')
                if bundled:
                    fail(f'full width brutal {pid}: fonts not loaded though the bundle is in place')
                continue
            nwide += 1
            fmts = few_of(FORMATS, nwide)
            tot = {'designs': 0, 'lines': 0, 'off': 0, 'fallbacks': 0, 'multi': 0, 'oneWord': 0}
            every = {'designs': 0, 'fallbacks': 0}
            for fmt in fmts:
                r = pg.evaluate('(o) => window.__rstr.proof.brutalWidth(o)', {'n': few(N, 7), 'formats': [fmt], 'variants': 'cycle', 'pick': {'pairing': pid, 'dialect': 'heavy'}})
                for k in tot:
                    tot[k] += len(r[k]) if k == 'off' else r[k]
                if r['designs'] == 0 or r['skipped']:
                    fail(f'full width brutal {pid} {fmt}: nothing measured with its own faces ({r["designs"]} designs, {r["skipped"]} skipped)')
                for x in r['off'][:3]:
                    fail(f'full width brutal {pid} {fmt}: "{x["line"]}" {x["got"]:.1f} of {x["want"]:.1f} px', x['spec'])
                for x in r['fallbackSpecs'][:2]:
                    fail(f'full width brutal {pid} {fmt}: fell back', x)
                print(f'full width brutal {pid:18} {fmt:4}: {r["designs"]} designs, {r["lines"]} lines, {len(r["off"])} off by 1% or more, {r["fallbacks"]} fallbacks, one word per line {r["oneWord"]} of {r["multi"]}')
                # review R21 S5: the drop rule of pairings.md re-checked on every run: the pinned face under 9.2 over N seed
                # sets, every text variant (eight-word titles included), light and dark, with no fallback
                v = pg.evaluate('(o) => window.__rstr.proof.invariants(o)', {'styles': ['brutal'], 'formats': [fmt], 'n': few(N, 2), 'variants': 'all', 'pick': {'pairing': pid}})
                every['designs'] += v['count']
                every['fallbacks'] += v['fallbacks']
                if v['pairings'] != [pid]:
                    fail(f'9.2 brutal {pid} {fmt}: drawn with {v["pairings"]}, not only its own faces')
                for x in v['fallbackSpecs'][:2]:
                    fail(f'9.2 brutal {pid} {fmt}: fell back (pairings.md drops a face that does)', x)
                for f in v['failures'][:3]:
                    fail(f'9.2 brutal {pid} {fmt}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
                print(f'9.2 brutal {pid:18} {fmt:4}: {v["count"]} designs (every variant, light and dark), {v["fallbacks"]} fallbacks, {len(v["failures"])} failing')
            share = tot['oneWord'] / tot['multi'] if tot['multi'] else 0
            print(f'full width brutal {pid:18} all : {tot["designs"]} designs, {tot["off"]} off, {tot["fallbacks"]} fallbacks; 9.2 every variant {every["designs"]} designs, {every["fallbacks"]} fallbacks; one word per line in {100 * share:.0f}% of titles of 2 to 4 words ({tot["oneWord"]} of {tot["multi"]})')
        if nwide < 2:
            fail(f'full width brutal: {nwide} pairings measured with their own faces, the bundled ones expected')
        print(f'full width brutal: {nwide} pairings, {time.time() - t1:.0f} s')
        # R21 (spec 10.3 type.weight): Swiss at every title weight its families offer, N seed sets in every format, real fonts
        if bundled:
            t1 = time.time()
            for r in [x for w in pg.evaluate('() => window.__rstr.proof.weightList("swiss")') for x in pg.evaluate('(o) => window.__rstr.proof.weights(o)', {'style': 'swiss', 'n': few(N, 3), 'weights': [w]})]:
                print(f'9.2 swiss weight {r["weight"]}: {r["count"]} designs over {len(r["pairings"])} pairings, {r["atWeight"]} titles at the weight, {r["fallbacks"]} fallbacks, {r["skipped"]} not drawn with the pairing, {len(r["failures"])} failing')
                if r['skipped'] or r['atWeight'] != r['count']:
                    fail(f'9.2 swiss weight {r["weight"]}: {r["skipped"]} not drawn with the pairing, {r["count"] - r["atWeight"]} titles at another weight')
                for x in r['fallbackSpecs'][:3]:
                    fail(f'9.2 swiss weight {r["weight"]}: fell back', x)
                for f in r['failures'][:5]:
                    fail(f'9.2 swiss weight {r["weight"]}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
            print(f'9.2 swiss weights: {time.time() - t1:.0f} s')
        # spec 8.2 (R6): each Postmodern dialect alone meets the 60-shuffle test (and is reported on the other two)
        for style in STYLES:
            for d in pg.evaluate('(s) => window.__rstr.proof.dialects(s)', style):
                for fmt in FORMATS:
                    v = pg.evaluate('([s, f, d, n]) => window.__rstr.proof.variety(s, f, n, { dialect: d })', [style, fmt, d, few(300, 60)])
                    miss = {k: x for k, x in v['missing'].items() if x}
                    print(f'variety {style:6} {fmt:4}  {d}: 60 shuffles: {v["repeats60"]} repeats; 300: missing {miss or "nothing"}; top layout {v["top"]["layout"]} {v["top"]["share"] * 100:.0f}%; layouts ' + ', '.join(f'{l} {x * 100:.0f}%' for l, x in v['shares'].items()))
                    if style in ENFORCED and not v['pass']['sixty']:
                        fail(f'variety {style} {fmt} {d}: {v["repeats60"]} repeats in 60')
                    # review R27 S6: no layout of a Brutalist dialect above 45% of its shuffles (each is drawn one in three)
                    if not SMALL and style == 'brutal' and d in ('raw', 'neo') and v['top']['share'] > DIALECT_LAYOUT_BAR:
                        fail(f'variety brutal {fmt} {d}: {v["top"]["layout"]} takes {v["top"]["share"] * 100:.0f}% of 300 shuffles, over {DIALECT_LAYOUT_BAR * 100:.0f}%')
        print(f'variety: enforced for {", ".join(ENFORCED)}')
        # row R10 (review R10 S3): every Advanced value of every non-library control, and every colour edit (each design
        # colour set to each other and to grey), through 9.2 with the real fonts, per style x format x mode, seed sets 0
        # and 7 (review R10's probe set), marks light, Grain on: no value may drop a design to the fallback, no rule may
        # fail, and under a colour edit a rule 4 failure must be one the Scene warns of
        t1 = time.time()
        for style in STYLES:
            for fmt in few_of(FORMATS, STYLES.index(style)):
                for start in few_of((0, 7), 0):
                    r = pg.evaluate('(o) => window.__rstr.proof.advanced(o)', {'styles': [style], 'formats': [fmt], 'n': 1, 'start': start})
                    print(f'advanced {style:6} {fmt:4} seed set {start}: {r["designs"]} designs, {r["values"]} values, {r["edits"]} colour edits ({r["warned"]} warned), {len(r["fallbacks"])} fallbacks, {len(r["failures"])} failing')
                    for x in r['fallbacks'][:3]:
                        fail(f'advanced {style} {fmt}: {x["id"]} = {json.dumps(x["v"])} drops the design to the fallback', x['spec'])
                    for x in r['failures'][:3]:
                        fail(f'advanced {style} {fmt}: {x["id"]} = {json.dumps(x["v"])}: ' + '; '.join(f'rule {y["rule"]} {y["part"]}: {y["msg"]}' for y in x['failures'][:4]), x['spec'])
        # review R10 S4: the finish strength changes the finished pixels (0 against 1.5), every finish
        for fin, style in (('grain', 'swiss'), ('grunge', 'brutal'), ('vhs', 'vapor'), ('glitch', 'pomo')):
            spec = pg.evaluate('([f, s]) => { const x = window.__rstr.spec(); x.style = s; x.finish = f; x.format = "1:1"; x.params = {}; return x; }', [fin, style])
            px = {}
            for k in (0, 1.5):
                spec['params'] = {f'finish.{fin}.strength': k}
                px[k] = pg.evaluate('(s) => window.__rstr.pixels(s)', spec)
            if px[0] == px[1.5]:
                fail(f'finish {fin}: strength 0 and 1.5 drew the same pixels', spec)
        print(f'advanced: values, colour edits and the finish strength on the real fonts took {time.time() - t1:.0f} s')
    if part_on('e5'):
        # row R14 (spec 8.9, 9.4): with a test photo, portrait and landscape, 9.2 in every style, format and role, no
        # fallback; unpinned too; text over the photo read on pixels; the same spec and photo draw the same pixels
        t1 = time.time()
        for pid, w, h, sd in [('test-portrait', 3000, 4000, 7), ('test-landscape', 4000, 2600, 11)]:
            pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', [pid, w, h, sd])
        nph = 0
        for style in STYLES:
            for fmt in FORMATS:
                for role in ['ground', 'box', 'disc', 'column', 'band', None]:
                    for pid in few_of(['test-portrait', 'test-landscape'], nph // 14):
                        # a multiple of the seven text variants, so each pinned role meets each slot alone (review R14 S2)
                        o = {'styles': [style], 'formats': [fmt], 'n': -(-max(7, N // (40 if role else 10)) // 7) * 7, 'start': 300, 'variants': 'cycle',
                             'photo': {'id': pid, 'treatment': None, 'place': {'role': role} if role else None}}
                        r = pg.evaluate('(o) => window.__rstr.proof.invariants(o)', o)
                        nph += r['count']
                        fallback_check(f'9.2 photo {style} {fmt} {role or "unpinned"} {pid}', r, 0)
                        for f in r['failures'][:3]:
                            fail(f'9.2 photo {style} {fmt} {role} {pid}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
        print(f'photo 9.2: {nph} designs over {len(STYLES)} styles x {len(FORMATS)} formats x 5 roles and unpinned x 2 test photos x 2 modes, real fonts')
        npx = meas = plat = 0
        for style in STYLES:
            for k, role in enumerate(['ground', 'box', 'disc', 'column', 'band']):
                for i in range(few(3, 1)):
                    spec = pg.evaluate('([s, r, k, i]) => { const TR = ["colour", "mono", "duotone", "halftone", "threshold", "posterise", "dither"]; const x = window.__rstr.spec(); x.style = s; x.format = ["1:1", "3:4", "9:16", "A"][(k + i) % 4]; x.mode = i % 2 ? "dark" : "light"; x.params = {}; x.finish = "clean"; x.marks = "off"; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null}; x.seeds = {layout: 7100 + k * 31 + i, colour: 7200 + i, graphic: 7300 + k + i, type: 7400 + i}; x.photo = {id: i % 2 ? "test-landscape" : "test-portrait", treatment: TR[(k * 3 + i) % TR.length], place: {role: r}}; return x; }', [style, role, k, i])
                    r = pg.evaluate('(s) => window.__rstr.photo.pixels(s)', spec)
                    npx += r['items']
                    meas += r['measured']
                    plat += r['plated']
                    if r['low']:
                        fail(f'photo pixels {style} {role}: {r["low"]} of {r["masked"]} text pixels over the photo under the ratio of spec 5 {r["lows"]}', spec)
                    if i == 0 and k == 0:
                        # each draw treats the photo afresh (review R15 S2: the second reused the first's treated box)
                        a = pg.evaluate('(s) => window.__rstr.pixels(s, true)', spec)
                        if a != pg.evaluate('(s) => window.__rstr.pixels(s, true)', spec):
                            fail(f'photo determinism {style}: the same spec and photo drew different pixels', spec)
        print(f'photo pixels: {npx} text items over the photo read on pixels ({meas} measured, {plat} on a plate, {npx - meas - plat} on neither; every one read on pixels), none under spec 5; determinism per style; {time.time() - t1:.0f} s')
        # row R15 (spec 8.9, 9.4): 9.2 in every treatment, every style, real fonts, no fallback; text over the photo on
        # pixels in every treatment; photocopy text over the photo read with the copier pass on (Carried R15 from R14);
        # the treatment's time at 1080 x 1920
        t1 = time.time()
        TREATS = ['colour', 'mono', 'duotone', 'halftone', 'threshold', 'posterise', 'dither']
        ntr = 0
        for style in STYLES:
            for t in TREATS:
                o = {'styles': [style], 'n': 7, 'start': 500, 'variants': 'cycle', 'photo': {'id': 'test-portrait' if len(t) % 2 else 'test-landscape', 'treatment': t, 'place': None}}
                r = pg.evaluate('(o) => window.__rstr.proof.invariants(o)', o)
                ntr += r['count']
                fallback_check(f'9.2 photo {style} {t}', r, 0)
                for f in r['failures'][:3]:
                    fail(f'9.2 photo {style} {t}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
        TS = '([s, t, i, d]) => { const x = window.__rstr.spec(); x.style = s; x.format = ["1:1", "3:4", "9:16", "A"][(i + ["colour", "mono", "duotone", "halftone", "threshold", "posterise", "dither"].indexOf(t)) % 4]; x.mode = (i >> 1) % 2 ? "dark" : "light"; x.params = {}; x.finish = "clean"; x.marks = "off"; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: d}; x.seeds = {layout: 6100 + i * 37, colour: 6200 + i, graphic: 6300 + i, type: 6400 + i}; x.photo = {id: i % 2 ? "test-landscape" : "test-portrait", treatment: t, place: {role: ["ground", "box", "disc", "column", "band"][i % 5]}}; return x; }'
        ntp = 0
        for style in STYLES:
            for t in TREATS:
                for i in range(few(2, 1)):
                    spec = pg.evaluate(TS, [style, t, i, None])
                    r = pg.evaluate('(s) => window.__rstr.photo.pixels(s)', spec)
                    ntp += r['items']
                    if r['low']:
                        fail(f'photo pixels {style} {t}: {r["low"]} of {r["masked"]} text pixels over the photo under the ratio of spec 5 {r["lows"]}', spec)
                a = pg.evaluate('(s) => window.__rstr.pixels(s, true)', spec)
                if a != pg.evaluate('(s) => window.__rstr.pixels(s, true)', spec):
                    fail(f'photo determinism {style} {t}: the same spec, photo and treatment drew different pixels', spec)
        print(f'photo treatments: 9.2 on {ntr} designs (4 styles x 7 treatments), {ntp} text items over a treated photo read on pixels, determinism per style and treatment; {time.time() - t1:.0f} s')
        t1 = time.time()
        cw = cc = cb = cl = 0
        for t in TREATS:
            for i in range(few(8, 2)):
                spec = pg.evaluate(TS, ['pomo', t, i, 'photocopy'])
                r = pg.evaluate('(s) => window.__rstr.photo.copier(s)', spec)
                if r is None:
                    fail(f'photo copier {t}: a photocopy design drew no copier pass', spec)
                    continue
                cw += r['items']
                cc += r['cells']
                cb += len(r['before'])
                cl += len(r['low'])
                for x in r['low'][:3]:
                    fail(f'photo copier {t}: {x["part"]} cell {x["cell"]} at {x["ratio"]} under {x["need"]} with the copier pass over the photo', spec)
                # review bundle 6 S1: cells under their ratio before the pass fail too, as in the runs without a photo
                # (review R12 M5); the two the viewer found were a later word's paper halo on the boxed word's letters
                for x in r['before'][:3]:
                    fail(f'photo copier {t}: {x["part"]} cell {x["cell"]} at {x["ratio"]} under {x["need"]} before the copier pass, over the photo', spec)
        if cw < few(20, 1):
            fail(f'photo copier: only {cw} text items over the photo read with the pass, want at least {few(20, 1)}')
        print(f'photo copier: {cw} photocopy text items over the photo, {cc} cells read with the copier pass on, {cl} taken under by it, {cb} under before it (both must be 0); {time.time() - t1:.0f} s')
        times = {}
        for t in TREATS:
            spec = pg.evaluate('(t) => { const x = window.__rstr.spec(); x.style = "swiss"; x.format = "9:16"; x.finish = "clean"; x.marks = "off"; x.params = {}; x.photo = {id: "test-portrait", treatment: t, place: {role: "ground"}}; return x; }', t)
            rs = [pg.evaluate('(s) => window.__rstr.photo.treatTime(s)', spec) for _ in range(few(5, 1))]
            if not rs[0]:
                fail(f'treatment time {t}: no photo drawn', spec)
                continue
            ms = sorted(r['ms'] for r in rs)[len(rs) // 2]
            rd = sorted(r['render'] for r in rs)[len(rs) // 2]
            times[t] = (ms, rd, rs[0]['w'], rs[0]['h'])
        print('treatment time at 1080 x 1920 (ground photo, median of 5, ms; in brackets the whole first render, the treated box made afresh, review R15 M3): ' + ', '.join(f'{t} {v[0]:.0f} ({v[1]:.0f})' for t, v in times.items()) + (f'; box {list(times.values())[0][2]} x {list(times.values())[0][3]}' if times else ''))
        # review R14 S7: text over the test photo's calm sky and its hills (ground, close in, at the top and lower down),
        # so the measured path is read on pixels often, not a handful of times
        PH = '([s, k, i, sc, y]) => { const x = window.__rstr.spec(); x.style = s; x.format = ["1:1", "3:4", "9:16", "A"][i % 4]; x.mode = (i >> 1) % 2 ? "dark" : "light"; x.params = {}; x.finish = "clean"; x.marks = "off"; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null}; x.seeds = {layout: 9100 + k * 37 + i, colour: 9200 + i, graphic: 9300 + k + i, type: 9400 + i}; x.photo = {id: i % 2 ? "test-landscape" : "test-portrait", treatment: "colour", place: sc ? {role: "ground", scale: sc, x: 0.5, y: y} : (k < 5 ? {role: ["ground", "box", "disc", "column", "band"][k]} : null)}; return x; }'
        t1 = time.time()
        n2 = meas2 = 0
        for k, style in enumerate(STYLES):
            for i in range(few(12, 3)):
                for sc_, y in ((2.5, 0), (2.5, 0.7)):
                    spec = pg.evaluate(PH, [style, k, i, sc_, y])
                    r = pg.evaluate('(s) => window.__rstr.photo.pixels(s)', spec)
                    n2 += r['items']
                    meas2 += r['measured']
                    if r['low']:
                        fail(f'photo pixels (calm) {style}: {r["low"]} of {r["masked"]} text pixels over the photo under the ratio of spec 5 {r["lows"]}', spec)
        if meas2 < few(50, 1):
            fail(f'photo pixels (calm): only {meas2} text items measured over the photo, want at least {few(50, 1)}')
        print(f'photo pixels over calm areas: {n2} text items, {meas2} measured on pixels, none under spec 5; {time.time() - t1:.0f} s')
        # review R14 S1 (spec 8.9): the share of the photo's box that shows, read on pixels, in every style and role;
        # the stream's choice (unpinned) must show at least 35% on pixels wherever the engine says it does
        t1 = time.time()
        shows = {}
        for k, style in enumerate(STYLES):
            for role in range(6):
                for i in range(few(4, 1)):
                    spec = pg.evaluate(PH, [style, role, i, 0, 0])
                    r = pg.evaluate('(s) => window.__rstr.photo.shows(s)', spec)
                    if not r:
                        fail(f'photo shows {style}: the design drew no photo', spec)
                        continue
                    key = f'{style} {"unpinned" if role == 5 else r["role"]}'
                    shows.setdefault(key, []).append(r['share'])
                    if role == 5 and r['scene'] >= 0.35 and r['share'] < 0.35:
                        fail(f'photo shows {style} unpinned {r["role"]}: {r["share"]:.2f} of its box on pixels, the Scene said {r["scene"]:.2f}', spec)
        under = {key: sum(1 for v in vs if v < 0.35) for key, vs in shows.items()}
        print(f'photo shows (pixels): {sum(len(v) for v in shows.values())} designs; under 35% of the box: ' + ', '.join(f'{key} {n}/{len(shows[key])}' for key, n in sorted(under.items()) if n) + f'; {time.time() - t1:.0f} s')
        # review R17 S6: the photo's "It shows" floor (8.9) with up to four more plates of text layers on the page
        nsh, low = 0, 0
        for style in STYLES:
            for fmt in FORMATS:
                for spec in pg.evaluate('(o) => window.__rstr.specs(o)', {'styles': [style], 'formats': [fmt], 'modes': ['light', 'dark'], 'n': few(3, 1), 'start': 64 + FORMATS.index(fmt) * 3, 'variants': 'cycle', 'layers': True, 'photo': {'id': 'test-portrait', 'treatment': None, 'place': None}}):
                    r = pg.evaluate('(s) => window.__rstr.photo.shows(s)', spec)
                    if not r:
                        fail(f'photo shows layers {style} {fmt}: the design drew no photo', spec)
                        continue
                    nsh += 1
                    low += r['share'] < 0.35
                    if r['scene'] >= 0.35 and r['share'] < 0.35:
                        fail(f'photo shows layers {style} {fmt} {r["role"]}: {r["share"]:.2f} of its box on pixels, the Scene said {r["scene"]:.2f}', spec)
        print(f'photo shows (pixels), text layers: {nsh} designs, {low} under 35% of the box (where no placement reaches it, spec 8.9)')
    # row R29 (spec 5.1, 10.3): every Kept fixture draws the pixels it drew before the row; with the Any style switch
    # every library palette can be picked for every style, 9.2 over 100 seeds per shelf and style with the real fonts
    if part_on('library'):
        # in a page of its own, as tools/keptpixels.py recorded the fixture (R38): 101 of the 672 Kept designs name the
        # photo id `test-portrait`, unregistered when they were hashed (drawn as with no photo); this page's photo parts
        # register a test photo under that id, after which those designs draw it, so read in this page they all differ
        kpg, kerrors = open_app(b, url)
        fontcheck.preload(kpg, fail)
        other = renderers.changes(kpg, fail)
        keptpixels.compare(kpg, fail, other['kept'])
        keptpixels.compare_own(kpg, fail, other['own'])
        if kerrors:
            fail('kept pixels: page errors ' + '; '.join(kerrors[:3]))
        kpg.close()
        # Tiles too (review R38 E1): its run adds every tile rule, the fields of a library palette among them
        for style in STYLES + ['tiles']:
            for shelf in pg.evaluate('() => window.__rstr.library.shelves()'):
                n = few(max(N // 2, len(pg.evaluate('([s, sh]) => window.__rstr.library.picker(s, true, sh)', [style, shelf]))), 14)
                r = pg.evaluate('(o) => window.__rstr.proof.library(o)', {'style': style, 'shelf': shelf, 'n': n})
                for f in r['failures'][:5]:
                    fail(f'library {style} {shelf}: ' + '; '.join(f"{x['rule']} {x['part']} {x['msg']}" for x in f['failures'][:3]), f['spec'])
                print(f'library {style} {shelf}: {r["count"]} designs, {r["palettes"]} palettes, {r["fallbacks"]} fallbacks, {len(r["failures"])} failing')
    # row R30 (spec 9.4, 10.4): every mood at every energy, every format and mode, with and without a photo, 9.2 with the
    # real fonts (the stub run of tests/moods.test.ts holds the 200 seeds; here N // 8 seed sets of each); 9.3 with a
    # mood set over N // 50
    if part_on('moods'):
        tm = time.time()
        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-portrait', 3000, 4000, 7])
        for mood in [r['id'] for r in pg.evaluate('() => window.__rstr.moods.recipes()')]:
            if not mine(f'moods {mood}'):
                continue
            for photo in [None, {'id': 'test-portrait', 'treatment': None, 'place': None}]:
                r = pg.evaluate('(o) => window.__rstr.proof.moods(o)', {'moods': [mood], 'n': max(2, N // 8), **({'photo': photo} if photo else {})})
                for f in r['failures'][:5]:
                    fail(f'moods {mood}{" photo" if photo else ""}: ' + '; '.join(f"{x['rule']} {x['part']} {x['msg']}" for x in f['failures'][:3]), f['spec'])
                for sp in r['fallbackSpecs'][:3]:
                    fail(f'moods {mood}{" photo" if photo else ""}: fell back', sp)
                # review R30 M6: the allowance has a ceiling, the real-font figure measured at R30 (0 in 600 designs a mood)
                if r['inherited'] > MOODS_INHERITED_MAX:
                    fail(f'moods {mood}{" photo" if photo else ""}: {r["inherited"]} fallbacks the same design with no mood falls back on too, over the ceiling of {MOODS_INHERITED_MAX}')
                print(f'moods {mood}{" with a photo" if photo else ""}: {r["count"]} designs (every energy, format and mode), {r["fallbacks"]} fallbacks of the mood, {r["inherited"]} of the style itself (the same design with no mood falls back too), {len(r["failures"])} failing; drew {r["styles"]}')
            q = pg.evaluate('(o) => window.__rstr.proof.moodIndependence(o)', {'moods': [mood], 'n': max(1, N // 50)})
            for f in q['failures'][:5]:
                fail(f'moods {mood} 9.3: {f["facet"]}', f['spec'])
            print(f'moods {mood} 9.3: {q["count"]} designs, {len(q["failures"])} moved; the layout seed alone drew Tiles or left it with a palette the others draw that does not serve Tiles in {q["tilesSwaps"]} (the 9.3 exception, unpinned); {q["held"]} with the palette pinned as a Colour-locked Shuffle pins it (a move is a failure above)')
        print(f'moods took {time.time() - tm:.0f} s')
    print(f'engine checks took {time.time() - t0:.0f} s')
    # row R16 (spec 10.1, 9.4): export sizes, files, strips, the bleed, the honest failure, the export size of marks,
    # finishes and photo
    if part_on('logo'):
        # row R31 (spec 8.10, 9.4): with a test SVG and a test PNG, 9.2 and the logo rules (inside the margins, over no
        # text box, 3:1 or a plate) in every style and format over 300 seeds, both modes, real fonts
        tl = time.time()
        # the Logo page, a logo chosen from the phone, Simple draws it (first: the longest)
        if mine('logo in the app'):
            appcheck.run_logo(b, url, fail)
        reg = {k: pg.evaluate('([k, i]) => window.__rstr.logo.test(k, i)', [k, 'test-logo-' + k]) for k in ['svg', 'png', 'dirty', 'gradient']}
        nl = dict(drawn=0, moved=0, plated=0, none=0, count=0)
        for kind, size in [('svg', 'm'), ('png', 'l')]:
            for style in STYLES:
                for fmt in FORMATS:
                    if not mine(f'9.2 logo {kind} {style} {fmt}'):
                        continue
                    o = {'styles': [style], 'formats': [fmt], 'n': LOGO_N, 'start': 1000, 'variants': 'cycle', 'logo': {'id': 'test-logo-' + kind, 'colour': None, 'place': None, 'size': size}}
                    r = pg.evaluate('(o) => window.__rstr.proof.invariants(o)', o)
                    L = r['logos']
                    for k in ['drawn', 'moved', 'plated', 'none']:
                        nl[k] += L[k]
                    nl['count'] += r['count']
                    fallback_check(f'9.2 logo {kind} {style} {fmt}', r, 0)
                    for f in r['failures'][:3]:
                        fail(f'9.2 logo {kind} {style} {fmt}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
                    if not SMALL and L['none'] > LOGO_NONE_MAX * r['count']:
                        fail(f'9.2 logo {kind} {style} {fmt}: no room for the logo in {L["none"]} of {r["count"]} designs')
                        for x in L['noneSpecs'][:2]:
                            print('  no room:', json.dumps(x, ensure_ascii=False))
        print(f'logo 9.2: {nl["count"]} designs (test SVG at M and test PNG at L, unpinned, every style, format and mode, {LOGO_N} seeds each): {nl["drawn"]} drew the logo ({nl["moved"]} smaller than asked, {nl["plated"]} on a plate), {nl["none"]} had no room; real fonts')
        LS0 = '([st, f, md, i, id, colour, place, size]) => { const x = window.__rstr.spec(); x.style = st; x.format = f; x.mode = md; x.params = {}; x.finish = "clean"; x.marks = "off"; x.photo = null; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null, elements: null, mood: null, energy: null}; x.seeds = {layout: 8100 + i * 13, colour: 8200 + i, graphic: 8300 + i, type: 8400 + i}; x.logo = {id, colour, place, size}; return x; }'
        # pinned places, every colour mode and size, with marks and a photo in some: 9.2 and the logo rules
        np_ = 0
        for kind in ['svg', 'png']:
            for k, (place, colour, size) in enumerate([('corner', {'one': 'white'}, 's'), ('footer', {'map': {reg[kind]['colours'][0]: 'ink', reg[kind]['colours'][1]: 'accent'}}, 'm'), ('corner', {'one': 'accent'}, 'l'), ('footer', None, 'l')]):
                for style in STYLES:
                    if not mine(f'9.2 logo pinned {kind} {k} {style}'):
                        continue
                    o = {'styles': [style], 'n': max(7, N // 20), 'start': 1500 + k * 50, 'variants': 'cycle', 'marks': 'full' if k % 2 else None, 'logo': {'id': 'test-logo-' + kind, 'colour': colour, 'place': place, 'size': size}}
                    if k == 3:
                        o['photo'] = {'id': 'test-portrait', 'treatment': None, 'place': None}
                        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-portrait', 3000, 4000, 7])
                    r = pg.evaluate('(o) => window.__rstr.proof.invariants(o)', o)
                    np_ += r['count']
                    for f in r['failures'][:3]:
                        fail(f'9.2 logo {kind} {place} {colour} {size} {style}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
        print(f'logo 9.2 pinned: {np_} designs (corner and footer, every colour mode and size, marks and a photo in some), none failing')
        # review R31 M7 (spec 8.9 with 8.10): with a logo over the photo, the photo still shows 35% of its box on pixels, or
        # what it showed without the logo where that was less (2 points of slack for antialiased edges)
        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-portrait', 3000, 4000, 7])
        nps, over, low = 0, 0, 0
        for style in STYLES:
            if not mine(f'logo over photo {style}'):
                continue
            for i in range(few(24, 6)):
                x = pg.evaluate(LS0, [style, FORMATS[i % 4], 'light' if i % 2 else 'dark', 40 + i, 'test-logo-' + ('svg' if i % 2 else 'png'), None, [None, 'corner', 'footer'][i % 3], ['m', 'l'][i % 2]])
                x['photo'] = {'id': 'test-portrait', 'treatment': None, 'place': None}
                w = pg.evaluate('(s) => window.__rstr.photo.shows(s)', x)
                y = dict(x)
                del y['logo']
                wo = pg.evaluate('(s) => window.__rstr.photo.shows(s)', y)
                if not w or not wo:
                    continue
                nps += 1
                if w['share'] < wo['share'] - 1e-9:
                    over += 1
                if w['share'] < min(0.35, wo['share']) - 0.02:
                    low += 1
                    fail(f'logo over photo {style}: the photo shows {w["share"]:.2f} of its box on pixels with the logo, {wo["share"]:.2f} without', x)
        print(f'logo over photo (pixels): {nps} designs with a photo and a logo, the logo over the photo in {over}; {low} under 35% of the box (or under what it showed without the logo)')
        # the cleaned SVG: kept with none of the script, foreignObject, event attributes or outside references, and drawn
        cl = reg['dirty']['cleaned']
        bad = [x for x in ['<script', 'foreignObject', 'onload', 'onclick', 'onmouseover', 'alert', 'https:', 'javascript:', '<image', '@import'] if x in cl]
        if bad:
            fail(f'logo: the cleaned SVG still holds {bad}')
        LS = '([st, f, md, i, id, colour, place, size]) => { const x = window.__rstr.spec(); x.style = st; x.format = f; x.mode = md; x.params = {}; x.finish = "clean"; x.marks = "off"; x.photo = null; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null, elements: null, mood: null, energy: null}; x.seeds = {layout: 8100 + i * 13, colour: 8200 + i, graphic: 8300 + i, type: 8400 + i}; x.logo = {id, colour, place, size}; return x; }'
        dr = pg.evaluate('(s) => window.__rstr.logo.pixels(s)', pg.evaluate(LS, ['swiss', '3:4', 'light', 0, 'test-logo-dirty', None, None, 'l']))
        if not dr['drawn'] or dr['opaque'] < 1000 or reg['dirty']['shapes'] < 6:
            fail(f'logo: the cleaned SVG does not draw ({dr["opaque"]} opaque pixels, {reg["dirty"]["shapes"]} shapes)')
        # One colour white, By colour, contrast on pixels, per style, format and mode; both logos
        stats = dict(one=0, map_svg=0, map_png=0, low=0, opaque=0, plated=0, designs=0, alpha=0, png_opaque=0, png_unmapped=0, png_blend=0)
        for kind in ['svg', 'png']:
            a, b2 = reg[kind]['colours'][:2]
            for st_i, style in enumerate(STYLES):
                if not mine(f'logo pixels {kind} {style}'):
                    continue
                for i in range(LOGO_PX):
                    fmt, md = FORMATS[(st_i + i) % 4], 'dark' if i % 2 else 'light'
                    for colour in [{'one': 'white'}, {'map': {a: 'ink', b2: 'accent'}}, None, {'one': 'accent'}]:
                        sp = pg.evaluate(LS, [style, fmt, md, i, 'test-logo-' + kind, colour, None, ['s', 'm', 'l'][i % 3]])
                        r = pg.evaluate('(s) => window.__rstr.logo.pixels(s)', sp)
                        if not r['drawn']:
                            continue
                        stats['designs'] += 1
                        stats['opaque'] += r['opaque']
                        if r['plate']:
                            stats['plated'] += 1
                        else:
                            stats['low'] += r['low']
                            if r['low'] > LOGO_LOW_SHARE * r['opaque']:
                                fail(f'logo pixels {kind} {style} {colour}: {r["low"]} of {r["opaque"]} opaque logo pixels under 3:1 with no plate (worst {r["worst"]:.2f})', sp)
                        stats['alpha'] = max(stats['alpha'], r['alphaDiff'])
                        if r['alphaDiff'] > 1:
                            fail(f'logo pixels {kind} {style} {colour}: its transparency changed by {r["alphaDiff"]} levels', sp)
                        if colour and 'one' in colour:
                            if r['notTarget']:
                                fail(f'logo pixels {kind} {style} {colour}: {r["notTarget"]} of {r["opaque"]} fully opaque pixels not the one colour', sp)
                            stats['one'] += 1
                        if colour and 'map' in colour:
                            if kind == 'svg' and r['notTarget']:
                                fail(f'logo pixels svg {style} By colour: {r["notTarget"]} of {r["opaque"]} opaque pixels not a mapped colour', sp)
                            if kind == 'png':
                                stats['png_opaque'] += r['opaque']
                                stats['png_unmapped'] += r['unmapped']
                                stats['png_blend'] += r['notTarget'] - r['unmapped']
                                if r['unmapped'] > 0.02 * r['opaque']:
                                    fail(f'logo pixels png {style} By colour: {r["unmapped"]} of {r["opaque"]} opaque pixels unmapped, over 2%', sp)
                            stats['map_' + kind] += 1
        if reg['gradient']['map'] or not reg['svg']['map'] or not reg['png']['map'] or len(reg['svg']['colours']) != 2 or len(reg['png']['colours']) != 2:
            fail(f'logo: By colour offered wrongly (svg {reg["svg"]["map"]} {reg["svg"]["colours"]}, png {reg["png"]["map"]} {reg["png"]["colours"]}, gradient {reg["gradient"]["map"]})')
        print(f'logo pixels: {stats["designs"]} designs, {stats["opaque"]} opaque logo pixels: One colour {stats["one"]} designs, every opaque pixel the one colour; By colour {stats["map_svg"]} SVG exact, {stats["map_png"]} PNG with {stats["png_unmapped"]} of {stats["png_opaque"]} opaque pixels unmapped ({stats["png_blend"]} more a blend of two mapped colours where they meet); transparency off by at most {stats["alpha"]} level; {stats["plated"]} on a plate, {stats["low"]} opaque pixels under 3:1 elsewhere; a gradient SVG offers no By colour')
        if mine('logo A3'):
            # the A3 edge: the SVG drawn at the print size is as sharp as the title; a scaled bitmap would not be (test of the test)
            nsh = 0
            for i, (style, colour) in enumerate([('swiss', {'one': 'ink'}), ('brutal', {'one': 'white'}), ('pomo', None), ('vapor', {'one': 'white'})]):
                sp = pg.evaluate(LS, [style, 'A', 'light', 20 + i, 'test-logo-svg', colour, None, 'l'])
                r = pg.evaluate('(s) => window.__rstr.logo.sharp(s)', sp)
                if not r:
                    continue
                nsh += 1
                if r['logoEdges'] < 8 or r['titleEdges'] < 8 or r['logo'] > r['title'] + 0.5:
                    fail(f'logo A3 {style}: the logo\'s edges are {r["logo"]:.2f} px wide ({r["logoEdges"]} edges), the title\'s {r["title"]:.2f} ({r["titleEdges"]})', sp)
                if i == 0:
                    wr = pg.evaluate('(s) => window.__rstr.logo.sharp(s, true)', sp)
                    if not wr or wr['logo'] <= r['title'] + 0.8:
                        fail(f'logo A3: a logo scaled up from 1x reads as sharp ({wr and wr["logo"]:.2f} px against the title\'s {r["title"]:.2f}): the test cannot fail')
                    print(f'logo A3 ({r["w"]} x {r["h"]}): logo edges {r["logo"]:.2f} px, title {r["title"]:.2f} px; scaled from 1x the logo would be {wr["logo"]:.2f} px')
            if nsh < 3:
                fail(f'logo A3: only {nsh} designs drew a logo and a title')
        # the same spec and logo give the same pixels, SVG and PNG; the second draw is made with no tinted copy kept, so a
        # recoloured PNG is tinted again and the read can fail (review R31 M6)
        for kind in ['svg', 'png']:
            if not mine(f'logo determinism {kind}'):
                continue
            sp = pg.evaluate(LS, ['brutal', '9:16', 'dark', 3, 'test-logo-' + kind, {'one': 'white'}, 'corner', 'm'])
            pg.evaluate('() => window.__rstr.logo.clearTints()')
            first = pg.evaluate('(s) => window.__rstr.pixels(s)', sp)
            made = pg.evaluate('() => window.__rstr.logo.tints()')
            pg.evaluate('() => window.__rstr.logo.clearTints()')
            if pg.evaluate('() => window.__rstr.logo.tints()') != 0 or (kind == 'png' and made < 1):
                fail(f'logo determinism {kind}: the tint cache was not cleared between the draws ({made} copies made)')
            if first != pg.evaluate('(s) => window.__rstr.pixels(s)', sp):
                fail(f'logo determinism {kind}: the same spec and logo drew different pixels', sp)
            print(f'logo determinism {kind}: two draws, the tint cache cleared between them ({made} tinted copies made by the first), same pixels')
        print(f'logo engine checks took {time.time() - tl:.0f} s')
    if part_on('tiles'):
        t9 = time.time()
        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-portrait', 3000, 4000, 7])
        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-landscape', 4000, 2600, 11])
        # R39: two more test photos, so a design holds four
        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-square', 3000, 3000, 13])
        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-tall', 2400, 4000, 17])
        FOUR_PHOTOS = {'id': 'test-portrait', 'treatment': None, 'place': None, 'more': [{'id': 'test-landscape', 'treatment': 'threshold'}, {'id': 'test-square', 'treatment': None, 'focus': {'x': 0.2, 'y': 0.8}}, {'id': 'test-tall', 'treatment': 'tile'}]}
        def tiles_run(label, o):
            r = pg.evaluate('(o) => window.__rstr.proof.tiles(o)', o)
            print(f'tiles {label}: {r["count"]} designs, {r["photos"]} with the photo drawn, {r["fallbacks"]} fallbacks, {len(r["failures"])} failing')
            if r['fallbacks']:
                fail(f'tiles {label}: {r["fallbacks"]} fallbacks')
            for f in r['failures'][:5]:
                fail(f'tiles {label}: ' + '; '.join(f['failures'][:4]), f['spec'])
            return r
        # (the app first: the longest)
        for f in (tilescheck.run, tilescheck.treatments, tilescheck.kept_memory):
            if mine(f'tiles {f.__name__}'):
                f(b, url, fail)
        for fmt in FORMATS:
            if not mine(f'tiles {fmt}'):
                continue
            # 9.2 and every tile rule over N seed sets, light and dark, every text variant (1, 3, 8 title words; every
            # slot on and each alone); with each test photo; each layout and graphic picked; each palette; marks
            tiles_run(f'{fmt}', {'formats': [fmt], 'n': N})
            # review R38 M1: with the photo, every text variant crossed with N/7 seed sets (was each variant on a
            # seventh of N, in turn)
            for pid in ['test-portrait', 'test-landscape']:
                r = tiles_run(f'{fmt} photo {pid}', {'formats': [fmt], 'n': few(max(1, N // 7), 1), 'photo': {'id': pid, 'treatment': None, 'place': None}})
                if not SMALL and r['photos'] < r['count'] * 0.9:
                    fail(f'tiles {fmt} photo {pid}: the photo drawn in only {r["photos"]} of {r["count"]}')
            # R39: four test photos, one per photo module (the stream's counts: one module per photo), 9.2 and every tile
            # rule (each photo in its own module, in list order, none twice) over N seed sets in light and dark
            r = tiles_run(f'{fmt} four photos', {'formats': [fmt], 'n': few(N, 7), 'variants': 'cycle', 'photo': FOUR_PHOTOS})
            print(f'tiles {fmt} four photos: {r["photoItems"]} photos drawn in {r["count"]} designs')
            if r['photoItems'] != 4 * r['count']:
                fail(f'tiles {fmt} four photos: {r["photoItems"]} photos drawn in {r["count"]} designs, want four in each')
            # review R38 S5 (spec 9.4: 9.2 in every treatment): each treatment picked by hand, the tile rules too
            for tr in TREATMENTS:
                r = tiles_run(f'{fmt} photo treatment {tr}', {'formats': [fmt], 'n': few(max(10, N // 10), 2), 'variants': 'cycle', 'photo': {'id': 'test-portrait', 'treatment': tr, 'place': None}})
                if not SMALL and r['photos'] < r['count'] * 0.9:
                    fail(f'tiles {fmt} photo treatment {tr}: the photo drawn in only {r["photos"]} of {r["count"]}')
            tiles_run(f'{fmt} picked', {'formats': [fmt], 'n': few(max(10, N // 10), 2), 'picks': 'each', 'variants': 'cycle'})
            tiles_run(f'{fmt} each palette', {'formats': [fmt], 'n': few(max(10, N // 10), 1), 'palettes': True, 'variants': 'cycle'})
            # every pairing with its real files, as R21 measured Brutalist's (spec 8.12: a face that does not fit is
            # swapped or dropped): N/10 seed sets x every text variant x light and dark, per pairing
            r = tiles_run(f'{fmt} each pairing, real fonts', {'formats': [fmt], 'n': few(max(4, N // 10), 1), 'pairings': True})
            if r['count'] and pg.evaluate('(o) => window.__rstr.proof.invariants(o).pairings.length', {'styles': ['tiles'], 'formats': [fmt], 'n': 1, 'pairings': True, 'variants': 'cycle'}) != len(pg.evaluate('() => window.__rstr.fonts.pairings("tiles")')):
                fail(f'tiles {fmt}: not every pairing drew with its own fonts')
            for level in ['light', 'full']:
                tiles_run(f'{fmt} marks {level}', {'formats': [fmt], 'n': few(max(20, N // 4), 7), 'variants': 'cycle', 'marks': level, 'photo': {'id': 'test-portrait', 'treatment': None, 'place': None}})
            # review R38 S2: with a logo (the test SVG and PNG), the logo inside one tile, in a colour tile where one has
            # room, and 9.2 (the logo's own rules among them)
            for kind in ['svg', 'png']:
                pg.evaluate('([k, i]) => window.__rstr.logo.test(k, i)', [kind, 'test-logo-' + kind])
                tiles_run(f'{fmt} logo {kind}', {'formats': [fmt], 'n': few(max(20, N // 4), 7), 'variants': 'cycle', 'logo': {'id': 'test-logo-' + kind, 'colour': None, 'place': None, 'size': 'm'}, **({'photo': {'id': 'test-portrait', 'treatment': None, 'place': None}} if kind == 'png' else {})})
            # eight layers of every level: drawn or flagged, nothing under 24 px, the flagged share under its ceiling
            r = pg.evaluate('(o) => window.__rstr.proof.eightLayers(o)', {'format': fmt, 'n': few(max(12, N // 8), 6)})
            share = r['flagged'] / max(1, r['layers'])
            print(f'tiles {fmt} eight layers of every level: {r["designs"]} designs, {r["layers"]} layers, {r["flagged"]} flagged ({100 * share:.1f}%, ceiling {100 * TILES_FLAG_CEILING:.0f}%), smallest text {r["minPx"]:.1f} px, {r["neither"]} neither drawn nor flagged, {len(r["failures"])} failing')
            if not SMALL and share > TILES_FLAG_CEILING:
                fail(f'tiles {fmt}: eight layers flag {100 * share:.1f}%, over the ceiling of {100 * TILES_FLAG_CEILING:.0f}%')
            if r['minPx'] < 24 - 1e-6:
                fail(f'tiles {fmt}: text set at {r["minPx"]:.1f} px, under 24')
            if r['neither']:
                fail(f'tiles {fmt}: {r["neither"]} layers neither drawn nor flagged')
            for f in r['failures'][:5]:
                fail(f'tiles {fmt} eight layers: ' + '; '.join(f['failures'][:4]), f['spec'])
            # the photo on pixels: whatever it paints lies inside its tile
            leaks = n_ph = n_items = 0
            # review R38 M1: 50 designs per format at N = 200 (was 10)
            for i in range(few(max(6, N // 4), 3)):
                spec = pg.evaluate('([f, i]) => { const x = window.__rstr.spec(); x.style = "tiles"; x.format = f; x.mode = i % 2 ? "dark" : "light"; x.marks = i % 3 ? "off" : "light"; x.finish = "clean"; x.params = {}; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null, elements: null, mood: null, energy: null}; x.photo = {id: i % 2 ? "test-landscape" : "test-portrait", treatment: null, place: null, focus: {x: (i % 5) / 4, y: (i % 3) / 2}, ...(i % 3 === 2 ? {more: [{id: i % 2 ? "test-portrait" : "test-landscape", treatment: null}, {id: "test-square", treatment: null, focus: {x: 0.9, y: 0.1}}, {id: "test-tall", treatment: null}]} : {})}; x.seeds = {layout: 9100 + i * 7919, colour: 9200 + i, graphic: 9300 + i * 31, type: 9400 + i}; return x; }', [fmt, i])
                r = pg.evaluate('(s) => window.__rstr.tilePhotoLeak(s)', spec)
                n_ph += 1 if r["photos"] else 0
                n_items += r["photos"]
                if r['outside']:
                    leaks += 1
                    fail(f'tiles {fmt}: the photo changed {r["outside"]} pixels outside its tile', spec)
                if r['photos'] and not r['inside']:
                    fail(f'tiles {fmt}: the photo drew nothing in its tile', spec)
                a = pg.evaluate('(s) => window.__rstr.pixels(s, true)', spec)
                if a != pg.evaluate('(s) => window.__rstr.pixels(s, true)', spec):
                    fail(f'tiles {fmt}: the same spec drew different pixels', spec)
            print(f'tiles {fmt} photo on pixels: {n_ph} designs ({n_items} photos; every third with four), {leaks} with pixels outside the tile; same spec, same pixels')
            # the variety tests of 8.12, through Shuffle's guard
            v = pg.evaluate('([f, n]) => window.__rstr.proof.variety("tiles", f, n)', [fmt, few(300, 60)])
            print(f'tiles {fmt} variety: repeats in 60 {v["repeats60"]}; missing {json.dumps(v["missing"])}; top layout {v["top"]["layout"]} {100 * v["top"]["share"]:.0f}%')
            if not variety_ok(v):
                fail(f'tiles {fmt} variety: {json.dumps(v["pass"])} missing {json.dumps(v["missing"])}')
        if mine('9.3 tiles'):
            # 9.3: the streams apart, light and dark (the type seed moves no tile edge: tile rects are boxes of the Scene)
            r = pg.evaluate('(o) => window.__rstr.proof.independence(o)', {'styles': ['tiles'], 'n': few(max(20, N // 4), 7), 'variants': 'cycle'})
            print(f'9.3 tiles  streams, light and dark: {r["count"]} designs, {len(r["failures"])} failing; the type seed moved text in {r["typeMoved"]}')
            for f in r['failures'][:5]:
                fail(f'9.3 tiles: {f["facet"]}', f['spec'])
        # text far too long for any tiling still draws a legal design
        long = ' '.join(['Antidisestablishmentarianism'] * 14)
        for fmt in FORMATS:
            if not mine(f'tiles over-long {fmt}'):
                continue
            for i in range(6):
                spec = pg.evaluate('([f, i, L]) => { const x = window.__rstr.spec(); x.style = "tiles"; x.format = f; x.seeds = {layout: 100 + i, colour: 200 + i, graphic: 300 + i, type: 400 + i}; const by = (lv) => x.text.find((l) => l.level === lv); by("headline").v = L; by("subhead").v = L; by("caption").v = L; by("data").v = [{k: L, v: L}, {k: "When", v: L}, {k: "X", v: "Y"}]; return x; }', [fmt, i, long])
                f = pg.evaluate('(s) => window.__rstr.check(s)', spec)
                if f:
                    fail(f'tiles over-long {fmt}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f[:4]), spec)
        print(f'tiles: {time.time() - t9:.0f} s')
    if part_on('bauhaus'):
        # row R33 (spec 8.13, 9.2 to 9.4): Bauhaus with the real fonts
        tb = time.time()
        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-portrait', 3000, 4000, 7])
        def bh_run(label, o, fallbacks_ok=0):
            o = {'styles': ['bauhaus'], **o}
            r = pg.evaluate('(o) => window.__rstr.proof.invariants(o)', o)
            print(f'bauhaus {label}: {r["count"]} designs, {r["fallbacks"]} fallbacks, {len(r["failures"])} failing')
            if r['fallbacks'] > fallbacks_ok:
                fail(f'bauhaus {label}: {r["fallbacks"]} fallbacks', r['fallbackSpecs'][0] if r['fallbackSpecs'] else None)
            for f in r['failures'][:5]:
                fail(f'bauhaus {label}: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:4]), f['spec'])
            return r
        for fmt in FORMATS:
            for d in ['dessau', 'neue']:
                # 9.2 per format, mode and dialect: N seed sets, light and dark, every text variant
                bh_run(f'{fmt} {d}', {'formats': [fmt], 'n': N, 'pick': {'dialect': d}})
            # the test photo in each treatment
            for tr in TREATMENTS[:-1]:
                bh_run(f'{fmt} photo {tr}', {'formats': [fmt], 'n': few(max(10, N // 10), 2), 'variants': 'cycle', 'photo': {'id': 'test-portrait', 'treatment': tr, 'place': None}})
            bh_run(f'{fmt} photo unpinned', {'formats': [fmt], 'n': few(max(20, N // 4), 7), 'variants': 'cycle', 'photo': {'id': 'test-portrait', 'treatment': None, 'place': None}})
            bh_run(f'{fmt} picked', {'formats': [fmt], 'n': few(max(10, N // 10), 2), 'picks': 'each', 'variants': 'cycle'})
            bh_run(f'{fmt} each palette', {'formats': [fmt], 'n': few(max(10, N // 10), 1), 'palettes': True, 'variants': 'cycle'})
            # every pairing with its real files, as R21 measured (spec 8.13: a face that does not fit is swapped or dropped)
            r = bh_run(f'{fmt} each pairing, real fonts', {'formats': [fmt], 'n': few(max(4, N // 10), 1), 'pairings': True})
            if len(r['pairings']) != len(pg.evaluate('() => window.__rstr.fonts.pairings("bauhaus")')):
                fail(f'bauhaus {fmt}: not every pairing drew with its own fonts: {r["pairings"]}')
            for level in ['light', 'full']:
                bh_run(f'{fmt} marks {level}', {'formats': [fmt], 'n': few(max(20, N // 4), 7), 'variants': 'cycle', 'marks': level})
            for kind in ['svg', 'png']:
                pg.evaluate('([k, i]) => window.__rstr.logo.test(k, i)', [kind, 'test-logo-' + kind])
                bh_run(f'{fmt} logo {kind}', {'formats': [fmt], 'n': few(max(20, N // 4), 7), 'variants': 'cycle', 'logo': {'id': 'test-logo-' + kind, 'colour': None, 'place': None, 'size': 'm'}})
            # the variety tests of 8.0, both dialects counted, and each dialect alone over 60
            v = pg.evaluate('([f, n]) => window.__rstr.proof.variety("bauhaus", f, n)', [fmt, few(300, 60)])
            print(f'bauhaus {fmt} variety: repeats in 60 {v["repeats60"]}; missing {json.dumps(v["missing"])}; top layout {v["top"]["layout"]} {100 * v["top"]["share"]:.0f}%')
            if not variety_ok(v):
                fail(f'bauhaus {fmt} variety: {json.dumps(v["pass"])} missing {json.dumps(v["missing"])}')
            for d in ['dessau', 'neue']:
                v = pg.evaluate('([f, d]) => window.__rstr.proof.variety("bauhaus", f, 60, {dialect: d})', [fmt, d])
                if not v['pass']['sixty']:
                    fail(f'bauhaus {fmt} {d} alone: {v["repeats60"]} repeats in 60 shuffles')
        # 9.3: the streams apart, light and dark: plain, with the photo and with the logo. The type seed may move the photo
        # or the logo only within their bounds (spec 9.3); every other facet fails (review R33 S1: these moves are counted
        # apart, so they neither pass unseen nor hide another failure)
        pg.evaluate('([k, i]) => window.__rstr.logo.test(k, i)', ['svg', 'test-logo-svg'])
        for what, o in [('', {}), ('photo', {'photo': {'id': 'test-portrait', 'treatment': None, 'place': None}}), ('logo', {'logo': {'id': 'test-logo-svg', 'colour': None, 'place': None, 'size': 'm'}})]:
            r = pg.evaluate('(o) => window.__rstr.proof.independence(o)', {'styles': ['bauhaus'], 'n': few(max(20, N // 4), 7), 'variants': 'cycle', **o})
            moves = {k: [f for f in r['failures'] if f['facet'] == f'type moved the {k}'] for k in BAUHAUS_TYPE_MOVES}
            other = [f for f in r['failures'] if f['facet'] not in [f'type moved the {k}' for k in moves]]
            print(f'9.3 bauhaus {what + " " if what else ""}streams, light and dark: {r["count"]} designs, {len(other)} failing; the type seed moved the photo in {len(moves["photo"])}, the logo in {len(moves["logo"])}, text in {r["typeMoved"]}')
            for f in other[:5]:
                fail(f'9.3 bauhaus {what}: {f["facet"]}', f['spec'])
            for k, fs in moves.items():
                if len(fs) > BAUHAUS_TYPE_MOVES[k]:
                    fail(f'9.3 bauhaus {what}: the type seed moved the {k} in {len(fs)} of {r["count"]}, over the bound of {BAUHAUS_TYPE_MOVES[k]}', fs[0]['spec'])
        # the mood shares (spec 10.4): the layout seed's draw over 600 shuffles per mood
        shares = pg.evaluate("""() => { const out = {}; for (const [m, d] of [['geometric', 'dessau'], ['clean', 'neue'], ['textonly', 'neue']]) {
            let t = 0; for (let i = 0; i < 600; i++) { const x = window.__rstr.spec(); x.style = 'swiss'; x.seeds = { layout: 77000 + i * 7919, colour: 1, graphic: 2, type: 3 }; x.pick = { ...x.pick, mood: m, energy: 'bold', dialect: null, layout: null, elements: null };
              const s = window.__rstr.moods.layout(x); if (s.style === 'bauhaus' && s.pick.dialect === d) t++; } out[m] = 100 * t / 600; } return out; }""")
        print(f'bauhaus mood shares in 100: Geometric Dessau {shares["geometric"]:.1f} (10), Clean Neue {shares["clean"]:.1f} (20), Text only Neue {shares["textonly"]:.1f} (15)')
        for m, want in [('geometric', 10), ('clean', 20), ('textonly', 15)]:
            if not SMALL and abs(shares[m] - want) > 6:
                fail(f'bauhaus mood {m}: {shares[m]:.1f} in 100, want {want} within 6')
        print(f'bauhaus: {time.time() - tb:.0f} s')
    if part_on('destijl'):
        # row R34 (spec 8.14, 9.2 to 9.4): De Stijl with the real fonts; proof.fields reads 9.2 and the style's own rules
        td = time.time()
        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-portrait', 3000, 4000, 7])
        for kind in ['svg', 'png']:
            pg.evaluate('([k, i]) => window.__rstr.logo.test(k, i)', [kind, 'test-logo-' + kind])
        shown = [0, 0]

        def ds_run(label, o):
            r = pg.evaluate('(o) => window.__rstr.proof.fields(o)', o)
            shown[0] += r['flagged']
            shown[1] += r['layers']
            print(f'destijl {label}: {r["count"]} designs, {r["fallbacks"]} fallbacks, {r["flagged"]} of {r["layers"]} layers flagged, {len(r["failures"])} failing')
            if r['fallbacks']:
                fail(f'destijl {label}: {r["fallbacks"]} fallbacks')
            for f in r['failures'][:5]:
                fail(f'destijl {label}: ' + '; '.join(f['failures'][:4]), f['spec'])
            return r
        ph = lambda tr: {'photo': {'id': 'test-portrait', 'treatment': tr, 'place': None}}
        for fi, fmt in enumerate(FORMATS):
            one = {'formats': [fmt], 'variants': 'cycle'}
            ds_run(fmt, {'formats': [fmt], 'n': N})
            for tr in ['mono', 'duotone', 'halftone', 'threshold', None]:
                ds_run(f'{fmt} photo {tr or "as drawn"}', {**one, 'n': few(max(10, N // 10), 2), **ph(tr)})
            ds_run(f'{fmt} picked', {**one, 'n': few(max(10, N // 10), 2), 'picks': 'each'})
            ds_run(f'{fmt} each palette', {**one, 'n': few(max(10, N // 10), 1), 'palettes': True})
            r = ds_run(f'{fmt} each pairing, real fonts', {'formats': [fmt], 'n': few(max(4, N // 10), 1), 'pairings': True})
            if len(r['pairings']) != len(pg.evaluate('() => window.__rstr.fonts.pairings("destijl")')):
                fail(f'destijl {fmt}: not every pairing drew with its own fonts: {r["pairings"]}')
            for level in ['light', 'full']:
                ds_run(f'{fmt} marks {level}', {**one, 'n': few(max(20, N // 4), 7), 'marks': level})
            for kind in ['svg', 'png']:
                ds_run(f'{fmt} logo {kind}', {**one, 'n': few(max(20, N // 4), 7), 'logo': {'id': 'test-logo-' + kind, 'colour': None, 'place': None, 'size': 'm'}})
            r = ds_run(f'{fmt} layers of every level', {**one, 'n': few(48, 12), 'layers': True})
            # eight layers of each level (spec 8.6): each drawn or flagged, the share under the ceiling measured with the real fonts
            e = pg.evaluate('(o) => window.__rstr.proof.eightLayers(o)', {'format': fmt, 'n': few(25, 3), 'style': 'destijl'})
            share = e['flagged'] / e['layers']
            print(f'destijl {fmt} eight layers of a level: {e["designs"]} designs, {e["flagged"]} of {e["layers"]} layers flagged ({100 * share:.1f}%, ceiling {100 * DESTIJL_FLAGGED:.0f}%), least text {e["minPx"]:.1f} px')
            if e['neither'] or e['minPx'] < 22 - 1e-6 or share > DESTIJL_FLAGGED:
                fail(f'destijl {fmt} eight layers: {e["neither"]} neither drawn nor flagged, least {e["minPx"]:.1f} px, {100 * share:.1f}% flagged')
            for f in e['failures'][:3]:
                fail(f'destijl {fmt} eight layers: ' + '; '.join(f['failures'][:4]), f['spec'])
            v = pg.evaluate('([f, n]) => window.__rstr.proof.variety("destijl", f, n)', [fmt, few(300, 60)])
            print(f'destijl {fmt} variety: repeats in 60 {v["repeats60"]}; missing {json.dumps(v["missing"])}; top layout {v["top"]["layout"]} {100 * v["top"]["share"]:.0f}%')
            if not variety_ok(v):
                fail(f'destijl {fmt} variety: {json.dumps(v["pass"])} missing {json.dumps(v["missing"])}')
        # read on pixels: the photo changes nothing outside its field; colour and ground as drawn, the graphics counted with
        # the fields (the text's ink takes some of the ground, so its floor is 3 points lower than the fields' own)
        n = 0
        for spec in pg.evaluate('(o) => window.__rstr.specs(o)', {'styles': ['destijl'], 'n': few(4, 1), 'variants': 'cycle', **ph(None)}):
            r = pg.evaluate('(s) => window.__rstr.tilePhotoLeak(s)', spec)
            n += r['photos']
            if r['photos'] != 1 or r['outside'] or r['inside'] < 2000:
                fail(f'destijl photo on pixels: {r}', spec)
        most, least = 0, 1
        for spec in pg.evaluate('(o) => window.__rstr.specs(o)', {'styles': ['destijl'], 'n': few(40, 4), 'variants': 'cycle', 'modes': ['light'], 'pick': {'palette': 'destijl-primary'}}):
            r = pg.evaluate('(s) => window.__rstr.shares(s)', spec)
            most, least = max(most, r['colour']), min(least, r['ground'])
            if r['colour'] > 0.35 or r['ground'] < 0.37:
                fail(f'destijl on pixels: colour on {100 * r["colour"]:.0f}%, ground on {100 * r["ground"]:.0f}% of the page', spec)
        print(f'destijl on pixels: {n} photos inside their field; colour on {100 * most:.0f}% of a page at most, ground on {100 * least:.0f}% at least')
        # 9.3, light and dark: plain, with the photo and with the logo
        for what, o in [('', {}), ('photo', ph(None)), ('logo', {'logo': {'id': 'test-logo-svg', 'colour': None, 'place': None, 'size': 'm'}})]:
            r = pg.evaluate('(o) => window.__rstr.proof.independence(o)', {'styles': ['destijl'], 'n': few(max(20, N // 4), 7), 'variants': 'cycle', **o})
            moves = {k: [f for f in r['failures'] if f['facet'] == f'type moved the {k}'] for k in DESTIJL_TYPE_MOVES}
            other = [f for f in r['failures'] if f['facet'] not in [f'type moved the {k}' for k in moves]]
            print(f'9.3 destijl {what + " " if what else ""}streams, light and dark: {r["count"]} designs, {len(other)} failing; the type seed moved the photo in {len(moves["photo"])}, the logo in {len(moves["logo"])}, text in {r["typeMoved"]}')
            for f in other[:5]:
                fail(f'9.3 destijl {what}: {f["facet"]}', f['spec'])
            for k, fs in moves.items():
                if len(fs) > DESTIJL_TYPE_MOVES[k]:
                    fail(f'9.3 destijl {what}: the type seed moved the {k} in {len(fs)} of {r["count"]}, over the bound of {DESTIJL_TYPE_MOVES[k]}', fs[0]['spec'])
        # the mood's share (spec 10.4) over 600 shuffles
        share = pg.evaluate("""() => { let t = 0; for (let i = 0; i < 600; i++) { const x = window.__rstr.spec(); x.style = 'swiss'; x.seeds = { layout: 77000 + i * 7919, colour: 1, graphic: 2, type: 3 }; x.pick = { ...x.pick, mood: 'geometric', energy: 'bold', dialect: null, layout: null, elements: null };
              if (window.__rstr.moods.layout(x).style === 'destijl') t++; } return t / 6; }""")
        print(f'destijl mood share: Geometric {share:.1f} in 100 (10); {shown[0]} of {shown[1]} layers flagged over the part; {time.time() - td:.0f} s')
        if abs(share - 10) > 6:
            fail(f'destijl mood Geometric: {share:.1f} in 100, want 10 within 6')
    if part_on('constructivist'):
        # row R35 (spec 8.15, 9.2 to 9.4): Constructivist with the real fonts; proof.angles reads 9.2 and the style's own rules
        tc = time.time()
        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-portrait', 3000, 4000, 7])
        for kind in ['svg', 'png']:
            pg.evaluate('([k, i]) => window.__rstr.logo.test(k, i)', [kind, 'test-logo-' + kind])
        shown = [0, 0]

        def cv_run(label, o):
            r = pg.evaluate('(o) => window.__rstr.proof.angles(o)', o)
            shown[0] += r['flagged']
            shown[1] += r['layers']
            print(f'constructivist {label}: {r["count"]} designs, {r["fallbacks"]} fallbacks, {r["flagged"]} of {r["layers"]} layers flagged, {len(r["failures"])} failing')
            if r['fallbacks']:
                fail(f'constructivist {label}: {r["fallbacks"]} fallbacks')
            for f in r['failures'][:5]:
                fail(f'constructivist {label}: ' + '; '.join(f['failures'][:4]), f['spec'])
            return r
        ph = lambda tr: {'photo': {'id': 'test-portrait', 'treatment': tr, 'place': None}}
        for fi, fmt in enumerate(FORMATS):
            one = {'formats': [fmt], 'variants': 'cycle'}
            cv_run(fmt, {'formats': [fmt], 'n': N})
            for tr in ['duotone', 'mono', 'halftone', 'threshold', None]:
                cv_run(f'{fmt} photo {tr or "as drawn"}', {**one, 'n': few(max(10, N // 10), 2), **ph(tr)})
            for role in ['box', 'disc', 'band']:
                cv_run(f'{fmt} photo as {role}', {**one, 'n': few(max(10, N // 10), 2), 'photo': {'id': 'test-portrait', 'treatment': None, 'place': {'role': role}}})
            # at each of the four angles each way: the angle asked for is the one drawn
            for a in [15, 30, 45, 60, -15, -30, -45, -60]:
                r = cv_run(f'{fmt} at {a} degrees', {**one, 'n': few(max(10, N // 10), 7), 'params': {'draw.layout': 2, 'draw.paper': 2, 'layout.angle': a}})
                if list(r['angles']) != [str(a)]:
                    fail(f'constructivist {fmt}: asked for {a} degrees, drew {r["angles"]}')
            cv_run(f'{fmt} picked', {**one, 'n': few(max(10, N // 10), 2), 'picks': 'each'})
            cv_run(f'{fmt} each palette', {**one, 'n': few(max(10, N // 10), 1), 'palettes': True})
            r = cv_run(f'{fmt} each pairing, real fonts', {'formats': [fmt], 'n': few(max(4, N // 10), 1), 'pairings': True})
            if len(r['pairings']) != len(pg.evaluate('() => window.__rstr.fonts.pairings("constructivist")')):
                fail(f'constructivist {fmt}: not every pairing drew with its own fonts: {r["pairings"]}')
            for level in ['light', 'full']:
                cv_run(f'{fmt} marks {level}', {**one, 'n': few(max(20, N // 4), 7), 'marks': level})
            for kind in ['svg', 'png']:
                cv_run(f'{fmt} logo {kind}', {**one, 'n': few(max(20, N // 4), 7), 'logo': {'id': 'test-logo-' + kind, 'colour': None, 'place': None, 'size': 'm'}})
            r = cv_run(f'{fmt} layers of every level', {**one, 'n': few(48, 12), 'layers': True})
            # eight layers of each level (spec 8.6): each drawn or flagged, the share under the ceiling measured with the real fonts
            e = pg.evaluate('(o) => window.__rstr.proof.eightLayers(o)', {'format': fmt, 'n': few(25, 3), 'style': 'constructivist'})
            share = e['flagged'] / e['layers']
            print(f'constructivist {fmt} eight layers of a level: {e["designs"]} designs, {e["flagged"]} of {e["layers"]} layers flagged ({100 * share:.1f}%, ceiling {100 * CONSTRUCTIVIST_FLAGGED:.0f}%), least text {e["minPx"]:.1f} px')
            if e['neither'] or e['minPx'] < 22 - 1e-6 or share > CONSTRUCTIVIST_FLAGGED:
                fail(f'constructivist {fmt} eight layers: {e["neither"]} neither drawn nor flagged, least {e["minPx"]:.1f} px, {100 * share:.1f}% flagged')
            for f in e['failures'][:3]:
                fail(f'constructivist {fmt} eight layers: ' + '; '.join(f['failures'][:4]), f['spec'])
            v = pg.evaluate('([f, n]) => window.__rstr.proof.variety("constructivist", f, n)', [fmt, few(300, 60)])
            print(f'constructivist {fmt} variety: repeats in 60 {v["repeats60"]}; missing {json.dumps(v["missing"])}; top layout {v["top"]["layout"]} {100 * v["top"]["share"]:.0f}%')
            if not variety_ok(v):
                fail(f'constructivist {fmt} variety: {json.dumps(v["pass"])} missing {json.dumps(v["missing"])}')
        # 9.3, light and dark: plain, with the photo and with the logo
        for what, o in [('', {}), ('photo', ph(None)), ('logo', {'logo': {'id': 'test-logo-svg', 'colour': None, 'place': None, 'size': 'm'}})]:
            r = pg.evaluate('(o) => window.__rstr.proof.independence(o)', {'styles': ['constructivist'], 'n': few(max(20, N // 4), 7), 'variants': 'cycle', **o})
            moves = {k: [f for f in r['failures'] if f['facet'] == f'type moved the {k}'] for k in CONSTRUCTIVIST_TYPE_MOVES}
            other = [f for f in r['failures'] if f['facet'] not in [f'type moved the {k}' for k in moves]]
            print(f'9.3 constructivist {what + " " if what else ""}streams, light and dark: {r["count"]} designs, {len(other)} failing; the type seed moved the photo in {len(moves["photo"])}, the logo in {len(moves["logo"])}, text in {r["typeMoved"]}')
            for f in other[:5]:
                fail(f'9.3 constructivist {what}: {f["facet"]}', f['spec'])
            for k, fs in moves.items():
                if len(fs) > CONSTRUCTIVIST_TYPE_MOVES[k]:
                    fail(f'9.3 constructivist {what}: the type seed moved the {k} in {len(fs)} of {r["count"]}, over the bound of {CONSTRUCTIVIST_TYPE_MOVES[k]}', fs[0]['spec'])
        # the mood's share (spec 10.4) over 600 shuffles
        share = pg.evaluate("""() => { let t = 0; for (let i = 0; i < 600; i++) { const x = window.__rstr.spec(); x.style = 'swiss'; x.seeds = { layout: 77000 + i * 7919, colour: 1, graphic: 2, type: 3 }; x.pick = { ...x.pick, mood: 'geometric', energy: 'bold', dialect: null, layout: null, elements: null };
              if (window.__rstr.moods.layout(x).style === 'constructivist') t++; } return t / 6; }""")
        print(f'constructivist mood share: Geometric {share:.1f} in 100 (10); {shown[0]} of {shown[1]} layers flagged over the part; {time.time() - tc:.0f} s')
        if abs(share - 10) > 6:
            fail(f'constructivist mood Geometric: {share:.1f} in 100, want 10 within 6')

    if part_on('artdeco'):
        # row R36 (spec 8.16, 9.2 to 9.4): Art Deco with the real fonts; proof.axis reads 9.2 and the style's own rules
        tc = time.time()
        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-portrait', 3000, 4000, 7])
        for kind in ['svg', 'png']:
            pg.evaluate('([k, i]) => window.__rstr.logo.test(k, i)', [kind, 'test-logo-' + kind])
        shown = [0, 0]

        def ad_run(label, o):
            r = pg.evaluate('(o) => window.__rstr.proof.axis(o)', o)
            shown[0] += r['flagged']
            shown[1] += r['layers']
            print(f'artdeco {label}: {r["count"]} designs, {r["fallbacks"]} fallbacks, {r["flagged"]} of {r["layers"]} layers flagged, {len(r["failures"])} failing')
            if r['fallbacks']:
                fail(f'artdeco {label}: {r["fallbacks"]} fallbacks')
            for f in r['failures'][:5]:
                fail(f'artdeco {label}: ' + '; '.join(f['failures'][:4]), f['spec'])
            return r
        ph = lambda tr: {'photo': {'id': 'test-portrait', 'treatment': tr, 'place': None}}
        for fi, fmt in enumerate(FORMATS):
            one = {'formats': [fmt], 'variants': 'cycle'}
            ad_run(fmt, {'formats': [fmt], 'n': N})
            for tr in ['duotone', 'mono', 'posterise', 'colour', None]:
                ad_run(f'{fmt} photo {tr or "as drawn"}', {**one, 'n': few(max(10, N // 10), 2), **ph(tr)})
            # each frame, tracking and shape: the frame asked for is the one drawn
            for f in ['none', 'line', 'double', 'stepped']:
                r = ad_run(f'{fmt} frame {f}', {**one, 'n': few(max(10, N // 10), 7), 'params': {'draw.layout': 2, 'draw.paper': 2, 'layout.frame': f}})
                if list(r['frames']) != [f]:
                    fail(f'artdeco {fmt}: asked for the frame {f}, drew {r["frames"]}')
            for t in few_of([0.06, 0.1, 0.15, 0.2, 0.3], fi):
                ad_run(f'{fmt} tracking {t}', {**one, 'n': few(max(10, N // 10), 7), 'params': {'draw.layout': 2, 'draw.paper': 2, 'type.track': t}})
            ad_run(f'{fmt} lines of one width', {**one, 'n': few(max(10, N // 10), 7), 'params': {'draw.layout': 2, 'draw.paper': 2, 'type.shape': 'measure'}})
            # the centred family on pixels: text off, marks off, no photo and no logo, the left half is the right one reflected
            r = pg.evaluate(MIRROR_JS, [fmt, few(100, 12)])
            print(f'artdeco {fmt} mirror: {r["n"]} designs, the least {100 * r["least"]:.2f}% of pixels alike within 8 levels (99.5); without the mirror {100 * r["plain"]:.1f}%')
            if r['least'] < 0.995:
                fail(f'artdeco {fmt}: only {100 * r["least"]:.2f}% of pixels are mirrored', r['spec'])
            if r['plain'] > 0.99:
                fail(f'artdeco {fmt}: the mirror test sees nothing: {100 * r["plain"]:.1f}% without the mirror')
            ad_run(f'{fmt} picked', {**one, 'n': few(max(10, N // 10), 2), 'picks': 'each'})
            ad_run(f'{fmt} each palette', {**one, 'n': few(max(10, N // 10), 1), 'palettes': True})
            r = ad_run(f'{fmt} each pairing, real fonts', {'formats': [fmt], 'n': few(max(4, N // 10), 1), 'pairings': True})
            if len(r['pairings']) != len(pg.evaluate('() => window.__rstr.fonts.pairings("artdeco")')):
                fail(f'artdeco {fmt}: not every pairing drew with its own fonts: {r["pairings"]}')
            for level in ['light', 'full']:
                ad_run(f'{fmt} marks {level}', {**one, 'n': few(max(20, N // 4), 7), 'marks': level})
            for kind in ['svg', 'png']:
                ad_run(f'{fmt} logo {kind}', {**one, 'n': few(max(20, N // 4), 7), 'logo': {'id': 'test-logo-' + kind, 'colour': None, 'place': None, 'size': 'm'}})
            # a photo and a logo together in every layout, a wide one and a square one, which left no room at 1:1 (review R36 E1)
            pg.evaluate('() => window.__rstr.logo.test("square", "test-logo-square")')
            for kind in ['png', 'square']:
                ad_run(f'{fmt} photo and logo {kind}', {**one, 'n': few(max(10, N // 10), 2), 'picks': 'each', **ph(None), 'logo': {'id': 'test-logo-' + kind, 'colour': None, 'place': None, 'size': 'l'}})
            r = ad_run(f'{fmt} layers of every level', {**one, 'n': few(48, 12), 'layers': True})
            # eight layers of each level (spec 8.6): each drawn or flagged, the share under the ceiling measured with the real fonts
            e = pg.evaluate('(o) => window.__rstr.proof.eightLayers(o)', {'format': fmt, 'n': few(25, 3), 'style': 'artdeco'})
            share = e['flagged'] / e['layers']
            print(f'artdeco {fmt} eight layers of a level: {e["designs"]} designs, {e["flagged"]} of {e["layers"]} layers flagged ({100 * share:.1f}%, ceiling {100 * ARTDECO_FLAGGED:.0f}%), least text {e["minPx"]:.1f} px')
            if e['neither'] or e['minPx'] < 22 - 1e-6 or share > ARTDECO_FLAGGED:
                fail(f'artdeco {fmt} eight layers: {e["neither"]} neither drawn nor flagged, least {e["minPx"]:.1f} px, {100 * share:.1f}% flagged')
            for f in e['failures'][:3]:
                fail(f'artdeco {fmt} eight layers: ' + '; '.join(f['failures'][:4]), f['spec'])
            v = pg.evaluate('([f, n]) => window.__rstr.proof.variety("artdeco", f, n)', [fmt, few(300, 60)])
            print(f'artdeco {fmt} variety: repeats in 60 {v["repeats60"]}; missing {json.dumps(v["missing"])}; top layout {v["top"]["layout"]} {100 * v["top"]["share"]:.0f}%')
            if not variety_ok(v):
                fail(f'artdeco {fmt} variety: {json.dumps(v["pass"])} missing {json.dumps(v["missing"])}')
        # 9.3, light and dark: plain, with the photo and with the logo
        for what, o in [('', {}), ('photo', ph(None)), ('logo', {'logo': {'id': 'test-logo-svg', 'colour': None, 'place': None, 'size': 'm'}})]:
            r = pg.evaluate('(o) => window.__rstr.proof.independence(o)', {'styles': ['artdeco'], 'n': few(max(20, N // 4), 7), 'variants': 'cycle', **o})
            moves = {k: [f for f in r['failures'] if f['facet'] == f'type moved the {k}'] for k in ARTDECO_TYPE_MOVES}
            other = [f for f in r['failures'] if f['facet'] not in [f'type moved the {k}' for k in moves]]
            print(f'9.3 artdeco {what + " " if what else ""}streams, light and dark: {r["count"]} designs, {len(other)} failing; the type seed moved the photo in {len(moves["photo"])}, the logo in {len(moves["logo"])}, text in {r["typeMoved"]}')
            for f in other[:5]:
                fail(f'9.3 artdeco {what}: {f["facet"]}', f['spec'])
            for k, fs in moves.items():
                if len(fs) > ARTDECO_TYPE_MOVES[k]:
                    fail(f'9.3 artdeco {what}: the type seed moved the {k} in {len(fs)} of {r["count"]}, over the bound of {ARTDECO_TYPE_MOVES[k]}', fs[0]['spec'])
        # the mood's share (spec 10.4) over 600 shuffles
        share = pg.evaluate("""() => { let t = 0; for (let i = 0; i < 600; i++) { const x = window.__rstr.spec(); x.style = 'swiss'; x.seeds = { layout: 77000 + i * 7919, colour: 1, graphic: 2, type: 3 }; x.pick = { ...x.pick, mood: 'geometric', energy: 'bold', dialect: null, layout: null, elements: null };
              if (window.__rstr.moods.layout(x).style === 'artdeco') t++; } return t / 6; }""")
        print(f'artdeco mood share: Geometric {share:.1f} in 100 (10); {shown[0]} of {shown[1]} layers flagged over the part; {time.time() - tc:.0f} s')
        if abs(share - 10) > 6:
            fail(f'artdeco mood Geometric: {share:.1f} in 100, want 10 within 6')

    if part_on('punk'):
        # row R37 (spec 8.17, 9.2 to 9.4): Punk / Zine with the real fonts, the six cut faces with them; proof.punk reads 9.2 and the style's own rules
        tc = time.time()
        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-portrait', 3000, 4000, 7])
        for kind in ['svg', 'png', 'square']:
            pg.evaluate('([k, i]) => window.__rstr.logo.test(k, i)', [kind, 'test-logo-' + kind])
        shown, NOW = [0, 0], {'draw.layout': 2, 'draw.paper': 2}

        def pk_run(label, o):
            r = pg.evaluate('(o) => window.__rstr.proof.punk(o)', o)
            shown[0] += r['flagged']
            shown[1] += r['layers']
            print(f'punk {label}: {r["count"]} designs ({json.dumps(r["letterings"])}), {r["fallbacks"]} fallbacks, {r["flagged"]} of {r["layers"]} layers flagged, {len(r["failures"])} failing')
            if r['fallbacks']:
                fail(f'punk {label}: {r["fallbacks"]} fallbacks')
            for f in r['failures'][:5]:
                fail(f'punk {label}: ' + '; '.join(f['failures'][:4]), f['spec'])
            return r
        ph = lambda tr: {'photo': {'id': 'test-portrait', 'treatment': tr, 'place': None}}
        pk_spec = '([f, n, fin, l]) => { const x = window.__rstr.spec(); x.style = "punk"; x.format = f; x.mode = n % 2 ? "dark" : "light"; x.finish = fin; x.marks = "off"; x.photo = null; x.logo = undefined; x.params = {"draw.layout": 2, "draw.paper": 2, "type.lettering": l}; x.pick = {...x.pick, mood: null, palette: null, layout: null, motif: null, elements: null, pairing: null, dialect: null}; x.seeds = {layout: 4100 + n * 7919, colour: 4200 + n * 104729, graphic: 4300 + n * 1299709, type: 4400 + n * 15485863}; return x; }'
        for fi, fmt in enumerate(FORMATS):
            one = {'formats': [fmt], 'variants': 'cycle'}
            pk_run(fmt, {'formats': [fmt], 'n': N})
            for l in ['ransom', 'scrawl']:
                pk_run(f'{fmt} {l}', {**one, 'n': few(max(20, N // 4), 7), 'params': {**NOW, 'type.lettering': l}})
            for tr in ['threshold', 'halftone', 'dither', 'mono', None]:
                pk_run(f'{fmt} photo {tr or "as drawn"}', {**one, 'n': few(max(10, N // 10), 2), **ph(tr)})
            for t in ['none', 'tilt']:
                pk_run(f'{fmt} turn {t}', {**one, 'n': few(max(10, N // 10), 7), 'params': {**NOW, 'layout.transform': t}})
            for v in few_of([0, 0.15, 0.25, 0.4, 0.5], fi):
                pk_run(f'{fmt} lower case {v}', {**one, 'n': few(max(10, N // 10), 7), 'params': {**NOW, 'type.flip': v}})
            pk_run(f'{fmt} picked', {**one, 'n': few(max(10, N // 10), 2), 'picks': 'each'})
            pk_run(f'{fmt} each palette', {**one, 'n': few(max(10, N // 10), 1), 'palettes': True})
            r = pk_run(f'{fmt} each pairing, real fonts', {'formats': [fmt], 'n': few(max(4, N // 10), 1), 'pairings': True})
            if len(r['pairings']) != len(pg.evaluate('() => window.__rstr.fonts.pairings("punk")')):
                fail(f'punk {fmt}: not every pairing drew with its own fonts: {r["pairings"]}')
            for level in ['light', 'full']:
                pk_run(f'{fmt} marks {level}', {**one, 'n': few(max(20, N // 4), 7), 'marks': level})
            for kind in ['svg', 'png']:
                pk_run(f'{fmt} logo {kind}', {**one, 'n': few(max(20, N // 4), 7), 'logo': {'id': 'test-logo-' + kind, 'colour': None, 'place': None, 'size': 'm'}})
            for kind in ['png', 'square']:
                pk_run(f'{fmt} photo and logo {kind}', {**one, 'n': few(max(10, N // 10), 2), 'picks': 'each', **ph(None), 'logo': {'id': 'test-logo-' + kind, 'colour': None, 'place': None, 'size': 'l'}})
            pk_run(f'{fmt} layers of every level', {**one, 'n': few(48, 12), 'layers': True})
            e = pg.evaluate('(o) => window.__rstr.proof.eightLayers(o)', {'format': fmt, 'n': few(25, 3), 'style': 'punk'})
            share = e['flagged'] / e['layers']
            print(f'punk {fmt} eight layers of a level: {e["designs"]} designs, {e["flagged"]} of {e["layers"]} layers flagged ({100 * share:.1f}%, ceiling {100 * PUNK_FLAGGED:.0f}%), least text {e["minPx"]:.1f} px')
            if e['neither'] or e['minPx'] < 22 - 1e-6 or share > PUNK_FLAGGED:
                fail(f'punk {fmt} eight layers: {e["neither"]} neither drawn nor flagged, least {e["minPx"]:.1f} px, {100 * share:.1f}% flagged')
            for f in e['failures'][:3]:
                fail(f'punk {fmt} eight layers: ' + '; '.join(f['failures'][:4]), f['spec'])
            v = pg.evaluate('([f, n]) => window.__rstr.proof.variety("punk", f, n)', [fmt, few(300, 60)])
            print(f'punk {fmt} variety: repeats in 60 {v["repeats60"]}; missing {json.dumps(v["missing"])}; top layout {v["top"]["layout"]} {100 * v["top"]["share"]:.0f}%')
            if not variety_ok(v):
                fail(f'punk {fmt} variety: {json.dumps(v["pass"])} missing {json.dumps(v["missing"])}')
            # the copier's pass takes no word under its contrast (as 8.2); the finishes, with what the guard put back
            words = under = 0
            for n in range(few(30, 3)):
                spec = pg.evaluate(pk_spec, [fmt, n, 'clean', ['ransom', 'scrawl'][n % 2]])
                r = pg.evaluate('(s) => window.__rstr.copierProof(s)', spec)
                words += r['words']
                # 8.17: the pass takes no text item under 3:1
                bad = [q for q in r['low'] if q['ratio'] < 3]
                under += len(r['low'])
                if bad:
                    fail(f'punk {fmt} copier: under 3:1 with the pass {bad[:3]}', spec)
            print(f'punk {fmt} copier: {words} text items read with the pass and without it; none under 3:1; {under} cells under the ratio of spec 5 with the pass alone')
            back = {}
            for fin in ['grain', 'grunge', 'vhs', 'glitch']:
                back[fin] = [0, 0]
                for n in range(few(25, 2)):
                    spec = pg.evaluate(pk_spec, [fmt, n, fin, ['ransom', 'scrawl'][n % 2]])
                    r = pg.evaluate('(s) => window.__rstr.finishProof(s)', spec)
                    back[fin][0] += r['restored']
                    back[fin][1] += r['items']
                    if r['low']:
                        fail(f'punk {fmt} {fin}: too low after the finish: {r["low"][:3]}', spec)
            print(f'punk {fmt} finishes: the guard put back ' + ', '.join(f'{k} {a} of {z} ({100 * a / max(1, z):.1f}%)' for k, (a, z) in back.items()))
            for k, (a, z) in back.items():
                if not SMALL and a >= 0.05 * z:
                    fail(f'punk {fmt} {k}: the guard put back {a} of {z} text items (5% or more)')
        # 9.3, light and dark: plain, with the photo and with the logo
        for what, o in [('', {}), ('photo', ph(None)), ('logo', {'logo': {'id': 'test-logo-svg', 'colour': None, 'place': None, 'size': 'm'}})]:
            r = pg.evaluate('(o) => window.__rstr.proof.independence(o)', {'styles': ['punk'], 'n': few(max(20, N // 4), 7), 'variants': 'cycle', **o})
            moves = {k: [f for f in r['failures'] if f['facet'] == f'type moved the {k}'] for k in PUNK_TYPE_MOVES}
            other = [f for f in r['failures'] if f['facet'] not in [f'type moved the {k}' for k in moves]]
            print(f'9.3 punk {what + " " if what else ""}streams, light and dark: {r["count"]} designs, {len(other)} failing; the type seed moved the photo in {len(moves["photo"])}, the logo in {len(moves["logo"])}, text in {r["typeMoved"]}')
            for f in other[:5]:
                fail(f'9.3 punk {what}: {f["facet"]}', f['spec'])
            for k, fs in moves.items():
                if len(fs) > PUNK_TYPE_MOVES[k]:
                    fail(f'9.3 punk {what}: the type seed moved the {k} in {len(fs)} of {r["count"]}, over the bound of {PUNK_TYPE_MOVES[k]}', fs[0]['spec'])
        # the mood's share (spec 10.4) over 600 shuffles
        share = pg.evaluate("""() => { let t = 0; for (let i = 0; i < 600; i++) { const x = window.__rstr.spec(); x.style = 'swiss'; x.seeds = { layout: 77000 + i * 7919, colour: 1, graphic: 2, type: 3 }; x.pick = { ...x.pick, mood: 'raw', energy: 'bold', dialect: null, layout: null, elements: null };
              if (window.__rstr.moods.layout(x).style === 'punk') t++; } return t / 6; }""")
        print(f'punk mood share: Raw {share:.1f} in 100 (30); {shown[0]} of {shown[1]} layers flagged over the part; {time.time() - tc:.0f} s')
        if abs(share - 30) > 6:
            fail(f'punk mood Raw: {share:.1f} in 100, want 30 within 6')
    if part_on('export'):
        exportcheck.run(pg, fail)
    if part_on('strips'):
        exportcheck.strips(pg, fail)
    # spec 6: online loading, the cache, the 4 s wait, the note, and no layout with a fallback face
    t0 = time.time()
    # row R32 (spec 8.11, 9.4): Japanese text with the real fonts; a design with no Japanese requests no Japanese file
    if part_on('japanese'):
        jpcheck.run(b, url, pg, N, fail, open_app)
    skipped = fontcheck.run(b, url, pg, few(max(4, N // 25), 1), fail, bundled=bundled) if part_on('fonts') else 0
    print(f'font checks took {time.time() - t0:.0f} s')
    if errors:
        fail('page errors: ' + '; '.join(errors[:3]))
    pg.close()

    # row R16 (spec 9.4): the A3 print render in a fresh page, its time and peak memory
    if part_on('bench'):
        exportcheck.bench(b, url, fail, open_app)

    # the frame and Simple mode at both phone sizes (spec 10, row R4)
    if part_on('app'):
        # the longest first, so that no copy begins one when the others are done. Rows R30 and R33: moods and Bauhaus, below too
        for f in (appcheck.run, appcheck.run_moods):
            if mine(f.__name__):
                f(b, url, fail)
        # row R28: the full-size preview
        appcheck.run_preview(b, url, fail)
        # the parts of `run` that need nothing of the rest: each on a page of its own
        appcheck.run_apart(b, url, fail)
        for f in (appcheck.run_photo, appcheck.run_fullest, appcheck.run_bauhaus, appcheck.run_destijl, appcheck.run_constructivist, appcheck.run_artdeco, appcheck.run_punk, appcheck.run_limits):
            if mine(f.__name__):
                f(b, url, fail)
        # bundle 11 E1: widths measured before a face loaded are not kept
        if mine('fresh measure'):
            appcheck.run_fresh_measure(b, url, fail)
        # item 030: fonts that come after the first drawing
        if mine('late fonts'):
            appcheck.run_late_fonts(b, url, fail)
    if part_on('library'):
        appcheck.run_library(b, url, fail)
    # row R30: Simple's Mood and Colour tabs, the names Simple never shows, an icon on every tab, action and option
    if part_on('moods') and mine('moods in the app') and not part_on('app'):
        appcheck.run_moods(b, url, fail)
    # row R33: the Bauhaus tile, its Dialect control and its three controls; no name of it in Simple
    if part_on('bauhaus') and mine('bauhaus in the app') and not part_on('app'):
        appcheck.run_bauhaus(b, url, fail)
    # row R34: the De Stijl tile and its two controls; no name of it in Simple
    if part_on('destijl') and mine('destijl in the app') and not part_on('app'):
        appcheck.run_destijl(b, url, fail)
    # row R35: the Constructivist tile and its three controls; no name of it in Simple
    if part_on('constructivist') and mine('constructivist in the app') and not part_on('app'):
        appcheck.run_constructivist(b, url, fail)
    # row R36: the Art Deco tile and its four controls; no name of it in Simple
    if part_on('artdeco') and mine('artdeco in the app') and not part_on('app'):
        appcheck.run_artdeco(b, url, fail)
    # row R37: the Punk tile and its four controls, no name of it in Simple; a ransom title waits for its six faces
    if part_on('punk') and mine('punk in the app') and not part_on('app'):
        appcheck.run_punk(b, url, fail)
        fontcheck.ransom_waits(b, url, fail)

done()
# the summary carries the skipped online checks, so a reader of the last line alone sees the gap (review R3 S1)
if fails:
    print(f'smoke: FAILED, {len(fails)} problems' + (f'; {skipped} online checks SKIPPED (not verified)' if skipped else ''))
else:
    print('smoke: passed' + (f' (parts {",".join(PARTS)} only)' if PARTS else '') + (f', {skipped} online checks SKIPPED (not verified)' if skipped else ''))
sys.exit(1 if fails else 0)
