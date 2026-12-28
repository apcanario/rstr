/**
 * Bauhaus / New Typography (spec 8.13, row R33), on the stub measure: every Done-when line of R33 marked tested, each
 * with a test that fails if the line is false (RUN 4c). The real fonts are the smoke run's part `bauhaus`.
 */
import { beforeAll, describe, expect, test } from 'vitest';
import { choosePairing, choosePalette, solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { registerPhoto, testPhoto } from '../src/engine/photo';
import { layerMix, runIndependence, runInvariants, runVariety, seedSet, specs } from '../src/engine/proof';
import { defaultSpec, type Dialect, type Mood, type Spec } from '../src/engine/spec';
import { contrast } from '../src/engine/colour';
import type { GraphicItem, Item, RectItem, Scene, TextItem } from '../src/engine/scene';
import { formOf } from '../src/data/palettes';
import { BAUHAUS } from '../src/data/palettes/bauhaus';
import { LIBRARY, tagsOf } from '../src/data/palettes/library';
import { roleColours } from '../src/data/palettes/library/complete';
import { PAIRINGS, defaultPairing, facesOf, isCoreFace } from '../src/data/pairings';
import { GRAPHICS } from '../src/engine/graphics';
import { trioGeom } from '../src/engine/graphics/trio';
import { elbowGeom } from '../src/engine/graphics/elbow';
import { shapeBounds, type Prim } from '../src/engine/graphics/construct';
import { STYLES } from '../src/engine/styles';
import { recipeOf } from '../src/data/moods';
import { moodLayout } from '../src/engine/mood';
import { NO_LOCKS, shuffle } from '../src/app/state';
import { BH_GRAPHICS, DESSAU_GRAPHICS, DESSAU_LAYOUTS, NEUE_GRAPHICS, NEUE_LAYOUTS } from '../src/engine/parts/shared/bauhaus';
import { overlaps, type Quad } from '../src/engine/geom';
import { floor, FULL, LISTS, seeds, some } from './tier';

const PHOTO = 'bauhaus-photo';
beforeAll(() => { registerPhoto(testPhoto(PHOTO, 3000, 4000, 9)); });
const sc = (s: Spec): Scene => solve(s, stubMeasure).scene;
const texts = (S: Scene) => S.items.filter((i): i is TextItem => i.kind === 'text');
const fails = (r: { failures: { spec: Spec; failures: { rule: number; part: string; msg: string }[] }[] }) =>
  r.failures.slice(0, 5).map((f) => `${f.spec.pick.dialect} ${f.spec.format} ${f.spec.mode} ${JSON.stringify(f.spec.seeds)}: ${f.failures.slice(0, 3).map((x) => `${x.rule} ${x.part} ${x.msg}`).join('; ')}`);
const B = (o: Partial<Spec['pick']> = {}) => ({ styles: ['bauhaus' as const], pick: o });
const DIALECTS: Dialect[] = ['dessau', 'neue'];
/** A design of a dialect with text layer list i (1 to 8 layers, spec 8.6), the formats in turn. */
const layered = (d: Dialect, i: number): Spec => { const s = defaultSpec(seedSet(i)); return { ...s, style: 'bauhaus', format: (['1:1', '3:4', '9:16', 'A'] as const)[i % 4], pick: { ...s.pick, dialect: d }, text: layerMix(i) }; };
/** The design's graphics, marks and grounds left out. */
const graphicsOf = (S: Scene) => S.items.filter((i): i is GraphicItem => i.kind === 'graphic' && i.layer !== 'mark' && i.layer !== 'ground');

/** A text item's lines, each by its ink edges in the item's own frame (the run's origin and the stub's metrics). */
function lineEdges(t: TextItem): { l: number; r: number }[] {
  return t.runs.filter((r) => r.s).map((r) => {
    const mt = stubMeasure(r.s, t.font, t.size, t.tracking);
    return { l: r.x - mt.left, r: r.x + mt.right };
  });
}
/**
 * Centred (spec 8.13: no text line is centred, on the page or in its box): lines that share neither a left nor a right
 * edge (a block set on a centre line), or a single line whose middle sits on the page's middle while it starts off the
 * page's margin column of text.
 */
function centred(t: TextItem, W: number): boolean {
  const e = lineEdges(t);
  if (e.length > 1) {
    const sameL = e.every((x) => Math.abs(x.l - e[0].l) < 0.5), sameR = e.every((x) => Math.abs(x.r - e[0].r) < 0.5);
    return !sameL && !sameR;
  }
  if (t.xf) return false;
  const mid = (e[0].l + e[0].r) / 2;
  return Math.abs(mid - W / 2) < 0.5 && e[0].l > 80;
}
function inQuad(q: Quad, x: number, y: number): boolean {
  let sign = 0;
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i], [bx, by] = q[(i + 1) % q.length], c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (Math.abs(c) < 1e-9) continue;
    const s = c > 0 ? 1 : -1;
    if (sign && s !== sign) return false;
    sign = s;
  }
  return true;
}
/** The share of the page no item covers (spec 8.13: bare ground; a photo counts as covered), read on a 60-row grid. */
export function bareShare(S: Scene): number {
  const n = 60, m = Math.round((n * S.h) / S.w), qs = S.items.filter((i) => !(i.kind === 'graphic' && (i.layer === 'ground' || i.layer === 'mark'))).map((i) => i.quad);
  let bare = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const x = ((i + 0.5) * S.w) / n, y = ((j + 0.5) * S.h) / m;
    if (!qs.some((q) => inQuad(q, x, y))) bare++;
  }
  return bare / (n * m);
}
const rotOf = (it: Item): number | null => (it.kind === 'graphic' ? it.frame?.rot ?? it.xf?.rot ?? null : it.xf?.rot ?? null);

