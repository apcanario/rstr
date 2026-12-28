/** layout(spec, measure) -> Scene. A solver: candidates from the layout stream, the first that passes 9.2 wins. */
import { isOwnCss, knowsAxes, ownName } from '../data/own';
import { byShare, defaultPairing, faceKey, facesOf, jpKey, pairingOf, PAIRINGS, ROLES, weightsOffered, withJp, withWeight, type Pairing } from '../data/pairings';
import { allJp, hasJp, jpChars, verticalForm } from './japanese';
import { formOf, type Form, type Mode } from '../data/palettes';
import { libraryPalette } from '../data/palettes/library';
import { servesTiles } from '../data/palettes/fields';
import { editionOf, paletteOffers } from './mood';
import { FORMATS } from './formats';
import { check, type Failure } from './invariants';
import type { Measure } from './measure';
import { counted, mix, pick, rng } from './rng';
import type { FontRef, GraphicItem, Item, Scene, TextItem } from './scene';
import { extrasOf, flagWeight, hasContent, pairsOf, slotsOf, stringOf, type Spec } from './spec';
import { layerBans, roomFor } from './parts/shared/layers';
import { STYLES } from './styles';
import { textArea, type PartCtx, type Plan } from './parts/types';
import { compose5, composeBase, composeFinish, photoPick, type Base } from './styles/compose';
import { photoOf } from './photo';
import { addMarks } from './marks';
import { applyColourEdits, repairForm } from './recolour';
import { editedForm, typeCap } from './controls';
import { addLogo, logoOf } from './logo';
import { tileColours } from './parts/shared/tiles';
import { slantOf, textRooms } from './parts/shared/constructivist';
import { letteringOf } from './parts/shared/punk';
import { fieldFills } from './parts/shared/destijl';
import { secondDraw } from './parts/shared/second';
import { ownList, ownPalette } from './own-palettes';

/** The design's own palettes: its style's palette part's list, or its second draw's (`ownList`). */
const palettesOf = (s: Spec) => ownList(s, STYLES[s.style].parts.palette.list);

export const CANDIDATES = 20;
/** Title cap per candidate: later candidates try a smaller title. */
const capFor = (k: number) => (k <= 0 ? 1 : [1, 0.85, 0.72, 0.6][Math.floor(k / 2) % 4]);

/**
 * The palette (pick, else the colour seed) in the spec's mode. A pick is looked up in the style's own list first, then
 * in the library (spec 5.1, the Any style switch of 10.3), whose forms carry their roles completed; the colour seed
 * draws from the style's own list, as before R29, unless a mood is set: then it draws from the whole library by the
 * energy's tags (5.1, 10.4, R30), the first of Simple's five proposed palettes (`paletteOffers`). De Stijl draws from its
 * own list under a mood too (8.14, RSTR-8).
 */
export function choosePalette(spec: Spec): Form {
  const list = palettesOf(spec), id = spec.pick.palette;
  const drawn = () => (spec.pick.mood && !secondDraw(spec, 'colour') ? paletteOffers(spec.seeds.colour, spec.pick.energy, 1, spec.style, editionOf(spec))[0] : undefined) ?? pick(rng(spec.seeds.colour), list);
  // a library palette picked that cannot serve Tiles (spec 8.12; one carried from another style under a mood, R39) reads
  // as unpicked there
  const lib = libraryPalette(id), usable = lib && (spec.style !== 'tiles' || servesTiles(lib)) ? lib : undefined;
  return formOf(ownPalette(spec, STYLES[spec.style].parts.palette.list, id) ?? usable ?? drawn(), spec.mode);
}
/**
 * The pairing the spec asks for: pick.pairing, else the type seed over the style's allowed list; in a style whose
 * type part reads a title weight (Swiss, spec 10.3 `type.weight`), and in each style for a person's own family (6.1),
 * its title at that weight where the family offers it. The weighted face is one the app must fetch, so the 4 s wait of spec 6 covers it (fonts.ts loads by face).
 */
