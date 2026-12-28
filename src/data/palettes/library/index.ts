/**
 * The palette library (spec 5.1): every palette the app holds, in shelves. House is what each style lists itself
 * (5); Movement is written by hand (the Flat set from R29); Wada, Riso and Chromotome are written by
 * tools/palettes.py. Each palette's forms carry their roles completed by the one rule of `complete`, and its tags.
 */
import { BRUTAL } from '../brutal';
import { POMO } from '../pomo';
import { SWISS } from '../swiss';
import { VAPOR } from '../vapor';
import { TILES } from '../tiles';
import { BAUHAUS } from '../bauhaus';
import { ARTDECO } from '../artdeco';
import { PUNK } from '../punk';
import { CONSTRUCTIVIST } from '../constructivist';
import { DESTIJL } from '../destijl';
import { servesTiles } from '../fields';
import type { Palette } from '../types';
import { CHROMOTOME } from './chromotome';
import { complete, roleColours, tagsOf } from './complete';
import { FLAT, FLAT_SOURCE } from './movement';
import { RISO } from './riso';
import { SHELF_LABEL, SHELVES, type Imported, type LibraryPalette, type Shelf } from './types';
import { WADA } from './wada';
import { HIDDEN_NAMES } from '../../moods';

export { SHELVES, SHELF_LABEL, TAGS, type LibraryPalette, type Shelf } from './types';
export { complete, tagsOf, oklch, chroma } from './complete';

/**
 * The styles' own lists, by style id (as PALETTES; kept here so the library needs nothing from the engine). Tiles'
 * joined the House shelf at R39 with Tiles' recipes (spec 10.4): until then they were kept out so the pools the moods
 * draw from, and so the palette offers of every Simple design, did not move.
 */
export const HOUSE_LISTS: Record<string, Palette[]> = { swiss: SWISS, pomo: POMO, brutal: BRUTAL, vapor: VAPOR, tiles: TILES };
const STYLE_NAME: Record<string, string> = { swiss: 'Swiss', pomo: 'Postmodern', brutal: 'Brutalist', vapor: 'Vaporwave', tiles: 'Tiles' };
/**
 * The phase 2 styles' own lists (spec 5.1, 8: R33 to R37): each is the style's own and is its set on the Movement shelf,
 * under the palette's own id (`bauhaus-dessau`), so a pick of one is the same pick whichever list it comes from.
 */
export const MOVEMENT_LISTS: Record<string, Palette[]> = { bauhaus: BAUHAUS, destijl: DESTIJL, constructivist: CONSTRUCTIVIST, artdeco: ARTDECO, punk: PUNK };
/**
 * The edition of the library that a style's set came with. A design under a mood that names no palette draws one from the
 * library by its colour seed: a palette more in the pool would give a design that is kept another colour. So a design says
 * which edition it draws from (`EDITION` in its params, written wherever a colour seed is made), and one from before R34
 * says nothing and draws from the first.
 */
export const LIBRARY_EDITION = 5;
const EDITION_OF: Record<string, number> = { destijl: 2, constructivist: 3, artdeco: 4, punk: 5 };
/** The shelf each style's own list sits on: House for the first five, Movement for the phase 2 styles. */
export const OWN_SHELF = (style: string): Shelf => (MOVEMENT_LISTS[style] ? 'movement' : 'house');
/** Every style's own list (the House shelf's, by style; the Movement set of a phase 2 style). */
export const OWN_LISTS: Record<string, Palette[]> = { ...HOUSE_LISTS, ...MOVEMENT_LISTS };
/** A library palette a style can draw (spec 8.12: Tiles takes one whose completed roles give four fields or more). */
const serves = (style: string, p: Palette) => style !== 'tiles' || servesTiles(p);

/** A hand-written palette in the library: each form completed from its own role colours. */
function handWritten(p: Palette, shelf: Shelf, source: string, extra: Partial<LibraryPalette> = {}): LibraryPalette {
  const colours = roleColours(p.light);
  return {
    ...p, ...extra, shelf, source, colours, ...(EDITION_OF[extra.style ?? ''] ? { edition: EDITION_OF[extra.style ?? ''] } : {}),
    light: complete(p.light, colours), dark: complete(p.dark, roleColours(p.dark)),
    tags: tagsOf(colours, p.light),
  };
}

