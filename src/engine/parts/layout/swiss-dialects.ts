/**
 * Swiss layouts in the dialects of R25 (spec 8.1): Basel, Programme, Now, three layouts each. Zurich's twelve are in
 * ./swiss.ts, which picks the dialect (`swissDialectOf`) and calls `dialectPlan` for the three here.
 *
 * Every dialect keeps Zurich's grid: 4, 6, 8 or 12 columns (Advanced `layout.cols`), one margin (`layout.margin`), one
 * gutter; text starts on a column line, flush left. Each plan reads the layout stream in its own fixed order (layout,
 * columns, transform, the candidate's size class and title position, then its own draws), so the type seed never moves
 * a graphic and the colour seed moves nothing (9.3). Box depths are estimated from the words only (`textNeed`), never a
 * face.
 *
 * - Basel (no tilt, a quarter turn about one roll in six): `letter` (the glyph's box beside a small text block, or the
 *   whole page with the text on a ground plate over it), `contrast` (the title oversize across the top or bottom third,
 *   every other layer at its smallest in the far corner, one small graphic at most), `counter` (one flat form of 45 to
 *   70% of the page, the title reversed out of it, the rest on the ground).
 * - Programme (no tilt, no turn): `matrix`, `strip`, `modules`; the cells of the series on the grid, an index strip under
 *   each where the stream asks, the visible grid as hairlines or margin ticks.
 * - Now (no tilt, a quarter turn about one roll in six; a hairline frame one margin in on about half): `edge`, `orbit`,
 *   `ticket`.
 */
import { bleed, frameFor, type Frame } from '../frame';
import { basePlan, type PartCtx, type Plan, type SizeClass, type Transform } from '../types';
import type { Rect } from '../../geom';
import { SLOTS, type Dialect, type Slot } from '../../spec';
import { formShare, grown, rectClearOf, rectInForm, type FormGeom, type FormKind } from '../../graphics/form';
import type { Seg } from '../../graphics/rulings';
import { drawsNew } from '../../draws';
import { colsOf, SWISS_MARGIN, SWISS_POS, textNeed } from './swiss';

import { BASEL_LAYOUTS, NOW_LAYOUTS, PROGRAMME_LAYOUTS } from './swiss-lists';
import { turnOdds } from '../../energy';
import { uprightFor } from '../shared/vertical';
/** The least size of an info value at 1080 (the Swiss setter's, spec 8.1): Now `edge` reads it to judge, from the words, whether a value takes one line. */
const MIN_INFO = 16;
export { BASEL_LAYOUTS, NOW_LAYOUTS, PROGRAMME_LAYOUTS };

/** What every dialect plan starts from: the frame, the grid and the text area. */
interface Grid {
  W: number; H: number; story: boolean; transform: Transform; fr: Frame; pg: Rect; M: number; G: number; G1: number;
  innerW: number; mod: number; cols: number; ru: number; top: number; bot: number; innerH: number;
}
function gridOf(c: PartCtx, cols: number, transform: Transform, inset = 0): Grid {
  const { W, H, spec, story } = c, prm = spec.params;
  const fr = frameFor(transform, 0, W, H, story), pg = fr.page;
  const mk = typeof prm['layout.margin'] === 'number' && Number.isFinite(prm['layout.margin']) ? Math.max(SWISS_MARGIN.min, Math.min(SWISS_MARGIN.max, prm['layout.margin'])) : 1;
  const M0 = Math.round(W * 0.0667 * mk), G = Math.round(W * 0.028), M = M0 + inset;
  const innerW = pg.w - 2 * M, mod = innerW / cols;
  const top = transform === 'none' ? (story ? Math.max(c.top, M) : M) : M;
  const bot = transform === 'none' ? (story ? Math.min(c.bot, H - M - c.keep) : H - M - c.keep) : pg.h - M - c.keep;
  return { W, H, story, transform, fr, pg, M, G, G1: G * 1.4, innerW, mod, cols, ru: Math.min(mod, innerW / 6), top, bot, innerH: bot - top };
}
const snapUp = (v: number, u: number) => Math.ceil(v / u - 1e-9) * u;
const snap = (v: number, u: number) => Math.max(u, Math.round(v / u) * u);
/** The slots' text without the title (or with the title alone), for estimating a block's depth from the words. */
const only = (tx: PartCtx['tx'], keep: Slot[]): PartCtx['tx'] => Object.fromEntries(SLOTS.map((s) => [s, keep.includes(s) ? tx[s] : { ...tx[s], on: false }])) as unknown as PartCtx['tx'];
const hasTitle = (tx: PartCtx['tx']) => tx.title.on && !!tx.title.v.trim();
const rectsMeet = (a: Rect, b: Rect, d = 0) => a.x < b.x + b.w + d && b.x < a.x + a.w + d && a.y < b.y + b.h + d && b.y < a.y + a.h + d;

/** The plan's shared start, filled in by each layout. */
function start(c: PartCtx, g: Grid, name: string, dialect: Dialect, size: SizeClass, pos: Partial<Record<Slot, string>>): Plan {
  const plan = basePlan(name, g.pg, g.M);
  plan.transform = g.transform;
  plan.xf = g.fr.xf;
  plan.dialect = dialect;
  plan.module = g.mod;
  plan.gutter = g.G;
  plan.cols = g.cols;
  plan.size = size;
  plan.pos = pos;
  plan.titleSide = pos.title === 'low' ? 'bottom' : 'top';
  plan.boxes = { text: { x: g.M, y: g.top, w: g.innerW, h: g.innerH } };
  return plan;
}
/** The text positions a dialect reads: the title at the top or low (candidate), the rest where the layer's row asks. */
function positions(c: PartCtx, odds: Record<Slot, string[]>): Partial<Record<Slot, string>> {
  const pos: Partial<Record<Slot, string>> = {};
  for (const s of SLOTS) {
    const v = c.cand(odds[s], odds[s][0]), set = c.tx[s].pos;
    pos[s] = set && SWISS_POS[s].includes(set) ? set : v;
  }
  return pos;
}
const POS_ODDS: Record<Slot, string[]> = { title: ['top', 'top', 'low'], subtitle: ['under', 'under', 'under', 'over'], info: ['foot', 'foot', 'head'], caption: ['foot', 'foot', 'foot'] };

