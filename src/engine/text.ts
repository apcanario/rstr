/** Fitting text to boxes, measured by ink (spec 4). */
import type { Measure, Metrics } from './measure';
import type { FontRef } from './scene';
import { bare, GLUE, hasJp, isJpChar, joinWords, shortLines, softBreak, wholeOf, wordsOf } from './japanese';

/** How many characters back `wrap` looks for a softer break inside a run of Japanese (review R32 M1). */
export const SOFT_BACK = 3;

export function wrap(m: Measure, text: string, font: FontRef, px: number, tracking: number, maxW: number): string[] {
  const out: string[] = [];
  for (const para of String(text).split('\n')) {
    // the units a line may break between (spec 8.11: inside Japanese, between characters, by its rule)
    let line: string[] = [], said = '';   // `said`: the units of the line as one text
    const fits = (t: string) => inkW(m(t, font, px, tracking)) <= maxW;
    for (const w of wordsOf(para)) {
      const t = !line.length ? bare(w) : w.startsWith(GLUE) ? said + w.slice(1) : `${said} ${w}`;
      if (!line.length || fits(t)) { line.push(w); said = t; continue; }
      // a break inside a run of Japanese: where a softer break (a space, a change of script, a phrase's end) lies within
      // the last few characters, the line ends there instead (review R32 M1); Latin text breaks only at spaces, as before
      let cut = line.length;
      if (!softBreak(line[line.length - 1], w)) {
        let chars = 0;
        for (let i = line.length - 1; i > 0; i--) {
          chars += [...bare(line[i])].length;
          if (chars > SOFT_BACK) break;
          if (softBreak(line[i - 1], line[i])) { cut = i; break; }
        }
      }
      // only where the carried units and the next one fit a line together (no extra short line)
      if (cut < line.length && !fits(joinWords([...line.slice(cut), w]))) cut = line.length;
      out.push(joinWords(line.slice(0, cut)));
      line = [...line.slice(cut), w];
      said = joinWords(line);
    }
    out.push(said);
  }
  return out;
}

export const inkW = (mt: Metrics) => Math.max(0, mt.left) + mt.right;

export interface FitIn {
  text: string;
  font: FontRef;
  maxW: number;
  maxH: number;
  start: number;
  min: number;
  lh: number;            // line pitch in ems
  maxLines: number;
  track?: number;        // tracking in ems
  step?: number;
  force?: boolean;       // at the minimum, shorten with an ellipsis instead of failing
  whole?: boolean;       // a new design's title: no Japanese word is cut in two, down to the minimum (item 043)
  pair?: boolean;        // a new design's subtitle or further headline: no word stands alone on the last line (item 021)
}
export interface Fit {
  size: number;
  lines: string[];
  tracking: number;
  metrics: Metrics[];
  asc: number;           // ink above the first baseline
  desc: number;          // ink below the last baseline
  height: number;        // ink height of the block
  width: number;         // widest ink line
  shortened: boolean;
}

function measureBlock(m: Measure, lines: string[], font: FontRef, px: number, tracking: number, lh: number): Fit {
  const metrics = lines.map((l) => m(l, font, px, tracking));
  const asc = metrics[0]?.ascent ?? 0, desc = metrics[metrics.length - 1]?.descent ?? 0;
  const height = asc + (lines.length - 1) * lh * px + desc;
  const width = Math.max(0, ...metrics.map(inkW));
  return { size: px, lines, tracking, metrics, asc, desc, height, width, shortened: false };
}

const ELL = '…';
function shorten(m: Measure, s: string, font: FontRef, px: number, tracking: number, maxW: number): string {
  if (inkW(m(s, font, px, tracking)) <= maxW) return s;
  let t = s;
  while (t.length > 0) {
    const sp = t.lastIndexOf(' ');
    t = sp > 0 && t.length - sp < 12 ? t.slice(0, sp) : t.slice(0, -1);
    const c = t.replace(/[\s.,;:—–-]+$/, '') + ELL;
    if (inkW(m(c, font, px, tracking)) <= maxW) return c;
  }
  return '';
}

