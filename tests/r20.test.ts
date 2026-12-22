/**
 * Row R20 (carried engineering): the title's tracking in Brutalist Heavy, Postmodern ice cream and Vaporwave (spec 10.3
 * Type); the Swiss type part's set step leaves the plan alone (Carried R20 (from R24)); Vaporwave's chrome title under
 * Grain and Grunge (spec 8.4, 9.4); every Brutalist design gets three light marks (Carried R20 (from R8)). On the stub
 * measure; the same with every pairing's real fonts is in smoke (parts `track`, `e2`, `e3`).
 */
import { describe, expect, test } from 'vitest';
import { advancedOf, allControls } from '../src/engine/advanced';
import { FORMAT_LIST } from '../src/engine/formats';
import { check } from '../src/engine/invariants';
import { choosePairing, choosePalette, partCtx, solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { specs } from '../src/engine/proof';
import type { GraphicItem, Scene, TextItem } from '../src/engine/scene';
import type { Finish, Spec, StyleId } from '../src/engine/spec';
import { HEAVY_TRACK, POMO_TRACK, VAPOR_TRACK, type TrackRange } from '../src/engine/parts/shared/track';
import { CHROME_INNER, INNER_FINISHES } from '../src/engine/parts/type/vapor';
import { swissType } from '../src/engine/parts/type/swiss';
import { swissLayout } from '../src/engine/parts/layout/swiss';
import { OUTLINE_MIN } from '../src/engine/invariants';
import { floor, seeds } from './tier';

const sceneOf = (s: Spec) => solve(s, stubMeasure).scene;
const titles = (sc: Scene) => sc.items.filter((i): i is TextItem => i.kind === 'text' && i.slot === 'title');
const show = (s: Spec, why: unknown) => JSON.stringify({ why, spec: s });

const CASES: { style: StyleId; R: TrackRange; pick: Partial<Spec['pick']>; at200: boolean }[] = [
  { style: 'brutal', R: HEAVY_TRACK, pick: { dialect: 'heavy' }, at200: true },
  { style: 'pomo', R: POMO_TRACK, pick: { dialect: 'icecream' }, at200: false },
  { style: 'vapor', R: VAPOR_TRACK, pick: {}, at200: false },
];

describe('the title\'s tracking (spec 10.3 Type, Carried R20 (from R10))', () => {
  for (const { style, R, pick, at200 } of CASES) {
    test(`${style}: Tracking is offered on a titled design, from ${R.min} to ${R.max} em, unset ${R.def}; each end sets the title's letters that far apart`, () => {
      let offered = 0, n = 0;
      for (const s of specs({ styles: [style], n: 6, variants: 'cycle', pick, modes: ['light'] })) {
        const sc = sceneOf(s), c = allControls(advancedOf(s, sc)).find((x) => x.id === 'type.track');
        const ts = titles(sc).filter((t) => !t.vertical);
        // ice cream draws some titles on letter tiles, where tracking is not read (and not offered)
        const strips = style !== 'pomo' || ts.some((t) => t.part.startsWith('line'));
        if (!ts.length || !strips) { expect(c, show(s, 'offered with no title it reads')).toBeUndefined(); continue; }
        n++;
        expect(c, show(s, 'no Tracking control')).toBeTruthy();
        if (!c || c.kind !== 'range') continue;
        offered++;
        expect([c.min, c.max, c.shown]).toEqual([R.min, R.max, R.def]);
        expect(ts.every((t) => (t.tracking ?? 0) === 0), show(s, 'unset draws no tracking')).toBe(true);
        for (const v of [R.min, R.max]) {
          const t = { ...s, params: { 'type.track': v } }, tt = titles(sceneOf(t)).filter((x) => !x.vertical && (style !== 'pomo' || x.part.startsWith('line')));
          expect(tt.length).toBeGreaterThan(0);
          // px of tracking = em x the size the line is set at (Brutalist sets every line at 200 and scales it)
          for (const x of tt) expect(x.tracking, show(t, x.part)).toBeCloseTo(v * (at200 ? 200 : x.size), 6);
        }
        // past the range is held to it
        const over = titles(sceneOf({ ...s, params: { 'type.track': R.max + 1 } }))[0];
        expect(over.tracking).toBeCloseTo(R.max * (at200 ? 200 : over.size), 6);
      }
      expect(offered).toBe(n);
      expect(offered).toBeGreaterThan(floor(3));
    });

    test(`${style}: both ends pass 9.2 with no fallback, every format, light and dark, every text variant in turn`, () => {
      for (const v of [R.min, R.max]) {
        let n = 0;
        for (const s of specs({ styles: [style], n: seeds(30), variants: 'cycle', pick, params: { 'type.track': v } })) {
          n++;
          const sc = sceneOf(s);
          expect(check(sc), show(s, v)).toEqual([]);
          expect(sc.layout, show(s, `${v}: fallback`)).not.toBe('fallback');
        }
        expect(n).toBe(seeds(30) * FORMAT_LIST.length * 2);
      }
    }, 240000);
  }

  test('not offered where the type part does not read it: Brutalist Raw and Neo, Postmodern photocopy', () => {
    for (const [style, dialect] of [['brutal', 'raw'], ['brutal', 'neo'], ['pomo', 'photocopy']] as const) {
      for (const s of specs({ styles: [style], n: 4, variants: 'cycle', pick: { dialect }, modes: ['light'] })) {
        const sc = sceneOf(s);
        expect(allControls(advancedOf(s, sc)).some((c) => c.id === 'type.track'), show(s, dialect)).toBe(false);
        // and setting it changes nothing there
        expect(JSON.stringify(sceneOf({ ...s, params: { 'type.track': 0.05 } }).items)).toBe(JSON.stringify(sc.items));
      }
    }
  });
});

describe('the Swiss type part does not write the plan (Carried R20 (from R24))', () => {
  test('a title up the edge: set leaves plan.inert as it found it; the part names pos.subtitle by inertOf, and the Scene lists it', () => {
    let up = 0;
    for (const s of specs({ styles: ['swiss'], n: seeds(40), variants: 'cycle', pick: { dialect: 'zurich', layout: 'vertical' }, modes: ['light'] })) {
      const sc = sceneOf(s);
      if (sc.layout === 'fallback') continue;
      const c = partCtx(s, stubMeasure, choosePalette(s), choosePairing(s), Number(sc.layout.slice(1)));
      const plan = swissLayout.plan(c)!;
      if (!plan.titleUp || !c.tx.title.on || !c.tx.title.v.trim()) continue;
      up++;
      const before = JSON.stringify(plan.inert ?? null);
      swissType.set(c, plan, []);
      expect(JSON.stringify(plan.inert ?? null), show(s, 'set wrote plan.inert')).toBe(before);
      expect(swissType.inertOf!(c, plan)).toEqual(['pos.subtitle']);
      expect(sc.inert ?? [], show(s, 'Scene')).toContain('pos.subtitle');
    }
    expect(up).toBeGreaterThan(floor(5));
  });
});

describe('Vaporwave\'s chrome title under a finish (spec 8.4, 9.4; Carried R20 (from R19))', () => {
  test('under Grain and Grunge the outline also runs inside the contours; no box moves; Clean, VHS and Glitch draw it as Clean does', () => {
    let n = 0;
    for (const s of specs({ styles: ['vapor'], n: 8, variants: 'cycle' })) {
      const clean = sceneOf(s), t0 = titles(clean)[0];
      if (!t0) continue;
      n++;
      expect(t0.stroke?.inner).toBeUndefined();
      for (const f of ['grain', 'grunge', 'vhs', 'glitch'] as Finish[]) {
        const sc = sceneOf({ ...s, finish: f }), t = titles(sc)[0];
        // every item's box is Clean's
        expect(JSON.stringify(sc.items.map((i) => i.quad)), show(s, f)).toBe(JSON.stringify(clean.items.map((i) => i.quad)));
        if (INNER_FINISHES.includes(f)) {
          expect(t.stroke!.inner, show(s, f)).toBeCloseTo(Math.max(2, t.size * OUTLINE_MIN) * CHROME_INNER, 6);
          // never past the outline's own reach
          expect(t.stroke!.inner!).toBeLessThanOrEqual(t.stroke!.width);
        } else expect(JSON.stringify(t), show(s, f)).toBe(JSON.stringify(t0));
      }
    }
    expect(n).toBeGreaterThan(floor(20));
    expect([...INNER_FINISHES].sort()).toEqual(['grain', 'grunge']);
  });
});

describe('marks on Brutalist, light and full (spec 7.2; Carried R20 (from R8))', () => {
  const freeKinds = (sc: Scene) => new Set(sc.items.filter((i): i is GraphicItem => i.kind === 'graphic' && i.layer === 'mark' && !['bar', 'card', 'label'].includes(String(i.params.kind))).map((g) => g.params.mark));
  // review R20 M3: at full too (the same rounds place the free marks; full's containers are not counted)
  for (const [marks, pick] of [['light', {}], ['light', { dialect: 'heavy' as const }], ['full', {}], ['full', { dialect: 'heavy' as const }]] as const) {
    test(`three or more on every design, marks ${marks}, ${'dialect' in pick ? pick.dialect : 'unpinned'}, 200 seed sets per format, light and dark; a design with fewer is named`, () => {
      const few: string[] = [];
      let n = 0;
      for (const s of specs({ styles: ['brutal'], n: seeds(200), variants: 'cycle', marks, modes: ['light'], pick })) {
        if (n++ % 2) s.mode = 'dark';
        const sc = sceneOf(s), k = freeKinds(sc);
        if (k.size < 3) few.push(`${s.format} ${sc.frame} ${sc.transform} ${[...k].join('+') || 'none'} ${JSON.stringify(s.seeds)}`);
      }
      expect(n).toBe(seeds(200) * FORMAT_LIST.length);
      expect(few).toEqual([]);
    }, 240000);
  }
  // review bundle 15 M1: with the third round taken out, the four runs above still pass on the stub except full Heavy
  // (seed set 21): the seeds of the light runs no longer reach the defect on the stub. A search on the stub with the
  // third round removed and then put back (seed sets 0 to 1999 at every level, 2000 to 7999 at light; every format,
  // light and dark) found these designs, which get fewer than three free marks without the round and three with it.
  // None was found for full unpinned. The search also found designs with two free marks even with the round (seed
  // sets 245, 819, 875, 962, 1317, 1372, 1487, 1596 and more, past the 200 the runs above read): Carried
  // R20 (from bundle 15). The layout seed is checked too, so a change to seedSet shows here.
  const PINNED: { marks: 'light' | 'full'; pick: Partial<Spec['pick']>; i: number; format: Spec['format']; mode: Spec['mode']; layout: number }[] = [
    { marks: 'light', pick: {}, i: 7000, format: '3:4', mode: 'light', layout: 396488785 },
    { marks: 'light', pick: { dialect: 'heavy' }, i: 7000, format: '3:4', mode: 'dark', layout: 396488785 },
    { marks: 'full', pick: { dialect: 'heavy' }, i: 21, format: '3:4', mode: 'light', layout: 1479392985 },
    { marks: 'full', pick: { dialect: 'heavy' }, i: 21, format: 'A', mode: 'light', layout: 1479392985 },
    { marks: 'full', pick: { dialect: 'heavy' }, i: 588, format: '1:1', mode: 'light', layout: 103227390 },
    { marks: 'full', pick: { dialect: 'heavy' }, i: 1799, format: '1:1', mode: 'dark', layout: 3293135293 },
  ];
  for (const p of PINNED)
    test(`pinned: marks ${p.marks}, ${p.pick.dialect ?? 'unpinned'}, seed set ${p.i}, ${p.format} ${p.mode}: three or more (fewer without the third round)`, () => {
      const [s] = [...specs({ styles: ['brutal'], start: p.i, n: 1, variants: 'cycle', marks: p.marks, formats: [p.format], modes: [p.mode], pick: p.pick })];
      expect(s.seeds.layout).toBe(p.layout);
      const sc = sceneOf(s), k = freeKinds(sc);
      expect(k.size, `${sc.frame} ${sc.transform} ${[...k].join('+')}`).toBeGreaterThanOrEqual(3);
    });
});

describe('review R20 E1: the chrome inner outline is drawn only in the cells chromeCells chose', () => {
  test('a Scene with stroke.inner has no inner cells until they are read on a canvas (none in Node), and the steps stay within stroke.inner', async () => {
    const { chromeCells, INNER_STEPS, INNER_TARGET, INNER_KEEP } = await import('../src/engine/finish');
    const { innerCellsOf } = await import('../src/engine/paint');
    let n = 0;
    for (const s of specs({ styles: ['vapor'], n: seeds(20), variants: 'cycle' })) {
      const sc = sceneOf({ ...s, finish: 'grain' });
      chromeCells(sc);
      for (const t of titles(sc)) { if (!t.stroke?.inner) continue; n++; expect(innerCellsOf(t)).toBeUndefined(); }
    }
    expect(n).toBeGreaterThan(floor(5));
    expect(Math.max(...INNER_STEPS)).toBe(1);
    expect(INNER_TARGET).toBeGreaterThanOrEqual(3.3);
    expect(INNER_KEEP).toBe(0.6);
  });
});
