/**
 * Row R25 (Swiss: Basel, Programme, Now; spec 8.1). The Done-when lines tested on the stub measure: each dialect's
 * three layouts through 9.2 in every format and mode with and without a photo and with 1, 3 and 8 title words; each
 * dialect alone through the 60-shuffle test and Swiss through the variety tests counting all four; 9.3 with the
 * dialect unpinned; the dialects' shares in 600 unpinned shuffles; Basel's glyph, accent and graphic count; Programme's
 * series, level grid and lower-case title; Now's blends and width contrast; no blend outside Now; eight layers of
 * every level in each dialect; each dialect's default pairing from the core fonts. The Dialect control in the app is
 * tested in the browser (tools/appcheck.py, run by `npm run smoke`), and so is the layer run with the real fonts.
 */
import { beforeAll, describe, expect, test } from 'vitest';
import { choosePairing, choosePalette, partCtx, resolvePairing, solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { check } from '../src/engine/invariants';
import { runIndependence, runInvariants, runLayers, runVariety, shuffleSeeds, varietyBase } from '../src/engine/proof';
import { defaultSpec, lead, type Dialect, type Spec } from '../src/engine/spec';
import { STYLES } from '../src/engine/styles';
import { DIALECT_ODDS, swissDialectOf, swissLayout, SWISS_ALL_LAYOUTS, SWISS_LAYOUTS_OF } from '../src/engine/parts/layout/swiss';
import { BASEL_GRAPHICS, NOW_GRAPHICS, progTerm, SERIES_KEYS, seriesValue, PROGRESSIONS } from '../src/engine/parts/graphics/swiss-dialects';
import { SWISS_GRAPHICS } from '../src/engine/parts/graphics/swiss';
import { registerPhoto, testPhoto } from '../src/engine/photo';
import { GRAPHICS } from '../src/engine/graphics';
import { FORMAT_LIST } from '../src/engine/formats';
import { contrast, needRatio } from '../src/engine/colour';
import { inkOf } from '../src/engine/invariants';
import { bounds, overlaps } from '../src/engine/geom';
import { rng, skip } from '../src/engine/rng';
import { clock } from '../src/engine/graphics/clock';
import { CORE_FONTS, defaultPairing, faceKey, facesOf, isCoreFace, PAIRINGS } from '../src/data/pairings';
import { formOf } from '../src/data/palettes';
import type { GraphicItem, Item, Scene, TextItem } from '../src/engine/scene';
import { Raster } from './raster';

beforeAll(() => { registerPhoto(testPhoto('test-portrait', 3000, 4000, 7)); });

const DIALECTS: Dialect[] = ['zurich', 'basel', 'programme', 'now'];
const NEW: Dialect[] = ['basel', 'programme', 'now'];
const swiss = (i: number, dialect: Dialect | null, base = 0x2525): Spec => {
  const s = defaultSpec(shuffleSeeds(i, base));
  s.style = 'swiss'; s.format = FORMAT_LIST[i % 4]; s.mode = Math.floor(i / 4) % 2 ? 'dark' : 'light'; s.pick.dialect = dialect;
  return s;
};
const planOf = (s: Spec, sc: Scene) => swissLayout.plan(partCtx(s, stubMeasure, choosePalette(s), choosePairing(s), sc.layout === 'fallback' ? -1 : Number(sc.layout.slice(1))))!;
const texts = (sc: Scene) => sc.items.filter((i): i is TextItem => i.kind === 'text');
const graphics = (sc: Scene) => sc.items.filter((i): i is GraphicItem => i.kind === 'graphic' && i.layer !== 'ground' && i.layer !== 'mark' && !i.pass);
const isBlend = (g: Item) => g.kind === 'graphic' && g.name === 'shade' && Math.round(Number(g.params.render)) === 4;
const show = (fs: unknown[]) => fs.slice(0, 3).map((f) => JSON.stringify(f)).join('\n');

describe('the three dialects\' layouts through 9.2 (spec 8.1, 9.2)', () => {
  test('21 layouts: Zurich\'s twelve and three in each new dialect; each layout names its dialect', () => {
    expect(SWISS_ALL_LAYOUTS).toHaveLength(21);
    for (const d of NEW) expect(SWISS_LAYOUTS_OF[d], d).toHaveLength(3);
    for (const d of DIALECTS) for (const l of SWISS_LAYOUTS_OF[d]!) expect(swissDialectOf({ ...defaultSpec(), pick: { ...defaultSpec().pick, layout: l, dialect: d === 'zurich' ? 'now' : 'zurich' } }), l).toBe(d);
  });
  for (const d of NEW) for (const layout of SWISS_LAYOUTS_OF[d]!) {
    test(`${d} ${layout}: 9.2 over 200 seeds in every format and mode, with and without a photo, with 1, 3 and 8 title words`, () => {
      for (const photo of [null, { id: 'test-portrait', treatment: null, place: null }]) {
        // the cycle of text variants gives every seed set one of: all slots with 1, 3 or 8 title words, each slot alone
        const r = runInvariants(stubMeasure, { styles: ['swiss'], n: 200, variants: 'cycle', pick: { layout, dialect: d }, ...(photo ? { photo } : {}) });
        expect(r.count).toBe(200 * 4 * 2);
        expect(r.failures.slice(0, 2), `${layout} ${photo ? 'with' : 'without'} a photo`).toEqual([]);
        // it is drawn: no more than one design in ten falls back to the layout's fallback form
        expect(r.fallbacks / r.count, `${layout} fallbacks`).toBeLessThan(0.1);
      }
    }, 600000);
  }
});

describe('variety (spec 8.0, 8.1)', () => {
  test('each dialect alone passes the 60-shuffle test in 10 windows per format and shows its whole lists in 300', () => {
    for (const d of DIALECTS) for (const f of ['1:1', '3:4', '9:16'] as const) {
      const v = runVariety(stubMeasure, 'swiss', f, 300, undefined, { dialect: d });
      console.log(`variety swiss ${d} ${f} (stub): repeats in 60 ${v.repeats60}; missing ${JSON.stringify(v.missing)}; top layout ${v.top.layout} ${(v.top.share * 100).toFixed(0)}%`);
      expect(v.pass.sixty, `${d} ${f}`).toBe(true);
      expect(v.missing, `${d} ${f}`).toEqual({ layouts: [], graphics: [], palettes: [], pairings: [] });
      for (let w = 0; w < 10; w++) expect(runVariety(stubMeasure, 'swiss', f, 60, undefined, { dialect: d }, { base: varietyBase(f, w + 31) }).repeats60, `${d} ${f} window ${w}`).toBe(0);
    }
  }, 900000);
  test('the dialects\' lists: Basel 10 graphics and Now 16 of the Swiss list, Programme every Swiss graphic', () => {
    const g = STYLES.swiss.parts.graphics;
    expect(g.vocabOf!.basel).toEqual(BASEL_GRAPHICS);
    expect(g.vocabOf!.now).toEqual(NOW_GRAPHICS);
    expect(g.vocabOf!.programme).toEqual(SWISS_GRAPHICS);
    for (const n of [...BASEL_GRAPHICS, ...NOW_GRAPHICS]) expect(SWISS_GRAPHICS).toContain(n);
    expect(BASEL_GRAPHICS).toHaveLength(10);
    expect(NOW_GRAPHICS).toHaveLength(16);
  });
  test('in 600 unpinned shuffles the dialects fall within 6 points of 40, 25, 20 and 15 in 100, and each draws its own layouts', () => {
    const n: Record<string, number> = {};
    for (let i = 0; i < 600; i++) {
      const s = swiss(i, null, 0x600d), sc = solve(s, stubMeasure).scene, d = swissDialectOf(s);
      n[d] = (n[d] ?? 0) + 1;
      expect(SWISS_LAYOUTS_OF[d], `${d} drew ${sc.frame}`).toContain(sc.frame);
      expect(planOf(s, sc).dialect).toBe(d);
    }
    console.log('dialects in 600 unpinned shuffles:', JSON.stringify(n));
    for (const [d, w] of DIALECT_ODDS) expect(Math.abs((100 * (n[d] ?? 0)) / 600 - w), `${d}: ${n[d]} of 600`).toBeLessThanOrEqual(6);
  }, 300000);
});

describe('9.3 with the dialect unpinned', () => {
  test('changing the layout seed changes neither the palette nor the pairing; the colour and type seeds move no box', () => {
    const ds = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const s = swiss(i, null, 0x9393), sc = solve(s, stubMeasure).scene;
      ds.add(swissDialectOf(s));
      for (const salt of [1, 2, 3]) {
        const t = structuredClone(s);
        t.seeds.layout = (s.seeds.layout * 31 + salt * 7919) >>> 0;
        const sc2 = solve(t, stubMeasure).scene;
        expect([sc2.palette, sc2.pairing], JSON.stringify(t.seeds)).toEqual([sc.palette, sc.pairing]);
        ds.add(swissDialectOf(t));
      }
    }
    // the layout seeds above drew every dialect
    expect([...ds].sort()).toEqual([...DIALECTS].sort());
    const r = runIndependence(stubMeasure, { styles: ['swiss'], n: 120, variants: 'cycle' });
    expect(r.failures.slice(0, 3)).toEqual([]);
    // and in each dialect pinned
    for (const d of NEW) {
      const q = runIndependence(stubMeasure, { styles: ['swiss'], n: 40, variants: 'cycle', pick: { dialect: d } });
      expect(q.failures.slice(0, 3), d).toEqual([]);
    }
  }, 600000);
});