/** A dialect's layout from the layout stream, or the one picked (it must be the dialect's). */
function layoutOf(c: PartCtx, list: string[]): string {
  const u = c.rf(), p = c.spec.pick.layout;
  return p && list.includes(p) ? p : list[Math.floor(u * list.length)];
}
/** A transform the dialect allows: a quarter turn about one roll in six where it has one; Advanced wins within what it allows. */
function transformOf(c: PartCtx, turns: boolean, odds = 1 / 6): Transform {
  const u = c.rf(), pt = c.spec.params['layout.transform'];
  if (!turns) return 'none';
  if (pt === 'none' || pt === 'quarter') return pt;
  return uprightFor(c, u < turnOdds(odds, c.spec) ? 'quarter' : 'none');
}
/** The size class: small or normal from the candidate (no oversize but where a layout says so); Advanced within that. */
function sizeOf(c: PartCtx): SizeClass {
  const v = c.cand(['small', 'normal', 'normal'] as SizeClass[], 'normal'), ps = c.spec.params['layout.size'];
  return ps === 'small' || ps === 'normal' ? ps : v;
}
function finish(plan: Plan, g: Grid, graphic?: Rect | null): Plan {
  if (graphic) plan.boxes.graphic = g.transform !== 'none' ? bleed(graphic, g.pg, g.fr.canvas) : graphic;
  return plan;
}

// ---------------------------------------------------------------------------------------------------------------
// Basel

function basel(c: PartCtx): Plan {
  const { spec, W } = c;
  const name = layoutOf(c, BASEL_LAYOUTS), cols = colsOf(spec, c.rf()), transform = transformOf(c, true);
  let size = sizeOf(c);
  const pos = positions(c, POS_ODDS);
  const k = Array.from({ length: 8 }, () => c.rf());
  const g = gridOf(c, cols, transform), { pg, M, G, G1, mod, top, bot, innerW, innerH } = g;
  // the text block's columns: about two fifths of the grid, three fifths for a title of more than four words
  const long = c.tx.title.on && c.tx.title.v.trim().split(/\s+/).length > 4;
  // with text layers beyond the slots (spec 8.6), which are set in the block's width, three fifths too
  const tc = Math.max(Math.min(cols, 3), Math.ceil(cols * (long || c.keep > 0 ? 0.6 : 0.42) - 1e-9));
  if (name === 'contrast') size = 'oversize';
  const plan = start(c, g, name, 'basel', size, pos);
  // Basel draws its own second graphic (spec 8.1): the Zurich cut-in pickers change nothing; contrast cuts nothing in
  plan.inert = ['layout.share', 'layout.axis', 'layout.flag', 'graphics.second', 'graphics.cutShape', ...(name === 'contrast' ? ['layout.size', 'graphics.cut', 'pos.subtitle'] : [])];
  if (name === 'letter') {
    // the glyph's box beside a small text block (the glyph on the far side), or the whole page with the text on a
    // ground plate over it (about one in three)
    const right = k[0] < 0.5, plate = k[1] < 0.35;
    if (!plate) {
      const tx = right ? M : M + (cols - tc) * mod;
      plan.boxes.text = { x: tx, y: top, w: tc * mod - (right ? G : 0), h: innerH };
      const gb: Rect = right ? { x: M + tc * mod, y: 0, w: pg.w - M - tc * mod, h: pg.h } : { x: 0, y: 0, w: tx - G, h: pg.h };
      return finish(plan, g, gb);
    }
    const atTop = k[2] < 0.5;
    const th = Math.min(innerH, Math.max(snap(innerH * 0.34, g.ru), snapUp(textNeed(c.tx, W, tc * mod, G, 0.06), g.ru)));
    // the room kept for layers beyond the slots (spec 8.6) is inside the block and its plate, at the top or the foot:
    // the glyph fills the rest of the page (review R25 E1)
    plan.boxes.text = { x: M, y: atTop ? top : bot - th, w: tc * mod, h: Math.min(pg.h - (atTop ? top : bot - th) - M, th + c.keep) };
    const P = plan.boxes.text, d = Math.min(G, M * 0.6);
    plan.boxes.panel = { x: P.x - d, y: P.y - d, w: P.w + 2 * d, h: P.h + 2 * d };
    return finish(plan, g, { x: 0, y: 0, w: pg.w, h: pg.h });
  }
  if (name === 'contrast') {
    // the title across the top or bottom third; every other layer at its smallest in the far corner; one small
    // graphic at most, on the other side of the empty middle
    const atTop = k[0] < 0.5, right = k[1] < 0.5;
    const th = snap(innerH / 3, g.ru);
    plan.boxes.title = { x: M, y: atTop ? top : bot - th, w: innerW, h: th };
    // the far corner: half the grid, the whole measure where layers beyond the slots are set there too (spec 8.6)
    const cw = c.keep > 0 ? cols : Math.max(Math.min(cols, 3), Math.ceil(cols / 2 - 1e-9));
    const ch = Math.min(innerH - th - G1, Math.max(snap(innerH * 0.2, g.ru), snapUp(textNeed(only(c.tx, ['subtitle', 'info', 'caption']), W, cw * mod, G) * 0.8 + c.keep, g.ru)));
    plan.boxes.text = { x: right ? M + (cols - cw) * mod : M, y: atTop ? bot - ch : top, w: cw * mod, h: ch };
    const T = plan.boxes.title, B = plan.boxes.text;
    const yA = atTop ? T.y + T.h + G1 : B.y + B.h + G1, yB = atTop ? B.y - G1 : T.y - G1;
    const gs = Math.min(2 * mod, (yB - yA) * 0.9);
    let gb: Rect | null = null;
    if (k[2] < 0.6 && gs >= mod * 0.75) gb = { x: right ? M : M + innerW - gs, y: yA + (yB - yA - gs) * k[3], w: gs, h: gs };
    return finish(plan, g, gb);
  }
  // counter
  const kinds: FormKind[] = ['block', 'disc', 'half', 'wedge', 'quarter'];
  const kind = kinds[Math.floor(k[0] * kinds.length)], sx = k[1] < 0.5 ? 1 : -1, sy = k[2] < 0.5 ? 1 : -1, s = 0.45 + 0.25 * k[3];
  const r = counterGeom(c, g, kind, sx, sy, s);
  plan.form = r.form;
  plan.boxes.text = r.text;
  // the title in the form, the subtitle with the others: over or under says nothing there
  if (r.title) { plan.boxes.title = r.title; plan.inert.push('pos.subtitle'); }
  if (r.g2) plan.boxes.graphic2 = r.g2;
  else plan.inert.push('graphics.cut');
  return finish(plan, g, { x: -2, y: -2, w: pg.w + 4, h: pg.h + 4 });
}

/**
 * Basel `counter` (spec 8.1): the form, the title's box inside it and the box of every other layer clear of it (on the
 * ground), from the kind, the corner it grows from and the share asked. The form is sized to the share, then made
 * smaller only where the other layers would have no room. Pure on the grid and the words.
 */
