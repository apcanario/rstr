/**
 * Bauhaus layouts (spec 8.13, R33): no column grid; the structure is heavy bars and the three forms; nothing centred.
 * Dessau: `bars`, `forms`, `diagonal`, `column`. Neue: `axis`, `rule`, `list`, `typophoto`; `list` with no data layer
 * draws `rule`, `typophoto` with no photo and an empty Elements list draws `axis`.
 *
 * Every plan reads the layout stream in one fixed order (the dialect from a salted stream; then the layout, the bar
 * weight, the turned item, the size class, Neue's text size; then the layout's own draws), and sizes its rooms from the
 * words alone (`restNeed`), so the colour seed moves nothing and the type seed moves no bar and no graphic (9.3). Bars
 * are level or upright, one base weight and its double (14 to 64 px at 1080); `diagonal` is the whole composition turned
 * 45 degrees about the centre, inside the canvas (the tilt frame at 45 degrees), with no other transform anywhere.
 */
import { basePlan, type PartCtx, type Plan, type SizeClass } from '../types';
import type { Rect } from '../../geom';
import { photoOf } from '../../photo';
import { allowedOf } from '../../elements';
import { choice, layoutPicker, sizeControl, withDrawn, type Control, type Ranged } from '../../controls';
import { moodLayoutsOf } from '../../../data/moods';
import type { Dialect, Slot } from '../../spec';
import {
  BAR, BH_DIALECTS, BH_LAYOUTS, BH_LAYOUTS_OF, BH_MARGIN, DESSAU_TEXT, NEUE_GRAPHICS, NEUE_TEXT, TURN_SHARE, bauhausDialectOf, restNeed, titleChars, turnLength,
  type BarRole, type BhBar, type BhForm, type BhPlan,
} from '../shared/bauhaus';

const r2 = (v: number) => Math.round(v);
/** The bar's base weight at this width: Advanced `layout.bar`, else the stream's roll. */
function barOf(c: PartCtx): number {
  const v = c.spec.params['layout.bar'], k = c.W / 1080;
  const roll = c.cand(BAR.roll, 20);
  const b = typeof v === 'number' && Number.isFinite(v) ? Math.max(BAR.min, Math.min(BAR.max, v)) : roll;
  return Math.round(b * k);
}
const marginOf = (c: PartCtx) => {
  const v = c.spec.params['layout.margin'];
  const mk = typeof v === 'number' && Number.isFinite(v) ? Math.max(BH_MARGIN.min, Math.min(BH_MARGIN.max, v)) : 1;
  return Math.round((c.W * BH_MARGIN.px * mk) / 1080);
};
const sizeOf = (c: PartCtx, d: Dialect): SizeClass => {
  const list: SizeClass[] = d === 'dessau' ? ['normal', 'normal', 'oversize'] : ['small', 'normal'];
  const v = c.spec.params['layout.size'], roll = c.cand(list, 'normal');
  return typeof v === 'string' && (list as string[]).includes(v) ? (v as SizeClass) : roll;
};
const has = (c: PartCtx, s: Slot) => (s === 'info' ? c.tx.info.on && c.tx.info.v.some((p) => p.k.trim() || p.v.trim()) : c.tx[s].on && !!c.tx[s].v.trim());

/** What every layout starts from: the page, its margin, the text area, the bar weights, the text size, the turned item. */
interface Base {
  d: Dialect; name: string; W: number; H: number; M: number; G: number; top: number; bot: number;
  b: number; B2: number; S: number; subK: number; size: SizeClass; turn: Slot | null;
}

