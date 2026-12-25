/** A dolphin (spec 8.4, the second draw): side and top profiles of the animal, fins cut from their outlines, bent into a leap. */
import { clamp, curve, plate, poly, skin, smin, smooth, type Mesh } from './mesh';
import { over, paintOf, type Cols } from './skins';
import { blend, channels, type Skin } from './raster';

// along the body: 1 the tip of the beak, -1 the root of the flukes; heights of the back and of the belly, half the width
const BACK = curve([[-1.06, 0.018], [-0.85, 0.045], [-0.6, 0.098], [-0.35, 0.165], [-0.1, 0.218], [0.15, 0.238], [0.4, 0.222], [0.55, 0.19], [0.64, 0.155], [0.7, 0.108], [0.735, 0.05], [0.76, 0.012], [0.82, -0.008], [0.92, -0.022], [1, -0.036]]);
const BELLY = curve([[-1.06, 0.018], [-0.85, 0.045], [-0.6, 0.095], [-0.35, 0.16], [-0.1, 0.215], [0.15, 0.238], [0.4, 0.22], [0.55, 0.186], [0.66, 0.148], [0.74, 0.118], [0.84, 0.1], [0.94, 0.086], [1, 0.07]]);
const WIDE = curve([[-1.06, 0.014], [-0.85, 0.026], [-0.6, 0.06], [-0.35, 0.125], [-0.1, 0.19], [0.15, 0.222], [0.4, 0.21], [0.55, 0.175], [0.66, 0.128], [0.74, 0.07], [0.84, 0.046], [0.94, 0.036], [1, 0.024]]);
const DORSAL = poly([[0.16, 0.14], [0.08, 0.27], [-0.02, 0.375], [-0.13, 0.445], [-0.235, 0.47], [-0.215, 0.41], [-0.195, 0.33], [-0.2, 0.25], [-0.23, 0.14]]);
const FLIPPER = poly([[0.11, 0.05], [0.09, -0.08], [0.03, -0.2], [-0.07, -0.31], [-0.17, -0.375], [-0.16, -0.29], [-0.125, -0.18], [-0.1, -0.06], [-0.09, 0.05]]);
const FLUKE = poly([[-0.9, 0.02], [-0.97, 0.13], [-1.07, 0.25], [-1.2, 0.36], [-1.31, 0.42], [-1.28, 0.3], [-1.22, 0.17], [-1.165, 0.07], [-1.13, 0], [-1.165, -0.07], [-1.22, -0.17], [-1.28, -0.3], [-1.31, -0.42], [-1.2, -0.36], [-1.07, -0.25], [-0.97, -0.13], [-0.9, -0.02]]);

