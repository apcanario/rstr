/**
 * The five parts of a style (spec 8.7) and what they share. A style is a named set of five parts and nothing
 * else. Parts never import each other: they meet through the Plan (the boxes layout decided) and the Scene so far.
 */
import type { Form, Palette } from '../../data/palettes/types';
import type { Pairing } from '../../data/pairings';
import type { Rect, Xf } from '../geom';
import type { Measure } from '../measure';
import type { Rng } from '../rng';
import type { GraphicItem, Item } from '../scene';
import type { Dialect, Level, Slot, SlotText, Spec } from '../spec';
import type { Control, ControlQuery } from '../controls';
import type { TreatList } from '../treat';
import type { FormGeom } from '../graphics/form';
import type { Seg } from '../graphics/rulings';
import type { TilePlan } from './shared/tiles';
import type { BhPlan } from './shared/bauhaus';
import type { DsPlan } from './shared/destijl';
import type { CvPlan } from './shared/constructivist';
import type { AdPlan } from './shared/artdeco';
import type { PkPlan } from './shared/punk';
import type { VpPlan } from './shared/vapor-lists';
import type { PhotoField, PhotoRole } from '../photo';

/** What every part is called with for one candidate. */
export interface PartCtx {
  spec: Spec;
  /** The four slots the type part sets: the lead layer of each slot's level (spec 8.6, `slotsOf`). Parts read text here, never spec.text. */
  tx: SlotText;
  W: number;
  H: number;
  story: boolean;
  top: number;         // text area, y (world, untransformed)
  bot: number;
  /** The text area before room was kept at its foot for the layers beyond the slots (spec 8.6); absent: top and bot. */
  top0?: number;
  bot0?: number;
  /** The height kept for those layers (bot0 - bot); 0 without them. A transformed page keeps as much at its own foot. */
  keep: number;
  m: Measure;
  /** The palette's form for the spec's mode: roles only. */
  P: Form;
  T: Pairing;
  /** The layout stream from its start, read in a fixed order whatever the candidate. */
  rf: Rng;
  /**
   * A candidate decision. Always takes one draw from rf so the frame stays put; candidate 0 keeps
   * that draw's value, later candidates draw from their own stream, the fallback takes safe (or list[0]).
   */
  cand<T>(list: readonly T[], safe?: T): T;
  /** Title size cap for this candidate: 1 for the first, smaller for later ones. */
  cap: number;
  k: number;           // candidate index; -1 is the fallback
  fallback: boolean;
  /** The graphic stream, counted: ground draws first, graphics carry on from where it stopped. */
  rg: Rng & { n: number };
}

export type Transform = 'none' | 'tilt' | 'quarter';
export const TRANSFORMS: Transform[] = ['none', 'tilt', 'quarter'];
export type SizeClass = 'small' | 'normal' | 'oversize';
export const SIZE_CLASSES: SizeClass[] = ['small', 'normal', 'oversize'];

/**
 * Named boxes in the local page, a vocabulary every part may read. `text` (the whole text area) is always set;
 * the rest are set where the layout has them, and a part reading one that is absent must cope (draw nothing,
 * or return null from type).
 */
export interface Boxes {
  /** The area all text sits in. */
  text: Rect;
  /** The area the title may take: its own area where the layout gives it one, else the text area. Set whenever the title has text. */
  title?: Rect;
  /** The second part of a title split across the page (spec 8.3: title split across top and bottom); absent: one part. */
  title2?: Rect;
  /** Where the slot goes, when the layout gives it its own row. */
  subtitle?: Rect;
  info?: Rect;
  caption?: Rect;
  /** Where the main graphic goes (in the frame `Plan.gframe` where the plan has one). */
  graphic?: Rect;
  /** Where a second graphic goes, apart from the first (Swiss `bands`: one or two fields carry a graphic, spec 8.1). */
  graphic2?: Rect;
  /** A plate of ground the text sits on. */
  panel?: Rect;
  /** One thin strip that holds every text layer but the title, a row each (Brutalist `wall`, spec 8.3). */
  strip?: Rect;
  /**
   * A full or split field of colour (spec 8.1): the accent where some ink reaches 4.5:1 on it, else the ink
   * (`fieldColour` in parts/shared/field.ts). Graphics draws it under everything; type sets text on it in an ink
   * that passes. Graphics in the field are drawn in colours that show on it.
   */
  field?: Rect;
  /** Above and below the horizon. */
  sky?: Rect;
  floor?: Rect;
}

