/** A stone head on its shoulders (spec 8.4, the second draw): nobody's portrait, made from ellipsoids; whole, or cut across and slid apart. */
import { clamp, cone, ell, skin, smax, smin, smooth, mesh, add, type Mesh } from './mesh';
import { paintOf, type Cols } from './skins';
import { channels, type Skin } from './raster';

/** Curls: bumps on a lattice wound round the head. */
function curls(x: number, y: number, z: number, size: number): number {
  const a = Math.atan2(x, -z) , b = Math.asin(clamp((y - 0.36) / (Math.hypot(x, y - 0.36, z) || 1), -1, 1)), v = b / size, row = Math.floor(v), n = Math.max(3, Math.round((2 * Math.PI * Math.cos((row + 0.5) * size)) / size)), u = ((a / (2 * Math.PI)) + 0.5) * n + (row & 1 ? 0.5 : 0);
  const du = u - Math.floor(u) - 0.5, dv = v - row - 0.5, r = Math.hypot(du, dv);
  return 0.5 + 0.5 * Math.cos(Math.min(r, 0.72) * 4.36) - 0.35 * smooth(0.2, 0.05, r);
}
export function head(kind: number): Mesh {
  const long = kind % 2 === 1;
  const f = (X: number, y: number, z: number) => {
    const x = Math.abs(X);
    let d = ell(x, y - 0.40, z + 0.03, 0.262, 0.30, 0.318);                                    // skull
    d = smin(d, ell(x, y - 0.23, z - 0.075, 0.2, 0.27, 0.215), 0.09);                            // face
    d = smin(d, ell(x, y - 0.035, z - 0.185, 0.075, 0.062, 0.07), 0.08);                         // chin
    d = smin(d, cone(x, y, z, [0.165, 0.12, 0.0], [0.04, 0.02, 0.17], 0.055, 0.05), 0.06);       // jaw
    if (z > 0.06 && y > -0.02 && y < 0.5) {
    d = smin(d, ell(x - 0.125, y - 0.225, z - 0.17, 0.062, 0.05, 0.05), 0.07);                   // cheek
    d = smin(d, cone(x, y, z, [0.0, 0.375, 0.272], [0.13, 0.362, 0.225], 0.027, 0.022), 0.05);   // brow
    d = smax(d, -ell(x - 0.092, y - 0.312, z - 0.302, 0.066, 0.04, 0.062), 0.035);               // socket
    d = smin(d, ell(x - 0.09, y - 0.306, z - 0.222, 0.047, 0.032, 0.041), 0.008);                // eye
    d = smin(d, cone(x, y, z, [0.045, 0.334, 0.265], [0.135, 0.322, 0.225], 0.011, 0.008), 0.014); // lid
    let nose = cone(x, y, z, [0, 0.36, 0.268], [0, 0.205, 0.345], 0.026, 0.034);
    nose = smin(nose, ell(x - 0.029, y - 0.192, z - 0.312, 0.024, 0.021, 0.028), 0.022);
    d = smin(d, nose, 0.03);
    d = smin(d, ell(x, y - 0.128, z - 0.268, 0.062, 0.017, 0.032), 0.012);                       // lips
    d = smin(d, ell(x, y - 0.097, z - 0.262, 0.05, 0.018, 0.032), 0.012);
    d = smax(d, -ell(x, y - 0.1135, z - 0.302, 0.075, 0.0045, 0.03), 0.01);
    }
    if (x > 0.14 && y < 0.45 && y > 0.05) {
    const ear = smax(ell(x - 0.245, y - 0.235, z + 0.02, 0.026, 0.062, 0.042), -ell(x - 0.275, y - 0.242, z + 0.008, 0.02, 0.036, 0.024), 0.015);
    d = smin(d, ear, 0.015);
    }
    // hair: a cap down to the brow, curled
    if (y > -0.25) {
    let cap = ell(x, y - 0.435, z + 0.055, 0.292, 0.305, 0.335);
    const line = y - 0.47 + (0.2 - z) * (long ? 0.8 : 0.95);
    cap = smax(cap, -line * 0.6, 0.02);
    // the hair of the second covers the ears
    if (long) cap = smin(cap, ell(x - 0.215, y - 0.3, z + 0.09, 0.062, 0.135, 0.13), 0.06);
    // the one with short curls; the other with waves combed back into a knot, and a band
    if (long) cap = smin(cap, ell(x, y - 0.43, z + 0.41, 0.115, 0.115, 0.1), 0.05); else cap = smin(cap, ell(x, y - 0.3, z + 0.29, 0.13, 0.11, 0.1), 0.06);
    if (cap < 0.08) {
      if (!long) cap -= 0.034 * curls(X, y, z, 0.215);
      else { const w = Math.atan2(y - 0.4, z + 0.1), u = Math.abs(X) * 15 + 1.2 * Math.sin(w * 5); cap -= 0.02 * (0.5 + 0.5 * Math.sin(u * 1.6)) + 0.026 * smooth(0.12, 0.06, Math.abs(w - 1.25)); }
    }
    d = smin(d, cap, 0.012);
    }
    // neck, shoulders, chest, cut off below
    d = smin(d, cone(x, y, z, [0, 0.14, -0.05], [0, -0.26, -0.075], 0.135, 0.155), 0.06);
    if (y < 0.16) {
    d = smin(d, cone(x, y, z, [0.02, 0.02, 0.06], [0.1, 0.1, -0.02], 0.02, 0.02), 0.05);
    let sh = smin(cone(x, y, z, [0, -0.32, -0.1], [0.36, -0.42, -0.1], 0.16, 0.15), ell(x, y + 0.5, z - 0.02, 0.34, 0.24, 0.2), 0.1);
    sh = smin(sh, ell(x - 0.15, y + 0.47, z - 0.13, 0.15, 0.13, 0.09), 0.06);
    d = smin(d, sh, 0.1);
    d = smin(d, cone(x, y, z, [0.03, -0.265, 0.07], [0.3, -0.255, -0.02], 0.022, 0.016), 0.04);    // collar bones
    }
    return Math.max(d, -(y + 0.72 - 0.62 * x * x), x - 0.47);
  };
  return skin(f, [-0.52, -0.76, -0.56], [0.52, 0.84, 0.46], 112);
}
/** The head cut in slices that slid apart: `gap` how far, by a fixed turn for each. */
export function sliced(M: Mesh, gap: number): Mesh {
  if (gap <= 0) return M;
  const cuts = [-9, -0.02, 0.165, 0.265, 0.42, 9], off = [0, 0.16, -0.2, 0.13, -0.07], out = mesh();
  for (let c = 0; c < 5; c++) {
    const P = mesh(), map = new Map<number, number>(), lo = cuts[c], hi = cuts[c + 1];
    // each corner is pulled to the cut, so the slices end level
    const corner = (i: number) => { let n = map.get(i); if (n === undefined) { n = P.pos.length / 3; map.set(i, n); P.pos.push(M.pos[3 * i], clamp(M.pos[3 * i + 1], lo, hi), M.pos[3 * i + 2]); P.nor.push(M.nor[3 * i], M.nor[3 * i + 1], M.nor[3 * i + 2]); P.q.push(M.q[3 * i], M.q[3 * i + 1], M.q[3 * i + 2]); } return n; };
    for (let t = 0; t < M.mat.length; t++) {
      const [a, b, d] = [M.idx[3 * t], M.idx[3 * t + 1], M.idx[3 * t + 2]], ys = [a, b, d].map((i) => M.pos[3 * i + 1]);
      if (Math.max(...ys) < lo || Math.min(...ys) > hi) continue;
      P.idx.push(corner(a), corner(b), corner(d)); P.mat.push(M.mat[t]);
    }
    // the cut faces are what the inside shows: a lit plane, from the slice's own outline
    add(out, P, { at: [off[c] * gap, c * 0.03 * gap, 0] });
  }
  return out;
}
export function bustSkin(look: number, C: Cols): Skin[] {
  const p = paintOf(look, C, C.a, false), hot = channels(C.c);
  // the hollow behind a cut shows its inner side: a light of its own
  return [{ paint: (h, o) => { if (h.back) { o[0] = hot[0]; o[1] = hot[1]; o[2] = hot[2]; } else return p(h, o); }, both: true }];
}