function imported(p: Imported): LibraryPalette {
  return {
    id: p.id, name: p.name, shelf: p.shelf, source: p.source, colours: p.colours, ...(p.inks ? { inks: p.inks } : {}),
    light: complete(p.light, p.colours), dark: complete(p.dark, p.colours),
    tags: tagsOf(p.colours, p.light, p.inks),
  };
}

const HOUSE: LibraryPalette[] = Object.entries(HOUSE_LISTS).flatMap(([style, list]) =>
  list.map((p) => handWritten({ ...p, id: `${style}-${p.id}`, name: `${p.name} (${STYLE_NAME[style]})` }, 'house', `Own: src/data/palettes/${style}.ts`, { style, ownId: p.id })));
const MOVEMENT: LibraryPalette[] = [
  ...FLAT.map((p) => handWritten(p, 'movement', FLAT_SOURCE)),
  // the phase 2 styles' sets (spec 5.1): written by hand from the movement's colours, after the Flat set
  ...Object.entries(MOVEMENT_LISTS).flatMap(([style, list]) => list.map((p) => handWritten(p, 'movement', `Own: src/data/palettes/${style}.ts, docs/design/${style}.md 5`, { style, ownId: p.id }))),
];

/** Every palette of every shelf, shelf by shelf. */
export const LIBRARY: LibraryPalette[] = [...HOUSE, ...MOVEMENT, ...[...WADA, ...RISO, ...CHROMOTOME].map(imported)];
const BY_ID = new Map(LIBRARY.map((p) => [p.id, p]));
export const libraryPalette = (id: string | null | undefined): LibraryPalette | undefined => (id ? BY_ID.get(id) : undefined);
export const shelfOf = (shelf: Shelf) => LIBRARY.filter((p) => p.shelf === shelf);

/** One entry of the palette picker: the id `pick.palette` takes, the name shown and its shelf. */
export interface PickerEntry { id: string; name: string; shelf: Shelf; }
/**
 * What the Colour tab's palette picker lists (spec 10.3): Any style off, the style's own palettes (House and its
 * Movement set; no style has a Movement set yet); on, the whole library, the style's own first under their own ids
 * so a pick of one is the same pick as before. `shelf` narrows either list to one shelf (null: every shelf).
 */
export function pickerList(style: string, any: boolean, shelf: Shelf | null = null): PickerEntry[] {
  const own: PickerEntry[] = (OWN_LISTS[style] ?? []).map((p) => ({ id: p.id, name: p.name, shelf: OWN_SHELF(style) }));
  const rest: PickerEntry[] = any ? LIBRARY.filter((p) => p.style !== style && serves(style, p)).map((p) => ({ id: p.id, name: p.name, shelf: p.shelf })) : [];
  return [...own, ...rest].filter((e) => shelf === null || e.shelf === shelf);
}
/** The shelves a list holds, in shelf order. */
export const shelvesIn = (list: PickerEntry[]): Shelf[] => SHELVES.filter((s) => list.some((e) => e.shelf === s));
/** The name of a palette id for a style: its own list first, then the library. */
export const paletteName = (style: string, id: string | null | undefined): string | undefined =>
  (OWN_LISTS[style] ?? []).find((p) => p.id === id)?.name ?? libraryPalette(id)?.name;

/**
 * A palette's name as Simple shows it (spec 10.2: no style, dialect or movement name in Simple, R30): a House palette
 * without its style in brackets, a Flat palette without "Flat", a Chromotome name in words. Advanced keeps the full name.
 */
export function plainName(id: string | null | undefined, style?: string): string {
  const p = libraryPalette(id);
  if (!p) { const own = style ? (OWN_LISTS[style] ?? []).find((x) => x.id === id) : undefined; return own?.name ?? ''; }
  let n = p.name;
  if (p.shelf === 'house') n = n.replace(/\s*\([^)]*\)\s*$/, '');
  if (p.shelf === 'movement') n = n.replace(/^Flat\s+/, '');
  if (p.shelf === 'chromotome') n = n.replace(/[-_]+/g, ' ').replace(/(\D)(\d)/g, '$1 $2');
  // a movement's name inside a source's name (chromotome's yuma_punk) is left out; a name left empty takes its shelf's
  for (const w of HIDDEN_NAMES) n = n.replace(new RegExp(`\\b${w}\\b`, 'gi'), ' ');
  n = n.replace(/\s+/g, ' ').trim();
  return n ? n.replace(/^./, (c) => c.toUpperCase()) : SHELF_LABEL[p.shelf];
}
