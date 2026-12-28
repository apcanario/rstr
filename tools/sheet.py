"""npm run sheet: contact sheets and app screens to shots/. A person or a reviewer looks at them."""
import base64, io, os, sys
from PIL import Image, ImageDraw
from common import ROOT, browser, idle, open_app, served
from refs import ref_specs
from sheet_lib import blocks, img, strip
import appcheck, fontcheck, graphicsheet
from tiles_sheet import tiles_sheets
from bauhaus_sheet import bauhaus_sheets
from artdeco_sheet import artdeco_sheets
from punk_sheet import punk_sheets
from constructivist_sheet import constructivist_sheets
from destijl_sheet import destijl_sheets

OUT = os.path.join(ROOT, 'shots')
os.makedirs(OUT, exist_ok=True)
REFS = os.path.join(ROOT, 'docs', 'design', 'refs')
STYLES = ['swiss', 'pomo', 'brutal', 'vapor']
FORMATS = ['1:1', '3:4', '9:16', 'A']


BRUTAL_D = {'heavy': None, 'raw': ['document', 'frames', 'clash'], 'neo': ['cards', 'window', 'billboard']}


def brutal_dialect_sheets(pg, out=None):
    """`shots/sheet-brutal-heavy.jpg`, `-raw`, `-neo` (R27)."""
    for d, lays in BRUTAL_D.items():
        rows = []
        for row in range(2):
            cells = []
            for i in range(6):
                n = row * 6 + i
                lay = lays[n % 3] if lays else None
                spec = pg.evaluate('([d, n, f, l]) => { const x = window.__rstr.spec(); x.style = "brutal"; x.format = f; x.mode = (n + Math.floor(n / 4)) % 2 ? "dark" : "light"; x.seeds = {layout: 8100 + n * 7919, colour: 8200 + n * 104729, graphic: 8300 + n * 1299709, type: 8400 + n * 31}; x.pick = {palette: null, pairing: null, motif: null, layout: l, dialect: d, elements: null}; x.params = {}; x.finish = "clean"; x.marks = "off"; return x; }', [d, n, FORMATS[n % len(FORMATS)], lay])
                sc = pg.evaluate('(s) => { const c = window.__rstr.scene(s); return [c.frame, c.transform, c.graphics.slice(0, 2).join("+"), c.palette, c.layout].join(" "); }', spec)
                cells.append((img(pg, spec), sc))
            rows.append(cells)
        strip(rows).save(os.path.join(out or OUT, f'sheet-brutal-{d}.jpg'), quality=85)
        print('wrote', f'shots/sheet-brutal-{d}.jpg')


def mood_quotas(lines, n=12):
    """How many of a row's n cells each recipe line takes: its weight's share, at least one, by largest remainder."""
    tot = sum(l['w'] for l in lines)
    q = [max(1, int(n * l['w'] / tot)) for l in lines]
    rest = sorted(range(len(lines)), key=lambda i: -(n * lines[i]['w'] / tot - int(n * lines[i]['w'] / tot)))
    i = 0
    while sum(q) < n:
        q[rest[i % len(rest)]] += 1
        i += 1
    while sum(q) > n:
        j = max(range(len(q)), key=lambda k: q[k])
        q[j] -= 1
    return q


# the draws of one row: layout seeds stepped from the row's own base until each recipe line has its quota of cells
# (bundle 12 S2: the same four seeds in every row showed only part of each recipe)
MOOD_ROW_JS = '''([m, e, base, quotas, lines]) => {
  const out = [], left = quotas.slice(), fmts = ["1:1", "3:4", "9:16"];
  for (let t = 0; out.length < quotas.reduce((a, b) => a + b, 0) && t < 4000; t++) {
    const k = out.length, x = window.__rstr.spec();
    x.format = fmts[k % 3]; x.mode = Math.floor(k / 3) % 2 ? "dark" : "light";
    x.seeds = {layout: base + t * 7919, colour: base + 100 + t * 104729, graphic: base + 200 + t * 1299709, type: base + 300 + t * 31};
    x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null, elements: null, mood: m, energy: e};
    x.params = {}; x.finish = "clean"; x.marks = "off"; x.photo = null;
    const d = window.__rstr.moods.layout(x);
    const i = lines.findIndex((l) => l.style === d.style && (l.dialect ?? null) === (d.pick.dialect ?? null));
    if (i >= 0 && left[i] > 0) { left[i]--; out.push([i, d]); }
  }
  return out;
}'''


def mood_sheets(pg, out=None):
    """`shots/mood-<name>.jpg` (R30, spec 10.4): one row per energy (Soft, Bold, Wild), twelve designs each in 1:1, 3:4
    and 9:16, light and dark in threes as drawn (then set in recipe order); each design as Simple makes it, the mood's draw written in from its layout seed.
    Bundle 12 S2: each row has its own seeds (base per mood and energy), stepped until every line of the recipe (style
    and dialect) has cells in proportion to its weight, at least one, in recipe order; a header gives the counts.
    Labelled with what it drew. Whether a mood draws what its name says is Pedro's call (H10)."""
    for mi, r in enumerate(pg.evaluate('() => window.__rstr.moods.recipes()')):
        m, lines = r['id'], r['lines']
        quotas = mood_quotas(lines)
        rows, counts = [], []
        for ei, e in enumerate(['soft', 'bold', 'wild']):
            base = 91000 + mi * 1000003 + ei * 70001
            drawn = sorted(pg.evaluate(MOOD_ROW_JS, [m, e, base, quotas, lines]), key=lambda c: c[0])
            got = [sum(1 for i, _ in drawn if i == j) for j in range(len(lines))]
            if got != quotas:
                print(f'PROBLEM mood {m} {e}: recipe lines drawn {got}, wanted {quotas}')
            cells = []
            for i, spec in drawn:
                lab = pg.evaluate('(s) => { const c = window.__rstr.scene(s); return [s.pick.energy, s.style, s.pick.dialect || "", c.layout || "", c.transform, c.palette].join(" "); }', spec)
                cells.append((img(pg, spec), lab))
            rows.append(cells)
            counts.append(f"{e}: " + ', '.join(f"{l['style']} {l['dialect'] or ''} {g}".replace('  ', ' ') for l, g in zip(lines, got)))
        sheet = strip(rows, h=420)
        head = 'recipe: ' + ', '.join(f"{l['style']} {l['dialect'] or ''} {l['w']}".replace('  ', ' ') for l in lines) + '   cells per row: ' + ' | '.join(counts)
        full = Image.new('RGB', (sheet.width, sheet.height + 28), (34, 34, 38))
        ImageDraw.Draw(full).text((12, 8), head, fill=(230, 230, 230))
        full.paste(sheet, (0, 28))
        full.save(os.path.join(out or OUT, f'mood-{m}.jpg'), quality=85)
        print('wrote', f'shots/mood-{m}.jpg', head)


JP_ALL = ['東京の夜', '雨の日の午後、静かな部屋で。', 'ラーメン「一番」', '新しい季節が始まる']
JP_MIXED = ['Tokyo 東京 2026', '夏フェス Summer Night', 'RSTR ポスター展', 'Kyoto（京都）の朝']


