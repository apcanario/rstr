/**
 * Vertical setting (spec 8.11, R32): a title that is all Japanese, in columns that read top to bottom, right to left.
 * Each character is a run of its own, centred on its column, its em box one pitch below the last; punctuation, brackets
 * and the long vowel mark take their vertical forms. A column breaks by the same rule as a line (spec 8.11: no column
 * starts with a NO_START character or ends with a NO_END one): the units of `wordsOf` are never parted. Fitted by ink
 * like horizontal text (spec 4, 9.2). Pure given a Measure.
 */
import type { Measure } from './measure';
import type { FontRef, Run } from './scene';
import { bare, verticalForm, wordsOf } from './japanese';

/** The em box's top above the baseline, in ems (the ideographic em box of the four voices: 0.88 up, 0.12 down). */
const EM_TOP = 0.88;
/** Columns stand this many ems apart, centre to centre: wider than the pitch down a column, so the columns read as columns, not rows. */
export const COL_PITCH = 1.4;

export interface VFit {
  size: number;
  /** The columns, right to left, each its characters as drawn (vertical forms in place). */
  cols: string[];
  /** The runs, relative to the block's ink box: its top-left corner at 0, 0. */
  runs: Run[];
  width: number;    // ink width of the block
  height: number;   // ink height of the block
}

export interface VIn {
  text: string; font: FontRef; maxW: number; maxH: number; start: number; min: number;
  /** Most columns. */
  maxCols: number;
  /** Pitch down a column and across columns, in ems. */
  pitch?: number; colPitch?: number;
  step?: number;
}

/** The text's characters in columns of at most `per`, never parting a unit; null if a unit is longer than a column. */
export function columnsOf(text: string, per: number): string[][] | null {
  const cols: string[][] = [];
  for (const para of text.split('\n')) {
    let col: string[] = [];
    for (const w of wordsOf(para)) {
      const chars = [...bare(w)].map(verticalForm);
      if (chars.length > per) return null;
      if (col.length + chars.length > per) { cols.push(col); col = []; }
      col.push(...chars);
    }
    if (col.length) cols.push(col);
  }
  return cols;
}

/** The runs of columns at a size: column 0 at the right. Returned relative to their ink box, with its size. */
export function setColumns(m: Measure, cols: string[][], font: FontRef, px: number, pitch = 1, colPitch = COL_PITCH): { runs: Run[]; width: number; height: number } {
  const raw: Run[] = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  cols.forEach((col, i) => {
    const cx = -(i + 0.5) * colPitch * px;
    col.forEach((ch, j) => {
      const mt = m(ch, font, px);
      const x = cx - mt.width / 2, y = j * pitch * px + EM_TOP * px;
      raw.push({ s: ch, x, y });
      x0 = Math.min(x0, x - mt.left); x1 = Math.max(x1, x + mt.right);
      y0 = Math.min(y0, y - mt.ascent); y1 = Math.max(y1, y + mt.descent);
    });
  });
  if (!raw.length) return { runs: [], width: 0, height: 0 };
  return { runs: raw.map((r) => ({ ...r, x: r.x - x0, y: r.y - y0 })), width: x1 - x0, height: y1 - y0 };
}

/** The largest size, stepping down from start, at which the columns fit the box; null if they do not at min. */
export function fitVertical(m: Measure, o: VIn): VFit | null {
  const text = o.text.trim(), step = o.step ?? 2, pitch = o.pitch ?? 1, colPitch = o.colPitch ?? COL_PITCH;
  if (!text) return null;
  for (let px = Math.round(o.start); px >= o.min; px -= step) {
    const per = Math.max(1, Math.floor((o.maxH / px - 1) / pitch + 1 + 1e-9));
    const cols = columnsOf(text, per);
    if (!cols || cols.length > o.maxCols) continue;
    const b = setColumns(m, cols, o.font, px, pitch, colPitch);
    if (b.width <= o.maxW && b.height <= o.maxH) return { size: px, cols: cols.map((c) => c.join('')), ...b };
  }
  return null;
}

/**
 * The block stretched to fill a box (Brutalist, spec 8.3: the title fills its area): by sx across and sy down, each at
 * least 1, the one over the other at most `kmax` (the stretch range of 8.3). Runs and size are scaled about the block's
 * top-left corner, which is where it sits.
 */
export function stretchVertical(f: VFit, w: number, h: number, kmin = 0.55, kmax = 1.9): VFit & { sx: number; sy: number } {
  let sx = Math.max(1, w / Math.max(1, f.width)), sy = Math.max(1, h / Math.max(1, f.height));
  if (sy / sx > kmax) sy = sx * kmax;
  if (sy / sx < kmin) sx = sy / kmin;
  return { ...f, sx, sy, width: f.width * sx, height: f.height * sy, runs: f.runs.map((r) => ({ ...r, x: r.x * sx, y: r.y * sy, sx, sy })) };
}
