/** Sizes and geometry Brutalist's Raw and Neo layout and type parts both read (spec 8.3, R27). Pure; reads neither part. */
import type { Rect } from '../../geom';

/** Raw's sizes at canvas width W (spec 8.3): text size, mono, the rule, the cell's inside (0.4 em), a table row. */
export function rawMetrics(W: number, border: number) {
  const ts = Math.round(W * 0.024), pad = Math.round(ts * 0.4), rw = Math.max(3, Math.round(W * 0.005));
  return { ts, pad, rw, rh: Math.round(ts * 1.25 + 2 * pad + border), capH: Math.round(ts * 1.5) };
}
/** Neo's sizes at canvas width W: the mono of tags and labels, the subtitle's size, a card's inside, a table row, a window's bar. */
export function neoMetrics(W: number) {
  return { ms: Math.round(W * 0.024), sts: Math.round(W * 0.034), pad: Math.round(W * 0.026), rh: Math.round(W * 0.056), bar: Math.round(W * 0.05) };
}

/** Lines the words take at px in width w, by characters at `em` of the size each (an estimate that never reads a face). */
export function estLines(s: string, px: number, w: number, em = 0.62): number {
  const per = Math.max(1, Math.floor(w / (px * em)));
  let lines = 0;
  for (const para of s.split('\n')) {
    let n = 0, ln = 1;
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const L = word.length;
      if (L > per) { if (n) ln++; ln += Math.ceil(L / per) - 1; n = L % per || per; continue; }
      if (n && n + 1 + L > per) { ln++; n = L; } else n += (n ? 1 : 0) + L;
    }
    lines += ln;
  }
  return Math.max(1, lines);
}
/** A card's own rect inside a footprint that holds it, its outline (o/2 round it) and its shadow (s down, to one side). */
export function cardIn(F: Rect, o: number, dx: number, dy: number): Rect {
  return { x: F.x + o / 2 + (dx < 0 ? -dx : 0), y: F.y + o / 2, w: F.w - o - Math.abs(dx), h: F.h - o - dy };
}

