"""Row R32 (spec 8.11, 9.4): Japanese text with the real fonts, run by `npm run smoke` (part `japanese`).

1. A design with no Japanese requests no Japanese font file: a fresh page draws designs of every style in the app and
   through the hook, every request is recorded, and none may be for a file of the four Japanese families; no Japanese
   face may be registered. Then a design with Japanese is opened in the app: its voice's files are requested (only the
   slices its characters need), and the stage draws it with them loaded.
2. Mixed Latin and Japanese titles, and all-Japanese titles, over n seeds per style and format: 9.2, the title drawn in
   full, every line within the rule of 8.11, the Japanese face listed on the Scene, and loaded for every run that uses it.
3. A vertical title in Swiss and in Brutalist over n seeds per format: 9.2, drawn in full, columns within the rule.
"""
import re, time
from common import SMALL, idle, over

JP_FILE = re.compile(r'/fonts/gf/[a-z0-9-]+-jp-\d+\.woff2')
STYLES = ['swiss', 'brutal', 'pomo', 'vapor', 'tiles']
FORMATS = ['1:1', '3:4', '9:16', 'A']
# R32, real fonts: the most fallbacks each Japanese run may take at N = 200, by (style, format, vertical); a run not
# listed allows none. Measured counts, so none can grow unseen (review R32 S3: one share of 2.5% let a run at 0 reach 5).
# Above N = 200 scaled as smoke.py's PICKED_FALLBACKS. Measured 17 Dec 2026 after the review fixes: 2 in Postmodern 1:1
# (each drawn in full by the fallback), none elsewhere.
FALLBACKS = {('pomo', '1:1', False): 2}
# R32, real fonts: the least number of designs of each vertical run (N = 200) set vertically or with the setting inert
# (Raw clash, spec 8.3), by (style, format). The rest are layouts with no room for the columns in their first ten
# candidates, set across. Measured counts less a margin of 2 (review R32 S4: one floor of 85% let it slide 15 points).
# Measured 17 Dec 2026: Swiss 187, 193, 189, 193 vertical (none inert); Brutalist 177 + 18, 182 + 18, 182 + 18, 182 + 18.
VERTICAL_FLOOR = {('swiss', '1:1'): 185, ('swiss', '3:4'): 191, ('swiss', '9:16'): 187, ('swiss', 'A'): 191,
                  ('brutal', '1:1'): 193, ('brutal', '3:4'): 198, ('brutal', '9:16'): 198, ('brutal', 'A'): 198}


def no_request(b, url, fail, open_app):
    pg, errors = open_app(b, url)
    hits = []
    pg.on('request', lambda r: hits.append(r.url) if JP_FILE.search(r.url) else None)
    designs = 0
    for k, style in enumerate(STYLES):
        for i in range(6):
            spec = pg.evaluate('([s, i]) => { const x = window.__rstr.spec(); x.style = s; x.format = ["1:1", "3:4", "9:16", "A"][i % 4]; x.seeds = {layout: 300 + i * 7, colour: 400 + i, graphic: 500 + i, type: 600 + i * 13}; return x; }', [style, i + k])
            pg.evaluate('(s) => window.__rstr.app.load(s)', spec)
            pg.evaluate('() => window.__rstr.idle(300000)')
            pg.evaluate('(s) => window.__rstr.render(document.createElement("canvas"), s)', spec)
            designs += 1
    reg = pg.evaluate('() => window.__rstr.fonts.jpRegistered()')
    print(f'japanese: {designs} designs with no Japanese: {len(hits)} Japanese font files requested, {len(reg)} Japanese faces registered')
    if hits or reg:
        fail(f'japanese: a design with no Japanese asked for Japanese fonts: {hits[:3]} {reg}')
    # a design with Japanese, opened in the app: its voice is fetched and the stage draws with it
    spec = pg.evaluate('() => { const x = window.__rstr.spec(); x.style = "swiss"; x.text.find((l) => l.level === "headline").v = "東京の夜"; return x; }')
    pg.evaluate('(s) => window.__rstr.app.load(s)', spec)
    idle(pg)   # with the voice, also where it came after the 4 s of spec 6
    d = pg.evaluate('() => window.__rstr.drawn()')
    sc = pg.evaluate('(s) => window.__rstr.scene(s)', spec)
    un = pg.evaluate('(sc) => window.__rstr.fonts.jpUnloaded(sc)', sc)
    files = sorted(set(hits))
    print(f'japanese: a design with Japanese: {len(files)} Japanese font files requested, drawn with {d and d.get("pairing")}, {len(un)} runs not loaded')
    if not files or un or not d or d.get('pairing') != d.get('wanted'):
        fail(f'japanese: the app did not draw a Japanese title with its voice loaded: {len(files)} files, {un[:3]}, drawn {d}')
    if errors:
        fail('japanese: page errors: ' + '; '.join(errors[:3]))
    pg.close()


