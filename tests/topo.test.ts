/**
 * Row R23: topography (spec 8.0). One height field per design read by the topo family; topo's seven renders and seven
 * landforms; ridges, flow, relief and sections. Pixels on the software rasteriser (`tests/raster.ts`), geometry from
 * the data each graphic exposes.
 */
import { describe, expect, test } from 'vitest';
import { GRAPHICS, prepare } from '../src/engine/graphics';
import { clock } from '../src/engine/graphics/clock';
import { INK_TINT, paintPrims, paramsOf } from '../src/engine/graphics/construct';
import { mixHex } from '../src/engine/colour';
import { FIELD_KEYS, LANDFORMS, TOPO_FAMILY, fieldOf, fieldParams, gridAt, isTopoFamily, type FieldSpec } from '../src/engine/graphics/field';
import { RELIEF_MIN_DOT, reliefGeom } from '../src/engine/graphics/relief';
import { SECTION_MIN_STRIP, sectionsGeom } from '../src/engine/graphics/sections';
import { flowGeom } from '../src/engine/graphics/flow';
import { coverOf } from '../src/engine/cover';
import { libraryControls } from '../src/engine/controls';
import { advancedOf } from '../src/engine/advanced';
import type { Scene } from '../src/engine/scene';
import type { Spec } from '../src/engine/spec';
import { ridgesGeom } from '../src/engine/graphics/ridges';
import { RENDERS, topoGeom } from '../src/engine/graphics/topo';
import { mkGraphic } from '../src/engine/items';
import { choosePairing, choosePalette, partCtx, solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { NO_FIGURES, SWISS_GRAPHICS, swissDraw } from '../src/engine/parts/graphics/swiss';
import { swissLayout } from '../src/engine/parts/layout/swiss';
import { shuffleSeeds, specs } from '../src/engine/proof';
import { rng, skip } from '../src/engine/rng';
import type { GraphicItem } from '../src/engine/scene';
import { defaultSpec } from '../src/engine/spec';
import { Raster } from './raster';
import { floor, FULL, seeds, some } from './tier';

const W = 270, H = 360, BOX = { x: 15, y: 20, w: 240, h: 320 }, OUT = '#FFFFFF';
const C = { a: '#E4002B', ink: '#1B3FAB', bg: '#F2EFE8' };
const item = (name: string, params: Record<string, number>, box = BOX, seed = 7): GraphicItem =>
  prepare(mkGraphic(name, box, seed, 0, C, [], { W, mod: 40, ...params }), GRAPHICS[name]);
function draw(g: GraphicItem, R = new Raster(W, H, OUT)): Raster {
  GRAPHICS[g.name].draw(R as unknown as CanvasRenderingContext2D, g, skip(rng(g.seed), g.skip), clock(null));
  return R;
}
function where(R: Raster, box = BOX): { out: number; in: number } {
  let out = 0, inn = 0;
  for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
    const i = (y * R.w + x) * 3;
    if (R.px[i] === 255 && R.px[i + 1] === 255 && R.px[i + 2] === 255) continue;
    if (x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h) inn++; else out++;
  }
  return { out, in: inn };
}
const hash = (R: Raster) => { let h = 2166136261; for (let i = 0; i < R.px.length; i++) { h ^= R.px[i]; h = Math.imul(h, 16777619); } return h >>> 0; };
const controlsOf = (s: Spec, sc: Scene) => advancedOf(s, sc).tabs.graphic;
const FS = (land: number, crop = 0, seed = 4242, page = BOX): FieldSpec => ({ seed, land, crop, page });
/** The fewest pixels a topo render paints in BOX at the closest crop (review R23 S3). */
const MIN_CLOSE = 200;

