/**
 * Constructivist layouts (spec 8.15, R35). One angle for each design: 15, 30, 45 or 60 degrees, either way. In `wedge`, `diagonal`,
 * `fan`, `bars` and `cross` the title runs along it; in `tower`, `poster` and `corner` the title is level. Bars, wedges and
 * fields leave the canvas, no text does. The other layers stand level at the foot; where the composition runs behind them
 * they get a flat field of their own (`panel`), which cuts it off as a second sheet would.
 *
 * Every plan reads the words and never a face (`estInk`), so the type seed moves no bar and no graphic (9.3).
 */
import { basePlan, type PartCtx, type Plan, type SizeClass } from '../types';
import { bandIn, lineIn, overlaps, contains, rectQuad, unapply, xfQuad, type Rect, type Xf } from '../../geom';
import { allowedOf } from '../../elements';
import { layoutPicker, paramChoice, sizeControl, withDrawn, type Control } from '../../controls';
import { wedgeBounds } from '../../graphics/wedge';
import { photoOf } from '../../photo';
import { slotsOf } from '../../spec';
import {
  CV_ANGLES, CV_ANGLE_VALUES, CV_GRAPHICS, CV_LAYOUTS, CV_SIZES, angleOf, estInk, estW, linesOn, partsOf, setBlock, splitsOf, unitsOf,
  easeOf, type CvFoot, type CvPart, type CvPlan, type CvRole, type CvRow,
} from '../shared/constructivist';

const r2 = (v: number) => Math.round(v);
/** What a layout cannot do without, where the Elements filter speaks (spec 8.0). */
const NEEDS: Record<string, string[]> = { wedge: ['wedge', 'disc'], fan: ['wedge', 'disc'], cross: ['disc'], tower: ['disc', 'struts'], poster: ['disc'] };
/** The least size that the layout plans a title at, on its guess of the face. */
const PLAN_MIN = 40;
/** Text on the accent is large text, or it does not stand there (spec 8, "Text on a colour"): the guess keeps a margin. */
const LARGE = 74;

interface Ctx {
  c: PartCtx; W: number; H: number; M: number; G: number;
  /** Degrees, and the frame's turn (canvas angles run clockwise). */
  A: number; rot: number; up: boolean;
  parts: CvPart[]; cap: number; ease: number;
  foot: Foot;
  /** Where a title may stand: inside the margins, above the foot. */
  S: { x0: number; x1: number; y0: number; y1: number };
  /** The page above the foot, to the canvas edge. */
  y0: number; y1: number;
}
interface Foot { y: number; foot: CvFoot; panel: Rect | null; }

const textOn = (c: PartCtx) => ({ sub: c.tx.subtitle.on && !!c.tx.subtitle.v.trim(), info: c.tx.info.on ? c.tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim()) : [], cap: c.tx.caption.on && !!c.tx.caption.v.trim() });

/** The level layers at the foot: the subtitle over the caption at the left, the table at the right; or the caption up the right edge. */
function footOf(c: PartCtx, M: number, G: number, noSub: boolean, turn: boolean, dark: boolean): Foot & { cap?: CvPlan['cap'] } {
  const { W, H } = c, on = textOn(c), S = r2(W * 0.027), cs = r2(W * 0.0215), Wi = W - 2 * M, sub = on.sub && !noSub, n = on.info.length;
  const subPx = r2(W * 0.035), lines = (s: string, px: number, w: number, em: number) => Math.min(10, s.split('\n').reduce((n, q) => n + Math.max(1, Math.ceil((estW(q.toUpperCase()) * em * px * 1.12) / Math.max(1, w))), 0));
  const row = r2(S * 2.05), infoH = n ? n * row : 0;
  const capLen = on.cap ? estW(c.tx.caption.v.toUpperCase()) * 1.55 * cs : 0;
  // the caption up the edge, where the other layers are deep enough to carry it on three lines
  const cols = (w: number) => { const two = n > 0 && (sub || (on.cap && !turn)); return { lw: two ? r2(w * 0.53) : w, iw: two ? w - r2(w * 0.53) - G : w }; };
  const subH = (w: number) => (sub ? r2(lines(c.tx.subtitle.v, subPx, w, 1.22) * subPx * 1.16) : 0);
  let strip = 0, up = false;
  // (a caption with typed breaks stays level)
  if (turn && on.cap && (sub || n) && !c.tx.caption.v.trim().includes('\n')) {
    for (const k of [1, 2, 3]) {
      const sw = r2(k * cs * 1.34), w = Wi - sw - G, h = Math.max(subH(cols(w).lw), infoH, r2(W * 0.17));
      if ((capLen * 1.12) / k <= h) { strip = sw; up = true; break; }
    }
  }
  const w = up ? Wi - strip - G : Wi, two = n > 0 && (sub || (on.cap && !up)), lw = two ? r2(w * 0.53) : w, iw = two ? w - lw - G : w;
  const sh = subH(lw), ch = on.cap && !up ? r2(lines(c.tx.caption.v, cs, lw, 1.55) * cs * 1.34) : 0, left = sh + (sh && ch ? r2(S * 0.8) : 0) + ch;
  const h = Math.max(left, infoH, up ? r2(W * 0.17) : 0);
  if (!h && !c.keep) return { y: c.bot, foot: { on: 'ground' }, panel: null };
  const y = c.bot - h, foot: CvFoot = { on: dark ? 'ink' : 'ground' };
  if (sub) foot.sub = { x: M, y, w: lw, h: sh };
  if (ch) foot.cap = { x: M, y: y + h - ch, w: lw, h: ch };
  if (n) foot.info = { r: { x: M + (two ? lw + G : 0), y, w: iw, h: infoH }, row };
  const end = c.bot0 ?? c.bot, top = y - M;
  return {
    y: top, foot, panel: { x: -4, y: top, w: W + 8, h: (c.story ? end + M : H + 4) - top },
    ...(up ? { cap: { r: { x: 0, y: 0, w: h, h: strip }, xf: { x: W - M - strip, y: y + h, rot: -Math.PI / 2 } } } : {}),
  };
}