function start(c: PartCtx, d: Dialect, name: string, b: number, size: SizeClass, S: number, subK: number, turn: Slot | null): Base {
  const { W, H, story } = c, M = marginOf(c), G = r2(W * 0.03);
  const top = story ? Math.max(c.top, M) : M, bot = (story ? Math.min(1600, H - M) : H - M) - c.keep;
  return { d, name, W, H, M, G, top, bot, b, B2: Math.min(r2((BAR.max * W) / 1080), 2 * b), S, subK, size, turn };
}
function plan0(B: Base, page: Rect = { x: 0, y: 0, w: B.W, h: B.H }): Plan {
  const p = basePlan(B.name, page, B.M);
  p.dialect = B.d;
  p.size = B.size;
  p.gutter = B.G;
  p.module = (page.w - 2 * B.M) / 6;
  p.boxes = { text: { x: B.M, y: B.top, w: B.W - 2 * B.M, h: B.bot - B.top } };
  return p;
}
function finish(p: Plan, bh: Omit<BhPlan, 'text' | 'subK' | 'quiet'>, B: Base): Plan {
  p.bh = { ...bh, text: B.S, subK: B.subK, quiet: B.d === 'neue' };
  if (bh.titleAlign === 'bottom') p.titleSide = 'bottom';
  return p;
}
/** The rest box with the turned item's strip cut from its right side, where the strip holds it on two lines. */
function carveTurn(c: PartCtx, B: Base, rest: Rect): { rest: Rect; turn: Slot | null; turnBox?: Rect } {
  if (!B.turn) return { rest, turn: null };
  const sw = r2(B.S * 2.5), len = turnLength(c.tx, B.turn, B.S);
  if (rest.w - sw - B.G < B.W * 0.4 || len / 2 > rest.h - B.S) return { rest, turn: null };
  return { rest: { ...rest, w: rest.w - sw - B.G }, turn: B.turn, turnBox: { x: rest.x + rest.w - sw, y: rest.y, w: sw, h: rest.h } };
}
/** The rest box's depth: the layers' need at that width, or the turned item's length on two lines where that is more. */
function restH(c: PartCtx, B: Base, w: number): number {
  const need = restNeed(c.tx, B.turn ? w - B.S * 2.5 - B.G : w, B.S, B.d, B.subK, B.turn);
  return B.turn ? Math.max(need, r2(turnLength(c.tx, B.turn, B.S) / 2 + B.S * 1.5)) : need;
}
/** The least room a title is given: about two lines at the style's least title size, or none without a title. */
const titleMin = (c: PartCtx, B: Base) => (titleChars(c.tx) ? r2(B.W * (B.d === 'neue' ? 0.1 : 0.13)) : 0);
const bar = (r: Rect, role: BarRole): BhBar => ({ r, role });
/** The least depth of a graphic box, a share of the height: less where a first graphic was picked by hand, so it is drawn. */
const gmin = (c: PartCtx, k: number) => (c.spec.pick.motif ? k * 0.5 : k);

// ---------------------------------------------------------------------------------------------------------------- Dessau

function barsPlan(c: PartCtx, B: Base): Plan | null {
  const { W, H, M, G, top, bot, b, B2 } = B;
  const side = c.cand(['left', 'right'] as const, 'left'), uk = c.cand([0.16, 0.2, 0.24, 0.28], 0.2);
  const hang = c.cand([false, true], false), share = c.cand([0, 1, 2], 1), stop = c.cand([0, 0.08, 0.16], 0);
  const third = c.cand([true, false], false), thirdAt = c.cand([0.35, 0.5, 0.65], 0.5), mainRole = c.cand(['ink', 'accent'] as const, 'ink');
  const ux = side === 'left' ? r2(W * uk) : r2(W * (1 - uk)) - b;
  const wide: Rect = side === 'left' ? { x: ux + b + G, y: 0, w: W - M - (ux + b + G), h: 0 } : { x: M, y: 0, w: ux - G - M, h: 0 };
  const other: BarRole = mainRole === 'ink' ? 'accent' : 'ink';
  const p = plan0(B);
  const bars: BhBar[] = [];
  const mainX = side === 'left' ? { x: -2, w: W + 4 - W * stop } : { x: W * stop - 2, w: W + 4 - W * stop };
  if (!hang) {
    // the title stands on the main bar; the upright meets it from below; the rest in the wide field's foot
    const need = restH(c, B, wide.w), tmin = titleMin(c, B);
    const lo = top + tmin + G, hi = bot - need - G - B2 - (need ? G : 0);
    if (hi < lo && !c.fallback) return null;
    const ym = r2(Math.max(lo, Math.min(hi, top + (bot - top) * [0.42, 0.5, 0.58][share])));
    bars.push(bar({ x: mainX.x, y: ym, w: mainX.w, h: B2 }, mainRole));
    bars.push(bar({ x: ux, y: ym + B2, w: b, h: H + 2 - ym - B2 }, other));
    if (third) {
      const ty = r2(ym + B2 + (H - ym - B2) * thirdAt);
      bars.push(bar(side === 'left' ? { x: -2, y: ty, w: ux + 2, h: b } : { x: ux + b, y: ty, w: W + 2 - ux - b, h: b }, mainRole));
    }
    p.boxes.title = { x: M, y: top, w: W - 2 * M, h: ym - G - top };
    const rest0 = { x: wide.x, y: bot - need, w: wide.w, h: need };
    const t = carveTurn(c, B, rest0);
    const gy = ym + B2 + G, gh = rest0.y - G - gy;
    if (gh >= H * gmin(c, 0.1)) p.boxes.graphic = side === 'left' ? { x: wide.x, y: gy, w: W + 2 - wide.x, h: gh } : { x: -2, y: gy, w: ux - G + 2, h: gh };
    return finish(p, { bars, forms: [], rest: t.rest, restFrom: 'bottom', titleAlign: 'bottom', turn: t.turn, turnBox: t.turnBox, accent: 'bar' }, B);
  }
  // the title hangs under a high main bar in the wide field; the upright crosses the whole page; a graphic over the bar
  const need = restH(c, B, wide.w), tmin = titleMin(c, B);
  const ym = r2(top + (bot - top) * [0.1, 0.16, 0.22][share]);
  if (bot - need - G - (ym + B2 + G) < tmin && !c.fallback) return null;
  bars.push(bar({ x: mainX.x, y: ym, w: mainX.w, h: B2 }, mainRole));
  bars.push(bar({ x: ux, y: -2, w: b, h: H + 4 }, other));
  if (third) {
    const ty = r2(ym + B2 + (H - ym - B2) * thirdAt);
    bars.push(bar(side === 'left' ? { x: -2, y: ty, w: ux + 2, h: b } : { x: ux + b, y: ty, w: W + 2 - ux - b, h: b }, mainRole));
  }
  const ty0 = ym + B2 + G;
  p.boxes.title = { x: wide.x, y: ty0, w: wide.w, h: Math.max(B.S, bot - need - (need ? G : 0) - ty0) };
  const rest0 = { x: wide.x, y: bot - need, w: wide.w, h: need };
  const t = carveTurn(c, B, rest0);
  if (ym - G >= H * gmin(c, 0.1)) p.boxes.graphic = side === 'left' ? { x: ux + b + G, y: -2, w: W + 2 - (ux + b + G), h: ym - G + 2 } : { x: -2, y: -2, w: ux - G + 2, h: ym - G + 2 };
  return finish(p, { bars, forms: [], rest: t.rest, restFrom: 'bottom', titleAlign: 'top', turn: t.turn, turnBox: t.turnBox, accent: 'bar' }, B);
}

