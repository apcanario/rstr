"""The tuning pass of row R5: python3 tools/tune.py [style] [n]. Builds nothing: run `vite build` first (npm run
sheet or smoke does). Shuffles n designs of a style across the three formats with the real fonts, prints the ones
the rules of proof.clumsyOf flag, each with its spec, and writes shots/tune-<style>.jpg of the first 24 flagged.
The rules only find candidates; whether a design is clumsy is for a person to say (spec 9.5)."""
import json, os, sys
from common import ROOT, browser, open_app, served
from sheet_lib import img, strip

style = sys.argv[1] if len(sys.argv) > 1 else 'swiss'
n = int(sys.argv[2]) if len(sys.argv) > 2 else 300
with served() as url, browser() as b:
    pg, errors = open_app(b, url)
    r = pg.evaluate('([s, n]) => window.__rstr.proof.tune(s, n)', [style, n])
    print(f'tune {style}: {r["count"]} designs, {len(r["flagged"])} flagged; by rule {json.dumps(r["byRule"])}')
    # every graphic and layout drawn: designs, and how many of them flagged (R24: the R23 topography graphics counted)
    for k in ['byGraphic', 'byFrame']:
        print(f'  {k}: ' + ', '.join(f'{g} {v["flagged"]}/{v["designs"]}' for g, v in sorted(r[k].items())))
    # R38: Tiles counted (spec 8.12): the modules of each kind drawn, tiles per design, text set at the least size, flags
    if r.get('tiles'):
        t = r['tiles']
        print(f'  tiles: modules {json.dumps(t["modules"], sort_keys=True)}; {t["perDesign"][0]} to {t["perDesign"][1]} tiles a design; {t["atMin"]} text items at 24 px; {t["flagged"]} layers flagged')
    # R33: Bauhaus counted (spec 8.13): designs per dialect, bars, turned items, the least bare ground of a Neue design
    if r.get('bauhaus'):
        t = r['bauhaus']
        print(f'  bauhaus: dialects {json.dumps(t["dialects"], sort_keys=True)}; {t["bars"]} bars; {t["turned"]} items turned, {t["turnedTitles"]} titles turned (column); least Neue bare ground {100 * t["neueBare"]:.0f}%')
    # R36: Art Deco counted (spec 8.16): designs per frame, the least title
    if r.get('frames'):
        t = r['frames']
        print(f'  artdeco: frames {json.dumps(t["by"], sort_keys=True)}; title lines at the least {t["least"]:.0f} px')
    # R37: Punk counted (spec 8.17): designs per lettering, those tilted, the least letter, the cuttings
    if r.get('punk'):
        t = r['punk']
        print(f'  punk: letterings {json.dumps(t["letterings"], sort_keys=True)}; {t["tilted"]} tilted; letters at the least {t["least"]:.0f} px; {t["scraps"]} cuttings')
    # R35: Constructivist counted (spec 8.15): designs per angle, title rows and their least size, captions up an edge
    if r.get('angles'):
        t = r['angles']
        print(f'  constructivist: angles {json.dumps(t["by"], sort_keys=True)}; {t["rows"]} title rows, the least {t["least"]:.0f} px; {t["up"]} captions up the edge')
    for f in r['flagged']:
        print(f'  {f["spec"]["format"]:4} {f["spec"]["mode"]:5} {f["frame"]:13} {f["transform"]:7} {"+".join(f["graphics"][:3]):24} {f["palette"]:8} {"; ".join(f["why"])}')
        print('    spec:', json.dumps({'format': f['spec']['format'], 'mode': f['spec']['mode'], 'seeds': f['spec']['seeds']}))
    cells = [(img(pg, f['spec']), f'{f["frame"]} {f["transform"]} {"; ".join(f["why"])}') for f in r['flagged'][:24]]
    if cells:
        os.makedirs(os.path.join(ROOT, 'shots'), exist_ok=True)
        strip([cells[i:i + 8] for i in range(0, len(cells), 8)], h=420).save(os.path.join(ROOT, 'shots', f'tune-{style}.jpg'), quality=85)
        print(f'wrote shots/tune-{style}.jpg')
    if errors:
        print('page errors:', errors)
        sys.exit(1)
