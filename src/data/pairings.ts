/**
 * Font pairings (spec 6): the data is `pairings.json`, from docs/design/pairings.md. Each style lists the
 * pairings it allows; the first is its default and uses core fonts only, so it always draws.
 * `tools/fetch_fonts.py` reads the same file for the APK build.
 */
import type { StyleId } from '../engine/spec';
import type { FontRef, JpRef } from '../engine/scene';
import data from './pairings.json';

export interface Pairing {
  id: string;
  name: string;
  display: FontRef;     // the title
  text: FontRef;        // subtitle and body
  label?: FontRef;      // small upper-case labels; defaults to text
  serif?: FontRef;      // a subtitle face where the style uses one
  mono: FontRef;
  pixel?: FontRef;
  heavy?: FontRef;      // a heavy display face (Postmodern photocopy title words, spec 8.2)
  // roles that are data until the dialects that draw with them (spec 6, row R21): never fetched by the app today
  labels?: FontRef;     // Swiss: a mono, or the grotesque itself, for labels (R25)
  narrow?: FontRef;     // Swiss: a second, narrower width of the design (Now, R25)
  wide?: FontRef;       // Swiss: a second, wider width (Now, R25)
  plain?: FontRef;      // Brutalist: the Raw dialect's face (R27)
  plainBold?: FontRef;  // Brutalist: its bold, where it has one
  from: string;
  notes: string;
  /**
   * The roles beyond ROLES the design drawn with this pairing sets text in (spec 6, R25: the Swiss dialect's `labels`,
   * `narrow`, `wide`), set by the engine on the pairing it chooses; their faces are fetched and loaded with the rest.
   */
  draws?: ('labels' | 'narrow' | 'wide' | 'plain' | 'plainBold')[];
  /** The Japanese voice it takes (spec 8.11, R32): a Swiss grotesque the gothic, a Brutalist display the heavy one. */
  jp: Voice;
  /**
   * The Japanese characters of the design drawn with it (spec 8.11), set by the engine (`withJp`) only on a design that
   * holds Japanese: then every face of the pairing carries its voice (`FontRef.jp`), and the app fetches the voice's
   * files that cover these characters, with the 4 s wait of spec 6. Absent: no Japanese font is asked for.
   */
  jpChars?: string;
}

/** The four Japanese voices (spec 8.11). */
export type Voice = 'gothic' | 'heavy' | 'mincho' | 'rounded';
export const VOICE_IDS: Voice[] = ['gothic', 'heavy', 'mincho', 'rounded'];

/** Where an alias family comes from on Google Fonts: the real family and a fixed width. */
export interface FontSource { family: string; wdth?: number; }

const raw = data as unknown as { sources: Record<string, FontSource>; weights: Record<string, number[]>; japanese: { voices: Record<Voice, { family: string; weights: number[] }> }; pairings: Record<StyleId, (Omit<Pairing, 'notes'> & { notes?: string })[]> };

export const SOURCES: Record<string, FontSource> = raw.sources;
/** Every weight each display family offers (spec 6, R21: from its @fontsource metadata), upright. */
export const WEIGHTS: Record<string, number[]> = raw.weights;
/** The weights a family offers for its title (spec 10.3 Type, `type.weight`); empty if it is not a display family. */
export const weightsOffered = (family: string): number[] => WEIGHTS[family] ?? [];

/**
 * The pairing with its title set in weight w (spec 10.3, `type.weight`), where its display family offers w; else the
 * pairing as it is. Same id: it is the same pairing, drawn at another weight, so its other faces are its own.
 */
export function withWeight(p: Pairing, w: unknown): Pairing {
  if (typeof w !== 'number' || w === p.display.weight || !weightsOffered(p.display.family).includes(w)) return p;
  return { ...p, name: `${p.name} ${w}`, display: { ...p.display, weight: w } };
}

export const PAIRINGS: Record<StyleId, Pairing[]> = Object.fromEntries(
  Object.entries(raw.pairings).map(([s, list]) => [s, list.map((p) => ({ ...p, notes: p.notes ?? '' }))]),
) as Record<StyleId, Pairing[]>;

/** The Japanese voices (spec 8.11, R32): each one Google Fonts family and the weights the app sets it in. */
export const VOICES: Record<Voice, { family: string; weights: number[] }> = raw.japanese.voices;
/** The voice's face nearest a Latin face's weight (ties to the heavier). */
export function voiceFace(v: Voice, weight: number): JpRef {
  const V = VOICES[v];
  const w = V.weights.reduce((a, b) => (Math.abs(b - weight) <= Math.abs(a - weight) ? b : a));
  return { family: V.family, weight: w };
}
/** Every Japanese face (spec 8.11): each voice at each of its weights. */
export const JP_FACES: JpRef[] = VOICE_IDS.flatMap((v) => VOICES[v].weights.map((weight) => ({ family: VOICES[v].family, weight })));
export const JP_FAMILIES = VOICE_IDS.map((v) => VOICES[v].family);
export const isJpFamily = (family: string) => JP_FAMILIES.includes(family);