function formsPlan(c: PartCtx, B: Base): Plan | null {
  const { W, H, M, G, top, bot } = B;
  const corner = c.cand(['tl', 'tr', 'bl', 'br'] as const, 'tr'), f = c.cand([0.6, 0.68, 0.76, 0.84, 0.95], 0.6);
  const aspect = c.cand([0.55, 0.7, 0.85], 0.55), bxk = c.cand([0, 0.06, 0.12], 0), byk = c.cand([0, 0.06, 0.12], 0), mainRole = c.cand(['ink', 'accent'] as const, 'ink');
  const bw = r2(W * f), up = corner[0] === 't', left = corner[1] === 'l';
  const need = restH(c, B, W - 2 * M), tmin = titleMin(c, B);
  const bx = r2(bw * bxk), by = r2(bw * aspect * byk);
  // the trio's box: as deep as the page leaves once the text block has its room
  const room = bot - top - need - tmin - 2 * G - (need ? G : 0);
  let bh = r2(Math.min(bw * aspect, room + (up ? top : H - bot) + by));
  if (bh < W * 0.25) { if (!c.fallback) return null; bh = r2(W * 0.25); }
  const box: Rect = { x: left ? -bx : W - bw + bx, y: up ? -by : H - bh + by, w: bw, h: bh };
  const p = plan0(B);
  const bars: BhBar[] = [];
  // a level bar under (or over) the forms, from the page's edge on the forms' side: the base the forms stand on
  const yb = up ? box.y + box.h + r2(G * 0.5) : box.y - r2(G * 0.5) - B.b;
  bars.push(bar({ x: left ? -2 : W * 0.25, y: yb, w: W * 0.75 + 2, h: B.b }, mainRole));
  const y0 = up ? Math.max(top, yb + B.b + G) : top, y1 = up ? bot : Math.min(bot, yb - G);
  const rest0 = { x: M, y: y1 - need, w: W - 2 * M, h: need };
  const t = carveTurn(c, B, rest0);
  p.boxes.title = { x: M, y: y0, w: W - 2 * M, h: Math.max(B.S, rest0.y - (need ? G : 0) - y0) };
  return finish(p, { bars, forms: [], trio: box, rest: t.rest, restFrom: 'bottom', titleAlign: up ? 'bottom' : 'top', turn: t.turn, turnBox: t.turnBox, accent: 'bar' }, B);
}

