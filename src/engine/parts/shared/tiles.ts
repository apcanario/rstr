/**
 * Tiles (spec 8.12, row R38): what its five parts share. Pure functions of the spec and the streams, no part's
 * internals: the module list and its counts (spec 3 `pick.modules`), the grid, the eight tilings and the cut rule, the
 * need of each text module (read from the words on the stub measure, never the faces: spec 9.3), which module takes
 * which tile, and the field of each tile (the colour stream). The layout part plans with them, ground, type and
 * graphics read the plan's tiles and the fields.
 */
import type { Form, Palette } from '../../../data/palettes/types';
import { TILES } from '../../../data/palettes/tiles';
import { libraryPalette } from '../../../data/palettes/library';
import { STORY_TEXT_BOTTOM, STORY_TEXT_TOP } from '../../formats';
import type { Rect } from '../../geom';
import { stubMeasure } from '../../measure';
import { mix, rng, shuffle, type Rng } from '../../rng';
import type { FontRef } from '../../scene';
import { hasContent, MODULE_MAX, pairsOf, stringOf, type Level, type Modules, type Spec, type TextLayer } from '../../spec';
import { wrap, inkW } from '../../text';
import { drawsNew } from '../../draws';
import { logoOf } from '../../logo';
import { photosOf } from '../../photo';

export const TILE_COLS = 6;
/** Rows of the grid (spec 8.12): 6 in 1:1, 8 in 3:4 and A, 10 in 9:16. */
export const TILE_ROWS: Record<string, number> = { '1:1': 6, '3:4': 8, A: 8, '9:16': 10 };
/** The strip the marks need round the tiling where marks are on (spec 8.12, 7.2), px at 1080. */
export const MARK_STRIP = 80;
/** The least size of any text (spec 8.12, 9.2), px at 1080. */
export const TILE_MIN = 24;
/** The size a lead title's need is read at (px at 1080): the title is set larger where its tile allows. */
export const TITLE_NEED = 72;
/** A further title's need, smaller: it takes the next largest tile. */
export const TITLE2_NEED = 56;
/** Each level's statement sizes at 1080 (spec 8.12): the range the type part sets in where the tile allows. */
export const STATEMENT_SIZE: Record<Exclude<Level, 'headline' | 'data'>, [number, number]> = { subhead: [44, 64], body: [30, 38], label: [24, 28], caption: [24, 28] };
/** List rows and figure values (spec 8.12), px at 1080. */
export const LIST_SIZE: [number, number] = [26, 36];
export const FIGURE_SIZE: [number, number] = [120, 220];
export const KEY_SIZE: [number, number] = [24, 28];
export { TILE_LAYOUTS, TILES_GRAPHICS, type TileLayout } from './tiles-lists';
import { TILE_LAYOUTS, type TileLayout } from './tiles-lists';

// ---------------------------------------------------------------------------------------------------------------
// modules

export type ModuleKind = 'title' | 'statement' | 'list' | 'figure' | 'graphic' | 'photo' | 'colour';
export const TEXT_KINDS: ModuleKind[] = ['title', 'statement', 'list', 'figure'];
/** One module (spec 8.12): its kind, and for a text module the layer it sets. */
export interface Mod { kind: ModuleKind; lid?: string; level?: Level; lead?: boolean; }

/** The text modules: every layer that is on and has words, in list order (spec 8.12); the first headline leads. */
export function textModules(layers: readonly TextLayer[]): Mod[] {
  let lead = false;
  return layers.filter(hasContent).map((L) => {
    if (L.level === 'headline') { const m: Mod = { kind: 'title', lid: L.id, level: L.level, ...(lead ? {} : { lead: true }) }; lead = true; return m; }
    if (L.level === 'data') return { kind: pairsOf(L).length >= 3 ? 'list' : 'figure', lid: L.id, level: L.level };
    return { kind: 'statement', lid: L.id, level: L.level };
  });
}

/** The most modules a design has (spec 8.12), and the fewest. */
export const MODULES_MAX = 9, MODULES_MIN = 3;

/**
 * The counts of the other three kinds (spec 8.12): `pick.modules` where set, else the layout stream's (five to eight
 * modules: one photo module per photo (R39: up to four; none without), one to three graphic, the rest colour; with a logo, at
 * least one colour module). Over nine with the
 * text, colour modules are left out first, then graphic, then photo; under three, colour modules are added. `r` is
 * drawn twice whatever is set, so a pick moves nothing else.
 */
