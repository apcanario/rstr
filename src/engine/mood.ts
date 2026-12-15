/**
 * Moods and energy (spec 3 v4, 10.4, row R30): small pure functions over the data of `src/data/moods.ts`.
 * - `moodDraw`: with a mood set, the layout seed draws style, dialect and Elements from the mood's recipe (a stream of
 *   its own derived from the layout seed, so the parts' layout stream reads as before).
 * - `paletteOffers`: with a mood set, the colour seed draws from the whole library by the energy's tags; the five
 *   proposed palettes of Simple's Colour tab are that draw's first five, and the first is the one drawn.
 * The energy's weights over the layout transform are in `./energy.ts`, which the layout parts read.
 */
import { energyOf, recipeOf, STYLES_OFF, type RecipeLine } from '../data/moods';
import { HOUSE_LISTS, LIBRARY, libraryPalette, type LibraryPalette } from '../data/palettes/library';
import { servesTiles } from '../data/palettes/fields';
import { FAMILIES, filterable } from './elements';
import { mix, rng } from './rng';
import { STYLES } from './styles';
import type { Dialect, Energy, Mood, Spec, StyleId } from './spec';
import { facetOfParam } from './controls';

/** The salt of the mood's stream off the layout seed. */
const MOOD_SALT = 0x6d00d;
/** The salt of the mood's palette draw off the colour seed. */
const OFFER_SALT = 0x0ffe5;
/** How many palettes Simple proposes (spec 10.2). */
export const OFFERS = 5;

/** A recipe's lines with the styles switched off left out (spec 10.4: the rest are scaled up, which a weighted pick does). */
export const linesOf = (m: Mood): RecipeLine[] => recipeOf(m).lines.filter((l) => !STYLES_OFF.includes(l.style));

/** Every graphic a style lists, in any dialect: the list the Elements filter names ids from. */
export function graphicsOf(style: StyleId): string[] {
  const g = STYLES[style].parts.graphics, out: string[] = [];
  for (const id of [...filterable(g), ...Object.values(g.vocabOf ?? {}).flat()]) if (!out.includes(id) && !g.fixed?.includes(id)) out.push(id);
  return out;
}

/** The Elements list a recipe writes for a style: null (own), [] (none), or the style's graphics in the named families. */
export function elementsFor(m: Mood, style: StyleId): string[] | null {
  const e = recipeOf(m).elements;
  if (e === 'own') return null;
  if (e === 'none') return [];
  const members = FAMILIES.filter((f) => e.includes(f.id)).flatMap((f) => f.members);
  return graphicsOf(style).filter((id) => members.includes(id));
}

export interface MoodDraw { style: StyleId; dialect: Dialect | null; elements: string[] | null; }
/** What the layout seed draws from a mood's recipe (spec 3, 10.4): the style, its dialect and the Elements list. */
export function moodDraw(m: Mood, layoutSeed: number): MoodDraw {
  const lines = linesOf(m), total = lines.reduce((a, l) => a + l.w, 0);
  let u = rng(mix(layoutSeed, MOOD_SALT))() * total, line = lines[lines.length - 1];
  for (const l of lines) { if (u < l.w) { line = l; break; } u -= l.w; }
  return { style: line.style, dialect: line.dialect, elements: elementsFor(m, line.style) };
}

/**
 * The palettes a mood's colour seed may draw from at an energy: every library palette carrying one of its tags. In
 * Tiles (R39), only those that serve it (spec 8.12: three fields besides the paper in both forms), since a palette with
 * fewer cannot keep two neighbouring tiles apart; every other style draws from the whole pool.
 */
export function poolOf(e: Energy | null | undefined, style?: StyleId): LibraryPalette[] {
  const tags = energyOf(e).tags;
  return LIBRARY.filter((p) => p.tags.some((t) => tags.includes(t)) && (style !== 'tiles' || servesTiles(p)));
}

/**
 * Simple's proposed palettes (spec 10.2): the first five of the colour seed's draw from the energy's pool, without
 * repeats; the first is the palette a design with no `pick.palette` draws. Reads no style but Tiles, so the layout seed
 * (which draws the style under a mood) changes no palette (9.3), except where it draws Tiles or leaves it and the other
 * style's palette does not serve Tiles (R39, spec 10.4).
 */
