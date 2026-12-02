/**
 * Swiss graphics (spec 8.0, 8.1): the field of colour where the layout gives one, then the first graphic in the
 * box layout gave it, its parameters drawn across their whole ranges; about six rolls in ten cut a second graphic
 * into it (a disc, a column, a band, or inside a block), on a plate of ground, ink or accent; about one in ten
 * adds a third. Everything from the graphic stream, so it never moves text.
 *
 * Rules from the tuning pass (docs/tuning-R5.md): a cut-in never sits under the text panel (review R13 item 3);
 * a shape (disc, numeral, blocks, crosshairs) under a full-bleed panel is placed in the part the panel leaves
 * free, on an accent plate; a band keeps a module clear of the panel; crosshairs keep their marks off a disc
 * cut-in; the disc is never cut into a disc (it would be clipped flat, review bundle 1 S2); a
 * cut-in's plate is never the colour the first graphic sits on (it would only erase it); a shape stands in front
 * of its cut-ins; a column or band covers at most 60% of the graphic; blocks with a disc cut in draw no disc of
 * their own (review R5 S6); blocks in a box over a third of the page fill two cells or more (review R5 M5).
 */
import type { Form } from '../../../data/palettes/types';
import type { Rect } from '../../geom';
import { GRAPHICS, prepare } from '../../graphics';
import { SWISS_RENDERS, allowRender } from '../../graphics/shade';
import { FILLS, blockCells } from '../../graphics/blocks';
import { discGeom } from '../../graphics/disc';
import { chooseParams, clampTo, lerpRange, paramKey } from '../../graphics/params';
import { fieldParams, isTopoFamily, type FieldSpec } from '../../graphics/field';
import { SECTION_MIN_STRIP } from '../../graphics/sections';
import { mkGraphic, mkRect } from '../../items';
import { mix, pick, rng } from '../../rng';
import type { GraphicItem, Item } from '../../scene';
import { fieldColour } from '../shared/field';
import type { GraphicsPart, PartCtx, Plan } from '../types';
import { cutControls, fieldControls } from '../../controls';
import { allowedOf } from '../../elements';
import { rectQuad, xfQuad } from '../../geom';
import { dialectAfter, dialectGraphics } from './swiss-dialects';
import { BASEL_GRAPHICS, NOW_GRAPHICS } from './swiss-lists';

/** Zurich as R5 built it: the twelve graphics before R22. */
export const SWISS_GRAPHICS_R5: readonly string[] = ['topo', 'blocks', 'bars', 'dots', 'disc', 'lines', 'rules', 'numeral', 'crosshairs', 'lattice', 'rings', 'waves'];
/** The ten constructed graphics R22 adds to Swiss (spec 8.0). */
export const SWISS_GRAPHICS_R22: readonly string[] = ['gradgrid', 'shade', 'arcs', 'rays', 'quarter', 'tri', 'steps', 'squares', 'moire', 'overprint'];
/** The four topography graphics R23 adds (spec 8.0 Topography). */
export const SWISS_GRAPHICS_R23: readonly string[] = ['ridges', 'flow', 'relief', 'sections'];
/** The one graphic R24 adds (spec 8.1: `arrow` joins the Swiss list). */
export const SWISS_GRAPHICS_R24: readonly string[] = ['arrow'];
/** Zurich, as built (spec 8.1): the twelve of R5, the ten constructed graphics of R22, the four of R23 and arrow (R24): 27. */
export const SWISS_GRAPHICS: string[] = [...SWISS_GRAPHICS_R5, ...SWISS_GRAPHICS_R22, ...SWISS_GRAPHICS_R23, ...SWISS_GRAPHICS_R24];
/**
 * The first graphic is drawn from the list with topo three times over (R23): Pedro asked for more emphasis on
 * topography (spec 8), and with one chance in 26 its seven renders would not all show in 300 shuffles.
 */
export const TOPO_WEIGHT = 3;
/**
 * The list the graphic stream picks from: SWISS_GRAPHICS, or SWISS_GRAPHICS_R5 while the smoke's Glitch comparison
 * with the R7 build runs (`swissBefore22`, review R22 M1: by name, and no exported list is changed).
 */
