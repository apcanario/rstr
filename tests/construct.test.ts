/**
 * Row R22: the constructed graphics of spec 8.0. Pixels are read on a small software rasteriser (`tests/raster.ts`)
 * that runs each graphic's own draw; geometry is read from the data each graphic exposes.
 */
import { describe, expect, test } from 'vitest';
import type { Form } from '../src/data/palettes/types';
import { contrast, mixHex, mulHex, type Mix } from '../src/engine/colour';
import { PALETTES, formOf } from '../src/data/palettes';
import { fieldColour } from '../src/engine/parts/shared/field';
import { BRUTAL_OWN, CONSTRUCTED, GRAPHICS, prepare } from '../src/engine/graphics';
import { arcsGeom } from '../src/engine/graphics/arcs';
import { clock } from '../src/engine/graphics/clock';
import { INK_TINT, MODULES, SERIES, isConstructed, paramsOf, term, type Constructed } from '../src/engine/graphics/construct';
import { TOPO_FAMILY, fieldParams, isTopoFamily } from '../src/engine/graphics/field';
import { gradgridGeom } from '../src/engine/graphics/gradgrid';
import { chooseParams } from '../src/engine/graphics/params';
import { raysGeom } from '../src/engine/graphics/rays';
import { BRUTAL_RENDERS, SHADE_RENDERS, SWISS_RENDERS } from '../src/engine/graphics/shade';
import { squaresGeom } from '../src/engine/graphics/squares';
import { stepsGeom } from '../src/engine/graphics/steps';
import { mkGraphic } from '../src/engine/items';
import { solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { BRUTAL_GRAPHICS } from '../src/engine/parts/graphics/brutal';
import { SWISS_GRAPHICS, coloursOnHex } from '../src/engine/parts/graphics/swiss';
import { specs } from '../src/engine/proof';
import { applyColourEdits } from '../src/engine/recolour';
import { rng, skip } from '../src/engine/rng';
import type { GraphicItem, Item, Scene } from '../src/engine/scene';
import { defaultSpec } from '../src/engine/spec';
import { VALUE_NAMES } from '../src/engine/controls';
import { Raster } from './raster';
import { floor, FULL, seeds, some } from './tier';

const W = 540, BOX = { x: 30, y: 40, w: 480, h: 640 }, OUT = '#FFFFFF';
const C = { a: '#E4002B', ink: '#1B3FAB', bg: '#F2EFE8' };
const G = (n: string) => GRAPHICS[n] as Constructed;
const item = (name: string, params: Record<string, number> = {}, seed = 7, colours: Record<string, string> = C): GraphicItem =>
  prepare(mkGraphic(name, BOX, seed, 0, colours, [], { W, mod: 80, ...params }), GRAPHICS[name]);
function draw(g: GraphicItem): Raster {
  const R = new Raster(W, 720, OUT);
  GRAPHICS[g.name].draw(R as unknown as CanvasRenderingContext2D, g, skip(rng(g.seed), g.skip), clock(null));
  return R;
}
/** Pixels changed outside the box, and inside it. */
function where(R: Raster): { out: number; in: number } {
  let out = 0, inn = 0;
  for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
    const i = (y * R.w + x) * 3, painted = R.px[i] !== 255 || R.px[i + 1] !== 255 || R.px[i + 2] !== 255;
    if (!painted) continue;
    const inside = x >= BOX.x && x < BOX.x + BOX.w && y >= BOX.y && y < BOX.y + BOX.h;
    if (inside) inn++; else out++;
  }
  return { out, in: inn };
}
/**
 * Where a parameter only acts with another set (the module of an axis, not of a focus; a screen's pitch, not steps),
 * its extremes are compared with that one set; every other parameter is compared at the defaults.
 */
const CONTEXT: Record<string, Record<string, Record<string, number>>> = {
  gradgrid: { module: { grade: 0 }, dir: { grade: 0 } },
  shade: { screen: { render: 1 } },
  rays: { module: { count: 6 } },
};
const same = (a: Raster, b: Raster) => a.px.length === b.px.length && a.px.every((v, i) => v === b.px[i]);