const COUNTER_MEMO = new Map<string, ReturnType<typeof counterGeom0>>();
export function counterGeom(c: PartCtx, g: Grid, kind: FormKind, sx: number, sy: number, s: number): { form: FormGeom; title: Rect | null; text: Rect; g2: Rect | null } {
  // pure on its inputs, and asked again for every form of every palette: kept
  const key = JSON.stringify([g.pg, g.M, g.G, g.top, g.bot, g.cols, g.W, kind, sx, sy, s, c.tx]);
  let r = COUNTER_MEMO.get(key);
  if (!r) { if (COUNTER_MEMO.size > 2000) COUNTER_MEMO.clear(); r = counterGeom0(c, g, kind, sx, sy, s); COUNTER_MEMO.set(key, r); }
  return { form: { ...r.form }, title: r.title && { ...r.title }, text: { ...r.text }, g2: r.g2 && { ...r.g2 } };
}
function counterGeom0(c: PartCtx, g: Grid, kind: FormKind, sx: number, sy: number, s: number): { form: FormGeom; title: Rect | null; text: Rect; g2: Rect | null } {
  const { pg, M, G, G1, mod, top, bot, innerW, cols, W } = g;
  const L = M, R = pg.w - M, T = top, B = bot;
  const cw = Math.max(Math.min(cols, 3), Math.ceil(cols / 2 - 1e-9)) * mod;
  // the other layers' block: subtitle, info and caption, at the block's width
  const need = Math.max(g.ru, snapUp(textNeed(only(c.tx, ['subtitle', 'info', 'caption']), W, cw, G) + c.keep, g.ru));
  const cornerX = sx > 0 ? 0 : pg.w, cornerY = sy > 0 ? 0 : pg.h;
  const textBox = (): Rect => ({ x: sx > 0 ? R - cw : L, y: sy > 0 ? B - need : T, w: cw, h: need });
  const bandText = (atStart: boolean, edge: number): Rect => (atStart ? { x: L, y: edge + G1, w: innerW, h: B - edge - G1 } : { x: L, y: T, w: innerW, h: edge - G1 - T });
  let form: FormGeom, text: Rect, title: Rect | null = null;
  // a corner form made again under one more condition (no title box: the other layers' band must stay clear of it)
  let refit: ((also: (f: FormGeom) => boolean) => FormGeom) | null = null;
  const fit = (make: (v: number) => FormGeom, lo: number, hi: number, clear: (f: FormGeom) => boolean) => {
    // the largest size whose share is at most s, then smaller until the other layers' box is clear of it grown to its most
    let a = lo, b = hi;
    for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (formShare(make(m), pg) <= s) a = m; else b = m; }
    let v = a;
    for (let i = 0; i < 80 && !clear(make(v)) && v > lo; i++) v *= 0.96;
    return make(v);
  };
  switch (kind) {
    case 'block': {
      // a band of the page from the top or the bottom edge, full width; the other layers' band starts a gutter and a
      // half off the band grown to its most (1.15, review R25 S6), so the grown block never runs into their text
      const atTop = sy > 0, maxD = ((atTop ? B : pg.h - T) - need - G1 + 2) / 1.15 - 2;
      const d = Math.max(g.ru * 2, Math.min(maxD, s * pg.h)), d1 = (d + 2) * 1.15 - 2;
      form = { kind, px: -2, py: atTop ? -2 : pg.h + 2, a: pg.w + 4, b: d + 2, sx: 1, sy: atTop ? 1 : -1 };
      title = atTop ? { x: L, y: T, w: innerW, h: d - T - G } : { x: L, y: pg.h - d + G, w: innerW, h: B - (pg.h - d + G) };
      text = bandText(atTop, atTop ? d1 : pg.h - d1);
      break;
    }
    case 'half': {
      // a half disc standing on the top or the bottom edge
      const atTop = sy > 0, px = pg.w * (0.5 + 0.1 * sx);
      const room = (atTop ? B : pg.h - T) - need - G1;
      const make = (r: number): FormGeom => ({ kind, px, py: atTop ? 0 : pg.h, a: r, b: r, sx: 1, sy: atTop ? 1 : -1 });
      form = fit(make, g.ru, Math.max(g.ru, Math.min(room, Math.hypot(pg.w, pg.h))), (f) => f.a * 1.15 <= room);
      const r = form.a, x0 = Math.max(L, px - 0.7 * r), x1 = Math.min(R, px + 0.7 * r);
      title = atTop ? { x: x0, y: T, w: x1 - x0, h: Math.min(B, 0.6 * r) - T } : { x: x0, y: Math.max(T, pg.h - 0.6 * r), w: x1 - x0, h: B - Math.max(T, pg.h - 0.6 * r) };
      text = bandText(atTop, atTop ? r * 1.15 : pg.h - r * 1.15);
      break;
    }
    default: {
      // disc, wedge, quarter: from a corner, the other layers in the opposite corner
      text = textBox();
      const tb = text;
      const make = (v: number): FormGeom => kind === 'disc'
        ? { kind, px: pg.w * (sx > 0 ? 0.36 : 0.64), py: pg.h * (sy > 0 ? 0.34 : 0.66), a: v, b: v, sx, sy }
        : kind === 'wedge' ? { kind, px: cornerX, py: cornerY, a: v * pg.w, b: v * pg.h, sx, sy } : { kind, px: cornerX, py: cornerY, a: v, b: v, sx, sy };
      const hi = kind === 'wedge' ? 2 : Math.hypot(pg.w, pg.h);
      const clearTb = (f: FormGeom) => rectClearOf(grown(f, 1.15), { x: tb.x - G, y: tb.y - G, w: tb.w + 2 * G, h: tb.h + 2 * G });
      form = fit(make, kind === 'wedge' ? 0.2 : g.ru, hi, clearTb);
      // (down to a quarter of the least size the form takes otherwise: on a wide grid a module is a third of the page)
      refit = (also) => fit(make, kind === 'wedge' ? 0.05 : g.ru / 4, hi, (f) => clearTb(f) && also(f));
      const f = form;
      if (kind === 'disc') title = { x: Math.max(L, f.px - 0.74 * f.a), y: Math.max(T, f.py - 0.44 * f.a), w: 0, h: 0 };
      else if (kind === 'wedge') title = { x: sx > 0 ? L : Math.max(L, f.px - 0.44 * f.a), y: sy > 0 ? T : Math.max(T, f.py - 0.44 * f.b), w: 0, h: 0 };
      else title = { x: sx > 0 ? L : Math.max(L, f.px - 0.7 * f.a), y: sy > 0 ? T : Math.max(T, f.py - 0.6 * f.a), w: 0, h: 0 };
      const x1 = kind === 'disc' ? Math.min(R, f.px + 0.74 * f.a) : kind === 'wedge' ? (sx > 0 ? Math.min(R, 0.44 * f.a) : R) : sx > 0 ? Math.min(R, 0.7 * f.a) : R;
      const y1 = kind === 'disc' ? Math.min(B, f.py + 0.44 * f.a) : kind === 'wedge' ? (sy > 0 ? Math.min(B, 0.44 * f.b) : B) : sy > 0 ? Math.min(B, 0.6 * f.a) : B;
      title.w = x1 - title.x;
      title.h = y1 - title.y;
    }
  }
  // the title's box starts on a column line (spec 8.1: text sits on column lines) and lies inside the form with room for
  // its plate (a third of a gutter round the ink); else none
  const d = G * 0.4;
  if (title) { const x = L + Math.ceil((title.x - L) / mod - 1e-6) * mod; title = { ...title, x, w: title.w - (x - title.x) }; }
  if (title) {
    for (let i = 0; i < 6 && title.w > 0 && title.h > 0 && !rectInForm(form, { x: title.x - d, y: title.y - d, w: title.w + 2 * d, h: title.h + 2 * d }); i++)
      title = { x: title.x, y: title.y + title.h * 0.05, w: title.w * 0.9, h: title.h * 0.9 };
    if (!(title.w > mod && title.h > 48) || !rectInForm(form, { x: title.x - d, y: title.y - d, w: title.w + 2 * d, h: title.h + 2 * d }) || !hasTitle(c.tx)) title = null;
    // a box the title's words cannot fill at the least size (from the words, never a face): it joins the other layers
    else {
      // two lines at most at the least size (the small class's), at about 0.6 em a letter
      const per = Math.max(1, Math.floor(title.w / (40 * 0.6))), lines = Math.ceil(c.tx.title.v.trim().length / per);
      if (lines > 2 || lines * 40 * 0.94 > title.h) title = null;
    }
  }
  // with no title box in the form, the title joins the other layers: their box takes the rest of the text area clear of
  // the form grown to its most (review R25 S6: the whole text area set text over the form, which was cut round it). A
  // band form's text band is clear already; a corner form's is the largest band of the text area beside or past it
  if (!title && kind !== 'block' && kind !== 'half') {
    const fb = grownBounds(grown(form, 1.15));
    const bands: Rect[] = [
      { x: L, y: T, w: innerW, h: fb.y - G1 - T }, { x: L, y: fb.y + fb.h + G1, w: innerW, h: B - (fb.y + fb.h + G1) },
      { x: L, y: T, w: fb.x - G1 - L, h: B - T }, { x: fb.x + fb.w + G1, y: T, w: R - (fb.x + fb.w + G1), h: B - T },
    ].map((r) => {
      // on column lines: the band's left edge snaps right to the next line, its width down to whole columns less a gutter
      const x = L + Math.ceil((r.x - L) / mod - 1e-6) * mod, cw0 = Math.floor((r.x + r.w - x + G) / mod + 1e-6);
      return { x, y: r.y, w: cw0 * mod - G, h: r.h };
    // a band at least as wide as the corner block that holds every layer, the title too, at its own width (from the words)
    }).filter((r) => r.w >= cw - G && r.h >= g.ru && textNeed(c.tx, W, r.w, G, 0.06) <= r.h);
    const best = bands.sort((a, b) => b.w * b.h - a.w * a.h)[0];
    // where none does, the form is made smaller until a band across the measure, as deep as the words need, at the edge
    // away from it is clear (as the corner block's room is)
    const needAll = snapUp(textNeed(c.tx, W, innerW, G, 0.06), g.ru);
    if (best) text = best;
    else if (refit) {
      const band: Rect = sy > 0 ? { x: L, y: Math.max(T, B - needAll), w: innerW, h: Math.min(B - T, needAll) } : { x: L, y: T, w: innerW, h: Math.min(B - T, needAll) };
      form = refit((f) => rectClearOf(grown(f, 1.15), { x: band.x - G, y: band.y - G1, w: band.w + 2 * G, h: band.h + 2 * G1 }));
      text = band;
    }
  }
  // a second graphic's box on the ground, where a square of two modules is clear of the form and the text
  let g2: Rect | null = null;
  const gs = Math.min(2 * mod, (B - T) / 5);
  for (const [x, y] of [[R - gs, T], [L, T], [R - gs, B - gs], [L, B - gs], [L + innerW / 2 - gs / 2, T], [L + innerW / 2 - gs / 2, B - gs]]) {
    const r = { x, y, w: gs, h: gs };
    if (rectClearOf(grown(form, 1.15), { x: r.x - G, y: r.y - G, w: r.w + 2 * G, h: r.h + 2 * G }) && !rectsMeet(r, text, G) && !(title && rectsMeet(r, title, G))) { g2 = r; break; }
  }
  return { form, title, text, g2 };
}

