"""TEMPORARY (item 106): small turned forms; which of them tell the two processors apart."""
import json, sys
from common import *
JS = '''() => { const o = {}; const H = (f) => { const x = new OffscreenCanvas(400, 400).getContext('2d', {willReadFrequently: true}); x.fillStyle = '#ff6b1a'; f(x); const d = x.getImageData(0, 0, 400, 400).data;
  let h = 2166136261; for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
 const each = (x, f) => { for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) f(x, 10 + i * 17.31, 10 + j * 17.77, 1.3 + (i + j) * 0.17); };
 for (const rot of [0, 0.24, 1.5707963267948966]) { const t = (f) => H((x) => { x.translate(200, 200); x.rotate(rot); x.translate(-180, -180); each(x, f); });
  o['dots ' + rot] = t((x, a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, Math.PI * 2); x.fill(); });
  o['ellipse ' + rot] = t((x, a, b, r) => { x.beginPath(); x.ellipse(a, b, r, r * 0.7, 0, 0, Math.PI * 2); x.fill(); });
  o['rects ' + rot] = t((x, a, b, r) => x.fillRect(a, b, r * 2, r));
  o['curve ' + rot] = t((x, a, b, r) => { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + r, b - r, a + 2 * r, b); x.bezierCurveTo(a, b + r, a - r, b + r, a, b); x.fill(); });
  o['line ' + rot] = t((x, a, b, r) => { x.beginPath(); x.moveTo(a, b); x.lineTo(a + 3 * r, b + r); x.stroke(); }); }
 return o; }'''
with served('dist') as url, browser() as b:
    pg, _ = open_app(b, url); got = pg.evaluate(JS)
if sys.argv[1] == 'write': json.dump(got, open('tools/tmp_local.json', 'w'))
L = json.load(open('tools/tmp_local.json')); print('RESULT differ:', [k for k in L if L[k] != got[k]], 'equal:', [k for k in L if L[k] == got[k]])