let PICK: readonly string[] = SWISS_GRAPHICS;
/**
 * For the smoke's Glitch comparison with the R7 build only (api.ts `graphic.before22`); never called by the app. With
 * the R5 list nothing of R23 is drawn either: no topo weight, no field (topo draws as R5 did), no numeral rule.
 */
export const swissBefore22 = (on: boolean) => { PICK = on ? SWISS_GRAPHICS_R5 : SWISS_GRAPHICS; };
/** Graphics that read as a field, so they may be drawn reversed out of a plate (shapes are, beside a panel). */
const FIELDS = ['topo', 'dots', 'lines', 'bars', 'rules', 'lattice', 'rings', 'waves', 'gradgrid', 'arcs', 'rays', 'quarter', 'steps', 'moire', 'ridges', 'flow', 'relief'];
/** No figures on a map (spec 8.0 Topography): the numeral (one huge figure) is never drawn with a topo family graphic. */
export const NO_FIGURES = 'numeral';
/**
 * A graphic's parameters as Swiss may draw them: `shade` only in steps, halftone or line screen (spec 8.1: a blend only
 * in Now, R25). A render value set by hand that Swiss does not allow is moved to one it does.
 */
export const swissParams = (name: string, p: Record<string, number>): Record<string, number> =>
  name === 'shade' ? { ...p, render: allowRender(p.render ?? GRAPHICS.shade.params.render.def, SWISS_RENDERS) } : p;
/** Library ranges Swiss draws less of (review R22 S2): shade's renders (SWISS_RENDERS, contiguous from steps). */
export const SWISS_RANGES: Record<string, Record<string, [number, number]>> = { shade: { render: [Math.min(...SWISS_RENDERS), Math.max(...SWISS_RENDERS)] } };
/** Graphics that read as one shape: under a panel they go where the panel leaves room. */
const SHAPES = ['disc', 'numeral', 'blocks', 'crosshairs'];
export const CUTS = ['disc', 'column', 'band', 'block'] as const;
type Role = 'accent' | 'ink' | 'ground';

/** The graphic's three colours on a plate of one colour: a loud colour, a second mark colour and the colour it cuts with. */
export function coloursOnHex(P: Form, g: string): Record<string, string> {
  const a = [P.accent, P.ink, P.ground].find((x) => x !== g) ?? P.ink;
  return { a, ink: [P.ink, P.ground, P.accent].find((x) => x !== g && x !== a) ?? a, bg: g };
}
const coloursOn = (P: Form, plate: Role | null) => coloursOnHex(P, plate ? P[plate] : P.ground);
const fillsOf = (C: Record<string, string>, plate?: string) => [...new Set([...Object.values(C), ...(plate ? [plate] : [])])];

const area = (r: Rect) => Math.max(0, r.w) * Math.max(0, r.h);
const clip = (r: Rect, b: Rect): Rect => {
  const x = Math.max(r.x, b.x), y = Math.max(r.y, b.y);
  return { x, y, w: Math.min(r.x + r.w, b.x + b.w) - x, h: Math.min(r.y + r.h, b.y + b.h) - y };
};
/** The largest part of V left free by B: above, below, left or right of it (V itself if they do not meet). */
export function freeOf(V: Rect, B?: Rect): Rect {
  if (!B) return V;
  const I = clip(V, B);
  if (I.w <= 0 || I.h <= 0) return V;
  const parts: Rect[] = [
    { x: V.x, y: V.y, w: V.w, h: I.y - V.y },
    { x: V.x, y: I.y + I.h, w: V.w, h: V.y + V.h - I.y - I.h },
    { x: V.x, y: V.y, w: I.x - V.x, h: V.h },
    { x: I.x + I.w, y: V.y, w: V.x + V.w - I.x - I.w, h: V.h },
  ];
  return parts.sort((p, q) => area(q) - area(p))[0];
}

type Shape = (typeof CUTS)[number];

/** A figure on a map (spec 8.0): the numeral with a topo family graphic, either way round. A hand pick of one is not drawn (review R23 M2). */
export const figureOnMap = (a: string, b: string) => (isTopoFamily(a) && b === NO_FIGURES) || (a === NO_FIGURES && isTopoFamily(b));

