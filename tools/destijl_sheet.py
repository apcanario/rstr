"""De Stijl's contact sheets (spec 8.14, row R34), called by tools/sheet.py; also runnable alone on a built app:

    python3 tools/destijl_sheet.py [--out DIR] [--full DIR] [name ...]     names: light dark palettes pairings text variety layouts look fresh

writes sheet-destijl-light.jpg and sheet-destijl-dark.jpg (12 designs across the formats per mode), palettes-destijl.jpg
(every palette, light above dark, with its colours as swatches), pairings-destijl.jpg, text-destijl.jpg (1, 3 and 8 title
words in each format; 1 to 8 layers), variety-destijl.jpg (24 shuffles at 3:4) and layouts-destijl.jpg (each layout in
three formats). `look`, by name alone, writes the two sheets of RSTR-8 for the phone: docs/reviews/RSTR-8-destijl.jpg, the
twelve seeds of R34's sheet as poster (3:4) and phone screen (9:16), the first draw beside the second, and
docs/reviews/RSTR-8-simple.jpg, the same twelve under the mood Geometric. `fresh`, by name alone, writes the sheet of the
viewer's last look (RS-3), docs/reviews/RS-3-destijl.jpg: 36 designs as a new one is drawn today, numbered, on seeds that
no sheet before it had; with --full DIR each one goes there in its export size too. No reference image exists: whether it reads as
De Stijl is Pedro's call (H16).
"""
import os
import sys
from bauhaus_sheet import label, swatched
from sheet_lib import img, strip

FORMATS = ['1:1', '3:4', '9:16', 'A']
BASE = 'x.style = "destijl"; x.params = {"destijl.layout": 2, "destijl.colour": 2, "destijl.type": 2, "destijl.graphic": 2, "destijl.count": 2}; x.finish = "clean"; x.marks = "off"; x.photo = null; x.logo = undefined; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null, elements: null, mood: null, energy: null};'
FULL = None
LAYOUTS = ['lattice', 'cross', 'corner', 'column', 'band', 'frame', 'open', 'counter']


def make(pg, js, args):
    return pg.evaluate('(a) => { const x = window.__rstr.spec(); ' + BASE + js + ' return x; }', args)


def seeds(base):
    return f'x.seeds = {{layout: {base + 1000} + n * 7919, colour: {base + 2000} + n * 104729, graphic: {base + 3000} + n * 1299709, type: {base + 4000} + n * 15485863}};'


TITLES = ['Signal', 'Signal and noise', 'Night market', 'Extraordinary architecture', 'Eight plain words make a long poster title', 'Open house 2027']


def fresh_specs(pg):
    """1 to 24: the words of the app's first design; 25 to 30: other titles; 31 to 36: one to eight text layers."""
    more = ('const [f, n, titles] = a; x.format = f; x.mode = n % 3 === 2 ? "dark" : "light"; x.params = {...x.params, "draw.layout": 2, "draw.paper": 2};' + seeds(26000)
            + 'if (n >= 30) x.text = window.__rstr.layerMix(200 + n).slice(0, [1, 2, 3, 4, 6, 8][n - 30]); else if (n >= 24) x.text.find((l) => l.level === "headline").v = titles[n - 24];')
    return [make(pg, more, [FORMATS[(n + n // 12) % 4], n, TITLES]) for n in range(36)]


def fresh_sheet(pg, full=None):
    from common import ROOT
    cells = []
    for n, s in enumerate(fresh_specs(pg)):
        im = img(pg, s)
        if full:
            im.save(os.path.join(full, f'{n + 1:02d}.png'))
        cells.append((im, f'{n + 1}  {s["format"]} {s["mode"]} ' + label(pg, s)))
    at = os.path.join(ROOT, 'docs/reviews/RS-3-destijl.jpg')
    strip([cells[i:i + 6] for i in range(0, 36, 6)], h=520, wrap=True).save(at, quality=84)
    print('wrote', at)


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
    if only and 'look' in only:
        # the twelve seeds of R34's sheet (from base 13000), each as it was kept from the first draw and as the second draws it
        from PIL import Image, ImageDraw, ImageFont
        from common import ROOT
        font = ImageFont.load_default(34)
        base, h, gap, band = 13000, 620, 20, 52
        OLD = 'x.params = {library: 2};'
        def paste(sh, d, x, y, w, text, spec):
            sh.paste(img(pg, spec).resize((w, h), Image.LANCZOS), (x, y + band))
            d.text((x, y + 6), text, font=font, fill=(235, 235, 235))
        def mk(f, n, more):
            return make(pg, 'const [f, n] = a; x.format = f; x.mode = n % 4 === 3 ? "dark" : "light";' + seeds(base) + more, [f, n])
        w = [round(h * 3 / 4), round(h * 9 / 16)]
        cols = [('3:4', OLD, 'old'), ('3:4', '', 'NEW'), ('9:16', OLD, 'old'), ('9:16', '', 'NEW')]
        sh = Image.new('RGB', (2 * sum(w) + 5 * gap, gap + 12 * (h + band + gap)), (34, 34, 38))
        d = ImageDraw.Draw(sh)
        for n in range(12):
            x, y = gap, gap + n * (h + band + gap)
            for k, (f, more, word) in enumerate(cols):
                paste(sh, d, x, y, w[k // 2], f'{n + 1}  {word}' if k == 0 else word, mk(f, n, more))
                x += w[k // 2] + gap
        at = os.path.join(ROOT, 'docs/reviews/RSTR-8-destijl.jpg')
        sh.save(at, quality=84)
        print('wrote', at, sh.size)
        # the same twelve in Simple (Geometric): the palette is the draw of a mood; the energies in turn
        sh = Image.new('RGB', (4 * w[0] + 5 * gap, gap + 6 * (h + band + gap)), (34, 34, 38))
        d = ImageDraw.Draw(sh)
        for n in range(12):
            e = ['bold', 'soft', 'wild'][n % 3]
            for k, more in enumerate([OLD, '']):
                x, y = gap + (2 * (n % 2) + k) * (w[0] + gap), gap + (n // 2) * (h + band + gap)
                paste(sh, d, x, y, w[0], f'{n + 1}  old, {e}' if not k else 'NEW', mk('3:4', n, more + f'x.pick.mood = "geometric"; x.pick.energy = "{e}";'))
        at = os.path.join(ROOT, 'docs/reviews/RSTR-8-simple.jpg')
        sh.save(at, quality=84)
        print('wrote', at, sh.size)
    if only and 'fresh' in only:
        fresh_sheet(pg, FULL)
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
    FULL = args.pop(args.index('--full') + 1) if '--full' in args else None
    names = [a for a in args if a not in ('--out', '--full')]
    os.makedirs(OUT, exist_ok=True)
    fontcheck.require_bundle('sheet')
    with served() as url, browser() as b:
        pg, errors = open_app(b, url)
        fontcheck.preload(pg, lambda m: print('WARN', m))
        destijl_sheets(pg, OUT, names)
        if errors:
            print('page errors:', errors)
