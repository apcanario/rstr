"""Scratch capture for portfolio/shots (row T3b, 11 Dec 2026): six shots from today's build, 360 x 800 at scale 2."""
import sys, base64, io
sys.path.insert(0, '/home/claude/rstr/tools')
from common import served, browser, open_app, idle
import fontcheck
from PIL import Image
OUT = '/home/claude/scratch/out'
COFFEE = '/usr/local/lib/python3.13/site-packages/skimage/data/coffee.png'
LOAD = '''([style, dialect, sd, fmt]) => { const x = window.__rstr.spec(); x.style = style; x.format = fmt; x.mode = 'light'; x.finish = 'clean'; x.marks = 'off';
  x.seeds = { layout: sd[0], colour: sd[1], graphic: sd[2], type: sd[3] }; x.pick = { palette: null, colours: null, pairing: null, motif: null, layout: null, dialect, elements: null }; x.params = {}; x.photo = null;
  window.__rstr.app.load(x); }'''
def shot(pg, name):
    pg.wait_for_timeout(400)
    im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
    assert im.width == 720, im.size
    im.save(f'{OUT}/{name}.jpg', quality=84, optimize=False)
    print(name, im.size)
def poster(pg, name):
    u = pg.evaluate("async () => await window.__rstr.export.url(window.__rstr.spec(), '1x', false, 'jpeg')")
    im = Image.open(io.BytesIO(base64.b64decode(u.split(',', 1)[1]))).convert('RGB')
    print(name, 'export', im.size)
    im.resize((720, round(im.height * 720 / im.width)), Image.LANCZOS).save(f'{OUT}/{name}.jpg', quality=84)
with served() as url, browser() as b:
    pg, errors = open_app(b, url, 360, 800, 2)
    bad = []
    print('preload', fontcheck.preload(pg, bad.append), bad[:3])
    # 1 Simple mode, Swiss
    pg.evaluate(LOAD, ['swiss', 'zurich', [23, 24, 25, 26], '3:4']); idle(pg)
    pg.click('[data-tab="style"]'); shot(pg, 'swiss')
    print('spec1', pg.evaluate('() => JSON.stringify(window.__rstr.drawn && window.__rstr.scene(window.__rstr.spec()).pairing)')[:200])
    # 2 poster, Brutalist Neo
    pg.evaluate(LOAD, ['brutal', 'neo', [19, 20, 21, 22], '3:4']); idle(pg); poster(pg, 'poster-brutalist-neo')
    # 3 poster, Postmodern photocopy
    pg.evaluate(LOAD, ['pomo', 'photocopy', [27, 28, 29, 30], '3:4']); idle(pg); poster(pg, 'poster-photocopy')
    # 4 Look tab, Swiss Now
    pg.evaluate(LOAD, ['swiss', 'now', [23, 24, 25, 26], '3:4']); idle(pg)
    pg.click('[data-tab="look"]'); shot(pg, 'look')
    # 6 Export sheet, A and Print (before the photo, so the sheet shows the same design)
    pg.click('[data-testid="export"]'); pg.wait_for_selector('[data-testid="export-sheet"]')
    pg.click('button[data-fmt="A"]'); pg.click('button[data-size="print"]'); shot(pg, 'export')
    pg.click('[data-testid="close"]')
    # 5 Photo tab, Swiss with a photo
    pg.evaluate(LOAD, ['swiss', 'zurich', [15, 16, 17, 18], '3:4']); idle(pg)
    pg.click('[data-tab="photo"]')
    pg.set_input_files('[data-testid="photo-input"]', COFFEE)
    pg.wait_for_function('() => window.__rstr.spec().photo !== null'); idle(pg); pg.wait_for_timeout(800); idle(pg)
    print('photo', pg.evaluate('() => JSON.stringify(window.__rstr.spec().photo)'))
    shot(pg, 'photo')
    print('errors', errors)
