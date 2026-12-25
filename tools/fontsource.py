"""The @fontsource route of tools/fetch_fonts.py (spec 6, row R21).

Google Fonts is not reachable from the build workspace; the npm registry is. Fontsource republishes the Google Fonts
files as npm packages: @fontsource/<id> holds the static faces, @fontsource-variable/<id> the variable file. This
module packs a package with `npm pack` into a folder (nothing is installed, package.json is never touched), refuses
any package whose metadata.json does not say "type": "google", and writes the faces the pairings use to the folder
the app reads (public/fonts/gf): the files, manifest.json and LICENSES.txt, as the Google route writes them.

A face at a fixed width (an alias family of pairings.json `sources`, such as Archivo Expanded: Archivo at width 125)
is cut from the variable file with fontTools' instancer at that width and weight; nothing else is changed.
That needs two Python packages outside the standard library: `pip install fonttools brotli` (brotli writes woff2).
fetch_all checks both once at the start, when an alias family is wanted, and stops with that line if either is missing.

manifest.json also records each package's name and version (`packages`), since `npm pack` takes the latest version
(review R21 M7): a run's metrics can be traced to the files it measured.
"""
import io, json, os, re, shutil, subprocess, sys, tarfile, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEEP = ('latin', 'latin-ext')


class Refused(Exception):
    """A package that is not a Google Fonts family, or not a font package at all."""


class Package:
    def __init__(self, path, meta, files, licence, unicode, version=None):
        self.path, self.meta, self.files, self.licence, self.unicode, self.version = path, meta, files, licence, unicode, version


def read(path):
    """A packed package: its metadata (checked), its font files by name, its licence and its unicode ranges."""
    try:
        tf = tarfile.open(path, 'r:gz')
    except Exception as e:  # noqa: BLE001
        raise Refused(f'{os.path.basename(path)}: not a packed npm package ({e})')
    with tf:
        names = {m.name: m for m in tf.getmembers() if m.isfile()}
        get = lambda n: tf.extractfile(names[n]).read() if n in names else None  # noqa: E731
        raw = get('package/metadata.json')
        if raw is None:
            raise Refused(f'{os.path.basename(path)}: no metadata.json, not a Fontsource font package')
        meta = json.loads(raw)
        if meta.get('type') != 'google':
            raise Refused(f'{os.path.basename(path)}: metadata type is {meta.get("type")!r}, not "google": only Google Fonts families are taken (spec 6)')
        files = {n[len('package/files/'):]: get(n) for n in names if n.startswith('package/files/') and n.endswith('.woff2')}
        lic = (get('package/LICENSE') or b'').decode('utf8', 'replace')
        uni = json.loads(get('package/unicode.json') or b'{}')
        pj = json.loads(get('package/package.json') or b'{}')
    return Package(path, meta, files, lic, uni, pj.get('version'))


def pack(name, cache):
    """`npm pack <name>` into cache (once per package); the path of the .tgz, or None if the registry has no such package."""
    flat = name.lstrip('@').replace('/', '-')
    for f in os.listdir(cache):
        if f.startswith(flat + '-') and f.endswith('.tgz') and re.fullmatch(re.escape(flat) + r'-\d[\w.\-]*\.tgz', f):
            return os.path.join(cache, f)
    r = subprocess.run(['npm', 'pack', name, '--pack-destination', cache, '--silent'], capture_output=True, text=True, cwd=cache)
    if r.returncode:
        return None
    out = r.stdout.strip().splitlines()
    return os.path.join(cache, out[-1]) if out else None


def covers(rng, lo=0x41, hi=0x5A):
    """Does a unicode-range cover A to Z? (as fetch_fonts.covers and src/fontcss.ts covers)."""
    spans = []
    for t in rng.split(','):
        t = re.sub(r'^U\+', '', t.strip(), flags=re.I)
        if not t:
            continue
        a, _, b = t.partition('-')
        spans.append((int(a, 16), int(b or a, 16)))
    return all(any(a <= c <= b for a, b in spans) for c in range(lo, hi + 1))


def subsets(pk, jp=False):
    """The subsets to keep: latin and latin-ext; a family with neither keeps its slices that cover A to Z. A Japanese
    voice (spec 8.11, R32) keeps every numbered slice and nothing else (its Latin is never drawn: the pairing's face is)."""
    if jp:
        return [s for s in pk.unicode if re.fullmatch(r'\[\d+\]', s)]
    keep = [s for s in KEEP if s in pk.unicode]
    if keep:
        return keep
    return [s for s, r in pk.unicode.items() if covers(r)]


