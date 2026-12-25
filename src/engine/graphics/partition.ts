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

export function partitionGeom(R: Rect, p: Record<string, number>, r: () => number) {
  const n = Math.round(p.bars), fills = Math.round(p.fills), roles = Math.max(1, Math.min(3, Math.round(p.roles))), deg = p.turn ?? 0;
  const cx = R.x + R.w / 2, cy = R.y + R.h / 2, side = Math.hypot(R.w, R.h);
  const B: Rect = deg ? { x: cx - side / 2, y: cy - side / 2, w: side, h: side } : R;
  const b = Math.max(1, p.weight * Math.min(R.w, R.h));
  let cells: Rect[] = [B];
  const bars: Rect[] = [];
  for (let i = 0; i < n; i++) {
    // the largest rectangle, or the one after it, across its longer side, off its middle
    cells.sort((x, y) => y.w * y.h - x.w * x.h || x.y - y.y || x.x - y.x);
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