/** How far below the size that fits `fit` looks for a setting with no break inside a Japanese word (bundle 14 M1). */
export const SOFTER_DOWN = 0.85;
/** Line ends that cut a run of Japanese away from a soft break (`softBreak`): a word cut in two, legal by 8.11. */
export function hardBreaks(lines: readonly string[]): number {
  let n = 0;
  for (let i = 0; i + 1 < lines.length; i++) {
    const a = [...lines[i]].pop() ?? '', b = [...lines[i + 1]][0] ?? '';
    if (isJpChar(a) && isJpChar(b) && !softBreak(a, GLUE + b)) n++;
  }
  return n;
}
/** Whether a line end cuts a Japanese word, as a new design reads it (`wholeOf`: の before お or ご ends a word). */
export const cutsWord = (lines: readonly string[]): boolean => hardBreaks(lines) > lines.slice(1).filter((l, i) => /の$/.test(lines[i]) && /^[おご]/.test(l)).length;
/**
 * Review bundle 14 M1: a title whose fit breaks inside a Japanese word (RSTR ポ / スター展) takes the largest size a
 * little below it, down to SOFTER_DOWN of it, whose lines break only softly; with none, the size that fits.
 */
function softerBelow(m: Measure, o: FitIn, text: string, px0: number, b0: Fit): Fit {
  const step = o.step ?? 2;
  for (let px = px0 - step; px >= Math.max(o.min, px0 * SOFTER_DOWN); px -= step) {
    const tr = (o.track ?? 0) * px, lines = wrap(m, text, o.font, px, tr, o.maxW);
    if (lines.length > o.maxLines || hardBreaks(lines)) continue;
    const b = measureBlock(m, lines, o.font, px, tr, o.lh);
    if (b.width <= o.maxW && b.height <= o.maxH) return b;
  }
  return b0;
}

/**
 * What was fitted with one measure. `solve` makes a measure for each design and composes the design once for every palette and
 * mode of its style, some twenty times: the words and the boxes are the same each time, so each text is fitted once.
 */
const fitted = new WeakMap<Measure, Map<string, Fit | null>>(), fontIds = new WeakMap<FontRef, number>();
let fontN = 0;
/** The largest size, stepping down from start, at which the text fits; null if it does not fit at min. */
export function fit(m: Measure, o: FitIn): Fit | null {
  let of = fitted.get(m), id = fontIds.get(o.font);
  if (!of) fitted.set(m, of = new Map());
  if (id === undefined) fontIds.set(o.font, id = fontN++);
  const key = `${id}|${o.maxW}|${o.maxH}|${o.start}|${o.min}|${o.lh}|${o.maxLines}|${o.track}|${o.step}|${o.force}|${o.whole}|${o.pair}|${o.text}`;
  let f = of.get(key);
  if (f === undefined) { if (of.size >= 5000) of.clear(); of.set(key, f = fitNow(m, o)); }
  return f && { ...f, lines: [...f.lines], metrics: [...f.metrics] };
}
/** The text's lines at a size with every unit of `wholeOf` on one line; null where one is wider than the measure. */
export function wrapWhole(m: Measure, text: string, font: FontRef, px: number, tracking: number, maxW: number): string[] | null {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line: string[] = [];
    for (const w of wholeOf(para)) {
      if (line.length && inkW(m(joinWords([...line, w]), font, px, tracking)) <= maxW) { line.push(w); continue; }
      if (line.length) out.push(joinWords(line));
      if (inkW(m(bare(w), font, px, tracking)) > maxW) return null;
      line = [w];
    }
    if (line.length) out.push(joinWords(line));
  }
  return out;
}
/**
 * A title with Japanese in a new design (items 042 and 043): the largest size at which no word is cut; where that leaves a
 * line of one or two letters, a size down to SOFTER_DOWN of it that leaves none is taken before it.
 */