/**
 * The x-range of a level line y of a frame turned by `rot` about (cx, cy) that lies inside the rect S (world): the
 * intersection of its four half-planes. Empty: lo > hi.
 */
function lineIn(y: number, rot: number, cx: number, cy: number, S: { x0: number; x1: number; y0: number; y1: number }): [number, number] {
  const c = Math.cos(rot), s = Math.sin(rot), bx = cx - y * s, by = cy + y * c;
  let lo = -Infinity, hi = Infinity;
  const clamp = (b: number, u: number, a0: number, a1: number) => {
    if (Math.abs(u) < 1e-9) { if (b < a0 || b > a1) { lo = Infinity; hi = -Infinity; } return; }
    const t0 = (a0 - b) / u, t1 = (a1 - b) / u;
    lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
  };
  clamp(bx, c, S.x0, S.x1); clamp(by, s, S.y0, S.y1);
  return [lo, hi];
}
/** The x-range a band from y0 to y1 holds inside S at every y (convex: its two edges). */
const bandIn = (y0: number, y1: number, rot: number, cx: number, cy: number, S: { x0: number; x1: number; y0: number; y1: number }): [number, number] => {
  const a = lineIn(y0, rot, cx, cy, S), b = lineIn(y1, rot, cx, cy, S);
  return [Math.max(a[0], b[0]), Math.min(a[1], b[1])];
};

function diagonalPlan(c: PartCtx, B: Base): Plan | null {
  const { W, H, G, B2, M } = B;
  const dir = c.cand([1, -1], 1), at = c.cand([-1, 0, 1], 0), kind = c.cand([1, 2, 3] as const, 3), two = c.cand([false, true], false), kind2 = c.cand([3, 1, 2] as const, 1);
  const mainRole = c.cand(['ink', 'accent'] as const, 'ink'), tk = c.cand([0.18, 0.22, 0.26], 0.22);
  // the whole composition turned 45 degrees about the centre of the text-safe area: every text box lies inside it
  const rot = (dir * Math.PI) / 4, top = c.story ? 260 : 0, bot = c.story ? 1600 : H;
  const cx = W / 2, cy = (top + bot) / 2, m = Math.round(M * 0.75);
  const S = { x0: m, x1: W - m, y0: top + m, y1: bot - m }, ALL = { x0: 0, x1: W, y0: 0, y1: H };
  const th = r2(W * tk);
  const fs = r2(Math.min(th, W * 0.15)), fs2 = r2(W * 0.12);
  let need = restNeed(c.tx, W * 0.5, B.S, B.d, B.subK, null), R: [number, number] = [0, 0];
  // the bands centred on the middle of the page, the bar a little off it
  const ybOf = () => r2(-(th + 2 * G + B2 + need) / 2 + G + th + at * W * 0.04);
  let yb = ybOf();
  for (let i = 0; i < 3; i++) {
    yb = ybOf();
    R = bandIn(yb + B2 + G, yb + B2 + G + Math.max(need, B.S), rot, cx, cy, S);
    const w = R[1] - R[0] - (two ? fs2 + G : 0), n2 = restNeed(c.tx, w, B.S, B.d, B.subK, null);
    if (n2 <= need) break;
    need = n2;
  }
  const T = bandIn(yb - G - th, yb - G, rot, cx, cy, S);
  const tw = T[1] - T[0] - fs - G, rw = R[1] - R[0] - (two ? fs2 + G : 0);
  if ((tw < W * 0.3 || (need && rw < W * 0.3)) && !c.fallback) return null;
  const xf = { x: cx, y: cy, rot };
  const L = lineIn(yb + B2 / 2, rot, cx, cy, ALL);
  // the local page: the canvas's bounds in the turned frame
  const corners = [[0, 0], [W, 0], [W, H], [0, H]].map(([x, y]) => { const dx = x - cx, dy = y - cy, co = Math.cos(rot), si = Math.sin(rot); return [dx * co + dy * si, -dx * si + dy * co]; });
  const xs = corners.map((q) => q[0]), ys = corners.map((q) => q[1]);
  const page = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  const p = plan0({ ...B, top: yb - G - th, bot: yb + B2 + G + need }, page);
  p.xf = xf;
  p.margin = m;
  const bars: BhBar[] = [bar({ x: L[0] - 8, y: yb, w: L[1] - L[0] + 16, h: B2 }, mainRole)];
  const forms: BhForm[] = [{ one: kind, r: { x: T[1] - fs, y: yb - fs, w: fs, h: fs } }];
  if (two) forms.push({ one: kind2, r: { x: R[1] - fs2, y: yb + B2, w: fs2, h: fs2 } });
  p.boxes.title = { x: T[0], y: yb - G - th, w: Math.max(1, tw), h: th };
  const rest: Rect = { x: R[0], y: yb + B2 + G, w: Math.max(1, rw), h: need };
  p.boxes.text = { x: Math.min(T[0], R[0]), y: yb - G - th, w: Math.max(T[1], R[1]) - Math.min(T[0], R[0]), h: th + G + B2 + G + need };
  return finish(p, { bars, forms, rest, restFrom: 'top', titleAlign: 'bottom', turn: null, accent: 'bar' }, { ...B, turn: null });
}

