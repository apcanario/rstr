/**
 * Construction (spec 8.0, row R22): the progression and module helpers every graphic that repeats an element shares,
 * and the geometry-as-data the ten constructed graphics are made of. A constructed graphic is a pure function from its
 * box, its parameters and its seeded stream to a list of primitives (`Prim`) plus the numbers a test reads; its draw
 * only paints that list (`paintPrims`), clipped to its box. Colours in a primitive are keys of the item's colours
 * (`a`, `ink`, `bg`, and the mixed ones a graphic declares), so the geometry never depends on a palette.
 */
import { mixHex, mulHex } from '../colour';
import type { Rect } from '../geom';
import type { GraphicItem } from '../scene';
import type { Clock } from './clock';
import type { Ctx, Graphic, Range } from './types';

/** The named progressions of spec 8.0, in the order of the `series` parameter. */
export const SERIES = ['arithmetic', 'doubling', 'fibonacci', 'root2'] as const;
export type Series = (typeof SERIES)[number];
/** The angular modules of spec 8.0, degrees, in the order of the `module` parameter. */
export const MODULES = [11.25, 15, 22.5, 30, 45] as const;

/** The two shared parameters: which progression and which module (both drawn by the graphic stream). */
export const SERIES_RANGE: Range = { min: 0, max: 3, def: 1, int: true };
export const MODULE_RANGE: Range = { min: 0, max: 4, def: 0, int: true };

export const seriesOf = (i: number): Series => SERIES[Math.max(0, Math.min(SERIES.length - 1, Math.round(i)))];
export const moduleOf = (i: number): number => MODULES[Math.max(0, Math.min(MODULES.length - 1, Math.round(i)))];

/** The i-th term (from 0) of a progression: 1, 2, 3, 4 / 1, 2, 4, 8 / 1, 2, 3, 5, 8 / 1, 1.41, 2, 2.83. */
export function term(s: Series, i: number): number {
  if (s === 'arithmetic') return i + 1;
  if (s === 'doubling') return Math.pow(2, i);
  if (s === 'root2') return Math.pow(Math.SQRT2, i);
  let a = 1, b = 2;
  for (let k = 0; k < i; k++) [a, b] = [b, a + b];
  return a;
}
/** n terms of a progression, repeating every `period` terms (a period of n or more: no repeat). */
export const terms = (s: Series, n: number, period = n): number[] => Array.from({ length: Math.max(0, n) }, (_, i) => term(s, i % Math.max(1, period)));
/** Values scaled so that they sum to `total`. */
export function fit(xs: number[], total: number): number[] {
  const sum = xs.reduce((a, b) => a + b, 0) || 1;
  return xs.map((x) => (x * total) / sum);
}
/** Values scaled so that the largest is `top`. */
export function toTop(xs: number[], top: number): number[] {
  const m = Math.max(...xs, 1e-12);
  return xs.map((x) => (x * top) / m);
}
/** An angle in degrees put on the module (the nearest multiple). */
export const snap = (deg: number, module: number) => Math.round(deg / module) * module;

/** Every parameter of a placed item, its value or the default, plus W (the canvas width) and mod (the grid unit). */
export function paramsOf(g: GraphicItem, G: Graphic): Record<string, number> {
  const out: Record<string, number> = {};
  // every number the item carries (the topo family's field: fs, land, crop, fx, fy, fw, fh), then each parameter
  for (const [k, v] of Object.entries(g.params)) if (typeof v === 'number') out[k] = v;
  for (const [k, R] of Object.entries(G.params)) out[k] = typeof g.params[k] === 'number' ? (g.params[k] as number) : R.def;
  out.W = Number(g.params.W) || 1080;
  out.mod = Number(g.params.mod) || g.box.w / 6;
  return out;
}

// ---- primitives ----------------------------------------------------------------------------------------------

/** A smooth run between two colour keys: linear between two points, or radial from r0 to r1 (only `shade` blend). */
export interface Grad { lin?: [number, number, number, number]; rad?: [number, number, number, number]; from: string; to: string; }
export type Col = string | Grad;
export type Shape =
  | { t: 'rect'; x: number; y: number; w: number; h: number }
  | { t: 'disc'; x: number; y: number; r: number }
  /** An annulus, or an annular sector from a0 to a1 (degrees, clockwise on screen from the x axis). */
  | { t: 'ring'; x: number; y: number; r0: number; r1: number; a0?: number; a1?: number }
  /** A polygon, flat list of x, y. */
  | { t: 'poly'; pts: number[] }
  /**
   * Several shapes filled as one path (nonzero), for speed where a field repeats one colour many times: the parts
   * must not cancel each other (no part's hole over another part's body).
   */
  | { t: 'multi'; parts: Shape[]; /** even-odd: nested rings cut holes (the topo bands, R23) */ evenodd?: true };
/** Open polylines (flat x, y lists) stroked at width w with round caps (mitred joins: contours turn gently), one stroke for them all (R23). */
export interface Line { t: 'line'; paths: number[][]; w: number; c: string; }
export type Prim = (Shape & { c: Col }) | Line | { t: 'clip'; shape: Shape; items: Prim[] };

