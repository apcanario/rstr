/**
 * The three basic forms together (spec 8.13, R33): a circle, a square and a triangle in a row, stacked, overlapping on a
 * diagonal or one inside the other; solid or in outline. Their sizes step by a named progression (spec 8.0), the
 * triangle's point is up, down, left or right, and they overlap from not at all to half their size. Each form takes its
 * own colour key (`sq` the square, `tr` the triangle, `ci` the circle): Bauhaus Dessau gives them accent, accent2 and
 * accent3 (Kandinsky's pairing, spec 8.13), so the geometry never depends on a palette. `one` (1 to 3) draws one form
 * alone, as large as the box holds: the forms a layout stands at a bar's end (Dessau `diagonal`); it is the layout's,
 * carried on the item beside the parameters (not a parameter: no value set by hand changes it). Everything lies inside the box at every end of every parameter (tested).
 */
import type { Rect } from '../geom';
import { SERIES_RANGE, paintPrims, paramsOf, seriesOf, terms, type Constructed, type Prim, type Shape } from './construct';

export const TRIO_ARRANGEMENTS = ['row', 'stack', 'overlap', 'nested'] as const;
export const TRIO_FORMS = ['square', 'triangle', 'circle'] as const;
export type TrioForm = (typeof TRIO_FORMS)[number];
/** The colour key of each form. */
export const TRIO_KEY: Record<TrioForm, string> = { square: 'sq', triangle: 'tr', circle: 'ci' };
/** The six orders of the three forms. */
const ORDERS: TrioForm[][] = [
  ['square', 'triangle', 'circle'], ['square', 'circle', 'triangle'], ['triangle', 'square', 'circle'],
  ['triangle', 'circle', 'square'], ['circle', 'square', 'triangle'], ['circle', 'triangle', 'square'],
];
const H3 = Math.sqrt(3) / 2;

/** A form's extent across and down at size s (its side, or its diameter): the triangle is s by s√3/2, turned with its point. */
function extent(f: TrioForm, s: number, point: number): [number, number] {
  if (f !== 'triangle') return [s, s];
  return point === 0 || point === 1 ? [s, s * H3] : [s * H3, s];
}
/** One form in the box (x, y, w, h) it fills, solid or as an outline of weight wt. */
function formShape(f: TrioForm, x: number, y: number, w: number, h: number, point: number, wt: number): Shape {
  const solid = (s: Shape): Shape => s;
  if (f === 'circle') {
    const r = Math.min(w, h) / 2, cx = x + w / 2, cy = y + h / 2;
    return wt > 0 ? { t: 'ring', x: cx, y: cy, r0: Math.max(0, r - wt), r1: r } : solid({ t: 'disc', x: cx, y: cy, r });
  }
  const poly = (pts: number[], inset: number[]): Shape => (wt > 0 ? { t: 'multi', parts: [{ t: 'poly', pts }, { t: 'poly', pts: inset }], evenodd: true } : { t: 'poly', pts });
  if (f === 'square') {
    const s = Math.min(w, h), X = x + (w - s) / 2, Y = y + (h - s) / 2, k = Math.min(wt, s / 2);
    return poly([X, Y, X + s, Y, X + s, Y + s, X, Y + s], [X + k, Y + k, X + s - k, Y + k, X + s - k, Y + s - k, X + k, Y + s - k]);
  }
  // the triangle, its point up (0), down (1), left (2) or right (3)
  const tri = (X: number, Y: number, W: number, H: number): number[] =>
    point === 0 ? [X + W / 2, Y, X + W, Y + H, X, Y + H] : point === 1 ? [X, Y, X + W, Y, X + W / 2, Y + H]
      : point === 2 ? [X, Y + H / 2, X + W, Y, X + W, Y + H] : [X, Y, X + W, Y + H / 2, X, Y + H];
  // the inner triangle: the outer one shrunk about its incentre by the weight (an equilateral's inradius is side / 2√3)
  const pts = tri(x, y, w, h), cx = (pts[0] + pts[2] + pts[4]) / 3, cy = (pts[1] + pts[3] + pts[5]) / 3;
  const side = Math.max(w, h), rin = side / (2 * Math.sqrt(3)), k = Math.max(0, 1 - Math.min(wt, rin * 0.9) / rin);
  const inset = pts.map((v, i) => (i % 2 === 0 ? cx + (v - cx) * k : cy + (v - cy) * k));
  return poly(pts, inset);
}

