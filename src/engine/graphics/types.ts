import type { Rng } from '../rng';
import type { GraphicItem } from '../scene';
import type { Clock } from './clock';
export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** A graphic draws inside its item's box (already clipped), from its own seeded stream, at time T. */
export type Draw = (ctx: Ctx, g: GraphicItem, r: Rng, T: Clock) => void;

/** One ranged parameter (spec 8.0): its ends, its value when nothing chose one, integer or not, drawn on a log scale or not. */
export interface Range {
  min: number; max: number; def: number; int?: boolean; log?: boolean;
  /**
   * Not drawn by the graphic stream in `chooseParams` (an Advanced value still wins): the part that places the graphic
   * draws it from a stream of its own (topo's render, landform, interval and crop, R23, so no older stream moves), or
   * it is set in Advanced only (the Basel form's cut, review R25 S5).
   */
  own?: boolean;
}

/** A graphic of the shared library: a name, at least three ranged parameters, and a draw that takes t. */
export interface Graphic {
  name: string; params: Record<string, Range>; draw: Draw;
  /**
   * The parameters a Swiss Programme series may step (spec 8.1: a quantity, a turn, a size, a weight, a count or a cut
   * share; never a shape, a direction, a form or a position, review R25 S1), or a function of the other parameters
   * where one acts only in some forms or renders; absent or empty: none is stepped.
   */
  series?: readonly string[] | ((p: Record<string, number>) => string[]);
  /** Parameters that change nothing for these item params (Advanced shows no control for them, spec 10.3). */
  inert?: (p: Record<string, number | string | boolean>) => string[];
}

/** The parameters a series of G may step with these parameters (`Graphic.series`). */
export const seriesParams = (G: Graphic, p: Record<string, number>): readonly string[] => (typeof G.series === 'function' ? G.series(p) : G.series ?? []);
