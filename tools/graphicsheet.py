"""Row R22: a contact sheet per constructed graphic, and the 1080 draw time of every library graphic.

    npm run build && python3 tools/graphicsheet.py [--sheets] [--time]

`npm run sheet` calls sheets() for `shots/graphics-<id>.jpg`: twelve cells, each the graphic alone on a palette's
ground at 3:4, across its parameter extremes (cell i: parameter i mod n at its low end for the first pass and its high
end for the second, the rest drawn from a seeded stream, so each cell is one extreme in a different setting; the label
names the extreme and the key settings). times() draws each graphic over a 1080 x 1920 box (the whole 9:16 canvas)
with each parameter at each end in turn, the others at their defaults, and reports the slowest: the graphic's
densest setting, found by measuring rather than by guessing. Every graphic of the library but `shape` is timed (it
draws only with the choices its style's layout makes for it, so it is left out and the run says so), so the new ten
compare with the older graphics as this build draws them, on the same machine and run. That is the bar: the R9 build
itself cannot be timed from this clone (its history is squashed; review R22 E1).

    python3 tools/graphicsheet.py --time --runs 5   # five timing runs in one page: each graphic's median and range
"""
import base64, io, os, random, sys
from PIL import Image
from common import ROOT, browser, open_app, served
from sheet_lib import strip

CONSTRUCTED = ['gradgrid', 'shade', 'arcs', 'rays', 'quarter', 'tri', 'steps', 'squares', 'moire', 'overprint']
# Swiss Paper, Cobalt and Night (light and dark), Brutalist-like black on white and a yellow ground: ground, ink, accent
PALETTES = [
    {'ground': '#F2EFE8', 'ink': '#161616', 'accent': '#E4002B'},
    {'ground': '#0D1838', 'ink': '#F2EFE8', 'accent': '#4C78FF'},
    {'ground': '#F2EFE8', 'ink': '#161616', 'accent': '#1B3FAB'},
    {'ground': '#111113', 'ink': '#EDEAE3', 'accent': '#FF5A36'},
    {'ground': '#FFFFFF', 'ink': '#000000', 'accent': '#000000'},
    {'ground': '#F6C700', 'ink': '#141414', 'accent': '#E4002B'},
]
NAMES = {'shade': {'render': ['steps', 'halftone', 'screen', 'dither', 'blend (Now, R25: not drawn by any style yet)'], 'shape': ['disc', 'ring', 'half', 'square', 'band', 'triangle', 'pill']},
         'gradgrid': {'prim': ['disc', 'ring', 'square', 'triangle', 'cross', 'half', 'bar'], 'grade': ['axis', 'corner', 'out', 'in', 'wave'], 'what': ['size', 'weight', 'tint']},
         'tri': {'form': ['wedge', 'row', 'chevrons', 'tess']}, 'steps': {'form': ['stairs', 'ramp', 'skyline']},
         'quarter': {'rule': ['ordered', 'mirrored', 'row', 'seed']}, 'moire': {'kind': ['lines', 'rings']},
         'overprint': {'shape': ['discs', 'squares', 'bands']}}
SERIES = ['arith', 'double', 'fib', 'root2']
MODULES = [11.25, 15, 22.5, 30, 45]


def fmt(name, k, v):
    if k in NAMES.get(name, {}):
        return f'{k} {NAMES[name][k][int(round(v))]}'
    if k == 'series':
        return f'series {SERIES[int(round(v))]}'
    if k == 'module':
        return f'module {MODULES[int(round(v))]}'
    return f'{k} {v:g}' if isinstance(v, int) or float(v).is_integer() else f'{k} {v:.3g}'