/** The beak ends here, as a share of the profiles' own length past the brow. */
const BEAK = 1.32, TIP = 0.74 + 0.26 / BEAK;
/** Its flukes turn toward the viewer of its right flank (+z), so both show; `mirrored` for the other. */
export function dolphin(bend: number): Mesh {
  const R = 1 / (0.35 + 0.28 * bend);
  const straight = (x: number, y: number, z: number): [number, number, number] => { const a = Math.atan2(x, y + R); return [a * R, Math.hypot(x, y + R) - R, z]; };
  const f = (X: number, Y: number, Z: number) => {
    const a = Math.atan2(X, Y + R), x = a * R, y = Math.hypot(X, Y + R) - R, z = Math.abs(Z), u = clamp(x > 0.74 ? 0.74 + (x - 0.74) * BEAK : x, -1.06, 1), stout = 1 + 0.28 * smooth(0.72, 0.86, u);
    const t = BACK(u), b = BELLY(u), cy = (t - b) / 2, ry = ((t + b) / 2) * stout, rz = WIDE(u) * stout, k = Math.hypot((y - cy) / ry, z / rz), end = x > TIP ? x - TIP : x < -1.06 ? x + 1.06 : 0;
    let d = (k - 1) * Math.min(ry, rz) * (k > 1 ? 1.2 : 1); if (k > 1) d = Math.min(d, Math.hypot(y - cy, z) - Math.min(ry, rz));
    if (end) d = Math.hypot(Math.max(d, 0), end) - 0.006;
    // a fin is read only where it can reach
    if (y > 0.1 && z < 0.16) d = smin(d, plate(DORSAL(x, y), z, 0.02 * smooth(0.5, 0.2, y) + 0.011), 0.075);
    // the flippers: out from the side, down and back
    if (x > 0 && x < 0.62 && y < 0.06) {
    const s = 0.72, c = 0.694, fy = y + 0.13, fz = z - 0.15, w = fy * c - fz * s, n = fy * s + fz * c;
    d = smin(d, plate(FLIPPER(x - 0.36, w), n, 0.02), 0.07);
    }
    if (x > -0.72) return d;
    const tw = 0.68 * smooth(-0.75, -1.02, x), ct = Math.cos(tw), st = Math.sin(tw), ft = Z * ct - y * st, fn = Z * st + y * ct;
    d = smin(d, plate(FLUKE(x, ft), fn, 0.02), 0.05);
    return d;
  };
  return skin(f, [-1.34, -0.95, -0.52], [1.12, 0.6, 0.5], 132, straight);
}
/** The paint: a darker cape and a pale belly where the look has a colour, the eye, the line of the mouth. */
export function dolphinSkin(look: number, C: Cols): Skin[] {
  const base = paintOf(look, C, C.a), belly = channels(C.chrome), dark = channels(C.dark), glow = channels(C.c), cold = channels(C.b), hot = channels(C.a);
  return [over(base, (h, o) => {
    const x = h.q0, y = h.q1, z = Math.abs(h.q2);
    // thin fins hold no reflection: one clean light from their root to their edge
    if (look === 0) {
      const f = Math.max(smooth(-0.01, 0.13, y - BACK(x)) * 0.92, smooth(-0.8, -1.05, x), z > WIDE(x) * 0.96 + 0.014 && y < 0 ? 1 : 0);
      if (f > 0) { const l = 0.55 + 0.45 * Math.abs(h.ny * 0.6 + h.nz * 0.5 - h.nx * 0.3), r = Math.pow(1 - Math.abs(h.nz), 3); for (let i = 0; i < 3; i++) o[i] += ((cold[i] * 0.72 + belly[i] * 0.28) * l * (1 - r) + hot[i] * r - o[i]) * f; }
    }
    // the pale belly runs up behind the eye and along the flank
    const line = -0.055 - 0.05 * Math.sin((x + 0.2) * 4.2) + (x > 0.62 ? 0.02 : 0), k = smooth(line + 0.035, line - 0.035, y) * (z > WIDE(x) * 0.94 + 0.012 || y < -BELLY(x) - 0.012 ? 0 : 1) * smooth(-0.95, -0.7, x);
    if (k > 0 && look !== 3) { const b = blend(o, belly, look === 0 ? 0.34 : 0.62); for (let i = 0; i < 3; i++) o[i] += (b[i] - o[i]) * k; }
    const ex = (x - 0.625) / 0.026, ey = (y + 0.028) / 0.021, e = ex * ex + ey * ey;
    if (z > 0.05 && e < 1.9) { const c = e < 1 ? ((ex + 0.35) ** 2 + (ey - 0.4) ** 2 < 0.1 ? belly : dark) : look === 3 ? glow : blend(dark, o, 0.35); o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; return true; }
    if (x > 0.655) {
      const my = -0.062 + 0.028 * smooth(0.8, 0.655, x), w = 0.0065 + 0.003 * smooth(0.95, 0.7, x);
      if (Math.abs(y - my) < w) { const c = look === 3 ? cold : dark; o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; return true; }
    }
    return Math.abs(e - 1.4) < 1.4 && z > 0.05;
  })];
}