/** The bounds of a form (its extent from the anchor). */
function grownBounds(f: FormGeom): Rect {
  if (f.kind === 'disc') return { x: f.px - f.a, y: f.py - f.a, w: 2 * f.a, h: 2 * f.a };
  if (f.kind === 'half') return { x: f.px - f.a, y: f.sy > 0 ? f.py : f.py - f.a, w: 2 * f.a, h: f.a };
  const a = f.a, b = f.kind === 'wedge' || f.kind === 'block' ? f.b : f.a;
  return { x: f.sx > 0 ? f.px : f.px - a, y: f.sy > 0 ? f.py : f.py - b, w: a, h: b };
}

// ---------------------------------------------------------------------------------------------------------------
// Programme

/** Column counts a tier or a matrix row divides the grid into (Gerstner: 1, 2, 3, 4, 6), at least `lo`. */
const divisions = (cols: number, lo = 2, hi = 6) => [1, 2, 3, 4, 6].filter((d) => d >= lo && d <= hi && cols % d === 0);

function programme(c: PartCtx): Plan {
  const { spec, W } = c;
  const name = layoutOf(c, PROGRAMME_LAYOUTS), cols = colsOf(spec, c.rf());
  c.rf();
  const size = sizeOf(c);
  const pos = positions(c, POS_ODDS);
  const k = Array.from({ length: 8 }, () => c.rf());
  const g = gridOf(c, cols, 'none'), { pg, M, G, G1, mod, top, bot, innerW, innerH } = g;
  const plan = start(c, g, name, 'programme', size, pos);
  // the grid stays level (spec 8.1): no transform is offered; no oversize class
  plan.inert = ['layout.transform', 'layout.share', 'layout.axis', 'layout.flag', 'type.case', 'graphics.cut', 'graphics.second', 'graphics.cutShape'];
  const withIdx = k[4] < 0.6, lh = withIdx ? Math.round(W * 0.032) : 0;
  const cells: Rect[] = [], idx: Rect[] = [];
  // a cell keeps its index strip only where the cell above it is at least as deep as the strip; a tier with no depth
  // holds no cell (review R25 S7: in a fallback a cell of -5 px drew over its index)
  const cell = (x: number, y: number, w: number, h: number) => {
    if (!(h > 0) || !(w > 0)) return;
    if (withIdx && h - lh >= lh) { cells.push({ x, y, w, h: h - lh }); idx.push({ x, y: y + h - lh + 4, w, h: lh - 4 }); }
    else cells.push({ x, y, w, h });
  };
  const lines: Seg[] = [];
  if (name === 'matrix') {
    // cells in rows and columns over 55 to 75% of the page, the text in a block above or below on the same grid
    const textTop = k[0] < 0.3, opts = divisions(cols), cc = opts[Math.floor(k[1] * opts.length)];
    const need = snapUp(textNeed(c.tx, W, innerW, G, 0.06), g.ru);
    const avail = Math.max(g.ru * 2, innerH - need - G1);
    const span = (cols / cc) * mod, cw = span - G;
    const want = Math.min(avail, ((0.55 + 0.2 * k[2]) * W * g.H) / innerW);
    let rows = Math.max(1, Math.floor((want + G) / (cw + lh + G)));
    rows = Math.max(Math.ceil(3 / cc), Math.min(rows, Math.floor(36 / cc)));
    const pitch = Math.min(cw + lh + G, (avail + G) / rows), hm = rows * pitch - G;
    const y0 = textTop ? bot - hm : top;
    for (let r = 0; r < rows; r++) for (let q = 0; q < cc; q++) cell(M + q * span, y0 + r * pitch, cw, pitch - G);
    plan.boxes.text = textTop ? { x: M, y: top, w: innerW, h: y0 - G1 - top } : { x: M, y: y0 + hm + G1, w: innerW, h: bot - (y0 + hm + G1) };
  } else if (name === 'strip') {
    const n = 3 + Math.floor(k[1] * 6);
    if (k[0] < 0.3 && cols >= 6) {
      // a column of cells down the right of the grid, the text beside it
      const cc = Math.max(2, Math.round(cols / 3)), x0 = M + (cols - cc) * mod, pitch = (innerH + G) / n;
      for (let i = 0; i < n; i++) cell(x0, top + i * pitch, Math.min(cc * mod, pitch - G + lh), pitch - G);
      plan.boxes.text = { x: M, y: top, w: (cols - cc) * mod - G, h: innerH };
    } else {
      // one row across the page: the title above, the rest below, on the same columns
      const needT = snapUp(textNeed(only(c.tx, ['title', 'subtitle']), W, innerW, G, 0.06), g.ru), needB = snapUp(textNeed(only(c.tx, ['info', 'caption']), W, innerW, G), g.ru);
      const pitch = (innerW + G) / n, cw0 = pitch - G;
      const sh = Math.max(lh + g.ru, Math.min(cw0 + lh, innerH - needT - needB - 2 * G1));
      const free = innerH - sh - 2 * G1 - needT - needB;
      const y0 = top + needT + G1 + Math.max(0, free) * (0.3 + 0.4 * k[2]);
      for (let i = 0; i < n; i++) cell(M + i * pitch, y0, cw0, sh);
      plan.boxes.title = { x: M, y: top, w: innerW, h: y0 - G1 - top };
      plan.boxes.text = { x: M, y: y0 + sh + G1, w: innerW, h: bot - (y0 + sh + G1) };
    }
  } else {
    // modules: the page in tiers, each divided into 1, 2, 3, 4 or 6 columns; a tier holds text, the series or flat colour
    const sd = divisions(cols, 3), d = sd.length ? sd[Math.floor(k[1] * sd.length)] : cols;
    const span = (cols / d) * mod, cw = span - G;
    const needT = snapUp(textNeed(only(c.tx, ['title', 'subtitle']), W, innerW, G, 0.06), g.ru), needB = snapUp(textNeed(only(c.tx, ['info', 'caption']), W, innerW, G), g.ru);
    const order = k[0] < 0.5 ? ['title', 'series', 'flat', 'info'] : ['series', 'title', 'info', 'flat'];
    let sh = Math.min(cw + lh, innerH - needT - needB - 3 * G1 - g.ru);
    const flatH0 = innerH - needT - needB - sh - 3 * G1;
    const flat = flatH0 >= g.ru;
    if (!flat) sh = Math.max(lh + g.ru, innerH - needT - needB - 2 * G1);
    const hOf: Record<string, number> = { title: needT, info: needB, series: sh, flat: flat ? flatH0 : 0 };
    // what is left over goes to the text tiers, so they keep their whole room
    const used = Object.values(hOf).reduce((a, b) => a + b, 0) + (flat ? 3 : 2) * G1;
    const spare = Math.max(0, innerH - used);
    hOf.title += spare / 2; hOf.info += spare / 2;
    let y = top;
    for (const t of order) {
      if (t === 'flat' && !flat) continue;
      const h = hOf[t];
      if (t === 'title') plan.boxes.title = { x: M, y, w: innerW, h };
      else if (t === 'info') plan.boxes.text = { x: M, y, w: innerW, h };
      else if (t === 'series') for (let i = 0; i < d; i++) cell(M + i * span, y, cw, h);
      else { const half = (cols / 2) * mod, right = k[3] < 0.5; plan.fields = [{ x: right ? M + half : M, y, w: half - (right ? 0 : G), h }]; }
      if (y > top) lines.push([M, y - G1 / 2, M + innerW, y - G1 / 2, 0]);
      y += h + G1;
    }
  }
  plan.cells = cells;
  // indices on every cell or on none, each starting on the first column line inside its cell with room for two figures
  // (spec 8.1: text starts on a column line; review R25 S7 made them text). A strip of more cells than columns has a
  // cell with no line in it: then no cell carries an index and the cells take the strip's depth back
  const onLine = idx.map((r) => { const x = M + Math.ceil((r.x - M) / mod - 1e-6) * mod; return x + W * 0.045 <= r.x + r.w ? { ...r, x, w: r.x + r.w - x } : null; });
  if (withIdx && idx.length && idx.length === cells.length && onLine.every(Boolean)) plan.cellLabels = onLine as Rect[];
  else if (withIdx && idx.length === cells.length) for (const r of cells) r.h += lh;
  const all = cells.reduce((a, r) => ({ x: Math.min(a.x, r.x), y: Math.min(a.y, r.y), x1: Math.max(a.x1, r.x + r.w), y1: Math.max(a.y1, r.y + r.h) }), { x: Infinity, y: Infinity, x1: -Infinity, y1: -Infinity });
  if (cells.length) plan.boxes.graphic = { x: all.x, y: all.y, w: all.x1 - all.x, h: all.y1 - all.y };
  // the visible grid: hairline column and row lines over the page, or ticks at the margins
  if (k[5] < 0.5) {
    for (let i = 0; i <= cols; i++) lines.push([M + i * mod, 0, M + i * mod, pg.h, 0]);
    for (let y = top; y <= pg.h; y += mod) lines.push([0, y, pg.w, y, 0]);
  } else {
    const t = M * 0.4;
    for (let i = 0; i <= cols; i++) lines.push([M + i * mod, M - t - 6, M + i * mod, M - 6, 0], [M + i * mod, pg.h - M + 6, M + i * mod, pg.h - M + t + 6, 0]);
    for (let y = top; y <= bot + 0.5; y += mod) lines.push([M - t - 6, y, M - 6, y, 0], [pg.w - M + 6, y, pg.w - M + t + 6, y, 0]);
  }
  plan.rulings = lines;
  return plan;
}

