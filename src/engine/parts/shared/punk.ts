/**
 * Punk / Zine (spec 8.17, R37): what its five parts share, and the plan that the layout part writes for the ground, the type and the
 * graphics (`PkPlan`, read through the Plan, never through another part). The layout reads the words and never a face, so the type
 * seed moves no form and no graphic (9.3).
 */
import { contrast, firstInk, luminance, needRatio, type Mix, mixOf } from '../../colour';
import { LOGO_WHITE } from '../../../data/palettes/system';
import type { Form } from '../../../data/palettes/types';
import type { Rect } from '../../geom';
import { mkRect } from '../../items';
import { GLUE, isJpChar } from '../../japanese';
import { mix, rng } from '../../rng';
import type { RectItem } from '../../scene';
import type { Spec } from '../../spec';
import { upper } from './text';

export const PK_LAYOUTS = ['flyer', 'sleeve', 'page', 'torn', 'strips', 'blackmail', 'collage', 'banner'];
export type PkLetter = 'ransom' | 'scrawl';
export const PK_LETTERINGS: PkLetter[] = ['ransom', 'scrawl'];
/** Which letterings each layout takes (spec 8.17). */
export const PK_LETTERS: Record<string, PkLetter[]> = { flyer: PK_LETTERINGS, sleeve: ['ransom'], page: ['scrawl'], torn: PK_LETTERINGS, strips: PK_LETTERINGS, blackmail: ['ransom'], collage: PK_LETTERINGS, banner: ['scrawl'] };
/** Layouts that are never tilted. */
export const PK_LEVEL = ['page', 'blackmail'];
export const PK_GRAPHICS = ['cutouts', 'spray', 'dots', 'lines', 'torn', 'tape', 'scribble', 'redact', 'burst', 'arrow', 'hazard', 'disc'];
export const PK_SIZES = ['normal', 'oversize'] as const;
export const PK_MARGIN = 56;
export const PK_MIN = { title: 24, subtitle: 22, info: 22, caption: 22 };
/** What Advanced offers for the share of letters in lower case, and what is drawn without it. */
export const PK_FLIPS = [0, 0.15, 0.25, 0.4, 0.5];
export const PK_FLIP = 0.25;

/** The layout of a design: the pick, else the layout seed. No candidate changes it, so the lettering and its faces are known before any. */
export function pkLayoutOf(spec: Spec): string {
  const p = spec.pick.layout;
  return p && PK_LAYOUTS.includes(p) ? p : PK_LAYOUTS[Math.floor(rng(mix(spec.seeds.layout, 0x9a71))() * PK_LAYOUTS.length)];
}
/** The lettering of a design's title: Advanced where the layout allows it, else the type seed (ransom six in ten). */
export function letteringOf(spec: Spec): PkLetter {
  const can = PK_LETTERS[pkLayoutOf(spec)], v = spec.params['type.lettering'];
  if (can.length === 1) return can[0];
  return can.includes(v as PkLetter) ? (v as PkLetter) : rng(mix(spec.seeds.type, 0x9a11))() < 0.6 ? 'ransom' : 'scrawl';
}
export const flipOf = (spec: Spec): number => { const v = spec.params['type.flip']; return typeof v === 'number' ? Math.max(0, Math.min(0.5, v)) : PK_FLIP; };

/** `toner` is the black, the darker of ground and ink in either form; `ink` stands against the sheet; `paper` is what is cut out. */
export type PkRole = 'ground' | 'ink' | 'toner' | 'paper' | 'accent' | 'accent2' | 'tape';
/** A role's colour, and the mix it is where the palette has none (a library palette has no paper: it is its ground, lighter): a colour edit mixes it again. */
export function pkPaint(P: Form, r: PkRole): { hex: string; mix?: Mix } {
  const dark = luminance(P.ground) < luminance(P.ink);
  if (r === 'toner') return { hex: dark ? P.ground : P.ink };
  if (r === 'paper') { if (P.paper) return { hex: P.paper }; if (dark) return { hex: P.ink }; const m = { a: P.ground, b: LOGO_WHITE, k: 0.6 }; return { hex: mixOf(m), mix: m }; }
  if (r === 'tape') { const m = { a: P.paper ?? P.ground, b: P.accent2 ?? P.ink, k: 0.3 }; return { hex: mixOf(m), mix: m }; }
  return { hex: P[r] ?? P.accent };
}
export const pkHex = (P: Form, r: PkRole) => pkPaint(P, r).hex;
/** What is written on a role: the first of the toner, the paper and the ground that is read on it at this size. */
export const pkInk = (P: Form, on: PkRole, px: number): string => firstInk([...new Set([P.ink, P.ground, pkHex(P, 'paper')])], [pkHex(P, on)], needRatio(px));
/** The spot where it is read on a role, else null. */
export const pkSpot = (P: Form, on: PkRole, px: number): string | null => (P.accent !== P.ink && contrast(P.accent, pkHex(P, on)) >= Math.max(3.2, needRatio(px)) ? P.accent : null);

