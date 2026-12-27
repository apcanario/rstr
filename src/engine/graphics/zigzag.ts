/**
 * Zigzag (spec 8.16, R36): rows of one zigzag line, or one row as a band. A whole number of teeth stands across the box, so the
 * row is the same from both sides; the rows lie parallel, from a hairline to a slab. Colours: a, ink (every n-th row). The
 * first row's points touch the head of the box and the last row's the foot, so nothing leaves it (tested).
 */
import type { Rect } from '../geom';
import { paintPrims, paramsOf, type Constructed, type Prim } from './construct';

export function zigzagGeom(R: Rect, p: Record<string, number>) {
  const n = Math.max(1, Math.round(p.rows)), teeth = Math.max(1, Math.round(p.teeth)), w = R.w / teeth, every = Math.round(p.inkEvery);
  // a tooth is as deep as its slope asks, and leaves the rows a third of the box at least
  const amp = Math.min((w / 2) * p.slope, R.h * 0.66), pitch = (R.h - amp) / n, th = Math.max(1, pitch * p.weight), lead = n > 1 ? (R.h - amp - th) / (n - 1) : 0, prims: Prim[] = [];
  for (let j = 0; j < n; j++) {
    const y = n > 1 ? R.y + j * lead : R.y + (R.h - amp - th) / 2, top: number[] = [], low: number[] = [];
    for (let i = 0; i <= 2 * teeth; i++) { const x = R.x + (i * w) / 2, v = y + (i % 2 ? 0 : amp); top.push(x, v); low.unshift(x, v + th); }
    prims.push({ t: 'poly', pts: [...top, ...low], c: every > 0 && j % every === every - 1 ? 'ink' : 'a' });
  }
  return { prims, amp, th, teeth };
}

export const zigzag: Constructed = {
  name: 'zigzag',
  series: ['rows', 'teeth', 'weight'],
  params: {
    teeth: { min: 1, max: 24, def: 5, int: true, log: true },
    slope: { min: 0.4, max: 2, def: 1 },              // how deep a tooth is, in halves of its width
    rows: { min: 1, max: 20, def: 6, int: true },
    weight: { min: 0.06, max: 0.95, def: 0.5 },       // a row's weight, share of the pitch: from a hairline to a slab
    inkEvery: { min: 0, max: 6, def: 0, int: true },
  },
  geom: (box, p) => zigzagGeom(box, p),
  shows: (p) => (p.inkEvery > 0 ? ['a', 'ink'] : ['a']),
  draw(ctx, g, _r, T) {
    paintPrims(ctx, g.box, zigzagGeom(g.box, paramsOf(g, zigzag)).prims, g.colours, T);
  },
};
