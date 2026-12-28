import { FORMAT_LIST } from '../src/engine/formats';
import { beforeAll, describe, expect, test } from 'vitest';
import { PHOTO_ROLES, registerPhoto, testPhoto } from '../src/engine/photo';
import { CORE_FAMILIES, CORE_FONTS, defaultPairing, faceKey, facesOf, isCoreFace, PAIRINGS, type Pairing } from '../src/data/pairings';
import { PALETTES } from '../src/data/palettes';
import { stubMeasure } from '../src/engine/measure';
import { picksOf, runIndependence, runInvariants, seedSet, specs, textVariants } from '../src/engine/proof';
import { resolvePairing, solve, unloadedFaces } from '../src/engine/layout';
import { defaultSpec, STYLE_IDS, type Spec, type StyleId } from '../src/engine/spec';
import { floor, FULL, seeds, some } from './tier';

const show = (fs: { spec: unknown }[]) => fs.slice(0, 3).map((f) => JSON.stringify(f)).join('\n');
/** The specs that fell back, for the message when a fallback was not expected. */
const showFb = (r: { fallbackSpecs: unknown[] }) => r.fallbackSpecs.slice(0, 3).map((s) => JSON.stringify(s)).join('\n');
/**
 * Fallbacks allowed when a layout or motif is picked (review R2 S1). Until R9 a picked Vaporwave sky title could not
 * always fit (12 allowed on the stub); R9 keeps the sky title above the sun in a box every palette carries, so none.
 * R21 (Carried R3 item 4) re-derived it with every pairing's real fonts: the smoke run's picked Vaporwave runs (200 seed
 * sets, every format, 8,400 designs each) gave 0 fallbacks, so 0 holds for real metrics too.
 */
const PICKED_FALLBACKS: Record<StyleId, number> = { swiss: 0, pomo: 0, brutal: 0, vapor: 0, tiles: 0, bauhaus: 0, destijl: 0, constructivist: 0, artdeco: 0, punk: 0 };

describe('9.2 on the stub measure, every style x format x mode, every text variant on every seed set', () => {
  for (const style of STYLE_IDS) {
    test(style, () => {
      const r = runInvariants(stubMeasure, { styles: [style], n: seeds(10, 2) });
      expect(r.count).toBe(seeds(10, 2) * textVariants().length * FORMAT_LIST.length * 2);
      expect(r.failures, show(r.failures)).toEqual([]);
      expect(r.fallbacks, showFb(r)).toBe(0);
    });
  }
});

describe('9.2 with every value of pick.layout and pick.motif', () => {
  for (const style of STYLE_IDS) {
    test(style, () => {
      const r = runInvariants(stubMeasure, { styles: [style], n: seeds(9, 1), picks: 'each', variants: 'cycle' });
      expect(r.count).toBe(picksOf(style).length * seeds(9, 1) * FORMAT_LIST.length * 2);
      expect(r.failures, show(r.failures)).toEqual([]);
      expect(r.fallbacks, showFb(r)).toBeLessThanOrEqual(PICKED_FALLBACKS[style]);
    });
  }
  test('the specs carry the picks', () => {
    const got = [...specs({ styles: ['swiss'], formats: ['1:1'], modes: ['light'], n: 1, picks: 'each', variants: 'cycle' })].map((s) => s.pick);
    expect(got.map((p) => p.layout ?? p.motif ?? p.dialect ?? null)).toEqual(picksOf('swiss').map((p) => p.layout ?? p.motif ?? p.dialect ?? null));
  });
  test('a picked Vaporwave sky title passes at every format with no fallback (row R9, Carried R9: 44 of 160 fell back at 1:1 as of R2)', () => {
    for (const f of ['1:1', '3:4', '9:16'] as const) {
      const r = runInvariants(stubMeasure, { styles: ['vapor'], formats: [f], n: seeds(40), pick: { layout: 'title-sky' }, variants: 'cycle' });
      expect(r.failures, show(r.failures)).toEqual([]);
      expect(r.fallbacks, showFb(r)).toBe(0);
      expect(r.count).toBe(seeds(40) * 2);
    }
  });
});

describe('9.2 with every palette picked, in both modes', () => {
  for (const style of STYLE_IDS) {
    test(style, () => {
      const r = runInvariants(stubMeasure, { styles: [style], n: seeds(9, 1), palettes: true, variants: 'cycle' });
      expect(r.count).toBe(PALETTES[style].length * seeds(9, 1) * FORMAT_LIST.length * 2);
      expect(r.failures, show(r.failures)).toEqual([]);
      expect(r.fallbacks, showFb(r)).toBe(0);
    });
  }
  test('the specs carry the palettes and both modes', () => {
    const got = [...specs({ styles: ['pomo'], formats: ['1:1'], n: 1, palettes: true, variants: 'cycle' })];
    expect(new Set(got.map((s) => s.pick.palette))).toEqual(new Set(PALETTES.pomo.map((p) => p.id)));
    expect(new Set(got.map((s) => s.mode))).toEqual(new Set(['light', 'dark']));
  });
});

