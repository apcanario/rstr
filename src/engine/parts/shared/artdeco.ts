/**
 * Art Deco (spec 8.16, R36): what its five parts share, and the plan that the layout part writes for the ground, the type and
 * the graphics (`AdPlan`, read through the Plan, never through another part). The layout reads the words and never a face
 * (`adInk`), so the type seed moves no frame and no graphic (9.3).
 */
import type { PanelCut } from '../../cuts';
import type { Rect } from '../../geom';
import { hasJp } from '../../japanese';
import { mix, rng } from '../../rng';
import type { Spec } from '../../spec';
import { TRACK, type InkOf, type TitleShape } from './centred';
import { estW } from './constructivist';

export const AD_LAYOUTS = ['sunrise', 'marquee', 'tower', 'medallion', 'arch', 'chevrons', 'fan', 'pylons'];
export const AD_GRAPHICS = ['scallop', 'ziggurat', 'zigzag', 'rays', 'tri', 'steps', 'arcs', 'rings', 'disc', 'lines', 'quarter', 'squares', 'gradgrid', 'bars'];
export const AD_FRAMES = ['none', 'line', 'double', 'stepped'] as const;
export type AdFrame = (typeof AD_FRAMES)[number];
export const AD_SIZES = ['normal', 'oversize'] as const;
export const AD_MARGIN = 56;
export const AD_MIN = { title: 24, subtitle: 22, info: 22, caption: 22 };
/** What Advanced offers for the tracking of the title, in ems. */
export const AD_TRACKS = [0.06, 0.1, 0.15, 0.2, 0.3];
export const AD_SHAPES: TitleShape[] = ['centred', 'measure'];

export type AdRole = 'ground' | 'ink' | 'accent' | 'accent2';
/** A flat piece of the layout's own: a bar, a rim, the sun; `poly` in shares of the box. */
export interface AdBar { r: Rect; role: AdRole; poly?: number[][]; part?: 'frame' | 'form' | 'rule'; over?: true; }
/** A box for a library graphic, on the axis or the left one of a pair. */
export interface AdArt {
  r: Rect;
  /** The graphics that suit the box, the first the layout's own; `own`: how often in 100 that one is drawn. */
  pool: string[]; own: number;
  pair?: true; cut?: PanelCut | 'disc';
  /** What it stands on: the page, or a plate of this role. */
  on?: AdRole;
  /** The second place of a page: it takes no pick by hand and no photo. */
  second?: true;
  /** The photo goes here where the design has one. */
  photo?: true;
  /** A disc may be cut into it: its middle and its width. */
  cutAt?: { y: number; d: number };
  /** Values that the place holds its graphic to, by graphic; a value set by hand is drawn as set. */
  hold?: Record<string, Record<string, number>>;
}
export interface AdPlan {
  cx: number; frame: AdFrame; bars: AdBar[]; arts: AdArt[];
  /** The room of the words, and which of them stand in it from the head. */
  zone: Rect; order: ('title' | 'subtitle' | 'info')[];
  /** Rooms of their own for the subtitle (between two fans) and the caption (at the foot of the frame). */
  sub?: Rect; cap?: Rect;
  /** The title on a band across the page. */
  band?: { x: number; w: number; role: AdRole };
  /** The words on a framed plate over the art. */
  plate?: Rect;
  /** A square page with a photo and a logo: its subtitle is set smaller, so that it stands on one line. */
  full?: true;
  gem: 'gem' | 'chevrons' | 'rule' | 'none';
  /** The title in the accent, where that is read. */
  loud: boolean;
  extra?: Rect; logo?: Rect;
}

