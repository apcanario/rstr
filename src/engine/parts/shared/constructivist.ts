/**
 * Constructivist (spec 8.15, R35): what its five parts share. One angle for each design; the title in two parts, one of them
 * 1.6 to 2.4 times the other; the plan that the layout part writes for the type and the graphics parts (`CvPlan`, read
 * through the Plan, never through another part). Everything here reads the words, never a face, so the type seed moves no bar
 * and no graphic (9.3): `estW` stands for the face where the layout needs a width. The type part sets the same rows with the
 * real face (`setBlock`).
 */
import { rectQuad, xfQuad, type Quad, type Rect, type Xf } from '../../geom';
import { bare, GLUE, hasJp, isJpChar, joinWords, softBreak, wholeOf } from '../../japanese';
import type { Item } from '../../scene';
import type { Spec } from '../../spec';
import { upper } from './text';

export const CV_LAYOUTS = ['wedge', 'diagonal', 'fan', 'bars', 'cross', 'tower', 'poster', 'corner'];
/** The five with the title on the angle (spec 8.15). */
export const CV_SLANTED = ['wedge', 'diagonal', 'fan', 'bars', 'cross'];
export const CV_GRAPHICS = ['wedge', 'struts', 'disc', 'rings', 'arcs', 'rays', 'tri', 'bars', 'lines', 'blocks', 'steps', 'arrow', 'hazard', 'dots'];
/** The angles and their weights in 100 (spec 8.15). */
export const CV_ANGLES: [number, number][] = [[15, 20], [30, 30], [45, 30], [60, 20]];
/** What `layout.angle` takes: over 0 the title rises to the right, under 0 it falls. */
export const CV_ANGLE_VALUES = [15, 30, 45, 60, -15, -30, -45, -60];
/** The clash of the title's two sizes (spec 8.15). */
export const CLASH = { min: 1.6, max: 2.4 };
export const CV_MIN = { title: 24, subtitle: 22, info: 22, caption: 22 };
export const CV_SIZES = ['normal', 'oversize'] as const;

/** A size cut to a tenth of a pixel, so that the ratio of two sizes is what was asked for when both are drawn. */
const fract = (v: number) => Math.floor(v * 10 + 1e-6) / 10;

export type CvRole = 'ground' | 'ink' | 'accent' | 'accent2';
/** A flat bar or field: the layout's own geometry, in the frame `xf` (none: level). */
export interface CvBar { r: Rect; xf?: Xf; role: CvRole; }
/** A row of the title that has a box of its own (a bar, a block, a step of the fan) and what it stands on. */
export interface CvRow { s: string; big: boolean; r: Rect; on: CvRole; }
export interface CvTitle {
  xf?: Xf;
  /** Rows with boxes of their own, or one room in which the type part breaks and sizes the rows. */
  rows?: CvRow[];
  room?: Rect;
  /** Where the block stands in its room: at its foot (on an edge) or its head; flush left or right. */
  foot?: boolean; right?: boolean;
  /** What the room is, and whether the large part may take the accent as its own colour. */
  on: CvRole; accent?: boolean;
  /** Rows are centred in their boxes (the fan). */
  centre?: boolean;
}
/** The level text at the foot: a box for each slot, its rows' depth, and what it all stands on. */
export interface CvFoot { sub?: Rect; info?: { r: Rect; row: number }; cap?: Rect; on: 'ground' | 'ink'; }
export interface CvPlan {
  /** Degrees, as `layout.angle` counts them. */
  angle: number;
  title: CvTitle | null;
  /** Which part of the title is the large one where neither is much the longer: the first. */
  first?: boolean;
  foot: CvFoot;
  /** The flat field under the foot, where the composition runs behind it. */
  panel?: CvBar;
  /** The subtitle in a bar, or the caption up an edge. */
  sub?: { r: Rect; xf?: Xf; on: CvRole };
  cap?: { r: Rect; xf: Xf };
  bars: CvBar[];
  /**
   * The layout's own forms, over the library graphic and the bars. `rows`: the title's rows inside a form, which it holds whole.
   * A strut's own parameters are the graphic stream's.
   */
  forms: { name: 'wedge' | 'struts' | 'arrow'; r: Rect; xf?: Xf; params: Record<string, number>; a: CvRole; ink: CvRole; rows?: Rect[] }[];
  /** The graphic's box is a disc of this role: plain, a ring, or a plate that the library graphic or the photo is cut to. */
  disc?: { role: CvRole; ring?: boolean; /** It lies over the bars (a crossing). */ front?: true };
  /** How often the graphic seed draws a library graphic in the box (a hand pick and a photo: always). */
  share: number;
  /** The room for the text layers beyond the slots. */
  extra?: Rect;
  /** After which unit the title is split. */
  split?: number;
}