/** The title set in the best of some rooms: the one it covers the most of. */
function bestRoom<T extends { r: Rect }>(x: Ctx, rooms: T[]): (T & { size: number }) | null {
  let best: (T & { size: number }) | null = null, most = 0;
  for (const q of rooms) {
    if (q.r.w < x.W * 0.16 || q.r.h < 40) continue;
    const b = setBlock(x.parts, q.r.w, q.r.h, estInk, x.cap, PLAN_MIN, x.ease);
    if (b && b.w * b.h > most * 1.02) { most = b.w * b.h; best = { ...q, size: b.small || b.big }; }
  }
  return best;
}
/** Rooms of every depth that stand on the line v1 of a frame, between the limits lo and hi along it. */
function roomsOn(x: Ctx, F: Xf, v1: number, lo = -Infinity, hi = Infinity): { r: Rect }[] {
  return [0.12, 0.16, 0.2, 0.25, 0.3, 0.36, 0.42, 0.5, 0.58, 0.66].map((k) => {
    const h = r2(x.W * k), [a, b] = bandIn(v1 - h, v1, F.rot, F.x, F.y, x.S), u0 = Math.max(a, lo), u1 = Math.min(b, hi);
    return { r: { x: u0, y: v1 - h, w: u1 - u0, h } };
  });
}
/** The corner of the page over the line v of a frame: a box to the page's furthest point. */
function cornerBox(x: Ctx, F: Xf, v: number): Rect | null {
  const page = { x0: 0, x1: x.W, y0: 0, y1: x.H }, top = Math.min(...rectQuad({ x: 0, y: 0, w: x.W, h: x.H }).map((p) => unapply(F, p)[1])), [u0, u1] = lineIn(v, F.rot, F.x, F.y, page);
  return u1 - u0 < x.W * 0.3 || v - top < x.W * 0.16 ? null : { x: u0 - 4, y: top, w: u1 - u0 + 8, h: v - top };
}
const LONG = 3200;
/** The least disc that a photo is seen in (photo.ts, `photoSpot`: 6% of the page); 0 with no photo. */
const forPhoto = (x: Ctx) => (photoOf(x.c.spec.photo?.id) ? Math.ceil(Math.sqrt(0.063 * x.W * x.H)) : 0);
const cvEmpty = (x: Ctx): CvPlan => ({ angle: x.A, title: null, foot: x.foot.foot, bars: [], forms: [], share: 0 });
type Built = { cv: CvPlan; g?: Rect; gframe?: Xf } | null;

// ------------------------------------------------------------------------------------------------- the title on the angle

/** A wedge drives from the edge into a disc; the title stands on its upper side. */
function wedgePlan(x: Ctx): Built {
  const { c, W, up } = x, deep = x.y1 - x.y0;
  const D = r2(Math.max(forPhoto(x), Math.min(W * c.cand([0.46, 0.53, 0.6], 0.46), deep * 0.72))), ax = c.cand([0.7, 0.76, 0.82], 0.76), ay = c.cand([0.3, 0.37, 0.44], 0.37) + (Math.abs(x.A) === 15 ? 0.13 : Math.abs(x.A) === 30 ? 0.05 : 0);
  const tip = c.cand([15, 18, 22, 26], 18), depth = c.cand([0.14, 0.26, 0.4], 0.26), ring = c.cand([false, false, true], false), role = c.cand(['accent', 'accent', 'ink'] as const, 'accent');
  const F: Xf = { x: up ? W * ax : W * (1 - ax), y: x.y0 + deep * ay, rot: x.rot };
  const params = { tip, depth, length: 1, long: LONG / D, lean: 1, only: 1, ring: 0, dir: 0, ...(up ? {} : { flip: 1 }) }, B = wedgeBounds(params);
  const cv = cvEmpty(x), v1 = -r2(W * 0.016);
  if (x.parts.length) {
    const t = bestRoom(x, up ? roomsOn(x, F, v1, -Infinity, -D / 2 - x.G) : roomsOn(x, F, v1, D / 2 + x.G));
    if (!t) return null;
    cv.title = { xf: F, room: t.r, foot: true, right: up, on: 'ground' };
  }
  cv.forms.push({ name: 'wedge', r: { x: B.x * D, y: B.y * D, w: B.w * D, h: B.h * D }, xf: F, params, a: role, ink: 'ink' });
  cv.disc = { role: role === 'ink' ? 'accent' : 'ink', ring };
  cv.share = 0.55;
  return { cv, g: { x: -D / 2, y: -D / 2, w: D, h: D }, gframe: F };
}

