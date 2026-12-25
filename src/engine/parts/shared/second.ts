/** The styles that draw in a second way for new designs (De Stijl 8.14, Vaporwave 8.4), and the key of each seed. */
import { DS_NOW, DS_SECOND } from './destijl-lists';
import { VP_NOW, VP_SECOND } from './vapor-lists';

export type SecondFacet = 'layout' | 'colour' | 'type';
export const SECOND_KEYS: Partial<Record<string, Record<SecondFacet, string>>> = { destijl: DS_SECOND, vapor: VP_SECOND };
export const SECOND_NOW: Partial<Record<string, Record<string, number>>> = { destijl: DS_NOW, vapor: VP_NOW };
/**
 * Whether this seed of the design draws the second way. Vaporwave's colours and lockup belong to its scenes: a kept design whose
 * layout stays has the palettes and the faces of the first draw for its new seeds too, so a new palette moves no box of it (9.3).
 */
export const secondDraw = (s: { style: string; params: Record<string, unknown> }, f: SecondFacet): boolean => {
  const k = SECOND_KEYS[s.style];
  return !!k && s.params[k[f]] === 2 && (s.style !== 'vapor' || s.params[k.layout] === 2);
};
