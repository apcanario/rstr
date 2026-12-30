/**
 * The app's state as pure functions (spec 10.1): Shuffle with locks, the per-facet rerolls, Back steps, Kept,
 * and what is saved on the phone. No DOM here, so the unit tests run them directly.
 */
import { freshDraw, pushRecent } from '../engine/proof';
import { facetOfParam, withOwnFont } from '../engine/controls';
import { PHOTO_MAX, PHOTO_ROLES, photoIdsOf, photosOf, type PhotoEntry, type PhotoPlace, type PhotoRole } from '../engine/photo';
import type { LogoSpec } from '../engine/logospec';
import type { Scene } from '../engine/scene';
import { defaultSpec, FACETS, MAX_LAYERS, MODULE_MAX, type Modules, migrate, newLayerId, newSeed, newSeeds, type Energy, type Facet, type InfoPair, type Level, type Mood, type Spec, type TextLayer } from '../engine/spec';
import { secondDraw } from '../engine/parts/shared/second';
import { DRAW_NOW } from '../engine/draws';
import { markDraws, moodLayout, newColours, pinPalette } from '../engine/mood';
export { moodLayout };
import { FIRST_ENERGY, FIRST_MOOD } from '../data/moods';
import { keepOwn, ownFamilies } from '../data/own';
import { LOOK } from '../look';
import { mix, rng } from '../engine/rng';

/** Back keeps this many steps (spec 10.1). */
export const BACK_STEPS = 30;
/** Kept holds at most this many designs, newest first. */
export const KEPT_MAX = 500;
/** The localStorage key of the saved app state. */
export const STORE_KEY = LOOK.key ?? 'rstr.app.v1';

export type Locks = Record<Facet, boolean>;
export const NO_LOCKS: Locks = { layout: false, colour: false, graphic: false, type: false };

/** Which pick each facet's seed stands for (spec 3: a pick overrides its seed). */
export const PICK_OF: Record<Facet, keyof Spec['pick']> = { layout: 'layout', colour: 'palette', graphic: 'motif', type: 'pairing' };

/**
 * Values set by hand that belong to a facet (spec 10.3): Shuffle and that facet's reroll clear them unless the facet is
 * locked. Params by key (`facetOfParam`: layout.*, g.*, graphics.*, vapor.*, type.*, the Paper edge); the slots'
 * positions are Layout's (the layout stream picks them, spec 8.5); this design's edited colours are Colour's (spec 5).
 * Finish strengths and the marks allowed belong to no facet: Shuffle keeps them, as it keeps the finish and the marks.
 */
function dropFacet(s: Spec, f: Facet): Spec {
  let out = s;
  if (Object.keys(s.params).some((k) => facetOfParam(k) === f)) {
    const params = { ...s.params };
    for (const k of Object.keys(params)) if (facetOfParam(k) === f) delete params[k];
    out = { ...out, params };
  }
  if (f === 'layout' && s.text.some((l) => l.pos !== null)) out = { ...out, text: s.text.map((l) => (l.pos !== null ? { ...l, pos: null } : l)) };
  // where the photo sits is the layout stream's (spec 3, 8.9): Advanced's role, scale and offset, and New crop's crop
  if (f === 'layout' && s.photo?.place) out = { ...out, photo: { ...s.photo, place: null } };
  // its treatment is the graphic stream's (spec 3, 8.9, R15); its parameters are photo.* params (above)
  if (f === 'graphic' && out.photo?.treatment) out = { ...out, photo: { ...out.photo, treatment: null } };
  // and so is each further photo's (Tiles, R39)
  if (f === 'graphic' && out.photo?.more?.some((m) => m.treatment)) out = { ...out, photo: { ...out.photo, more: out.photo.more.map((m) => ({ ...m, treatment: null })) } };
  if (f === 'colour' && s.pick.colours) out = { ...out, pick: { ...out.pick, colours: null } };
  return out;
}

/** How often a new type seed takes a font of the person's own (spec 6.1), and the salt of that draw. */
export const OWN_SHARE = 1 / 3;
const OWN_SALT = 0x6f776e;
/**
 * A person's own fonts in Shuffle and New type (spec 6.1): one design in three takes one, by the new type seed. It is
 * written into the design, as a mood's draw is: the seed alone reads the same on a phone with other fonts or none.
 */
