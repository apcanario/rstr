/**
 * The centred family (spec 8.16, R36): what a style needs to stand on the axis of its page, the upright line at half its width.
 * A setter that centres the ink of every line on the axis and balances the lines; boxes on the axis and pairs that are each
 * other's reflection. The painter draws the left half of a graphic with `mirror` and reflects it (paint.ts). Nothing here
 * knows Art Deco: a later style or a Mix pair can use it.
 */
import type { Rect } from '../../geom';
import type { Measure } from '../../measure';
import { joinWords, wholeOf } from '../../japanese';
import type { FontRef } from '../../scene';
import { linesOn } from './constructivist';
import { upper } from './text';

/** A box of w by h on the axis cx, its head at y. */
export const onAxis = (cx: number, y: number, w: number, h: number): Rect => ({ x: cx - w / 2, y, w, h });
/** The reflection of a box about the axis cx. */
export const reflected = (r: Rect, cx: number): Rect => ({ ...r, x: 2 * cx - r.x - r.w });
export const isOnAxis = (r: Rect, cx: number, tol = 0.5): boolean => Math.abs(r.x + r.w / 2 - cx) <= tol;
export const isPair = (a: Rect, b: Rect, cx: number, tol = 0.5): boolean => { const q = reflected(a, cx); return (['x', 'y', 'w', 'h'] as const).every((k) => Math.abs(q[k] - b[k]) <= tol); };

/** The tracking of a title in this family, in ems. */
export const TRACK = { min: 0.06, max: 0.3 };
export type TitleShape = 'centred' | 'measure';
/** What a setter must know of a line at 1 px: its ink's width, how far it goes above and below the line, and its letters. */
export interface LineInk { w: number; up: number; down: number; n: number; }
export type InkOf = (s: string) => LineInk;
const inks = new WeakMap<Measure, Map<string, LineInk>>();
/** A line's ink in ems, read once for a design at 1000 px (a browser gives the ink's box in whole pixels). */
export function inkOf(m: Measure, font: FontRef): InkOf {
  const by = inks.get(m) ?? new Map<string, LineInk>();
  inks.set(m, by);
  return (s) => {
    const key = `${font.family}|${font.weight}|${font.jp?.weight ?? ''}|${s}`;
    let k = by.get(key);
    if (!k) { const q = m(s, font, 1000); if (by.size > 2000) by.clear(); by.set(key, k = { w: (q.left + q.right) / 1000, up: q.ascent / 1000, down: Math.max(0, q.descent) / 1000, n: [...s].length }); }
    return k;
  };
}

/** Ways to break a title, each a line more than the last; a break that was typed stays. */
export function breaksOf(title: string, most: number): string[][] {
  const paras = title.split('\n').map((p) => wholeOf(upper(p.replace(/\s+/g, ' ').trim()))).filter((u) => u.length), out: string[][] = [];
  if (!paras.length) return out;
  const n = paras.map(() => 1), long = (s: string) => [...s].length;
  for (;;) {
    const set = paras.map((u, i) => linesOn(u, n[i]) ?? [joinWords(u)]);
    if (set.reduce((a, l) => a + l.length, 0) > Math.max(most, paras.length)) break;
    out.push(set.flat());
    // the paragraph with the longest line gives one line more, where it has a word for it
    const can = paras.map((u, i) => (n[i] < u.length ? Math.max(...set[i].map(long)) : -1)), i = can.indexOf(Math.max(...can));
    if (can[i] < 0) break;
    n[i]++;
  }
  return out;
}

export interface CentredLine { s: string; ink: LineInk; track: number; }
export interface CentredBlock { lines: CentredLine[]; size: number; w: number; h: number; }
/** The space between two lines, a share of the line's capitals. */
export const LINE_GAP = 0.3;
export const widthAt = (k: LineInk, track: number) => k.w + track * Math.max(0, k.n - 1);
/**
 * The title as large as a room holds it: every way to break it, and of these the one that covers the most of the room. `track`:
 * the tracking of every line (`centred`), or of the widest one, the others tracked out to its width where that needs 0.30 em
 * or less (`measure`). A way whose shortest line is under 0.45 of the longest is taken only where no other is.
 */
export function setCentred(title: string, w: number, h: number, ink: InkOf, o: { track: number; shape: TitleShape; cap: number; min: number; most?: number }): CentredBlock | null {
  let best: CentredBlock | null = null, top = 0;
  for (const lines of breaksOf(title, o.most ?? 4)) {
    const ks = lines.map(ink), wide = ks.map((k) => widthAt(k, o.track)), W1 = Math.max(...wide), gap = LINE_GAP * Math.max(...ks.map((k) => k.up));
    const H1 = ks.reduce((a, k, i) => a + k.up + k.down + (i ? gap : 0), 0), size = Math.floor(Math.min(o.cap, (w - 1) / W1, (h - 1) / H1) * 10) / 10;
    if (size < o.min) continue;
    const cover = ks.reduce((a, k) => a + k.w * k.up, 0) * size * size * (Math.min(...wide) < 0.45 * W1 ? 0.55 : 1);
    if (cover <= top * 1.0001) continue;
    top = cover;
    best = { size, w: W1 * size, h: H1 * size, lines: ks.map((k, i) => ({ s: lines[i], ink: k, track: o.shape === 'measure' ? Math.min(TRACK.max, Math.max(o.track, k.n > 1 ? (W1 - k.w) / (k.n - 1) : TRACK.max)) : o.track })) };
  }
  return best;
}
/** Where a line starts so that the middle of its ink lies on the axis. */
export const startOf = (m: Measure, s: string, font: FontRef, px: number, track: number, cx: number): number => { const q = m(s, font, px, track); return cx - (q.right - q.left) / 2; };