/** One cut on the angle parts the page into two fields; the title stands on the cut. */
function diagonalPlan(x: Ctx): Built {
  const { c, W } = x, F: Xf = { x: W / 2, y: (x.y0 + x.y1) / 2, rot: x.rot };
  const at = c.cand([0, 0.05, 0.1, 0.15], 0.05), role = c.cand(['ink', 'accent', 'accent'] as const, 'ink'), stripe = c.cand([0, 1, 2], 0), right = c.cand([false, true], false);
  // a shallow cut goes lower: the title is as wide there, and the graphic over it has the room
  const vc = r2(W * at + (x.y1 - x.y0) * (Math.abs(x.A) === 15 ? 0.16 : Math.abs(x.A) === 30 ? 0.07 : 0)), cv = cvEmpty(x), gap = r2(W * 0.016);
  let top = vc - gap;
  if (x.parts.length) {
    const t = bestRoom(x, roomsOn(x, F, vc - gap));
    if (!t) return null;
    cv.title = { xf: F, room: t.r, foot: true, right, on: 'ground' };
    top = t.r.y;
  }
  cv.bars.push({ r: { x: -LONG / 2, y: vc, w: LONG, h: LONG / 2 }, xf: F, role });
  // a thin line of paper, or two, run beside the cut
  const th = r2(W * 0.011);
  for (let i = 0; i < stripe; i++) cv.bars.push({ r: { x: -LONG / 2, y: vc + r2(W * 0.03) + i * 2.4 * th, w: LONG, h: th }, xf: F, role: 'ground' });
  cv.share = 0.8;
  const g = cornerBox(x, F, top - 2 * x.G);
  return { cv, ...(g ? { g } : {}), gframe: F };
}

/** A disc, and a field that opens from it; the rows of the title grow toward its wide end. */
function fanPlan(x: Ctx): Built {
  const { c, W, S } = x, half = c.cand([29, 33, 37], 33), D = r2(Math.max(forPhoto(x), W * c.cand([0.31, 0.35, 0.39], 0.31))), role = c.cand(['accent', 'ink'] as const, 'accent');
  const t = Math.tan((half * Math.PI) / 180), ax: [number, number] = [-Math.sin(x.rot), Math.cos(x.rot)];
  // the disc stands back from the middle, against the way that the field opens
  const mx = W / 2, my = (x.y0 + x.y1) / 2, back = Math.min((W * 0.36) / Math.max(1e-6, Math.abs(ax[0])), ((x.y1 - x.y0) * 0.36) / Math.max(1e-6, Math.abs(ax[1])));
  const F: Xf = { x: mx - ax[0] * back, y: my - ax[1] * back, rot: x.rot }, cv = cvEmpty(x);
  // a photo in the disc is seen whole
  if (forPhoto(x)) { F.x = Math.max(D / 2, Math.min(W - D / 2, F.x)); F.y = Math.max(D / 2, F.y); }
  const pad = r2(W * 0.018);
  let rows: CvRow[] = [], on: CvRole = role;
  if (x.parts.length) {
    const [p, q] = x.parts.length > 1 ? [{ ...x.parts[0], big: false }, { ...x.parts[1], big: true }] : [x.parts[0], null];
    let most = 0, low = 0;
    for (let i = 1; i <= 3; i++) for (let j = q ? 1 : 0; j <= (q ? 3 : 0); j++) for (const len of [0.3, 0.4, 0.5, 0.62, 0.75, 0.9, 1.05]) for (const k of [1.7, 2.2]) for (const off of [0, 0.1, 0.2, 0.3]) {
      const a = linesOn(p.units, i), b = q ? linesOn(q.units, j) : [], v0 = D / 2 + x.G * 0.8 + W * off;
      if (!a || !b) continue;
      const all = [...a.map((s) => ({ s, big: p.big })), ...b.map((s) => ({ s, big: true }))], unit = (W * len) / all.reduce((n, r) => n + (r.big ? k : 1), 0);
      let v = v0, ok = true, cover = 0, least = Infinity;
      const out: CvRow[] = [];
      const sizes: Record<string, number> = { true: Infinity, false: Infinity };
      for (const r of all) {
        const h = unit * (r.big ? k : 1) * 0.86, [u0, u1] = bandIn(v, v + h, F.rot, F.x, F.y, S), w2 = v * t - pad, z = Math.min(w2, -u0, u1);
        if (z < W * 0.05) { ok = false; break; }
        out.push({ ...r, r: { x: -z, y: v, w: 2 * z, h }, on: role });
        sizes[String(r.big)] = Math.min(sizes[String(r.big)], (2 * z) / estW(r.s), h / 0.74);
        v += h / 0.86;
      }
      if (!ok) continue;
      if (q) { sizes.false = Math.min(sizes.false, sizes.true / 1.6); sizes.true = Math.min(sizes.true, sizes.false * 2.4); }
      for (const r of out) { const px = sizes[String(r.big)]; cover += px * px * estW(r.s); least = Math.min(least, px); }
      if (least >= PLAN_MIN / x.ease && cover > most) { most = cover; rows = out; low = least; }
    }
    if (!rows.length) return null;
    if (low < LARGE / x.ease) on = 'ink';
    cv.title = { xf: F, rows: rows.map((r) => ({ ...r, on })), on, centre: true };
  }
  const params = { tip: 2 * half, depth: 0.5, length: 1, long: LONG / 2 / D, lean: 0, only: 1, ring: 0, dir: 6 }, B = wedgeBounds(params);
  cv.forms.push({ name: 'wedge', r: { x: B.x * D, y: B.y * D, w: B.w * D, h: B.h * D }, xf: F, params, a: on, ink: 'ink', rows: rows.map((r) => ({ ...r.r, h: rows[rows.length - 1].r.y + rows[rows.length - 1].r.h - r.r.y })) });
  cv.disc = { role: on === 'ink' ? 'accent' : 'ink' };
  cv.share = 0.6;
  return { cv, g: { x: -D / 2, y: -D / 2, w: D, h: D }, gframe: F };
}

