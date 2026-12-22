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
import { layerMix, runIndependence, runInvariants, runLayers, runVariety, shuffleSeeds, varietyBase } from '../src/engine/proof';
import { defaultSpec, lead, type Dialect, type Spec } from '../src/engine/spec';
import { STYLES } from '../src/engine/styles';
import { swissDialectOf, swissLayout, SWISS_ALL_LAYOUTS, SWISS_LAYOUTS_OF } from '../src/engine/parts/layout/swiss';
import { BASEL_GRAPHICS, NOW_GRAPHICS, loudGround, progTerm, SERIES_KEYS, seriesValue, PROGRESSIONS } from '../src/engine/parts/graphics/swiss-dialects';
import { SWISS_GRAPHICS } from '../src/engine/parts/graphics/swiss';
import { registerPhoto, testPhoto } from '../src/engine/photo';
import { GRAPHICS } from '../src/engine/graphics';
import { seriesParams } from '../src/engine/graphics/types';
import { FORMAT_LIST } from '../src/engine/formats';
import { contrast, needRatio } from '../src/engine/colour';
import { inkOf } from '../src/engine/invariants';
import { bounds, overlaps, unapply } from '../src/engine/geom';
import { formOf as formOf2, grown, rectClearOf } from '../src/engine/graphics/form';
import { rng, skip } from '../src/engine/rng';
import { clock } from '../src/engine/graphics/clock';
import { CORE_FONTS, defaultPairing, faceKey, facesOf, isCoreFace, PAIRINGS } from '../src/data/pairings';
import { formOf } from '../src/data/palettes';
import type { GraphicItem, Item, Scene, TextItem } from '../src/engine/scene';
import { Raster } from './raster';
import { floor, FULL, LISTS, seeds, some } from './tier';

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
        const r = runInvariants(stubMeasure, { styles: ['swiss'], n: seeds(200), variants: 'cycle', pick: { layout, dialect: d }, ...(photo ? { photo } : {}) });
        expect(r.count).toBe(seeds(200) * 4 * 2);
        expect(r.failures.slice(0, 2), `${layout} ${photo ? 'with' : 'without'} a photo`).toEqual([]);
        // it is drawn: no more than one design in ten falls back to the layout's fallback form
        if (FULL) expect(r.fallbacks / r.count, `${layout} fallbacks`).toBeLessThan(0.1);
      }
    }, 600000);
  }
});