export function drawOwn(s: Spec): Spec {
  const all = ownFamilies();
  if (!all.length) return s;
  const r = rng(mix(s.seeds.type, OWN_SALT));
  return r() < OWN_SHARE ? withOwnFont(s, all[Math.floor(r() * all.length)].name) : s;
}

/**
 * Spec 10.1: new seeds for every unlocked facet, that facet's pick and its hand-set values cleared. A locked facet keeps all.
 * With a mood set (spec 3 v4, 10.4) the new layout seed also draws style, dialect and Elements from the mood's recipe and
 * writes them into the spec (`moodLayout`); Layout locked holds all three.
 */
export function shuffle(s0: Spec, locks: Locks, seed: () => number = newSeed): Spec {
  // Colour locked under a mood: the palette drawn is pinned, so a new style keeps it (review R39 S3, spec 9.3, 10.4)
  const s = locks.colour && !locks.layout ? pinPalette(s0) : s0;
  const seeds = { ...s.seeds }, pick = { ...s.pick };
  let out: Spec = s;
  for (const f of FACETS) {
    if (locks[f]) continue;
    seeds[f] = seed();
    pick[PICK_OF[f]] = null;
    out = dropFacet(out, f);
  }
  const drawn = { ...out, seeds, pick: { ...pick, colours: out.pick.colours } }, next = locks.colour ? drawn : newColours(drawn), laid = locks.layout ? next : moodLayout(next);
  return markDraws(s0, locks.type ? laid : drawOwn(laid));
}

/**
 * A mood tile tapped (spec 10.2, 10.4): the mood set, its draw written in from the design's own layout seed, so the
 * design is the one its tile showed; the energy stays (Bold where none was set). Finish, marks, format, mode and the
 * photo stay. The same mood tapped again changes nothing.
 */
export function withMood(s: Spec, mood: Mood): Spec {
  const next = { ...s, pick: { ...s.pick, mood, energy: s.pick.energy ?? FIRST_ENERGY } };
  // the first mood of a design brings it to the library: its palette is a new one, from the library as it is now
  return markDraws(s, moodLayout(s.pick.mood ? next : newColours(next)));
}

/**
 * An energy tapped (spec 10.4): the energy set; the palette the colour seed draws from the new tags replaces a
 * proposed palette that was picked, and this design's colour edits go with it. Nothing else moves. With no mood (a v3
 * design) the energy is read nowhere, so the palette picked and the colour edits stay (review R30 S1).
 */
export function withEnergy(s: Spec, energy: Energy): Spec {
  if (s.pick.energy === energy) return s;
  if (!s.pick.mood) return { ...s, pick: { ...s.pick, energy } };
  // De Stijl has its own eight at each energy (8.14, the second draw): the tap brings no other palette, so it takes none away
  if (secondDraw(s, 'colour')) return { ...s, pick: { ...s.pick, energy } };
  return { ...s, pick: { ...s.pick, energy, palette: null, colours: null } };
}

/** A new design in Simple (spec 10.4): new seeds, mood Clean, energy Bold. */
export const newDesign = (seeds: Spec['seeds'] = newSeeds()): Spec => withMood({ ...defaultSpec(seeds), params: { ...DRAW_NOW }, pick: { ...defaultSpec(seeds).pick, energy: FIRST_ENERGY } }, FIRST_MOOD);

/**
 * Locking Layout holds the photo's role and crop (spec 8.9). The role is not the layout seed's alone: the search of the
 * 'It shows' floor and of text over the photo moves to the next role where the graphics and text over it change, so
 * a Shuffle with Layout locked could move it (Carried R12 from R17: 5 to 7 in 100 Swiss and Brutalist shuffles moved
 * it). Before such a Shuffle the role the design draws is pinned in `photo.place`, as New crop keeps it; the crop
 * seed and the scale already come from the layout stream. Unlocked, Shuffle clears it with the rest of the place.
 * The pin is marked `held` (review R12 M3), so the Photo tab shows Auto and what the design draws, not a hand pick.
 */
export function holdPhoto(s: Spec, drawn: Scene | null): Spec {
  if (!s.photo || s.photo.place?.role || !drawn) return s;
  const g = drawn.items.find((i) => i.kind === 'graphic' && i.name === 'photo');
  const role = g && g.kind === 'graphic' ? g.params.role : null;
  if (typeof role !== 'string' || !(PHOTO_ROLES as readonly string[]).includes(role)) return s;
  return { ...s, photo: { ...s.photo, place: { ...(s.photo.place ?? {}), role: role as PhotoRole, held: true } } };
}