export function moduleCounts(spec: Spec, nText: number, r: Rng): Modules {
  const ug = r(), ut = r();
  let m: Modules;
  const set = spec.pick.modules;
  if (set) m = { ...set };
  else {
    const photo = photosOf(spec).length, graphic = 1 + Math.floor(ug * 3), target = 5 + Math.floor(ut * 4);
    m = { graphic, photo, colour: Math.max(0, Math.min(MODULE_MAX.colour, target - nText - photo - graphic)) };
    // a design with little text still reaches five where the graphic modules can make it up
    const short = 5 - (nText + m.photo + m.graphic + m.colour);
    if (short > 0) m.graphic = Math.min(MODULE_MAX.graphic, m.graphic + short);
  }
  const out = fitCounts(m, nText);
  // a logo sits in a colour tile (spec 8.12, review R38 S2): with a logo and the stream's counts, a design with no colour
  // module gets one, within nine (a graphic module gives way where it would make ten). Counts picked by hand stand. Only a
  // logo on this phone counts: one that is not draws as if the design had none (8.10)
  if (!set && logoOf(spec.logo?.id) && out.colour === 0) {
    if (nText + out.graphic + out.photo < MODULES_MAX) out.colour = 1;
    else if (out.graphic > 0) { out.graphic--; out.colour = 1; }
  }
  return out;
}

/** The spec 8.12 rule on totals: over nine drop colour, then graphic, then photo; under three add colour. Pure. */
export function fitCounts(m0: Modules, nText: number): Modules {
  const m = { ...m0 };
  for (const k of ['colour', 'graphic', 'photo'] as const) while (nText + m.graphic + m.photo + m.colour > MODULES_MAX && m[k] > 0) m[k]--;
  while (nText + m.graphic + m.photo + m.colour < MODULES_MIN) m.colour++;
  return m;
}

/** Every module of a design: the text modules, then photo, graphic and colour modules. */
export function modulesOf(spec: Spec, r: Rng): { mods: Mod[]; counts: Modules } {
  const text = textModules(spec.text), counts = moduleCounts(spec, text.length, r);
  const mods: Mod[] = [...text];
  for (let i = 0; i < counts.photo; i++) mods.push({ kind: 'photo' });
  for (let i = 0; i < counts.graphic; i++) mods.push({ kind: 'graphic' });
  for (let i = 0; i < counts.colour; i++) mods.push({ kind: 'colour' });
  return { mods, counts };
}

// ---------------------------------------------------------------------------------------------------------------
// the grid and the tilings

/** A tile in grid cells. */
export interface Cell { x: number; y: number; w: number; h: number; }
const area = (c: Cell) => c.w * c.h;

/** Where the tiling is drawn: the canvas, or inside the strip the marks need (spec 8.12). */
export function gridRect(spec: Spec, W: number, H: number): Rect {
  if (spec.marks === 'off') return { x: 0, y: 0, w: W, h: H };
  const s = Math.round((MARK_STRIP * W) / 1080);
  return { x: s, y: s, w: W - 2 * s, h: H - 2 * s };
}
/** A tile's rectangle in px: edges rounded once, so neighbours share them exactly and the tiles cover the grid. */
export function cellRect(c: Cell, G: Rect, rows: number): Rect {
  const ex = (i: number) => Math.round(G.x + (G.w * i) / TILE_COLS), ey = (j: number) => Math.round(G.y + (G.h * j) / rows);
  const x = ex(c.x), y = ey(c.y);
  return { x, y, w: ex(c.x + c.w) - x, h: ey(c.y + c.h) - y };
}
/** The padding of a tile that holds text (spec 8.12): a quarter of a cell's width. */
export const padOf = (G: Rect) => G.w / TILE_COLS / 4;

/** The room text may take in a tile: inside its padding, and in 9:16 inside the text zone (spec 3). */
export function innerOf(r: Rect, pad: number, story: boolean): Rect {
  let y0 = r.y + pad, y1 = r.y + r.h - pad;
  if (story) { y0 = Math.max(y0, STORY_TEXT_TOP); y1 = Math.min(y1, STORY_TEXT_BOTTOM); }
  return { x: r.x + pad, y: y0, w: Math.max(0, r.w - 2 * pad), h: Math.max(0, y1 - y0) };
}

const between = (r: Rng, a: number, b: number) => a + Math.floor(r() * (b - a + 1));

/**
 * Cut the regions in two, again and again, along grid lines, until there are n (spec 8.12): each time one of the two
 * largest regions that can still be cut, across or down (`dir`), at a line that leaves both parts 2 cells or more.
 * Null where n cannot be reached.
 */
export function cutTo(regions: Cell[], n: number, r: Rng, dir: 'free' | 'across' = 'free'): Cell[] | null {
  const out = regions.map((c) => ({ ...c }));
  while (out.length < n) {
    const can = out.filter((c) => c.h >= 4 || (dir === 'free' && c.w >= 4)).sort((a, b) => area(b) - area(a) || a.y - b.y || a.x - b.x);
    if (!can.length) return null;
    const c = can[r() < 0.7 || can.length < 2 ? 0 : 1];
    out.splice(out.indexOf(c), 1);
    const down = dir === 'free' && c.w >= 4 && (c.h < 4 || r() < c.w / (c.w + c.h * 0.75));
    if (down) { const k = between(r, 2, c.w - 2); out.push({ x: c.x, y: c.y, w: k, h: c.h }, { x: c.x + k, y: c.y, w: c.w - k, h: c.h }); }
    else { const k = between(r, 2, c.h - 2); out.push({ x: c.x, y: c.y, w: c.w, h: k }, { x: c.x, y: c.y + k, w: c.w, h: c.h - k }); }
  }
  return out;
}