describe('topo: seven renders, seven landforms, interval and crop (R23, spec 8.0)', () => {
  test('the 49 pairs of render and landform each draw inside the box, and no two give the same pixels (tested)', () => {
    expect(RENDERS).toHaveLength(7);
    expect(LANDFORMS).toHaveLength(7);
    const seen = new Map<number, string>();
    for (let r = 0; r < 7; r++) for (let l = 0; l < 7; l++) {
      const R = draw(item('topo', { render: r, interval: 16, ...fieldParams(FS(l)) })), w = where(R), id = `${RENDERS[r]} / ${LANDFORMS[l]}`;
      expect(w.out, id + ': pixels outside the box').toBe(0);
      expect(w.in, id + ': draws nothing').toBeGreaterThan(300);
      const h = hash(R);
      expect(seen.get(h), `${id} draws the same pixels as ${seen.get(h)}`).toBeUndefined();
      seen.set(h, id);
    }
    expect(seen.size).toBe(49);
    // and at the closest crop, at the fewest and the most lines (review R23 S3): every pair still paints
    for (const iv of some([4, 60], 2)) for (let r = 0; r < 7; r++) for (let l = 0; l < 7; l++) {
      const R = draw(item('topo', { render: r, interval: iv, ...fieldParams(FS(l, 1)) })), w = where(R), id = `${RENDERS[r]} / ${LANDFORMS[l]} at crop 1, interval ${iv}`;
      expect(w.out, id + ': pixels outside the box').toBe(0);
      expect(w.in, id + ': draws (almost) nothing').toBeGreaterThan(MIN_CLOSE);
    }
  }, 240000);
  test('interval and crop: their two ends give different pixels; the close crop shows a few lines', () => {
    const at = (p: Record<string, number>) => hash(draw(item('topo', { render: 0, interval: 16, ...fieldParams(FS(0)), ...p })));
    expect(at({ interval: 4 })).not.toBe(at({ interval: 60 }));
    expect(at({ crop: 0 })).not.toBe(at({ crop: 1 }));
    // the close-up: three to five lines cross the box (spec: "a close-up of three or four lines"; review R23 E2, M5)
    for (let l = 0; l < 7; l++) for (let s = 0; s < seeds(20, 5); s++) for (const iv of [4, 16, 60]) {
      const g = topoGeom(BOX, { ...paramsOf(item('topo', { render: 0, interval: iv }), GRAPHICS.topo), ...fieldParams(FS(l, 1, 100 + s)) }, rng(1));
      const n = g.lines.filter((x) => x.paths.length).length;
      expect(n, `${LANDFORMS[l]} seed ${s} interval ${iv}: lines at the closest crop`).toBeGreaterThanOrEqual(3);
      expect(n, `${LANDFORMS[l]} seed ${s} interval ${iv}: lines at the closest crop`).toBeLessThanOrEqual(5);
    }
  }, 60000);
  test('the crop zooms about the landmark: it stays on the same page point', () => {
    for (let l = 0; l < 7; l++) expect(fieldOf(FS(l, 0)).mark).toEqual(fieldOf(FS(l, 1)).mark);
  });
  test('a coast and islands: a flat sea at height 0 and a heavy shoreline', () => {
    for (const l of [5, 6]) {
      const f = fieldOf(FS(l));
      expect(f.sea).toBe(true);
      let zero = 0;
      for (let i = 0; i < 400; i++) if (f.at(BOX.x + (i % 20) * 12, BOX.y + Math.floor(i / 20) * 16) === 0) zero++;
      expect(zero, LANDFORMS[l] + ': sea').toBeGreaterThan(20);
      const g = topoGeom(BOX, { ...paramsOf(item('topo', { render: 0 }), GRAPHICS.topo), ...fieldParams(FS(l)) }, rng(1));
      const lines = g.prims.filter((p) => p.t === 'line') as { w: number }[];
      expect(Math.max(...lines.map((x) => x.w)), 'the shoreline is the heaviest line').toBeGreaterThan(Math.min(...lines.map((x) => x.w)) * 2);
    }
  });
  test('an item with no render draws as R5 did (Postmodern\'s contours, the smoke\'s R7 comparison)', () => {
    const a = draw(item('topo', {})), b = draw(item('topo', { render: 1 }));
    expect(hash(a)).not.toBe(hash(b));
    expect(GRAPHICS.topo.inert!({})).toEqual(['render', 'landform', 'interval', 'crop']);
  });
});