export function choosePairing(spec: Spec): Pairing {
  return withJp(chooseLatin(spec), specJp(spec));
}
function chooseLatin(spec: Spec): Pairing {
  const list = PAIRINGS[spec.style];
  const p = pairingOf(spec.style, spec.pick.pairing, knowsAxes(spec)) ?? (secondDraw(spec, 'type') && list.some((q) => q.share) ? byShare(list, rng(spec.seeds.type)()) : pick(rng(spec.seeds.type), list));
  // the roles are read last: a weight can bring a face that the family had not (Raw's bold)
  return withDraws(spec, STYLES[spec.style].parts.type.titleWeight || (isOwnCss(p.display.family) && knowsAxes(spec)) ? atWeight(spec, p) : p);
}
function atWeight(spec: Spec, p: Pairing): Pairing {
  const q = withWeight(p, spec.params['type.weight'], knowsAxes(spec));
  // spec 7.1: under a finish other than Clean a light title weight (under 400) steps up one weight, to the next one
  // its family offers; it is done here, so the face the app fetches for the design is the stepped one (review R21 S8)
  if (q === p || spec.finish === 'clean' || q.display.weight >= 400) return q;
  const up = weightsOffered(q.display.family, knowsAxes(spec)).find((w) => w > q.display.weight);
  return up === undefined ? q : withWeight(p, up, knowsAxes(spec));
}

/**
 * The Japanese characters of the design's text (spec 8.11, R32): every layer that is on and has words, data pairs
 * included. Empty for a design with no Japanese: then no Japanese face is set or fetched.
 */
export function specJp(spec: Spec): string {
  const all = spec.text.filter(hasContent).map((L) => (L.level === 'data' ? pairsOf(L).map((p) => p.k + ' ' + p.v).join(' ') : stringOf(L))).join(' ');
  // an all-Japanese title may be set vertically (8.11): the vertical forms of its characters are drawn then
  const title = slotsOf(spec.text).title;
  // only where the style sets a vertical title and this one is (review R32 M4: not for every all-Japanese title)
  const vert = title.on && allJp(title.v) && !!STYLES[spec.style].parts.layout.verticalOf?.(spec);
  return jpChars(all + (vert ? [...title.v].map(verticalForm).join('') : ''));
}

/**
 * The pairing with the roles the spec's dialect sets text in beyond the drawn ones (spec 6, R25: Programme's and Now's
 * `labels`, Now's `narrow` and `wide`), so the app fetches their faces with the rest. The dialect comes from the picks
 * and the layout seed (`LayoutPart.dialectOf`): the pairing itself is the type seed's alone (9.3).
 */
export function withDraws(spec: Spec, p: Pairing): Pairing {
  const parts = STYLES[spec.style].parts, d = parts.layout.dialectOf?.(spec), roles = d ? parts.type.rolesOf?.[d] ?? [] : [];
  // Vaporwave's second draw sets its second line in a script (spec 8.4)
  if (spec.style === 'vapor' && secondDraw(spec, 'layout') && p.script) return { ...p, draws: ['script'] };
  // a ransom title of Punk / Zine is cut from six faces more; a scrawled one asks for none of them (8.17)
  if (spec.style === 'punk') return p.cut && letteringOf(spec) === 'ransom' ? { ...p, draws: ['cut'] } : p;
  const draws = roles.filter((r) => p[r]);
  return draws.length ? { ...p, draws } : p;
}

/**
 * What layout may use instead of the spec's own choice. The app sets `pairing` to the style's default when
 * the wanted pairing's fonts are not loaded (spec 6); the spec keeps the pairing it asked for.
 */
export interface Use { pairing?: string; }

/** The pairing to draw with: the wanted one if its fonts are available, else the style's default (spec 6). */
export function resolvePairing(spec: Spec, isAvailable: (p: Pairing) => boolean): Use {
  const want = choosePairing(spec);
  return { pairing: isAvailable(want) ? want.id : defaultPairing(spec.style).id };
}
/** The pairing to draw with in solve: the one asked for, or the default the app's font check gave, with its dialect's roles. */
function drawnWith(spec: Spec, want: Pairing, use: Use): Pairing {
  if (!use.pairing || use.pairing === want.id) return want;
  const p = pairingOf(spec.style, use.pairing);
  return p ? withJp(withDraws(spec, p), specJp(spec)) : want;
}

