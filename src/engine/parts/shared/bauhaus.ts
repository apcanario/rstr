/**
 * Bauhaus / New Typography (spec 8.13, R33): what its five parts share. Lists, the dialect pick, the plan the layout part
 * writes for the type and graphics parts (`BhPlan`, read through the Plan, never through another part), and the estimate
 * of a text block's depth from its words alone (never a face, so the type seed moves no bar and no graphic, 9.3).
 */
import type { Rect } from '../../geom';
import { mix, rng } from '../../rng';
import type { Dialect, Slot, SlotText, Spec } from '../../spec';

export const BH_DIALECTS: Dialect[] = ['dessau', 'neue'];
/** The layout stream's odds (spec 8.13: Dessau 55, Neue 45 in 100). */
export const BH_DIALECT_ODDS: [Dialect, number][] = [['dessau', 55], ['neue', 45]];
export const BH_DIALECT_SALT = 0xba0a;
export const DESSAU_LAYOUTS = ['bars', 'forms', 'diagonal', 'column'];
export const NEUE_LAYOUTS = ['axis', 'rule', 'list', 'typophoto'];
export const BH_LAYOUTS = [...DESSAU_LAYOUTS, ...NEUE_LAYOUTS];
export const BH_LAYOUTS_OF: Partial<Record<Dialect, string[]>> = { dessau: DESSAU_LAYOUTS, neue: NEUE_LAYOUTS };
/** The graphics each dialect lists (spec 8.13). */
export const DESSAU_GRAPHICS = ['trio', 'elbow', 'disc', 'rings', 'arcs', 'quarter', 'tri', 'squares', 'blocks', 'bars', 'steps', 'gradgrid'];
export const NEUE_GRAPHICS = ['rules', 'bars', 'elbow', 'lines', 'disc', 'blocks', 'steps', 'squares', 'arrow', 'numeral'];
/** The style's sixteen (spec 8.13). */
export const BH_GRAPHICS = [...DESSAU_GRAPHICS, ...NEUE_GRAPHICS.filter((g) => !DESSAU_GRAPHICS.includes(g))];
/** A bar's weight at 1080 wide (spec 8.13, Advanced `layout.bar`): the base weight is drawn from 14 to 32, its double at most 64. */
export const BAR = { min: 14, max: 64, roll: [14, 16, 18, 20, 22, 24, 26, 28, 30, 32] };
/** The margin as a share of the style's own 64 px at 1080 (Advanced `layout.margin`, 0.5 to 1.5). */
export const BH_MARGIN = { min: 0.5, max: 1.5, px: 64 };
/**
 * On about one roll in four, one text item that is not the title is set a quarter turn, reading upward (spec 8.13). The
 * share is of all a dialect's designs (tested); the roll is higher, since Dessau's `diagonal` and `column` turn the whole
 * composition or the title and take no turned item, and a strip too short for the words turns none (review R33 S7).
 */
export const TURN_ROLL: Partial<Record<Dialect, number>> = { dessau: 0.5, neue: 0.3 };
/** Neue's text size, a share of the width (spec 8.13: 0.024 to 0.03), drawn by the layout stream. */
export const NEUE_TEXT = [0.024, 0.026, 0.028, 0.03];
/** Dessau's text size, a share of the width. */
export const DESSAU_TEXT = 0.026;

/**
 * The dialect a spec draws in (spec 8.13): a picked layout's, else `pick.dialect`, else the layout seed by the odds from a
 * salted stream; a first graphic picked by hand that the drawn dialect does not list takes the dialect that does. Never
 * the colour or type seed (9.3).
 */
export function bauhausDialectOf(spec: Pick<Spec, 'pick' | 'seeds'> & { style?: Spec['style'] }): Dialect {
  const l = spec.pick.layout;
  if (l) for (const d of BH_DIALECTS) if (BH_LAYOUTS_OF[d]!.includes(l)) return d;
  if (spec.pick.dialect && BH_DIALECTS.includes(spec.pick.dialect)) return spec.pick.dialect;
  const u = rng(mix(spec.seeds.layout, BH_DIALECT_SALT))() * 100;
  let acc = 0, d: Dialect = 'dessau';
  for (const [x, w] of BH_DIALECT_ODDS) { acc += w; if (u < acc) { d = x; break; } }
  const m = spec.pick.motif;
  if (m && !(d === 'dessau' ? DESSAU_GRAPHICS : NEUE_GRAPHICS).includes(m)) return d === 'dessau' ? 'neue' : 'dessau';
  return d;
}

