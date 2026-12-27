export type Pt = [number, number];
export type Quad = Pt[];
export interface Rect { x: number; y: number; w: number; h: number; }
/** Local -> world: rotate by rot (radians) about the origin, then translate by (x, y). */
export interface Xf { x: number; y: number; rot: number; }

export const rectQuad = (r: Rect): Quad => [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]];
export function apply(xf: Xf | undefined, p: Pt): Pt {
  if (!xf) return p;
  const c = Math.cos(xf.rot), s = Math.sin(xf.rot);
  return [xf.x + p[0] * c - p[1] * s, xf.y + p[0] * s + p[1] * c];
}
/** a after b: local -> b -> a. Both rigid, so the result is rigid. */
export function compose(a: Xf | undefined, b: Xf | undefined): Xf | undefined {
  if (!a) return b;
  if (!b) return a;
  const [x, y] = apply(a, [b.x, b.y]);
  return { x, y, rot: a.rot + b.rot };
}
/** World -> local for a rigid transform. */
export function unapply(xf: Xf, p: Pt): Pt {
  const c = Math.cos(xf.rot), s = Math.sin(xf.rot), dx = p[0] - xf.x, dy = p[1] - xf.y;
  return [dx * c + dy * s, -dx * s + dy * c];
}
export const xfQuad = (xf: Xf | undefined, q: Quad): Quad => q.map((p) => apply(xf, p));
export const pad = (r: Rect, d: number): Rect => ({ x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d });
export function bounds(q: Quad): Rect {
  let x = Infinity, y = Infinity, X = -Infinity, Y = -Infinity;
  for (const p of q) { x = Math.min(x, p[0]); y = Math.min(y, p[1]); X = Math.max(X, p[0]); Y = Math.max(Y, p[1]); }
  return { x, y, w: X - x, h: Y - y };
}
export function union(rs: Rect[]): Rect {
  let x = Infinity, y = Infinity, X = -Infinity, Y = -Infinity;
  for (const r of rs) { x = Math.min(x, r.x); y = Math.min(y, r.y); X = Math.max(X, r.x + r.w); Y = Math.max(Y, r.y + r.h); }
  return { x, y, w: X - x, h: Y - y };
}

function axes(q: Quad): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < q.length; i++) {
    const a = q[i], b = q[(i + 1) % q.length];
    out.push([-(b[1] - a[1]), b[0] - a[0]]);
  }
  return out;
}
function proj(q: Quad, ax: Pt): [number, number] {
  const len = Math.hypot(ax[0], ax[1]) || 1;
  let lo = Infinity, hi = -Infinity;
  for (const p of q) { const v = (p[0] * ax[0] + p[1] * ax[1]) / len; if (v < lo) lo = v; if (v > hi) hi = v; }
  return [lo, hi];
}
/** Convex polygons overlap by more than tol px (separating axis test). Touching is not overlap. */
export function overlaps(a: Quad, b: Quad, tol = 0.5): boolean {
  return !(tol >= 0.01 && apart(a, b)) && !partedBy(a, a, b, tol) && !partedBy(b, a, b, tol);
}
/** Whether an upright line lies between the two, or a level one: then an edge parts them too, by more than any tolerance. */
function apart(a: Quad, b: Quad): boolean {
  for (let c = 0; c < 2; c++) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let k = 0; k < a.length; k++) { const v = a[k][c]; if (v < a0) a0 = v; if (v > a1) a1 = v; }
    for (let k = 0; k < b.length; k++) { const v = b[k][c]; if (v < b0) b0 = v; if (v > b1) b1 = v; }
    if (a1 <= b0 || b1 <= a0) return true;
  }
  return false;
}
/** Whether an edge of `of` has a on its one side and b on its other: `axes` and `proj` written out, for a design asks this some thousand times. */
function partedBy(of: Quad, a: Quad, b: Quad, tol: number): boolean {
  for (let i = 0; i < of.length; i++) {
    const p = of[i], q = of[(i + 1) % of.length], x = -(q[1] - p[1]), y = q[0] - p[0], len = Math.hypot(x, y) || 1;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let k = 0; k < a.length; k++) { const v = (a[k][0] * x + a[k][1] * y) / len; if (v < a0) a0 = v; if (v > a1) a1 = v; }
    for (let k = 0; k < b.length; k++) { const v = (b[k][0] * x + b[k][1] * y) / len; if (v < b0) b0 = v; if (v > b1) b1 = v; }
    if (a1 - tol <= b0 || b1 - tol <= a0) return true;
  }
  return false;
}
/** Every point of inner lies inside the convex polygon outer (tolerance tol px). */
export function contains(outer: Quad, inner: Quad, tol = 0.5): boolean {
  for (const ax of axes(outer)) {
    const [o0, o1] = proj(outer, ax), [i0, i1] = proj(inner, ax);
    if (i0 < o0 - tol || i1 > o1 + tol) return false;
  }
  return true;
}

/**
 * The x-range of a level line y of a frame turned by `rot` about (cx, cy) that lies inside the rect S (world): the
 * intersection of its four half-planes. Empty: lo > hi.
 */
export function lineIn(y: number, rot: number, cx: number, cy: number, S: { x0: number; x1: number; y0: number; y1: number }): [number, number] {
  const c = Math.cos(rot), s = Math.sin(rot), bx = cx - y * s, by = cy + y * c;
  let lo = -Infinity, hi = Infinity;
  const clamp = (b: number, u: number, a0: number, a1: number) => {
    if (Math.abs(u) < 1e-9) { if (b < a0 || b > a1) { lo = Infinity; hi = -Infinity; } return; }
    const t0 = (a0 - b) / u, t1 = (a1 - b) / u;
    lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
  };
  clamp(bx, c, S.x0, S.x1); clamp(by, s, S.y0, S.y1);
  return [lo, hi];
}
/** The x-range a band from y0 to y1 holds inside S at every y (convex: its two edges). */
export const bandIn = (y0: number, y1: number, rot: number, cx: number, cy: number, S: { x0: number; x1: number; y0: number; y1: number }): [number, number] => {
  const a = lineIn(y0, rot, cx, cy, S), b = lineIn(y1, rot, cx, cy, S);
  return [Math.max(a[0], b[0]), Math.min(a[1], b[1])];
};