function fitWhole(m: Measure, o: FitIn, text: string): Fit | null {
  let first: Fit | null = null;
  for (let px = Math.round(o.start); px >= o.min && !(first && px < first.size * SOFTER_DOWN); px -= o.step ?? 2) {
    const tr = (o.track ?? 0) * px, lines = wrapWhole(m, text, o.font, px, tr, o.maxW);
    if (!lines || lines.length > o.maxLines) continue;
    const b = measureBlock(m, lines, o.font, px, tr, o.lh);
    if (b.width > o.maxW || b.height > o.maxH) continue;
    if (!shortLines(lines)) return b;
    first ??= b;
  }
  return first;
}
/** How far below the size that fits `pair` looks for a setting with no word alone. */
export const PAIR_DOWN = 0.75;
const alone = (b: Fit) => b.lines.length > 1 && !/\s/.test(b.lines[b.lines.length - 1].trim());
/** The same text with two words at least on its last line (item 021): one word brought down, or a smaller size; else as it was. */
function paired(m: Measure, o: FitIn, text: string, b0: Fit): Fit {
  if (text.includes('\n') || hasJp(text) || !alone(b0) || text.split(/\s+/).length < 3) return b0;
  const step = o.step ?? 2;
  for (let px = b0.size; px >= Math.max(o.min, b0.size * PAIR_DOWN); px -= step) {
    const tr = (o.track ?? 0) * px, lines = wrap(m, text, o.font, px, tr, o.maxW), n = lines.length;
    if (n > o.maxLines) continue;
    let b = measureBlock(m, lines, o.font, px, tr, o.lh);
    if (alone(b)) {
      const ws = lines[n - 2].split(' ');
      if (ws.length < 3) continue;
      b = measureBlock(m, [...lines.slice(0, -2), ws.slice(0, -1).join(' '), `${ws[ws.length - 1]} ${lines[n - 1]}`], o.font, px, tr, o.lh);
    }
    if (b.width <= o.maxW && b.height <= o.maxH) return b;
  }
  return b0;
}
function fitNow(m: Measure, o: FitIn): Fit | null {
  const step = o.step ?? 2;
  const text = o.text.trim();
  if (!text) return null;
  const whole = o.whole && hasJp(text) ? fitWhole(m, o, text) : null;
  if (whole) return whole;
  for (let px = Math.round(o.start); px >= o.min; px -= step) {
    const tr = (o.track ?? 0) * px;
    const lines = wrap(m, text, o.font, px, tr, o.maxW);
    if (lines.length > o.maxLines) continue;
    const b = measureBlock(m, lines, o.font, px, tr, o.lh);
    if (b.width <= o.maxW && b.height <= o.maxH) return hardBreaks(lines) ? softerBelow(m, o, text, px, b) : o.pair ? paired(m, o, text, b) : b;
  }
  if (!o.force) return null;
  const px = o.min, tr = (o.track ?? 0) * px;
  let lines = wrap(m, text, o.font, px, tr, o.maxW);
  let cut = false;
  while (lines.length > 0) {
    const b = measureBlock(m, lines, o.font, px, tr, o.lh);
    if (lines.length <= o.maxLines && b.height <= o.maxH) break;
    lines = lines.slice(0, -1);
    cut = true;
  }
  if (!lines.length) return null;
  lines = lines.map((l, i) => {
    const last = i === lines.length - 1;
    const s = shorten(m, cut && last ? l + ELL : l, o.font, px, tr, o.maxW);
    if (s !== l) cut = true;
    return s;
  });
  if (lines.some((l) => !l)) return null;
  const b = measureBlock(m, lines, o.font, px, tr, o.lh);
  if (b.width > o.maxW || b.height > o.maxH) return null;
  b.shortened = cut;
  return b;
}

/**
 * A short line of text set on one line where it fits from `start` down to `floor`, else on at most two lines with
 * the break chosen so the last line holds at least two words where the text has three or more, and the two lines
 * are as even as the width allows (review bundle 3 S1: a one-word last line reads as a mistake). A typed line
 * break is kept as it is.
 */
export function fitShort(m: Measure, o: FitIn & { floor: number }): Fit | null {
  if (o.text.includes('\n')) return fit(m, o);
  const one = fit(m, { ...o, min: Math.max(o.min, Math.round(o.floor)), maxLines: 1, force: false });
  if (one) return one;
  const f = fit(m, o);
  if (!f || f.lines.length !== 2 || f.shortened) return f;
  const words = wordsOf(o.text.trim()), tr = (o.track ?? 0) * f.size;
  if (words.length < 3) return f;
  let best: Fit | null = null;
  for (let k = 1; k <= words.length - 2; k++) {
    const lines = [joinWords(words.slice(0, k)), joinWords(words.slice(k))];
    const b = measureBlock(m, lines, o.font, f.size, tr, o.lh);
    if (b.width <= o.maxW && b.height <= o.maxH && (!best || b.width < best.width)) best = b;
  }
  return best ?? f;
}

/** One line, shrink to fit a width (no wrapping). */
export function fitLine(m: Measure, text: string, font: FontRef, start: number, min: number, maxW: number, track = 0, force = false, maxH = Infinity): Fit | null {
  return fit(m, { text: text.replace(/\s*\n\s*/g, ' '), font, maxW, maxH, start, min, lh: 1, maxLines: 1, track, step: 1, force });
}
