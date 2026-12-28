import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { CORE_FAMILIES, DATA_ROLES, defaultPairing, faceKey, facesOf, isCoreFace, namedFaces, PAIRINGS, ROLES, SOURCES, WEIGHTS, weightsOffered, withWeight } from '../src/data/pairings';
import { cssUrl, parseCss, rulesFor, covers } from '../src/fontcss';
import { STYLE_IDS } from '../src/engine/spec';

describe('pairings data (spec 6, docs/design/pairings.md)', () => {
  const all = Object.values(PAIRINGS).flat();
  // R21: the 80 of docs/design/pairings.md less the faces dropped by name (each with a changelog line)
  const DROPPED = ['br-six', 'br-league', 'br-antonio', 'br-lexend', 'br-martian'];
  test('80 pairings less the dropped ones, unique ids, every id in docs/design/pairings.md, the dropped ones listed there as dropped', () => {
    // R38: Tiles' ten (spec 8.12), listed in pairings.md's Tiles section
    // R33: Bauhaus' eleven (spec 8.13), listed in pairings.md's Bauhaus section
    expect(all.length).toBe(80 - DROPPED.length + PAIRINGS.tiles.length + PAIRINGS.bauhaus.length + PAIRINGS.destijl.length + PAIRINGS.constructivist.length + PAIRINGS.artdeco.length + PAIRINGS.punk.length);
    expect(PAIRINGS.tiles.length).toBe(10);
    expect(PAIRINGS.bauhaus.length).toBe(11);
    // R34: De Stijl's twelve (spec 8.14)
    expect(PAIRINGS.destijl.length).toBe(12);
    // R35: Constructivist's eleven (spec 8.15)
    expect(PAIRINGS.constructivist.length).toBe(11);
    // R36: Art Deco's eleven of the fourteen of spec 8.16; three hairline faces are dropped
    expect(PAIRINGS.artdeco.length).toBe(11);
    // R37: Punk's twelve (spec 8.17)
    expect(PAIRINGS.punk.length).toBe(12);
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    expect({ swiss: PAIRINGS.swiss.length, pomo: PAIRINGS.pomo.length, brutal: PAIRINGS.brutal.length, vapor: PAIRINGS.vapor.length }).toEqual({ swiss: 32, pomo: 8, brutal: 27, vapor: 8 });
    const md = readFileSync(join(__dirname, '..', 'docs', 'design', 'pairings.md'), 'utf8');
    for (const p of all) expect(md, p.id).toContain('| ' + p.id + ' |');
    const dropped = md.split('Dropped by R21')[1] ?? '';
    for (const id of DROPPED) { expect(all.some((p) => p.id === id)).toBe(false); expect(md.split('Dropped by R21')[0]).not.toContain('| ' + id + ' |'); expect(dropped).toContain('| ' + id + ' |'); }
  });
  test('every Swiss pairing has labels, every Brutalist pairing plain (spec 6, R21); narrow and wide where pairings.md names them', () => {
    for (const p of PAIRINGS.swiss) expect(p.labels, p.id).toBeTruthy();
    for (const p of PAIRINGS.brutal) expect(p.plain, p.id).toBeTruthy();
    expect(PAIRINGS.swiss.filter((p) => p.narrow).map((p) => p.id).sort()).toEqual(['sw-archivo', 'sw-archivo-widths', 'sw-barlow', 'sw-hubot', 'sw-mona', 'sw-sofia']);
    expect(PAIRINGS.swiss.filter((p) => p.wide).map((p) => p.id).sort()).toEqual(['sw-archivo', 'sw-archivo-widths', 'sw-hubot', 'sw-mona']);
    // the default pairings' new roles are core, so a default still needs no fetch when R25 and R27 draw them
    expect(isCoreFace(PAIRINGS.swiss[0].labels!)).toBe(true);
    expect(isCoreFace(PAIRINGS.brutal[0].plain!)).toBe(true);
    expect(PAIRINGS.brutal[0].plainBold).toBeUndefined();
  });
  test('the data-only roles are never fetched: a pairing loads only the faces of the roles drawn today', () => {
    for (const p of all) {
      const drawn = new Set(ROLES.flatMap((r) => (p[r] ? [faceKey(p[r]!)] : [])));
      expect(new Set(facesOf(p).map(faceKey)), p.id).toEqual(drawn);
      for (const r of DATA_ROLES) if (p[r]) expect(namedFaces(p), p.id).toContain(faceKey(p[r]!));
    }
  });
  test('weights: every display family lists the weights it offers, its own among them; withWeight takes only those', () => {
    for (const p of all) {
      expect(WEIGHTS[p.display.family], p.id).toBeTruthy();
      expect(weightsOffered(p.display.family), p.id).toContain(p.display.weight);
      for (const w of weightsOffered(p.display.family)) expect(w % 100).toBe(0);
    }
    const p = PAIRINGS.swiss.find((x) => x.id === 'sw-radio-canada')!;
    expect(weightsOffered(p.display.family)).toEqual([400, 500, 600, 700]);
    expect(withWeight(p, 500).display).toEqual({ family: 'Radio Canada Big', weight: 500 });
    expect(withWeight(p, 500).id).toBe(p.id);
    expect(withWeight(p, 900)).toBe(p);
    expect(withWeight(p, '500')).toBe(p);
    expect(withWeight(p, 700)).toBe(p);
  });
  // the bundle tools/fetch_fonts.py writes (git-ignored; the smoke run checks it in the browser too). Without it this
  // fails, not skips (review R21 S2): a fresh clone makes it first.
  const man = join(__dirname, '..', 'public', 'fonts', 'gf', 'manifest.json');
  test('every face every pairing names, in every role, resolves in the bundle written by fetch_fonts.py', () => {
    expect(existsSync(man), 'NO FONT BUNDLE at public/fonts/gf: run pip install fonttools brotli && python3 tools/fetch_fonts.py --from npm').toBe(true);
    const m = JSON.parse(readFileSync(man, 'utf8'));
    // review R21 M7: an npm bundle names each package and version it came from
    if (m.from === 'npm') expect(Object.keys(m.packages ?? {}).length, 'manifest.packages').toBeGreaterThan(0);
    const faces = new Set((m.faces as { family: string; weight: number; italic?: boolean }[]).map(faceKey));
    for (const p of all) for (const k of namedFaces(p)) if (!isCoreFace({ family: k.split('|')[0], weight: Number(k.split('|')[1]), italic: k.endsWith('|i') })) expect(faces.has(k), `${p.id} ${k}`).toBe(true);
    // the Swiss title weights (type.weight) are all there
    for (const p of PAIRINGS.swiss) for (const w of weightsOffered(p.display.family)) {
      const f = { family: p.display.family, weight: w };
      if (!isCoreFace(f)) expect(faces.has(faceKey(f)), `${p.id} ${w}`).toBe(true);
    }
  });
  test('each style has its own prefix, and its default uses core fonts only', () => {
    const prefix = { swiss: 'sw-', pomo: 'pm-', brutal: 'br-', vapor: 'vp-', tiles: 'ti-', bauhaus: 'bh-', destijl: 'ds-', constructivist: 'cv-', artdeco: 'ad-', punk: 'pk-' } as const;
    for (const s of STYLE_IDS) {
      for (const p of PAIRINGS[s]) expect(p.id.startsWith(prefix[s])).toBe(true);
      expect(facesOf(defaultPairing(s)).every(isCoreFace), s).toBe(true);
    }
    expect(CORE_FAMILIES.length).toBe(8);
  });
  test('every face names a family and a weight; alias families have a source', () => {
    for (const p of all) for (const f of facesOf(p)) {
      expect(f.family.length).toBeGreaterThan(1);
      expect(f.weight % 100).toBe(0);
    }
    expect(SOURCES['Archivo Expanded']).toEqual({ family: 'Archivo', wdth: 125 });
  });
  test('Brutalist has at least two pairings with bundled display faces (the band reference)', () => {
    expect(PAIRINGS.brutal.filter((p) => isCoreFace(p.display)).length).toBeGreaterThanOrEqual(2);
  });
});

