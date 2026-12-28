/** The proof of spec 9.2 and 9.3 over many seeds. Run by the unit tests (stub measure) and the smoke run (real fonts). */
import { FORMAT_LIST, type Format } from './formats';
import { check, type Failure } from './invariants';
import { choosePairing, partCtx, solve, type Use } from './layout';
import { isJpKey, PAIRINGS, weightsOffered } from '../data/pairings';
import { allJp, badBreak, hasJp, phrasesOf, wordsOf, jpChars, verticalForm } from './japanese';
import type { Measure } from './measure';
import { mix, rng } from './rng';
import type { GraphicItem, Item, RectItem, Scene, SceneField, TextItem } from './scene';
import { coverOf } from './cover';
import { apply as onCanvas, bounds, contains, overlaps, rectQuad, union, type Quad, type Rect } from './geom';
import { contrast, parseHex } from './colour';
import { FORMATS, STORY_TEXT_BOTTOM, STORY_TEXT_TOP } from './formats';
import { gridRect, TILE_COLS, TILE_ROWS } from './parts/shared/tiles';
import { accentsIn, DS_GRAPHICS, greyOf, isGrey, mirrored, shareBar } from './parts/shared/destijl';
import { AD_FRAMES, AD_GRAPHICS } from './parts/shared/artdeco';
import { isOnAxis, isPair, TRACK } from './parts/shared/centred';
import { runInk } from './items';
import { CV_GRAPHICS, CV_ANGLE_VALUES, CV_SLANTED, CLASH, splitsOf } from './parts/shared/constructivist';
import { PK_GRAPHICS, PK_LETTERS, PK_LEVEL } from './parts/shared/punk';
import { SECOND_NOW } from './parts/shared/second';
import { DRAW_NOW } from './draws';
import { photoIdsOf, photoOf } from './photo';
import { STYLES } from './styles';
import { labelsOf, markOverlaps } from './marks';
import { DEFAULT_SLOTS, defaultSpec, extrasOf, hasContent, layersOf, LEVELS, slotsOf, SLOTS, type InfoPair, type Level, type TextLayer, STYLE_IDS, type Mode, type Spec, type StyleId } from './spec';
import { advancedOf, allControls, valuesOf } from './advanced';
import { apply, designColours, setColour } from './controls';
import { choosePalette } from './layout';
import { EDIT_GREY } from '../data/palettes/system';
import { libraryPalette, pickerList, type Shelf } from '../data/palettes/library';
import { servesTiles } from '../data/palettes/fields';
import { idServesTiles, moodLayout, pinPalette } from './mood';
import { ENERGIES, MOODS, type Energy, type Mood } from './spec';

export { coverOf };

export const TITLES = { one: 'Signal', three: 'Signal and noise', eight: 'Eight plain words make a long poster title' };

/** Text variants: short, typical and long titles with every slot on, then each slot alone. */
export function textVariants(): { name: string; text: Spec['text'] }[] {
  const out: { name: string; text: Spec['text'] }[] = [];
  for (const [name, v] of Object.entries(TITLES)) {
    const t = structuredClone(DEFAULT_SLOTS);
    t.title.v = v;
    out.push({ name: 'all-' + name, text: layersOf(t) });
  }
  for (const s of SLOTS) {
    const t = structuredClone(DEFAULT_SLOTS);
    for (const o of SLOTS) t[o].on = o === s;
    out.push({ name: s + '-alone', text: layersOf(t) });
  }
  return out;
}

export function seedSet(i: number): Spec['seeds'] {
  return { layout: mix(0x5eed, i * 4 + 1), colour: mix(0x5eed, i * 4 + 2), graphic: mix(0x5eed, i * 4 + 3), type: mix(0x5eed, i * 4 + 4) };
}

/**
 * picks: 'none' runs unpicked specs only; 'each' runs, instead, one spec set per value of pick.layout and
 * pick.motif the style lists. variants: 'all' runs every text variant on every seed set (spec 9.2);
 * 'cycle' gives seed set i the variant i mod 9 (cheaper, for the independence run and picked specs).
 */
export interface Opts {
  styles?: StyleId[]; formats?: Format[]; modes?: Mode[]; n?: number; start?: number;
  picks?: 'none' | 'each'; variants?: 'all' | 'cycle';
  /** Run one spec set per palette of the style, with pick.palette set (every palette in every mode). */
  palettes?: boolean;
  /** Run one spec set per pairing of the style, with pick.pairing set; or only the listed pairing ids. */
  pairings?: boolean | string[];
  /** Advanced values set on every spec (spec.params), and picks set on every spec. */
  params?: Spec['params'];
  /** The designs as one kept from before a style's second draw has them (spec 8.4, 8.14): no mark. */
  first?: boolean;
  pick?: Partial<Spec['pick']>;
  /** The marks level and finish set on every spec (spec 7; absent: off and clean). */
  marks?: Spec['marks'];
  finish?: Spec['finish'];
  /** The photo set on every spec (spec 8.9, 9.4): a registered photo's id, and where it is pinned. */
  photo?: Spec['photo'];
  /** Text layer list i (`layerMix`) on seed set i in place of the text variants (spec 8.6, review R17 S6). */
  layers?: boolean;
  /** The logo set on every spec (spec 8.10, R31): a registered logo's id, colour, place and size. */
  logo?: Spec['logo'];
}
/** What layout may use for a spec: the app's font check (spec 6). Absent: every pairing is drawn as asked. */
export type Resolve = (spec: Spec) => Use;
/** fallbackSpecs: the first 20 specs that fell back, so an unexpected fallback can be printed. */
export interface Report { count: number; fallbacks: number; fallbackSpecs: Spec[]; failures: { spec: Spec; failures: Failure[] }[]; pairings: string[]; fonts: string[]; faces: string[];
  /** With a logo (R31): designs that drew it, drew it smaller than asked or away from its pinned place, drew it on a plate, and could not draw it. */
  logos?: { drawn: number; moved: number; plated: number; none: number; noneSpecs: Spec[] };
}

type Pick = Partial<Spec['pick']>;
/** One pick per value of pick.layout and pick.motif the style lists. */
export function picksOf(style: StyleId): Pick[] {
  const st = STYLES[style];
  return [...st.layouts.map((layout) => ({ layout })), ...st.motifs.map((motif) => ({ motif })), ...(st.parts.layout.dialects ?? []).map((dialect) => ({ dialect }))];
}

/** Picks that make a style draw one of its library graphics: its motif if it is one, and whatever its parts ask (a dialect). */
export function pickForGraphic(style: StyleId, name: string): Pick {
  const st = STYLES[style];
  return { motif: st.motifs.includes(name) ? name : null, ...st.parts.ground.pickFor?.(name), ...st.parts.graphics.pickFor?.(name) };
}

function palettePicks(style: StyleId, o: Opts, picks: Pick[]): Pick[] {
  if (!o.palettes) return picks;
  return STYLES[style].parts.palette.list.flatMap((p) => picks.map((pk) => ({ ...pk, palette: p.id })));
}

function pairingPicks(style: StyleId, o: Opts, picks: Pick[]): Pick[] {
  if (!o.pairings) return picks;
  const ids = PAIRINGS[style].map((p) => p.id).filter((id) => o.pairings === true || (o.pairings as string[]).includes(id));
  return ids.flatMap((pairing) => picks.map((pk) => ({ ...pk, pairing })));
}

/** The params of a design that is made now (`DRAW`, src/engine/draws.ts); De Stijl's and Vaporwave's say too that they are drawn the second way (spec 8.14, 8.4). `first`: as a kept design. */
export const drawsNow = (style: StyleId, first = false): Spec['params'] => (first ? {} : { ...DRAW_NOW, ...SECOND_NOW[style] });

export function* specs(o: Opts = {}): Generator<Spec> {
  const variants = textVariants();
  const start = o.start ?? 0, n = o.n ?? 200;
  for (const style of o.styles ?? STYLE_IDS)
    for (const pk of pairingPicks(style, o, palettePicks(style, o, o.picks === 'each' ? picksOf(style) : [{} as Pick])))
      for (const format of o.formats ?? FORMAT_LIST)
        for (const mode of o.modes ?? (['light', 'dark'] as Mode[]))
          for (let i = start; i < start + n; i++)
            for (const v of o.variants === 'cycle' ? [variants[i % variants.length]] : variants) {
              const s = defaultSpec(seedSet(i));
              s.style = style; s.format = format; s.mode = mode; s.text = o.layers ? layerMix(i) : structuredClone(v.text);
              s.pick = { ...s.pick, ...o.pick, ...pk };
              s.params = { ...drawsNow(style, o.first), ...o.params };
              if (o.marks) s.marks = o.marks;
              if (o.finish) s.finish = o.finish;
              if (o.photo) s.photo = structuredClone(o.photo);
              if (o.logo) s.logo = structuredClone(o.logo);
              yield s;
            }
}

/** 9.2 rules 1 to 5 on the final Scene of every spec. */
export function runInvariants(m: Measure, o: Opts = {}, resolve?: Resolve): Report {
  const r: Report = { count: 0, fallbacks: 0, fallbackSpecs: [], failures: [], pairings: [], fonts: [], faces: [] };
  const pairings = new Set<string>(), fonts = new Set<string>(), faces = new Set<string>();
  for (const spec of specs(o)) {
    r.count++;
    const { scene } = solve(spec, m, resolve?.(spec));
    pairings.add(scene.pairing);
    scene.fonts.forEach((f) => fonts.add(f));
    scene.faces.forEach((f) => faces.add(f));
    if (scene.layout === 'fallback' && r.fallbacks++ < 20) r.fallbackSpecs.push(spec);
    const f = check(scene);
    if (spec.logo) {
      r.logos ??= { drawn: 0, moved: 0, plated: 0, none: 0, noneSpecs: [] };
      const L = scene.logo;
      if (L?.drawn) { r.logos.drawn++; if (L.note) r.logos.moved++; if (L.plate) r.logos.plated++; }
      else if (r.logos.none++ < 10) r.logos.noneSpecs.push(spec);
    }
    // the marks layer (spec 7.2): no mark on a text item it does not hold; labels say only what the spec holds
    if (spec.marks !== 'off') {
      for (const m of markOverlaps(scene)) f.push({ rule: 3, part: 'mark', msg: m });
      for (const l of labelsOf(scene, spec)) if (!l.ok) f.push({ rule: 0, part: 'mark', msg: `label "${l.label}" from ${l.src}` });
    }
    if (f.length && r.failures.length < 50) r.failures.push({ spec, failures: f });
  }
  r.pairings = [...pairings].sort();
  r.fonts = [...fonts].sort();
  r.faces = [...faces].sort();
  return r;
}

/**
 * R29 (spec 5.1, 10.3 Any style): n designs of a style, each with a palette of one shelf picked as the Any style switch
 * picks it (the shelf's palettes spread evenly over the n), formats, modes and text variants in turn, marks on every
 * third (a micro label may name the palette); 9.2 rules 1 to 5 and the marks' rules on each.
 */
export function runLibrary(m: Measure, o: { style: StyleId; shelf: Shelf; n?: number; start?: number }, resolve?: Resolve): Report & { palettes: number } {
  const list = pickerList(o.style, true, o.shelf), n = o.n ?? 100, start = o.start ?? 0, variants = textVariants(), used = new Set<string>();
  const r: Report & { palettes: number } = { count: 0, fallbacks: 0, fallbackSpecs: [], failures: [], pairings: [], fonts: [], faces: [], palettes: 0 };
  for (let i = start; i < start + n && list.length; i++) {
    const s = defaultSpec(seedSet(i));
    s.params = drawsNow(o.style);
    s.style = o.style; s.format = FORMAT_LIST[i % 4]; s.mode = Math.floor(i / 4) % 2 ? 'dark' : 'light';
    s.text = structuredClone(variants[i % variants.length].text);
    s.marks = i % 3 === 0 ? 'full' : 'off';
    s.pick = { ...s.pick, palette: list[Math.floor(((i - start) * list.length) / n) % list.length].id };
    used.add(s.pick.palette!);
    // Tiles: every third design at the most modules nine allows, where a tiling needs the most fields (review R38 E1)
    if (o.style === 'tiles' && i % 3 === 1) s.pick.modules = { graphic: 4, photo: 0, colour: 3 };
    const { scene } = solve(s, m, resolve?.(s));
    r.count++;
    if (scene.layout === 'fallback' && r.fallbacks++ < 20) r.fallbackSpecs.push(s);
    const f = check(scene);
    if (s.marks !== 'off') {
      for (const x of markOverlaps(scene)) f.push({ rule: 3, part: 'mark', msg: x });
      for (const l of labelsOf(scene, s)) if (!l.ok) f.push({ rule: 0, part: 'mark', msg: `label "${l.label}" from ${l.src}` });
    }
    if (scene.palette !== s.pick.palette) f.push({ rule: 0, part: 'palette', msg: `drew ${scene.palette}, picked ${s.pick.palette}` });
    // Tiles (review R38 E1): every tile rule too, the fields of a library palette among them
    if (o.style === 'tiles') for (const x of tileFailures(s, scene)) f.push({ rule: 0, part: 'tile', msg: x });
    if (f.length && r.failures.length < 50) r.failures.push({ spec: s, failures: f });
  }
  r.palettes = used.size;
  return r;
}

const round = (q: number[][]) => q.map((p) => p.map((v) => Math.round(v * 100) / 100));
// a mark's params hold its micro label, which may name the palette: a mark is compared by where it is (spec 7.2)
/**
 * What a facet may change on the photo item that is not where it is (review R12 E1). The colour seed and the mode: the
 * treatment values that come from the palette (spec 8.9: duotone's two roles, halftone's light-on-dark in a dark design,
 * posterise's colour count, a treatment a small palette cannot draw), its colours. The type seed: the share of its box
 * that shows, a reading of the text over it (the text moves with the type seed).
 */
const PHOTO_FREE = { colour: ['treat', 'duo', 'inv', 'levels'], type: ['share'] } as const;
const paramsOf = (i: Item & { kind: 'graphic' }, free?: keyof typeof PHOTO_FREE) =>
  free && i.name === 'photo' ? Object.fromEntries(Object.entries(i.params).filter(([k]) => !(PHOTO_FREE[free] as readonly string[]).includes(k))) : i.params;
const boxes = (sc: Scene, keep: (i: Item) => boolean, free?: keyof typeof PHOTO_FREE) =>
  JSON.stringify(sc.items.filter(keep).map((i) => [i.kind, i.kind === 'graphic' ? (i.layer === 'mark' ? [i.name, i.box] : [i.name, i.box, i.seed, i.skip, paramsOf(i, free), i.xf]) : i.kind === 'text' ? [i.slot, i.part] : 0, round(i.quad)]));
