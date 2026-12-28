/**
 * Moods and energy (spec 10.4, row R30): data. A mood is a recipe: weights over style and dialect, an Elements list
 * (the style's own, none, or families of spec 8.0) and what it is meant to draw. An energy names the palette tags the
 * colour seed draws from (5.1) and how the layout transform is weighted. The layout stream draws from a recipe
 * (`src/engine/mood.ts`); adding a style later means adding it here; no screen changes. The weights are a first pick
 * (spec 10.4), tuned on the sheets; Pedro's call (H10).
 */
import type { Dialect, Energy, Mood, StyleId } from '../engine/spec';
import type { Tag } from './palettes/library/types';
import { PAIRINGS, facesOf } from './pairings';

/**
 * One line of a recipe: a style, the dialect it is drawn in (null: the layout stream's, for a style with none), its
 * weight, and optionally the layouts the layout stream draws from in it (absent: the dialect's own list; review R30 S3).
 */
export interface RecipeLine { style: StyleId; dialect: Dialect | null; w: number; layouts?: string[]; }
/**
 * Elements: `own` leaves `pick.elements` null (the style's own list); `none` writes an empty list (no graphic, spec 3);
 * a list of family ids (spec 8.0 `FAMILIES`) writes every graphic of the style in those families.
 */
export type RecipeElements = 'own' | 'none' | string[];
export interface Recipe { id: Mood; name: string; lines: RecipeLine[]; elements: RecipeElements; draws: string; }

/** Text only's Heavy layouts: Heavy's rolled list without `screen` (review R30 S3). */
const TEXT_ONLY_HEAVY = ['title-top', 'title-bottom', 'table-first', 'split', 'boxed', 'title-up', 'slab', 'wall', 'repeat', 'cells'];
/** Text only's Zurich layouts (review R30 S3). */
const TEXT_ONLY_ZURICH = ['type-only', 'vertical', 'centred-low', 'centre', 'corner', 'bands', 'split'];