describe('Basel (spec 8.1)', () => {
  const N = 300;
  const designs = () => Array.from({ length: N }, (_, i) => { const s = swiss(i, 'basel', 0xba5e); s.marks = 'off'; return { s, sc: solve(s, stubMeasure).scene }; });
  test('the glyph is the title\'s first letter or figure and does not change with the type seed', () => {
    let letters = 0;
    for (const { s, sc } of designs()) {
      const g = sc.items.find((i): i is GraphicItem => i.kind === 'graphic' && i.name === 'glyph');
      if (sc.frame !== 'letter') { expect(g).toBeUndefined(); continue; }
      expect(g, JSON.stringify(s.seeds)).toBeDefined();
      letters++;
      const t = lead(s.text, 'title');
      if (t && t.on && String(t.v).trim()) expect(g!.params.char).toBe(String(t.v).trim().match(/[\p{L}\p{N}]/u)![0]);
      for (const salt of [5, 9, 13]) {
        const u = structuredClone(s);
        u.seeds.type = (s.seeds.type * 17 + salt) >>> 0;
        const g2 = solve(u, stubMeasure).scene.items.find((i): i is GraphicItem => i.kind === 'graphic' && i.name === 'glyph')!;
        expect([g2.params, g2.box, g2.colours]).toEqual([g!.params, g!.box, g!.colours]);
      }
      expect(g!.params.size).toBeGreaterThanOrEqual(0.9);
      expect(g!.params.size).toBeLessThanOrEqual(1.6);
    }
    expect(letters).toBeGreaterThan(60);
  }, 300000);
  test('the accent is on one Scene item at most, none where the ground is the loud colour; no design has a third graphic', () => {
    let some = 0;
    for (const { s, sc } of designs()) {
      const P = choosePalette(s);
      if (P.accent === P.ink || P.accent === P.ground) continue;
      const hit = sc.items.filter((it) => (it.kind === 'text' ? [...inkOf(it), ...(typeof it.fill === 'string' ? [it.fill] : [])] : it.kind === 'rect' ? [typeof it.fill === 'string' ? it.fill : ''] : [...it.fills, ...Object.values(it.colours)]).includes(P.accent));
      expect(hit.length, `${sc.frame} ${JSON.stringify(s.seeds)}: ${hit.map((h) => (h.kind === 'graphic' ? h.name : h.kind)).join(', ')}`).toBeLessThanOrEqual(1);
      if (hit.length) some++;
      const gs = graphics(sc).filter((g) => !g.yields);
      expect(gs.length, `${sc.frame} ${gs.map((g) => g.name).join('+')}`).toBeLessThanOrEqual(2);
    }
    expect(some).toBeGreaterThan(30);
  }, 300000);
  test('no tilt; a quarter turn about one roll in six; contrast sets the title oversize, the others no oversize class', () => {
    let quarter = 0;
    for (const { s, sc } of designs()) {
      expect(sc.transform).not.toBe('tilt');
      if (sc.transform === 'quarter') quarter++;
      const p = planOf(s, sc);
      expect(p.size === 'oversize', sc.frame).toBe(sc.frame === 'contrast');
    }
    expect(Math.abs(quarter / N - 1 / 6)).toBeLessThan(0.06);
  }, 300000);
});

