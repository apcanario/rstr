/**
 * Moods and energy (spec 3 v4, 10.4, row R30): small pure functions over the data of `src/data/moods.ts`.
 * - `moodDraw`: with a mood set, the layout seed draws style, dialect and Elements from the mood's recipe (a stream of
 *   its own derived from the layout seed, so the parts' layout stream reads as before).
 * - `paletteOffers`: with a mood set, the colour seed draws from the whole library by the energy's tags; the five
 *   proposed palettes of Simple's Colour tab are that draw's first five, and the first is the one drawn.
 * The energy's weights over the layout transform are in `./energy.ts`, which the layout parts read.
 */
import { energyOf, recipeOf, STYLES_OFF, type RecipeLine } from '../data/moods';
import { HOUSE_LISTS, LIBRARY, LIBRARY_EDITION, libraryPalette, type LibraryPalette } from '../data/palettes/library';
import { servesTiles } from '../data/palettes/fields';
import { keepOwn } from '../data/own';
import { FAMILIES, filterable } from './elements';
import { mix, rng } from './rng';
import { STYLES } from './styles';
import type { Dialect, Energy, Mood, Spec, StyleId } from './spec';
import { facetOfParam } from './controls';
import { SECOND_KEYS, SECOND_NOW, secondDraw, seedOf, type SecondFacet } from './parts/shared/second';
import { ownList, ownPalette } from './own-palettes';
import { DRAW, DRAW_NOW } from './draws';

/** The salt of the mood's stream off the layout seed. */
const MOOD_SALT = 0x6d00d;
/** The salt of the mood's palette draw off the colour seed. */
const OFFER_SALT = 0x0ffe5;
/**
 * The params key that says which edition of the library a design's colour seed draws from (`LIBRARY_EDITION`). It belongs to
 * no facet; `newColours` writes it with a new colour seed, and only where the offers of that seed differ between the two, so
 * a design that is kept has the palette it had, and most new ones say nothing.
 */
export const EDITION = 'library';
export const editionOf = (s: { params: Record<string, unknown> }): number => { const v = s.params[EDITION]; return typeof v === 'number' ? v : 1; };
export function newColours(s: Spec): Spec {
  const { [EDITION]: was, ...params } = s.params, ids = (edition: number) => paletteOffers(s.seeds.colour, s.pick.energy, OFFERS, s.style, edition).map((p) => p.id).join();
  if (s.pick.mood && ids(1) !== ids(LIBRARY_EDITION)) return { ...s, params: { ...params, [EDITION]: LIBRARY_EDITION } };
  return was === undefined ? s : { ...s, params };
}
/**
 * The keys of a style's second draw (De Stijl, Vaporwave: `SECOND_KEYS`) written into `s`, made from `was`: a facet has its key where the design has
 * just taken the style, or that seed is new, or its first mood gives it a new palette; else it stays as it was. Any other
 * style carries none. The keys of every style (`DRAW`, RSTR-9) are written by the same rule.
 */
export function markDraws(was: Spec, s0: Spec): Spec {
  const s = markEvery(was, s0);
  const own = SECOND_KEYS[s.style], keys = Object.values(SECOND_KEYS).flatMap((k) => Object.values(k!)), rest = Object.fromEntries(Object.entries(s.params).filter(([k]) => !keys.includes(k)));
  if (!own) return Object.keys(rest).length === Object.keys(s.params).length ? s : { ...s, params: rest };
  const now = (Object.keys(own) as SecondFacet[]).filter((f) => was.style !== s.style || was.seeds[seedOf(f)] !== s.seeds[seedOf(f)] || secondDraw(was, f) || (f === 'colour' && !was.pick.mood && !!s.pick.mood));
  return { ...s, params: { ...rest, ...Object.fromEntries(now.map((f) => [own[f]!, SECOND_NOW[s.style]![own[f]!]])) } };
}
function markEvery(was: Spec, s: Spec): Spec {
  const add: string[] = [];
  if (was.seeds.layout !== s.seeds.layout) add.push(DRAW.layout);
  if (was.seeds.colour !== s.seeds.colour || (s.finish === 'grunge' && was.finish !== 'grunge')) add.push(DRAW.paper);
  return add.every((k) => s.params[k] === DRAW_NOW[k]) ? s : { ...s, params: { ...s.params, ...Object.fromEntries(add.map((k) => [k, DRAW_NOW[k]])) } };
}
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
/** One weighted pick over recipe lines by a draw u in [0, 1). */
function lineAt(lines: RecipeLine[], u: number): RecipeLine {
  let x = u * lines.reduce((a, l) => a + l.w, 0);
  for (const l of lines) { if (x < l.w) return l; x -= l.w; }
  return lines[lines.length - 1];
}
/**
 * What the layout seed draws from a mood's recipe (spec 3, 10.4): the style, its dialect and the Elements list.
 * `noTiles` (review R39 S3, spec 10.4): the design holds a palette that does not serve Tiles; a draw of Tiles is then
 * drawn again from the other lines by the next number of the same stream, so every other draw is the one it was.
 */
