"""Tiles' contact sheets (spec 8.12, row R38), called by tools/sheet.py; also runnable alone on a built app:

    python3 tools/tiles_sheet.py

writes shots/sheet-tiles-light.jpg and sheet-tiles-dark.jpg (12 designs across the formats per mode), palettes-tiles.jpg
(every palette, light above dark, with its fields as swatches), modules-tiles.jpg (one module list shuffled 12 times,
light and dark), photos-tiles.jpg (R39: four test photos, one module list shuffled 12 times, light and dark) and
text-tiles.jpg (1, 3 and 8 title words; 1 to 8 layers). Whether it looks like what Pedro asked for
is his call (H13); the scripts only prove it legal.
"""
import os
from PIL import Image, ImageDraw
from sheet_lib import img, strip

FORMATS = ['1:1', '3:4', '9:16', 'A']
BASE = 'x.params = {}; x.finish = "clean"; x.marks = "off"; x.photo = null; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null, elements: null, mood: null, energy: null};'


def label(pg, spec):
    return pg.evaluate('(s) => { const c = window.__rstr.scene(s); const m = c.modules || {}; return [c.frame, c.palette, c.pairing, `t${m.text}g${m.graphic}p${m.photo}c${m.colour}`, c.layout, (c.flagged || []).length ? "flagged " + c.flagged.join(",") : ""].join(" "); }', spec)