// ---------------------------------------------------------------------------------------------------------------
// Now

function now(c: PartCtx): Plan {
  const { spec, W } = c;
  // edge turned on its side leaves the title a band too short for its words (9:16 and, with the real fonts, 3:4): it
  // stays upright, as Zurich's diagonal does; orbit and ticket turn one roll in four, so Now as a whole turns about one
  // in six (spec 8.1; review R25 M2)
  const name = layoutOf(c, NOW_LAYOUTS), cols = colsOf(spec, c.rf()), t0 = transformOf(c, true, 1 / 4);
  const transform: Transform = name === 'edge' ? 'none' : t0;
  const framedU = c.rf();
  const size0 = sizeOf(c);
  const pos = positions(c, POS_ODDS);
  const k = Array.from({ length: 8 }, () => c.rf());
  const framed = name === 'ticket' || framedU < 0.5;
  const g0 = gridOf(c, cols, transform);
  const g = framed ? gridOf(c, cols, transform, g0.G) : g0;
  const { pg, M, G, G1, mod, top, bot, innerW, innerH } = g;
  const size: SizeClass = name === 'edge' ? 'oversize' : size0;
  const plan = start(c, g, name, 'now', size, pos);
  plan.inert = ['layout.share', 'layout.axis', 'layout.flag', ...(name === 'edge' ? ['layout.size'] : []), ...(name === 'edge' ? ['layout.transform'] : [])];
  const lines: Seg[] = [];
  const M0 = g0.M;
  // the hairline frame one margin in (spec 8.1); the text keeps a gutter inside it
  if (framed) {
    const fy0 = M0, fy1 = pg.h - M0;
    lines.push([M0, fy0, pg.w - M0, fy0, 0], [pg.w - M0, fy0, pg.w - M0, fy1, 0], [pg.w - M0, fy1, M0, fy1, 0], [M0, fy1, M0, fy0, 0]);
    plan.inner = M;
  }
  const pairs = c.tx.info.on ? c.tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim()).length : 0;
  /** Equal fields across a box, one an info pair, on column lines where the grid divides evenly. */
  // a field must hold its pair at the least size, as the words say (never a face, 9.3): about 0.75 em a label letter,
  // 0.62 em a value letter at 16 px, an arrow's room and a gutter
  const pairW = c.tx.info.v.slice(0, 3).reduce((a, p) => Math.max(a, Math.max(p.k.trim().length * 0.75, p.v.trim().length * 0.62) * 16), 0) + Math.round(W * 0.034) + G;
  const fieldsIn = (B: Rect, n: number): Rect[] => {
    const have = Math.round((B.w + G) / mod), span = Math.max(Math.floor(have / n), Math.ceil(pairW / mod - 1e-6));
    return span > 0 && span * n <= have ? Array.from({ length: n }, (_, i) => ({ x: B.x + i * span * mod, y: B.y, w: span * mod - G, h: B.h })) : [];
  };
  const room = Math.round(W * 0.034);
  if (name === 'edge') {
    // the title to the full measure at the top or bottom edge, as large as fits; a shaped gradient or graded grid in the
    // rest; the labels in a row at the other edge
    const atTop = k[0] < 0.5;
    // the labels' text from the words (never a face, 9.3), a step larger in 9:16 as the setter sets it there
    // (textNeed counts two lines a value; where every value fits one line of its field at the least size, about 0.62 em
    // a letter, the setter sets one, review bundle 9 S4)
    const vals = c.tx.info.on ? c.tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim()) : [];
    const oneLine = vals.length > 0 && vals.every((p) => p.v.trim().length * 0.62 * MIN_INFO <= innerW / vals.length - G - room);
    const labNeed = (textNeed(only(c.tx, ['info', 'caption']), W, innerW, G) - (oneLine ? W * 0.026 * 1.2 : 0)) * (g.story ? 1.12 : 1);
    const lh = Math.max(g.ru, snapUp(labNeed + G, g.ru));
    // the title's box as deep as the title set to the measure needs (from the words, never a face), up to 55% of the
    // text area (review R25 S3: at 30 to 40% the title was held by its depth to half the measure)
    // (the gradient keeps a module's depth at least)
    const most = Math.min(innerH - lh - 2 * G1 - g.ru, snap(innerH * 0.55, g.ru));
    const th = Math.min(most, Math.max(snap(innerH * 0.3, g.ru), snapUp(edgeNeed(c.tx, W, innerW, G, most), g.ru)));
    plan.boxes.title = { x: M, y: atTop ? top : bot - th, w: innerW, h: th };
    plan.boxes.text = { x: M, y: atTop ? bot - lh : top, w: innerW, h: lh };
    plan.titleSide = atTop ? 'top' : 'bottom';
    // the labels and caption at the page's edge, so what the rhythm unit adds to their box lies on the gradient's
    // side, and the gradient runs over it to a gutter and a half off their text (review bundle 9 S4: the box snapped to
    // the rhythm unit left a bare band of ground between the gradient and the labels); their rows' places change nothing
    // (with text layers beyond the slots, spec 8.6, that room is theirs: the box and the gradient stay as they were, and
    // the bundle 9 fixer's crowded-list run, tests/dialects.test.ts, freed 4 of 11 crowded Now lists by turning the
    // lower layers off when the gradient took it)
    const run = c.keep <= 0;
    if (run) {
      plan.pos = { ...plan.pos, info: atTop ? 'foot' : 'head', caption: atTop ? 'foot' : 'head' };
      plan.inert.push('pos.info', 'pos.caption');
    }
    const T = plan.boxes.title, B = plan.boxes.text;
    const y0 = atTop ? T.y + T.h + G1 : run ? Math.min(B.y + B.h + G1, top + labNeed + G1) : B.y + B.h + G1;
    const y1 = atTop ? (run ? Math.max(B.y - G1, bot - labNeed - G1) : B.y - G1) : T.y - G1;
    const gb: Rect = framed ? { x: M, y: y0, w: innerW, h: y1 - y0 } : { x: 0, y: y0, w: pg.w, h: y1 - y0 };
    if (pairs && fieldsIn(B, pairs).length) {
      plan.infoCols = fieldsIn(B, pairs).map((f) => ({ ...f, w: f.w - room }));
      // each label's arrow, set by the type part after the label's ink (review R25 S2): towards the title
      plan.labelArrow = atTop ? 'up' : 'down';
    }
    plan.graphics = ['shade', 'gradgrid'];
    plan.rulings = lines;
    return finish(plan, g, gb.h > 0 ? gb : null);
  }
  if (name === 'orbit') {
    // one large disc, ring or arc construction off centre, on one side of the grid; the title at normal size and the
    // labels in the two corners of the other side, each label tied to the construction by a hairline
    const qx = k[0] < 0.5, qy = k[1] < 0.5;
    // the title's block on half the grid; the labels' block under (or over) it where its pairs fit there (from the
    // words), else across the whole measure at that edge, so the construction keeps its size (review R25 S4: a wide
    // labels' block left the construction a scrap at the page's edge)
    const tc0 = Math.max(2, Math.ceil(cols / 2 - 1e-9)), wide = pairs > 0 && tc0 < Math.max(pairs, Math.ceil((pairs * pairW) / mod - 1e-6));
    const tw = tc0 * mod - G, lw = wide ? innerW : tw;
    const th = Math.min(innerH * 0.5, Math.max(snap(innerH * 0.22, g.ru), snapUp(textNeed(only(c.tx, ['title', 'subtitle']), W, tw, G, 0.07), g.ru)));
    const lh = Math.min(innerH - th - G1, Math.max(g.ru, snapUp(textNeed(only(c.tx, ['info', 'caption']), W, lw, G) + G, g.ru)));
    plan.boxes.title = { x: qx ? M : M + (cols - tc0) * mod, y: qy ? top : bot - th, w: tw, h: th };
    plan.boxes.text = { x: wide || qx ? M : M + (cols - tc0) * mod, y: qy ? bot - lh : top, w: lw, h: lh };
    const B = plan.boxes.text;
    // the construction on the other side, a gutter and a half off the title's block, bleeding off the far edge by up to
    // a fifth of its size (at most 1.25 of the free width), at least 0.6 of the page's shorter side, and clear of a
    // labels' block across the measure
    const x0 = qx ? M + tc0 * mod + G1 - G : M + (cols - tc0) * mod - G1 + G, free = qx ? pg.w - x0 : x0, short = Math.min(pg.w, pg.h);
    const vLo = wide && !qy ? B.y + B.h + G1 : 0, vHi = wide && qy ? B.y - G1 : pg.h;
    const S = Math.max(0, Math.min(pg.h * 0.9, vHi - vLo, free * 1.25, Math.max(short * 0.6, free * (1.1 + 0.15 * k[2]))));
    const cy = Math.max(vLo + S / 2, Math.min(vHi - S / 2, pg.h * (qy ? 0.56 : 0.44))), cx = qx ? x0 + S / 2 : x0 - S / 2;
    const gb: Rect = { x: cx - S / 2, y: cy - S / 2, w: S, h: S };
    plan.anchor = { x: 0.5, y: 0.5 };
    plan.graphics = ['arcs', 'rings', 'disc', 'shade'];
    if (pairs && fieldsIn(B, pairs).length) {
      const fs = fieldsIn(B, pairs);
      plan.infoCols = fs;
      // the info pairs at the edge of their block that faces the construction, the caption at the other, so each
      // hairline starts at its label (over it) or at the info's rule (under the value), not across the room the rhythm
      // unit adds to the block (review bundle 9 M2); their rows' places change nothing
      plan.pos = { ...plan.pos, info: qy ? 'head' : 'foot', caption: qy ? 'foot' : 'head' };
      plan.inert.push('pos.info', 'pos.caption');
      // a hairline from each label, to a point inside the construction: over the label (towards the construction, by
      // about 0.55 em a letter at the label's size, short of any face's capitals, so the start stays over its ink), or
      // under the rule at the value's first letter
      const labS = W * 0.017 * (g.story ? 1.12 : 1);
      const ks = c.tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim());
      fs.forEach((f, i) => {
        const lw = Math.min(f.w - 4, (ks[i]?.k.trim().length ?? 0) * 0.55 * labS);
        const sx0 = qx && qy ? f.x + Math.max(2, lw) : f.x + 2, sy0 = qy ? f.y - 8 : f.y + f.h + 2;
        const dx = sx0 - cx, dy = sy0 - cy, dd = Math.hypot(dx, dy) || 1, r = S * 0.3, ex = cx + (dx / dd) * r, ey = cy + (dy / dd) * r;
        // a new design: no hairline that would run through another pair (a turned page has them in one row towards the construction)
        const through = drawsNew(spec, 'layout') && fs.some((q, j) => j !== i && ks[j] && meets([sx0, sy0, ex, ey], { x: q.x, y: qy ? q.y - 10 : q.y, w: Math.max(ks[j].k.trim().length * 0.8 * labS, ks[j].v.trim().length * 0.62 * W * 0.026), h: q.h + 10 }));
        if (!through) lines.push([sx0, sy0, ex, ey, 0]);
      });
    }
    plan.rulings = lines;
    return finish(plan, g, gb);
  }
  // ticket: a framed grid of fields like a form: the title in the largest field, a graded grid in another, one info
  // pair a field with its label and an arrow, the caption in a field of its own
  if (drawsNew(spec, 'layout')) return ticket(c, plan, g, { gLeft: k[1] < 0.5, titleTop: k[2] < 0.7, pairs, room, fieldsIn });
  const gcols = Math.max(1, Math.round(cols / 3)), tcols = cols - gcols, gLeft = k[1] < 0.5, titleTop = k[2] < 0.7;
  const hasInfo = pairs > 0, hasCap = c.tx.caption.on && !!c.tx.caption.v.trim();
  const capH = hasCap ? snapUp(W * 0.0185 * 1.3 + G * 2.4, g.ru * 0.5) : 0;
  const infoH = hasInfo ? snapUp(W * (0.017 * 1.4 + 0.026 * 1.2 * 2) + G * 2.4, g.ru * 0.5) : 0;
  const rest = innerH - capH - infoH;
  const r1 = rest;
  const yTitle = titleTop ? top : top + capH + infoH;
  const tf: Rect = { x: gLeft ? M + gcols * mod : M, y: yTitle, w: tcols * mod, h: r1 };
  const gf: Rect = { x: gLeft ? M : M + tcols * mod, y: yTitle, w: gcols * mod, h: r1 };
  plan.boxes.title = { x: tf.x, y: tf.y, w: tf.w - G, h: tf.h - G };
  const yI = titleTop ? top + r1 + G : top;
  // with no info and no caption the title's field is the text area
  plan.boxes.text = hasInfo || hasCap ? { x: M, y: yI, w: innerW, h: capH + infoH - G } : plan.boxes.title;
  const ge: Rect = { x: gf.x + (gLeft ? 0 : G), y: gf.y, w: gf.w - G, h: gf.h - G };
  // the field borders: under the title row (or above it), between the title and the graded field, between info fields
  const by = titleTop ? top + r1 : top + capH + infoH - G / 2;
  lines.push([M0, by, pg.w - M0, by, 0]);
  const bx = gLeft ? M + gcols * mod - G / 2 + G / 2 : M + tcols * mod - G / 2 + G / 2;
  lines.push([bx - G / 2, yTitle - (titleTop ? G : 0), bx - G / 2, yTitle + r1, 0]);
  if (hasInfo && fieldsIn({ x: M, y: 0, w: innerW, h: 0 }, pairs).length) {
    const I: Rect = { x: M, y: yI + (titleTop ? G * 0.5 : 0), w: innerW, h: infoH - G };
    const fs = fieldsIn(I, pairs);
    plan.infoCols = fs.map((f) => ({ ...f, w: f.w - room }));
    plan.labelArrow = 'right';
    fs.forEach((f, i) => { if (i) lines.push([f.x - G / 2, f.y - G / 2, f.x - G / 2, f.y + f.h, 0]); });
    if (hasCap) lines.push([M0, I.y + I.h + G * 0.3, pg.w - M0, I.y + I.h + G * 0.3, 0]);
  }
  plan.graphics = ['gradgrid'];
  plan.rulings = lines;
  return finish(plan, g, ge.w > 0 && ge.h > 0 ? ge : null);
}