/** Three to five bars across the page, a row of the title out of each. */
function barsPlan(x: Ctx): Built {
  const { c, W, S } = x, F: Xf = { x: W / 2, y: (x.S.y0 + x.y1) / 2, rot: x.rot }, on = textOn(c), cv = cvEmpty(x);
  const shift = c.cand([-0.05, 0, 0.05], 0), first = c.cand([true, false], true), start = c.cand([0, 1], 0), g = r2(W * c.cand([0, 0.012, 0.022], 0.012)), right = c.cand([false, true], false), two = c.cand([false, true], false);
  const pad = 0.76, subLen = on.sub ? estW(c.tx.subtitle.v.toUpperCase()) * 1.24 : 0;
  type Bar = { s?: string; big: boolean; h: number; sub?: boolean };
  let best: { bars: Bar[]; v: number; size: Record<string, number> } | null = null, most = 0;
  const [p, q] = x.parts;
  for (let i = p ? 1 : 0; i <= (p ? 3 : 0); i++) for (let j = q ? 1 : 0; j <= (q ? 3 : 0); j++) {
    if (i + j > 5) continue;
    const a = p ? linesOn(p.units, i) : [], b = q ? linesOn(q.units, j) : [];
    if (!a || !b) continue;
    for (const hk of [0.4, 0.34, 0.29, 0.24, 0.2, 0.165, 0.135, 0.11, 0.09]) for (const k of [1.7, 2.2]) {
      const hb = r2(Math.min(W * hk, (x.cap * 0.74) / pad)), hs = Math.max(r2(hb / k), r2(W * 0.055));
      const rows: Bar[] = [...a.map((s) => ({ s, big: p!.big, h: p!.big ? hb : hs })), ...b.map((s) => ({ s, big: q!.big, h: q!.big ? hb : hs }))];
      if (on.sub && rows.length < 5) rows.push({ big: false, h: Math.max(r2(W * 0.062), Math.min(hs, r2(W * 0.1))), sub: true });
      while (rows.length < 3 || (two && rows.length < 4 && x.parts.length)) { const plain = { big: false, h: Math.max(hs, r2(W * 0.05)) }; if (first || rows.some((r) => r.sub)) rows.unshift(plain); else rows.push(plain); }
      const T = rows.reduce((n, r) => n + r.h, 0) + (rows.length - 1) * g, size: Record<string, number> = { true: Infinity, false: Infinity };
      let v = -T / 2 + shift * W, ok = true, cover = 0;
      for (const r of rows) {
        const [u0, u1] = bandIn(v + r.h * (1 - pad) / 2, v + r.h * (1 + pad) / 2, F.rot, F.x, F.y, S), w = u1 - u0;
        if (r.s) { if (w < W * 0.14) { ok = false; break; } size[String(r.big)] = Math.min(size[String(r.big)], w / estW(r.s), (r.h * pad) / 0.74); }
        // the subtitle has room here, or this is no place for it
        if (r.sub && w / subLen < W * 0.026) { ok = false; break; }
        v += r.h + g;
      }
      if (!ok) continue;
      if (q) { size.false = Math.min(size.false, size.true / 1.6); size.true = Math.min(size.true, size.false * 2.4); }
      for (const r of rows) if (r.s) cover += estW(r.s) * size[String(r.big)] ** 2;
      if (x.parts.length ? Math.min(size.true, q ? size.false : Infinity) >= PLAN_MIN && cover > most : !best) { most = cover; best = { bars: rows, v: -T / 2 + shift * W, size }; }
    }
  }
  if (!best) return null;
  // ink and accent in turn; what is too small for the accent stands on ink
  const small = (r: Bar) => !!r.sub || (!!r.s && best!.size[String(r.big)] < LARGE), bad = (o: number) => best!.bars.filter((r, i) => (i + o) % 2 && small(r)).length;
  const o = bad(0) === bad(1) ? start : bad(0) < bad(1) ? 0 : 1, rows: CvRow[] = [];
  let v = best.v;
  best.bars.forEach((r, i) => {
    const role: CvRole = (i + o) % 2 && !small(r) ? 'accent' : 'ink', y = v + (r.h * (1 - pad)) / 2, h = r.h * pad, [u0, u1] = bandIn(y, y + h, F.rot, F.x, F.y, S), box = { x: u0, y, w: u1 - u0, h };
    cv.bars.push({ r: { x: -LONG / 2, y: v, w: LONG, h: r.h }, xf: F, role });
    if (r.s) rows.push({ s: r.s, big: r.big, r: box, on: role });
    if (r.sub) cv.sub = { r: box, xf: F, on: role };
    v += r.h + g;
  });
  if (rows.length) cv.title = { xf: F, rows, right, on: 'ink' };
  cv.share = 0.7;
  const box = cornerBox(x, F, best.v - Math.max(g, r2(W * 0.022)));
  return { cv, ...(box ? { g: box } : {}), gframe: F };
}