/**
 * What layout decides (review R13 S1): the composition, named boxes, and a typed vocabulary every layout fills
 * and every part may read. Each value means the same thing whatever the style; numbers a single part needs for
 * itself (rule weights, row heights) live in that part.
 */
export interface Plan {
  frame: string;
  transform: Transform;
  /** Local page -> world. Absent: the page is the canvas. Ground items are never transformed. */
  xf?: Xf;
  /** The local page: where layout put things. */
  page: Rect;
  boxes: Boxes;
  /** The page margin, px. */
  margin: number;
  /** One grid column, px (the inner width over six where the layout has no grid of its own). */
  module: number;
  /** The gutter between blocks, px. */
  gutter: number;
  /** How many columns text is set in from the margin. */
  axis: number;
  /** The title size class. */
  size: SizeClass;
  /** Which end of the text area the title band sits at. */
  titleSide: 'top' | 'bottom';
  /** Which side secondary blocks (info) sit on. */
  side: 'left' | 'right';
  /** Where ground meets sky, y in px; the page's bottom edge where the layout has no horizon. */
  horizon: number;
  /** The angle (radians) the type is slanted at; 0 is upright. */
  slant: number;
  /** Which title line the type emphasises (taken modulo the line count). */
  emphasis: number;
  /**
   * The frame `boxes.graphic` is drawn in, in the local page (Swiss `diagonal`: the graphic built on an axis of 30, 45
   * or 60 degrees, spec 8.1); absent: the page's own.
   */
  gframe?: Xf;
  /** Fields of flat colour the page is divided into, beside the text's (Swiss `bands`, spec 8.1), in page order. */
  fields?: Rect[];
  /** The graphics the layout's construction is built from, where it names them (Swiss constructive layouts, spec 8.1). */
  graphics?: string[];
  /** The point, as shares of the graphic's box, a construction grows from (a corner, or the centre on a grid crossing). */
  anchor?: { x: number; y: number };
  /** The grid's column count (Swiss: 4, 6, 8 or 12, spec 8.1); `module` is one column. */
  cols?: number;
  /** The disc the composition centres on (a sun), if any. */
  focus?: { x: number; y: number; r: number };
  /** The title, all Japanese, is set in vertical columns, top to bottom, right to left (spec 8.11, `layout.vertical`). */
  vertical?: boolean;
  /** The title is set reading up the page, in boxes.title (spec 8.1, title vertical up the left edge). */
  titleUp?: boolean;
  /** Where each text slot goes, from the style's own list of positions (spec 8.5); absent: the style's first. */
  pos?: Partial<Record<Slot, string>>;
  /** The style's dialect where it has more than one (Postmodern: ice cream or photocopy, spec 8.2); absent: its first. */
  dialect?: Dialect;
  /**
   * Advanced control ids this design ignores (spec 10.3: a control is shown only where it changes the design): the
   * parts add the ones only they can tell, such as a size class that leaves the band as it is.
   */
  inert?: string[];
  /**
   * Set when the type part is called again to set one more layer of a slot's level (spec 8.6, `TypePart.solo`): the
   * part sets that one slot by its own rules and leaves out the page's furniture (a tag, an accent bar, a panel).
   */
  solo?: boolean;
  /** The cells of a series (Swiss Programme, spec 8.1): each the graphic box of one cell, in page order. */
  cells?: Rect[];
  /** Where each cell's index (01, 02, ...) goes, under its cell (spec 8.1): set by the type part as label text (review R25 S7); absent: no index. */
  cellLabels?: Rect[];
  /** The fields the info pairs are set in, one pair a field (Swiss Now `ticket` and `edge`); absent: the grid's columns. */
  infoCols?: Rect[];
  /** The flat form the title is reversed out of (Swiss Basel `counter`, spec 8.1), in the page. */
  form?: FormGeom;
  /**
   * The arrow each info label carries (Swiss Now `edge` and `ticket`, spec 8.1: labels "with arrows"), drawn by the type
   * part after the label's ink, pointing right, up or down (review R25 S2); absent: none.
   */
  labelArrow?: 'right' | 'up' | 'down';
  /** Hairlines the layout draws (Swiss Programme's visible grid, Now's frame, leaders and field borders). */
  rulings?: Seg[];
  /** The page's inner margin where a hairline frame stands one margin in (Swiss Now): text keeps this far from the edge. */
  inner?: number;
  /** Every bordered cell of an exposed grid (Brutalist `cells`, spec 8.3), drawn as borders by the type part. */
  frames?: Rect[];
  /** The cropped title (Brutalist `cropped`, spec 8.3): the side the canvas cuts it at and the share it loses there. */
  crop?: { side: 'left' | 'right' | 'top' | 'bottom'; s: number };
  /** Full-width rules the type part draws in ink (Brutalist Raw `document`, spec 8.3): solid bars. */
  rules?: Rect[];
  /** The border of every bordered box and table cell, px (Brutalist Raw, spec 8.3: 2 to 6 at 1080). */
  border?: number;
  /**
   * Neo's card style for the design (spec 8.3): the outline weight `o` (6 to 12 px at 1080), the thinner second weight
   * for small things, and the one hard shadow's offset (down, and to one side). Read by type and graphics alike.
   */
  neo?: { o: number; thin: number; dx: number; dy: number };
  /** The role each Neo text card is filled with (the dominant accent on the largest; spec 8.3). */
  roles?: Partial<Record<Slot, 'accent' | 'accent2' | 'accent3' | 'ground'>>;
  /** Neo's graphic cards (spec 8.3: each graphic drawn as a card), drawn under the text cards, with the role each is filled with. */
  cards?: { r: Rect; role: 'accent' | 'accent2' | 'accent3' | 'ground' }[];
  /** How Neo sets the info and the caption (spec 8.3): in a window or a table card; in a pill or a tag. */
  infoAs?: 'window' | 'table';
  capAs?: 'pill' | 'tag';
  /** Where the title is set inside its card where that is less than the card (Neo `window`: the body clear of the small windows). */
  titleRoom?: Rect;
  /** Where Neo's billboard ground is: the full-bleed accent field under the title (spec 8.3). */
  bill?: Rect;
  /** Tiles (spec 8.12): the tiling, the module in each tile, the counts drawn; every part of the style reads it. */
  tiles?: TilePlan;
  /** One size, px, every text layer beyond the slots is set at (Bauhaus Neue, spec 8.13: two sizes); absent: its level's, down to its least. */
  layerPx?: number;
  /** Bauhaus (spec 8.13): its bars, forms, text rooms and setting rules, which its type and graphics parts read. */
  bh?: BhPlan;
  /** De Stijl (spec 8.14): its bars, its fields and what each holds; every part of the style reads it. */
  ds?: DsPlan;
  /** Constructivist (spec 8.15): its angle, its bars and forms, the title's rows or room, the level text at the foot. */
  cv?: CvPlan;
  /** Art Deco (spec 8.16): its frame, its art on the axis and in pairs, the rooms of its text. */
  ad?: AdPlan;
  /** Punk / Zine (spec 8.17): its flat forms, its pictures, the rooms of its title and of its typed text. */
  pk?: PkPlan;
  /** Vaporwave's second draw (spec 8.4): the scene, which its ground, graphics and type read. */
  vp?: VpPlan;
}