interface Built { items: Item[]; frame: string; transform: string; inert?: string[]; plan?: Plan; }
/** What every part of the spec's style is called with for candidate k (-1: the fallback). */
export function partCtx(spec: Spec, m: Measure, P: Form, T: Pairing, k: number, margin = STYLES[spec.style].margin): PartCtx {
  const [W, H] = FORMATS[spec.format];
  const story = spec.format === '9:16';
  const area = textArea(story, H, margin);
  // room kept at the foot of the text area for the layers beyond the slots (spec 8.6); none for a v1 design's four
  const extras = extrasOf(spec.text);
  const keep = extras.length && !STYLES[spec.style].parts.type.all ? roomFor(extras, STYLES[spec.style].parts.type.levels, W, W - 2 * margin, area.bot - area.top, k) : 0;
  const top = area.top, bot = area.bot - keep;
  const rf = rng(spec.seeds.layout);
  const rc = k > 0 ? rng(mix(spec.seeds.layout, k)) : null;
  return {
    spec, tx: slotsOf(spec.text), W, H, story, top, bot, m, P, T, rf, k, fallback: k < 0, cap: capFor(k) * typeCap(spec), keep, ...(keep ? { top0: area.top, bot0: area.bot } : {}), rg: counted(rng(spec.seeds.graphic)),
    cand<V>(list: readonly V[], safe?: V): V {
      const v = list[Math.floor(rf() * list.length)];
      if (k === 0) return v;
      if (k < 0 || !rc) return safe !== undefined ? safe : list[0];
      return list[Math.floor(rc() * list.length)];
    },
  };
}

function build(spec: Spec, m: Measure, P: Form, T: Pairing, k: number): Built | null {
  const r = compose5(STYLES[spec.style].parts, partCtx(spec, m, P, T, k));
  return r ? { items: r.items, frame: r.plan.frame, transform: r.plan.transform, inert: r.plan.inert, plan: r.plan } : null;
}

/**
 * Tiles (spec 8.12): the Scene's tiles from the plan and the fields the ground drew, and the counts of the modules drawn
 * (a photo module with no photo to draw counts as a graphic module, as it is drawn).
 */
function tilesOf(plan: Plan | undefined, items: Item[], P: Form, colourSeed: number): Pick<Scene, 'tiles' | 'modules'> {
  const tp = plan?.tiles;
  if (!tp) return {};
  const photoDrawn = new Set(items.filter((i): i is GraphicItem => i.kind === 'graphic' && i.name === 'photo' && i.tile !== undefined).map((i) => i.tile!));
  const cols = tileColours(tp.tiles, P, colourSeed);
  const tiles = tp.tiles.map((t, i) => {
    const kind = t.mod.kind === 'photo' && !photoDrawn.has(i) ? 'graphic' : t.mod.kind;
    return { r: t.r, kind, ...(t.mod.lid ? { lid: t.mod.lid } : {}), ...(t.mod.lead ? { lead: true } : {}), field: cols[i].field, text: cols[i].text };
  });
  // the counts as planned (spec 8.12: what the Modules control shows), a photo module with no photo still a photo module
  return { tiles, modules: { text: tp.tiles.filter((t) => ['title', 'statement', 'list', 'figure'].includes(t.mod.kind)).length, ...tp.counts } };
}