describe('variety (spec 8.0, 8.1)', () => {
  test('each dialect alone passes the 60-shuffle test in 10 windows per format and shows its whole lists in 300', () => {
    // every format, A included (spec 8.0: each format from its own base; review R25 M1)
    // at small each dialect in one format of the four, a different one each, and no further window
    for (const d of DIALECTS) for (const f of some(['1:1', '3:4', '9:16', 'A'] as const, 4, DIALECTS.indexOf(d))) {
      const v = runVariety(stubMeasure, 'swiss', f, seeds(300, 60), undefined, { dialect: d });
      console.log(`variety swiss ${d} ${f} (stub): repeats in 60 ${v.repeats60}; missing ${JSON.stringify(v.missing)}; top layout ${v.top.layout} ${(v.top.share * 100).toFixed(0)}%`);
      expect(v.pass.sixty, `${d} ${f}`).toBe(true);
      // the lists and the top layout's share are of 300 shuffles
      if (FULL) expect(v.missing, `${d} ${f}`).toEqual({ layouts: [], graphics: [], palettes: [], pairings: [] });
      // R24 Done-when: none of Zurich's 12 layouts takes more than 25% of 300 (review bundle 9 S5: the unpinned Swiss
      // variety test reads 21 layouts of four dialects since R25)
      if (FULL && d === 'zurich') expect(v.top.share, `zurich ${f} top layout ${v.top.layout}`).toBeLessThanOrEqual(0.25);
      for (let w = 0; w < seeds(10, 0); w++) expect(runVariety(stubMeasure, 'swiss', f, 60, undefined, { dialect: d }, { base: varietyBase(f, w + 31) }).repeats60, `${d} ${f} window ${w}`).toBe(0);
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
    for (let i = 0; i < seeds(600, 40); i++) {
      const s = swiss(i, null, 0x600d), sc = solve(s, stubMeasure).scene, d = swissDialectOf(s);
      n[d] = (n[d] ?? 0) + 1;
      expect(SWISS_LAYOUTS_OF[d], `${d} drew ${sc.frame}`).toContain(sc.frame);
      expect(planOf(s, sc).dialect).toBe(d);
    }
    console.log('dialects in 600 unpinned shuffles:', JSON.stringify(n));
    // the spec's shares (8.1), written out here so the test fails if the code's odds are wrong (review R25 S9)
    const want: Record<string, number> = { zurich: 40, now: 25, basel: 20, programme: 15 };
    if (FULL) for (const d of DIALECTS) expect(Math.abs((100 * (n[d] ?? 0)) / 600 - want[d]), `${d}: ${n[d]} of 600`).toBeLessThanOrEqual(6);
  }, 300000);
});

describe('9.3 with the dialect unpinned', () => {
  test('changing the layout seed changes neither the palette nor the pairing; the colour and type seeds move no box', () => {
    const ds = new Set<string>();
    for (let i = 0; i < seeds(200, 12); i++) {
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
    const r = runIndependence(stubMeasure, { styles: ['swiss'], n: seeds(120, 2), variants: 'cycle' });
    expect(r.failures.slice(0, 3)).toEqual([]);
    // and in each dialect pinned
    for (const d of NEW) {
      const q = runIndependence(stubMeasure, { styles: ['swiss'], n: seeds(40, 1), variants: 'cycle', pick: { dialect: d } });
      expect(q.failures.slice(0, 3), d).toEqual([]);
    }
  }, 600000);
});

describe('Basel (spec 8.1)', () => {
  const N = seeds(300, 40);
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
    expect(letters).toBeGreaterThan(floor(60));
  }, 300000);
  test('the accent is on one Scene item at most, none where the ground is the loud colour; no design has a third graphic', () => {
    let some = 0, loud = 0;
    for (const { s, sc } of designs()) {
      const P = choosePalette(s);
      if (P.accent === P.ink || P.accent === P.ground) continue;
      const hit = sc.items.filter((it) => (it.kind === 'text' ? [...inkOf(it), ...(typeof it.fill === 'string' ? [it.fill] : [])] : it.kind === 'rect' ? [typeof it.fill === 'string' ? it.fill : ''] : [...it.fills, ...Object.values(it.colours)]).includes(P.accent));
      expect(hit.length, `${sc.frame} ${JSON.stringify(s.seeds)}: ${hit.map((h) => (h.kind === 'graphic' ? h.name : h.kind)).join(', ')}`).toBeLessThanOrEqual(1);
      if (hit.length) some++;
      // where the ground is the loud colour the accent is not used at all (review R25 M4)
      if (loudGround(P)) { loud++; expect(hit.length, `loud ground ${P.ground}, ${sc.frame} ${JSON.stringify(s.seeds)}`).toBe(0); }
      // never a third graphic: the form, the glyph and every library graphic count; only the layout's hairlines do not
      // (review R25 S9)
      const gs = graphics(sc).filter((g) => g.name !== 'rulings');
      expect(gs.length, `${sc.frame} ${gs.map((g) => g.name).join('+')}`).toBeLessThanOrEqual(2);
    }
    expect(some).toBeGreaterThan(floor(30));
    expect(loud).toBeGreaterThan(floor(20));
  }, 300000);
  test('counter: no text item but the title meets the form grown to its drawn size; the form draws no cut unless Advanced sets one (review R25 S5, S6)', () => {
    let counters = 0;
    for (const { s, sc } of designs()) {
      const g = sc.items.find((i): i is GraphicItem => i.kind === 'graphic' && i.name === 'form');
      if (!g) continue;
      counters++;
      expect(Number(g.params.line ?? 0), JSON.stringify(s.seeds)).toBe(0);
      const f = grown(formOf2(g.params), Number(g.params.grow ?? 1));
      for (const t of texts(sc)) {
        if (t.slot === 'title' && !t.extra) continue;
        // the page's own frame: the text's world ink back through the form's frame and transform (as paint places it)
        const q = t.quad.map((p) => { const a = g.frame ? unapply(g.frame, p) : p; return g.xf ? unapply(g.xf, a) : a; });
        expect(rectClearOf(f, bounds(q), 3), `${t.slot}.${t.part} in the form, ${JSON.stringify(s.seeds)}`).toBe(true);
      }
    }
    expect(counters).toBeGreaterThan(floor(60));
  }, 300000);
  test('no tilt; a quarter turn about one roll in six; contrast sets the title oversize, the others no oversize class', () => {
    let quarter = 0;
    for (const { s, sc } of designs()) {
      expect(sc.transform).not.toBe('tilt');
      if (sc.transform === 'quarter') quarter++;
      const p = planOf(s, sc);
      expect(p.size === 'oversize', sc.frame).toBe(sc.frame === 'contrast');
    }
    if (FULL) expect(Math.abs(quarter / N - 1 / 6)).toBeLessThan(0.06);
  }, 300000);
});

