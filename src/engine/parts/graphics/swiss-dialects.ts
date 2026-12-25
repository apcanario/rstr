/**
 * Swiss graphics in the dialects of R25 (spec 8.1): Basel, Programme and Now. Zurich's are in ./swiss.ts.
 *
 * - Basel: ground and ink, the accent on one item at most (none where the ground is the loud colour). `letter`: one
 *   glyph, the title's first letter or figure, in a core face the graphic seed chose, cut by a second graphic about
 *   three rolls in ten; `contrast`: one small graphic at most; `counter`: one flat form in ink, a second graphic on the
 *   ground about three rolls in ten. Never a third graphic (an exception to 8.0).
 * - Programme: the series, a permutation of one graphic of the Swiss list over the layout's cells, one parameter
 *   stepped by a progression (arithmetic, doubling, Fibonacci, root two); the accent marks one cell; the visible grid;
 *   `modules`' flat tier in the second accent.
 * - Now: the combination rule of 8.0 over Now's list; `shade` may blend, between the palette's gradient stops, always
 *   inside its shape in a box of the layout's (never the ground); cut-ins on a second-accent plate; the frame, the
 *   field borders, the hairlines to the labels and the arrows.
 *
 * Every hairline and every Basel form keeps off the text (`dialectAfter`), so a line never runs behind type.
 * Everything from the graphic stream, so it never moves text (9.3).
 */
import { GRAPHICS, prepare } from '../../graphics';
import { seriesParams } from '../../graphics/types';
import { chooseParams, clampTo, paramKey } from '../../graphics/params';
import { allowRender } from '../../graphics/shade';
import { fieldParams, isTopoFamily } from '../../graphics/field';
import { segsOf, segsStr } from '../../graphics/rulings';
import { drawsNew } from '../../draws';
import { GLYPH_FACES } from '../../graphics/glyph';
import { mkGraphic, mkRect } from '../../items';
import { mix, pick } from '../../rng';
import { bounds, pad, type Rect } from '../../geom';
import type { GraphicItem, Item } from '../../scene';
import { allowedOf } from '../../elements';
import type { Form } from '../../../data/palettes/types';
import type { PartCtx, Plan } from '../types';
import { anchored, drawItems, fieldDraw, swissDraw, swissParams, type SwissDraw } from './swiss';

export { BASEL_GRAPHICS, NOW_GRAPHICS } from './swiss-lists';
import { BASEL_GRAPHICS, NOW_GRAPHICS } from './swiss-lists';
/** Basel's shade renders: halftone and line screen (spec 8.1). */
export const BASEL_RENDERS = [1, 2];
/** Now's shade renders: steps, halftone, line screen and blend (spec 8.1: a blend only in Now). */
export const NOW_RENDERS = [0, 1, 2, 4];
/** The share of Basel designs that cut a second graphic in (spec 8.1: about three in ten). */
export const BASEL_CUT = 0.3;
/** The share of Now's shade drawn as a blend where Advanced leaves the render unset. */
export const NOW_BLEND = 0.5;
/** The progressions a Programme series steps by (spec 8.0). */
export const PROGRESSIONS = ['arithmetic', 'doubling', 'fibonacci', 'root2'] as const;
/** Bookkeeping a series cell carries beside its parameters (not a parameter of the graphic). */
export const SERIES_KEYS = ['_k', '_n', '_prog', '_step'] as const;

/** Basel's and Now's graphic parameters: shade drawn in the renders the dialect allows. */
export const baselParams = (name: string, p: Record<string, number>) => (name === 'shade' ? { ...p, render: allowRender(p.render ?? 1, BASEL_RENDERS) } : p);
export const nowParams = (name: string, p: Record<string, number>) => (name === 'shade' ? { ...p, render: allowRender(p.render ?? 4, NOW_RENDERS) } : p);

