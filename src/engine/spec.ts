/** The design is data (spec 3). Schema v1, validation and migration. */
import type { Format } from './formats';
import { FORMATS } from './formats';
import { MORE_MAX, PHOTO_ROLES, type MorePhoto, type PhotoPlace, type PhotoSpec } from './photo';
import { isTreatment } from './treat';
import { logoRef, type LogoSpec } from './logospec';

export type StyleId = 'swiss' | 'pomo' | 'brutal' | 'vapor' | 'tiles' | 'bauhaus' | 'destijl' | 'constructivist' | 'artdeco' | 'punk';
export type Mode = 'light' | 'dark';
export type Finish = 'clean' | 'grain' | 'grunge' | 'vhs' | 'glitch';
export type Marks = 'off' | 'light' | 'full';
export type Slot = 'title' | 'subtitle' | 'info' | 'caption';
/**
 * The dialects of every style (spec 3, v3): Postmodern's two (8.2), Swiss's four (8.1) and Brutalist's three (8.3).
 * `pick.dialect` takes only a dialect of the design's own style; the layout stream picks one where it is null.
 */
export type Dialect = 'icecream' | 'photocopy' | 'zurich' | 'basel' | 'programme' | 'now' | 'heavy' | 'raw' | 'neo' | 'dessau' | 'neue';
/** Postmodern's two dialects (spec 8.2). */
export const DIALECTS: Dialect[] = ['icecream', 'photocopy'];
/** The dialects each style names (spec 3). Built so far: Postmodern's two, Swiss's Zurich, Brutalist's Heavy. */
export const DIALECTS_OF: Record<StyleId, Dialect[]> = { pomo: DIALECTS, swiss: ['zurich', 'basel', 'programme', 'now'], brutal: ['heavy', 'raw', 'neo'], vapor: [], tiles: [], bauhaus: ['dessau', 'neue'], destijl: [], constructivist: [], artdeco: [], punk: [] };
/** The one manner Swiss and Brutalist had before v3: a v2 design of either migrates into it (spec 3). */
export const FIRST_DIALECT: Partial<Record<StyleId, Dialect>> = { swiss: 'zurich', brutal: 'heavy' };
/** The six moods of spec 10.4 (v4, R30): recipes in `src/data/moods.ts`. */
export const MOODS = ['clean', 'geometric', 'textonly', 'quirky', 'raw', 'dreamy'] as const;
export type Mood = (typeof MOODS)[number];
/** The three energies of spec 10.4 (v4, R30). */
export const ENERGIES = ['soft', 'bold', 'wild'] as const;
export type Energy = (typeof ENERGIES)[number];
export const SLOTS: Slot[] = ['title', 'subtitle', 'info', 'caption'];
export const STYLE_IDS: StyleId[] = ['swiss', 'pomo', 'brutal', 'vapor', 'tiles', 'bauhaus', 'destijl', 'constructivist', 'artdeco', 'punk'];
/** The Style tab's order (spec 8, 10.2: the prime styles first): Swiss, Brutalist, Postmodern, Vaporwave; Tiles the fifth (8.12, R38); Bauhaus, De Stijl, Constructivist, Art Deco and Punk after it (8, R33 to R37). */
export const STYLE_ORDER: StyleId[] = ['swiss', 'brutal', 'pomo', 'vapor', 'tiles', 'bauhaus', 'destijl', 'constructivist', 'artdeco', 'punk'];
export const FACETS = ['layout', 'colour', 'graphic', 'type'] as const;
export type Facet = (typeof FACETS)[number];