/**
 * Shuffle as the app runs it (spec 8.0, review R9 S1): a design whose variety key (`keyOf`: layout, transform, first
 * and second graphic, palette, within one style and format) repeats one of the recent shuffles is drawn again, a few
 * times at most (freshDraw). `recent` is the session's last keys; the result carries them on. All locked: no change.
 */
export function shuffleFresh(s: Spec, locks: Locks, recent: readonly string[], keyOf: (s: Spec) => string, seed: () => number = newSeed, reject?: (s: Spec) => boolean): { spec: Spec; recent: string[] } {
  if (FACETS.every((f) => locks[f])) return { spec: s, recent: [...recent] };
  // `reject` (review R31 S5, spec 8.10): a draw whose logo finds no room is drawn again, as a repeat is
  const { value, key } = freshDraw(() => shuffle(s, locks, seed), keyOf, recent, undefined, reject);
  return { spec: value, recent: pushRecent(recent, key) };
}

/**
 * Look tab: New layout, New graphic, New type; New colours (Advanced) and New palettes (Simple's Colour tab). One facet
 * only, whatever the locks. New layout under a mood draws the recipe again with its new seed (spec 3 v4).
 */
export function reroll(s: Spec, f: Facet, seed: () => number = newSeed): Spec {
  const d = dropFacet(s, f);
  const out = { ...d, seeds: { ...s.seeds, [f]: seed() }, pick: { ...d.pick, [PICK_OF[f]]: null } };
  // New layout under a mood holds the palette (review R39 S3): pinned before the style is drawn again
  return markDraws(s, f === 'layout' ? moodLayout(pinPalette(out)) : f === 'type' ? drawOwn(out) : f === 'colour' ? newColours(out) : out);
}

/**
 * A style change: picks name things of one style (an edited colour set is one style's palette), so they all go, and
 * so do the values set by hand of the four facets (spec 3: params are per style; review R10 M3). The finish
 * strengths and the marks allowed are settings outside the facets and stay, as the finish and marks do. Seeds stay.
 */
export function withStyle(s: Spec, style: Spec['style']): Spec {
  const params = Object.fromEntries(Object.entries(s.params).filter(([k]) => facetOfParam(k) === null));
  // a treatment picked by hand is the Graphic facet's, like the rest (R15)
  // choosing a style clears the mood (spec 10.2); the energy stays, read only with a mood
  return markDraws(s, { ...s, style, params, photo: s.photo && s.photo.treatment ? { ...s.photo, treatment: null } : s.photo, pick: { palette: null, colours: null, pairing: keepOwn(s.pick.pairing), motif: null, layout: null, dialect: null, elements: null, mood: null, energy: s.pick.energy } });
}

/**
 * A logo chosen from the phone (spec 8.10, R31): its id in, colour back to as uploaded, place Auto, the size kept (M for
 * the first). Null removes the field, so the design reads as one that never had a logo.
 */
export function withLogo(s: Spec, id: string | null): Spec {
  const { logo, ...rest } = s;
  return id ? { ...rest, logo: { id, colour: null, place: null, size: logo?.size ?? 'm' } } : rest;
}
/** The Logo page's settings (spec 8.10): colour, place and size; none belongs to a facet, so Shuffle keeps them. */
export function setLogo(s: Spec, p: Partial<Pick<LogoSpec, 'colour' | 'place' | 'size'>>): Spec {
  return s.logo ? { ...s, logo: { ...s.logo, ...p } } : s;
}

/**
 * A photo chosen from the phone (spec 8.9): its id in, its treatment, its focus and anything pinned about where it sat
 * gone; a Tiles design's further photos stay (R39). Null removes the first photo: the next of the list takes its place.
 */
export const withPhoto = (s: Spec, id: string | null): Spec => (id ? setPhotoAt(s, 0, id) : removePhotoAt(s, 0));

/** The design with its photos as a list (the first, then `more`), each kept as given. */
function withPhotos(s: Spec, list: PhotoEntry[], place: PhotoPlace | null): Spec {
  if (!list.length) return { ...s, photo: null };
  const [a, ...rest] = list.slice(0, PHOTO_MAX);
  return { ...s, photo: { id: a.id, treatment: a.treatment, place, ...(a.focus ? { focus: a.focus } : {}), ...(rest.length ? { more: rest } : {}) } };
}
/**
 * Photo k of the design set to a photo from the phone (spec 8.12, R39: one per photo module, in list order): an id in
 * place k with its own treatment and focus unset, or added at the end where k is past the list. Never a fifth.
 */
