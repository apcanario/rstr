"""tools/fetch_fonts.py: every font of every pairing, for the APK build (spec 6).

Reads src/data/pairings.json, asks Google Fonts' css2 API for exactly the faces each family is used with
(the same URLs the web app builds, src/fontcss.ts), downloads the latin and latin-ext woff2 files, and writes:

  <out>/<file>.woff2      the font files
  <out>/manifest.json     {"faces": [{"family", "weight", "italic", "file", "range"}]}, one entry per file
                          (latin and latin-ext of each face); the app reads
                          fonts/gf/manifest.json and then loads every face from there, not from Google
  <out>/LICENSES.txt      public/LICENSES.txt (the bundled core set) plus the licence of every family
                          fetched, from github.com/google/fonts

Usage:
  python3 tools/fetch_fonts.py [--out public/fonts/gf]   download everything from Google Fonts
  python3 tools/fetch_fonts.py --check                   only check that every family and face resolves
  python3 tools/fetch_fonts.py --urls                    print the css2 URLs, no network
  python3 tools/fetch_fonts.py --from npm [--cache DIR]  the same faces from the @fontsource packages (row R21)
  python3 tools/fetch_fonts.py --package FILE.tgz        read one packed @fontsource package: refused unless
                                                         its metadata says type google (the test of the refusal)

--from npm (spec 6, row R21): Google Fonts is not reachable from the build workspace; the npm registry is, and it
carries the Google Fonts files republished as @fontsource/<id> (static faces) and @fontsource-variable/<id> (the
variable file, for a face at a fixed width). Each package is fetched with `npm pack` into a temporary folder (or
--cache, kept between runs), never installed and never named in package.json. A package whose metadata.json does
not say "type": "google" is refused. Static faces are copied as they are (latin and latin-ext; a family with
neither keeps the slices that cover A-Z). A face at a fixed width (an alias family of `sources`) is cut from the
variable file at that width and weight with fontTools' instancer (needs `pip install fonttools brotli`; checked once
at the start, with that line printed if either is missing). The licence of each
family is the package's LICENSE. Writes the same <out> as the Google route, which the app and the tools read.

The APK build runs it with --out pointing at the app's public/fonts/gf before building, then ships
<out>/LICENSES.txt as public/LICENSES.txt. Needs fonts.googleapis.com, fonts.gstatic.com and
raw.githubusercontent.com. Exit status 1 if anything does not resolve; it never invents a substitute.
"""
import argparse, json, os, re, sys, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'src', 'data', 'pairings.json')
CSS_HOST = 'https://fonts.googleapis.com'
# css2 serves woff2 to a browser that says it takes it
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
KEEP = {'latin', 'latin-ext', ''}
LICENCE_DIRS = [('ofl', 'OFL.txt'), ('apache', 'LICENSE.txt'), ('ufl', 'UFL.txt')]
# the roles a style draws with today, then the roles that are data until the dialects that use them (R25, R27):
# every face of every role is written, so the tests and the APK have them all (src/data/pairings.ts, ROLES, DATA_ROLES)
ROLES = ['display', 'text', 'label', 'serif', 'mono', 'pixel', 'heavy', 'labels', 'narrow', 'wide', 'plain', 'plainBold', 'script']
# styles whose type part reads a title weight (spec 10.3, type.weight): every weight their display families offer
WEIGHT_STYLES = ['swiss']


def pairing_families(data):
    """The families some pairing sets Latin in (a Japanese voice may be one: Dela Gothic One is br-dela's display)."""
    out = set()
    for lst in data['pairings'].values():
        for p in lst:
            for r in ROLES:
                if p.get(r):
                    out.add(p[r]['family'])
            for f in p.get('cut', []):
                out.add(f['family'])
    return out


def families(data):
    """{family: set of (weight, italic)} over every pairing and every role; aliases keep their own name. A style
    whose type part reads a title weight also takes every weight its display families offer (`weights`)."""
    out = {}
    for style, lst in data['pairings'].items():
        for p in lst:
            for r in ROLES:
                f = p.get(r)
                if f:
                    out.setdefault(f['family'], set()).add((f['weight'], bool(f.get('italic'))))
            # the six faces a ransom title of Punk / Zine is cut from (spec 8.17)
            for f in p.get('cut', []):
                out.setdefault(f['family'], set()).add((f['weight'], False))
            if style in WEIGHT_STYLES:
                fam = p['display']['family']
                for w in data.get('weights', {}).get(fam, []):
                    out.setdefault(fam, set()).add((w, False))
    # the Japanese voices (spec 8.11, R32), each at the weights the app sets it in
    for v in jp_voices(data).values():
        for w in v['weights']:
            out.setdefault(v['family'], set()).add((w, False))
    return out