export function trioGeom(R: Rect, p: Record<string, number>, _r?: () => number) {
  const one = Math.round(p.one ?? 0), point = Math.round(p.point) % 4, outline = Math.round(p.outline) === 1;
  const prims: Prim[] = [], boxes: { form: TrioForm; x: number; y: number; w: number; h: number }[] = [];
  const S0 = Math.min(R.w, R.h), wt = (f: number) => (outline ? Math.max(1, f * p.weight) : 0);
  if (one >= 1 && one <= 3) {
    // one form alone, as large as the box holds, at the box's centre
    const f = TRIO_FORMS[one - 1], [ew, eh] = extent(f, 1, point), s = Math.min(R.w / ew, R.h / eh);
    const w = ew * s, h = eh * s, x = R.x + (R.w - w) / 2, y = R.y + (R.h - h) / 2;
    prims.push({ ...formShape(f, x, y, w, h, point, wt(s)), c: TRIO_KEY[f] } as Prim);
    boxes.push({ form: f, x, y, w, h });
    return { prims, boxes, arrangement: 'one', sizes: [s] };
  }
  const arr = TRIO_ARRANGEMENTS[Math.round(p.arr) % 4], order = ORDERS[Math.round(p.order) % 6];
  // the sizes, smallest first by the progression, given to the forms in their order
  const t = terms(seriesOf(p.series), 3);
  const ov = Math.max(0, Math.min(0.5, p.overlap));
  if (arr === 'nested') {
    // one inside the other: the largest outside, each next one the progression's step smaller, about one centre
    const big = S0, sizes = [big, (big * t[1]) / t[2], (big * t[0]) / t[2]].map((s, i) => s * (i ? 0.86 : 1));
    const cx = R.x + R.w / 2, cy = R.y + R.h / 2;
    order.forEach((f, i) => {
      const [ew, eh] = extent(f, 1, point), s = Math.min(sizes[i] / ew, sizes[i] / eh, R.w / ew, R.h / eh), w = ew * s, h = eh * s;
      prims.push({ ...formShape(f, cx - w / 2, cy - h / 2, w, h, point, wt(s)), c: TRIO_KEY[f] } as Prim);
      boxes.push({ form: f, x: cx - w / 2, y: cy - h / 2, w, h });
    });
    return { prims, boxes, arrangement: arr, sizes };
  }
  // in a row (across), stacked (down) or overlapping on a diagonal: each form's extent at unit scale, then one scale
  // that fits the whole group in the box
  const unit = order.map((f, i) => extent(f, t[i], point));
  const step = 1 - ov;
  const along = (k: 0 | 1) => unit.reduce((a, e, i) => a + (i < 2 ? e[k] * step : e[k]), 0);
  const across = (k: 0 | 1) => Math.max(...unit.map((e) => e[k]));
  const W0 = arr === 'stack' ? across(0) : along(0), H0 = arr === 'row' ? across(1) : along(1);
  const s = Math.min(R.w / W0, R.h / H0), x0 = R.x + (R.w - W0 * s) / 2, y0 = R.y + (R.h - H0 * s) / 2;
  let ax = x0, ay = y0;
  const sizes: number[] = [];
  unit.forEach(([ew, eh], i) => {
    const w = ew * s, h = eh * s, f = order[i];
    // a row stands on one base line; a stack hangs from one left edge; the diagonal steps both ways
    const x = arr === 'stack' ? x0 : ax, y = arr === 'row' ? y0 + (H0 * s - h) : ay;
    prims.push({ ...formShape(f, x, y, w, h, point, wt(Math.max(w, h))), c: TRIO_KEY[f] } as Prim);
    boxes.push({ form: f, x, y, w, h });
    sizes.push(Math.max(w, h));
    if (arr !== 'stack') ax += w * step;
    if (arr !== 'row') ay += h * step;
  });
  return { prims, boxes, arrangement: arr, sizes };
}

export const trio: Constructed = {
  name: 'trio',
  series: ['overlap'],
  params: {
    arr: { min: 0, max: 3, def: 0, int: true },       // in a row, stacked, overlapping on a diagonal, one inside the other
    series: { ...SERIES_RANGE, def: 0 },             // the step between their sizes
    point: { min: 0, max: 3, def: 0, int: true },     // the triangle's point: up, down, left, right
    overlap: { min: 0, max: 0.5, def: 0 },            // from none to half
    order: { min: 0, max: 5, def: 0, int: true },     // which form comes first
    outline: { min: 0, max: 1, def: 0, int: true },   // solid or in outline
    weight: { min: 0.03, max: 0.14, def: 0.07 },      // the outline's weight, share of the form's size
  },
  inert: (p) => [...(Number(p.outline) === 1 ? [] : ['weight']), ...(Number(p.one) > 0 ? ['arr', 'series', 'overlap', 'order'] : [])],
  geom: trioGeom,
  shows: (p) => {
    const one = Math.round(p.one ?? 0);
    return one >= 1 && one <= 3 ? [TRIO_KEY[TRIO_FORMS[one - 1]]] : ['sq', 'tr', 'ci'];
  },
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, trioGeom(g.box, paramsOf(g, trio), r).prims, g.colours, T);
  },
};