describe('9.3 stream independence on the stub measure, light and dark', () => {
  for (const style of STYLE_IDS) {
    test(style, () => {
      const r = runIndependence(stubMeasure, { styles: [style], n: seeds(30, 3), variants: 'cycle' });
      expect(r.count).toBe(seeds(30, 3) * FORMAT_LIST.length * 2);
      expect(r.failures, show(r.failures)).toEqual([]);
      const p = runIndependence(stubMeasure, { styles: [style], n: seeds(6, 1), picks: 'each', variants: 'cycle', formats: some(FORMAT_LIST, 4, STYLE_IDS.indexOf(style)) });
      expect(p.failures, show(p.failures)).toEqual([]);
    }, 240000);
  }
});

/**
 * The most designs per style in which the type seed alone may move the photo (Carried R12 from R12; review bundle 6 M2).
 * R21: Brutalist went from 10 to 27 pairings, each a different width on the stub measure, so the type seed changes the
 * title's letters (and so the 'It shows' reading of spec 8.9) more often: 12 of 256 at R21 (unpinned 2, box 4, disc 4,
 * column 2), against 2 of 256 in all before. Review R21's experiment (this code with only the 9 pre-R21 Brutalist
 * pairings that remain) gives 2 of 256 again, so the 10 more come from the 18 new faces, not from an engine change;
 * box and disc are newly affected. The cause is the carried error (Carried R12), unchanged; the ceiling holds the
 * new count so it cannot grow unseen.
 */
const PHOTO_TYPE_MOVES: Record<StyleId, number> = { swiss: 2, pomo: 2, brutal: 12, vapor: 2, tiles: 0, bauhaus: 0, destijl: 0, constructivist: 0, artdeco: 0, punk: 0 };
// R33: Bauhaus 0 of 256 on the stub (21 Dec 2026): its rooms are sized from the words, so no pairing sends the solver to
// another candidate, and Neue's photo stays in its picture box

describe('9.3 with a test photo in every role, and unpinned (review R12 E1)', () => {
  beforeAll(() => { registerPhoto(testPhoto('proof-photo', 3000, 4000, 7)); });
  for (const style of STYLE_IDS) {
    test(style, () => {
      const type: string[] = [];
      let moved = 0, count = 0;
      for (const role of some([null, ...PHOTO_ROLES], 3, STYLE_IDS.indexOf(style))) {
        const photo = { id: 'proof-photo', treatment: null, place: role ? { role } : null };
        const r = runIndependence(stubMeasure, { styles: [style], n: seeds(role ? 4 : 12, 1), variants: 'cycle', photo });
        // the colour seed, the graphic seed and the mode: the photo's place is chosen over every form, so none moves
        // it; the type seed moves no graphic but the photo (review bundle 6 M2: 'type moved a graphic' fails here)
        const f = r.failures.filter((x) => x.facet !== 'type moved the photo');
        expect(f, `${role ?? 'unpinned'}\n${show(f)}`).toEqual([]);
        moved += r.failures.length - f.length;
        count += r.count;
        type.push(`${role ?? 'unpinned'} ${r.failures.length - f.length}/${r.count}`);
      }
      // the type seed can still move the photo: the 'It shows' floor (spec 8.9) reads the set glyphs, which the
      // pairing changes. Not fixable within the spec: Carried as an error (review R12 E1). Review bundle 6 M2: bounded
      // at PHOTO_TYPE_MOVES per style (2 of 416 over the four styles when it was carried), the count in the message
      const msg = `9.3 photo ${style}: type seed moved the photo in ${moved} of ${count} (${type.join(', ')})`;
      // written to stdout, not console.log, which vitest leaves out of a passing run's log (review bundle 6 M2)
      process.stdout.write(msg + '\n');
      expect(moved, msg).toBeLessThanOrEqual(PHOTO_TYPE_MOVES[style]);
    }, 600000);
  }
});

describe('9.3 type seed over the real pairings (review R1 M2): the type seed moves text, never a graphic', () => {
  for (const style of STYLE_IDS) {
    test(style, () => {
      expect(PAIRINGS[style].length).toBeGreaterThan(1);
      const r = runIndependence(stubMeasure, { styles: [style], n: seeds(20, 3), variants: 'cycle' });
      expect(r.failures, show(r.failures)).toEqual([]);
      // the test means something only if the type seed did change the pairing and moved text for some specs
      expect(r.typeMoved).toBeGreaterThan(floor(10));
    });
  }
});