def jp_voices(data):
    """The Japanese voices of pairings.json (spec 8.11): {voice: {family, weights}}."""
    return data.get('japanese', {}).get('voices', {})


def jp_families(data):
    """The families of the Japanese voices: every numbered slice of theirs is kept, not latin (spec 8.11, R32)."""
    return {v['family'] for v in jp_voices(data).values()}


def css_url(family, faces, sources):
    """The same URL as src/fontcss.ts cssUrl."""
    src = sources.get(family)
    real = src['family'] if src else family
    wdth = src.get('wdth') if src else None
    ital = any(it for _, it in faces)
    tuples = sorted({tuple(([1 if it else 0] if ital else []) + ([wdth] if wdth is not None else []) + [w]) for w, it in faces})
    axes = ','.join((['ital'] if ital else []) + (['wdth'] if wdth is not None else []) + ['wght'])
    body = ';'.join(','.join(str(x) for x in t) for t in tuples)
    return f'{CSS_HOST}/css2?family={urllib.parse.quote(real).replace("%20", "+")}:{axes}@{body}&display=block', real


def get(url, binary=False, head=False):
    req = urllib.request.Request(url, headers={'User-Agent': UA}, method='HEAD' if head else 'GET')
    with urllib.request.urlopen(req, timeout=30) as r:
        data = r.read()
    return data if binary else data.decode('utf8')


def parse_css(css):
    """The same rules as src/fontcss.ts parseCss: subset, style, weight, url, range."""
    out = []
    for m in re.finditer(r'(?:/\*\s*([^*]*?)\s*\*/\s*)?@font-face\s*\{([^}]*)\}', css):
        body = m.group(2)
        g = lambda k: (re.search(k + r'\s*:\s*([^;]+);?', body) or [None, None])[1]
        u = re.search(r"url\(\s*['\"]?([^'\")]+)['\"]?\s*\)", g('src') or '')
        if not u:
            continue
        sub = (m.group(1) or '').strip()
        out.append({'subset': 'n' if re.fullmatch(r'\[\d+\]', sub) else sub, 'italic': (g('font-style') or '').strip() == 'italic',
                    'weight': int((g('font-weight') or '400').split()[0]), 'url': u.group(1), 'range': (g('unicode-range') or '').strip()})
    return out


def covers(rng, lo=0x41, hi=0x5A):
    """The same as src/fontcss.ts covers: does a unicode-range (empty: everything) cover lo..hi?"""
    if not rng:
        return True
    spans = []
    for t in rng.split(','):
        t = re.sub(r'^U\+', '', t.strip(), flags=re.I)
        if not t:
            continue
        if '?' in t:
            spans.append((int(t.replace('?', '0'), 16), int(t.replace('?', 'F'), 16)))
        else:
            a, _, b = t.partition('-')
            spans.append((int(a, 16), int(b or a, 16)))
    return all(any(a <= c <= b for a, b in spans) for c in range(lo, hi + 1))


