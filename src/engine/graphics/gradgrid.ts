/**
 * A graded grid (spec 8.0, R22): a lattice of one primitive whose size, weight or tint grades across the field, in flat
 * steps: along an axis on the module, from a corner, out from a focus, in toward it, or in a wave. The circle gradient
 * grid is this with discs. The field is cut into `levels` steps; the factor of each step follows the named progression
 * (the lowest step is empty when `vanish` is on); the largest element is `hi` of a cell, so over 1 neighbours touch or
 * merge. Colours: a, and for tint the steps mixed from ground toward a (t0 to t8).
 */
import type { Rect } from '../geom';
import { MODULE_RANGE, SERIES_RANGE, moduleOf, paintPrims, paramsOf, seriesOf, terms, toTop, type Constructed, type KeyMix, type Prim, type Shape } from './construct';

export const GG_PRIMS = ['disc', 'ring', 'square', 'triangle', 'cross', 'half', 'bar'] as const;
export const GG_GRADES = ['axis', 'corner', 'out', 'in', 'wave'] as const;
export const GG_WHAT = ['size', 'weight', 'tint'] as const;

/** The factor of each step, 0 to 1: the progression's terms over the steps that draw, the lowest 0 with `vanish`. */
export function ggFactors(p: Record<string, number>): number[] {
  const L = Math.round(p.levels), v = Math.round(p.vanish) ? 1 : 0, s = seriesOf(p.series);
  return [...Array(v).fill(0), ...toTop(terms(s, L - v), 1)];
}

export interface Elem { x: number; y: number; level: number; size: number; weight: number; }

function element(kind: (typeof GG_PRIMS)[number], x: number, y: number, s: number, wt: number | null): Shape[] {
  const h = s / 2;
  if (s <= 0) return [];
  switch (kind) {
    case 'disc': return wt === null ? [{ t: 'disc', x, y, r: h }] : [{ t: 'ring', x, y, r0: Math.max(0, h - wt), r1: h }];
    case 'ring': return [{ t: 'ring', x, y, r0: Math.max(0, h - (wt ?? s * 0.18)), r1: h }];
    case 'square': return wt === null ? [{ t: 'rect', x: x - h, y: y - h, w: s, h: s }]
      : [{ t: 'rect', x: x - h, y: y - h, w: s, h: Math.min(s, wt) }, { t: 'rect', x: x - h, y: y + h - Math.min(s, wt), w: s, h: Math.min(s, wt) },
        { t: 'rect', x: x - h, y: y - h, w: Math.min(s, wt), h: s }, { t: 'rect', x: x + h - Math.min(s, wt), y: y - h, w: Math.min(s, wt), h: s }];
    case 'triangle': {
      const tri: Shape = { t: 'poly', pts: [x, y - h, x + h, y + h, x - h, y + h] };
      if (wt === null) return [tri];
      // an outline: the triangle with a smaller one cut from it about its centroid (one keyhole path, nonzero)
      const k = Math.max(0, 1 - wt / (0.31 * s)), gy = y + h / 3, P = (px: number, py: number) => [x + (px - x) * k, gy + (py - gy) * k];
      return [{ t: 'poly', pts: [x, y - h, x + h, y + h, x - h, y + h, x, y - h, ...P(x, y - h), ...P(x - h, y + h), ...P(x + h, y + h), ...P(x, y - h)] }];
    }
    case 'cross': { const a = Math.min(s, wt ?? s * 0.24); return [{ t: 'rect', x: x - h, y: y - a / 2, w: s, h: a }, { t: 'rect', x: x - a / 2, y: y - h, w: a, h: s }]; }
    case 'half': return [{ t: 'ring', x, y: y + h / 2, r0: wt === null ? 0 : Math.max(0, h - wt), r1: h, a0: 180, a1: 360 }];
    default: { const a = Math.min(s, wt ?? s * 0.34); return [{ t: 'rect', x: x - a / 2, y: y - h, w: a, h: s }]; }
  }
}