export function setPhotoAt(s: Spec, k: number, id: string): Spec {
  const list = photosOf(s);
  if (k >= list.length && list.length >= PHOTO_MAX) return s;
  const next = k < list.length ? list.map((p, i) => (i === k ? { id, treatment: null } : p)) : [...list, { id, treatment: null }];
  return withPhotos(s, next.filter((p, i) => next.findIndex((q) => q.id === p.id) === i), k === 0 ? null : s.photo?.place ?? null);
}
/** Photo k taken out of the design (R39): the photos after it move up a place; the first's pinned place goes with it. */
export function removePhotoAt(s: Spec, k: number): Spec {
  const list = photosOf(s);
  if (k >= list.length) return s;
  return withPhotos(s, list.filter((_, i) => i !== k), k === 0 ? null : s.photo?.place ?? null);
}
/** Photo k's own treatment (null: the graphic stream's) or focus (spec 8.12, 10.3, R39). */
export function setPhotoOf(s: Spec, k: number, p: { treatment?: string | null; focus?: { x: number; y: number } }): Spec {
  const list = photosOf(s);
  if (k >= list.length) return s;
  return withPhotos(s, list.map((e, i) => (i === k ? { ...e, ...p } : e)), s.photo?.place ?? null);
}

/**
 * The Photo tab of Tiles (spec 10.3, R39): one slot per photo module, and the Photo stepper of Modules in step with the
 * slots. A photo added past the slots the design has adds a photo module (where `pick.modules` is set; with it unset the
 * layout stream gives one photo module per photo), and a slot removed takes its module with it. `drawn`: the counts the
 * design draws (the Modules control's).
 */
export function addPhotoSlot(s: Spec, id: string, drawn: Modules | null): Spec {
  const n = photosOf(s).length;
  if (n >= PHOTO_MAX) return s;
  const out = setPhotoAt(s, n, id), m = s.pick.modules;
  const slots = m ? m.photo : drawn?.photo ?? n;
  if (!m || n < slots) return out;
  return { ...out, pick: { ...out.pick, modules: { ...m, photo: Math.min(MODULE_MAX.photo, m.photo + 1) } } };
}
export function removePhotoSlot(s: Spec, k: number): Spec {
  const out = removePhotoAt(s, k), m = s.pick.modules;
  return m && m.photo > 0 ? { ...out, pick: { ...out.pick, modules: { ...m, photo: m.photo - 1 } } } : out;
}
/** Every photo id the designs name (spec 8.9): what the phone keeps; Kept's prune deletes the rest (R39: every photo). */
export const usedPhotoIds = (specs: readonly Spec[]): Set<string> => new Set(specs.flatMap((x) => photoIdsOf(x)));
/** Every logo id the designs name (spec 8.10). */
export const usedLogoIds = (specs: readonly Spec[]): Set<string> => new Set(specs.map((x) => x.logo?.id).filter((x): x is string => !!x));

/**
 * New crop (spec 10.2 Photo): a new crop seed for the photo alone; its role stays, and a scale or offset set by hand
 * goes, since it would win over the new crop. Nothing else of the design moves.
 */
export function newCrop(s: Spec, seed: () => number = newSeed): Spec {
  if (!s.photo) return s;
  const role = s.photo.place?.role, held = s.photo.place?.held;
  return { ...s, photo: { ...s.photo, place: { ...(role ? { role } : {}), ...(role && held ? { held } : {}), crop: seed() } } };
}

/** Push the design before a change onto Back, keeping the newest BACK_STEPS. */
export function pushBack(back: Spec[], prev: Spec): Spec[] {
  const out = [...back, prev];
  return out.length > BACK_STEPS ? out.slice(out.length - BACK_STEPS) : out;
}

/** Back (spec 10.1): the design before the last change, and one step fewer; with no steps, nothing changes. */
export function stepBack<D extends { spec: Spec; back: Spec[] }>(d: D): D {
  return d.back.length ? { ...d, spec: d.back[d.back.length - 1], back: d.back.slice(0, -1) } : d;
}