def core_families():
    """The bundled core families (CORE_FONTS in src/data/pairings.ts): their licences are in public/LICENSES.txt."""
    src = open(os.path.join(ROOT, 'src', 'data', 'pairings.ts'), encoding='utf8').read()
    block = src.split('export const CORE_FONTS', 1)[1].split('];', 1)[0]
    return set(re.findall(r"family: '([^']+)'", block))


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def licence(real):
    d = re.sub(r'[^a-z0-9]', '', real.lower())
    for folder, name in LICENCE_DIRS:
        try:
            return get(f'https://raw.githubusercontent.com/google/fonts/main/{folder}/{d}/{name}')
        except urllib.error.HTTPError as e:
            if e.code != 404:
                raise
    raise RuntimeError(f'no licence found for {real} in google/fonts')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(ROOT, 'public', 'fonts', 'gf'))
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--urls', action='store_true')
    ap.add_argument('--from', dest='source', choices=['google', 'npm'], default='google')
    ap.add_argument('--cache', help='--from npm: keep the packed packages here between runs')
    ap.add_argument('--package', help='read one packed @fontsource package and print what it holds')
    a = ap.parse_args()
    if a.package:
        import fontsource
        try:
            pk = fontsource.read(a.package)
        except fontsource.Refused as e:
            print('REFUSED', e)
            return 1
        print(f'ok   {pk.meta["family"]}: type {pk.meta["type"]}, weights {pk.meta.get("weights")}, {len(pk.files)} files')
        return 0
    data = json.load(open(DATA, encoding='utf8'))
    if a.source == 'npm':
        import fontsource
        return fontsource.fetch_all(families(data), data.get('sources', {}), core_families(), a.out, a.cache, slug, data.get('weights', {}), jp_families(data), pairing_families(data))
    fams = families(data)
    sources = data.get('sources', {})
    if a.urls:
        for fam, faces in sorted(fams.items()):
            print(fam, css_url(fam, faces, sources)[0])
        return 0
    bad, manifest, licences = [], [], {}
    core = core_families()   # licences already in public/LICENSES.txt
    jp = jp_families(data)
    latin_fams = pairing_families(data)
    if not a.check:
        os.makedirs(a.out, exist_ok=True)
    for fam, faces in sorted(fams.items()):
        url, real = css_url(fam, faces, sources)
        try:
            rules = parse_css(get(url))
        except Exception as e:  # noqa: BLE001 - report and go on, so one run lists every problem
            bad.append(f'{fam}: {url} -> {e}')
            print('FAIL', bad[-1])
            continue
        for w, it in sorted(faces):
            mine = [r for r in rules if r['weight'] == w and r['italic'] == it]
            # latin and latin-ext; a font with neither keeps only the slices that cover A-Z (review R3 M3)
            # a Japanese voice keeps every numbered slice, marked jp (spec 8.11, R32; the app loads the slices a design's
            # characters need); a family that is a pairing's face too keeps its latin files as well, for that face
            kept = []
            if fam in jp:
                kept += [dict(r, jp=True) for r in mine if r['subset'] == 'n'] or [dict(r, jp=True) for r in mine]
            if fam not in jp or fam in latin_fams:
                kept += [r for r in mine if r['subset'] in KEEP] or [r for r in mine if covers(r['range'])]
            if not kept:
                bad.append(f'{fam} {w}{" italic" if it else ""}: not in the css2 response')
                print('FAIL', bad[-1])
                continue
            for r in kept:
                name = f'{slug(fam)}-{w}-{"italic" if it else "normal"}-{"jp-" if r.get("jp") else ""}{slug(r["subset"] or "all")}.woff2'
                try:
                    body = get(r['url'], binary=True, head=a.check)   # --check only asks that the file exists
                except Exception as e:  # noqa: BLE001
                    bad.append(f'{fam} {w}: {r["url"]} -> {e}')
                    print('FAIL', bad[-1])
                    continue
                if not a.check:
                    with open(os.path.join(a.out, name), 'wb') as f:
                        f.write(body)
                    manifest.append({'family': fam, 'weight': w, 'italic': it, 'file': name, 'range': r['range'], **({'jp': True} if r.get('jp') else {})})
        print('ok  ', fam, sorted(faces))
        if not a.check and real not in licences and real not in core:
            try:
                licences[real] = licence(real)
            except Exception as e:  # noqa: BLE001
                bad.append(f'{real}: licence -> {e}')
                print('FAIL', bad[-1])
    if not a.check:
        json.dump({'faces': manifest}, open(os.path.join(a.out, 'manifest.json'), 'w'), indent=1)
        core = open(os.path.join(ROOT, 'public', 'LICENSES.txt'), encoding='utf8').read()
        with open(os.path.join(a.out, 'LICENSES.txt'), 'w', encoding='utf8') as f:
            f.write(core.rstrip() + '\n\nFonts fetched for the APK by tools/fetch_fonts.py, from Google Fonts. Licence texts from github.com/google/fonts.\n')
            for real, text in sorted(licences.items()):
                f.write(f'\n{"=" * 64}\n{real}\n{"=" * 64}\n{text.strip()}\n')
        print(f'wrote {len(manifest)} files, manifest and LICENSES.txt to {a.out}')
    print(f'{len(fams)} families, {sum(len(v) for v in fams.values())} faces, {len(bad)} problems')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
