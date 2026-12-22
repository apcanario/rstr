"""The pixel hashes of tests/fixtures hold for one way of drawing. This file knows the others (item 106, 22 Dec 2026).

Two builds of Chromium draw some edges one level lighter or darker: the one that Playwright downloads (on GitHub's
runners, whatever their processor) and the one that the cloud container compiles from source, which starts there by
default. In the container CHROMIUM_HEADLESS_SHELL=playwright starts Playwright's, and it draws there as on the runners.
The hashes in kept-pixels.json, own-palette-pixels.json and finish-r7.json were recorded in the container, on its own.
renderers.json names each way of drawing by the hash of a fixed test canvas (PROBE: no code of the app), and
holds for it the hashes that differ from those files, recorded from a reference build, never from the build under test.
Every design is compared with one exact hash: there is no tolerance. A browser whose test canvas is in no entry is a
failure of its own. docs/RUN.md, section 1, "When the browser moves", says what to do then:

  python3 tools/renderers.py --reference DIR --name "TEXT"   DIR: dist/ of the last commit whose parts library and e3
                                                             were green (the first time: 48acc64)

It draws every case on the reference build and on dist/, stops when one differs (then the app changed, not the
browser), and only then writes the entry. --print: write nothing, print the entry.
"""
import argparse, json, os, sys
import fontcheck, glitchbase, keptpixels
from common import ROOT, browser, open_app, served

FILE = os.path.join(ROOT, 'tests', 'fixtures', 'renderers.json')
SETS = ('kept', 'own', 'glitch')
# turned dots, a curve, a gradient and letters of a core font inside a turned clip, where the two builds part;
# the same forms without a clip and upright; a blur
PROBE = '''async () => { await document.fonts.load('700 48px "Inter Tight"');
  const c = new OffscreenCanvas(1080, 1080), x = c.getContext('2d', {willReadFrequently: true});
  x.fillStyle = '#F1EEE6'; x.fillRect(0, 0, 1080, 1080);
  const forms = () => { x.fillStyle = '#FF6B1A';
    for (let i = 0; i < 14; i++) for (let j = 0; j < 12; j++) { x.beginPath(); x.arc(-195.4 + i * 25.89, -195.4 + j * 25.89, 3.51 + (i + j) * 0.41, 0, Math.PI * 2); x.fill(); }
    const g = x.createLinearGradient(-200, 0, 200, 170); g.addColorStop(0, '#123456'); g.addColorStop(1, '#fedcba');
    x.fillStyle = g; x.fillRect(-170.3, 120.7, 500, 60.4); x.fillStyle = '#0B4650';
    x.beginPath(); x.moveTo(-180, 200); x.quadraticCurveTo(20, 90, 170, 260.5); x.bezierCurveTo(120, 300, 0, 180, -180, 260); x.fill();
    x.font = '700 48px "Inter Tight"'; x.fillText('Signal and noise', -160.7, 330.4); x.lineWidth = 2.3; x.strokeText('Signal', -160.7, 390.2); };
  let n = 0;
  for (const [px, py, rot] of [[230.1, 212.44, -0.24014487068133833], [760.3, 240.9, 0.13], [240, 700, Math.PI / 2], [690.5, 720.25, 0]]) for (const clip of [true, false]) {
    x.save(); x.translate(px + (clip ? 0 : 7.3), py); x.rotate(rot); if (clip) { x.beginPath(); x.rect(-208.34, -208.34, 360.21, 640.88); x.clip(); } else x.globalAlpha = 0.5;
    forms(); x.restore(); n++; }
  x.filter = 'blur(3px)'; x.fillRect(900, 900, 90, 90);
  const d = x.getImageData(0, 0, 1080, 1080).data; let h = 2166136261;
  for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16); }'''


def changes(pg, fail):
    """For the browser of this page: per set, the case numbers whose hash is not the one in the fixture, with theirs."""
    got, known = pg.evaluate(PROBE), json.load(open(FILE))
    if got not in known:
        fail(f'pixel hashes: Chromium {pg.context.browser.version} draws the fixed test canvas as {got}, which no entry of '
             'tests/fixtures/renderers.json has, so the hashes prove nothing here. It is the browser, not the app: '
             'docs/RUN.md, section 1, "When the browser moves" (python3 tools/renderers.py --reference DIR --name "TEXT")')
        return {s: {} for s in SETS}
    print(f'pixel hashes: this browser draws as "{known[got]["name"]}" ({got})')
    return {s: {int(i): h for i, h in known[got][s].items()} for s in SETS}


def recorded():
    """The hashes of the fixtures, by set and case number."""
    r7 = json.load(open(glitchbase.FIX))
    glitch = dict(enumerate(r7['glitch']))
    for key in ('glitchSwissR24', 'glitchBrutalR26'):
        glitch.update(zip(r7[key]['cases'], r7[key]['hashes']))
    return {'kept': dict(enumerate(json.load(open(keptpixels.HASHES))['hashes'])), 'own': dict(enumerate(json.load(open(keptpixels.OWN))['hashes'])), 'glitch': glitch}


def draw(b, dist):
    """Every case of the three sets, drawn on one build."""
    fails = []
    with served(dist) as url:
        pg, errors = open_app(b, url)
        fontcheck.preload(pg, fails.append, keptpixels.STYLES)
        out = {'kept': {i: pg.evaluate('(s) => window.__rstr.pixels(s)', f['spec']) for i, f in enumerate(json.load(open(keptpixels.FIXTURE)))},
               'own': {i: pg.evaluate('(s) => window.__rstr.pixels(s)', s) for i, s in enumerate(json.load(open(keptpixels.OWN))['specs'])}, 'glitch': {}}
        for style in keptpixels.STYLES:
            out['glitch'].update(zip(*glitchbase.swiss_glitch_hashes(b, url, json.load(open(glitchbase.FIX)), style)))
        probe = pg.evaluate(PROBE)
    if fails or errors:
        sys.exit(f'{dist}: ' + '; '.join((fails + errors)[:5]))
    return probe, out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--reference', required=True)
    ap.add_argument('--name', required=True)
    ap.add_argument('--print', action='store_true')
    a = ap.parse_args()
    with browser() as b:
        probe, ref = draw(b, a.reference)
        again, new = draw(b, None)
        version = b.version
    moved = {s: [i for i in ref[s] if ref[s][i] != new[s][i]] for s in SETS}
    if probe != again or any(moved.values()):
        sys.exit(f'FAIL the reference build and dist/ draw other pixels in the same browser, so the app changed: {moved}. Nothing written.')
    want = recorded()
    entry = {'name': a.name, 'chromium': version, **{s: {i: h for i, h in new[s].items() if h != want[s][i]} for s in SETS}}
    print(f'{probe}: the reference build and dist/ draw all {sum(len(new[s]) for s in SETS)} cases alike; other than the fixtures: '
          + ', '.join(f'{s} {len(entry[s])} of {len(new[s])}' for s in SETS))
    if a.print:
        print('ENTRY ' + json.dumps({probe: entry}, separators=(',', ':')))
        return
    known = json.load(open(FILE)) if os.path.exists(FILE) else {}
    known[probe] = entry
    open(FILE, 'w').write('{\n' + ',\n'.join(f'{json.dumps(k)}: {json.dumps(v)}' for k, v in known.items()) + '\n}\n')
    print('wrote the entry to', FILE)


if __name__ == '__main__':
    main()