/** Marks sit where the text leaves room (spec 7.2): a new type seed may move them, as it moves the text. */
const notMark = (i: Item) => !(i.kind === 'graphic' && i.layer === 'mark');

/**
 * 9.3: the colour seed moves no box; the type seed moves no graphic; the graphic seed moves no text box.
 * Also: switching the mode moves no box (a candidate passes for both forms of every palette).
 */
export function runIndependence(m: Measure, o: Opts = {}, resolve?: Resolve): { count: number; typeMoved: number; failures: { spec: Spec; facet: string }[] } {
  const out = { count: 0, typeMoved: 0, failures: [] as { spec: Spec; facet: string }[] };
  const go = (s: Spec) => solve(s, m, resolve?.(s)).scene;
  for (const spec of specs(o)) {
    out.count++;
    const base = go(spec);
    const vary = (facet: 'colour' | 'type' | 'graphic') => {
      const s = structuredClone(spec);
      s.seeds[facet] = mix(s.seeds[facet], 77);
      return go(s);
    };
    const c = vary('colour');
    if (boxes(base, () => true, 'colour') !== boxes(c, () => true, 'colour')) out.failures.push({ spec, facet: 'colour moved a box' });
    const t = vary('type');
    const gr = (i: Item) => i.kind === 'graphic' && notMark(i), isG = (i: Item, n: string) => i.kind === 'graphic' && i.name === n;
    const noPhoto = (i: Item) => gr(i) && !isG(i, 'photo'), other = (i: Item) => noPhoto(i) && !isG(i, 'logo');
    // review bundle 6 M2: a move of the photo alone is named apart from a move of any other graphic, so the carried
    // type-seed move of the photo (Carried R12 from R12) can be bounded without hiding a move of anything else; the
    // logo's (review R31 E1, spec 8.10) is named the same way
    if (boxes(base, gr, 'type') !== boxes(t, gr, 'type')) {
      out.failures.push({ spec, facet: boxes(base, other, 'type') !== boxes(t, other, 'type') ? 'type moved a graphic' : boxes(base, noPhoto, 'type') !== boxes(t, noPhoto, 'type') ? 'type moved the logo' : 'type moved the photo' });
    }
    // the check means something only where the type seed changed the pairing and so the text
    if (t.pairing !== base.pairing && boxes(base, (i) => i.kind === 'text') !== boxes(t, (i) => i.kind === 'text')) out.typeMoved++;
    const g = vary('graphic');
    if (boxes(base, (i) => i.kind === 'text') !== boxes(g, (i) => i.kind === 'text')) out.failures.push({ spec, facet: 'graphic moved a text box' });
    const md = structuredClone(spec);
    md.mode = spec.mode === 'light' ? 'dark' : 'light';
    if (boxes(base, () => true, 'colour') !== boxes(go(md), () => true, 'colour')) out.failures.push({ spec, facet: 'mode moved a box' });
  }
  return out;
}

/** One shuffle as the variety tests of spec 8.0 see it. */
export interface VarietyRow { frame: string; transform: string; /** Constructivist (spec 8.15): the angle, where the page shows it, in the place of the transform. */ slant?: string; graphics: string[]; palette: string; pairing: string;
  /** Tiles (spec 8.12): its tile rectangles and the module in each, as `tilesSig` writes them. */
  tiles?: string;
  /** Vaporwave's second draw (spec 8.4): the way its scene looks and what is in it, as `sceneSig` writes them. */
  scene?: string; }
/** Tiles' part of the variety key (spec 8.12): the set of tile rectangles and the module in each. */
export const tilesSig = (tiles: readonly { r: { x: number; y: number; w: number; h: number }; kind: string }[]): string =>
  tiles.map((t) => `${Math.round(t.r.x)},${Math.round(t.r.y)},${Math.round(t.r.w)},${Math.round(t.r.h)}:${t.kind}`).sort().join(';');
/** De Stijl's (spec 8.14): the set of bars and the kind of every field, with what it holds. */
export const fieldsSig = (sc: { fields?: Scene['fields']; items: Item[] }): string =>
  [...sc.items.filter((i): i is RectItem => i.kind === 'rect' && i.part === 'bar').map((b) => `${Math.round(b.r.x)},${Math.round(b.r.y)},${Math.round(b.r.w)},${Math.round(b.r.h)}`), ...sc.fields!.map((f) => `${Math.round(f.r.x)},${Math.round(f.r.y)}:${f.kind}:${f.hold}`)].sort().join(';');
/**
 * Vaporwave's second draw (spec 8.4, "Its own spread"): the way the scene looks (its first body: right or left; no layout of
 * this draw turns, so it stands in the place of the transform) and every graphic in it. The stars and the glow of the horizon
 * tell no two pages apart: they are left out.
 */
export const sceneSig = (sc: { items: Item[] }): string => {
  const g = sc.items.filter((i): i is GraphicItem => i.kind === 'graphic' && i.layer !== 'mark' && i.name !== 'stars' && i.name !== 'horizon'), hero = g.filter((i) => i.lead).pop();
  return [hero?.params.flip ? 'right' : 'left', ...[...new Set(g.map((i) => i.name))].sort()].join(',');
};
/** What the spread of that draw compares: layout, `sceneSig`, palette. Shuffle's guard keeps to `varietyKey`, which is stricter there. */
export const sceneKey = (r: VarietyRow): string => [r.frame, r.scene ?? '-', r.palette].join('|');
export interface VarietyLists { layouts: string[]; graphics: string[]; palettes: string[]; pairings: string[]; }
export interface Variety {
  count: number;
  /** Of the first 60, how many repeat an earlier one in layout, transform, first graphic, second graphic and palette. */
  repeats60: number;
  /** What never appeared in the shuffles (spec: every layout, graphic, palette and pairing in 300). */
  missing: VarietyLists;
  /** Each layout's share of the shuffles (review R27 S6: a dialect's layouts are printed, no one above 45%). */
  shares: Record<string, number>;
  /** The most frequent layout and its share (spec: at most 25%). */
  top: { layout: string; share: number };
  pass: { sixty: boolean; coverage: boolean; share: boolean };
}

/** What the 60-shuffle test of spec 8.0 compares: layout, transform, first graphic, second graphic, palette. */
export const varietyKey = (r: { frame: string; transform: string; slant?: string; graphics: string[]; palette: string; tiles?: string | readonly { r: { x: number; y: number; w: number; h: number }; kind: string }[] }): string =>
  // Tiles (spec 8.12) in place of 8.0's: the set of tile rectangles, the module in each, and the palette
  r.tiles ? [r.frame, typeof r.tiles === 'string' ? r.tiles : tilesSig(r.tiles), r.palette].join('|') : [r.frame, r.slant ?? r.transform, r.graphics[0] ?? '-', r.graphics[1] ?? '-', r.palette].join('|');

/** How many shuffles the 60-shuffle test spans, and how many times Shuffle redraws a design that repeats one of them. */
export const VARIETY_WINDOW = 60, VARIETY_TRIES = 8;

/**
 * Spec 8.0's 60-shuffle rule held by Shuffle itself (review R9 S1): drawn independently, the five facets of the key
 * repeat about once or twice in any 60 shuffles for every style, so a clean first window was a lucky seed. Draw, and
 * while the key is among the last VARIETY_WINDOW - 1 keys, draw again, at most VARIETY_TRIES times; the last draw
 * stands. The app's Shuffle and the variety runs go through this.
 */
export function freshDraw<T>(draw: () => T, keyOf: (t: T) => string, recent: readonly string[], tries = VARIETY_TRIES, reject?: (t: T) => boolean): { value: T; key: string } {
  // `reject`: a draw drawn again like a repeat (review R31 S5: a design whose logo finds no room)
  let value = draw(), key = keyOf(value);
  for (let i = 0; i < tries && (recent.includes(key) || !!reject?.(value)); i++) { value = draw(); key = keyOf(value); }
  return { value, key };
}
/** The recent keys after one more shuffle: the newest VARIETY_WINDOW - 1. */
export const pushRecent = (recent: readonly string[], key: string): string[] => [...recent, key].slice(-(VARIETY_WINDOW - 1));

/** The three variety tests of spec 8.0 over a list of shuffles, in order. Pure, so the test of the tests can feed it rows. */
export function varietyOf(rows: VarietyRow[], lists: VarietyLists, keyOf: (r: VarietyRow) => string = varietyKey): Variety {
  const seen = new Set<string>();
  let repeats60 = 0;
  for (const r of rows.slice(0, 60)) {
    const key = keyOf(r);
    if (seen.has(key)) repeats60++;
    seen.add(key);
  }
  const has = (f: (r: VarietyRow) => string[]) => new Set(rows.flatMap(f));
  const lay = has((r) => [r.frame]), gr = has((r) => r.graphics), pal = has((r) => [r.palette]), pair = has((r) => [r.pairing]);
  const missing = {
    layouts: lists.layouts.filter((x) => !lay.has(x)), graphics: lists.graphics.filter((x) => !gr.has(x)),
    palettes: lists.palettes.filter((x) => !pal.has(x)), pairings: lists.pairings.filter((x) => !pair.has(x)),
  };
  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.frame, (counts.get(r.frame) ?? 0) + 1);
  const [layout, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  const share = rows.length ? n / rows.length : 0;
  const coverage = Object.values(missing).every((l) => l.length === 0);
  const shares = Object.fromEntries([...counts.entries()].sort((a, b) => b[1] - a[1]).map(([l, k]) => [l, rows.length ? k / rows.length : 0]));
  return { count: rows.length, repeats60, missing, shares, top: { layout, share }, pass: { sixty: repeats60 === 0, coverage, share: share <= 0.25 } };
}

/** Seeds of the i-th draw of a variety run from a base: every facet new, as Shuffle with nothing locked. */
export const shuffleSeeds = (i: number, base = 0x5a17): Spec['seeds'] => ({ layout: mix(base, i * 4 + 1), colour: mix(base, i * 4 + 2), graphic: mix(base, i * 4 + 3), type: mix(base, i * 4 + 4) });
/** The base of a variety run: its own per format (review R9 S1: one base made the three format runs one run). */
export const varietyBase = (format: Format, run = 0): number => mix(0x5a17 + run * 7919, FORMAT_LIST.indexOf(format) + 1);

/**
 * The variety tests of spec 8.0 for one style in one format: n shuffles (300) of the default text in light mode, each
 * drawn through Shuffle's guard (freshDraw) as the app draws them; `raw` leaves the guard out, to measure the
 * style's own spread. The pairing counted is the one the shuffle chose (the type seed), not the one drawn when its
 * fonts are not loaded.
 */
export function runVariety(m: Measure, style: StyleId, format: Format, n = 300, resolve?: Resolve, pick: Pick = {}, o: { base?: number; raw?: boolean; first?: boolean; keyOf?: (r: VarietyRow) => string } = {}): Variety {
  const rows: VarietyRow[] = [], base = o.base ?? varietyBase(format);
  let recent: string[] = [], c = 0;
  const draw = (): VarietyRow => {
    const s = defaultSpec(shuffleSeeds(c++, base));
    s.params = drawsNow(style, o.first);
    s.style = style; s.format = format; s.pick = { ...s.pick, ...pick };
    const sc = solve(s, m, resolve?.(s)).scene;
    return { frame: sc.frame, transform: sc.transform, ...(sc.slant ? { slant: sc.slant } : {}), graphics: sc.graphics, palette: sc.palette, pairing: choosePairing(s).id, ...(sc.tiles ? { tiles: tilesSig(sc.tiles) } : sc.fields ? { tiles: fieldsSig(sc) } : {}), ...(o.keyOf === sceneKey ? { scene: sceneSig(sc) } : {}) };
  };
  for (let i = 0; i < n; i++) {
    const { value, key } = o.raw ? (() => { const v = draw(); return { value: v, key: varietyKey(v) }; })() : freshDraw(draw, varietyKey, recent);
    rows.push(value);
    recent = pushRecent(recent, key);
  }
  const st = STYLES[style], d = pick.dialect ?? null;
  // with a dialect picked, the lists are that dialect's own (spec 8.2: each dialect alone meets the tests)
  // a layout offered only in Advanced (Brutalist `cropped`, spec 8.3) is never rolled, so it is not counted
  const layouts = ((d && st.parts.layout.layoutsOf?.[d]) || st.layouts).filter((l) => !st.parts.layout.advanced?.includes(l)), vocab = (d && st.parts.graphics.vocabOf?.[d]) || st.parts.graphics.vocab;
  return varietyOf(rows, { layouts, graphics: vocab, palettes: st.parts.palette.list.map((p) => p.id), pairings: PAIRINGS[style].map((p) => p.id) }, o.keyOf);
}

/** Repeats in each of `windows` runs of 60 shuffles, each from its own base (review R9 S1: not one lucky window). */
export function varietyWindows(m: Measure, style: StyleId, format: Format, windows = 20, raw = false, o: { first?: boolean; keyOf?: (r: VarietyRow) => string } = {}): number[] {
  return Array.from({ length: windows }, (_, w) => runVariety(m, style, format, VARIETY_WINDOW, undefined, {}, { ...o, base: varietyBase(format, w + 1), raw }).repeats60);
}


/**
 * The tuning pass (row R5): flags a design that is legal but likely clumsy, by rules a reviewer named. It cannot
 * judge looks (spec 9.5); it only finds the candidates for a person to look at. Rules, on the Scene:
 * - `tiny title`: the title is under 6% of the canvas width tall (px) where it has three words or fewer;
 * - `empty`: more than 55% of the canvas (in 9:16, of the band between the story zones) is bare (60% in type only,
 *   which is ground and type by definition). Covered is what text (plus one grid cell round it) or a graphic sits
 *   on; a graphic covers its box only as far as its ink reaches (`coverOf`); a field or panel of colour is bare
 *   where nothing sits on it (review R5 S2: counting fields as cover hid sparse centred-low and split designs);
 * - `small graphic`: the first graphic covers less than 10% of the canvas, weighted the same way;
 * - `fallback`: no candidate passed.
 */
