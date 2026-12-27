/**
 * The two edges of a photo that lies in the water (spec 8.9, RS-18): neither is a cut. The photo is whole in its middle; at each
 * end it goes over into rows of flat strokes, close together at the photo and loose further out, as a reflection does. Between
 * them strokes are left out of the photo, so the water that is under it, in the design's colours, comes back in; in some of them
 * the water has the sun's light (`water`, graphics/neon.ts, draws it). Lenses, each flat: no blur, no fade. Everything here comes
 * from the band, a seed and the sun's place, so the photo, the water, the share that shows and the tests read one shape.
 */
import type { Rect } from './geom';
import type { Ctx } from './graphics/types';
import { rng } from './rng';

/** A flat stroke: its centre, half its length, half its height in the middle. */
export interface Stroke { x: number; y: number; w: number; h: number; }
export interface Swell {
  /** Whole photo, from side to side. */
  core: Rect;
  /** What the photo has beyond the core; the strokes of water left out of it; those with the sun's light in them, left out too. */
  photo: Stroke[]; water: Stroke[]; sun: Stroke[];
  /** Between these two the photo has no stroke in it (y). */
  calm: [number, number];
}
/** The band in the field, shares of the field's height: over the places of `FIELD_BANDS`, one for one, larger by what the strokes take. */
export const SWELL_BANDS = [[0.1, 0.93], [0.22, 0.997], [0.4, 0.997], [0.02, 0.6]] as const;
/**
 * How much higher its two edges may stand, above and below, so that an edge is not lost under a bar of text: each place is tried
 * with each of these, and the one that shows most is taken (`photoPick`).
 */
export const SWELL_MOVES = [[0, 0], [0, 0.045], [0, 0.09], [0.09, 0], [0.09, 0.045], [0.09, 0.09], [0.083, 0.13]] as const;
/** The band of place `j`, move `l`, shares of the field's height. */
export const swellBand = (j: number, l: number): [number, number] => [Math.max(0.01, SWELL_BANDS[j][0] - SWELL_MOVES[l][0]), SWELL_BANDS[j][1] - SWELL_MOVES[l][1]];
/** The height of an edge, a share of the band's height, above and below: the far water is finer than the near. */
const EDGE = [0.11, 0.12] as const;
/** One row of strokes for each of these shares of the page's width in an edge, so a tall band has more strokes and not thicker ones. */
const PITCH = [0.013, 0.018] as const;

/** The last shapes made: one design asks for the same one many times. */
const made = new Map<string, Swell>(), KEEP = 8;
/** The shape of a band; `vx`: where the sun's light lies on the water, a share of the width. */
export function swell(b: Rect, seed: number, vx: number): Swell {
  const key = [b.x, b.y, b.w, b.h, seed, vx].join(), kept = made.get(key);
  if (kept) return kept;
  const r = rng(seed), photo: Stroke[] = [], water: Stroke[] = [], sun: Stroke[] = [], cx = b.x + b.w * vx, line = [0, 0], calm = [0, 0];
  /** A row of strokes across the page that covers `share` of it; over 1 they overlap, so nothing lies open between them. */
  const row = (to: Stroke[], y: number, h: number, share: number, long: number) => {
    for (let x = b.x - b.w * 0.2 * r(); x < b.x + b.w;) {
      const w = b.w * long * (0.5 + r()), step = (2 * w) / share;
      to.push({ x: x + step / 2, y: y + (r() - 0.5) * h * (share > 1 ? 1.1 : 0.7), w, h: h * (0.75 + 0.5 * r()) });
      x += step * (0.85 + 0.35 * r());
    }
  };
  for (const e of [0, 1]) {
    const out = e ? 1 : -1, z = b.h * EDGE[e], rows = Math.max(4, Math.round(z / (b.w * PITCH[e]))), back = Math.max(2, Math.round(rows * 0.6)), pitch = z / rows, y0 = (e ? b.y + b.h : b.y) - out * z;
    line[e] = y0; calm[e] = y0 - out * pitch * (back + 0.8);
    // the first row lies on the end of the core, its strokes over one another, so little of that line is ever bare; then outwards, fewer and shorter
    for (let k = 0; k < rows; k++) { const t = k / rows; row(photo, y0 + out * pitch * (k + (k ? 0.1 : 0)), pitch * (k ? 0.6 - 0.25 * t : 0.85), k ? 0.95 - 0.8 * t : 1.6, k ? 0.1 - 0.05 * t : 0.075); }
    for (let k = 0; k < back; k++) { const t = k / back; row(water, y0 - out * pitch * (k + 0.4), pitch * (0.36 - 0.12 * t), 0.33 - 0.22 * t, 0.13 - 0.06 * t); }
    // the light on the water
    for (let k = 0; k < 3; k++) sun.push({ x: cx + (r() - 0.5) * b.w * 0.16, y: y0 + out * pitch * (k * 1.4 - 1.6), w: b.w * (0.07 + 0.09 * r()), h: pitch * 0.22 });
  }
  const s: Swell = { core: { x: b.x, y: line[0], w: b.w, h: line[1] - line[0] }, photo, water, sun, calm: [calm[0], calm[1]] };
  made.set(key, s);
  if (made.size > KEEP) made.delete(made.keys().next().value!);
  return s;
}

const inStroke = (s: Stroke, x: number, y: number) => { const u = (x - s.x) / s.w; return Math.abs(u) < 1 && Math.abs(y - s.y) < s.h * (1 - u * u); };
/** The shape of a photo item with `cut: 'swell'`. */
export const swellOf = (g: { box: Rect; seed: number; params: Record<string, unknown> }): Swell => swell(g.box, g.seed, Number(g.params.vx));
/** Whether the photo has this point of the band. */
export const swellAt = (s: Swell, x: number, y: number): boolean =>
  ((y >= s.core.y && y <= s.core.y + s.core.h) || s.photo.some((p) => inStroke(p, x, y))) && ![...s.water, ...s.sun].some((p) => inStroke(p, x, y));

/** One stroke as a path, the same way round as `rect`, so strokes and core join. The curve's middle is half as high as its control point. */
export function stroke(c: Ctx, s: Stroke) { c.moveTo(s.x - s.w, s.y); c.quadraticCurveTo(s.x, s.y - 2 * s.h, s.x + s.w, s.y); c.quadraticCurveTo(s.x, s.y + 2 * s.h, s.x - s.w, s.y); c.closePath(); }
/** Clip to the photo's shape: the core with its strokes, less those of the water (of one list, none crosses another). */
export function clipSwell(c: Ctx, g: Parameters<typeof swellOf>[0]): void {
  const s = swellOf(g), b = g.box;
  c.beginPath(); c.rect(b.x, b.y, b.w, b.h); c.clip();
  c.beginPath(); c.rect(s.core.x, s.core.y, s.core.w, s.core.h); for (const p of s.photo) stroke(c, p); c.clip();
  for (const l of [s.water, s.sun]) { c.beginPath(); c.rect(b.x, b.y, b.w, b.h); for (const p of l) stroke(c, p); c.clip('evenodd'); }
}