/**
 * The first cut-in's graphic and shape set by hand (spec 10.3 Graphic: the second graphic picker and how it is cut
 * in): `graphics.second` and `graphics.cutShape`, where they are of the style's lists and the second is not the first.
 */
export function pinnedCut(params: Record<string, unknown>, first: string, list: readonly string[] = PICK, cuts: readonly string[] = CUTS): { name: string | null; shape: string | null } {
  const n = params['graphics.second'], sh = params['graphics.cutShape'];
  return {
    name: typeof n === 'string' && list.includes(n) && n !== first && !(list === SWISS_GRAPHICS && figureOnMap(first, n)) ? n : null,
    shape: typeof sh === 'string' && cuts.includes(sh) ? sh : null,
  };
}
/** One graphic cut into the first: which, its shape, the plate role it sits on, its box, its parameters. */
export interface Cut { name: string; shape: Shape; role: Role; box: Rect; params: Record<string, number>; }
/** Everything Swiss graphics decides, in stream order, before any item is made. */
export interface SwissDraw {
  first: string; reversed: boolean; params: Record<string, number>; box: Rect; /** cut-ins decided (0, 1 or 2) */ drawn: number; cuts: Cut[]; /** the topo family's field (R23) */ field?: FieldDraw;
  /** Swiss `bands` (R24): each field's colour role, in the plan's order, and the graphic of a second field. */
  fields?: Role[];
  second?: { name: string; params: Record<string, number>; box: Rect };
  /** Advanced controls this draw ignores (spec 10.3); the part's `place` adds them to the plan (review R24 M7). */
  inert?: string[];
}

/**
 * Where a construction grows from (spec 8.1 `centre`, `corner`): the plan's anchor written into the parameters that
 * place it (a centre, a quarter fan, the side steps grow from), unless Advanced pinned them.
 */
export function anchored(name: string, p: Record<string, number>, plan: Plan, params: Record<string, unknown>): Record<string, number> {
  const A = plan.anchor;
  if (!A) return p;
  const G = GRAPHICS[name], out = { ...p };
  const set = (k: string, v: number) => { if (G.params[k] && typeof params[paramKey(name, k)] !== 'number') out[k] = clampTo(G.params[k], v); };
  if (['arcs', 'rays', 'disc', 'squares'].includes(name)) { set('cx', A.x); set('cy', A.y); }
  const corner = (A.x === 0 || A.x === 1) && (A.y === 0 || A.y === 1);
  if (name === 'rays' && corner) set('fan', 2);
  if (name === 'steps' && corner) set('side', A.y >= 1 ? 0 : 2);
  return out;
}

/** The graphics the design may draw (spec 8.0 Elements): the style's list, narrowed by `pick.elements`. */
export const swissAllowed = (spec: { pick: { elements?: string[] | null } }): string[] => allowedOf(spec.pick.elements, PICK);

/**
 * The combination rule (spec 8.0, 8.1), pure on the graphic stream: the first graphic and its parameters,
 * whether it is reversed out of an accent plate, how many cut in, and each cut's graphic, shape, plate and box.
 * `block` is a cut shape only for the first cut into `blocks`. Null when the layout gave no graphic box.
 */
