/**
 * Swiss layout (spec 8.0, 8.1, 8.5): the grid is the design. Eight layouts on a 6-column grid, the axis column,
 * the position of each text slot, then the variety on top: a tilt of the whole composition or a quarter turn
 * (each about one roll in six), and the title size class. Bleeding boxes reach the canvas edge however the page
 * is turned.
 *
 * Rules from the tuning pass (docs/tuning-R5.md): no small title on a tilted or turned page (review R13 item 2)
 * or in type only; no quarter turn with the vertical title (it would read upside down); in 9:16 the graphic
 * takes more of the page, so the text block is not left small in a tall field of ground (review R1). On a tilted
 * page every layout gives its text the room to keep the title within 25% of its upright size (review R5 S1). The
 * vertical layout's and the row split's graphic bleed (review R5 S2).
 */
import { bleed, frameFor } from '../frame';
import { SIZE_CLASSES, TRANSFORMS, type LayoutPart, type PartCtx, type Plan, type SizeClass, type Transform } from '../types';
import type { Rect } from '../../geom';
import { SLOTS, type Slot } from '../../spec';
import { layoutPicker, paramChoice, sizeControl, transformControl, withDrawn, type Ranged } from '../../controls';
import { mix, rng } from '../../rng';
import type { Xf } from '../../geom';
import type { Dialect, Spec } from '../../spec';
import { dialectPlan } from './swiss-dialects';
import { BASEL_LAYOUTS, NOW_LAYOUTS, PROGRAMME_LAYOUTS } from './swiss-lists';
import { choice } from '../../controls';
import { turnPick } from '../../energy';
import { moodLayoutsOf } from '../../../data/moods';
import { uprightFor, withVertical } from '../shared/vertical';

/** Zurich as R5 built it: eight layouts. */
export const SWISS_LAYOUTS_R5 = ['graphic-above', 'graphic-below', 'full-bleed', 'column', 'type-only', 'vertical', 'centred-low', 'split'];
/** The four constructive layouts of Zurich (spec 8.1, R24). */
export const SWISS_CONSTRUCTIVE = ['diagonal', 'centre', 'bands', 'corner'];
/** Zurich's twelve layouts (spec 8.1). */
export const SWISS_LAYOUTS = [...SWISS_LAYOUTS_R5, ...SWISS_CONSTRUCTIVE];
/** Swiss's four dialects (spec 8.1), in the order of the Dialect control. */
export const SWISS_DIALECTS: Dialect[] = ['zurich', 'basel', 'programme', 'now'];
/** Each dialect's layouts (spec 8.1). */
export const SWISS_LAYOUTS_OF: Partial<Record<Dialect, string[]>> = { zurich: SWISS_LAYOUTS, basel: BASEL_LAYOUTS, programme: PROGRAMME_LAYOUTS, now: NOW_LAYOUTS };
/** Every Swiss layout: Zurich's twelve, then Basel's, Programme's and Now's three (spec 8.0: 21). */
export const SWISS_ALL_LAYOUTS = [...SWISS_LAYOUTS, ...BASEL_LAYOUTS, ...PROGRAMME_LAYOUTS, ...NOW_LAYOUTS];
/** How the layout stream picks a dialect where none is set (spec 8.1: Zurich 40, Now 25, Basel 20, Programme 15 in 100). */
export const DIALECT_ODDS: [Dialect, number][] = [['zurich', 40], ['now', 25], ['basel', 20], ['programme', 15]];
/**
 * The salt of the dialect's own draw from the layout seed: a stream apart from the one every layout reads, so a design
 * drawn in Zurich reads its layout stream as it did before R25 (a kept Zurich design draws the same Scene).
 */
export const DIALECT_SALT = 0xd1a1;
/**
 * The dialect a Swiss spec draws in (spec 3, 8.1): a picked layout names its dialect and wins; then `pick.dialect`; a
 * first graphic picked by hand with no dialect set draws in Zurich, the dialect that lists every graphic; else the
 * layout seed by DIALECT_ODDS. Never the colour or type seed (9.3).
 */
export function swissDialectOf(spec: Pick<Spec, 'pick' | 'seeds'> & { style?: Spec['style'] }): Dialect {
  // a Swiss layout part drawn for another style (a mix of parts, spec 8.7, 8.8) lays out in Zurich
  if (spec.style && spec.style !== 'swiss') return 'zurich';
  const l = spec.pick.layout;
  if (l) for (const d of SWISS_DIALECTS) if (SWISS_LAYOUTS_OF[d]!.includes(l)) return d;
  if (spec.pick.dialect && SWISS_DIALECTS.includes(spec.pick.dialect)) return spec.pick.dialect;
  if (spec.pick.motif) return 'zurich';
  const u = rng(mix(spec.seeds.layout, DIALECT_SALT))() * 100;
  let acc = 0;
  for (const [d, w] of DIALECT_ODDS) { acc += w; if (u < acc) return d; }
  return 'zurich';
}