describe('the ten constructed graphics (row R22, spec 8.0)', () => {
  test('all ten are in the library, constructed, and take t', () => {
    expect(CONSTRUCTED).toEqual(['gradgrid', 'shade', 'arcs', 'rays', 'quarter', 'tri', 'steps', 'squares', 'moire', 'overprint']);
    for (const n of CONSTRUCTED) {
      expect(typeof G(n).geom, n).toBe('function');
      expect(GRAPHICS[n].draw.length, n).toBe(4);
      expect(Object.keys(GRAPHICS[n].params).length, n).toBeGreaterThanOrEqual(3);
    }
  });
  for (const name of CONSTRUCTED) {
    test(`${name}: inside its box, deterministic, every parameter's two extremes differ in pixels`, () => {
      const base = draw(item(name)), w0 = where(base);
      expect(w0.out, `${name} default: pixels outside its box`).toBe(0);
      expect(w0.in, `${name} default: draws nothing`).toBeGreaterThan(500);
      // deterministic: the same item twice, and its geometry twice
      expect(same(base, draw(item(name))), `${name}: two draws differ`).toBe(true);
      const g = item(name), p = paramsOf(g, GRAPHICS[name]);
      expect(JSON.stringify(G(name).geom(BOX, p, rng(5)))).toBe(JSON.stringify(G(name).geom(BOX, p, rng(5))));
      for (const [k, R] of Object.entries(GRAPHICS[name].params)) {
        const ctx = CONTEXT[name]?.[k] ?? {}, lo = draw(item(name, { ...ctx, [k]: R.min })), hi = draw(item(name, { ...ctx, [k]: R.max }));
        for (const [v, r] of [[R.min, lo], [R.max, hi]] as const) {
          const w = where(r);
          expect(w.out, `${name}.${k} = ${v}: pixels outside its box`).toBe(0);
          expect(w.in, `${name}.${k} = ${v}: draws nothing`).toBeGreaterThan(0);
        }
        expect(same(lo, hi), `${name}.${k}: ${R.min} and ${R.max} give the same pixels`).toBe(false);
      }
    }, 60000);
  }
  test('a centre off the box is clipped to the box (arcs, rays)', () => {
    for (const [n, k] of [['arcs', { cx: -0.3, cy: 1.3, reach: 1.2 }], ['rays', { cx: 1.2, cy: -0.2 }]] as const) expect(where(draw(item(n, k))).out, n).toBe(0);
  });
});

/** The named progressions, written out independently of the helper (spec 8.0). */
const NAMED: Record<string, number[]> = {
  arithmetic: Array.from({ length: 24 }, (_, i) => i + 1),
  doubling: Array.from({ length: 24 }, (_, i) => 2 ** i),
  fibonacci: [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597, 2584, 4181, 6765, 10946, 17711, 28657, 46368, 75025],
  root2: Array.from({ length: 24 }, (_, i) => Math.SQRT2 ** i),
};
const seq = (s: string, n: number, P = n) => Array.from({ length: n }, (_, i) => NAMED[s][i % P]);
const onModule = (a: number, m: number) => Math.abs(a - Math.round(a / m) * m) <= 0.1;
const BIG = { x: 0, y: 0, w: 1080, h: 1440 };
const drawn = (name: string, i: number): Record<string, number> => ({ ...chooseParams(GRAPHICS[name], {}, rng(1000 + i)), W: 1080, mod: 160 });