/** Whether a line passes a box, read at steps of about 1 in 100 of it. */
const meets = ([x0, y0, x1, y1]: number[], b: Rect): boolean => { for (let i = 0; i <= 100; i++) { const x = x0 + ((x1 - x0) * i) / 100, y = y0 + ((y1 - y0) * i) / 100; if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return true; } return false; };

/**
 * The ticket of a new design (Pedro, 25 Dec 2026: "Keep, fix small faults"). The row of the fields is as deep as its words
 * (their sizes are the setter's, their lines judged from the words, never a face, 9.3), so the pairs stand under the line
 * over them, each between its own field lines, and no line runs behind them; the frame lies a gutter off the text area,
 * and every line meets the one that it ends at.
 */
function ticket(c: PartCtx, plan: Plan, g: Grid, o: { gLeft: boolean; titleTop: boolean; pairs: number; room: number; fieldsIn: (B: Rect, n: number) => Rect[] }): Plan {
  const { W } = c, { M, G, mod, cols, top, bot, innerW, innerH } = g, { gLeft, titleTop, pairs } = o;
  const x0 = M - G, x1 = M + innerW + G, y0 = top - G, y1 = bot + c.keep + G;
  const lines: Seg[] = [[x0, y0, x1, y0, 0], [x1, y0, x1, y1, 0], [x1, y1, x0, y1, 0], [x0, y1, x0, y0, 0]];
  const gcols = Math.max(1, Math.round(cols / 3)), tcols = cols - gcols, bx = M + (gLeft ? gcols : tcols) * mod - G / 2;
  const hasCap = c.tx.caption.on && !!c.tx.caption.v.trim(), kS = g.story && g.transform === 'none' ? 1.12 : 1, rule = G * 0.55 + Math.max(2, W * 0.003);
  const fs = pairs ? o.fieldsIn({ x: M, y: 0, w: innerW, h: 0 }, pairs) : [];
  const vals = c.tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim());
  // a value takes one line where it fits its field at the least size; a late candidate gives each two
  const one = c.k < 4 && vals.every((p) => p.v.trim().length * 0.62 * MIN_INFO <= (fs.length ? fs[0].w - o.room : innerW / Math.max(1, pairs) - G));
  const infoH = pairs ? W * kS * (0.017 * 1.25 + 0.026 * (one ? 1.15 : 2.4)) : 0, capH = hasCap ? W * kS * 0.0185 * 1.05 + rule : 0;
  const depth = pairs ? infoH + (hasCap ? G + capH : rule) : capH, rest = depth ? innerH - depth - 2 * G : innerH;
  const ty = depth && !titleTop ? top + depth + 2 * G : top, by = titleTop ? top + rest + G : top + depth + G, yI = titleTop ? by + G : top;
  plan.boxes.title = { x: gLeft ? M + gcols * mod : M, y: ty, w: (gLeft ? tcols * mod : tcols * mod - G), h: rest };
  // (the setter keeps a gutter after its last row too)
  plan.boxes.text = depth ? { x: M, y: yI, w: innerW, h: depth + G } : plan.boxes.title;
  if (depth) {
    lines.push([x0, by, x1, by, 0]);
    plan.pos = { ...plan.pos, info: 'head', caption: 'head' };
    plan.inert = [...(plan.inert ?? []), 'pos.info', 'pos.caption'];
  }
  // further layers have the room under the text area for themselves: a cell of its own at the foot
  const yf = c.keep ? bot + G : y1;
  if (c.keep) lines.push([x0, yf, x1, yf, 0]);
  lines.push([bx, depth && !titleTop ? by : y0, bx, depth && titleTop ? by : yf, 0]);
  if (fs.length) {
    plan.infoCols = fs.map((f) => ({ ...f, y: yI, h: infoH, w: f.w - o.room }));
    plan.labelArrow = 'right';
    fs.forEach((f, i) => { if (i) lines.push([f.x - G / 2, titleTop ? by : y0, f.x - G / 2, yI + infoH, 0]); });
  }
  plan.graphics = ['gradgrid'];
  plan.rulings = lines;
  const ge: Rect = gLeft ? { x: M, y: ty, w: gcols * mod - G, h: rest } : { x: M + tcols * mod, y: ty, w: gcols * mod, h: rest };
  return finish(plan, g, ge.w > 0 && ge.h > 0 ? ge : null);
}