export const RECIPES: Recipe[] = [
  // R33 (spec 10.4): Bauhaus Neue joins Clean at 20, the R39 lines times 0.8
  { id: 'clean', name: 'Clean', lines: [{ style: 'swiss', dialect: 'zurich', w: 40 }, { style: 'swiss', dialect: 'programme', w: 24 }, { style: 'swiss', dialect: 'basel', w: 16 }, { style: 'bauhaus', dialect: 'neue', w: 20 }], elements: 'own', draws: 'Grid, air, one graphic or none' },
  // Tiles joins Geometric and Quirky at 20 each (spec 10.4, R39), the other lines scaled down in proportion (by 0.8);
  // R33: Bauhaus Dessau joins Geometric at 10; R34: De Stijl at 10; R35: Constructivist at 10; R36: Art Deco at 10, the R39 lines times 0.6
  { id: 'geometric', name: 'Geometric', lines: [{ style: 'swiss', dialect: 'zurich', w: 19.2 }, { style: 'swiss', dialect: 'now', w: 9.6 }, { style: 'swiss', dialect: 'basel', w: 9.6 }, { style: 'brutal', dialect: 'heavy', w: 9.6 }, { style: 'tiles', dialect: null, w: 12 }, { style: 'bauhaus', dialect: 'dessau', w: 10 }, { style: 'destijl', dialect: null, w: 10 }, { style: 'constructivist', dialect: null, w: 10 }, { style: 'artdeco', dialect: null, w: 10 }], elements: ['lines', 'dots', 'circles', 'shapes'], draws: 'Shapes carry the design' },
  // Text only draws no layout built round a graphic box, which would stay empty (review R30 S3): Heavy without
  // `screen`; Zurich without graphic-above, graphic-below, full-bleed, column and diagonal; Programme, whose manner is
  // the cell series, left out and its weight given to Zurich
  { id: 'textonly', name: 'Text only', lines: [
    { style: 'brutal', dialect: 'heavy', w: 38.25, layouts: TEXT_ONLY_HEAVY },
    { style: 'swiss', dialect: 'zurich', w: 34, layouts: TEXT_ONLY_ZURICH },
    { style: 'brutal', dialect: 'raw', w: 12.75 },
    // R33 (spec 10.4): Bauhaus Neue at 15 in its three type layouts (not typophoto, built round a picture box), the R39
    // lines times 0.85; its bars and rules are the layout's own geometry, not graphics, so they still draw
    { style: 'bauhaus', dialect: 'neue', w: 15, layouts: ['axis', 'rule', 'list'] },
  ], elements: 'none', draws: 'Type and colour' },
  { id: 'quirky', name: 'Quirky', lines: [{ style: 'pomo', dialect: 'icecream', w: 48 }, { style: 'brutal', dialect: 'neo', w: 32 }, { style: 'tiles', dialect: null, w: 20 }], elements: 'own', draws: 'Scattered shapes, odd colour' },
  // R37: Punk / Zine joins Raw at 30, beside the photocopy dialect; the R39 lines times 0.7
  { id: 'raw', name: 'Raw', lines: [{ style: 'pomo', dialect: 'photocopy', w: 42 }, { style: 'brutal', dialect: 'raw', w: 17.5 }, { style: 'brutal', dialect: 'heavy', w: 10.5 }, { style: 'punk', dialect: null, w: 30 }], elements: 'own', draws: 'Photocopy, tape, rough edges' },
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
/**
 * The layouts a design's mood lets the layout stream draw in its style and dialect (review R30 S3): the recipe line's
 * list, or null (no mood, no such line, or a line with no list: the dialect's own list).
 */
export function moodLayoutsOf(pick: { mood?: Mood | null }, style: StyleId, dialect: Dialect | null): readonly string[] | null {
  if (!pick.mood) return null;
  return recipeOf(pick.mood).lines.find((l) => l.style === style && l.dialect === dialect)?.layouts ?? null;
}
export const energyOf = (e: Energy | null | undefined): EnergyDef => ENERGY_LIST.find((x) => x.id === e) ?? ENERGY_LIST.find((x) => x.id === FIRST_ENERGY)!;

/**
 * Names Simple never shows (spec 10.2: no style, dialect or movement name anywhere in Simple; tested on the DOM): the
 * styles, their dialects, and the movements of the library's Movement shelf and of spec 11. Raw, a dialect of
 * Brutalist, is also the name of a mood, which Simple shows as the mood. Bauhaus' Neue is a word of a font's own name too
 * (Bebas Neue), which Simple shows on the Type lock: `hiddenIn` reads a font's name as the font's (review R33 S2).
 */
export const HIDDEN_NAMES = ['Swiss', 'Brutalist', 'Brutalism', 'Postmodern', 'Postmodernism', 'Vaporwave', 'Tiles', 'Zurich', 'Zürich', 'Basel', 'Programme', 'Now', 'Heavy', 'Neo', 'Ice cream', 'Icecream', 'Photocopy', 'Flat', 'Bauhaus', 'Dessau', 'Neue', 'New Typography', 'De Stijl', 'Constructivist', 'Constructivism', 'Art Deco', 'Punk', 'Zine', 'Memphis'];
const HIDDEN_RX = HIDDEN_NAMES.map((w) => new RegExp(`(?<![\\p{L}\\p{N}_])${w}(?![\\p{L}\\p{N}_])`, 'iu'));
/** The names Simple never shows that a text holds, a font family's own name left out: what the tests of Simple read. */
export function hiddenIn(text: string): string[] {
  let t = text;
  // the font families whose own name holds one of the words (Bebas Neue)
  const fonts = new Set(Object.values(PAIRINGS).flat().flatMap(facesOf).map((f) => f.family));
  for (const f of fonts) if (HIDDEN_RX.some((r) => r.test(f))) t = t.replaceAll(new RegExp(f.replace(/\s+/g, '\\s+'), 'gi'), ' ');
  return HIDDEN_NAMES.filter((_, i) => HIDDEN_RX[i].test(t));
}
