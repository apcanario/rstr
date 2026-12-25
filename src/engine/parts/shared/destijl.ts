/**
 * De Stijl (spec 8.14, row R34): what its five parts share. Pure functions of the spec and the streams, no part's
 * internals: the lattice (bars, and the fields between them), the eight layouts, what each field is and holds, the room
 * each text layer needs (read from its words, never from a face: spec 9.3), and which accent each colour field takes (the
 * colour stream). The layout part plans with them; ground draws the fields and the bars, type and graphics fill the fields.
 *
 * A field is ground, grey or colour and holds one thing: text (one layer, or a few under each other), a graphic, the
 * photo, or nothing. A bar runs from one edge of the page to the other, or stops at a bar that crosses it.
 */
import type { Form } from '../../../data/palettes/types';
import { contrast, mixHex, parseHex, type Mix } from '../../colour';
import { allowedOf } from '../../elements';
import { STORY_TEXT_BOTTOM, STORY_TEXT_TOP } from '../../formats';
import type { Rect } from '../../geom';
import { SERIES, terms, type Series } from '../../graphics/construct';
import { logoOf } from '../../logo';
import { stubMeasure, type Measure } from '../../measure';
import { photoOf } from '../../photo';
import { mix, rng, shuffle, type Rng } from '../../rng';
import type { FontRef } from '../../scene';
import { hasContent, pairsOf, stringOf, type Spec, type TextLayer } from '../../spec';
import { inkW, wrap } from '../../text';
import { DS_BAR, DS_COLOURS, DS_GRAPHICS, DS_LAYOUTS, secondDraw, type DsLayout } from './destijl-lists';
export { DS_BAR, DS_COLOURS, DS_GRAPHICS, DS_LAYOUTS, type DsLayout } from './destijl-lists';

/** The strip the marks need round the lattice where marks are on (spec 7.2, as Tiles: 8.12), px at 1080. */
export const DS_STRIP = 80;
/** The least size of any text (spec 8.14, 9.2), px at 1080. */
export const DS_MIN = 22;
/** The sizes a lead title's need is read at, px at 1080, the first that some field holds: the type part sets it larger where its field allows. */
export const DS_TITLE_NEED = [74, 60, 48, 36, 26];
/** What a graphic colours of its field, about: it counts with the colour fields in the shares of 8.14. */
const INKED = { graphic: 0.5, planes: 0.25, panel: 0.35 };
/** The empty paper under the text of the title's field that the second draw puts up with, as a share of the page. */
const DS_BARE = 0.13;
const DS_SELDOM = 0.6;
/** What letters of a title cover of the lines they stand in, about, in a heavy face. */
const DS_INK = 0.3;
/** The shares of 8.14: the largest colour field, all colour fields, the least ground; and the most grey fields. */
export const DS_SHARE = { field: 0.2, colour: 0.35, ground: 0.4, grey: 2 };
/** The ink in the grey field (spec 8.14: ground mixed with ink, 78 to 22). */
export const DS_GREY = 0.22;
/** The grey of a form. A palette of the library whose ink only just reads on its ground takes a lighter one, so text reads on it with no plate. */
export function greyOf(P: Form): { hex: string; mix: Mix } {
  const k = [DS_GREY, 0.14, 0.08, 0.04, 0.02].find((v) => contrast(P.ink, mixHex(P.ground, P.ink, v)) >= 4.5) ?? 0;
  return { hex: mixHex(P.ground, P.ink, k), mix: { a: P.ground, b: P.ink, k } };
}

/** `tint`: the grey field, ground mixed with ink. */
export type FieldKind = 'ground' | 'tint' | 'colour';
export type FieldHold = 'none' | 'text' | 'graphic' | 'photo' | 'logo' | 'planes' | 'panel';
export interface DsField { r: Rect; kind: FieldKind; hold: FieldHold; /** The text layers in it, top to bottom. */ lids: string[]; /** The lead title is in it. */ lead?: boolean; /** The title is set a quarter turn, reading upward. */ up?: boolean; }
export interface DsBar { r: Rect; down: boolean; }
export interface DsPlan {
  layout: DsLayout; bar: number; bars: DsBar[]; fields: DsField[];
  /** Where the lattice is drawn: the page, or inside the marks' strip. */ grid: Rect;
  /** The room a field keeps inside its edges. */ pad: number;
  /** Text size and the subhead's, px. */ text: number; sub: number; /** The title's line pitch, ems. */ lead: number;
  /** Text layers that did not get the room their words need. */ misses: string[];
  /** Made by the second draw (`DS_SECOND`). */ second?: boolean;
}

// ---------------------------------------------------------------------------------------------------------------
// the lattice

/** A field while the lattice is made. `tag`: what a layout keeps apart (`main` the title's field, `panel`, `corner`, `narrow`). */
interface Cell { r: Rect; tag?: 'main' | 'panel' | 'corner' | 'narrow'; }
interface Lattice { G: Rect; b: number; cells: Cell[]; bars: DsBar[]; }
const area = (r: Rect) => r.w * r.h;

/**
 * One bar across cell `c`, its near edge at `at`; it runs on through the cell beyond, and the next, while `on()` says so and
 * the bar leaves `min` px on each side there. False, and nothing drawn, where the first cell has no room for it.
 */
function cut(L: Lattice, c: Cell, down: boolean, at: number, min: number, on: () => boolean): boolean {
  const p = Math.round(at), b = L.b;
  const lo = (r: Rect) => (down ? r.x : r.y), hi = (r: Rect) => (down ? r.x + r.w : r.y + r.h), s0 = (r: Rect) => (down ? r.y : r.x), s1 = (r: Rect) => (down ? r.y + r.h : r.x + r.w);
  const room = (r: Rect) => p - lo(r) >= min && hi(r) - p - b >= min;
  if (!room(c.r)) return false;
  const run = [c];
  let a = s0(c.r), z = s1(c.r);
  for (const back of [true, false]) for (;;) {
    const next = L.cells.find((x) => !run.includes(x) && (back ? Math.abs(s1(x.r) + b - a) < 0.5 : Math.abs(s0(x.r) - b - z) < 0.5) && lo(x.r) < p && hi(x.r) > p + b);
    if (!next || next.tag === 'panel' || !room(next.r) || !on()) break;
    run.push(next);
    if (back) a = s0(next.r); else z = s1(next.r);
  }
  L.bars.push({ down, r: down ? { x: p, y: a, w: b, h: z - a } : { x: a, y: p, w: z - a, h: b } });
  for (const x of run) {
    const near = down ? { ...x.r, w: p - x.r.x } : { ...x.r, h: p - x.r.y }, far = down ? { ...x.r, x: p + b, w: x.r.x + x.r.w - p - b } : { ...x.r, y: p + b, h: x.r.y + x.r.h - p - b };
    // what a layout keeps stays with the larger part
    const t = area(near) >= area(far), i = L.cells.indexOf(x);
    L.cells.splice(i, 1, { r: near, ...(x.tag && t ? { tag: x.tag } : {}) }, { r: far, ...(x.tag && !t ? { tag: x.tag } : {}) });
  }
  return true;
}