/** What a page shows of its angle (`Scene.slant`): a tower or a poster with nothing slanted in its disc is level at every angle. */
export function slantOf(angle: number, frame: string, items: readonly Item[]): string {
  const off = (q: Quad) => { const a = Math.abs((Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]) * 180) / Math.PI) % 90; return Math.min(a, 90 - a) > 0.1; };
  const seen = items.some((i) => (i.kind === 'graphic' && i.layer === 'mark' ? false : off(i.quad) || (i.kind === 'graphic' && i.name === 'bars' && Number(i.params.angle) % 90 !== 0)));
  return seen ? String(angle) : frame === 'corner' ? (angle > 0 ? 'right' : 'left') : 'level';
}

/** The rooms of the text of a plan, on the page. */
export const textRooms = (p: CvPlan): Quad[] => {
  const at = (r: Rect | undefined, xf?: Xf): Quad[] => (r ? [xfQuad(xf, rectQuad(r))] : []), t = p.title;
  return [...(t?.rows ?? []).flatMap((r) => at(r.r, t!.xf)), ...at(t?.room, t?.xf), ...at(p.sub?.r, p.sub?.xf), ...at(p.cap?.r, p.cap?.xf), ...at(p.foot.sub), ...at(p.foot.info?.r), ...at(p.foot.cap)];
};

/** The angle that a design draws at: Advanced `layout.angle`, else the roll. */
export function angleOf(spec: Pick<Spec, 'params'>, roll: number): number {
  const v = spec.params['layout.angle'];
  return typeof v === 'number' && CV_ANGLE_VALUES.includes(v) ? v : roll;
}
export const upperTitle = (s: string) => upper(s.replace(/\s+/g, ' ').trim());
/** The units a title may break between: words, and in Japanese whole words. */
export const unitsOf = (s: string): string[] => wholeOf(upperTitle(s));
/** Where the title may be split in two: before each unit that a space parts from the one before it. */
export const splitsOf = (s: string): number[] => unitsOf(s).flatMap((u, i) => (i > 0 && !u.startsWith(GLUE) ? [i] : []));