export function swissDraw(c: PartCtx, plan: Plan, list: readonly string[] = PICK, paramsFor: (name: string, p: Record<string, number>) => Record<string, number> = swissParams): SwissDraw | null {
  const { spec, rg } = c, MR0 = plan.boxes.graphic, mod = plan.module, M = plan.margin, panel = plan.boxes.panel;
  if (!MR0) return null;
  const r23 = PICK === SWISS_GRAPHICS;
  // the Elements filter (spec 8.0): the first, second and third graphic only from it; a motif picked by hand wins
  // (a dialect draws from its own list, spec 8.1, R25: Now)
  const allowed = allowedOf(spec.pick.elements, list), hand = !!spec.pick.motif && PICK.includes(spec.pick.motif);
  if (!allowed.length && !hand) return null;
  // a constructive layout builds from its own graphics where the filter leaves any (spec 8.1); else from the filter
  const own = plan.graphics ? allowed.filter((n) => plan.graphics!.includes(n)) : [];
  const base = own.length ? own : allowed;
  const pool = r23 && !own.length && base.includes('topo') ? [...base, ...Array(TOPO_WEIGHT - 1).fill('topo')] : base;
  const first = hand ? spec.pick.motif! : pick(rg, pool.length ? pool : list);
  // a shape beside a full-bleed panel sits on an accent plate, so the page is not left a field of bare ground (tuning)
  const reversed = (rg() < 0.3 && FIELDS.includes(first)) || (!!panel && SHAPES.includes(first));
  const p1 = anchored(first, paramsFor(first, chooseParams(GRAPHICS[first], spec.params, rg)), plan, spec.params);
  // the visible part of the graphic's box: inside the page, and out of the text panel's rows or columns; a box in a
  // frame of its own (diagonal) is the part of the page on its side of the axis, so the whole box counts
  const pg = plan.page;
  const V = plan.gframe ? MR0 : freeOf(clip(MR0, pg), panel);
  // a shape goes where the panel leaves room, out to the canvas edge the graphic's box reaches (a tilted page bleeds)
  const VB = freeOf(MR0, panel);
  const MR = panel && SHAPES.includes(first) && V.w >= mod && V.h >= mod ? VB : MR0;
  // blocks rolls only the patterns that fill two cells or more: one filled cell of three left the box mostly ground
  // (review R5 M5, which asked this for boxes over a third of the page; the tuning pass found it in smaller boxes
  // too); the single fills stay for pins and Advanced
  if (first === 'blocks' && typeof spec.params[paramKey('blocks', 'fill')] !== 'number' && FILLS[p1.fill].filter(Boolean).length < 2) {
    const two = FILLS.map((f, i) => (f.filter(Boolean).length >= 2 ? i : -1)).filter((i) => i >= 0);
    p1.fill = two[p1.fill % two.length];
  }
  const out: SwissDraw = { first, reversed, params: p1, box: MR, drawn: 0, cuts: [] };
  // bands (spec 8.1): each field's colour, never the text field's nor its neighbour's where the palette has another;
  // a second field may carry a graphic of its own
  if (plan.fields) {
    const F = plan.boxes.field, textHex = F ? fieldColour(c.P) : c.P.ground, order: Role[] = ['accent', 'ink', 'ground'];
    const start = Math.floor(rg() * 3);
    out.fields = [];
    for (let i = 0; i < plan.fields.length; i++) {
      const prev = i > 0 ? c.P[out.fields[i - 1]] : null, turn = order.map((_, j) => order[(start + i + j) % 3]);
      const role = turn.find((r) => c.P[r] !== textHex && c.P[r] !== prev) ?? turn.find((r) => c.P[r] !== textHex) ?? turn[0];
      out.fields.push(role);
    }
    // the one field left without a graphic is a flat accent where the accent is neither the text field's colour nor a
    // neighbour's (review R24 S3)
    const flat = plan.fields.findIndex((f) => f !== MR0 && f !== plan.boxes.graphic2);
    if (flat >= 0 && c.P.accent !== textHex && [flat - 1, flat + 1].every((j) => j < 0 || j >= out.fields!.length || c.P[out.fields![j]] !== c.P.accent)) out.fields[flat] = 'accent';
    out.reversed = false;
  }
  // the topo family's one height field (R23), whatever else happens below (a stream of its own, so nothing moves)
  if (r23) out.field = fieldDraw(c, plan);
  // how many cut in: Advanced sets it, else the stream (about 6 in 10 one, 1 in 10 two)
  const u = rg(), set = spec.params['graphics.cut'], pin = pinnedCut(spec.params, first);
  out.drawn = typeof set === 'number' ? Math.max(0, Math.min(2, Math.round(set))) : u < 0.1 ? 2 : u < 0.62 ? 1 : 0;
  // a second graphic or a cut shape picked by hand (spec 10.3) is cut in: at least one, unless Advanced set none
  if ((pin.name || pin.shape) && typeof set !== 'number') out.drawn = Math.max(1, out.drawn);
  // a box too small to cut into takes no cut-in (the rest below still applies: the field, a second graphic)
  const room = V.w >= mod && V.h >= mod;
  // there the cut-in controls change nothing: they are not shown (spec 10.3)
  if (!room) out.inert = ['graphics.cut', 'graphics.second', 'graphics.cutShape'];
  // the colour the first graphic sits on: a cut-in plate of that colour would only erase it, so it takes another
  const F = plan.boxes.field, fcx = MR.x + MR.w / 2, fcy = MR.y + MR.h / 2;
  const fi = plan.fields && out.fields ? plan.fields.indexOf(MR0) : -1;
  const under = fi >= 0 ? c.P[out.fields![fi]] : F && fcx >= F.x && fcx <= F.x + F.w && fcy >= F.y && fcy <= F.y + F.h ? fieldColour(c.P) : reversed ? c.P.accent : c.P.ground;
  const roles = (['accent', 'ink', 'ground'] as Role[]).filter((r) => c.P[r] !== under);
  const used = new Set([first]);
  for (let k = 0; room && k < out.drawn; k++) {
    // no figures on a map (spec 8.0): no numeral with a topo family graphic, either way round
    const map = [...used].some(isTopoFamily), fig = used.has(NO_FIGURES);
    const cands = allowed.filter((n) => !(r23 && ((map && n === NO_FIGURES) || (fig && isTopoFamily(n)))));
    // a filter of one may cut the graphic into itself with other parameters (spec 8.0)
    const fresh = cands.filter((n) => !used.has(n));
    let name = pick(rg, fresh.length ? fresh : cands.length ? cands : [first]);
    // the first cut-in's graphic and shape picked by hand win (the stream is read as it would be, so nothing else moves)
    if (k === 0 && pin.name) name = pin.name;
    used.add(name);
    // in a frame of its own (diagonal) a cut runs along the axis, as a band
    const shapes = plan.gframe ? (['band'] as Shape[]) : CUTS.filter((s) => (s !== 'block' || (first === 'blocks' && k === 0)) && (s !== 'disc' || name !== 'disc'));
    let shape = pick(rg, shapes);
    if (k === 0 && pin.shape && (shapes as readonly string[]).includes(pin.shape)) shape = pin.shape as Shape;
    const role = pick(rg, roles.length ? roles : (['accent', 'ink', 'ground'] as Role[]));
    const a = rg(), b = rg(), mm = Math.min(V.w, V.h);
    let box: Rect;
    if (shape === 'disc' && first === 'blocks') {
      // into blocks the disc goes where the blocks' own disc was, in the largest cell (review R5 S6: an eclipse
      // beside it read as a mistake, and with the blocks' disc gone the cell was left bare)
      let big = clip(blockCells(MR, { sx: p1.sx, sy: p1.sy, side: p1.side }, mod).sort((p, q) => q.w * q.h - p.w * p.h)[0], V);
      if (big.w < mod / 2 || big.h < mod / 2) big = V;
      const r = Math.min(big.w, big.h) * (0.3 + a * 0.15);
      rg();
      box = { x: big.x + big.w / 2 - r, y: big.y + big.h / 2 - r, w: 2 * r, h: 2 * r };
    } else if (shape === 'disc') {
      const r = mm * (0.18 + a * 0.3);
      box = { x: V.x + r + (V.w - 2 * r) * b, y: V.y + r + (V.h - 2 * r) * rg(), w: 0, h: 0 };
      box = { x: box.x - r, y: box.y - r, w: 2 * r, h: 2 * r };
    } else if (shape === 'column') {
      const cols = Math.max(1, Math.round((V.w - 2 * M) / mod)), cw = 1 + Math.floor(a * Math.min(3, cols));
      const c0 = Math.floor(b * Math.max(1, cols - cw + 1));
      const x = Math.max(V.x, M + c0 * mod);
      // never more than 60% of what shows of the first graphic, so the cut never hides it (tuning)
      box = { x, y: V.y, w: Math.max(mod * 0.5, Math.min(cw * mod, V.x + V.w - x, V.w * 0.6)), h: V.h };
    } else if (shape === 'band') {
      // a band keeps one module clear of a text panel above or below it, so no sliver of the first graphic is
      // left between them (review bundle 2 M1)
      let y0 = V.y, y1 = V.y + V.h;
      if (panel && panel.x < V.x + V.w && panel.x + panel.w > V.x) {
        if (panel.y >= V.y + V.h - 1 && y1 - y0 > 3 * mod) y1 -= mod;
        if (panel.y + panel.h <= V.y + 1 && y1 - y0 > 3 * mod) y0 += mod;
      }
      const h = Math.min((y1 - y0) * 0.6, Math.max(mod, Math.round(((y1 - y0) * (0.18 + a * 0.3)) / mod) * mod));
      box = { x: V.x, y: y0 + (y1 - y0 - h) * b, w: V.w, h };
    } else {
      const cells = blockCells(MR, { sx: p1.sx, sy: p1.sy, side: p1.side }, mod);
      box = clip(cells.slice().sort((p, q) => q.w * q.h - p.w * p.h)[0], V);
    }
    const params = paramsFor(name, chooseParams(GRAPHICS[name], spec.params, rg));
    // sections need two strips of SECTION_MIN_STRIP px at 1080 to read as sections: a lower cut-in is dropped (review R23
    // S4; the stream is read as it would be, so nothing else moves), unless it was picked by hand
    if (r23 && name === 'sections' && !(k === 0 && pin.name) && box.h < 2 * SECTION_MIN_STRIP * (c.W / 1080)) continue;
    out.cuts.push({ name, shape, role, box, params });
  }
  if (plan.fields) {
    const g2 = plan.boxes.graphic2, u2 = rg();
    if (g2) {
      const fresh2 = allowed.filter((n) => n !== first && !(r23 && figureOnMap(first, n)));
      const list = fresh2.length ? fresh2 : allowed.length ? allowed : [first];
      const name = list[Math.floor(u2 * list.length)];
      out.second = { name, params: paramsFor(name, chooseParams(GRAPHICS[name], spec.params, rg)), box: g2 };
    }
  }
  // a disc cut into blocks takes the place of the blocks' own disc (review R5 S6): the blocks draw none then
  if (first === 'blocks' && typeof spec.params[paramKey('blocks', 'disc')] !== 'number' && out.cuts.some((k) => k.shape === 'disc')) out.params.disc = 0;
  // every graphic of the topo family reads the one field; topo takes its render and interval from the field's stream
  if (out.field) {
    const F = out.field, fam = [{ name: first, params: out.params, box: out.box }, ...out.cuts, ...(out.second ? [out.second] : [])].filter((g) => isTopoFamily(g.name));
    // the crop counts its lines in the topo's own box (else the first graphic of the family), by topo's interval (review R23 E2)
    const frame = (fam.find((g) => g.name === 'topo') ?? fam[0])?.box;
    if (frame) F.spec = { ...F.spec, frame: { ...frame }, n: F.interval };
    for (const g of [{ name: first, params: out.params }, ...out.cuts, ...(out.second ? [out.second] : [])]) {
      if (!isTopoFamily(g.name)) continue;
      Object.assign(g.params, fieldParams(F.spec));
      if (g.name === 'topo') Object.assign(g.params, { landform: F.spec.land, crop: F.spec.crop, render: F.render, interval: F.interval });
    }
  }
  return out;
}