const DEG = Math.PI / 180;
/** A rectangle of width w and length L from (x0, y0) along the angle a (degrees), centred on that axis. */
export function bar(x0: number, y0: number, a: number, L: number, w: number, back = 0): number[] {
  const c = Math.cos(a * DEG), s = Math.sin(a * DEG), nx = -s * w / 2, ny = c * w / 2;
  const ax = x0 - c * back, ay = y0 - s * back, bx = x0 + c * L, by = y0 + s * L;
  return [ax + nx, ay + ny, bx + nx, by + ny, bx - nx, by - ny, ax - nx, ay - ny];
}
/** The points of a polygon turned by a (degrees) about (cx, cy). */
export function turn(pts: number[], a: number, cx: number, cy: number): number[] {
  const c = Math.cos(a * DEG), s = Math.sin(a * DEG), out: number[] = [];
  for (let i = 0; i < pts.length; i += 2) { const x = pts[i] - cx, y = pts[i + 1] - cy; out.push(cx + x * c - y * s, cy + x * s + y * c); }
  return out;
}
/** The world bounds of a shape (a ring sector by its whole ring). */
export function shapeBounds(s: Shape): Rect {
  if (s.t === 'rect') return { x: s.x, y: s.y, w: s.w, h: s.h };
  if (s.t === 'disc') return { x: s.x - s.r, y: s.y - s.r, w: 2 * s.r, h: 2 * s.r };
  if (s.t === 'ring') return { x: s.x - s.r1, y: s.y - s.r1, w: 2 * s.r1, h: 2 * s.r1 };
  if (s.t === 'multi') {
    const bs = s.parts.map(shapeBounds), x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y));
    return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y };
  }
  const xs = s.pts.filter((_, i) => i % 2 === 0), ys = s.pts.filter((_, i) => i % 2 === 1);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

function path(ctx: Ctx, s: Shape, begin = true) {
  if (begin) ctx.beginPath();
  if (s.t === 'multi') { for (const q of s.parts) path(ctx, q, false); return; }
  if (s.t === 'rect') ctx.rect(s.x, s.y, s.w, s.h);
  else if (s.t === 'disc') { ctx.moveTo(s.x + Math.max(0, s.r), s.y); ctx.arc(s.x, s.y, Math.max(0, s.r), 0, Math.PI * 2); }
  else if (s.t === 'ring') {
    const full = s.a0 === undefined || s.a1 === undefined || s.a1 - s.a0 >= 360 - 1e-9;
    const a0 = full ? 0 : s.a0! * DEG, a1 = full ? Math.PI * 2 : s.a1! * DEG;
    ctx.moveTo(s.x + Math.cos(a0) * Math.max(0, s.r1), s.y + Math.sin(a0) * Math.max(0, s.r1));
    ctx.arc(s.x, s.y, Math.max(0, s.r1), a0, a1, false);
    if (full) ctx.moveTo(s.x + Math.max(0, s.r0), s.y);
    ctx.arc(s.x, s.y, Math.max(0, s.r0), a1, a0, true);
    ctx.closePath();
  } else {
    ctx.moveTo(s.pts[0], s.pts[1]);
    for (let i = 2; i < s.pts.length; i += 2) ctx.lineTo(s.pts[i], s.pts[i + 1]);
    ctx.closePath();
  }
}
function fillOf(ctx: Ctx, c: Col, C: Record<string, string>): string | CanvasGradient {
  if (typeof c === 'string') return C[c] ?? c;
  const g = c.lin ? ctx.createLinearGradient(...c.lin) : ctx.createRadialGradient(c.rad![0], c.rad![1], c.rad![2], c.rad![0], c.rad![1], c.rad![3]);
  g.addColorStop(0, C[c.from] ?? c.from);
  g.addColorStop(1, C[c.to] ?? c.to);
  return g;
}
function paintList(ctx: Ctx, list: Prim[], C: Record<string, string>) {
  for (const p of list) {
    if (p.t === 'clip') {
      ctx.save();
      path(ctx, p.shape);
      ctx.clip();
      paintList(ctx, p.items, C);
      ctx.restore();
      continue;
    }
    if (p.t === 'line') {
      if (!p.paths.length || p.w <= 0) continue;
      ctx.strokeStyle = C[p.c] ?? p.c;
      ctx.lineWidth = p.w;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      for (const q of p.paths) {
        if (q.length < 4) continue;
        ctx.moveTo(q[0], q[1]);
        for (let i = 2; i < q.length; i += 2) ctx.lineTo(q[i], q[i + 1]);
      }
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = fillOf(ctx, p.c, C);
    path(ctx, p);
    if (p.t === 'multi' && p.evenodd) ctx.fill('evenodd'); else ctx.fill();
  }
}
/**
 * Paint a constructed graphic: its primitives, in order, clipped to its box (so a centre or a wedge off the box never
 * reaches past it). In motion (T on) the whole graphic grows in from its box's centre.
 */
export function paintPrims(ctx: Ctx, box: Rect, prims: Prim[], C: Record<string, string>, T: Clock) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  const e = T.rev(0);
  if (e < 1) {
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    ctx.translate(cx, cy); ctx.scale(Math.max(1e-3, e), Math.max(1e-3, e)); ctx.translate(-cx, -cy);
  }
  paintList(ctx, prims, C);
  ctx.restore();
}