/** A flat piece in the page: the box, what is filled of it in shares of the box, its role. */
export interface PkForm { r: Rect; poly?: number[]; rot?: number; role: PkRole; part: 'form' | 'tape' | 'rule' | 'frame'; over?: true; }
export function pkRect(P: Form, r: Rect, role: PkRole, o: { poly?: number[]; polys?: number[][]; rot?: number; part?: RectItem['part']; plate?: boolean } = {}): RectItem {
  const c = pkPaint(P, role), cx = r.x + r.w / 2, cy = r.y + r.h / 2, at = o.rot ? { x: cx, y: cy, rot: o.rot } : undefined;
  const it = mkRect(at ? { x: -r.w / 2, y: -r.h / 2, w: r.w, h: r.h } : r, c.hex, { ...(at ? { xf: at } : {}), ...(o.plate ? { plate: true } : {}), ...(o.part ? { part: o.part } : {}) });
  return { ...it, ...(o.polys ? { poly: o.polys } : o.poly ? { poly: [o.poly] } : {}), ...(c.mix ? { mixed: { fill: c.mix } } : {}) };
}

/** A box for a library graphic or the photo. */
export interface PkArt {
  r: Rect; rot?: number;
  /** The graphics that suit the box, the first the layout's own; `own`: how often in 100 that one is drawn. */
  pool: string[]; own: number;
  /** What it lies on: the sheet, or a plate of this role; a rim round it, px. */
  on?: PkRole; rim?: { role: PkRole; w: number };
  /** Pieces of tape at its upper corners. */
  tape?: number;
  second?: true; photo?: true; full?: true;
}
/** A room of the title: which part of its words, how it is turned, what it lies on, and whether each row has a strip of its own. */
export interface PkRoom { r: Rect; part?: 0 | 1; rot?: number; on: PkRole; v: 'top' | 'mid' | 'bot'; strips?: 'all' | 'scrawl'; minRows?: number; }
export interface PkPlan {
  forms: PkForm[]; arts: PkArt[]; rooms: PkRoom[];
  /** The room of the typed text, where it stands in it, and at which side of it. */
  typed: Rect; tv: 'top' | 'mid' | 'bot';
  /** The largest a row of the title may be, px, and the paper of the subtitle. */
  cap: number; slip: PkRole;
  /** The rooms of the layers beyond the four slots, and of the logo. */
  extra?: Rect; logo?: Rect;
}

// ---- the words of a title and their rows -----------------------------------------------------------------------

