/**
 * Overprint (spec 5, 8.0, R22): two or three large flat shapes (discs, squares or bands) that overlap, each in its own
 * ink; where two overlap the colour is the two multiplied, as two inks print (x01, x02, x12; all three: x012). The
 * mixed colours carry their recipe (`prepare`), so a colour edit mixes them again. The two inks (o0, o1; a third shape
 * takes o0 again) are mid-value colours chosen from the graphic's own a, ink and ground (`overprintInks`): an ink that is
 * near-black or paper-white does not overprint visibly (review R22 S1).
 */
import type { Rect } from '../geom';
import { contrast, mixHex, mulHex } from '../colour';
import { MODULE_RANGE, moduleOf, paintPrims, paramsOf, turn, type Constructed, type KeyMix, type Prim, type Shape } from './construct';

export const OP_SHAPES = ['discs', 'squares', 'bands'] as const;
/** The ink of each shape, in order. */
export const OP_INKS = ['o0', 'o1', 'o0'];
/**
 * The inks the overprint may print in, as recipes of the graphic's keys: the accent, ink, and each two of a, ink and the
 * ground mixed at four shares (tints of ink on the ground, the accent toward ink, and so on).
 */
export const OP_CANDIDATES: KeyMix[] = [
  { a: 'a', b: 'a', k: 0 }, { a: 'ink', b: 'ink', k: 0 },
  ...([['a', 'ink'], ['a', 'bg'], ['bg', 'ink']] as const).flatMap(([a, b]) => [0.3, 0.45, 0.6, 0.75].map((k) => ({ a, b, k }))),
];
/** The least score a pair with the accent itself needs to be chosen over a better pair without it. */
export const OP_MIN = 1.5;
/** How well a pair overprints on bg: the least contrast among the overlap and each ink, the two inks, and each on bg. */
export function overprintScore(i0: string, i1: string, bg: string): number {
  const x = mulHex(i0, i1);
  return Math.min(contrast(x, i0), contrast(x, i1), contrast(i0, i1), contrast(i0, bg), contrast(i1, bg));
}
/**
 * The two inks' recipes for these colours (review R22 S1): the accent and the candidate it overprints best with, where
 * that pair scores OP_MIN or more (on the ground, mostly the accent and a tint of ink); else, as on an accent or ink
 * plate where the accent is the palette's ink or ground, the best pair of all (the earlier pair on a tie). Pure.
 */
export function overprintInks(C: Record<string, string>): [KeyMix, KeyMix] {
  const hexOf = (m: KeyMix) => mixHex(C[m.a], C[m.b], m.k ?? 0);
  let best: [KeyMix, KeyMix] = [OP_CANDIDATES[0], OP_CANDIDATES[1]], score = -1, withA = best, scoreA = -1;
  if (!C.a || !C.ink || !C.bg) return best;
  for (let i = 0; i < OP_CANDIDATES.length; i++) for (let j = i + 1; j < OP_CANDIDATES.length; j++) {
    const s = overprintScore(hexOf(OP_CANDIDATES[i]), hexOf(OP_CANDIDATES[j]), C.bg);
    if (s > score + 1e-9) { score = s; best = [OP_CANDIDATES[i], OP_CANDIDATES[j]]; }
    if (i === 0 && s > scoreA + 1e-9) { scoreA = s; withA = [OP_CANDIDATES[i], OP_CANDIDATES[j]]; }
  }
  return scoreA >= OP_MIN ? withA : best;
}

export function overprintGeom(R: Rect, p: Record<string, number>, _r: () => number) {
  const n = Math.round(p.count), kind = OP_SHAPES[Math.round(p.shape)] ?? 'discs';
  const D = Math.min(R.w, R.h) * p.size, ang = Math.round(p.dir) * moduleOf(p.module), rad = (ang * Math.PI) / 180;
  const dx = Math.cos(rad), dy = Math.sin(rad), step = D * (1 - p.overlap), cx = R.x + R.w / 2, cy = R.y + R.h / 2;
  const L = Math.hypot(R.w, R.h);
  const shapes: Shape[] = Array.from({ length: n }, (_, i) => {
    const o = (i - (n - 1) / 2) * step, x = cx + dx * o, y = cy + dy * o, h = D / 2;
    if (kind === 'discs') return { t: 'disc', x, y, r: h };
    if (kind === 'squares') return { t: 'poly', pts: turn([x - h, y - h, x + h, y - h, x + h, y + h, x - h, y + h], ang, x, y) };
    // a band across the whole box, D deep, at right angles to the direction the shapes step in
    return { t: 'poly', pts: turn([x - h, y - L, x + h, y - L, x + h, y + L, x - h, y + L], ang, x, y) };
  });
  const prims: Prim[] = shapes.map((s, i) => ({ ...s, c: OP_INKS[i] } as Prim));
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) prims.push({ t: 'clip', shape: shapes[i], items: [{ ...shapes[j], c: `x${i}${j}` } as Prim] });
  if (n === 3) prims.push({ t: 'clip', shape: shapes[0], items: [{ t: 'clip', shape: shapes[1], items: [{ ...shapes[2], c: 'x012' } as Prim] }] });
  return { prims, shapes };
}

export const overprint: Constructed = {
  name: 'overprint',
  // what a Programme series may step (spec 8.1: a turn, a size, a weight, a count or a cut; review R25 S1)
  series: ['overlap', 'size'],
  params: {
    count: { min: 2, max: 3, def: 2, int: true },
    shape: { min: 0, max: 2, def: 0, int: true },    // discs, squares, bands
    overlap: { min: 0.05, max: 0.9, def: 0.4 },      // from a sliver to most of the shape
    size: { min: 0.3, max: 0.75, def: 0.6 },         // a shape, share of the box's short side
    module: { ...MODULE_RANGE, def: 4 },
    dir: { min: 0, max: 7, def: 1, int: true },      // the direction the shapes step in, in modules
  },
  geom: overprintGeom,
  shows: (p) => (Math.round(p.count) === 3 ? ['o0', 'o1', 'x01', 'x02', 'x12', 'x012'] : ['o0', 'o1', 'x01']),
  mixes: (p, C) => {
    const [o0, o1] = overprintInks(C);
    const out: Record<string, KeyMix> = { o0, o1, x01: { a: 'o0', b: 'o1', mul: true } };
    if (Math.round(p.count) === 3) Object.assign(out, { x02: { a: 'o0', b: 'o0', mul: true }, x12: { a: 'o1', b: 'o0', mul: true }, x012: { a: 'o0', b: 'o1', c: 'o0', mul: true } });
    return out;
  },
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, overprintGeom(g.box, paramsOf(g, overprint), r).prims, g.colours, T);
  },
};