describe('Programme (spec 8.1)', () => {
  const N = 300;
  test('the cells of a series differ in one parameter only and that parameter follows its progression; the accent marks one cell', () => {
    let series = 0, stepped = 0;
    const progs = new Set<number>();
    for (let i = 0; i < N; i++) {
      const s = swiss(i, 'programme', 0x9a9e), sc = solve(s, stubMeasure).scene;
      const cells = sc.items.filter((it): it is GraphicItem => it.kind === 'graphic' && typeof it.params._k === 'number');
      if (!cells.length) continue;
      series++;
      expect(cells.length).toBeGreaterThanOrEqual(3);
      expect(cells.length).toBeLessThanOrEqual(36);
      expect(new Set(cells.map((c) => c.name)).size).toBe(1);
      const step = String(cells[0].params._step), R = GRAPHICS[cells[0].name].params[step];
      const strip = (p: GraphicItem['params']) => Object.fromEntries(Object.entries(p).filter(([k]) => !(SERIES_KEYS as readonly string[]).includes(k) && k !== step));
      for (const c of cells) {
        // the same graphic, the same seed, every parameter but the stepped one equal
        expect(strip(c.params), `${sc.frame} ${JSON.stringify(s.seeds)}`).toEqual(strip(cells[0].params));
        expect(c.seed).toBe(cells[0].seed);
        if (!step) continue;
        const prog = Number(c.params._prog), k = Number(c.params._k), n = Number(c.params._n);
        expect(c.params[step], `${step} at ${k} of ${n}, ${PROGRESSIONS[prog]}`).toBeCloseTo(seriesValue(R, prog, k, n), 9);
      }
      if (step) {
        stepped++;
        progs.add(Number(cells[0].params._prog));
        // the values follow the progression: ordered as its terms are, first at the range's least, last at its most
        const byK = [...cells].sort((a, b) => Number(a.params._k) - Number(b.params._k));
        for (let j = 1; j < byK.length; j++) expect(Number(byK[j].params[step])).toBeGreaterThanOrEqual(Number(byK[j - 1].params[step]) - 1e-9);
      }
      // the accent on one cell, the exception in the row
      const P = choosePalette(s);
      if (P.accent !== P.ink) expect(cells.filter((c) => c.colours.a === P.accent).length).toBe(1);
    }
    expect(series).toBeGreaterThan(250);
    expect(stepped).toBeGreaterThan(200);
    expect([...progs].sort()).toEqual([0, 1, 2, 3]);
    // the terms of each progression
    expect([0, 1, 2, 3].map((k) => progTerm(0, k, 4))).toEqual([0, 1 / 3, 2 / 3, 1]);
    expect([0, 1, 2, 3].map((k) => progTerm(1, k, 4))).toEqual([0, 1 / 7, 3 / 7, 1]);
    expect([0, 1, 2, 3, 4].map((k) => progTerm(2, k, 5))).toEqual([0, 1 / 7, 2 / 7, 4 / 7, 1]);
    expect(progTerm(3, 1, 3)).toBeCloseTo(Math.SQRT2 - 1, 12);
  }, 300000);
  test('no item is turned; the title is never oversize and is lower case', () => {
    let titles = 0;
    for (let i = 0; i < N; i++) {
      const s = swiss(i, 'programme', 0x9a9f);
      s.params = i % 3 === 0 ? { 'layout.size': 'oversize', 'layout.transform': i % 2 ? 'quarter' : 'tilt' } : {};
      const sc = solve(s, stubMeasure).scene;
      expect(sc.transform).toBe('none');
      for (const it of sc.items) {
        if (it.kind === 'graphic') { expect(it.frame?.rot ?? 0).toBe(0); expect(it.xf?.rot ?? 0).toBe(0); }
        else expect(it.xf?.rot ?? 0).toBe(0);
      }
      expect(planOf(s, sc).size).not.toBe('oversize');
      for (const t of texts(sc).filter((x) => x.slot === 'title')) {
        titles++;
        for (const r of t.runs) expect(r.s).toBe(r.s.toLocaleLowerCase());
        // small and even: never past the normal class's start
        expect(t.px).toBeLessThanOrEqual(Math.round(1080 * 0.15 * 0.58));
      }
    }
    expect(titles).toBeGreaterThan(150);
  }, 300000);
});