def voice_blocked(b, url, fail, open_app):
    """Spec 6's 4 s rule with Japanese (review R32 S6): the voice's files cannot be fetched (every request for one is
    aborted, the service worker blocked so none comes from its cache). A Japanese design opened in the app must draw
    within about 4 s with the pairing asked for (its Latin faces are there), and the note must say the Japanese font is
    offline; the Latin pairing is not blamed."""
    ctx = b.new_context(service_workers='block', viewport={'width': 412, 'height': 915}, device_scale_factor=2.625)
    aborted = []
    ctx.route(JP_FILE, lambda r: (aborted.append(r.request.url), r.abort('internetdisconnected')))
    pg, errors = open_app(b, url, ctx=ctx)
    spec = pg.evaluate('() => { const x = window.__rstr.spec(); x.style = "swiss"; x.pick = { ...x.pick, pairing: null }; x.text.find((l) => l.level === "headline").v = "東京の夜"; return x; }')
    def draw(s):
        t0 = time.time()
        pg.evaluate('(s) => window.__rstr.app.load(s)', s)
        pg.evaluate('() => window.__rstr.idle(300000)')
        return time.time() - t0
    took = draw(spec)
    d = pg.evaluate('() => window.__rstr.drawn()') or {}
    note = pg.evaluate('() => { const n = document.querySelector("[data-testid=font-note]"); return n ? n.textContent : ""; }')
    blank = pg.evaluate('() => { const c = document.querySelector("canvas"); return !c || c.width < 2; }')
    print(f'japanese: voice files blocked ({len(aborted)} aborted): drawn in {took:.1f} s with {d.get("pairing")} (wanted {d.get("wanted")}), note "{d.get("note")}", on the page "{note}"')
    if not aborted:
        fail('japanese: the voice-blocked case requested no Japanese file (the case tested nothing)')
    # 4 s of the app's own wait and the drawing; measured again on a fresh page where it is over
    def again():
        nonlocal pg
        pg.close()
        pg, _ = open_app(b, url, ctx=ctx)
        return draw(spec)
    if over(took, 6, again) or blank or d.get('pairing') != d.get('wanted') or 'Japanese font offline' not in (d.get('note') or '') or 'Japanese font offline' not in (note or ''):
        fail(f'japanese: with the voice offline the stage did not draw the pairing asked for with the note in about 4 s: {took:.1f} s, {d}, note on the page "{note}"')
    if errors:
        fail('japanese: page errors (voice blocked): ' + '; '.join(errors[:3]))
    ctx.close()


def run(b, url, pg, n, fail, open_app):
    t0 = time.time()
    no_request(b, url, fail, open_app)
    voice_blocked(b, url, fail, open_app)
    chars = pg.evaluate('() => window.__rstr.proof.jpChars()')
    if not pg.evaluate('(c) => window.__rstr.fonts.ensureJp(c, 120000)', chars):
        fail('japanese: the four voices did not load from the bundle for the test characters')
    runs = [(s, f, None) for s in STYLES for f in FORMATS] + [(s, f, True) for s in ['swiss', 'brutal'] for f in FORMATS]
    for style, fmt, vert in runs:
        r = pg.evaluate('(o) => window.__rstr.proof.japanese(o)', {'style': style, 'format': fmt, 'n': n, 'vertical': vert})
        label = f'japanese {style:6} {fmt:4}' + (' vertical' if vert else '')
        print(f'{label}: {r["count"]} designs, {r["fallbacks"]} fallbacks, {r["vertical"]} vertical, {r["inert"]} inert, {len(r["failures"])} failing 9.2, {len(r["unfit"])} not in full, {len(r["breaks"])} bad breaks, {len(r["faces"])} faces')
        for f in r['failures'][:3]:
            fail(f'{label} 9.2: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:3]), f['spec'])
        for u in r['unfit'][:3]:
            fail(f'{label}: {u["why"]}', u['spec'])
        for x in r['breaks'][:3]:
            fail(f'{label}: line against the rule of 8.11: {x["why"]}: {x["line"]}', x['spec'])
        for x in r['faces'][:3]:
            fail(f'{label}: {x["why"]}', x['spec'])
        rec = FALLBACKS.get((style, fmt, bool(vert)), 0)
        most = rec if n <= 200 else -(-rec * n // 200)
        if r['fallbacks'] > most:
            fail(f'{label}: {r["fallbacks"]} fallbacks, at most {most}')
        if vert:
            least = VERTICAL_FLOOR.get((style, fmt), 200) * n // 200
            # a share of 200 seeds, so read at the full tier; at small, at least one design is set vertically
            if r['vertical'] + r['inert'] < (1 if SMALL else least):
                fail(f'{label}: {r["vertical"]} of {n} set vertically ({r["inert"]} inert), at least {least} expected')
    # every Japanese run of some designs drawn with its characters loaded in its voice (never a fallback face, spec 6)
    bad = pg.evaluate('''() => { const out = []; for (const s of ["swiss", "brutal", "pomo", "vapor", "tiles"]) for (let i = 0; i < 12; i++) {
        const sp = window.__rstr.proof.jpSpec(s, ["1:1", "3:4", "9:16", "A"][i % 4], i); const sc = window.__rstr.scene(sp);
        const u = window.__rstr.fonts.unloaded(sc); if (u.length) out.push([s, i, u.slice(0, 3)]); } return out; }''')
    print(f'japanese: 60 designs checked for unloaded faces: {len(bad)} with one')
    for x in bad[:3]:
        fail(f'japanese: drawn with a face not loaded: {x}')
    print(f'japanese checks took {time.time() - t0:.0f} s')