function sceneOf(spec: Spec, items: Item[], P: Form, T: Pairing, layoutName: string, measured: Map<string, FontRef>, frame: string, transform: string, inert?: string[], plan?: Plan): Scene {
  const [W, H] = FORMATS[spec.format];
  const all = new Map(measured);
  for (const i of items) if (i.kind === 'text') {
    const t = i as TextItem;
    all.set(faceKey(t.font), t.font);
    // the Japanese voice a run of Japanese is set in (spec 8.11) is a face the design draws with too
    if (t.font.jp && t.runs.some((r) => hasJp(r.s))) all.set(jpKey(t.font.jp), { family: t.font.jp.family, weight: t.font.jp.weight });
  }
  const fonts = [...new Set([...all.values()].map((f) => f.family))].sort();
  const faces = [...all.keys()].sort();
  const gs = items.filter((i): i is GraphicItem => i.kind === 'graphic' && i.layer !== 'ground');
  const graphics = [...gs.filter((g) => g.lead), ...gs.filter((g) => !g.lead)].map((g) => g.tag ?? g.name);
  const sc: Scene = { w: W, h: H, style: spec.style, format: spec.format, palette: P.id, pairing: T.id, layout: layoutName, frame, transform, graphics, ground: P.ground, items, fonts, faces };
  if (inert?.length) sc.inert = [...new Set(inert)].sort();
  const fl = flaggedOf(spec, items);
  if (fl.length) sc.flagged = fl;
  Object.assign(sc, tilesOf(plan, items, P, spec.seeds.colour));
  if (plan?.cv) { sc.angle = plan.cv.angle; sc.slant = slantOf(plan.cv.angle, plan.frame, items); if (sc.slant === 'level') sc.inert = [...new Set([...(sc.inert ?? []), 'layout.angle'])].sort(); if (plan.cv.split !== undefined) sc.split = plan.cv.split; if (logoOf(spec.logo?.id)) sc.rooms = textRooms(plan.cv); }
  if (plan?.ad) { sc.slant = plan.ad.frame; if (plan.ad.logo) sc.logoRoom = plan.ad.logo; }
  if (plan?.pk?.logo) sc.logoRoom = plan.pk.logo;
  if (plan?.ds) {
    const acc = fieldFills(plan.ds, P, spec.seeds.colour);
    sc.fields = plan.ds.fields.map((f, i) => ({ r: f.r, kind: f.kind, hold: f.hold, lids: f.lids, ...(f.lead ? { lead: true } : {}), accent: acc[i].accent, fill: acc[i].fill }));
    sc.lattice = { r: plan.ds.grid, pad: plan.ds.pad };
  }
  return sc;
}

/**
 * Text layers that are on, with words, and not drawn in full (spec 8.6: nothing is dropped silently): no item draws
 * them, or what is drawn was shortened (an ellipsis the words do not have). Their rows are flagged on the Text tab.
 */
export function flaggedOf(spec: Spec, items: Item[]): string[] {
  const out: string[] = [];
  for (const L of spec.text) {
    if (!hasContent(L)) continue;
    const its = items.filter((i): i is TextItem => i.kind === 'text' && i.lid === L.id);
    const words = L.level === 'data' ? pairsOf(L).map((p) => p.k + ' ' + p.v).join(' ') : stringOf(L);
    if (!its.length || (!words.includes('…') && its.some((i) => i.runs.some((r) => r.s.includes('…'))))) out.push(L.id);
  }
  return out;
}

/**
 * Faces a Scene measured with or drew that are not loaded (spec 6): must always be empty. Tested by face, not
 * family, because canvas silently substitutes a near weight or a synthetic italic for a face it lacks.
 */
export function unloadedFaces(sc: Scene, isLoaded: (key: string) => boolean): string[] {
  return sc.faces.filter((k) => !isLoaded(k));
}

export interface Solved { scene: Scene; tried: number; failures: Failure[]; }

/** Every weight the pairings list for a family (upright or italic): the faces fonts.ts can load for it. */
export function weightsOf(family: string, italic = false): number[] {
  const out = new Set<number>();
  for (const list of Object.values(PAIRINGS)) for (const p of list) for (const k of ROLES) {
    const f = p[k];
    if (f && f.family === family && !!f.italic === italic) out.add(f.weight);
  }
  return [...out].sort((a, b) => a - b);
}

