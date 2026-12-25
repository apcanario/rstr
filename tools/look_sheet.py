"""One picture of a change of the look that new designs alone draw (`src/engine/draws.ts`), on the built app:

    python3 tools/look_sheet.py [--out FILE]      default: docs/plans/rstr-9/sheet.jpg

Three blocks of six posters, 1200 px wide: Swiss, Grunge and Tiles, each poster as a kept design draws it above and as a new
one draws it below, on the same seeds. The posters are chosen to show the change: a design that no rule touches is the same.
Whether they look right is Pedro's call.
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont
from common import ROOT, browser, open_app, served
from sheet_lib import img

BASE = '''([n, now, js]) => { const x = window.__rstr.spec(), F = ["3:4", "9:16", "1:1", "A"]; x.finish = "clean"; x.marks = "off"; x.photo = null; x.logo = undefined; x.mode = "light"; x.format = "3:4";
x.pick = {palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null, elements: null, mood: null, energy: null};
x.seeds = {layout: 1000 + n * 7919, colour: 2000 + n * 104729, graphic: 3000 + n * 1299709, type: 4000 + n * 15485863};
x.params = now ? {"draw.layout": 2, "draw.paper": 2} : {}; new Function("x", js)(x); return x; }'''
NOW = lambda layout: f'x.style = "swiss"; x.pick.dialect = "now"; x.pick.layout = "{layout}";'
PRO = 'x.style = "swiss"; x.pick.dialect = "programme";'
GR = lambda style: f'x.style = "{style}"; x.finish = "grunge";'
BLOCKS = [
    ('Swiss: no text on a line', [(0, NOW('ticket')), (12, NOW('ticket')), (8, NOW('ticket')), (336, 'x.style = "swiss"; x.pick.dialect = "now";'), (26, PRO), (30, PRO)]),
    ('Grunge: warm paper', [(0, GR('swiss')), (4, GR('swiss')), (3, GR('pomo')), (7, GR('pomo')), (2, GR('vapor')), (1, GR('brutal'))]),
    ('Tiles: bigger titles', [(n, 'x.style = "tiles";') for n in (16, 135, 103, 55, 56, 119)]),
]


def main(out):
    W, gap, head, band = 1200, 12, 46, 24
    w = (W - 7 * gap) // 6
    h = w * 4 // 3
    big, small = ImageFont.load_default(26), ImageFont.load_default(17)
    sh = Image.new('RGB', (W, len(BLOCKS) * (head + 2 * (band + h) + 2 * gap) + gap), (10, 10, 12))
    d = ImageDraw.Draw(sh)
    with served() as url, browser() as b:
        pg, _ = open_app(b, url)
        y = gap
        for title, cells in BLOCKS:
            d.text((gap, y + 6), title, font=big, fill=(240, 240, 235))
            y += head
            for now in (False, True):
                d.text((gap, y), 'after' if now else 'before', font=small, fill=(200, 200, 195))
                y += band
                for i, (n, js) in enumerate(cells):
                    sh.paste(img(pg, pg.evaluate(BASE, [n, now, js])).resize((w, h), Image.LANCZOS), (gap + i * (w + gap), y))
                y += h
            y += 2 * gap
    sh.save(out, quality=88)
    print('wrote', out, sh.size)


if __name__ == '__main__':
    main(sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else os.path.join(ROOT, 'docs/plans/rstr-9/sheet.jpg'))