/**
 * The pairing for a design whose text holds these Japanese characters (spec 8.11): every face carries the voice at its
 * nearest weight, and `jpChars` says what the fonts must cover. With none, the pairing as it is (nothing Japanese fetched).
 */
export function withJp(p: Pairing, chars: string): Pairing {
  if (!chars) return p;
  const out: Pairing = { ...p, jpChars: chars };
  for (const r of [...ROLES, ...DATA_ROLES]) {
    const f = p[r];
    if (f) (out as unknown as Record<string, FontRef>)[r] = { ...f, jp: voiceFace(p.jp, f.weight) };
  }
  return out;
}
/** The Japanese faces a pairing draws with (spec 8.11): none unless `withJp` gave it some. */
export function jpFacesOf(p: Pairing): JpRef[] {
  const out = new Map<string, JpRef>();
  if (!p.jpChars) return [];
  for (const r of [...ROLES, ...(p.draws ?? [])]) { const j = p[r]?.jp; if (j) out.set(jpKey(j), j); }
  return [...out.values()];
}
/**
 * A Japanese face's key (the registry and the Scene's faces use it): marked `jp:`, apart from the same family set as a
 * pairing's Latin face (Dela Gothic One is br-dela's display and the heavy voice), which is loaded from other files.
 */
export const jpKey = (j: JpRef) => `jp:${j.family}|${j.weight}|n`;
export const isJpKey = (k: string) => k.startsWith('jp:');

/** The style's default pairing: the first of its list. */
export const defaultPairing = (style: StyleId): Pairing => PAIRINGS[style][0];

/** The roles a style draws with today: only these are fetched and loaded for a pairing (spec 6). */
export const ROLES = ['display', 'text', 'label', 'serif', 'mono', 'pixel', 'heavy'] as const;
/** Roles that are data until R25 and R27 (spec 6): the app fetches a role's faces only when a dialect draws with them. */
export const DATA_ROLES = ['labels', 'narrow', 'wide', 'plain', 'plainBold'] as const;

/** Every face a pairing draws with, once each: its ROLES, and the data roles its `draws` names (a dialect's). */
export function facesOf(p: Pairing): FontRef[] {
  const out = new Map<string, FontRef>();
  for (const r of [...ROLES, ...(p.draws ?? [])]) {
    const f = p[r];
    if (f) out.set(faceKey(f), { family: f.family, weight: f.weight, ...(f.italic ? { italic: true } : {}) });
  }
  return [...out.values()];
}

/** Every face a pairing names in any role, drawn or data (R21: what the bundle of tools/fetch_fonts.py must hold), by key. */
export function namedFaces(p: Pairing): string[] {
  const out = new Set<string>();
  for (const r of [...ROLES, ...DATA_ROLES]) { const f = p[r]; if (f) out.add(faceKey(f)); }
  return [...out].sort();
}

export const faceKey = (f: FontRef) => `${f.family}|${f.weight}|${f.italic ? 'i' : 'n'}`;

/** The eight core families bundled with the web app, and the UI face. Files in public/fonts. */
export const CORE_FONTS: { family: string; weight: number; italic?: boolean; file: string }[] = [
  { family: 'Inter Tight', weight: 400, file: 'inter-tight-latin-400-normal.woff2' },
  { family: 'Inter Tight', weight: 500, file: 'inter-tight-latin-500-normal.woff2' },
  { family: 'Inter Tight', weight: 700, file: 'inter-tight-latin-700-normal.woff2' },
  { family: 'Inter Tight', weight: 800, file: 'inter-tight-latin-800-normal.woff2' },
  { family: 'Bricolage Grotesque', weight: 800, file: 'bricolage-grotesque-latin-800-normal.woff2' },
  { family: 'Instrument Serif', weight: 400, file: 'instrument-serif-latin-400-normal.woff2' },
  { family: 'Instrument Serif', weight: 400, italic: true, file: 'instrument-serif-latin-400-italic.woff2' },
  { family: 'DM Mono', weight: 400, file: 'dm-mono-latin-400-normal.woff2' },
  { family: 'Anton', weight: 400, file: 'anton-latin-400-normal.woff2' },
  { family: 'Archivo Black', weight: 400, file: 'archivo-black-latin-400-normal.woff2' },
  { family: 'Unbounded', weight: 800, file: 'unbounded-latin-800-normal.woff2' },
  { family: 'Silkscreen', weight: 400, file: 'silkscreen-latin-400-normal.woff2' },
];
export const CORE_FAMILIES = [...new Set(CORE_FONTS.map((f) => f.family))];
export const isCoreFace = (f: FontRef) => CORE_FONTS.some((c) => c.family === f.family && c.weight === f.weight && !!c.italic === !!f.italic);

export const UI_FONTS = [
  { family: 'DM Sans', weight: 400, file: 'dm-sans-latin-400-normal.woff2' },
  { family: 'DM Sans', weight: 500, file: 'dm-sans-latin-500-normal.woff2' },
  { family: 'DM Sans', weight: 700, file: 'dm-sans-latin-700-normal.woff2' },
];