/** A random split of `total` into `parts` whole numbers of `min` or more (null where it cannot). */
function parts(total: number, k: number, min: number, r: Rng): number[] | null {
  if (k * min > total || k < 1) return null;
  const out = Array(k).fill(min);
  for (let left = total - k * min; left > 0; left--) out[Math.floor(r() * k)]++;
  return out;
}

/** One tiling: the tiles, and which is the lead title's (its fixed cut, or the largest). */
export interface Tiling { cells: Cell[]; title: number; }

/** The largest tile, the first of equals in reading order. */
export const largest = (cells: Cell[]) => cells.reduce((b, c, i) => (area(c) > area(cells[b]) || (area(c) === area(cells[b]) && (c.y < cells[b].y || (c.y === cells[b].y && c.x < cells[b].x))) ? i : b), 0);

/**
 * One attempt at a layout's tiling of n tiles on a grid of R rows (spec 8.12), from the stream; null where this
 * attempt cannot make n. `wide`: `columns` merges two neighbour columns into one of 4. `broad`: a spine of 4 columns too.
 */
export function tile(layout: TileLayout, n: number, R: number, r: Rng, wide = false, broad = false): Tiling | null {
  const C = TILE_COLS;
  if (n === 1) return { cells: [{ x: 0, y: 0, w: C, h: R }], title: 0 };
  switch (layout) {
    case 'head': case 'foot': {
      const th = between(r, 2, Math.min(4, R - 2)), top = layout === 'head';
      const T: Cell = { x: 0, y: top ? 0 : R - th, w: C, h: th };
      const rest = cutTo([{ x: 0, y: top ? th : 0, w: C, h: R - th }], n - 1, r);
      return rest ? { cells: [T, ...rest], title: 0 } : null;
    }
    case 'head-side': {
      if (n < 3) return null;
      const th = between(r, 2, Math.min(4, R - 2)), right = r() < 0.5;
      const T: Cell = { x: right ? 2 : 0, y: 0, w: 4, h: th }, S: Cell = { x: right ? 0 : 4, y: 0, w: 2, h: th };
      const rest = cutTo([{ x: 0, y: th, w: C, h: R - th }], n - 2, r);
      return rest ? { cells: [T, S, ...rest], title: 0 } : null;
    }
    case 'band': {
      if (n < 3) return null;
      const th = between(r, 2, Math.min(3, R - 4)), a = between(r, 2, R - th - 2);
      const T: Cell = { x: 0, y: a, w: C, h: th };
      const rest = cutTo([{ x: 0, y: 0, w: C, h: a }, { x: 0, y: a + th, w: C, h: R - a - th }], n - 1, r);
      return rest ? { cells: [T, ...rest], title: 0 } : null;
    }
    case 'spine': {
      const tw = broad ? between(r, 2, 4) : r() < 0.5 ? 2 : 3, right = r() < 0.4;
      const T: Cell = { x: right ? C - tw : 0, y: 0, w: tw, h: R };
      const rest = cutTo([{ x: right ? 0 : tw, y: 0, w: C - tw, h: R }], n - 1, r);
      return rest ? { cells: [T, ...rest], title: 0 } : null;
    }
    case 'columns': {
      if (n < 4) return null;
      const th = between(r, 2, Math.min(4, R - 2)), hr = R - th;
      const T: Cell = { x: 0, y: 0, w: C, h: th };
      const segs: Cell[] = [], cells: Cell[] = [T];
      if (wide) {
        // two neighbour columns merged into one of 4 over a span of rows; what is left of them above and below is cut
        // across like the third column
        if (hr < 2) return null;
        const pair = r() < 0.5 ? 0 : 2, hs = between(r, 2, Math.min(4, hr)), gaps = [0, ...(hr - hs >= 2 ? [hr - hs] : []), ...(hr - hs >= 4 ? Array.from({ length: hr - hs - 3 }, (_, i) => i + 2) : [])];
        const y0 = th + gaps[Math.floor(r() * gaps.length)];
        cells.push({ x: pair, y: y0, w: 4, h: hs });
        for (const x of [pair, pair + 2]) {
          if (y0 - th >= 2) segs.push({ x, y: th, w: 2, h: y0 - th });
          if (R - y0 - hs >= 2) segs.push({ x, y: y0 + hs, w: 2, h: R - y0 - hs });
        }
        segs.push({ x: pair === 0 ? 4 : 0, y: th, w: 2, h: hr });
      } else for (let x = 0; x < C; x += 2) segs.push({ x, y: th, w: 2, h: hr });
      const rest = cutTo(segs, n - cells.length, r, 'across');
      return rest ? { cells: [...cells, ...rest], title: 0 } : null;
    }
    case 'rows': {
      // full-width bands, each whole or cut once into two
      const lo = Math.ceil(n / 2), hi = Math.min(n, Math.floor(R / 2));
      if (lo > hi) return null;
      const b = between(r, lo, hi), hs = parts(R, b, 2, r);
      if (!hs) return null;
      const split = new Set(shuffle(r, Array.from({ length: b }, (_, i) => i)).slice(0, n - b));
      const cells: Cell[] = [];
      let y = 0;
      hs.forEach((h, i) => {
        if (split.has(i)) { const k = between(r, 2, C - 2); cells.push({ x: 0, y, w: k, h }, { x: k, y, w: C - k, h }); }
        else cells.push({ x: 0, y, w: C, h });
        y += h;
      });
      return { cells, title: largest(cells) };
    }
    case 'mosaic': {
      const cells = cutTo([{ x: 0, y: 0, w: C, h: R }], n, r);
      return cells ? { cells, title: largest(cells) } : null;
    }
  }
}

