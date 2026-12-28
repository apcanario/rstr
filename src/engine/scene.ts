/** A Scene is plain data: what to draw and where. layout() makes it, paint() draws it. */
import type { Quad, Rect, Xf } from './geom';
import type { Slot } from './spec';
import type { Mix } from './colour';
import type { PanelCut } from './cuts';

/**
 * A face. `jp` (spec 8.11, R32): the Japanese voice paired with it, set only on a design that holds Japanese; the browser
 * sets each Japanese character in it, the rest in the face itself (a fallback in the font list, per character).
 * `alt` (spec 6.1): the bundled family that draws a letter which a person's own font does not have.
 */
export interface FontRef { family: string; weight: number; italic?: boolean; jp?: JpRef; alt?: string; }
/** A Japanese voice's family at one weight (spec 8.11). */
export interface JpRef { family: string; weight: number; }
/**
 * The family name the Japanese voice is registered under (fonts.ts): one family per voice and weight, registered for every
 * weight and style asked for, so the face drawn is always this one whatever weight its Latin face asks for.
 */
export const jpAlias = (j: JpRef) => `rstr-jp ${j.family} ${j.weight}`;
export const fontCss = (f: FontRef, px: number) => `${f.italic ? 'italic ' : ''}${f.weight} ${px}px "${f.family}"${f.alt ? `, "${f.alt}"` : ''}${f.jp ? `, "${jpAlias(f.jp)}"` : ''}`;

/** A vertical or angled linear gradient. With em: true the coordinates are in ems relative to each run's baseline origin. */
export interface Linear { kind: 'linear'; x0: number; y0: number; x1: number; y1: number; stops: [number, string][]; em?: boolean; }
export type Paint = string | Linear;

export interface Run { s: string; x: number; y: number; sx?: number; sy?: number; }

export interface TextItem {
  kind: 'text';
  slot: Slot;
  part: string;              // which piece of the slot: 'line0', 'label1', 'value1', ...
  font: FontRef;
  size: number;              // px before run scale
  tracking: number;          // px
  runs: Run[];
  xf?: Xf;
  clip?: Rect;               // local
  fill: Paint;
  /**
   * An outline drawn under the fill. With halo: true it is an edge in the paper colour round every glyph
   * (Postmodern photocopy, spec 8.2): the fill sits on it, so rule 4 checks the fill against the halo.
   */
  /**
   * `inner`: the stroke also runs this many px inside the contours, drawn over the fill (Vaporwave's chrome title under
   * Grain and Grunge, R20); never wider than `width`, so the item's box is the one it has without it.
   */
  stroke?: { paint: Paint; width: number; halo?: boolean; inner?: number };
  /** Offset copies drawn under the text; `halo`: the copy gets its own outline at the text's stroke width, so it
   *  reads as its own copy over what is under it (the photocopy ghost, review R6 E1). */
  echoes?: { dx: number; dy: number; paint: Paint; halo?: Paint; outline?: number }[];
  /**
   * The line is stroked, not filled (Brutalist's outline fill, spec 8.3, R26): `stroke` is drawn centred on the glyphs'
   * contours, `stroke.width` px wide in its thinner direction, and nothing fills the letters; the stroke carries legibility.
   */
  hollow?: true;
  /** Which of Brutalist's line fills drew it (spec 8.3, R26); absent: solid. */
  lineFill?: 'outline' | 'split';
  /** A light round the letters, drawn under them (Vaporwave's second draw, spec 8.4): never counted as ink, nor in the item's box. */
  glow?: { colour: string; blur: number };
  /** Text items of one group may overlap each other (the photocopy title's colliding words, spec 8.2); never another item. */
  group?: string;
  /** Rules of 9.2 waived for this item, by number: only rule 4, only for photocopy title words with the paper edge off (spec 8.2). */
  waive?: number[];
  quad: Quad;                // world ink bounds, including echoes and stroke
  ink: string[];             // the colours that carry legibility, checked for contrast
  px: number;                // effective size: size times the smallest run scale
  min: number;               // the style's minimum for this text
  /** The text layer it draws (spec 8.6): its id. */
  lid?: string;
  /** Set by the shared layer placer (a layer beyond the four slots), not by the style's own slot rules. */
  extra?: boolean;
  /** Text of the design itself, not of a text layer (Swiss Programme's cell indices, review R25 S7): no layer draws it. */
  furniture?: true;
  /** A fill (and its ink) mixed from two palette colours: a colour edit mixes it again (recolour.ts, review R12 S1). */
  mixed?: { fill: Mix };  /** The photocopy title's boxed word (paper letters on a toner box, spec 8.2): marked for the smoke's read (review R12 M5). */
  boxed?: true;
  /** Tiles (spec 8.12): the tile it is drawn in. */
  tile?: number;
  /** A vertical title (spec 8.11): its columns, right to left, as drawn (a run per character). */
  vertical?: string[];
}