describe('Programme (spec 8.1)', () => {
  const N = seeds(300, 40);
  test('the cells of a series differ in one parameter only and that parameter follows its progression; the accent marks one cell', () => {
    let series = 0, stepped = 0, read = 0;
    const progs = new Set<number>(), same: string[] = [];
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
        // a quantity the graphic lists for a series (review R25 S1): never a shape, a direction, a form or a position
        expect(seriesParams(GRAPHICS[cells[0].name], cells[0].params as Record<string, number>), `${cells[0].name} stepped ${step}`).toContain(step);
        // the first and the last cell draw different ink (stub raster, each in its own box)
        const byK0 = [...cells].sort((a, b) => Number(a.params._k) - Number(b.params._k)), a = cellInk(byK0[0], sc.ground), b = cellInk(byK0[byK0.length - 1], sc.ground);
        if (a && b) {
          read++;
          let d = 0;
          const n = Math.min(a.length, b.length);
          for (let j = 0; j < n; j++) if (a[j] !== b[j]) d++;
          if (d < n * 0.003) same.push(`${cells[0].name}.${step} ${PROGRESSIONS[Number(cells[0].params._prog)]} ${d} of ${n} px differ ${JSON.stringify(s.seeds)}`);
        }
        // the values follow the progression: ordered as its terms are, first at the range's least, last at its most
        const byK = [...cells].sort((a, b) => Number(a.params._k) - Number(b.params._k));
        for (let j = 1; j < byK.length; j++) expect(Number(byK[j].params[step])).toBeGreaterThanOrEqual(Number(byK[j - 1].params[step]) - 1e-9);
      }
      // the accent on one cell, the exception in the row
      const P = choosePalette(s);
      if (P.accent !== P.ink) expect(cells.filter((c) => c.colours.a === P.accent).length).toBe(1);
    }
    console.log(`Programme: ${series} series, ${stepped} stepped, ${read} read on pixels, ${same.length} with the first and last cell alike: ${same.slice(0, 8).join('; ')}`);
    expect(series).toBeGreaterThan(floor(250));
    expect(stepped).toBeGreaterThan(floor(200));
    if (FULL) expect(read).toBeGreaterThan(stepped * 0.8);
    expect(same, same.slice(0, 5).join('\n')).toEqual([]);
    if (FULL) expect([...progs].sort()).toEqual([0, 1, 2, 3]);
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
    expect(titles).toBeGreaterThan(floor(150));
  }, 300000);
  test('every text item is lower case: the slots and the layers beyond them (spec 8.1 "all lower case"; review bundle 9 S3)', () => {
    let items = 0, layered = 0;
    for (let i = 0; i < seeds(160, 48); i++) {
      const s = swiss(i, 'programme', 0x5c35);
      // every other design takes a list of one to eight layers of mixed levels, in capitals where the words have them
      if (i % 2) { s.text = layerMix(i); layered++; }
      const sc = solve(s, stubMeasure).scene;
      for (const t of texts(sc)) for (const r of t.runs) { items++; expect(r.s, `${t.slot}.${t.part}${t.extra ? ' (layer)' : ''} ${JSON.stringify(s.seeds)}`).toBe(r.s.toLocaleLowerCase()); }
    }
    expect(layered).toBe(seeds(160, 48) / 2);
    expect(items).toBeGreaterThan(floor(800, 100));
  }, 300000);
});