describe('progressions and modules read from the geometry (row R22, spec 8.0: within 1 px or 0.1 degree)', () => {
  test('the helper\'s terms are the named progressions', () => {
    for (const s of SERIES) for (let i = 0; i < 20; i++) expect(term(s, i) / NAMED[s][i], `${s} ${i}`).toBeCloseTo(1, 9);
    expect([...MODULES]).toEqual([11.25, 15, 22.5, 30, 45]);
  });
  test('arcs: widths follow the progression, ends of every arc sit on the module', () => {
    for (let i = 0; i < seeds(300, 40); i++) {
      const p = drawn('arcs', i), d = arcsGeom(BIG, p, rng(i)), t = seq(d.series, d.arcs.length, d.period);
      expect(d.arcs.length).toBe(p.count);
      const w = d.arcs.map((a) => a.r1 - a.r0), unit = w[0] / t[0];
      w.forEach((x, k) => expect(Math.abs(x - unit * t[k]), `arcs ${i} arc ${k}`).toBeLessThanOrEqual(1));
      for (const a of d.arcs) { expect(onModule(a.a0, d.module), `a0 ${a.a0}`).toBe(true); expect(onModule(a.a1, d.module), `a1 ${a.a1}`).toBe(true); }
    }
  });
  test('rays: the step is the module halved, every ray on it; weights follow the progression', () => {
    for (let i = 0; i < seeds(300, 40); i++) {
      const p = drawn('rays', i), d = raysGeom(BIG, p, rng(i)), t = seq(d.series, d.angles.length, d.period);
      expect(d.step * 2 ** d.halvings).toBeCloseTo(d.module, 9);
      expect(onModule(d.angles[0], d.module)).toBe(true);
      d.angles.forEach((a, k) => expect(onModule(a - d.angles[0], d.step), `rays ${i} ray ${k}`).toBe(true));
      for (let k = 1; k < d.angles.length; k++) expect(Math.abs(d.angles[k] - d.angles[k - 1] - d.step)).toBeLessThanOrEqual(0.1);
      const top = Math.max(...t), wmax = Math.max(...d.weights);
      d.weights.forEach((x, k) => expect(Math.abs(x - (wmax * t[k]) / top), `rays ${i} weight ${k}`).toBeLessThanOrEqual(d.wedge ? 0.1 : 1));
    }
  });
  test('steps: lengths (stairs, skyline) or widths (ramp) follow the progression', () => {
    let forms = new Set<string>();
    for (let i = 0; i < seeds(300, 40); i++) {
      const p = drawn('steps', i), d = stepsGeom(BIG, p, rng(i)), t = seq(d.series, d.bars.length, d.period);
      forms.add(d.form);
      if (d.form === 'ramp') {
        const unit = d.widths[0] / t[0];
        d.widths.forEach((x, k) => expect(Math.abs(x - unit * t[k]), `ramp ${i} ${k}`).toBeLessThanOrEqual(1));
      } else {
        const L = d.form === 'skyline' ? [...d.lengths].sort((a, b) => a - b) : d.lengths, T = d.form === 'skyline' ? [...t].sort((a, b) => a - b) : t;
        const unit = Math.max(...L) / Math.max(...T);
        L.forEach((x, k) => expect(Math.abs(x - unit * T[k]), `${d.form} ${i} ${k}`).toBeLessThanOrEqual(1));
        const gap = d.gaps[0];
        d.gaps.forEach((g) => expect(Math.abs(g - gap)).toBeLessThanOrEqual(1));
      }
    }
    if (FULL) expect([...forms].sort()).toEqual(['ramp', 'skyline', 'stairs']);
  });
  test('squares: insets follow the progression (largest outside), turns sit on the module', () => {
    for (let i = 0; i < seeds(300, 40); i++) {
      const p = drawn('squares', i), d = squaresGeom(BIG, p, rng(i)), t = seq(d.series, d.insets.length, d.period).reverse();
      const unit = d.insets[0] / t[0];
      d.insets.forEach((x, k) => expect(Math.abs(x - unit * t[k]), `squares ${i} inset ${k}`).toBeLessThanOrEqual(1));
      // each side is the last less twice its inset, shrunk by 1 / (|cos D| + |sin D|) for the turn D (review R22 S3)
      const D = ((d.angles[1] - d.angles[0]) * Math.PI) / 180;
      d.sides.slice(1).forEach((s, k) => expect(Math.abs((d.sides[k] - 2 * d.insets[k]) / (Math.abs(Math.cos(D)) + Math.abs(Math.sin(D))) - s)).toBeLessThanOrEqual(1e-6));
      d.angles.forEach((a) => expect(onModule(a, d.module), `squares ${i} angle ${a}`).toBe(true));
    }
  });
  test('squares: every corner of square i + 1 lies inside square i, over 300 draws (review R22 S3)', () => {
    let turned = 0;
    for (let i = 0; i < seeds(300, 40); i++) {
      const p = drawn('squares', i), d = squaresGeom(BIG, p, rng(i));
      if (Math.round(p.turn) > 0) turned++;
      const polys = d.prims.map((q) => (q as { pts: number[] }).pts);
      for (let k = 0; k + 1 < polys.length; k++) {
        // square k's frame: its centre, its two edge directions and its half side
        const P = polys[k], cx = (P[0] + P[4]) / 2, cy = (P[1] + P[5]) / 2, h = d.sides[k] / 2;
        const ux = (P[2] - P[0]) / d.sides[k], uy = (P[3] - P[1]) / d.sides[k], vx = -uy, vy = ux;
        for (let j = 0; j < 8; j += 2) {
          const x = polys[k + 1][j] - cx, y = polys[k + 1][j + 1] - cy, a = x * ux + y * uy, b = x * vx + y * vy;
          expect(Math.max(Math.abs(a), Math.abs(b)) - h, `squares ${i}: square ${k + 1} corner ${j / 2} outside square ${k}`).toBeLessThanOrEqual(1e-6);
        }
      }
    }
    expect(turned).toBeGreaterThan(floor(100));
  });
  test('gradgrid: every element\'s size (or weight, or tint step) is its step\'s term of the progression', () => {
    for (let i = 0; i < seeds(300, 40); i++) {
      const p = drawn('gradgrid', i), d = gradgridGeom(BIG, p, rng(i)), v = Math.round(p.vanish) ? 1 : 0;
      const t = seq(d.series, d.factors.length - v), top = Math.max(...t);
      if (v) expect(d.factors[0]).toBe(0);
      t.forEach((x, k) => expect(d.factors[k + v], `gradgrid ${i} step ${k}`).toBeCloseTo(x / top, 9));
      for (const e of d.elems) {
        if (d.what === 'size') expect(Math.abs(e.size - d.big * d.factors[e.level])).toBeLessThanOrEqual(1);
        if (d.what === 'weight') expect(Math.abs(e.weight - (d.big / 2) * d.factors[e.level])).toBeLessThanOrEqual(1);
      }
      // independently of the code's formula (review R22 M4): taken in order of level the sizes (or weights) never
      // fall, and against the highest level drawn their ratios are the named progression's
      if (d.what !== 'tint' && d.elems.length && Math.max(...d.elems.map((e) => e.level)) >= v) {
        const val = (e: { size: number; weight: number }) => (d.what === 'size' ? e.size : e.weight);
        const want = (level: number) => (level < v ? 0 : t[level - v]);
        const byLevel = [...d.elems].sort((a, b) => a.level - b.level);
        byLevel.slice(1).forEach((e, k) => expect(val(e) - val(byLevel[k]), `gradgrid ${i}: level ${e.level} smaller than ${byLevel[k].level}`).toBeGreaterThanOrEqual(-1e-9));
        const ref = byLevel[byLevel.length - 1];
        for (const e of d.elems) expect(Math.abs(val(e) - (val(ref) * want(e.level)) / want(ref.level)), `gradgrid ${i}: level ${e.level} against ${ref.level}`).toBeLessThanOrEqual(1);
      }
      expect(Math.abs(d.cell * p.cols - 1080)).toBeLessThanOrEqual(1e-6);
    }
  });
});