export function moodDraw(m: Mood, layoutSeed: number, noTiles = false): MoodDraw {
  const lines = linesOf(m), r = rng(mix(layoutSeed, MOOD_SALT));
  let line = lineAt(lines, r());
  if (noTiles && line.style === 'tiles') {
    const rest = lines.filter((l) => l.style !== 'tiles');
    if (rest.length) line = lineAt(rest, r());
  }
  return { style: line.style, dialect: line.dialect, elements: elementsFor(m, line.style) };
}

/** Whether a picked palette id (a library id, or a style's own id carried as one, 5.1) serves Tiles (8.12). */
export function idServesTiles(id: string | null): boolean {
  const p = id ? libraryPalette(id) : undefined;
  return !!p && servesTiles(p);
}

/**
 * A Shuffle or New layout that holds the colour facet under a mood (review R39 S3, spec 9.3, 10.4): the palette the
 * design draws is pinned in `pick.palette` first, as Layout locked pins the photo's role (8.9). The pinned palette is a
 * library palette, which every style draws, so a new style keeps it; Tiles is drawn only where it serves Tiles
 * (`moodLayout`). Without a mood, with a palette picked, or where Tiles is not in play, the design as it is.
 */
export function pinPalette(s: Spec): Spec {
  // only where Tiles is in play (a mood whose recipe draws it, or a Tiles design): elsewhere every style draws the same palette
  // (or De Stijl, which draws from its own list)
  if (!s.pick.mood || s.pick.palette || !(s.style === 'tiles' || secondDraw(s, 'colour') || linesOf(s.pick.mood).some((l) => l.style === 'tiles'))) return s;
  const p = offersAt(s, 1)[0];
  return p ? { ...s, pick: { ...s.pick, palette: p.id } } : s;
}

/**
 * The palettes a mood's colour seed may draw from at an energy: every library palette carrying one of its tags. In
 * Tiles (R39), only those that serve it (spec 8.12: three fields besides the paper in both forms), since a palette with
 * fewer cannot keep two neighbouring tiles apart; every other style draws from the whole pool.
 */
export function poolOf(e: Energy | null | undefined, style?: StyleId, edition = LIBRARY_EDITION): LibraryPalette[] {
  const tags = energyOf(e).tags;
  return LIBRARY.filter((p) => (p.edition ?? 1) <= edition && p.tags.some((t) => tags.includes(t)) && (style !== 'tiles' || servesTiles(p)));
}

/**
 * Simple's proposed palettes (spec 10.2): the first five of the colour seed's draw from the energy's pool, without
 * repeats; the first is the palette a design with no `pick.palette` draws. Reads no style but Tiles, so the layout seed
 * (which draws the style under a mood) changes no palette (9.3), except where it draws Tiles or leaves it and the
 * palette the other styles draw does not serve Tiles (R39, spec 9.3, 10.4); a Shuffle or New layout that holds the
 * colour facet pins the palette first (`pinPalette`), so a held palette never moves.
 */