export interface InfoPair { k: string; v: string; }
/** Tiles' module counts (spec 8.12): graphic 0 to 4, photo 0 to 4, colour 0 to 3. */
export interface Modules { graphic: number; photo: number; colour: number; }
export const MODULE_MAX: Modules = { graphic: 4, photo: 4, colour: 3 };
/** `pick.modules` as stored: each count a whole number in its range; anything else null. */
export function modulesIn(raw: unknown): Modules | null {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>, out = {} as Modules;
  for (const k of ['graphic', 'photo', 'colour'] as const) {
    const v = r[k];
    if (typeof v !== 'number' || !Number.isFinite(v)) return null;
    out[k] = Math.max(0, Math.min(MODULE_MAX[k], Math.round(v)));
  }
  return out;
}
/** The palette roles a design's colours can be edited by (spec 5, Advanced): every role but the gradient. */
export const COLOUR_ROLES = ['ground', 'ink', 'accent', 'accent2', 'accent3', 'paper', 'toner', 'spot', 'window', 'windowInk', 'chrome'] as const;
export type ColourRole = (typeof COLOUR_ROLES)[number];
/**
 * Colours edited for this design only (spec 5): per mode, because every palette has a light and a dark form written
 * by hand; each role set to a new #rrggbb. Absent or null: the palette's own colours.
 */
export type ColourEdits = Partial<Record<Mode, Partial<Record<ColourRole, string>>>>;
export interface TextSlot<V> { on: boolean; v: V; pos: string | null; }
/** The four text slots of a v1 spec (spec 8.5): what a style's type part sets as the lead layer of each slot's level. */
export interface SlotText {
  title: TextSlot<string>;
  subtitle: TextSlot<string>;
  info: TextSlot<InfoPair[]>;
  caption: TextSlot<string>;
}

/** Text layers (spec 8.6, row R17): six levels; a layer has one. */
export type Level = 'headline' | 'subhead' | 'body' | 'label' | 'caption' | 'data';
export const LEVELS: Level[] = ['headline', 'subhead', 'body', 'label', 'caption', 'data'];
/** Highest first: where the layers cannot all fit, the lowest levels shrink first (spec 8.6). */
export const LEVEL_RANK: Level[] = ['headline', 'subhead', 'data', 'body', 'label', 'caption'];
export const MAX_LAYERS = 8;
/** The level each v1 slot migrates to (spec 8.6), and the slot whose lead layer each level's first layer is set as. */
export const SLOT_LEVEL: Record<Slot, Level> = { title: 'headline', subtitle: 'subhead', info: 'data', caption: 'caption' };
/** The slot a layer of each level is named under in the Scene (text items carry a slot; body and label have none of their own). */
export const LEVEL_SLOT: Record<Level, Slot> = { headline: 'title', subhead: 'subtitle', body: 'subtitle', label: 'caption', caption: 'caption', data: 'info' };
export interface TextLayer {
  id: string;
  level: Level;
  /** Data: up to three label/value pairs; every other level: a string. */
  v: string | InfoPair[];
  on: boolean;
  /** Where it goes, from the style's positions (spec 8.5, Advanced): read for the lead layer of a slot's level. */
  pos: string | null;
}
export interface Spec {
  v: 4;
  style: StyleId;
  format: Format;
  mode: Mode;
  finish: Finish;
  marks: Marks;
  seeds: Record<Facet, number>;
  /**
   * `elements` (spec 8.0 Elements, v3): null, or the graphic ids the first, second and third graphic are drawn from. A
   * setting like the dialect: Shuffle keeps it, a style change clears it.
   */
  pick: { palette: string | null; colours: ColourEdits | null; pairing: string | null; motif: string | null; layout: string | null; dialect: Dialect | null; elements: string[] | null; mood: Mood | null; energy: Energy | null;
    /**
     * Tiles (spec 3, 8.12, R38): the counts of the modules that are not text, a setting like the dialect: Shuffle keeps
     * it, a style change clears it. Absent or null: the layout stream picks them. No version step: an older build ignores it.
     */
    modules?: Modules | null };
  /** The design's photo (spec 8.9): its id on the phone, its treatment (R15) and where Advanced or New crop pinned it. */
  photo: PhotoSpec | null;
  params: Record<string, number | string | boolean>;
  /** The text layers (spec 8.6), in list order: zero to MAX_LAYERS. */
  text: TextLayer[];
  /**
   * The design's logo (spec 3, 8.10, R31): its id on the phone, its colour, place and size. No version step: absent on a
   * design that never had one (so its JSON is unchanged), and an older build ignores it.
   */
  logo?: LogoSpec | null;
}