def swatched(im, form):
    cs = [form['ground']] + list(form.get('fields') or [])
    sw = Image.new('RGB', (im.width, im.height + im.height // 10), (34, 34, 38))
    sw.paste(im, (0, 0))
    d = ImageDraw.Draw(sw)
    w = im.width / len(cs)
    for i, c in enumerate(cs):
        h = c.lstrip('#')
        d.rectangle([int(i * w), im.height + 6, int((i + 1) * w) - 4, sw.height], fill=tuple(int(h[j:j + 2], 16) for j in (0, 2, 4)))
    return sw


def tiles_sheets(pg, out):
    # 12 designs per mode across the four formats, the same seeds in both modes
    for mode in ['light', 'dark']:
        rows = []
        for row in range(2):
            cells = []
            for i in range(6):
                n = row * 6 + i
                spec = pg.evaluate('([f, n, md]) => { const x = window.__rstr.spec(); x.style = "tiles"; x.format = f; x.mode = md; ' + BASE + ' x.seeds = {layout: 1000 + n * 7919, colour: 2000 + n * 104729, graphic: 3000 + n * 1299709, type: 4000 + n * 31}; return x; }', [FORMATS[n % 4], n, mode])
                cells.append((img(pg, spec), f'{FORMATS[n % 4]} {mode} ' + label(pg, spec)))
            rows.append(cells)
        strip(rows).save(os.path.join(out, f'sheet-tiles-{mode}.jpg'), quality=85)
        print('wrote', f'shots/sheet-tiles-{mode}.jpg')
    # every palette, light above dark, one design at 3:4; under each cell the paper and the fields
    ids = pg.evaluate('() => window.__rstr.palettes("tiles")')
    rows = []
    for mode in ['light', 'dark']:
        cells = []
        for pid in ids:
            spec = pg.evaluate('([p, md]) => { const x = window.__rstr.spec(); x.style = "tiles"; x.format = "3:4"; x.mode = md; ' + BASE + ' x.pick.palette = p; x.pick.modules = {graphic: 2, photo: 0, colour: 2}; x.seeds = {layout: 4242, colour: 1, graphic: 5151, type: 6}; return x; }', [pid, mode])
            form = pg.evaluate('([p, md]) => window.__rstr.form("tiles", p, md)', [pid, mode])
            cells.append((swatched(img(pg, spec), form), f'{pid} {mode}; swatches: paper, fields'))
        rows.append(cells)
    strip(rows, h=460).save(os.path.join(out, 'palettes-tiles.jpg'), quality=85)
    print('wrote shots/palettes-tiles.jpg')
    # one module list (the default text, two graphic modules, one colour) shuffled 12 times: what Shuffle changes is
    # the order, the size and the colour, not what the modules hold
    rows = []
    for mode in ['light', 'dark']:
        cells = []
        for n in range(12):
            spec = pg.evaluate('([n, md]) => { const x = window.__rstr.spec(); x.style = "tiles"; x.format = "3:4"; x.mode = md; ' + BASE + ' x.pick.modules = {graphic: 2, photo: 0, colour: 1}; x.seeds = {layout: 6100 + n * 7919, colour: 6200 + n * 104729, graphic: 6300 + n * 1299709, type: 6400}; return x; }', [n, mode])
            cells.append((img(pg, spec), f'shuffle {n + 1} {mode} ' + label(pg, spec)))
        rows += [cells[:6], cells[6:]]
    strip(rows, h=420).save(os.path.join(out, 'modules-tiles.jpg'), quality=85)
    print('wrote shots/modules-tiles.jpg')
    # R39: four test photos, one per photo module, one module list (the default text, four photo modules, one graphic)
    # shuffled 12 times, light and dark; each photo with its own treatment (the stream's) and focus
    for i, (w, h, sd) in enumerate([(3000, 4000, 7), (4000, 2600, 11), (3000, 3000, 13), (2400, 4000, 17)]):
        # each with a numeral and a hue of its own, so the sheet shows which module holds which photo (review R39 M5)
        pg.evaluate('([i, w, h, s, m]) => window.__rstr.photo.test(i, w, h, s, m)', [f'sheet-photo-{i}', w, h, sd, {'n': i}])
    rows = []
    for mode in ['light', 'dark']:
        cells = []
        for n in range(12):
            spec = pg.evaluate('([n, md]) => { const x = window.__rstr.spec(); x.style = "tiles"; x.format = "3:4"; x.mode = md; ' + BASE + ' x.pick.modules = {graphic: 1, photo: 4, colour: 0}; x.photo = {id: "sheet-photo-0", treatment: null, place: null, more: [{id: "sheet-photo-1", treatment: null}, {id: "sheet-photo-2", treatment: null, focus: {x: 0.3, y: 0.3}}, {id: "sheet-photo-3", treatment: null}]}; x.seeds = {layout: 8100 + n * 7919, colour: 8200 + n * 104729, graphic: 8300 + n * 1299709, type: 8400}; return x; }', [n, mode])
            treats = pg.evaluate('(s) => window.__rstr.scene(s).items.filter((i) => i.kind === "graphic" && i.name === "photo").map((i) => i.params.treat).join(",")', spec)
            cells.append((img(pg, spec), f'shuffle {n + 1} {mode} ' + label(pg, spec) + f' photos {treats}'))
        rows += [cells[:6], cells[6:]]
    strip(rows, h=420, wrap=True).save(os.path.join(out, 'photos-tiles.jpg'), quality=85)
    print('wrote shots/photos-tiles.jpg')
    # text: 1, 3 and 8 title words in each format; then 1 to 8 layers of mixed levels
    rows = []
    for k, title in enumerate(['Signal', 'Signal and noise', 'Eight plain words make a long poster title']):
        cells = []
        for fmt in FORMATS:
            spec = pg.evaluate('([f, t, k]) => { const x = window.__rstr.spec(); x.style = "tiles"; x.format = f; x.mode = k % 2 ? "dark" : "light"; ' + BASE + ' x.text.find((l) => l.level === "headline").v = t; x.seeds = {layout: 77 + k * 13, colour: 88 + k, graphic: 99 + k, type: 5}; return x; }', [fmt, title, k])
            cells.append((img(pg, spec), f'{fmt} {len(title.split())} words ' + label(pg, spec)))
        rows.append(cells)
    cells = []
    for n in range(1, 9):
        i = 55 + 8 * n
        spec = pg.evaluate('([f, i, n]) => { const x = window.__rstr.spec(); x.style = "tiles"; x.format = f; x.mode = n % 2 ? "dark" : "light"; ' + BASE + ' const L = window.__rstr.layerMix(i); x.text = L.slice(0, n); x.seeds = {layout: 300 + i, colour: 400 + i, graphic: 500 + i, type: 6}; return x; }', [FORMATS[n % 4], i, n])
        cells.append((img(pg, spec), f'{FORMATS[n % 4]} {len(spec["text"])} layers ' + label(pg, spec)))
    rows += [cells[:4], cells[4:]]
    strip(rows, h=480).save(os.path.join(out, 'text-tiles.jpg'), quality=85)
    print('wrote shots/text-tiles.jpg')


if __name__ == '__main__':
    import fontcheck
    from common import ROOT, browser, open_app, served
    OUT = os.path.join(ROOT, 'shots')
    os.makedirs(OUT, exist_ok=True)
    fontcheck.require_bundle('sheet')
    with served() as url, browser() as b:
        pg, errors = open_app(b, url)
        fontcheck.preload(pg, lambda m: print('WARN', m))
        tiles_sheets(pg, OUT)
        if errors:
            print('page errors:', errors)
