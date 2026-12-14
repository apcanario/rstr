/**
 * A plot (spec 8.12, R38): two axes and one curve, rising, a wave that climbs, a bell, or steps; ticks on the axes, no
 * figure or word (a number on it would read as a fact, 7.2). Everything stays inside the box. Colour: ink.
 */
import { head, inset, polyline, weightPx, type P2 } from './diagram';
import { val } from './params';
import type { Graphic } from './types';

/** The plot's curves, in the order of `curve`. */
export const PLOT_CURVES = ['rising', 'wave', 'bell', 'steps'] as const;

export const plot: Graphic = {
  name: 'plot',
  params: {
    curve: { min: 0, max: 3, def: 0, int: true },
    weight: { min: 0.004, max: 0.025, def: 0.01 },     // the curve's weight, share of the box's short side
    ticks: { min: 0, max: 8, def: 4, int: true },      // ticks on each axis
    amp: { min: 0.3, max: 1, def: 0.8 },               // how much of the height the curve spans
    waves: { min: 1, max: 5, def: 3, int: true },      // the wave's turns, the steps' count less one
  },
  draw(ctx, g, _r, _T) {
    const G = plot, b = g.box, lw = weightPx(b, val(g, G, 'weight')), ax = Math.max(1, lw * 0.6), hs = Math.max(ax * 5, Math.min(b.w, b.h) * 0.04);
    ctx.fillStyle = g.colours.ink; ctx.strokeStyle = g.colours.ink;
    const I = inset(b, hs + lw * 2), x0 = I.x, y0 = I.y + I.h, x1 = I.x + I.w, y1 = I.y;
    // the axes, each with an arrowhead at its end
    polyline(ctx, [[x0, y1 + hs * 0.8], [x0, y0], [x1 - hs * 0.8, y0]], ax);
    head(ctx, [x0, y1], -Math.PI / 2, hs); head(ctx, [x1, y0], 0, hs);
    const nt = val(g, G, 'ticks'), tl = hs * 0.6;
    for (let i = 1; i <= nt; i++) {
      const tx = x0 + ((I.w - hs) * i) / (nt + 1), ty = y0 - ((I.h - hs) * i) / (nt + 1);
      polyline(ctx, [[tx, y0], [tx, y0 - tl]], ax); polyline(ctx, [[x0, ty], [x0 + tl, ty]], ax);
    }
    // the curve, inside the axes' room
    const cx0 = x0 + lw * 2, cw = I.w - hs * 1.5 - lw * 2, top = y1 + hs, span = (y0 - lw * 2 - top) * val(g, G, 'amp'), base = y0 - lw * 2;
    const kind = PLOT_CURVES[val(g, G, 'curve')] ?? 'rising', W = val(g, G, 'waves'), N = 96;
    const f = (u: number): number => {
      if (kind === 'rising') return 1 - Math.pow(1 - u, 2.2);
      if (kind === 'wave') return Math.max(0, Math.min(1, u * 0.75 + 0.2 * Math.sin(u * Math.PI * 2 * W) * (0.4 + 0.6 * u)));
      if (kind === 'bell') return Math.exp(-Math.pow((u - 0.5) / 0.16, 2));
      return Math.floor(u * (W + 1) * 0.9999) / W;
    };
    const pts: P2[] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, v = Math.max(0, Math.min(1, f(u)));
      if (kind === 'steps' && i > 0) { const pv = Math.max(0, Math.min(1, f((i - 1) / N))); if (pv !== v) pts.push([cx0 + cw * u, base - span * pv]); }
      pts.push([cx0 + cw * u, base - span * v]);
    }
    polyline(ctx, pts, lw);
  },
};