/** Two bars that cross off the middle, a disc at the crossing; the title in one arm, the subtitle in the other. */
function crossPlan(x: Ctx): Built {
  const { c, W, S, up } = x, on = textOn(c), cv = cvEmpty(x), deep = x.y1 - x.y0;
  const hk = c.cand([0.3, 0.36, 0.42], 0.3), swap = c.cand([false, true], false), px = c.cand([0.24, 0.3, 0.36], 0.3), py = c.cand([0.56, 0.64, 0.7], 0.6), disc = c.cand(['ground', 'accent2'] as const, 'ground');
  const right = c.cand([false, true], false);
  let best: { F: Xf; hA: number; D: number; r: Rect; size: number; left: boolean } | null = null, most = 0;
  const pad = r2(W * 0.03);
  // the crossing at its place or at the mirrored one, the bar as deep as asked or less: where the title comes out largest
  for (const [qx, qy] of [[px, up ? py : 1 - py], [1 - px, up ? 1 - py : py]]) for (const k of [hk, hk * 0.82]) {
    const F: Xf = { x: W * qx, y: x.y0 + deep * qy, rot: x.rot }, hA = r2(W * k), D = r2(Math.max(forPhoto(x), hA * 1.16, W * 0.31));
    const [a, b] = bandIn(-hA / 2 + pad, hA / 2 - pad, F.rot, F.x, F.y, S), arms: Rect[] = [{ x: D / 2 + pad, y: -hA / 2 + pad, w: b - D / 2 - pad, h: hA - 2 * pad }, { x: a, y: -hA / 2 + pad, w: -D / 2 - pad - a, h: hA - 2 * pad }];
    if (!x.parts.length) { best ??= { F, hA, D, r: arms[0], size: 0, left: false }; continue; }
    arms.forEach((r, i) => {
      if (r.w < W * 0.2) return;
      const t = setBlock(x.parts, r.w, r.h, estInk, x.cap, PLAN_MIN, x.ease);
      if (t && t.w * t.h > most) { most = t.w * t.h; best = { F, hA, D, r, size: t.small || t.big, left: i === 1 }; }
    });
  }
  if (!best) return null;
  const b = best as { F: Xf; hA: number; D: number; r: Rect; size: number; left: boolean }, F = b.F;
  // the second bar, read down or up so that it never stands on its head
  const F2: Xf = { ...F, rot: F.rot + (up ? 1 : -1) * (Math.PI / 2) }, wB = r2(W * 0.115), h2 = wB * 0.62;
  let sub: Rect | null = null;
  if (on.sub) {
    const [a, e] = bandIn(-h2 / 2, h2 / 2, F2.rot, F2.x, F2.y, S), arms: Rect[] = [{ x: b.D / 2 + pad, y: -h2 / 2, w: e - b.D / 2 - pad, h: h2 }, { x: a, y: -h2 / 2, w: -b.D / 2 - pad - a, h: h2 }].sort((p, q) => q.w - p.w);
    if (arms[0].w / (estW(c.tx.subtitle.v.toUpperCase()) * 1.24) >= W * 0.026) sub = arms[0];
    else if (arms[0].w / (estW(c.tx.subtitle.v.toUpperCase()) * 0.7) >= W * 0.026) sub = arms[0];
  }
  // small words stand on ink: the subtitle's bar, or the title's where the title is small
  const main: CvRole = b.size && b.size < LARGE ? 'ink' : sub ? 'accent' : swap ? 'accent' : 'ink';
  if (main === 'ink' && sub) sub = null;
  cv.bars.push({ r: { x: -LONG / 2, y: -(sub ? wB : r2(W * 0.075)) / 2, w: LONG, h: sub ? wB : r2(W * 0.075) }, xf: F2, role: main === 'ink' ? 'accent' : 'ink' }, { r: { x: -LONG / 2, y: -b.hA / 2, w: LONG, h: b.hA }, xf: F, role: main });
  if (sub) cv.sub = { r: sub, xf: F2, on: 'ink' };
  if (x.parts.length) cv.title = { xf: F, room: b.r, on: main, right: right !== b.left };
  cv.disc = { role: disc, front: true };
  cv.share = 0.75;
  return { cv, g: { x: -b.D / 2, y: -b.D / 2, w: b.D, h: b.D }, gframe: F };
}

// ----------------------------------------------------------------------------------------------------- the title level