export type BarRole = 'ink' | 'accent';
/** A bar (spec 8.13): the layout's own geometry, a `rect` of the Scene, level or upright, in ink or the accent. */
export interface BhBar { r: Rect; role: BarRole; }
/** A form the layout stands alone (Dessau `diagonal`): 1 the square, 2 the triangle, 3 the circle. */
export interface BhForm { one: 1 | 2 | 3; r: Rect; }
export interface BhPlan {
  /** The text size, px: every layer but the title (Neue's one text size; Dessau's base). */
  text: number;
  /** Dessau's subhead, a multiple of the text size (1.4 to 2). */
  subK: number;
  bars: BhBar[];
  forms: BhForm[];
  /** The `forms` layout's trio. */
  trio?: Rect;
  /** Where the layers other than the title stack, level, flush left; from its top or its foot. */
  rest: Rect;
  restFrom: 'top' | 'bottom';
  /** The title stands on a bar (its foot at the box's foot) or hangs (its top at the box's top). */
  titleAlign: 'top' | 'bottom';
  /** Dessau `column`: the title is set a quarter turn in its box, reading upward, its foot toward the bar on `barSide`. */
  titleTurn?: boolean;
  /** How much larger than its size class the title may start (Dessau `diagonal` on a deep page). */
  titleGrow?: number;
  /** The one text item set a quarter turn, reading upward (spec 8.13), and its strip. */
  turn: Slot | null;
  turnBox?: Rect;
  /** Neue `axis`: the axis's x and weight; labels and the caption flush right against it on the left, the rest flush left on its right. */
  axis?: { x: number; w: number; leftTop: number };
  /** Neue `list`: the data rows under the heavy rule, the tab of the values; the subtitle follows the title in its box. */
  list?: { r: Rect; tab: number };
  /** The subtitle follows the title in the title's box (Neue `list` at the head). */
  flow?: boolean;
  /** The picture box is a disc (Neue `typophoto`): the graphic in it is cut to the disc. */
  disc?: boolean;
  /** Where the accent sits (Neue: one thing). */
  accent: 'bar' | 'graphic' | 'none';
  /** The quiet dialect: at most one cut-in (Neue). */
  quiet: boolean;
  /**
   * Neue, for the layers beyond the slots (spec 8.13: two sizes and two weights): the sizes the slots were set at, the
   * one text size and the title's; a layer is set at its size or flagged (review R33 E2).
   */
  fixed?: { text: number; title: number | null };
}

const CH = 0.7;
const charsOf = (s: string) => [...s.replace(/\s+/g, ' ').trim()].length;
const linesFor = (s: string, px: number, w: number, max: number) => Math.min(max, Math.max(1, Math.ceil((charsOf(s) * CH * px) / Math.max(1, w))));
/**
 * The depth of the layers other than the title stacked in a box `w` wide, at text size S, from the words alone (spec
 * 9.3: never a face). `skip`: a layer set elsewhere (the turned one).
 */
export function restNeed(tx: SlotText, w: number, S: number, dialect: Dialect, subK: number, skip: Slot | null = null): number {
  const parts: number[] = [];
  if (skip !== 'subtitle' && tx.subtitle.on && tx.subtitle.v.trim()) {
    const px = dialect === 'neue' ? S : S * subK;
    parts.push(linesFor(tx.subtitle.v, px, w, 3) * px * 1.18);
  }
  const pairs = tx.info.on ? tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim()) : [];
  if (skip !== 'info' && pairs.length) parts.push(dialect === 'neue' && w > S * 14 ? pairs.length * S * 1.45 : pairs.length * S * 2.55);
  if (skip !== 'caption' && tx.caption.on && tx.caption.v.trim()) parts.push(linesFor(tx.caption.v, S * 1.1, w, 2) * S * 1.3);
  if (!parts.length) return 0;
  return Math.ceil(parts.reduce((a, b) => a + b, 0) + (parts.length - 1) * S * 0.9);
}
/** The length of a layer set on one or two lines up a strip, at size S, from the words alone. */
export function turnLength(tx: SlotText, slot: Slot, S: number): number {
  const v = slot === 'subtitle' ? tx.subtitle.v : slot === 'caption' ? tx.caption.v : '';
  return charsOf(v) * 0.86 * S;
}
/** The words of the title, for the estimate of its room. */
export const titleChars = (tx: SlotText) => (tx.title.on ? charsOf(tx.title.v) : 0);