/** The progression's term k of n, from 0 to 1 (spec 8.0: arithmetic, doubling, Fibonacci, root two). */
export function progTerm(prog: number, k: number, n: number): number {
  if (n <= 1) return 0;
  const f = (i: number) => {
    switch (PROGRESSIONS[prog]) {
      case 'doubling': return Math.pow(2, i);
      case 'fibonacci': { let a = 1, b = 2; for (let j = 0; j < i; j++) [a, b] = [b, a + b]; return a; }
      case 'root2': return Math.pow(Math.SQRT2, i);
      default: return i;
    }
  };
  return (f(k) - f(0)) / (f(n - 1) - f(0));
}
/** A stepped parameter's value at term k of n: the range from its least to its most, by the progression. */
export function seriesValue(R: { min: number; max: number; int?: boolean }, prog: number, k: number, n: number): number {
  const v = R.min + (R.max - R.min) * progTerm(prog, k, n);
  return R.int ? Math.round(v) : v;
}

/** A ground the eye reads as the loud colour (spec 8.1 Basel: then the form is ink and the accent is not used). */
export function loudGround(P: Form): boolean {
  const h = P.ground.replace('#', ''), r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return (Math.max(r, g, b) - Math.min(r, g, b)) / 255 > 0.35;
}

const seedOf = (c: PartCtx, k: number) => mix(c.spec.seeds.graphic, 101 + k);
const colours = (a: string, P: Form) => ({ a, ink: P.ink, bg: P.ground });
const fillsOf = (C: Record<string, string>, plate?: string) => [...new Set([...Object.values(C), ...(plate ? [plate] : [])])];
const area = (r: Rect) => Math.max(0, r.w) * Math.max(0, r.h);
const clip = (r: Rect, b: Rect): Rect => { const x = Math.max(r.x, b.x), y = Math.max(r.y, b.y); return { x, y, w: Math.min(r.x + r.w, b.x + b.w) - x, h: Math.min(r.y + r.h, b.y + b.h) - y }; };

/** One library graphic as an item: prepared (its mixed colours), in the back layer. */
function lib(c: PartCtx, plan: Plan, name: string, box: Rect, k: number, C: Record<string, string>, params: Record<string, number | string | boolean>, plate?: string): GraphicItem {
  const g = mkGraphic(name, box, seedOf(c, k), 0, C, fillsOf(C, plate), { W: c.W, mod: plan.module, ...params });
  if (plate) g.plate = plate;
  const out = prepare(g, GRAPHICS[name]);
  out.layer = 'back';
  return out;
}

/** The layout's hairlines as one item (Programme's visible grid lies on the ground; Now's turn with the page). */
function rulingsItem(c: PartCtx, plan: Plan, ground: boolean): GraphicItem | null {
  if (!plan.rulings?.length) return null;
  // an empty Elements list draws no graphic, a layout's own hairlines included (spec 3 v4: the Text only mood, R30)
  if (c.spec.pick.elements && !c.spec.pick.elements.length) return null;
  const C = { ink: c.P.ink, bg: c.P.ground };
  const g = mkGraphic('rulings', ground ? { x: 0, y: 0, w: c.W, h: c.H } : { ...plan.page, x: plan.page.x - 2, y: plan.page.y - 2, w: plan.page.w + 4, h: plan.page.h + 4 }, seedOf(c, 30), 0, C, [c.P.ink],
    { W: c.W, segs: segsStr(plan.rulings), ...chooseParams(GRAPHICS.rulings, c.spec.params, c.rg) });
  g.layer = ground ? 'ground' : 'back';
  g.yields = true;
  return g;
}

/** The hand pick of the first graphic, where it is a Swiss graphic (spec 10.3). */
const handOf = (c: PartCtx, list: readonly string[]) => (c.spec.pick.motif && list.includes(c.spec.pick.motif) ? c.spec.pick.motif : null);

// ---------------------------------------------------------------------------------------------------------------
// Basel