function columnPlan(c: PartCtx, B: Base): Plan | null {
  const { W, H, M, G, top, bot, B2 } = B;
  const side = c.cand(['left', 'right'] as const, 'left'), k0 = c.cand([0.16, 0.2, 0.24, 0.28], 0.24), foot = c.cand([true, false], true);
  const gshare = c.cand([0.3, 0.4, 0.5], 0.4), role = c.cand(['ink', 'accent'] as const, 'ink');
  // the strip must hold the title on one or two lines at the least title size: the bar goes further in where it does not
  const len = titleChars(c.tx) * 0.62 * 40, lines = Math.ceil(len / Math.max(1, bot - top)), want = lines * 46 + G + M * 0.5;
  const k = Math.min(0.3, Math.max(k0, want / W));
  if (want > W * 0.3 + 1 && !c.fallback) return null;
  const bx = side === 'left' ? r2(W * k) : r2(W * (1 - k)) - B2;
  const p = plan0(B);
  const bars: BhBar[] = [bar({ x: bx, y: -2, w: B2, h: H + 4 }, role)];
  p.boxes.title = side === 'left' ? { x: r2(M * 0.5), y: top, w: bx - G - r2(M * 0.5), h: bot - top } : { x: bx + B2 + G, y: top, w: W - r2(M * 0.5) - (bx + B2 + G), h: bot - top };
  const wide: Rect = side === 'left' ? { x: bx + B2 + G, y: top, w: W - M - (bx + B2 + G), h: bot - top } : { x: M, y: top, w: bx - G - M, h: bot - top };
  const need = restNeed(c.tx, wide.w, B.S, B.d, B.subK, null);
  const rest: Rect = foot ? { ...wide, y: bot - need, h: need } : { ...wide, h: need };
  const gh = r2(Math.min((bot - top) * gshare, wide.h - need - 2 * G));
  if (gh >= H * gmin(c, 0.1)) {
    const gx = side === 'left' ? wide.x : -2, gw = side === 'left' ? W + 2 - wide.x : wide.x + wide.w + 2;
    p.boxes.graphic = foot ? { x: gx, y: -2, w: gw, h: top + gh + 2 } : { x: gx, y: bot - gh, w: gw, h: H + 2 - (bot - gh) };
  }
  return finish(p, { bars, forms: [], rest, restFrom: foot ? 'bottom' : 'top', titleAlign: 'bottom', titleTurn: true, turn: null, accent: 'bar' }, { ...B, turn: null });
}

// ------------------------------------------------------------------------------------------------------------------ Neue

function axisPlan(c: PartCtx, B: Base): Plan {
  const { W, H, M, G, top, b } = B;
  const side = c.cand(['left', 'right'] as const, 'left'), acc = c.cand(['bar', 'disc'] as const, 'bar'), dk = c.cand([0.16, 0.2, 0.24], 0.2);
  const ax = side === 'left' ? r2(W / 3) : r2((2 * W) / 3);
  const p = plan0(B);
  const bars: BhBar[] = [bar({ x: ax, y: -2, w: b, h: H + 4 }, 'ink')];
  const leftW = ax - G - M;
  // the accent: a disc flush right against the axis at the head of the left side, or a level bar there in the accent
  const disc = acc === 'disc' && allowedOf(c.spec.pick.elements, NEUE_GRAPHICS).includes('disc') && leftW >= W * 0.15;
  let leftTop = top;
  if (disc) {
    const ds = r2(Math.min(leftW, W * dk));
    p.boxes.graphic = { x: ax - G - ds, y: top, w: ds, h: ds };
    p.graphics = ['disc'];
    leftTop = top + ds + G;
  } else {
    bars.push(bar({ x: -2, y: top, w: ax - G + 2, h: B.B2 }, 'accent'));
    leftTop = top + B.B2 + G;
  }
  p.boxes.title = { x: ax + b + G, y: top, w: W - M - (ax + b + G), h: B.bot - top };
  const rest: Rect = { x: ax + b + G, y: top, w: W - M - (ax + b + G), h: B.bot - top };
  return finish(p, { bars, forms: [], rest, restFrom: 'top', titleAlign: 'top', turn: null, axis: { x: ax, w: b, leftTop }, accent: disc ? 'graphic' : 'bar' }, { ...B, turn: null });
}