/** Blocks, a girder and a disc piled up the page; the title in the blocks. */
function towerPlan(x: Ctx): Built {
  const { c, W, M } = x, cv = cvEmpty(x), top = x.S.y0, deep = x.y1 - top;
  const dk = c.cand([0.31, 0.36, 0.41], 0.31), side = c.cand([true, false], true), tk = c.cand([0.15, 0.19, 0.23], 0.15), inset = c.cand([0.1, 0.16, 0.22], 0.1), ring = c.cand([false, true], false), start = c.cand([0, 1], 0);
  const D = r2(Math.max(forPhoto(x), Math.min(W * dk, deep * 0.42))), truss = r2(W * tk), pad = r2(W * 0.026), room = deep - D - truss;
  const [p, q] = x.parts, xIn = r2(W * inset);
  // the first part's blocks leave the page at one side, the second's at the other
  const boxOf = (i: number): Rect => (((i === 0) === side) ? { x: xIn, y: 0, w: W + 4 - xIn, h: 0 } : { x: -4, y: 0, w: W + 4 - xIn, h: 0 });
  const textW = (b: Rect) => [Math.max(M, b.x + pad), Math.min(W - M, b.x + b.w - pad)];
  let best: { rows: { s: string; big: boolean; part: number; h: number }[]; size: Record<string, number> } | null = null, most = 0;
  if (p) for (let i = 1; i <= 3; i++) for (let j = q ? 1 : 0; j <= (q ? 3 : 0); j++) for (const hk of [0.46, 0.4, 0.34, 0.29, 0.24, 0.2, 0.165, 0.135, 0.11, 0.09]) for (const k of [1.7, 2.2]) {
    const a = linesOn(p.units, i), b = q ? linesOn(q.units, j) : [];
    if (!a || !b) continue;
    const hb = r2(Math.min(W * hk, x.cap * 0.74 + 2 * pad)), hs = r2(hb / k), rows = [...a.map((s) => ({ s, big: p.big, part: 0 })), ...b.map((s) => ({ s, big: q!.big, part: 1 }))].map((r) => ({ ...r, h: r.big ? hb : hs }));
    if (rows.reduce((n, r) => n + r.h, 0) > room) continue;
    const size: Record<string, number> = { true: Infinity, false: Infinity };
    for (const r of rows) { const [u0, u1] = textW(boxOf(r.part)); size[String(r.big)] = Math.min(size[String(r.big)], (u1 - u0) / estW(r.s), (r.h * 0.74) / 0.74); }
    if (q) { size.false = Math.min(size.false, size.true / 1.6); size.true = Math.min(size.true, size.false * 2.4); }
    const cover = rows.reduce((n, r) => n + estW(r.s) * size[String(r.big)] ** 2, 0);
    if (Math.min(size.true, q ? size.false : Infinity) >= PLAN_MIN / x.ease && cover > most) { most = cover; best = { rows, size }; }
  }
  if (p && !best) return null;
  const rows = best?.rows ?? [], used = rows.reduce((n, r) => n + r.h, 0), small = (big: boolean) => !!best && best.size[String(big)] < LARGE / x.ease;
  // what the words leave goes to the disc, then to the girder
  const D2 = r2(Math.min(W * 0.52, D + (room - used) * 0.6)), th = r2(Math.min(W * 0.34, truss + room - used - (D2 - D)));
  let y = r2(x.y1 - used - th - D2);
  const dx = side ? W - M - D2 - r2(W * 0.04) : M + r2(W * 0.04), disc: Rect = { x: dx, y, w: D2, h: D2 }, title: CvRow[] = [];
  y += D2;
  const role = (part: number, big: boolean): CvRole => (small(big) ? 'ink' : (part + start) % 2 ? 'accent' : 'ink');
  const lay = (part: number) => rows.filter((r) => r.part === part).forEach((r) => {
    const b = boxOf(part), on = role(part, r.big), [u0, u1] = textW(b);
    cv.bars.push({ r: { ...b, y, h: r.h }, role: on });
    title.push({ s: r.s, big: r.big, on, r: { x: u0, y: y + r.h * 0.13, w: u1 - u0, h: r.h * 0.74 } });
    y += r.h;
  });
  const girder = () => { const w = r2(W * 0.56); cv.forms.push({ name: 'struts', r: { x: side ? W - M - w : M, y: y - 1, w, h: th + 2 }, params: { form: 1 }, a: 'accent', ink: 'ink' }); y += th; };
  if (q) { lay(0); girder(); lay(1); } else { girder(); lay(0); }
  if (title.length) cv.title = { rows: title, on: 'ink' };
  cv.disc = { role: rows.length && cv.bars[0].role === 'accent' ? 'ink' : 'accent', ring };
  cv.share = 0.6;
  return { cv, g: disc };
}

