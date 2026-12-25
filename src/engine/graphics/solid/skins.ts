/** The paints of the bodies (spec 8.4, the second draw), from the palette's roles only. */
import { blend, channels, type Hit, type Paint, type RGB, type Skin } from './raster';
import { clamp, smooth } from './mesh';

export type Cols = Record<string, string>;
/** How a body looks: airbrushed chrome, stone under two coloured lamps, plain gloss, black glass with a lit edge. */
export const LOOKS = ['chrome', 'stone', 'gloss', 'glass'] as const;

const put = (o: RGB, c: RGB) => { o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; };
const LUT = 256;
/** Colours along a line as a table: stops [place, colour]. */
function ramp(stops: [number, RGB][]): Float32Array {
  const T = new Float32Array((LUT + 1) * 3);
  for (let i = 0; i <= LUT; i++) {
    const x = i / LUT; let j = 1;
    while (j < stops.length - 1 && stops[j][0] < x) j++;
    const [a, A] = stops[j - 1], [b, B] = stops[j], c = blend(A, B, clamp((x - a) / (b - a || 1), 0, 1));
    T.set(c, i * 3);
  }
  return T;
}
const from = (T: Float32Array, x: number, o: RGB) => { const i = Math.round(clamp(x, 0, 1) * LUT) * 3; o[0] = T[i]; o[1] = T[i + 1]; o[2] = T[i + 2]; };

/** The desert in the metal: dark ground, a hot band, a hard dark horizon, white light over it, the sky above. */
export function chrome(C: Cols, tint?: string): Paint {
  const w = channels(C.chrome), d = channels(C.dark), a = channels(C.a), b = channels(C.b), c = channels(C.c), t = tint ? channels(tint) : null;
  const T = ramp([[0, d], [0.12, blend(d, a, 0.55)], [0.3, a], [0.42, blend(a, c, 0.75)], [0.485, w], [0.5, d], [0.535, blend(d, b, 0.35)], [0.56, w], [0.64, blend(w, b, 0.35)], [0.8, b], [1, blend(b, d, 0.72)]]);
  return (h, o) => {
    const ry = 2 * h.nz * h.ny, rx = 2 * h.nz * h.nx;
    from(T, 0.5 + 0.5 * ry + 0.035 * Math.sin(rx * 5 + h.y * 2), o);
    // toward the outline the metal goes over into one hot edge, so no broken reflection frays it
    const e = 1 - Math.max(0, h.nz), rim = Math.min(1, e * e * 1.25);
    o[0] += (a[0] - o[0]) * rim; o[1] += (a[1] - o[1]) * rim; o[2] += (a[2] - o[2]) * rim;
    if (t) { o[0] = o[0] * 0.45 + t[0] * 0.55 * (o[0] / 255 + 0.25); o[1] = o[1] * 0.45 + t[1] * 0.55 * (o[1] / 255 + 0.25); o[2] = o[2] * 0.45 + t[2] * 0.55 * (o[2] / 255 + 0.25); }
    spark(h, w, o, 60);
    // the horizon in the metal is a hard line
    return Math.abs(ry - 0.035) < 0.13 && h.nz > 0.1;
  };
}
/** A highlight where the lamp (over the left shoulder) stands in the surface. */
function spark(h: Hit, w: RGB, o: RGB, p: number, k = 1) {
  const s = h.nx * -0.42 + h.ny * 0.55 + h.nz * 0.722;
  if (s <= 0.8) return;
  const g = Math.pow(s, p) * k;
  o[0] += (w[0] - o[0]) * g; o[1] += (w[1] - o[1]) * g; o[2] += (w[2] - o[2]) * g;
}
/** White stone, lit hot from one side and cold from the other, dark between. */
export function stone(C: Cols, veins = true): Paint {
  const w = channels(C.chrome), d = channels(C.dark), a = channels(C.a), b = channels(C.b);
  return (h, o) => {
    const l = Math.max(0, h.nx * -0.8 + h.ny * 0.25 + h.nz * 0.5), r = Math.max(0, h.nx * 0.88 + h.ny * 0.05 + h.nz * 0.3), top = Math.max(0, h.ny * 0.75 + h.nz * 0.55 - h.nx * 0.15);
    const vein = veins && Math.abs(Math.sin(h.q0 * 5.1 + h.q1 * 3.3 + 1.7 * Math.sin(h.q1 * 4.3 + h.q2 * 3.1))) < 0.045 ? 0.86 : 1, k = 0.16;
    for (let i = 0; i < 3; i++) o[i] = (d[i] * k + a[i] * Math.pow(l, 1.5) * 0.95 + b[i] * Math.pow(r, 1.3) * 0.95 + w[i] * top * top * 0.62) * vein;
  };
}
/** Plain plastic of one colour, with a hard shine. */
export function gloss(C: Cols, colour: string): Paint {
  const w = channels(C.chrome), d = channels(C.dark), c = channels(colour), b = channels(C.b);
  return (h, o) => {
    const l = clamp(h.nx * -0.35 + h.ny * 0.6 + h.nz * 0.55, 0, 1), e = Math.pow(1 - Math.max(0, h.nz), 3);
    for (let i = 0; i < 3; i++) o[i] = d[i] * (1 - l) * 0.6 + c[i] * (0.3 + 0.75 * l) + b[i] * e * 0.7 * (h.nx > 0 ? 1 : 0.2);
    spark(h, w, o, 34, 0.95);
  };
}
/** Black glass, its edge lit: one colour from the left, one from the right. */
export function glass(C: Cols): Paint {
  const w = channels(C.chrome), d = channels(C.dark), a = channels(C.a), b = channels(C.b);
  return (h, o) => {
    const e = 1 - Math.max(0, h.nz), r = Math.pow(e, 2.1), k = smooth(-0.5, 0.5, h.nx + h.ny * 0.3), hot = Math.pow(e, 7), f = Math.pow(Math.max(0, h.ny), 3) * 0.25;
    // two long lamps lie in the glass, one of each colour, so the black has a form
    const l1 = smooth(0.13, 0, Math.abs(h.ny - 0.5 + 0.12 * h.nx)) * 0.8, l2 = smooth(0.1, 0, Math.abs(h.ny + 0.42 - 0.1 * h.nx)) * 0.6;
    for (let i = 0; i < 3; i++) { const c = a[i] + (b[i] - a[i]) * k; o[i] = d[i] * 0.55 + c * (r * 1.15 + f) + w[i] * hot * 0.6 + (b[i] * l1 + a[i] * l2) * (1 - e); }
    spark(h, w, o, 90);
  };
}
/** One flat colour, a light of its own. */
export const lit = (hex: string): Paint => { const c = channels(hex); return (_h, o) => put(o, c); };
export const paintOf = (look: number, C: Cols, colour = C.a, veins = true): Paint => [chrome(C), stone(C, veins), gloss(C, colour), glass(C)][look] ?? chrome(C);
/** A paint with something laid over it: `f` returns true where it is sharp; `fine`: a pattern all over. */
export const over = (p: Paint, f: (h: Hit, o: RGB) => boolean, fine = false): Skin => ({ paint: (h, o) => { const a = p(h, o); return f(h, o) || !!a; }, fine });