/** Whether the bars are their own mirror image, left to right or top to bottom (spec 8.14), to 4.5% of the page, which is what the eye takes for even: such a lattice is drawn again. */
export function mirrored(rs: readonly Rect[], G: Rect): boolean {
  if (!rs.length) return false;
  const tol = 0.045 * Math.min(G.w, G.h), near = (a: Rect, b: Rect) => Math.abs(a.x - b.x) < tol && Math.abs(a.y - b.y) < tol && Math.abs(a.w - b.w) < tol && Math.abs(a.h - b.h) < tol;
  const flip = [(r: Rect): Rect => ({ ...r, x: 2 * G.x + G.w - r.x - r.w }), (r: Rect): Rect => ({ ...r, y: 2 * G.y + G.h - r.y - r.h })];
  return flip.some((f) => rs.every((r) => rs.some((q) => near(f(r), q))));
}

/** A field lies along a bar: one of its edges is the bar's. */
export function along(f: Rect, b: DsBar): boolean {
  const ov = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > 0.5, e = 0.6;
  return b.down ? (Math.abs(f.x + f.w - b.r.x) < e || Math.abs(b.r.x + b.r.w - f.x) < e) && ov(f.y, f.y + f.h, b.r.y, b.r.y + b.r.h)
    : (Math.abs(f.y + f.h - b.r.y) < e || Math.abs(b.r.y + b.r.h - f.y) < e) && ov(f.x, f.x + f.w, b.r.x, b.r.x + b.r.w);
}
/** Two fields share a bar (spec 8.14): both lie along it, on either side of it. */
export const shareBar = (a: Rect, b: Rect, bars: readonly DsBar[]): boolean => bars.some((x) => along(a, x) && along(b, x));

