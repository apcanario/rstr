/**
 * Placeholder (spec 8.3, R26): the empty picture of a wireframe, a bordered box crossed corner to corner; one to six,
 * any proportion, in a row or a grid. Colours: ink (border and cross), and a (the box's fill, where `fill` is on).
 */
import type { Rect } from '../geom';
import { bar, paintPrims, paramsOf, type Constructed, type Prim } from './construct';

export function placeholderGeom(R: Rect, p: Record<string, number>, _r: () => number) {
  const n = Math.round(p.count), wt = Math.max(1, (p.weight * (p.W || 1080)) / 1080), gap = Math.min(R.w, R.h) * p.gap;
  // the grid that holds n boxes of proportion `ratio` (width over height) largest in the box
  let best = { cols: 1, rows: n, s: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols), cw = (R.w - gap * (cols - 1)) / cols, ch = (R.h - gap * (rows - 1)) / rows;
    const s = Math.min(cw / p.ratio, ch);
    if (s > best.s) best = { cols, rows, s };
  }
  const h = Math.max(4, best.s), w = h * p.ratio;
  const gw = best.cols * w + gap * (best.cols - 1), gh = best.rows * h + gap * (best.rows - 1);
  const x0 = R.x + (R.w - gw) / 2, y0 = R.y + (R.h - gh) / 2, boxes: Rect[] = [], prims: Prim[] = [];
  for (let k = 0; k < n; k++) {
    const i = k % best.cols, j = Math.floor(k / best.cols);
    const b = { x: x0 + i * (w + gap), y: y0 + j * (h + gap), w, h };
    boxes.push(b);
    const items: Prim[] = [];
    if (Math.round(p.fill)) items.push({ t: 'rect', ...b, c: 'a' });
    const ang = (Math.atan2(h, w) * 180) / Math.PI, L = Math.hypot(w, h);
    items.push({ t: 'poly', pts: bar(b.x, b.y, ang, L, wt * p.cross, 0), c: 'ink' }, { t: 'poly', pts: bar(b.x, b.y + h, -ang, L, wt * p.cross, 0), c: 'ink' });
    items.push({ t: 'rect', x: b.x, y: b.y, w, h: wt, c: 'ink' }, { t: 'rect', x: b.x, y: b.y + h - wt, w, h: wt, c: 'ink' }, { t: 'rect', x: b.x, y: b.y, w: wt, h, c: 'ink' }, { t: 'rect', x: b.x + w - wt, y: b.y, w: wt, h, c: 'ink' });
    prims.push({ t: 'clip', shape: { t: 'rect', ...b }, items });
  }
  return { prims, boxes, weight: wt };
}

export const placeholder: Constructed = {
  name: 'placeholder',
  params: {
    count: { min: 1, max: 6, def: 1, int: true },
    ratio: { min: 0.4, max: 2.5, def: 1.3, log: true },  // width over height of each box
    weight: { min: 2, max: 14, def: 6 },                // the border, px at 1080 wide
    cross: { min: 0.5, max: 1, def: 0.7 },              // the cross's weight, share of the border's
    gap: { min: 0.02, max: 0.15, def: 0.05 },           // between boxes, share of the box's short side
    fill: { min: 0, max: 1, def: 0, int: true },        // the box filled with the accent, or bare
  },
  inert: (p) => (Math.round(Number(p.count)) === 1 ? ['gap'] : []),
  geom: placeholderGeom,
  shows: (p) => (Math.round(p.fill) ? ['ink', 'a'] : ['ink']),
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, placeholderGeom(g.box, paramsOf(g, placeholder), r).prims, g.colours, T);
  },
};
