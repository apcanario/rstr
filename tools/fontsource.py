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

Each package has one version and the registry's sum of it (`PINS`, at the foot of this file); never the newest: Fontsource
6.0.0 came out on 25 Dec 2026 with another layout, and every check and deploy stopped. A package whose file has another sum
is refused, and so is one with no pin. A new font, or a new version: `npm view <package>@<version> dist.integrity`, then its
line in `PINS`. manifest.json also records each package's name and version (`packages`, review R21 M7): a run's metrics can
be traced to the files it measured.
"""
import base64, hashlib, io, json, os, re, shutil, subprocess, sys, tarfile, tempfile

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
    """`npm pack` of the pinned version into cache (once per package); the path of the .tgz, None if the registry does not give
    it. Refused: a package with no pin, and a file whose sum is not the pin's."""
    if name not in PINS:
        raise Refused(f'{name}: no version in PINS (tools/fontsource.py)')
    version, sum_ = PINS[name]
    path = os.path.join(cache, f'{name.lstrip("@").replace("/", "-")}-{version}.tgz')
    if not os.path.exists(path):
        r = subprocess.run(['npm', 'pack', f'{name}@{version}', '--pack-destination', cache, '--silent'], capture_output=True, text=True, cwd=cache)
        if r.returncode or not os.path.exists(path):
            return None
    check(path, sum_)
    return path


def check(path, sum_):
    """The file has the registry's sum (`dist.integrity`), or it is refused."""
    with open(path, 'rb') as f:
        got = 'sha512-' + base64.b64encode(hashlib.sha512(f.read()).digest()).decode()
    if got != sum_:
        raise Refused(f'{os.path.basename(path)}: its sum is {got}, not {sum_}')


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

    def quiet(n):
        try:
            pack(n, cache)
        except Refused:
            pass
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(quiet, sorted(names)))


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
                try:
                    path = pack(name, cache)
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
                try:
                    path = pack(name, cache)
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


