/**
 * Concentric arcs about one centre (spec 8.0, R22), after Müller-Brockmann's Beethoven poster: the centre may sit off
 * the box, arc lengths are counted in modules (each arc `grow` modules longer than the one inside it), widths follow
 * the named progression (repeating every `period` terms), gaps a fixed share of each width. Colours: a, ink (every
 * n-th arc).
 */
import type { Rect } from '../geom';
import { MODULE_RANGE, SERIES_RANGE, fit, snap, moduleOf, paintPrims, paramsOf, seriesOf, terms, type Constructed, type Prim } from './construct';

export interface Arc { r0: number; r1: number; a0: number; a1: number; }

export function arcsGeom(R: Rect, p: Record<string, number>, r: () => number) {
  const n = Math.round(p.count), s = seriesOf(p.series), mod = moduleOf(p.module), P = Math.max(1, Math.round(p.period));
  const cx = R.x + R.w * p.cx, cy = R.y + R.h * p.cy;
  const far = Math.max(...[[R.x, R.y], [R.x + R.w, R.y], [R.x, R.y + R.h], [R.x + R.w, R.y + R.h]].map(([x, y]) => Math.hypot(x - cx, y - cy)));
  const outer = far * p.reach, inner = outer * 0.06;
  const ts = terms(s, n, P), ws = fit(ts.map((t) => t * (1 + p.gap)), outer - inner).map((x) => x / (1 + p.gap));
  const slots = 360 / mod, base = Math.max(1, Math.round(p.length * slots));
  // the arcs open toward the box's centre (a centre off the box still sweeps over it), give or take a module
  const toward = (Math.atan2(R.y + R.h / 2 - cy, R.x + R.w / 2 - cx) * 180) / Math.PI;
  const start = snap(toward - (base * mod) / 2, mod) + (Math.floor(r() * 3) - 1) * mod;
  const arcs: Arc[] = [], prims: Prim[] = [];
  let rad = inner;
  ws.forEach((w, i) => {
    const len = Math.min(slots, base + i * Math.round(p.grow)) * mod;
    const a = { r0: rad, r1: rad + w, a0: start, a1: start + len };
    arcs.push(a);
    const ink = p.inkEvery > 0 && i % Math.round(p.inkEvery) === Math.round(p.inkEvery) - 1;
    prims.push({ t: 'ring', x: cx, y: cy, ...a, c: ink ? 'ink' : 'a' });
    rad += w * (1 + p.gap);
  });
  return { prims, arcs, series: s, module: mod, period: P, cx, cy };
}

export const arcs: Constructed = {
  name: 'arcs',
  // what a Programme series may step (spec 8.1: a turn, a size, a weight, a count or a cut; review R25 S1)
  series: ['count', 'reach', 'length'],
  params: {
    count: { min: 4, max: 16, def: 8, int: true },
    series: SERIES_RANGE,
    module: MODULE_RANGE,
    period: { min: 2, max: 8, def: 5, int: true },   // the widths repeat every this many terms (Beethoven: 1, 2, 4, 8, 16)
    cx: { min: -0.3, max: 1.3, def: 0.15 },          // the centre, share of the box; outside 0 to 1 it sits off the box
    cy: { min: -0.3, max: 1.3, def: 0.85 },
    reach: { min: 0.45, max: 1.2, def: 0.95 },       // the outermost radius, share of the distance to the far corner
    gap: { min: 0, max: 0.8, def: 0.3 },             // the gap after each arc, share of its width
    length: { min: 0.1, max: 1, def: 0.3 },          // the innermost arc's length, share of a full turn (in whole modules)
    grow: { min: 0, max: 3, def: 1, int: true },     // modules each arc adds to the one inside it
    inkEvery: { min: 0, max: 6, def: 3, int: true },
  },
  geom: arcsGeom,
  shows: (p) => (p.inkEvery > 0 ? ['a', 'ink'] : ['a']),
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, arcsGeom(g.box, paramsOf(g, arcs), r).prims, g.colours, T);
  },
};
