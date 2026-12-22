"""TEMPORARY (item 106): the first drawing call after which a Kept design differs."""
import json, sys
import fontcheck, keptpixels as K
from common import *
HOOK = '''() => { const log = window.__log = []; const N = ['fillRect','strokeRect','fill','stroke','fillText','strokeText','drawImage','putImageData','clip'];
 for (const C of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D]) { const g = C.prototype.getImageData;
  for (const n of N) { const f = C.prototype[n]; C.prototype[n] = function (...a) { const r = f.apply(this, a);
    if (window.__on && this.canvas.width >= 1000) { const d = g.call(this, 0, 0, this.canvas.width, this.canvas.height).data; let h = 2166136261; for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); }
      const m = this.getTransform(); log.push([(h >>> 0).toString(16), n, a.map((v) => typeof v === 'object' ? v?.constructor?.name : v), this.font, this.globalCompositeOperation, this.globalAlpha, this.filter, String(this.fillStyle), this.letterSpacing, [m.a, m.b, m.c, m.d, m.e, m.f], this.fontKerning, this.textRendering]); }
    return r; }; } } }'''
kept, want = [f['spec'] for f in json.load(open(K.FIXTURE))], json.load(open(K.HASHES))['hashes']
IDS = [0, 7, 21, 182, 200]
out = {}
with served('dist') as url, browser() as b:
    pg, _ = open_app(b, url); fontcheck.preload(pg, print)
    plain = {str(i): pg.evaluate('(s) => window.__rstr.pixels(s)', kept[i]) for i in IDS}
    pg.evaluate(HOOK)
    for i in IDS:
        pg.evaluate('() => { window.__log.length = 0; window.__on = true; }')
        end = pg.evaluate('(s) => window.__rstr.pixels(s)', kept[i])
        out[str(i)] = pg.evaluate('() => window.__log') + [[end, 'END']]
    print('RESULT plain equal to the fixture', {i: h == want[int(i)] for i, h in plain.items()})
if sys.argv[1] == 'write': json.dump(out, open('tools/tmp_local.json', 'w'))
L = json.load(open('tools/tmp_local.json'))
for i in out:
    bad = [j for j, (x, y) in enumerate(zip(out[i], L[i])) if x[0] != y[0]]
    print('RESULT design', i, 'calls', len(out[i]), len(L[i]), 'first that differs', bad[:1], out[i][bad[0] - 1:bad[0] + 1] if bad else '', 'same end as plain', out[i][-1][0] == plain[i])
