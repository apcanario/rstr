/**
 * Moods and energy (spec 10.4, row R30): data. A mood is a recipe: weights over style and dialect, an Elements list
 * (the style's own, none, or families of spec 8.0) and what it is meant to draw. An energy names the palette tags the
 * colour seed draws from (5.1) and how the layout transform is weighted. The layout stream draws from a recipe
 * (`src/engine/mood.ts`); adding a style later means adding it here; no screen changes. The weights are a first pick
 * (spec 10.4), tuned on the sheets; Pedro's call (H10).
 */
import type { Dialect, Energy, Mood, StyleId } from '../engine/spec';
import type { Tag } from './palettes/library/types';

/** One line of a recipe: a style, the dialect it is drawn in (null: the layout stream's, for a style with none), its weight. */
export interface RecipeLine { style: StyleId; dialect: Dialect | null; w: number; }
/**
 * Elements: `own` leaves `pick.elements` null (the style's own list); `none` writes an empty list (no graphic, spec 3);
 * a list of family ids (spec 8.0 `FAMILIES`) writes every graphic of the style in those families.
 */
export type RecipeElements = 'own' | 'none' | string[];
export interface Recipe { id: Mood; name: string; lines: RecipeLine[]; elements: RecipeElements; draws: string; }

export const RECIPES: Recipe[] = [
  { id: 'clean', name: 'Clean', lines: [{ style: 'swiss', dialect: 'zurich', w: 50 }, { style: 'swiss', dialect: 'programme', w: 30 }, { style: 'swiss', dialect: 'basel', w: 20 }], elements: 'own', draws: 'Grid, air, one graphic or none' },
  { id: 'geometric', name: 'Geometric', lines: [{ style: 'swiss', dialect: 'zurich', w: 40 }, { style: 'swiss', dialect: 'now', w: 20 }, { style: 'swiss', dialect: 'basel', w: 20 }, { style: 'brutal', dialect: 'heavy', w: 20 }], elements: ['lines', 'dots', 'circles', 'shapes'], draws: 'Shapes carry the design' },
  { id: 'textonly', name: 'Text only', lines: [{ style: 'brutal', dialect: 'heavy', w: 45 }, { style: 'swiss', dialect: 'zurich', w: 25 }, { style: 'brutal', dialect: 'raw', w: 15 }, { style: 'swiss', dialect: 'programme', w: 15 }], elements: 'none', draws: 'Type and colour' },
  { id: 'quirky', name: 'Quirky', lines: [{ style: 'pomo', dialect: 'icecream', w: 60 }, { style: 'brutal', dialect: 'neo', w: 40 }], elements: 'own', draws: 'Scattered shapes, odd colour' },
  { id: 'raw', name: 'Raw', lines: [{ style: 'pomo', dialect: 'photocopy', w: 60 }, { style: 'brutal', dialect: 'raw', w: 25 }, { style: 'brutal', dialect: 'heavy', w: 15 }], elements: 'own', draws: 'Photocopy, tape, rough edges' },
  { id: 'dreamy', name: 'Dreamy', lines: [{ style: 'vapor', dialect: null, w: 60 }, { style: 'swiss', dialect: 'now', w: 40 }], elements: 'own', draws: 'Gradients, glow, a soft horizon' },
];

/**
 * The energies: the palette tags the colour seed draws from with a mood set (5.1), and the layout transform: `turns`
 * 0 is none, 1 the style's own weights, 2 tilt and quarter turn at twice the style's own weights.
 */
export interface EnergyDef { id: Energy; name: string; tags: Tag[]; turns: 0 | 1 | 2; }
export const ENERGY_LIST: EnergyDef[] = [
  { id: 'soft', name: 'Soft', tags: ['pastel', 'muted'], turns: 0 },
  { id: 'bold', name: 'Bold', tags: ['vibrant', 'mono'], turns: 1 },
  { id: 'wild', name: 'Wild', tags: ['fluoro', 'clash'], turns: 2 },
];

/** A new design in Simple starts with mood Clean, energy Bold (spec 10.4). */
export const FIRST_MOOD: Mood = 'clean';
export const FIRST_ENERGY: Energy = 'bold';
/** Styles switched off or not built: left out of every recipe, the rest scaled up (spec 10.4). None at R30. */
export const STYLES_OFF: StyleId[] = [];

export const recipeOf = (m: Mood): Recipe => RECIPES.find((r) => r.id === m)!;
export const energyOf = (e: Energy | null | undefined): EnergyDef => ENERGY_LIST.find((x) => x.id === e) ?? ENERGY_LIST.find((x) => x.id === FIRST_ENERGY)!;

/**
 * Names Simple never shows (spec 10.2: no style, dialect or movement name anywhere in Simple; tested on the DOM): the
 * styles, their dialects, and the movements of the library's Movement shelf and of spec 11. Raw, a dialect of
 * Brutalist, is also the name of a mood, which Simple shows as the mood.
 */
export const HIDDEN_NAMES = ['Swiss', 'Brutalist', 'Brutalism', 'Postmodern', 'Postmodernism', 'Vaporwave', 'Tiles', 'Zurich', 'Zürich', 'Basel', 'Programme', 'Now', 'Heavy', 'Neo', 'Ice cream', 'Icecream', 'Photocopy', 'Flat', 'Bauhaus', 'New Typography', 'De Stijl', 'Constructivist', 'Constructivism', 'Art Deco', 'Punk', 'Zine', 'Memphis'];
