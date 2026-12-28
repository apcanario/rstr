/** Torn and cut edges (spec 8.17, R37), shared by the forms of Punk / Zine and its `cutouts`: flat polygons, no shading. Pure. */
import type { Rng } from '../rng';

/** The points of a torn line from a to b, both ends included: a slow wander with small teeth on it, at most `depth` off the line. */
export function tornLine(r: Rng, x0: number, y0: number, x1: number, y1: number, depth: number, step: number): number[] {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1, n = Math.max(2, Math.round(L / step)), nx = -(y1 - y0) / L, ny = (x1 - x0) / L, out: number[] = [];
  const slow = Array.from({ length: Math.ceil(n / 7) + 2 }, () => r() * 2 - 1);
  for (let i = 0; i <= n; i++) {
    const k = i / 7, a = Math.floor(k), t = k - a, u = r(), wander = slow[a] * (1 - t) + slow[a + 1] * t, d = i === 0 || i === n ? 0 : (0.68 * wander + 0.32 * (2 * u - 1)) * depth;
    out.push(x0 + ((x1 - x0) * i) / n + nx * d, y0 + ((y1 - y0) * i) / n + ny * d);
  }
  return out;
}
/** A piece of paper in shares of its box, clockwise from the upper left: four corners out of square by at most `skew`, the sides that are named torn. */
export function piecePoly(r: Rng, skew: number, torn: { left?: number; right?: number; foot?: number } = {}, aspect = 1): number[] {
  const j = () => r() * skew, p = [[j(), j()], [1 - j(), j()], [1 - j(), 1 - j()], [j(), 1 - j()]];
  const side = (a: number[], b: number[], d: number | undefined, long: number) => {
    if (!d) return a;
    // torn inward only, so the piece never leaves its box
    const q = tornLine(r, a[0], a[1], b[0], b[1], d, Math.max(0.012, 0.03 / long)), out: number[] = [];
    for (let i = 0; i < q.length - 2; i += 2) out.push(Math.max(0, Math.min(1, q[i])), Math.max(0, Math.min(1, q[i + 1])));
    return out;
  };
  return [...p[0], ...side(p[1], p[2], torn.right, 1), ...side(p[2], p[3], torn.foot, aspect), ...side(p[3], p[0], torn.left, 1)];
}
