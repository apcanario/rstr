"""R29 Done-when: every Kept fixture draws the same pixels as before the row (spec 9.3, 5.1).

The Kept fixture is tests/fixtures/v1-kept.json (672 saved designs, every style, format and mode). Each is drawn at
its full size in headless Chrome with the real fonts and its pixels hashed (`window.__rstr.pixels`).
tests/fixtures/kept-pixels.json holds the hashes recorded from the build before R29 (commit 3c41712); smoke's `kept`
part draws them again and fails on any that differ. R20 (18 Dec 2026) holds an outlined Brutalist line's stroke to 0.08
of its height in its thicker way too (Retouch (from R26) item 4): the 26 Kept designs and the 28 Brutalist own-palette
picks that draw an outlined line or repeat were recorded again on the R20 build; with that limit lifted, all 672 and
all 88 draw the hashes recorded before R29 (checked on 18 Dec 2026), and so do the 24 Brutalist Glitch cases of
finish-r7.json's `glitchBrutalR26`, also recorded again then.

  python3 tools/keptpixels.py --write PATH [--dist DIR]   record the hashes of the build in DIR (default dist/)
  python3 tools/keptpixels.py [--dist DIR]                compare with tests/fixtures/kept-pixels.json

Review R29 M2: none of the 672 has a hand-picked palette, the case `choosePalette` changed for. own-palette-pixels.json
holds every own palette of each style picked by hand on one Kept design of that style (its first 3:4 one), light and
dark (88 designs), hashed on the same build before R29; smoke's `library` part compares them as it does the 672.

The hashes hold for one way of drawing (tools/common.py, BROWSER_ARGS). RENDERER is the hash of a small fixed canvas
that no code of the app touches: when a browser draws it otherwise, the check fails and says so first, so that a new
browser is not taken for a change of the app. docs/RUN.md, section 1, says what to do then.

  python3 tools/keptpixels.py --write-own PATH [--dist DIR]   record the own-palette picks of the build in DIR
"""
import argparse, json, os, sys, time
from common import ROOT, browser, few_step, open_app, served
import fontcheck

FIXTURE = os.path.join(ROOT, 'tests', 'fixtures', 'v1-kept.json')
HASHES = os.path.join(ROOT, 'tests', 'fixtures', 'kept-pixels.json')
OWN = os.path.join(ROOT, 'tests', 'fixtures', 'own-palette-pixels.json')


# shapes, a gradient, a blur and a word in a bundled core font, drawn by the page's own canvas
RENDERER = 'bc08673f'
PROBE = '''async () => { await document.fonts.load('700 48px "Inter Tight"');
  const c = new OffscreenCanvas(400, 200), x = c.getContext('2d', {willReadFrequently: true});
  const g = x.createLinearGradient(0, 0, 200, 170); g.addColorStop(0, '#123456'); g.addColorStop(1, '#fedcba');
  x.fillStyle = g; x.fillRect(0, 0, 200, 200); x.fillStyle = '#c33'; x.fillRect(210.5, 10.25, 90, 70);
  x.beginPath(); x.arc(330.3, 128.7, 60, 0, 7); x.fill(); x.filter = 'blur(3px)'; x.fillRect(220, 110, 50, 50); x.filter = 'none';
  x.fillStyle = '#000'; x.font = '700 48px "Inter Tight"'; x.fillText('Signal', 10.3, 90.4); x.rotate(0.1); x.fillText('noise', 30.7, 150.2);
  const d = x.getImageData(0, 0, 400, 200).data; let h = 2166136261;
  for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16); }'''


def renderer(pg, fail):
    """Does this browser draw as the one that recorded the hashes? If not, a failure of its own, never a pass."""
    got = pg.evaluate(PROBE)
    if got != RENDERER:
        fail(f'kept pixels: this browser ({pg.context.browser.version}) draws a fixed test canvas otherwise than the one that recorded '
             f'the hashes ({RENDERER} -> {got}), so the hashes below prove nothing about the app. docs/RUN.md, section 1: "When the browser moves"')
    return got


