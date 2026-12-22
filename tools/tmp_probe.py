"""TEMPORARY (item 106): which launch options and which font files make the runner draw otherwise."""
import glob, hashlib, json, sys
import fontcheck, keptpixels as K
from common import ROOT, open_app, served
from fontTools.ttLib import TTFont
from playwright.sync_api import sync_playwright
from concurrent.futures import ThreadPoolExecutor

def tables(f):
    t = TTFont(f, lazy=True); r = t.reader
    return {k: hashlib.sha256(r[k]).hexdigest()[:10] for k in sorted(r.keys()) if k != 'head'}
res = {'fonts': {f[len(ROOT):]: hashlib.sha256(json.dumps(tables(f)).encode()).hexdigest()[:12] for f in sorted(glob.glob(ROOT + '/public/fonts/**/*.woff2', recursive=True))}, 'off': {}}
kept, want, own = [f['spec'] for f in json.load(open(K.FIXTURE))], json.load(open(K.HASHES))['hashes'], json.load(open(K.OWN))
H = ['--font-render-hinting=none']
V = {'hinting': H, 'hinting lcd': H + ['--disable-lcd-text']}
with served('dist') as url, sync_playwright() as p:
    for n, args in V.items():
        b = p.chromium.launch(args=args); pg, _ = open_app(b, url); fontcheck.preload(pg, print)
        got = K.hashes(pg); off = [i for i, h in got if h != want[i]]
        oo = [i for i, (s, h) in enumerate(zip(own['specs'], own['hashes'])) if pg.evaluate('(s) => window.__rstr.pixels(s)', s) != h]
        faces = [sorted({f"{l.get('family')}|{l.get('weight')}" for l in pg.evaluate('(s) => window.__rstr.scene(s).items', kept[i]) if l.get('family')}) if False else 0 for i in off[:1]]
        res['off'][n] = {'kept': off, 'own': oo}; print('RESULT', n, 'kept', len(off), 'own', len(oo), flush=True); b.close()
json.dump(res, open(sys.argv[1], 'w'))