def file_key(sub):
    """A unicode.json subset name as it appears in file names: '[12]' is '12'."""
    m = re.fullmatch(r'\[(\d+)\]', sub)
    return m.group(1) if m else sub


def instance(data, wght, wdth):
    """The variable file cut at one weight and width: a static face, written as woff2."""
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
    f = TTFont(io.BytesIO(data))
    axes = {a.axisTag: (a.minValue, a.maxValue) for a in f['fvar'].axes}
    loc = {}
    for tag, (lo, hi) in axes.items():
        want = {'wght': wght, 'wdth': wdth}.get(tag)
        if want is not None and not (lo <= want <= hi):
            raise ValueError(f'{tag} {want} outside the file\'s {lo} to {hi}')
        loc[tag] = want if want is not None else None
    # an axis not named is pinned at its default
    loc = {k: v for k, v in loc.items() if v is not None}
    for a in f['fvar'].axes:
        loc.setdefault(a.axisTag, a.defaultValue)
    out = instancer.instantiateVariableFont(f, loc, updateFontNames=False)
    out.flavor = 'woff2'
    buf = io.BytesIO()
    out.save(buf)
    return buf.getvalue()


def needs_instancer():
    """None if fontTools and brotli import; otherwise the line to print (review R21 S3)."""
    try:
        import fontTools.varLib.instancer  # noqa: F401
        import brotli  # noqa: F401
    except ImportError as e:
        return f'fetch_fonts --from npm needs fontTools and brotli to cut the width faces ({e}): pip install fonttools brotli'
    return None


def ahead(fams, sources, weights, cache, slug):
    """Every package that fetch_all reads, some at a time: one after another they are most of the minute that the check takes
    before its first test. What fails here says nothing: fetch_all asks for it again and reports it."""
    from concurrent.futures import ThreadPoolExecutor
    names = {f'@fontsource-variable/{slug(sources[f]["family"])}' if f in sources and (f in weights or sources[f].get('wdth') is not None)
             else f'@fontsource/{slug(sources[f]["family"] if f in sources else f)}' for f in {*fams, *weights}}
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(lambda n: pack(n, cache), sorted(names)))