/** Making a new seed: the one place the engine uses the platform random source. */
export function newSeed(): number {
  return (Math.random() * 0x100000000) >>> 0;
}
export function newSeeds(prev?: Spec['seeds'], locks?: Partial<Record<Facet, boolean>>): Spec['seeds'] {
  const out = {} as Spec['seeds'];
  for (const f of FACETS) out[f] = locks?.[f] && prev ? prev[f] : newSeed();
  return out;
}

export const DEFAULT_SLOTS: SlotText = {
  title: { on: true, v: 'Signal and noise', pos: null },
  subtitle: { on: true, v: 'A modular identity system', pos: null },
  info: { on: true, v: [{ k: 'Where', v: 'Lisboa' }, { k: 'When', v: '23 Nov 2026' }, { k: 'Edition', v: '01' }], pos: null },
  caption: { on: true, v: 'Vol. 01 — generated, not drawn', pos: null },
};

export function defaultSpec(seeds?: Partial<Spec['seeds']>): Spec {
  return {
    v: 4, style: 'swiss', format: '3:4', mode: 'light', finish: 'clean', marks: 'off',
    seeds: { layout: 1, colour: 2, graphic: 3, type: 4, ...seeds },
    pick: { palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null, elements: null, mood: null, energy: null },
    photo: null,
    params: {},
    text: structuredClone(DEFAULT_TEXT),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// text layers (spec 8.6)

/** A v1 spec's four slots as layers (spec 8.6 migration): title to headline, subtitle to subhead, info to data, caption to caption; ids t1 to t4. */
export function layersOf(t: SlotText): TextLayer[] {
  return SLOTS.map((k, i) => ({ id: 't' + (i + 1), level: SLOT_LEVEL[k], v: structuredClone(t[k].v), on: t[k].on, pos: t[k].pos }));
}
export const DEFAULT_TEXT: TextLayer[] = layersOf(DEFAULT_SLOTS);

export const pairsOf = (l: TextLayer): InfoPair[] => (Array.isArray(l.v) ? l.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim()) : []);
export const stringOf = (l: TextLayer): string => (typeof l.v === 'string' ? l.v : '');
/** On and with something to draw. */
export const hasContent = (l: TextLayer): boolean => l.on && (l.level === 'data' ? pairsOf(l).length > 0 : !!stringOf(l).trim());

/**
 * The lead layer of each slot's level: the first layer of the level that is on and has words, else the first that is
 * on, else its first layer (so a v1 slot that was off stays off with its words). With two headlines the first in the
 * list leads (spec 8.6).
 */
export function leadsOf(layers: readonly TextLayer[]): Partial<Record<Slot, TextLayer>> {
  const out: Partial<Record<Slot, TextLayer>> = {};
  for (const k of SLOTS) {
    const of = layers.filter((l) => l.level === SLOT_LEVEL[k]);
    const lead = of.find(hasContent) ?? of.find((l) => l.on) ?? of[0];
    if (lead) out[k] = lead;
  }
  return out;
}

/** The four slots the style's type part sets (spec 8.5): each from the lead layer of its level, or off and empty. */
export function slotsOf(layers: readonly TextLayer[]): SlotText {
  const L = leadsOf(layers);
  const one = (k: Exclude<Slot, 'info'>): TextSlot<string> => (L[k] ? { on: L[k]!.on, v: stringOf(L[k]!), pos: L[k]!.pos } : { on: false, v: '', pos: null });
  return {
    title: one('title'),
    subtitle: one('subtitle'),
    info: L.info ? { on: L.info.on, v: Array.isArray(L.info.v) ? structuredClone(L.info.v) : [], pos: L.info.pos } : { on: false, v: [], pos: null },
    caption: one('caption'),
  };
}

/** The layers set by the shared layer placer (parts/shared/layers.ts): every one on, with words, that does not lead its slot. */
export function extrasOf(layers: readonly TextLayer[]): TextLayer[] {
  const leads = new Set(Object.values(leadsOf(layers)).map((l) => l!.id));
  return layers.filter((l) => !leads.has(l.id) && hasContent(l));
}

/**
 * How much a set of flagged layers weighs (spec 8.6: the lowest levels give way first): one flagged layer of a level
 * outweighs any number of flagged layers below it. Lower is better; 0 is nothing flagged.
 */
export function flagWeight(layers: readonly TextLayer[], ids: readonly string[]): number {
  let w = 0;
  for (const id of ids) { const L = layers.find((l) => l.id === id); if (L) w += 9 ** (LEVEL_RANK.length - 1 - LEVEL_RANK.indexOf(L.level)); }
  return w;
}

/** A fresh id: t<n>, the first n not taken. */
export function newLayerId(layers: readonly TextLayer[]): string {
  const taken = new Set(layers.map((l) => l.id));
  for (let n = 1; ; n++) if (!taken.has('t' + n)) return 't' + n;
}

const unit = (v: unknown, a: number, b: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : undefined);
/** A stored photo reference: an id, a known treatment (R15) or null, and only the known place fields in range; anything else: null. */
export function photoRef(raw: unknown): PhotoSpec | null {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as any;
  if (typeof r.id !== 'string' || !r.id || r.id.length > 80) return null;
  let place: PhotoPlace | null = null;
  if (r.place && typeof r.place === 'object' && !Array.isArray(r.place)) {
    const p: PhotoPlace = {};
    if ((PHOTO_ROLES as readonly string[]).includes(r.place.role)) p.role = r.place.role;
    if (p.role && r.place.held === true) p.held = true;
    const s = unit(r.place.scale, 1, 2.5), x = unit(r.place.x, 0, 1), y = unit(r.place.y, 0, 1);
    if (s !== undefined) p.scale = s;
    if (x !== undefined) p.x = x;
    if (y !== undefined) p.y = y;
    if (typeof r.place.crop === 'number' && Number.isFinite(r.place.crop)) p.crop = Math.floor(Math.abs(r.place.crop)) >>> 0;
    if (Object.keys(p).length) place = p;
  }
  const out: PhotoSpec = { id: r.id, treatment: isTreatment(r.treatment) ? r.treatment : null, place };
  // the point that must stay in view (spec 3, 8.12, R38): read by Tiles; 0 to 1 each way
  if (r.focus && typeof r.focus === 'object' && !Array.isArray(r.focus)) {
    const fx = unit(r.focus.x, 0, 1), fy = unit(r.focus.y, 0, 1);
    if (fx !== undefined && fy !== undefined) out.focus = { x: fx, y: fy };
  }
  // up to three further photos (spec 3, 8.12, R39), read by Tiles: each an id, a known treatment or null, a focus; an id
  // already in the list is left out (no photo is drawn twice), and a fifth photo or later is never kept
  if (Array.isArray(r.more)) {
    const more: MorePhoto[] = [], seen = new Set([out.id]);
    for (const m of r.more) {
      if (more.length >= MORE_MAX) break;
      if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !m.id || m.id.length > 80 || seen.has(m.id)) continue;
      seen.add(m.id);
      const one: MorePhoto = { id: m.id, treatment: isTreatment(m.treatment) ? m.treatment : null };
      const f = focusOf(m.focus);
      if (f) one.focus = f;
      more.push(one);
    }
    if (more.length) out.more = more;
  }
  return out;
}
/** A focus as stored (spec 8.12): 0 to 1 each way, both given; anything else: none. */
function focusOf(raw: unknown): { x: number; y: number } | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const fx = unit((raw as any).x, 0, 1), fy = unit((raw as any).y, 0, 1);
  return fx !== undefined && fy !== undefined ? { x: fx, y: fy } : undefined;
}