describe('R33: Bauhaus passes 9.2 (spec 8.13, 9.2)', () => {
  for (const d of DIALECTS) {
    test(`${d} alone: 200 seed sets, every format and mode, every text variant (1, 3, 8 title words; every slot on and each alone)`, () => {
      const r = runInvariants(stubMeasure, { ...B({ dialect: d }), n: seeds(200) });
      expect(r.count).toBe(seeds(200) * 7 * 4 * 2);
      expect(fails(r)).toEqual([]);
      expect(r.fallbacks, JSON.stringify(r.fallbackSpecs.slice(0, 2).map((s) => [s.format, s.seeds]))).toBe(0);
    }, 1200000);
    test(`${d} alone with the test photo: 200 seed sets, every format and mode, the text variants in turn`, () => {
      const r = runInvariants(stubMeasure, { ...B({ dialect: d }), n: seeds(200), variants: 'cycle', photo: { id: PHOTO, treatment: null, place: null } });
      expect(fails(r)).toEqual([]);
      expect(r.fallbacks).toBe(0);
    }, 1200000);
  }
  test('each layout picked, every format and mode', () => {
    const r = runInvariants(stubMeasure, { styles: ['bauhaus'], n: seeds(20), picks: 'each', variants: 'cycle' });
    expect(fails(r)).toEqual([]);
    expect(r.fallbacks).toBe(0);
  }, 1200000);
});

