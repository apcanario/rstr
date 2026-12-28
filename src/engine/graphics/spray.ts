/**
 * Spray (spec 8.17, R37): one stencilled shape, parted by the bridges that hold a stencil together, with overspray past its edge and
 * up to three drips. The overspray is flat specks, thinning out from the edge: no blur. Colour: a. Nothing leaves the box (tested).
 */
import type { Rect } from '../geom';
import type { Rng } from '../rng';
import { paintPrims, paramsOf, type Constructed, type Prim, type Shape } from './construct';

export const SPRAY_SHAPES = ['disc', 'bar', 'cross', 'block', 'arrow'] as const;

export function sprayGeom(R: Rect, p: Record<string, number>, r: Rng) {
  const shape = SPRAY_SHAPES[Math.round(p.shape)] ?? 'disc', m = Math.min(R.w, R.h), S = (m * p.size) / 2, over = 2 * S * p.over, cx = R.x + R.w / 2, cy = R.y + R.h / 2, g = S * 0.07;
  const parts: Shape[] = [], poly = (...pts: number[]) => parts.push({ t: 'poly', pts: pts.map((v, i) => (i % 2 ? cy : cx) + v * S) }), k = g / S;
  if (shape === 'disc') for (const side of [-1, 1]) { const a0 = Math.asin(k), pts: number[] = []; for (let i = 0; i <= 40; i++) { const a = -Math.PI / 2 + a0 + ((Math.PI - 2 * a0) * i) / 40; pts.push(side * Math.cos(a), Math.sin(a)); } poly(...pts); }
  else if (shape === 'bar') for (const i of [-1, 0, 1]) { const w = 2 / 3 - k, x = i * (2 / 3) - w / 2; poly(x, -0.3, x + w, -0.3, x + w, 0.3, x, 0.3); }
  else if (shape === 'block') for (const x of [-1, k]) for (const y of [-1, k]) poly(x, y, x + 1 - k, y, x + 1 - k, y + 1 - k, x, y + 1 - k);
  else if (shape === 'cross') { const b = 0.3; for (let q = 0; q < 4; q++) { const c = Math.cos(Math.PI / 4 + (q * Math.PI) / 2), s = Math.sin(Math.PI / 4 + (q * Math.PI) / 2), at = (u: number, v: number) => [u * c - v * s, u * s + v * c]; poly(...at(b * 0.75, -b / 2), ...at(1.05, -b / 2), ...at(1.05, b / 2), ...at(b * 0.75, b / 2)); } }
  else { poly(-1, -0.26, 0.02 - k, -0.26, 0.02 - k, 0.26, -1, 0.26); poly(0.02 + k, -0.8, 1, 0, 0.02 + k, 0.8); }
  // the specks: from a point on the edge outward, most of them near it
  const specks: Shape[] = [], n = Math.round(1100 * p.dense), edge = parts.flatMap((q) => (q.t === 'poly' ? Array.from({ length: q.pts.length / 2 }, (_, i) => { const j = ((i + 1) * 2) % q.pts.length; return [q.pts[2 * i], q.pts[2 * i + 1], q.pts[j], q.pts[j + 1]]; }) : [])), len = edge.map((e) => Math.hypot(e[2] - e[0], e[3] - e[1])), all = len.reduce((a, b) => a + b, 0);
  for (let i = 0; i < n; i++) {
    let u = r() * all, j = 0; while (j < edge.length - 1 && u > len[j]) u -= len[j++];
    const e = edge[j], t = len[j] ? u / len[j] : 0, d = over * Math.pow(r(), 2.2), a = r() * Math.PI * 2, rad = S * (0.004 + 0.012 * r() * (1 - d / (over || 1)));
    const x = e[0] + (e[2] - e[0]) * t + Math.cos(a) * d, y = e[1] + (e[3] - e[1]) * t + Math.sin(a) * d;
    if (x - rad > R.x && x + rad < R.x + R.w && y - rad > R.y && y + rad < R.y + R.h) specks.push({ t: 'disc', x, y, r: rad });
  }
  const drips: Shape[] = [], foot = R.y + R.h;
  for (let i = 0; i < Math.round(p.drips); i++) {
    const x = cx + (r() - 0.5) * S * 1.1, w = S * (0.03 + 0.03 * r()), y0 = Math.max(...parts.map((q) => { if (q.t !== 'poly') return -Infinity; let y = -Infinity; for (let j = 0; j < q.pts.length; j += 2) { const a = (j + 2) % q.pts.length, x0 = q.pts[j], x1 = q.pts[a]; if ((x0 - x) * (x1 - x) <= 0 && x0 !== x1) y = Math.max(y, q.pts[j + 1] + ((q.pts[a + 1] - q.pts[j + 1]) * (x - x0)) / (x1 - x0)); } return y; })), L = S * (0.16 + 0.4 * r());
    if (!Number.isFinite(y0)) continue;
    const y1 = Math.min(foot - w, y0 + L); if (y1 <= y0) continue;
    drips.push({ t: 'rect', x: x - w / 2, y: y0 - S * 0.04, w, h: y1 - y0 + S * 0.04 }, { t: 'disc', x, y: y1, r: w * 0.72 });
  }
  const prims: Prim[] = [...parts, ...(specks.length ? [{ t: 'multi' as const, parts: specks }] : []), ...drips].map((q) => ({ ...q, c: 'a' }));
  return { prims, shape, specks: specks.length, drips: drips.length / 2 };
}

export const spray: Constructed = {
  name: 'spray',
  params: {
    shape: { min: 0, max: 4, def: 0, int: true },
    size: { min: 0.45, max: 0.82, def: 0.7 },        // the shape, share of the box's short side
    over: { min: 0.04, max: 0.12, def: 0.08 },       // how far the overspray reaches, share of the shape
    dense: { min: 0.2, max: 1, def: 0.6 },           // from thin to thick
    drips: { min: 0, max: 3, def: 1, int: true },
  },
  geom: (box, p, r) => sprayGeom(box, p, r),
  shows: () => ['a'],
  draw(ctx, g, r, T) { paintPrims(ctx, g.box, sprayGeom(g.box, paramsOf(g, spray), r).prims, g.colours, T); },
};