/** Valid: n tiles of 2 by 2 or more that cover the grid exactly with no overlap, the lead title's the largest. */
export function validTiling(t: Tiling, n: number, R: number): boolean {
  if (t.cells.length !== n) return false;
  const grid = new Uint8Array(TILE_COLS * R);
  for (const c of t.cells) {
    if (c.w < 2 || c.h < 2 || c.x < 0 || c.y < 0 || c.x + c.w > TILE_COLS || c.y + c.h > R) return false;
    for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) if (grid[y * TILE_COLS + x]++) return false;
  }
  if (grid.some((v) => v !== 1)) return false;
  const a = area(t.cells[t.title]);
  return t.cells.every((c) => area(c) <= a);
}

/** Tiles that share an edge (not only a corner). */
export function adjacent(a: Rect, b: Rect): boolean {
  const ov = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > 0.5;
  const tx = Math.abs(a.x + a.w - b.x) < 0.5 || Math.abs(b.x + b.w - a.x) < 0.5, ty = Math.abs(a.y + a.h - b.y) < 0.5 || Math.abs(b.y + b.h - a.y) < 0.5;
  return (tx && ov(a.y, a.y + a.h, b.y, b.y + b.h)) || (ty && ov(a.x, a.x + a.w, b.x, b.x + b.w));
}

// ---------------------------------------------------------------------------------------------------------------
// needs: whether a text module's words fit a tile, read on the stub measure (spec 8.12, 9.3: never the faces)

const STUB_DISPLAY: FontRef = { family: 'Anton', weight: 400 };
const STUB_TEXT: FontRef = { family: 'Instrument Serif', weight: 400 };
/** The words a module sets: a title in the case it is drawn, a statement as typed; a data layer's pairs. */
export const titleText = (s: string, kase: unknown) => (kase === 'typed' ? s : kase === 'lower' ? s.toLocaleLowerCase('en') : s.toLocaleUpperCase('en'));

/** The words of a spine, one to a line: in a new design a phrase of Japanese and not each letter (item 042). */
export const spineWords = (s: string, whole: boolean): string[] => (whole && hasJp(s) ? wholeOf(s) : wordsOf(s)).map(bare);

/** Lines of words at a size in a width, and whether every word fits on a line. */
function lines(s: string, f: FontRef, px: number, w: number): { n: number; ok: boolean } {
  const ls = wrap(stubMeasure, s, f, px, 0, w);
  return { n: ls.length, ok: ls.every((l) => inkW(stubMeasure(l, f, px)) <= w) };
}

/**
 * Whether a module's words fit room `I` at its need (px at 1080, scaled by k): a title at TITLE_NEED in four lines at
 * most (spine: a word a line), a statement at its level's least size, a list's rows at LIST_SIZE's least, a figure's
 * values at FIGURE_SIZE's least side by side. On the stub measure: the same words give the same need whatever the
 * pairing.
 */
