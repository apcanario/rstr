"""TEMPORARY (item 106): the smallest drawing that differs when the page is turned."""
import json, math, os, sys
import fontcheck, keptpixels as K
from common import *
JS = '''() => { const o = {}, rot = -0.24014487068133833;
 const H = (f, opt = {willReadFrequently: true}) => { const c = new OffscreenCanvas(300, 300), x = c.getContext('2d', opt); f(x); const d = x.getImageData(0, 0, 300, 300).data;
  let h = 2166136261; for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
 const x = new OffscreenCanvas(9, 9).getContext('2d'); x.rotate(rot); const m = x.getTransform(); o.matrix = [m.a, m.b, m.c, m.d];
 o.js = [Math.cos(rot), Math.sin(rot)];
 const T = (x) => { x.translate(20.3, 150.7); x.rotate(rot); }, M = (x) => x.setTransform(0.9713, -0.2378, 0.2378, 0.9713, 20.3, 150.7);
 for (const [n, t] of [['rotate', T], ['matrix', M]]) {
  o[n + ' rect'] = H(x => { t(x); x.fillRect(10.5, 10.25, 190, 70); });
  o[n + ' arc'] = H(x => { t(x); x.beginPath(); x.arc(100, 50, 40, 0, 7); x.fill(); });
  o[n + ' path'] = H(x => { t(x); x.beginPath(); x.moveTo(3, 4); x.lineTo(200, 33); x.lineTo(90, 100.5); x.fill(); });
  for (const s of [18, 28, 90, 260]) o[n + ' text ' + s] = H(x => { t(x); x.font = `700 ${s}px "Inter Tight"`; x.fillText('Signal', 10.3, 90.4); });
  o[n + ' stroke'] = H(x => { t(x); x.font = '700 90px "Inter Tight"'; x.lineWidth = 3; x.strokeText('Sig', 10, 90); });
 } return o; }'''
print('RESULT python', repr(math.sin(-0.24014487068133833)), repr(math.cos(-0.24014487068133833)))
with served('dist') as url, browser() as b:
    pg, _ = open_app(b, url); pg.evaluate("document.fonts.load('700 48px \"Inter Tight\"')")
    got = pg.evaluate(JS); print('RESULT', b.version, json.dumps(got))
if sys.argv[1] == 'write': json.dump(got, open('tools/tmp_local.json', 'w'))
L = json.load(open('tools/tmp_local.json')); print('RESULT differ:', [k for k in L if L[k] != got[k]])