export function paletteOffers(colourSeed: number, e: Energy | null | undefined, n = OFFERS, style?: StyleId): LibraryPalette[] {
  const pool = poolOf(e, style).slice(), r = rng(mix(colourSeed, OFFER_SALT)), out: LibraryPalette[] = [];
  for (let i = 0; i < Math.min(n, pool.length); i++) {
    const j = i + Math.floor(r() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
    out.push(pool[i]);
  }
  return out;
}


/**
 * The mood's draw written into a design (spec 3 v4, 10.4): style, dialect and Elements from the recipe by the design's
 * layout seed. A new style clears what belongs to the old one, as a style change does (the app's `withStyle`: the
 * picks, the values set by hand of the four facets), except the palette and its edits (a mood's palette is the
 * library's, which any style may draw), the photo and its treatment (a mood never touches the photo, 10.4), the mood and
 * the energy. A picked layout goes when the dialect changes. Without a mood, the design as it is.
 */
export function moodLayout(s: Spec): Spec {
  if (!s.pick.mood) return s;
  const d = moodDraw(s.pick.mood, s.seeds.layout), same = d.style === s.style;
  const params = same ? s.params : Object.fromEntries(Object.entries(s.params).filter(([k]) => facetOfParam(k) === null));
  const pick: Spec['pick'] = same ? { ...s.pick } : { ...s.pick, pairing: null, motif: null, layout: null, palette: carryPalette(s.style, s.pick.palette) };
  return { ...s, style: d.style, params, pick: { ...pick, dialect: d.dialect, elements: d.elements, layout: s.pick.dialect === d.dialect ? pick.layout : null } };
}

/**
 * A palette picked under one style, carried to another (review R30 S2): an id of the old style's own list (Advanced's
 * own-list picker, a v3 design) is that style's, and own ids repeat across styles (`night`, `lagoon`, `riso`), so it is
 * written as its library id (`<style>-<id>`, the House shelf, 5.1), the same palette under any style. A library id stays.
 */
export function carryPalette(from: StyleId, id: string | null): string | null {
  if (!id || !(HOUSE_LISTS[from] ?? []).some((p) => p.id === id)) return id;
  const lib = `${from}-${id}`;
  return libraryPalette(lib) ? lib : id;
}

/** One proposed palette as the Colour tab shows it (spec 10.2): its id, which `pick.palette` takes, and its form's colours. */
export interface Offer { id: string; colours: string[]; }

/**
 * The chips Simple's Colour tab shows (bundle 12 M2; spec 10.2 is silent on this case): the five offers, except where
 * `pick.palette` is a palette the offers do not hold (picked in Advanced, which leaves the mood set). Then the picked
 * palette comes first, so the palette on screen is always a chip, followed by the first four offers.
 */
export function chipsFor(spec: Spec, n = OFFERS): Offer[] {
  const offers = offersFor(spec, n), id = spec.pick.palette;
  if (!id || offers.some((o) => o.id === id)) return offers;
  // a style's own id (a v3 design, or picked with Any style off) is its own palette; any other a library id
  const p = STYLES[spec.style].parts.palette.list.find((q) => q.id === id) ?? libraryPalette(id);
  return p ? [{ id, colours: offerColours(p[spec.mode]) }, ...offers.slice(0, n - 1)] : offers;
}
/**
 * The five palettes Simple proposes for a design (spec 10.2): with a mood, the colour seed's draw from the energy's
 * pool (`paletteOffers`); with none (a v3 design opened in Simple), the palette the colour seed draws from the style's
 * own list, then the next four of the same stream. Each with the colours of its form in the design's mode.
 */
const offerColours = (f: { ground: string; ink: string; accent: string; accent2?: string; accent3?: string }) => [...new Set([f.ground, f.accent, f.accent2, f.ink].filter((c): c is string => !!c).map((c) => c.toLowerCase()))];

export function offersFor(spec: Spec, n = OFFERS): Offer[] {
  const colours = offerColours;
  if (spec.pick.mood) return paletteOffers(spec.seeds.colour, spec.pick.energy, n, spec.style).map((p) => ({ id: p.id, colours: colours(p[spec.mode]) }));
  const list = STYLES[spec.style].parts.palette.list, r = rng(spec.seeds.colour), out: Offer[] = [];
  for (let k = 0; out.length < Math.min(n, list.length) && k < 400; k++) {
    const p = list[Math.floor(r() * list.length)];
    if (!out.some((o) => o.id === p.id)) out.push({ id: p.id, colours: colours(p[spec.mode]) });
  }
  return out;
}
