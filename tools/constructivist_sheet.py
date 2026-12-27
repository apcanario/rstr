"""Constructivist's contact sheets (spec 8.15, row R35), called by tools/sheet.py; also runnable alone on a built app:

    python3 tools/constructivist_sheet.py [--out DIR] [name ...]     names: light dark layouts angles palettes pairings text variety photo eye

writes sheet-constructivist-light.jpg and -dark.jpg (12 designs across the formats per mode), layouts-constructivist.jpg (each
layout in three formats), angles-constructivist.jpg (each angle, both ways), palettes-, pairings-, text- and variety-constructivist.jpg,
and photo-constructivist.jpg. `eye`, by name alone, writes the one sheet for Pedro, docs/reviews/R35-constructivist.jpg. Whether it reads
as Constructivist is Pedro's call (H16): no reference image exists.
"""
import os
import sys
from bauhaus_sheet import label, swatched
from sheet_lib import img, strip

FORMATS = ['1:1', '3:4', '9:16', 'A']
BASE = 'x.style = "constructivist"; x.params = {"draw.layout": 2, "draw.paper": 2}; x.finish = "clean"; x.marks = "off"; x.photo = null; x.logo = undefined; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null, elements: null, mood: null, energy: null};'
LAYOUTS = ['wedge', 'diagonal', 'fan', 'bars', 'cross', 'tower', 'poster', 'corner']
TITLES = ['Signal', 'Signal and noise', 'Eight plain words make a long poster title']


def make(pg, js, args):
    return pg.evaluate('(a) => { const x = window.__rstr.spec(); ' + BASE + js + ' return x; }', args)


def seeds(base):
    return f'x.seeds = {{layout: {base + 1000} + n * 7919, colour: {base + 2000} + n * 104729, graphic: {base + 3000} + n * 1299709, type: {base + 4000} + n * 15485863}};'


def name_of(pg, s):
    return pg.evaluate('(s) => { const c = window.__rstr.scene(s); return [c.frame, c.angle, c.graphics.slice(0, 3).join("+")].join(" "); }', s)


def eye(pg):
    """The sheet for Pedro: sixteen designs as Shuffle draws them, eight posters (3:4) over eight phone screens (9:16), each layout once in each."""
    from common import ROOT
    rows = []
    for f, base in [('3:4', 31000), ('9:16', 32000)]:
        cells = []
        for n, l in enumerate(LAYOUTS):
            s = make(pg, 'const [f, n, l, t] = a; x.format = f; x.mode = n % 4 === 3 ? "dark" : "light"; x.pick.layout = l; x.text.find((q) => q.level === "headline").v = t;' + seeds(base), [f, n, l, ['Signal and noise', 'Night market', 'Open house 2027', 'Signal and noise', 'Machine', 'Signal and noise', 'Books for everyone', 'Signal and noise'][n]])
            cells.append((img(pg, s), f'{len(rows) * 8 + n + 1}  {name_of(pg, s)}'))
        rows.append(cells)
    at = os.path.join(ROOT, 'docs/reviews/R35-constructivist.jpg')
    strip([rows[0][:4], rows[0][4:], rows[1][:4], rows[1][4:]], h=860).save(at, quality=84)
    print('wrote', at)


