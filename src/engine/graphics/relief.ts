/**
 * Relief (spec 8.0 Topography, R23): the design's height field as a dot screen, each dot sized by the height or by
 * the slope under it (from the lowest to the highest the box holds): topo and dots as one graphic. From a fine screen to a few huge dots.
 * The screen is the page's (its columns counted across the page), so a cut-in shows part of it. Colour: a.
 */
import type { Rect } from '../geom';
import { paintPrims, paramsOf, type Constructed, type Prim, type Shape } from './construct';
import { fieldOf, fieldSpecOf, gridGrad, sample, type Field } from './field';

export interface Dot { x: number; y: number; r: number; }

/** The largest dot's radius never falls under this at 1080 wide (review R23 S4: under it a screen reads as a tint). */
export const RELIEF_MIN_DOT = 6;

export function reliefGeom(box: Rect, p: Record<string, number>, r: () => number): { prims: Prim[]; dots: Dot[]; pitch: number; rmax: number; field: Field } {
  const f = fieldOf(fieldSpecOf(p, box, r)), cols = Math.max(2, Math.round(p.cols)), P = f.spec.page, W = p.W || 1080;
  // the screen is counted across the page, not the box, so a cut-in shows part of the same screen; and coarse enough
  // that its largest dot is at least RELIEF_MIN_DOT px at 1080 (review R23 S4)
  const pitch = Math.max(P.w / cols, (2 * RELIEF_MIN_DOT * (W / 1080)) / Math.max(1e-6, p.size));
  const bySlope = Math.round(p.by) === 1, span = f.hi - f.lo;
  // the page's lattice, over the box: the first column and row whose centre lies in the box
  const i0 = Math.ceil((box.x - P.x) / pitch - 0.5), i1 = Math.floor((box.x + box.w - P.x) / pitch - 0.5);
  const j0 = Math.ceil((box.y - P.y) / pitch - 0.5), j1 = Math.floor((box.y + box.h - P.y) / pitch - 0.5);
  // the slope's lattice only where the dots are sized by slope (by height reads the field itself: faster, review R23 E3)
  const g = bySlope ? sample(f, { x: box.x - pitch, y: box.y - pitch, w: box.w + 2 * pitch, h: box.h + 2 * pitch }, pitch / 2) : null;
  const vals: number[] = [];
  const pts: [number, number][] = [];
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = P.x + (i + 0.5) * pitch, y = P.y + (j + 0.5) * pitch;
    pts.push([x, y]);
    if (g) { const [gx, gy] = gridGrad(g, x, y); vals.push(Math.hypot(gx, gy)); }
    else vals.push(f.at(x, y));
  }
  // sized over what the box holds (a box on the land's foot still reads as a screen); the land is the same
  let lo = Infinity, hi = -Infinity;
  for (const v of vals) { if (v < lo) lo = v; if (v > hi) hi = v; }
  if (!bySlope) { const d = Math.max(hi - lo, span * 0.05); for (let k = 0; k < vals.length; k++) vals[k] = (vals[k] - lo) / d; }
  const top = bySlope ? Math.max(1e-12, hi) : 1;
  const dots: Dot[] = [], parts: Shape[] = [];
  pts.forEach(([x, y], k) => {
    const rad = (pitch / 2) * p.size * Math.pow(Math.max(0, Math.min(1, vals[k] / top)), p.gamma);
    if (rad < 0.35) return;
    dots.push({ x, y, r: rad });
    parts.push({ t: 'disc', x, y, r: rad });
  });
  return { prims: parts.length ? [{ t: 'multi', parts, c: 'a' }] : [], dots, pitch, rmax: (pitch / 2) * p.size, field: f };
}

export const relief: Constructed = {
  name: 'relief',
  // what a Programme series may step (spec 8.1: a turn, a size, a weight, a count or a cut; review R25 S1)
  series: ['cols', 'size'],
  keepInk: true,
  params: {
    cols: { min: 10, max: 110, def: 36, int: true },
    by: { min: 0, max: 1, def: 0, int: true },              // 0: dot size by height, 1: by slope
    size: { min: 0.3, max: 1.4, def: 1, log: true },        // the largest dot, share of the pitch (over 1: dots merge)
    gamma: { min: 0.4, max: 3, def: 1, log: true },         // how the size follows the height (low: fat, high: sparse)
  },
  geom: reliefGeom,
  shows: () => ['a'],
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, reliefGeom(g.box, paramsOf(g, relief), r).prims, g.colours, T);
  },
};
