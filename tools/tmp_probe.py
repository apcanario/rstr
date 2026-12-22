"""TEMPORARY (item 106): draw the Kept designs with several builds in one browser, and write what this renderer gives."""
import json, os, sys, platform, time
import fontcheck
from common import open_app, served
from playwright.sync_api import sync_playwright
import keptpixels as K

out, exe, dists = sys.argv[1], sys.argv[2], sys.argv[3:]
fontcheck.ALL_STYLES = ['swiss', 'brutal', 'pomo', 'vapor']   # the builds before R29 know these four; the fixtures hold no other
own = json.load(open(K.OWN))
want = json.load(open(K.HASHES))['hashes']
CANVAS = '''() => { const h = (f, w = 200, ht = 200) => { const c = new OffscreenCanvas(w, ht), x = c.getContext('2d', {willReadFrequently: true}); f(x);
  const d = x.getImageData(0, 0, w, ht).data; let a = 2166136261; for (let i = 0; i < d.length; i++) { a ^= d[i]; a = Math.imul(a, 16777619); } return (a >>> 0).toString(16); };
  return { rect: h(x => { x.fillStyle = '#c33'; x.fillRect(10.5, 10.25, 90, 70); }), curve: h(x => { x.beginPath(); x.arc(99.3, 98.7, 70, 0, 7); x.fill(); }),
   gradient: h(x => { const g = x.createLinearGradient(0, 0, 200, 170); g.addColorStop(0, '#123456'); g.addColorStop(1, '#fedcba'); x.fillStyle = g; x.fillRect(0, 0, 200, 200); }),
   text: h(x => { x.font = '700 48px Inter Tight'; x.fillText('Signal', 10.3, 90.4); }), blur: h(x => { x.filter = 'blur(3px)'; x.fillRect(40, 40, 90, 90); }) }; }'''
res = {'machine': platform.platform(), 'cpu': next((l.split(':')[1].strip() for l in open('/proc/cpuinfo') if l.startswith('model name')), ''), 'builds': {}}
with sync_playwright() as p:
    b = p.chromium.launch(**({'executable_path': exe} if exe != '-' else {}))
    res['browser'] = b.version
    for d in dists:
        t = time.time()
        with served(d) as url:
            pg, errors = open_app(b, url)
            fails = []
            ok = fontcheck.preload(pg, fails.append)
            res['canvas'] = pg.evaluate(CANVAS)
            k = [h for _, h in K.hashes(pg)]
            o = [pg.evaluate('(s) => window.__rstr.pixels(s)', s) for s in own['specs']]
            res['builds'][os.path.basename(os.path.dirname(os.path.abspath(d)))] = {'kept': k, 'own': o}
            print(b.version, d, 'fonts', ok, fails[:2], 'errors', errors[:2], 'kept =fixture', sum(a == c for a, c in zip(k, want)), 'own =fixture', sum(a == c for a, c in zip(o, own['hashes'])), f'{time.time() - t:.0f} s', flush=True)
    b.close()
n = list(res['builds'])
for i in range(1, len(n)):
    for w in ('kept', 'own'):
        x, y = res['builds'][n[i - 1]][w], res['builds'][n[i]][w]
        print(w, n[i - 1], 'against', n[i], sum(a == c for a, c in zip(x, y)), 'of', len(x), 'equal')
print(res['machine'], '|', res['cpu'], '|', res['canvas'])
json.dump(res, open(out, 'w'))
