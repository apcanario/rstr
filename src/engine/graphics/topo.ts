/**
 * Contour lines over the design's height field (Swiss, spec 8.0 Topography, R23). Four parameters on top of R5's:
 * render (hairline, index, bands, layers, dashed, dotted, hachure), landform (the field's, seven), interval (4 to 60
 * lines) and crop (whole massif to a close-up). They are `own`: the Swiss graphics part draws them from a stream of
 * their own, so no older stream moves. An item with no render (Postmodern's faint contours, a design kept from before
 * R23 in the smoke's R7 comparison) draws as R5 did: its own hills from its stream, index lines in `a`. No figure is
 * ever drawn on a map (spec 8.0: no spot heights).
 * Colours: ink (lines, bands, ticks, shoreline), a (index lines), and for layers tints `t0`..`t9` from bg to a.
 */
import type { Rect } from '../geom';
import { TAU } from './clock';
import { paintPrims, paramsOf, type Constructed, type KeyMix, type Prim, type Shape } from './construct';
import { CROP_RANGE, LANDFORM_RANGE, contourSet, contours, fieldOf, fieldSpecOf, sample, sampleClosed, gridGrad, type Field } from './field';
import { val } from './params';
import type { Ctx } from './types';
import type { GraphicItem } from '../scene';
import type { Clock } from './clock';

/** The seven renders of spec 8.0, in the order of the `render` parameter. */
export const RENDERS = ['hairline', 'index', 'bands', 'layers', 'dashed', 'dotted', 'hachure'] as const;
/** Layers: at most this many tints between ground and accent (more intervals share them, in order). */
export const LAYER_TINTS = 10;
const tintsOf = (n: number) => Math.max(2, Math.min(LAYER_TINTS, n - 1));

/** Points every `sp` px along a polyline, and the unit tangent there. */
function along(line: number[], sp: number, off = 0.5): { x: number; y: number; tx: number; ty: number }[] {
  const out: { x: number; y: number; tx: number; ty: number }[] = [];
  let next = sp * off;
  let s = 0;
  for (let i = 2; i < line.length; i += 2) {
    const ax = line[i - 2], ay = line[i - 1], bx = line[i], by = line[i + 1], L = Math.hypot(bx - ax, by - ay);
    if (L <= 0) continue;
    while (next <= s + L) { const t = (next - s) / L; out.push({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t, tx: (bx - ax) / L, ty: (by - ay) / L }); next += sp; }
    s += L;
  }
  return out;
}
/** A polyline cut into dashes of length d with gaps g. */
export function dashes(line: number[], d: number, g: number): number[][] {
  const out: number[][] = [];
  let cur: number[] | null = null, pos = 0, on = true, left = d;
  for (let i = 2; i < line.length; i += 2) {
    let ax = line[i - 2], ay = line[i - 1];
    const bx = line[i], by = line[i + 1];
    let L = Math.hypot(bx - ax, by - ay);
    while (L > 0) {
      const t = Math.min(L, left), nx = ax + ((bx - ax) * t) / L, ny = ay + ((by - ay) * t) / L;
      if (on) { if (!cur) cur = [ax, ay]; cur.push(nx, ny); }
      left -= t; L -= t; pos += t; ax = nx; ay = ny;
      if (left <= 1e-9) {
        if (on && cur) { out.push(cur); cur = null; }
        on = !on; left = on ? d : g;
      }
    }
  }
  if (cur && cur.length >= 4) out.push(cur);
  return out;
}

export interface TopoGeom { prims: Prim[]; field: Field; levels: number[]; lines: { L: number; paths: number[][] }[]; render: number; }