def cells(name, ranges):
    keys = list(ranges)
    rnd = random.Random(sum(map(ord, name)))
    out = []
    for i in range(12):
        k = keys[(i // 2) % len(keys)] if len(keys) >= 6 else keys[i % len(keys)]
        end = 'min' if i % 2 == 0 else 'max'
        p = {}
        for kk, R in ranges.items():
            u = rnd.random()
            v = R['min'] + (R['max'] - R['min']) * u
            p[kk] = round(v) if R.get('int') else v
        p[k] = ranges[k][end]
        # the sheet shows what the styles draw: shade's blend only in the cell that takes render to its end
        if name == 'shade' and k != 'render' and p['render'] == 4:
            p['render'] = 2
        main = [kk for kk in ('form', 'shape', 'render', 'prim', 'what', 'kind', 'count', 'cols') if kk in p and kk != k][:2]
        label = f'{fmt(name, k, p[k])} ({end}); ' + ', '.join(fmt(name, kk, p[kk]) for kk in main)
        out.append((p, label))
    return out


def sheets(pg, out_dir):
    for name in CONSTRUCTED:
        ranges = pg.evaluate('(n) => window.__rstr.graphic.params(n)', name)
        row = []
        for i, (p, label) in enumerate(cells(name, ranges)):
            url = pg.evaluate('([n, p, P]) => window.__rstr.graphic.image(n, p, P)', [name, p, PALETTES[i % len(PALETTES)]])
            row.append((Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGB'), label))
        strip([row[:6], row[6:]], h=460).save(os.path.join(out_dir, f'graphics-{name}.jpg'), quality=85)
        print('wrote', f'shots/graphics-{name}.jpg')


# what the other styles' graphics read from their part, not from a ranged parameter (the sun's place, the horizon)
EXTRA = {'sun': {'x': 540, 'y': 900, 'r': 420}, 'stars': {'hz': 1500}}
# drawn only with its layout's choices (Postmodern's shape), so not timed alone (review R22 M3)
SKIP = {'shape': "draws only with its layout's choices of a shape"}
# the densest settings of the ten, by hand, timed as well as each parameter's ends
DENSE = {'moire': {'kind': 1, 'pitch': 0.004, 'weight': 0.7}, 'gradgrid': {'cols': 40, 'prim': 3, 'what': 1, 'hi': 1.6, 'vanish': 0},
         'shade': {'render': 3, 'screen': 0, 'size': 1, 'shape': 4}, 'rays': {'count': 64, 'kind': 1}, 'tri': {'form': 3, 'count': 80},
         'quarter': {'cols': 12, 'roles': 3, 'tiles': 1}, 'arcs': {'count': 16, 'length': 1}, 'squares': {'count': 14},
         'steps': {'count': 24}, 'overprint': {'count': 3, 'shape': 2, 'overlap': 0.9},
         # the bar of E1 at its worst (review R22 M3): every parameter at its costly end
         'copier': {'grain': 1.6, 'streaks': 0.08, 'edges': 1, 'contrast': 1.3}}


def times(pg):
    rows = []
    for name in pg.evaluate('() => window.__rstr.graphic.names()'):
        if name in SKIP:
            print(f'time {name}: left out ({SKIP[name]})')
            continue
        ranges = pg.evaluate('(n) => window.__rstr.graphic.params(n)', name)
        worst, at = 0.0, 'defaults'
        cases = [('defaults', {})] + [(fmt(name, k, R[end]), {k: R[end]}) for k, R in ranges.items() for end in ('min', 'max')]
        if name == 'moire':
            cases.append(('dense: kind lines, pitch 0.004, weight 0.7', {'kind': 0, 'pitch': 0.004, 'weight': 0.7}))
        if name in DENSE:
            cases.append(('dense: ' + ', '.join(fmt(name, k, v) for k, v in DENSE[name].items()), DENSE[name]))
        for label, p in cases:
                p = {**EXTRA.get(name, {}), **p}
                try:
                    ms = pg.evaluate('([n, p, P]) => window.__rstr.graphic.time(n, p, P, 5)', [name, p, PALETTES[0]])
                except Exception as e:  # a graphic that needs its style's own colours or params
                    print(f'time {name} {p}: error {str(e).splitlines()[0][:120]}')
                    continue
                if ms > worst:
                    worst, at = ms, label
        rows.append((name, worst, at))
    return rows


if __name__ == '__main__':
    out = os.path.join(ROOT, 'shots')
    os.makedirs(out, exist_ok=True)
    want_sheets, want_time = '--sheets' in sys.argv, '--time' in sys.argv or len(sys.argv) == 1
    with served() as url, browser() as b:
        pg, errors = open_app(b, url)
        if want_sheets:
            sheets(pg, out)
        if want_time:
            runs = int(sys.argv[sys.argv.index('--runs') + 1]) if '--runs' in sys.argv else 1
            all_runs = []
            for k in range(runs):
                rows = times(pg)
                all_runs.append(rows)
                print(f'run {k + 1} of {runs}')
                for name, ms, at in sorted(rows, key=lambda r: -r[1]):
                    print(f'time {name:12s} {ms:8.1f} ms  ({at}){"  NEW R22" if name in CONSTRUCTED else ""}')
                old = max((r for r in rows if r[0] not in CONSTRUCTED), key=lambda r: r[1])
                new = max((r for r in rows if r[0] in CONSTRUCTED), key=lambda r: r[1])
                print(f'slowest older graphic: {old[0]} {old[1]:.1f} ms; slowest R22 graphic: {new[0]} {new[1]:.1f} ms; '
                      + ('OVER' if new[1] > old[1] else 'under'))
            if runs > 1:
                names = [r[0] for r in all_runs[0]]
                print(f'over {runs} runs (each run a median of 5 draws at the slowest setting): median [min, max] ms')
                stat = []
                for name in names:
                    xs = sorted(dict((r[0], r[1]) for r in rows)[name] for rows in all_runs)
                    stat.append((name, xs[len(xs) // 2], xs[0], xs[-1]))
                for name, med, lo, hi in sorted(stat, key=lambda r: -r[1]):
                    print(f'runs {name:12s} {med:8.1f} [{lo:.1f}, {hi:.1f}]{"  NEW R22" if name in CONSTRUCTED else ""}')
                over = sum(1 for rows in all_runs
                           if max(r[1] for r in rows if r[0] in CONSTRUCTED) > max(r[1] for r in rows if r[0] not in CONSTRUCTED))
                print(f'runs where the slowest R22 graphic was over the slowest older one: {over} of {runs}')
        if errors:
            print('page errors:', errors)
            sys.exit(1)