describe('one height field per design (R23, spec 8.0)', () => {
  /** The highest contour's bounds in topo's geometry, and where relief puts its largest dot. */
  function summits(fs: FieldSpec, reliefBox = BOX) {
    const t = topoGeom(BOX, { ...paramsOf(item('topo', { render: 0, interval: 30 }), GRAPHICS.topo), ...fieldParams(fs) }, rng(1));
    const top = [...t.lines].reverse().find((l) => l.paths.length)!;
    const xs = top.paths.flatMap((p) => p.filter((_, i) => i % 2 === 0)), ys = top.paths.flatMap((p) => p.filter((_, i) => i % 2 === 1));
    const rl = reliefGeom(reliefBox, { ...paramsOf(item('relief', { cols: 60, by: 0, size: 1, gamma: 1 }, reliefBox), GRAPHICS.relief), ...fieldParams(fs) }, rng(2));
    const big = rl.dots.reduce((a, b) => (b.r > a.r ? b : a));
    const pad = rl.pitch * 1.5;
    return { inside: big.x >= Math.min(...xs) - pad && big.x <= Math.max(...xs) + pad && big.y >= Math.min(...ys) - pad && big.y <= Math.max(...ys) + pad, big, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
  }
  test('a topo and a relief in one design put the summit in the same place (tested on the geometry)', () => {
    let n = 0;
    for (const land of [0, 1, 2, 5, 6]) for (let s = 0; s < 12; s++) {
      const fs = FS(land, (s % 4) / 4, 900 + s);
      // the relief cut into a smaller box round the landmark, as a cut-in would be
      const [mx, my] = fieldOf(fs).mark, rb = { x: Math.max(BOX.x, mx - 70), y: Math.max(BOX.y, my - 90), w: 140, h: 180 };
      const a = summits(fs), b = summits(fs, rb);
      expect(a.inside, `${LANDFORMS[land]} seed ${s}: relief's summit ${JSON.stringify(a.big)} off topo's ${a.box}`).toBe(true);
      if (fieldOf(fs).at(b.big.x, b.big.y) >= fieldOf(fs).at(a.big.x, a.big.y) - 1e-9) { expect(b.inside, `${LANDFORMS[land]} seed ${s}: cut-in`).toBe(true); n++; }
    }
    expect(n).toBeGreaterThan(20);
    // and the test can fail: a relief on another field misses topo's summit
    let miss = 0;
    for (let s = 0; s < 12; s++) {
      const t = summits(FS(0, 0, 900 + s)), o = summits(FS(0, 0, 5000 + s));
      const inT = o.big.x >= t.box[0] - 6 && o.big.x <= t.box[2] + 6 && o.big.y >= t.box[1] - 6 && o.big.y <= t.box[3] + 6;
      if (!inT) miss++;
    }
    expect(miss).toBeGreaterThan(6);
  }, 60000);
  test('in Swiss designs every topo family graphic carries the same field, made from the graphic seed alone', () => {
    let both = 0;
    for (const s of specs({ styles: ['swiss'], formats: ['3:4', '9:16'], n: seeds(30), variants: 'cycle', pick: { motif: 'topo' }, params: { 'graphics.second': 'relief', 'graphics.cut': 1 } })) {
      const sc = solve(s, stubMeasure).scene, fam = sc.items.filter((i): i is GraphicItem => i.kind === 'graphic' && isTopoFamily(i.name));
      if (fam.length < 2) continue;
      both++;
      const key = (g: GraphicItem) => FIELD_KEYS.map((k) => g.params[k]).join();
      expect(new Set(fam.map(key)).size).toBe(1);
      // the same land: the topo's summit and the relief's largest dot (when the relief's box holds the summit)
      const t = fam.find((g) => g.name === 'topo')!, r = fam.find((g) => g.name === 'relief')!;
      const fs: FieldSpec = { seed: t.params.fs as number, land: t.params.land as number, crop: t.params.crop as number, page: { x: t.params.fx as number, y: t.params.fy as number, w: t.params.fw as number, h: t.params.fh as number },
        frame: { x: t.params.qx as number, y: t.params.qy as number, w: t.params.qw as number, h: t.params.qh as number }, n: t.params.fn as number };
      const f = fieldOf(fs), tg = topoGeom(t.box, paramsOf(t, GRAPHICS.topo), rng(1)), rg = reliefGeom(r.box, paramsOf(r, GRAPHICS.relief), rng(1));
      expect(tg.field).toBe(f);
      expect(rg.field).toBe(f);
      // the type, layout and colour seeds do not move the field
      const s2 = { ...s, seeds: { ...s.seeds, layout: s.seeds.layout + 1, colour: s.seeds.colour + 1, type: s.seeds.type + 1 } };
      const t2 = solve(s2, stubMeasure).scene.items.find((i): i is GraphicItem => i.kind === 'graphic' && i.name === 'topo');
      if (t2) { expect(t2.params.fs).toBe(t.params.fs); expect(t2.params.land).toBe(t.params.land); expect(t2.params.render).toBe(t.params.render); }
    }
    expect(both).toBeGreaterThan(floor(10));
  }, 120000);
});

describe('Swiss draws the topography (R23)', () => {
  test('27 graphics, the four new and topo among them, every one in the library', () => {
    expect(SWISS_GRAPHICS).toHaveLength(27);
    for (const g of [...TOPO_FAMILY]) expect(SWISS_GRAPHICS).toContain(g);
    for (const g of SWISS_GRAPHICS) expect(GRAPHICS[g], g).toBeDefined();
  });
  test('in 300 Swiss shuffles every render and every landform appears at least once (tested, on the Scene)', () => {
    const renders = new Set<number>(), lands = new Set<number>();
    let topos = 0;
    for (let i = 0; i < seeds(300, 40); i++) {
      const s = defaultSpec(shuffleSeeds(i));
      s.style = 'swiss'; s.format = (['1:1', '3:4', '9:16'] as const)[i % 3];
      for (const g of solve(s, stubMeasure).scene.items) {
        if (g.kind !== 'graphic' || !isTopoFamily(g.name)) continue;
        lands.add(g.params.land as number);
        if (g.name === 'topo') { topos++; renders.add(g.params.render as number); expect(g.params.landform).toBe(g.params.land); }
      }
    }
    // the coverage is of 300 shuffles
    if (!FULL) return;
    expect([...renders].sort(), `renders in ${topos} topos`).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect([...lands].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
  }, 120000);
  test('no figures on a map: no numeral with a topo family graphic in 600 shuffles', () => {
    let fam = 0, num = 0;
    for (let i = 0; i < 600; i++) {
      const s = defaultSpec(shuffleSeeds(i));
      const c = partCtx(s, stubMeasure, choosePalette(s), choosePairing(s), 0), d = swissDraw(c, swissLayout.plan(c)!);
      if (!d) continue;
      const names = [d.first, ...d.cuts.map((k) => k.name)];
      if (names.some(isTopoFamily)) fam++;
      if (names.includes(NO_FIGURES)) num++;
      expect(names.some(isTopoFamily) && names.includes(NO_FIGURES), names.join(' ')).toBe(false);
    }
    expect(fam).toBeGreaterThan(50);
    expect(num).toBeGreaterThan(10);
    // no graphic of the family draws a figure: no text in any of them (their prims are shapes and lines only)
    for (const n of TOPO_FAMILY) expect(Object.keys(GRAPHICS[n].params).some((k) => /label|number|figure|text/.test(k)), n).toBe(false);
  });
});

describe('ridges, flow, relief, sections (R23)', () => {
  test('in ridges a nearer row hides the rows behind it (tested on a two-row case)', () => {
    // two rows over one summit: the front row's peak rises over the back row's line
    const fs = FS(0, 0, 31), [, my] = fieldOf(fs).mark;
    const box = { x: BOX.x, y: my - 300, w: BOX.w, h: 304 };
    const p = { ...paramsOf(item('ridges', { rows: 2, height: 0.6, weight: 2, accent: 0 }, box), GRAPHICS.ridges), ...fieldParams(fs), rows: 2 };
    const geo = ridgesGeom(box, p, rng(1));
    expect(geo.rows).toHaveLength(2);
    const [back, front] = geo.rows;
    // points of the back row's line that lie under the front row's line (by more than both lines' widths)
    const hidden: [number, number][] = [];
    back.xs.forEach((x, i) => { const y = back.ys[i]; if (y > front.ys[i] + 6 && y < front.base - 2) hidden.push([x, y]); });
    expect(hidden.length, 'the two-row case has a crossing').toBeGreaterThan(5);
    const g = { ...item('ridges', {}, box), params: { ...item('ridges', {}, box).params, ...p } } as GraphicItem;
    const R = draw(g), bg = [0xf2, 0xef, 0xe8], ink = [0x1b, 0x3f, 0xab];
    for (const [x, y] of hidden) expect(R.at(x, y), `back line at ${x.toFixed(1)}, ${y.toFixed(1)} shows through`).toEqual(bg);
    // without the front row's fill the back line would show there: the test can fail
    const noFill = new Raster(W, H, OUT);
    paintPrims(noFill as unknown as CanvasRenderingContext2D, box, geo.prims.filter((q, i) => !(i === 2 && q.t === 'poly')), C, clock(null));
    expect(hidden.filter(([x, y]) => noFill.at(x, y).join() === ink.join()).length).toBeGreaterThan(0);
  });
  for (const name of ['ridges', 'flow', 'relief', 'sections']) {
    test(`${name}: inside its box, deterministic, every parameter's two extremes differ in pixels, every landform draws`, () => {
      const base = draw(item(name, fieldParams(FS(0)))), w0 = where(base);
      expect(w0.out).toBe(0);
      expect(w0.in).toBeGreaterThan(100);
      expect(hash(draw(item(name, fieldParams(FS(0)))))).toBe(hash(base));
      for (const [k, R] of Object.entries(GRAPHICS[name].params)) {
        const lo = draw(item(name, { ...fieldParams(FS(0)), [k]: R.min })), hi = draw(item(name, { ...fieldParams(FS(0)), [k]: R.max }));
        for (const r of [lo, hi]) { expect(where(r).out, `${name}.${k}`).toBe(0); expect(where(r).in, `${name}.${k}`).toBeGreaterThan(0); }
        expect(hash(lo), `${name}.${k}: ends give the same pixels`).not.toBe(hash(hi));
      }
      const hs = new Set<number>();
      for (let l = 0; l < 7; l++) { const r = draw(item(name, fieldParams(FS(l)))); expect(where(r).out).toBe(0); hs.add(hash(r)); }
      expect(hs.size, `${name}: landforms`).toBe(7);
    }, 60000);
  }
});

describe('review R23 fixes', () => {
  /** Pixels in the box that are neither the page outside nor the item's ground. */
  const painted = (R: Raster, bg: string) => {
    const b = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16));
    let n = 0;
    for (let y = BOX.y; y < BOX.y + BOX.h; y++) for (let x = BOX.x; x < BOX.x + BOX.w; x++) {
      const [r, g, q] = R.at(x, y);
      if ((r === 255 && g === 255 && q === 255) || (r === b[0] && g === b[1] && q === b[2])) continue;
      n++;
    }
    return n;
  };
  const withColours = (name: string, params: Record<string, number>, C2: Record<string, string>) => prepare(mkGraphic(name, BOX, 7, 0, C2, [], { W, mod: 40, ...params }), GRAPHICS[name]);
  test('E1: where the accent is the ink, every topo family graphic keeps its ink (at least 0.9 of the pixels a distinct accent paints)', () => {
    const one = { a: C.ink, ink: C.ink, bg: C.bg };
    const cases: [string, Record<string, number>][] = [
      ...RENDERS.map((_, r) => ['topo', { render: r, interval: 16, every: 4 }] as [string, Record<string, number>]),
      ['ridges', { accent: 4 }], ['flow', { accent: 2 }], ['relief', {}], ['sections', {}],
    ];
    for (const [name, p] of cases) for (const land of [0, 5]) {
      const q = { ...p, ...fieldParams(FS(land)) }, id = `${name} ${JSON.stringify(p)} ${LANDFORMS[land]}`;
      const g2 = withColours(name, q, one);
      expect(g2.colours.ink, id + ': ink moved to the ground').toBe(C.ink);
      const a = painted(draw(withColours(name, q, C)), C.bg), b = painted(draw(g2), C.bg);
      expect(a, id).toBeGreaterThan(100);
      expect(b / a, id + ': pixels with accent = ink against a distinct accent').toBeGreaterThanOrEqual(0.9);
    }
    // outside the family the ink becomes a tint of the accent toward the ground (R22 S4, bundle 8 E1)
    expect(withColours('arcs', {}, one).colours.ink).toBe(mixHex(C.ink, C.bg, INK_TINT));
  }, 120000);
  test('E1: Swiss Yellow light, each topo family graphic picked: its ink is not its ground, and it paints ink', () => {
    for (const motif of TOPO_FAMILY) {
      let n = 0;
      for (const s of specs({ styles: ['swiss'], formats: ['3:4'], n: seeds(12, 3), variants: 'cycle', pick: { motif, palette: 'yellow' } })) {
        s.mode = 'light';
        const sc = solve(s, stubMeasure).scene;
        for (const g of sc.items) {
          if (g.kind !== 'graphic' || !isTopoFamily(g.name)) continue;
          expect(g.colours.ink.toLowerCase(), `${g.name}: ink is the ground`).not.toBe(g.colours.bg.toLowerCase());
          // the item's colours on the rasteriser, over its own field in BOX
          const R = draw(withColours(g.name, { ...Object.fromEntries(Object.entries(g.params).filter(([k, v]) => typeof v === 'number' && k in GRAPHICS[g.name].params)), ...fieldParams(FS(Number(g.params.land))) } as Record<string, number>, g.colours));
          const ink = [1, 3, 5].map((i) => parseInt(g.colours.ink.slice(i, i + 2), 16));
          let px = 0;
          for (let y = BOX.y; y < BOX.y + BOX.h; y++) for (let x = BOX.x; x < BOX.x + BOX.w; x++) if (R.at(x, y).join() === ink.join()) px++;
          expect(px, `${g.name} on Yellow light paints no ink`).toBeGreaterThan(50);
          n++;
        }
      }
      expect(n, motif).toBeGreaterThan(floor(5));
    }
  }, 240000);
  /** The levels a topo item draws (as lines: the bands' rings are counted where they cross the box), and its shoreline. */
  const drawn = (g: { box: typeof BOX; params: Record<string, number> }, Wc: number) => {
    const it = mkGraphic('topo', g.box, 1, 0, C, [], { W: Wc, mod: Wc / 12, ...g.params });
    const t = topoGeom(g.box, { ...paramsOf(it, GRAPHICS.topo), render: 0 }, rng(1));
    const shore = t.field.sea && t.prims.length > 1 ? 1 : 0;
    return { lines: t.lines.filter((l) => l.paths.length).length, shore, crop: Number(g.params.crop), iv: Number(g.params.interval) };
  };
  test('E2: in 3000 Swiss shuffles every topo draws at least three levels; at crop 1 three to five, at intervals 4, 16 and 60', () => {
    let items = 0;
    for (let i = 0; i < seeds(3000, 300); i++) {
      const s = defaultSpec(shuffleSeeds(777 + i));
      s.style = 'swiss'; s.pick.dialect = 'zurich'; s.format = (['1:1', '3:4', '9:16', 'A'] as const)[i % 4];
      const c = partCtx(s, stubMeasure, choosePalette(s), choosePairing(s), 0), d = swissDraw(c, swissLayout.plan(c)!);
      if (!d) continue;
      for (const g of [{ name: d.first, params: d.params, box: d.box }, ...d.cuts]) {
        if (g.name !== 'topo') continue;
        items++;
        const n = drawn(g, c.W);
        expect(n.lines + n.shore, `shuffle ${i}: levels drawn at interval ${n.iv}, crop ${n.crop}`).toBeGreaterThanOrEqual(3);
      }
    }
    expect(items).toBeGreaterThan(floor(250));
    for (const iv of [4, 16, 60]) {
      let k = 0;
      for (let i = 0; i < seeds(200, 20); i++) {
        const s = defaultSpec(shuffleSeeds(9000 + i));
        s.style = 'swiss'; s.format = (['1:1', '3:4', '9:16', 'A'] as const)[i % 4];
        s.params['g.topo.interval'] = iv; s.params['g.topo.crop'] = 1;
        // topo first, or cut into another graphic
        if (i % 2) s.pick.motif = 'topo'; else { s.params['graphics.second'] = 'topo'; s.params['graphics.cut'] = 1; }
        const c = partCtx(s, stubMeasure, choosePalette(s), choosePairing(s), 0), d = swissDraw(c, swissLayout.plan(c)!);
        if (!d) continue;
        for (const g of [{ name: d.first, params: d.params, box: d.box }, ...d.cuts]) {
          if (g.name !== 'topo') continue;
          k++;
          const n = drawn(g, c.W);
          expect(n.lines + n.shore, `interval ${iv} shuffle ${i}`).toBeGreaterThanOrEqual(3);
          expect(n.lines, `interval ${iv} shuffle ${i}`).toBeLessThanOrEqual(5);
        }
      }
      expect(k, `interval ${iv}`).toBeGreaterThan(floor(150));
    }
  }, 600000);
  test('E4: flow at its densest: the height falls along every line, and no line takes more than its length in steps', () => {
    const box = { x: 0, y: 0, w: 1080, h: 1920 };
    for (let land = 0; land < 7; land++) for (let s = 0; s < seeds(50, 1); s++) {
      const it = mkGraphic('flow', box, s, 0, C, [], { W: 1080, mod: 90, count: 900, length: 0.8, weight: 12, accent: 1, landform: land });
      const p = paramsOf(it, GRAPHICS.flow), geo = flowGeom(box, p, rng(s));
      const steps = Math.ceil((Math.min(box.w, box.h) * p.length) / geo.ds);
      let pts = 0;
      for (const l of geo.lines) {
        pts += l.length / 2;
        expect(l.length / 2, `${LANDFORMS[land]} seed ${s}: points on one line`).toBeLessThanOrEqual(steps + 1);
        for (let i = 2; i < l.length; i += 2) expect(gridAt(geo.grid, l[i], l[i + 1]), `${LANDFORMS[land]} seed ${s}: rises`).toBeLessThan(gridAt(geo.grid, l[i - 2], l[i - 1]));
      }
      expect(pts).toBeLessThanOrEqual(900 * (steps + 1));
    }
  }, 600000);
  test('S4: relief\'s largest dot is at least 6 px at 1080, and sections\' strips at least 90 px, in Swiss designs', () => {
    let rel = 0, sec = 0, secCut = 0;
    for (let i = 0; i < seeds(900, 150); i++) {
      const s = defaultSpec(shuffleSeeds(4242 + i));
      s.style = 'swiss'; s.format = (['1:1', '3:4', '9:16', 'A'] as const)[i % 4];
      const want = i % 3 === 0 ? 'relief' : i % 3 === 1 ? 'sections' : null;
      if (want && i % 2) s.pick.motif = want; else if (want) { s.params['graphics.cut'] = 1; s.params['graphics.second'] = want; }
      const c = partCtx(s, stubMeasure, choosePalette(s), choosePairing(s), 0), d = swissDraw(c, swissLayout.plan(c)!);
      if (!d) continue;
      const k = c.W / 1080;
      for (const g of [{ name: d.first, params: d.params, box: d.box, cut: false }, ...d.cuts.map((x) => ({ ...x, cut: true }))]) {
        const it = mkGraphic(g.name, g.box, 1, 0, C, [], { W: c.W, mod: c.W / 12, ...g.params });
        if (g.name === 'relief') {
          rel++;
          const geo = reliefGeom(g.box, paramsOf(it, GRAPHICS.relief), rng(1));
          expect(geo.rmax, `shuffle ${i}: relief's screen`).toBeGreaterThanOrEqual(RELIEF_MIN_DOT * k - 1e-9);
          if (geo.dots.length && geo.field.hi - geo.field.lo > 0) expect(Math.max(...geo.dots.map((x) => x.r)), `shuffle ${i}: relief's largest dot`).toBeGreaterThanOrEqual(Math.min(geo.rmax, RELIEF_MIN_DOT * k) * 0.05);
        }
        if (g.name === 'sections') {
          sec++;
          const geo = sectionsGeom(g.box, paramsOf(it, GRAPHICS.sections), rng(1));
          if (geo.sections.length > 1) expect(g.box.h / geo.sections.length, `shuffle ${i}: a strip`).toBeGreaterThanOrEqual(SECTION_MIN_STRIP * k - 1e-9);
          // a cut-in the stream drew is two strips high at least (one picked by hand may be lower)
          if (g.cut && s.params['graphics.second'] !== 'sections') { secCut++; expect(g.box.h, `shuffle ${i}: sections cut-in`).toBeGreaterThanOrEqual(2 * SECTION_MIN_STRIP * k); }
        }
      }
    }
    expect(rel).toBeGreaterThan(floor(200));
    expect(sec).toBeGreaterThan(floor(200));
    expect(secCut).toBeGreaterThan(0);
  }, 600000);
  test('S4: relief counts its columns across the page: a cut-in shows part of the page\'s screen', () => {
    const page = { x: 0, y: 0, w: 1080, h: 1440 }, fs = { ...FS(0, 0, 77, page) };
    const p = (box: typeof BOX) => ({ ...paramsOf(mkGraphic('relief', box, 1, 0, C, [], { W: 1080, mod: 90, cols: 40 }), GRAPHICS.relief), ...fieldParams(fs) });
    const full = reliefGeom(page, p(page), rng(1)), cut = { x: 300, y: 400, w: 260, h: 300 }, part = reliefGeom(cut, p(cut), rng(1));
    expect(part.pitch).toBe(full.pitch);
    const on = new Set(full.dots.map((d) => `${d.x.toFixed(3)},${d.y.toFixed(3)}`));
    expect(part.dots.length).toBeGreaterThan(10);
    for (const d of part.dots) expect(on.has(`${d.x.toFixed(3)},${d.y.toFixed(3)}`), 'a dot off the page\'s screen').toBe(true);
  });
  test('S5: islands are land on at least 15% of the page in every format, a fifth or more in most', () => {
    for (const [w, h] of [[1080, 1080], [1080, 1440], [1080, 1920]]) {
      const shares: number[] = [];
      for (let s = 0; s < 50; s++) {
        const f = fieldOf({ seed: 1000 + s, land: 6, crop: 0, page: { x: 0, y: 0, w, h } });
        let land = 0, n = 0;
        for (let y = 0; y < h; y += 20) for (let x = 0; x < w; x += 20) { n++; if (f.at(x, y) > 0) land++; }
        shares.push(land / n);
      }
      shares.sort((a, b) => a - b);
      expect(shares[0], `${w}x${h}: the least land`).toBeGreaterThanOrEqual(0.15);
      expect(shares[25], `${w}x${h}: the median land`).toBeGreaterThanOrEqual(0.2);
    }
  });
  test('S2: the cover of each topo family graphic is its own (removing a case would count it as covering its box)', () => {
    const g = (name: string, params: Record<string, number>) => mkGraphic(name, { x: 0, y: 0, w: 1080, h: 1440 }, 1, 0, C, [], { W: 1080, mod: 90, ...params });
    expect(coverOf(g('topo', { render: 0, interval: 4, weight: 0.4 }))).toBeLessThan(0.5);
    expect(coverOf(g('topo', { render: 2, interval: 16 }))).toBe(1);
    expect(coverOf(g('topo', { render: 6, interval: 8, weight: 0.5 }))).toBeLessThan(coverOf(g('topo', { render: 0, interval: 8, weight: 0.5 })));
    expect(coverOf(g('ridges', { rows: 12, weight: 0.4 }))).toBeLessThan(0.5);
    expect(coverOf(g('flow', { count: 20, length: 0.02, weight: 0.4 }))).toBeLessThan(0.1);
    expect(coverOf(g('relief', { size: 0.3, gamma: 3 }))).toBeLessThan(0.5);
    expect(coverOf(g('sections', { height: 0.25, gap: 0.5 }))).toBeLessThan(0.5);
  });
  test('S2: Advanced hides what a topo with a render does not draw', () => {
    const inert = GRAPHICS.topo.inert!;
    for (let r = 0; r < 7; r++) {
      const k = RENDERS[r], out = inert({ render: r, land: 0 });
      for (const x of ['levels', 'hills', 'scale']) expect(out, k).toContain(x);
      expect(out.includes('every'), k + ': every').toBe(!['index', 'dashed', 'dotted'].includes(k));
      expect(out.includes('weight'), k + ': weight').toBe(k === 'bands' || k === 'layers');
      // on a coast the shoreline is drawn at the weight, so it shows
      expect(inert({ render: r, land: 5 }).includes('weight'), k + ': weight on a coast').toBe(false);
    }
    const sc = solve({ ...defaultSpec(shuffleSeeds(3)), style: 'swiss', pick: { ...defaultSpec(shuffleSeeds(3)).pick, motif: 'topo' } }, stubMeasure).scene;
    const ids = libraryControls({ spec: defaultSpec(shuffleSeeds(3)), scene: sc }, SWISS_GRAPHICS).map((c) => c.id);
    for (const x of ['levels', 'hills', 'scale']) expect(ids).not.toContain('g.topo.' + x);
    expect(ids).toContain('g.topo.render');
  }, 60000);
  test('S2: render, landform, interval and crop set by hand reach the field and every graphic of the family', () => {
    let n = 0;
    for (const s of specs({ styles: ['swiss'], formats: ['3:4', '9:16'], n: 10, variants: 'cycle', pick: { motif: 'relief' }, params: { 'graphics.second': 'topo', 'graphics.cut': 1, 'g.topo.render': 5, 'g.topo.landform': 3, 'g.topo.interval': 30, 'g.topo.crop': 0.7 } })) {
      const fam = solve(s, stubMeasure).scene.items.filter((i): i is GraphicItem => i.kind === 'graphic' && isTopoFamily(i.name));
      for (const g of fam) { expect(g.params.land, g.name).toBe(3); expect(g.params.crop, g.name).toBe(0.7); expect(g.params.fn, g.name).toBe(30); }
      const t = fam.find((g) => g.name === 'topo');
      if (t) { n++; expect(t.params.render).toBe(5); expect(t.params.interval).toBe(30); expect(t.params.landform).toBe(3); }
    }
    expect(n).toBeGreaterThan(5);
  }, 120000);
  test('M2: a hand pick never puts a figure on a map, and the second picker does not offer one', () => {
    for (let i = 0; i < 40; i++) {
      const s = defaultSpec(shuffleSeeds(i));
      s.style = 'swiss';
      s.pick.motif = i % 2 ? 'topo' : 'numeral';
      s.params['graphics.second'] = i % 2 ? 'numeral' : 'relief';
      s.params['graphics.cut'] = 1;
      const c = partCtx(s, stubMeasure, choosePalette(s), choosePairing(s), 0), d = swissDraw(c, swissLayout.plan(c)!);
      if (!d) continue;
      const names = [d.first, ...d.cuts.map((k) => k.name)];
      expect(names.some(isTopoFamily) && names.includes(NO_FIGURES), names.join(' ')).toBe(false);
      const sc = solve(s, stubMeasure).scene, ctl = controlsOf(s, sc).find((x) => x.id === 'graphics.second');
      if (ctl && ctl.kind === 'choice' && sc.graphics[0]) {
        const opts = ctl.options.map((o) => o.v);
        if (isTopoFamily(sc.graphics[0])) expect(opts).not.toContain(NO_FIGURES);
        if (sc.graphics[0] === NO_FIGURES) for (const f of TOPO_FAMILY) expect(opts).not.toContain(f);
      }
    }
    // the rule is the hand pick's alone: a second with no figure on a map is still drawn
    const s = defaultSpec(shuffleSeeds(5));
    s.style = 'swiss'; s.pick.motif = 'topo'; s.params['graphics.second'] = 'disc'; s.params['graphics.cut'] = 1;
    const c = partCtx(s, stubMeasure, choosePalette(s), choosePairing(s), 0), d = swissDraw(c, swissLayout.plan(c)!);
    if (d && d.cuts.length) expect(d.cuts[0].name).toBe('disc');
  }, 120000);
  test('M1, M3: named values in Advanced, and the field\'s landform and crop wherever the family draws it', () => {
    const base = defaultSpec(shuffleSeeds(11));
    const t = { ...base, style: 'swiss' as const, pick: { ...base.pick, motif: 'topo' } };
    const tc = controlsOf(t, solve(t, stubMeasure).scene);
    const render = tc.find((c) => c.id === 'g.topo.render');
    expect(render?.kind === 'range' && render.names).toEqual(['Hairline', 'Index', 'Bands', 'Layers', 'Dashed', 'Dotted', 'Hachure']);
    const land = tc.find((c) => c.id === 'g.topo.landform');
    expect(land?.kind === 'range' && land.names?.[6]).toBe('Islands');
    expect(tc.filter((c) => c.id === 'g.topo.landform')).toHaveLength(1);
    for (const motif of ['ridges', 'flow', 'relief', 'sections']) {
      const s = { ...base, style: 'swiss' as const, pick: { ...base.pick, motif }, params: { 'graphics.cut': 0 } };
      const sc = solve(s, stubMeasure).scene;
      if (!sc.graphics.includes(motif)) continue;
      const cs = controlsOf(s, sc);
      expect(cs.map((c) => c.id), motif).toContain('g.topo.landform');
      expect(cs.map((c) => c.id), motif).toContain('g.topo.crop');
    }
  }, 120000);
  test('S1: topo weighted three times: in 20 more windows of 300 Swiss shuffles every render shows in at least 18', () => {
    // the weight is spec 8.0's (Pedro, 26 Nov 2026: more emphasis on topography); without it, 13 of 40 windows of 300
    // missed a render at the review. This counts what the graphic stream draws, over 20 windows from other seed bases.
    let miss = 0;
    const missed: string[] = [];
    for (let w = 0; w < 20; w++) {
      const renders = new Set<number>(), lands = new Set<number>();
      for (let i = 0; i < 300; i++) {
        const s = defaultSpec(shuffleSeeds(50000 + 1000 * w + i));
        s.style = 'swiss'; s.pick.dialect = 'zurich'; s.format = (['1:1', '3:4', '9:16'] as const)[i % 3];
        const c = partCtx(s, stubMeasure, choosePalette(s), choosePairing(s), 0), d = swissDraw(c, swissLayout.plan(c)!);
        if (!d) continue;
        for (const g of [{ name: d.first, params: d.params }, ...d.cuts]) {
          if (!isTopoFamily(g.name)) continue;
          lands.add(g.params.land);
          if (g.name === 'topo') renders.add(g.params.render);
        }
      }
      expect(lands.size, `window ${w}: landforms`).toBe(7);
      if (renders.size < 7) { miss++; missed.push(`window ${w}: ${renders.size} renders`); }
    }
    expect(miss, missed.join('; ')).toBeLessThanOrEqual(2);
  }, 600000);
});
