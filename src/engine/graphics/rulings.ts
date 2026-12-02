/**
 * Hairlines the layout draws (Swiss Programme and Now, spec 8.1, R25): the visible grid (column and row lines over the
 * page, or ticks at the margins), Now's frame one margin in, the hairlines that tie labels to a construction, the
 * borders of a ticket's fields and the arrows beside its labels. The lines are the layout's, carried in the item's
 * `segs` (x0 y0 x1 y1 head; ... in the box's frame); the ranged parameters are only how they are drawn: `weight` (px at
 * 1080), `dash` (0 solid, 1 dashed), `head` (arrowhead length as a multiple of 14 px). Every text item is avoided by
 * the part that places it (`avoid`), so a line never runs behind type. Colour: ink.
 */
import { val } from './params';
import type { Graphic } from './types';

/** One hairline: from (x0, y0) to (x1, y1), with an arrowhead at its end when head is 1. */
export type Seg = [number, number, number, number, number];
export const segsOf = (s: unknown): Seg[] =>
  String(s ?? '').split(';').filter(Boolean).map((t) => t.split(' ').map(Number) as Seg).filter((q) => q.length === 5 && q.every(Number.isFinite));
export const segsStr = (ss: Seg[]): string => ss.map((q) => q.map((v, i) => (i === 4 ? String(v) : String(Math.round(v * 10) / 10))).join(' ')).join(';');

export const rulings: Graphic = {
  name: 'rulings',
  params: {
    weight: { min: 1, max: 3, def: 1.5 },
    dash: { min: 0, max: 1, def: 0, int: true },
    head: { min: 0.7, max: 1.4, def: 1 },
  },
  draw(ctx, g, _r, T) {
    const G = rulings, k = Number(g.params.W ?? 1080) / 1080, lw = val(g, G, 'weight') * k, hl = 14 * k * val(g, G, 'head');
    const segs = segsOf(g.params.segs), t = T.rev(0);
    ctx.save();
    ctx.strokeStyle = g.colours.ink;
    ctx.fillStyle = g.colours.ink;
    ctx.lineWidth = lw;
    ctx.lineCap = 'butt';
    if (val(g, G, 'dash')) ctx.setLineDash?.([6 * k, 5 * k]);
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of segs) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); }
    ctx.stroke();
    ctx.setLineDash?.([]);
    // arrowheads: a filled triangle at the end, pointing along the line
    for (const [x0, y0, x1, y1, h] of segs) {
      if (!h) continue;
      const a = Math.atan2(y1 - y0, x1 - x0), ex = x0 + (x1 - x0) * t, ey = y0 + (y1 - y0) * t;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - hl * Math.cos(a) + hl * 0.45 * Math.sin(a), ey - hl * Math.sin(a) - hl * 0.45 * Math.cos(a));
      ctx.lineTo(ex - hl * Math.cos(a) - hl * 0.45 * Math.sin(a), ey - hl * Math.sin(a) + hl * 0.45 * Math.cos(a));
      ctx.closePath();
      ctx.fill();
    }
    // micro labels (a Programme cell's index): the marks' face, its top-left at x, y
    const labs = String(g.params.labels ?? '').split(';').filter(Boolean);
    if (labs.length) {
      const px = Math.round(19 * k);
      ctx.font = `400 ${px}px "DM Mono"`;
      ctx.textBaseline = 'alphabetic';
      for (const l of labs) { const [x, y, ...w] = l.split(' '); ctx.fillText(w.join(' '), Number(x), Number(y) + px * 0.8); }
    }
    ctx.restore();
  },
};
