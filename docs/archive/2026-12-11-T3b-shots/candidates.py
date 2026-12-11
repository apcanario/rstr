"""Scratch capture for portfolio/shots (row T3b, 11 Dec 2026): candidate posters as one contact sheet."""
import sys, json, base64, io, os
sys.path.insert(0, '/home/claude/rstr/tools')
from common import served, browser, open_app, idle
import fontcheck
from PIL import Image, ImageDraw
OUT = '/home/claude/scratch/out'
CANDS = []
for style, dialect in [('brutal', 'heavy'), ('brutal', 'neo'), ('pomo', 'photocopy'), ('swiss', 'zurich'), ('swiss', 'now')]:
    for k in range(6):
        CANDS.append((style, dialect, [11 + 4 * k, 12 + 4 * k, 13 + 4 * k, 14 + 4 * k]))
with served() as url, browser() as b:
    pg, errors = open_app(b, url, 360, 800, 2)
    bad = []
    ok = fontcheck.preload(pg, bad.append)
    print('preload', ok, bad[:3])
    ims = []
    for style, dialect, sd in CANDS:
        u = pg.evaluate('''async ([style, dialect, sd]) => { const x = window.__rstr.spec(); x.style = style; x.format = '3:4'; x.mode = 'light'; x.finish = 'clean';
          x.seeds = { layout: sd[0], colour: sd[1], graphic: sd[2], type: sd[3] }; x.pick = { palette: null, colours: null, pairing: null, motif: null, layout: null, dialect, elements: null }; x.params = {}; x.photo = null;
          const s = window.__rstr.migrate(x); return await window.__rstr.export.url(s, '1x', false, 'jpeg'); }''', [style, dialect, sd])
        im = Image.open(io.BytesIO(base64.b64decode(u.split(',', 1)[1]))).convert('RGB')
        im.save(f'{OUT}/cand-{style}-{dialect}-{sd[0]}.jpg', quality=90)
        ims.append((f'{style} {dialect} {sd[0]}', im.resize((270, 360))))
    W = 6
    sheet = Image.new('RGB', (W * 280, ((len(ims) + W - 1) // W) * 385), (40, 40, 40))
    d = ImageDraw.Draw(sheet)
    for i, (lab, im) in enumerate(ims):
        x, y = (i % W) * 280 + 5, (i // W) * 385 + 5
        sheet.paste(im, (x, y)); d.text((x, y + 362), lab, fill=(255, 255, 255))
    sheet.save(f'{OUT}/cands.jpg', quality=85)
    print('errors', errors)