function basel(c: PartCtx, plan: Plan): Item[] {
  const { P, rg, spec } = c, out: Item[] = [];
  const allowed = allowedOf(spec.pick.elements, BASEL_GRAPHICS), hand = handOf(c, ALL_SWISS);
  const loud = loudGround(P) || P.accent === P.ink;
  // the accent goes to one item at most: the form or glyph (letter), else the one other graphic
  const u0 = rg();
  const params = (name: string) => baselParams(name, chooseParams(GRAPHICS[name], spec.params, rg));
  const other = (): string | null => hand ?? (allowed.length ? pick(rg, allowed) : null);
  if (plan.frame === 'letter') {
    const box = plan.boxes.graphic!;
    const { title, subtitle, caption, info } = c.tx;
    const words = [title, subtitle, caption].filter((x) => x.on).map((x) => x.v).join(' ') + ' ' + (info.on ? info.v.map((p) => p.v).join(' ') : '');
    const ch = glyphChar(words);
    const gAccent = !loud && u0 < 0.5;
    const g = mkGraphic('glyph', box, seedOf(c, 0), 0, colours(gAccent ? P.accent : P.ink, P), [gAccent ? P.accent : P.ink], { W: c.W, char: ch, ...chooseParams(GRAPHICS.glyph, spec.params, rg) });
    g.layer = 'back';
    out.push(g);
    // a second graphic cut in about three rolls in ten (Advanced graphics.cut sets it: 0 or more, never a second cut)
    const set = spec.params['graphics.cut'], u = rg();
    const cut = typeof set === 'number' ? set >= 1 : hand ? true : u < BASEL_CUT;
    const name = other();
    if (cut && name) {
      const V = clip(box, plan.page), a = rg(), b = rg(), m = Math.min(V.w, V.h);
      const r = m * (0.18 + 0.2 * a), cx = V.x + r + (V.w - 2 * r) * b, cy = V.y + r + (V.h - 2 * r) * rg();
      const cb = { x: cx - r, y: cy - r, w: 2 * r, h: 2 * r };
      const C = colours(!loud && !gAccent ? P.accent : P.ink, P);
      const gi = lib(c, plan, name, cb, 1, C, { ...params(name), cutAs: 'disc' }, P.ground);
      gi.cut = 'disc';
      gi.layer = 'front';
      out.push(gi);
    }
    return out;
  }
  if (plan.frame === 'counter' && plan.form) {
    const f = plan.form;
    const g = mkGraphic('form', formBox(f, plan), seedOf(c, 0), 0, colours(P.ink, P), [P.ink], { W: c.W, kind: ['block', 'disc', 'half', 'wedge', 'quarter'].indexOf(f.kind), px: f.px, py: f.py, a: f.a, b: f.b, sx: f.sx, sy: f.sy, ...chooseParams(GRAPHICS.form, spec.params, rg) });
    g.layer = 'back';
    g.yields = true;
    out.push(g);
    const set = spec.params['graphics.cut'], u = rg();
    const cut = typeof set === 'number' ? set >= 1 : hand ? true : u < BASEL_CUT;
    const name = other(), g2 = plan.boxes.graphic2;
    if (cut && name && g2) out.push(lib(c, plan, name, g2, 1, colours(loud ? P.ink : P.accent, P), params(name)));
    return out;
  }
  // contrast: one small graphic at most, where the layout gave it a box
  const name = other(), box = plan.boxes.graphic;
  if (name && box) out.push(lib(c, plan, name, box, 0, colours(loud ? P.ink : P.accent, P), params(name)));
  return out;
}

/** The box a form is drawn in: its bounds at its most grown, on the page (its bleed included). */
function formBox(f: import('../../graphics/form').FormGeom, plan: Plan): Rect {
  const a = f.a * 1.15, b = f.b * 1.15, pg = plan.page;
  const r = f.kind === 'disc' ? { x: f.px - a, y: f.py - a, w: 2 * a, h: 2 * a }
    : f.kind === 'half' ? { x: f.px - a, y: f.sy > 0 ? f.py : f.py - a, w: 2 * a, h: a }
    : { x: f.sx > 0 ? f.px : f.px - a, y: f.sy > 0 ? f.py : f.py - (f.kind === 'wedge' || f.kind === 'block' ? b : a), w: a, h: f.kind === 'wedge' || f.kind === 'block' ? b : a };
  return clip(r, { x: pg.x - 4, y: pg.y - 4, w: pg.w + 8, h: pg.h + 8 });
}