function rulePlan(c: PartCtx, B: Base, name = 'rule'): Plan | null {
  const { W, H, M, G, top, bot, B2 } = B;
  const at = c.cand([0.3, 0.4, 0.5, 0.6, 0.7], 0.5), side = c.cand(['left', 'right'] as const, 'left'), short = c.cand([0.1, 0.2, 0.3], 0.2);
  const role = c.cand(['accent', 'ink'] as const, 'ink'), gx = c.cand([0.4, 0.5, 0.6], 0.5);
  const need = restH(c, B, W - 2 * M), tmin = titleMin(c, B);
  const lo = top + tmin + G, hi = bot - need - B2 - G - (need ? G : 0);
  if (hi < lo && !c.fallback) return null;
  const yr = r2(Math.max(lo, Math.min(hi, top + (bot - top) * at)));
  const p = plan0({ ...B, name });
  const bars: BhBar[] = [bar(side === 'left' ? { x: -2, y: yr, w: W + 2 - r2(W * short), h: B2 } : { x: r2(W * short), y: yr, w: W + 2 - r2(W * short), h: B2 }, role)];
  p.boxes.title = { x: M, y: top, w: W - 2 * M, h: yr - G - top };
  const rest0 = { x: M, y: yr + B2 + G, w: W - 2 * M, h: need };
  const t = carveTurn(c, B, rest0);
  const g0 = rest0.y + need + 2 * G, gh = Math.min(bot - g0, H * 0.3);
  if (gh >= H * gmin(c, 0.12)) p.boxes.graphic = { x: r2(W * gx), y: g0, w: W - M - r2(W * gx), h: gh };
  return finish(p, { bars, forms: [], rest: t.rest, restFrom: 'top', titleAlign: 'bottom', turn: t.turn, turnBox: t.turnBox, accent: role === 'accent' ? 'bar' : 'graphic' }, B);
}

function listPlan(c: PartCtx, B: Base): Plan | null {
  const { W, H, M, G, top, bot, B2, S } = B;
  const head = c.cand([true, false], true), th = c.cand([0.22, 0.3, 0.38], 0.3), role = c.cand(['ink', 'accent'] as const, 'ink'), bleedL = c.cand([true, false], true);
  const pairs = c.tx.info.on ? c.tx.info.v.slice(0, 3).filter((x) => x.k.trim() || x.v.trim()) : [];
  if (!pairs.length) return rulePlan(c, B);
  const pitch = r2(S * 2.1), listH = B2 + r2(S * 0.6) + pairs.length * pitch;
  const p = plan0(B);
  const tab = r2(M + (W - 2 * M) * 0.36);
  const restTx = { ...c.tx, info: { ...c.tx.info, on: false } };
  const capNeed = restNeed({ ...restTx, subtitle: { ...restTx.subtitle, on: !head && restTx.subtitle.on } }, W - 2 * M, S, B.d, B.subK, null);
  let listY: number, rest: Rect, gTop: number, gBot: number;
  if (head) {
    const tb = r2((bot - top) * th);
    p.boxes.title = { x: M, y: top, w: W - 2 * M, h: tb };
    listY = top + tb + G;
    rest = { x: M, y: bot - capNeed, w: W - 2 * M, h: capNeed };
    gTop = listY + listH + 2 * G; gBot = rest.y - 2 * G;
  } else {
    listY = top;
    rest = { x: M, y: top + listH + G, w: W - 2 * M, h: capNeed };
    const tb = r2((bot - top) * th);
    p.boxes.title = { x: M, y: bot - tb, w: W - 2 * M, h: tb };
    gTop = rest.y + capNeed + 2 * G; gBot = bot - tb - 2 * G;
  }
  if (listY + listH > bot || (head ? rest.y < listY + listH + G : rest.y + rest.h > bot - (bot - top) * th)) { if (!c.fallback) return null; }
  const bars: BhBar[] = [bar({ x: bleedL ? -2 : M, y: listY, w: bleedL ? W - M + 2 : W - M + 2 - M, h: B2 }, role)];
  if (gBot - gTop >= H * 0.12) p.boxes.graphic = { x: r2(W * 0.45), y: gTop, w: W - M - r2(W * 0.45), h: Math.min(gBot - gTop, H * 0.28) };
  p.size = head ? 'small' : 'normal';
  return finish(p, { bars, forms: [], rest, restFrom: head ? 'bottom' : 'top', titleAlign: head ? 'top' : 'bottom', turn: null, list: { r: { x: M, y: listY + B2 + r2(S * 0.6), w: W - 2 * M, h: pairs.length * pitch }, tab }, flow: head, accent: role === 'accent' ? 'bar' : 'graphic' }, { ...B, turn: null });
}

