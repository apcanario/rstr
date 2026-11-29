/**
 * Overprint (spec 5, 8.0, R22): two or three large flat shapes (discs, squares or bands) that overlap, each in its own
 * ink; where two overlap the colour is the two multiplied, as two inks print (x01, x02, x12; all three: x012). The
 * mixed colours carry their recipe (`prepare`), so a colour edit mixes them again. Colours: a, ink, and a again for a
 * third shape.
 */
import type { Rect } from '../geom';
import { MODULE_RANGE, moduleOf, paintPrims, paramsOf, turn, type Constructed, type KeyMix, type Prim, type Shape } from './construct';

export const OP_SHAPES = ['discs', 'squares', 'bands'] as const;
/** The ink of each shape, in order. */
export const OP_INKS = ['a', 'ink', 'a'];

export function overprintGeom(R: Rect, p: Record<string, number>, _r: () => number) {
  const n = Math.round(p.count), kind = OP_SHAPES[Math.round(p.shape)] ?? 'discs';
  const D = Math.min(R.w, R.h) * p.size, ang = Math.round(p.dir) * moduleOf(p.module), rad = (ang * Math.PI) / 180;
  const dx = Math.cos(rad), dy = Math.sin(rad), step = D * (1 - p.overlap), cx = R.x + R.w / 2, cy = R.y + R.h / 2;
  const L = Math.hypot(R.w, R.h);
  const shapes: Shape[] = Array.from({ length: n }, (_, i) => {
    const o = (i - (n - 1) / 2) * step, x = cx + dx * o, y = cy + dy * o, h = D / 2;
    if (kind === 'discs') return { t: 'disc', x, y, r: h };
    if (kind === 'squares') return { t: 'poly', pts: turn([x - h, y - h, x + h, y - h, x + h, y + h, x - h, y + h], ang, x, y) };
    // a band across the whole box, D deep, at right angles to the direction the shapes step in
    return { t: 'poly', pts: turn([x - h, y - L, x + h, y - L, x + h, y + L, x - h, y + L], ang, x, y) };
  });
  const prims: Prim[] = shapes.map((s, i) => ({ ...s, c: OP_INKS[i] } as Prim));
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) prims.push({ t: 'clip', shape: shapes[i], items: [{ ...shapes[j], c: `x${i}${j}` } as Prim] });
  if (n === 3) prims.push({ t: 'clip', shape: shapes[0], items: [{ t: 'clip', shape: shapes[1], items: [{ ...shapes[2], c: 'x012' } as Prim] }] });
  return { prims, shapes };
}

export const overprint: Constructed = {
  name: 'overprint',
  params: {
    count: { min: 2, max: 3, def: 2, int: true },
    shape: { min: 0, max: 2, def: 0, int: true },    // discs, squares, bands
    overlap: { min: 0.05, max: 0.9, def: 0.4 },      // from a sliver to most of the shape
    size: { min: 0.3, max: 0.75, def: 0.6 },         // a shape, share of the box's short side
    module: { ...MODULE_RANGE, def: 4 },
    dir: { min: 0, max: 7, def: 1, int: true },      // the direction the shapes step in, in modules
  },
  geom: overprintGeom,
  shows: (p) => (Math.round(p.count) === 3 ? ['a', 'ink', 'x01', 'x02', 'x12', 'x012'] : ['a', 'ink', 'x01']),
  mixes: (p) => {
    const out: Record<string, KeyMix> = { x01: { a: 'a', b: 'ink', mul: true } };
    if (Math.round(p.count) === 3) Object.assign(out, { x02: { a: 'a', b: 'a', mul: true }, x12: { a: 'ink', b: 'a', mul: true }, x012: { a: 'a', b: 'ink', c: 'a', mul: true } });
    return out;
  },
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, overprintGeom(g.box, paramsOf(g, overprint), r).prims, g.colours, T);
  },
};