/** The glyph of Basel's `letter`: the first letter or figure of the words; a figure one where there is none (spec 8.1). */
export function glyphChar(s: string): string {
  const m = s.match(/[\p{L}\p{N}]/u);
  return m ? m[0] : '1';
}

// ---------------------------------------------------------------------------------------------------------------
// Programme

/** The Swiss list (spec 8.1), here so this module reads none of ./swiss.ts at load (the two import each other). */
const ALL_SWISS = ['topo', 'blocks', 'bars', 'dots', 'disc', 'lines', 'rules', 'numeral', 'crosshairs', 'lattice', 'rings', 'waves', 'gradgrid', 'shade', 'arcs', 'rays', 'quarter', 'tri', 'steps', 'squares', 'moire', 'overprint', 'ridges', 'flow', 'relief', 'sections', 'arrow'];

/** Everything a Programme series decides, in stream order (pure on the graphic stream). */
export interface Series { subject: string; params: Record<string, number>; step: string; prog: number; accent: number; }
export function seriesDraw(c: PartCtx, plan: Plan): Series | null {
  const { spec, rg } = c, n = plan.cells?.length ?? 0;
  const allowed = allowedOf(spec.pick.elements, ALL_SWISS), hand = handOf(c, ALL_SWISS);
  if (!n || (!allowed.length && !hand)) return null;
  const subject = hand ?? pick(rg, allowed), G = GRAPHICS[subject];
  const params = swissParams(subject, chooseParams(G, spec.params, rg));
  // the stepped parameter: one of the quantities the graphic lists for a series (`series`, review R25 S1), drawn across
  // its range (an Advanced value pins it, so it is not stepped)
  const steppable = Object.entries(G.params).filter(([k, R]) => seriesParams(G, params).includes(k) && !R.own && typeof spec.params[paramKey(subject, k)] !== 'number' && R.max > R.min && (!R.int || R.max - R.min >= 2));
  const us = rg(), up = rg(), ua = rg();
  if (!steppable.length) return { subject, params, step: '', prog: 0, accent: Math.floor(ua * n) };
  const step = steppable[Math.floor(us * steppable.length)][0];
  return { subject, params, step, prog: Math.floor(up * PROGRESSIONS.length), accent: Math.floor(ua * n) };
}
/** The term of cell i of a series: along the row, and down the rows of a matrix (its diagonals step together). */
export function cellTerm(plan: Plan, i: number): { k: number; n: number } {
  const cells = plan.cells!, rows = [...new Set(cells.map((r) => Math.round(r.y)))].sort((a, b) => a - b), cols = [...new Set(cells.map((r) => Math.round(r.x)))].sort((a, b) => a - b);
  const r = rows.indexOf(Math.round(cells[i].y)), q = cols.indexOf(Math.round(cells[i].x));
  return { k: r + q, n: rows.length + cols.length - 1 };
}