/** The grid's column counts (spec 8.1: 4, 6, 8 or 12, 6 about half the time; Advanced `layout.cols`). */
export const SWISS_COLS = [4, 6, 8, 12];
const COLS_ODDS = [4, 6, 6, 6, 8, 12];
/** The margin's range as a share of the style's own (spec 10.3: `layout.margin`, 0.5 to 1.5). */
export const SWISS_MARGIN = { min: 0.5, max: 1.5 };
/** What each constructive layout builds its graphic from (spec 8.1); the Elements filter narrows it, and wins. */
export const CONSTRUCTS: Record<string, string[]> = {
  diagonal: ['lines', 'bars', 'steps', 'blocks', 'rules'],
  centre: ['arcs', 'rings', 'rays', 'squares', 'disc'],
  corner: ['arcs', 'rays', 'steps', 'quarter'],
};
/** The terms of the progressions bands' depths step by (spec 8.0): arithmetic, doubling, Fibonacci, root two. */
const BAND_SERIES = [[1, 2, 3, 4], [1, 2, 4, 8], [1, 2, 3, 5], [1, Math.SQRT2, 2, 2 * Math.SQRT2]];
/** The positions of each text slot (spec 8.5), the first the default; weights by repetition. */
export const SWISS_POS: Record<Slot, string[]> = { title: ['top', 'low'], subtitle: ['under', 'over'], info: ['foot', 'head'], caption: ['foot', 'head'] };
const POS_ODDS: Record<Slot, string[]> = { title: ['top', 'top', 'low'], subtitle: ['under', 'under', 'under', 'over'], info: ['foot', 'foot', 'head'], caption: ['foot', 'foot', 'head'] };

/** What `layout.flag` means in each layout that reads it: the control's caption, then its labels for 0 and 1. */
const FLAG_OF: Record<string, [string, string, string]> = {
  'graphic-above': ['Graphic', 'Inset', 'Bleed'], 'graphic-below': ['Graphic', 'Inset', 'Bleed'], 'centred-low': ['Graphic', 'Inset', 'Bleed'],
  'full-bleed': ['Panel', 'Low', 'Top'], column: ['Column', 'Right', 'Left'], split: ['Field', 'Low', 'Top'],
};

/** The layouts whose graphic takes a share of the text area's height (`layout.share`), and set text on the axis. */
const SHARE_LAYOUTS = ['graphic-above', 'graphic-below'];
/** The layouts whose inset graphic bleeds on a tilted or turned page whatever `layout.flag` says. */
const BLEED_TURNED = ['graphic-above', 'graphic-below', 'centred-low'];
/**
 * The graphic's share of the text area (spec 10.3 graphic share), as a share of the one the style gives this design:
 * the most is the style's own (a larger graphic dropped a tilted 3:4 page to the fallback, review R10 fix), the least
 * six tenths of it.
 */
export const SWISS_SHARE = { min: 0.6, max: 1 };
/** The graphic's share the style rolls with no Advanced value: on a tilted page (smaller than the canvas) the graphic
 * gives up room so the title keeps its size (spec 8.1: graphics pay for the tilt); a quarter turn keeps the page's
 * size, so its graphic keeps its share (review R5 S2). */
const shareOf = (transform: string, tall: boolean, square: boolean) => (transform === 'tilt' ? (square ? 0.3 : 0.36) : transform !== 'none' ? (square ? 0.4 : 0.44) : tall ? 0.6 : square ? 0.54 : 0.58);
const shareControl = (): Ranged => ({ kind: 'range', id: 'layout.share', label: 'Graphic', where: { at: 'params', key: 'layout.share' }, facet: 'layout', min: SWISS_SHARE.min, max: SWISS_SHARE.max, step: 0.02, shown: 1 });

/**
 * The grid's column count: Advanced `layout.cols`, else the layout stream's second draw (`u`; read from the stream's
 * start where no draw is given, so the Layout tab can show the count drawn, spec 10.3).
 */
export function colsOf(spec: { seeds: { layout: number }; params: Record<string, unknown> }, u?: number): number {
  if (SWISS_COLS.includes(Number(spec.params['layout.cols']))) return Number(spec.params['layout.cols']);
  if (u === undefined) { const r = rng(spec.seeds.layout); r(); u = r(); }
  return COLS_ODDS[Math.floor(u * COLS_ODDS.length)];
}
const snap = (v: number, mod: number) => Math.max(mod, Math.round(v / mod) * mod);
const marginControl = (): Ranged => ({ kind: 'range', id: 'layout.margin', label: 'Margin', where: { at: 'params', key: 'layout.margin' }, facet: 'layout', min: SWISS_MARGIN.min, max: SWISS_MARGIN.max, step: 0.05, shown: 1 });
/** The layouts that refuse a transform: `diagonal` keeps every text item level while its graphic runs at the angle. */
const LEVEL_ONLY = ['diagonal'];

/**
 * `diagonal`'s axis (spec 8.1): at theta degrees, a gutter from the text block's corner nearest the graphic; the graphic
 * is the whole side of it away from the block, as a box in the axis's frame. `area` is that side's area on the page.
 */
export function diagonalCut(pg: Rect, TR: Rect, theta: number, atTop: boolean, gap: number): { box: Rect; frame: Xf; area: number } {
  const t = (theta * Math.PI) / 180, phi = atTop ? -t : t, ux = Math.cos(phi), uy = Math.sin(phi);
  const nx = atTop ? -uy : uy, ny = atTop ? ux : -ux;
  const cx = TR.x + TR.w, cy = atTop ? TR.y + TR.h : TR.y;
  const px = cx + nx * gap, py = cy + ny * gap, e = 4;
  const pts = [[0, 0], [pg.w, 0], [pg.w, pg.h], [0, pg.h]];
  const cs = pts.map(([x, y]) => ({ s: (x - px) * ux + (y - py) * uy, d: (x - px) * nx + (y - py) * ny }));
  const s0 = Math.min(...cs.map((q) => q.s)) - e, s1 = Math.max(...cs.map((q) => q.s)) + e, D = Math.max(1, ...cs.map((q) => q.d)) + e;
  // the page clipped to the graphic's side (d > 0 is away from the block: the box's frame has it at y < 0 at the foot)
  const side = atTop ? 1 : -1, poly: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const a = pts[i], b = pts[(i + 1) % 4], da = cs[i].d, db = cs[(i + 1) % 4].d;
    if (da > 0) poly.push(a);
    if (da > 0 !== db > 0) { const f = da / (da - db); poly.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
  }
  let area = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; area += a[0] * b[1] - b[0] * a[1]; }
  return { box: side > 0 ? { x: s0, y: 0, w: s1 - s0, h: D } : { x: s0, y: -D, w: s1 - s0, h: D }, frame: { x: px, y: py, rot: phi }, area: Math.abs(area) / 2 };
}