describe('9.2 with every pairing picked (stub measure; the smoke run does it with the real fonts)', () => {
  for (const style of STYLE_IDS) {
    test(style, () => {
      // at small one seed set a pairing, with the title of eight words
      const r = runInvariants(stubMeasure, { styles: [style], pairings: true, ...(FULL ? { n: 3, variants: 'all' as const } : { n: 1, start: 2, variants: 'cycle' as const }) });
      expect(r.count).toBe(PAIRINGS[style].length * seeds(3, 1) * seeds(textVariants().length, 1) * FORMAT_LIST.length * 2);
      expect(r.pairings).toEqual(PAIRINGS[style].map((p) => p.id).sort());
      expect(r.failures, show(r.failures)).toEqual([]);
      expect(r.fallbacks, showFb(r)).toBe(0);
    });
  }
});

describe('layout never measures with a face that is not loaded', () => {
  const core = (p: Pairing) => facesOf(p).every(isCoreFace);
  const resolve = (s: Spec) => resolvePairing(s, core);
  test('with only the core faces loaded, every Scene is drawn and measured with core families', () => {
    for (const style of STYLE_IDS) {
      const r = runInvariants(stubMeasure, { styles: [style], n: seeds(12, 3), variants: 'cycle' }, resolve);
      expect(r.failures, show(r.failures)).toEqual([]);
      expect(r.fonts.filter((f) => !CORE_FAMILIES.includes(f))).toEqual([]);
      expect(r.faces.filter((k) => !CORE_FONTS.some((c) => faceKey(c) === k))).toEqual([]);
      expect(r.pairings.every((id) => core(PAIRINGS[style].find((p) => p.id === id)!))).toBe(true);
    }
  });
  test('an unavailable pairing draws with the default and the spec keeps its pick', () => {
    const s = defaultSpec();
    s.style = 'swiss';
    s.pick.pairing = 'sw-hanken';
    const use = resolve(s);
    expect(use.pairing).toBe(defaultPairing('swiss').id);
    const sc = solve(s, stubMeasure, use).scene;
    expect(sc.pairing).toBe('sw-inter-tight');
    expect(s.pick.pairing).toBe('sw-hanken');
    expect(resolvePairing(s, () => true).pairing).toBe('sw-hanken');
  });
  test('the Scene records every family layout measured, the Brutalist band faces included', () => {
    const s = defaultSpec();
    s.style = 'brutal';
    s.pick.pairing = 'br-bebas';
    const sc = solve(s, stubMeasure).scene;
    expect(sc.pairing).toBe('br-bebas');
    expect(sc.fonts).toEqual(expect.arrayContaining(['Bebas Neue', 'IBM Plex Mono', 'Anton', 'Archivo Black']));
    expect(sc.faces).toEqual(expect.arrayContaining(['Anton|400|n', 'Archivo Black|400|n']));
  });
  test('the font check is by face: a weight the registry lacks is reported though its family is loaded (review R3 S3)', () => {
    // Inter Tight is core at 400, 500, 700 and 800; ask for 300 as well
    const T = defaultPairing('swiss');
    const light: Pairing = { ...T, id: 'sw-test-300', text: { ...T.text, weight: 300 } };
    PAIRINGS.swiss.push(light);
    try {
      const s = defaultSpec();
      s.style = 'swiss';
      s.pick.pairing = light.id;
      const sc = solve(s, stubMeasure).scene;
      const loaded = (k: string) => CORE_FONTS.some((c) => faceKey(c) === k);
      expect(sc.fonts.every((f) => CORE_FAMILIES.includes(f))).toBe(true);   // family-level would pass
      expect(unloadedFaces(sc, loaded)).toEqual(['Inter Tight|300|n']);
      expect(unloadedFaces(solve({ ...s, pick: { ...s.pick, pairing: T.id } }, stubMeasure).scene, loaded)).toEqual([]);
    } finally {
      PAIRINGS.swiss.pop();
    }
  });
  test('the Brutalist band is measured with bundled faces only', () => {
    for (let i = 0; i < seeds(20, 3); i++) {
      for (const p of PAIRINGS.brutal) {
        const s = defaultSpec(seedSet(i));
        s.style = 'brutal';
        s.pick.pairing = p.id;
        const fams = solve(s, stubMeasure).scene.fonts.filter((f) => f !== p.display.family && f !== p.mono.family && f !== p.text.family && f !== p.plain?.family && f !== p.plainBold?.family);
        // (R27: Raw sets its title in the pairing's plain face)
        expect(fams.every((f) => CORE_FAMILIES.includes(f)), fams.join()).toBe(true);
      }
    }
  });
});
