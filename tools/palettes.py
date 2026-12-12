"""The palette library's import (spec 5.1, row R29).

Packs three npm packages with `npm pack` into a cache folder (nothing is installed, package.json is never touched),
reads their colour data straight out of the tarballs (no package code is run) and writes, for each shelf,
src/data/palettes/library/<shelf>.ts:

  wada.ts        Sanzo Wada, A Dictionary of Colour Combinations: dictionary-of-colour-combinations 1.0.2
  riso.ts        24 sets of risograph inks written by hand below, the ink values from riso-colors 1.0.1
  chromotome.ts  Kjetil Golid's chromotome 1.21.4

and the three licences into public/LICENSES.txt (between the PALETTE LICENCES markers, so a second run replaces them).

Roles by tool (5.1): every colour of a palette is tried as `ground`; `ink` is the colour with the highest contrast
against it (WCAG 2, as src/engine/colour.ts); `accent` the most chromatic colour left (OKLCH chroma), or the ink again
where the palette has two colours. The light form takes the lightest ground whose ink reaches 4.5:1, the dark form the
darkest. A palette with no passing ground is dropped. The completion of accent2, accent3 and gradient is not done here:
it is one rule in src/data/palettes/library/complete.ts, the same for every style. Tags are computed there too.

Usage: python3 tools/palettes.py [--cache DIR]   (prints kept and dropped per shelf, then the count per tag)
"""
import argparse, io, json, math, os, re, subprocess, sys, tarfile, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'src', 'data', 'palettes', 'library')
LICENCES = os.path.join(ROOT, 'public', 'LICENSES.txt')
PACKAGES = {'wada': ('dictionary-of-colour-combinations', '1.0.2'), 'riso': ('riso-colors', '1.0.1'), 'chromotome': ('chromotome', '1.21.4')}
# 5.1: a riso palette is paper and one to three inks; the paper is the Swiss House paper
RISO_PAPER = '#F2EFE8'
# 5.1: 24 sets written by hand from the 78 inks, at least 8 holding a fluorescent ink. Each set has one ink dark
# enough to read on the paper (4.5:1), so the light form can set text; names are the source's ink names.
RISO_SETS = [
    ['Black'],
    ['Black', 'Fluorescent Pink'],
    ['Black', 'Fluorescent Yellow'],
    ['Black', 'Fluorescent Orange', 'Fluorescent Pink'],
    ['Medium Blue', 'Fluorescent Pink'],
    ['RisoFederal Blue', 'Fluorescent Orange'],
    ['Midnight', 'Fluorescent Green'],
    ['Indigo', 'Fluorescent Red'],
    ['Burgundy', 'Fluorescent Yellow'],
    ['Lake', 'Fluorescent Pink', 'Fluorescent Yellow'],
    ['Black', 'Red'],
    ['Black', 'Bright Red', 'Yellow'],
    ['Black', 'Blue', 'Yellow'],
    ['Medium Blue', 'Yellow'],
    ['RisoFederal Blue', 'Bright Red'],
    ['Hunter Green', 'Orange'],
    ['Burgundy', 'Aqua'],
    ['Indigo', 'Sunflower'],
    ['Lake', 'Bubble Gum'],
    ['Steel', 'Apricot'],
    ['Midnight', 'Mint', 'Bright Red'],
    ['Grape', 'Melon'],
    ['Spruce', 'Light Lime'],
    ['Brown', 'Sky Blue', 'Yellow'],
]


# ---------------------------------------------------------------------------------------------------------------
# colour maths: WCAG 2 contrast as src/engine/colour.ts; OKLab / OKLCH (Bjorn Ottosson, 2020) as library/complete.ts

def rgb(h):
    h = h.strip().lstrip('#')
    if len(h) == 3:
        h = ''.join(c + c for c in h)
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def chan(c):
    s = c / 255
    return s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4


def luminance(h):
    r, g, b = rgb(h)
    return 0.2126 * chan(r) + 0.7152 * chan(g) + 0.0722 * chan(b)