export function topoGeom(box: Rect, p: Record<string, number>, r: () => number): TopoGeom {
  const W = p.W, f = fieldOf(fieldSpecOf(p, box, r)), render = Math.max(0, Math.min(RENDERS.length - 1, Math.round(p.render)));
  const n = Math.max(2, Math.round(p.interval)), wt = p.weight, every = Math.max(2, Math.round(p.every));
  const g = sample(f, box, W / 135);
  const levels: number[] = [];
  for (let k = 1; k < n; k++) levels.push(f.llo + ((f.lhi - f.llo) * k) / n);
  const hair = W * 0.0019 * wt, heavy = W * 0.0046 * wt;
  const prims: Prim[] = [], lines: TopoGeom['lines'] = [];
  const isIndex = (k: number) => (k + 1) % every === 0;
  const kind = RENDERS[render];
  // every line at once, for the renders that draw lines
  const all = kind === 'bands' || kind === 'layers' ? [] : contourSet(g, levels);
  const contourOf = (k: number) => { const paths = all[k]; lines.push({ L: levels[k], paths }); return paths; };
  if (kind === 'bands' || kind === 'layers') {
    // band b lies between levels b - 1 and b (band 0 below the first): the region above a level is the even-odd fill of
    // its closed rings, and a run of bands is the even-odd fill of the rings at its two ends, so the field is painted
    // once. Bands fill every other band in ink (the ground shows between); layers step a tint from the ground up to the
    // accent, one fill per tint; the lowest band is the ground in both.
    const T = tintsOf(n), rings = contourSet(sampleClosed(f, box, W / 135), levels), top = levels.length;
    const run = (b0: number, b1: number, c: string) => {
      const ps = [...rings[b0 - 1], ...(b1 < top ? rings[b1] : [])];
      if (ps.length) prims.push({ t: 'multi', parts: ps.map((pts) => ({ t: 'poly', pts }) as Shape), evenodd: true, c });
    };
    if (kind === 'bands') for (let b = 2; b <= top; b += 2) run(b, b, 'ink');
    else for (let t = 0; t < T; t++) {
      // the bands of tint t: b - 1 in [t top / T, (t + 1) top / T)
      const b0 = Math.ceil((t * top) / T) + 1, b1 = Math.ceil(((t + 1) * top) / T);
      if (b1 >= b0) run(b0, b1, 't' + t);
    }
    levels.forEach((L, k) => lines.push({ L, paths: rings[k] }));
  } else if (kind === 'hairline' || kind === 'index') {
    const norm: number[][] = [], idx: number[][] = [];
    levels.forEach((_, k) => (kind === 'index' && isIndex(k) ? idx : norm).push(...contourOf(k)));
    prims.push({ t: 'line', paths: norm, w: hair, c: 'ink' });
    if (idx.length) prims.push({ t: 'line', paths: idx, w: heavy, c: 'a' });
  } else if (kind === 'dashed') {
    const norm: number[][] = [], idx: number[][] = [], d = Math.max(W * 0.01, hair * 5), gap = d * 0.7;
    levels.forEach((_, k) => { for (const l of contourOf(k)) if (isIndex(k)) idx.push(l); else norm.push(...dashes(l, d, gap)); });
    prims.push({ t: 'line', paths: norm, w: hair, c: 'ink' });
    if (idx.length) prims.push({ t: 'line', paths: idx, w: heavy, c: 'a' });
  } else if (kind === 'dotted') {
    const norm: Shape[] = [], idx: Shape[] = [], rad = Math.max(W * 0.0014, hair * 0.9), sp = Math.max(W * 0.008, rad * 3.2);
    levels.forEach((_, k) => {
      const big = isIndex(k), R = big ? rad * 1.7 : rad;
      for (const l of contourOf(k)) for (const q of along(l, big ? sp * 1.4 : sp)) (big ? idx : norm).push({ t: 'disc', x: q.x, y: q.y, r: R });
    });
    if (norm.length) prims.push({ t: 'multi', parts: norm, c: 'ink' });
    if (idx.length) prims.push({ t: 'multi', parts: idx, c: 'a' });
  } else {
    // hachure: short ticks down the slope from each line, as long as the gap to the next line below (capped)
    const ticks: number[][] = [], dz = (f.lhi - f.llo) / n, sp = Math.max(W * 0.011, hair * 4), cap = W * 0.025;
    levels.forEach((_, k) => {
      for (const l of contourOf(k)) for (const q of along(l, sp)) {
        const [gx, gy] = gridGrad(g, q.x, q.y), m = Math.hypot(gx, gy);
        if (m < 1e-9) continue;
        const len = Math.min(cap, (0.85 * dz) / m);
        ticks.push([q.x, q.y, q.x - (gx / m) * len, q.y - (gy / m) * len]);
      }
    });
    prims.push({ t: 'line', paths: ticks, w: hair, c: 'ink' });
  }
  // a coast or islands: one heavy shoreline over a flat sea (spec 8.0)
  if (f.sea) {
    const shore = contours(g, f.lo + (f.hi - f.lo) * 0.004);
    if (shore.length) prims.push({ t: 'line', paths: shore, w: Math.max(W * 0.006 * Math.min(2, Math.max(0.6, wt)), hair * 1.5), c: 'ink' });
  }
  return { prims, field: f, levels, lines, render };
}

