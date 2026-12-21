"""Bauhaus' contact sheets (spec 8.13, row R33), called by tools/sheet.py; also runnable alone on a built app:

    python3 tools/bauhaus_sheet.py

writes shots/sheet-bauhaus-light.jpg and sheet-bauhaus-dark.jpg (12 designs across the formats per mode, the dialect the
layout stream's), sheet-bauhaus-dessau.jpg and sheet-bauhaus-neue.jpg (12 designs each, its four layouts in turn, light
and dark alternating), palettes-bauhaus.jpg (every palette, light above dark, with ground, ink and the three accents as
swatches), pairings-bauhaus.jpg (every pairing on one Dessau and one Neue design), text-bauhaus.jpg (1, 3 and 8 title
words in each format; 1 to 8 layers) and variety-bauhaus.jpg (24 shuffles at 3:4). No reference image exists: whether
it looks like Bauhaus, and not like Swiss, is Pedro's call (H16); the scripts only prove it legal.
"""
import os
from PIL import Image, ImageDraw
from sheet_lib import img, strip

FORMATS = ['1:1', '3:4', '9:16', 'A']
BASE = 'x.style = "bauhaus"; x.params = {}; x.finish = "clean"; x.marks = "off"; x.photo = null; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null, elements: null, mood: null, energy: null};'
DIALECT_LAYOUTS = {'dessau': ['bars', 'forms', 'diagonal', 'column'], 'neue': ['axis', 'rule', 'list', 'typophoto']}


def label(pg, spec):
    return pg.evaluate('(s) => { const c = window.__rstr.scene(s); return [c.frame, c.graphics.slice(0, 2).join("+"), c.palette, c.pairing, c.layout, (c.flagged || []).length ? "flagged" : ""].join(" "); }', spec)