function typophotoPlan(c: PartCtx, B: Base): Plan | null {
  const { W, H, M, G, top, bot, B2 } = B;
  const disc = c.cand([true, false], false), pk = c.cand([0.4, 0.5, 0.6, 0.7], 0.5), ak = c.cand([0.8, 1, 1.25], 1), side = c.cand(['left', 'right'] as const, 'left');
  const barAt = c.cand([0.4, 0.55, 0.7], 0.55);
  const photo = !!photoOf(c.spec.photo?.id), any = allowedOf(c.spec.pick.elements, NEUE_GRAPHICS).length > 0 || (!!c.spec.pick.motif && NEUE_GRAPHICS.includes(c.spec.pick.motif));
  if (!photo && !any) return axisPlan(c, { ...B, name: 'axis' });
  // the picture box: no more than 40% of the page, so the page keeps its bare ground (spec 8.13)
  let pw = r2(W * pk), ph = r2(disc ? pw : pw * ak);
  const cap = Math.sqrt((0.4 * W * H) / (pw * ph));
  if (cap < 1) { pw = r2(pw * cap); ph = r2(ph * cap); }
  const beside = W - 2 * M - pw - G;
  const restBeside = beside >= W * 0.36;
  const need = restNeed(c.tx, restBeside ? beside : W - 2 * M, B.S, B.d, B.subK, null), tmin = titleMin(c, B);
  const avail = bot - top - tmin - B2 / 2 - 2 * G - (restBeside ? 0 : need + G);
  if (ph > avail) { const k = avail / ph; pw = r2(pw * k); ph = r2(ph * k); }
  if (pw < W * 0.3 && !c.fallback) return null;
  const pic: Rect = { x: side === 'left' ? M : W - M - pw, y: top, w: pw, h: ph };
  const p = plan0(B);
  p.boxes.graphic = pic;
  // one accent bar over the picture's lower edge, from the page's edge on the picture's side
  const by = r2(pic.y + ph - B2 / 2);
  const bars: BhBar[] = [bar(side === 'left' ? { x: -2, y: by, w: pic.x + pw * barAt + 2, h: B2 } : { x: pic.x + pw * (1 - barAt), y: by, w: W + 2 - (pic.x + pw * (1 - barAt)), h: B2 }, 'accent')];
  const ty = by + B2 + G;
  let rest: Rect;
  if (restBeside) {
    const rx = side === 'left' ? pic.x + pw + G : M;
    rest = { x: rx, y: top, w: beside, h: Math.min(Math.max(need, 1), by - G - top) };
    p.boxes.title = { x: side === 'left' ? pic.x : M, y: ty, w: side === 'left' ? W - M - pic.x : W - 2 * M, h: bot - ty };
  } else {
    rest = { x: M, y: bot - need, w: W - 2 * M, h: need };
    p.boxes.title = { x: side === 'left' ? pic.x : M, y: ty, w: side === 'left' ? W - M - pic.x : W - 2 * M, h: rest.y - G - ty };
  }
  return finish(p, { bars, forms: [], rest, restFrom: 'top', titleAlign: 'top', turn: null, disc, accent: 'bar' }, { ...B, turn: null });
}

// ------------------------------------------------------------------------------------------------------------- the part