/** A word of a title: its letters, or itself where its script joins them (Arabic, Hebrew's marks, the scripts of India): such a word is one cutting. */
export interface PkWord { cells: string[]; br?: true; glue?: true; }
const JOINED = /[\u0590-\u08FF\u0900-\u0DFF\uFB1D-\uFDFF\uFE70-\uFEFC]/;
const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
export const lettersOf = (s: string): string[] => (JOINED.test(s) ? [s] : seg ? [...seg.segment(s)].map((x) => x.segment) : [...s]);
/** Whether a title is read from the right: its first letter that has a side is of such a script. */
export const isRtl = (s: string): boolean => /^[^\p{L}]*[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/u.test(s);
/** The words of a title in capitals; a run of Japanese is cut at its characters (8.11 allows a break between most of them). */
export function wordsIn(title: string, units: (s: string) => string[], longest = Infinity): PkWord[] {
  const out: PkWord[] = [];
  title.trim().split('\n').forEach((line) => units(upper(line)).forEach((u, i) => {
    const glue = u.startsWith(GLUE), cells = lettersOf(glue ? u.slice(1) : u), n = cells.length > longest ? Math.ceil(cells.length / longest) : 1, per = Math.ceil(cells.length / n);
    for (let k = 0; k < n; k++) out.push({ cells: cells.slice(k * per, (k + 1) * per), ...(i === 0 && k === 0 && out.length ? { br: true as const } : {}), ...(glue || k ? { glue: true as const } : {}) });
  }));
  return out.filter((w) => w.cells.length);
}
export interface PkRows { rows: { from: number; to: number; size: number; w: number; h: number }[]; h: number; }
/**
 * Words in rows, each row as large as the measure or the cap allows, all together no deeper than the room: of every number of rows the
 * one that fills most with letters most alike. `size(from, to)`: the width and the height of a row at size 1.
 */
export function rowsOf(words: PkWord[], size: (from: number, to: number) => { w: number; h: number }, o: { w: number; h: number; cap: number; gap: number; min?: number; most: number }): PkRows | null {
  const n = words.length; if (!n || o.w <= 0 || o.h <= 0) return null;
  const memo = new Map<number, { w: number; h: number }>(), at = (a: number, b: number) => { const k = a * 512 + b; let v = memo.get(k); if (!v) memo.set(k, v = size(a, b)); return v; };
  const ok = (a: number, b: number) => !words.slice(a + 1, b).some((w) => w.br);
  let best: PkRows | null = null, top = -1;
  // best[k][j]: the least widest row of the first j words in k rows
  let prev = Array.from({ length: n + 1 }, (_, j) => (j ? Infinity : 0)); const cuts: number[][] = [];
  for (let k = 1; k <= Math.min(o.most, n); k++) {
    const cur = Array.from({ length: n + 1 }, () => Infinity), cut = new Array<number>(n + 1).fill(0);
    for (let j = k; j <= n; j++) for (let a = j - 1; a >= k - 1; a--) { if (!ok(a, j)) break; const w = Math.max(prev[a], at(a, j).w); if (w < cur[j]) { cur[j] = w; cut[j] = a; } if (at(a, j).w > cur[j]) break; }
    cuts.push(cut); prev = cur;
    if (!Number.isFinite(cur[n]) || (o.min && k < Math.min(o.min, n))) continue;
    const rows: PkRows['rows'] = []; for (let j = n, q = k; q > 0; q--) { const a = cuts[q - 1][j], s = at(a, j); rows.unshift({ from: a, to: j, size: Math.min(o.cap, o.w / s.w), w: s.w, h: s.h }); j = a; }
    const room = o.h - o.gap * (k - 1), deep = (c: number) => rows.reduce((t, r) => t + r.h * Math.min(c, r.size), 0);
    if (room <= 0) continue;
    // where the rows are deeper than the room the largest give way first, so that a long row still fills the measure
    if (deep(Infinity) > room) { let a = 0, z = o.cap; for (let i = 0; i < 24; i++) { const c = (a + z) / 2; if (deep(c) > room) z = c; else a = c; } rows.forEach((r) => { r.size = Math.min(a, r.size); }); }
    const f = Math.min(1, ...rows.map((r) => (r.w * r.size) / o.w));
    const lo = Math.min(...rows.map((r) => r.size)), hi = Math.max(...rows.map((r) => r.size)), area = rows.reduce((t, r) => t + r.w * r.h * r.size * r.size, 0), score = area * Math.pow(lo / hi, 0.3) * (f < 0.7 ? 0.65 + 0.5 * f : 1);
    if (score > top) { top = score; best = { rows, h: rows.reduce((t, r) => t + r.h * r.size, 0) + o.gap * (k - 1) }; }
  }
  return best;
}
/** The width and the height of a row of cuttings, guessed: no face is read. */
export const guessRow = (words: PkWord[]) => (a: number, b: number) => ({ w: words.slice(a, b).reduce((n, w, i) => n + w.cells.reduce((k, c) => k + (isJpChar(c) ? 1.08 : c.length > 2 && JOINED.test(c) ? c.length * 0.5 : /[IJ1.,:;'!|]/.test(c) ? 0.44 : /[MW]/.test(c) ? 0.94 : 0.72), 0) + (i && !w.glue ? 0.38 : 0), 0) || 0.5, h: 1.14 });
/** The least size of a letter that a title may be cut to before it is shortened. */
export const LETTER_LEAST = 32;
/** The sizes that the typed words start from, px at this width: larger on a phone's screen. */
export const typedPx = (W: number, story: boolean) => ({ sub: W * (story ? 0.041 : 0.036), info: W * (story ? 0.0315 : 0.0275), cap: W * (story ? 0.0245 : 0.022), pad: W * 0.016, gap: W * 0.02 });