/** Rasterise a blend under a text item's ink box and read every pixel there against the text's inks (spec 5 on pixels). */
function blendLow(sc: Scene, g: GraphicItem, t: TextItem): { n: number; low: number; worst: number } {
  const B = bounds(t.quad), R = new Raster(sc.w, sc.h, sc.ground);
  GRAPHICS.shade.draw(R as unknown as CanvasRenderingContext2D, g, skip(rng(g.seed), g.skip), clock(null));
  const box = g.box, need = needRatio(t.px);
  let n = 0, low = 0, worst = Infinity;
  for (let y = Math.max(0, Math.floor(B.y)); y < Math.min(sc.h, Math.ceil(B.y + B.h)); y++) for (let x = Math.max(0, Math.floor(B.x)); x < Math.min(sc.w, Math.ceil(B.x + B.w)); x++) {
    if (x < box.x || x >= box.x + box.w || y < box.y || y >= box.y + box.h) continue;
    const i = (y * R.w + x) * 3, hex = '#' + [R.px[i], R.px[i + 1], R.px[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
    n++;
    const c = Math.min(...inkOf(t).map((k) => contrast(k, hex)));
    worst = Math.min(worst, c);
    if (c < need - 1e-6) low++;
  }
  return { n, low, worst };
}

describe('Now (spec 8.1)', () => {
  const N = 300;
  test('no ground item is a blend; every blend sits inside a shape in a box of the layout\'s, never the whole page; text over a blend passes contrast on pixels', () => {
    let blends = 0, over = 0;
    const lows: string[] = [];
    for (let i = 0; i < N; i++) {
      const s = swiss(i, 'now', 0x7070), sc = solve(s, stubMeasure).scene;
      for (const it of sc.items) if (it.kind === 'rect') expect(typeof it.fill, 'a rect of a blend').toBe('string');
      for (const g of sc.items.filter(isBlend) as GraphicItem[]) {
        blends++;
        expect(g.layer).not.toBe('ground');
        // the shade draws its blend inside one of its shapes, clipped to the box; the box is never the whole canvas
        expect(Math.round(Number(g.params.shape))).toBeGreaterThanOrEqual(0);
        expect(g.box.w * g.box.h, `${sc.frame} blend box`).toBeLessThan(sc.w * sc.h * 0.98);
        // the blend runs between the palette's gradient stops
        const P = choosePalette(s), grad = P.gradient ?? [];
        expect([g.colours.a, g.colours.ink]).toEqual([grad[0], grad[grad.length - 1]]);
        for (const t of texts(sc)) {
          if (!overlaps(g.quad, t.quad) || sc.transform !== 'none' || g.frame) continue;
          over++;
          const r = blendLow(sc, g, t);
          if (r.low) lows.push(`${t.slot}.${t.part} ${r.worst.toFixed(2)} ${JSON.stringify(s.seeds)}`);
        }
      }
    }
    console.log(`Now: ${blends} blends in ${N} designs, ${over} text items over one, read on pixels`);
    expect(blends).toBeGreaterThan(40);
    expect(lows, lows.slice(0, 3).join('\n')).toEqual([]);
  }, 300000);
  test('a title of two words or more uses the pairing\'s narrow and wide where it has them (the display weight against the text weight where it has neither)', () => {
    const both = PAIRINGS.swiss.filter((p) => p.narrow && p.wide), none = PAIRINGS.swiss.filter((p) => !p.narrow && !p.wide);
    expect(both.length).toBeGreaterThanOrEqual(4);
    let n = 0, m = 0;
    for (let i = 0; i < 120; i++) {
      const s = swiss(i, 'now', 0x7171);
      const p = i % 2 ? both[i % both.length] : none[i % none.length];
      s.pick.pairing = p.id;
      const sc = solve(s, stubMeasure).scene, ts = texts(sc).filter((t) => t.slot === 'title');
      const words = String(lead(s.text, 'title')?.v ?? '').trim().split(/\s+/).filter(Boolean).length;
      if (words < 2 || !ts.length || sc.layout === 'fallback') continue;
      const fams = new Set(ts.map((t) => `${t.font.family}|${t.font.weight}`));
      if (i % 2) { n++; expect([...fams].sort(), JSON.stringify(s.seeds)).toEqual([`${p.narrow!.family}|${p.narrow!.weight}`, `${p.wide!.family}|${p.wide!.weight}`].sort()); }
      else { m++; expect([...fams].sort()).toEqual([`${p.display.family}|${p.display.weight}`, `${p.text.family}|${p.text.weight}`].sort()); }
    }
    expect(n).toBeGreaterThan(20);
    expect(m).toBeGreaterThan(20);
  }, 300000);
});

describe('no blend outside Now (spec 8.0, 8.1)', () => {
  for (const d of ['zurich', 'basel', 'programme'] as Dialect[]) test(`${d} draws no blend in 300 shuffles`, () => {
    let shades = 0;
    for (let i = 0; i < 300; i++) {
      const s = swiss(i, d, 0xb1e0);
      // shade asked for by hand where the dialect takes a hand pick, so the renders are seen
      if (i % 3 === 0) s.pick.motif = 'shade';
      const sc = solve(s, stubMeasure).scene;
      for (const it of sc.items) {
        expect(isBlend(it), `${d} ${sc.frame} ${JSON.stringify(s.seeds)}`).toBe(false);
        if (it.kind === 'rect') expect(typeof it.fill).toBe('string');
        if (it.kind === 'graphic' && it.name === 'shade') shades++;
      }
    }
    expect(shades).toBeGreaterThan(20);
  }, 300000);
});

/** Swiss's flagged-share ceiling (tests/layers.test.ts, tools/smoke.py: 9%). */
const SWISS_CEILING = 0.09;
describe('text layers in each dialect (spec 8.6)', () => {
  for (const d of DIALECTS) test(`${d}: 1 to 8 layers of every level over 200 lists, 9.2 holds, every layer drawn or flagged, under ${SWISS_CEILING * 100}% flagged`, () => {
    const r = runLayers(stubMeasure, { styles: ['swiss'], n: 200, dialect: d });
    console.log(`layers swiss ${d} (stub): ${r.flagged} of ${r.layers} flagged, ${r.fallbacks} fallbacks`);
    expect(r.failures, show(r.failures)).toEqual([]);
    expect(r.drawnOrFlagged).toEqual([]);
    expect(r.layerFallbacks).toEqual([]);
    expect(r.flagged / r.layers).toBeLessThan(SWISS_CEILING);
  }, 600000);
});

describe('fonts (spec 6)', () => {
  test('each dialect\'s default pairing draws offline from the core fonts', () => {
    const core = (p: { display: unknown }) => facesOf(p as never).every(isCoreFace);
    for (const d of DIALECTS) for (const layout of SWISS_LAYOUTS_OF[d]!) for (let i = 0; i < 8; i++) {
      const s = swiss(i, d, 0xf0f0);
      s.pick.layout = layout;
      // only the core faces loaded: the wanted pairing falls back to the default
      const use = resolvePairing(s, core);
      const sc = solve(s, stubMeasure, use).scene;
      expect(sc.pairing).toBe(defaultPairing('swiss').id);
      expect(sc.faces.filter((k) => !CORE_FONTS.some((c) => faceKey(c) === k)), `${d} ${layout}`).toEqual([]);
      expect(check(sc), `${d} ${layout}`).toEqual([]);
    }
    // the default pairing with the dialect's roles is all core: nothing to fetch
    for (const d of DIALECTS) {
      const s = swiss(0, d);
      s.pick.pairing = defaultPairing('swiss').id;
      expect(facesOf(choosePairing(s)).every(isCoreFace), d).toBe(true);
    }
  });
  test('the faces of the roles a dialect draws are fetched with the pairing, and only where it is drawn', () => {
    const p = PAIRINGS.swiss.find((x) => x.narrow && x.wide)!;
    const at = (d: Dialect) => { const s = swiss(1, d); s.pick.pairing = p.id; return new Set(facesOf(choosePairing(s)).map(faceKey)); };
    for (const f of [p.labels!, p.narrow!, p.wide!]) expect(at('now').has(faceKey(f))).toBe(true);
    expect(at('programme').has(faceKey(p.labels!))).toBe(true);
    expect(at('programme').has(faceKey(p.narrow!))).toBe(false);
    for (const d of ['zurich', 'basel'] as Dialect[]) for (const f of [p.narrow!, p.wide!]) expect(at(d).has(faceKey(f)), d).toBe(false);
    // a Scene records every face it measured: none it would not have fetched
    for (const d of DIALECTS) for (let i = 0; i < 12; i++) {
      const s = swiss(i, d, 0xfe7c);
      s.pick.pairing = p.id;
      const sc = solve(s, stubMeasure).scene, fetched = new Set(facesOf(choosePairing(s)).map(faceKey));
      expect(sc.faces.filter((k) => !fetched.has(k)), `${d} ${sc.frame}`).toEqual([]);
    }
  });
  test('the palette forms all carry a gradient for Now (spec 5)', () => {
    for (const p of STYLES.swiss.parts.palette.list) for (const md of ['light', 'dark'] as const) expect(formOf(p, md).gradient?.length ?? 0, p.id).toBeGreaterThanOrEqual(2);
  });
});