# name: (version, the registry's sum). The versions are those of the last good run, 25 Dec 2026.
PINS = {
    '@fontsource-variable/archivo': ('5.3.1', 'sha512-kslyKExv7f1/M2puYDcNKh7cqWIBkkjKguP4cX2luuXuAW4Ogzz9DFvm6g8p92sozdTBUaxum0KNyrLvZt+DYg=='),
    '@fontsource-variable/hubot-sans': ('5.3.1', 'sha512-YXrUUXankdrS6Ggq5TbBtOGALIBrScgJEEnTQ8IvSjJytpkhucO3AGzYg2nax/1UKaVYDtOmCGT6Ub8DaqN3Yg=='),
    '@fontsource-variable/mona-sans': ('5.3.1', 'sha512-pPgji4uOmY32JI9zfn8C0mo/l6M0BohPoUkBzE7ZjrkEogAOYzNEBTCBNOnz7Jk2I+qtypDtuYIID+AQ34H87Q=='),
    '@fontsource/abril-fatface': ('5.3.1', 'sha512-YpdrHgEDl2vhUW5hfylpkHvqzAAchMdVEIp8vUm4OGMsSW+CoIM8Mkv9W09O2WkSTPleJ8VxDYlCnjyC6V3Faw=='),
    '@fontsource/albert-sans': ('5.3.1', 'sha512-BZxJelv2NLwsuRp5eqRKlwXzS59E9xQjEeqf/RvIgNV0fhFDEwOBfwzn63pGMKx/Xkj+S3XjOUIbt81/uffWeQ=='),
    '@fontsource/alegreya': ('5.3.1', 'sha512-KT3tcvvMKftMdxqDAwjb8j6Xy/ww/yvmbcfxKMIDeGzbG0vF4Ago7vzpIj6b8IgVWU9emOHlIowC23ZEgYRHdA=='),
    '@fontsource/alfa-slab-one': ('5.3.1', 'sha512-AlL+zOtjrykuaWlHPSFcyS3ULHhqc4FzoQCCfz/DqJ7gM9VzgGK16jt3jT8aG48nggLgyg+Ve71jXeQjWxdkdg=='),
    '@fontsource/allerta-stencil': ('5.3.1', 'sha512-hZCzJv6vdVG0JEDwpExlkxbObvrZLZfrOl93hbZtWKgWRicxtzUkWIzEEQbrpn+13X4DypHyZnHpLljBFLvhLQ=='),
    '@fontsource/anton': ('5.3.1', 'sha512-pwBxmiujC534yqy9tn2AXtBTavn9tXFADurVOSJmcu6W3QFTNr4A9r+u/BP50dJBDljkByH+neXr7ISteKt0Fg=='),
    '@fontsource/antonio': ('5.3.1', 'sha512-2a/0NtgUma7y20MUd6/3MiqMfTSL0bRncI8/fEB3OlRQ2WDdWQ6xDeco11LCWFjH8iQ/7JzB15C0WSpmxUYkAw=='),
    '@fontsource/anybody': ('5.3.1', 'sha512-s+m0wqKIVR7dAGpdzRmm2tGiL/P/jDm6i7gITKI3p9irfaCuqRrdwWSYlr66NkUjlKtKA2Unq4Avhm/lLVdsCQ=='),
    '@fontsource/archivo': ('5.3.1', 'sha512-SLs+3vQMMo7NFsXwt+gP+ufJnpuCQHRetBGzPqMyIalxUIkb9s2R6KZXIv8SwON8ujPYT4qBAPh3SO8wKm0ffw=='),
    '@fontsource/archivo-black': ('5.3.1', 'sha512-SdfQ0o8JjtIANNWe9IO360wqAGlCBvNuEiQaUhL+N/34YqmEeh1jOdCkdS/Q5JGOVo7uyeRzj2Qc3j2jh6X5aA=='),
    '@fontsource/archivo-narrow': ('5.3.1', 'sha512-rDO24NM0kQkuKJ662fPsoz+o9SGX4zUybOmyFw/DiQu8UkHJ6lcxofVwJFyzfq/EtrX1ZaHStcTp3UHDNwXNjQ=='),
    '@fontsource/arimo': ('5.3.1', 'sha512-lmRWOGRXT8x7GdxZF0OGdxVNyRdwhXWn9ovwkW5qiFacvBSbNqOdvdyaZU7T4OtTNEBctjoowK49ZNoyqWsOMA=='),
    '@fontsource/audiowide': ('5.3.1', 'sha512-4IXduNq4xnH7lltESqFwBrnEkL6e9XwYsybIpaS2k42hvEETYLPS8bLdDhm71meQVkDXaqJRIC8HlOsS6aoj8Q=='),
    '@fontsource/barlow': ('5.3.1', 'sha512-DCT5hgbBgsoRyDKOyUfEppybRNfS8VNpyUSt6VhHmkqR1ZcFu4Iq+XJmXY+tnBnnRSDuACs0makE/TT04WMoaA=='),
    '@fontsource/barlow-condensed': ('5.3.1', 'sha512-SEowCWoitdlMlYn4zSME7DcmpLwU5KFOnoyetqwJ7FowreqvUlBVIF1vD4csKU8zEcRMOlcE8yBmf0nuJKXBrg=='),
    '@fontsource/be-vietnam-pro': ('5.3.1', 'sha512-IRgg84p2LEwImHh9JfPUdBPouFkanusHC5ADv9wabs3jhjwkOmCQuihK1SIksvgTcuP31fttcKV6ghbICE5uvw=='),
    '@fontsource/bebas-neue': ('5.3.1', 'sha512-HGNIidfZwrosUnhuajVMR76AsXsvCXqIAs4/dHcNri/kWXmKBKu08304SgqAIx3FVhLAimwpioSsBgNQGEFC8w=='),
    '@fontsource/big-shoulders-display': ('5.3.1', 'sha512-ZHUcNr1424r9Rmwm48gEBizQn9iP30ZpTUUYwg2QJ/mluEBDU66XcN93MQACR9ONCIORa2P+XzVJO8XAHPhcKw=='),
    '@fontsource/big-shoulders-stencil': ('5.3.1', 'sha512-j3ikN2muHVe6tiIhBFNsRJygoHO7rVCoy1y834frORj6geKPXIhsp07CFBqkxH6w32Q8JosK1eQgQiGr+jKL4Q=='),
    '@fontsource/black-ops-one': ('5.3.1', 'sha512-Rv7jvI5B30Op4aTKPEaLrsWky0QbC04RCfK5d1wgsZ4/L0uEBL+Rclx147yGa23HGMHFJwlR97Yr+HQZupLylQ=='),
    '@fontsource/bodoni-moda': ('5.3.1', 'sha512-SeCxAaiOJ9/tiuM1RikmadXwyIoVyGP4oy8g9gWVCnbKn7ZPySLa9m1V7WPClFedTllxQcKPo4ZXG/8XOZnj3A=='),
    '@fontsource/bowlby-one': ('5.3.1', 'sha512-stgMxqGNG38OGn4rE/aAgUt5KKkoJroPLg+ZVTx8De7m0y7mUQZJhlxi0YVi520LJ7AT3Wc63VdC6seB3YfVlQ=='),
    '@fontsource/bricolage-grotesque': ('5.3.2', 'sha512-ia4eZsujU4HLVZ757OHCnggKmPxS2w1HBOqhen3EmSD32nzj7Wowteexg3yH4WJboK2pJhjDq8YXwVma5ao4iQ=='),
    '@fontsource/chakra-petch': ('5.3.1', 'sha512-iaiiswPq+z+jp4eNJBheTqhEnU3ykOHTqHBVYqk/g1qOJBfWAFdzTR7d1iFGmL38ZEFdNIPw7PbYkADYdwb7UA=='),
    '@fontsource/chivo': ('5.3.1', 'sha512-cr8r0ImCX+gQQJ28qNlUTkG5H/MWQr1YNSExHQnc4taKxV5wx2tNF7t7fs1aerNch02Lzo+2L3Y2AIhR+9j+dA=='),
    '@fontsource/chivo-mono': ('5.3.1', 'sha512-1sOJSSYGP4VVWlR79vDszvS60kZNtjR3l4ATuYSEgnVF2Sfb10sVn7TN8awM9/cHB17oHzyYBEczZ0g99OMqeQ=='),
    '@fontsource/cinzel': ('5.3.1', 'sha512-ufbWVewK5gDCQ2PFu4JX2jQ6IQxXyyLfcLBTHew8DXnF20/sXwewVK/mE1awA4/c03zKSJk5L/YxwEwcBRXmzg=='),
    '@fontsource/climate-crisis': ('5.3.1', 'sha512-vSVHSQfi8Q+G3d72RTPNTAq8hbS+B3xmCcZNkOvWKYJ6nDzxe5S4zgChIcYJijnmk9/EwH4wykp8D03Q+FsG8A=='),
    '@fontsource/comfortaa': ('5.3.1', 'sha512-3uVQwVrnKzJWL5Y8NAKOMQXb91glk/f9fUJLjN+3x2a/Z3nA/weCYrtmFaXUNMbd2BB2odsY178Z1me67wz33A=='),
    '@fontsource/cormorant-garamond': ('5.3.1', 'sha512-p4s1hwOL1LRi3yttsa53gytDm1PwcBI7ImJ5K/IRtLOxajZCCaQKLsNPE6VBs4e2YL3WkB6vEMon5ocHqPeO6w=='),
    '@fontsource/courier-prime': ('5.3.1', 'sha512-IsBDcWOzJV5BeOjIN/kv0/DMTLWgRNidVXoR6lceeKNnUzQxQQ3vPgituqXqCAjts3iicyE9KT/hWBV6+JwdAw=='),
    '@fontsource/cousine': ('5.3.1', 'sha512-uwmubVPWWAgbwvanGrzApCdO51/jZeoHZ54rS7AFMXPgqYA+OD3Atq3IzT8UOoB6IsdzrwltX7Dsc59X+L5AiA=='),
    '@fontsource/covered-by-your-grace': ('5.3.1', 'sha512-4Mp9Dzd6MQVZhyI02KBf58O6uoI4M1VjS+79lSGsxZJpGQXR62cYEYGuHmY2DwdT3bJx5ZqGYQmedOyXf9KTEw=='),
    '@fontsource/cutive-mono': ('5.3.1', 'sha512-VasEAblpdzG9HgPwzZ4P/ZtUAmD7WaSRrfVBRaB0kdf2WFG88BKr7QXfmP6+zCbys6d4HyBEIeGlqFWyRN4sPg=='),
    '@fontsource/damion': ('5.3.1', 'sha512-r0RowTTs3h1ur+K0FIvOn39k9VYqL1F6fpVtbj6FskHKHJrBR/wulGvqS+Be0ckf8wKSXDYmM/Zm4txfQYMUag=='),
    '@fontsource/darker-grotesque': ('5.3.1', 'sha512-WVQzm4GD7M3xKii2PJF0UNObt+gfuetfYzJuevyNVEkaTh4mzv6P65YbXnrD79RZob/EJglUnUrDliZFq3wh/Q=='),
    '@fontsource/dela-gothic-one': ('5.3.1', 'sha512-jJ64Gbz6Ta946h746y+zgSHZob1IShyQXSMaggWLtWVtFO2A7sffWSgDrPOID/+fhjO/erLjcxNM+4OW1sfeMQ=='),
    '@fontsource/dm-mono': ('5.3.1', 'sha512-yoXra+9ITIeHYnFfAxL99LyS3kbDsELwTDeO4V4S9NejRdZotGggEz40tr/a6zg0CO/pvLqw1FoySRgicng6Wg=='),
    '@fontsource/dm-sans': ('5.3.1', 'sha512-qe5M3z4+aqz7XsfqUCCNnLDnjb1K/NbejQMdgtEECgT2skQLzFpStZrJFPkNRUoNhZaejt6xba57uA+FRyEzJg=='),
    '@fontsource/dotgothic16': ('5.3.2', 'sha512-/znrDde1YLdTGgNzNqil6l1sbMrUCPTBaNK5xCP9w+GBUDbbUvnWqviQi/Zh9iARNZvI2D3Fv+YgtzoEkGI/+g=='),
    '@fontsource/doto': ('5.3.1', 'sha512-BeNpIVeQrOGxua+n+3lzsZv7z+sgrJdLfjMy78kzuqD7dBe0gy0DBgAEbsGst3s3vozlKwVNfFN9EsUJtR6zlg=='),
    '@fontsource/eb-garamond': ('5.3.1', 'sha512-rKimc2/mIGE1pYiEr9AlORAUh53rpw1xFcbE98BDNnFo8b8J6mofOwxO+fdtTxmCQEX2Kj6JI5vRCMAhLZjdog=='),
    '@fontsource/eczar': ('5.3.1', 'sha512-ntzyPNMFQFjLU+oV8C/j8/h60MbzYSgQtsNnKlMPoSYJ87S5Fv2QmPLjZLqYPvg+/siPyG4FCa4XJ2NO+4FGRA=='),
    '@fontsource/familjen-grotesk': ('5.3.1', 'sha512-m89bd+kcczZU6IYjamEyjqSOfawIF4E3X0lnhcKsWCVRJRM1O90pBZW82fs9Ck8fq1oV7k7BtGwoD8TeK5tk7w=='),
    '@fontsource/federo': ('5.3.1', 'sha512-/UxBYdc6qt4LCNgvtJBlbDK+9VOyNzpkVRJY7+dmFtpCX5zzDK4supRQI312BVRGiV6S7kWX4lC+KE0T9sSTtA=='),
    '@fontsource/fjalla-one': ('5.3.1', 'sha512-u32+PL3klvP0d/vdzQdL560GoMzptk4QKseRG6Z/lDgeA4aYv97xMgeujC0j6PGCI2vo42j5QHjdJKQ5UwRfsQ=='),
    '@fontsource/forum': ('5.3.1', 'sha512-X9suujOWCk3m6Dlpbvwf5XJPm1XrAwLBhNLiFGcGjDtnON11fNZl+TTwWp98DsM9uDaBkXkTJfyYRUQkHrB/wQ=='),
    '@fontsource/fraunces': ('5.3.2', 'sha512-l14CWHpshd4LpLBQKL9EqVq7i7MD3ku3VZHjmSuH5UVaGSA6jl1zEWoNroEuRslzJHOcoP8CIz8zOru+5oWReQ=='),
    '@fontsource/geist': ('5.3.1', 'sha512-6qMzazwZ7/0dEGlaMOdLrTa79YpWIEs/OLQ7OOD2K2dSnAguZj08gcVa6/6rviX7Gp+OLMaUYRpA8xnW37A0+w=='),
    '@fontsource/geist-mono': ('5.3.1', 'sha512-Zln23k+Zpo++dJfjTYZ0rJ9fBmWoNBP2b2F60kkeViwTzx1J0EmpEvSMpP4IBrpxJvNTnp3AVCCjgZA4hffS5g=='),
    '@fontsource/gentium-book-plus': ('5.3.1', 'sha512-cAIkxRUiHHK8z+wyMyUAPQ/J5gUQX0ALFLxtSHmTweccdYEvkvU/aoGDqwLPxJR0zW8GmIQRMLfhSKo+DJ3ZhQ=='),
    '@fontsource/gloock': ('5.3.1', 'sha512-AM/Ky3HIM5JUKhVM11Gi5UCPeQiBWP5lSdVOO1VHz+pj5QAfERDLSzt5ylgEOkE/vJK0T5MY9h033XWtmn8JFQ=='),
    '@fontsource/gochi-hand': ('5.3.1', 'sha512-cL4in8Ai+lU0hn3s8UIiytxBheMIalnLznN63DdvAbb0fMajpTjQMA0KmCGZ1zQlwHPRHJSz2RgPvhl/os6RpA=='),
    '@fontsource/golos-text': ('5.3.1', 'sha512-/t2EtyLC18NR4LiE2r1vbUbcnJyVVovmIkiNZsc1e8xon1BR76xmHLzGiiclP8EP31Vfw2kfyEUpdtuFPvn7Vg=='),
    '@fontsource/hanken-grotesk': ('5.3.1', 'sha512-y52alRCQgLPrl7ugQZd7COvLfp4oSzgKJtKE/7Gry3gGQa2dsK1yrsHPGQvI3n2aFS83AZSg/kLyhfg/TTZyhQ=='),
    '@fontsource/host-grotesk': ('5.3.1', 'sha512-xpsRPbm1u2hd6H4vIlJiIutKoQsQh6NbQyhUsFBVc8qgI5k84Ro0lfV33H8JldXHkk4+PD8N62b/SECBFAB2wQ=='),
    '@fontsource/hubot-sans': ('5.3.1', 'sha512-BxEZCcD+52MIl+hT+JMQoqCBLNxQJouLD1+20nznWuu3/xT7zskcc5SonJYwhOsFfGHh19Tpx1gDKAA1I/WgEg=='),
    '@fontsource/ibm-plex-mono': ('5.3.2', 'sha512-FTiS2Eikv25AeMo5qslJhEAV4VWzREQE37VzgXCd3ekccNCGaegEhJdj+rPTvAIxNbshImF1GzOcLFQR9d6T/w=='),
    '@fontsource/ibm-plex-sans': ('5.3.1', 'sha512-hoPG0UApEs3Ih291ylTaf0nRsX8XJOC6xixDJrjyycEUtsNaEG7u4d2YSljBtxfeMtyBJYITGZXq2ssa1J4nQA=='),
    '@fontsource/instrument-sans': ('5.3.1', 'sha512-7hsh0pFGn3jEAUkN5cxGUurdRQiUr/6RTdDbLMVpSk7Xj5gNnp2U81cwghtlzsb7cUJhZB5/ahVDzJhthaZcvg=='),
    '@fontsource/instrument-serif': ('5.3.1', 'sha512-Z1xRLMeqGfl774ebhwMG7LeOjheQVb/y8vonL7stYirkT/tKA506JJr2Pa0gwHBaiYMMf6CN+cw9bpPhBKdhHQ=='),
    '@fontsource/inter': ('5.3.2', 'sha512-I+pXQo1WKffhFiryhbijhnUhoTYAy5WXaAXrRWe7VzMFEKUyQEnSrbNB3IogsYpw1rD0RUNm5SzrV5CCuBMQ7w=='),
    '@fontsource/inter-tight': ('5.3.1', 'sha512-q809I3p/tzwdSKadHK0D9KL8euYuqtomY6pzW8i/0m34pLyvqY63VstSocaAiZHnHU4Zkr/sPPBpE8z2rkqSYQ=='),
    '@fontsource/italiana': ('5.3.1', 'sha512-Mub6ZIrsGVpEl924exhKDbkwGmXPH2C98o6C0ZqoofpGs6BmVdOuCtu2yXlXBpRmDwukkqQjcBLtXphjTpz/Qg=='),
    '@fontsource/jersey-10': ('5.3.1', 'sha512-tJhUYIMt3QXXpifrnu30Vd3INe4Pp6ReY8oNITJeNDXlyyN+BXGclkRDnvBHpfaMonF1LDol3uWXaNuYxii2Uw=='),
    '@fontsource/jetbrains-mono': ('5.3.1', 'sha512-3OfoLKmS/+uhTMWUhJRlrzkw/1L0fFQ76nMa6KEa4XooF2vI1h8kFIf2G7LOt9GMiYnXWHBfFKwDjrpjqy/5bQ=='),
    '@fontsource/josefin-sans': ('5.3.1', 'sha512-wjzZhlR2KVpMXxNiWjF89TpAKiPbz6IRcpJE/7cb9qTb+t8l0dQdLodaLiuTcH5+z/TvqOIHbFIqu5CbuCNXRA=='),
    '@fontsource/jost': ('5.3.1', 'sha512-6UPWMmnf1toSJKwYy/h1bVrUo+ORtkOwlJWwfxQHGpdPc1306UKajSAEAEVU0OKVila82QMdj2Am5ckzkhW+Bw=='),
    '@fontsource/kaushan-script': ('5.3.1', 'sha512-rpqZeyeDw4c6imBUyq7gly64QyfKpI76WaPzZtOFyTx9kXidjtFVnEZeAyJgBPjT5/ruHccANYn+/hQNLDENHA=='),
    '@fontsource/krona-one': ('5.3.1', 'sha512-naRZLv8kZ0e7kEKG9puFkUIv0wg6XvYapL6XpAUP8RdgXLG2EmFmqF99zgWnn70lENeJ/LduuQxfK7ewPg9tFA=='),
    '@fontsource/kumbh-sans': ('5.3.1', 'sha512-tfHWjsigdfE/2cAN0oXM3FQovnjCvUvYlNRKvP2l6KswcSYHjODqFuK9xcVKjr5girpsaETNiHfnIwJhlsM+MA=='),
    '@fontsource/league-gothic': ('5.3.1', 'sha512-X38XECnoYevTl8KQEa5XSXvlo7oab/JFmkT64sG5ZqQ8wSt5/gADtB4QB8ohJhbUVzjvKb6CdEywZQPRkkoqjA=='),
    '@fontsource/league-spartan': ('5.3.1', 'sha512-V15dTyqFSY/UB6w4ETQv13XksG0Z7EMQs8WHrXckZJ57+me8a4hDHUv5qMPK+UWj//LadrCidDGCyh0bQ1Sowg=='),
    '@fontsource/libre-baskerville': ('5.3.1', 'sha512-U+fZ5mF52rvVFLKxrijvwPV6PBgZ2h5eD1ULvzc16RXnv0d6zX935qkTx0b684VuF04dN/t20WQXGHdr4F4Onw=='),
    '@fontsource/libre-caslon-text': ('5.3.1', 'sha512-avwhEHOaj5FuB4negxYOcmOKw9qehZw/KVqZKbxhT5cQEm7XRzttv3f5+eJKVPlxYvMcOW3pCDZPle9K69XzIw=='),
    '@fontsource/libre-franklin': ('5.3.1', 'sha512-xLKwMuE5vshuav1QVumzBAUIBkwozkZSVLk7H76y3fAre6xVlgQ4h2Ol8+8wI0MQ92IuOERCmmI8P8KLNM/5Tg=='),
    '@fontsource/limelight': ('5.3.1', 'sha512-nsr/tI8UNq8t8sH2YXugQbYBHXbxJahipi/m6lutxz1CPfBmtEd05X50jAWhJUI1OgZGu6DQHZQ1uxhuq3kNjQ=='),
    '@fontsource/literata': ('5.3.1', 'sha512-qcxAcxa/JMLbPHHGTV759HD3peVXKTB4pnfxnegSz1BbJwFs448zv8ek46nb5xHE349Ms1W0/L2ZmB8dz4OFag=='),
    '@fontsource/lora': ('5.3.1', 'sha512-0hXt42iaD/kCVHxBi5Txxc09vHsaAvOAaaFkVNmEYRcrccfdbYyJjBts2A6HjTuD+2MkThQM3O7UVAoIBR3nXg=='),
    '@fontsource/m-plus-rounded-1c': ('5.3.1', 'sha512-G6Ta2plpcS/OD2h2djA3kpxeuyhd36b8WEdNpb1poyhKF7PMTFC2jTuWGb250Ds6QeIZm7hB0ztlVITgZ5E/Pw=='),
    '@fontsource/marcellus': ('5.3.1', 'sha512-Fb/9aP5tbrWsHyv7NtNsxFsISNGzYqDREtQgB3OXTT//gtr6tZoNl9+PD0keraTcuQfClmKYypz56MDn3PZMTg=='),
    '@fontsource/michroma': ('5.3.1', 'sha512-02TsooD/EBlsHUoYR2XUrr3oyAivHKzzOtf9oF1p6qAtjY6PbwlMzNZ1FysB6GO8Ze7DKu7UK4zrm+DUuLt3KQ=='),
    '@fontsource/mona-sans': ('5.3.1', 'sha512-eeOt74j+VBoif7iBj8jSIQhPs47WFVelzEVavXPin5j5c8sBUftT7OyI0TCgZOmPxVf2861DcVT5eJvTjGG8FA=='),
    '@fontsource/monoton': ('5.3.1', 'sha512-45Ftor3KVy3uoOrcKZpdPBMT0dWOqVfDCrVpLJPCqN12NzPXQbWpEGwkV7ZjvwE0jS4I4a++g0DL9AMBg5vGig=='),
    '@fontsource/mr-dafoe': ('5.3.1', 'sha512-Ow79il07G82SX5OpKvJKjDZibeNmbSbdZKnzJ4KJ0XZDCaEWvaobrmDKHsgCqhuINF48+oh5gY8mr9/oGg9TgQ=='),
    '@fontsource/newsreader': ('5.3.1', 'sha512-J5p6/1kMOBRwz09Jg+7S2TI3nIe/zYrIIW9ZK1LA4Xm2onRR2vd5BYMoisQ3/jeu/i9bzbTuf6i8b6BJCrdRdw=='),
    '@fontsource/noto-sans-jp': ('5.3.2', 'sha512-u0L7ctzYPVNcNXSgnclPMaf/VTTmT5bE4FucRZFpQKnezCx9Q2HNFBgMGy6U6FfYkxdymu5WWstp3dxicyRsnA=='),
    '@fontsource/onest': ('5.3.2', 'sha512-71KtKtNMC+9uKX7A6y4pOnfO9SKfiIb7zpOpTFme1ZnTo3V2kxgMrsw990kAogutUBUqW0kntA59ruDl/0z2pw=='),
    '@fontsource/orbitron': ('5.3.1', 'sha512-0dsV3MHJq9rI6MECGxD1h8ls/3U9vVUTcl/u7EhbhGmSe3LxxM472Fpheau7WCrmSvtmKldUgZO7B1yDv5sSGQ=='),
    '@fontsource/oswald': ('5.3.1', 'sha512-O361rZh0GFNCui7R9o8i2meojQS0u5INNqZdSk5hQ0lRRmoz5Ua4Q8qu2Bl2F97R7rz7oupTsQPeUW4rEwFPSw=='),
    '@fontsource/outfit': ('5.3.1', 'sha512-lawNhYEgHNDe6Bm99TPkCOa/rzVN19NAbU5NlM4wo04xpNBI1tguR2kdlRR0v8AldQbgBPyZN5Z9DequdfbVxA=='),
    '@fontsource/oxanium': ('5.3.1', 'sha512-7//0RvfzRHXf5CS0nQ0R3Ccov1PYr3EhUyOIYBDmxlpXkFjdpnBJH+oh82TKmu3AUaGT+QUUxvJ/jJAUXvHqqg=='),
    '@fontsource/passion-one': ('5.3.1', 'sha512-uhDRCtnmZLMNIVzSuI4amJJUCnSYTjBXtoH/jUphyCzavA1zKeYP+/DskKq6YWUn6amikqc6MHXBicyIaS82rw=='),
    '@fontsource/permanent-marker': ('5.3.1', 'sha512-SFmKIu0K0K5kV1nXKgkQy/xvWv9bxaTu4+Dtylo9tbE0PQZYgyR2L1Q5au0jX8oou+YK81hpwILA9z7/fgSy5w=='),
    '@fontsource/pixelify-sans': ('5.3.1', 'sha512-K0LXKpITSpGAGUhmIDyfyKG0ooPwqeunFn871emxD98YwWGIPWBMmfPwjObnbShxSQeq56BNvYP/ZGgUXPWtKA=='),
    '@fontsource/playfair-display': ('5.3.1', 'sha512-PiMKXAJBm2zIICOFnOMVF/RR4i3ebwyrS/YSMq6w1qLEkQchKAJjHuDG73ikB0VPQ5yZk/h2K6tUxX+oFrubiQ=='),
    '@fontsource/poppins': ('5.3.1', 'sha512-sH7ktN6Hs8VatX6SgvQCVDXk3HonZZNMPhjJT3PaY/4qhzDWKDcqydQG/550sqbjiSLrEqHTsr0EnAT+zcgq/A=='),
    '@fontsource/press-start-2p': ('5.3.1', 'sha512-dyMnUtvCuQsIDrPk77UkTeqzw2YO+7wsmOJcxaGlf3s1WQ6WDXqVO3SBpkBfZZLvUtegLAKkbRoMyUZK7g+OSA=='),
    '@fontsource/proza-libre': ('5.3.1', 'sha512-fj9dTGJq32QCazChpEVULkNXJtC65Jd/g/Jv9N3/U1wMhOJmE38zAR4C9GwAvlmI3ln84jlbkKlOnCB5tj3Vpw=='),
    '@fontsource/public-sans': ('5.3.1', 'sha512-6aLgm0nsA6Te51Ej7WEa0GSKavf2o60g6pL+xCgywbbIu8uGCkCfC2VKeekFcBJQ8EWl2KGYdciQmYzKAHiJ7Q=='),
    '@fontsource/radio-canada-big': ('5.3.1', 'sha512-U/eFR1bvjbUqLeIOHc42BXrV0gP/+yiF2jW5s0bNS51GUvgsTaNqcuSfjr2JurLAw4qScAvFSYPJcfQMzDH2Ow=='),
    '@fontsource/rajdhani': ('5.3.1', 'sha512-2rE8x/2ITnmSPlzmSC050mY7E3D/JYxKtNwKHj1BsMemLa7XpNnJEZz0Bf/KxYIIU2NOfuimKArutW3NePeHyw=='),
    '@fontsource/raleway': ('5.3.1', 'sha512-DD+vark8UwlwxrG0J5Ish9v+6JqCfE8WxqM1iVIWrsnV72Bes7TTDc4v/kavZU+KL4xEJnNmA4rVpfCisWSYbw=='),
    '@fontsource/reddit-mono': ('5.3.1', 'sha512-fI4bYRERaRv1iTkHr+qpu0ycYo3oUJuUscGiCe0BYCUwpXvMEbULsB0T/7vryEn1iB05MBgDWutB0A7eLNMTEg=='),
    '@fontsource/reddit-sans': ('5.3.1', 'sha512-vVkDGvjbdEFDudzDHIEKtsxNI4pUGcYwLu/puOqXbJVvLIbBxVXCyveCZbzewAgUZzKpK9+AZNsR4+b7O0sLEQ=='),
    '@fontsource/reenie-beanie': ('5.3.1', 'sha512-84s6kE0vZ99eyFG+iIRA9P4xedjXHvQvo1zmdpcFzGkz2Vy8Jt01lHraaeqH11Tu9sZc18CDRyVjEcq/QHuGZw=='),
    '@fontsource/rethink-sans': ('5.3.1', 'sha512-U3taSsNEKIDHySAw9xeUSJnBRCPRhEIh4isP5cEOdeuARqbKLeVpqdAQN1W1gJGxMkOdDdK7Nip+wl2HJVPBSA=='),
    '@fontsource/roboto-condensed': ('5.3.1', 'sha512-uWz54LSphXgRPyJ4o/bDA7QVnBdj3YH9K9urRfq8FZBVFncwjQ2FZPJINlRp9BQyjsWv+PGvasxR2a8gKjcrOA=='),
    '@fontsource/rock-salt': ('5.3.1', 'sha512-QF8IV8aC7pb9Osb75v7Yumhc9ol+CXnaQbOJ6rJ6k6Iq0yfpbdzRgUiaSjBK5cfjyR53UjWt4+KkHIE1n8TKyA=='),
    '@fontsource/rubik': ('5.3.1', 'sha512-QU6umDA1tqXYF9ryLhGa7VzA2BIV6fsALfEICmj4B89N+x4cT9utW07gm1JE0raPl3FqPfbnrXoLUGEKNaiksA=='),
    '@fontsource/rubik-mono-one': ('5.3.1', 'sha512-WZOBcqzddMRLHVBmXNI4+C/78445CsXRXmTy1MF+bK1nZMCxcRtxsCjGI4ECqY55mvVl52nPZGQ+IXazEMuTiQ=='),
    '@fontsource/rubik-spray-paint': ('5.3.1', 'sha512-QmhTfDDb/8CAnofIrsr6Mzeu8rnXdU9932tfb+vvCiE9XMapirOhHmMJlBSIZu5/ICVHrbHcUCeqGKQiS9WzxA=='),
    '@fontsource/russo-one': ('5.3.1', 'sha512-+KMKhGlKfnsNmiFoF8gldTDI4PznXH96uWWFwBQ3NeCQNefTkGzKd9OB9Q+Cy23fNaTx5qCJh0UkVv1cV32BIw=='),
    '@fontsource/saira-extra-condensed': ('5.3.1', 'sha512-nm7tB5yCpHmZWGFEUWURfbeF1uW/cG8pIthktA3qxAzvqOYbSRWP3c3y/A7WZH+PnPItcdUQPW3QlaGYcp/zCg=='),
    '@fontsource/saira-stencil-one': ('5.3.1', 'sha512-c+a5Adhm7nF53xCwBpSFqM29vZstgoWdQC8cK4m9g2ISXsZ0j4IWpyjRPa8e7QcwgNCktkCaHomijqbQ+J9+Cg=='),
    '@fontsource/schibsted-grotesk': ('5.3.1', 'sha512-YrQIiSMt6wiMdAnYQo/rQaYHH/M7iVbM/or4V52pIVX4Ee+0gEUCEQH0ypVcr6mbzeBa9cDVuXFu4N2vJwpfJw=='),
    '@fontsource/sedgwick-ave-display': ('5.3.1', 'sha512-Cyi8296hXJv2ACRtsruHPi1b30koveoea1b/0rmCs88ide7Vm7RT0vQgTNzVmJ1upRY4LLkydcsddlk2GMDMBw=='),
    '@fontsource/shippori-mincho': ('5.3.1', 'sha512-DaXHjE31B2TG8iuP7iW/RxwpzAa2pcPOQ6VHJDGkRIETO3gw5aLOHycL2Va1Kdft9t5TUyeBQqdrnjQK/57Ebw=='),
    '@fontsource/silkscreen': ('5.3.1', 'sha512-NsQhXTDd00V2kmK4QdQs5SQBg6zM2aUM67yp5V2fBAiE95yYO5yR7WMJj7rC/N5tyCesZdzJBzWvcQcgvxFGXw=='),
    '@fontsource/six-caps': ('5.3.1', 'sha512-VuWxx6nBbHEwMjSCYwkLfi5lQlmO8fM5In4IwCKCuatRgn+krbEVTFG3ZuN88OZokkxyvuh9XNFsJCgdvUCcTg=='),
    '@fontsource/sofia-sans': ('5.3.1', 'sha512-+AesNV5ZJZeBump3jSUf6wm7yqvnRBRM9w8pZde2lKQ7wZYr3GTyfyHsmowwVEdXTJztjje6e0xhRqiBjemmGQ=='),
    '@fontsource/sofia-sans-extra-condensed': ('5.3.1', 'sha512-qWvJPxdYLx4mo86DGDHqZjgHWt92alW3v200vuEs86sbgNqJy/F4LzjEc3HKvwyY/Wn8FgK/jIl5JQfWgRKmBA=='),
    '@fontsource/source-serif-4': ('5.3.2', 'sha512-HA1ODuOAOy/gNDqPIqzFA9R6d0zmqtpHVBnhZzDBfvWVodYSy57CD0V5hHdduZ+67YV6w10tZqJ2ngrUAwuWKQ=='),
    '@fontsource/space-grotesk': ('5.3.1', 'sha512-z5zh+8Ik923J2wJy51NxiDVcGEV5PAkYCXKJ4PMle6m6A6p4nIYKdTcN+MWxxRvsQG25/8Cg3FzY7gn0V9Xsnw=='),
    '@fontsource/space-mono': ('5.3.1', 'sha512-9GvOsaKXmry6gyltiNRn9fziPrYSHnAL6icqdl5KSujwjFFLaaaBjjSpZHg93LLYeoO9CQTTGpq+BH/bTmifDw=='),
    '@fontsource/special-elite': ('5.3.1', 'sha512-FhXVJhNc+h6NCekbrLItM74x7maX1qg0PxCYVjJ9E20a5O6qqXJcH9BMvzoZlt3Cha9+y0Yio7rTsGerK5eTQA=='),
    '@fontsource/squada-one': ('5.3.1', 'sha512-+JzFnmnK5Y+X9g+Y2BHvnOVUM6FhNG33z3bKE5C39bNW1T/qsKPRAOvK2kTbcslNvIO3QB7niH8+gtS15kCJTA=='),
    '@fontsource/staatliches': ('5.3.1', 'sha512-JzIObvtqjfNcdZYtCnkaGImJDo8m70ktstJPF7fdO7rxzSzKWHDf/TVhSC6+/zuLWtGW9Ebf2Vk5lk+DFzAlAw=='),
    '@fontsource/stardos-stencil': ('5.3.1', 'sha512-CO9cIPf6qIjdbKUITkz6bL6X4DHNrsldv2a5dy2KWiTEmqoUcQvlsLSlNWx20OIUqLm+bEDrgMrH3FWyZoIrYQ=='),
    '@fontsource/syncopate': ('5.3.1', 'sha512-EtbwmpQIyTfs8nxrUzU1QGdpooQGJQbmGjPAa6b8XA++L8nn8LjPlhTi44GirwyrJNIc9V03mNt2f8XPKVT8eA=='),
    '@fontsource/syne': ('5.3.1', 'sha512-cPhbHJ+/iyB5mf/gpiQmliBY9o+PuIfIhEo3nmTdI7Xjb54Uh+zgK4eIuRIQkWGRtAYE9QprCCAUx0WBwytd3Q=='),
    '@fontsource/taviraj': ('5.3.1', 'sha512-3PMnVAQ9pG7IVHHF8AoGAaEOSv4/NdFBJrX6RJxvorTaaPihoRBH99PlrealXPy7NNMAg3+Puw0B+hNBeoAfXQ=='),
    '@fontsource/teko': ('5.3.1', 'sha512-H0jKc2C1+CqexNjFtA20oKu/5Oqm3i7SvGYYqOWEFTA4KOfHkPdfn3VAU3u6XQaMGI11W1jP2gVTJebGnBvu1Q=='),
    '@fontsource/tektur': ('5.3.1', 'sha512-8WGA2CDDEI1Xd2GUiaKjWQYDdop5xh7borhv2ZPzmk0NFkVuViuSOv7KXD8hmuZ2g0n9ofeW4EmHIVX65k+27A=='),
    '@fontsource/tenor-sans': ('5.3.1', 'sha512-hWRAlW1ewCDfaX6RirxdLUyj9INV6MmhXUhcRC9zdnCzWLnrTI63kqZhRdBbNaWFjkRpJ34+5QGhzylQ2lUK5w=='),
    '@fontsource/tinos': ('5.3.1', 'sha512-bXnM8Sg4+g2ooAqgxq4MJOypjiYuI0vxNUFdw1pMXHDrAynqwDi+oaRRGDMbe0FidsGO51dg65LqhLXsNngdAA=='),
    '@fontsource/tiny5': ('5.3.2', 'sha512-akrPmsSpBjetNu3RWP8px3c03xYgyHraJiDibDh72e/NCEATYOIhQNjUWPkISHUJcngRIgK/LwfZGqxersq1zw=='),
    '@fontsource/trirong': ('5.3.1', 'sha512-hGMzk5GSkwysEtH7y77TFfBZrAwB8CGGSbBnUMGesWboM10X/NfViVhbkasDTNJzVpfad0XdlxZS/kSo8VisFA=='),
    '@fontsource/ultra': ('5.3.1', 'sha512-3kX6de4HbhUWfarqpDw4tIGE+2R/iS8l+Pni4YfRt1ZpZewV70OIJosflK2QgnlLXxA6dlZGIvq17IGB6PI65Q=='),
    '@fontsource/unbounded': ('5.3.1', 'sha512-X1xvgcIEPHZ3CdsDlp/s7F8LNNg6IzuIuGKqd8QU6MHcrD9J2+AL3kcb/KO8M+4mS4aS9fEnKrEGWDt4sSK0Ew=='),
    '@fontsource/unica-one': ('5.3.1', 'sha512-Lzp16UhbKuoCDOEVnAK/ijgvEoLZ0d1yp9s0IM2F8P9PtqYT6SDBAenwrJvUHsfOgCMuiiRLVZvwM2mAqctu/A=='),
    '@fontsource/vt323': ('5.3.1', 'sha512-UM/neITYKqD6cuuc12as+f0EMMWmBSGkMJJKkqvdknrV/GMccu7fgb/2oxKJbK5N/HV9Euln7FM1X65dPeAH0Q=='),
    '@fontsource/work-sans': ('5.3.1', 'sha512-2bYoPZx4c6sN6gX3BpvUB/Qf0RCiI0doaTAFgrrifIww1p+mt3rV6HcKG3YF9DN79+BmxDDZ3I9brPfsridelg=='),
    '@fontsource/young-serif': ('5.3.1', 'sha512-Iw7FslB3GCn4MhW0+TeJR+MlI00xdo7lBE4lv9zhya+n7FHlSXNGyQ1R/fSflA2SgJt1q7tJbxqlL3R/lkrxwA=='),
}


if __name__ == '__main__':
    sys.exit('run tools/fetch_fonts.py --from npm')