describe('a graphic that keeps off the text is held to it (spec 9.2; review R25 S10)', () => {
  test('9.2 reads a hairline under a text item it does not avoid: Programme\'s grid with its holes taken out fails, as it is passes', () => {
    let tried = 0;
    for (let i = 0; i < 60; i++) {
      const s = swiss(i, 'programme', 0x5a10), sc = solve(s, stubMeasure).scene;
      const ru = sc.items.findIndex((it) => it.kind === 'graphic' && it.name === 'rulings' && !!it.avoid?.length);
      if (ru < 0) continue;
      expect(check(sc), JSON.stringify(s.seeds)).toEqual([]);
      const g = sc.items[ru] as GraphicItem;
      // only where a hairline crosses a text item: the grid over the page, not ticks at the margins
      if (!texts(sc).some((t) => overlaps(g.quad, t.quad))) continue;
      tried++;
      const bare: Scene = { ...sc, items: sc.items.map((it, j) => (j === ru ? { ...g, avoid: undefined } : it)) };
      expect(check(bare).length, `the grid without its holes passed ${JSON.stringify(s.seeds)}`).toBeGreaterThan(0);
      // and a hairline drawn over a text item it does not avoid fails rule 3, `yields` or not
      const over: Scene = { ...sc, items: [...sc.items.filter((_, j) => j !== ru), { ...g, avoid: undefined }] };
      expect(check(over).some((f) => f.rule === 3), JSON.stringify(s.seeds)).toBe(true);
    }
    expect(tried).toBeGreaterThan(10);
  });
});

/** A cell's pixels on the stub raster, in its own box (the cell's graphic as paint draws it, clipped to the box); null where the raster cannot draw it. */
function cellInk(g: GraphicItem, ground: string): Uint8Array | null {
  const w = Math.max(1, Math.round(g.box.w)), h = Math.max(1, Math.round(g.box.h)), R = new Raster(w, h, ground);
  try {
    R.translate(-g.box.x, -g.box.y);
    R.beginPath(); R.rect(g.box.x, g.box.y, g.box.w, g.box.h); R.clip();
    GRAPHICS[g.name].draw(R as unknown as CanvasRenderingContext2D, g, skip(rng(g.seed), g.skip), clock(null));
  } catch { return null; }
  // a raster the stub cannot draw this graphic on is left blank: not read
  const g0 = new Raster(1, 1, ground).px;
  for (let j = 0; j < R.px.length; j++) if (R.px[j] !== g0[j % 3]) return R.px as unknown as Uint8Array;
  return null;
}

/**
 * Rasterise a blend as paint draws it (its frame, its box's clip, its plate, its page transform: review R25 M3, so a
 * turned or framed page is read too) and read every pixel under a text item's ink box that the blend painted against
 * the text's inks (spec 5 on pixels).
 */
