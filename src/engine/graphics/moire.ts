/**
 * Moiré (spec 8.0, R22): two fields of lines, or of rings, laid over each other. Lines: the second field turned by a
 * small angle (1 to 8 degrees) and shifted by `apart`; rings: the second set's centre `apart` away and its pitch
 * `delta` per cent wider. The first field's angle sits on the module. Colours: a (first field), ink (second).
 */
import type { Rect } from '../geom';
import { MODULE_RANGE, bar, moduleOf, paintPrims, paramsOf, type Constructed, type Prim } from './construct';

/** Where the line o + t u crosses the box grown by `pad`: [t0, t1], or null if it misses. */
function chord(R: Rect, ox: number, oy: number, ux: number, uy: number, pad: number): [number, number] | null {
  let t0 = -Infinity, t1 = Infinity;
  for (const [o, u, lo, hi] of [[ox, ux, R.x - pad, R.x + R.w + pad], [oy, uy, R.y - pad, R.y + R.h + pad]]) {
    if (Math.abs(u) < 1e-12) { if (o < lo || o > hi) return null; continue; }
    const a = (lo - o) / u, b = (hi - o) / u;
    t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
  }
  return t1 > t0 ? [t0, t1] : null;
}

export function moireGeom(R: Rect, p: Record<string, number>, _r: () => number) {
  const pitch = Number(p.W) * p.pitch, w = pitch * p.weight, rings = Math.round(p.kind) === 1;
  const ang = Math.round(p.dir) * moduleOf(p.module), m = Math.min(R.w, R.h), cx = R.x + R.w / 2, cy = R.y + R.h / 2;
  const half = Math.hypot(R.w, R.h) / 2 + pitch, prims: Prim[] = [];
  // the shift is across the lines (for rings any direction would do)
  const shift = p.apart * m, sx = -Math.sin((ang * Math.PI) / 180) * shift, sy = Math.cos((ang * Math.PI) / 180) * shift;
  const fields = [{ a: ang, x: cx, y: cy, pitch, c: 'a' }, { a: ang + p.delta, x: cx + sx, y: cy + sy, pitch: rings ? pitch * (1 + p.delta / 100) : pitch, c: 'ink' }];
  for (const f of fields) {
    if (rings) {
      const far = half + Math.hypot(sx, sy);
      for (let k = 0; k * f.pitch < far; k++) { const r = (k + 0.5) * f.pitch; prims.push({ t: 'ring', x: f.x, y: f.y, r0: Math.max(0, r - w / 2), r1: r + w / 2, c: f.c }); }
    } else {
      const rad = (f.a * Math.PI) / 180, nx = -Math.sin(rad), ny = Math.cos(rad), far = half + shift, n = Math.ceil(far / f.pitch);
      const ux = Math.cos(rad), uy = Math.sin(rad);
      for (let k = -n; k <= n; k++) {
        // each line only across the box (its chord, padded by the line's width), so no fill is spent outside it
        const ox = f.x + nx * k * f.pitch, oy = f.y + ny * k * f.pitch, c = chord(R, ox, oy, ux, uy, w);
        if (c) prims.push({ t: 'poly', pts: bar(ox + ux * c[0], oy + uy * c[0], f.a, c[1] - c[0], w), c: f.c });
      }
    }
  }
  // one fill per line or ring: in Chrome a field as one path filled about twice as slowly (measured at R22)
  return { prims, pitch, angle: ang };
}

export const moire: Constructed = {
  name: 'moire',
  // what a Programme series may step (spec 8.1: a turn, a size, a weight, a count or a cut; review R25 S1)
  series: ['pitch', 'weight', 'delta'],
  params: {
    kind: { min: 0, max: 1, def: 0, int: true },     // lines, rings
    pitch: { min: 0.004, max: 0.08, def: 0.016, log: true },  // share of the canvas width: hairline to bar
    weight: { min: 0.2, max: 0.7, def: 0.45 },       // a line's share of the pitch
    delta: { min: 1, max: 8, def: 3 },               // degrees between the fields (rings: per cent of pitch)
    apart: { min: 0, max: 0.1, def: 0.03 },          // the second field's shift, share of the box's short side
    module: { ...MODULE_RANGE, def: 3 },
    dir: { min: 0, max: 7, def: 1, int: true },
  },
  geom: moireGeom,
  shows: () => ['a', 'ink'],
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, moireGeom(g.box, paramsOf(g, moire), r).prims, g.colours, T);
  },
};