const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const seedOf = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.floor(Math.abs(v)) >>> 0 : d);
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v ? v : typeof v === 'number' ? String(v) : null);
const str = (v: unknown, d: string): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : d);
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const HEX = /^#[0-9a-f]{6}$/i;
/** Colour edits as stored: only known modes and roles, only #rrggbb (lower case); nothing left: null. */
export function colourEdits(raw: unknown): ColourEdits | null {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: ColourEdits = {};
  for (const md of ['light', 'dark'] as const) {
    const r = (raw as any)[md];
    if (r == null || typeof r !== 'object') continue;
    const one: Partial<Record<ColourRole, string>> = {};
    for (const k of COLOUR_ROLES) if (typeof r[k] === 'string' && HEX.test(r[k])) one[k] = r[k].toLowerCase();
    if (Object.keys(one).length) out[md] = one;
  }
  return Object.keys(out).length ? out : null;
}

/** An Elements list as stored (spec 8.0): null, or unique short ids, at most 64. */
export function elementsIn(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  const out: string[] = [];
  for (const x of raw) if (typeof x === 'string' && x && x.length <= 24 && !out.includes(x) && out.length < 64) out.push(x);
  return out;
}

const pairsIn = (list: unknown): InfoPair[] => (Array.isArray(list) ? list : [])
  .filter((p: any) => p && typeof p === 'object')
  .slice(0, 3)
  .map((p: any) => ({ k: str(p.k, '').slice(0, 60), v: str(p.v, '').slice(0, 120) }));

