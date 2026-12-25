/** The palettes a design's colour seed draws from in its own style: the style's list, or those of its second draw (Vaporwave, spec 8.4). They come with the scene: a palette that was held keeps its name and takes the form made for it. */
import type { Palette } from '../data/palettes/types';
import { VAPOR_NOW } from '../data/palettes/vapor-now';
import { secondDraw } from './parts/shared/second';

type Of = { style: string; params: Record<string, unknown> };
export const ownList = (s: Of, list: Palette[]): Palette[] => (s.style === 'vapor' && secondDraw(s, 'layout') ? VAPOR_NOW : list);
/** One of them by its id; Vaporwave's second draw knows its own by their library ids too (`vapor-night`), so a palette that was held stays the one on screen. */
export function ownPalette(s: Of, list: Palette[], id: string | null | undefined): Palette | undefined {
  const l = ownList(s, list), short = id && l !== list && id.startsWith('vapor-') ? id.slice(6) : id;
  return l.find((p) => p.id === short);
}