/**
 * Spec 7.1: with a finish other than Clean, text set in a light weight (under 400) steps up one weight: to the next
 * weight in `weights` for its family (solve passes the weights the pairing itself draws with, so the stepped face is
 * one the app loaded with it; review R7 M7). With none above it, the weight stays. Every pairing of the list sets its
 * own faces at 400 or more, so this changes none of them; a light title weight picked with `type.weight` is stepped
 * earlier, in choosePairing, to the next weight its family offers (review R21 S8).
 */
export function stepLight(T: Pairing, finish: Spec['finish'], weights: (family: string, italic?: boolean) => number[] = weightsOf, keep: readonly string[] = []): Pairing {
  if (finish === 'clean') return T;
  let changed = false;
  const out: Pairing = { ...T };
  for (const k of ROLES) {
    const f = T[k];
    if (keep.includes(k)) continue;
    if (!f || f.weight >= 400) continue;
    const up = weights(f.family, !!f.italic).find((w) => w > f.weight);
    if (up != null) { out[k] = { ...f, weight: up } as never; changed = true; }
  }
  return changed ? out : T;
}

/**
 * Every form of every palette of the style, the one in use first: light and dark of each, so neither the
 * colour seed nor the mode can move a box. A palette the style does not list (the library, spec 5.1) is checked in its
 * other mode too, second (R30, Carried R29 from review R29 M3): Light/Dark on a library palette moves no box either.
 */
function formsFor(spec: Spec, P: Form): Form[] {
  const modes: Mode[] = spec.mode === 'dark' ? ['dark', 'light'] : ['light', 'dark'];
  const all = modes.flatMap((md) => palettesOf(spec).map((p) => formOf(p, md)));
  const lib = isForeign(spec, P) ? libraryPalette(P.id) : undefined;
  const other = lib ? [formOf(lib, P.mode === 'dark' ? 'light' : 'dark')] : [];
  return [P, ...other, ...all.filter((q) => !(q.id === P.id && q.mode === P.mode))];
}
/** A palette the style does not list itself (spec 5.1: a library palette), whose text is repaired from its own colours. */
const isForeign = (spec: Spec, Q: Form): boolean => !palettesOf(spec).some((p) => p.id === Q.id);

/** Times a candidate is solved again after a layer's place failed in another form (Carried R12 from R17). */
const BAN_TRIES = 24;

/**
 * True if these items pass 9.2 for the form in use and rule 4 for every other form of the style. A text layer placed
 * in one form and failing in another is banned from that place by the placer (`layerBans`), and the candidate is
 * solved again, so a second layer's room is checked in every palette and mode before it is taken.
 */
function passesAll(spec: Spec, m: Measure, P: Form, T: Pairing, k: number, name: string, measured: Map<string, FontRef>): { first: Scene | null; failures: Failure[] } {
  for (let i = 0; ; i++) {
    const b0 = layerBans();
    const r = passesOnce(spec, m, P, T, k, name, measured);
    if (r.first || layerBans() === b0 || i >= BAN_TRIES) return r;
  }
}

