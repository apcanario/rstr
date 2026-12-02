/**
 * Ridges (spec 8.0 Topography, R23): the design's height field as stacked profile lines across the box, back rows at
 * the top, each nearer row filled with the ground below its line so it hides the rows behind it (the Joy Division
 * plot of a pulsar, drawn on the map's land). 12 to 90 rows; the height of a peak from a sliver to most of the box;
 * hairline to thick. Colours: ink (lines), a (every n-th row), bg (what hides the rows behind).
 */
import type { Rect } from '../geom';
import { paintPrims, paramsOf, type Constructed, type Prim } from './construct';
import { fieldOf, fieldSpecOf, type Field } from './field';

export interface Row { base: number; xs: number[]; ys: number[]; }

export function ridgesGeom(box: Rect, p: Record<string, number>, r: () => number): { prims: Prim[]; rows: Row[]; field: Field } {
  const W = p.W, f = fieldOf(fieldSpecOf(p, box, r)), n = Math.max(1, Math.round(p.rows)), every = Math.round(p.accent);
  const H = box.h * p.height, w = W * 0.0019 * p.weight, dx = Math.max(2, W / 200);
  const nx = Math.ceil(box.w / dx) + 1, span = f.hi - f.lo;
  // the rows sit between the top of the box (plus room for the back row's peaks) and its foot
  const top = box.y + Math.min(H, box.h * 0.5), foot = box.y + box.h - w;
  const rows: Row[] = [], prims: Prim[] = [];
  for (let j = 0; j < n; j++) {
    const base = n === 1 ? foot : top + ((foot - top) * j) / (n - 1), xs: number[] = [], ys: number[] = [];
    for (let i = 0; i < nx; i++) {
      const x = Math.min(box.x + box.w, box.x + i * dx), z = (f.at(x, base) - f.lo) / span;
      xs.push(x); ys.push(base - H * Math.max(0, z));
    }
    rows.push({ base, xs, ys });
    // what this row hides: from its line down to its own base line (every row behind lies above that)
    const pts: number[] = [];
    for (let i = 0; i < nx; i++) pts.push(xs[i], ys[i]);
    pts.push(xs[nx - 1], base + w, xs[0], base + w);
    prims.push({ t: 'poly', pts, c: 'bg' });
    const line: number[] = [];
    for (let i = 0; i < nx; i++) line.push(xs[i], ys[i]);
    prims.push({ t: 'line', paths: [line], w, c: every > 0 && j % every === every - 1 ? 'a' : 'ink' });
  }
  return { prims, rows, field: f };
}

export const ridges: Constructed = {
  name: 'ridges',
  // what a Programme series may step (spec 8.1: a turn, a size, a weight, a count or a cut; review R25 S1)
  series: ['rows', 'height', 'weight'],
  keepInk: true,
  params: {
    rows: { min: 12, max: 90, def: 36, int: true },
    height: { min: 0.03, max: 0.6, def: 0.18, log: true },  // a full peak, share of the box height
    weight: { min: 0.4, max: 12, def: 1.2, log: true },     // x the hairline
    accent: { min: 0, max: 8, def: 0, int: true },          // every n-th row in the accent (0: none)
  },
  geom: ridgesGeom,
  shows: (p) => (Math.round(p.accent) > 0 ? ['ink', 'a'] : ['ink']),
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, ridgesGeom(g.box, paramsOf(g, ridges), r).prims, g.colours, T);
  },
};
