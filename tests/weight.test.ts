/** Row R21 (spec 6, 10.3 Type): the Swiss title weight, `type.weight`, on the stub measure. The smoke run repeats the 9.2 run with every face's real files. */
import { describe, expect, test } from 'vitest';
import { defaultPairing, facesOf, faceKey, PAIRINGS, weightsOffered, withWeight, type Pairing } from '../src/data/pairings';
import { choosePairing, resolvePairing, solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { runWeights, seedSet, textVariants } from '../src/engine/proof';
import { advancedOf } from '../src/engine/advanced';
import { facetOfParam } from '../src/engine/controls';
import { defaultSpec, type Spec } from '../src/engine/spec';
import type { TextItem } from '../src/engine/scene';
import { FORMAT_LIST } from '../src/engine/formats';
import { seeds } from './tier';

const swiss = (pairing: string, w?: number): Spec => {
  const s = defaultSpec(seedSet(3));
  s.style = 'swiss'; s.pick = { ...s.pick, pairing };
  if (w !== undefined) s.params = { 'type.weight': w };
  return s;
};
const titleOf = (s: Spec, use = {}) => solve(s, stubMeasure, use).scene.items.find((i): i is TextItem => i.kind === 'text' && i.slot === 'title')!;

describe('type.weight (spec 10.3, R21)', () => {
  test('the pairing asked for carries the weight where its display family offers it, and only in Swiss', () => {
    expect(choosePairing(swiss('sw-chivo', 300)).display).toEqual({ family: 'Chivo', weight: 300 });
    expect(choosePairing(swiss('sw-chivo', 300)).id).toBe('sw-chivo');
    expect(choosePairing(swiss('sw-radio-canada', 900)).display.weight).toBe(700);
    const b = swiss('br-chivo', 300);
    b.style = 'brutal';
    expect(choosePairing(b).display.weight).toBe(900);
  });
  test('the title is drawn at the weight; the other faces are the pairing\'s own', () => {
    const t = titleOf(swiss('sw-chivo', 300));
    expect(t.font).toEqual({ family: 'Chivo', weight: 300 });
    const sc = solve(swiss('sw-chivo', 300), stubMeasure).scene;
    const own = new Set(facesOf(withWeight(PAIRINGS.swiss.find((p) => p.id === 'sw-chivo')!, 300)).map(faceKey));
    for (const k of sc.faces.filter((k) => !k.startsWith('DM Mono'))) expect(own.has(k), k).toBe(true);
  });
  test('a weight not loaded: the app draws the style\'s default pairing (spec 6), at its own weight', () => {
    const loaded = new Set(facesOf(PAIRINGS.swiss.find((p) => p.id === 'sw-chivo')!).map(faceKey));
    for (const f of facesOf(defaultPairing('swiss'))) loaded.add(faceKey(f));
    const isAvailable = (p: Pairing) => facesOf(p).every((f) => loaded.has(faceKey(f)));
    const s = swiss('sw-chivo', 300);
    expect(resolvePairing(s, isAvailable)).toEqual({ pairing: 'sw-inter-tight' });
    const t = titleOf(s, resolvePairing(s, isAvailable));
    expect(t.font).toEqual(defaultPairing('swiss').display);
    // once it has loaded, the pairing draws at the weight
    loaded.add('Chivo|300|n');
    expect(resolvePairing(s, isAvailable)).toEqual({ pairing: 'sw-chivo' });
    expect(titleOf(s, resolvePairing(s, isAvailable)).font.weight).toBe(300);
  });
  test('the control offers every weight of the display family drawn, shows the weight drawn, and is Type\'s (Shuffle clears it)', () => {
    const s = swiss('sw-chivo');
    const a = advancedOf(s, solve(s, stubMeasure).scene);
    const c = a.tabs.type.find((x) => x.id === 'type.weight')!;
    expect(c.kind).toBe('choice');
    if (c.kind !== 'choice') return;
    expect(c.options.map((o) => o.v)).toEqual([null, ...weightsOffered('Chivo')]);
    expect(c.drawn).toBe(900);
    expect(c.facet).toBe('type');
    expect(facetOfParam('type.weight')).toBe('type');
    const s3 = swiss('sw-chivo', 300);
    const c3 = advancedOf(s3, solve(s3, stubMeasure).scene).tabs.type.find((x) => x.id === 'type.weight');
    expect(c3?.kind === 'choice' && c3.drawn).toBe(300);
    // Brutalist reads no weight: no control
    const b = defaultSpec(seedSet(3));
    b.style = 'brutal';
    expect(advancedOf(b, solve(b, stubMeasure).scene).tabs.type.some((x) => x.id === 'type.weight')).toBe(false);
  });
  test('under a finish other than Clean a light title weight steps to the next weight its family offers (spec 7.1), and that face is the one fetched', () => {
    // sw-chivo draws Chivo 900; Chivo offers 100 to 900
    const s = swiss('sw-chivo', 100);
    s.finish = 'grain';
    const next = weightsOffered('Chivo').find((w) => w > 100)!;
    expect(next).toBe(200);
    expect(choosePairing(s).display).toEqual({ family: 'Chivo', weight: 200 });
    expect(titleOf(s).font).toEqual({ family: 'Chivo', weight: 200 });
    // the faces the app loads for the design (fonts.ts ensure(choosePairing(spec))) hold the stepped face
    expect(facesOf(choosePairing(s)).map(faceKey)).toContain('Chivo|200|n');
    // 300 steps to 400; 400 and up and Clean are left alone
    s.params = { 'type.weight': 300 };
    expect(titleOf(s).font.weight).toBe(400);
    s.params = { 'type.weight': 500 };
    expect(titleOf(s).font.weight).toBe(500);
    s.finish = 'clean';
    s.params = { 'type.weight': 100 };
    expect(titleOf(s).font.weight).toBe(100);
  });
  test('9.2 at every weight offered, every format, every Swiss pairing that offers it, every text variant, light and dark (stub measure; 12 seed sets)', () => {
    const n = seeds(12, 1), rs = runWeights(stubMeasure, { style: 'swiss', n });
    expect(rs.map((r) => r.weight)).toEqual([100, 200, 300, 400, 500, 600, 700, 800, 900]);
    for (const r of rs) {
      expect(r.count, String(r.weight)).toBe(n * FORMAT_LIST.length * textVariants().length * 2);
      expect(r.atWeight, String(r.weight)).toBe(r.count);
      expect(r.failures, String(r.weight)).toEqual([]);
      expect(r.fallbacks, String(r.weight)).toBe(0);
    }
  }, 240000);
});
