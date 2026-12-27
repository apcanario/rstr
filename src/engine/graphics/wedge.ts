/**
 * Wedge (spec 8.15, R35): a wedge and a disc or a ring; its point stands inside the circle, touches it or stops short of
 * it (after Lissitzky's red wedge, 1919). Colours: a (the wedge), ink (the disc). The form is built in units of the disc's
 * diameter, turned to its direction and then scaled to its box, so it lies inside at every end of every parameter (tested).
 * The placing part's own values, not parameters: `lean` 1 makes the wedge's upper side level, so that a title can stand on
 * it; `flip` 1 points it to the left; `only` 1 draws the wedge without the circle; `long` is a length past the range, for a wedge that leaves the canvas.
 */
import type { Rect } from '../geom';
import { paintPrims, paramsOf, turn, type Constructed, type Prim } from './construct';

/** The form before it is placed: the disc's middle at 0, 0, its diameter 1, the point of the wedge to the right. */
function form(p: Record<string, number>) {
  const L = p.long || p.length, t = -0.5 + p.depth, a = (p.tip * Math.PI) / 180;
  const pts = p.lean ? [t, 0, t - L, 0, t - L, L * Math.tan(a)] : [t, 0, t - L, -L * Math.tan(a / 2), t - L, L * Math.tan(a / 2)];
  if (p.flip) for (let i = 0; i < pts.length; i += 2) pts[i] = -pts[i];
  return turn(pts, Math.round(p.dir) * 45, 0, 0);
}
/** Its bounds in disc diameters: what a layout sizes its box by, so that one unit is the diameter that it wants. */
export function wedgeBounds(p: Record<string, number>): Rect {
  const q = form(p), c = p.only ? [] : [-0.5, 0.5], xs = [...q.filter((_, i) => !(i % 2)), ...c], ys = [...q.filter((_, i) => i % 2), ...c];
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
export function wedgeGeom(R: Rect, p: Record<string, number>) {
  const B = wedgeBounds(p), k = Math.min(R.w / B.w, R.h / B.h), ox = R.x + (R.w - k * B.w) / 2 - k * B.x, oy = R.y + (R.h - k * B.h) / 2 - k * B.y;
  const pts = form(p).map((v, i) => (i % 2 ? oy : ox) + v * k), r = k / 2;
  const disc: Prim[] = p.only ? [] : [p.ring ? { t: 'ring', x: ox, y: oy, r0: r * 0.72, r1: r, c: 'ink' } : { t: 'disc', x: ox, y: oy, r, c: 'ink' }];
  return { prims: [...disc, { t: 'poly', pts, c: 'a' } as Prim], point: [pts[0], pts[1]], centre: [ox, oy], r, pts };
}

export const wedge: Constructed = {
  name: 'wedge',
  series: ['tip', 'length', 'depth'],
  inert: (p) => (p.long ? ['length', 'dir', ...(p.only ? ['depth', 'ring', 'tip'] : [])] : []),
  params: {
    tip: { min: 10, max: 40, def: 22 },               // the point's angle, degrees
    length: { min: 0.5, max: 3, def: 1.8 },           // the wedge's length, in diameters of the disc
    depth: { min: -0.15, max: 0.5, def: 0.3 },        // how far the point goes into the disc: under 0 it stops short of it
    ring: { min: 0, max: 1, def: 0, int: true },      // a solid disc, or a ring
    dir: { min: 0, max: 7, def: 0, int: true },       // the way it points, in steps of 45 degrees
  },
  geom: (box, p) => wedgeGeom(box, p),
  shows: (p) => (p.only ? ['a'] : ['a', 'ink']),
  draw(ctx, g, _r, T) {
    paintPrims(ctx, g.box, wedgeGeom(g.box, paramsOf(g, wedge)).prims, g.colours, T);
  },
};