export function fits(mod: Mod, L: TextLayer | undefined, I: Rect, k: number, o: { spine?: boolean; kase?: unknown; whole?: boolean } = {}): boolean {
  if (!L || I.w <= 0 || I.h <= 0) return false;
  if (mod.kind === 'title') {
    const px = (mod.lead ? TITLE_NEED : TITLE2_NEED) * k, s = titleText(stringOf(L), o.kase);
    if (o.spine) {
      const ws = spineWords(s, !!o.whole);
      return ws.every((w) => inkW(stubMeasure(w, STUB_DISPLAY, px)) <= I.w) && ws.length * px * 0.95 <= I.h;
    }
    const l = lines(s, STUB_DISPLAY, px, I.w);
    return l.ok && l.n <= 4 && l.n * px * 0.95 <= I.h;
  }
  if (mod.kind === 'statement') {
    const px = STATEMENT_SIZE[L.level as keyof typeof STATEMENT_SIZE][0] * k, l = lines(stringOf(L), STUB_TEXT, px, I.w);
    return l.ok && l.n * px * 1.25 <= I.h;
  }
  const pairs = pairsOf(L);
  if (mod.kind === 'list') {
    const px = LIST_SIZE[0] * k;
    const rows = pairs.map((p) => (inkW(stubMeasure(p.k, STUB_TEXT, px)) + px + inkW(stubMeasure(p.v, STUB_TEXT, px)) <= I.w ? 1 : 2));
    return pairs.every((p) => inkW(stubMeasure(p.v, STUB_TEXT, px)) <= I.w && inkW(stubMeasure(p.k, STUB_TEXT, px)) <= I.w) && rows.reduce((a, b) => a + b, 0) * px * 1.3 + (pairs.length - 1) * px * 0.9 <= I.h;
  }
  // figure: values side by side, each in its column, the keys under them, read with the type part's own geometry
  // (review R38 S1: the need used to underestimate it, and the setter then fell far under 120 px)
  const g = figureGeometry(I.w, k, pairs.length > 1);
  const vm = pairs.map((p) => stubMeasure(p.v.trim() || ' ', STUB_TEXT, g.px)), km = pairs.map((p) => stubMeasure(p.k.trim() || ' ', STUB_TEXT, g.kp));
  if (vm.some((x) => inkW(x) > g.col) || km.some((x) => inkW(x) > g.col)) return false;
  const keys = pairs.some((p) => p.k.trim());
  const h = Math.max(...vm.map((x) => x.ascent)) + Math.max(...vm.map((x) => x.descent)) + (keys ? g.gapY + Math.max(...km.map((x) => x.ascent)) + Math.max(...km.map((x) => x.descent)) : 0);
  return h <= I.h;
}

/** The least share of its tile's room that a lead title fills in a new design (Pedro, 25 Dec 2026: "Yes, but bigger titles"). */
export const TITLE_FILL = 0.4;
/** The same for a spine: a word to a line down the whole page never fills more, and under it the column is too narrow. */
export const SPINE_FILL = 0.25;
/** The share of a tile (`all`, in its padding) that a title set in room `I` fills, set as the type part sets it, on the stub measure (9.3: never a face). */
export function titleFill(L: TextLayer | undefined, I: Rect, all: Rect, k: number, o: { spine?: boolean; kase?: unknown; lead: number }): number {
  if (!L || I.w <= 0 || I.h <= 0) return 0;
  const s = titleText(stringOf(L), o.kase).trim(), words = o.spine ? spineWords(s, true) : null;
  for (let px = Math.min(I.h / 0.7, I.w * 1.2); px >= TILE_MIN * k; px *= 0.94) {
    const ls = words ?? wrap(stubMeasure, s, STUB_DISPLAY, px, 0, I.w), mt = ls.map((l) => stubMeasure(l, STUB_DISPLAY, px)), w = Math.max(0, ...mt.map(inkW));
    if (!mt.length || (!words && ls.length > 4)) continue;
    const h = mt[0].ascent + (ls.length - 1) * o.lead * px + mt[mt.length - 1].descent;
    if (w <= I.w && h <= I.h) return (w * h) / (all.w * all.h);
  }
  return 1;
}

/**
 * A figure's geometry at a value size (px at the canvas, default the least, 120 at 1080): the key size, the gap
 * between the two columns, a column's width, the gap above the keys. One function for the need and the type part.
 */
export function figureGeometry(w: number, k: number, two: boolean, px = FIGURE_SIZE[0] * k): { px: number; kp: number; gapX: number; col: number; gapY: number } {
  const kp = Math.max(TILE_MIN * k, Math.min(KEY_SIZE[1] * k, px * 0.2)), gapX = Math.max(8, w * 0.06);
  return { px, kp, gapX, col: two ? (w - gapX) / 2 : w, gapY: Math.max(kp * 0.6, px * 0.12) };
}

// ---------------------------------------------------------------------------------------------------------------
// the plan: tiling, and the module in each tile

/** One tile of the plan: where it is, the module it holds, and the photo's scale where it holds one. */
export interface PlanTile { r: Rect; cell: Cell; mod: Mod; inner: Rect; scale?: number; }
export interface TilePlan {
  layout: TileLayout; tiles: PlanTile[]; counts: Modules; rows: number; grid: Rect; pad: number;
  /** Text modules that did not get the room their words need (the type part sets them smaller or flags them). */
  misses: string[];
  size: 'small' | 'normal'; lead: number;
}