// ---- mixed colours (spec 5) ----------------------------------------------------------------------------------

/** Prims of one colour as one `multi` prim (see Shape): a field drawn with one fill. Empty in, empty out. */
export function merged(items: Prim[]): Prim[] {
  const out: Prim[] = [], by = new Map<string, Shape[]>();
  for (const p of items) {
    if (p.t === 'clip' || p.t === 'line' || (p.t === 'multi' && p.evenodd) || typeof p.c !== 'string') { out.push(p); continue; }
    const { c, ...shape } = p;
    if (!by.has(c)) by.set(c, []);
    by.get(c)!.push(shape as Shape);
  }
  for (const [c, parts] of by) out.push({ t: 'multi', parts, c });
  return out;
}

/** Two (or three) colours multiplied, as inks print over each other (spec 5: the `overprint` overlap). */
export const multiply = (...cs: string[]): string => mulHex(...cs);
/** A colour a graphic mixes from its own colour keys: `k` the share of b, or `mul` the keys multiplied. */
export interface KeyMix { a: string; b: string; c?: string; k?: number; mul?: true; }

/**
 * A constructed graphic: geometry from box, parameters and stream; the colour keys it shows for those parameters; and
 * the colours it mixes from two (or three) of its keys. `prims` is what `draw` paints.
 */
export interface Constructed extends Graphic {
  geom: (box: Rect, p: Record<string, number>, r: () => number) => { prims: Prim[] };
  shows: (p: Record<string, number>) => string[];
  /** In order: a later recipe may name an earlier one's key. `C` is the item's colours (the overprint chooses its inks). */
  mixes?: (p: Record<string, number>, C: Record<string, string>) => Record<string, KeyMix>;
  /**
   * Keep the ink where the accent is the ink (review R23 E1): the topo family paints its main mark in ink, so moving
   * the ink to the ground would leave the map blank; it draws a one-colour map instead.
   */
  keepInk?: true;
}
/** Where the accent is the ink, the share of the ground in the ink's tint (bundle 8 E1). */
export const INK_TINT = 0.5;
export const isConstructed = (G: Graphic | undefined): G is Constructed => !!G && typeof (G as Constructed).geom === 'function';

/**
 * Fill in a placed item's mixed colours and its fills from what it shows (spec 5, 9.2 rule 4): every colour the
 * graphic can paint with these parameters, mixed ones included, plus its plate. The recipe of each mixed colour goes
 * into `mixed`, so a colour edit mixes it again from the edited colours (recolour.ts). A graphic that is not
 * constructed is returned as it is.
 */
export function prepare(g: GraphicItem, G: Graphic | undefined): GraphicItem {
  if (!isConstructed(G)) return g;
  const p = paramsOf(g, G), colours = { ...g.colours }, mixed: NonNullable<GraphicItem['mixed']> = { ...(g.mixed ?? {}) };
  // where the accent is the ink (Swiss Yellow light; a black and white palette, spec 5 at R24), the ink becomes a flat
  // tint of the accent toward the ground (or the plate): a two-colour graphic does not collapse into one flat mass
  // (review R22 S4), and a graphic that paints only ink still paints (bundle 8 E1: moving the ink to the ground left
  // arcs, rays, steps, tri and quarter empty). The tint is mixed again from edited colours like every mixed colour.
  // Not for the topo family, whose ink is its main mark: it draws a one-colour map (keepInk, review R23 E1). Nor where
  // the item asks for one ink (`oneInk`, Tiles, spec 8.12: everything on a field in its text colour, no tint).
  if (!G.keepInk && !g.params.oneInk && colours.ink && colours.a && colours.bg && colours.ink.toLowerCase() === colours.a.toLowerCase()) {
    mixed.ink = { a: colours.a, b: colours.bg, k: INK_TINT };
    colours.ink = mixHex(colours.a, colours.bg, INK_TINT);
  }
  for (const [k, m] of Object.entries(G.mixes?.(p, colours) ?? {})) {
    const a = colours[m.a], b = colours[m.b], c = m.c ? colours[m.c] : undefined;
    if (!a || !b) continue;
    mixed[k] = m.mul ? { a, b, mul: true, ...(c ? { c } : {}) } : { a, b, k: m.k ?? 0.5 };
    colours[k] = m.mul ? multiply(a, b, ...(c ? [c] : [])) : mixHex(a, b, m.k ?? 0.5);
  }
  const fills = [...new Set([...G.shows(p).map((k) => colours[k]).filter((x): x is string => !!x), ...(colours.bg ? [colours.bg] : []), ...(g.plate ? [g.plate] : [])])];
  return { ...g, colours, fills, ...(Object.keys(mixed).length ? { mixed } : {}) };
}
