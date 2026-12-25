/**
 * Planes (spec 8.14, R34): separate rectangles and short bars, level and upright, that never touch: Bart van der Leck's
 * manner. The rectangles' sizes step by a named progression (spec 8.0). Between two pieces there is at least `gap` times
 * the smaller one's short side, a quarter or more. Colours: ink (the short bars) and one to three roles, a, b and c. Every
 * piece lies inside the box (tested). `unit` is the layout's own (carried on the item, not a parameter): the page's width,
 * where several boxes of one page hold planes: then the pieces have one scale and one grid from box to box.
 * `room`, with it, is the largest piece that the smallest of those boxes takes, px.
 */
import type { Rect } from '../geom';
import { SERIES_RANGE, paintPrims, paramsOf, seriesOf, terms, toTop, type Constructed, type Prim } from './construct';

const ROLES = ['a', 'b', 'c'];
/** The least piece where `unit` is given, as a share of it: the short side of a rectangle, the length of a bar. */
export const PLANE_LEAST = { side: 0.03, bar: 0.07 };
/** The empty distance between two rectangles, 0 where they touch. */
export const apart = (a: Rect, b: Rect) => Math.hypot(Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w), Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h));
/** The least distance two pieces keep: `gap` times the short side of the smaller one. */
export const planeGap = (a: Rect, b: Rect, gap: number) => { const s = a.w * a.h <= b.w * b.h ? a : b; return gap * Math.min(s.w, s.h); };

export function planesGeom(R: Rect, p: Record<string, number>, r: () => number) {
  let g = planesOnce(R, p, r);
  // on a page of planes a piece can be left out: of some tries the one with the most pieces is kept
  for (let k = 0; p.unit && k < 8 && g.pieces.length < Math.round(p.count); k++) { const q = planesOnce(R, p, r); if (q.pieces.length > g.pieces.length) g = q; }
  return g;
}
function planesOnce(R: Rect, p: Record<string, number>, r: () => number) {
  const n = Math.round(p.count), roles = Math.max(1, Math.min(3, Math.round(p.roles))), nBars = Math.min(n - 2, Math.round(n * p.bars)), nBox = n - nBars, U = p.unit ?? 0;
  const m = U ? 0.42 * U : Math.min(R.w, R.h), thin = (U ? 0.03 : 0.035) * m, top = U ? Math.min(0.155 * U, p.room || Infinity) : 0.52 * Math.sqrt(R.w * R.h) * Math.min(1, Math.sqrt(6 / n));
  // no piece is a speck beside the largest
  const sizes = toTop(terms(seriesOf(p.series), nBox, 5), top).sort((a, b) => b - a).map((s, _, all) => Math.max(s, (U ? 0.42 : 0.24) * all[0]));
  const pieces: { r: Rect; role: string }[] = [], first = Math.floor(r() * roles), step = U / 40;
  // a place on a grid, so edges line up: the page's, or 24ths of the room
  const at = (lo: number, room: number) => { const v = r(); if (!U) return lo + (Math.round(v * 24) / 24) * room; const g = Math.ceil(lo / step), z = Math.floor((lo + room) / step); return z >= g ? (g + Math.floor(v * (z - g + 1))) * step : lo + v * room; };
  const lay = (w0: number, h0: number, role: string, bar: boolean) => {
    // where it finds no room it is drawn smaller, and smaller again: every piece is always there
    let w = Math.min(w0, R.w), h = Math.min(h0, R.h);
    for (let k = 0; k < 60; k++) {
      // on a page of planes no piece is a speck: at the least size it tries longer, and with no room there it is left out
      const s = bar ? Math.max(w, h) : Math.min(w, h), least = U * (bar ? PLANE_LEAST.bar : PLANE_LEAST.side), last = s <= least;
      if (last && !bar) { const up = least / s; w = Math.min(R.w, w * up); h = Math.min(R.h, h * up); } else if (last) { if (w > h) w = least; else h = least; }
      for (let j = 0; j < (last ? 60 : 14); j++) {
        const c: Rect = { x: at(R.x, R.w - w), y: at(R.y, R.h - h), w, h };
        if (pieces.every((q) => { const d = apart(q.r, c); return d > 0 && d >= Math.max(planeGap(q.r, c, p.gap), 0.02 * m * 0.9 ** k); })) { pieces.push({ r: c, role }); return; }
      }
      if (last) return;
      if (!bar) { w *= 0.88; h *= 0.88; } else if (w > h) w *= 0.88; else h *= 0.88;
      if (bar && !U && Math.max(w, h) < 2.5 * Math.min(w, h)) { w *= 0.8; h *= 0.8; }
    }
  };
  sizes.forEach((s, i) => { const u = 0.65 + 0.8 * r(); lay(s * u, s / u, ROLES[(first + i) % roles], false); });
  for (let i = 0; i < nBars; i++) { const L = m * (0.24 + 0.36 * r()), down = r() < 0.5; lay(down ? thin : L, down ? L : thin, 'ink', true); }
  return { prims: pieces.map((q): Prim => ({ t: 'rect', ...q.r, c: q.role })), pieces };
}

export const planes: Constructed = {
  name: 'planes',
  series: ['count', 'gap'],
  params: {
    count: { min: 4, max: 14, def: 8, int: true },
    series: { ...SERIES_RANGE, def: 0 },              // the step between the rectangles' sizes
    bars: { min: 0.15, max: 0.6, def: 0.35 },         // the share of the pieces that are short bars in ink
    gap: { min: 0.25, max: 1, def: 0.4 },             // the least distance, share of the smaller piece's short side
    roles: { min: 1, max: 3, def: 3, int: true },     // in how many colours
  },
  geom: planesGeom,
  shows: (p) => ['ink', ...ROLES.slice(0, Math.max(1, Math.min(3, Math.round(p.roles))))],
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, planesGeom(g.box, paramsOf(g, planes), r).prims, g.colours, T);
  },
};
