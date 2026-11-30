/**
 * Relief (spec 8.0 Topography, R23): the design's height field as a dot screen, each dot sized by the height or by
 * the slope under it (from the lowest to the highest the box holds): topo and dots as one graphic. From a fine screen to a few huge dots. Colour: a.
 */
import type { Rect } from '../geom';
import { paintPrims, paramsOf, type Constructed, type Prim, type Shape } from './construct';
import { fieldOf, fieldSpecOf, gridGrad, sample, type Field } from './field';

export interface Dot { x: number; y: number; r: number; }

export function reliefGeom(box: Rect, p: Record<string, number>, r: () => number): { prims: Prim[]; dots: Dot[]; pitch: number; field: Field } {
  const f = fieldOf(fieldSpecOf(p, box, r)), cols = Math.max(2, Math.round(p.cols)), pitch = box.w / cols;
  const rows = Math.max(1, Math.ceil(box.h / pitch)), bySlope = Math.round(p.by) === 1, span = f.hi - f.lo;
  const g = sample(f, { x: box.x - pitch, y: box.y - pitch, w: box.w + 2 * pitch, h: box.h + 2 * pitch }, pitch / 2);
  const vals: number[] = [];
  const pts: [number, number][] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = box.x + (i + 0.5) * pitch, y = box.y + (j + 0.5) * pitch;
    pts.push([x, y]);
    if (bySlope) { const [gx, gy] = gridGrad(g, x, y); vals.push(Math.hypot(gx, gy)); }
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
  return { prims: parts.length ? [{ t: 'multi', parts, c: 'a' }] : [], dots, pitch, field: f };
}

export const relief: Constructed = {
  name: 'relief',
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