/** Off the middle: a share of a length in one of two ranges, either side of a half. */
const off = (r: Rng, a: number, b: number) => { const u = r(), v = a + (b - a) * r(); return u < 0.5 ? v : 1 - v; };
const span = (r: Rng, a: number, b: number) => a + (b - a) * r();
const whole = (r: Rng, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
/** The most bars and fields (spec 8.14). */
export const DS_MAX = { bars: 7, fields: 12 };

/** The first bars of a layout (spec 8.14, the table); null where this attempt cannot place them. */
function first(layout: DsLayout, G: Rect, b: number, W: number, r: Rng): Lattice | null {
  const L: Lattice = { G, b, cells: [{ r: { ...G } }], bars: [] };
  const min = Math.round(0.075 * W), x = (s: number) => G.x + s * G.w - b / 2, y = (s: number) => G.y + s * G.h - b / 2, all = () => true, no = () => false;
  const at = (px: number, py: number) => L.cells.find((c) => px >= c.r.x && px < c.r.x + c.r.w && py >= c.r.y && py < c.r.y + c.r.h)!;
  const big = () => L.cells.reduce((m, c) => (area(c.r) > area(m.r) ? c : m));
  const somewhere = (c: Cell, down: boolean, a = 0.25, z = 0.42) => (down ? c.r.x + c.r.w * off(r, a, z) : c.r.y + c.r.h * off(r, a, z)) - b / 2;
  switch (layout) {
    case 'lattice': {
      const n = [whole(r, 2, 3), whole(r, 2, 3)]; if (r() < 0.12) n[Math.floor(r() * 2)] = 4;
      if (!cut(L, L.cells[0], true, x(off(r, 0.2, 0.36)), min, all) || !cut(L, L.cells[0], false, y(off(r, 0.2, 0.36)), min, all)) return null;
      big().tag = 'main'; n[0]--; n[1]--;
      for (let k = 0; k < 24 && n[0] + n[1] > 0 && L.bars.length < DS_MAX.bars; k++) {
        const down = n[0] > 0 && (n[1] === 0 || r() < 0.5), cs = shuffle(r, L.cells.filter((c) => c.tag !== 'main' || r() < 0.2)), c = cs[0];
        if (c && cut(L, c, down, somewhere(c, down), min, () => r() < 0.5)) n[down ? 0 : 1]--;
      }
      return n[0] + n[1] === 0 ? L : null;
    }
    case 'cross': {
      if (!cut(L, L.cells[0], true, x(off(r, 0.22, 0.4)), min, all) || !cut(L, L.cells[0], false, y(off(r, 0.22, 0.4)), min, all)) return null;
      big().tag = 'main';
      for (const c of shuffle(r, L.cells.filter((c) => c.tag !== 'main')).slice(0, whole(r, 1, 2))) cut(L, c, r() < 0.5, somewhere(c, L.bars.length % 2 === 0), min, no);
      return L;
    }
    case 'corner': {
      const right = r() < 0.5, low = r() < 0.5, w = span(r, 0.7, 0.86), h = span(r, 0.72, 0.88), vFirst = r() < 0.5, on = r() < 0.6 ? all : no;
      const v = () => cut(L, at(right ? G.x + G.w - 1 : G.x, low ? G.y + G.h - 1 : G.y), true, x(right ? 1 - w : w), min, on), s = () => cut(L, at(right ? G.x + G.w - 1 : G.x, low ? G.y + G.h - 1 : G.y), false, y(low ? 1 - h : h), min, on);
      if (!(vFirst ? v() && s() : s() && v())) return null;
      at(right ? G.x + G.w - 1 : G.x, low ? G.y + G.h - 1 : G.y).tag = 'main';
      for (let k = 0, n = whole(r, 2, 3); k < 12 && n > 0; k++) { const c = shuffle(r, L.cells.filter((q) => q.tag !== 'main'))[0], down = c.r.w > c.r.h; if (cut(L, c, down, somewhere(c, down, 0.22, 0.45), min, no)) n--; }
      return L;
    }
    case 'column': {
      const right = r() < 0.5, o = span(r, 0.06, 0.13), w = span(r, 0.17, 0.26), a = right ? 1 - o : o, z = right ? 1 - o - w : o + w;
      if (!cut(L, L.cells[0], true, x(a), 0.04 * W, all) || !cut(L, at(right ? G.x : G.x + G.w - 1, G.y), true, x(z), min, all)) return null;
      at(right ? G.x : G.x + G.w - 1, G.y).tag = 'main';
      const mid = () => shuffle(r, L.cells.filter((c) => c.r.x > G.x && c.r.x + c.r.w < G.x + G.w - 1 && c.tag !== 'main'));
      for (let k = 0, n = whole(r, 2, 3); k < 12 && n > 0; k++) { const c = mid().sort((p, q) => q.r.h - p.r.h)[0]; if (c && cut(L, c, false, somewhere(c, false, 0.2, 0.45), min, no)) n--; }
      for (let k = 0, n = whole(r, 1, 2); k < 8 && n > 0; k++) { const c = L.cells.find((q) => q.tag === 'main')!; if (cut(L, c, false, somewhere(c, false, 0.16, 0.36), min, no)) n--; }
      for (const c of L.cells) if (c.r.w < 0.3 * W && !c.tag) c.tag = 'narrow';
      return L;
    }
    case 'band': {
      const k = whole(r, 3, 5), ts = shuffle(r, terms(SERIES[Math.floor(r() * SERIES.length)] as Series, k)), room = G.h - (k - 1) * b, sum = ts.reduce((p, q) => p + q, 0);
      if (Math.min(...ts) * room / sum < 0.05 * W) return null;
      let y0 = G.y;
      for (const t of ts.slice(0, -1)) { y0 += (t / sum) * room; if (!cut(L, at(G.x, G.y + G.h - 1), false, y0, 0.045 * W, all)) return null; y0 += b; }
      const deep = big(); deep.tag = 'main';
      const c = shuffle(r, L.cells.filter((q) => q !== deep && q.r.h >= 0.075 * W))[0];
      if (!c) return null;
      const y1 = c.r.y;
      for (let j = 0, n = whole(r, 2, 3); j < 12 && n > 0 && L.bars.length < DS_MAX.bars; j++) { const q = L.cells.filter((p) => p.r.y === y1).sort((p, s) => s.r.w - p.r.w)[0]; if (cut(L, q, true, somewhere(q, true, 0.2, 0.42), min, no)) n--; }
      return L;
    }
    case 'frame': {
      // of two opposite margins one is plainly the larger, or the page reads as a window
      const px = [G.w, G.h].flatMap((s) => { const a = span(r, 0.075, 0.13) * s, z = Math.min(0.26 * s, Math.max(1.6 * a, a + 0.05 * s) * span(r, 1, 1.35)); return r() < 0.5 ? [a, z] : [z, a]; });
      if (px.some((p, i) => p < min || px.some((q, j) => j > i && Math.abs(p - q) < 0.022 * W)) || [0, 2].some((i) => Math.abs(px[i] - px[i + 1]) < 0.05 * (i ? G.h : G.w))) return null;
      if (!cut(L, L.cells[0], true, G.x + px[0], min - 1, all) || !cut(L, at(G.x + G.w - 1, G.y), true, G.x + G.w - px[1] - b, min - 1, all)
        || !cut(L, L.cells[0], false, G.y + px[2], min - 1, all) || !cut(L, at(G.x, G.y + G.h - 1), false, G.y + G.h - px[3] - b, min - 1, all)) return null;
      big().tag = 'main';
      for (const c of L.cells) if ((c.r.x === G.x || c.r.x + c.r.w === G.x + G.w) && (c.r.y === G.y || c.r.y + c.r.h === G.y + G.h)) c.tag = 'corner';
      return L;
    }
    case 'open': {
      // no bar is drawn: the same cuts only keep the boxes apart
      const down = r() < (G.w > 0.8 * G.h ? 0.5 : 0.25);
      if (!cut(L, L.cells[0], down, down ? x(off(r, 0.34, 0.46)) : y(off(r, 0.34, 0.48)), min, all)) return null;
      big().tag = 'main';
      return L;
    }
    case 'counter': {
      const s = Math.round(span(r, 0.44, 0.6) * Math.min(G.w, 0.8 * G.h)), spot = (len: number, u: number) => (u < 0.4 ? 0 : u < 0.8 ? len - s : Math.round((len - s) * off(r, 0.24, 0.36)));
      const ox = spot(G.w, r()), oy = spot(G.h, r()), X = G.x + ox, Y = G.y + oy, in2 = () => at(X + 2, Y + 2), long = r() < 0.6 ? all : no;
      const m = 0.06 * W;
      if (oy > 0 && !cut(L, in2(), false, Y - b, m, all)) return null;
      if (oy + s < G.h && !cut(L, in2(), false, Y + s, m, all)) return null;
      if (ox > 0 && !cut(L, in2(), true, X - b, m, long)) return null;
      if (ox + s < G.w && !cut(L, in2(), true, X + s, m, long)) return null;
      const c = in2(); if (Math.abs(c.r.w - s) > 1 || Math.abs(c.r.h - s) > 1) return null;
      c.tag = 'panel';
      const m2 = L.cells.filter((q) => q.tag !== 'panel').reduce((p, q) => (area(q.r) > area(p.r) ? q : p)); m2.tag = 'main';
      return L;
    }
  }
}

/** More bars along free positions, until the lattice has `n` fields (spec 8.14): what a layout keeps apart is cut last. */
function more(L: Lattice, n: number, W: number, r: Rng, keep: boolean, most: number): void {
  for (let k = 0; k < 40 && L.cells.length < n && L.cells.length < DS_MAX.fields && L.bars.length < most; k++) {
    const cs = L.cells.filter((c) => c.tag !== 'panel' && c.tag !== 'corner' && (c.tag !== 'main' || (!keep && k > 6)));
    if (!cs.length) { keep = false; continue; }
    let u = r() * cs.reduce((s, c) => s + area(c.r), 0), c = cs[cs.length - 1];
    for (const q of cs) { u -= area(q.r); if (u < 0) { c = q; break; } }
    const down = r() < 0.8 ? c.r.w > c.r.h * 1.05 : c.r.w <= c.r.h, far = r() < 0.3;
    cut(L, c, down, (down ? c.r.x + c.r.w * off(r, 0.26, 0.44) : c.r.y + c.r.h * off(r, 0.26, 0.44)) - L.b / 2, 0.075 * W, () => far && L.cells.length < n);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// needs: the room a layer's words take, read on an estimate, never on a face (spec 9.3)

/** A letter's advance in ems, read from the files of the 12 pairings (R34): the widest display face in capitals 0.65, the widest text face 0.52. */
const EM = { title: 0.65, text: 0.53 }, STUB: FontRef = { family: 'Inter Tight', weight: 400 };
const est = (em: number): Measure => (s, f, px, tr) => stubMeasure(s, f, (px * em) / 0.56, tr);
const M_TITLE = est(EM.title), M_TEXT = est(EM.text);
/** Lines of words at a size in a width, or null where a word is wider. */
function lines(m: Measure, s: string, px: number, w: number): number | null {
  const ls = wrap(m, s, STUB, px, 0, w);
  return ls.every((l) => inkW(m(l, STUB, px)) <= w) ? ls.length : null;
}
export const upperOf = (s: string) => s.toLocaleUpperCase('en').trim();
/** The depth a title takes at `px`: four lines at most, or null. */
export const titleDepth = (L: TextLayer, px: number, w: number, most = 4, quick = true): number | null => {
  const s = upperOf(stringOf(L));
  // more ink than so many lines hold, the spaces at their ends left out: no need to wrap it (a long title is asked thousands of times)
  // (wrapping joins the spaces that a person typed in a row, so they are joined before the ink is read)
  if (quick && M_TITLE(s.replace(/\s+/g, ' '), STUB, px).width > most * w + (most + 1) * px) return null;
  const n = lines(M_TITLE, s, px, w);
  return n === null || n > most ? null : n * px * 1.02;
};
/** The depth of any other layer at the text size `t` (a further headline and a subhead at `sub`), or null where a word is too wide. */
function depth(L: TextLayer, w: number, t: number, sub: number, wideSub = false): number | null {
  if (L.level === 'headline') return titleDepth(L, sub, w, 6);
  if (L.level === 'data') {
    const ps = pairsOf(L), wide = (s: string) => inkW(M_TEXT(s, STUB, t));
    if (ps.some((p) => wide(p.k) > w || wide(p.v) > w)) return null;
    const key = Math.max(...ps.map((p) => wide(p.k)));
    return ps.length * t * 1.9 + (ps.some((p) => p.k && p.v && key + t + wide(p.v) > w) ? ps.length * t * 1.25 : 0);
  }
  const px = L.level === 'subhead' ? sub : t, s = stringOf(L).trim();
  // a subhead with one word to a line reads as a list: it has room for ten letters, or for all that it says
  if (wideSub && L.level === 'subhead' && w < 10 * EM.text * px && w < inkW(M_TEXT(s, STUB, px))) return null;
  const n = lines(M_TEXT, s, px, w);
  return n === null ? null : n * px * 1.28;
}
/** The gap between two layers in one field, in text sizes. */
export const DS_GAP = 1;

/** The room text may take in a field: inside its padding, and in 9:16 inside the text zone (spec 3). */
export function innerOf(r: Rect, pad: number, story: boolean): Rect {
  let y0 = r.y + pad, y1 = r.y + r.h - pad;
  if (story) { y0 = Math.max(y0, STORY_TEXT_TOP); y1 = Math.min(y1, STORY_TEXT_BOTTOM); }
  return { x: r.x + pad, y: y0, w: Math.max(0, r.w - 2 * pad), h: Math.max(0, y1 - y0) };
}

// ---------------------------------------------------------------------------------------------------------------
// the plan

const missWeight = (L: TextLayer, lead: boolean) => (lead ? 1000 : L.level === 'headline' ? 100 : L.level === 'subhead' ? 10 : 2);
/** Attempts at a layout before the next one is tried. */
const ATTEMPTS = 70;
const memo = new Map<string, DsPlan>();

export const barOf = (spec: Spec): number | null => { const v = spec.params['layout.bar']; return typeof v === 'number' && Number.isFinite(v) ? Math.max(DS_BAR.min, Math.min(DS_BAR.max, v)) : null; };
export const coloursOf = (spec: Spec): number | null => { const v = spec.params['layout.colours']; return typeof v === 'number' && Number.isFinite(v) ? Math.max(DS_COLOURS.min, Math.min(DS_COLOURS.max, Math.round(v))) : null; };
/** The graphics the design may draw (spec 8.0, the Elements filter). */
export const allowedHere = (spec: Spec) => allowedOf(spec.pick.elements, DS_GRAPHICS);

/** Where the lattice is drawn: the page, or inside the strip the marks need (spec 7.2, 8.14). */
export function gridOf(spec: Spec, W: number, H: number): Rect {
  const s = spec.marks === 'off' ? 0 : Math.round((DS_STRIP * W) / 1080);
  return { x: s, y: s, w: W - 2 * s, h: H - 2 * s };
}

/**
 * The plan of a design for candidate k (spec 8.14): from the layout seed and the words only, so neither the colour nor the
 * type seed moves a bar (9.3). The layout picked, or the stream's; attempts at it until one gives each layer its room and
 * holds the shares; where none does, another layout, by the stream; where none can, the one that misses least.
 */
export function dsPlan(spec: Spec, W: number, H: number, k: number): DsPlan {
  const key = JSON.stringify([spec.seeds.layout, k, spec.format, spec.marks !== 'off', spec.text, spec.pick.layout, spec.pick.motif, spec.pick.elements, barOf(spec), coloursOf(spec), secondDraw(spec, 'layout'), !!photoOf(spec.photo?.id), !!logoOf(spec.logo?.id)]);
  let p = memo.get(key);
  if (!p) { p = make(spec, W, H, k); if (memo.size > 4000) memo.clear(); memo.set(key, p); }
  return p;
}

function make(spec: Spec, W: number, H: number, k: number): DsPlan {
  const base = rng(mix(spec.seeds.layout, 0xde57)), ul = base(), ub = base(), ut = base(), us = base(), ue = base(), un = base();
  const can = allowedHere(spec), motif = spec.pick.motif && can.includes(spec.pick.motif) ? spec.pick.motif : null;
  // `open` is built round the planes and `counter` round the partition: without them, or with another first graphic picked, they are not drawn
  const has = (l: DsLayout) => (l === 'open' ? can.includes('planes') && (!motif || motif === 'planes') : l === 'counter' ? can.includes('partition') && (!motif || motif === 'partition') : true);
  const list = DS_LAYOUTS.filter(has), picked = list.find((l) => l === spec.pick.layout) ?? null;
  const u = k > 0 ? rng(mix(spec.seeds.layout, 0xde00 + k))() : ul;
  const start = picked ?? list[Math.floor(u * list.length)], bar = Math.round(((barOf(spec) ?? DS_BAR.roll[Math.floor(ub * DS_BAR.roll.length)]) * W) / 1080);
  const text = Math.round(W * (0.024 + 0.006 * ut)), set = { bar, text, sub: Math.round(text * (1.4 + 0.6 * us)), lead: 0.94 + 0.08 * ue, n: coloursOf(spec) ?? (un < 0.12 ? 1 : un < 0.5 ? 2 : un < 0.85 ? 3 : 4) };
  const run = (l: DsLayout): { p: DsPlan; w: number } | null => {
    let best: { p: DsPlan; w: number; soft: number } | null = null, last = 0;
    // where the best has not become better for a while, more attempts seldom help
    for (let a = 0; a < ATTEMPTS && !(best && (best.w + best.soft === 0 || a - last > 24)); a++) {
      const got = attempt(spec, W, H, l, set, a, rng(mix(mix(spec.seeds.layout, 0xde30 + Math.max(-1, k) * 131), a * 17 + DS_LAYOUTS.indexOf(l))), !!motif, can.length);
      if (got && (!best || got.w < best.w || (got.w === best.w && got.soft < best.soft))) { best = got; last = a; }
    }
    return best;
  };
  const own = run(start);
  if (own && (own.w === 0 || picked)) return own.p;
  const rest = shuffle(rng(mix(spec.seeds.layout, 0xde60 + Math.max(0, k))), list.filter((l) => l !== start)).map(run).filter((x): x is { p: DsPlan; w: number } => !!x);
  const clean = rest.find((x) => x.w === 0);
  return (clean ?? [own, ...rest].filter((x): x is { p: DsPlan; w: number } => !!x).sort((a, b) => a.w - b.w)[0]).p;
}

interface Set0 { bar: number; text: number; sub: number; lead: number; n: number; }

function attempt(spec: Spec, W: number, H: number, layout: DsLayout, set: Set0, a: number, r: Rng, motif: boolean, graphics: number): { p: DsPlan; w: number; soft: number } | null {
  const G = gridOf(spec, W, H), story = spec.format === '9:16', open = layout === 'open', b = open ? Math.round(span(r, 0.045, 0.065) * W) : set.bar, pad = Math.round(Math.max(1.5 * set.bar, (24 * W) / 1080));
  const layers = spec.text.filter(hasContent), title = layers.find((l) => l.level === 'headline'), rest = layers.filter((l) => l !== title);
  const photo = !!photoOf(spec.photo?.id), logo = !!logoOf(spec.logo?.id), k = W / 1080, second = secondDraw(spec, 'layout');
  // how many fields hold the other layers: each its own, or a few under each other (spec 8.14, levels)
  const nGroup = rest.length ? Math.max(1, Math.min(rest.length, Math.round(1 + r() * Math.min(3, rest.length - 1) + (rest.length > 5 ? 1 : 0)))) : 0;
  // (the planes of `open` and the panel of `counter` are the graphic of the page, picked by hand or not)
  const nGraph = graphics ? (open || layout === 'counter' ? 0 : Math.max(motif ? 1 : 0, ((g) => (g < 0.3 ? 0 : g < 0.78 ? 1 : g < 0.95 ? 2 : 3))(r()))) : (r(), 0);
  const nGrey = ((g) => (g < 0.5 ? 0 : g < 0.85 ? 1 : 2))(r()), spare = r() < 0.5 ? 1 : 0, n = layout === 'frame' && coloursOf(spec) === null ? Math.max(2, set.n) : set.n, nPlanes = open ? whole(r, 2, 4) : 0;
  const L = first(layout, G, b, W, r);
  if (!L) return null;
  const want = (title ? 1 : 0) + nGroup + (photo ? 1 : 0) + (logo ? 1 : 0) + n + nGraph + nPlanes + (layout === 'counter' ? 1 : 0) + (open ? 0 : spare);
  more(L, Math.max(4, want), W, r, a < ATTEMPTS / 2, open ? 11 : DS_MAX.bars);
  if (L.cells.length < 4 || L.cells.length > DS_MAX.fields || (!open && (L.bars.length < 2 || mirrored(L.bars.map((x) => x.r), G)))) return null;
  const fields: DsField[] = L.cells.map((c) => ({ r: c.r, kind: 'ground', hold: 'none', lids: [] })), tag = L.cells.map((c) => c.tag), page = W * H;
  const inner = (f: DsField) => innerOf(f.r, pad, story), free = () => fields.filter((f) => f.hold === 'none' && f.kind === 'ground');
  // w: what it lacks; soft: what only the second draw minds, so it chooses between lattices of one layout and never the layout
  let w = 0, soft = 0;
  const misses: string[] = [], miss = (l: TextLayer, lead = false) => { misses.push(l.id); w += missWeight(l, lead); };
  if (layout === 'counter') fields[tag.indexOf('panel')].hold = 'panel';

  // the title: in the field its layout names, else the largest that holds it; sometimes a tall one, a quarter turn; in `cross`
  // and `counter` sometimes a colour field
  const colourAt = (f: DsField) => area(f.r) <= DS_SHARE.field * page;
  let need = DS_TITLE_NEED[0] * k;
  if (title) {
    let px = need;
    const across = (f: DsField, s = px) => { const I = inner(f), d = titleDepth(title, s, I.w); return d !== null && d <= I.h; };
    const up = (f: DsField) => { const I = inner(f), d = titleDepth(title, px, I.h); return f.r.h > 2 * f.r.w && d !== null && d <= I.w; };
    const by = free().sort((p, q) => area(inner(q)) - area(inner(p)));
    // a long word: the first smaller size that a field holds; the larger that size, the better the lattice
    const step = DS_TITLE_NEED.findIndex((s) => { px = s * k; return by.some((f) => across(f) || up(f)); });
    if (step > 0) w += 20 * step;
    need = px;
    const uTall = r(), uCol = r(), uUp = r();
    const tall = (layout === 'lattice' || layout === 'cross' || layout === 'counter') && uTall < 0.3 ? by.find(up) : undefined;
    const col = !tall && (layout === 'cross' || layout === 'counter') && uCol < 0.3 ? by.find((f) => colourAt(f) && across(f, 0.085 * W)) : undefined;
    const main = fields[tag.indexOf('main')], f = tall ?? col ?? (main && main.hold === 'none' && (across(main) || up(main)) ? main : by.find((x) => across(x) || up(x))) ?? by[0];
    if (!f) return null;
    f.hold = 'text'; f.lead = true; f.lids.push(title.id);
    if (col === f) f.kind = 'colour';
    if (tall === f || (up(f) && (!across(f) || uUp < 0.3))) f.up = true;
    if (step < 0) miss(title, true);
  }
  // the photo: a large field that is not a sliver
  if (photo) {
    const f = free().filter((x) => area(x.r) >= 0.07 * page && Math.max(x.r.w, x.r.h) < 3 * Math.min(x.r.w, x.r.h)).sort((p, q) => area(q.r) - area(p.r))[Math.floor(r() * 1.6)] ?? free().sort((p, q) => Math.min(q.r.w, q.r.h) - Math.min(p.r.w, p.r.h))[0];
    if (!f) return null;
    f.hold = 'photo'; if (area(f.r) < 0.05 * page) w += 5;
  }
  // the other layers, in list order, a few to a field: under the title, or in a field of their own
  let strict = true;
  const lead = fields.find((f) => f.lead), stack = (ls: TextLayer[], x: number) => { let h = 0; for (const [i, l] of ls.entries()) { const d = depth(l, x, set.text, set.sub, strict); if (d === null) return null; h += d + (i ? DS_GAP * set.text : 0); } return h; };
  const under = lead && !lead.up && lead.kind !== 'colour' ? lead : undefined, used = new Map<DsField, TextLayer[]>();
  const holds = (f: DsField, ls: TextLayer[]) => {
    const I = inner(f), got = used.get(f) ?? [], h = stack([...got, ...ls], I.w);
    if (h === null) return false;
    if (f !== under) return h <= I.h * 0.96;
    // the title keeps room to be the largest thing on the page
    const d0 = titleDepth(title!, need, I.w); if (d0 === null) return false;
    const d = Math.min(...[1.7, 1.35].map((s) => titleDepth(title!, need * s, I.w) ?? Infinity), d0 * 1.6);
    return h + d + 1.6 * set.text <= I.h;
  };
  const put = (f: DsField, ls: TextLayer[]) => { used.set(f, [...(used.get(f) ?? []), ...ls]); f.hold = 'text'; const got = [...f.lids, ...ls.map((l) => l.id)]; f.lids = layers.filter((l) => got.includes(l.id)).sort((p, q) => Number(q === title && !!f.lead) - Number(p === title && !!f.lead)).map((l) => l.id); };
  const parts: TextLayer[][] = [];
  if (nGroup) { const ends = shuffle(r, Array.from({ length: rest.length - 1 }, (_, i) => i + 1)).slice(0, nGroup - 1).sort((p, q) => p - q); [0, ...ends].forEach((s, i) => parts.push(rest.slice(s, ends[i] ?? rest.length))); }
  const place = (ls: TextLayer[]): boolean => {
    const own = free().filter((f) => holds(f, ls)).sort((p, q) => area(p.r) - area(q.r));
    // the smaller fields first: a caption alone in a wide white field is lost there
    const f = under && holds(under, ls) && r() < 0.4 ? under : own.length ? own[Math.floor(r() * r() * own.length)] : under && holds(under, ls) ? under : undefined;
    if (f) put(f, ls);
    return !!f;
  };
  for (const ls of parts.sort((p, q) => (stack(q, 0.4 * W) ?? 9e9) - (stack(p, 0.4 * W) ?? 9e9))) {
    strict = true;
    if (place(ls)) continue;
    strict = false;
    if (place(ls)) continue;
    for (const l of ls) if (!place([l])) {
      const g = [...used.keys()].find((f) => f !== under && holds(f, [l]));
      if (g) { put(g, [l]); continue; }
      const f = [...free(), ...used.keys()].sort((p, q) => area(inner(q)) / (1 + 2 * (used.get(q)?.length ?? 0)) - area(inner(p)) / (1 + 2 * (used.get(p)?.length ?? 0)))[0] ?? under;
      miss(l); if (f) put(f, [l]);
    }
  }
  // the logo: an empty ground field that holds it at the middle size, or near it
  if (logo) { const f = free().filter((x) => { const I = inner(x); return I.w >= 0.24 * W && I.h >= 0.12 * W; }).sort((p, q) => area(p.r) - area(q.r))[0]; if (f) f.hold = 'logo'; else w += 4; }

  // `open`: the planes' boxes, the largest free ones
  if (open) { const fs = free().filter((f) => Math.min(f.r.w, f.r.h) >= 0.16 * W).sort((p, q) => area(q.r) - area(p.r)).slice(0, nPlanes); if (fs.length < 2) return null; for (const f of fs) f.hold = 'planes'; }

  // the colour fields: first those in a story zone, in a frame's corners, in a narrow column, along the page's edge
  const edge = (f: DsField) => Number(f.r.x <= G.x) + Number(f.r.y <= G.y) + Number(f.r.x + f.r.w >= G.x + G.w - 1) + Number(f.r.y + f.r.h >= G.y + G.h - 1);
  const zone = (f: DsField) => story && (f.r.y + f.r.h <= STORY_TEXT_TOP || f.r.y >= STORY_TEXT_BOTTOM), tagOf = (f: DsField) => tag[fields.indexOf(f)];
  const score = (f: DsField) => (zone(f) ? 1.2 : 0) + (tagOf(f) === 'corner' || tagOf(f) === 'narrow' ? 1.5 : 0) + 0.25 * Math.min(2, edge(f)) + r();
  const colour = fields.filter((f) => f.kind === 'colour'), sum = () => colour.reduce((s, f) => s + area(f.r), 0);
  // what the graphics colour counts too: the planes and the panel are known now, the others are held to what is left
  const inked = () => fields.reduce((s, f) => s + (f.hold === 'planes' ? INKED.planes : f.hold === 'panel' ? INKED.panel : f.hold === 'graphic' ? INKED.graphic : 0) * area(f.r), 0);
  const den = page - fields.filter((f) => f.hold === 'photo').reduce((s, f) => s + area(f.r), 0);
  // a title's colour field was taken before the photo had its field
  if (sum() > DS_SHARE.field * den) return null;
  for (const f of free().map((x) => ({ f: x, s: score(x) })).sort((p, q) => q.s - p.s).map((x) => x.f)) {
    if (colour.length >= n) break;
    if (area(f.r) > DS_SHARE.field * den || sum() + inked() + area(f.r) > DS_SHARE.colour * den) continue;
    f.kind = 'colour'; colour.push(f);
    if (!colourings(colour.map((x) => x.r), open ? [] : L.bars).length) { f.kind = 'ground'; colour.pop(); }
  }
  if (!colour.length) return null;
  if (colour.length < n) w += coloursOf(spec) === null ? 0 : 0.5;
  // a colour rectangle of `open` stands free: smaller than its box, on one of its corners
  // and off the page's edge, as the boxes of the planes do: every piece of this page stands alone
  if (open) for (const f of fields) if (f.kind === 'colour' || f.hold === 'planes') {
    const x0 = Math.max(f.r.x, G.x + pad), y0 = Math.max(f.r.y, G.y + pad), q = { x: x0, y: y0, w: Math.min(f.r.x + f.r.w, G.x + G.w - pad) - x0, h: Math.min(f.r.y + f.r.h, G.y + G.h - pad) - y0 };
    if (f.hold === 'planes') { f.r = q; continue; }
    const side = (v: number) => Math.round(Math.min(v, Math.max(0.05 * W, Math.min(v * span(r, 0.5, 1), 0.36 * W)))), wq = side(q.w), hq = side(q.h), x = r() < 0.5, y = r() < 0.5;
    f.r = { x: x ? q.x : q.x + q.w - wq, y: y ? q.y : q.y + q.h - hq, w: wq, h: hq };
  }

  // the graphics: fields with room for one, the larger first, but none over a fifth of the page: the white leads there too
  const gs = free().filter((f) => area(f.r) <= DS_SHARE.field * page && Math.min(f.r.w, f.r.h) - 2 * pad >= 0.1 * W && Math.max(f.r.w, f.r.h) < 4.5 * Math.min(f.r.w, f.r.h)).map((f) => ({ f, s: area(f.r) / page + 0.3 * r() })).sort((p, q) => q.s - p.s).slice(0, nGraph);
  if (motif && !open && layout !== 'counter' && !gs.length) return null;
  for (const { f } of gs) { f.hold = 'graphic'; if (sum() + inked() > DS_SHARE.colour * den && !(motif && f === gs[0].f)) f.hold = 'none'; }

  // the grey fields, among those with nothing, with text or with a graphic, while enough of the page stays ground
  const lattice = open ? 0 : area(G) - L.cells.reduce((s, c) => s + area(c.r), 0);
  const ground = () => (den - lattice - fields.reduce((s, f) => s + (f.kind === 'ground' || f.hold === 'photo' ? 0 : area(f.r)), 0) - inked()) / den;
  // what the title's ink takes of the ground, about (the second draw: most of its faces are heavy)
  const widest = title ? Math.max(1, ...upperOf(stringOf(title)).split(/\s+/).map((s) => inkW(M_TITLE(s, STUB, 100)))) : 1;
  const inkOf = () => { if (!second || !title || !lead || lead.kind === 'colour') return 0; const I = inner(lead), [x, y] = lead.up ? [I.h, I.w] : [I.w, I.h], h = Math.min(y, titleDepth(title, Math.min((x / widest) * 98, y), x) ?? y); return (DS_INK * x * h) / den; };
  // (three of the style's palettes have a grey for an accent: where the bars leave a colour field no other accent, it is one of the two)
  const forced = Math.min(...colourings(colour.map((x) => x.r), open ? [] : L.bars).map((c) => Math.min(...[0, 1, 2].map((v) => c.filter((x) => x === v).length))));
  if (!open) for (const f of shuffle(r, fields.filter((x) => x.kind === 'ground' && ['none', 'text', 'graphic'].includes(x.hold) && !(x.lead && r() < 0.8))).sort((p, q) => Number(zone(q) && q.hold === 'none') - Number(zone(p) && p.hold === 'none')).slice(0, Math.min(nGrey, DS_SHARE.grey - forced))) { f.kind = 'tint'; if (ground() - inkOf() < DS_SHARE.ground + 0.02) f.kind = 'ground'; }
  if (ground() < DS_SHARE.ground) return null;
  // white leads, but an empty field of a third of the page beside a small title reads as a hole
  if (!open && fields.some((f) => f.kind === 'ground' && f.hold === 'none' && area(f.r) > 0.28 * page)) w += 0.3;
  // so does the white under some small lines, or under the text in the title's field
  if (!open) for (const [f, ls] of used) if (f !== lead && (inner(f).h - (stack(ls, inner(f).w) ?? 0)) * f.r.w > 0.2 * page) w += 0.25;
  // the same paper under small lines in a field of their own, and in a field with nothing
  if (second && !open) for (const f of fields) if (f !== lead && f.kind === 'ground' && (f.hold === 'none' || f.hold === 'text')) {
    const bare = f.hold === 'none' ? area(f.r) / page - 0.06 : ((inner(f).h - (stack(used.get(f) ?? [], inner(f).w) ?? 0)) * f.r.w) / page;
    if (bare > DS_BARE) soft += 0.4 + 2 * (bare - DS_BARE);
  }
  if (lead && !lead.up && lead.kind !== 'colour') {
    const I = inner(lead), px = Math.min((I.w / widest) * 100, I.h), used0 = (titleDepth(title!, px * 0.98, I.w) ?? 0) + (stack(used.get(lead) ?? [], I.w) ?? 0);
    // (the second draw asks for less of it, and prefers another lattice more)
    const bare = ((I.h - used0) * lead.r.w) / page;
    if (!second) { if (bare > 0.24) w += 0.2; } else if (bare > DS_BARE) soft += 0.4 + 2 * (bare - DS_BARE);
    // not at the title's cost: a small field has less empty paper, and a long word is small in it
    if (second) soft += Math.max(0, 64 * k - (I.w / widest) * 100) / (16 * k);
  }
  // `open` has no lattice, so its boxes are what must not mirror; its empty boxes are the page, not fields
  const kept = open ? fields.filter((f) => f.hold !== 'none' || f.kind !== 'ground') : fields;
  if (open && mirrored(kept.map((f) => f.r), G)) return null;
  // a title on a colour is seldom drawn as it is: its page may have more white
  if (lead && lead.kind === 'colour') soft = Math.max(0, soft - DS_SELDOM);
  return { w, soft, p: { layout, bar: set.bar, bars: open ? [] : L.bars, fields: kept, grid: G, pad, text: set.text, sub: set.sub, lead: set.lead, misses, ...(second ? { second } : {}) } };
}

// ---------------------------------------------------------------------------------------------------------------
// the colours of the fields (the colour stream)

/** Every way to give the fields the three accents (0, 1, 2) so that no two that share a bar have the same (spec 8.14). */
export function colourings(rs: readonly Rect[], bars: readonly DsBar[]): number[][] {
  const next = rs.map((a, i) => rs.map((b, j) => (j < i && shareBar(a, b, bars) ? j : -1)).filter((j) => j >= 0));
  let out: number[][] = [[]];
  for (let i = 0; i < rs.length; i++) out = out.flatMap((c) => [0, 1, 2].filter((v) => next[i].every((j) => c[j] !== v)).map((v) => [...c, v]));
  return out;
}
/** One of the style's three accents in a form: its colour, and the recipe where it is mixed (spec 5: an edit mixes it again). */
export interface Accent { hex: string; mix?: Mix; }
/** How far two colours are apart, 0 to 255: under `APART` one is taken for the other in a flat field. */
const apart = (a: string, b: string) => { const p = parseHex(a), q = parseHex(b); return Math.max(...p.map((v, i) => Math.abs(v - q[i]))); }, APART = 40;
export const isGrey = (hex: string) => { const p = parseHex(hex); return Math.max(...p) - Math.min(...p) < 20; };
const accentMemo = new WeakMap<Form, Accent[]>();
/**
 * The three accents of a form: its own, where each is a colour apart from the others, the page and the bars. A palette of the
 * library can have fewer (5.1): the places left take greys mixed from ground and ink, as three of the style's own palettes
 * have a grey in a role, so two fields on one bar never have one colour and no field is lost in the bars.
 */
export function accentsIn(P: Form): Accent[] {
  let out = accentMemo.get(P);
  if (out) return out;
  out = [];
  const free = (c: string) => apart(c, P.ground) >= APART && apart(c, P.ink) >= APART && out!.every((x) => apart(x.hex, c) >= APART);
  for (const c of [P.accent, P.accent2, P.accent3]) if (c && free(c)) out.push({ hex: c });
  // the grey that is farthest from all that is there, each time
  while (out.length < 3) {
    const all = [P.ground, P.ink, ...out.map((x) => x.hex)], far = (k: number) => Math.min(...all.map((c) => apart(c, mixHex(P.ground, P.ink, k))));
    const k = Array.from({ length: 13 }, (_, i) => 0.2 + 0.05 * i).reduce((a, b) => (far(b) > far(a) + 1e-9 ? b : a));
    out.push({ hex: mixHex(P.ground, P.ink, k), mix: { a: P.ground, b: P.ink, k } });
  }
  accentMemo.set(P, out);
  return out;
}

/**
 * Which accent each field takes (-1: none), from the colour seed, the plan and the palette. Of the ways that the bars allow,
 * those where a title on a colour reads with no plate, then those with at most two grey fields in all and a colour that is no
 * grey, then those with more than one accent.
 */
export function accentsOf(p: DsPlan, P: Form, colourSeed: number): number[] {
  const at = p.fields.map((f, i) => (f.kind === 'colour' ? i : -1)).filter((i) => i >= 0), A = accentsIn(P), grey = A.map((a) => isGrey(a.hex)), tints = p.fields.filter((f) => f.kind === 'tint').length, lead = at.findIndex((i) => p.fields[i].lead);
  let pool = colourings(at.map((i) => p.fields[i].r), p.bars);
  const keep = (ok: (c: number[]) => boolean) => { const l = pool.filter(ok); if (l.length) pool = l; };
  if (lead >= 0) keep((c) => reads(A[c[lead]].hex, P));
  keep((c) => c.some((v) => !grey[v]));
  keep((c) => c.filter((v) => grey[v]).length + tints <= DS_SHARE.grey);
  keep((c) => new Set(c).size >= Math.min(2, c.length));
  const got = pool[Math.floor(rng(mix(colourSeed, 0xde90))() * pool.length)] ?? [];
  return p.fields.map((_, i) => (at.includes(i) ? got[at.indexOf(i)] ?? 0 : -1));
}
/** A large title reads on this colour in ink or in the ground (spec 5: 3:1). */
const reads = (hex: string, P: Form) => Math.max(contrast(P.ink, hex), contrast(P.ground, hex)) >= 3;
/** What each field is filled with in this form, and the colour a text takes on it: the first of ink and ground that meets the contrast rule at that size (spec 8, "Text on a colour"). */
export function fieldFills(p: DsPlan, P: Form, colourSeed: number): { fill: string; mixed?: Mix; accent: number; ink: (need: number) => string }[] {
  const acc = accentsOf(p, P, colourSeed), A = accentsIn(P), grey = greyOf(P), ku = [0.32, 0.24, 0.16].find((k) => reads(mixHex(P.ground, P.ink, k), P)) ?? 0.1, under: Accent = { hex: mixHex(P.ground, P.ink, ku), mix: { a: P.ground, b: P.ink, k: ku } };
  return p.fields.map((f, i) => {
    // (no accent of the palette takes a title: a light grey does)
    const own = f.kind === 'colour' ? (f.lead && !reads(A[acc[i]].hex, P) ? under : A[acc[i]]) : f.kind === 'tint' ? { hex: grey.hex, mix: grey.mix } : { hex: P.ground };
    const fill = own.hex;
    return { fill, accent: acc[i], ...(own.mix ? { mixed: own.mix } : {}), ink: (need) => (contrast(P.ink, fill) >= need ? P.ink : contrast(P.ground, fill) >= need ? P.ground : contrast(P.ink, fill) >= contrast(P.ground, fill) ? P.ink : P.ground) };
  });
}