/** The design's height field and topo's own two parameters, from the field stream (Advanced values win). */
export interface FieldDraw { spec: FieldSpec; render: number; interval: number; }
export function fieldDraw(c: PartCtx, plan: Plan): FieldDraw {
  const { spec } = c, rf = rng(mix(spec.seeds.graphic, FIELD_SALT)), T = GRAPHICS.topo.params;
  const set = (k: string, u: number) => { const v = spec.params[paramKey('topo', k)]; return typeof v === 'number' && Number.isFinite(v) ? clampTo(T[k], v) : lerpRange(T[k], u); };
  const seed = Math.floor(rf() * 4294967296), land = set('landform', rf()), crop = set('crop', rf()), render = set('render', rf()), interval = set('interval', rf());
  return { spec: { seed, land, crop, page: plan.page }, render, interval };
}
/** The salt of the field stream (from the graphic seed). */
export const FIELD_SALT = 0x70b0;

/** The graphics the dialects of R25 draw beside the Swiss list (spec 8.1): Basel's glyph and form, Programme's and Now's hairlines. */
export const SWISS_DIALECT_GRAPHICS = ['glyph', 'form', 'rulings'];

export const swissGraphics: GraphicsPart = {
  id: 'swiss', uses: [...SWISS_GRAPHICS, ...SWISS_DIALECT_GRAPHICS], vocab: SWISS_GRAPHICS, motifs: SWISS_GRAPHICS,
  // what each dialect lists (spec 8.1): Zurich and Programme every graphic, Basel and Now their own
  vocabOf: { zurich: SWISS_GRAPHICS, basel: BASEL_GRAPHICS, programme: SWISS_GRAPHICS, now: NOW_GRAPHICS },
  // the glyph, the form and the hairlines are the layout's, whatever the Elements filter says
  fixed: SWISS_DIALECT_GRAPHICS,
  pickFor: (name) => (name === 'glyph' ? { layout: 'letter' } : name === 'form' ? { layout: 'counter' } : name === 'rulings' ? { layout: 'matrix' } : {}),
  // spec 8.9 (R15): the poster photo of the Swiss school, black and white or one colour on the ground; no posterise or dither
  treatments: { allow: ['colour', 'mono', 'duotone', 'halftone', 'threshold'], favourite: 'duotone' },
  // spec 10.3 Graphic: the first graphic, how many cut into it, the second (the first cut-in) and how it is cut in,
  // and the parameters of each graphic drawn; none of them where the design draws no graphic (review R10 S1)
  // Advanced offers only the shade renders Swiss draws (review R22 S2)
  ranges: SWISS_RANGES,
  // the second graphic picker leaves out what would put a figure on a map (review R23 M2); the field's landform and
  // crop are offered whichever graphic of the family draws it (review R23 M3)
  controls: (q) => [
    ...cutControls(q, SWISS_GRAPHICS, CUTS, (first) => (first === 'blocks' ? CUTS : CUTS.filter((x) => x !== 'block')), { disc: 'Disc', column: 'Column', band: 'Band', block: 'Block' }, SWISS_RANGES,
      (first) => SWISS_GRAPHICS.filter((n) => n !== first && !figureOnMap(first, n))),
    ...fieldControls(q),
  ],
  place(c, plan) {
    // Basel, Programme and Now (spec 8.1, R25) have graphics of their own
    if (plan.dialect && plan.dialect !== 'zurich') return dialectGraphics(c, plan);
    const out: Item[] = [];
    const F = plan.boxes.field, fc = F ? fieldColour(c.P) : null;
    if (F && fc) out.push(mkRect(F, fc));
    const d = swissDraw(c, plan);
    return drawItems(c, plan, d, out);
  },
  after(c, plan, items) { if (plan.dialect && plan.dialect !== 'zurich') dialectAfter(c, plan, items); },
};