/** A width in ems, whatever the face: capitals of a condensed face. */
export const estW = (s: string): number => [...s].reduce((a, ch) => a + (isJpChar(ch) ? 1 : ch === ' ' ? 0.24 : /[IJ1.,:;'!|]/.test(ch) ? 0.3 : /[MW]/.test(ch) ? 0.68 : 0.5), 0);

export interface CvPart { units: string[]; big: boolean; }
/** The title in one or two parts (spec 8.15). `at`: the split, a count of units; `first`: the large part is the first one. */
export function partsOf(title: string, at: number | null, first: boolean): CvPart[] {
  const u = unitsOf(title), can = splitsOf(title);
  if (!u.length) return [];
  if (!can.length) return [{ units: u, big: true }];
  const k = at !== null && can.includes(at) ? at : can[0], a = u.slice(0, k), b = u.slice(k);
  // the part with twice the letters of the other is the small one: the clash stays large
  const la = estW(joinWords(a)), lb = estW(joinWords(b)), big = la > 2 * lb ? false : lb > 2 * la ? true : first;
  return [{ units: a, big }, { units: b, big: !big }];
}
/** The units on n lines, as even as they go; a line never ends inside a Japanese word where another cut is as good. */
export function linesOn(units: string[], n: number): string[] | null {
  if (n > units.length) return null;
  // a layout asks for the same lines some hundred times while it looks for the largest title, and each palette asks again
  const key = `${n}|${units.join('|')}`;
  let out = cut.get(key);
  if (out === undefined) { if (cut.size > 2000) cut.clear(); cut.set(key, out = linesNow(units, n)); }
  return out;
}
const cut = new Map<string, string[] | null>();
function linesNow(units: string[], n: number): string[] | null {
  const N = units.length, sums = [0];
  for (const u of units) sums.push(sums[sums.length - 1] + estW(bare(u)) + (u.startsWith(GLUE) ? 0 : 0.24));
  const w = (i: number, j: number) => sums[j] - sums[i];
  const hard = (i: number) => (i > 0 && units[i].startsWith(GLUE) && !softBreak(units[i - 1], units[i]) ? 2 : 0);
  let best: { c: number; cut: number[] }[] = Array.from({ length: N + 1 }, (_, j) => ({ c: j ? w(0, j) : Infinity, cut: [] }));
  for (let k = 2; k <= n; k++) best = Array.from({ length: N + 1 }, (_, j) => {
    let b = { c: Infinity, cut: [] as number[] };
    for (let i = k - 1; i < j; i++) { const c = Math.max(best[i].c, w(i, j)) + hard(i); if (c < b.c) b = { c, cut: [...best[i].cut, i] }; }
    return b;
  });
  if (!Number.isFinite(best[N].c)) return null;
  const at = [0, ...best[N].cut, N];
  return at.slice(1).map((e, i) => bare(joinWords(units.slice(at[i], e))));
}

/** A normal title keeps off the edges of its room; an oversize one fills it. */
export const easeOf = (size: string): number => (size === 'oversize' ? 1 : 0.82);

/** What a setter must know of a row at one size: its width, and how far its ink goes above and below the line, all in ems. */
export interface Ink { w: number; up: number; down: number; }
export interface Block { rows: { s: string; big: boolean; ink: Ink }[]; big: number; small: number; w: number; h: number; }
/** The space between two rows, a share of the smaller row's capitals. */
export const LEAD = 0.13;
/**
 * The title as large as a room holds it: every way to break its two parts over a few lines, each part at one size, the
 * large one 1.6 to 2.4 times the small one, and of these the one whose rows cover the most of the room. `cap`: the largest size.
 */
export function setBlock(parts: CvPart[], w: number, h: number, ink: (s: string, big: boolean) => Ink, cap: number, min: number, ease = 1): Block | null {
  w *= ease; h *= ease;
  let best: Block | null = null, most = 0;
  const [p, q] = parts, N = parts.reduce((n, x) => n + x.units.length, 0) > 14 ? 8 : 5;
  for (let i = 1; i <= Math.min(N, p.units.length); i++) for (let j = q ? 1 : 0; j <= (q ? Math.min(N, q.units.length) : 0); j++) {
    const a = linesOn(p.units, i), b = q ? linesOn(q.units, j) : [];
    if (!a || !b) continue;
    const rows = [...a.map((s) => ({ s, big: p.big, ink: ink(s, p.big) })), ...b.map((s) => ({ s, big: q!.big, ink: ink(s, q!.big) }))];
    const wide = (g: boolean) => Math.max(0, ...rows.filter((r) => r.big === g).map((r) => r.ink.w)), wb = wide(true), ws = wide(false);
    let B = Math.min(cap, w / Math.max(1e-6, wb)), S = 0;
    if (q) { S = Math.min(B / CLASH.min, w / Math.max(1e-6, ws)); B = Math.min(B, S * CLASH.max); }
    const deep = (x: number, y: number) => blockH(rows, x, y);
    const k = Math.min(1, h / deep(B, S));
    B = fract(B * k); S = q ? fract(Math.min(S * k, B / CLASH.min)) : 0;
    if ((q ? Math.min(B, S) : B) < min) continue;
    const cover = rows.reduce((s, r) => s + r.ink.w * r.ink.up * (r.big ? B * B : S * S), 0);
    if (cover > most * 1.0001) { most = cover; best = { rows, big: B, small: S, w: Math.max(wb * B, ws * S), h: deep(B, S) }; }
  }
  return best;
}
export function blockH(rows: { big: boolean; ink: Ink }[], B: number, S: number): number {
  return rows.reduce((h, r, i) => { const z = r.big ? B : S, prev = rows[i - 1]; return h + (r.ink.up + r.ink.down) * z + (prev ? gapOf(prev, r, B, S) : 0); }, 0);
}
export const gapOf = (a: { big: boolean; ink: Ink }, b: { big: boolean; ink: Ink }, B: number, S: number) => LEAD * Math.max(a.ink.up * (a.big ? B : S), b.ink.up * (b.big ? B : S));
/** The rows as the layout guesses them. */
export const estInk = (s: string): Ink => ({ w: estW(s), up: hasJp(s) ? 0.86 : 0.74, down: hasJp(s) ? 0.08 : 0.01 });