/**
 * Now \`edge\`'s title and subtitle depth (spec 8.1: the title to the full measure, as large as fits), from the words:
 * the largest size at which the title's longest line, at about 0.62 em a letter, reaches 0.95 of the measure in one to
 * three lines (two at least for two words or more, as the width contrast sets them), held to the room \`most\`.
 */
export function edgeNeed(tx: PartCtx['tx'], W: number, inner: number, G: number, most: number): number {
  const sub = tx.subtitle.on && tx.subtitle.v.trim() ? W * 0.036 * 1.18 * 2 + G : 0;
  if (!(tx.title.on && tx.title.v.trim())) return sub;
  const words = tx.title.v.trim().split(/\s+/), lens = words.map((w) => w.length);
  // the shortest longest line, in letters, for each count of lines
  const best = (n: number): number => {
    if (n <= 1 || words.length <= 1) return lens.reduce((a, b) => a + b, 0) + words.length - 1;
    let out = Infinity;
    const go = (i: number, left: number, worst: number) => {
      if (left === 1) { out = Math.min(out, Math.max(worst, lens.slice(i).reduce((a, b) => a + b, 0) + words.length - i - 1)); return; }
      for (let j = i + 1; j <= words.length - left + 1; j++) go(j, left - 1, Math.max(worst, lens.slice(i, j).reduce((a, b) => a + b, 0) + j - i - 1));
    };
    go(0, Math.min(n, words.length), 0);
    return out;
  };
  // the count of lines that sets the title largest within the room; where none fits, the one that needs least
  let fitPx = 0, fitH = 0, need = Infinity;
  for (let n = words.length > 1 ? 2 : 1; n <= Math.min(3, words.length); n++) {
    const px = (0.95 * inner) / (Math.max(1, best(n)) * 0.62), h = n * px * 0.94 + sub;
    if (h <= most && px > fitPx) { fitPx = px; fitH = h; }
    need = Math.min(need, h);
  }
  return fitPx ? fitH : Math.min(need, most);
}

/** The plan of a dialect of R25. */
export function dialectPlan(c: PartCtx, d: Dialect): Plan {
  return d === 'basel' ? basel(c) : d === 'programme' ? programme(c) : now(c);
}

export { rectsMeet };