/** Heavy rules at the head and the foot of the title, a disc and an arrow. */
function posterPlan(x: Ctx): Built {
  const { c, W, M, G } = x, cv = cvEmpty(x), top = x.S.y0, deep = x.y1 - top;
  const rk = c.cand([0.03, 0.045, 0.06], 0.03), dk = c.cand([0.36, 0.44, 0.52], 0.36), headUp = c.cand([true, false], true), side = c.cand([true, false], true), ring = c.cand([false, false, true], false), accent = c.cand([true, false], false), role = c.cand(['accent', 'ink'] as const, 'accent');
  const th = r2(W * rk), D0 = r2(Math.max(c.fallback ? 0 : forPhoto(x), W * (c.fallback ? 0.2 : 0.31), Math.min(W * dk, deep * 0.46))), room = deep - D0 - 2 * th - 4 * G;
  let h = Math.max(60, room);
  if (x.parts.length) {
    const b = setBlock(x.parts, W - 2 * M, room, estInk, x.cap, PLAN_MIN, x.ease);
    if (!b && !c.fallback) return null;
    if (b) h = Math.min(room, r2(b.h * 1.06));
  } else h = r2(W * 0.08);
  const D = r2(Math.min(W * 0.62, D0 + (room - h) * 0.8)), slack = deep - D - 2 * th - 4 * G - h;
  // from the head: rule, title, rule, disc; or disc, rule, title, rule
  let y = top + Math.max(0, slack) / 2;
  const dy = headUp ? y + 2 * th + 3 * G + h : y;
  if (!headUp) y += D + G;
  cv.bars.push({ r: { x: -4, y, w: W + 8, h: th }, role: 'ink' }, { r: { x: -4, y: y + th + 2 * G + h, w: W + 8, h: th }, role: 'ink' });
  if (x.parts.length) cv.title = { room: { x: M, y: y + th + G, w: W - 2 * M, h }, on: 'ground', accent, foot: false, right: !side };
  const box: Rect = { x: side ? W - M - D : M, y: dy, w: D, h: D }, aw = W - 2 * M - D - G;
  if (aw > W * 0.18 && allowedOf(c.spec.pick.elements, CV_GRAPHICS).includes('arrow')) {
    const ah = r2(Math.min(aw * 0.62, D * 0.62));
    cv.forms.push({ name: 'arrow', r: { x: side ? -4 : W - M - aw, y: dy + (D - ah) / 2, w: aw + M + 4, h: ah }, params: { own: 1, dir: side ? 0 : 1, count: 1, weight: 0.46, head: 0.42 }, a: role === 'ink' ? 'accent' : 'ink', ink: role === 'ink' ? 'accent' : 'ink' });
  }
  cv.disc = { role, ring };
  cv.share = 0.6;
  return { cv, g: box };
}

/** The words in one corner; rays or struts on the angle grow from the corner across. */
function cornerPlan(x: Ctx): Built {
  const { c, W, M, G } = x, cv = cvEmpty(x), top = x.S.y0, deep = x.y1 - top;
  const head = c.cand([false, true], false), right = c.cand([false, true], false), accent = c.cand([true, false], true), gk = c.cand([0.4, 0.46, 0.52], 0.4);
  let h = 0;
  if (x.parts.length) {
    const b = setBlock(x.parts, W - 2 * M, deep * (1 - gk) - G, estInk, x.cap, PLAN_MIN, x.ease);
    if (!b) return null;
    h = r2(b.h * 1.05);
  }
  const box: Rect = head ? { x: -4, y: top + h + G, w: W + 8, h: x.y1 - top - h - G } : { x: -4, y: x.c.story ? 0 : -4, w: W + 8, h: x.y1 - G - h - G + (x.c.story ? 0 : 4) };
  if (h) cv.title = { room: { x: M, y: head ? top : x.y1 - G - h, w: W - 2 * M, h }, on: 'ground', accent, foot: !head, right };
  cv.share = 1;
  cv.bars.push({ r: { x: -4, y: head ? box.y - r2(W * 0.02) : box.y + box.h, w: W + 8, h: r2(W * 0.014) }, role: 'ink' });
  return { cv, g: box };
}

const PLANS: Record<string, (x: Ctx) => Built> = { wedge: wedgePlan, diagonal: diagonalPlan, fan: fanPlan, bars: barsPlan, cross: crossPlan, tower: towerPlan, poster: posterPlan, corner: cornerPlan };
const HUNDRED = CV_ANGLES.flatMap(([a, w]) => Array<number>(w).fill(a));

const angleControl = () => paramChoice('layout.angle', 'Angle', CV_ANGLE_VALUES, (v) => `${Math.abs(Number(v))}° ${Number(v) > 0 ? 'up' : 'down'}`);
/** Where the title is split: after which word. */
function splitControl(spec: Parameters<typeof slotsOf>[0], drawn: number | undefined): Control[] {
  const t = slotsOf(spec).title, at = t.on ? splitsOf(t.v).slice(0, 8) : [];
  return at.length < 2 ? [] : [withDrawn(paramChoice('layout.split', 'Split', at, (v) => `After ${v}`), drawn)];
}