function blendLow(sc: Scene, g: GraphicItem, t: TextItem): { n: number; low: number; worst: number } {
  const B = bounds(t.quad), R = new Raster(sc.w, sc.h, sc.ground), E = new Raster(sc.w, sc.h, sc.ground);
  const place = (c: Raster, xf?: { x: number; y: number; rot: number }) => { if (xf) { c.translate(xf.x, xf.y); c.rotate(xf.rot); } };
  // the same clip drawn twice, once with the blend and once in a colour off the palette: where they differ it painted
  for (const [c, draw] of [[R, true], [E, false]] as const) {
    c.save();
    place(c, g.frame);
    const b = g.box;
    c.beginPath();
    if (g.cut === 'disc') c.arc(b.x + b.w / 2, b.y + b.h / 2, Math.min(b.w, b.h) / 2, 0, Math.PI * 2);
    else c.rect(b.x, b.y, b.w, b.h);
    c.clip();
    if (g.plate) { c.fillStyle = g.plate; c.fillRect(b.x, b.y, b.w, b.h); }
    if (!draw) { c.fillStyle = '#010203'; c.fillRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8); }
    place(c, g.xf);
    if (draw) GRAPHICS.shade.draw(c as unknown as CanvasRenderingContext2D, g, skip(rng(g.seed), g.skip), clock(null));
    c.restore();
  }
  const need = needRatio(t.px);
  let n = 0, low = 0, worst = Infinity;
  for (let y = Math.max(0, Math.floor(B.y)); y < Math.min(sc.h, Math.ceil(B.y + B.h)); y++) for (let x = Math.max(0, Math.floor(B.x)); x < Math.min(sc.w, Math.ceil(B.x + B.w)); x++) {
    const i = (y * R.w + x) * 3;
    if (E.px[i] !== 1 || E.px[i + 1] !== 2 || E.px[i + 2] !== 3) continue;
    const hex = '#' + [R.px[i], R.px[i + 1], R.px[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
    n++;
    const c = Math.min(...inkOf(t).map((k) => contrast(k, hex)));
    worst = Math.min(worst, c);
    if (c < need - 1e-6) low++;
  }
  return { n, low, worst };
}

describe('Now (spec 8.1)', () => {
  const N = seeds(300, 40);
  test('no ground item is a blend; every blend sits inside a shape in a box of the layout\'s, never the whole page; text over a blend passes contrast on pixels', () => {
    let blends = 0, over = 0, turned = 0;
    const lows: string[] = [];
    for (let i = 0; i < N; i++) {
      const s = swiss(i, 'now', 0x7070), sc = solve(s, stubMeasure).scene;
      for (const it of sc.items) if (it.kind === 'rect') expect(typeof it.fill, 'a rect of a blend').toBe('string');
      for (const g of sc.items.filter(isBlend) as GraphicItem[]) {
        blends++;
        expect(g.layer).not.toBe('ground');
        // the blend's box lies in the layout's graphic box or one of its fields, and under 60% of the page (review R25 S9;
        // the most measured at review was 43%)
        const p = planOf(s, sc), homes = [p.boxes.graphic, ...(p.fields ?? [])].filter((r): r is NonNullable<typeof r> => !!r);
        const local = g.box;
        const inBox = (r: { x: number; y: number; w: number; h: number }) => local.x >= r.x - 1 && local.y >= r.y - 1 && local.x + local.w <= r.x + r.w + 1 && local.y + local.h <= r.y + r.h + 1;
        expect(homes.some(inBox), `${sc.frame} blend box ${JSON.stringify(g.box)} in ${JSON.stringify(homes)}`).toBe(true);
        expect(g.box.w * g.box.h, `${sc.frame} blend box`).toBeLessThan(sc.w * sc.h * 0.6);
        // the blend runs between the palette's gradient stops
        const P = choosePalette(s), grad = P.gradient ?? [];
        expect([g.colours.a, g.colours.ink]).toEqual([grad[0], grad[grad.length - 1]]);
        for (const t of texts(sc)) {
          if (!overlaps(g.quad, t.quad)) continue;
          over++;
          if (sc.transform !== 'none' || g.frame) turned++;
          const r = blendLow(sc, g, t);
          if (r.low) lows.push(`${t.slot}.${t.part} ${r.worst.toFixed(2)} ${JSON.stringify(s.seeds)}`);
        }
      }
    }
    console.log(`Now: ${blends} blends in ${N} designs, ${over} text items over one (${turned} on a turned or framed page), read on pixels`);
    expect(blends).toBeGreaterThan(floor(40));
    expect(lows, lows.slice(0, 3).join('\n')).toEqual([]);
  }, 300000);
  test('edge: the title set to the measure or as deep as its box allows; the gradient or graded grid inks most of its box. orbit: the construction large and mostly on the page. A quarter turn about one roll in six (review R25 S3, S4, M2). the edge gradient runs to the labels; the orbit hairlines start at their pairs (review bundle 9 S4, M2)', () => {
    let edges = 0, orbits = 0, quarter = 0, wideLabels = 0, hairlines = 0;
    for (let i = 0; i < seeds(600, 24); i++) {
      const s = swiss(i, 'now', 0x7072), sc = solve(s, stubMeasure).scene;
      if (sc.transform === 'quarter') quarter++;
      if (sc.layout === 'fallback') continue;
      const p = planOf(s, sc), at = JSON.stringify(s.seeds);
      if (sc.frame === 'edge') {
        edges++;
        const ts = texts(sc).filter((t) => t.slot === 'title' && !t.extra), TB = p.boxes.title!;
        if (ts.length) {
          // as large as fits: the widest line reaches 0.85 of the measure, or the title and subtitle fill 0.8 of the box's depth
          const w = Math.max(...ts.map((t) => bounds(t.quad).w)), blk = texts(sc).filter((t) => (t.slot === 'title' || t.slot === 'subtitle') && !t.extra).map((t) => bounds(t.quad));
          const depth = Math.max(...blk.map((b) => b.y + b.h)) - Math.min(...blk.map((b) => b.y));
          expect(w >= 0.85 * TB.w || depth >= 0.8 * TB.h, `edge title ${(w / TB.w).toFixed(2)} of the measure, ${(depth / TB.h).toFixed(2)} of the depth ${at}`).toBe(true);
        }
        // the gradient runs to the labels: a tenth of the width at most between its box and their text, which sits at
        // the page's edge (review bundle 9 S4: the labels' box, snapped to the rhythm unit, left up to 247 px of ground)
        const gb = p.boxes.graphic!, lab = texts(sc).filter((t) => (t.slot === 'info' || t.slot === 'caption') && !t.extra).map((t) => bounds(t.quad));
        if (lab.length) {
          const gap = p.titleSide === 'top' ? Math.min(...lab.map((b) => b.y)) - (gb.y + gb.h) : gb.y - Math.max(...lab.map((b) => b.y + b.h));
          expect(gap, `edge: ${gap.toFixed(0)} px between the gradient and the labels ${at}`).toBeLessThanOrEqual(0.1 * sc.w);
          expect(gap, `edge: the labels over the gradient ${at}`).toBeGreaterThan(0);
        }
        const g = sc.items.find((x): x is GraphicItem => x.kind === 'graphic' && (x.name === 'shade' || x.name === 'gradgrid') && x.layer !== 'ground');
        if (g && !g.cut) {
          const W0 = Math.round(g.box.w), H0 = Math.round(g.box.h), R = new Raster(W0, H0, sc.ground);
          R.translate(-g.box.x, -g.box.y); R.beginPath(); R.rect(g.box.x, g.box.y, g.box.w, g.box.h); R.clip();
          GRAPHICS[g.name].draw(R as unknown as CanvasRenderingContext2D, g, skip(rng(g.seed), g.skip), clock(null));
          const G0 = new Raster(1, 1, sc.ground).px;
          let ink = 0;
          for (let j = 0; j < W0 * H0; j++) if (R.px[j * 3] !== G0[0] || R.px[j * 3 + 1] !== G0[1] || R.px[j * 3 + 2] !== G0[2]) ink++;
          expect(ink / (W0 * H0), `edge ${g.name} inks ${((100 * ink) / (W0 * H0)).toFixed(0)}% of its box ${at}`).toBeGreaterThanOrEqual(0.6);
        }
      }
      // (on an upright page: a turned page's graphic box is bled to the canvas, so it is not the construction's)
      if (sc.frame === 'orbit' && sc.transform === 'none') {
        orbits++;
        const gb = p.boxes.graphic!, pg = p.page, short = Math.min(pg.w, pg.h);
        const on = (Math.max(0, Math.min(gb.x + gb.w, pg.w) - Math.max(gb.x, 0)) * Math.max(0, Math.min(gb.y + gb.h, pg.h) - Math.max(gb.y, 0))) / (gb.w * gb.h);
        // a labels' block across the measure leaves the construction the depth between the blocks (a 1:1 page: a little less)
        const wide = !!p.boxes.text && p.boxes.text.w > p.boxes.title!.w + 1;
        if (wide) wideLabels++;
        expect(gb.w / short, `orbit construction ${(gb.w / short).toFixed(2)} of the shorter side ${at}`).toBeGreaterThanOrEqual(wide ? 0.45 : 0.55);
        expect(on, `orbit construction ${(on * 100).toFixed(0)}% on the page ${at}`).toBeGreaterThanOrEqual(0.8);
        for (const it of sc.items) if (it.kind === 'graphic' && it.name === 'shade') expect(Math.round(Number(it.params.shape)), 'orbit shade a disc, ring or half disc').toBeLessThanOrEqual(2);
        // each hairline starts within a gutter of its pair's ink, over its label or under its value (spec 8.1 "tied to
        // it by hairlines"; review bundle 9 M2: they started 8 px off the labels' box, a line or more off the labels)
        const ic = p.infoCols ?? [], info = texts(sc).filter((t) => t.slot === 'info' && !t.extra).map((t) => bounds(t.quad));
        for (const sg of ic.length && info.length ? (p.rulings ?? []).slice(-ic.length) : []) {
          const d = Math.min(...info.map((b) => Math.hypot(Math.max(b.x - sg[0], 0, sg[0] - b.x - b.w), Math.max(b.y - sg[1], 0, sg[1] - b.y - b.h))));
          expect(d, `orbit hairline starts ${d.toFixed(0)} px off the labels ${at}`).toBeLessThanOrEqual(p.gutter);
          hairlines++;
        }
      }
    }
    console.log(`Now: ${edges} edge, ${orbits} orbit (${wideLabels} with the labels across the measure), ${quarter} of 600 turned`);
    expect(edges).toBeGreaterThan(floor(120));
    expect(orbits).toBeGreaterThan(floor(100));
    expect(hairlines).toBeGreaterThan(floor(200));
    if (FULL) expect(Math.abs(quarter / 600 - 1 / 6)).toBeLessThan(0.04);
  }, 300000);
  test('a title of two words or more uses the pairing\'s narrow and wide where it has them (the display weight against the text weight where it has neither)', () => {
    const both = PAIRINGS.swiss.filter((p) => p.narrow && p.wide), none = PAIRINGS.swiss.filter((p) => !p.narrow && !p.wide);
    expect(both.length).toBeGreaterThanOrEqual(4);
    let n = 0, m = 0;
    for (let i = 0; i < seeds(120, 32); i++) {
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
    expect(n).toBeGreaterThan(floor(20));
    expect(m).toBeGreaterThan(floor(20));
  }, 300000);
});

describe('no blend outside Now (spec 8.0, 8.1)', () => {
  for (const d of ['zurich', 'basel', 'programme'] as Dialect[]) test(`${d} draws no blend in 300 shuffles`, () => {
    let shades = 0;
    for (let i = 0; i < seeds(300, 48); i++) {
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
    expect(shades).toBeGreaterThan(floor(20));
  }, 300000);
});

/**
 * The 'a lower layer took the room' run of tests/layers.test.ts (review R17 S1), restricted to Swiss in one dialect: of
 * the designs where a layer is flagged, how many free the highest flagged level's room when every lower layer is off.
 */
export function crowdedRun(dialect: Dialect, seeds = 40): { crowded: number; fixed: number; which: string[] } {
  let crowded = 0, fixed = 0;
  const which: string[] = [];
  for (let i = 0; i < seeds; i++) {
    const s = defaultSpec({ layout: 950 + i, colour: 2, graphic: 3, type: 4 });
    s.style = 'swiss'; s.format = '9:16'; s.pick.dialect = dialect;
    s.text = [
      { id: 'h1', level: 'headline', v: 'Signal and noise', on: true, pos: null },
      { id: 's1', level: 'subhead', v: 'A modular identity system', on: true, pos: null },
      { id: 'd1', level: 'data', v: [{ k: 'Where', v: 'Lisboa' }, { k: 'When', v: '23 Nov 2026' }], on: true, pos: null },
      { id: 'c1', level: 'caption', v: 'Printed in an edition of forty, numbered by hand', on: true, pos: null },
      { id: 's2', level: 'subhead', v: 'Rules and seeded randomness, set by hand', on: true, pos: null },
      { id: 'h2', level: 'headline', v: 'Second title', on: true, pos: null },
    ];
    const sc = solve(s, stubMeasure).scene, fl = sc.flagged ?? [];
    if (!fl.length || sc.layout === 'fallback') continue;
    crowded++;
    const rank = (id: string) => ['headline', 'subhead', 'data', 'body', 'label', 'caption'].indexOf(s.text.find((l) => l.id === id)!.level);
    const top = Math.min(...fl.map(rank));
    const off = { ...s, text: s.text.map((l) => (rank(l.id) > top ? { ...l, on: false } : l)) };
    const fl2 = solve(off, stubMeasure).scene.flagged ?? [];
    if (fl.filter((id) => rank(id) === top && fl2.includes(id)).length < fl.filter((id) => rank(id) === top).length) { fixed++; which.push(`${sc.frame} seed ${i}`); }
  }
  return { crowded, fixed, which };
}
describe('the lowest levels give way first in each dialect (spec 8.6, review R25 E1)', () => {
  // Basel, Programme and Now (Zurich's own share on these lists is older than R25 and Carried). Programme and Now flag
  // nothing on these lists today, so their runs hold only while that is so
  for (const d of NEW) test(`${d}: a lower layer keeps a higher one out in a tenth of the crowded lists of 120 at most`, () => {
    const r = crowdedRun(d, seeds(120, 20));
    console.log(`crowded swiss ${d} (stub): ${r.fixed} of ${r.crowded} freed by turning the lower layers off: ${r.which.join(', ')}`);
    // a share of the crowded lists of 120
    if (FULL) expect(r.fixed, r.which.join(', ')).toBeLessThanOrEqual(Math.ceil(r.crowded * 0.1));
  }, 300000);
});

/** Swiss's flagged-share ceiling (tests/layers.test.ts, tools/smoke.py: 9%). */
const SWISS_CEILING = 0.09;
describe('text layers in each dialect (spec 8.6)', () => {
  for (const d of DIALECTS) test(`${d}: 1 to 8 layers of every level over 200 lists, 9.2 holds, every layer drawn or flagged, under ${SWISS_CEILING * 100}% flagged`, () => {
    const r = runLayers(stubMeasure, { styles: ['swiss'], start: LISTS, n: seeds(200, 24), dialect: d });
    console.log(`layers swiss ${d} (stub): ${r.flagged} of ${r.layers} flagged, ${r.fallbacks} fallbacks`);
    expect(r.failures, show(r.failures)).toEqual([]);
    expect(r.drawnOrFlagged).toEqual([]);
    expect(r.layerFallbacks).toEqual([]);
    if (FULL) expect(r.flagged / r.layers).toBeLessThan(SWISS_CEILING);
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
