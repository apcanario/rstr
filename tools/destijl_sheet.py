"""De Stijl's contact sheets (spec 8.14, row R34), called by tools/sheet.py; also runnable alone on a built app:

    python3 tools/destijl_sheet.py [--out DIR] [name ...]     names: light dark palettes pairings text variety layouts

writes sheet-destijl-light.jpg and sheet-destijl-dark.jpg (12 designs across the formats per mode), palettes-destijl.jpg
(every palette, light above dark, with its colours as swatches), pairings-destijl.jpg, text-destijl.jpg (1, 3 and 8 title
words in each format; 1 to 8 layers), variety-destijl.jpg (24 shuffles at 3:4) and layouts-destijl.jpg (each layout in
three formats). No reference image exists: whether it reads as De Stijl, and not as Tiles with lines, is Pedro's call (H16).
"""
import os
import sys
from bauhaus_sheet import label, swatched
from sheet_lib import img, strip

FORMATS = ['1:1', '3:4', '9:16', 'A']
BASE = 'x.style = "destijl"; x.params = {}; x.finish = "clean"; x.marks = "off"; x.photo = null; x.logo = undefined; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null, elements: null, mood: null, energy: null};'
LAYOUTS = ['lattice', 'cross', 'corner', 'column', 'band', 'frame', 'open', 'counter']


def make(pg, js, args):
    return pg.evaluate('(a) => { const x = window.__rstr.spec(); ' + BASE + js + ' return x; }', args)


def seeds(base):
    return f'x.seeds = {{layout: {base + 1000} + n * 7919, colour: {base + 2000} + n * 104729, graphic: {base + 3000} + n * 1299709, type: {base + 4000} + n * 15485863}};'


def destijl_sheets(pg, out, only=None):
    def save(name, rows, **o):
        strip(rows, **o).save(os.path.join(out, f'{name}.jpg'), quality=85)
        print('wrote', os.path.join(out, f'{name}.jpg'))
    on = lambda n: not only or n in only
    for mode in ['light', 'dark']:
        if on(mode):
            rows = []
            for row in range(2):
                specs = [make(pg, 'const [f, n, md] = a; x.format = f; x.mode = md;' + seeds(0 if mode == 'light' else 50), [FORMATS[n % 4], n, mode]) for n in range(row * 6, row * 6 + 6)]
                rows.append([(img(pg, s), f'{s["format"]} ' + label(pg, s)) for s in specs])
            save(f'sheet-destijl-{mode}', rows, wrap=True)
    if on('layouts'):
        rows = []
        for i, f in enumerate(['1:1', '3:4', '9:16']):
            specs = [make(pg, 'const [f, n, l] = a; x.format = f; x.pick.layout = l;' + seeds(500 + 90 * i), [f, n, l]) for n, l in enumerate(LAYOUTS)]
            rows.append([(img(pg, s), label(pg, s)) for s in specs])
        save('layouts-destijl', rows, h=460, wrap=True)
    if on('palettes'):
        rows = []
        for mode in ['light', 'dark']:
            cells = []
            for k, pid in enumerate(pg.evaluate('() => window.__rstr.palettes("destijl")')):
                s = make(pg, 'const [p, md, l] = a; x.format = "3:4"; x.mode = md; x.pick.palette = p; x.pick.layout = l; x.seeds = {layout: 4242, colour: 1, graphic: 5151, type: 6};', [pid, mode, ['lattice', 'corner', 'column', 'frame'][k % 4]])
                cells.append((swatched(img(pg, s), pg.evaluate('([p, md]) => window.__rstr.form("destijl", p, md)', [pid, mode])), f'{pid} {mode}'))
            rows.append(cells)
        save('palettes-destijl', rows, h=460)
    if on('pairings'):
        pids, rows, missing = pg.evaluate('() => window.__rstr.fonts.pairings("destijl")'), [], 0
        for lay in ['corner', 'cross']:
            cells = []
            for pid in pids:
                pg.evaluate('(id) => window.__rstr.fonts.ensure(id, 8000)', pid)
                s = make(pg, 'const [p, l] = a; x.format = "3:4"; x.pick.pairing = p; x.pick.layout = l; x.seeds = {layout: 4242, colour: 1, graphic: 5151, type: 6};', [pid, lay])
                drawn = pg.evaluate('(s) => window.__rstr.scene(s).pairing', s)
                missing += drawn != pid
                cells.append((img(pg, s), pid if drawn == pid else f'{pid}: NOT LOADED, drawn as {drawn}'))
            rows += [cells[:6], cells[6:]]
        save('pairings-destijl', rows, h=420)
        if missing:
            print(f'PROBLEM: {missing} pairings NOT LOADED')
    if on('text'):
        rows = []
        for k, title in enumerate(['Signal', 'Signal and noise', 'Eight plain words make a long poster title']):
            specs = [make(pg, 'const [f, t, k] = a; x.format = f; x.mode = k % 2 ? "dark" : "light"; x.text.find((l) => l.level === "headline").v = t; x.seeds = {layout: 77 + k * 13 + f.length, colour: 88 + k, graphic: 99 + k, type: 5};', [f, title, k]) for f in FORMATS]
            rows.append([(img(pg, s), f'{s["format"]} {len(title.split())} words ' + label(pg, s)) for s in specs])
        specs = [make(pg, 'const [f, i, n] = a; x.format = f; x.mode = n % 2 ? "dark" : "light"; x.text = window.__rstr.layerMix(i).slice(0, n); x.seeds = {layout: 300 + i, colour: 400 + i, graphic: 500 + i, type: 6};', [FORMATS[n % 4], 55 + 8 * n, n]) for n in range(1, 9)]
        cells = [(img(pg, s), f'{s["format"]} {len(s["text"])} layers ' + label(pg, s)) for s in specs]
        save('text-destijl', rows + [cells[:4], cells[4:]], h=480, wrap=True)
    if on('variety'):
        specs = [make(pg, 'const [n] = a; x.format = "3:4"; x.mode = n % 3 ? "light" : "dark";' + seeds(8100), [n]) for n in range(24)]
        cells = [(img(pg, s), pg.evaluate('(s) => { const c = window.__rstr.scene(s); return [c.frame, c.graphics.slice(0, 3).join("+")].join(" "); }', s)) for s in specs]
        save('variety-destijl', [cells[:8], cells[8:16], cells[16:]], h=420)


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
        destijl_sheets(pg, OUT, names)
        if errors:
            print('page errors:', errors)
