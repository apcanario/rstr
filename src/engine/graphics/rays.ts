/**
 * Rays from one point (spec 8.0, R22): lines or wedges on an angular module, a full turn or a fan. The step between
 * rays is the module, halved as often as the count needs to fit the turn or the fan; the first ray sits on the module.
 * Weights (a line's width, a wedge's angle) follow the named progression, repeating every `period` terms. Colours: a,
 * ink (every n-th ray).
 */
import type { Rect } from '../geom';
import { MODULE_RANGE, SERIES_RANGE, bar, snap, moduleOf, paintPrims, paramsOf, seriesOf, terms, toTop, type Constructed, type Prim } from './construct';

const SPANS = [360, 180, 90];

export function raysGeom(R: Rect, p: Record<string, number>, r: () => number) {
  const n = Math.round(p.count), s = seriesOf(p.series), mod = moduleOf(p.module), P = Math.max(1, Math.round(p.period));
  const span = SPANS[Math.round(p.fan)] ?? 360;
  let halvings = 0;
  while (n * (mod / 2 ** halvings) > span + 1e-9) halvings++;
  const step = mod / 2 ** halvings, slots = Math.round(360 / mod);
  // a full turn keeps its centre on the box (off it, most of the turn would miss the box); a fan may sit off it
  const on = (v: number) => (span >= 360 ? Math.max(0, Math.min(1, v)) : v);
  const cx = R.x + R.w * on(p.cx), cy = R.y + R.h * on(p.cy);
  // a full turn starts on any module; a fan opens toward the box's centre
  const toward = (Math.atan2(R.y + R.h / 2 - cy, R.x + R.w / 2 - cx) * 180) / Math.PI, u = r();
  const start = span >= 360 ? Math.floor(u * slots) * mod : snap(toward - (n * step) / 2, mod);
  const L = Math.max(...[[R.x, R.y], [R.x + R.w, R.y], [R.x, R.y + R.h], [R.x + R.w, R.y + R.h]].map(([x, y]) => Math.hypot(x - cx, y - cy))) + 2;
  const wedge = Math.round(p.kind) === 1;
  // a wedge at its heaviest fills its whole step; a line at its heaviest is 6% of the canvas width
  const ws = toTop(terms(s, n, P), wedge ? step * p.weight : Number(p.W) * 0.06 * p.weight);
  const angles: number[] = [], prims: Prim[] = [];
  ws.forEach((w, i) => {
    // `even` (the placing part's own; Art Deco, spec 8.16): each wedge in the middle of its step, so none lies on the horizon
    const a = start + i * step + (p.even ? (step - w) / 2 : 0);
    angles.push(a);
    const every = Math.round(p.inkEvery), c = every > 0 && i % every === every - 1 ? 'ink' : 'a';
    if (wedge) {
      const pts = [cx, cy];
      for (let k = 0; k <= 8; k++) { const t = ((a + (w * k) / 8) * Math.PI) / 180; pts.push(cx + Math.cos(t) * L, cy + Math.sin(t) * L); }
      prims.push({ t: 'poly', pts, c });
    } else prims.push({ t: 'poly', pts: bar(cx, cy, a, L, w), c });
  });
  return { prims, angles, weights: ws, step, halvings, series: s, module: mod, period: P, wedge };
}

export const rays: Constructed = {
  name: 'rays',
  // what a Programme series may step (spec 8.1: a turn, a size, a weight, a count or a cut; review R25 S1)
  series: ['count', 'weight'],
  params: {
    count: { min: 6, max: 64, def: 24, int: true, log: true },
    series: SERIES_RANGE,
    module: { ...MODULE_RANGE, def: 1 },
    period: { min: 2, max: 8, def: 4, int: true },
    kind: { min: 0, max: 1, def: 1, int: true },     // 0 lines, 1 wedges
    fan: { min: 0, max: 2, def: 0, int: true },      // a full turn, a half or a quarter
    cx: { min: -0.2, max: 1.2, def: 0.3 },
    cy: { min: -0.2, max: 1.2, def: 0.7 },
    weight: { min: 0.1, max: 1, def: 0.6 },          // the heaviest ray: a wedge's share of its step, a line's of 6% of the width
    inkEvery: { min: 0, max: 6, def: 0, int: true },
  },
  geom: raysGeom,
  shows: (p) => (p.inkEvery > 0 ? ['a', 'ink'] : ['a']),
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, raysGeom(g.box, paramsOf(g, rays), r).prims, g.colours, T);
  },
};