/** How much a miss weighs: a lead title's most, then a title's, then the rest (the lowest levels give way first). */
const missWeight = (m: Mod) => (m.lead ? 1000 : m.kind === 'title' ? 100 : m.level === 'subhead' ? 10 : 1);

/** Attempts per layout before the next layout is tried. */
const ATTEMPTS = 36;
const memo = new Map<string, TilePlan | null>();

/**
 * The plan of a Tiles design for candidate k (spec 8.12): from the layout seed and the candidate only, never a face or
 * a colour, so the colour seed and the type seed move no tile edge (9.3). The layout (picked, else the stream's), then
 * attempts at its tiling until one gives every text module its need; where none does, the one that misses least; a
 * layout that cannot make the tiles at all (too many modules for its fixed cuts) gives way to the next. Memoised: every
 * form of every palette asks for the same plan.
 */
export function tilePlan(spec: Spec, W: number, H: number, k: number): TilePlan | null {
  const key = JSON.stringify([spec.seeds.layout, k, spec.format, spec.marks !== 'off', spec.text, spec.pick.modules ?? null, spec.pick.layout, spec.params['layout.size'] ?? null, spec.params['type.case'] ?? null, drawsNew(spec, 'layout'), photosOf(spec).length, !!logoOf(spec.logo?.id)]);
  if (memo.has(key)) return memo.get(key)!;
  const p = makePlan(spec, W, H, k);
  if (memo.size > 4000) memo.clear();
  memo.set(key, p);
  return p;
}

function makePlan(spec: Spec, W: number, H: number, k: number): TilePlan | null {
  const base = rng(mix(spec.seeds.layout, 0x711e5));
  const ul = base(), us = base(), ulead = base();
  const { mods, counts } = modulesOf(spec, base);
  const n = mods.length, R = TILE_ROWS[spec.format] ?? 8, G = gridRect(spec, W, H), pad = padOf(G), story = spec.format === '9:16', kk = W / 1080;
  const picked = (TILE_LAYOUTS as readonly string[]).includes(spec.pick.layout ?? '') ? (spec.pick.layout as TileLayout) : null;
  // the layout: the pick, else the stream's; candidate k > 0 draws its own; the fallback takes mosaic, which always tiles
  const kr = k > 0 ? rng(mix(spec.seeds.layout, 0x7100 + k)) : null;
  const u = kr ? kr() : ul;
  const first: TileLayout = picked ?? (k < 0 ? 'mosaic' : TILE_LAYOUTS[Math.floor(u * TILE_LAYOUTS.length)]);
  const order: TileLayout[] = [first, ...shuffle(rng(mix(spec.seeds.layout, 0x7200 + Math.max(0, k))), TILE_LAYOUTS.filter((l) => l !== first))];
  const sizeSet = spec.params['layout.size'];
  const size: 'small' | 'normal' = sizeSet === 'small' || sizeSet === 'normal' ? sizeSet : us < 0.25 && !drawsNew(spec, 'layout') ? 'small' : 'normal';
  const lead = 0.88 + 0.07 * ulead;
  const layer = (m: Mod) => spec.text.find((l) => l.id === m.lid);
  const kase = spec.params['type.case'];
  // each layout's best attempt (the first that gives every text module its need, else the one that misses least)
  // a new design's lead title fills its tile too (`TITLE_FILL`): of the attempts that give each text module its need, the
  // first where it does, else the one where it fills most
  const now = drawsNew(spec, 'layout'), full = (x: Tried) => !now || x.fill >= (x.plan.layout === 'spine' ? SPINE_FILL : TITLE_FILL);
  type Tried = { plan: TilePlan; w: number; fill: number };
  const tryLayout = (L: TileLayout): Tried | null => {
    let best: Tried | null = null;
    for (let a = 0; a < ATTEMPTS; a++) {
      const r = rng(mix(mix(spec.seeds.layout, 0x7300 + Math.max(-1, k) * 131), a * 17 + TILE_LAYOUTS.indexOf(L)));
      const t = tile(L, n, R, r, L === 'columns' && a >= ATTEMPTS / 3, now);
      if (!t || !validTiling(t, n, R)) continue;
      const got = assign(t, mods, (c) => innerOf(cellRect(c, G, R), pad, story), (m, I) => fits(m, layer(m), I, kk, { spine: L === 'spine' && !!m.lead, kase, whole: now }), r);
      const w = got.misses.reduce((s, m) => s + missWeight(m), 0);
      const at = now ? got.at.findIndex((m) => m.lead && m.kind === 'title') : -1;
      const fill = at < 0 ? 1 : titleFill(layer(got.at[at]), innerOf(cellRect(t.cells[at], G, R), pad, story), innerOf(cellRect(t.cells[at], G, R), pad, false), kk, { spine: L === 'spine', kase, lead });
      if (!best || w < best.w || (w === best.w && !full(best) && fill > best.fill)) {
        const sr = rng(mix(spec.seeds.layout, 0x7400 + Math.max(0, k)));
        best = { w, fill, plan: {
          layout: L, counts, rows: R, grid: G, pad, size, lead,
          tiles: t.cells.map((c, i) => { const rr = cellRect(c, G, R); return { r: rr, cell: c, mod: got.at[i], inner: innerOf(rr, pad, story), ...(got.at[i].kind === 'photo' ? { scale: 1 + 0.6 * sr() } : {}) }; }),
          misses: got.misses.map((m) => m.lid!).filter(Boolean),
        } };
      }
      if (w === 0 && full(best)) break;
    }
    return best;
  };
  // the stream's layout where it gives every text module its need (or a picked one wherever it can make the tiles);
  // else one of those that can, chosen by the stream, so the layouts that can share the draws evenly; else the one
  // that misses least
  const own = tryLayout(first);
  if (own && ((own.w === 0 && full(own)) || picked)) return own.plan;
  const rest = order.slice(1).map((L) => tryLayout(L)).filter((x): x is Tried => !!x);
  const clean = rest.filter((x) => x.w === 0 && full(x));
  if (clean.length) return clean[Math.floor(rng(mix(spec.seeds.layout, 0x7600 + Math.max(0, k)))() * clean.length)].plan;
  const best = [own, ...rest].filter((x): x is Tried => !!x).sort((x, y) => x.w - y.w || (now ? y.fill - x.fill : 0))[0]?.plan ?? null;
  if (best) return best;
  // no layout made the tiles in its attempts: bands of up to three tiles, the first band with fewest (a mosaic that
  // always tiles, so the fallback always draws)
  const t = bandsTiling(n, R), r = rng(mix(spec.seeds.layout, 0x7500));
  const got = assign(t, mods, (c) => innerOf(cellRect(c, G, R), pad, story), (m, I) => fits(m, layer(m), I, kk, { kase }), r);
  return {
    layout: 'mosaic', counts, rows: R, grid: G, pad, size, lead,
    tiles: t.cells.map((c, i) => { const rr = cellRect(c, G, R); return { r: rr, cell: c, mod: got.at[i], inner: innerOf(rr, pad, story), ...(got.at[i].kind === 'photo' ? { scale: 1 } : {}) }; }),
    misses: got.misses.map((m) => m.lid!).filter(Boolean),
  };
}

