/**
 * Flow (spec 8.0 Topography, R23): streamlines that run down the slope of the design's height field, from seeds on a
 * jittered lattice over the box; a line stops where the land is flat (a sea), where its height stops falling, or where
 * it leaves the box. Count, length and
 * weight to the extremes. Colours: ink, a (every n-th line).
 */
import type { Rect } from '../geom';
import { paintPrims, paramsOf, type Constructed, type Prim } from './construct';
import { fieldOf, fieldSpecOf, gridAt, gridGrad, sample, type Field, type Grid } from './field';

export function flowGeom(box: Rect, p: Record<string, number>, r: () => number): { prims: Prim[]; lines: number[][]; field: Field; grid: Grid; ds: number } {
  const W = p.W, f = fieldOf(fieldSpecOf(p, box, r)), n = Math.max(1, Math.round(p.count)), every = Math.round(p.accent);
  const g = sample(f, box, W / 90), w = W * 0.0019 * p.weight, len = Math.min(box.w, box.h) * p.length, ds = Math.max(1.5, W / 300);
  const cols = Math.max(1, Math.round(Math.sqrt((n * box.w) / Math.max(1, box.h)))), rows = Math.max(1, Math.ceil(n / cols));
  const flat = ((f.hi - f.lo) / Math.max(box.w, box.h)) * 0.01, steps = Math.ceil(len / ds), drop = flat * ds * 0.25;
  const lines: number[][] = [], ink: number[][] = [], acc: number[][] = [];
  for (let k = 0; k < n; k++) {
    const ci = k % cols, ri = Math.floor(k / cols);
    let x = box.x + ((ci + r()) * box.w) / cols, y = box.y + ((ri + r()) * box.h) / rows;
    const line = [x, y];
    // a line stops where its height stops falling (a pit, a saddle's low ground: it would step back and forth there and
    // pile up points, review R23 E4), where the land is flat, or where it leaves the box; at most len / ds steps
    let z = gridAt(g, x, y);
    for (let s = 0; s < steps; s++) {
      const [gx, gy] = gridGrad(g, x, y), m = Math.hypot(gx, gy);
      if (m < flat) break;
      const nx = x - (gx / m) * ds, ny = y - (gy / m) * ds;
      if (nx < box.x || nx > box.x + box.w || ny < box.y || ny > box.y + box.h) break;
      const nz = gridAt(g, nx, ny);
      if (nz > z - drop) break;
      x = nx; y = ny; z = nz;
      line.push(x, y);
    }
    if (line.length < 4) continue;
    lines.push(line);
    (every > 0 && k % every === every - 1 ? acc : ink).push(line);
  }
  const prims: Prim[] = [{ t: 'line', paths: ink, w, c: 'ink' }];
  if (acc.length) prims.push({ t: 'line', paths: acc, w, c: 'a' });
  return { prims, lines, field: f, grid: g, ds };
}

export const flow: Constructed = {
  name: 'flow',
  // what a Programme series may step (spec 8.1: a turn, a size, a weight, a count or a cut; review R25 S1)
  series: ['count', 'weight'],
  keepInk: true,
  params: {
    count: { min: 20, max: 900, def: 220, int: true, log: true },
    length: { min: 0.02, max: 0.8, def: 0.12, log: true },  // share of the box's shorter side
    weight: { min: 0.4, max: 12, def: 1.2, log: true },     // x the hairline
    accent: { min: 0, max: 6, def: 0, int: true },          // every n-th line in the accent (0: none)
  },
  geom: flowGeom,
  shows: (p) => (Math.round(p.accent) > 0 ? ['ink', 'a'] : ['ink']),
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, flowGeom(g.box, paramsOf(g, flow), r).prims, g.colours, T);
  },
};