export function clumsyOf(sc: Scene, spec: Spec): string[] {
  if (sc.tiles) return tilesClumsy(sc, spec);
  if (sc.fields) return fieldsClumsy(sc, spec);
  const out: string[] = [];
  const W = sc.w, H = sc.h;
  const title = sc.items.find((i) => i.kind === 'text' && i.slot === 'title');
  if (title && title.kind === 'text' && slotsOf(spec.text).title.v.trim().split(/\s+/).length <= 3 && title.px < W * 0.06) out.push(`tiny title ${Math.round(title.px)} px`);
  const nx = 24, ny = Math.round((24 * H) / W), cover = new Float32Array(nx * ny);
  const inQuad = (q: number[][], x: number, y: number) => {
    let inside = false;
    for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
      const [xi, yi] = q[i], [xj, yj] = q[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  // a ground pattern or a surface pass is the ground, not cover (R6: Postmodern's pattern covers the whole canvas)
  const marks = sc.items.filter((i) => i.kind === 'text' || (i.kind === 'graphic' && i.layer !== 'ground' && i.layer !== 'mark'));
  // in 9:16 the story zones are the app's, not the design's: only the band between them counts
  const y0 = sc.format === '9:16' ? 260 : 0, y1 = sc.format === '9:16' ? 1600 : H;
  const rows = (j: number) => { const y = ((j + 0.5) * H) / ny; return y >= y0 && y <= y1; };
  let firstArea = -1;
  // a style drawn as many small pieces (Postmodern's shapes and found graphics, R6) has no first graphic that
  // carries it: there the graphics are weighed together
  const pieces = sc.style === 'pomo', gcover = new Float32Array(nx * ny);
  const gs = sc.items.filter((i) => i.kind === 'graphic' && i.layer !== 'ground' && i.layer !== 'mark');
  const firstG = gs.find((g) => g.kind === 'graphic' && g.lead) ?? gs[0];
  for (const it of marks) {
    const k = it.kind === 'graphic' ? coverOf(it) : 1;
    let n = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = ((i + 0.5) * W) / nx, y = ((j + 0.5) * H) / ny;
      // text marks count with a margin of one cell: a line of type owns the space around it
      const hit = it.kind === 'text' ? [-1, 0, 1].some((d) => inQuad(it.quad, x, y + (d * H) / ny)) : inQuad(it.quad, x, y);
      if (hit) { cover[j * nx + i] = Math.max(cover[j * nx + i], k); n++; if (it.kind === 'graphic') gcover[j * nx + i] = Math.max(gcover[j * nx + i], k); }
    }
    if (it === firstG) firstArea = (n * k) / (nx * ny);
  }
  let cells = 0, covered = 0;
  for (let j = 0; j < ny; j++) if (rows(j)) for (let i = 0; i < nx; i++) { cells++; covered += cover[j * nx + i]; }
  const empty = 1 - covered / cells;
  if (empty > (sc.frame === 'type-only' ? 0.6 : 0.55)) out.push(`empty ${Math.round(empty * 100)}%`);
  if (pieces && firstG) firstArea = gcover.reduce((a, v) => a + v, 0) / (nx * ny);
  if (firstArea >= 0 && firstArea < 0.1) out.push(`small graphic ${Math.round(firstArea * 100)}%`);
  if (sc.layout === 'fallback') out.push('fallback');
  return out;
}

/**
 * Tiles' tuning rules (R38; spec 8.12 reads every tile as one thing on a flat field, so 8.0's `empty` and `small
 * graphic` do not apply): `tiny title` as above; `cramped` where a text module is set at the least size of 24 px at 1080
 * (its words barely fit its tile); `flat` where colour and paper tiles with nothing on them are over half the tiles;
 * `fallback`. Candidates for a person to look at, not verdicts.
 */
function tilesClumsy(sc: Scene, spec: Spec): string[] {
  const out: string[] = [], W = sc.w, tiles = sc.tiles!;
  const lead = tiles.find((t) => t.lead), title = lead && sc.items.find((i): i is TextItem => i.kind === 'text' && i.lid === lead.lid);
  if (title && slotsOf(spec.text).title.v.trim().split(/\s+/).length <= 3 && title.px < W * 0.06) out.push(`tiny title ${Math.round(title.px)} px`);
  const small = new Set(sc.items.filter((i): i is TextItem => i.kind === 'text' && i.px <= 24 * (W / 1080) + 0.5 && i.lid !== undefined).map((i) => i.lid));
  if (small.size) out.push(`cramped ${small.size}`);
  const bare = tiles.filter((t) => t.kind === 'colour').length;
  if (bare > tiles.length / 2) out.push(`flat ${bare} of ${tiles.length}`);
  if (sc.layout === 'fallback') out.push('fallback');
  return out;
}

/**
 * De Stijl's tuning rules (R34; most of its page is white on purpose, spec 8.14, so 8.0's `empty` does not apply): `tiny
 * title` as above; `cramped` where a text is at the least size of 22 px at 1080; `void` where an empty ground field is over
 * a third of the page; `fallback`. Candidates for a person to look at, not verdicts.
 */
function fieldsClumsy(sc: Scene, spec: Spec): string[] {
  const out: string[] = [], W = sc.w, at = sc.fields!.find((f) => f.lead)?.lids[0], title = sc.items.find((i): i is TextItem => i.kind === 'text' && i.lid === at);
  if (title && slotsOf(spec.text).title.v.trim().split(/\s+/).length <= 3 && title.px < W * 0.06) out.push(`tiny title ${Math.round(title.px)} px`);
  const small = new Set(sc.items.filter((i): i is TextItem => i.kind === 'text' && i.px <= 22 * (W / 1080) + 0.5 && i.lid !== undefined).map((i) => i.lid));
  if (small.size) out.push(`cramped ${small.size}`);
  const bare = Math.max(0, ...sc.fields!.filter((f) => f.hold === 'none' && f.kind === 'ground').map((f) => f.r.w * f.r.h)) / (sc.w * sc.h);
  if (bare > 1 / 3) out.push(`void ${Math.round(bare * 100)}%`);
  if (sc.layout === 'fallback') out.push('fallback');
  return out;
}

export interface Clumsy { spec: Spec; frame: string; transform: string; graphics: string[]; palette: string; why: string[]; }
/** The tuning run: n shuffles of a style in each format (light and dark alternating), and the ones clumsyOf flags. */
export function runTune(m: Measure, style: StyleId, n = 300, resolve?: Resolve): { count: number; flagged: Clumsy[]; byRule: Record<string, number>; byGraphic: Record<string, { designs: number; flagged: number }>; byFrame: Record<string, { designs: number; flagged: number }>;
  /** Tiles (R38): the modules of each kind drawn over the run, the tiles per design (least, most), and text set at 24 px. */
  tiles?: { modules: Record<string, number>; perDesign: [number, number]; atMin: number; flagged: number };
  /** Bauhaus (R33): designs per dialect, bars over the run, turned items (the title in `column` apart), the least bare ground of a Neue design. */
  bauhaus?: { dialects: Record<string, number>; bars: number; turned: number; turnedTitles: number; neueBare: number } } {
  const flagged: Clumsy[] = [], byRule: Record<string, number> = {};
  // every graphic drawn (first, cut in or second) and every layout: in how many designs, and how many of them flagged
  // (Carried Retouch from R23: the topography graphics counted in the tuning pass)
  const byGraphic: Record<string, { designs: number; flagged: number }> = {}, byFrame: Record<string, { designs: number; flagged: number }> = {};
  const count = (o: Record<string, { designs: number; flagged: number }>, k: string, f: boolean) => { const x = (o[k] ??= { designs: 0, flagged: 0 }); x.designs++; if (f) x.flagged++; };
  let tl: { modules: Record<string, number>; perDesign: [number, number]; atMin: number; flagged: number } | undefined;
  let fr: { by: Record<string, number>; least: number } | undefined;
  let pu: { letterings: Record<string, number>; tilted: number; least: number; scraps: number } | undefined;
  let an: { by: Record<string, number>; rows: number; least: number; up: number } | undefined;
  let bh: { dialects: Record<string, number>; bars: number; turned: number; turnedTitles: number; neueBare: number } | undefined;
  for (let i = 0; i < n; i++) {
    const s = defaultSpec(shuffleSeeds(1000 + i));
    s.params = drawsNow(style);
    s.style = style; s.format = FORMAT_LIST[i % 3]; s.mode = i % 2 ? 'dark' : 'light';
    const sc = solve(s, m, resolve?.(s)).scene, why = clumsyOf(sc, s);
    for (const w of why) { const k = w.split(/ \d/)[0]; byRule[k] = (byRule[k] ?? 0) + 1; }
    for (const g of new Set(sc.graphics)) count(byGraphic, g, why.length > 0);
    count(byFrame, sc.frame, why.length > 0);
    if (why.length) flagged.push({ spec: s, frame: sc.frame, transform: sc.transform, graphics: sc.graphics, palette: sc.palette, why });
    if (sc.tiles) {
      tl ??= { modules: {}, perDesign: [Infinity, 0], atMin: 0, flagged: 0 };
      for (const t of sc.tiles) tl.modules[t.kind] = (tl.modules[t.kind] ?? 0) + 1;
      tl.perDesign = [Math.min(tl.perDesign[0], sc.tiles.length), Math.max(tl.perDesign[1], sc.tiles.length)];
      tl.atMin += sc.items.filter((x) => x.kind === 'text' && x.px <= 24.5).length;
      tl.flagged += sc.flagged?.length ?? 0;
    }
    if (style === 'artdeco') { fr ??= { by: {}, least: Infinity }; fr.by[String(sc.slant)] = (fr.by[String(sc.slant)] ?? 0) + 1; for (const t of sc.items) if (t.kind === 'text' && t.slot === 'title' && !t.extra) fr.least = Math.min(fr.least, t.px); }
    if (style === 'punk') { pu ??= { letterings: {}, tilted: 0, least: Infinity, scraps: 0 }; const lead = sc.items.filter((x): x is TextItem => x.kind === 'text' && x.slot === 'title' && !x.extra), k = !lead.length ? 'none' : /^r\d/.test(lead[0].part) ? 'ransom' : 'scrawl'; pu.letterings[k] = (pu.letterings[k] ?? 0) + 1; if (sc.transform === 'tilt') pu.tilted++; for (const x of lead) pu.least = Math.min(pu.least, x.px); pu.scraps += sc.items.filter((x) => x.kind === 'rect' && x.part === 'scrap').length; }
    if (sc.angle !== undefined) {
      an ??= { by: {}, rows: 0, least: Infinity, up: 0 };
      an.by[String(sc.angle)] = (an.by[String(sc.angle)] ?? 0) + 1;
      for (const t of sc.items) if (t.kind === 'text' && t.slot === 'title') { an.rows++; an.least = Math.min(an.least, t.px); } else if (t.kind === 'text' && t.slot === 'caption' && t.xf) an.up++;
    }
    if (style === 'bauhaus') {
      bh ??= { dialects: {}, bars: 0, turned: 0, turnedTitles: 0, neueBare: 1 };
      const d = STYLES.bauhaus.parts.layout.dialectOf!(s);
      bh.dialects[d] = (bh.dialects[d] ?? 0) + 1;
      bh.bars += sc.items.filter((x) => x.kind === 'rect' && x.part === 'bar').length;
      const turned = sc.items.filter((x) => x.kind === 'text' && sc.frame !== 'diagonal' && x.xf && Math.abs(x.xf.rot + Math.PI / 2) < 1e-6);
      bh.turned += turned.filter((x) => x.kind === 'text' && x.slot !== 'title').length;
      bh.turnedTitles += turned.filter((x) => x.kind === 'text' && x.slot === 'title').length;
      if (d === 'neue') bh.neueBare = Math.min(bh.neueBare, bareOf(sc));
    }
  }
  return { count: n, flagged, byRule, byGraphic, byFrame, ...(tl ? { tiles: tl } : {}), ...(bh ? { bauhaus: bh } : {}), ...(an ? { angles: an } : {}), ...(fr ? { frames: fr } : {}), ...(pu ? { punk: pu } : {}) };
}

/** The share of the page no item covers (spec 8.13: Neue's bare ground; a photo counts as covered), on a 60-column grid. */
export function bareOf(S: Scene): number {
  const n = 60, m = Math.round((n * S.h) / S.w), qs = S.items.filter((i) => !(i.kind === 'graphic' && (i.layer === 'ground' || i.layer === 'mark'))).map((i) => i.quad);
  const inQ = (q: Quad, x: number, y: number) => {
    let sign = 0;
    for (let i = 0; i < q.length; i++) {
      const [ax, ay] = q[i], [bx, by] = q[(i + 1) % q.length], c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
      if (Math.abs(c) < 1e-9) continue;
      const k = c > 0 ? 1 : -1;
      if (sign && k !== sign) return false;
      sign = k;
    }
    return true;
  };
  let bare = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if (!qs.some((q) => inQ(q, ((i + 0.5) * S.w) / n, ((j + 0.5) * S.h) / m))) bare++;
  return bare / (n * m);
}

/**
 * The edits the colour checks make (spec 5, edit for this design): every design colour set to every other (the worst
 * edits: colours collide), and to a mid grey.
 */
export function colourEdits(s: Spec, sc: Scene): Spec[] {
  const d = designColours(choosePalette(s), s, sc), out: Spec[] = [];
  for (const a of d) { for (const b of d) if (a !== b) out.push(setColour(s, a.roles, b.now)); out.push(setColour(s, a.roles, EDIT_GREY)); }
  return out;
}

export interface AdvancedReport {
  designs: number; values: number; edits: number; warned: number;
  /** A value that dropped a design that did not fall back to the fallback (review R10 S2). */
  fallbacks: { spec: Spec; id: string; v: unknown }[];
  /** A value or an edit that broke 9.2 (rule 4 under an edit only where the Scene does not warn of it). */
  failures: { spec: Spec; id: string; v: unknown; failures: Failure[] }[];
}

/**
 * Advanced (spec 10.3, review R10 S3) with the measure given (the real fonts in smoke): every value of every
 * non-library control of each design (the library ends have their own run), and every colour edit of `colourEdits`,
 * through 9.2. A fallback a value causes is reported; under a colour edit a rule 4 failure is legal only where the
 * Scene warns of it (`colourWarn`), and rules 1, 2, 3 and 5 always hold.
 */
export function runAdvanced(m: Measure, o: Opts = {}, resolve?: Resolve): AdvancedReport {
  const r: AdvancedReport = { designs: 0, values: 0, edits: 0, warned: 0, fallbacks: [], failures: [] };
  const sceneOf = (s: Spec) => solve(s, m, resolve?.(s)).scene;
  for (const s of specs({ variants: 'cycle', marks: 'light', finish: 'grain', ...o })) {
    r.designs++;
    const sc0 = sceneOf(s);
    for (const c of allControls(advancedOf(s, sc0))) {
      if (c.where.at === 'params' && c.where.key.startsWith('g.') && c.kind === 'range') continue;
      // the Elements switches have their own run (the filter over 200 shuffles per style, R24)
      if (c.where.at === 'element') continue;
      for (const v of valuesOf(c)) {
        const t = apply(s, c, v), sc = sceneOf(t);
        r.values++;
        if (sc.layout === 'fallback' && sc0.layout !== 'fallback' && r.fallbacks.length < 20) r.fallbacks.push({ spec: t, id: c.id, v });
        const f = check(sc);
        if (f.length && r.failures.length < 20) r.failures.push({ spec: t, id: c.id, v, failures: f });
      }
    }
    for (const e of colourEdits(s, sc0)) {
      const se = sceneOf(e), warn = se.colourWarn ?? [];
      r.edits++;
      if (warn.length) r.warned++;
      const f = check(se).filter((x) => x.rule !== 4 || !warn.includes(x.part));
      if (f.length && r.failures.length < 20) r.failures.push({ spec: e, id: 'colour', v: e.pick.colours, failures: f });
    }
  }
  return r;
}

/**
 * Review bundle 4 M5: spec 8.3's full-width rule with the real faces. Every title line of a Brutalist title of four
 * words or fewer spans the inner width (up the edge: the strip's height) within 1%, in the layouts that promise it,
 * for each pairing given (the bundled ones, in the smoke run), drawn with that pairing only where `resolve` allows it.
 * `lines`: lines measured; `off`: lines off by 1% or more, with the spec; `skipped`: designs not drawn with the pairing.
 * `read`: the measure the lines are read with (the layout's own; another only for the test of the test).
 */
export interface WidthReport {
  designs: number; lines: number; skipped: number; fallbacks: number; off: { spec: Spec; line: string; got: number; want: number }[];
  /** Titles of two to four words (R21, Carried R3 item 5): how many, and how many kept one word per line (none joined). */
  multi: number; oneWord: number;
  fallbackSpecs: Spec[];
}
export function runBrutalWidth(m: Measure, o: Opts = {}, resolve?: Resolve, read: Measure = m): WidthReport {
  const r: WidthReport = { designs: 0, lines: 0, skipped: 0, fallbacks: 0, off: [], multi: 0, oneWord: 0, fallbackSpecs: [] };
  // every title line at the full width is Heavy's rule (spec 8.3): the run is in Heavy unless a dialect is given
  for (const spec of specs({ ...o, styles: ['brutal'], pick: { dialect: 'heavy', ...o.pick } })) {
    const tt = slotsOf(spec.text).title, words = tt.v.trim().split(/\s+/).length;
    if (!tt.on || words > 4) continue;
    const use = resolve?.(spec);
    if (spec.pick.pairing && use?.pairing && use.pairing !== spec.pick.pairing) { r.skipped++; continue; }
    const sc = solve(spec, m, use).scene;
    if (sc.layout === 'fallback') { if (r.fallbacks++ < 10) r.fallbackSpecs.push(spec); continue; }
    const T = PAIRINGS.brutal.find((p) => p.id === sc.pairing)!;
    const plan = STYLES.brutal.parts.layout.plan(partCtx(spec, m, choosePalette(spec), T, Number(sc.layout.slice(1))));
    // the lead title's lines, once each (a split line's second part is the same run, R26)
    const ts = sc.items.filter((i): i is TextItem => i.kind === 'text' && i.slot === 'title' && !i.extra && !/^line\d+s$/.test(i.part));
    // every Brutalist layout promises it (FULL_WIDTH: all but title-up, whose lines span the strip's height)
    if (!plan || !ts.length) continue;
    r.designs++;
    if (words > 1) { r.multi++; if (ts.length === words) r.oneWord++; }
    const box = plan.boxes.title!, want = plan.titleUp ? box.h : box.w;
    for (const t of ts) {
      // a hollow line's stroke reaches its whole width past the glyphs at each side (spec 8.3 outline, R26: an outside
      // stroke since review R26 S1)
      const run = t.runs[0], mt = read(run.s, t.font, t.size), lw = t.hollow && t.stroke ? t.stroke.width / Math.min(run.sx ?? 1, run.sy ?? 1) : 0;
      const got = (mt.left + mt.right) * (run.sx ?? 1) + 2 * lw * (run.sx ?? 1);
      r.lines++;
      if (Math.abs(got - want) / want >= 0.01 && r.off.length < 50) r.off.push({ spec, line: run.s, got, want });
    }
  }
  return r;
}

/**
 * Spec 10.3 Type, R21: the title weight. For each weight any display family of the style offers, n seed sets per
 * format, each drawn with a pairing whose family offers that weight (seed i takes pairing i mod their count) and
 * `type.weight` set, with every text variant and in light and in dark, as the 9.2 run draws (review R21 S4: before,
 * one variant per seed and the mode tied to the pairing): 9.2 on every Scene. `atWeight`: designs whose title was drawn
 * at the weight asked; `skipped`: designs the resolve did not draw with the pairing (its fonts not loaded).
 */
export interface WeightReport { weight: number; pairings: string[]; count: number; atWeight: number; skipped: number; fallbacks: number; fallbackSpecs: Spec[]; failures: { spec: Spec; failures: Failure[] }[]; }
export function runWeights(m: Measure, o: { style?: StyleId; formats?: Format[]; n?: number; start?: number; weights?: number[] } = {}, resolve?: Resolve): WeightReport[] {
  const style = o.style ?? 'swiss', list = PAIRINGS[style], variants = textVariants();
  const all = [...new Set(list.flatMap((p) => weightsOffered(p.display.family)))].sort((a, b) => a - b);
  const out: WeightReport[] = [];
  for (const w of o.weights ?? all) {
    const ps = list.filter((p) => weightsOffered(p.display.family).includes(w));
    const r: WeightReport = { weight: w, pairings: ps.map((p) => p.id), count: 0, atWeight: 0, skipped: 0, fallbacks: 0, fallbackSpecs: [], failures: [] };
    out.push(r);
    if (!ps.length) continue;
    for (const format of o.formats ?? FORMAT_LIST) for (let i = o.start ?? 0; i < (o.start ?? 0) + (o.n ?? 200); i++) for (const v of variants) for (const mode of ['light', 'dark'] as const) {
      const s = defaultSpec(seedSet(i));
      s.style = style; s.format = format; s.mode = mode;
      s.text = structuredClone(v.text);
      s.pick = { ...s.pick, pairing: ps[i % ps.length].id };
      s.params = { 'type.weight': w };
      const use = resolve?.(s);
      if (use?.pairing && use.pairing !== s.pick.pairing) { r.skipped++; continue; }
      r.count++;
      const { scene } = solve(s, m, use);
      if (scene.layout === 'fallback' && r.fallbacks++ < 10) r.fallbackSpecs.push(s);
      const t = scene.items.find((x): x is TextItem => x.kind === 'text' && x.slot === 'title');
      if (!t || t.font.weight === w) r.atWeight++;
      const f = check(scene);
      if (f.length && r.failures.length < 20) r.failures.push({ spec: s, failures: f });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// text layers (spec 8.6, row R17)

const WORDS: Record<Level, string[]> = {
  headline: ['Signal', 'Signal and noise', 'Eight plain words make a long poster title'],
  subhead: ['A modular identity system', 'Notes', 'Rules and seeded randomness, set by hand'],
  body: ['One user, one phone.', 'Pick a style, shuffle until something lands, type the words and export the poster at any size.', 'Generated, not drawn'],
  label: ['New', 'Free entry', 'Edition one of three'],
  caption: ['Vol. 01 — generated, not drawn', 'Lisboa', 'Printed in an edition of forty, numbered by hand'],
  data: [],
};
const PAIRS: InfoPair[][] = [[{ k: 'Where', v: 'Lisboa' }], [{ k: 'Where', v: 'Lisboa' }, { k: 'When', v: '23 Nov 2026' }, { k: 'Edition', v: '01' }], [{ k: 'Doors', v: '21:00' }, { k: '', v: 'Free' }]];

/**
 * Layer list i of the 9.2 run over layers: 1 to 8 layers (i mod 8, plus one). The first 48 are one level throughout
 * (each level at each count); the rest mix levels at random from the seeded stream; words short, typical or long.
 */
export function layerMix(i: number): TextLayer[] {
  const n = 1 + (i % 8), r = rng(mix(0x1a7e, i)), out: TextLayer[] = [];
  for (let j = 0; j < n; j++) {
    const level = i < 48 ? LEVELS[Math.floor(i / 8)] : LEVELS[Math.floor(r() * LEVELS.length)];
    const w = Math.floor(r() * 3);
    out.push({ id: 't' + (j + 1), level, v: level === 'data' ? structuredClone(PAIRS[w]) : WORDS[level][w], on: true, pos: null });
  }
  return out;
}

export interface LayerReport { count: number; layers: number; flagged: number; fallbacks: number; layerFallbacks: string[]; drawnOrFlagged: string[]; failures: { spec: Spec; failures: Failure[] }[]; }
/**
 * The format and mode of layer list i (review R17 E2): taken from other bits of i than the layer count (i mod 8), so
 * every block of 64 lists has every count x format x mode. With `formats` given, i runs over those only.
 */
export function layerCase(i: number, formats: readonly Format[] = FORMAT_LIST): { format: Format; mode: 'light' | 'dark' } {
  return { format: formats[Math.floor(i / 8) % formats.length], mode: Math.floor(i / (8 * formats.length)) % 2 ? 'dark' : 'light' };
}

/**
 * 9.2 over text layers: n layer lists per style (per format where `formats` is given), every count x format x mode in
 * each block of 64. Every layer that is on is drawn or flagged on the Scene, never dropped (`drawnOrFlagged` lists any
 * that is neither). With `marks`, `finish`, `dialect` or `photo` the lists run with them (review R17 S6).
 */
export function runLayers(m: Measure, o: { styles?: StyleId[]; n?: number; start?: number; formats?: Format[]; marks?: Spec['marks']; finish?: Spec['finish']; dialect?: Spec['pick']['dialect']; photo?: string } = {}, resolve?: Resolve): LayerReport {
  const r: LayerReport = { count: 0, layers: 0, flagged: 0, fallbacks: 0, layerFallbacks: [], drawnOrFlagged: [], failures: [] };
  const formats = o.formats ?? FORMAT_LIST;
  for (const style of o.styles ?? STYLE_IDS) for (let i = o.start ?? 0; i < (o.start ?? 0) + (o.n ?? 200); i++) {
    const s = defaultSpec(seedSet(i));
    const lc = layerCase(i, formats);
    s.params = drawsNow(style);
    s.style = style; s.format = lc.format; s.mode = lc.mode;
    if (o.marks) s.marks = o.marks;
    if (o.finish) s.finish = o.finish;
    if (o.dialect) s.pick = { ...s.pick, dialect: o.dialect };
    if (o.photo) s.photo = { id: o.photo, place: null, treatment: null } as Spec['photo'];
    s.text = layerMix(i);
    r.count++;
    const { scene } = solve(s, m, resolve?.(s));
    if (scene.layout === 'fallback') {
      r.fallbacks++;
      // a fallback the layers caused: the same design with its slots' leads alone does not fall back (Carried R12 from
      // R17: a second layer's room is checked in every palette and mode, so a layer is flagged rather than this)
      const ex = new Set(extrasOf(s.text).map((l) => l.id));
      const lone = { ...s, text: s.text.filter((l) => !ex.has(l.id)) };
      if (solve(lone, m, resolve?.(lone)).scene.layout !== 'fallback' && r.layerFallbacks.length < 20) r.layerFallbacks.push(`${style} ${s.format} ${s.mode} seed ${i}`);
    }
    const f = check(scene);
    if (f.length && r.failures.length < 50) r.failures.push({ spec: s, failures: f });
    for (const L of s.text) {
      r.layers++;
      const drawn = scene.items.some((it) => it.kind === 'text' && it.lid === L.id);
      if (scene.flagged?.includes(L.id)) r.flagged++;
      else if (!drawn && r.drawnOrFlagged.length < 20) r.drawnOrFlagged.push(`${style} ${s.format} seed ${i} ${L.id} ${L.level}`);
    }
  }
  return r;
}

/**
 * The cropped title (spec 8.3, R26), over the specs of `o` with `pick.layout` set to `cropped`: the waiver's limits are
 * read by `check` (rule 1, `cropFailures`); here, on top, at least 60% of every glyph's width stays on the canvas (read
 * glyph by glyph along each title line's run with the measure), a crop happens at all on most designs, and a design
 * that fell back is counted. 9:16 is cropped only at a side (`check` fails a top or bottom crop there by its story rule).
 */
export interface CropReport { count: number; fallbacks: number; titled: number; cropped: number; sides: Record<string, number>; failures: { spec: Spec; failures: Failure[] }[]; glyphs: number; lowGlyph: { spec: Spec; line: string; share: number }[] }
export function runCropped(m: Measure, o: Opts = {}, resolve?: Resolve): CropReport {
  const r: CropReport = { count: 0, fallbacks: 0, titled: 0, cropped: 0, sides: {}, failures: [], glyphs: 0, lowGlyph: [] };
  for (const spec of specs({ ...o, styles: ['brutal'], pick: { ...o.pick, layout: 'cropped' } })) {
    r.count++;
    const sc = solve(spec, m, resolve?.(spec)).scene;
    if (sc.layout === 'fallback') { r.fallbacks++; continue; }
    const f = check(sc);
    if (f.length && r.failures.length < 20) r.failures.push({ spec, failures: f });
    const ts = sc.items.filter((i): i is TextItem => i.kind === 'text' && i.slot === 'title' && !i.extra);
    let off = '';
    if (ts.length) r.titled++;
    for (const t of ts) {
      const xs = t.quad.map((p) => p[0]), ys = t.quad.map((p) => p[1]);
      if (Math.min(...xs) < -0.5) off = 'left'; else if (Math.max(...xs) > sc.w + 0.5) off = 'right';
      else if (Math.min(...ys) < -0.5) off = 'top'; else if (Math.max(...ys) > sc.h + 0.5) off = 'bottom';
      // glyph by glyph along the run (no tracking, no turn: the cropped title is never turned)
      for (const run of t.runs) {
        const sx = run.sx ?? 1;
        for (let k = 0; k < run.s.length; k++) {
          const ch = run.s[k];
          if (!ch.trim()) continue;
          const g = m(ch, t.font, t.size), at = run.x + m(run.s.slice(0, k), t.font, t.size).width * sx;
          const x0 = at - g.left * sx, x1 = at + g.right * sx, w = x1 - x0;
          if (w <= 0) continue;
          r.glyphs++;
          const share = (Math.min(sc.w, x1) - Math.max(0, x0)) / w;
          if (share < 0.6 - 1e-6 && r.lowGlyph.length < 20) r.lowGlyph.push({ spec, line: run.s + ' [' + ch + ']', share });
        }
      }
    }
    if (off) { r.cropped++; r.sides[off] = (r.sides[off] ?? 0) + 1; }
  }
  return r;
}

/**
 * Neo's title lines (spec 8.3, review R27 S2): over the specs of `o` with the dialect set to Neo, how many titles were
 * set, how many on four lines (the widest faces, where three cannot hold the title), and with which pairings.
 */
export interface NeoLinesReport { count: number; titled: number; four: number; pairings: Record<string, number>; }
export function runNeoLines(m: Measure, o: Opts = {}, resolve?: Resolve): NeoLinesReport {
  const r: NeoLinesReport = { count: 0, titled: 0, four: 0, pairings: {} };
  for (const spec of specs({ ...o, styles: ['brutal'], pick: { ...o.pick, dialect: 'neo' } })) {
    r.count++;
    const sc = solve(spec, m, resolve?.(spec)).scene;
    const lines = new Set(sc.items.filter((i): i is TextItem => i.kind === 'text' && i.slot === 'title' && !i.extra).map((i) => i.part));
    if (!lines.size) continue;
    r.titled++;
    if (lines.size >= 4) { r.four++; r.pairings[sc.pairing] = (r.pairings[sc.pairing] ?? 0) + 1; }
  }
  return r;
}

// ---------------------------------------------------------------------------------------------------------------
// moods and energy (spec 9.4, 10.4, row R30)

export interface MoodOpts { moods?: Mood[]; energies?: Energy[]; formats?: Format[]; modes?: Mode[]; n?: number; start?: number; photo?: Spec['photo']; variants?: 'all' | 'cycle'; }
/**
 * Designs of each mood at each energy, format and mode over n seed sets (the text variants in turn, or all of them):
 * each as Simple makes it, the mood's draw written in from its layout seed (`moodLayout`).
 */
export function* moodSpecs(o: MoodOpts = {}): Generator<Spec> {
  const variants = textVariants(), start = o.start ?? 0, n = o.n ?? 200;
  for (const mood of o.moods ?? MOODS) for (const energy of o.energies ?? ENERGIES)
    for (const format of o.formats ?? FORMAT_LIST) for (const mode of o.modes ?? (['light', 'dark'] as Mode[]))
      for (let i = start; i < start + n; i++)
        for (const v of o.variants === 'all' ? variants : [variants[i % variants.length]]) {
          const d = defaultSpec(seedSet(i));
          const s = moodLayout({ ...d, format, mode, pick: { ...d.pick, mood, energy }, text: structuredClone(v.text), photo: o.photo ? structuredClone(o.photo) : null });
          yield s;
        }
}

/**
 * 9.2 rules 1 to 5 on every mood design (spec 9.4, R30). A fallback the mood causes is counted in `fallbacks`; one the
 * same design with no mood (its style, dialect, Elements and seeds, the style's own palette) falls back on too is the
 * style's, not the mood's, and is counted apart in `inherited`. The twin draws the mood design's palette, layout and
 * transform (review R30 M6), so the allowance covers only what the style falls back on with the mood's own draw.
 */
export function runMoods(m: Measure, o: MoodOpts = {}, resolve?: Resolve): Report & { styles: Record<string, number>; inherited: number } {
  const r: Report & { styles: Record<string, number>; inherited: number } = { count: 0, fallbacks: 0, fallbackSpecs: [], failures: [], pairings: [], fonts: [], faces: [], styles: {}, inherited: 0 };
  for (const spec of moodSpecs(o)) {
    r.count++;
    const k = spec.style + (spec.pick.dialect ? ' ' + spec.pick.dialect : '');
    r.styles[k] = (r.styles[k] ?? 0) + 1;
    const { scene } = solve(spec, m, resolve?.(spec));
    if (scene.layout === 'fallback') {
      // the twin draws what the mood design drew (review R30 M6): its palette, its layout and its transform pinned, so
      // only the mood itself is taken away
      const plain: Spec = { ...spec, params: { ...spec.params, 'layout.transform': scene.transform }, pick: { ...spec.pick, mood: null, energy: null, palette: scene.palette, layout: scene.frame } };
      if (solve(plain, m, resolve?.(plain)).scene.layout === 'fallback') r.inherited++;
      else if (r.fallbacks++ < 20) r.fallbackSpecs.push(spec);
    }
    // Tiles drawn by a mood (R39) holds its own rules too (spec 8.12): tiles, fields, one ink, nothing past a tile
    const f = [...check(scene), ...(spec.style === 'tiles' ? tileFailures(spec, scene).map((msg) => ({ rule: 0, part: 'tiles', msg }) as Failure) : [])];
    if (f.length && r.failures.length < 50) r.failures.push({ spec, failures: f });
  }
  return r;
}

/**
 * 9.3 with a mood set (spec 9.4, R30): the colour seed moves no box (a contrast plate the repair of a library palette
 * puts under text is not a box of the layout: it is left out, as the photo's palette values are); the type seed moves no
 * graphic; the layout seed, with the mood's draw written in again, changes no palette; Light/Dark moves no box.
 */
export function runMoodIndependence(m: Measure, o: MoodOpts = {}, resolve?: Resolve): { count: number; failures: { spec: Spec; facet: string }[]; tilesSwaps: number; held: number } {
  const out = { count: 0, failures: [] as { spec: Spec; facet: string }[], tilesSwaps: 0, held: 0 };
  const go = (s: Spec) => solve(s, m, resolve?.(s)).scene;
  const laid = (i: Item) => !(i.kind === 'rect' && i.repair);
  for (const spec of moodSpecs(o)) {
    out.count++;
    const base = go(spec);
    const vary = (facet: 'colour' | 'type' | 'layout') => { const s = structuredClone(spec); s.seeds[facet] = mix(s.seeds[facet], 77); return facet === 'layout' ? moodLayout(s) : s; };
    if (boxes(base, laid, 'colour') !== boxes(go(vary('colour')), laid, 'colour')) out.failures.push({ spec, facet: 'colour moved a box' });
    const gr = (i: Item) => i.kind === 'graphic' && notMark(i);
    if (boxes(base, gr, 'type') !== boxes(go(vary('type')), gr, 'type')) out.failures.push({ spec, facet: 'type moved a graphic' });
    // the one exception (spec 10.4, R39): a new layout seed that draws Tiles, or leaves it, where the palette of the
    // design that is not Tiles cannot serve Tiles (8.12): Tiles draws from the pool's palettes that serve it
    const vl = vary('layout'), vs = go(vl), lib = (id: string) => libraryPalette(id);
    const tilesSwap = (spec.style === 'tiles') !== (vl.style === 'tiles') && (() => { const other = spec.style === 'tiles' ? vs.palette : base.palette, p = lib(other); return !p || !servesTiles(p); })();
    if (vs.palette !== base.palette && !tilesSwap) out.failures.push({ spec, facet: 'layout changed the palette' });
    if (vs.palette !== base.palette && tilesSwap) out.tilesSwaps++;
    // review R39 S3: a held palette (Colour locked, or New layout, which pin it first: pinPalette) never moves, with
    // no exception; where the pin changes nothing (no Tiles in play) the check above already covers it
    const pinned = pinPalette(spec);
    if (pinned !== spec) {
      out.held++;
      const vp = structuredClone(pinned);
      vp.seeds.layout = mix(vp.seeds.layout, 77);
      const hs = go(moodLayout(vp)), hb = go(pinned);
      if (hb.palette !== base.palette || hs.palette !== base.palette) out.failures.push({ spec, facet: 'layout changed a held palette' });
      if (!idServesTiles(base.palette) && moodLayout(vp).style === 'tiles') out.failures.push({ spec, facet: 'a held palette that does not serve Tiles drew Tiles' });
    }
    const md = structuredClone(spec);
    md.mode = spec.mode === 'light' ? 'dark' : 'light';
    if (boxes(base, laid, 'colour') !== boxes(go(md), laid, 'colour')) out.failures.push({ spec, facet: 'mode moved a box' });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Tiles (spec 8.12, row R38)

/** Every Done-when check on one Scene of Tiles, as failures. */
const area = (r: Rect) => r.w * r.h;
export function tileFailures(s: Spec, sc: Scene): string[] {
  const out: string[] = [];
  const tiles = sc.tiles ?? [];
  if (!tiles.length) return ['no tiles'];
  const [W, H] = FORMATS[s.format], G = gridRect(s, W, H), R = TILE_ROWS[s.format], cw = G.w / TILE_COLS, ch = G.h / R;
  // cover the grid exactly, no overlap, each at least 2 by 2 cells
  if (Math.abs(tiles.reduce((a, t) => a + area(t.r), 0) - area(G)) > 0.5) out.push('tiles do not cover the grid');
  for (const [i, a] of tiles.entries()) {
    if (a.r.w < 2 * cw - 1.5 || a.r.h < 2 * ch - 1.5) out.push(`tile ${i} under 2 by 2 cells`);
    if (!contains(rectQuad(G), rectQuad(a.r))) out.push(`tile ${i} outside the grid`);
    for (const b of tiles.slice(i + 1)) if (overlaps(rectQuad(a.r), rectQuad(b.r))) out.push(`tiles ${i} overlap`);
  }
  // fields: neighbours differ, paper at most a third
  const shares = (a: Rect, b: Rect) => {
    const ov = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > 0.5;
    return ((Math.abs(a.x + a.w - b.x) < 0.5 || Math.abs(b.x + b.w - a.x) < 0.5) && ov(a.y, a.y + a.h, b.y, b.y + b.h)) || ((Math.abs(a.y + a.h - b.y) < 0.5 || Math.abs(b.y + b.h - a.y) < 0.5) && ov(a.x, a.x + a.w, b.x, b.x + b.w));
  };
  for (const [i, a] of tiles.entries()) for (const b of tiles.slice(i + 1)) if (shares(a.r, b.r) && a.field.toLowerCase() === b.field.toLowerCase()) out.push(`neighbour tiles share ${a.field}`);
  if (tiles.filter((t) => t.field.toLowerCase() === sc.ground.toLowerCase()).length > Math.floor(tiles.length / 3)) out.push('paper takes over a third');
  // the lead title's tile is at least as large as every other
  const lead = tiles.find((t) => t.lead);
  // (in cells: the rows of A round to whole px, so equal cells may differ by a px row)
  const cells = (r: Rect) => Math.round(area(r) / (cw * ch));
  if (lead && tiles.some((t) => cells(t.r) > cells(lead.r))) out.push('a tile larger than the lead title\'s');
  // the photos (R39): one per photo module in list order, each in its own module, none twice; every photo on this phone
  // within the photo modules is drawn (a photo module is empty only where its photo is not on this phone)
  const drawnPh = sc.items.filter((i): i is GraphicItem => i.kind === 'graphic' && i.name === 'photo').sort((a, b) => (a.tile ?? 0) - (b.tile ?? 0)).map((i) => String(i.params.id));
  const listed = photoIdsOf(s), slots = sc.modules?.photo ?? 0;
  if (new Set(drawnPh).size !== drawnPh.length) out.push(`a photo drawn twice: ${drawnPh.join(', ')}`);
  const order = drawnPh.map((id) => listed.indexOf(id));
  if (order.some((k, i) => k < 0 || (i > 0 && k <= order[i - 1]))) out.push(`photos not in list order: ${drawnPh.join(', ')}`);
  listed.slice(0, slots).forEach((id, k) => { if (photoOf(id) && !drawnPh.includes(id)) out.push(`photo ${k + 1} not drawn while its photo module is there`); });
  if (drawnPh.length > slots) out.push(`${drawnPh.length} photos drawn in ${slots} photo modules`);
  // nothing a module draws lies outside its tile; everything on a field is in its text colour
  for (const it of sc.items) {
    if (it.kind === 'graphic' && it.layer === 'mark') continue;
    if (it.kind === 'graphic' && it.name === 'logo') { out.push(...logoTile(sc, it)); continue; }
    const ti = it.tile;
    if (ti === undefined) { out.push(`${it.kind} drawn in no tile`); continue; }
    const t = tiles[ti];
    if (it.kind === 'rect' && it.part === 'field') { if (it.fill !== t.field) out.push('field rect not its tile\'s field'); continue; }
    if (!contains(rectQuad(t.r), it.quad, 0.5)) out.push(`${it.kind} ${it.kind === 'graphic' ? it.name : ''} outside its tile ${ti}`);
    if (it.kind === 'text') {
      if (it.fill !== t.text || it.ink.some((c) => c !== t.text)) out.push(`text ${it.slot}.${it.part} not in its tile's text colour`);
      if (contrast(String(it.fill), t.field) < 4.5) out.push(`text ${it.slot}.${it.part} under 4.5:1 on its field`);
      if (it.px < 24 - 1e-6) out.push(`text ${it.slot}.${it.part} at ${it.px.toFixed(1)} px, under 24`);
      if (it.runs.some((r) => (r.sx ?? 1) !== (r.sy ?? 1))) out.push(`text ${it.slot}.${it.part} stretched`);
      if (s.format === '9:16') { const ys = it.quad.map((p) => p[1]); if (Math.min(...ys) < STORY_TEXT_TOP - 0.5 || Math.max(...ys) > STORY_TEXT_BOTTOM + 0.5) out.push('text in a story zone'); }
    }
    if (it.kind === 'rect' && it.fill !== t.text) out.push('a rule not in its tile\'s text colour');
    if (it.kind === 'graphic' && it.name === 'photo') {
      if (Math.abs(it.box.x - t.r.x) + Math.abs(it.box.y - t.r.y) + Math.abs(it.box.w - t.r.w) + Math.abs(it.box.h - t.r.h) > 0.01) out.push('the photo does not fill its tile');
      const cols = Object.entries(it.colours).filter(([k]) => /^t\d/.test(k)).map(([, v]) => v);
      if (['tile', 'halftone', 'threshold', 'dither'].includes(String(it.params.treat)) && !cols.every((c) => c === t.text || c === t.field)) out.push('the photo in colours not its tile\'s');
    } else if (it.kind === 'graphic') {
      const ok = (c: string) => c === t.text || c === t.field;
      if (!ok(it.colours.a) || !ok(it.colours.ink) || !it.fills.every(ok)) out.push(`graphic ${it.name} in colours not its tile's`);
      if (it.cut || it.plate) out.push(`graphic ${it.name} cut in or on a plate`);
    }
  }
  return out;
}

/**
 * De Stijl's rules on a design (spec 8.14, R34), one line for each that fails: right angles; the bars and the fields and
 * their number; no mirror image; the shares; the accents of fields that share a bar; nothing over anything; each text
 * in a ground or grey field, or a title on a colour that reads with no plate; the graphics of the list, each in its field.
 */
export function fieldFailures(s: Spec, sc: Scene): string[] {
  const out: string[] = [], fs = sc.fields, G = sc.lattice?.r, page = sc.w * sc.h, size = (r: Rect) => r.w * r.h;
  if (!fs || !G) return ['no fields'];
  const bars = sc.items.filter((i): i is RectItem => i.kind === 'rect' && i.part === 'bar'), open = sc.frame === 'open', k = sc.w / 1080;
  const level = (q: Quad) => q.every((p, i) => { const n = q[(i + 1) % q.length]; return Math.abs(p[0] - n[0]) < 0.01 || Math.abs(p[1] - n[1]) < 0.01; });
  // a card or a cell mark is not the lattice's; the marks keep their own rules (7.2)
  const own = sc.items.filter((i) => !(i.kind === 'graphic' && (i.layer === 'mark' || i.name === 'logo')));
  for (const i of own) if (!level(i.quad)) out.push(`${i.kind} not at a right angle`);
  if (sc.transform !== 'none') out.push('the page is turned');
  if (open ? bars.length : bars.length < 2 || bars.length > 7) out.push(`${bars.length} bars`);
  if (!open && (fs.length < 4 || fs.length > 12)) out.push(`${fs.length} fields`);
  const w = bars.map((b) => Math.min(b.r.w, b.r.h));
  if (new Set(w).size > 1 || w.some((v) => v < 10 * k - 0.5 || v > 28 * k + 0.5)) out.push(`bars ${[...new Set(w)].join(', ')} px`);
  // a bar runs to the edge of the lattice, or to a bar that crosses it
  const ends = (b: Rect) => (b.w > b.h ? [[b.x, b.y + b.h / 2, -1, 0], [b.x + b.w, b.y + b.h / 2, 1, 0]] : [[b.x + b.w / 2, b.y, 0, -1], [b.x + b.w / 2, b.y + b.h, 0, 1]]);
  for (const b of bars) for (const [x, y, dx, dy] of ends(b.r)) {
    const X = x + dx, Y = y + dy, edge = X < G.x || Y < G.y || X > G.x + G.w || Y > G.y + G.h;
    if (!edge && !bars.some((q) => q !== b && X >= q.r.x && X <= q.r.x + q.r.w && Y >= q.r.y && Y <= q.r.y + q.r.h)) out.push('a bar ends in a field');
  }
  if (mirrored(open ? fs.map((f) => f.r) : bars.map((b) => b.r), G)) out.push('the lattice is its own mirror image');
  // the shares, the photo's field left out
  const photo = fs.filter((f) => f.hold === 'photo'), den = page - photo.reduce((a, f) => a + size(f.r), 0), of = (kind: string) => fs.filter((f) => f.kind === kind && f.hold !== 'photo'), colour = of('colour'), sum = (l: SceneField[]) => l.reduce((a, f) => a + size(f.r), 0);
  const lattice = open ? 0 : size(G) - sum(fs);
  if (colour.length < 1 || colour.length > 4) out.push(`${colour.length} colour fields`);
  if (colour.some((f) => size(f.r) > 0.2 * den + 1)) out.push('a colour field over a fifth of the page');
  if (sum(colour) > 0.35 * den + 1) out.push(`colour on ${Math.round((100 * sum(colour)) / den)}% of the page`);
  if ((den - lattice - sum(colour) - sum(of('tint'))) / den < 0.4 - 1e-6) out.push(`ground on ${Math.round((100 * (den - lattice - sum(colour) - sum(of('tint')))) / den)}% of the page`);
  if (of('tint').length > 2) out.push(`${of('tint').length} grey fields`);
  const lines = bars.map((b) => ({ r: b.r, down: b.r.h > b.r.w }));
  for (const [i, a] of fs.entries()) for (const b of fs.slice(i + 1)) {
    if (overlaps(rectQuad(a.r), rectQuad(b.r))) out.push('two fields overlap');
    if (a.kind === 'colour' && b.kind === 'colour' && a.fill.toLowerCase() === b.fill.toLowerCase() && shareBar(a.r, b.r, lines)) out.push('two fields on one bar have one accent');
  }
  // what is drawn is what the fields say: one rectangle for each that is not ground, in its colour, which is not the page's nor the bars'
  const P = choosePalette(s), grey = accentsIn(P).filter((a) => isGrey(a.hex)).length, tint = greyOf(P).hex, rects = own.filter((i): i is RectItem => i.kind === 'rect' && i.part === 'field'), solid = fs.filter((f) => f.kind !== 'ground');
  if (rects.length !== solid.length || solid.some((f) => !rects.some((q) => q.fill === f.fill && [q.r.x - f.r.x, q.r.y - f.r.y, q.r.w - f.r.w, q.r.h - f.r.h].every((d) => Math.abs(d) < 0.5)))) out.push('a field is not drawn as it is');
  if (fs.some((f) => f.kind === 'tint' && f.fill !== tint)) out.push('a grey field is not the grey of the palette');
  const near = (a: string, b: string) => Math.max(...parseHex(a).map((v, i) => Math.abs(v - parseHex(b)[i]))) < 18;
  if (colour.some((f) => near(f.fill, sc.ground) || near(f.fill, P.ink))) out.push('a colour field in the colour of the page or of the bars');
  // (a palette of the library can have two greys or three for its accents)
  if (grey < 2 && fs.filter((f) => f.kind !== 'ground' && isGrey(f.fill)).length > 2) out.push('more than two fields are grey');
  if (grey < 3 && colour.length && colour.every((f) => isGrey(f.fill) && !f.lead)) out.push('no field has a colour');
  // what is drawn lies in one field, and a field holds one thing
  const held = new Map<SceneField, string>();
  for (const it of own) {
    if (it.kind === 'rect' && (it.part === 'bar' || it.part === 'field')) continue;
    const f = fs.find((x) => contains(rectQuad(x.r), it.quad, 0.5)), name = it.kind === 'graphic' ? it.name : it.kind;
    if (!f) { out.push(`${name} outside every field`); continue; }
    if (bars.some((b) => overlaps(b.quad, it.quad))) out.push(`${name} over a bar`);
    const what = it.kind === 'graphic' ? `graphic ${it.name}` : 'text', was = held.get(f);
    if (was && (was !== what || it.kind === 'graphic')) out.push(`a field holds ${was} and ${what}`);
    held.set(f, what);
    if (it.kind === 'text') {
      if (f.kind === 'colour' && it.slot !== 'title') out.push(`${it.slot} on a colour field`);
      if (it.px < 22 * k - 1e-6) out.push(`${it.slot} at ${it.px.toFixed(1)} px`);
    }
    if (it.kind === 'rect' && it.plate) out.push('text on a plate');
    if (it.kind === 'graphic' && it.name !== 'photo') {
      if (!DS_GRAPHICS.includes(it.name)) out.push(`${it.name} is not in the list`);
      const fixed = Object.entries(DS_ANGLES[it.name] ?? {}).filter(([p, ok]) => !ok.includes(Number(it.params[p])));
      if (fixed.length) out.push(`${it.name}: ${fixed.map(([p]) => `${p} ${it.params[p]}`).join(', ')}`);
      if (it.params.turn && it.name === 'partition' && sc.frame !== 'counter') out.push('a turned partition outside counter');
    }
    if (it.kind === 'graphic' && it.name === 'photo' && (Math.abs(it.box.w - f.r.w) + Math.abs(it.box.h - f.r.h) > 0.01 || f.kind !== 'ground')) out.push('the photo does not fill its field');
  }
  const gs = own.filter((i) => i.kind === 'graphic' && i.name !== 'photo').length;
  if (gs > (open ? 4 : 3)) out.push(`${gs} graphics`);
  if (sc.frame === 'counter' && !own.some((i) => i.kind === 'graphic' && i.name === 'partition' && i.params.turn === 45 && Math.abs(i.box.w - i.box.h) <= 1)) out.push('counter without its square panel');
  if (sc.logo?.drawn) { const q = sc.items.find((i) => i.kind === 'graphic' && i.name === 'logo')!.quad; if (!fs.some((f) => f.kind !== 'colour' && f.hold !== 'photo' && contains(rectQuad(f.r), q, 0.5))) out.push('the logo is not inside one ground or grey field'); }
  return out;
}
/** What must be so for a graphic of the list to have right angles alone, and nothing round (spec 8.14). */
const DS_ANGLES: Record<string, Record<string, number[]>> = { bars: { angle: [0, 90] }, blocks: { disc: [0] }, squares: { turn: [0] }, gradgrid: { prim: [2, 6], what: [0, 1] }, grid: { level: [1] }, checker: { level: [1] } };

/** The angle of an item's edges on the page, degrees from 0 up to 90 (an edge and the one square to it are one). */
export const edgeAngle = (q: Quad): number => { const a = (Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]) * 180) / Math.PI; return ((a % 90) + 90) % 90; };
/**
 * Constructivist's own rules (spec 8.15, R35), read on the Scene: one angle for each design, and every item level, upright, on
 * it or square to it; the title on the angle in five layouts and level in three, in capitals, in two sizes 1.6 to 2.4 apart
 * (one word: one size), no row stretched one way; one row at most in the accent; `accent2` on one shape at most; the field
 * under the foot runs to the end of the page where it has the page's colour.
 */
export function angleFailures(s: Spec, sc: Scene): string[] {
  const out: string[] = [], A = sc.angle, P = choosePalette(s), near = (a: number, b: number) => { const d = Math.abs(a - b) % 90; return Math.min(d, 90 - d) < 0.05; };
  if (A === undefined || !CV_ANGLE_VALUES.includes(A)) return [`angle ${A}`];
  if (sc.transform !== 'none') out.push('the page is turned');
  const own = sc.items.filter((i) => !(i.kind === 'graphic' && (i.layer === 'mark' || i.name === 'logo')));
  for (const i of own) { const a = edgeAngle(i.quad); if (!near(a, 0) && !near(a, -A)) out.push(`${i.kind} ${i.kind === 'text' ? i.part : i.kind === 'graphic' ? i.name : ''} at ${a.toFixed(1)}, not on ${A}`); }
  for (const i of own) if (i.kind === 'graphic' && i.name !== 'photo' && !CV_GRAPHICS.includes(i.name)) out.push(`${i.name} is not in the list`);
  const rows = own.filter((i): i is TextItem => i.kind === 'text' && i.slot === 'title' && !i.extra), title = slotsOf(s.text).title;
  for (const t of own) if (t.kind === 'text' && t.runs.some((r) => (r.sx ?? 1) !== (r.sy ?? 1))) out.push(`${t.part} is stretched`);
  if (rows.length && title.on) {
    if (rows.some((t) => t.runs.some((r) => r.s !== r.s.toLocaleUpperCase('en')))) out.push('the title is not in capitals');
    const px = [...new Set(rows.map((t) => t.size))].sort((a, b) => a - b), two = splitsOf(title.v).length > 0;
    if (sc.layout !== 'fallback' && (two ? px.length !== 2 || px[1] / px[0] < CLASH.min - 1e-6 || px[1] / px[0] > CLASH.max + 0.05 : px.length !== 1)) out.push(`title sizes ${px.join(', ')}`);
    const want = CV_SLANTED.includes(sc.frame) ? -A : 0;
    for (const t of rows) { const [p, q] = t.quad, a = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI; if (Math.abs(a - want) > 0.05) out.push(`${t.part} of the title at ${a.toFixed(1)}, not ${want}`); }
    if (P.accent !== P.ink && P.accent !== P.ground && rows.filter((t) => t.fill === P.accent).length > 1) out.push('two rows in the accent');
  }
  const a2 = P.accent2 && ![P.accent, P.ink, P.ground].includes(P.accent2) ? own.filter((i) => (i.kind === 'rect' && i.fill === P.accent2) || (i.kind === 'graphic' && i.name !== 'photo' && i.colours.a === P.accent2)).length : 0;
  if (a2 > 1) out.push(`${a2} shapes in accent2`);
  // a field in the colour of the page is not seen as one: a shape that it cuts may not come back under it
  for (const i of own) if (i.kind === 'rect' && i.part === 'field' && i.fill === P.ground && Math.max(...i.quad.map((q) => q[1])) < sc.h) out.push('a field in the colour of the page ends above its foot');
  return out;
}
/** Constructivist's rules over a proof run (R35): 9.2 and `angleFailures` on each spec, the fallbacks and the flagged layers counted. */
export function runAngles(m: Measure, o: Opts = {}, resolve?: Resolve): { count: number; fallbacks: number; layers: number; flagged: number; pairings: string[]; angles: Record<string, number>; failures: { spec: Spec; failures: string[] }[] } {
  const r = { count: 0, fallbacks: 0, layers: 0, flagged: 0, pairings: [] as string[], angles: {} as Record<string, number>, failures: [] as { spec: Spec; failures: string[] }[] };
  for (const s of specs({ ...o, styles: ['constructivist'] })) {
    const sc = solve(s, m, resolve?.(s)).scene;
    r.count++; r.layers += s.text.filter(hasContent).length; r.flagged += sc.flagged?.length ?? 0;
    if (sc.layout === 'fallback') r.fallbacks++;
    if (!r.pairings.includes(sc.pairing)) r.pairings.push(sc.pairing);
    r.angles[String(sc.angle)] = (r.angles[String(sc.angle)] ?? 0) + 1;
    const f = [...check(sc).map((x) => `rule ${x.rule} ${x.part}: ${x.msg}`), ...(s.marks === 'off' ? [] : markOverlaps(sc)), ...angleFailures(s, sc)];
    if (f.length && r.failures.length < 50) r.failures.push({ spec: s, failures: f });
  }
  return r;
}

/**
 * R36 (spec 8.16): what holds in every Art Deco design, read on the Scene; `m` measures each line of a text. Each line stands with
 * the middle of its ink on the axis (a pair of the data as one line, its diamond with it); each graphic, bar and mark is on the
 * axis or one of a mirrored pair; nothing is turned; capitals in every level but body text; the tracking of the title.
 */
export function axisFailures(s: Spec, sc: Scene, m: Measure): string[] {
  const out: string[] = [], cx = sc.w / 2, texts = sc.items.filter((i): i is TextItem => i.kind === 'text'), box = (i: Item) => bounds(i.quad);
  if (sc.transform !== 'none') out.push('the page is turned');
  if (!(AD_FRAMES as readonly unknown[]).includes(sc.slant)) out.push(`frame ${sc.slant}`);
  for (const i of sc.items) if (Math.abs(i.quad[1][1] - i.quad[0][1]) > 0.01 || i.quad.some(([x, y]) => !Number.isFinite(x + y))) out.push(`${i.kind} ${i.kind === 'text' ? i.part : i.kind === 'graphic' ? i.name : ''} is turned`);
  const lineOf = (t: TextItem) => t.runs.map((r) => runInk(m, t.font, t.size, t.tracking, r)), off = (r: Rect) => r.x + r.w / 2 - cx;
  const level = (t: TextItem) => s.text.find((l) => l.id === t.lid)?.level, isPairText = (t: TextItem) => t.slot === 'info' && /(label|value)\d+$/.test(t.part), gems = sc.items.filter((i): i is RectItem => i.kind === 'rect' && i.part === 'gemrow');
  for (const t of texts) {
    if (level(t) !== 'body' && t.runs.some((r) => r.s !== r.s.toLocaleUpperCase('en'))) out.push(`${t.part} is not in capitals`);
    // the label and the value of a pair on one line are read as that line
    const mate = isPairText(t) ? texts.find((q) => q !== t && q.lid === t.lid && q.slot === 'info' && q.part.replace(/label|value/, '') === t.part.replace(/label|value/, '') && Math.abs(q.runs[0].y - t.runs[0].y) < 1) : undefined;
    const rows = mate ? [union([lineOf(t)[0], lineOf(mate)[0]])] : lineOf(t);
    for (const r of rows) if (Math.abs(off(r)) > 2) out.push(`a line of ${t.slot}.${t.part} is ${off(r).toFixed(1)} px off the axis`);
    if (mate && /label/.test(t.part) && !gems.some((g) => { const b = box(g), a = lineOf(t)[0], z = lineOf(mate)[0]; return b.x > a.x + a.w && b.x + b.w < z.x && b.y + b.h > a.y && b.y < a.y + a.h; })) out.push(`no diamond between ${t.part} and its value`);
  }
  const pieces = sc.items.filter((i) => i.kind !== 'text' && !(i.kind === 'rect' && i.part === 'gemrow')), rows = texts.filter((t) => t.slot === 'title' && !t.extra);
  for (const i of pieces) {
    const b = box(i), name = i.kind === 'graphic' ? (i.layer === 'mark' ? `mark ${i.params.kind}` : i.name) : `${(i as RectItem).part ?? 'plate'}`;
    const mate = pieces.find((q) => q !== i && q.kind === i.kind && isPair(b, box(q), cx) && (q.kind === 'graphic' && i.kind === 'graphic' ? q.name === i.name && q.seed === i.seed && !!q.flip !== !!i.flip && JSON.stringify(q.params) === JSON.stringify(i.params) && q.cut === i.cut : (q as RectItem).fill === (i as RectItem).fill)), on = isOnAxis(b, cx);
    if (i.kind === 'graphic' && i.layer !== 'mark' && i.name !== 'photo' && i.name !== 'logo') {
      if (!AD_GRAPHICS.includes(i.name)) out.push(`${name} is not in the list`);
      if (!(i.mirror && on) && !mate) out.push(`${name} is not mirrored on the axis, nor one of a pair`);
    } else if (i.kind === 'graphic' && i.layer === 'mark') { if (!on && !pieces.some((q) => q !== i && q.kind === 'graphic' && q.layer === 'mark' && isPair(b, box(q), cx))) out.push(`${name} is off the axis`); }
    else if (!on && !mate) out.push(`${name} is off the axis`);
  }
  if (rows.length && sc.layout !== 'fallback') {
    for (const t of rows) { const k = t.tracking / t.size; if (k < TRACK.min - 1e-6 || k > TRACK.max + 1e-6) out.push(`${t.part} of the title tracked ${k.toFixed(3)} em`); }
    if (new Set(rows.map((t) => t.size)).size > 1) out.push('the title in more than one size');
    const ks = rows.map((t) => t.tracking / t.size), wide = rows.map((t) => box(t).w), W1 = Math.max(...wide);
    if (Math.max(...ks) - Math.min(...ks) > 1e-6 || s.params['type.shape'] === 'measure') rows.forEach((t, i) => { if (wide[i] < W1 * 0.98 && ks[i] < TRACK.max - 1e-6) out.push(`${t.part} of the title is ${(100 * wide[i] / W1).toFixed(0)}% of the widest line`); });
  }
  return out;
}
/** Art Deco's rules over a proof run (R36): 9.2 and `axisFailures` on each spec, the fallbacks and the flagged layers counted. */
export function runAxis(m: Measure, o: Opts = {}, resolve?: Resolve): { count: number; fallbacks: number; layers: number; flagged: number; least: number; pairings: string[]; frames: Record<string, number>; failures: { spec: Spec; failures: string[] }[] } {
  const r = { count: 0, fallbacks: 0, layers: 0, flagged: 0, least: Infinity, pairings: [] as string[], frames: {} as Record<string, number>, failures: [] as { spec: Spec; failures: string[] }[] };
  for (const s of specs({ ...o, styles: ['artdeco'] })) {
    const sc = solve(s, m, resolve?.(s)).scene;
    r.count++; r.layers += s.text.filter(hasContent).length; r.flagged += sc.flagged?.length ?? 0;
    if (sc.layout === 'fallback') r.fallbacks++;
    if (!r.pairings.includes(sc.pairing)) r.pairings.push(sc.pairing);
    r.frames[String(sc.slant)] = (r.frames[String(sc.slant)] ?? 0) + 1;
    for (const t of sc.items) if (t.kind === 'text' && t.slot === 'title' && !t.extra) r.least = Math.min(r.least, t.size);
    const f = [...check(sc).map((x) => `rule ${x.rule} ${x.part}: ${x.msg}`), ...(s.marks === 'off' ? [] : markOverlaps(sc)), ...axisFailures(s, sc, m)];
    if (f.length && r.failures.length < 50) r.failures.push({ spec: s, failures: f });
  }
  return r;
}

/** What is filled of a rect, on the canvas: its polygon where it has one (Punk's scraps), else its quad. */
const drawnQuad = (it: RectItem): Quad => (it.poly ? Array.from({ length: it.poly[0].length / 2 }, (_, i) => onCanvas(it.xf, [it.r.x + it.poly![0][2 * i] * it.r.w, it.r.y + it.poly![0][2 * i + 1] * it.r.h])) : it.quad);
/**
 * R37 (spec 8.17): what holds in every Punk / Zine design, read on the Scene. A ransom title: each letter on a scrap of its own, no two
 * neighbours in one face, the sizes of a row within 0.8 to 1.25 of its own, no scrap over another letter's ink, two neighbours over one
 * another by 15 in 100 of the narrower at the most. The lettering is one that the layout takes; `page` and `blackmail` stand level and
 * nothing is turned by a quarter; every typed layer lies on paper; no tape or dot comes under a word.
 */
export function punkFailures(s: Spec, sc: Scene): string[] {
  const out: string[] = [], texts = sc.items.filter((i): i is TextItem => i.kind === 'text'), rects = sc.items.filter((i): i is RectItem => i.kind === 'rect');
  if (sc.transform === 'quarter' || (PK_LEVEL.includes(sc.frame) && sc.transform !== 'none')) out.push(`${sc.frame} is turned: ${sc.transform}`);
  for (const g of sc.items) if (g.kind === 'graphic' && g.layer !== 'mark' && !g.pass && g.name !== 'photo' && g.name !== 'logo' && !PK_GRAPHICS.includes(g.name)) out.push(`${g.name} is not in the list`);
  const plates = rects.filter((i) => i.plate);
  const byLayer = new Map<string, TextItem[]>(); for (const t of texts) if (t.slot === 'title' && /(^|\.)r\d+w\d+c\d+$/.test(t.part)) { const k = `${t.lid}|${t.part.split('w')[0]}`; byLayer.set(k, [...(byLayer.get(k) ?? []), t]); }
  const cut = [...byLayer.values()].flat(), scraps = rects.filter((i) => i.part === 'scrap'), lead = texts.filter((t) => t.slot === 'title' && !t.extra);
  if (lead.length && !(PK_LETTERS[sc.frame] ?? []).includes(lead.some((t) => cut.includes(t)) ? 'ransom' : 'scrawl')) out.push(`${sc.frame} does not take this lettering`);
  if (cut.length !== scraps.length) out.push(`${cut.length} letters on ${scraps.length} scraps`);
  const home = new Map<TextItem, RectItem>(), D = new Map(scraps.map((q) => [q, drawnQuad(q)]));
  for (const t of cut) {
    const mid = bounds(t.quad), c: [number, number] = [mid.x + mid.w / 2, mid.y + mid.h / 2], own = scraps.filter((q) => contains(D.get(q)!, t.quad, 0.6)).sort((a, b) => Math.hypot(bounds(a.quad).x + bounds(a.quad).w / 2 - c[0], bounds(a.quad).y + bounds(a.quad).h / 2 - c[1]) - Math.hypot(bounds(b.quad).x + bounds(b.quad).w / 2 - c[0], bounds(b.quad).y + bounds(b.quad).h / 2 - c[1]))[0];
    if (!own) { out.push(`${t.part} "${t.runs[0].s}" has no scrap that holds it`); continue; }
    home.set(t, own);
    for (const q of scraps) if (q !== own && overlaps(D.get(q)!, t.quad, 0.5)) out.push(`a scrap lies on the ink of ${t.part}`);
  }
  for (const row of byLayer.values()) {
    const px = row.map((t) => t.size); if (Math.max(...px) / Math.min(...px) > 1.25 / 0.8 + 0.06) out.push(`the letters of a row run from ${Math.min(...px)} to ${Math.max(...px)} px`);
    for (let i = 1; i < row.length; i++) {
      const a = row[i - 1], b = row[i], p = home.get(a), q = home.get(b);
      if (a.font.family === b.font.family && a.font.weight === b.font.weight) out.push(`${a.part} and ${b.part} are both in ${a.font.family}`);
      // how far one of them would have to move to part from the other
      if (p && q) { const A = D.get(p)!, B = D.get(q)!; let over = Infinity; for (const of of [A, B]) for (let k = 0; k < 4; k++) { const [x0, y0] = of[k], [x1, y1] = of[(k + 1) % 4], L = Math.hypot(x1 - x0, y1 - y0) || 1, on = (v: Quad) => v.map(([X, Y]) => (X * (y1 - y0) - Y * (x1 - x0)) / L), u = on(A), w = on(B); over = Math.min(over, Math.max(...u) - Math.min(...w), Math.max(...w) - Math.min(...u)); } if (over > 0.15 * Math.min(p.r.w, q.r.w) + 0.5) out.push(`two scraps lie over one another by ${over.toFixed(1)} px at ${b.part}`); }
    }
  }
  for (const t of texts) {
    if (t.slot !== 'title' && !plates.some((q) => contains(q.quad, t.quad))) out.push(`${t.slot}.${t.part} lies on no paper`);
    for (const q of rects) if ((q.part === 'tape' || q.part === 'leader') && overlaps(q.quad, t.quad, 0.5) && !plates.some((o) => o.part !== 'tape' && sc.items.indexOf(o) > sc.items.indexOf(q) && contains(o.quad, t.quad))) out.push(`${q.part} under ${t.slot}.${t.part}`);
  }
  return out;
}
/** Punk's rules over a proof run (R37): 9.2 and `punkFailures` on each spec, the fallbacks and the flagged layers counted. */
export function runPunk(m: Measure, o: Opts = {}, resolve?: Resolve): { count: number; fallbacks: number; layers: number; flagged: number; least: number; pairings: string[]; letterings: Record<string, number>; failures: { spec: Spec; failures: string[] }[] } {
  const r = { count: 0, fallbacks: 0, layers: 0, flagged: 0, least: Infinity, pairings: [] as string[], letterings: {} as Record<string, number>, failures: [] as { spec: Spec; failures: string[] }[] };
  for (const s of specs({ ...o, styles: ['punk'] })) {
    const sc = solve(s, m, resolve?.(s)).scene, lead = sc.items.filter((t): t is TextItem => t.kind === 'text' && t.slot === 'title' && !t.extra);
    r.count++; r.layers += s.text.filter(hasContent).length; r.flagged += sc.flagged?.length ?? 0;
    if (sc.layout === 'fallback') r.fallbacks++;
    if (!r.pairings.includes(sc.pairing)) r.pairings.push(sc.pairing);
    if (lead.length) { const k = /^r\d/.test(lead[0].part) ? 'ransom' : 'scrawl'; r.letterings[k] = (r.letterings[k] ?? 0) + 1; }
    for (const t of lead) r.least = Math.min(r.least, t.size);
    const f = [...check(sc).map((x) => `rule ${x.rule} ${x.part}: ${x.msg}`), ...(s.marks === 'off' ? [] : markOverlaps(sc)), ...punkFailures(s, sc)];
    if (f.length && r.failures.length < 50) r.failures.push({ spec: s, failures: f });
  }
  return r;
}

/** De Stijl's rules over a proof run (R34): 9.2 and `fieldFailures` on each spec, the fallbacks and the flagged layers counted. */
export function runFields(m: Measure, o: Opts = {}, resolve?: Resolve): { count: number; fallbacks: number; layers: number; flagged: number; pairings: string[]; failures: { spec: Spec; failures: string[] }[] } {
  const r = { count: 0, fallbacks: 0, layers: 0, flagged: 0, pairings: [] as string[], failures: [] as { spec: Spec; failures: string[] }[] };
  for (const s of specs({ ...o, styles: ['destijl'] })) {
    const sc = solve(s, m, resolve?.(s)).scene;
    r.count++; r.layers += s.text.filter(hasContent).length; r.flagged += sc.flagged?.length ?? 0;
    if (sc.layout === 'fallback') r.fallbacks++;
    if (!r.pairings.includes(sc.pairing)) r.pairings.push(sc.pairing);
    const f = [...check(sc).map((x) => `rule ${x.rule} ${x.part}: ${x.msg}`), ...(s.marks === 'off' ? [] : markOverlaps(sc)), ...fieldFailures(s, sc)];
    if (f.length && r.failures.length < 50) r.failures.push({ spec: s, failures: f });
  }
  return r;
}

/**
 * The logo in Tiles (spec 8.12, review R38 S2): inside one tile, never across an edge, and in a colour tile where the
 * design has one with room for it at the size drawn (the logo tries every colour tile at every size first).
 */
function logoTile(sc: Scene, it: Item): string[] {
  const tiles = sc.tiles ?? [], i = tiles.findIndex((t) => contains(rectQuad(t.r), it.quad, 0.5));
  if (i < 0) return ['the logo lies across a tile edge'];
  if (tiles[i].kind === 'colour') return [];
  const b = (it as GraphicItem).box, pad = sc.w / 24, story = sc.format === '9:16';
  const room = tiles.findIndex((t) => {
    if (t.kind !== 'colour') return false;
    let y0 = t.r.y + pad, y1 = t.r.y + t.r.h - pad;
    if (story) { y0 = Math.max(y0, STORY_TEXT_TOP); y1 = Math.min(y1, STORY_TEXT_BOTTOM); }
    return t.r.w - 2 * pad >= b.w - 1e-6 && y1 - y0 >= b.h - 1e-6;
  });
  return room >= 0 ? [`the logo in a ${tiles[i].kind} tile, colour tile ${room} has room`] : [];
}

/**
 * Tiles' rules over a proof run (R38): 9.2 rules 1 to 5 and every tile rule of `tileFailures` on each spec of `specs(o)`
 * (with a photo, marks, picks as `o` gives them), the fallbacks counted. For the smoke run with the real fonts.
 */
export function runTiles(m: Measure, o: Opts = {}, resolve?: Resolve): { count: number; fallbacks: number; photos: number; photoItems: number; failures: { spec: Spec; failures: string[] }[] } {
  const r = { count: 0, fallbacks: 0, photos: 0, photoItems: 0, failures: [] as { spec: Spec; failures: string[] }[] };
  for (const s of specs({ ...o, styles: ['tiles'] })) {
    r.count++;
    const sc = solve(s, m, resolve?.(s)).scene;
    if (sc.layout === 'fallback') r.fallbacks++;
    if (sc.items.some((i) => i.kind === 'graphic' && i.name === 'photo')) r.photos++;
    r.photoItems += sc.items.filter((i) => i.kind === 'graphic' && i.name === 'photo').length;
    const f = [...check(sc).map((x) => `rule ${x.rule} ${x.part}: ${x.msg}`), ...tileFailures(s, sc)];
    if (f.length && r.failures.length < 50) r.failures.push({ spec: s, failures: f });
  }
  return r;
}

/**
 * R38 (spec 8.12): eight layers of one level, every level, n designs per level in one format (light and dark in turn),
 * the words short, typical and long in turn. Each layer drawn or flagged, 9.2 and the tile rules held; the flagged share
 * and the smallest text size are reported (the smoke run holds the share under the ceiling it measured with real fonts).
 */
export function runEightLayers(m: Measure, o: { format: Format; n?: number; start?: number; style?: StyleId }, resolve?: Resolve): { designs: number; layers: number; flagged: number; minPx: number; neither: number; failures: { spec: Spec; failures: string[] }[] } {
  const r = { designs: 0, layers: 0, flagged: 0, minPx: Infinity, neither: 0, failures: [] as { spec: Spec; failures: string[] }[] };
  const n = o.n ?? 25, start = o.start ?? 0;
  for (const level of LEVELS) for (let i = start; i < start + n; i++) {
    const s = defaultSpec(seedSet(i));
    s.params = drawsNow(o.style ?? 'tiles');
    s.style = o.style ?? 'tiles'; s.format = o.format; s.mode = i % 2 ? 'dark' : 'light';
    s.text = Array.from({ length: 8 }, (_, j) => ({ id: 't' + (j + 1), level, v: level === 'data' ? structuredClone(PAIRS[(i + j) % 3]) : WORDS[level][(i + j) % 3], on: true, pos: null }));
    const sc = solve(s, m, resolve?.(s)).scene;
    r.designs++; r.layers += 8; r.flagged += sc.flagged?.length ?? 0;
    const drawn = new Set(sc.items.filter((x): x is TextItem => x.kind === 'text').map((x) => x.lid));
    r.neither += s.text.filter((L) => !drawn.has(L.id) && !sc.flagged?.includes(L.id)).length;
    for (const it of sc.items) if (it.kind === 'text') r.minPx = Math.min(r.minPx, it.px);
    const f = [...check(sc).map((x) => `rule ${x.rule} ${x.part}: ${x.msg}`), ...(s.style === 'destijl' ? fieldFailures(s, sc) : s.style === 'constructivist' ? angleFailures(s, sc) : s.style === 'artdeco' ? axisFailures(s, sc, m) : s.style === 'punk' ? punkFailures(s, sc) : tileFailures(s, sc))];
    if (f.length && r.failures.length < 20) r.failures.push({ spec: s, failures: f });
  }
  return r;
}

// ---------------------------------------------------------------------------------------------------------------
// Japanese text (spec 8.11, 9.4, R32)

/** Titles of the Japanese run: all Japanese, and Latin and Japanese mixed; a long one of each. */
export const JP_TITLES = {
  // short, typical and long (spec 9.2; review R32 M8): one unit (空), three (東京都), eight (展示会のお知らせ) and more
  all: ['東京の夜', '雨の日の午後、静かな部屋で。', 'ラーメン「一番」', 'スーパーマーケット', '新しい季節が始まる', '空手道', '小さな展示会のお知らせです、ぜひ来てください。', '空', '東京都', '展示会のお知らせ'],
  mixed: ['Tokyo 東京 2026', '夏フェス Summer Night', 'RSTR ポスター展', 'Kyoto（京都）の朝', 'デザイン Design Week', 'Signal と noise の間で、静かに待つ', 'Expo 展示会', 'Tokyo Design Week 2026 東京デザイン週間'],
};
/** Every Japanese character the run's text holds (what the tools load the voices for). */
export const JP_TEST_CHARS = jpChars([...JP_TITLES.all, ...JP_TITLES.mixed, '小さな展示会のお知らせ', '入場無料・予約不要', '会場', '日時'].join('').replace(/./gu, (ch) => ch + verticalForm(ch)));

/** The slot set alone in some specs of the Japanese run (review R32 M8), by Math.floor(k / 2) % 16. */
const JP_ALONE: Record<number, 'title' | 'subtitle' | 'caption' | 'info'> = { 12: 'title', 13: 'subtitle', 14: 'caption', 15: 'info' };

/**
 * Spec i of the Japanese run: a title from JP_TITLES (all Japanese on even i, mixed on odd, unless `kind` says), every
 * slot on with a Japanese subtitle, info and caption on every third. One spec pair in four sets one slot alone (title,
 * subtitle, caption, info in turn, in Japanese; review R32 M8), except where `kind` or `vertical` is given (those
 * runs test the title).
 */
export function jpSpec(style: StyleId, format: Format, i: number, o: { kind?: 'all' | 'mixed'; vertical?: boolean | null; start?: number } = {}): Spec {
  const k = i + (o.start ?? 0), s = defaultSpec(seedSet(7000 + k));
  s.params = drawsNow(style);
  s.style = style; s.format = format; s.mode = k % 2 ? 'dark' : 'light';
  const kind = o.kind ?? (k % 2 ? 'mixed' : 'all'), list = JP_TITLES[kind];
  const t = structuredClone(DEFAULT_SLOTS);
  t.title.v = list[Math.floor(k / 2) % list.length];
  if (k % 3 === 0) { t.subtitle.v = '小さな展示会のお知らせ'; t.caption.v = '入場無料・予約不要'; t.info.v = [{ k: '会場', v: 'Lisboa' }, { k: '日時', v: '23 Nov 2026' }]; }
  const alone = o.vertical == null && o.kind == null ? JP_ALONE[Math.floor(k / 2) % 16] : undefined;
  if (alone) {
    t.subtitle.v = '小さな展示会のお知らせ'; t.caption.v = '入場無料・予約不要'; t.info.v = [{ k: '会場', v: 'Lisboa' }, { k: '日時', v: '23 Nov 2026' }];
    for (const sl of ['title', 'subtitle', 'info', 'caption'] as const) t[sl].on = sl === alone;
  }
  s.text = layersOf(t);
  if (o.vertical != null) s.params = { ...s.params, 'layout.vertical': o.vertical };
  return s;
}

/**
 * The lines of a text item as set: a vertical title's columns, else its runs grouped by baseline (a line set as more
 * than one run, side by side, is one line), left to right. Items of one letter (a tile per letter) have no lines.
 */
export function linesOf(t: TextItem): string[] {
  if (t.vertical) return t.vertical;
  const rows: { y: number; rs: { x: number; s: string }[] }[] = [];
  for (const r of t.runs) {
    if (!r.s) continue;
    const row = rows.find((q) => Math.abs(q.y - r.y) < t.size * 0.3 * (r.sy ?? 1));
    if (row) row.rs.push({ x: r.x, s: r.s }); else rows.push({ y: r.y, rs: [{ x: r.x, s: r.s }] });
  }
  return rows.map((q) => q.rs.sort((a, b) => a.x - b.x).map((r) => r.s).join(''));
}

/**
 * The rows of a title set one tile per letter (Postmodern's tile title, review R32 M10): its tile items grouped by the
 * row their centres sit on, each row's letters left to right. Read from the Scene; the Scene records nothing extra.
 */
export function tileRows(items: readonly Item[]): string[] {
  // the tiles in the order they were set (tile0, tile1, ...), per layer; a row ends where the next tile's centre lies
  // behind this one along the row's direction (the next row starts at the left again), whatever turn the page took
  const tiles = items.filter((t): t is TextItem => t.kind === 'text' && /^tile\d+$/.test(t.part) && !!t.xf);
  const byLayer = new Map<string, TextItem[]>();
  for (const t of tiles) { const k = `${t.slot}|${t.lid ?? ''}`; byLayer.set(k, [...(byLayer.get(k) ?? []), t]); }
  const out: string[] = [];
  for (const ts of byLayer.values()) {
    ts.sort((a, b) => Number(a.part.slice(4)) - Number(b.part.slice(4)));
    let row = '';
    ts.forEach((t, i) => {
      if (i) {
        const p = ts[i - 1].xf!, q = t.xf!, a = (p.rot + q.rot) / 2;
        if ((q.x - p.x) * Math.cos(a) + (q.y - p.y) * Math.sin(a) < 0) { out.push(row); row = ''; }
      }
      row += t.runs.map((r) => r.s).join('');
    });
    if (row) out.push(row);
  }
  return out;
}

/**
 * The title's characters as drawn are its text's (review R32 S5): every character of the layer, after the style's case
 * (compared without case) and in its vertical form where it has one, is in some title run as often as it is typed.
 * Spaces, GLUE and hyphens are not counted. Empty when every character is there; else the ones missing.
 */
export function missingChars(text: string, drawn: readonly TextItem[]): string {
  const norm = (x: string) => [...x.toUpperCase()].filter((ch) => !/[\s\u2060\-‐]/.test(ch)).map(verticalForm);
  const have = new Map<string, number>();
  for (const t of drawn) for (const q of t.runs) for (const ch of norm(q.s)) have.set(ch, (have.get(ch) ?? 0) + 1);
  let out = '';
  for (const ch of norm(text)) { const n = have.get(ch) ?? 0; if (n > 0) have.set(ch, n - 1); else out += ch; }
  return out;
}

export interface JpReport {
  count: number; fallbacks: number; vertical: number;
  /** Designs whose title the setting did not apply to (Raw clash, a pinned quarter turn: `layout.vertical` inert). */
  inert: number;
  /** Designs whose title was not drawn in full (flagged, shortened, or no title item). */
  unfit: { spec: Spec; why: string }[];
  /** Lines against the rule of 8.11. */
  breaks: { spec: Spec; line: string; why: string }[];
  failures: { spec: Spec; failures: Failure[] }[];
  /** Designs with a Japanese layer whose Scene lists no Japanese face, or a design with none that lists one. */
  faces: { spec: Spec; why: string }[];
}

/** A text item whose baseline runs up or down the page as drawn (its quad is on the page, any turn applied): on its side. */
export function onSide(t: TextItem): boolean {
  const [a, b] = t.quad, deg = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI) % 180;
  return Math.abs(deg - 90) < 20;
}
/**
 * R32 (spec 9.4): n designs of a style in a format with Japanese titles: 9.2 rules 1 to 5 on each; the title drawn in
 * full, in its box (not flagged, not shortened); no line or column against the rule of 8.11; the Scene names the
 * Japanese face it set Japanese in. `vertical` pins the setting (true: every title all Japanese, set vertically).
 */
export function runJapanese(m: Measure, o: { style: StyleId; format: Format; n?: number; start?: number; vertical?: boolean | null; kind?: 'all' | 'mixed' }, resolve?: Resolve): JpReport {
  const r: JpReport = { count: 0, fallbacks: 0, vertical: 0, inert: 0, unfit: [], breaks: [], failures: [], faces: [] };
  const n = o.n ?? 200;
  for (let i = 0; i < n; i++) {
    const s = jpSpec(o.style, o.format, i, { kind: o.vertical ? 'all' : o.kind, vertical: o.vertical ?? null, start: o.start });
    const { scene } = solve(s, m, resolve?.(s));
    r.count++;
    if (scene.layout === 'fallback') r.fallbacks++;
    const f = check(scene);
    if (f.length && r.failures.length < 50) r.failures.push({ spec: s, failures: f });
    const lead = slotsOf(s.text).title, titleId = s.text.find((L) => L.level === 'headline')?.id;
    const ts = scene.items.filter((i): i is TextItem => i.kind === 'text' && i.slot === 'title' && !i.extra);
    if (ts.some((t) => t.vertical)) r.vertical++;
    else if (scene.inert?.includes('layout.vertical')) r.inert++;
    // a vertical title is never under a quarter turn (review R32 S1)
    if (ts.some((t) => t.vertical) && scene.transform === 'quarter' && r.unfit.length < 50) r.unfit.push({ spec: s, why: 'vertical title under a quarter turn' });
    // an all-Japanese title set across never lies on its side in Swiss or Brutalist, unless Advanced pins Across or the
    // quarter turn (review bundle 14 S1)
    if ((o.style === 'swiss' || o.style === 'brutal') && lead.on && allJp(lead.v) && s.params['layout.vertical'] !== false && s.params['layout.transform'] !== 'quarter' && ts.some((t) => !t.vertical && onSide(t)) && r.unfit.length < 50) r.unfit.push({ spec: s, why: 'all-Japanese title on its side' });
    const miss = lead.on && ts.length ? missingChars(lead.v, ts) : '';
    const why = !lead.on ? '' : !ts.length ? 'no title drawn' : scene.flagged?.includes(titleId ?? '') ? 'title flagged' : ts.some((t) => t.runs.some((q) => q.s.includes('…'))) && !lead.v.includes('…') ? 'title shortened' : miss ? `title not drawn in full: ${miss} missing` : '';
    if (why && r.unfit.length < 50) r.unfit.push({ spec: s, why });
    // Postmodern Photocopy's subtitle strips: one of eight phrases or fewer is drawn in full (review bundle 14 S3)
    const sub = slotsOf(s.text).subtitle, strips = scene.items.filter((i): i is TextItem => i.kind === 'text' && i.slot === 'subtitle' && i.part.startsWith('strip'));
    if (strips.length && sub.on && hasJp(sub.v) && phrasesOf(wordsOf(sub.v)).length <= 8) {
      const gone = missingChars(sub.v, strips);
      if (gone && r.unfit.length < 50) r.unfit.push({ spec: s, why: `subtitle not drawn in full: ${gone} missing` });
    }
    const lines: { line: string; where: string }[] = [];
    for (const t of scene.items) {
      if (t.kind !== 'text') continue;
      // a tile per letter (Postmodern's tile title) is read by its rows below
      if (!t.vertical && t.runs.every((q) => [...q.s].length <= 1)) continue;
      for (const line of linesOf(t)) lines.push({ line, where: `${t.slot} ${t.part}` });
    }
    for (const line of tileRows(scene.items)) lines.push({ line, where: 'tile title' });
    for (const { line, where } of lines) {
      const b = badBreak(line);
      if (b && r.breaks.length < 50) r.breaks.push({ spec: s, line, why: `${where}: ${b}` });
    }
    const jpSet = scene.items.some((t) => t.kind === 'text' && t.runs.some((q) => hasJp(q.s)));
    const jpFaces = scene.faces.filter(isJpKey);
    if (jpSet && !jpFaces.length && r.faces.length < 20) r.faces.push({ spec: s, why: 'Japanese set, no Japanese face listed' });
  }
  return r;
}