describe('R33: how Bauhaus sets its text (spec 8.13)', () => {
  test('no text item of any design is centred; every Dessau text item is lower case unless type.case says otherwise', () => {
    const bad: string[] = [];
    let n = 0;
    for (const s of specs({ styles: ['bauhaus'], n: seeds(60), variants: 'all' })) {
      const S = sc(s), d = STYLES.bauhaus.parts.layout.dialectOf!(s);
      for (const t of texts(S)) {
        n++;
        if (centred(t, S.w)) bad.push(`centred ${S.frame} ${t.slot} ${t.runs.map((r) => r.s).join('|')}`);
        if (d === 'dessau' && t.runs.some((r) => r.s !== r.s.toLocaleLowerCase())) bad.push(`not lower ${S.frame} ${t.runs.map((r) => r.s).join('|')}`);
      }
    }
    expect(n).toBeGreaterThan(floor(10000));
    expect(bad.slice(0, 8)).toEqual([]);
    // type.case upper sets a Dessau title in capitals; the rule is the default, not a lock
    const s = { ...defaultSpec(seedSet(3)), style: 'bauhaus' as const, pick: { ...defaultSpec().pick, dialect: 'dessau' as const }, params: { 'type.case': 'upper' } };
    expect(texts(sc(s)).find((t) => t.slot === 'title')!.runs.map((r) => r.s).join(' ')).toBe('SIGNAL AND NOISE');
  }, 1200000);
  test('a test of centring would see a centred line (the checker is not blind)', () => {
    const t = texts(sc({ ...defaultSpec(seedSet(1)), style: 'bauhaus' }))[0];
    const e = lineEdges(t)[0], w = e.r - e.l;
    expect(centred({ ...t, xf: undefined, runs: [{ s: t.runs[0].s, x: 540 - w / 2 + (e.l - t.runs[0].x) * -1, y: 300 }] }, 1080)).toBe(true);
  });
  test('a Neue design draws text at two sizes and two weights only, and at least 30% of its page is bare ground', () => {
    const bad: string[] = [];
    let least = 1;
    for (const s of specs({ ...B({ dialect: 'neue' }), n: seeds(50), variants: 'all' })) {
      const S = sc(s), ts = texts(S);
      const sizes = new Set(ts.map((t) => Math.round(t.size * 100) / 100)), weights = new Set(ts.map((t) => t.font.weight));
      if (sizes.size > 2) bad.push(`${S.frame} sizes ${[...sizes].join(',')}`);
      if (weights.size > 2) bad.push(`${S.frame} weights ${[...weights].join(',')}`);
      const b = bareShare(S);
      least = Math.min(least, b);
      if (b < 0.3) bad.push(`${S.frame} ${s.format} bare ${b.toFixed(2)} ${JSON.stringify(s.seeds)}`);
    }
    // and with 1 to 8 layers in every mix of levels (review R33 E2: a layer beyond the slots takes their two sizes)
    for (let i = 0; i < seeds(400, 24); i++) {
      const S = sc(layered('neue', i + LISTS)), ts = texts(S);
      const sizes = new Set(ts.map((t) => t.size)), weights = new Set(ts.map((t) => t.font.weight)), b = bareShare(S);
      if (sizes.size > 2) bad.push(`list ${i} ${S.frame} sizes ${[...sizes].join(',')}`);
      if (weights.size > 2) bad.push(`list ${i} ${S.frame} weights ${[...weights].join(',')}`);
      if (b < 0.3) bad.push(`list ${i} ${S.frame} bare ${b.toFixed(2)}`);
      least = Math.min(least, b);
    }
    // with the photo, which counts as covered
    for (const s of specs({ ...B({ dialect: 'neue' }), n: seeds(30), variants: 'cycle', photo: { id: PHOTO, treatment: null, place: null } })) {
      const b = bareShare(sc(s));
      least = Math.min(least, b);
      if (b < 0.3) bad.push(`photo ${s.format} bare ${b.toFixed(2)} ${JSON.stringify(s.seeds)}`);
    }
    expect(bad.slice(0, 8), `least bare ${least}`).toEqual([]);
  }, 1200000);
  test('the bare-ground reading sees a covered page', () => {
    const S = sc({ ...defaultSpec(seedSet(2)), style: 'bauhaus' });
    expect(bareShare({ ...S, items: [...S.items, { kind: 'rect', r: { x: 0, y: 0, w: S.w, h: S.h }, fill: '#000', quad: [[0, 0], [S.w, 0], [S.w, S.h], [0, S.h]] } as RectItem] })).toBe(0);
  });
});

describe('R33: the turned item (spec 8.13)', () => {
  test('about one design in four of each dialect sets one item that is not the title a quarter turn, reading upward; every Neue layout can', () => {
    for (const d of DIALECTS) {
      let n = 0;
      const all = 8 * seeds(100), frames = new Set<string>();
      for (const s of specs({ ...B({ dialect: d }), n: seeds(100), variants: 'cycle' })) {
        s.text = defaultSpec().text;
        const S = sc(s);
        // (in `diagonal` every item is at 45 degrees)
        const ts = S.frame === 'diagonal' ? [] : texts(S).filter((t) => t.slot !== 'title' && t.xf);
        if (!ts.length) continue;
        n++;
        frames.add(S.frame!);
        expect(new Set(ts.map((t) => t.slot)).size).toBe(1);
        for (const t of ts) expect(rotOf(t)).toBeCloseTo(-Math.PI / 2, 6);
      }
      if (FULL) expect(n / all, `${d}: ${n} of ${all}`).toBeGreaterThan(0.2);
      if (FULL) expect(n / all, `${d}: ${n} of ${all}`).toBeLessThan(0.32);
      if (FULL) expect([...frames].sort()).toEqual(d === 'dessau' ? ['bars', 'forms'] : [...NEUE_LAYOUTS].sort());
    }
  }, 600000);
});

