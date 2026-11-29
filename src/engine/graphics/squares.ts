/**
 * Squares nested or turning (spec 8.0, R22): each square a step from the last, inset by the named progression
 * (repeating every `period` terms) and turned by `turn` modules. Drawn largest first, colours alternating. Colours:
 * a and bg, or a and ink (`fill`).
 */
import type { Rect } from '../geom';
import { MODULE_RANGE, SERIES_RANGE, fit, moduleOf, paintPrims, paramsOf, seriesOf, terms, turn, type Constructed, type Prim } from './construct';

export function squaresGeom(R: Rect, _p: Record<string, number>, _r: () => number) {
  const p = _p, n = Math.round(p.count), s = seriesOf(p.series), mod = moduleOf(p.module), P = Math.max(1, Math.min(n - 1, Math.round(p.period)));
  // the centre moves in the room the outer square leaves (none when it bleeds: then it stays centred)
  const S = Math.min(R.w, R.h) * p.size, cx = R.x + S / 2 + Math.max(0, R.w - S) * p.cx - Math.max(0, S - R.w) / 2, cy = R.y + S / 2 + Math.max(0, R.h - S) * p.cy - Math.max(0, S - R.h) / 2;
  // the insets between one square and the next, largest outside; the innermost square keeps a tenth of the side
  const insets = fit(terms(s, n - 1, P).reverse(), (S * 0.9) / 2);
  const sides: number[] = [S], angles: number[] = [0];
  for (let i = 0; i < n - 1; i++) { sides.push(sides[i] - 2 * insets[i]); angles.push((i + 1) * Math.round(p.turn) * mod); }
  const two = Math.round(p.fill) === 1 ? ['a', 'ink'] : Math.round(p.fill) === 2 ? ['ink', 'a'] : ['a', 'bg'];
  const prims: Prim[] = sides.map((sd, i) => {
    const h = sd / 2;
    return { t: 'poly', pts: turn([cx - h, cy - h, cx + h, cy - h, cx + h, cy + h, cx - h, cy + h], angles[i], cx, cy), c: two[i % 2] };
  });
  return { prims, sides, insets, angles, series: s, module: mod, period: P };
}

export const squares: Constructed = {
  name: 'squares',
  params: {
    count: { min: 3, max: 14, def: 8, int: true },
    series: { ...SERIES_RANGE, def: 0 },
    module: { ...MODULE_RANGE, def: 2 },
    period: { min: 2, max: 13, def: 13, int: true },  // the insets repeat every this many terms (at most count - 1)
    turn: { min: 0, max: 2, def: 1, int: true },      // modules each square turns from the last: 0 nested, else turning
    size: { min: 0.6, max: 1.4, def: 0.95 },          // the outer square, share of the box's short side (over 1 it bleeds)
    cx: { min: 0, max: 1, def: 0.5 },               // where the centre sits in the room left
    cy: { min: 0, max: 1, def: 0.5 },
    fill: { min: 0, max: 2, def: 0, int: true },      // a and ground, a and ink, ink and a
  },
  geom: squaresGeom,
  shows: (p) => (Math.round(p.fill) === 0 ? ['a', 'bg'] : ['a', 'ink']),
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, squaresGeom(g.box, paramsOf(g, squares), r).prims, g.colours, T);
  },
};