def contrast(a, b):
    la, lb = luminance(a), luminance(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def lin(c):
    s = c / 255
    return s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4


def oklch(h):
    r, g, b = (lin(v) for v in rgb(h))
    l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l, m, s = (math.copysign(abs(v) ** (1 / 3), v) for v in (l, m, s))
    L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s
    A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s
    B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    return L, math.hypot(A, B), (math.degrees(math.atan2(B, A)) + 360) % 360


def chroma(h):
    return round(oklch(h)[1], 6)


def roles(colours):
    """The light and dark role assignments of 5.1, or None where no ground passes."""
    passing = []
    for g in colours:
        rest = [c for c in colours if c != g]
        if not rest:
            continue
        # the highest contrast; ties go to the colour listed first
        ink = max(rest, key=lambda c: (round(contrast(c, g), 6), -rest.index(c)))
        if contrast(ink, g) < 4.5:
            continue
        left = [c for c in rest if c != ink]
        accent = max(left, key=lambda c: (chroma(c), -left.index(c))) if left else ink
        passing.append({'ground': g, 'ink': ink, 'accent': accent})
    if not passing:
        return None
    by = sorted(passing, key=lambda r: (luminance(r['ground']), -colours.index(r['ground'])))
    return {'light': by[-1], 'dark': by[0]}


def norm(h):
    """#RRGGBB in upper case; a three-digit colour (chromotome writes #fff, #000, #111) written out in six."""
    h = h.strip().lstrip('#').upper()
    return '#' + (''.join(c + c for c in h) if len(h) == 3 else h)


def uniq(xs):
    out = []
    for x in xs:
        if x not in out:
            out.append(x)
    return out


# ---------------------------------------------------------------------------------------------------------------
# the packages

def pack(name, version, cache):
    want = os.path.join(cache, f'{name}-{version}.tgz')
    if not os.path.exists(want):
        r = subprocess.run(['npm', 'pack', f'{name}@{version}', '--pack-destination', cache, '--silent'], capture_output=True, text=True, cwd=cache)
        if r.returncode or not os.path.exists(want):
            sys.exit(f'npm pack {name}@{version} failed: {r.stderr.strip()[:300]}')
    tf = tarfile.open(want, 'r:gz')
    files = {m.name: m for m in tf.getmembers() if m.isfile()}
    get = lambda n: tf.extractfile(files[n]).read().decode('utf8') if n in files else None  # noqa: E731
    pj = json.loads(get('package/package.json'))
    if pj.get('version') != version:
        sys.exit(f'{name}: packed version {pj.get("version")}, wanted {version}')
    return get, pj


def licence_of(get):
    for n in ('package/LICENSE.md', 'package/LICENSE', 'package/license', 'package/LICENSE.txt'):
        t = get(n)
        if t:
            return t.strip()
    return None


def wada(get):
    data = json.loads(get('package/colors.json'))
    combos = {}
    for c in data:
        for k in c['combinations']:
            combos.setdefault(k, []).append((norm(c['hex']), c['name']))
    out = []
    for k in sorted(combos):
        cs = combos[k]
        out.append({'id': f'wada-{k}', 'name': f'Wada {k}', 'colours': uniq([h for h, _ in cs]), 'names': [n for _, n in cs],
                    'source': f'Sanzo Wada, A Dictionary of Colour Combinations, no. {k}: ' + ', '.join(n for _, n in cs)})
    return out, len(data)


def riso(get):
    inks = {x['name']: norm(x['hex']) for x in json.loads(get('package/riso-colors.json'))}
    out = []
    for s in RISO_SETS:
        missing = [n for n in s if n not in inks]
        if missing:
            sys.exit(f'riso: no ink named {missing} in riso-colors')
        slug = '-'.join(re.sub(r'[^a-z0-9]+', '', n.lower()) for n in s)
        out.append({'id': f'riso-{slug}', 'name': ' + '.join(s), 'colours': uniq([RISO_PAPER] + [inks[n] for n in s]), 'inks': s,
                    'source': 'riso-colors 1.0.1 (stencil.wiki): ' + ', '.join(f'{n} {inks[n]}' for n in s) + f'; set by hand on paper {RISO_PAPER}'})
    return out, len(inks)


def chromotome(get):
    src = get('package/dist/index.cjs.js')
    blocks = {m.group(1): m.group(2) for m in re.finditer(r'\nvar (\w+) = \[(.*?)\n\];', src, re.S)}
    order = re.search(r'const pals = (\w+)\.concat\(([^)]*)\)', src, re.S)
    names = [order.group(1)] + [x.strip() for x in order.group(2).split(',') if x.strip()]
    out, seen, total = [], set(), 0
    for b in names:
        for obj in re.findall(r'\{(.*?)\}', blocks[b], re.S):
            total += 1
            name = re.search(r"name:\s*['\"]([^'\"]+)['\"]", obj).group(1)
            cols = re.search(r'colors:\s*\[(.*?)\]', obj, re.S).group(1)
            colours = [norm(h) for h in re.findall(r"['\"](#[0-9a-fA-F]{3,6})['\"]", cols)]
            # one palette spells it 'backgrund' (system.#04); read as the background it is
            bg = re.search(r"(?:background|backgrund):\s*['\"](#[0-9a-fA-F]{3,6})['\"]", obj)
            st = re.search(r"stroke:\s*['\"](#[0-9a-fA-F]{3,6})['\"]", obj)
            all_ = uniq(colours + ([norm(bg.group(1))] if bg else []) + ([norm(st.group(1))] if st else []))
            slug = re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
            pid = f'chromotome-{slug}'
            if pid in seen:
                pid += f'-{total}'
            seen.add(pid)
            out.append({'id': pid, 'name': name, 'colours': all_, 'source': f'chromotome 1.21.4 (Kjetil Golid): {name} ({b})'})
    return out, total


# ---------------------------------------------------------------------------------------------------------------

HEAD = {
    'wada': ('WADA', 'Sanzo Wada, A Dictionary of Colour Combinations (1933), as the npm package dictionary-of-colour-combinations 1.0.2 (dataset MIT, Matt DesLauriers).'),
    'riso': ('RISO', 'Risograph inks, as the npm package riso-colors 1.0.1 (list MIT, Matt DesLauriers; from stencil.wiki). 24 sets written by hand in tools/palettes.py.'),
    'chromotome': ('CHROMOTOME', "Kjetil Golid's chromotome 1.21.4 on npm (MIT). Each palette's colours, background and stroke."),
}


def ts(shelf, kept):
    const, about = HEAD[shelf]
    q = lambda s: json.dumps(s, ensure_ascii=False)  # noqa: E731
    lines = [f'/**', f' * {about}', ' * Written by tools/palettes.py (spec 5.1, row R29): roles by tool, light and dark forms as two role assignments.',
             ' * Do not edit by hand; run the tool again.', ' */',
             "import type { Imported } from './types';", '', f'export const {const}: Imported[] = [']
    for p in kept:
        f = lambda r: '{ ground: %s, ink: %s, accent: %s }' % (q(r['ground']), q(r['ink']), q(r['accent']))  # noqa: E731
        extra = f", inks: {q(p['inks'])}" if 'inks' in p else ''
        lines.append(f"  {{ id: {q(p['id'])}, name: {q(p['name'])}, shelf: {q(shelf)}, source: {q(p['source'])}, colours: {q(p['colours'])}{extra},")
        lines.append(f"    light: {f(p['light'])}, dark: {f(p['dark'])} }},")
    lines.append('];')
    return '\n'.join(lines) + '\n'


# review R29 M4: the Flat set (src/data/palettes/library/movement.ts) is written by hand from designmodo Flat UI Free, not
# imported here; its notice is kept in the same block so a run of this tool does not drop it
FLAT_UI = ('designmodo-flat-ui', '2.3.0', '''Flat UI Free (2013) by Designmodo, https://github.com/designmodo/Flat-UI
The Movement shelf's Flat set takes the colour values and names of less/variables.less of the npm package
designmodo-flat-ui 2.3.0, licensed under the MIT License and Creative Commons Attribution 3.0
(CC BY 3.0, https://creativecommons.org/licenses/by/3.0/). Attribution: Flat UI Free by Designmodo.''')


def write_licences(texts):
    start, end = '=== PALETTE LICENCES (tools/palettes.py) ===', '=== END PALETTE LICENCES ==='
    body = open(LICENCES, encoding='utf8').read()
    if start in body:
        body = body[:body.index(start)].rstrip('\n') + '\n' + body[body.index(end) + len(end):].lstrip('\n')
    block = [start, 'Palette data bundled with RSTR (spec 5.1). Only colour values and names are taken from these packages.', '']
    for name, ver, t in texts:
        block += ['=' * 64, f'{name} {ver}', '=' * 64, t, '']
    block.append(end)
    open(LICENCES, 'w', encoding='utf8').write(body.rstrip('\n') + '\n\n' + '\n'.join(block) + '\n')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', default=os.path.join(tempfile.gettempdir(), 'rstr-palettes'))
    a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    licences = []
    for shelf, read in (('wada', wada), ('riso', riso), ('chromotome', chromotome)):
        name, ver = PACKAGES[shelf]
        get, pj = pack(name, ver, a.cache)
        lic = licence_of(get)
        if not lic:
            sys.exit(f'{name}: no licence file in the package')
        licences.append((name, ver, lic))
        pals, in_source = read(get)
        kept, dropped = [], []
        for p in pals:
            r = roles(p['colours'])
            if r is None:
                dropped.append(p['id'])
                continue
            kept.append({**p, **r})
        same = sum(1 for p in kept if p['light']['ground'] == p['dark']['ground'])
        with open(os.path.join(OUT, f'{shelf}.ts'), 'w', encoding='utf8') as f:
            f.write(ts(shelf, kept))
        extra = f', {len(RISO_SETS)} sets written from them' if shelf == 'riso' else ''
        print(f'{shelf}: {name} {ver} ({pj.get("license")}): {in_source} in the source{extra}; imported {len(pals)}, kept {len(kept)}, dropped {len(dropped)}; one ground only (light = dark) {same}')
    write_licences(licences + [FLAT_UI])
    print(f'licences: {", ".join(n for n, _, _ in licences)} written to public/LICENSES.txt')
    # the tags are computed by the app's own rule (src/data/palettes/library/complete.ts), so the count is the app's
    r = subprocess.run(['node', os.path.join('tools', 'palette_counts.mjs')], cwd=ROOT, capture_output=True, text=True)
    sys.stdout.write(r.stdout)
    if r.returncode:
        sys.stderr.write(r.stderr)
        sys.exit(r.returncode)


if __name__ == '__main__':
    main()
