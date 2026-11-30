/**
 * Row R23: topography (spec 8.0). One height field per design read by the topo family; topo's seven renders and seven
 * landforms; ridges, flow, relief and sections. Pixels on the software rasteriser (`tests/raster.ts`), geometry from
 * the data each graphic exposes.
 */
import { describe, expect, test } from 'vitest';
import { GRAPHICS, prepare } from '../src/engine/graphics';
import { clock } from '../src/engine/graphics/clock';
import { paintPrims, paramsOf } from '../src/engine/graphics/construct';
import { LANDFORMS, TOPO_FAMILY, fieldOf, fieldParams, isTopoFamily, type FieldSpec } from '../src/engine/graphics/field';
import { reliefGeom } from '../src/engine/graphics/relief';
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
const FS = (land: number, crop = 0, seed = 4242, page = BOX): FieldSpec => ({ seed, land, crop, page });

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
  }, 120000);
  test('interval and crop: their two ends give different pixels; the close crop shows a few lines', () => {
    const at = (p: Record<string, number>) => hash(draw(item('topo', { render: 0, interval: 16, ...fieldParams(FS(0)), ...p })));
    expect(at({ interval: 4 })).not.toBe(at({ interval: 60 }));
    expect(at({ crop: 0 })).not.toBe(at({ crop: 1 }));
    // the close-up: a handful of lines cross the box (spec: "a close-up of three or four lines")
    for (let s = 0; s < 20; s++) {
      const g = topoGeom(BOX, { ...paramsOf(item('topo', { render: 0, interval: 16 }), GRAPHICS.topo), ...fieldParams(FS(0, 1, 100 + s)) }, rng(1));
      const n = g.lines.filter((l) => l.paths.length).length;
      expect(n, `seed ${s}: lines at the closest crop`).toBeGreaterThanOrEqual(1);
      expect(n, `seed ${s}: lines at the closest crop`).toBeLessThanOrEqual(8);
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
    for (const s of specs({ styles: ['swiss'], formats: ['3:4', '9:16'], n: 30, variants: 'cycle', pick: { motif: 'topo' }, params: { 'graphics.second': 'relief', 'graphics.cut': 1 } })) {
      const sc = solve(s, stubMeasure).scene, fam = sc.items.filter((i): i is GraphicItem => i.kind === 'graphic' && isTopoFamily(i.name));
      if (fam.length < 2) continue;
      both++;
      const key = (g: GraphicItem) => ['fs', 'land', 'crop', 'fx', 'fy', 'fw', 'fh'].map((k) => g.params[k]).join();
      expect(new Set(fam.map(key)).size).toBe(1);
      // the same land: the topo's summit and the relief's largest dot (when the relief's box holds the summit)
      const t = fam.find((g) => g.name === 'topo')!, r = fam.find((g) => g.name === 'relief')!;
      const fs: FieldSpec = { seed: t.params.fs as number, land: t.params.land as number, crop: t.params.crop as number, page: { x: t.params.fx as number, y: t.params.fy as number, w: t.params.fw as number, h: t.params.fh as number } };
      const f = fieldOf(fs), tg = topoGeom(t.box, paramsOf(t, GRAPHICS.topo), rng(1)), rg = reliefGeom(r.box, paramsOf(r, GRAPHICS.relief), rng(1));
      expect(tg.field).toBe(f);
      expect(rg.field).toBe(f);
      // the type, layout and colour seeds do not move the field
      const s2 = { ...s, seeds: { ...s.seeds, layout: s.seeds.layout + 1, colour: s.seeds.colour + 1, type: s.seeds.type + 1 } };
      const t2 = solve(s2, stubMeasure).scene.items.find((i): i is GraphicItem => i.kind === 'graphic' && i.name === 'topo');
      if (t2) { expect(t2.params.fs).toBe(t.params.fs); expect(t2.params.land).toBe(t.params.land); expect(t2.params.render).toBe(t.params.render); }
    }
    expect(both).toBeGreaterThan(10);
  }, 120000);
});

describe('Swiss draws the topography (R23)', () => {
  test('26 graphics, the four new and topo among them, every one in the library', () => {
    expect(SWISS_GRAPHICS).toHaveLength(26);
    for (const g of [...TOPO_FAMILY]) expect(SWISS_GRAPHICS).toContain(g);
    for (const g of SWISS_GRAPHICS) expect(GRAPHICS[g], g).toBeDefined();
  });
  test('in 300 Swiss shuffles every render and every landform appears at least once (tested, on the Scene)', () => {
    const renders = new Set<number>(), lands = new Set<number>();
    let topos = 0;
    for (let i = 0; i < 300; i++) {
      const s = defaultSpec(shuffleSeeds(i));
      s.style = 'swiss'; s.format = (['1:1', '3:4', '9:16'] as const)[i % 3];
      for (const g of solve(s, stubMeasure).scene.items) {
        if (g.kind !== 'graphic' || !isTopoFamily(g.name)) continue;
        lands.add(g.params.land as number);
        if (g.name === 'topo') { topos++; renders.add(g.params.render as number); expect(g.params.landform).toBe(g.params.land); }
      }
    }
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