describe('R33: text keeps off the bars, the forms and the graphics (spec 8.13; review R33 S3, M11)', () => {
  // 9.2 rule 3 reads only what is drawn after a text item, and these are drawn before it
  test('no text item lies over a bar or a graphic, with the slots, with 1 to 8 layers and with each layout and graphic picked', () => {
    const bad: string[] = [];
    let n = 0;
    const read = (S: Scene) => {
      const under = S.items.filter((i) => (i.kind === 'rect' && i.part === 'bar') || (i.kind === 'graphic' && i.layer !== 'mark' && i.layer !== 'ground'));
      for (const t of texts(S)) for (const u of under) { n++; if (overlaps(u.quad, t.quad)) bad.push(`${S.frame} ${S.format} ${t.slot} over ${u.kind === 'graphic' ? u.name : 'a bar'}`); }
    };
    for (const s of specs({ styles: ['bauhaus'], n: seeds(100), variants: 'cycle' })) read(sc(s));
    for (const s of specs({ styles: ['bauhaus'], n: seeds(10, 2), variants: 'cycle', picks: 'each' })) read(sc(s));
    for (const d of DIALECTS) for (let i = 0; i < seeds(200, 24); i++) read(sc(layered(d, i + LISTS)));
    expect(n).toBeGreaterThan(floor(10000));
    expect(bad.slice(0, 8)).toEqual([]);
  }, 1200000);
});

describe('R33: Neue draws ground, ink and one accent (spec 8.13; review R33 M6, M8, M13)', () => {
  test('no graphic shows a colour that is none of the three; every design shows the accent, on a bar or on the graphics, never both; a graphic takes one cut-in on about three rolls in ten, never two', () => {
    let boxed = 0, cut = 0, drawn = 0;
    for (const s of specs({ ...B({ dialect: 'neue' }), n: seeds(100), variants: 'cycle' })) {
      const S = sc(s), P = choosePalette(s), gs = graphicsOf(S);
      const bars = S.items.filter((i): i is RectItem => i.kind === 'rect' && i.part === 'bar');
      for (const g of gs) { drawn++; for (const f of g.fills) expect([P.ground, P.ink, P.accent], `${S.frame} ${g.name}`).toContain(f); }
      const onBar = bars.some((b) => b.fill === P.accent), onGraphic = gs.some((g) => g.fills.includes(P.accent));
      if (P.accent !== P.ink) expect([onBar, onGraphic].filter(Boolean).length, `${S.frame} ${JSON.stringify(s.seeds)}`).toBe(1);
      expect(gs.length).toBeLessThanOrEqual(2);
      // the axis's accent disc and a disc picture take none
      if (gs.length && S.frame !== 'axis' && !(S.frame === 'typophoto' && gs.some((g) => g.cut === 'disc' && !g.plate))) { boxed++; if (gs.length > 1) cut++; }
    }
    expect(drawn).toBeGreaterThan(floor(300));
    if (FULL) expect(cut / boxed, `${cut} of ${boxed}`).toBeGreaterThan(0.22);
    if (FULL) expect(cut / boxed, `${cut} of ${boxed}`).toBeLessThan(0.38);
  }, 600000);
  test('typophoto: the picture box is 40 to 70% of the width, with a graphic and with the photo', () => {
    for (const photo of [null, { id: PHOTO, treatment: null, place: null }]) for (const s of specs({ styles: ['bauhaus'], n: seeds(25), variants: 'cycle', pick: { layout: 'typophoto' }, ...(photo ? { photo } : {}) })) {
      const S = sc(s), k = Math.max(...graphicsOf(S).map((g) => g.box.w)) / S.w;
      expect(k, `${s.format} ${JSON.stringify(s.seeds)}`).toBeGreaterThanOrEqual(0.4 - 1e-3);
      expect(k).toBeLessThanOrEqual(0.7 + 1e-3);
    }
  }, 600000);
  test('with a photo Neue draws rule, list or typophoto, the photo in its box and off the text', () => {
    const seen = new Set<string>();
    for (const s of specs({ ...B({ dialect: 'neue' }), n: seeds(40), variants: 'cycle', photo: { id: PHOTO, treatment: null, place: null } })) {
      const S = sc(s), ph = graphicsOf(S).find((g) => g.name === 'photo')!;
      seen.add(S.frame!);
      expect(ph, S.frame).toBeTruthy();
      expect(Math.min(ph.box.w, ph.box.h)).toBeGreaterThanOrEqual(0.18 * S.w - 1);
      for (const t of texts(S)) expect(overlaps(ph.quad, t.quad), `${S.frame} ${t.slot}`).toBe(false);
    }
    if (FULL) expect([...seen].sort()).toEqual(['list', 'rule', 'typophoto']);
  }, 600000);
});

