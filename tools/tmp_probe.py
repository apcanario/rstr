"""TEMPORARY (item 106): is it the Scene, a font file or the raster?"""
import glob, hashlib, json, platform, sys
import fontcheck, keptpixels as K
from common import ROOT, browser, open_app, served
from fontTools.ttLib import TTFont
from collections import Counter
def tables(f):
    r = TTFont(f, lazy=True).reader
    return {k: hashlib.sha256(r[k]).hexdigest()[:10] for k in sorted(r.keys())}
fonts = {f[len(ROOT):]: tables(f) for f in sorted(glob.glob(ROOT + '/public/fonts/**/*.woff2', recursive=True))}
kept, want = [f['spec'] for f in json.load(open(K.FIXTURE))], json.load(open(K.HASHES))['hashes']
with served('dist') as url, browser() as b:
    pg, _ = open_app(b, url); fontcheck.preload(pg, print)
    pg.evaluate('() => document.fonts.ready')
    scenes = [pg.evaluate('(s) => JSON.stringify(window.__rstr.scene(s))', s) for s in kept]
    got = [h for _, h in K.hashes(pg)]
h = lambda t: hashlib.sha256(t.encode()).hexdigest()[:12]
if sys.argv[1] == 'write':
    json.dump({'fonts': fonts, 'scenes': [h(s) for s in scenes], 'some': {i: scenes[i] for i in range(0, 672, 24)}}, open('tools/tmp_local.json', 'w'))
L = json.load(open('tools/tmp_local.json'))
off = [i for i in range(672) if got[i] != want[i]]; so = [i for i in range(672) if h(scenes[i]) != L['scenes'][i]]
print('RESULT', platform.platform(), 'pixels differ', len(off), 'scenes differ', len(so), 'both', len(set(off) & set(so)))
print('RESULT off by style and marks', Counter((kept[i]['style'], kept[i]['format'], kept[i]['marks'], kept[i]['finish']) for i in off).most_common(12)); print('RESULT off', off[:60])
for f in sorted(set(fonts) | set(L['fonts'])):
    a, c = fonts.get(f, {}), L['fonts'].get(f, {}); d = [k for k in sorted(set(a) | set(c)) if a.get(k) != c.get(k)]
    if d and d != ['head']: print('RESULT font', f, d)
def fams(o, out):
    if isinstance(o, dict):
        for k, v in o.items():
            if ('amily' in k or k == 'font') and isinstance(v, str): out.add(v)
            fams(v, out)
    elif isinstance(o, list): [fams(v, out) for v in o]
    return out
co, cn = Counter(), Counter()
for i in range(672): (co if i in off else cn).update(fams(json.loads(scenes[i]), set()))
print('RESULT families only in differing', [(k, v) for k, v in co.most_common() if cn[k] == 0], '| in both', [(k, v, cn[k]) for k, v in co.most_common(8)])
kinds = lambda i: {x.get('kind', '') + ':' + str(x.get('motif', x.get('name', x.get('graphic', '')))) for x in json.loads(scenes[i]).get('items', [])}
co, cn = Counter(), Counter()
for i in range(672): (co if i in off else cn).update(kinds(i))
print('RESULT items', [(k, v, cn[k]) for k, v in co.most_common(30) if cn[k] < 3 * v])
for i, t in L['some'].items():
    if scenes[int(i)] != t:
        n = next(j for j, (x, y) in enumerate(zip(scenes[int(i)], t)) if x != y); print('RESULT scene', i, scenes[int(i)][max(0, n - 80):n + 40], '<>', t[max(0, n - 10):n + 40]); break
