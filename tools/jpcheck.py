"""Row R32 (spec 8.11, 9.4): Japanese text with the real fonts, run by `npm run smoke` (part `japanese`).

1. A design with no Japanese requests no Japanese font file: a fresh page draws designs of every style in the app and
   through the hook, every request is recorded, and none may be for a file of the four Japanese families; no Japanese
   face may be registered. Then a design with Japanese is opened in the app: its voice's files are requested (only the
   slices its characters need), and the stage draws it with them loaded.
2. Mixed Latin and Japanese titles, and all-Japanese titles, over n seeds per style and format: 9.2, the title drawn in
   full, every line within the rule of 8.11, the Japanese face listed on the Scene, and loaded for every run that uses it.
3. A vertical title in Swiss and in Brutalist over n seeds per format: 9.2, drawn in full, columns within the rule.
"""
import json, re, time

JP_FILE = re.compile(r'/fonts/gf/[a-z0-9-]+-jp-\d+\.woff2')
STYLES = ['swiss', 'brutal', 'pomo', 'vapor', 'tiles']
FORMATS = ['1:1', '3:4', '9:16', 'A']
# R32, real fonts: the most fallbacks a Japanese run may take, as a share of its designs. Measured on 16 Dec 2026 at
# N = 200: 4 in Postmodern 1:1 (the 23-character title in photocopy's square zones; each drawn in full by the fallback),
# 2 in Brutalist 1:1, 1 in Brutalist 1:1 vertical, none elsewhere; the ceiling is 2.5% (5 of 200), so it cannot grow unseen
FALLBACK_SHARE = 0.025
# the least share of the vertical run set vertically (the rest: layouts with no room for the columns in their first ten
# candidates, and Raw's clash, spec 8.3)
VERTICAL_SHARE = 0.85


def no_request(b, url, fail, open_app):
    pg, errors = open_app(b, url)
    hits = []
    pg.on('request', lambda r: hits.append(r.url) if JP_FILE.search(r.url) else None)
    designs = 0
    for k, style in enumerate(STYLES):
        for i in range(6):
            spec = pg.evaluate('([s, i]) => { const x = window.__rstr.spec(); x.style = s; x.format = ["1:1", "3:4", "9:16", "A"][i % 4]; x.seeds = {layout: 300 + i * 7, colour: 400 + i, graphic: 500 + i, type: 600 + i * 13}; return x; }', [style, i + k])
            pg.evaluate('(s) => window.__rstr.app.load(s)', spec)
            pg.evaluate('() => window.__rstr.idle()')
            pg.evaluate('(s) => window.__rstr.render(document.createElement("canvas"), s)', spec)
            designs += 1
    reg = pg.evaluate('() => window.__rstr.fonts.jpRegistered()')
    print(f'japanese: {designs} designs with no Japanese: {len(hits)} Japanese font files requested, {len(reg)} Japanese faces registered')
    if hits or reg:
        fail(f'japanese: a design with no Japanese asked for Japanese fonts: {hits[:3]} {reg}')
    # a design with Japanese, opened in the app: its voice is fetched and the stage draws with it
    spec = pg.evaluate('() => { const x = window.__rstr.spec(); x.style = "swiss"; x.text.find((l) => l.level === "headline").v = "東京の夜"; return x; }')
    pg.evaluate('(s) => window.__rstr.app.load(s)', spec)
    pg.evaluate('() => window.__rstr.idle(30000)')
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


def run(b, url, pg, n, fail, open_app):
    t0 = time.time()
    no_request(b, url, fail, open_app)
    chars = pg.evaluate('() => window.__rstr.proof.jpChars()')
    if not pg.evaluate('(c) => window.__rstr.fonts.ensureJp(c, 120000)', chars):
        fail('japanese: the four voices did not load from the bundle for the test characters')
    runs = [(s, f, None) for s in STYLES for f in FORMATS] + [(s, f, True) for s in ['swiss', 'brutal'] for f in FORMATS]
    for style, fmt, vert in runs:
        r = pg.evaluate('(o) => window.__rstr.proof.japanese(o)', {'style': style, 'format': fmt, 'n': n, 'vertical': vert})
        label = f'japanese {style:6} {fmt:4}' + (' vertical' if vert else '')
        print(f'{label}: {r["count"]} designs, {r["fallbacks"]} fallbacks, {r["vertical"]} vertical, {len(r["failures"])} failing 9.2, {len(r["unfit"])} not in full, {len(r["breaks"])} bad breaks, {len(r["faces"])} faces')
        for f in r['failures'][:3]:
            fail(f'{label} 9.2: ' + '; '.join(f'rule {x["rule"]} {x["part"]}: {x["msg"]}' for x in f['failures'][:3]), f['spec'])
        for u in r['unfit'][:3]:
            fail(f'{label}: {u["why"]}', u['spec'])
        for x in r['breaks'][:3]:
            fail(f'{label}: line against the rule of 8.11: {x["why"]}: {x["line"]}', x['spec'])
        for x in r['faces'][:3]:
            fail(f'{label}: {x["why"]}', x['spec'])
        if r['fallbacks'] > n * FALLBACK_SHARE:
            fail(f'{label}: {r["fallbacks"]} fallbacks, at most {int(n * FALLBACK_SHARE)}')
        if vert and r['vertical'] < n * VERTICAL_SHARE:
            fail(f'{label}: {r["vertical"]} of {n} set vertically, at least {int(n * VERTICAL_SHARE)} expected')
    # every Japanese run of some designs drawn with its characters loaded in its voice (never a fallback face, spec 6)
    bad = pg.evaluate('''() => { const out = []; for (const s of ["swiss", "brutal", "pomo", "vapor", "tiles"]) for (let i = 0; i < 12; i++) {
        const sp = window.__rstr.proof.jpSpec(s, ["1:1", "3:4", "9:16", "A"][i % 4], i); const sc = window.__rstr.scene(sp);
        const u = window.__rstr.fonts.jpUnloaded(sc).concat(window.__rstr.fonts.unloaded(sc)); if (u.length) out.push([s, i, u.slice(0, 3)]); } return out; }''')
    print(f'japanese: 60 designs checked for unloaded faces: {len(bad)} with one')
    for x in bad[:3]:
        fail(f'japanese: drawn with a face not loaded: {x}')
    print(f'japanese checks took {time.time() - t0:.0f} s')