def fetch_all(fams, sources, core, out, cache, slug, weights=None, jp=(), latin=None):
    """Every face of `fams` ({family: {(weight, italic)}}) from npm into `out`. Exit status: 1 on any problem.
    `weights` ({display family: [weights]}, pairings.json) is checked against each family's package metadata (review
    R21 M8): it must list exactly the weights the family offers."""
    if any(f in sources for f in fams):
        msg = needs_instancer()
        if msg:
            print('FAIL', msg)
            return 1
    tmp = None
    if cache:
        os.makedirs(cache, exist_ok=True)
    else:
        tmp = cache = tempfile.mkdtemp(prefix='rstr-fontsource-')
    os.makedirs(out, exist_ok=True)
    bad, manifest, licences, seen, versions = [], [], {}, {}, {}
    try:
        ahead(fams, sources, weights or {}, cache, slug)
        for fam, faces in sorted(fams.items()):
            src = sources.get(fam)
            real, wdth = (src['family'], src.get('wdth')) if src else (fam, None)
            pid = slug(real)
            name = f'@fontsource-variable/{pid}' if wdth is not None else f'@fontsource/{pid}'
            if name not in seen:
                path = pack(name, cache)
                try:
                    seen[name] = read(path) if path else f'{name}: not on the npm registry'
                except Refused as e:
                    seen[name] = f'{name}: refused: {e}'
            pk = seen[name]
            if isinstance(pk, str):
                bad.append(f'{fam}: {pk}')
                print('FAIL', bad[-1])
                continue
            versions[name] = pk.version
            if pk.meta.get('family') != real:
                bad.append(f'{fam}: {name} is the family {pk.meta.get("family")!r}, not {real!r}')
                print('FAIL', bad[-1])
                continue
            # a Japanese voice's numbered slices, marked jp (spec 8.11, R32); its latin files too where a pairing sets
            # Latin in the family (Dela Gothic One, br-dela)
            subs = ([(x, False) for x in subsets(pk)] if fam not in jp or latin is None or fam in latin else []) + ([(x, True) for x in subsets(pk, True)] if fam in jp else [])
            ok = True
            for w, it in sorted(faces):
                style = 'italic' if it else 'normal'
                if it and 'italic' not in pk.meta.get('styles', []):
                    bad.append(f'{fam} {w} italic: {name} has no italic')
                    print('FAIL', bad[-1])
                    ok = False
                    continue
                for sub, isjp in subs:
                    key = file_key(sub)
                    if wdth is None:
                        if w not in pk.meta.get('weights', []):
                            bad.append(f'{fam} {w}: {name} offers weights {pk.meta.get("weights")}')
                            print('FAIL', bad[-1])
                            ok = False
                            break
                        body = pk.files.get(f'{pk.meta["id"]}-{key}-{w}-{style}.woff2')
                        if body is None:
                            bad.append(f'{fam} {w} {style}: no {key} file in {name}')
                            print('FAIL', bad[-1])
                            ok = False
                            continue
                    else:
                        var = pk.files.get(f'{pk.meta["id"]}-{key}-wdth-{style}.woff2') or pk.files.get(f'{pk.meta["id"]}-{key}-standard-{style}.woff2')
                        if var is None:
                            bad.append(f'{fam} {w} {style}: no {key} width file in {name}')
                            print('FAIL', bad[-1])
                            ok = False
                            continue
                        try:
                            body = instance(var, w, wdth)
                        except Exception as e:  # noqa: BLE001
                            bad.append(f'{fam} {w} at width {wdth}: {e}')
                            print('FAIL', bad[-1])
                            ok = False
                            continue
                    fn = f'{slug(fam)}-{w}-{style}-{"jp-" if isjp else ""}{slug(key)}.woff2'
                    with open(os.path.join(out, fn), 'wb') as f:
                        f.write(body)
                    manifest.append({'family': fam, 'weight': w, 'italic': it, 'file': fn, 'range': pk.unicode.get(sub, ''), **({'jp': True} if isjp else {})})
            print(('ok  ' if ok else 'part'), fam, sorted(faces), 'from', name + (f' at width {wdth}' if wdth is not None else ''))
            if real not in core and real not in licences:
                if pk.licence.strip():
                    licences[real] = pk.licence
                else:
                    bad.append(f'{real}: {name} has no LICENSE')
                    print('FAIL', bad[-1])
        # every weight pairings.json lists for a display family is one its package offers, and it lists them all
        for fam, ws in sorted((weights or {}).items()):
            src = sources.get(fam)
            name = f'@fontsource-variable/{slug(src["family"])}' if src else f'@fontsource/{slug(fam)}'
            if name not in seen:
                path = pack(name, cache)
                try:
                    seen[name] = read(path) if path else f'{name}: not on the npm registry'
                except Refused as e:
                    seen[name] = f'{name}: refused: {e}'
            pk = seen[name]
            if isinstance(pk, str):
                bad.append(f'weights of {fam}: {pk}')
                print('FAIL', bad[-1])
                continue
            versions[name] = pk.version
            offered = sorted(pk.meta.get('weights', []))
            if sorted(ws) != offered:
                bad.append(f'weights of {fam}: pairings.json lists {sorted(ws)}, {name} offers {offered}')
                print('FAIL', bad[-1])
        print(f'weights: {len(weights or {})} display families checked against their package metadata')
        json.dump({'faces': manifest, 'from': 'npm', 'packages': dict(sorted(versions.items()))}, open(os.path.join(out, 'manifest.json'), 'w'), indent=1)
        coretxt = open(os.path.join(ROOT, 'public', 'LICENSES.txt'), encoding='utf8').read()
        with open(os.path.join(out, 'LICENSES.txt'), 'w', encoding='utf8') as f:
            f.write(coretxt.rstrip() + '\n\nFonts written by tools/fetch_fonts.py --from npm, from the @fontsource packages (the Google Fonts files republished). Licence texts from each package.\n')
            for real, text in sorted(licences.items()):
                f.write(f'\n{"=" * 64}\n{real}\n{"=" * 64}\n{text.strip()}\n')
        print(f'wrote {len(manifest)} files, manifest and LICENSES.txt to {out}')
        print(f'{len(fams)} families, {sum(len(v) for v in fams.values())} faces, {len(bad)} problems')
        return 1 if bad else 0
    finally:
        if tmp:
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    sys.exit('run tools/fetch_fonts.py --from npm')