function passesOnce(spec: Spec, m: Measure, P: Form, T: Pairing, k: number, name: string, measured: Map<string, FontRef>): { first: Scene | null; failures: Failure[] } {
  let first: Scene | null = null;
  const forms = formsFor(spec, P);
  const unfit = { first: null, failures: [{ rule: 0, part: '-', msg: 'text does not fit' }] };
  // with a photo, its place is chosen once for every form (spec 9.3, review R12 E1): each form is set up to the
  // photo, the photo's role, placement and plates are picked over all of them, then each form is finished with it
  let built: (Built | null)[] | null = null;
  if (photoOf(spec.photo?.id) && !STYLES[spec.style].parts.graphics.ownPhoto) {
    const parts = STYLES[spec.style].parts, bases: Base[] = [];
    for (const Q of forms) {
      const b = composeBase(parts, partCtx(spec, m, Q, T, k));
      if (!b) return unfit;
      bases.push(b);
    }
    // the photo's place is picked over the style's own forms only (R30): a library palette (5.1) does not move it, so
    // the colour seed, which under a mood draws from the library, moves no box (9.3); its text over the photo is
    // repaired from its own colours below, as all its text is
    const own = bases.filter((_, i) => !isForeign(spec, forms[i]));
    const pick = photoPick(own.length ? own : bases);
    if (!pick) return { first: null, failures: [{ rule: 4, part: 'photo', msg: 'text over the photo fails in some form' }] };
    built = bases.map((b) => { const r = composeFinish(b, pick); return { items: r.items, frame: r.plan.frame, transform: r.plan.transform, inert: r.plan.inert, plan: r.plan }; });
  }
  for (const [qi, Q] of forms.entries()) {
    const r = built ? built[qi] : build(spec, m, Q, T, k);
    if (!r) return unfit;
    let sc = sceneOf(spec, r.items, Q, T, name, measured, r.frame, r.transform, r.inert, r.plan);
    // a palette the style does not list (the library, spec 5.1), in either mode: text under contrast is repaired from
    // its own colours
    if (isForeign(spec, Q)) sc = repairForm(sc, Q).scene;
    const f = check(sc, Q === P ? [1, 2, 3, 4, 5] : [4]);
    if (f.length) return { first: null, failures: f };
    if (!first) first = sc;
  }
  return { first, failures: [] };
}

/**
 * A candidate passes only if it passes for every form (light and dark) of every palette of the style: so
 * the colour seed can never move a box (9.3), and switching mode keeps the layout. The fallback keeps the frame and shortens text to fit. A picked layout or motif
 * the fallback cannot carry is dropped (layout first, then motif), so the fallback always passes.
 */