describe('R33: bars and the diagonal (spec 8.13)', () => {
  test('every bar is level or upright and 14 to 64 px thick at 1080; in diagonal every item is at 45 degrees and every text item on the canvas', () => {
    const bad: string[] = [];
    let bars = 0, diag = 0;
    for (const s of specs({ styles: ['bauhaus'], n: seeds(80), variants: 'cycle', picks: 'each' })) {
      const S = sc(s);
      if (S.frame === 'diagonal') {
        diag++;
        for (const it of S.items) {
          const r = rotOf(it);
          if (it.kind === 'graphic' && it.layer === 'mark') continue;
          if (r === null || Math.abs(Math.abs(r) - Math.PI / 4) > 1e-6) bad.push(`diagonal ${it.kind} at ${r}`);
          if (it.kind === 'text' && it.quad.some(([x, y]) => x < -0.5 || y < -0.5 || x > S.w + 0.5 || y > S.h + 0.5)) bad.push('diagonal text off the canvas');
        }
        continue;
      }
      for (const it of S.items) {
        if (it.kind !== 'rect' || it.part !== 'bar') continue;
        bars++;
        if (it.xf) bad.push(`${S.frame} bar turned`);
        const t = Math.min(it.r.w, it.r.h);
        if (t < 14 - 1e-9 || t > 64 + 1e-9) bad.push(`${S.frame} bar ${t} px`);
      }
    }
    expect(bars).toBeGreaterThan(floor(500));
    expect(diag).toBeGreaterThan(floor(50));
    expect(bad.slice(0, 8)).toEqual([]);
  }, 1200000);
  test('layout.bar sets the base weight: 14 and 64 both draw legal designs whose bars are that weight or its double, held to 64', () => {
    for (const v of [14, 64]) for (const s of specs({ styles: ['bauhaus'], n: 12, variants: 'cycle', params: { 'layout.bar': v } })) {
      const S = sc(s);
      for (const it of S.items) if (it.kind === 'rect' && it.part === 'bar' && S.frame !== 'diagonal') expect([v, Math.min(64, 2 * v)]).toContain(Math.min(it.r.w, it.r.h));
    }
  }, 600000);
});

describe('R33: the forms take fixed colours in Dessau (spec 8.13)', () => {
  test('the square is drawn in accent, the triangle in accent2 and the circle in accent3', () => {
    let n = 0;
    for (const s of specs({ ...B({ dialect: 'dessau' }), n: 40, variants: 'cycle' })) {
      const S = sc(s), P = choosePalette(s);
      for (const g of S.items.filter((i): i is GraphicItem => i.kind === 'graphic' && i.name === 'trio')) {
        n++;
        expect([g.colours.sq, g.colours.tr, g.colours.ci]).toEqual([P.accent, P.accent2, P.accent3]);
        // the fills are the forms it draws: one form alone shows its own colour only
        const one = Number(g.params.one ?? 0);
        if (one) expect(g.fills.filter((f) => f !== P.ground)).toEqual([[P.accent, P.accent2, P.accent3][one - 1]]);
      }
    }
    expect(n).toBeGreaterThan(100);
  }, 600000);
  test('a library graphic that is one of the three takes its colour too, first or cut in, wherever it shows on what is under it (review R33 M5)', () => {
    let n = 0, cuts = 0;
    for (const s of specs({ ...B({ dialect: 'dessau' }), n: seeds(200), variants: 'cycle' })) {
      const S = sc(s), P = choosePalette(s);
      for (const g of graphicsOf(S)) {
        const want = ({ disc: P.accent3, tri: P.accent2 } as Record<string, string | undefined>)[g.name];
        if (!want) continue;
        const bg = g.plate ?? P.ground;
        if (contrast(want, bg) < 1.3) { expect(g.colours.a).not.toBe(bg); continue; }
        n++;
        if (g.cut) cuts++;
        expect(g.colours.a, `${S.frame} ${g.name} on ${bg}`).toBe(want);
      }
    }
    expect(n).toBeGreaterThan(floor(60));
    expect(cuts).toBeGreaterThan(floor(20));
  }, 600000);
});