/** A plan with every shared value at its neutral setting, for a layout to fill in. */
export function basePlan(frame: string, page: Rect, margin: number): Plan {
  return {
    frame, transform: 'none', page, boxes: { text: { x: margin, y: margin, w: page.w - 2 * margin, h: page.h - 2 * margin } },
    margin, module: (page.w - 2 * margin) / 6, gutter: Math.round(page.w * 0.02), axis: 0, size: 'normal',
    titleSide: 'top', side: 'left', horizon: page.y + page.h, slant: 0, emphasis: 0,
  };
}

/** Picks that make a part draw one of its library graphics (for the range-end proofs): absent, no pick is needed. */
export type PickFor = (graphic: string) => Partial<Spec['pick']>;
export interface GroundPart {
  id: string; /** library graphics it draws */ uses: string[]; ground(c: PartCtx, plan: Plan): Item[];
  /** A surface pass drawn over everything, type included (spec 8.7: the copier pass belongs to the ground). */
  pass?(c: PartCtx, plan: Plan, items: Item[]): Item[];
  pickFor?: PickFor;
  /** Its Advanced controls for the design on screen (spec 10.3), shown on the Graphic tab. */
  controls?(q: ControlQuery): Control[];
}
export interface LayoutPart {
  id: string; layouts: string[]; /** at 1080 wide */ margin: number; plan(c: PartCtx): Plan | null;
  /** Layouts the Layout picker offers that the layout stream never rolls (Brutalist `cropped`, spec 8.3); the variety tests leave them out. */
  advanced?: string[];
  /** The dialects it can lay out, where the style has more than one (spec 8.2). */
  dialects?: Dialect[];
  /** The layouts of each dialect. */
  layoutsOf?: Partial<Record<Dialect, string[]>>;
  /**
   * The dialect a spec draws in, before any candidate (Swiss, spec 8.1): from the spec's picks and the layout seed only,
   * so the pairing's fetched faces (`TypePart.rolesOf`) can follow it and the colour and type seeds never move it (9.3).
   */
  dialectOf?(spec: Spec): Dialect;
  /** Whether the spec's title is set vertically (spec 8.11, `withVertical`): absent where the style never sets one. */
  verticalOf?(spec: Spec): boolean;
  /** The positions of each slot it reads from `text.<slot>.pos` (spec 8.5), the first the default; absent: none. */
  positions?: Partial<Record<Slot, string[]>>;
  /** Its Advanced controls (spec 10.3), shown on the Layout tab. */
  controls?(q: ControlQuery): Control[];
}
export interface GraphicsPart {
  id: string;
  /** Library graphics it draws (their parameters are tested at both ends). */
  uses: string[];
  /** What the variety tests count: every one must appear in 300 shuffles. */
  vocab: string[];
  /** Values pick.motif may take. */
  motifs: string[];
  /** Graphics a layout always draws whatever the Elements filter says: not offered as switches or tiles (review R24 M1). */
  fixed?: string[];
  /** Graphic items in the plan's local frame. */
  place(c: PartCtx, plan: Plan): Item[];
  /** After type: read the finished Scene (world) and adjust its own items (knock-outs). */
  after?(c: PartCtx, plan: Plan, items: Item[]): void;
  pickFor?: PickFor;
  /** What the Elements switches of this design list, where its draw has fewer graphics than `vocab` (Vaporwave's first draw, spec 8.4). */
  switches?(spec: Spec): string[];
  /** What the variety tests count, per dialect, where the style has more than one. */
  vocabOf?: Partial<Record<Dialect, string[]>>;
  /**
   * A library parameter's range as this style draws it, where narrower than the library's (review R22 S2: Swiss and
   * Brutalist draw only some of shade's renders): graphic -> parameter -> [min, max]. Advanced offers only this range.
   */
  ranges?: Record<string, Record<string, [number, number]>>;
  /** Its Advanced controls (spec 10.3), shown on the Graphic tab. */
  controls?(q: ControlQuery): Control[];
  /** The photo treatments it allows and its favourite (spec 8.9, R15): what the graphic stream draws from. */
  treatments: TreatList;
  /** The same per dialect, where the style has more than one (spec 8.2). */
  treatmentsOf?: Partial<Record<Dialect, TreatList>>;
  /**
   * It places the design's photo itself (Tiles, spec 8.12: in its photo module, edge to edge, nothing over it), so the
   * placement search of spec 8.9 is not run.
   */
  ownPhoto?: true;
  /** The roles the photo may take in a dialect (spec 8.9), where narrower than every role (Bauhaus Neue: its picture box, 8.13). */
  photoRolesOf?: Partial<Record<Dialect, PhotoRole[]>>;
  /** The same by what the layout gave, for a style with no dialects (Constructivist, spec 8.15). */
  photoRoles?(plan: Plan): PhotoRole[];
  /**
   * A field that paints all of its box, so a photo in the ground does not show under it (spec 8.9, RS-16: Vaporwave's water), and
   * what each graphic hides of such a photo, a share of its box. A photo that the field hides lies in the field. Null: no such rule.
   */
  photoField?(spec: Spec): PhotoField | null;
}
/**
 * How a style sets a text layer of one level beyond the four slots (spec 8.6): face (a pairing role), case, start size
 * (share of the canvas width), minimum, line pitch, most lines, tracking (em), which end of the text area it is looked
 * for from, alignment, and the plate it sits on (a palette role; the ground where the form has none).
 */