const SMOOTH = ['gradbars', 'grid', 'horizon', 'mountains', 'sphere', 'sun', 'tunnel'];
const isShade = (i: Item): i is GraphicItem => i.kind === 'graphic' && i.name === 'shade';
function scenes(style: 'swiss' | 'brutal', motif: string | null): Scene[] {
  const out: Scene[] = [];
  for (const s of specs({ styles: [style], formats: ['1:1', '3:4', '9:16', 'A'], modes: ['light', 'dark'], n: seeds(38), variants: 'cycle', ...(motif ? { pick: { motif } } : {}) })) out.push(solve(s, stubMeasure).scene);
  return out;
}

describe('no blend in Swiss, no smooth gradient in Brutalist (row R22, spec 8.1, 8.3; tested on the Scene)', () => {
  test('the style lists: Swiss 27 with all ten (22 at R22, four more at R23, arrow at R24), Brutalist 20 without moire and overprint; the render lists', () => {
    expect(SWISS_GRAPHICS).toHaveLength(27);
    for (const n of CONSTRUCTED) expect(SWISS_GRAPHICS).toContain(n);
    expect(BRUTAL_GRAPHICS).toHaveLength(24);
    for (const n of CONSTRUCTED) expect(BRUTAL_GRAPHICS.includes(n)).toBe(n !== 'moire' && n !== 'overprint');
    expect(SWISS_RENDERS.map((r) => SHADE_RENDERS[r])).toEqual(['steps', 'halftone', 'screen']);
    expect(BRUTAL_RENDERS.map((r) => SHADE_RENDERS[r])).toEqual(['steps', 'halftone', 'screen', 'dither']);
  });
  test('Swiss outside Now: over 304 shuffles, and 304 with shade picked, no shade draws its blend (Now may: R25, tests/dialects.test.ts)', () => {
    const renders = new Set<string>();
    let shades = 0;
    for (const motif of [null, 'shade']) for (const sc of scenes('swiss', motif)) for (const it of (['edge', 'orbit', 'ticket'].includes(sc.frame) ? [] : sc.items.filter(isShade))) {
      shades++;
      renders.add(SHADE_RENDERS[it.params.render as number]);
      expect(it.params.render, JSON.stringify(it.params)).not.toBe(SHADE_RENDERS.indexOf('blend'));
    }
    expect(shades).toBeGreaterThan(floor(300));
    if (FULL) expect([...renders].sort()).toEqual(['halftone', 'screen', 'steps']);
  }, 120000);
  test('Brutalist: over 304 shuffles, and 304 with shade picked, no blend, no smooth graphic, no gradient paint', () => {
    const renders = new Set<string>();
    let shades = 0;
    for (const motif of [null, 'shade']) for (const sc of scenes('brutal', motif)) for (const it of sc.items) {
      if (it.kind === 'graphic') {
        expect(SMOOTH, it.name).not.toContain(it.name);
        if (it.name === 'shade') { shades++; renders.add(SHADE_RENDERS[it.params.render as number]); expect(it.params.render).not.toBe(SHADE_RENDERS.indexOf('blend')); }
      } else if (it.kind === 'rect') expect(typeof it.fill).toBe('string');
      else {
        expect(typeof it.fill).toBe('string');
        if (it.stroke) expect(typeof it.stroke.paint).toBe('string');
        for (const e of it.echoes ?? []) expect(typeof e.paint).toBe('string');
      }
    }
    expect(shades).toBeGreaterThan(floor(300));
    if (FULL) expect([...renders].sort()).toEqual(['dither', 'halftone', 'screen', 'steps']);
  }, 120000);
  test('a blend set by hand is moved to an allowed render (Swiss and Brutalist)', () => {
    for (const style of ['swiss', 'brutal'] as const) for (const s of specs({ styles: [style], formats: ['3:4'], modes: ['light'], n: seeds(20), variants: 'cycle', pick: { motif: 'shade' }, params: { 'g.shade.render': 4 } })) {
      for (const it of solve(s, stubMeasure).scene.items.filter(isShade)) expect(it.params.render).not.toBe(4);
    }
  });
});