/** Info as one field: "Where: Lisboa · When: 23 Nov 2026". A part without a colon has an empty label. */
export function infoText(v: InfoPair[]): string {
  return v.map((p) => (p.k ? `${p.k}: ${p.v}` : p.v)).join(' · ');
}
const partsOf = (t: string) => t.split(/[·|;]/).map((x) => x.trim()).filter(Boolean);
/** Data holds three pairs: a field takes no fourth. */
export const PAIRS_MAX = 3;
/** A text up to where its fourth pair begins, the mark before that included, so a letter that is not taken does not run into the third. */
export function threePairs(t: string): string {
  let n = 0;
  for (const m of t.matchAll(/[^·|;]+/g)) if (m[0].trim() && ++n > PAIRS_MAX) return t.slice(0, m.index + m[0].length - m[0].trimStart().length);
  return t;
}
export function parseInfo(t: string): InfoPair[] {
  return partsOf(t).slice(0, PAIRS_MAX).map((x) => {
    const i = x.indexOf(':');
    return i < 0 ? { k: '', v: x } : { k: x.slice(0, i).trim(), v: x.slice(i + 1).trim() };
  });
}

/** Everything saved on the phone (spec 10.1): the current design, Back steps, Kept, the locks and the mode switch. */
export interface Saved {
  spec: Spec;
  back: Spec[];
  kept: Spec[];
  locks: Locks;
  advanced: boolean;
  /** Kept designs that were deleted, by their id (`idOf`), and when: another tab that still holds one does not bring it back. */
  gone?: Gone;
}
export type Gone = Record<string, number>;
/** As many deletions as the state remembers: the newest. */
const GONE_MAX = 200;

export const serialize = ({ gone = {}, ...s }: Saved): string => JSON.stringify({ v: 1, ...s, ...(Object.keys(gone).length ? { gone } : {}) });

/** Read the saved state; anything missing or broken takes its default, and every spec is migrated. Never throws. */
export function restore(raw: string | null, fallback: () => Spec): Saved {
  let r: any = null;
  try { r = raw ? JSON.parse(raw) : null; } catch { r = null; }
  if (!r || typeof r !== 'object') return { spec: fallback(), back: [], kept: [], locks: { ...NO_LOCKS }, advanced: false };
  // Back is newest last (keep the end); Kept is newest first (keep the start)
  const list = (x: unknown, from: (a: unknown[]) => unknown[]) => (Array.isArray(x) ? from(x).map((s) => migrate(s)) : []);
  const locks = { ...NO_LOCKS }, gone = goneOf(r.gone);
  for (const f of FACETS) locks[f] = r.locks?.[f] === true;
  return {
    spec: r.spec ? migrate(r.spec) : fallback(),
    back: list(r.back, (a) => a.slice(-BACK_STEPS)),
    kept: list(r.kept, (a) => a.slice(0, KEPT_MAX)),
    locks,
    advanced: r.advanced === true,
    ...(Object.keys(gone).length ? { gone } : {}),
  };
}
const goneOf = (x: unknown): Gone => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([, t]) => typeof t === 'number')) as Gone : {});

// ---------------------------------------------------------------------------------------------------------------
// two tabs of the app (item 143): one storage. The design, the steps and the locks are those of the tab that wrote last;
// what was kept is of all tabs, and goes only when a person deletes it.

const ids = new WeakMap<Spec, string>();
const sorted = (x: unknown): unknown => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, sorted(v)])) : x);
/** The same design has the same id in each tab, also when the order of its fields is another one. */
export function idOf(s: Spec): string {
  let id = ids.get(s);
  if (id === undefined) {
    const t = JSON.stringify(sorted(migrate(JSON.parse(JSON.stringify(s)))));
    let a = 2166136261, b = 5381;
    for (let i = 0; i < t.length; i++) { a = Math.imul(a ^ t.charCodeAt(i), 16777619); b = (Math.imul(b, 33) + t.charCodeAt(i)) | 0; }
    ids.set(s, id = (a >>> 0).toString(36) + (b >>> 0).toString(36));
  }
  return id;
}
/** A deletion, written down; and one taken back, when the same design is kept again (0: not gone, and newer than the deletion). */
export const drop = (gone: Gone, s: Spec, now = Date.now()): Gone => newest({ ...gone, [idOf(s)]: now });
export const undrop = (gone: Gone, s: Spec, now = Date.now()): Gone => (gone[idOf(s)] > 0 ? { ...gone, [idOf(s)]: -now } : gone);
const newest = (g: Gone): Gone => Object.fromEntries(Object.entries(g).sort(([, a], [, b]) => Math.abs(b) - Math.abs(a)).slice(0, GONE_MAX));