function programme(c: PartCtx, plan: Plan): Item[] {
  const { P } = c, out: Item[] = [];
  const ru = rulingsItem(c, plan, true);
  if (ru) out.push(ru);
  // modules' flat tier: the second accent (Carried R25 from R24), the ink where the palette has none apart
  for (const f of plan.fields ?? []) out.push(mkRect(f, P.accent2 && P.accent2 !== P.ground ? P.accent2 : P.ink));
  const s = seriesDraw(c, plan);
  if (!s) return out;
  const G = GRAPHICS[s.subject], cells = plan.cells!;
  // the topo family reads one field, framed on the whole series, so every cell shows the same land
  let field: Record<string, number> = {};
  if (isTopoFamily(s.subject)) {
    const F = fieldDraw(c, plan), all = cells.reduce((a, r) => ({ x: Math.min(a.x, r.x), y: Math.min(a.y, r.y), x1: Math.max(a.x1, r.x + r.w), y1: Math.max(a.y1, r.y + r.h) }), { x: Infinity, y: Infinity, x1: -Infinity, y1: -Infinity });
    field = fieldParams({ ...F.spec, frame: { x: all.x, y: all.y, w: all.x1 - all.x, h: all.y1 - all.y }, n: F.interval });
    if (s.subject === 'topo') Object.assign(field, { landform: F.spec.land, crop: F.spec.crop, render: F.render, interval: F.interval });
  }
  cells.forEach((box, i) => {
    const { k, n } = cellTerm(plan, i);
    const p: Record<string, number | string> = { ...s.params, ...field, _k: k, _n: n, _prog: s.prog, _step: s.step };
    if (s.step) p[s.step] = clampTo(G.params[s.step], seriesValue(G.params[s.step], s.prog, k, n));
    // one seed for every cell: the same graphic, only the stepped parameter moves; the accent marks one cell
    const C = colours(i === s.accent ? P.accent : P.ink, P);
    const g = mkGraphic(s.subject, box, seedOf(c, 0), 0, C, fillsOf(C), { W: c.W, mod: plan.module, ...p });
    const gi = prepare(g, G);
    // a cell in ink alone is drawn in ink alone: prepare's tint of the ink (for a palette whose accent is its ink) would
    // leave a graphic that paints only its ink faint (sheet of R25)
    if (i !== s.accent && gi.mixed?.ink) {
      const tint = gi.colours.ink;
      gi.colours = { ...gi.colours, ink: P.ink };
      gi.fills = [...new Set(gi.fills.map((f) => (f === tint ? P.ink : f)))];
      const { ink: _drop, ...rest } = gi.mixed;
      gi.mixed = Object.keys(rest).length ? rest : undefined;
      if (!gi.mixed) delete gi.mixed;
    }
    gi.layer = 'back';
    out.push(gi);
  });
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Now

function now(c: PartCtx, plan: Plan): Item[] {
  const { P, rg, spec } = c, out: Item[] = [];
  const grad = P.gradient?.length ? P.gradient : [P.accent, P.accent2 ?? P.ink];
  const second = P.accent2 && P.accent2 !== P.ground ? P.accent2 : P.accent;
  // shade drawn as a blend about half the time (an Advanced render wins), between the gradient's first and last stops
  const ub = rg();
  const set = (name: string, k: string) => typeof spec.params[paramKey(name, k)] === 'number';
  const G0 = plan.boxes.graphic;
  const params = (name: string, p: Record<string, number>) => {
    const q = nowParams(name, p);
    if (name === 'shade' && !set('shade', 'render')) q.render = ub < NOW_BLEND ? 4 : allowRender(q.render, [0, 1, 2]);
    if (name === 'shade' && q.render === 4 && !set('shade', 'to')) q.to = 1;
    // edge: the gradient or the graded grid fills the rest of the page (spec 8.1; review R25 S3): the shade's shape is
    // its whole box (Advanced wins on each)
    // orbit: one disc, ring or half disc (spec 8.1 "one large disc, ring or arc construction"; review R25 S4)
    if (plan.frame === 'orbit' && name === 'shade' && !set('shade', 'shape')) q.shape = Math.round(q.shape) % 3;
    if (plan.frame === 'edge' && G0) {
      if (name === 'shade' && !set('shade', 'shape')) q.whole = 1;
      // and runs from the accent to the ink, not out to the ground (half the band was bare)
      if (name === 'shade' && !set('shade', 'to')) q.to = 1;
      // the grid graded by tint in whole square cells, every cell drawn, so it fills its band (graded by size or weight
      // it left most of the band bare: 4 to 60% inked on the stub)
      if (name === 'gradgrid' && !set('gradgrid', 'what')) q.what = 2;
      if (name === 'gradgrid' && !set('gradgrid', 'prim')) q.prim = 2;
      if (name === 'gradgrid' && !set('gradgrid', 'hi')) q.hi = Math.max(q.hi ?? 1, 1);
      if (name === 'gradgrid' && !set('gradgrid', 'vanish')) q.vanish = 0;
    }
    return q;
  };
  const d: SwissDraw | null = swissDraw(c, plan, NOW_GRAPHICS, params);
  const blend = (name: string, p: Record<string, number>) => name === 'shade' && Math.round(p.render) === 4;
  const g2 = (C: Record<string, string>) => ({ ...C, a: grad[0], ink: grad[grad.length - 1] });
  drawItems(c, plan, d, out, {
    first: (C, name, p) => (blend(name, p) ? g2(C) : C),
    // a cut-in sits on a plate of its role; its loud colour is the second accent where the plate is not that colour
    cut: (C, _role, name, p) => (blend(name, p) ? g2(C) : C.bg !== second && C.ink !== second ? { ...C, a: second } : C),
  });
  const ru = rulingsItem(c, plan, false);
  if (ru) out.push(ru);
  return out;
}

/** The graphics of Basel, Programme and Now (spec 8.1). */
export function dialectGraphics(c: PartCtx, plan: Plan): Item[] {
  if (plan.dialect === 'basel') return basel(c, plan);
  if (plan.dialect === 'programme') return programme(c, plan);
  return now(c, plan);
}

/**
 * After type: every hairline and every Basel form keeps off the text (a line never runs behind type; spec 5's contrast
 * is then read against what is really behind it). The avoided boxes are the text's ink grown by a gutter's third.
 */
export function dialectAfter(c: PartCtx, plan: Plan, items: Item[]): void {
  const d = Math.max(4, plan.gutter / 3);
  const texts = items.filter((i) => i.kind === 'text');
  for (const it of items) {
    if (it.kind !== 'graphic' || !['rulings', 'form'].includes(it.name)) continue;
    // the form keeps off the text set on the ground; the title reversed out of it sits on its own plate
    // (only the lead title set in the form's own box: a further headline placed over the form is kept off like the rest)
    const keep = it.name === 'form' ? texts.filter((t) => !(t.kind === 'text' && t.slot === 'title' && !t.extra && plan.form && plan.boxes.title)) : texts;
    const qs = keep.map((t) => { const b = pad(bounds(t.quad), d); return [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]] as [number, number][]; });
    if (qs.length) it.avoid = [...(it.avoid ?? []), ...qs];
    // a new design (Pedro, 25 Dec 2026: no text on a line): a level line of Programme's grid that would run through a text
    // is not drawn at all, so no piece of it stands left and right of the words or between two pairs; the lines down stay
    if (it.name === 'rulings' && plan.dialect === 'programme' && drawsNew(c.spec, 'layout')) {
      const segs = segsOf(it.params.segs), level = segs.filter((s) => s[1] === s[3]);
      // (a tick at the margin beside the words is not through them: it stays)
      const cuts = level.filter((s) => qs.some((r) => s[1] > r[0][1] && s[1] < r[2][1] && s[0] < r[1][0] && s[2] > r[0][0]));
      const xs = [...new Set([0, c.W, ...segs.filter((s) => s[0] === s[2]).map((s) => s[0])])].sort((a, b) => a - b), h = 3, gap = 1;
      // and no scrap of a line down between two rows of words that stand close
      const rows = qs.flatMap((a) => qs.filter((b) => b[0][1] >= a[2][1] && b[0][1] - a[2][1] < plan.gutter * 1.3 && Math.min(a[1][0], b[1][0]) > Math.max(a[0][0], b[0][0])).map((b) => { const x0 = Math.max(a[0][0], b[0][0]), x1 = Math.min(a[1][0], b[1][0]); return [[x0, a[2][1]], [x1, a[2][1]], [x1, b[0][1]], [x0, b[0][1]]] as [number, number][]; }));
      it.avoid = [...(it.avoid ?? []), ...rows, ...cuts.flatMap(([a, y, b]) => xs.slice(1).filter((x, i) => xs[i] < b && x > a).map((x) => [[xs[xs.indexOf(x) - 1] + gap, y - h], [x - gap, y - h], [x - gap, y + h], [xs[xs.indexOf(x) - 1] + gap, y + h]] as [number, number][]))];
    }
  }
}

export { anchored, area, GLYPH_FACES };