/** n tiles (3 to 9) in bands of at most three, the first band holding fewest and the most rows: always valid. */
export function bandsTiling(n: number, R: number): Tiling {
  const b = Math.max(1, Math.ceil(n / 3)), counts = Array(b).fill(3);
  counts[0] = n - 3 * (b - 1);
  const h0 = Math.floor(R / b), hs = Array(b).fill(h0);
  hs[0] += R - h0 * b;
  const cells: Cell[] = [];
  let y = 0;
  hs.forEach((h, i) => {
    const c = counts[i], w = TILE_COLS / c;
    for (let j = 0; j < c; j++) cells.push({ x: j * w, y, w, h });
    y += h;
  });
  return { cells, title: largest(cells) };
}

/**
 * Which module takes which tile (the layout stream): the lead title the title's tile, further titles the next largest,
 * the other text modules, hardest first, a tile that gives them their need (any of them, from the stream), then the
 * rest of the modules in the stream's order. A text module no free tile can hold takes the free tile with most room.
 */
export function assign(t: Tiling, mods: Mod[], inner: (c: Cell) => Rect, ok: (m: Mod, I: Rect) => boolean, r: Rng): { at: Mod[]; misses: Mod[] } {
  const at: Mod[] = Array(t.cells.length), free = new Set(t.cells.map((_, i) => i)), misses: Mod[] = [];
  const bySize = [...free].sort((a, b) => area(t.cells[b]) - area(t.cells[a]) || t.cells[a].y - t.cells[b].y || t.cells[a].x - t.cells[b].x);
  const take = (i: number, m: Mod) => { at[i] = m; free.delete(i); };
  const roomOf = (i: number) => { const I = inner(t.cells[i]); return I.w * I.h; };
  const leadT = mods.find((m) => m.lead);
  if (leadT) { take(t.title, leadT); if (!ok(leadT, inner(t.cells[t.title]))) misses.push(leadT); }
  for (const m of mods.filter((x) => x.kind === 'title' && !x.lead)) {
    const i = bySize.find((j) => free.has(j) && ok(m, inner(t.cells[j]))) ?? bySize.find((j) => free.has(j))!;
    if (!ok(m, inner(t.cells[i]))) misses.push(m);
    take(i, m);
  }
  const text = shuffle(r, mods.filter((x) => TEXT_KINDS.includes(x.kind) && x.kind !== 'title'));
  // the hardest first: the ones fewest tiles can hold
  const can = (m: Mod) => [...free].filter((i) => ok(m, inner(t.cells[i])));
  text.sort((a, b) => can(a).length - can(b).length);
  for (const m of text) {
    const c = can(m);
    if (c.length) { take(c[Math.floor(r() * c.length)], m); continue; }
    misses.push(m);
    const i = [...free].sort((a, b) => roomOf(b) - roomOf(a))[0];
    take(i, m);
  }
  const rest = shuffle(r, [...free]);
  mods.filter((x) => !TEXT_KINDS.includes(x.kind)).forEach((m, j) => take(rest[j], m));
  return { at, misses };
}