describe('R33: the two fallbacks (spec 8.13)', () => {
  test('list with no data layer draws rule; typophoto with no photo and an empty Elements list draws axis', () => {
    for (const s of specs({ styles: ['bauhaus'], n: 10, variants: 'cycle', pick: { layout: 'list' } })) {
      s.text = s.text.map((l) => (l.level === 'data' ? { ...l, on: false } : l));
      expect(sc(s).frame).toBe('rule');
    }
    for (const s of specs({ styles: ['bauhaus'], n: 10, variants: 'cycle', pick: { layout: 'typophoto', elements: [] } })) expect(sc(s).frame).toBe('axis');
    // and each draws itself where it can
    for (const s of specs({ styles: ['bauhaus'], n: 5, variants: 'cycle', pick: { layout: 'typophoto' } })) expect(sc(s).frame).toBe('typophoto');
    expect(sc({ ...defaultSpec(seedSet(4)), style: 'bauhaus', pick: { ...defaultSpec().pick, layout: 'list' } }).frame).toBe('list');
  }, 600000);
});

/** Where the bars are: their rects in the order drawn. */
const barsOf = (S: Scene) => JSON.stringify(S.items.filter((i): i is RectItem => i.kind === 'rect' && i.part === 'bar').map((i) => [i.r, i.xf]));
describe('R33: the streams apart (spec 9.3, 9.4)', () => {
  test('the colour seed moves no box; the type seed moves no graphic; the graphic seed moves no text box; the mode moves nothing', () => {
    const r = runIndependence(stubMeasure, { styles: ['bauhaus'], n: seeds(40), variants: 'cycle' });
    expect(r.failures.map((f) => `${f.facet} ${f.spec.format} ${JSON.stringify(f.spec.seeds)}`).slice(0, 5)).toEqual([]);
    expect(r.typeMoved).toBeGreaterThan(0);
  }, 1200000);
  test('changing only the colour seed or only the type seed moves no bar; changing the dialect changes neither palette nor pairing', () => {
    for (const s of specs({ styles: ['bauhaus'], n: seeds(40), variants: 'cycle' })) {
      const S = sc(s);
      for (const facet of ['colour', 'type'] as const) {
        const v = structuredClone(s);
        v.seeds[facet] = (v.seeds[facet] * 31 + 7) >>> 0;
        expect(barsOf(sc(v)), facet).toBe(barsOf(S));
      }
      const [a, b] = DIALECTS.map((d) => ({ ...s, pick: { ...s.pick, dialect: d } }));
      expect(choosePalette(a).id).toBe(choosePalette(b).id);
      expect(choosePairing(a).id).toBe(choosePairing(b).id);
      expect(sc(a).palette).toBe(sc(b).palette);
      expect(sc(a).pairing).toBe(sc(b).pairing);
    }
  }, 1200000);
});

describe('R33: the variety tests of 8.0 (spec 8.13: both dialects counted, each alone 60 shuffles)', () => {
  test('300 shuffles per format: no repeat in 60, every layout, graphic, palette and pairing, no layout over 25%', () => {
    for (const f of some(['1:1', '3:4', '9:16', 'A'] as const, 4)) {
      const v = runVariety(stubMeasure, 'bauhaus', f, seeds(300, 60));
      expect(v.repeats60, f).toBe(0);
      // the coverage and the top layout's share are of 300 shuffles
      if (FULL) expect(v.pass, `${f}: ${JSON.stringify({ missing: v.missing, top: v.top, rep: v.repeats60 })}`).toEqual({ sixty: true, coverage: true, share: true });
    }
  }, 1200000);
  test('each dialect alone: no repeat in 60 shuffles', () => {
    for (const d of DIALECTS) for (const f of some(['1:1', '3:4', '9:16', 'A'] as const, 4, 1 + DIALECTS.indexOf(d))) {
      const v = runVariety(stubMeasure, 'bauhaus', f, 60, undefined, { dialect: d });
      expect(v.pass.sixty, `${d} ${f} ${v.repeats60}`).toBe(true);
    }
  }, 1200000);
});