/** A v2 layer list as stored: known levels only, ids unique, at most MAX_LAYERS; anything else dropped. */
function layersIn(raw: unknown[]): TextLayer[] {
  const out: TextLayer[] = [];
  for (const r of raw) {
    if (out.length >= MAX_LAYERS) break;
    if (r == null || typeof r !== 'object') continue;
    const x = r as any;
    if (!(LEVELS as string[]).includes(x.level)) continue;
    const level = x.level as Level;
    let id = typeof x.id === 'string' && x.id && x.id.length <= 24 ? x.id : '';
    if (!id || out.some((l) => l.id === id)) id = newLayerId(out);
    const v = level === 'data' ? pairsIn(x.v) : str(x.v, '').slice(0, 400);
    out.push({ id, level, v, on: bool(x.on, true), pos: strOrNull(x.pos) });
  }
  return out;
}

function slotText(raw: any, d: TextSlot<string>): TextSlot<string> {
  if (raw == null || typeof raw !== 'object') return structuredClone(d);
  return { on: bool(raw.on, d.on), v: str(raw.v, d.v).slice(0, 400), pos: strOrNull(raw.pos) };
}
function slotInfo(raw: any, d: TextSlot<InfoPair[]>): TextSlot<InfoPair[]> {
  if (raw == null || typeof raw !== 'object') return structuredClone(d);
  const v = pairsIn(Array.isArray(raw.v) ? raw.v : d.v);
  return { on: bool(raw.on, d.on), v, pos: strOrNull(raw.pos) };
}

/**
 * Accept anything, return a valid v4 spec (spec 3). A v3 (or older) design takes no mood and no energy, so it draws
 * the same pixels (R30); a mood or energy this build does not know reads as null. A v2 (or older) Swiss or Brutalist design takes `pick.dialect`
 * `zurich` or `heavy`, the one manner those styles had; a dialect of another style reads as null.
 * Accept anything, return a valid spec. Unknown fields are dropped, bad values take defaults.
 * Migrates a v1 spec (spec 8.6): its four text slots become layers t1 to t4 (`layersOf`), so it draws as it did.
 * Migrates the spike's shape (v absent): seeds.motif -> seeds.graphic, a type seed added,
 * top-level palette / motif / layout -> pick. Never throws.
 */
