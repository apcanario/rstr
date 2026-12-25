/**
 * Partition (spec 8.14, R34): a box cut by bars into rectangles, some of them filled: De Stijl's lattice in small. Each
 * bar cuts one rectangle in two and stops at the bars that bound it. Colours: ink (the bars) and one to three roles, a, b
 * and c (the filled rectangles); no two filled rectangles in a row take the same role where there is another. `turn` is
 * the layout's own (carried on the item, not a parameter): the lattice at 45 degrees, larger than the box and cut by its
 * edges (the layout `counter`). Everything lies inside the box at every end of every parameter (tested).
 */
import type { Rect } from '../geom';
import { paintPrims, paramsOf, turn, type Constructed, type Prim } from './construct';

const ROLES = ['a', 'b', 'c'];

/** The share of box R that the rectangle c shows, turned by `deg` about the box's middle and cut by its edges. */
function shown(R: Rect, c: Rect, deg: number): number {
  const q = turn([c.x, c.y, c.x + c.w, c.y, c.x + c.w, c.y + c.h, c.x, c.y + c.h], deg, R.x + R.w / 2, R.y + R.h / 2);
  let pts = Array.from({ length: 4 }, (_, i) => [q[2 * i], q[2 * i + 1]]);
  for (const [ax, lim, up] of [[0, R.x, 1], [0, R.x + R.w, -1], [1, R.y, 1], [1, R.y + R.h, -1]]) {
    const inside = (v: number[]) => up * (v[ax] - lim) >= 0, out: number[][] = [];
    pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]; if (inside(a)) out.push(a); if (inside(a) !== inside(b)) { const t = (lim - a[ax]) / (b[ax] - a[ax]); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); } });
    pts = out;
  }
  return Math.abs(pts.reduce((s, a, i) => { const b = pts[(i + 1) % pts.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2 / (R.w * R.h);
}

/** Turned, a lattice can leave crumbs at the edges of its box: it is cut again until no rectangle shows as less than 1.5% of the box, some times at most, and the cut with the fewest faults is kept. */
export function partitionGeom(R: Rect, p: Record<string, number>, r: () => number) {
  let g = cutOnce(R, p, r);
  if (!p.turn) return g;
  const faults = (q: typeof g) => q.cells.filter((c) => { const s = shown(R, c, p.turn); return s > 0.0005 && s < 0.015; }).length + (q.cells.filter((c) => shown(R, c, p.turn) > 0.015).length < 3 ? 10 : 0) + (q.filled.some((f) => shown(R, f.r, p.turn) > 0.04) ? 0 : 10);
  for (let k = 0, n = faults(g); k < 40 && n > 0; k++) { const q = cutOnce(R, p, r), m = faults(q); if (m < n) { g = q; n = m; } }
  return g;
}
function cutOnce(R: Rect, p: Record<string, number>, r: () => number) {
  const n = Math.round(p.bars), fills = Math.round(p.fills), roles = Math.max(1, Math.min(3, Math.round(p.roles))), deg = p.turn ?? 0;
  const cx = R.x + R.w / 2, cy = R.y + R.h / 2, side = Math.hypot(R.w, R.h);
  const B: Rect = deg ? { x: cx - side / 2, y: cy - side / 2, w: side, h: side } : R;
  // the panel of `counter` has the design's own bars (`bar`, px)
  const b = Math.max(1, p.bar || p.weight * Math.min(R.w, R.h));
  let cells: Rect[] = [B];
  const bars: Rect[] = [];
  for (let i = 0; i < n; i++) {
    // the longest rectangle, or the one after it, across its longer side, off its middle: no bar comes near the edge of the box
    cells.sort((x, y) => Math.max(y.w, y.h) - Math.max(x.w, x.h) || y.w * y.h - x.w * x.h || x.y - y.y || x.x - y.x);
    const u = r(), v = r(), k = cells.length > 1 && u > 0.7 ? 1 : 0, c = cells[k], down = c.w > c.h;
    const s = v < 0.5 ? 0.24 + 0.36 * v : 0.58 + 0.36 * (v - 0.5), long = down ? c.w : c.h, at = Math.max(0, Math.min(long - b, long * s - b / 2)), left = Math.max(0, long - at - b);
    const near: Rect = down ? { ...c, w: at } : { ...c, h: at }, far: Rect = down ? { ...c, x: c.x + at + b, w: left } : { ...c, y: c.y + at + b, h: left };
    bars.push(down ? { x: c.x + at, y: c.y, w: b, h: c.h } : { x: c.x, y: c.y + at, w: c.w, h: b });
    cells = [...cells.filter((x) => x !== c), near, far];
  }
  // which rectangles are filled: one draw each, never the largest (white leads); turned, the ones nearest the middle, which show
  const big = cells.reduce((m, c) => (c.w * c.h > m.w * m.h ? c : m));
  const off = (c: Rect) => (deg ? Math.hypot(c.x + c.w / 2 - cx, c.y + c.h / 2 - cy) / side : 0);
  const pool = cells.filter((c) => c !== big).map((c) => ({ c, u: r() * (deg ? 0.3 : 1) + off(c) })).sort((x, y) => x.u - y.u).slice(0, fills), first = Math.floor(r() * roles);
  const filled = pool.map(({ c }, i) => ({ r: c, role: ROLES[(first + i) % roles] }));
  const shape = (c: Rect, key: string): Prim => (deg ? { t: 'poly', pts: turn([c.x, c.y, c.x + c.w, c.y, c.x + c.w, c.y + c.h, c.x, c.y + c.h], deg, cx, cy), c: key } : { t: 'rect', ...c, c: key });
  return { prims: [...filled.map((f) => shape(f.r, f.role)), ...bars.map((x) => shape(x, 'ink'))], bars, cells, filled, weight: b };
}

export const partition: Constructed = {
  name: 'partition',
  inert: (p) => (p.bar ? ['weight'] : []),
  series: ['bars', 'weight', 'fills'],
  params: {
    bars: { min: 2, max: 6, def: 4, int: true },
    weight: { min: 0.01, max: 0.06, def: 0.03 },     // a bar's weight, share of the box's short side
    fills: { min: 1, max: 3, def: 2, int: true },    // how many rectangles are filled
    roles: { min: 1, max: 3, def: 3, int: true },    // in how many colours
  },
  geom: partitionGeom,
  shows: (p) => ['ink', ...ROLES.slice(0, Math.max(1, Math.min(3, Math.round(p.roles))))],
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, partitionGeom(g.box, paramsOf(g, partition), r).prims, g.colours, T);
  },
};