export function gradgridGeom(R: Rect, p: Record<string, number>, _r: () => number) {
  const cols = Math.round(p.cols), c = R.w / cols, rows = Math.max(1, Math.ceil(R.h / c - 1e-9));
  const kind = GG_PRIMS[Math.round(p.prim)] ?? 'disc', grade = GG_GRADES[Math.round(p.grade)] ?? 'out', what = GG_WHAT[Math.round(p.what)] ?? 'size';
  const f = ggFactors(p), L = f.length, mod = moduleOf(p.module), ang = (Math.round(p.dir) * mod * Math.PI) / 180;
  const fx = R.x + R.w * p.fx, fy = R.y + R.h * p.fy, dx = Math.cos(ang), dy = Math.sin(ang);
  // the corner nearest the focus, and the projection's range over the box along the axis
  const kx = p.fx < 0.5 ? R.x : R.x + R.w, ky = p.fy < 0.5 ? R.y : R.y + R.h;
  const corners = [[R.x, R.y], [R.x + R.w, R.y], [R.x, R.y + R.h], [R.x + R.w, R.y + R.h]];
  const proj = corners.map(([x, y]) => x * dx + y * dy), p0 = Math.min(...proj), p1 = Math.max(...proj);
  const farF = Math.max(...corners.map(([x, y]) => Math.hypot(x - fx, y - fy))), farK = Math.hypot(R.w, R.h);
  const g = (x: number, y: number): number => {
    switch (grade) {
      case 'axis': return (x * dx + y * dy - p0) / (p1 - p0 || 1);
      case 'corner': return 1 - Math.hypot(x - kx, y - ky) / farK;
      case 'in': return Math.hypot(x - fx, y - fy) / farF;
      case 'wave': return 0.5 + 0.5 * Math.sin(((x * dx + y * dy - p0) / (p1 - p0 || 1)) * Math.PI * 2 * 2);
      default: return 1 - Math.hypot(x - fx, y - fy) / farF;
    }
  };
  const elems: Elem[] = [], prims: Prim[] = [];
  const big = c * p.hi;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = R.x + (i + 0.5) * c, y = R.y + (j + 0.5) * c;
    const level = Math.max(0, Math.min(L - 1, Math.floor(Math.max(0, Math.min(1, g(x, y))) * L)));
    const k = f[level];
    const size = what === 'size' ? big * k : what === 'tint' ? (k > 0 ? big : 0) : big;
    const weight = what === 'weight' ? (big / 2) * k : 0;
    elems.push({ x, y, level, size, weight });
    if (size <= 0 || (what === 'weight' && weight <= 0)) continue;
    const col = what === 'tint' ? 't' + level : 'a';
    for (const sh of element(kind, x, y, size, what === 'weight' ? weight : null)) prims.push({ ...sh, c: col });
  }
  return { prims, elems, factors: f, cell: c, big, series: seriesOf(p.series), what };
}

export const gradgrid: Constructed = {
  name: 'gradgrid',
  // what a Programme series may step (spec 8.1: a turn, a size, a weight, a count or a cut; review R25 S1)
  series: ['cols', 'levels', 'hi'],
  params: {
    cols: { min: 4, max: 40, def: 12, int: true, log: true },
    prim: { min: 0, max: 6, def: 0, int: true },     // disc, ring, square, triangle, cross, half disc, bar
    grade: { min: 0, max: 4, def: 2, int: true },    // along an axis, from a corner, out from a focus, in toward it, a wave
    what: { min: 0, max: 2, def: 0, int: true },     // size, weight, tint
    series: { ...SERIES_RANGE, def: 0 },
    levels: { min: 3, max: 9, def: 6, int: true },
    hi: { min: 0.4, max: 1.6, def: 1 },              // the largest element, share of a cell: over 1 neighbours merge
    vanish: { min: 0, max: 1, def: 1, int: true },   // the lowest step draws nothing
    fx: { min: 0, max: 1, def: 0.3 },
    fy: { min: 0, max: 1, def: 0.7 },
    module: { ...MODULE_RANGE, def: 4 },
    dir: { min: 0, max: 7, def: 1, int: true },      // the axis, in modules from the x axis
  },
  geom: gradgridGeom,
  shows: (p) => (Math.round(p.what) === 2 ? ggFactors(p).map((k, i) => (k > 0 ? 't' + i : '')).filter(Boolean) : ['a']),
  mixes: (p) => (Math.round(p.what) === 2 ? Object.fromEntries(ggFactors(p).map((k, i) => ['t' + i, { a: 'bg', b: 'a', k } as KeyMix])) : {}),
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, gradgridGeom(g.box, paramsOf(g, gradgrid), r).prims, g.colours, T);
  },
};