export function paletteOffers(colourSeed: number, e: Energy | null | undefined, n = OFFERS, style?: StyleId, edition = LIBRARY_EDITION): LibraryPalette[] {
  // review R39 S3: one draw over the whole pool for every style; Tiles keeps, in that order, the palettes that serve it,
  // so a palette that serves Tiles and is drawn first elsewhere is drawn first in Tiles too (each step of the draw is the
  // same whatever n is, so the other styles' offers are those of R30)
  // R34: a palette of a later edition takes a place in the draw of the first by a stream of its own, with the chance that
  // it has among all that are left; the others keep their order, so most seeds draw the palette that they drew
  const pool = poolOf(e, undefined, 1), late = poolOf(e, undefined, edition).filter((p) => (p.edition ?? 1) > 1), rl = rng(mix(colourSeed, OFFER_SALT + 1));
  const r = rng(mix(colourSeed, OFFER_SALT)), out: LibraryPalette[] = [], add = (p: LibraryPalette) => { if (out.length < n && (style !== 'tiles' || servesTiles(p))) out.push(p); };
  const lates = (left: number) => { while (late.length && out.length < n && rl() < late.length / (late.length + left)) add(late.splice(Math.floor(rl() * late.length), 1)[0]); };
  for (let i = 0; i < pool.length && out.length < n; i++) {
    lates(pool.length - i);
    const j = i + Math.floor(r() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
    add(pool[i]);
  }
  lates(0);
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
  // a palette held that does not serve Tiles keeps the mood off Tiles (review R39 S3: Tiles would not draw it, 8.12)
  const held = s.pick.palette ? carryPalette(s.style, s.pick.palette) : null;
  const d = moodDraw(s.pick.mood, s.seeds.layout, !!held && !idServesTiles(held)), same = d.style === s.style;
  const params = same ? s.params : Object.fromEntries(Object.entries(s.params).filter(([k]) => facetOfParam(k) === null));
  const pick: Spec['pick'] = same ? { ...s.pick } : { ...s.pick, pairing: keepOwn(s.pick.pairing), motif: null, layout: null, palette: carryPalette(s.style, s.pick.palette) };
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

/** The palettes a design with a mood draws, the first the one drawn: the energy's pool, or De Stijl's own list. */
function offersAt(s: Spec, n: number): LibraryPalette[] {
  if (!secondDraw(s, 'colour')) return paletteOffers(s.seeds.colour, s.pick.energy, n, s.style, editionOf(s));
  return offersFor(s, n).map((o) => libraryPalette(o.id) ?? libraryPalette(`${s.style}-${o.id}`)).filter((p): p is LibraryPalette => !!p);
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
  const p = ownPalette(spec, STYLES[spec.style].parts.palette.list, id) ?? libraryPalette(id);
  return p ? [{ id, colours: offerColours(p[spec.mode]) }, ...offers.slice(0, n - 1)] : offers;
}
/**
 * The five palettes Simple proposes for a design (spec 10.2): with a mood, the colour seed's draw from the energy's
 * pool (`paletteOffers`); with none (a v3 design opened in Simple), the palette the colour seed draws from the style's
 * own list, then the next four of the same stream (De Stijl under a mood too, 8.14). Each with the colours of its form in the design's mode.
 */
const offerColours = (f: { ground: string; ink: string; accent: string; accent2?: string; accent3?: string }) => [...new Set([f.ground, f.accent, f.accent2, f.ink].filter((c): c is string => !!c).map((c) => c.toLowerCase()))];

export function offersFor(spec: Spec, n = OFFERS): Offer[] {
  const colours = offerColours;
  if (spec.pick.mood && !secondDraw(spec, 'colour')) return paletteOffers(spec.seeds.colour, spec.pick.energy, n, spec.style, editionOf(spec)).map((p) => ({ id: p.id, colours: colours(p[spec.mode]) }));
  const list = ownList(spec, STYLES[spec.style].parts.palette.list), r = rng(spec.seeds.colour), out: Offer[] = [];
  for (let k = 0; out.length < Math.min(n, list.length) && k < 400; k++) {
    const p = list[Math.floor(r() * list.length)];
    if (!out.some((o) => o.id === p.id)) out.push({ id: p.id, colours: colours(p[spec.mode]) });
  }
  return out;
}
