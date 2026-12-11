"""R29 Done-when: every Kept fixture draws the same pixels as before the row (spec 9.3, 5.1).

The Kept fixture is tests/fixtures/v1-kept.json (672 saved designs, every style, format and mode). Each is drawn at
its full size in headless Chrome with the real fonts and its pixels hashed (`window.__rstr.pixels`).
tests/fixtures/kept-pixels.json holds the hashes recorded from the build before R29 (commit 3c41712); smoke's `kept`
part draws them again and fails on any that differ.

  python3 tools/keptpixels.py --write PATH [--dist DIR]   record the hashes of the build in DIR (default dist/)
  python3 tools/keptpixels.py [--dist DIR]                compare with tests/fixtures/kept-pixels.json
"""
import argparse, json, os, sys, time
from common import ROOT, browser, open_app, served
import fontcheck

FIXTURE = os.path.join(ROOT, 'tests', 'fixtures', 'v1-kept.json')
HASHES = os.path.join(ROOT, 'tests', 'fixtures', 'kept-pixels.json')


def hashes(pg):
    specs = [f['spec'] for f in json.load(open(FIXTURE))]
    return [pg.evaluate('(s) => window.__rstr.pixels(s)', s) for s in specs]


def compare(pg, fail):
    """Smoke: the fixture's designs against the recorded hashes; one fail line per design that differs."""
    t0 = time.time()
    want = json.load(open(HASHES))['hashes']
    got = hashes(pg)
    off = [i for i, (a, b) in enumerate(zip(want, got)) if a != b]
    if len(want) != len(got):
        fail(f'kept pixels: {len(got)} designs drawn, {len(want)} recorded')
    for i in off[:10]:
        fail(f'kept pixels: design {i} of the Kept fixture draws other pixels than before R29 ({want[i]} -> {got[i]})')
    print(f'kept pixels: {len(got) - len(off)} of {len(got)} Kept fixture designs draw the same pixels as before R29 ({time.time() - t0:.0f} s)')
    return off


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dist')
    ap.add_argument('--write')
    a = ap.parse_args()
    fails = []
    with served(a.dist) as url, browser() as b:
        pg, errors = open_app(b, url)
        if not fontcheck.preload(pg, fails.append):
            sys.exit('no font bundle: ' + '; '.join(fails))
        if a.write:
            json.dump({'from': 'build of commit 3c41712 (before R29), real fonts, window.__rstr.pixels', 'hashes': hashes(pg)}, open(a.write, 'w'), indent=0)
            print('wrote', a.write)
        else:
            compare(pg, fails.append)
        fails += errors
    for f in fails:
        print('FAIL', f)
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