def swatched(im, form):
    cs = [form[k] for k in ('ground', 'ink', 'accent', 'accent2', 'accent3') if form.get(k)]
    sw = Image.new('RGB', (im.width, im.height + im.height // 10), (34, 34, 38))
    sw.paste(im, (0, 0))
    d = ImageDraw.Draw(sw)
    w = im.width / len(cs)
    for i, c in enumerate(cs):
        h = c.lstrip('#')
        d.rectangle([int(i * w), im.height + 6, int((i + 1) * w) - 4, sw.height], fill=tuple(int(h[j:j + 2], 16) for j in (0, 2, 4)))
    return sw


def bauhaus_sheets(pg, out):
    for mode in ['light', 'dark']:
        rows = []
        for row in range(2):
            cells = []
            for i in range(6):
                n = row * 6 + i
                spec = pg.evaluate('([f, n, md]) => { const x = window.__rstr.spec(); ' + BASE + ' x.format = f; x.mode = md; x.seeds = {layout: 1000 + n * 7919, colour: 2000 + n * 104729, graphic: 3000 + n * 1299709, type: 4000 + n * 31}; return x; }', [FORMATS[n % 4], n, mode])
                cells.append((img(pg, spec), f'{FORMATS[n % 4]} {mode} ' + label(pg, spec)))
            rows.append(cells)
        strip(rows, wrap=True).save(os.path.join(out, f'sheet-bauhaus-{mode}.jpg'), quality=85)
        print('wrote', f'shots/sheet-bauhaus-{mode}.jpg')
    for d, lays in DIALECT_LAYOUTS.items():
        rows = []
        for row in range(2):
            cells = []
            for i in range(6):
                n = row * 6 + i
                spec = pg.evaluate('([d, n, f, l]) => { const x = window.__rstr.spec(); ' + BASE + ' x.format = f; x.mode = n % 2 ? "dark" : "light"; x.pick.dialect = d; x.pick.layout = l; x.seeds = {layout: 7100 + n * 7919, colour: 7200 + n * 104729, graphic: 7300 + n * 1299709, type: 7400 + n * 31}; return x; }', [d, n, FORMATS[n % 4], lays[n % 4]])
                cells.append((img(pg, spec), f'{FORMATS[n % 4]} ' + label(pg, spec)))
            rows.append(cells)
        strip(rows, wrap=True).save(os.path.join(out, f'sheet-bauhaus-{d}.jpg'), quality=85)
        print('wrote', f'shots/sheet-bauhaus-{d}.jpg')
    ids = pg.evaluate('() => window.__rstr.palettes("bauhaus")')
    rows = []
    for mode in ['light', 'dark']:
        cells = []
        for k, pid in enumerate(ids):
            spec = pg.evaluate('([p, md, k]) => { const x = window.__rstr.spec(); ' + BASE + ' x.format = "3:4"; x.mode = md; x.pick.palette = p; x.pick.layout = k % 2 ? "bars" : "forms"; x.seeds = {layout: 4242, colour: 1, graphic: 5151, type: 6}; return x; }', [pid, mode, k])
            form = pg.evaluate('([p, md]) => window.__rstr.form("bauhaus", p, md)', [pid, mode])
            cells.append((swatched(img(pg, spec), form), f'{pid} {mode}'))
        rows.append(cells)
    strip(rows, h=460).save(os.path.join(out, 'palettes-bauhaus.jpg'), quality=85)
    print('wrote shots/palettes-bauhaus.jpg')
    pids = pg.evaluate('() => window.__rstr.fonts.pairings("bauhaus")')
    rows, missing = [], 0
    for lay in ['bars', 'rule']:
        cells = []
        for pid in pids:
            pg.evaluate('(id) => window.__rstr.fonts.ensure(id, 8000)', pid)
            spec = pg.evaluate('([p, l]) => { const x = window.__rstr.spec(); ' + BASE + ' x.format = "3:4"; x.mode = "light"; x.pick.pairing = p; x.pick.layout = l; x.seeds = {layout: 4242, colour: 1, graphic: 5151, type: 6}; return x; }', [pid, lay])
            drawn = pg.evaluate('(s) => window.__rstr.scene(s).pairing', spec)
            missing += drawn != pid
            cells.append((img(pg, spec), pid if drawn == pid else f'{pid}: NOT LOADED, drawn as {drawn}'))
        rows += [cells[:6], cells[6:]]
    strip(rows, h=420).save(os.path.join(out, 'pairings-bauhaus.jpg'), quality=85)
    print('wrote shots/pairings-bauhaus.jpg' + (f': {missing} NOT LOADED' if missing else ''))
    rows = []
    for k, title in enumerate(['Signal', 'Signal and noise', 'Eight plain words make a long poster title']):
        cells = []
        for fmt in FORMATS:
            spec = pg.evaluate('([f, t, k]) => { const x = window.__rstr.spec(); ' + BASE + ' x.format = f; x.mode = k % 2 ? "dark" : "light"; x.text.find((l) => l.level === "headline").v = t; x.seeds = {layout: 77 + k * 13 + f.length, colour: 88 + k, graphic: 99 + k, type: 5}; return x; }', [fmt, title, k])
            cells.append((img(pg, spec), f'{fmt} {len(title.split())} words ' + label(pg, spec)))
        rows.append(cells)
    cells = []
    for n in range(1, 9):
        i = 55 + 8 * n
        spec = pg.evaluate('([f, i, n]) => { const x = window.__rstr.spec(); ' + BASE + ' x.format = f; x.mode = n % 2 ? "dark" : "light"; const L = window.__rstr.layerMix(i); x.text = L.slice(0, n); x.seeds = {layout: 300 + i, colour: 400 + i, graphic: 500 + i, type: 6}; return x; }', [FORMATS[n % 4], i, n])
        cells.append((img(pg, spec), f'{FORMATS[n % 4]} {len(spec["text"])} layers ' + label(pg, spec)))
    rows += [cells[:4], cells[4:]]
    strip(rows, h=480, wrap=True).save(os.path.join(out, 'text-bauhaus.jpg'), quality=85)
    print('wrote shots/text-bauhaus.jpg')
    rows = []
    for row in range(3):
        cells = []
        for i in range(8):
            n = row * 8 + i
            spec = pg.evaluate('([n]) => { const x = window.__rstr.spec(); ' + BASE + ' x.format = "3:4"; x.mode = n % 3 ? "light" : "dark"; x.seeds = {layout: 9100 + n * 7919, colour: 9200 + n * 104729, graphic: 9300 + n * 1299709, type: 9400 + n * 31}; return x; }', [n])
            sc = pg.evaluate('(s) => { const c = window.__rstr.scene(s); return [c.frame, c.graphics.slice(0, 3).join("+")].join(" "); }', spec)
            cells.append((img(pg, spec), sc))
        rows.append(cells)
    strip(rows, h=420).save(os.path.join(out, 'variety-bauhaus.jpg'), quality=85)
    print('wrote shots/variety-bauhaus.jpg')


if __name__ == '__main__':
    import fontcheck
    from common import ROOT, browser, open_app, served
    OUT = os.path.join(ROOT, 'shots')
    os.makedirs(OUT, exist_ok=True)
    fontcheck.require_bundle('sheet')
    with served() as url, browser() as b:
        pg, errors = open_app(b, url)
        fontcheck.preload(pg, lambda m: print('WARN', m))
        bauhaus_sheets(pg, OUT)
        if errors:
            print('page errors:', errors)