export interface KeptState { kept: Spec[]; gone: Gone; }
/**
 * What this tab and the storage hold, joined: each design that is in one of them and was not deleted, those of the storage in
 * their order. `lacks`: the storage has not all of it yet.
 */
export function joinKept(mine: KeptState, theirs: { kept: Spec[]; gone?: Gone }): KeptState & { lacks: boolean } {
  const was = theirs.gone ?? {}, gone: Gone = { ...was };
  for (const [k, t] of Object.entries(mine.gone)) if (!(Math.abs(gone[k] ?? 0) >= Math.abs(t))) gone[k] = t;
  const there = new Set(theirs.kept.map(idOf)), left = (s: Spec) => !(gone[idOf(s)] > 0);
  // a design that only this tab has stands after the one that it stands after here, or first: one that the other tab cut off at the
  // end of a full list comes back to the end, and is cut off here too
  const all = theirs.kept.filter(left);
  let at = 0;
  for (const s of mine.kept.filter(left)) {
    if (there.has(idOf(s))) at = all.findIndex((x) => idOf(x) === idOf(s)) + 1;
    else all.splice(at++, 0, s);
  }
  const kept = all.slice(0, KEPT_MAX), lacking = kept.some((s) => !there.has(idOf(s)));
  return { kept, gone: newest(gone), lacks: lacking || theirs.kept.some((s) => !left(s)) || Object.keys(mine.gone).some((k) => mine.gone[k] !== was[k] && mine.gone[k] === gone[k]) };
}

/** Keep: the design goes first, unless it is already kept; the list stays within KEPT_MAX. */
export function addKept(kept: Spec[], s: Spec): Spec[] {
  const key = idOf(s);
  return kept.some((x) => idOf(x) === key) ? kept : [s, ...kept].slice(0, KEPT_MAX);
}

/**
 * A `?s=` link over the saved state: a design that parses as an object replaces the saved one, which goes onto
 * Back; a link that does not parse changes nothing.
 */
export function openLink(saved: Saved, q: string | null): Saved {
  if (!q) return saved;
  let raw: unknown = null;
  try { raw = JSON.parse(q); } catch { return saved; }
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return saved;
  const spec = migrate(raw);
  if (JSON.stringify(spec) === JSON.stringify(saved.spec)) return saved;
  return { ...saved, spec, back: pushBack(saved.back, saved.spec) };
}

// ---------------------------------------------------------------------------------------------------------------
// text layers (spec 8.6, 10.2, 10.3): add, remove, reorder, level, words, on/off. Pure; the Text tab calls them.

/** A new layer of a level at the end of the list, empty and on; none past MAX_LAYERS. */
export function addLayer(s: Spec, level: Level): Spec {
  if (s.text.length >= MAX_LAYERS) return s;
  return { ...s, text: [...s.text, { id: newLayerId(s.text), level, v: level === 'data' ? [] : '', on: true, pos: null }] };
}
export const removeLayer = (s: Spec, id: string): Spec => ({ ...s, text: s.text.filter((l) => l.id !== id) });
/** One step up (-1) or down (+1) the list; at an end, nothing. */
export function moveLayer(s: Spec, id: string, by: -1 | 1): Spec {
  const i = s.text.findIndex((l) => l.id === id), j = i + by;
  if (i < 0 || j < 0 || j >= s.text.length) return s;
  const text = s.text.slice();
  [text[i], text[j]] = [text[j], text[i]];
  return { ...s, text };
}
/** The words of a layer as its field shows them: data as "Label: value · ...". */
export const layerText = (l: TextLayer): string => (Array.isArray(l.v) ? infoText(l.v) : l.v);
/** A new level: the words carry over (to and from data through the field's form); a position, which names a slot's place, goes. */
/** `words`: what the layer said before Data cut it to three pairs, given back when the level goes on. */
export function setLevel(s: Spec, id: string, level: Level, words?: string): Spec {
  return { ...s, text: s.text.map((l) => {
    if (l.id !== id || l.level === level) return l;
    const said = words ?? layerText(l);
    return { ...l, level, v: level === 'data' ? parseInfo(said) : said, pos: null };
  }) };
}
export const setLayerText = (s: Spec, id: string, t: string): Spec => ({ ...s, text: s.text.map((l) => (l.id === id ? { ...l, v: l.level === 'data' ? parseInfo(t) : t } : l)) });
export const toggleLayer = (s: Spec, id: string): Spec => ({ ...s, text: s.text.map((l) => (l.id === id ? { ...l, on: !l.on } : l)) });