export interface RectItem {
  kind: 'rect';
  r: Rect;                   // local
  xf?: Xf;
  fill: Paint;
  plate?: boolean;           // sits under text on purpose
  /** A plate the contrast repair put under text (a colour edit, or a library palette's text, spec 5, 5.1): not a box of the layout (R30). */
  repair?: boolean;
  shadow?: { dx: number; dy: number; fill: string };
  stroke?: { colour: string; width: number };
  quad: Quad;                // world, fill only (the shadow is in shadowQuad)
  shadowQuad?: Quad;
  /** A fill mixed from two palette colours: a colour edit mixes it again (recolour.ts, review R12 S1). */
  mixed?: { fill: Mix };
  /** Corner radius, px: Neo's pill only (spec 8.3: no rounded corner in Brutalist but the pill, R27). */
  round?: number;
  /**
   * What the rect is in Brutalist's Raw and Neo dialects (spec 8.3, R27), for the tests: a Neo card or pill (outline and
   * shadow), a window's title bar or one of its squares, a Raw table or frame cell, the title's underline, a full rule;
   * a Bauhaus bar (spec 8.13, R33: the layout's own geometry); a De Stijl bar or field (spec 8.14, R34).
   */
  part?: 'card' | 'pill' | 'winbar' | 'winbox' | 'cell' | 'underline' | 'rule' | 'field' | 'bar' | 'frame' | 'gem' | 'gemrow' | 'form' | 'scrap' | 'strip' | 'tape' | 'leader';
  /** What is filled of the rect, in shares of it (Art Deco, spec 8.16): polygons, flat x, y; absent: all of it. */
  poly?: number[][];
  /** Tiles (spec 8.12): the tile it is the field of, or drawn in. */
  tile?: number;
}

export interface GraphicItem {
  kind: 'graphic';
  name: string;              // graphics registry key
  box: Rect;                 // world clip box
  xf?: Xf;                   // for single placed shapes
  seed: number;              // graphic stream seed
  skip: number;              // draws to skip before drawing (keeps the spike's stream order)
  colours: Record<string, string>;
  params: Record<string, number | string | boolean>;
  fills: string[];           // every colour the graphic can show, for the contrast rule
  quad: Quad;                // world extent
  /** The composition transform (tilt, quarter turn): box, clip and xf are in its local frame. */
  frame?: Xf;
  /** The clip: the box (default), the disc inscribed in it, for a graphic cut into another (spec 8.0), or a photo's broken edges in the water (`photoswell.ts`, 8.9). */
  cut?: 'rect' | 'disc' | 'swell' | PanelCut;
  /** Drawn left of the middle of its box, and the same reflected to the right (the centred family, spec 8.16). */
  mirror?: true;
  /** Drawn reflected about the middle of its box: the right one of a mirrored pair (spec 8.16). */
  flip?: true;
  /** Filled inside the clip before the graphic draws: the plate a cut-in sits on. */
  plate?: string;
  /**
   * Colours mixed from two palette colours at layout time (photocopy contours and tape): colour key -> the two
   * colours and the share of the second. A colour edit mixes them again from the edited colours (recolour.ts).
   */
  mixed?: Record<string, Mix>;
  /** Depth (spec 8.0): ground, back graphics, front graphics. Text is the top layer. A mark (spec 7.2) sits in free space over all of them. */
  layer?: 'ground' | 'back' | 'front' | 'mark';
  /** The first graphic of the design when it is drawn after the graphics cut into it (Swiss shapes): counted first. */
  lead?: boolean;
  /** What the variety tests count this graphic as, if not its name (a Postmodern shape counts as its shape). */
  tag?: string;
  /**
   * A surface pass over everything drawn before it, type included (the photocopy copier pass, spec 8.2): texture
   * like a finish, so rule 3 does not count it as a graphic over text, and contrast is checked before it.
   */
  pass?: boolean;
  /** A surface pass's free distances from the left, right and top sides to the nearest text, as shares of the page:
   *  read from the finished text like `knock`, so the pass's dark edges keep off it (review R6 S3). */
  keep?: { l: number; r: number; t: number };
  /**
   * The photo (spec 8.9): what its pixels measured under text items, each quad wholly inside the photo's clip. Behind a
   * text item a region contains, the photo shows only these colours and nothing under it shows (it is opaque).
   */
  regions?: { quad: Quad; fills: string[] }[];
  avoid?: Quad[];            // text quads the graphic keeps off: nothing of it lies directly behind their ink
  /**
   * It keeps off every text item of the Scene (Swiss Programme's and Now's hairlines, Basel's form, R25): the part that
   * places it cuts every text item's ink box out of it once the text is set (`avoid`), so nothing of it is ever behind
   * type and the contrast rule does not read it.
   */
  yields?: true;
  knock?: { glyphs: number[]; boxes: Quad[]; pad: number };  // what paint cuts out: big text by its glyphs (padded), small text by its box
  /** Graphics in a row that say so are drawn on one layer and cut out round the letters once (Vaporwave's second draw: a dozen of them). */
  joined?: true;
  /** Tiles (spec 8.12): the tile it is drawn in. */
  tile?: number;
}