/** The capitals of a face, guessed: neither the narrowest nor the widest of the list. */
export const adInk: InkOf = (s) => ({ w: estW(s) * 1.04, up: hasJp(s) ? 0.86 : 0.72, down: hasJp(s) ? 0.08 : 0.01, n: [...s].length });
/** The tracking and the shape of the title: Advanced, else the type seed. */
export function trackOf(spec: Spec): { track: number; shape: TitleShape } {
  const r = rng(mix(spec.seeds.type, 0xadec0)), u = r(), v = r(), t = spec.params['type.track'], s = spec.params['type.shape'];
  return { track: typeof t === 'number' ? Math.max(TRACK.min, Math.min(TRACK.max, t)) : [0.06, 0.06, 0.1, 0.1, 0.15, 0.2][Math.floor(u * 6)], shape: AD_SHAPES.includes(s as TitleShape) ? (s as TitleShape) : v < 0.45 ? 'measure' : 'centred' };
}
export const frameOf = (spec: Spec, roll: AdFrame): AdFrame => { const v = spec.params['layout.frame']; return (AD_FRAMES as readonly unknown[]).includes(v) ? (v as AdFrame) : roll; };
/** The corners of a stepped frame: how many steps, and how far each goes. */
const STEPS = { n: 2, s: 22 };
/** How far in from the outer edge of a frame a graphic may start: a square corner of it stands clear of the steps too. */
export const ART_IN: Record<AdFrame, number> = { none: 0, line: 23, double: 35, stepped: 57 };
/** The same for text, which stands further in. */
export const TEXT_IN: Record<AdFrame, number> = { none: 0, line: 47, double: 59, stepped: 71 };

/** The bars of one line round a box, `t` thick, its corners in `n` steps of `s` (0: square corners). Each bar on the axis or one of a pair. */
function lineRound(R: Rect, t: number, n: number, s: number): Rect[] {
  const d = n * s, out: Rect[] = [], x1 = R.x + R.w, y1 = R.y + R.h, cx = R.x + R.w / 2;
  out.push({ x: R.x + d, y: R.y, w: R.w - 2 * d, h: t }, { x: R.x + d, y: y1 - t, w: R.w - 2 * d, h: t }, { x: R.x, y: R.y + d, w: t, h: R.h - 2 * d }, { x: x1 - t, y: R.y + d, w: t, h: R.h - 2 * d });
  for (let i = 0; i < n; i++) for (const left of [true, false]) for (const head of [true, false]) {
    // from the side toward the head or the foot: one level piece and one upright piece a step
    const a: Rect = { x: R.x + i * s, y: R.y + d - i * s, w: s + t, h: t }, b: Rect = { x: R.x + (i + 1) * s, y: R.y + d - (i + 1) * s, w: t, h: s + t };
    for (const q of [a, b]) { const y = head ? q.y : 2 * (R.y + R.h / 2) - q.y - q.h; out.push({ ...q, y, x: left ? q.x : 2 * cx - q.x - q.w }); }
  }
  return out;
}
/** The frame of a page one margin in from its edges (spec 8.16). */
export function frameBars(kind: AdFrame, W: number, H: number, M = AD_MARGIN): Rect[] {
  if (kind === 'none') return [];
  const R: Rect = { x: M, y: M, w: W - 2 * M, h: H - 2 * M }, inner: Rect = { x: M + 16, y: M + 16, w: R.w - 32, h: R.h - 32 }, n = kind === 'stepped' ? STEPS.n : 0;
  return [...lineRound(R, 7, n, STEPS.s), ...(kind === 'line' ? [] : lineRound(inner, 3, n, STEPS.s))];
}
export const GEMS = {
  gem: { w: 30, h: 30, poly: [[0.5, 0, 1, 0.5, 0.5, 1, 0, 0.5]] },
  chevrons: { w: 54, h: 42, poly: [0, 1, 2].map((i) => { const y = i / 3; return [0, y, 0.5, y + 0.2, 1, y, 1, y + 0.13, 0.5, y + 0.33, 0, y + 0.13]; }) },
  rule: { w: 216, h: 14, poly: [[0, 0.36, 0.44, 0.36, 0.44, 0.64, 0, 0.64], [0.56, 0.36, 1, 0.36, 1, 0.64, 0.56, 0.64], Array.from({ length: 24 }, (_, i) => { const a = (Math.PI * 2 * i) / 24; return [0.5 + (Math.cos(a) * 7) / 216, 0.5 + Math.sin(a) / 2]; }).flat()] },
};