describe('R33: trio and elbow (spec 8.13, 8.0)', () => {
  const boxes = [{ x: 10, y: 20, w: 600, h: 300 }, { x: 0, y: 0, w: 200, h: 700 }, { x: 5, y: 5, w: 400, h: 400 }];
  const inside = (prims: Prim[], R: { x: number; y: number; w: number; h: number }) => prims.every((p) => {
    if (p.t === 'clip' || p.t === 'line') return true;
    const b = shapeBounds(p);
    return b.x >= R.x - 0.01 && b.y >= R.y - 0.01 && b.x + b.w <= R.x + R.w + 0.01 && b.y + b.h <= R.y + R.h + 0.01;
  });
  for (const [name, geom] of [['trio', trioGeom], ['elbow', elbowGeom]] as const) {
    test(`${name}: three parameters or more; inside its box at both ends of every parameter, with every other at each end`, () => {
      const G = GRAPHICS[name], keys = Object.keys(G.params);
      expect(keys.length).toBeGreaterThanOrEqual(3);
      // trio's lone forms too (`one`, the layout's: 1 the square, 2 the triangle, 3 the circle)
      for (const one of name === 'trio' ? [0, 1, 2, 3] : [0])
        for (const R of boxes) for (const k of keys) for (const end of ['min', 'max'] as const) for (const rest of ['min', 'def', 'max'] as const) {
          const p: Record<string, number> = { ...Object.fromEntries(keys.map((x) => [x, G.params[x][rest]])), one };
          p[k] = G.params[k][end];
          const g = geom(R, p);
          expect(g.prims.length, `${name} ${k}=${end}`).toBeGreaterThan(0);
          expect(inside(g.prims, R), `${name} ${k}=${end} rest ${rest} one ${one} in ${JSON.stringify(R)}`).toBe(true);
        }
    });
  }
  test('both are in the library, in the Elements families 8.13 gives, and hold no text item: on the Scene no text lies over one (review R33 S3)', () => {
    expect(GRAPHICS.trio && GRAPHICS.elbow).toBeTruthy();
    expect(BH_GRAPHICS).toHaveLength(16);
    expect(DESSAU_GRAPHICS).toHaveLength(12);
    expect(NEUE_GRAPHICS).toHaveLength(10);
    let n = 0;
    for (const s of specs({ styles: ['bauhaus'], n: seeds(30), variants: 'cycle', picks: 'each' })) {
      const S = sc(s);
      for (const g of graphicsOf(S).filter((i) => i.name === 'trio' || i.name === 'elbow')) {
        n++;
        for (const t of texts(S)) expect(overlaps(g.quad, t.quad), `${S.frame} ${s.format}: ${t.slot} over ${g.name}`).toBe(false);
      }
    }
    expect(n).toBeGreaterThan(floor(50));
  }, 600000);
});

describe('R33: palettes and pairings (spec 5, 5.1, 6, 8.13)', () => {
  test('at least 8 palettes; every form, its roles completed, passes the contrast rule of 5; each carries its computed tags on the Movement shelf', () => {
    expect(BAUHAUS.length).toBeGreaterThanOrEqual(8);
    for (const p of BAUHAUS) {
      const lib = LIBRARY.find((x) => x.id === p.id)!;
      expect(lib.shelf, p.id).toBe('movement');
      expect(lib.style).toBe('bauhaus');
      for (const mode of ['light', 'dark'] as const) {
        const F = lib[mode];
        expect(contrast(F.ink, F.ground), `${p.id} ${mode}`).toBeGreaterThanOrEqual(4.5);
        expect(F.accent && F.accent2 && F.accent3 && F.gradient, `${p.id} ${mode} completed`).toBeTruthy();
        expect(formOf(p, mode).ground).toBe(p[mode].ground);
      }
      expect(lib.tags).toEqual(tagsOf(roleColours(p.light), p.light));
      expect(lib.tags.length).toBeGreaterThan(0);
    }
  });
  test('at least 8 pairings, each passing 9.2 here; the default draws from the core fonts only', () => {
    expect(PAIRINGS.bauhaus.length).toBeGreaterThanOrEqual(8);
    expect(facesOf(defaultPairing('bauhaus')).every(isCoreFace)).toBe(true);
    const r = runInvariants(stubMeasure, { styles: ['bauhaus'], n: 4, pairings: true, variants: 'cycle' });
    expect(fails(r)).toEqual([]);
    expect(r.pairings).toEqual(PAIRINGS.bauhaus.map((p) => p.id).sort());
  }, 600000);
});