describe('overprint (row R22, spec 5): the overlap is the two inks multiplied, before and after a colour edit', () => {
  const P: Form = { id: 't', name: 'T', mode: 'light', ground: '#FFFFFF', ink: '#00A0E0', accent: '#F0C000' };
  const scOf = (g: GraphicItem): Scene => ({ w: 1080, h: 1440, style: 'swiss', format: '3:4', palette: 't', pairing: '', layout: '', frame: '', transform: 'none', graphics: ['overprint'], ground: P.ground, items: [g], fonts: [], faces: [] });
  const hex = (rgb: number[]) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  const cx = BOX.x + BOX.w / 2, cy = BOX.y + BOX.h / 2;
  // an ink's recipe, mixed again by hand from the colours as `f` maps them
  const inkOf = (m: Mix, f: (c: string) => string) => mixHex(f(m.a), f(m.b), m.k ?? 0);
  for (const count of [2, 3]) test(`${count} shapes`, () => {
    const g = item('overprint', { count, overlap: 0.6 }, 7, { a: P.accent, ink: P.ink, bg: P.ground });
    const m0 = g.mixed!.o0, m1 = g.mixed!.o1, id = (c: string) => c;
    // the inks are mixed from the palette's own colours
    for (const m of [m0, m1]) for (const c of [m.a, m.b]) expect([P.accent, P.ink, P.ground]).toContain(c);
    // the centre of the box lies in every shape (they step about it by less than their size)
    const i0 = inkOf(m0, id), i1 = inkOf(m1, id), want = count === 2 ? mulHex(i0, i1) : mulHex(i0, i1, i0);
    expect(hex(draw(g).at(cx, cy))).toBe(want);
    expect(g.fills).toContain(want);
    const s = { ...defaultSpec(), pick: { ...defaultSpec().pick, colours: { light: { accent: '#E0109A', ink: '#20C040' } } } };
    const edit = (c: string) => (c === P.accent ? '#E0109A' : c === P.ink ? '#20C040' : c);
    const edited = applyColourEdits(scOf(g), P, s).items[0] as GraphicItem;
    const j0 = inkOf(m0, edit), j1 = inkOf(m1, edit), want2 = count === 2 ? mulHex(j0, j1) : mulHex(j0, j1, j0);
    expect(hex(draw(edited).at(cx, cy))).toBe(want2);
    expect(edited.colours.o0).toBe(j0);
    expect(edited.colours.o1).toBe(j1);
    expect(edited.colours[count === 2 ? 'x01' : 'x012']).toBe(want2);
    expect(edited.fills).toContain(want2);
    expect(edited.fills).not.toContain(want);
  });
  test('on every Swiss palette, both forms, every plate it may sit on: the overlap shows against each ink (review R22 S1)', () => {
    const low: string[] = [];
    let n = 0;
    for (const pal of PALETTES.swiss) for (const mode of ['light', 'dark'] as const) {
      const F = formOf(pal, mode);
      const plates = [...new Set([F.ground, F.ink, F.accent, fieldColour(F)])];
      for (const plate of plates) {
        const g = item('overprint', { count: 2, overlap: 0.6 }, 7, coloursOnHex(F, plate)), C = g.colours;
        n++;
        // the pixel at the centre is the overlap, so what is checked is what is drawn
        expect(hex(draw(g).at(cx, cy))).toBe(C.x01);
        const r = Math.min(contrast(C.x01, C.o0), contrast(C.x01, C.o1));
        if (r < 1.25) low.push(`${pal.id} ${mode} on ${plate}: ${C.o0} x ${C.o1} = ${C.x01}, ${r.toFixed(2)}`);
      }
    }
    // ground, ink and accent in each form, and the field colour where it is not one of them (a form with the accent
    // equal to ink, Yellow's light and both of Mono's since R24, has two plates)
    const same = PALETTES.swiss.flatMap((p) => (['light', 'dark'] as const).filter((m) => p[m].accent === p[m].ink)).length;
    expect(same).toBe(3);
    expect(n).toBeGreaterThanOrEqual(PALETTES.swiss.length * 2 * 3 - same);
    expect(low).toEqual([]);
  });
});