// ---------------------------------------------------------------------------------------------------------------
// fields (the colour stream)

/** The palette a form is of, both forms: the style's own, else the library's (spec 5.1). */
export function paletteOfForm(P: Form): Palette | undefined {
  return TILES.find((p) => p.id === P.id) ?? libraryPalette(P.id);
}

export { fieldsOfForm, textOn, servesTiles } from '../../../data/palettes/fields';
import { fieldsOfForm, textOn } from '../../../data/palettes/fields';
import { bare, hasJp, wholeOf, wordsOf } from '../../japanese';

const fieldMemo = new Map<string, number[]>();
/**
 * The field of each tile, as an index: 0 the paper, i the i-th field (spec 8.12), from the colour seed and the tiling
 * only. Read on the palette's light form, so both modes give each tile the same field: tiles that share an edge never
 * share one, paper takes at most a third of the tiles, and a photo tile takes no field whose text colour is the ground
 * in the light form where another is free. A search in the stream's order, backtracking where a tile is left none.
 */
export function fieldIndex(tiles: PlanTile[], P: Form, colourSeed: number): number[] {
  const pal = paletteOfForm(P), light = pal ? pal.light : P;
  // the fields both forms have (review R38 E1): a library palette may complete four fields in one form and three in the
  // other, and an index past the shorter list would give two neighbours one colour in that form
  const fl = fieldsOfForm(light).slice(0, pal ? Math.min(fieldsOfForm(pal.light).length, fieldsOfForm(pal.dark).length) : undefined);
  const key = JSON.stringify([P.id, colourSeed, tiles.map((t) => [t.r, t.mod.kind])]);
  const hit = fieldMemo.get(key);
  if (hit) return hit;
  const r = rng(mix(colourSeed, 0x71e1d)), n = tiles.length, maxPaper = Math.floor(n / 3);
  const all = Array.from({ length: fl.length + 1 }, (_, i) => i);
  const darkText = new Set(fl.map((c, i) => (textOn(light, c) === light.ground ? i + 1 : -1)).filter((i) => i > 0));
  // each tile's order of preference, drawn once from the stream, so the search is the stream's
  const prefs = tiles.map((t) => {
    const o = shuffle(r, [...all]);
    return t.mod.kind === 'photo' ? [...o.filter((i) => !darkText.has(i)), ...o.filter((i) => darkText.has(i))] : o;
  });
  const out: number[] = Array(n).fill(-1);
  const nb = tiles.map((a, i) => tiles.map((b, j) => (i !== j && adjacent(a.r, b.r) ? j : -1)).filter((j) => j >= 0));
  let steps = 0;
  const go = (i: number, paper: number, cap: number, limit: number): boolean => {
    if (i === n) return true;
    if (++steps > limit) return false;
    for (const f of prefs[i]) {
      if (f === 0 && paper >= cap) continue;
      if (nb[i].some((j) => out[j] === f)) continue;
      out[i] = f;
      if (go(i + 1, paper + (f === 0 ? 1 : 0), cap, limit)) return true;
      out[i] = -1;
    }
    return false;
  };
  // Three fields and the paper always colour a tiling with paper at most a third (spec 8.12): the tiles that share an
  // edge form a planar graph, four colours colour it, and the smallest of the four classes holds at most a quarter of
  // the tiles, so it can be the paper. The search in the stream's order finds one; where it runs out of steps it is run
  // again to the end, and only a palette under three fields (never offered, `servesTiles`) lets the paper pass its third.
  // Never two neighbours on one field (review R38 E1: the fallback here used to ignore them).
  if (!go(0, 0, maxPaper, 20000)) {
    out.fill(-1); steps = 0;
    if (!go(0, 0, maxPaper, Infinity)) { out.fill(-1); steps = 0; go(0, 0, n, Infinity); }
  }
  if (fieldMemo.size > 4000) fieldMemo.clear();
  fieldMemo.set(key, out);
  return out;
}

/** The field and text colour of every tile in this form. */
export function tileColours(tiles: PlanTile[], P: Form, colourSeed: number): { field: string; text: string }[] {
  const idx = fieldIndex(tiles, P, colourSeed), fl = fieldsOfForm(P);
  return idx.map((i) => {
    const field = i === 0 ? P.ground : fl[(i - 1) % fl.length] ?? P.ground;
    return { field, text: textOn(P, field) ?? P.ink };
  });
}