def japanese_sheet(pg, out=None):
    """`shots/japanese.jpg` (R32, spec 8.11): a row per voice (gothic, heavy, mincho, rounded), each with designs in the
    pairings that take it: mixed Latin and Japanese titles and all-Japanese titles across; then a row of vertical titles
    in Swiss and a row in Brutalist. Every design waits for its own fonts first. Whether the faces are right is Pedro's call."""
    by_voice = pg.evaluate('() => { const out = {}; for (const s of ["swiss", "brutal", "pomo", "vapor", "tiles"]) for (const id of window.__rstr.fonts.pairings(s)) { const v = window.__rstr.fonts.voiceOf(id); (out[v] = out[v] || []).push([s, id]); } return out; }')
    SPEC = '([s, f, i, pid, title, sub, vert]) => { const x = window.__rstr.spec(); x.style = s; x.format = f; x.mode = i % 3 === 2 ? "dark" : "light"; x.params = vert === null ? {} : {"layout.vertical": vert}; x.finish = "clean"; x.marks = "off"; x.photo = null; x.pick = {palette: null, colours: null, pairing: pid, motif: null, layout: null, dialect: null, elements: null, mood: null, energy: null}; x.seeds = {layout: 5100 + i * 7919, colour: 5200 + i * 31, graphic: 5300 + i * 131, type: 5400 + i}; const by = (lv) => x.text.find((l) => l.level === lv); by("headline").v = title; by("subhead").v = sub; by("caption").v = "入場無料・予約不要"; by("data").v = [{k: "会場", v: "Lisboa"}, {k: "日時", v: "23 Nov 2026"}]; return x; }'
    rows, bad = [], []

    def cell(style, fmt, i, pid, title, vert, label):
        spec = pg.evaluate(SPEC, [style, fmt, i, pid, title, '小さな展示会のお知らせ', vert])
        # a second wait where the first ran out (a slice that failed is fetched again, fonts.ts)
        if not any(pg.evaluate('([s, ms]) => window.__rstr.fonts.ensureSpec(s, ms)', [spec, 30000]) for _ in range(2)):
            bad.append(f'{pid} {title}')
        sc = pg.evaluate('(s) => { const c = window.__rstr.scene(s); return { pairing: c.pairing, vertical: c.items.some((t) => t.kind === "text" && t.slot === "title" && t.vertical), unloaded: window.__rstr.fonts.jpUnloaded(c) }; }', spec)
        if sc['unloaded']:
            bad.append(f'{pid} {title}: {sc["unloaded"][:2]}')
        return (img(pg, spec), f'{label} {style} {sc["pairing"]}' + (' vertical' if sc['vertical'] else ''))

    for vi, voice in enumerate(['gothic', 'heavy', 'mincho', 'rounded']):
        ps = by_voice.get(voice, [])
        family = pg.evaluate('(v) => window.__rstr.fonts.voiceFamily(v)', voice)
        # each row walks the styles its voice serves, one design per style in turn, then the next pairing of each (review
        # R32 S2: the old index reached one pairing for mincho and rounded and only Swiss and Brutalist for the others)
        styles = [s for s in ['swiss', 'brutal', 'pomo', 'vapor', 'tiles'] if any(st == s for st, _ in ps)]
        cells = []
        for j in range(6):
            style = styles[j % len(styles)]
            ids = [pid for st, pid in ps if st == style]
            pid = ids[(j // len(styles) + vi) % len(ids)]
            mixed = j % 2 == 0
            title = (JP_MIXED if mixed else JP_ALL)[(j // 2 + vi) % 4]
            cells.append(cell(style, ['3:4', '1:1', '9:16', 'A'][(j + vi) % 4], vi * 6 + j, pid, title, False, f'{voice} ({family}) {"mixed" if mixed else "all"}:'))
        rows.append(cells)
    for vi, style in enumerate(['swiss', 'brutal']):
        ids = [pid for st, pid in by_voice.get('gothic' if style == 'swiss' else 'heavy', []) if st == style]
        cells = []
        for j in range(6):
            cells.append(cell(style, ['3:4', '1:1', '9:16', 'A'][j % 4], 40 + vi * 6 + j, ids[(j * 7) % len(ids)], JP_ALL[j % 4], True, 'vertical:'))
        rows.append(cells)
    strip(rows, h=420, wrap=True).save(os.path.join(out or OUT, 'japanese.jpg'), quality=85)
    print('wrote shots/japanese.jpg' + (f': {len(bad)} designs drawn without their fonts loaded: {bad[:4]}' if bad else ''))


def logo_sheet(pg, out=None):
    """`shots/logo.jpg` (R31, spec 8.10): one logo (the red and blue test SVG), each style a row of two designs in each of
    the three colour modes: Original, One colour (white in dark, ink in light), By colour (red to ink, blue to accent).
    Labelled with where it went, its size and whether it sits on a plate. Then `shots/logo-png.jpg`, the test PNG the
    same way. Whether the sizes and the plates look right is Pedro's call."""
    for kind, name in [('svg', 'logo'), ('png', 'logo-png')]:
        reg = pg.evaluate('([k, i]) => window.__rstr.logo.test(k, i)', [kind, 'sheet-logo-' + kind])
        a, b2 = reg['colours'][:2]
        rows = []
        for st_i, style in enumerate(STYLES):
            cells = []
            for k, (mode_name, colour) in enumerate([('Original', None), ('One colour', 'one'), ('By colour', {'map': {a: 'ink', b2: 'accent'}})]):
                for j in range(2):
                    n = st_i * 6 + k * 2 + j
                    md = 'dark' if j else 'light'
                    col = ({'one': 'white'} if md == 'dark' else {'one': 'ink'}) if colour == 'one' else colour
                    spec = pg.evaluate('([s, n, md, id, col, size]) => { const x = window.__rstr.spec(); x.style = s; x.format = ["3:4", "1:1", "9:16", "A"][n % 4]; x.mode = md; x.params = {}; x.finish = "clean"; x.marks = "off"; x.photo = null; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null, elements: null, mood: null, energy: null}; x.seeds = {layout: 9600 + n * 7919, colour: 9700 + n * 104729, graphic: 9800 + n * 1299709, type: 9900 + n * 31}; x.logo = {id, colour: col, place: null, size}; return x; }', [style, n, md, 'sheet-logo-' + kind, col, ['m', 'l', 's'][n % 3]])
                    sc = pg.evaluate('(s) => { const c = window.__rstr.scene(s); const L = c.logo || {}; return [L.drawn ? L.at : "no room", L.share ? Math.round(L.share * 100) + "%" : "", L.plate ? "plate" : "", L.note || ""].filter(Boolean).join(" "); }', spec)
                    cells.append((img(pg, spec), f'{mode_name} {md} {sc}'))
            rows.append(cells)
        strip(rows).save(os.path.join(out or OUT, f'{name}.jpg'), quality=85)
        print('wrote', f'shots/{name}.jpg')


def library_sheets(pg, out=None, only=None):
    """`shots/palettes-<shelf>.jpg` for the Movement, Wada, Riso and Chromotome shelves (R29)."""
    def swatched(im, form, roles=('ground', 'ink', 'accent', 'accent2', 'accent3')):
        sw = Image.new('RGB', (im.width, im.height + im.height // 7), (34, 34, 38))
        sw.paste(im, (0, 0))
        d = ImageDraw.Draw(sw)
        w = im.width / len(roles)
        for i, r in enumerate(roles):
            h = form[r].lstrip('#')
            d.rectangle([int(i * w), im.height + 8, int((i + 1) * w) - 8, sw.height], fill=tuple(int(h[j:j + 2], 16) for j in (0, 2, 4)))
        return sw
    for shelf in only or ['movement', 'wada', 'riso', 'chromotome']:
        items = []
        for p in pg.evaluate('(s) => window.__rstr.library.shelf(s)', shelf):
            ims = []
            for style, mode in (('swiss', 'light'), ('swiss', 'dark'), ('brutal', 'light'), ('brutal', 'dark')):
                spec = pg.evaluate('([s, p, md]) => { const x = window.__rstr.spec(); x.style = s; x.format = "3:4"; x.mode = md; x.finish = "clean"; x.marks = "off"; x.photo = null; x.seeds = {layout: 4242, colour: 1, graphic: 5151, type: 6}; x.pick = {palette: p, colours: null, pairing: null, motif: null, layout: s === "swiss" ? "bands" : null, dialect: s === "swiss" ? null : "neo", elements: null}; x.params = {}; return x; }', [style, p['id'], mode])
                im = img(pg, spec)
                if style == 'swiss':
                    im = swatched(im, pg.evaluate('([p, md]) => window.__rstr.library.form(p, md)', [p['id'], mode]))
                else:
                    pad = Image.new('RGB', (im.width, im.height + im.height // 7), (34, 34, 38))
                    pad.paste(im, (0, 0))
                    im = pad
                # kept small at once: a shelf of 158 palettes is 632 full-size images (the kernel stopped the run for memory)
                ims.append(im.resize((int(im.width * 300 / im.height), 300)))
            items.append((ims, f"{p['id']}  ({p['name']})\n{', '.join(p['tags']) or '(no tag)'}  | swiss L D, brutal neo L D"))
        blocks(items).save(os.path.join(out or OUT, f'palettes-{shelf}.jpg'), quality=85)
        print('wrote', f'shots/palettes-{shelf}.jpg', len(items), 'palettes')


fontcheck.require_bundle('sheet')
with served() as url, browser() as b:
    pg, errors = open_app(b, url)
    # R21: every pairing's real fonts from the bundle (tools/fetch_fonts.py), so every sheet draws each pairing in its own faces
    fontcheck.preload(pg, lambda m: print('WARN', m))
    # row R22: a sheet per constructed graphic, twelve cells across its parameter extremes
    graphicsheet.sheets(pg, OUT)
    # row R38: Tiles (spec 8.12): 12 designs per mode, every palette with its fields, one module list shuffled 12
    # times, and the text sheet (1, 3 and 8 title words; 1 to 8 layers)
    tiles_sheets(pg, OUT)
    # row R33: Bauhaus (spec 8.13): 12 designs per mode, one sheet per dialect, palettes, pairings, text, variety
    bauhaus_sheets(pg, OUT)
    # row R34: De Stijl (spec 8.14): 12 designs per mode, each layout, palettes, pairings, text, variety
    destijl_sheets(pg, OUT)
    # row R35: Constructivist (spec 8.15): 12 designs per mode, each layout and angle, palettes, pairings, text, variety, the photo
    constructivist_sheets(pg, OUT)
    # row R36: Art Deco (spec 8.16): the same, with each frame in the place of the angle
    artdeco_sheets(pg, OUT)
    # row R37: Punk / Zine (spec 8.17): the same, with a sheet a lettering and one of the finishes on it
    punk_sheets(pg, OUT)
    # per style: 12 designs across the three formats, in light and in dark (the same seeds in both)
    for style in STYLES:
        for mode in ['light', 'dark']:
            rows = []
            for row in range(2):
                cells = []
                for i in range(6):
                    n = row * 6 + i
                    fmt = FORMATS[n % len(FORMATS)]
                    spec = pg.evaluate('([s, f, n, md]) => { const x = window.__rstr.spec(); x.style = s; x.format = f; x.mode = md; x.seeds = {layout: 1000 + n * 7919, colour: 2000 + n * 104729, graphic: 3000 + n * 1299709, type: 4000 + n * 31}; x.pick = {palette: null, pairing: null, motif: null, layout: null}; return x; }', [style, fmt, n, mode])
                    sol = pg.evaluate('(s) => window.__rstr.solve(s)', spec)
                    sc = pg.evaluate('(s) => { const c = window.__rstr.scene(s); return c.palette + " " + c.pairing; }', spec)
                    cells.append((img(pg, spec), f'{fmt} {mode} {sc} {sol["layout"]}'))
                rows.append(cells)
            strip(rows).save(os.path.join(OUT, f'sheet-{style}-{mode}.jpg'), quality=85)
            print('wrote', f'shots/sheet-{style}-{mode}.jpg')
    # row R7: one sheet per finish and one per marks level (off is every other sheet): every style in every format,
    # light and dark alternating, the same seeds on each sheet so they compare cell for cell
    for kind, values in [('finish', ['clean', 'grain', 'grunge', 'vhs', 'glitch']), ('marks', ['light', 'full'])]:
        for v in values:
            rows = []
            for si, style in enumerate(STYLES):
                cells = []
                for fi, fmt in enumerate(FORMATS):
                    n = si * len(FORMATS) + fi
                    spec = pg.evaluate('([s, f, n, k, v]) => { const x = window.__rstr.spec(); x.style = s; x.format = f; x.mode = n % 2 ? "dark" : "light"; x.seeds = {layout: 1000 + n * 7919, colour: 2000 + n * 104729, graphic: 3000 + n * 1299709, type: 4000 + n * 31}; x.pick = {palette: null, pairing: null, motif: null, layout: null, dialect: s === "pomo" ? (n % 2 ? "photocopy" : "icecream") : null}; x.params = {}; x.finish = k === "finish" ? v : "clean"; x.marks = k === "marks" ? v : "off"; return x; }', [style, fmt, n, kind, v])
                    cells.append((img(pg, spec), f'{style} {fmt} {spec["mode"]} {kind} {v}'))
                rows.append(cells)
            strip(rows, h=520).save(os.path.join(OUT, f'{kind}-{v}.jpg'), quality=85)
            print('wrote', f'shots/{kind}-{v}.jpg')
    # review R20 E1: every Vaporwave pairing, Clean against Grain and Grunge (Grunge from review bundle 15 M4), light
    # and dark, on one design (title-sky, 3:4): the chrome title must keep its fill and inline under Grain and Grunge
    # (its inner outline only where a cell needs it)
    vrows = []
    for mode in ['light', 'dark']:
        for fin in ['clean', 'grain', 'grunge']:
            cells = []
            for pid in pg.evaluate('() => window.__rstr.fonts.pairings("vapor")'):
                spec = pg.evaluate('([p, m, f]) => { const x = window.__rstr.spec(); x.style = "vapor"; x.format = "3:4"; x.mode = m; x.finish = f; x.marks = "off"; x.seeds = {layout: 7, colour: 7, graphic: 7, type: 7}; x.pick = {palette: null, pairing: p, motif: null, layout: "title-sky", dialect: null}; x.params = {}; return x; }', [pid, mode, fin])
                cells.append((img(pg, spec), f'{pid} {mode} {fin}'))
            vrows.append(cells)
    strip(vrows, h=420).save(os.path.join(OUT, 'finish-vapor-pairings.jpg'), quality=85)
    print('wrote shots/finish-vapor-pairings.jpg')
    # review R20 S3: the title's tracking at each end of its range and at 0 (spec 10.3 Type), Brutalist Heavy, Postmodern
    # ice cream and Vaporwave, three seed sets, 3:4 and 9:16: one row per style and value. The scripts prove the ranges
    # legal; whether the ends look right is Pedro's eye
    trows = []
    for style, d, key in [('brutal', 'heavy', 'HEAVY'), ('pomo', 'icecream', 'POMO'), ('vapor', None, 'VAPOR')]:
        R = pg.evaluate('(k) => window.__rstr.trackRanges()[k]', key)
        for v in [R['min'], 0, R['max']]:
            cells = []
            for k in range(3):
                for fmt in ['3:4', '9:16']:
                    spec = pg.evaluate('([s, d, v, k, f]) => { const x = window.__rstr.spec(); x.style = s; x.format = f; x.mode = k % 2 ? "dark" : "light"; x.finish = "clean"; x.marks = "off"; x.seeds = {layout: 9100 + k * 7919, colour: 9200 + k * 104729, graphic: 9300 + k * 1299709, type: 9400 + k * 31}; x.pick = {palette: null, pairing: null, motif: null, layout: null, dialect: d}; x.params = v ? {"type.track": v} : {}; return x; }', [style, d, v, k, fmt])
                    pair = pg.evaluate('(s) => window.__rstr.scene(s).pairing', spec)
                    cells.append((img(pg, spec), f'{style} {v:+.2f} em {fmt} {pair}'))
            trows.append(cells)
    strip(trows, h=420).save(os.path.join(OUT, 'tracking.jpg'), quality=85)
    print('wrote shots/tracking.jpg')
    # Postmodern per dialect (R6): 12 designs across the formats, light and dark alternating
    for d in ['icecream', 'photocopy']:
        rows = []
        for row in range(2):
            cells = []
            for i in range(6):
                n = row * 6 + i
                spec = pg.evaluate('([d, n, f]) => { const x = window.__rstr.spec(); x.style = "pomo"; x.format = f; x.mode = n % 4 === 3 ? "dark" : "light"; x.seeds = {layout: 5100 + n * 7919, colour: 5200 + n * 104729, graphic: 5300 + n * 1299709, type: 5400 + n * 31}; x.pick = {palette: null, pairing: null, motif: null, layout: null, dialect: d}; x.params = {}; return x; }', [d, n, FORMATS[n % len(FORMATS)]])
                sc = pg.evaluate('(s) => { const c = window.__rstr.scene(s); return [c.frame, c.transform, c.palette, c.layout].join(" "); }', spec)
                cells.append((img(pg, spec), sc))
            rows.append(cells)
        strip(rows).save(os.path.join(OUT, f'sheet-pomo-{d}.jpg'), quality=85)
        print('wrote', f'shots/sheet-pomo-{d}.jpg')
    # Swiss per dialect (R25): 12 designs each across the four formats, light and dark alternating, the three layouts
    # of the dialect in turn (Zurich: twelve different layouts)
    SWISS_D = {'zurich': None, 'basel': ['letter', 'contrast', 'counter'], 'programme': ['matrix', 'strip', 'modules'], 'now': ['edge', 'orbit', 'ticket']}
    for d, lays in SWISS_D.items():
        rows = []
        for row in range(2):
            cells = []
            for i in range(6):
                n = row * 6 + i
                lay = lays[n % 3] if lays else None
                spec = pg.evaluate('([d, n, f, l]) => { const x = window.__rstr.spec(); x.style = "swiss"; x.format = f; x.mode = (n + Math.floor(n / 4)) % 2 ? "dark" : "light"; x.seeds = {layout: 7100 + n * 7919, colour: 7200 + n * 104729, graphic: 7300 + n * 1299709, type: 7400 + n * 31}; x.pick = {palette: null, pairing: null, motif: null, layout: l, dialect: d, elements: null}; x.params = {}; x.finish = "clean"; x.marks = "off"; return x; }', [d, n, FORMATS[n % len(FORMATS)], lay])
                sc = pg.evaluate('(s) => { const c = window.__rstr.scene(s); return [c.frame, c.transform, c.graphics.slice(0, 2).join("+"), c.layout].join(" "); }', spec)
                cells.append((img(pg, spec), sc))
            rows.append(cells)
        strip(rows).save(os.path.join(OUT, f'sheet-swiss-{d}.jpg'), quality=85)
        print('wrote', f'shots/sheet-swiss-{d}.jpg')
    # Brutalist per dialect (R27): 12 designs each across the four formats, light and dark alternating, the three layouts
    # of Raw and Neo in turn (Heavy: its own layouts as the layout stream rolls them)
    brutal_dialect_sheets(pg)
    # R30: a sheet per mood, the three energies
    mood_sheets(pg)
    # row R31: the logo, each style, the three colour modes
    logo_sheet(pg)
    # row R32: Japanese text, each voice, mixed and all-Japanese titles, across and vertical
    japanese_sheet(pg)
    # per style: 24 shuffles at 3:4, labelled with what the variety tests count (row R13)
    for style in STYLES:
        rows = []
        for row in range(3):
            cells = []
            for i in range(8):
                n = row * 8 + i
                spec = pg.evaluate('([s, n]) => { const x = window.__rstr.spec(); x.style = s; x.format = "3:4"; x.mode = n % 3 ? "light" : "dark"; x.seeds = {layout: 9100 + n * 7919, colour: 9200 + n * 104729, graphic: 9300 + n * 1299709, type: 9400 + n * 31}; x.pick = {palette: null, pairing: null, motif: null, layout: null}; return x; }', [style, n])
                sc = pg.evaluate('(s) => { const c = window.__rstr.scene(s); return [c.frame, c.transform, c.graphics.slice(0, 3).join("+")].join(" "); }', spec)
                cells.append((img(pg, spec), sc))
            rows.append(cells)
        strip(rows, h=420).save(os.path.join(OUT, f'variety-{style}.jpg'), quality=85)
        print('wrote', f'shots/variety-{style}.jpg')
    # per style: every palette, light above dark, one layout at 3:4, so the two forms can be compared (Swiss pins
    # graphic-above: its seeds roll type only, which shows no graphic or field, review R5 M1). Swiss pins bands from
    # R24 (review R24 S5): its fields paint ground, ink and accent together, and under each cell the sheet draws the
    # form's ground, ink, accent and accent2 as swatches (no Swiss graphic paints accent2), as its caption says
    def swatched(im, form, roles=('ground', 'ink', 'accent', 'accent2')):
        roles = [r for r in roles if form.get(r)]
        sw = Image.new('RGB', (im.width, im.height + im.height // 8), (34, 34, 38))
        sw.paste(im, (0, 0))
        d = ImageDraw.Draw(sw)
        w = im.width / len(roles)
        for i, r in enumerate(roles):
            h = form[r].lstrip('#')
            d.rectangle([int(i * w), im.height + 6, int((i + 1) * w) - 6, sw.height], fill=tuple(int(h[j:j + 2], 16) for j in (0, 2, 4)))
        return sw
    for style in STYLES:
        ids = pg.evaluate('(s) => window.__rstr.palettes(s)', style)
        rows = []
        # Postmodern: a pair of rows per dialect (R6), so the ice cream 3:4 of bundle 1 M1 stays on this sheet
        # Brutalist: Heavy's rows, then a pair of Neo rows with swatches, since only Neo paints accent2 and accent3
        # (review bundle 10 M3)
        for dialect in (['icecream', 'photocopy'] if style == 'pomo' else [None, 'neo'] if style == 'brutal' else [None]):
            for mode in ['light', 'dark']:
                cells = []
                for pid in ids:
                    spec = pg.evaluate('([s, p, md, d]) => { const x = window.__rstr.spec(); x.style = s; x.format = "3:4"; x.mode = md; x.seeds = {layout: 4242, colour: 1, graphic: 5151, type: 6}; x.pick = {palette: p, pairing: null, motif: null, layout: s === "swiss" ? "bands" : null, dialect: d}; x.params = {}; return x; }', [style, pid, mode, dialect])
                    if style == 'swiss':
                        form = pg.evaluate('([s, p, md]) => window.__rstr.form(s, p, md)', [style, pid, mode])
                        cells.append((swatched(img(pg, spec), form), f'{pid} {mode} bands; swatch g i a a2'))
                    elif dialect == 'neo':
                        form = pg.evaluate('([s, p, md]) => window.__rstr.form(s, p, md)', [style, pid, mode])
                        cells.append((swatched(img(pg, spec), form, ('ground', 'ink', 'accent', 'accent2', 'accent3')), f'{pid} {mode} neo; swatch g i a a2 a3'))
                    else:
                        cells.append((img(pg, spec), f'{pid} {mode}' + (f' {dialect}' if dialect else '')))
                rows.append(cells)
        strip(rows, h=420).save(os.path.join(OUT, f'palettes-{style}.jpg'), quality=85)
        print('wrote', f'shots/palettes-{style}.jpg')
    # row R29: the palette library, one sheet per imported or Movement shelf (House is the palettes-<style> sheets):
    # every palette in its light and dark form on one Swiss design (bands, with the form's ground, ink, accent, accent2
    # and accent3 as swatches under it) and one Brutalist design (Neo, which paints accent2 and accent3 on its cards),
    # the same seeds for every palette; under each block its id, name and tags. Which are worth keeping is Pedro's call (H9).
    library_sheets(pg)
    # per style: every pairing with the same other seeds (row R3). A pairing whose fonts could not be fetched
    # draws with the style's default, and its label says so.
    for style in STYLES:
        ids = pg.evaluate('(s) => window.__rstr.fonts.pairings(s)', style)
        cells, missing = [], 0
        for pid in ids:
            pg.evaluate('(id) => window.__rstr.fonts.ensure(id, 8000)', pid)
            spec = pg.evaluate('([s, p]) => { const x = window.__rstr.spec(); x.style = s; x.format = "3:4"; x.mode = "light"; x.seeds = {layout: 4242, colour: 1, graphic: 5151, type: 6}; x.pick = {palette: null, pairing: p, motif: null, layout: null}; return x; }', [style, pid])
            drawn = pg.evaluate('(s) => window.__rstr.scene(s).pairing', spec)
            missing += drawn != pid
            cells.append((img(pg, spec), pid if drawn == pid else f'{pid}: NOT LOADED, drawn as {drawn}'))
        rows = [cells[i:i + 8] for i in range(0, len(cells), 8)]
        strip(rows, h=420).save(os.path.join(OUT, f'pairings-{style}.jpg'), quality=85)
        print('wrote', f'shots/pairings-{style}.jpg' + (f': {missing} of {len(ids)} pairings NOT LOADED (drawn as the default)' if missing else ''))
    # text variants: one word, eight words, each slot alone
    for style in STYLES:
        rows = []
        # Brutalist: a second strip pinned to Raw (review bundle 10 M3: the unpinned seeds draw Heavy and Neo only)
        for dia in ([None, 'raw'] if style == 'brutal' else [None]):
            cells = []
            for k, title in enumerate(['Signal', 'Eight plain words make a long poster title']):
                for fmt in FORMATS:
                    spec = pg.evaluate('([s, f, t, k, d]) => { const x = window.__rstr.spec(); x.style = s; x.format = f; x.text.find((l) => l.level === "headline").v = t; x.seeds = {layout: 77 + k, colour: 88 + k, graphic: 99 + k, type: 5}; if (d) x.pick = { ...x.pick, dialect: d }; return x; }', [style, fmt, title, k, dia])
                    cells.append((img(pg, spec), f'{fmt} {len(title.split())} words' + (f' {dia}' if dia else '')))
            rows.append(cells)
        strip(rows, h=480).save(os.path.join(OUT, f'text-{style}.jpg'), quality=85)
    print('wrote shots/text-*.jpg')
    # row R17: text layers, 1 to 8 in a mix of levels (proof's layerMix), per style across the formats; a flagged layer
    # is named under its cell
    for style in STYLES:
        cells = []
        for i in [1, 3, 5, 7, 50, 52, 54, 55, 60, 63, 69, 71]:
            fmt = FORMATS[i % len(FORMATS)]
            spec = pg.evaluate('([s, f, i]) => { const x = window.__rstr.spec(); x.style = s; x.format = f; x.mode = i % 2 ? "dark" : "light"; x.text = window.__rstr.layerMix(i); x.seeds = {layout: 300 + i, colour: 400 + i, graphic: 500 + i, type: 6}; return x; }', [style, fmt, i])
            sc = pg.evaluate('(s) => window.__rstr.scene(s)', spec)
            fl = sc.get('flagged') or []
            cells.append((img(pg, spec), f'{fmt} {len(spec["text"])} layers' + (f', flagged {",".join(fl)}' if fl else '')))
        strip([cells[:6], cells[6:]], h=460).save(os.path.join(OUT, f'layers-{style}.jpg'), quality=85)
    print('wrote shots/layers-*.jpg')
    # the spike's reference specs next to the approved refs
    rows, row = [], []
    for name, spec in ref_specs():
        ours = img(pg, spec)
        ours.save(os.path.join(OUT, f'ref-{name}.jpg'), quality=90)
        ref = os.path.join(REFS, name + '.jpg')
        pair = [(Image.open(ref).convert('RGB'), 'ref ' + name)] if os.path.exists(ref) else []
        row += pair + [(ours, 'now ' + name)]
        if len(row) >= 6:
            rows.append(row)
            row = []
    if row:
        rows.append(row)
    strip(rows, h=460).save(os.path.join(OUT, 'refs-compare.jpg'), quality=85)
    print('wrote shots/refs-compare.jpg')
    # row R14: the photo in every role (columns) under every style (rows), and unpinned shuffles, with the test photos
    for pid, w, h, sd in [('test-portrait', 3000, 4000, 7), ('test-landscape', 4000, 2600, 11)]:
        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', [pid, w, h, sd])
    PH = 'x.params = {}; x.finish = "clean"; x.marks = "off"; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null};'
    rows = []
    for si, style in enumerate(STYLES):
        cells = []
        for k, role in enumerate(['ground', 'box', 'disc', 'column', 'band']):
            n = si * 5 + k
            spec = pg.evaluate('([s, r, n]) => { const x = window.__rstr.spec(); ' + PH + ' x.style = s; x.format = ["1:1", "3:4", "9:16", "A"][n % 4]; x.mode = n % 2 ? "dark" : "light"; x.seeds = {layout: 8100 + n * 7919, colour: 8200 + n * 104729, graphic: 8300 + n * 1299709, type: 8400 + n * 31}; x.photo = {id: n % 2 ? "test-landscape" : "test-portrait", treatment: null, place: {role: r}}; return x; }', [style, role, n])
            sol = pg.evaluate('(s) => window.__rstr.solve(s)', spec)
            cells.append((img(pg, spec), f'{style} {spec["format"]} {spec["mode"]} {role} {sol["layout"]}'))
        rows.append(cells)
    strip(rows, h=520).save(os.path.join(OUT, 'photo-roles.jpg'), quality=85)
    print('wrote shots/photo-roles.jpg')
    # row R15: one photo in every treatment (columns) under every style (rows; Postmodern in both dialects), ground
    # and in the graphic box; then the finishes and the copier pass over a treated photo
    TR = ['colour', 'mono', 'duotone', 'halftone', 'threshold', 'posterise', 'dither']
    for role, fmt in (('ground', '3:4'), ('box', '1:1')):
        rows = []
        for si, (style, dia) in enumerate([('swiss', None), ('pomo', 'icecream'), ('pomo', 'photocopy'), ('brutal', None), ('vapor', None)]):
            cells = []
            for k, t in enumerate(TR):
                spec = pg.evaluate('([s, d, t, f, r, n]) => { const x = window.__rstr.spec(); ' + PH + ' x.pick.dialect = d; x.style = s; x.format = f; x.mode = n % 3 === 2 ? "dark" : "light"; x.seeds = {layout: 5100 + n * 7919, colour: 5200 + n * 31, graphic: 5300, type: 5400 + n}; x.photo = {id: "test-portrait", treatment: t, place: {role: r}}; return x; }', [style, dia, t, fmt, role, si])
                cells.append((img(pg, spec), f'{style}{" " + dia if dia else ""} {spec["mode"]} {t} {role}'))
            rows.append(cells)
        strip(rows, h=520).save(os.path.join(OUT, f'photo-treatments-{role}.jpg'), quality=85)
        print('wrote', f'shots/photo-treatments-{role}.jpg')
    rows = []
    for fin in ['clean', 'grain', 'grunge', 'vhs', 'glitch']:
        cells = []
        for k, (style, dia, t) in enumerate([('swiss', None, 'duotone'), ('pomo', 'photocopy', 'threshold'), ('pomo', 'icecream', 'posterise'), ('brutal', None, 'halftone'), ('vapor', None, 'dither')]):
            spec = pg.evaluate('([s, d, t, fin, n]) => { const x = window.__rstr.spec(); ' + PH + ' x.pick.dialect = d; x.finish = fin; x.style = s; x.format = "3:4"; x.mode = "light"; x.seeds = {layout: 4100 + n * 7919, colour: 4200 + n, graphic: 4300 + n, type: 4400 + n}; x.photo = {id: "test-landscape", treatment: t, place: {role: "ground"}}; return x; }', [style, dia, t, fin, k])
            cells.append((img(pg, spec), f'{style}{" " + dia if dia else ""} {t} {fin}'))
        rows.append(cells)
    strip(rows, h=520).save(os.path.join(OUT, 'photo-finishes.jpg'), quality=85)
    print('wrote shots/photo-finishes.jpg')
    for style in STYLES:
        rows = []
        for row in range(2):
            cells = []
            for i in range(6):
                n = row * 6 + i
                spec = pg.evaluate('([s, n]) => { const x = window.__rstr.spec(); ' + PH + ' x.style = s; x.format = ["1:1", "3:4", "9:16", "A"][n % 4]; x.mode = n % 4 === 3 ? "dark" : "light"; x.seeds = {layout: 9100 + n * 7919, colour: 9200 + n * 104729, graphic: 9300 + n * 1299709, type: 9400 + n * 31}; x.photo = {id: n % 2 ? "test-landscape" : "test-portrait", treatment: null, place: null}; return x; }', [style, n])
                sc = pg.evaluate('(s) => { const c = window.__rstr.scene(s); const g = c.items.find((i) => i.name === "photo"); return [c.frame, c.layout, g ? g.params.role : "none"].join(" "); }', spec)
                cells.append((img(pg, spec), f'{spec["format"]} {spec["mode"]} {sc}'))
            rows.append(cells)
        strip(rows).save(os.path.join(OUT, f'photo-{style}.jpg'), quality=85)
        print('wrote', f'shots/photo-{style}.jpg')
    # row R16: the A format in every style, light and dark (the paper ratio, 1 to root 2)
    rows = []
    for row, mode in enumerate(['light', 'dark']):
        cells = []
        for si, style in enumerate(STYLES):
            for j in range(2):
                n = si * 2 + j + row * 8
                spec = pg.evaluate('([s, n, md]) => { const x = window.__rstr.spec(); x.style = s; x.format = "A"; x.mode = md; x.seeds = {layout: 6100 + n * 7919, colour: 6200 + n * 104729, graphic: 6300 + n * 1299709, type: 6400 + n * 31}; x.pick = {palette: null, pairing: null, motif: null, layout: null, dialect: null}; x.params = {}; x.finish = "clean"; x.marks = n % 3 ? "off" : "light"; return x; }', [style, n, mode])
                sol = pg.evaluate('(s) => window.__rstr.solve(s)', spec)
                cells.append((img(pg, spec), f'A {style} {mode} {sol["layout"]}'))
        rows.append(cells)
    # review bundle 5 S2: a photo in A, on the ground and cut into a disc, in two treatments, light and dark
    cells = []
    for si, style in enumerate(STYLES):
        for j, (role, t) in enumerate([('ground', 'duotone'), ('disc', 'halftone')]):
            n = 16 + si * 2 + j
            spec = pg.evaluate('([s, n, r, t]) => { const x = window.__rstr.spec(); ' + PH + ' x.style = s; x.format = "A"; x.mode = n % 2 ? "dark" : "light"; x.seeds = {layout: 6100 + n * 7919, colour: 6200 + n * 104729, graphic: 6300 + n * 1299709, type: 6400 + n * 31}; x.photo = {id: n % 4 < 2 ? "test-portrait" : "test-landscape", treatment: t, place: {role: r}}; return x; }', [style, n, role, t])
            sol = pg.evaluate('(s) => window.__rstr.solve(s)', spec)
            cells.append((img(pg, spec), f'A {style} {spec["mode"]} photo {role} {t} {sol["layout"]}'))
    rows.append(cells)
    strip(rows).save(os.path.join(OUT, 'format-A.jpg'), quality=85)
    print('wrote shots/format-A.jpg')
    # row R16: export at size. Left: a 300 px corner of the 1x file, blown up three times; right: the same corner of
    # the 3x file at its own pixels (marks and grain drawn at 3x). Below: the A3 print with its bleed, scaled down,
    # the trim line drawn in on top (red), and its corner at full size
    def dataimg(u):
        return Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB')
    pairs = []
    for i, (style, fin) in enumerate([('swiss', 'grain'), ('brutal', 'grunge'), ('vapor', 'vhs')]):
        spec = pg.evaluate('([s, f, i]) => { const x = window.__rstr.spec(); x.style = s; x.format = "3:4"; x.finish = f; x.marks = "full"; x.seeds = {layout: 71 + i, colour: 72 + i, graphic: 73 + i, type: 74 + i}; x.params = {}; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null}; return x; }', [style, fin, i])
        one = dataimg(pg.evaluate('(s) => window.__rstr.export.url(s, "1x", false, "png")', spec))
        three = dataimg(pg.evaluate('(s) => window.__rstr.export.url(s, "3x", false, "png")', spec))
        pairs.append([(one.crop((0, 0, 300, 300)).resize((900, 900), Image.NEAREST), f'{style} {fin} 1x, corner x3'), (three.crop((0, 0, 900, 900)), f'{style} {fin} 3x, the same corner')])
    strip(pairs, h=600).save(os.path.join(OUT, 'export-scale.jpg'), quality=88)
    print('wrote shots/export-scale.jpg')
    spec = pg.evaluate('() => { const x = window.__rstr.spec(); x.style = "vapor"; x.format = "A"; x.finish = "grain"; x.marks = "light"; x.seeds = {layout: 81, colour: 82, graphic: 83, type: 84}; x.params = {}; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null}; return x; }')
    full = dataimg(pg.evaluate('(s) => window.__rstr.export.url(s, "print", true, "jpeg")', spec))
    small = full.resize((full.width // 4, full.height // 4))
    d = ImageDraw.Draw(small)
    d.rectangle((35 / 4, 35 / 4, (35 + 3508) / 4, (35 + 4961) / 4), outline=(255, 0, 0), width=1)
    corner = full.crop((0, 0, 700, 700))
    dc = ImageDraw.Draw(corner)
    dc.line((35, 35, 700, 35), fill=(255, 0, 0)); dc.line((35, 35, 35, 700), fill=(255, 0, 0))
    strip([[(small, f'A3 print + 3 mm bleed, {full.width} x {full.height}, scaled down; red: the trim'), (corner, 'its top-left corner at full size, bleed outside the red line')]], h=900).save(os.path.join(OUT, 'export-print.jpg'), quality=88)
    print('wrote shots/export-print.jpg')
    pg.close()
    # app screens (row R4): every tab and page and both sheets at both phone sizes, then each style and dark
    for old in [f for f in os.listdir(OUT) if f.startswith('screen-')]:
        os.remove(os.path.join(OUT, old))
    for (w, h) in [(360, 640), (412, 915)]:
        pg, _ = open_app(b, url, w, h, query='?s=' + __import__('urllib.parse').parse.quote(__import__('json').dumps(ref_specs()[1][1])))
        first = pg.evaluate('() => JSON.stringify(window.__rstr.spec())')
        for style in ['pomo', 'brutal']:   # two kept designs, so the Kept sheet shows thumbnails
            pg.evaluate('(s) => { const x = window.__rstr.spec(); x.style = s; window.__rstr.app.load(x); }', style)
            idle(pg)
            pg.click('[data-testid="keep"]')
        pg.evaluate('(s) => window.__rstr.app.load(JSON.parse(s))', first)
        idle(pg)
        pg.click('[data-testid="keep"]')
        # Simple's tabs (R30) on a design with a mood, as a new design has: Clean, Bold
        pg.evaluate('(s) => { const x = JSON.parse(s); window.__rstr.app.load(window.__rstr.moods.layout({ ...x, pick: { ...x.pick, mood: "clean", energy: "bold" } })); }', first)
        idle(pg)
        pg.wait_for_timeout(1200)
        for t in appcheck.TABS:
            pg.click(f'[data-tab="{t}"]')
            for i in range(appcheck.npages(pg)):
                appcheck.goto(pg, i)
                pg.wait_for_timeout(150)
                pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-{t}-{i + 1}.png'))
            appcheck.goto(pg, 0)
        # the Text tab at eight layers with flagged rows and one row's edit controls open (review R17 M6): Simple and
        # Advanced, the page holding the first flagged row
        cur8 = pg.evaluate('() => JSON.stringify(window.__rstr.spec())')
        pg.evaluate('([s, t]) => { const x = JSON.parse(s); x.style = "brutal"; x.format = "A"; x.text = t; window.__rstr.app.load(x); }', [cur8, appcheck.EIGHT])
        idle(pg)
        for mode in ['simple', 'advanced']:
            if mode == 'advanced':
                appcheck.home(pg)
                pg.click('[data-testid="advanced"]')
                idle(pg)
            pg.click('[data-tab="text"]')
            for i in range(appcheck.npages(pg)):
                appcheck.goto(pg, i)
                if pg.query_selector('[data-layer][data-flagged]'):
                    break
            else:
                # no row flagged (R21: with every pairing's real fonts the design may draw all eight): the first page
                appcheck.goto(pg, 0)
            pg.wait_for_timeout(150)
            pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-text8-{mode}.png'))
            lid = pg.evaluate('() => (document.querySelector("[data-layer][data-flagged]") || document.querySelector("[data-layer]")).dataset.layer')
            pg.click(f'[data-more="{lid}"]')
            idle(pg)
            pg.wait_for_timeout(150)
            pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-text8-{mode}-more.png'))
            pg.click(f'[data-done="{lid}"]')
            appcheck.goto(pg, 0)
        appcheck.home(pg)
        pg.click('[data-testid="advanced"]')
        idle(pg)
        pg.evaluate('(s) => window.__rstr.app.load(JSON.parse(s))', cur8)
        idle(pg)
        # the Postmodern Look tab in Simple (review R6 M5), then every Advanced tab and page (R10) for a photocopy
        # design (the most Type and Graphic rows), a Vaporwave one, a Swiss and a Brutalist one, marks and a finish on so their controls show
        cur = pg.evaluate('() => JSON.stringify(window.__rstr.spec())')
        pg.evaluate('(s) => { const x = JSON.parse(s); x.style = "pomo"; window.__rstr.app.load(x); }', cur)
        idle(pg)
        pg.click('[data-tab="look"]')
        for i in range(appcheck.npages(pg)):
            appcheck.goto(pg, i)
            pg.wait_for_timeout(150)
            pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-look-pomo-simple-{i + 1}.png'))
        appcheck.goto(pg, 0)
        # the Brutalist Look tab in Simple, with its Dialect row (review bundle 10 M3)
        pg.evaluate('(s) => { const x = JSON.parse(s); x.style = "brutal"; x.pick = { ...x.pick, dialect: null, layout: null, motif: null }; window.__rstr.app.load(x); }', cur)
        idle(pg)
        pg.click('[data-tab="look"]')
        for i in range(appcheck.npages(pg)):
            appcheck.goto(pg, i)
            pg.wait_for_timeout(150)
            pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-look-brutal-simple-{i + 1}.png'))
        appcheck.goto(pg, 0)
        appcheck.home(pg)
        pg.click('[data-testid="advanced"]')
        # each design as the app reaches it (review bundle 4 S3): the Swiss ref's picks, params and positions cleared,
        # as a tap on the style tile clears them, so every row shows what that style draws; every style
        # and the Type and Layout tabs of a Raw `frames` design (Case, Underline, columns) and a Heavy `cropped` one (its
        # crop controls) (review bundle 10 M3), and a Heavy one for its Tracking row (review bundle 15 M2)
        for name, pk in [('swiss', '{}'), ('brutal', '{}'), ('pomo', '{"dialect": "photocopy"}'), ('vapor', '{"layout": "title-sky"}'), ('brutal-raw', '{"dialect": "raw", "layout": "frames"}'), ('brutal-cropped', '{"dialect": "heavy", "layout": "cropped"}'), ('brutal-heavy', '{"dialect": "heavy"}'),
                         # and both Bauhaus dialects, for the Dialect, Bar, Margin, Case and Tracking rows (review R33 S5)
                         ('bauhaus-dessau', '{"dialect": "dessau", "layout": "bars"}'), ('bauhaus-neue', '{"dialect": "neue", "layout": "rule"}')]:
            st = name.split('-')[0]
            pg.evaluate('([s, st, pk]) => { const x = JSON.parse(s); x.style = st; x.marks = "light"; x.finish = "grain"; x.params = {}; x.pick = { palette: null, pairing: null, motif: null, layout: null, dialect: null, colours: null, ...JSON.parse(pk) }; for (const k of Object.keys(x.text)) x.text[k].pos = null; window.__rstr.app.load(x); }', [cur, st, pk])
            idle(pg)
            for t in appcheck.ADV_TABS:
                if '-' in name and t not in (('type', 'layout', 'graphic') if st == 'bauhaus' else ('type', 'layout')):
                    continue
                # the Photo tab per style is taken with a photo on the design, below (review bundle 5 S3); one empty
                # state is kept, on the Swiss design
                if t == 'photo' and name != 'swiss':
                    continue
                pg.click(f'[data-tab="{t}"]')
                for i in range(appcheck.npages(pg)):
                    appcheck.goto(pg, i)
                    pg.wait_for_timeout(150)
                    pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-adv-{name}-{t}{"-empty" if t == "photo" else ""}-{i + 1}.png'))
                appcheck.goto(pg, 0)
        appcheck.home(pg)
        pg.click('[data-testid="advanced"]')
        pg.evaluate('(s) => window.__rstr.app.load(JSON.parse(s))', cur)
        idle(pg)
        appcheck.home(pg)
        for name in ['export', 'kept']:
            pg.click(f'[data-testid="{name}"]')
            pg.wait_for_timeout(250)
            pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-sheet-{name}.png'))
            if name == 'export':
                # R16: Print with its bleed, and every format ticked at 3x
                if pg.get_attribute('button[data-fmt="A"]', 'aria-pressed') != 'true':
                    pg.click('button[data-fmt="A"]')
                pg.click('button[data-size="print"]')
                pg.click('button[data-bleed="3mm"]')
                pg.wait_for_timeout(250)
                pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-sheet-export-print.png'))
                pg.click('button[data-bleed="off"]')
                for f in FORMATS:
                    if pg.get_attribute(f'button[data-fmt="{f}"]', 'aria-pressed') != 'true':
                        pg.click(f'button[data-fmt="{f}"]')
                pg.click('button[data-size="3x"]')
                pg.wait_for_timeout(250)
                pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-sheet-export-all.png'))
                pg.click('button[data-size="1x"]')
            pg.click('[data-testid="close"]')
        # the style tiles are on Advanced's Style tab since R30
        appcheck.to_mode(pg, True)
        pg.click('[data-tab="style"]')
        for style in STYLES + ['bauhaus', 'tiles', 'destijl', 'constructivist', 'artdeco', 'punk']:
            appcheck.find(pg, 'style', f'button[data-style="{style}"]')
            pg.click(f'button[data-style="{style}"]')
            idle(pg)
            pg.wait_for_timeout(150)
            pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-style-{style}.png'))
        # R38: Tiles' Layout tab (Modules and the count line), every page
        pg.click('[data-tab="layout"]')
        for i in range(appcheck.npages(pg)):
            appcheck.goto(pg, i)
            pg.wait_for_timeout(150)
            pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-tiles-layout-{i + 1}.png'))
        appcheck.goto(pg, 0)
        pg.click('[data-tab="style"]')
        appcheck.goto(pg, 0)
        appcheck.to_mode(pg, False)
        appcheck.find(pg, 'colour', 'button[data-mode="dark"]')
        pg.click('button[data-mode="dark"]')
        idle(pg)
        pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-{STYLES[-1]}-dark.png'))
        # row R14: the Photo tab with a photo on the design, Simple then Advanced
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            pg.click('[data-tab="photo"]')
            pg.set_input_files('[data-testid="photo-input"]', appcheck.test_jpegs(tmp)[0])
            pg.wait_for_function('() => !!window.__rstr.spec().photo')
            idle(pg)
            pg.wait_for_timeout(150)
            pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-photo-simple.png'))
            pg.click('[data-testid="advanced"]')
            pg.click('[data-tab="photo"]')
            for i in range(appcheck.npages(pg)):
                appcheck.goto(pg, i)
                pg.wait_for_timeout(150)
                pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-adv-photo-{i + 1}.png'))
            appcheck.goto(pg, 0)
            # row R31: the Logo page with a logo on the design (an SVG chosen from the phone), in One colour, then By colour
            svgp = os.path.join(tmp, 'logo.svg')
            open(svgp, 'w').write(pg.evaluate('() => window.__rstr.logo.files().dirty'))
            appcheck.find(pg, 'photo', '[data-testid="to-logo"]')
            pg.click('[data-testid="to-logo"]')
            pg.set_input_files('[data-testid="logo-input"]', svgp)
            pg.wait_for_function('() => !!window.__rstr.spec().logo')
            idle(pg)
            for mode_v in ['one', 'map']:
                appcheck.find(pg, 'photo', f'[data-logo-colour="{mode_v}"]')
                pg.click(f'[data-logo-colour="{mode_v}"]')
                idle(pg)
                pg.click('[data-testid="to-logo"]') if pg.query_selector('[data-testid="to-logo"]') else None
                appcheck.find(pg, 'photo', '[data-testid="to-photo"]')
                start = int(pg.get_attribute('[data-page]', 'data-page'))
                for i in range(start, appcheck.npages(pg)):
                    appcheck.goto(pg, i)
                    pg.wait_for_timeout(150)
                    pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-adv-logo-{mode_v}-{i - start + 1}.png'))
            pg.evaluate('() => { const x = window.__rstr.spec(); delete x.logo; window.__rstr.app.load(x); }')
            idle(pg)
            # review bundle 5 S3: the Photo tab and the photo under every style, as the app reaches each design; review
            # R38 M4: Tiles too, whose Photo tab holds the Focus pad
            withp = pg.evaluate('() => JSON.stringify(window.__rstr.spec())')
            for name, pk in [('swiss', '{}'), ('brutal', '{}'), ('pomo', '{"dialect": "photocopy"}'), ('vapor', '{"layout": "title-sky"}'), ('tiles', '{}')]:
                pg.evaluate('([s, st, pk]) => { const x = JSON.parse(s); x.style = st; x.marks = "light"; x.finish = "grain"; x.params = {}; x.pick = { palette: null, pairing: null, motif: null, layout: null, dialect: null, colours: null, ...JSON.parse(pk) }; for (const k of Object.keys(x.text)) x.text[k].pos = null; x.photo = { ...x.photo, treatment: null, place: null }; window.__rstr.app.load(x); }', [withp, name, pk])
                idle(pg)
                pg.wait_for_function('() => !!window.__rstr.spec().photo')
                pg.click('[data-tab="photo"]')
                for i in range(appcheck.npages(pg)):
                    appcheck.goto(pg, i)
                    pg.wait_for_timeout(150)
                    pg.screenshot(path=os.path.join(OUT, f'screen-{w}x{h}-adv-{name}-photo-{i + 1}.png'))
                appcheck.goto(pg, 0)
            pg.click('[data-testid="advanced"]')
        pg.close()
    # review R16 S4: the export sheet just after a failure, and at its fullest (Print, bleed, a photo, a failed size), at 360 x 640
    probs = []
    appcheck.run_fullest(b, url, lambda m, *a: probs.append(m), shots=OUT)
    # row R29: the Colour tab with Any style on and a Wada palette picked, at both phone sizes (after the screens are
    # cleared above, so the shots stay)
    appcheck.run_library(b, url, lambda m, *a: probs.append(m), shots=OUT)
    # row R28: the full-size preview at 1x, at 4x on the title, after swipes; then shots/ui-preview.jpg
    appcheck.run_preview(b, url, lambda m, *a: probs.append(m), shots=OUT)
    cells = [(Image.open(os.path.join(OUT, f'screen-{w}x{h}-preview-{v}.png')).convert('RGB'), f'{w}x{h} {lab}')
             for (w, h) in [(412, 915), (360, 640)] for v, lab in [('1x', 'preview 1x'), ('4x', '4x on the title'), ('swiped', 'after swipes')]
             if os.path.exists(os.path.join(OUT, f'screen-{w}x{h}-preview-{v}.png'))]
    strip([cells[:3], cells[3:]] if len(cells) > 3 else [cells], h=900).save(os.path.join(OUT, 'ui-preview.jpg'), quality=88)
    print('wrote shots/ui-preview.jpg')
    for m in probs:
        print('PROBLEM:', m)
    print('wrote shots/screen-*.png')
    if errors:
        print('page errors:', errors)
        sys.exit(1)