describe('an accent equal to ink (review R22 S4): every two-colour constructed graphic still shows two colours', () => {
  const BW = { a: '#111111', ink: '#111111', bg: '#F2EFE8' };
  const TWO: [string, Record<string, number>][] = [
    ['squares', { fill: 1 }], ['squares', { fill: 2 }], ['arcs', { inkEvery: 2 }], ['rays', { inkEvery: 2 }], ['steps', { inkEvery: 2 }],
    ['tri', { form: 1, inkEvery: 2 }], ['quarter', { roles: 3 }], ['shade', { to: 1, render: 0 }], ['moire', {}], ['overprint', {}],
  ];
  for (const [name, p] of TWO) test(`${name} ${JSON.stringify(p)}`, () => {
    const g = item(name, p, 7, BW), R = draw(g), seen = new Set<string>();
    for (let y = BOX.y; y < BOX.y + BOX.h; y++) for (let x = BOX.x; x < BOX.x + BOX.w; x++) {
      const i = (y * R.w + x) * 3;
      if (R.px[i] === 255 && R.px[i + 1] === 255 && R.px[i + 2] === 255) continue;
      seen.add(`${R.px[i]},${R.px[i + 1]},${R.px[i + 2]}`);
    }
    expect(seen.size, `${name}: painted colours ${[...seen].join(' ')}`).toBeGreaterThanOrEqual(2);
    // the ink is a flat tint of the accent toward the ground (bundle 8 E1), mixed again from edited colours
    expect(g.colours.ink).toBe(mixHex(BW.a, BW.bg, INK_TINT));
    expect(g.mixed?.ink).toEqual({ a: BW.a, b: BW.bg, k: INK_TINT });
  });
});

