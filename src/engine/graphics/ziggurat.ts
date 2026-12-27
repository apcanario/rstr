/**
 * Ziggurat (spec 8.16, R36): a stepped form on its box's middle: setbacks from a wide base to a top step, the steps by the
 * named progression (8.0); solid, in outline, or with upright lines cut into it; rising or hanging. Colours: a (the body),
 * ink (every n-th step), bg (the lines, and the inside of an outline). It fills its box and never leaves it (tested).
 */
import type { Rect } from '../geom';
import { SERIES_RANGE, fit, paintPrims, paramsOf, seriesOf, terms, type Constructed, type Prim } from './construct';

export const ZIGGURAT_RENDERS = ['solid', 'outline', 'lines'] as const;

export function zigguratGeom(R: Rect, p: Record<string, number>) {
  const n = Math.max(2, Math.round(p.steps)), s = seriesOf(p.series), hang = Math.round(p.hang) === 1, render = ZIGGURAT_RENDERS[Math.round(p.render)] ?? 'solid', every = Math.round(p.inkEvery);
  // the setbacks and the heights grow toward the top; a height keeps a share of an even step, so no step is lost
  const backs = fit(terms(s, n - 1).reverse(), (1 - p.top) / 2), hs = fit(terms(s, n), R.h * 0.6).map((h) => h + (R.h * 0.4) / n);
  const steps: Rect[] = [];
  let inset = 0, at = 0;
  for (let i = 0; i < n; i++) {
    const w = R.w * (1 - 2 * inset), h = hs[i];
    steps.push({ x: R.x + (R.w - w) / 2, y: hang ? R.y + at : R.y + R.h - at - h, w, h });
    at += h; inset += backs[i] ?? 0;
  }
  const m = Math.min(R.w, R.h), t = Math.max(2, m * p.weight), prims: Prim[] = [], col = (i: number) => (every > 0 && i % every === every - 1 ? 'ink' : 'a');
  // each step runs into the next, so no seam shows between two of one colour
  const reach = (q: Rect, i: number): Rect => (i + 1 < n && col(i) === col(i + 1) ? (hang ? { ...q, h: q.h + 1 } : { ...q, y: q.y - 1, h: q.h + 1 }) : q);
  steps.forEach((q, i) => prims.push({ t: 'rect', ...reach(q, i), c: col(i) }));
  if (render === 'outline') {
    // the inside of the whole form, one line in from its edge; open at the base
    for (const q of steps) if (q.w > 2 * t && q.h > t) prims.push({ t: 'rect', x: q.x + t, w: q.w - 2 * t, y: hang ? q.y : q.y + t, h: q.h - t, c: 'bg' });
    // where a step stands on a wider one, the inside of the narrow one goes on down through the line
    for (let i = 1; i < n; i++) { const q = steps[i]; if (q.w > 2 * t) prims.push({ t: 'rect', x: q.x + t, w: q.w - 2 * t, y: hang ? q.y - t - 1 : q.y + q.h - 1, h: t + 2, c: 'bg' }); }
  } else if (render === 'lines') {
    // upright lines over the whole height of each step, on one pitch from the axis out
    const pitch = R.w / Math.max(4, Math.round(p.lines)), cx = R.x + R.w / 2;
    for (const q of steps) for (let k = 0; ; k++) { const x = cx + (k + 0.5) * pitch; if (x + t / 2 > q.x + q.w - t / 2) break; for (const sx of [x, 2 * cx - x]) prims.push({ t: 'rect', x: sx - t / 2, y: q.y, w: t, h: q.h, c: 'bg' }); }
  }
  return { prims, steps, render, series: s };
}

export const ziggurat: Constructed = {
  name: 'ziggurat',
  series: ['steps', 'top', 'lines'],
  inert: (p) => (Math.round(Number(p.render)) === 2 ? [] : ['lines', ...(Math.round(Number(p.render)) === 0 ? ['weight'] : [])]),
  params: {
    steps: { min: 3, max: 9, def: 5, int: true },
    top: { min: 0.08, max: 0.4, def: 0.18 },         // the top step, share of the base
    series: { ...SERIES_RANGE, def: 0 },
    render: { min: 0, max: 2, def: 0, int: true },   // solid, in outline, with upright lines
    weight: { min: 0.004, max: 0.04, def: 0.014 },   // a line's weight, share of the box's short side
    lines: { min: 6, max: 32, def: 16, int: true },  // upright lines across the base
    hang: { min: 0, max: 1, def: 0, int: true },     // rising or hanging
    inkEvery: { min: 0, max: 6, def: 0, int: true },
  },
  geom: (box, p) => zigguratGeom(box, p),
  shows: (p) => ['a', ...(p.inkEvery > 0 ? ['ink'] : []), ...(Math.round(p.render) ? ['bg'] : [])],
  draw(ctx, g, _r, T) {
    paintPrims(ctx, g.box, zigguratGeom(g.box, paramsOf(g, ziggurat)).prims, g.colours, T);
  },
};