export function solve(spec: Spec, m0: Measure, use: Use = {}): Solved {
  const r = solveIn(spec, m0, use);
  // a person's own font can be of any width (spec 6.1): where it breaks a rule or loses words that the style's default
  // holds, the default draws the design; the Scene names it, and the app says so
  if (!ownName(r.scene.pairing)) return r;
  const lost = flagWeight(spec.text, r.scene.flagged ?? []), broken = r.scene.layout === 'fallback' && check(r.scene).length > 0;
  if (!lost && !broken) return r;
  const other = solveIn(spec, m0, { pairing: defaultPairing(spec.style).id });
  return broken || flagWeight(spec.text, other.scene.flagged ?? []) < lost ? other : r;
}
function solveIn(spec: Spec, m0: Measure, use: Use): Solved {
  const P = choosePalette(spec);
  // the pairing asked for (at its title weight), unless the app's font check gave another (the default, spec 6)
  const want = choosePairing(spec);
  const T0 = drawnWith(spec, want, use);
  // a light face steps up to a weight the pairing itself draws with, so the stepped face is loaded with it
  // a title weight picked with type.weight was stepped already, in choosePairing (review R21 S8): it is kept
  const own = pairingOf(spec.style, want.id, knowsAxes(spec));
  const keep = T0 === want && own && own.display.weight !== want.display.weight ? ['display', 'heavy'] : [];
  const T = stepLight(T0, spec.finish, (family, italic = false) => [...new Set(facesOf(T0).filter((f) => f.family === family && !!f.italic === italic).map((f) => f.weight))].sort((a, b) => a - b), keep);
  // every face layout measures with is recorded on the Scene, so a test can prove none was a fallback
  const measured = new Map<string, FontRef>();
  const met = new Set<FontRef>();
  const m: Measure = (s, f, px, tr) => { if (!met.has(f)) { met.add(f); measured.set(faceKey(f), f); } return m0(s, f, px, tr); };
  let last: Failure[] = [];
  // the marks layer (spec 7.2) goes on the Scene that passed, after text and graphics, in free space only;
  // its micro labels are measured like any text, so their face is recorded with the rest
  // this design's edited colours (spec 5) go on last, marks included: neither the layout nor the marks see them
  // the logo (spec 8.10) last of all: it takes room the text, the graphics and the marks leave, in the edited colours
  const done = (sc: Scene): Scene => addLogo(applyColourEdits(withMarks(sc), P, spec), spec, editedForm(P, spec));
  const withMarks = (sc: Scene): Scene => {
    const out = addMarks(sc, spec, m, P);
    if (out === sc) return sc;
    const faces = new Set(sc.faces);
    for (const [k, f] of measured) if (!faces.has(k)) { faces.add(k); if (!sc.fonts.includes(f.family)) out.fonts = [...out.fonts, f.family].sort(); }
    return { ...out, faces: [...faces].sort() };
  };
  // with layers beyond the four slots (spec 8.6), a candidate that flags a layer is kept only as a stand-by: a later
  // one that draws every layer wins, else the one whose flags weigh least (a flagged caption weighs less than a flagged
  // headline: the lowest levels give way first, review R17 S1). A v1 design's four slots never flag here.
  // (not where the type part sets every layer itself, Tiles: its plan chose the tiling from the words alone, spec 8.12,
  // so a flag a pairing's faces cause never sends the solver to another tiling, and the type seed moves no tile, 9.3)
  const many = extrasOf(spec.text).length > 0 && !STYLES[spec.style].parts.type.all;
  let best: { sc: Scene; k: number; n: number } | null = null;
  for (let k = 0; k < CANDIDATES; k++) {
    if (many && best) {
      const pre = build(spec, m, P, T, k);
      if (!pre || flagWeight(spec.text, flaggedOf(spec, pre.items)) >= best.n) continue;
    }
    const r = passesAll(spec, m, P, T, k, 'c' + k, measured);
    if (r.first) {
      const n = many ? flagWeight(spec.text, r.first.flagged ?? []) : 0;
      if (!n) return { scene: done(r.first), tried: k + 1, failures: [] };
      if (!best || n < best.n) best = { sc: r.first, k, n };
      continue;
    }
    last = r.failures;
  }
  if (best) return { scene: done(best.sc), tried: best.k + 1, failures: [] };
  const tries: Spec[] = [spec];
  if (spec.pick.layout) tries.push({ ...spec, pick: { ...spec.pick, layout: null } });
  if (spec.pick.motif) tries.push({ ...spec, pick: { ...spec.pick, layout: null, motif: null } });
  for (const s of tries.slice(0, -1)) {
    const r = passesAll(s, m, P, T, -1, 'fallback', measured);
    if (r.first) return { scene: done(r.first), tried: CANDIDATES + 1, failures: last };
  }
  const r = build(tries[tries.length - 1], m, P, T, -1);
  let fb = sceneOf(spec, r?.items ?? [], P, T, 'fallback', measured, r?.frame ?? '', r?.transform ?? 'none', r?.inert, r?.plan);
  // a library palette (spec 5.1) is repaired here too, as in every candidate (review R29 M6); an own palette never is
  if (!palettesOf(spec).some((p) => p.id === P.id)) fb = repairForm(fb, P).scene;
  return { scene: done(fb), tried: CANDIDATES + 1, failures: last };
}

/**
 * One candidate of `solve` alone (k from 0), for the proof: the failures that stopped it (rule 0: the text did not fit),
 * or none where it passed, and the layout it drew where it built (review R27 S6: which candidate fails, on which rule).
 */
export function candidate(spec: Spec, m0: Measure, use: Use, k: number): { frame: string | null; failures: Failure[] } {
  const P = choosePalette(spec), want = choosePairing(spec), T0 = drawnWith(spec, want, use);
  const own = pairingOf(spec.style, want.id, knowsAxes(spec));
  const keep = T0 === want && own && own.display.weight !== want.display.weight ? ['display', 'heavy'] : [];
  const T = stepLight(T0, spec.finish, (family, italic = false) => [...new Set(facesOf(T0).filter((f) => f.family === family && !!f.italic === italic).map((f) => f.weight))].sort((a, b) => a - b), keep);
  const b = build(spec, m0, P, T, k);
  const r = passesAll(spec, m0, P, T, k, 'c' + k, new Map());
  return { frame: b?.frame ?? null, failures: r.first ? [] : r.failures };
}

export function layout(spec: Spec, m: Measure, use: Use = {}): Scene {
  return solve(spec, m, use).scene;
}
