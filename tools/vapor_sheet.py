"""Vaporwave's second draw (spec 8.4, RSTR-VAPOR): the picture for Pedro. On a built app:

    python3 tools/vapor_sheet.py [--out FILE] [--base N]

Twelve new posters straight from the seeds, not picked (3:4, light and dark in turn), and the elements in two rows under them,
1200 px wide: docs/plans/rstr-vapor/sheet.jpg. Whether it has the edge is Pedro's call.
"""
import base64
import io
import os
import sys
from PIL import Image, ImageDraw, ImageFont
from sheet_lib import img

MAKE = '''([n, base]) => { const x = window.__rstr.spec(); x.style = "vapor"; x.format = "3:4"; x.mode = n % 2 ? "light" : "dark"; x.finish = "clean"; x.marks = "off"; x.photo = null; x.logo = undefined;
  x.params = {"vapor.layout": 2, "vapor.colour": 2, "vapor.type": 2, "vapor.photo": 2}; x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null, elements: null, mood: null, energy: null};
  x.seeds = {layout: base + 1000 + n * 7919, colour: base + 2000 + n * 104729, graphic: base + 3000 + n * 1299709, type: base + 4000 + n * 15485863}; return x; }'''
# each element alone, large: its name, its parameters
ELEMENTS = [('dolphin', {'kind': 1, 'yaw': 0.35, 'pitch': 0.35, 'roll': 0.12}), ('dolphin', {'kind': 2, 'look': 3, 'yaw': 0.3, 'pitch': 0.35, 'roll': 0.2}), ('bust', {'kind': 0, 'look': 1, 'yaw': 0.5}), ('bust', {'kind': 2, 'look': 1, 'yaw': 0.6}), ('palm', {'kind': 1, 'look': 0, 'yaw': 0.4}), ('column', {'kind': 0, 'look': 1}),
            ('computer', {'kind': 1, 'look': 1, 'screen': 0, 'yaw': -0.4}), ('car', {'look': 3, 'yaw': 0.45, 'pitch': 0.25, 'turn': 3.1416}), ('solid', {'kind': 0, 'look': 4}), ('city', {}), ('trails', {}), ('water', {})]
P = {'ground': '#0B0330', 'ink': '#19E3F2', 'accent': '#FF2E97', 'more': {'a': '#FF2E97', 'b': '#19E3F2', 'c': '#FFD35C', 'chrome': '#FFFFFF', 'dark': '#0B0330', 'colour': '#FF2E97', 'fill': '#0B0330', 'core': '#FFFFFF', 'light': '#FFD35C', 'deep': '#0B0330'}}


def picture(pg, out, base):
    W, gap, cols = 1200, 12, 3
    w = (W - gap * (cols + 1)) // cols
    h = round(w * 4 / 3)
    ew = (W - gap * 7) // 6
    H = gap + 4 * (h + gap) + 44 + 2 * (ew + gap)
    sh = Image.new('RGB', (W, H), (12, 8, 26))
    for n in range(12):
        sh.paste(img(pg, pg.evaluate(MAKE, [n, base])).resize((w, h), Image.LANCZOS), (gap + (n % cols) * (w + gap), gap + (n // cols) * (h + gap)))
    y = gap + 4 * (h + gap)
    ImageDraw.Draw(sh).text((gap, y + 2), 'The elements, each made by code', font=ImageFont.load_default(26), fill=(255, 255, 255))
    for i, (name, params) in enumerate(ELEMENTS):
        url = pg.evaluate('([n, p, P]) => window.__rstr.graphic.image(n, p, P, 720, 720)', [name, params, P])
        im = Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGB').resize((ew, ew), Image.LANCZOS)
        sh.paste(im, (gap + (i % 6) * (ew + gap), y + 44 + (i // 6) * (ew + gap)))
    sh.save(out, quality=86)
    print('wrote', out, sh.size)


if __name__ == '__main__':
    import fontcheck
    from common import ROOT, browser, open_app, served
    a = sys.argv[1:]
    OUT = a[a.index('--out') + 1] if '--out' in a else os.path.join(ROOT, 'docs/plans/rstr-vapor/sheet.jpg')
    BASE = int(a[a.index('--base') + 1]) if '--base' in a else 260000
    fontcheck.require_bundle('sheet')
    with served() as url, browser() as b:
        pg, errors = open_app(b, url)
        fontcheck.preload(pg, lambda m: print('WARN', m))
        picture(pg, OUT, BASE)
        if errors:
            print('page errors:', errors)