const DIALECT_NAME: Record<string, string> = { dessau: 'Dessau', neue: 'Neue' };
/** The Dialect control (spec 8.13, 10.3: Any, Dessau, Neue): first on the Layout tab; a picked layout of the other dialect goes. */
export function bauhausDialectControl() {
  const d = choice('pick.dialect', 'Dialect', { at: 'pick', key: 'dialect' }, null, BH_DIALECTS, (v) => DIALECT_NAME[String(v)] ?? String(v));
  d.options[0].label = 'Any';
  d.set = (s, v) => {
    const dialect = (v === null ? null : v) as Dialect | null, of = dialect ? BH_LAYOUTS_OF[dialect] : null;
    return { ...s, pick: { ...s.pick, dialect, layout: of && s.pick.layout && !of.includes(s.pick.layout) ? null : s.pick.layout } };
  };
  return d;
}
const barControl = (): Ranged => ({ kind: 'range', id: 'layout.bar', label: 'Bar', where: { at: 'params', key: 'layout.bar' }, facet: 'layout', min: BAR.min, max: BAR.max, step: 1, shown: 20 });
const marginControl = (): Ranged => ({ kind: 'range', id: 'layout.margin', label: 'Margin', where: { at: 'params', key: 'layout.margin' }, facet: 'layout', min: BH_MARGIN.min, max: BH_MARGIN.max, step: 0.05, shown: 1 });

export const bauhausLayout = {
  id: 'bauhaus', layouts: BH_LAYOUTS, margin: BH_MARGIN.px, dialects: BH_DIALECTS, layoutsOf: BH_LAYOUTS_OF,
  dialectOf: (spec) => bauhausDialectOf(spec),
  controls: ({ spec, scene }): Control[] => {
    const d = bauhausDialectOf(spec), list = spec.pick.dialect ? BH_LAYOUTS_OF[spec.pick.dialect] ?? BH_LAYOUTS : BH_LAYOUTS;
    return [withDrawn(bauhausDialectControl(), d), layoutPicker(list), sizeControl(d === 'dessau' ? ['normal', 'oversize'] : ['small', 'normal']), barControl(), marginControl(),
    ];
  },
  plan(c: PartCtx): Plan | null {
    const d = bauhausDialectOf(c.spec);
    const own = BH_LAYOUTS_OF[d]!, mood = moodLayoutsOf(c.spec.pick, 'bauhaus', d);
    // the forms are the layout's own in `forms` and `diagonal`: an Elements filter without the trio rolls neither
    const trioOk = allowedOf(c.spec.pick.elements, BH_LAYOUTS_OF.dessau === own ? ['trio'] : []).length > 0;
    // a first graphic picked by hand is drawn in a layout with a graphic box (Dessau `bars` and `column`, Neue `rule` and
    // `typophoto`)
    const hand = !!c.spec.pick.motif && c.spec.pick.motif !== 'trio';
    const list = (mood ? own.filter((l) => mood.includes(l)) : own).filter((l) => trioOk || (l !== 'forms' && l !== 'diagonal')).filter((l) => !hand || ['bars', 'column', 'rule', 'typophoto'].includes(l));
    const roll = c.cand(list.length ? list : own, d === 'dessau' ? 'bars' : 'rule');
    const picked = c.spec.pick.layout && own.includes(c.spec.pick.layout) ? c.spec.pick.layout : null;
    // Neue with a photo draws typophoto, the layout built round its picture box (spec 8.13: photography and type as
    // equals); without one the stream draws all four
    const name = picked ?? (d === 'neue' && photoOf(c.spec.photo?.id) ? 'typophoto' : roll);
    const b = barOf(c);
    const u = c.cand(Array.from({ length: 100 }, (_, i) => i), 99), ts = c.cand(['subtitle', 'caption'] as const, 'caption');
    const size = sizeOf(c, d);
    const S = r2(c.W * (d === 'neue' ? c.cand(NEUE_TEXT, 0.026) : (c.cand(NEUE_TEXT, 0.026), DESSAU_TEXT)));
    const subK = c.cand([1.4, 1.6, 1.8, 2], 1.6);
    const turn = u < TURN_SHARE * 100 && has(c, ts) ? ts : null;
    const B = start(c, d, name, b, size, S, subK, c.fallback ? null : turn);
    switch (name) {
      case 'bars': return barsPlan(c, B);
      case 'forms': return formsPlan(c, B);
      case 'diagonal': return diagonalPlan(c, B);
      case 'column': return columnPlan(c, B);
      case 'axis': return axisPlan(c, B);
      case 'rule': return rulePlan(c, B);
      case 'list': return listPlan(c, B);
      case 'typophoto': return typophotoPlan(c, B);
    }
    return null;
  },
} satisfies import('../types').LayoutPart;