def constructivist_sheets(pg, out, only=None):
    def save(name, rows, **o):
        strip(rows, **o).save(os.path.join(out, f'{name}.jpg'), quality=85)
        print('wrote', os.path.join(out, f'{name}.jpg'))
    on = lambda n: not only or n in only
    if only and 'eye' in only:
        eye(pg)
    for mode in ['light', 'dark']:
        if on(mode):
            specs = [make(pg, 'const [f, n, md] = a; x.format = f; x.mode = md;' + seeds(0 if mode == 'light' else 50), [FORMATS[n % 4], n, mode]) for n in range(12)]
            cells = [(img(pg, s), f'{s["format"]} ' + label(pg, s)) for s in specs]
            save(f'sheet-constructivist-{mode}', [cells[:6], cells[6:]], wrap=True)
    if on('layouts'):
        rows = []
        for i, f in enumerate(['1:1', '3:4', '9:16']):
            specs = [make(pg, 'const [f, n, l] = a; x.format = f; x.pick.layout = l;' + seeds(500 + 90 * i), [f, n, l]) for n, l in enumerate(LAYOUTS)]
            rows.append([(img(pg, s), name_of(pg, s)) for s in specs])
        save('layouts-constructivist', rows, h=460, wrap=True)
    if on('angles'):
        rows = []
        for l in ['wedge', 'bars', 'cross']:
            specs = [make(pg, 'const [n, l, d] = a; x.format = "3:4"; x.pick.layout = l; x.params["layout.angle"] = d;' + seeds(1700), [n, l, d]) for n, d in enumerate([15, 30, 45, 60, -15, -30, -45, -60])]
            rows.append([(img(pg, s), name_of(pg, s)) for s in specs])
        save('angles-constructivist', rows, h=440, wrap=True)
    if on('palettes'):
        rows = []
        for mode in ['light', 'dark']:
            cells = []
            for k, pid in enumerate(pg.evaluate('() => window.__rstr.palettes("constructivist")')):
                s = make(pg, 'const [p, md, l] = a; x.format = "3:4"; x.mode = md; x.pick.palette = p; x.pick.layout = l; x.seeds = {layout: 4242, colour: 1, graphic: 5151, type: 6};', [pid, mode, ['wedge', 'cross', 'bars', 'tower'][k % 4]])
                cells.append((swatched(img(pg, s), pg.evaluate('([p, md]) => window.__rstr.form("constructivist", p, md)', [pid, mode])), f'{pid} {mode}'))
            rows.append(cells)
        save('palettes-constructivist', rows, h=460)
    if on('pairings'):
        pids, rows, missing = pg.evaluate('() => window.__rstr.fonts.pairings("constructivist")'), [], 0
        for lay in ['diagonal', 'tower']:
            cells = []
            for pid in pids:
                pg.evaluate('(id) => window.__rstr.fonts.ensure(id, 8000)', pid)
                s = make(pg, 'const [p, l] = a; x.format = "3:4"; x.pick.pairing = p; x.pick.layout = l; x.seeds = {layout: 4242, colour: 1, graphic: 5151, type: 6};', [pid, lay])
                drawn = pg.evaluate('(s) => window.__rstr.scene(s).pairing', s)
                missing += drawn != pid
                cells.append((img(pg, s), pid if drawn == pid else f'{pid}: NOT LOADED, drawn as {drawn}'))
            rows.append(cells)
        save('pairings-constructivist', rows, h=420)
        if missing:
            print(f'PROBLEM: {missing} pairings NOT LOADED')
    if on('text'):
        rows = []
        for k, title in enumerate(TITLES):
            specs = [make(pg, 'const [f, t, k] = a; x.format = f; x.mode = k % 2 ? "dark" : "light"; x.text.find((l) => l.level === "headline").v = t; x.seeds = {layout: 77 + k * 13 + f.length, colour: 88 + k, graphic: 99 + k, type: 5};', [f, title, k]) for f in FORMATS]
            rows.append([(img(pg, s), f'{s["format"]} {len(title.split())} words {name_of(pg, s)}') for s in specs])
        specs = [make(pg, 'const [f, i, n] = a; x.format = f; x.mode = n % 2 ? "dark" : "light"; x.text = window.__rstr.layerMix(i).slice(0, n); x.seeds = {layout: 300 + i, colour: 400 + i, graphic: 500 + i, type: 6};', [FORMATS[n % 4], 55 + 8 * n, n]) for n in range(1, 9)]
        cells = [(img(pg, s), f'{s["format"]} {len(s["text"])} layers {name_of(pg, s)}') for s in specs]
        save('text-constructivist', rows + [cells[:4], cells[4:]], h=480, wrap=True)
    if on('variety'):
        specs = [make(pg, 'const [n] = a; x.format = "3:4"; x.mode = n % 3 ? "light" : "dark";' + seeds(8100), [n]) for n in range(24)]
        cells = [(img(pg, s), name_of(pg, s)) for s in specs]
        save('variety-constructivist', [cells[:8], cells[8:16], cells[16:]], h=420)
    if on('photo'):
        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-portrait', 3000, 4000, 7])
        specs = [make(pg, 'const [n, l] = a; x.format = n % 2 ? "9:16" : "3:4"; x.pick.layout = l; x.photo = {id: "test-portrait", treatment: null, place: null};' + seeds(6400), [n, LAYOUTS[n % 8]]) for n in range(16)]
        cells = [(img(pg, s), name_of(pg, s)) for s in specs]
        save('photo-constructivist', [cells[:8], cells[8:]], h=460)


if __name__ == '__main__':
    import fontcheck
    from common import ROOT, browser, open_app, served
    args = sys.argv[1:]
    OUT = args.pop(args.index('--out') + 1) if '--out' in args else os.path.join(ROOT, 'shots')
    names = [a for a in args if a != '--out']
    os.makedirs(OUT, exist_ok=True)
    fontcheck.require_bundle('sheet')
    with served() as url, browser() as b:
        pg, errors = open_app(b, url)
        fontcheck.preload(pg, lambda m: print('WARN', m))
        constructivist_sheets(pg, OUT, names)
        if errors:
            print('page errors:', errors)