/** R5's topo, unchanged: its own hills from its stream over its box (Postmodern's contours; the smoke's R7 comparison). */
function drawR5(ctx: Ctx, g: GraphicItem, r: () => number, T: Clock) {
  const G = topo, R = g.box, C = g.colours, W = Number(g.params.W);
  const levels = val(g, G, 'levels'), wt = val(g, G, 'weight'), n = val(g, G, 'hills'), sc = val(g, G, 'scale'), every = val(g, G, 'every');
  const hills: { x: number; y: number; s: number; a: number; p: number }[] = [];
  for (let i = 0; i < n; i++) hills.push({ x: r(), y: r(), s: sc * (0.6 + r() * 0.8), a: (r() < 0.25 ? -1 : 1) * (0.5 + r()), p: r() * TAU });
  const step = W / 135, nx = Math.ceil(R.w / step) + 1, ny = Math.ceil(R.h / step) + 1, asp = R.h / R.w;
  const f = new Float32Array(nx * ny);
  let lo = 1e9, hi = -1e9;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const u = i / (nx - 1), v = (j / (ny - 1)) * asp;
    let z = 0;
    for (const h of hills) {
      const hx = h.x + 0.05 * Math.cos(TAU * T.ph + h.p), hy = (h.y + 0.05 * Math.sin(TAU * T.ph + h.p)) * asp;
      z += h.a * Math.exp(-((u - hx) * (u - hx) + (v - hy) * (v - hy)) / (h.s * h.s));
    }
    f[j * nx + i] = z; if (z < lo) lo = z; if (z > hi) hi = z;
  }
  ctx.lineCap = 'round';
  for (let k = 1; k < levels; k++) {
    const L = lo + (hi - lo) * k / levels, index = k % every === 0;
    ctx.beginPath();
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = f[j * nx + i], b = f[j * nx + i + 1], c = f[(j + 1) * nx + i + 1], d = f[(j + 1) * nx + i];
      const m = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0);
      if (m === 0 || m === 15) continue;
      const x0 = R.x + i * step, y0 = R.y + j * step;
      const top = [x0 + step * (L - a) / (b - a), y0], rgt = [x0 + step, y0 + step * (L - b) / (c - b)];
      const bot = [x0 + step * (L - d) / (c - d), y0 + step], lft = [x0, y0 + step * (L - a) / (d - a)];
      const seg = (p: number[], q: number[]) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
      switch (m) {
        case 1: case 14: seg(lft, bot); break;
        case 2: case 13: seg(bot, rgt); break;
        case 3: case 12: seg(lft, rgt); break;
        case 4: case 11: seg(top, rgt); break;
        case 6: case 9: seg(top, bot); break;
        case 7: case 8: seg(lft, top); break;
        case 5: seg(lft, top); seg(bot, rgt); break;
        case 10: seg(lft, bot); seg(top, rgt); break;
      }
    }
    ctx.strokeStyle = index ? C.a : C.ink;
    ctx.lineWidth = W * (index ? 0.0046 : 0.0019) * wt;
    ctx.stroke();
  }
}

/** Drawn as R5 drew it: no render on the item. */
export const isR5Topo = (g: GraphicItem) => typeof g.params.render !== 'number';

export const topo: Constructed = {
  name: 'topo',
  // what a Programme series may step (spec 8.1: a turn, a size, a weight, a count or a cut; review R25 S1)
  series: ['weight'],
  keepInk: true,
  params: {
    levels: { min: 5, max: 40, def: 16, int: true },     // R5's line count (the R5 draw only)
    weight: { min: 0.4, max: 12, def: 1, log: true },    // x the hairline
    hills: { min: 2, max: 9, def: 5, int: true },        // R5's hills (the R5 draw only)
    scale: { min: 0.08, max: 0.5, def: 0.27, log: true }, // R5's hill radius, share of the box width (the R5 draw only)
    every: { min: 2, max: 6, def: 4, int: true },         // every n-th line is an index line
    render: { min: 0, max: 6, def: 1, int: true, own: true },
    landform: LANDFORM_RANGE,
    interval: { min: 4, max: 60, def: 16, int: true, own: true },
    crop: CROP_RANGE,
  },
  geom: topoGeom,
  shows: (p) => {
    const k = RENDERS[Math.round(p.render)] ?? 'index', sea = (p.land ?? p.landform) >= 5 ? ['ink'] : [];
    if (k === 'layers') return [...Array.from({ length: tintsOf(Math.round(p.interval)) }, (_, i) => 't' + i), ...sea];
    if (k === 'index' || k === 'dashed' || k === 'dotted') return ['ink', 'a'];
    return ['ink'];
  },
  mixes: (p) => {
    if (RENDERS[Math.round(p.render)] !== 'layers') return {};
    const T = tintsOf(Math.round(p.interval)), out: Record<string, KeyMix> = {};
    for (let i = 0; i < T; i++) out['t' + i] = { a: 'bg', b: 'a', k: (i + 1) / T };
    return out;
  },
  inert: (p) => {
    if (typeof p.render !== 'number') return ['render', 'landform', 'interval', 'crop'];
    const k = RENDERS[Math.round(p.render)], out = ['levels', 'hills', 'scale'];
    if (k !== 'index' && k !== 'dashed' && k !== 'dotted') out.push('every');
    if ((k === 'bands' || k === 'layers') && !(Number(p.land ?? p.landform) >= 5)) out.push('weight');
    return out;
  },
  draw(ctx, g, r, T) {
    if (isR5Topo(g)) { drawR5(ctx, g, r, T); return; }
    paintPrims(ctx, g.box, topoGeom(g.box, paramsOf(g, topo), r).prims, g.colours, T);
  },
};
