/** Text measurement. Layout is pure given a Measure; the browser gives real ink bounds, tests a stub. */
import { fontCss, type FontRef } from './scene';
import { GLUE, isJpChar } from './japanese';

export interface Metrics {
  width: number;    // advance
  left: number;     // ink extends this far left of the origin (canvas actualBoundingBoxLeft)
  right: number;    // ink extends this far right of the origin
  ascent: number;   // ink above the baseline
  descent: number;  // ink below the baseline
}
export type Measure = (s: string, font: FontRef, px: number, tracking?: number) => Metrics;

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function canvasMeasure(ctx: Ctx2D): Measure {
  const cache = new Map<string, Metrics>();
  return (s, font, px, tracking = 0) => {
    const key = `${font.family}|${font.weight}|${font.italic ? 1 : 0}|${font.jp ? font.jp.family + font.jp.weight : ''}|${px}|${tracking}|${s}`;
    let m = cache.get(key);
    if (m) return m;
    ctx.font = fontCss(font, px);
    (ctx as any).letterSpacing = tracking + 'px';
    const t = ctx.measureText(s);
    (ctx as any).letterSpacing = '0px';
    m = {
      width: t.width,
      left: t.actualBoundingBoxLeft,
      right: t.actualBoundingBoxRight,
      ascent: s ? t.actualBoundingBoxAscent : 0,
      descent: s ? t.actualBoundingBoxDescent : 0,
    };
    if (cache.size > 200000) cache.clear();
    cache.set(key, m);
    return m;
  };
}

/** Advance per px for the stub: the spike's three widths for the core families, a spread for the rest. */
const STUB_K: Record<string, number> = { Anton: 0.42, Unbounded: 0.78 };
const CORE_56 = ['Inter Tight', 'Bricolage Grotesque', 'Instrument Serif', 'DM Mono', 'Archivo Black', 'Silkscreen', 'DM Sans'];
function stubK(family: string, weight: number): number {
  if (STUB_K[family] != null) return STUB_K[family];
  if (family.includes('Bebas')) return 0.42;
  if (CORE_56.includes(family)) return 0.56;
  // any other family: a width from 0.44 to 0.74 by name and weight, so real pairings measure differently
  let h = 2166136261;
  for (const c of family + weight) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return 0.44 + ((h >>> 0) % 31) / 100;
}

/** What the stub needs of a text, read once for each: `fit` asks for the same words at many sizes. */
const stubKs = new WeakMap<FontRef, number>(), read = new Map<string, { n: number; jp: number; low: number }>();
function readText(s: string): { n: number; jp: number; low: number } {
  // a Japanese character (spec 8.11) is a full em wide, its ink 0.84 em above the baseline and 0.1 below; GLUE is nothing
  let n = 0, jp = 0;
  for (const ch of s) { if (ch === GLUE) continue; n++; if (isJpChar(ch)) jp++; }
  return { n, jp, low: /[gjpqy,;Q]/.test(s) ? 0.2 : /[a-z]/.test(s) ? 0.01 : 0 };
}

/** A font-free measure for unit tests: fixed advance per character (by family), cap-height ascent. */
export const stubMeasure: Measure = (s, font, px, tracking = 0) => {
  let k = stubKs.get(font);
  if (k === undefined) stubKs.set(font, k = stubK(font.family, font.weight));
  let r = read.get(s);
  if (!r) { if (read.size >= 50000) read.clear(); read.set(s, r = readText(s)); }
  const { n, jp, low } = r;
  const width = (n - jp) * (px * k + tracking) + jp * (px + tracking);
  const desc = jp ? px * 0.1 : px * low;
  return { width, left: n ? -px * 0.04 : 0, right: n ? width - px * 0.04 - tracking : 0, ascent: n ? px * (jp ? 0.84 : 0.72) : 0, descent: n ? desc : 0 };
};