/** Tiles (spec 8.12): one tile of the design, as drawn: where, which module, its field and text colour (before any edit). */
export interface SceneTile { r: import('./geom').Rect; kind: string; lid?: string; lead?: boolean; field: string; text: string; }

/** De Stijl (spec 8.14): one field of the design, as drawn: where, ground, grey or colour, what it holds, and its accent (0, 1, 2; -1 none). */
export interface SceneField { r: import('./geom').Rect; kind: 'ground' | 'tint' | 'colour'; hold: string; lids: string[]; lead?: boolean; accent: number; /** Its colour, before any edit. */ fill: string; }

export type Item = TextItem | RectItem | GraphicItem;

export interface Scene {
  w: number;
  h: number;
  style: string;
  format: string;
  palette: string;
  pairing: string;
  layout: string;            // the candidate that passed, or 'fallback'
  frame: string;             // which of the style's layouts was drawn (title-top, graphic-above, ...)
  transform: string;         // none, tilt or quarter (spec 8.0)
  graphics: string[];        // the graphics drawn, first one first, as the variety tests count them (ground layer excluded)
  ground: string;
  items: Item[];
  fonts: string[];           // families the layout measured with or drew
  faces: string[];           // faces (faceKey) the layout measured with or drew: what the font check tests
  /** Text that could not reach the contrast of spec 5 with this design's edited colours: it keeps its plate (Advanced warns). */
  colourWarn?: string[];
  /** The design's colours as palette roles (spec 5), read before any edit: `designRoles` in controls.ts. */
  /** Advanced control ids the design ignores (Plan.inert): the Advanced tabs hide them. */
  inert?: string[];
  /** Text layers that are on and could not be drawn in full (spec 8.6): not drawn, or shortened. The Text tab flags their rows. */
  flagged?: string[];
  /** Where the design's logo went (spec 8.10, R31): at what share of the width, on a plate or not, and why if moved. */
  logo?: import('./logo').LogoNote;
  /** Tiles (spec 8.12): the tiles and the counts of the modules drawn (the Modules control shows these). */
  tiles?: SceneTile[];
  /** De Stijl (spec 8.14): its fields, the area that its lattice is drawn in, and the room a field keeps inside its edges. */
  fields?: SceneField[];
  /** Constructivist (spec 8.15): the design's angle, as `layout.angle` counts it, and after which word its title is split. */
  angle?: number;
  /** Art Deco (spec 8.16): the room on the axis that is kept for the logo; Punk / Zine (8.17): on the left margin. */
  logoRoom?: import('./geom').Rect;
  /** What of that angle the page shows: the angle itself, only its side (`corner`: which corner the rays grow from), or `level` for nothing; Art Deco: the frame. */
  slant?: string;
  split?: number;
  /** The rooms that its text was given, whatever the face made of them: the logo keeps off these, so a new face moves no logo (9.3). */
  rooms?: Quad[];
  lattice?: { r: import('./geom').Rect; pad: number };
  modules?: { text: number; graphic: number; photo: number; colour: number };
  designRoles?: ('ground' | 'ink' | 'accent' | 'accent2' | 'accent3' | 'paper' | 'toner' | 'spot' | 'window' | 'windowInk' | 'chrome')[][];
}