/**
 * `centre`'s construction (spec 8.1, review R24 S2): a square box on a grid crossing (a column line by a row line, the
 * rows half a module apart from the text area's top) that keeps a gutter off the text block and bleeds off no more than two edges (never
 * past both sides of an axis). Of the crossings whose largest such box has a radius of at least 0.42 of the page's short
 * side, the ones covering the most page are kept and `u` picks among them; the radius is that largest, less up to a
 * tenth by `v`, never below the 0.42. With none that large, the crossing with the largest box.
 */
export function centreOf(pg: Rect, TR: Rect, M: number, top: number, mod: number, cols: number, gap: number, atTop: boolean, v: number, u: number): Rect {
  const short = Math.min(pg.w, pg.h), want = 0.42 * short;
  const rows = Math.max(1, Math.floor((2 * (pg.h - top)) / mod));
  const R = TR.x + TR.w + gap, T = TR.y - gap, B = TR.y + TR.h + gap;
  const cands: { x: number; y: number; r: number; a: number }[] = [];
  for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) {
    const x = M + i * mod, y = top + (j * mod) / 2;
    // a box of radius r keeps off the block where it is right of it, or below it (above it, the block at the foot)
    let r = Math.max(x - R, atTop ? y - B : T - y);
    if (x <= R && (atTop ? y <= B : y >= T)) continue;
    r = Math.min(r, Math.max(x, pg.w - x) - 1, Math.max(y, pg.h - y) - 1);
    if (r < mod / 2) continue;
    const a = (Math.min(pg.w, x + r) - Math.max(0, x - r)) * (Math.min(pg.h, y + r) - Math.max(0, y - r));
    cands.push({ x, y, r, a });
  }
  if (!cands.length) return { x: pg.w - M - mod, y: atTop ? pg.h - M - mod : M, w: mod, h: mod };
  const big = cands.filter((q) => q.r >= want);
  const pool = (big.length ? big : cands).sort((p, q) => q.a - p.a || p.x - q.x || p.y - q.y);
  const top4 = pool.slice(0, Math.min(pool.length, 4)), q = top4[Math.floor(u * top4.length)];
  const r = Math.max(Math.min(q.r, want), q.r * (1 - 0.1 * v));
  return { x: q.x - r, y: q.y - r, w: 2 * r, h: 2 * r };
}

/**
 * How tall the four slots' text is, estimated from the words alone (never a face, so the type seed moves no graphic,
 * 9.3): a title of up to three lines at a tenth of the width, the subtitle's two lines, info's label and two value
 * lines, the caption and its rule, with a gutter between each. Swiss `bands` sizes the text's field by it.
 */
export function textNeed(tx: PartCtx['tx'], W: number, inner: number, G: number, title = 0.1): number {
  let h = 0, n = 0;
  if (tx.title.on && tx.title.v.trim()) {
    const px = W * title, per = Math.max(4, Math.floor(inner / (px * 0.55)));
    h += Math.min(3, Math.ceil(tx.title.v.trim().length / per)) * px * 0.94; n++;
  }
  if (tx.subtitle.on && tx.subtitle.v.trim()) { h += Math.min(2, Math.ceil(tx.subtitle.v.trim().length / Math.max(8, Math.floor(inner / (W * 0.036 * 0.5))))) * W * 0.036 * 1.18; n++; }
  if (tx.info.on && tx.info.v.slice(0, 3).some((p) => p.k.trim() || p.v.trim())) { h += W * (0.017 * 1.4 + 0.026 * 1.2 * 2); n++; }
  if (tx.caption.on && tx.caption.v.trim()) { h += W * 0.0185 * 1.3 + G; n++; }
  return h + Math.max(0, n - 1) * G;
}

/** The Dialect control (spec 8.1, 10.2): Any lets the layout stream pick; a picked layout of another dialect goes. */
export function dialectControl() {
  const names: Record<string, string> = { zurich: 'Zurich', basel: 'Basel', programme: 'Programme', now: 'Now' };
  const d = choice('pick.dialect', 'Dialect', { at: 'pick', key: 'dialect' }, null, SWISS_DIALECTS, (v) => names[String(v)] ?? String(v));
  d.options[0].label = 'Any';
  d.set = (s, v) => {
    const dialect = (v === null ? null : v) as Dialect | null, of = dialect ? SWISS_LAYOUTS_OF[dialect] : null;
    return { ...s, pick: { ...s.pick, dialect, layout: of && s.pick.layout && !of.includes(s.pick.layout) ? null : s.pick.layout } };
  };
  return d;
}