export const constructivistLayout = {
  id: 'constructivist', layouts: CV_LAYOUTS, margin: 64,
  controls: ({ spec, scene }): Control[] => [layoutPicker(CV_LAYOUTS), withDrawn(angleControl(), scene.angle), ...splitControl(spec.text, scene.split), sizeControl(CV_SIZES)],
  plan(c: PartCtx): Plan | null {
    const { W, H } = c, M = 64, G = r2(W * 0.026), spec = c.spec;
    const allow = allowedOf(spec.pick.elements, CV_GRAPHICS), list = CV_LAYOUTS.filter((l) => (NEEDS[l] ?? []).every((g) => allow.includes(g)));
    const roll = c.cand(list.length ? list : ['diagonal'], 'poster'), name = spec.pick.layout && CV_LAYOUTS.includes(spec.pick.layout) ? spec.pick.layout : roll;
    const deg = c.cand(HUNDRED, 30), way = c.cand([1, -1], 1), A = angleOf(spec, deg * way);
    const szv = spec.params['layout.size'], sz = c.cand(['normal', 'oversize', 'oversize'] as const, 'normal'), size: SizeClass = (CV_SIZES as readonly unknown[]).includes(szv) ? (szv as SizeClass) : sz;
    const u = c.cand(Array.from({ length: 60 }, (_, i) => i), 0), first = c.cand([true, false], true), turn = c.cand([true, false, false], false), dark = c.cand([true, false, false], false);
    const tx = c.tx.title.on ? c.tx.title.v : '', can = splitsOf(tx), set = spec.params['layout.split'];
    const split = typeof set === 'number' && can.includes(set) ? set : can.length ? evenly(tx, can, u / 60) : null;
    const parts = partsOf(tx, split, first), cap = W * (size === 'oversize' ? 0.5 : 0.2) * c.cap;
    /** One build with the subtitle at the foot, or in the composition where the layout has a bar for it. */
    const build = (noSub: boolean): { b: Built; foot: ReturnType<typeof footOf>; x: Ctx } => {
      const foot = footOf(c, M, G, noSub, turn, dark), y1 = foot.panel ? foot.y : c.story ? 1600 + M : H;
      const x: Ctx = { c: noSub ? c : { ...c, tx: { ...c.tx, subtitle: { ...c.tx.subtitle, on: false } } }, W, H, M, G, A, rot: (-A * Math.PI) / 180, up: A > 0, parts, cap, ease: easeOf(size), foot, S: { x0: M, x1: W - M, y0: c.top, y1: foot.panel ? foot.y - G : c.bot }, y0: c.story ? 120 : 0, y1: foot.panel ? y1 : c.bot };
      return { b: PLANS[name](x), foot, x };
    };
    // a subtitle with typed breaks needs its lines: it goes to the foot
    const before = c.tx.subtitle.on && !c.tx.subtitle.v.trim().includes('\n') && (name === 'bars' || name === 'cross');
    // both builds read the same rolls: the second starts where the first did
    const rolls: unknown[] = [], c0 = c, take = <T,>(l: readonly T[], safe?: T): T => { const v = c0.cand(l, safe); rolls.push(v); return v; };
    c = { ...c0, cand: take };
    let r = build(before);
    if (before && !(r.b && r.b.cv.sub)) { let i = 0; c = { ...c0, cand: <T,>(l: readonly T[], safe?: T): T => (i < rolls.length ? (rolls[i++] as T) : c0.cand(l, safe)) }; r = build(false); }
    if (!r.b) return null;
    const { cv, g, gframe } = r.b, { foot } = r;
    const p = basePlan(name, { x: 0, y: 0, w: W, h: H }, M);
    p.size = size; p.gutter = r2(W * 0.018); p.module = (W - 2 * M) / 6;
    p.boxes = { text: { x: M, y: c.top, w: W - 2 * M, h: c.bot - c.top }, ...(g ? { graphic: g } : {}), ...(cv.title?.room ? { title: cv.title.room } : cv.title?.rows ? { title: cv.title.rows[0].r } : {}) };
    if (gframe) p.gframe = gframe;
    if (foot.panel) {
      // the foot stands on the page itself where nothing runs behind it, or inside a field of ink that holds it whole
      const Q = rectQuad(foot.panel), hit = (xr: Rect, xf?: Xf) => overlaps(xfQuad(xf, rectQuad(xr)), Q, 2), inPage = rectQuad({ x: 0, y: foot.panel.y, w: W, h: Math.min(H, foot.panel.y + foot.panel.h) - foot.panel.y });
      const ink = cv.bars.find((b) => b.role === 'ink' && contains(xfQuad(b.xf, rectQuad(b.r)), inPage));
      const busy = cv.bars.some((b) => b !== ink && hit(b.r, b.xf)) || cv.forms.some((f) => hit(f.r, f.xf)) || (!!g && hit(g, gframe));
      // a field of ink under slanted ink would swallow it: then the foot is paper
      if (busy && (cv.bars.some((b) => b.role === 'ink' && hit(b.r, b.xf)) || cv.forms.some((f) => f.a === 'ink' && hit(f.r, f.xf)))) cv.foot.on = 'ground';
      if (ink && !busy) cv.foot.on = 'ink';
      // (in the colour of the page nobody sees the field: it runs to the page's end, or a shape that it cuts comes back under it as a loose piece)
      else if (busy || dark) cv.panel = { r: cv.foot.on === 'ground' ? { ...foot.panel, h: H + 4 - foot.panel.y } : foot.panel, role: cv.foot.on };
      if (foot.cap) cv.cap = foot.cap;
      if (c.keep) cv.extra = { x: M, y: c.bot + M * 0.5, w: W - 2 * M, h: c.keep - M * 0.5 };
    }
    p.cv = { ...cv, first, ...(split !== null ? { split } : {}) };
    const inert: string[] = [];
    if (!g) inert.push('pick.motif', 'graphics.cut', 'graphics.second', 'graphics.cutShape');
    if (inert.length) p.inert = inert;
    return p;
  },
} satisfies import('../types').LayoutPart;

/** A split by the roll, near the middle of the words more often than at the ends: a part of one short word stands alone seldom. */
function evenly(title: string, can: number[], u: number): number {
  const units = unitsOf(title), all = units.reduce((n, s) => n + estW(s), 0);
  const w = can.map((k) => { const a = units.slice(0, k).reduce((n, s) => n + estW(s), 0) / all; return 0.15 + Math.min(a, 1 - a); }), sum = w.reduce((a, b) => a + b, 0);
  let t = u * sum;
  for (let i = 0; i < can.length; i++) { t -= w[i]; if (t < 0) return can[i]; }
  return can[can.length - 1];
}
