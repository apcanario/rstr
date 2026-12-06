/**
 * Burst (spec 8.3, R26): a star badge of 8 to 32 points, solid in the accent or outlined in ink. Colours: a (solid),
 * ink (outlined).
 */
import type { Rect } from '../geom';
import { paintPrims, paramsOf, type Constructed, type Prim } from './construct';

/** The star's points: n outer and n inner vertices about (cx, cy), the first outer one turned by `turn` of a point. */
export function starPts(cx: number, cy: number, n: number, r1: number, r0: number, turn: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < 2 * n; i++) {
    const a = ((i + turn * 2) * Math.PI) / n - Math.PI / 2, r = i % 2 ? r0 : r1;
    out.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  return out;
}

export function burstGeom(R: Rect, p: Record<string, number>, _r: () => number) {
  const n = Math.round(p.points), r1 = (Math.min(R.w, R.h) / 2) * p.scale, r0 = r1 * p.depth;
  const cx = R.x + R.w / 2, cy = R.y + R.h / 2, outer = starPts(cx, cy, n, r1, r0, p.turn);
  const prims: Prim[] = [];
  const outline = Math.round(p.outline) === 1, wt = r1 * p.weight;
  if (outline) {
    // the outline is the star less the star inset by the weight (both radii), filled even-odd
    const inner = starPts(cx, cy, n, Math.max(0, r1 - wt), Math.max(0, r0 - wt), p.turn);
    prims.push({ t: 'multi', parts: [{ t: 'poly', pts: outer }, { t: 'poly', pts: inner }], evenodd: true, c: 'ink' });
  } else prims.push({ t: 'poly', pts: outer, c: 'a' });
  return { prims, points: n, r1, r0, outline, weight: wt };
}

export const burst: Constructed = {
  name: 'burst',
  params: {
    points: { min: 8, max: 32, def: 16, int: true },
    depth: { min: 0.55, max: 0.9, def: 0.75 },         // inner radius, share of the outer
    scale: { min: 0.5, max: 1, def: 0.92 },             // outer radius, share of half the box's short side
    turn: { min: 0, max: 0.5, def: 0 },                 // the star turned by up to half a point (a whole point is the same star)
    outline: { min: 0, max: 1, def: 0, int: true },     // solid, or outlined
    weight: { min: 0.03, max: 0.14, def: 0.07 },        // the outline, share of the outer radius
  },
  inert: (p) => (Math.round(Number(p.outline)) === 1 ? [] : ['weight']),
  geom: burstGeom,
  shows: (p) => (Math.round(p.outline) === 1 ? ['ink'] : ['a']),
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, burstGeom(g.box, paramsOf(g, burst), r).prims, g.colours, T);
  },
};
