/**
 * Steps (spec 8.0, R22): bars whose length or width steps by the named progression. `stairs`: equal bars, lengths by
 * the progression; `ramp`: full-length bars, widths by the progression; `skyline`: the stairs' lengths in an order the
 * seed shuffles. They grow from one side of the box. Colours: a, ink (every n-th bar).
 */
import type { Rect } from '../geom';
import { SERIES_RANGE, fit, paintPrims, paramsOf, seriesOf, terms, toTop, type Constructed, type Prim } from './construct';

export const STEP_FORMS = ['stairs', 'ramp', 'skyline'] as const;

export function stepsGeom(R: Rect, p: Record<string, number>, r: () => number) {
  const n = Math.round(p.count), s = seriesOf(p.series), P = Math.max(1, Math.min(n, Math.round(p.period)));
  const form = STEP_FORMS[Math.round(p.form)] ?? 'stairs', side = Math.round(p.side) % 4;
  // along: the axis the bars sit along; across: the axis they grow on, from side 0 bottom, 1 left, 2 top, 3 right
  const vertical = side === 0 || side === 2, along = vertical ? R.w : R.h, across = vertical ? R.h : R.w;
  const ts = terms(s, n, P);
  let widths: number[], gaps: number[], lengths: number[];
  if (form === 'ramp') {
    const ws = fit(ts.map((t) => t * (1 + p.gap)), along).map((x) => x / (1 + p.gap));
    widths = ws; gaps = ws.map((w) => w * p.gap); lengths = ws.map(() => across);
  } else {
    const pitch = along / n;
    widths = ts.map(() => pitch * (1 - p.gap)); gaps = ts.map(() => pitch * p.gap);
    lengths = toTop(ts, across * p.top);
    if (form === 'skyline') for (let i = lengths.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [lengths[i], lengths[j]] = [lengths[j], lengths[i]]; }
  }
  const bars: Rect[] = [], prims: Prim[] = [];
  let at = 0;
  const every = Math.round(p.inkEvery);
  widths.forEach((w, i) => {
    const L = lengths[i];
    const b: Rect = side === 0 ? { x: R.x + at, y: R.y + R.h - L, w, h: L }
      : side === 2 ? { x: R.x + at, y: R.y, w, h: L }
      : side === 1 ? { x: R.x, y: R.y + at, w: L, h: w }
      : { x: R.x + R.w - L, y: R.y + at, w: L, h: w };
    bars.push(b);
    prims.push({ t: 'rect', ...b, c: every > 0 && i % every === every - 1 ? 'ink' : 'a' });
    at += w + gaps[i];
  });
  return { prims, bars, widths, gaps, lengths, form, series: s, period: P };
}

export const steps: Constructed = {
  name: 'steps',
  // what a Programme series may step (spec 8.1: a turn, a size, a weight, a count or a cut; review R25 S1)
  series: ['count', 'top', 'gap'],
  params: {
    count: { min: 3, max: 24, def: 8, int: true },
    series: { ...SERIES_RANGE, def: 0 },
    period: { min: 2, max: 24, def: 24, int: true },  // the lengths repeat every this many terms (at most the count)
    form: { min: 0, max: 2, def: 0, int: true },      // stairs, ramp, skyline
    side: { min: 0, max: 3, def: 0, int: true },      // they grow from the bottom, left, top or right
    gap: { min: 0, max: 0.6, def: 0.15 },             // share of a bar's pitch (ramp: of its width)
    top: { min: 0.4, max: 1, def: 1 },                // the longest bar, share of the box
    inkEvery: { min: 0, max: 6, def: 0, int: true },
  },
  geom: stepsGeom,
  shows: (p) => (p.inkEvery > 0 ? ['a', 'ink'] : ['a']),
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, stepsGeom(g.box, paramsOf(g, steps), r).prims, g.colours, T);
  },
};