export function migrate(raw: unknown): Spec {
  const d = defaultSpec();
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch { return d; }
  }
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return d;
  const r = raw as any;
  const seeds = r.seeds && typeof r.seeds === 'object' ? r.seeds : {};
  const legacy = r.v == null;
  const pickRaw = r.pick && typeof r.pick === 'object' ? r.pick : {};
  const style = oneOf(r.style, STYLE_IDS, d.style);
  const own = DIALECTS_OF[style].includes(pickRaw.dialect) ? (pickRaw.dialect as Dialect) : null;
  const old = !(typeof r.v === 'number' && r.v >= 3);
  const spec: Spec = {
    v: 4,
    style,
    format: oneOf(r.format, Object.keys(FORMATS) as Format[], d.format),
    mode: oneOf(r.mode, ['light', 'dark'] as const, d.mode),
    finish: oneOf(r.finish, ['clean', 'grain', 'grunge', 'vhs', 'glitch'] as const, d.finish),
    marks: oneOf(r.marks, ['off', 'light', 'full'] as const, d.marks),
    seeds: {
      layout: seedOf(seeds.layout, d.seeds.layout),
      colour: seedOf(seeds.colour, d.seeds.colour),
      graphic: seedOf(seeds.graphic ?? seeds.motif, d.seeds.graphic),
      type: seedOf(seeds.type, d.seeds.type),
    },
    pick: {
      palette: strOrNull(pickRaw.palette ?? (legacy ? r.palette : null)),
      colours: colourEdits(pickRaw.colours),
      pairing: strOrNull(pickRaw.pairing),
      motif: strOrNull(pickRaw.motif ?? (legacy ? r.motif : null)),
      layout: strOrNull(pickRaw.layout ?? (legacy ? r.layout : null)),
      dialect: old ? own ?? FIRST_DIALECT[style] ?? null : own,
      elements: old ? null : elementsIn(pickRaw.elements),
      mood: (MOODS as readonly string[]).includes(pickRaw.mood) ? (pickRaw.mood as Mood) : null,
      energy: (ENERGIES as readonly string[]).includes(pickRaw.energy) ? (pickRaw.energy as Energy) : null,
    },
    photo: photoRef(r.photo),
    params: {},
    text: r.v >= 2 && Array.isArray(r.text) ? layersIn(r.text) : r.v >= 2 ? structuredClone(DEFAULT_TEXT) : layersOf({
      title: slotText(r.text?.title, DEFAULT_SLOTS.title),
      subtitle: slotText(r.text?.subtitle, DEFAULT_SLOTS.subtitle),
      info: slotInfo(r.text?.info, DEFAULT_SLOTS.info),
      caption: slotText(r.text?.caption, DEFAULT_SLOTS.caption),
    }),
  };
  const logo = logoRef(r.logo);
  if (logo) spec.logo = logo;
  // Tiles' module counts (spec 3, R38): only on a Tiles design, as a style change clears them
  const mods = style === 'tiles' ? modulesIn(pickRaw.modules) : null;
  if (mods) spec.pick.modules = mods;
  if (r.params && typeof r.params === 'object' && !Array.isArray(r.params)) {
    for (const [k, v] of Object.entries(r.params)) {
      if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') spec.params[k] = v;
    }
  }
  return spec;
}

/** Problems with a raw spec, for a paste box: empty means valid as it stands. */
export function validate(raw: unknown): string[] {
  const out: string[] = [];
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return ['not an object'];
  const r = raw as any;
  if (r.v !== 4) out.push(r.v === 1 ? 'v is 1: its text slots become layers' : r.v === 2 ? 'v is 2: Swiss and Brutalist take their first dialect' : r.v === 3 ? 'v is 3: it takes no mood' : 'v is not 4');
  if (!(STYLE_IDS as string[]).includes(r.style)) out.push('unknown style');
  if (!(r.format in FORMATS)) out.push('unknown format');
  for (const f of ['layout', 'colour', 'graphic', 'type']) if (typeof r.seeds?.[f] !== 'number') out.push('seed ' + f + ' missing');
  if (!Array.isArray(r.text)) out.push('text is not a layer list');
  return out;
}

/** A short code for the seed chip and file names. */
export function seedCode(s: Spec['seeds']): string {
  const h = (s.layout ^ Math.imul(s.colour, 3) ^ Math.imul(s.graphic, 5) ^ Math.imul(s.type, 7)) >>> 0;
  const x = h.toString(16).toUpperCase().padStart(8, '0');
  return x.slice(0, 4) + '-' + x.slice(4);
}

/** The lead layer of a slot's level (the object itself, for tests and tools that change it in place). */
export const lead = (layers: TextLayer[], k: Slot): TextLayer => leadsOf(layers)[k]!;