/** How a dialect colours what the combination rule drew (R25, Now): the first graphic's colours and each cut-in's. */
export interface DrawColours { first?: (C: Record<string, string>, name: string, params: Record<string, number>) => Record<string, string>; cut?: (C: Record<string, string>, role: Role, name: string, params: Record<string, number>) => Record<string, string>; }

/** The items of a Swiss draw (spec 8.0, 8.1): the bands' fields, the first graphic, its cut-ins, a second field's graphic. */
export function drawItems(c: PartCtx, plan: Plan, d: SwissDraw | null, out: Item[], o: DrawColours = {}): Item[] {
  {
    const { spec, P, W } = c, mod = plan.module;
    const F = plan.boxes.field, fc = F ? fieldColour(P) : null;
    // what the draw ignores goes on the plan, the channel every part adds the controls only it can tell through (types.ts)
    if (d?.inert) plan.inert = [...(plan.inert ?? []), ...d.inert];
    // bands (spec 8.1): the fields of flat colour, each in the role the graphic stream gave it
    const fillOf = (i: number) => P[d?.fields?.[i] ?? (i % 2 ? 'ink' : 'accent')];
    plan.fields?.forEach((f, i) => out.push(mkRect(f, fillOf(i))));
    if (!d) return out;
    // a box in a frame of its own (diagonal): every graphic in it is placed in that frame
    const framed = <T extends GraphicItem>(g: T): T => (plan.gframe ? { ...g, frame: plan.gframe, quad: xfQuad(plan.gframe, rectQuad(g.box)) } : g);
    const fi = plan.fields ? plan.fields.indexOf(plan.boxes.graphic!) : -1, fieldHex = fi >= 0 ? fillOf(fi) : null;
    // a graphic whose box lies in the field is drawn in colours that show on it
    const cx = d.box.x + d.box.w / 2, cy = d.box.y + d.box.h / 2;
    const onField = !!F && !!fc && cx >= F.x && cx <= F.x + F.w && cy >= F.y && cy <= F.y + F.h;
    // each placed graphic draws at paint time from a stream of its own
    const seed = (k: number) => mix(spec.seeds.graphic, 101 + k);
    const rev = d.reversed && !onField;
    const C1 = fieldHex ? coloursOnHex(P, fieldHex) : onField ? coloursOnHex(P, fc!) : rev ? coloursOn(P, 'accent') : { a: P.accent, ink: P.ink, bg: P.ground };
    const plate1 = rev ? P.accent : undefined;
    // crosshairs in front of a disc keep their marks off it (review bundle 2 M4): a disc-shaped cut-in, or the
    // disc graphic cut in on a plate (where discGeom puts it, satellite included)
    const avoid: Record<string, number> = {};
    if (d.first === 'crosshairs') d.cuts.filter((k) => k.shape === 'disc' || k.name === 'disc').slice(0, 2).forEach((k, i) => {
      const g = k.shape === 'disc' ? null : discGeom(k.box, k.params as Parameters<typeof discGeom>[1]);
      avoid['avoidX' + i] = g ? g.cx : k.box.x + k.box.w / 2; avoid['avoidY' + i] = g ? g.cy : k.box.y + k.box.h / 2;
      avoid['avoidR' + i] = Math.min(k.box.w, k.box.h) * (g ? k.params.radius : 0.5);
    });
    const C1f = o.first ? o.first(C1, d.first, d.params) : C1;
    let g1 = mkGraphic(d.first, d.box, seed(0), 0, C1f, fillsOf(C1f, plate1), { W, mod, ...d.params, ...avoid });
    if (plate1) g1.plate = plate1;
    // a constructed graphic's mixed colours and the colours it shows (R22, spec 5)
    g1 = framed(prepare(g1, GRAPHICS[d.first]));
    g1.layer = 'back';
    // a shape (disc, numeral, crosshairs) stands in front of what is cut in, so a cut never hides it (tuning)
    const shapeFront = SHAPES.includes(d.first) && d.first !== 'blocks';
    const cuts: Item[] = [];
    d.cuts.forEach((cut, k) => {
      const C = o.cut ? o.cut(coloursOn(P, cut.role), cut.role, cut.name, cut.params) : coloursOn(P, cut.role);
      let g = mkGraphic(cut.name, cut.box, seed(k + 1), 0, C, fillsOf(C, P[cut.role]), { W, mod, ...cut.params });
      g.cut = cut.shape === 'disc' ? 'disc' : 'rect';
      g.plate = P[cut.role];
      // how it is cut in, for the Graphic tab's Cut as control to show (spec 10.3)
      g.params.cutAs = cut.shape;
      g = framed(prepare(g, GRAPHICS[cut.name]));
      g.layer = shapeFront ? 'back' : 'front';
      cuts.push(g);
    });
    if (shapeFront && cuts.length) g1.lead = true;
    if (shapeFront) out.push(...cuts, g1); else out.push(g1, ...cuts);
    // bands: a second field's own graphic, in colours that show on its field
    if (d.second && plan.fields) {
      const hex = fillOf(plan.fields.indexOf(d.second.box)), C = coloursOnHex(P, hex);
      const g2 = prepare(mkGraphic(d.second.name, d.second.box, seed(9), 0, C, fillsOf(C), { W, mod, ...d.second.params }), GRAPHICS[d.second.name]);
      g2.layer = 'back';
      out.push(g2);
    }
    return out;
  }
}