export interface LevelSet {
  font: 'display' | 'text' | 'label' | 'serif' | 'mono' | 'pixel' | 'heavy' | 'labels' | 'plain';
  upper: boolean; size: number; min: number; lh: number; lines: number; track: number;
  /** Set in lower case where not upper (Swiss Programme, spec 8.1). */
  lower?: boolean;
  from: 'top' | 'bottom'; align: 'left' | 'centre'; plate: 'ground' | 'paper' | 'window';
  /**
   * The places a layer of the level may go, the first its default (spec 8.6, 10.3): `head` looks for room from the
   * top of the text area, `foot` from the bottom. Two or more places give its row a position control in Advanced.
   */
  places: ('head' | 'foot')[];
  /**
   * Where a layer set on a plate by the shared placer may go over a graphic (review R17 S3): only where the style sets
   * text on a plate itself (true, or the frames that do). Elsewhere a layer with no room clear of the graphics is flagged.
   */
  over: boolean | string[];
}
export type LevelSets = Record<Level, LevelSet>;

export interface TypePart {
  id: string;
  min: Record<Slot, number>;
  /** Every level's treatment and places for the layers it does not set itself (spec 8.6). */
  levels: LevelSets;
  /** The same per dialect, where the style has more than one. */
  levelsOf?: Partial<Record<Dialect, LevelSets>>;
  /**
   * A second layer of a slot's level (spec 8.6: two layers of one level are set alike): the plan to call `set` with
   * so that it sets that slot alone, by its own rules, in `room` (local page; `region` is the whole text area). The
   * shared placer calls `set` with only that slot on and checks where the result lands.
   */
  solo(plan: Plan, slot: Slot, room: Rect, region: Rect, c: PartCtx): Plan;
  /** The plan the layers beyond the slots are placed on, once the slots are set (`text`), where the style's rules tie them to it (Bauhaus Neue: the slots' own two sizes). */
  layerPlan?: (plan: Plan, text: Item[]) => Plan;
  /** The style's own text crosses graphics by rule (photocopy words carry a paper halo; Vaporwave's graphics knock out round glyphs). */
  soloOver?: (plan: Plan) => boolean;
  /** Slots whose second layer is not held to the lead's size (Brutalist: every title line fills the width, 8.3). */
  soloFree?: Slot[];
  /** Graphics no text layer may cover (Vaporwave: the sun, 8.4); the layer keeps off them as off text. */
  keepOff?: (g: GraphicItem) => boolean;
  /** Text items and their plates in the plan's local frame, or null if this candidate cannot hold the text. `below` is the Scene so far (world). */
  set(c: PartCtx, plan: Plan, below: Item[]): Item[] | null;
  /**
   * Advanced control ids this type part leaves without effect on the plan it sets (`Plan.inert`), read by compose after
   * `set`; `set` itself never writes the plan (Carried R20 (from R24)).
   */
  inertOf?(c: PartCtx, plan: Plan): string[];
  /** Its Advanced controls (spec 10.3), shown on the Type tab. */
  controls?(q: ControlQuery): Control[];
  /** It reads a title weight (spec 10.3 Type, `type.weight`, R21): the pairing is drawn with its title at that weight. A person's own family has it in each style (6.1). */
  titleWeight?: boolean;
  /** The pairing roles beyond the drawn ones each dialect sets text in (spec 6: only the faces the drawn dialect uses are fetched). */
  rolesOf?: Partial<Record<Dialect, ('labels' | 'narrow' | 'wide' | 'plain' | 'plainBold')[]>>;
  /**
   * It sets every text layer itself, each its own module (Tiles, spec 8.12): no room is kept for layers beyond the slots
   * and the shared placer is not run; its items carry their layer's id.
   */
  all?: true;
}
export interface PalettePart { id: string; list: Palette[]; }

export interface Parts { ground: GroundPart; layout: LayoutPart; type: TypePart; graphics: GraphicsPart; palette: PalettePart; }
export const PART_KINDS = ['ground', 'layout', 'type', 'graphics', 'palette'] as const;

export const textArea = (story: boolean, H: number, M: number) => ({ top: story ? 260 : M, bot: story ? 1600 : H - M });