describe('R33: moods (spec 10.4)', () => {
  const counter = (start = 1000) => { let n = start; return () => ++n; };
  const moodSpec = (mood: Mood, i: number): Spec => { const d = defaultSpec(seedSet(i)); return moodLayout({ ...d, pick: { ...d.pick, mood, energy: 'bold' } }); };
  test('the recipes as the table of 10.4 scales them', () => {
    // (Geometric as R34 scales it: De Stijl joins at 10)
    expect(recipeOf('geometric').lines.map((l) => [l.style, l.dialect, l.w])).toEqual([['swiss', 'zurich', 19.2], ['swiss', 'now', 9.6], ['swiss', 'basel', 9.6], ['brutal', 'heavy', 9.6], ['tiles', null, 12], ['bauhaus', 'dessau', 10], ['destijl', null, 10], ['constructivist', null, 10], ['artdeco', null, 10]]);
    expect(recipeOf('clean').lines.map((l) => [l.style, l.dialect, l.w])).toEqual([['swiss', 'zurich', 40], ['swiss', 'programme', 24], ['swiss', 'basel', 16], ['bauhaus', 'neue', 20]]);
    expect(recipeOf('textonly').lines.map((l) => [l.style, l.dialect, l.w, l.layouts?.length ?? null])).toEqual([['brutal', 'heavy', 38.25, 10], ['swiss', 'zurich', 34, 7], ['brutal', 'raw', 12.75, null], ['bauhaus', 'neue', 15, 3]]);
  });
  test('Geometric draws Dessau within 6 points of 10 in 100, Clean Neue within 6 of 20, Text only Neue within 6 of 15, over 600 shuffles', () => {
    for (const [m, d, want] of [['geometric', 'dessau', 10], ['clean', 'neue', 20], ['textonly', 'neue', 15]] as const) {
      let s = moodSpec(m, 5), t = 0;
      for (let i = 0; i < 600; i++) { s = shuffle(s, NO_LOCKS, counter(i * 10 + 13)); if (s.style === 'bauhaus' && s.pick.dialect === d) t++; }
      const pct = (t / 600) * 100;
      expect(Math.abs(pct - want), `${m}: ${d} in ${pct.toFixed(1)} of 100`).toBeLessThanOrEqual(6);
    }
  }, 600000);
  test('Text only: no graphic item in 300 designs, Neue in its three layouts only', () => {
    let s = moodSpec('textonly', 7), neue = 0;
    for (let i = 0; i < seeds(300, 40); i++) {
      s = shuffle(s, NO_LOCKS, counter(i * 10 + 17));
      const S = sc(s);
      expect(S.items.filter((x) => x.kind === 'graphic' && x.layer !== 'ground' && x.layer !== 'mark').map((x) => (x as GraphicItem).name), `${s.style} ${S.frame}`).toEqual([]);
      if (s.style === 'bauhaus') { neue++; expect(['axis', 'rule', 'list']).toContain(S.frame); }
    }
    if (FULL) expect(neue).toBeGreaterThan(20);
  }, 1200000);
  test('Text only with a photo: Neue stays in axis, rule and list, the photo in its box and no other graphic (review R33 E1)', () => {
    let s = moodSpec('textonly', 7), neue = 0;
    for (let i = 0; i < 300; i++) {
      s = { ...shuffle(s, NO_LOCKS, counter(i * 10 + 17)), photo: { id: PHOTO, treatment: null, place: null } };
      if (s.style !== 'bauhaus') continue;
      neue++;
      const S = sc(s);
      expect(['axis', 'rule', 'list']).toContain(S.frame);
      expect(S.layout).not.toBe('fallback');
      expect(graphicsOf(S).map((g) => g.name)).toEqual(['photo']);
    }
    expect(neue).toBeGreaterThan(20);
  }, 1200000);
  test('Geometric narrows Bauhaus to its lines, dots, circles and shapes: both new graphics among them', () => {
    const s = moodSpec('geometric', 1), all = [...DESSAU_LAYOUTS, ...NEUE_LAYOUTS];
    expect(all).toHaveLength(8);
    let saw = false;
    let x = s;
    for (let i = 0; i < 200 && !saw; i++) { x = shuffle(x, NO_LOCKS, counter(i * 7 + 3)); if (x.style === 'bauhaus') { saw = true; expect(x.pick.elements).toEqual(expect.arrayContaining(['trio', 'elbow'])); } }
    expect(saw).toBe(true);
  });
});
