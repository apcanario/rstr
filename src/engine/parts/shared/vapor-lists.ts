/** Vaporwave's second draw (spec 8.4, "The second draw"): its lists, and what its layout tells its other parts. Pure data, read by every part. */
import type { Rect } from '../../geom';

/**
 * One key for each seed, as De Stijl has them (8.14): written with a new seed, or when a design becomes Vaporwave
 * (`markDraws`, src/engine/mood.ts). A design with none is drawn as it was before, so nobody's kept poster changes.
 * `layout` brings the scene with its bodies, `colour` the palettes of this draw, `type` the lockup with the script line.
 * `photo` came later (RS-16), with a new layout seed: a photo in the ground that the water hides lies in the water (8.9). `swell` came after it (RS-18), with a new layout seed too: strokes of the water break both edges of that photo.
 */
export const VP_SECOND = { layout: 'vapor.layout', colour: 'vapor.colour', type: 'vapor.type', photo: 'vapor.photo', swell: 'vapor.swell' } as const;
export const VP_NOW: Record<string, number> = Object.fromEntries(Object.values(VP_SECOND).map((k) => [k, 2]));

export const VP_LAYOUTS = ['leap', 'idol', 'desk', 'drive', 'screen', 'shore', 'warp', 'void'] as const;
/** What the layout stream draws from: the scenes that carry the most, more often. */
export const VP_ROLL: readonly (typeof VP_LAYOUTS)[number][] = ['leap', 'leap', 'idol', 'idol', 'idol', 'desk', 'drive', 'drive', 'screen', 'shore', 'shore', 'shore', 'warp', 'warp', 'void', 'void'];
export type VpLayout = (typeof VP_LAYOUTS)[number];
/** What a page of this draw has from each world (tested): lines of light, a palm or the sun, and a creature. */
export const VP_WORLDS = { tron: ['deck', 'trails', 'city', 'tunnel', 'neon', 'grid'], miami: ['palm', 'sun', 'water', 'blinds'], odd: ['dolphin', 'bust'] } as const;
/** The bodies, made in three dimensions; then what is drawn flat; then the first draw's graphics, which this one shows in small windows or as a sky or a floor. */
export const VP_BODIES = ['dolphin', 'bust', 'palm', 'column', 'computer', 'car', 'solid'] as const;
export const VP_FLAT = ['deck', 'city', 'trails', 'blinds', 'water', 'cascade', 'neon', 'scraps'] as const;
export const VP_PICTURES = ['checker', 'gradbars', 'mountains', 'rings', 'dots', 'waves', 'sphere', 'grid'] as const;
export const VP_GRAPHICS: string[] = [...VP_BODIES, ...VP_FLAT, 'sun', 'stars', 'horizon', 'tunnel', 'windows', ...VP_PICTURES];

/** The layouts whose floor may be the lit deck or water. */
export const FLOORED: readonly string[] = ['leap', 'idol', 'desk', 'drive', 'shore'];
/** The heroes of each layout, one share each entry. */
export const VP_HEROES: Record<VpLayout, readonly string[]> = {
  leap: ['dolphin'],
  idol: ['bust'],
  desk: ['computer'],
  drive: ['car'],
  screen: ['dolphin', 'bust', 'dolphin', 'bust'],
  shore: ['bust', 'dolphin', 'bust', 'computer'],
  warp: ['bust', 'dolphin', 'dolphin'],
  void: ['bust', 'dolphin'],
};

/**
 * What of a photo under them these hide, a share of their box (the sun: of the square round its disc), read on pixels over 56
 * designs (RS-16): the middle of what was read. What is not here counts for half, as every open graphic does.
 */
export const VP_HIDES: Record<string, number> = { water: 1, sun: 0.78, city: 0.45, computer: 0.31, column: 0.23, solid: 0.18, bust: 0.15, palm: 0.1, dolphin: 0.08, blinds: 0, stars: 0, horizon: 0 };

/** What the layout decides for the scene (page px). */
export interface VpPlan {
  /** Where the floor meets the sky; the page's foot where there is none. */
  hz: number;
  /** The box the hero is drawn in: a square, which may leave the page. */
  hero: Rect;
  /** Which way it looks, and the side the small things stand on: 1 right, -1 left. */
  side: 1 | -1;
  /** Places for things beside it, the largest first; `floor`: it stands there, else it floats; `of`: what may stand there. */
  props: { r: Rect; floor: boolean; of?: readonly string[] }[];
  /** A small window with a picture in it. */
  picture?: Rect;
  /** The creature that shares the scene where the hero is a machine: its box, and whether it comes over the hero or flies behind it. */
  beast?: { r: Rect; of: readonly string[]; over: boolean };
  /** Where the title ends over the scene, y; 0 where it does not stand over it. */
  clear: number;
  /** Text keeps clear of the bottom this many px (the caption's strip). */
  strip?: Rect;
}