const swissLayout0: LayoutPart = {
  id: 'swiss', layouts: SWISS_ALL_LAYOUTS, margin: 72, positions: SWISS_POS, dialects: SWISS_DIALECTS, layoutsOf: SWISS_LAYOUTS_OF,
  dialectOf: (spec) => swissDialectOf(spec),
  // spec 10.3 Layout: the layout, the transform, the title size class, the axis column, whether an inset graphic
  // bleeds and the graphic's share, each only where the design reads it (review R10 S1): the axis where the layout
  // sets text on it (column 3 only on an upright page: a tilted or turned one holds it to column 2), the flag where
  // the layout reads it (a tilted or turned page bleeds an inset graphic whatever it says), the share in the two
  // layouts whose graphic takes a share of the text area
  controls: ({ scene, spec }) => {
    const turned = scene.transform !== 'none', f = FLAG_OF[scene.frame], d = swissDialectOf(spec);
    // the dialect, the layouts of the dialect asked for (every one with none set), the transforms and size classes the
    // dialect allows (spec 8.1: no tilt in Basel and Now, no turn in Programme, no oversize class outside Zurich)
    const list = spec.pick.dialect ? SWISS_LAYOUTS_OF[spec.pick.dialect] ?? SWISS_ALL_LAYOUTS : SWISS_ALL_LAYOUTS;
    const dc = withDrawn(dialectControl(), d);
    if (d !== 'zurich') return [dc, layoutPicker(list), ...(d === 'programme' ? [] : [transformControl(['none', 'quarter'])]), sizeControl(['small', 'normal']),
      withDrawn(paramChoice('layout.cols', 'Columns', SWISS_COLS, (v) => String(v)), colsOf(spec)), marginControl()];
    return [
      dc, layoutPicker(list), ...(LEVEL_ONLY.includes(scene.frame) ? [] : [transformControl()]), sizeControl(),
      withDrawn(paramChoice('layout.cols', 'Columns', SWISS_COLS, (v) => String(v)), colsOf(spec)), marginControl(),
      ...(SHARE_LAYOUTS.includes(scene.frame) ? [paramChoice('layout.axis', 'Axis', turned ? [0, 1] : [0, 1, 2], (v) => `Col ${Number(v) + 1}`)] : []),
      ...(f && !(turned && BLEED_TURNED.includes(scene.frame)) ? [paramChoice('layout.flag', f[0], [0, 1], (v) => f[v ? 2 : 1])] : []),
      ...(SHARE_LAYOUTS.includes(scene.frame) ? [shareControl()] : []),
    ];
  },
  plan(c) {
    // Basel, Programme and Now (spec 8.1, R25) lay out apart; Zurich reads the layout stream as it did before them
    const dialect = swissDialectOf(c.spec);
    if (dialect !== 'zurich') return dialectPlan(c, dialect);
    const { W, H, spec, story } = c, prm = spec.params;
    // the layout stream, in a fixed order: layout, columns, axis, flag, transform, tilt angle, size class, band,
    // positions, then the constructive layouts' own draws (always taken, so nothing before them moves)
    const li = SWISS_LAYOUTS.indexOf(spec.pick.layout ?? '');
    const ua = c.rf();
    // a mood's recipe line may narrow the list (review R30 S3: Text only draws no layout built round a graphic box)
    const only = spec.style === 'swiss' ? (moodLayoutsOf(spec.pick, 'swiss', 'zurich') ?? []).filter((l) => SWISS_LAYOUTS.includes(l)) : [];
    let arche = li >= 0 ? li : only.length ? SWISS_LAYOUTS.indexOf(only[Math.floor(ua * only.length)]) : Math.floor(ua * SWISS_LAYOUTS.length);
    // type only cannot carry a picked motif
    if (li < 0 && spec.pick.motif && SWISS_LAYOUTS[arche] === 'type-only') arche = 1;
    const name = SWISS_LAYOUTS[arche];
    // the grid (spec 8.1): 4, 6, 8 or 12 columns, 6 about half the time; it shapes every graphic box, so it is the
    // layout stream's alone, the same for every candidate
    const cols = colsOf(spec, c.rf());
    const ax6 = c.cand([0, 0, 1, 2]);
    let flag = c.rf() < 0.5;
    if (typeof prm['layout.flag'] === 'number') flag = prm['layout.flag'] >= 0.5;
    const axSet = typeof prm['layout.axis'] === 'number' ? Math.max(0, Math.min(2, Math.round(prm['layout.axis']))) : ax6;
    // the transform shapes every graphic box, so it is the same for every candidate: the type seed never moves a graphic (9.3)
    let transform: Transform = turnPick(['none', 'none', 'none', 'none', 'tilt', 'quarter'], c.rf(), spec);
    const u = c.rf();
    let size: SizeClass = c.cand(['small', 'normal', 'normal', 'oversize'] as SizeClass[], 'normal');
    const band = c.rf();
    const pos: Partial<Record<Slot, string>> = {};
    for (const s of SLOTS) {
      const v = c.cand(POS_ODDS[s], SWISS_POS[s][0]), set = c.tx[s].pos;
      pos[s] = set && SWISS_POS[s].includes(set) ? set : v;
    }
    // the constructive layouts' draws (spec 8.1)
    const k1 = c.rf(), k2 = c.rf(), k3 = c.rf(), k4 = c.rf(), k5 = c.rf(), k6 = c.rf();
    const smallText = c.cand(['small', 'small', 'normal'] as SizeClass[], 'normal');
    // with info and caption both at the head, a title at the top too would leave the foot bare: it goes low (tuning)
    if (pos.info === 'head' && pos.caption === 'head' && !c.tx.title.pos) pos.title = 'low';
    const pt = prm['layout.transform'], ps = prm['layout.size'];
    if (name === 'vertical' && transform === 'quarter') transform = 'none';
    if (TRANSFORMS.includes(pt as Transform)) transform = pt as Transform;
    // diagonal keeps every text item level: its graphic runs at the angle, the page does not (spec 8.1)
    if (LEVEL_ONLY.includes(name)) transform = 'none';
    transform = uprightFor(spec, transform);
    // centre sets its text small in the corner block; a long title (over four words) keeps the normal class, whose
    // three lines it needs at the block's width
    if (name === 'centre' && transform === 'none' && !SIZE_CLASSES.includes(ps as SizeClass) && c.tx.title.v.trim().split(/\s+/).length <= 4) size = smallText;
    if (size === 'small' && transform !== 'none') size = 'normal';
    // type only is carried by its title alone
    if (name === 'type-only') size = 'oversize';
    if (SIZE_CLASSES.includes(ps as SizeClass)) size = ps as SizeClass;
    const deg = (u < 0.5 ? -1 : 1) * (9 + 5 * ((u * 2) % 1));
    const fr = frameFor(transform, deg, W, H, story), pg = fr.page;
    // the margin (spec 8.1, 10.3: 72 px at 1080, Advanced 0.5 to 1.5 of it)
    const mk = typeof prm['layout.margin'] === 'number' && Number.isFinite(prm['layout.margin']) ? Math.max(SWISS_MARGIN.min, Math.min(SWISS_MARGIN.max, prm['layout.margin'])) : 1;
    const M = Math.round(W * 0.0667 * mk), G = Math.round(W * 0.028), innerW = pg.w - 2 * M, mod = innerW / cols;
    // depths snap to rows of a sixth of the measure at most (a 4-column grid's module is too coarse a row: review of
    // the tilted full-bleed at R24), so a column count never shrinks the room the text gets
    const ru = Math.min(mod, innerW / 6);
    /** Whole columns for a share of the grid. */
    const cn = (f: number) => Math.max(1, Math.round(f * cols));
    const top = transform === 'none' ? (story ? c.top : M) : M;
    const bot = transform === 'none' ? (story ? c.bot : H - M - c.keep) : pg.h - M - c.keep, innerH = bot - top;
    // the axis column (spec 8.1, 10.3 `layout.axis`): a sixth or two of the measure, on the nearest column line; a
    // tilted or turned page holds it to the first sixth
    let axis = Math.round(((transform !== 'none' ? Math.min(axSet, 1) : axSet) * cols) / 6);
    // text layers beyond the slots are text too (spec 8.6): a design of body or labels alone keeps its text area
    const any = SLOTS.some((s) => c.tx[s].on) || c.keep > 0;
    const turned = transform !== 'none', tilted = transform === 'tilt';
    const tall = story && transform === 'none', square = Math.abs(pg.h / pg.w - 1) < 0.05;
    /** The graphic's share of the text area's height. */
    let gshare = shareOf(transform, tall, square);
    const sh = prm['layout.share'];
    if (typeof sh === 'number' && Number.isFinite(sh)) gshare *= Math.max(SWISS_SHARE.min, Math.min(SWISS_SHARE.max, sh));

    // on a tilted or turned page an inset graphic would float in a field of ground: it bleeds instead (tuning)
    const out = flag || turned;
    let MR: Rect | null = { ...pg }, TR: Rect = { x: M, y: top, w: innerW, h: innerH }, title: Rect | null = null;
    let panel: Rect | null = null, field: Rect | null = null, titleUp = false;
    let gframe: Xf | undefined, fields: Rect[] | undefined, graphic2: Rect | undefined, anchor: { x: number; y: number } | undefined;
    const G1 = G * 1.4;
    if (any) {
      const mh = snap(innerH * gshare, ru);
      switch (name) {
        case 'graphic-above':
          MR = out ? { x: 0, y: 0, w: pg.w, h: top + mh } : { x: M, y: top, w: innerW, h: mh };
          TR = { x: M, y: top + mh + G1, w: innerW, h: innerH - mh - G1 };
          break;
        case 'graphic-below':
          MR = out ? { x: 0, y: bot - mh, w: pg.w, h: pg.h - bot + mh } : { x: M, y: bot - mh, w: innerW, h: mh };
          TR = { x: M, y: top, w: innerW, h: innerH - mh - G1 };
          break;
        case 'full-bleed': {
          // on a tilted or turned page the panel and the text take the page's whole width, so the title keeps its size (review R5 S1)
          const ph = snap(innerH * (turned ? 0.62 : tall ? 0.42 : 0.5), ru), atTop = flag, pc = Math.max(3, Math.floor((5 * cols) / 6));
          panel = { x: 0, y: atTop ? 0 : pg.h - (ph + (pg.h - bot) + M * 0.6), w: turned ? pg.w : M + mod * pc, h: ph + (atTop ? top : pg.h - bot) + M * 0.6 };
          // the text a gutter short of the panel's edge, so its info columns take whole columns of the grid
          TR = { x: M, y: atTop ? top : panel.y + M * 0.6, w: turned ? innerW : mod * pc - G, h: ph };
          break;
        }
        case 'column': {
          // the band takes half the grid (a quarter on a tilted page), leaving the text three columns at least; it
          // stops a gutter short of the column line the text starts on (spec 8.1: text sits on column lines)
          const cw = Math.max(1, Math.min(tilted ? cn(1 / 4) : cn(1 / 2), cols - 3)), bw = M + cw * mod;
          MR = flag ? { x: 0, y: 0, w: bw - G, h: pg.h } : { x: pg.w - bw, y: 0, w: bw, h: pg.h };
          TR = flag ? { x: bw, y: top, w: pg.w - M - bw, h: innerH } : { x: M, y: top, w: (cols - cw) * mod - G, h: innerH };
          axis = 0;
          break;
        }
        case 'type-only':
          // the title takes the whole measure: no axis indent (review R5 S2)
          MR = null;
          axis = 0;
          // on a tilted or turned page it takes part of the right margin and the bottom, so a title the width binds
          // keeps its size (S1); it starts on the margin's column line
          if (turned) TR = { x: M, y: M * 0.6, w: pg.w - M * 1.6, h: pg.h - M * 1.2 };
          break;
        case 'vertical': {
          const on = c.tx.title.on && !!c.tx.title.v.trim();
          // a tilted page is smaller: the strip keeps its columns and gives up most of its gutter, so the title keeps its size
          const sc = on ? Math.max(1, Math.min(cols - 3, band < 0.5 && !turned ? cn(1 / 4) : Math.ceil(cols / 3))) : 0, sw = sc * mod - (tilted ? G * 0.3 : G), x0 = M + sc * mod;
          // a tilted page gives the text more of its height: the graphic pays for the tilt (spec 8.1)
          const gh = snap(innerH * (tilted ? 0.56 : tall ? 0.7 : square ? 0.64 : 0.7), ru);
          if (on) { title = { x: M, y: top, w: sw, h: innerH }; titleUp = true; }
          // the graphic always bleeds off the top and the side: inset beside the title strip it left a frame of bare
          // ground (review R5 S2)
          MR = { x: x0, y: 0, w: pg.w - x0, h: top + gh };
          TR = { x: x0, y: top + gh + G1, w: pg.w - M - x0, h: innerH - gh - G1 };
          axis = 0;
          break;
        }
        case 'centred-low': {
          // on a tilted or turned page: no side indent and a smaller graphic, so the title keeps its size (review R5 S1)
          const gh = snap(innerH * (tilted ? (square ? 0.26 : 0.3) : tall ? 0.56 : square ? 0.44 : 0.5), ru), ind = turned || cols < 6 ? 0 : cn(1 / 6) * mod;
          field = { ...pg };
          MR = out ? { x: 0, y: 0, w: pg.w, h: top + gh } : { x: M, y: top, w: innerW, h: gh };
          TR = { x: M + ind, y: top + gh + G1, w: innerW - 2 * ind, h: innerH - gh - G1 };
          axis = 0;
          break;
        }
        case 'split': {
          if (band < 0.6) {
            // two fields meeting on a row line: the text on the coloured one, the graphic on the ground
            const th = snap(innerH * (turned ? 0.68 : tall ? 0.38 : 0.42), ru), y0 = flag ? 0 : bot - th - M * 0.6;
            field = flag ? { x: 0, y: 0, w: pg.w, h: top + th + M * 0.6 } : { x: 0, y: y0, w: pg.w, h: pg.h - y0 };
            TR = { x: M, y: flag ? top : y0 + M * 0.6, w: innerW, h: th };
            // the graphic fills the ground's field, edge to edge, so the two fields meet (review R5 S2: an inset
            // graphic left a frame of bare ground round it)
            MR = flag ? { x: 0, y: field.h, w: pg.w, h: pg.h - field.h } : { x: 0, y: 0, w: pg.w, h: y0 };
          } else {
            // on a column line: two thirds of the grid in colour with the text, the rest the graphic, bleeding; a
            // tilted page gives the text three quarters (review R5 S1); the text starts on a column line
            const fc = Math.max(3, Math.min(cols - 1, tilted ? cn(0.75) : cn(2 / 3)));
            if (flag) {
              const fw = M + fc * mod + G / 2;
              field = { x: 0, y: 0, w: fw, h: pg.h };
              TR = { x: M, y: top, w: fc * mod - G, h: innerH };
              MR = { x: fw, y: 0, w: pg.w - fw, h: pg.h };
            } else {
              const L = M + (cols - fc) * mod;
              field = { x: L - G, y: 0, w: pg.w - L + G, h: pg.h };
              TR = { x: L, y: top, w: pg.w - M - L, h: innerH };
              MR = { x: 0, y: 0, w: L - G - G / 2, h: pg.h };
            }
          }
          axis = 0;
          break;
        }
        case 'diagonal': {
          // the graphic built on an axis of 30, 45 or 60 degrees across the page, bleeding off, the text level in a
          // block at the foot (or the head) on the grid (spec 8.1). The block takes at most two thirds of the measure
          // (three of a 4-column grid's four) and 0.4 of the text area's height; the axis passes a gutter from its corner nearest the graphic, and the
          // graphic's side holds at least 45% of the page (review R24 S1): where the drawn angle and width leave
          // less, the block gives up a column at a time, then the other angles are tried
          const t0 = Math.floor(k1 * 3), atTop = k2 < 0.35;
          const fracs = [1 / 2, 2 / 3, 2 / 3];
          // half the measure at least (a narrower block dropped an eight-word title to the fallback on the real fonts),
          // and three columns, so info's three pairs keep whole columns on the grid (a 4-column grid: three of four)
          const least = Math.min(cols, Math.max(3, Math.ceil(cols / 2 - 1e-9))), most = Math.max(least, Math.floor((2 * cols) / 3 + 1e-9));
          const tc0 = Math.min(most, Math.max(least, cn(fracs[Math.floor(k3 * 3)])));
          // the block's height: 0.4 of the text area (0.54, as R24 had it, with text layers beyond the slots, which are
          // set in the block too), or, where that is more, what its words need at its width with the
          // title near its least size, to the nearest row (an eight-word title fell back at 0.4; words only, so the type
          // seed moves no graphic, 9.3)
          const thOf = (tc: number) => Math.min(innerH, Math.max(ru, Math.floor((innerH * (c.keep > 0 ? 0.54 : 0.4)) / ru + 1e-9) * ru, Math.round(textNeed(c.tx, W, tc * mod, G, 0.045) / ru) * ru));
          const area = pg.w * pg.h;
          // the drawn width first, then narrower, then wider; with text layers beyond the slots (spec 8.6), which are set
          // in the block's width, the widest first
          const widths = c.keep > 0 ? Array.from({ length: most - least + 1 }, (_, i) => most - i)
            : [...Array.from({ length: tc0 - least + 1 }, (_, i) => tc0 - i), ...Array.from({ length: most - tc0 }, (_, i) => tc0 + 1 + i)];
          let best: { theta: number; tc: number; a: number } | null = null;
          for (let j = 0; j < 3 && !(best && best.a >= 0.45 * area); j++) {
            const theta = [30, 45, 60][(t0 + j) % 3];
            for (const tc of widths) {
              const th = thOf(tc), g = diagonalCut(pg, { x: M, y: atTop ? top : bot - th, w: tc * mod, h: th }, theta, atTop, G1);
              if (!best || g.area > best.a) best = { theta, tc, a: g.area };
              if (g.area >= 0.45 * area) { best = { theta, tc, a: g.area }; break; }
            }
          }
          const theta = best!.theta, tc = best!.tc, th = thOf(tc);
          // at the head, the block also takes the room kept for the layers beyond the slots (spec 8.6), which the foot of
          // the text area would otherwise give to the graphic
          TR = { x: M, y: atTop ? top : bot - th, w: tc * mod, h: atTop ? Math.min(pg.h - top - M, th + c.keep) : th };
          const g = diagonalCut(pg, TR, theta, atTop, G1);
          MR = g.box;
          gframe = g.frame;
          axis = 0;
          break;
        }
        case 'centre': {
          // one construction large on a grid crossing, bleeding off up to two edges; the text small in a corner block
          // (spec 8.1, review R24 S2). The block is as tall as its words need with a small title, at least a quarter of
          // the text area (0.62 on a tilted or turned page, as R24 had it, so the title keeps its upright size: R5 S1), and of the widths from about two fifths of the measure (three columns at least, for info's
          // three pairs; on a tilted or turned page two thirds, as the title needs there) to half the measure (two thirds turned), the one that leaves the largest
          // construction (the narrower on a tie: words only, so the type seed moves no graphic, 9.3); the crossing is
          // one of the grid's whose construction, of a radius of at least 0.42 of the page's short side where one
          // fits, keeps a gutter off the block, and covers the most page
          const atTop = k1 < 0.5, tw0 = Math.max(Math.min(cols, 3), Math.ceil(cols * (turned ? 2 / 3 : 0.42) - 1e-9));
          const blockOf = (tw: number): Rect => {
            const th = Math.min(innerH, Math.max((turned ? Math.ceil((innerH * 0.62) / ru - 1e-9) : Math.floor((innerH * 0.25) / ru + 1e-9)) * ru, Math.ceil(textNeed(c.tx, W, tw * mod, G, 0.06) / ru - 1e-9) * ru));
            // at the head, the block also takes the room kept for the layers beyond the slots (spec 8.6), which the
            // foot of the text area would otherwise give to the graphic
            return { x: M, y: atTop ? top : bot - th, w: tw * mod, h: atTop ? Math.min(pg.h - top - M, th + c.keep) : th };
          };
          const cover = (g: Rect) => Math.max(0, Math.min(pg.w, g.x + g.w) - Math.max(0, g.x)) * Math.max(0, Math.min(pg.h, g.y + g.h) - Math.max(0, g.y));
          let bestB = blockOf(tw0), bestG = centreOf(pg, bestB, M, top, mod, cols, G1, atTop, k2, k3);
          for (let tw = tw0 + 1; tw <= Math.floor((turned ? (2 * cols) / 3 : cols / 2) + 1e-9); tw++) {
            const B = blockOf(tw), g = centreOf(pg, B, M, top, mod, cols, G1, atTop, k2, k3);
            if (cover(g) > cover(bestG) * 1.05) { bestB = B; bestG = g; }
          }
          TR = bestB;
          MR = bestG;
          anchor = { x: 0.5, y: 0.5 };
          axis = 0;
          break;
        }
        case 'corner': {
          // the graphic grows out of one corner, the text in the block at the opposite corner
          const atTop = k1 < 0.5, tw = Math.max(Math.min(cols, 3), Math.round(cols * (turned ? 1 : k2 < 0.5 ? 1 / 2 : 2 / 3)));
          const th = Math.min(innerH, snap(innerH * (tall ? 0.4 : turned ? 0.62 : 0.44), ru));
          // at the head, the block also takes the room kept for the layers beyond the slots (spec 8.6), which the foot of
          // the text area would otherwise give to the graphic
          TR = { x: M, y: atTop ? top : bot - th, w: tw * mod, h: atTop ? Math.min(pg.h - top - M, th + c.keep) : th };
          const dx = pg.w - (TR.x + TR.w) - G1, dy = atTop ? pg.h - (TR.y + TR.h) - G1 : TR.y - G1;
          // the square anchored at the far corner reaches the text block on neither axis
          const sz = Math.min(Math.max(pg.w, pg.h), Math.max(dx, dy));
          MR = sz >= mod / 2 ? { x: pg.w - sz, y: atTop ? pg.h - sz : 0, w: sz, h: sz } : null;
          anchor = { x: 1, y: atTop ? 1 : 0 };
          axis = 0;
          break;
        }
        case 'bands': {
          // the page in fields, across or down, whose depths step by a progression (spec 8.1): the largest carries the
          // text, the next to it a graphic, and about one design in two a second graphic in another
          const terms = BAND_SERIES[Math.floor(k2 * 4)].slice(0, k3 < 0.67 ? 3 : 4), sum = terms.reduce((a, b) => a + b, 0);
          // down needs the text's field half the grid or more (its info columns) and a column for each other field
          const kcDown = Math.max(Math.ceil(cols / 2), Math.round((terms[terms.length - 1] / sum) * cols));
          const down = !turned && cols >= 6 && k1 >= 0.7 && cols - kcDown >= terms.length - 1;
          const textFirst = k4 < 0.5;
          const rects: Rect[] = [];
          if (!down) {
            // across: boundaries on row lines; the text's field at the head or the foot, at least about half the page
            // (it holds every text layer), the others stepping by the progression in what is left, each a row or more
            // rows: the column module, or a tenth of the page where that is finer (a quarter-turned page is short)
            const rb = Math.min(ru, pg.h / 10);
            // the text's field takes no more than its text needs plus one row (review R24 S3): the need is estimated
            // from the words alone, never a face (9.3), and the field never exceeds what R24 first gave it; a tilted or
            // turned page keeps that, so the title keeps its upright size (review R5 S1)
            const D0 = snap(Math.max(terms[terms.length - 1] / sum, tall ? 0.46 : turned ? 0.72 : 0.5) * pg.h + (textFirst ? c.keep : 0), rb);
            const edge = textFirst ? top + M + c.keep : pg.h - bot + M;
            const Dt = Math.min(pg.h - rb, D0, turned ? D0 : Math.ceil((edge + textNeed(c.tx, W, innerW, G) + rb) / rb - 1e-9) * rb);
            // as many other fields as whole rows are left for, the smallest terms dropped first
            const fit = Math.max(1, Math.min(terms.length - 1, Math.floor((pg.h - Dt) / rb + 1e-9)));
            const kept = [...terms.slice(terms.length - 1 - fit, terms.length - 1), terms[terms.length - 1]];
            const order = textFirst ? kept.slice().reverse() : kept.slice();
            const ti0 = textFirst ? 0 : order.length - 1;
            const others = order.filter((_, i) => i !== ti0), os = others.reduce((a, b) => a + b, 0), rest0 = pg.h - Dt;
            const depths: number[] = [];
            let acc = 0, prev = 0;
            others.forEach((t, i) => {
              acc += t;
              const left = others.length - 1 - i;
              const at = i === others.length - 1 ? rest0 : Math.max(prev + rb, Math.min(rest0 - left * rb, Math.round(((acc / os) * rest0) / rb) * rb));
              depths.push(at - prev);
              prev = at;
            });
            const all = textFirst ? [Dt, ...depths] : [...depths, Dt];
            let y = 0;
            for (const d of all) { rects.push({ x: 0, y, w: pg.w, h: d }); y += d; }
            const ti = textFirst ? 0 : rects.length - 1, f = rects[ti];
            const y0 = Math.max(top, f.y + M), y1 = Math.min(bot, f.y + f.h - M);
            TR = { x: M, y: y0, w: innerW, h: Math.max(0, y1 - y0) };
            const rest = rects.filter((_, i) => i !== ti);
            fields = rest;
            MR = rest[textFirst ? 0 : rest.length - 1];
            // every other field carries a graphic but one at most, which stays flat (review R24 S3)
            if ((k5 < 0.5 || rest.length > 2) && rest.length > 1) graphic2 = rest[textFirst ? rest.length - 1 : 0];
            if (k6 < 0.4) field = f;
          } else {
            // down: the text's field at the left on whole columns, the others to its right, on column lines
            const kc = kcDown, restCols = cols - kc, others = terms.slice(0, -1).reverse(), os = others.reduce((a, b) => a + b, 0);
            const f: Rect = { x: 0, y: 0, w: M + kc * mod - G / 2, h: pg.h };
            rects.push(f);
            let acc = 0, x = f.w;
            for (let i = 0; i < others.length; i++) {
              acc += others[i];
              const k = i === others.length - 1 ? restCols : Math.max(i + 1, Math.min(restCols - (others.length - 1 - i), Math.round((acc / os) * restCols)));
              const x1 = i === others.length - 1 ? pg.w : M + (kc + k) * mod - G / 2;
              rects.push({ x, y: 0, w: x1 - x, h: pg.h });
              x = x1;
            }
            TR = { x: M, y: top, w: kc * mod - G, h: innerH };
            const rest = rects.slice(1);
            fields = rest;
            MR = rest[0];
            if ((k5 < 0.5 || rest.length > 2) && rest.length > 1) graphic2 = rest[rest.length - 1];
            if (k6 < 0.4) field = f;
          }
          axis = 0;
          break;
        }
      }
    }
    // in 9:16 a graphic that ends at the foot of the text area runs on into the bottom story zone (graphics may
    // fill it), to a margin from the edge, so no band of bare ground is left under it (review R1, tuning)
    if (tall && MR && !gframe && !fields && Math.abs(MR.y + MR.h - bot) < 1) MR = { ...MR, h: H - M - MR.y };
    if (transform !== 'none') {
      if (MR && !gframe) MR = bleed(MR, pg, fr.canvas);
      if (panel) panel = bleed(panel, pg, fr.canvas);
      if (field) field = bleed(field, pg, fr.canvas);
      if (fields) {
        const map = new Map(fields.map((f) => [f, bleed(f, pg, fr.canvas)]));
        if (MR && map.has(MR)) MR = map.get(MR)!;
        if (graphic2 && map.has(graphic2)) graphic2 = map.get(graphic2)!;
        fields = fields.map((f) => map.get(f)!);
      }
    }
    const plan: Plan = {
      frame: name, transform, xf: fr.xf, page: pg, boxes: { text: TR, title: title ?? TR },
      margin: M, module: mod, gutter: G, axis, size, cols,
      titleSide: pos.title === 'low' ? 'bottom' : 'top', side: 'left',
      horizon: pg.y + pg.h, slant: 0, emphasis: 0, pos, titleUp, dialect: 'zurich',
    };
    if (MR) plan.boxes.graphic = MR;
    if (graphic2) plan.boxes.graphic2 = graphic2;
    if (panel) plan.boxes.panel = panel;
    if (field) plan.boxes.field = field;
    if (gframe) plan.gframe = gframe;
    if (fields) plan.fields = fields;
    if (anchor) plan.anchor = anchor;
    if (CONSTRUCTS[name]) plan.graphics = CONSTRUCTS[name];
    // a transform the layout refuses is not offered (spec 10.3)
    if (LEVEL_ONLY.includes(name)) plan.inert = [...(plan.inert ?? []), 'layout.transform'];
    return plan;
  },
};

/** The layout part, its plans carrying the vertical setting of an all-Japanese title and its controls offering it (spec 8.11). */
export const swissLayout: LayoutPart = withVertical(swissLayout0);