def own_specs(pg):
    """Every own palette of each style, picked by hand on the style's first 3:4 Kept design, light and dark."""
    kept = [f['spec'] for f in json.load(open(FIXTURE))]
    out = []
    for style in ['swiss', 'brutal', 'pomo', 'vapor']:
        base = next(s for s in kept if s['style'] == style and s['format'] == '3:4')
        for pid in pg.evaluate('(st) => window.__rstr.palettes(st)', style):
            for mode in ['light', 'dark']:
                out.append({**base, 'mode': mode, 'pick': {**base['pick'], 'palette': pid}})
    return out


def compare_own(pg, fail):
    """Smoke: the own-palette picks against their recorded hashes (review R29 M2)."""
    t0 = time.time()
    rec = json.load(open(OWN))
    got = [(i, pg.evaluate('(s) => window.__rstr.pixels(s)', s)) for i, s in few_step(list(enumerate(rec['specs'])), 7)]
    off = [i for i, h in got if h != rec['hashes'][i]]
    for i in off[:10]:
        fail(f'own palette pixels: {rec["specs"][i]["style"]} {rec["specs"][i]["pick"]["palette"]} {rec["specs"][i]["mode"]} draws other pixels than before R29', rec['specs'][i])
    print(f'own palette pixels: {len(got) - len(off)} of {len(got)} hand-picked own palettes draw the same pixels as before R29 ({time.time() - t0:.0f} s)')
    return off


def hashes(pg, step=False):
    """(design number, its hash) for every Kept design; with `step`, every 13th in the row gate."""
    specs = list(enumerate(f['spec'] for f in json.load(open(FIXTURE))))
    return [(i, pg.evaluate('(s) => window.__rstr.pixels(s)', s)) for i, s in (few_step(specs, 13) if step else specs)]


def compare(pg, fail):
    """Smoke: the fixture's designs against the recorded hashes; one fail line per design that differs."""
    t0 = time.time()
    renderer(pg, fail)
    want = json.load(open(HASHES))['hashes']
    got = dict(hashes(pg, step=True))
    held = len(json.load(open(FIXTURE)))
    if len(want) != held:
        fail(f'kept pixels: {held} designs in the fixture, {len(want)} recorded')
    off = [i for i, h in got.items() if h != want[i]]
    for i in off[:10]:
        fail(f'kept pixels: design {i} of the Kept fixture draws other pixels than before R29 ({want[i]} -> {got[i]})')
    print(f'kept pixels: {len(got) - len(off)} of {len(got)} Kept fixture designs draw the same pixels as before R29 ({time.time() - t0:.0f} s)')
    return off


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dist', help='the folder of a build; default dist/')
    ap.add_argument('--write')
    ap.add_argument('--write-own')
    a = ap.parse_args()
    fails = []
    with served(a.dist) as url, browser() as b:
        pg, errors = open_app(b, url)
        if not fontcheck.preload(pg, fails.append):
            sys.exit('no font bundle: ' + '; '.join(fails))
        if a.write_own:
            specs = own_specs(pg)
            json.dump({'from': 'build of commit 3c41712 (before R29), real fonts, window.__rstr.pixels', 'specs': specs, 'hashes': [pg.evaluate('(s) => window.__rstr.pixels(s)', s) for s in specs]}, open(a.write_own, 'w'), indent=0)
            print('wrote', a.write_own, len(specs))
        elif a.write:
            json.dump({'from': 'build of commit 3c41712 (before R29), real fonts, window.__rstr.pixels', 'hashes': [h for _, h in hashes(pg)]}, open(a.write, 'w'), indent=0)
            print('wrote', a.write)
        else:
            compare(pg, fails.append)
            compare_own(pg, lambda m, s=None: fails.append(m))
        fails += errors
    for f in fails:
        print('FAIL', f)
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