describe('bundle 8 E1: a constructed graphic paints on every Swiss palette form, accent = ink included', () => {
  const W2 = 200, BOX2 = { x: 10, y: 10, w: 180, h: 240 };
  // R33: trio paints its three forms in colours of their own (sq, tr, ci: Bauhaus' accent, accent2, accent3), never in a
  // Swiss accent and ink, so it is read in tests/bauhaus.test.ts instead, as R34's partition and planes are in
  // tests/destijl.test.ts; elbow paints a and ink and is read here
  const ALL = Object.keys(GRAPHICS).filter((n) => isConstructed(GRAPHICS[n]) && !['trio', 'partition', 'planes'].includes(n));
  const fp = (name: string, land: number) => (isTopoFamily(name) ? fieldParams({ seed: 4242, land, crop: 0, page: BOX2 }) : {});
  const mk = (name: string, p: Record<string, number>, C2: Record<string, string>) =>
    prepare(mkGraphic(name, BOX2, 7, 0, C2, [], { W: W2, mod: 30, ...p }), GRAPHICS[name]);
  /** Pixels of the box off the item's ground, the graphic drawn over that ground (no antialiasing). */
  const off = (g: GraphicItem, bg: string) => {
    const R = new Raster(W2, 260, bg);
    GRAPHICS[g.name].draw(R as unknown as CanvasRenderingContext2D, g, skip(rng(g.seed), g.skip), clock(null));
    const b = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16));
    let n = 0;
    for (let y = BOX2.y; y < BOX2.y + BOX2.h; y++) for (let x = BOX2.x; x < BOX2.x + BOX2.w; x++) {
      const i = (y * R.w + x) * 3;
      if (R.px[i] !== b[0] || R.px[i + 1] !== b[1] || R.px[i + 2] !== b[2]) n++;
    }
    return n;
  };
  /** An accent distinct from the ground and the ink: the reference the item's own colours are measured against. */
  const distinct = (ink: string, bg: string) =>
    ['#E4002B', '#1B3FAB', '#00A651', '#F6C700'].map((x) => [x, Math.min(contrast(x, bg), contrast(x, ink))] as const).sort((p, q) => q[1] - p[1])[0][0];
  /** Defaults, each integer parameter at both ends, and three seeded rolls. */
  const cases = (name: string): Record<string, number>[] => {
    const G2 = GRAPHICS[name], out: Record<string, number>[] = [{}];
    for (const [k, R] of Object.entries(G2.params)) if (R.int) out.push({ [k]: R.min }, { [k]: R.max });
    for (const sd of [11, 22, 33]) out.push(chooseParams(G2, {}, rng(sd)));
    return out;
  };
  test('every constructed graphic, every Swiss palette, both forms, every plate: at least 0.9 of the pixels a distinct accent paints', () => {
    // R26: Brutalist's own four are constructed too; elbow (R33); wedge and struts (R35); scallop, ziggurat and zigzag (R36); cutouts and spray (R37)
    expect(ALL.length).toBe(CONSTRUCTED.length + TOPO_FAMILY.length + BRUTAL_OWN.length + 8);
    const low: string[] = [];
    let n = 0, eq = 0;
    for (const name of ALL) {
      const cs = some(cases(name), 5, ALL.indexOf(name));
      // at small a graphic meets one palette and every fifth case, from another start each
      for (const pal of some(PALETTES.swiss, 14, ALL.indexOf(name))) for (const mode of ['light', 'dark'] as const) {
        const F = formOf(pal, mode);
        for (const plate of [...new Set([F.ground, F.ink, F.accent, fieldColour(F)])]) {
          const C2 = coloursOnHex(F, plate), ref = { ...C2, a: distinct(C2.ink, C2.bg) };
          if (C2.a.toLowerCase() === C2.ink.toLowerCase()) eq++;
          cs.forEach((p0, i) => {
            const p = { ...p0, ...fp(name, i % 7) }, a = off(mk(name, p, ref), C2.bg), b = off(mk(name, p, C2), C2.bg);
            n++;
            if (b < 0.9 * a) low.push(`${name} ${JSON.stringify(p0)} ${pal.id} ${mode} on ${plate}: ${b} of ${a}`);
          });
        }
      }
    }
    // Yellow light has the accent equal to the ink, on its ground and on its ink plate
    if (FULL) expect(eq).toBeGreaterThanOrEqual(2);
    expect(n).toBeGreaterThan(floor(1000));
    expect(low).toEqual([]);
  }, 1200000);
  test('Swiss Yellow light, each constructed graphic pinned: every constructed item on the Scene paints, its ink is not its ground', () => {
    const swiss = SWISS_GRAPHICS.filter((n) => isConstructed(GRAPHICS[n]));
    expect(swiss.length).toBeGreaterThanOrEqual(10);
    const low: string[] = [];
    for (const motif of swiss) {
      let seen = 0;
      for (const s of specs({ styles: ['swiss'], formats: ['3:4'], n: seeds(8, 2), variants: 'cycle', pick: { motif, palette: 'yellow' } })) {
        s.mode = 'light';
        for (const g of solve(s, stubMeasure).scene.items) {
          if (g.kind !== 'graphic' || !isConstructed(GRAPHICS[g.name])) continue;
          expect(g.colours.ink.toLowerCase(), `${g.name}: ink is the ground`).not.toBe(g.colours.bg.toLowerCase());
          // the item's parameters and colours redrawn in the test box, against the same with a distinct accent
          const p = { ...Object.fromEntries(Object.entries(g.params).filter(([k, v]) => typeof v === 'number' && k in GRAPHICS[g.name].params)), ...fp(g.name, Number(g.params.land) || 0) } as Record<string, number>;
          const ink0 = g.mixed?.ink?.a ?? g.colours.ink, own = { a: g.colours.a, ink: ink0, bg: g.colours.bg };
          const a = off(mk(g.name, p, { ...own, a: distinct(ink0, own.bg) }), own.bg), b = off(mk(g.name, p, own), own.bg);
          if (!(b > 0) || b < 0.9 * a) low.push(`${g.name} ${JSON.stringify(p)} seed ${g.seed}: ${b} of ${a}`);
          if (g.name === motif) seen++;
        }
      }
      expect(seen, motif).toBeGreaterThan(0);
    }
    expect(low).toEqual([]);
  }, 1200000);
});

describe('bundle 8 M1: Advanced names the values of the R22 parameters', () => {
  test('every named parameter has one name per value; series, module and each form, shape and kind are named', () => {
    for (const [g, ks] of Object.entries(VALUE_NAMES)) for (const [k, names] of Object.entries(ks)) {
      const R = GRAPHICS[g]?.params[k];
      expect(R?.int, `${g}.${k}`).toBe(true);
      expect(names, `${g}.${k}`).toHaveLength(R.max - R.min + 1);
      expect(names.every((x) => typeof x === 'string' && x.length > 0 && !/^\d+$/.test(x)), `${g}.${k}`).toBe(true);
    }
    for (const g of CONSTRUCTED) for (const k of ['series', 'module', 'form', 'shape', 'kind', 'prim', 'grade', 'what', 'rule'])
      if (GRAPHICS[g].params[k]) expect(VALUE_NAMES[g]?.[k], `${g}.${k}`).toBeDefined();
    expect(VALUE_NAMES.arcs.module[0]).toBe('11.25°');
  });
});
