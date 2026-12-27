/**
 * Triangles (spec 8.0, R22): one huge wedge from a corner opening on the module, a row whose widths follow the named
 * progression, a stack of chevrons whose depths follow it, or a tessellation coloured by the seed. Colours: a, ink
 * (every n-th, or by the seed in a tessellation).
 */
import type { Rect } from '../geom';
import { MODULE_RANGE, SERIES_RANGE, fit, moduleOf, paintPrims, paramsOf, seriesOf, terms, toTop, type Constructed, type Prim } from './construct';

export const TRI_FORMS = ['wedge', 'row', 'chevrons', 'tess'] as const;

export function triGeom(R: Rect, p: Record<string, number>, r: () => number) {
  const form = TRI_FORMS[Math.round(p.form)] ?? 'row', n = Math.round(p.count), s = seriesOf(p.series), P = Math.max(1, Math.round(p.period));
  const mod = moduleOf(p.module), every = Math.round(p.inkEvery), prims: Prim[] = [];
  const col = (i: number) => (every > 0 && i % every === every - 1 ? 'ink' : 'a');
  const sizes: number[] = [];
  if (form === 'wedge') {
    // apex at a corner, one side along an edge, the other at the largest multiple of the module up to 60 degrees
    const k = Math.round(p.dir) % 4, alpha = Math.max(1, Math.floor(60 / mod)) * mod, flip = Math.round(p.dir) >= 4;
    const ax = k === 1 || k === 2 ? R.x + R.w : R.x, ay = k >= 2 ? R.y + R.h : R.y;
    const sx = ax === R.x ? 1 : -1, sy = ay === R.y ? 1 : -1, L = Math.hypot(R.w, R.h) * 1.5, t = (alpha * Math.PI) / 180;
    const e1 = flip ? [0, sy] : [sx, 0], e2 = flip ? [sx * Math.sin(t), sy * Math.cos(t)] : [sx * Math.cos(t), sy * Math.sin(t)];
    prims.push({ t: 'poly', pts: [ax, ay, ax + e1[0] * L, ay + e1[1] * L, ax + e2[0] * L, ay + e2[1] * L], c: 'a' });
    sizes.push(alpha);
  } else if (form === 'row') {
    // the apexes lean by `dir` modules (at most 30 degrees), so the row reads as a construction on the module
    const ws = fit(terms(s, n, P), R.w), hs = toTop(ws, R.h * 0.95), lean = Math.tan((Math.min(30, (Math.round(p.dir) % 4) * mod) * Math.PI) / 180);
    let x = R.x;
    ws.forEach((w, i) => { prims.push({ t: 'poly', pts: [x, R.y + R.h, x + w / 2 + hs[i] * lean, R.y + R.h - hs[i], x + w, R.y + R.h], c: col(i) }); sizes.push(w); x += w; });
  } else if (form === 'chevrons') {
    // chevrons down the box, each `depth` thick with an equal gap; the point drops by a module angle
    const ds = fit(terms(s, n, P).map((t) => t * 2), R.h).map((d) => d / 2), drop = (R.w / 2) * Math.tan((Math.min(60, Math.max(1, Math.floor(30 / mod)) * mod) * Math.PI) / 180);
    let y = R.y - drop;
    ds.forEach((d, i) => {
      prims.push({ t: 'poly', pts: [R.x, y, R.x + R.w / 2, y + drop, R.x + R.w, y, R.x + R.w, y + d, R.x + R.w / 2, y + drop + d, R.x, y + d], c: col(i) });
      sizes.push(d); y += 2 * d;
    });
    // `full` (the placing part's own, not a parameter; Art Deco, spec 8.16): the last two go on to the foot of the box at its sides too
    for (let i = n; p.full && y < R.y + R.h && i < 200; i++) { const d = ds[n - 1 - (i % 2)] ?? ds[0]; prims.push({ t: 'poly', pts: [R.x, y, R.x + R.w / 2, y + drop, R.x + R.w, y, R.x + R.w, y + d, R.x + R.w / 2, y + drop + d, R.x, y + d], c: col(i) }); y += 2 * d; }
  } else {
    // a tessellation of about `count` triangles across the box, each a, ink or empty by the seed
    const cols = Math.max(1, Math.round(Math.sqrt(n))), w = R.w / cols, h = w * 0.866, rows = Math.ceil(R.h / h) + 1;
    for (let j = 0; j < rows; j++) for (let i = -1; i <= cols * 2; i++) {
      const u = r(), x = R.x + (i * w) / 2, y = R.y + j * h, up = (i + j) % 2 === 0;
      if (u < 0.34) continue;
      prims.push({ t: 'poly', pts: up ? [x, y + h, x + w / 2, y, x + w, y + h] : [x, y, x + w, y, x + w / 2, y + h], c: u < 0.67 ? 'a' : every > 0 ? 'ink' : 'a' });
      sizes.push(w);
    }
  }
  return { prims, sizes, form, series: s, module: mod };
}

export const tri: Constructed = {
  name: 'tri',
  // what a Programme series may step (spec 8.1: a turn, a size, a weight, a count or a cut; review R25 S1)
  series: (p) => (Math.round(p.form) === 0 ? ['module'] : ['count']),
  params: {
    count: { min: 1, max: 80, def: 12, int: true, log: true },
    form: { min: 0, max: 3, def: 1, int: true },     // one wedge, a row, chevrons, a tessellation
    series: SERIES_RANGE,
    period: { min: 2, max: 8, def: 5, int: true },
    module: { ...MODULE_RANGE, def: 2 },
    dir: { min: 0, max: 7, def: 1, int: true },      // the wedge's corner (and which edge it opens from); a row's lean in modules
    inkEvery: { min: 0, max: 6, def: 3, int: true },
  },
  geom: triGeom,
  shows: (p) => (p.inkEvery > 0 && Math.round(p.form) !== 0 ? ['a', 'ink'] : ['a']),
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, triGeom(g.box, paramsOf(g, tri), r).prims, g.colours, T);
  },
};