describe('the npm route of tools/fetch_fonts.py (R21)', () => {
  const tool = join(__dirname, '..', 'tools', 'fetch_fonts.py'), fx = join(__dirname, 'fixtures');
  test('a package whose metadata does not say type google is refused; a google one is read', () => {
    const bad = spawnSync('python3', [tool, '--package', join(fx, 'fontsource-fixture-other-1.0.0.tgz')], { encoding: 'utf8' });
    expect(bad.status).toBe(1);
    expect(bad.stdout).toContain('REFUSED');
    expect(bad.stdout).toContain("'other'");
    const good = spawnSync('python3', [tool, '--package', join(fx, 'fontsource-fixture-google-1.0.0.tgz')], { encoding: 'utf8' });
    expect(good.status, good.stdout + good.stderr).toBe(0);
    expect(good.stdout).toContain('type google');
  });
  test('each package has one version and its sum; a file with another sum and a package with no pin are refused', () => {
    const py = (code: string) => spawnSync('python3', ['-c', `import json, os, sys, tempfile; sys.path.insert(0, 'tools'); import fontsource as F, fetch_fonts as G\n${code}`], { encoding: 'utf8', cwd: join(__dirname, '..') });
    // every package that the fetch asks for, as `ahead` names them
    const pins = py(`asked = []
F.pack = lambda n, c: asked.append(n)
d = json.load(open(G.DATA, encoding='utf8'))
F.ahead(G.families(d), d['sources'], d['weights'], '', G.slug)
print(json.dumps([asked, F.PINS]))`);
    expect(pins.status, pins.stderr).toBe(0);
    const [asked, P] = JSON.parse(pins.stdout) as [string[], Record<string, [string, string]>];
    expect(asked.length).toBeGreaterThan(100); expect([...asked].sort()).toEqual(Object.keys(P).sort());
    for (const [n, [v, sum]] of Object.entries(P)) { expect(v, n).toMatch(/^\d+\.\d+\.\d+$/); expect(sum, n).toMatch(/^sha512-[A-Za-z0-9+/]{86}==$/); }
    const no = py(`c = tempfile.mkdtemp(); open(os.path.join(c, 'fontsource-inter-' + F.PINS['@fontsource/inter'][0] + '.tgz'), 'wb').write(b'not the font')
for n in ['@fontsource/inter', '@fontsource/nobody']:
    try: F.pack(n, c); print('taken')
    except F.Refused as e: print('refused', e)`);
    expect(no.stdout, no.stderr).toMatch(/^refused fontsource-inter-[\d.]+\.tgz: its sum is sha512-.*\nrefused @fontsource\/nobody: no version in PINS/);
  });
  test('nothing under src/ imports @fontsource, and package.json gains no dependency', () => {
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
    for (const f of walk(join(__dirname, '..', 'src'))) expect(readFileSync(f, 'utf8'), f).not.toMatch(/(from\s*|import\s*\(\s*|require\s*\(\s*|url\(\s*)['"][^'"]*@fontsource/);
    const pk = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8'));
    expect(Object.keys(pk.dependencies)).toEqual(['preact']);
    // the three of Capacitor only build the Android app (PL-20): nothing of them is in the page
    expect(Object.keys(pk.devDependencies).sort()).toEqual(['@capacitor/android', '@capacitor/cli', '@capacitor/core', '@types/node', 'typescript', 'vite', 'vitest']);
    expect(readFileSync(join(__dirname, '..', 'package-lock.json'), 'utf8')).not.toContain('@fontsource');
  });
});

describe('Google Fonts css2 requests', () => {
  test('one family, only the faces asked for, tuples sorted', () => {
    expect(cssUrl('Inter Tight', [{ family: 'Inter Tight', weight: 800 }, { family: 'Inter Tight', weight: 400 }]))
      .toBe('https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;800&display=block');
    expect(cssUrl('Alegreya', [{ family: 'Alegreya', weight: 400, italic: true }, { family: 'Alegreya', weight: 400 }]))
      .toBe('https://fonts.googleapis.com/css2?family=Alegreya:ital,wght@0,400;1,400&display=block');
  });
  test('an alias family maps to its real family at a fixed width', () => {
    expect(cssUrl('Archivo Expanded', [{ family: 'Archivo Expanded', weight: 900 }]))
      .toBe('https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@125,900&display=block');
  });
  // The shape of a css2 response, written by hand for this test (the workspace could not reach Google Fonts).
  const css = `/* cyrillic */
@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 400;
  font-display: block;
  src: url(https://fonts.gstatic.com/s/inter/v1/cyr.woff2) format('woff2');
  unicode-range: U+0301, U+0400-045F;
}
/* latin-ext */
@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 400;
  font-display: block;
  src: url(https://fonts.gstatic.com/s/inter/v1/ext.woff2) format('woff2');
  unicode-range: U+0100-02BA;
}
/* latin */
@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 400;
  font-display: block;
  src: url(https://fonts.gstatic.com/s/inter/v1/latin.woff2) format('woff2');
  unicode-range: U+0000-00FF, U+0131;
}
/* latin */
@font-face {
  font-family: 'Inter';
  font-style: normal;
  font-weight: 800;
  font-display: block;
  src: url(https://fonts.gstatic.com/s/inter/v1/latin.woff2) format('woff2');
  unicode-range: U+0000-00FF, U+0131;
}`;
  test('the response becomes latin and latin-ext faces of the weights asked for', () => {
    const rules = parseCss(css);
    expect(rules.length).toBe(4);
    const got = rulesFor(rules, [{ family: 'Inter', weight: 400 }, { family: 'Inter', weight: 800 }]);
    expect(got.map((g) => [g.face.weight, g.rule.subset, g.rule.url.split('/').pop()])).toEqual([
      [400, 'latin-ext', 'ext.woff2'], [400, 'latin', 'latin.woff2'], [800, 'latin', 'latin.woff2'],
    ]);
    expect(got[1].rule.unicodeRange).toBe('U+0000-00FF, U+0131');
  });
  test('a face missing from the response gives no rule, so the loader fails it', () => {
    expect(rulesFor(parseCss(css), [{ family: 'Inter', weight: 400, italic: true }])).toEqual([]);
  });
  // a CJK family served as numbered slices, without a latin block (review R3 M3)
  const slice = (n: number, range: string) => `/* [${n}] */
@font-face { font-family: 'Dela Gothic One'; font-style: normal; font-weight: 400; src: url(https://fonts.gstatic.com/s/dela/v1/${n}.woff2) format('woff2'); unicode-range: ${range}; }`;
  test('without latin or latin-ext, only the slices that cover A-Z load, never every slice', () => {
    const cjk = [slice(1, 'U+4E00-4FFF'), slice(2, 'U+0020-007E, U+00A0-00FF'), slice(3, 'U+30??'), slice(4, 'U+5000-5FFF')].join('\n');
    const got = rulesFor(parseCss(cjk), [{ family: 'Dela Gothic One', weight: 400 }]);
    expect(got.map((g) => g.rule.url.split('/').pop())).toEqual(['2.woff2']);
    const none = [slice(1, 'U+4E00-4FFF'), slice(3, 'U+0041-004F')].join('\n');
    expect(rulesFor(parseCss(none), [{ family: 'Dela Gothic One', weight: 400 }])).toEqual([]);
  });
  test('covers reads ranges, single points and wildcards', () => {
    expect(covers(undefined)).toBe(true);
    expect(covers('U+0000-00FF')).toBe(true);
    expect(covers('U+00??')).toBe(true);
    expect(covers('U+0041-004D, U+004E-005A')).toBe(true);
    expect(covers('U+0041-0059')).toBe(false);
    expect(covers('U+4E00-9FFF')).toBe(false);
  });
});
