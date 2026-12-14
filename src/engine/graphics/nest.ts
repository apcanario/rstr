/**
 * A nest (spec 8.12, R38): 3 to 6 circles or squares one inside the other, concentric or touching at one side. Every
 * outline stays inside the box. Colour: ink.
 */
import { arcPts, inset, polyline, weightPx, type P2 } from './diagram';
import { val } from './params';
import type { Graphic } from './types';

export const nest: Graphic = {
  name: 'nest',
  params: {
    count: { min: 3, max: 6, def: 4, int: true },
    shape: { min: 0, max: 1, def: 0, int: true },      // circle, square
    touch: { min: 0, max: 1, def: 1, int: true },      // concentric, touching at one side
    side: { min: 0, max: 3, def: 3, int: true },       // the side they touch at: top, right, bottom, left
    weight: { min: 0.003, max: 0.03, def: 0.01 },      // share of the box's short side
    step: { min: 0.5, max: 0.85, def: 0.7 },           // each one's size against the one round it
  },
  draw(ctx, g, _r, _T) {
    const G = nest, b = g.box, n = val(g, G, 'count'), sq = val(g, G, 'shape') === 1, touch = val(g, G, 'touch') === 1, side = val(g, G, 'side');
    const lw = weightPx(b, val(g, G, 'weight')), k = val(g, G, 'step');
    ctx.strokeStyle = g.colours.ink;
    const I = inset(b, lw), R0 = Math.min(I.w, I.h) / 2, cx0 = I.x + I.w / 2, cy0 = I.y + I.h / 2;
    // the direction they touch toward
    const dir: P2 = [[0, -1], [1, 0], [0, 1], [-1, 0]][side] as P2;
    for (let i = 0; i < n; i++) {
      const R = R0 * Math.pow(k, i), off = touch ? R0 - R : 0, cx = cx0 + dir[0] * off, cy = cy0 + dir[1] * off;
      const pts: P2[] = sq ? [[cx - R, cy - R], [cx + R, cy - R], [cx + R, cy + R], [cx - R, cy + R], [cx - R, cy - R]] : arcPts(cx, cy, R, 0, Math.PI * 2, 96);
      polyline(ctx, pts, lw);
    }
  },
};
