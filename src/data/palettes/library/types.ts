import type { Palette } from '../types';

/** The shelves of the palette library (spec 5.1), in the order the picker lists them. */
export const SHELVES = ['house', 'movement', 'wada', 'riso', 'chromotome'] as const;
export type Shelf = (typeof SHELVES)[number];
export const SHELF_LABEL: Record<Shelf, string> = { house: 'House', movement: 'Movement', wada: 'Wada', riso: 'Riso', chromotome: 'Chromotome' };

/** The tags of 5.1, computed from a palette's light form in OKLCH, never written by hand. */
export const TAGS = ['pastel', 'muted', 'vibrant', 'fluoro', 'mono', 'clash'] as const;
export type Tag = (typeof TAGS)[number];

/** The roles the import tool assigns (5.1): ground, ink, accent. */
export interface Assigned { ground: string; ink: string; accent: string; }
/** An imported palette as tools/palettes.py writes it: its colours, its two role assignments and its source. */
export interface Imported {
  id: string;
  name: string;
  shelf: Shelf;
  source: string;
  /** Every colour of the palette in the source, ground and ink among them. */
  colours: string[];
  /** Riso: the source's ink names (for the fluoro tag). */
  inks?: string[];
  light: Assigned;
  dark: Assigned;
}

/** A palette of the library: both forms with their roles completed (5.1), its shelf, source and tags. */
export interface LibraryPalette extends Palette {
  shelf: Shelf;
  source: string;
  /** The palette's colours (imported: the source's; House and Movement: the light form's roles). */
  colours: string[];
  inks?: string[];
  tags: Tag[];
  /** House: the style that lists it; its id there is `ownId`. */
  style?: string;
  ownId?: string;
  /** The edition of the library it came with (`LIBRARY_EDITION`); absent: the first. */
  edition?: number;
}
