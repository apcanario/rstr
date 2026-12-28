/**
 * Punk / Zine layouts (spec 8.17, R37): a flyer, a sleeve, a fanzine page, a torn page, strips, a ransom note that fills the page, a
 * collage, a banner. A page is few large flat pieces on one margin: the title in a room of its own, one picture, the typed words
 * in one block. The rooms are read from the words, never from a face (`guessRow`), so the type seed moves no form and no graphic (9.3).
 */
import { basePlan, type PartCtx, type Plan, type SizeClass, type Transform } from '../types';
import type { Rect } from '../../geom';
import { layoutPicker, paramChoice, sizeControl, withDrawn, type Control } from '../../controls';
import { turnPick } from '../../energy';
import { tornLine } from '../../graphics/tear';
import { wordsOf } from '../../japanese';
import { headLogo, logoHeights } from '../../logo';
import { photoOf } from '../../photo';
import { mix, rng } from '../../rng';
import { frameFor } from '../frame';
import { PK_LAYOUTS, PK_LEVEL, PK_MARGIN, PK_SIZES, guessRow, pkLayoutOf, rowsOf, typedPx, wordsIn, type PkArt, type PkForm, type PkPlan, type PkRole, type PkRoom } from '../shared/punk';

const DEG = Math.PI / 180, R0 = Math.round;
interface X {
  c: PartCtx; W: number; H: number; name: string;
  /** The page, all that is seen of the canvas in its frame, and where words may stand. */
  pg: Rect; B: Rect; T: Rect;
  g: number; cap: number; ease: number; photo: boolean;
  /** A page not much deeper than wide: things stand beside one another. */
  sq: boolean;
  /** Where a picture may start and end: on a phone's screen past the zone of the words, where nothing else stands there. */
  up: number; low: number;
  /** Whether the logo has its room at the head or the foot. */
  logo?: 'head' | 'foot';
}
type Built = Pick<PkPlan, 'forms' | 'arts' | 'rooms' | 'typed' | 'tv'> | null;

const on = (c: PartCtx) => ({ title: c.tx.title.on && !!c.tx.title.v.trim(), sub: c.tx.subtitle.on && !!c.tx.subtitle.v.trim(), info: c.tx.info.on ? c.tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim()) : [], cap: c.tx.caption.on && !!c.tx.caption.v.trim() });
/** How deep the block of the typed words is in a width, guessed at a typewriter's one width of letter. */
function typedH(x: X, w: number): number {
  const { c } = x, o = on(c), p = typedPx(x.W, c.story), lines = (s: string, px: number) => s.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(([...l].length * 0.63 * px) / Math.max(1, w - 2 * p.pad))), 0);
  let h = 0, n = 0;
  if (o.sub) { h += lines(c.tx.subtitle.v, p.sub) * p.sub * 1.5; n++; }
  if (o.info.length) { h += 2 * p.pad + o.info.reduce((k, q) => k + ((q.k.length + q.v.length + 4) * 0.62 * p.info > w - 2 * p.pad ? 2.9 : 1.5), 0) * p.info; n++; }
  if (o.cap) { h += p.pad + lines(c.tx.caption.v, p.cap) * p.cap * 1.35; n++; }
  // more words than this are set smaller, and cut at the least size
  return n ? Math.min(x.T.h * 0.58, h * 1.04 + (n - 1) * p.gap) : 0;
}
/** How deep a title of these words is in a room, of at most `most`; 0 without a title. */
function ask(x: X, w: number, most: number, part?: 0 | 1, minRows?: number): number {
  if (!on(x.c).title) return 0;
  // the same words are asked for once for every form of every palette: read once
  const key = `${w * x.ease}|${most}|${x.cap}|${x.W}|${part}|${minRows}|${x.c.tx.title.v}`, had = asked.get(key); if (had !== undefined) return had;
  const v = askNow(x, w, most, part, minRows); if (asked.size > 4000) asked.clear(); asked.set(key, v);
  return v;
}
const asked = new Map<string, number>();
function askNow(x: X, w: number, most: number, part?: 0 | 1, minRows?: number): number {
  const ws = wordsIn(x.c.tx.title.v, wordsOf, minRows ? 4 : 12), at = part === undefined ? ws : part ? ws.slice(Math.ceil(ws.length / 2)) : ws.slice(0, Math.ceil(ws.length / 2)); if (!at.length) return 0;
  const q = rowsOf(at, guessRow(at), { w: w * x.ease, h: most, cap: x.cap, gap: x.W * 0.012, most: 9, min: minRows });
  return q ? Math.min(most, q.h * 1.06 + x.W * 0.012) : most;
}

const PICTURE = ['cutouts', 'dots', 'spray', 'lines', 'burst', 'hazard', 'arrow', 'disc', 'redact'], SMALL = ['spray', 'scribble', 'burst', 'tape', 'arrow', 'redact', 'disc'], WHOLE = ['dots', 'lines', 'cutouts', 'hazard', 'torn'];
/** The picture of a page: a print with a rim of paper, turned a little, taped at its corners; the photo goes here. */
const picture = (x: X, r: Rect, o: Partial<PkArt> = {}): PkArt => {
  const c = x.c, turned = c.cand([-3, -2, 2, 3, 1.5, -1.5], 2) * DEG, tape = c.cand([1, 2, 2, 0], 2), plate = c.cand(['paper', 'accent', 'toner', 'paper'] as const, 'paper'), rim = c.cand([true, true, false], true);
  // a long side is turned less, so that it stays off its neighbours
  const rot = turned * Math.min(1, (x.W * 0.5) / Math.max(r.w, r.h));
  return { r: { x: R0(r.x), y: R0(r.y), w: R0(r.w), h: R0(r.h) }, rot, pool: PICTURE, own: 46, on: plate, photo: true, ...(tape ? { tape } : {}), ...(rim ? { rim: { role: 'paper' as PkRole, w: R0(x.W * 0.014) } } : {}), ...o };
};
/** One small thing beside the picture, under everything. */
const small = (x: X, r: Rect, take: boolean): PkArt[] => (take && Math.min(r.w, r.h) > x.W * 0.09 ? [{ r: { x: R0(r.x), y: R0(r.y), w: R0(r.w), h: R0(r.h) }, rot: x.c.cand([-8, 6, 0, 10], 0) * DEG, pool: SMALL, own: 26, second: true }] : (x.c.cand([0, 1], 0), []));
const room = (r: Rect, over: PkRole, v: PkRoom['v'], o: Partial<PkRoom> = {}): PkRoom => ({ r, on: over, v, ...o });

/** The title at the head, a taped picture under it with room for the tape, the typed words beside it or at the foot. */
function flyer(x: X): Built {
  const { c, W, T, g } = x, side = c.cand([true, false], true) || x.sq, right = c.cand([true, false], true), bleeds = c.cand([true, false], false), wide = c.cand([1, 0.86, 0.74], 1), two = c.cand([true, false], false);
  const pw = R0(T.w * 0.5), tw = T.w - pw - g, need = side ? Math.max(typedH(x, tw), W * 0.36) : typedH(x, T.w) + g * 1.2 + W * 0.3, h = ask(x, T.w, Math.max(W * 0.12, Math.min(T.h * (x.sq ? 0.5 : 0.52), T.h - need - 2 * g))), y = T.y + h + (h ? g * 2 : 0), low = T.y + T.h - y;
  if (low < need * 0.9 && !c.fallback) return null;
  const title = h ? [room({ x: T.x, y: T.y, w: T.w, h }, 'ground', 'top')] : [];
  if (side) {
    const ph = Math.min(low + (bleeds ? x.low - T.y - T.h : 0), pw * 1.8), out = bleeds ? W * 0.12 : 0, r: Rect = { x: right ? T.x + tw + g : T.x - out, y, w: pw + out, h: ph };
    const typed: Rect = { x: right ? T.x : T.x + pw + g, y, w: tw, h: low };
    return { forms: [], arts: [...small(x, { x: right ? T.x : typed.x + tw * 0.4, y: y + low - W * 0.3, w: W * 0.26, h: W * 0.26 }, two && low - typedH(x, tw) > W * 0.36), picture(x, r)], rooms: title, typed, tv: two && low - typedH(x, tw) > W * 0.36 ? 'top' : 'bot' };
  }
  const th = typedH(x, T.w), ph = low - th - g * 1.2, r: Rect = { x: T.x + (right ? T.w * (1 - wide) : 0), y, w: T.w * wide, h: ph };
  return { forms: [], arts: [picture(x, r)], rooms: title, typed: { ...T, y: y + ph + g * 1.2, h: th }, tv: 'bot' };
}

/** One flat colour over the whole page: half the title at the head, half at the foot, the typed words between. */
function sleeve(x: X): Built {
  const { c, W, T, g } = x, field = c.cand(['accent', 'accent', 'toner'] as const, 'accent'), left = c.cand([true, false], true), art = c.cand([true, true, false], false), tw = T.w * (x.sq ? 0.56 : 0.62), th = typedH(x, tw), need = Math.max(th, x.photo ? W * 0.32 : 0) + 2 * g;
  const h1 = ask(x, T.w, (T.h - need) * 0.5, 0), h2 = ask(x, T.w, (T.h - need) * 0.5, 1), y = T.y + h1 + g, h = T.h - h1 - h2 - 2 * g;
  if (h < need - 2 * g - 1 && !c.fallback) return null;
  const forms: PkForm[] = [{ r: x.B, role: field, part: 'form' }], rooms = [...(h1 ? [room({ x: T.x, y: T.y, w: T.w, h: h1 }, field, 'top', { part: 0 })] : []), ...(h2 ? [room({ x: T.x, y: T.y + T.h - h2, w: T.w, h: h2 }, field, 'bot', { part: 1 })] : [])];
  // beside the typed words a picture, or nothing: the flat colour is the picture
  const over = h - th > W * 0.42, pw = over ? T.w * 0.7 : T.w - tw - g, r: Rect = over ? { x: left ? T.x + T.w - pw : T.x, y, w: pw, h: h - th - g } : { x: left ? T.x + tw + g : T.x, y, w: pw, h };
  const arts = (x.photo || art) && Math.min(r.w, r.h) > W * 0.2 ? [picture(x, r, { on: field === 'accent' ? 'toner' : 'accent', own: 40 })] : [];
  return { forms, arts, rooms, typed: { x: left ? T.x : T.x + T.w - tw, y: over && arts.length ? y + h - th : y, w: tw, h: over && arts.length ? th : h }, tv: arts.length ? 'bot' : 'mid' };
}

/** A page of a fanzine: the head across it, a thick rule, a column of typing beside a picture with a heavy line round it. */
function page(x: X): Built {
  const { c, W, T, g } = x, right = c.cand([true, false], true), k = c.cand([0.5, 0.44, 0.56], 0.5), t = R0(W * c.cand([0.014, 0.022, 0.03], 0.022)), under = c.cand([true, false], false), pw = T.w * k, tw = T.w - pw - g, need = Math.max(typedH(x, tw), W * 0.34);
  const h = ask(x, T.w, Math.max(W * 0.12, Math.min(T.h * 0.46, T.h - need - 2 * g - t))), y0 = T.y + (h ? h + g * 0.8 : 0), y = y0 + t + g, low = T.y + T.h - y;
  if (low < need * 0.95 && !c.fallback) return null;
  const line = R0(W * 0.011), typed: Rect = { x: right ? T.x : T.x + pw + g, y, w: tw, h: low }, free = low - typedH(x, tw), art = picture(x, { x: right ? T.x + tw + g + line : T.x + line, y: y + line, w: pw - 2 * line, h: low - 2 * line }, { rot: 0, rim: { role: 'ink', w: line }, tape: 0 });
  return { forms: [{ r: { x: T.x, y: y0, w: T.w, h: t }, role: 'ink', part: 'rule' }], arts: [...small(x, { x: typed.x, y: y + low - Math.min(free - g, tw), w: tw, h: Math.min(free - g, tw) }, under && free > W * 0.3), art], rooms: h ? [room({ x: T.x, y: T.y, w: T.w, h }, 'ground', 'bot')] : [], typed, tv: 'top' };
}

/** The page is torn in two: the title on the one part, the typed words on the other; a picture looks out from under the tear. */
function torn(x: X): Built {
  const { c, W, T, B, g } = x, foot = c.cand([false, false, true], false), role = c.cand(['ink', 'ink', 'accent'] as const, 'ink'), left = c.cand([true, false], true), deep = R0(W * 0.024), rim = R0(W * 0.011), seed = c.cand([1, 2, 3, 4, 5], 1), slope = c.cand([-1, 0, 1, 1], 0) * W * 0.03;
  const pw = T.w * 0.44, tw = T.w - pw - g, need = Math.max(typedH(x, tw), W * 0.34), edge = deep + rim + Math.abs(slope) + g * 0.7, off = foot ? B.y + B.h - (T.y + T.h) : T.y - B.y, h = ask(x, T.w, Math.max(W * 0.12, Math.min(T.h - need - 2 * edge, x.H * 0.65 - off - edge))), least = off + h + edge;
  const at = Math.max(x.H * 0.35, Math.min(x.H * 0.65, least)), y = foot ? B.y + B.h - at : B.y + at, r = rng(mix(c.spec.seeds.layout, 0x7e42 + seed)), low: Rect = foot ? { ...T, h: y - edge - T.y } : { ...T, y: y + edge, h: T.y + T.h - y - edge };
  if ((low.h < need * 0.9 || least > x.H * 0.66) && !c.fallback) return null;
  const pts = tornLine(r, B.x, y - slope, B.x + B.w, y + slope, deep, W * 0.011), rimPts = tornLine(r, B.x, y - slope + (foot ? -rim : rim), B.x + B.w, y + slope + (foot ? -rim : rim), deep * 0.9, W * 0.014);
  // the core of the paper shows as a pale edge along the tear
  const sheet = (q: number[]): Omit<PkForm, 'role' | 'part'> => { const far = foot ? B.y + B.h : B.y, ys = q.filter((_, i) => i % 2), box: Rect = { x: B.x, y: Math.min(far, ...ys), w: B.w, h: 0 }; box.h = Math.max(far, ...ys) - box.y; return { r: box, poly: [...q, B.x + B.w, far, B.x, far].map((v, i) => (i % 2 ? (v - box.y) / box.h : (v - box.x) / box.w)) }; };
  const R: Rect = foot ? { x: T.x, y: T.y + at, w: T.w, h: 0 } : T, title: Rect = foot ? { x: T.x, y: y + edge, w: T.w, h: T.y + T.h - y - edge } : { x: T.x, y: R.y, w: T.w, h: y - edge - R.y };
  // the picture runs on under the torn sheet
  const run = edge + W * 0.05, art = picture(x, { x: left ? T.x + tw + g : T.x, y: foot ? x.up : low.y - run, w: pw, h: foot ? low.y + low.h + run - x.up : x.low - low.y + run }, { rot: c.cand([-2, 2, 0], 0) * DEG, tape: 0 });
  return { forms: [{ ...sheet(rimPts), role: 'paper', part: 'form', over: true }, { ...sheet(pts), role, part: 'form', over: true }], arts: [art], rooms: h ? [room(title, role, 'mid')] : [], typed: { x: left ? T.x : T.x + pw + g, y: low.y, w: tw, h: low.h }, tv: foot ? 'top' : 'bot' };
}

/** Each row of the title on a torn strip of its own, the strips stepping down over a picture that fills the page. */
function strips(x: X): Built {
  const { c, W, T, B, g } = x, tw = T.w * (x.sq ? 0.7 : c.cand([0.66, 0.8], 0.66)), left = c.cand([true, true, false], true), th = typedH(x, tw), h = Math.max(W * 0.12, T.h - (th ? th + g * 1.4 : 0));
  return { forms: [], arts: [{ r: B, pool: WHOLE, own: 34, full: true, photo: true }], rooms: on(c).title ? [room({ x: T.x, y: T.y, w: T.w, h }, 'ground', 'mid', { strips: 'all' })] : [], typed: { x: left ? T.x : T.x + T.w - tw, y: T.y + T.h - th, w: tw, h: th }, tv: 'bot' };
}

/** The letters fill the page; everything else is one typed block in a corner. */
function blackmail(x: X): Built {
  const { c, W, T, B, g } = x, roll = c.cand([null, 'toner', 'accent', null] as const, null), base = on(c).title ? roll : null, left = c.cand([true, false], false), foot = c.cand([true, true, false], true), M = 24, tw = T.w * (x.sq ? 0.66 : 0.74), th = typedH(x, tw), y0 = c.story || x.logo === 'head' ? T.y : M, y1 = c.story || c.keep || x.logo === 'foot' ? T.y + T.h : T.y + T.h + (T.x - M), h = y1 - y0 - (th ? th + g : 0);
  if (h < W * 0.2 && !c.fallback) return null;
  const ty = foot ? y1 - th : y0;
  return { forms: base && !x.photo ? [{ r: B, role: base, part: 'form' }] : [], arts: x.photo || !base ? [{ r: B, pool: ['dots', 'lines', 'torn', 'hazard'], own: 40, full: true, photo: true }] : [], rooms: on(c).title ? [room({ x: M, y: foot ? y0 : y0 + th + g, w: x.pg.w - 2 * M, h }, base && !x.photo ? base : 'ground', 'mid', { minRows: x.sq ? 2 : 3 })] : [], typed: { x: left ? M : x.pg.w - M - tw, y: th ? ty : y0, w: tw, h: th }, tv: 'bot' };
}

/** Pieces of print over the page, a picture taped among them; the title across the largest clear part. */
function collage(x: X): Built {
  const { c, W, T, B, g } = x, head = c.cand([false, true, false], false), right = c.cand([true, false], true), th = typedH(x, T.w * 0.8), need = th + (th ? g * 1.2 : 0), h = ask(x, T.w, T.h - need - W * (x.sq ? 0.24 : 0.4)), free = T.h - need - h;
  if (free < W * 0.18 && !c.fallback) return null;
  const y = head ? T.y : T.y + free, pw = Math.min(T.w * 0.56, W * 0.6), over: Rect = head ? { x: B.x, y: T.y + h * 0.8, w: B.w, h: T.y + T.h - need - T.y - h * 0.8 } : { x: B.x, y: B.y, w: B.w, h: T.y + free + h * 0.2 - B.y };
  // the picture stands wholly beside the title, the pieces run on under it
  const pr: Rect = { x: right ? T.x + T.w - pw : T.x, y: head ? T.y + h + g : T.y, w: pw, h: Math.max(W * 0.16, free - g * 1.4) }, spot: Rect = { x: right ? B.x : B.x + B.w - W * 0.5, y: over.y + over.h * 0.2, w: W * 0.5, h: Math.min(W * 0.5, over.h * 0.7) };
  return { forms: [], arts: [{ r: over, pool: ['cutouts', 'dots', 'torn', 'hazard'], own: 72 }, { ...picture(x, x.photo ? pr : spot, { pool: ['spray', 'burst', 'arrow', 'scribble', 'disc', 'tape'], own: 26, ...(x.photo ? {} : { on: undefined, rim: undefined, tape: 0 }) }), second: true }], rooms: h ? [room({ x: T.x, y, w: T.w, h }, 'ground', 'mid', { strips: 'scrawl' })] : [], typed: { x: right ? T.x : T.x + T.w * 0.2, y: T.y + T.h - th, w: T.w * 0.8, h: th }, tv: 'bot' };
}

/** One band across the page, off level, the title out of it; a picture over it, the typed words under it. */
function banner(x: X): Built {
  const { c, W, T, B, g } = x, role = c.cand(['ink', 'accent', 'ink'] as const, 'ink'), deg = c.cand([-7, -5, 5, 7, -8, 4], -5), left = c.cand([true, false], true), wide = c.cand([1, 0.62, 0.8], 1), two = c.cand([true, false], false), rot = deg * DEG, rise = Math.abs(Math.tan(rot)) * T.w * 0.5, w = T.w * Math.cos(rot) * 0.98, th = typedH(x, T.w * 0.86), pad = W * 0.03;
  const above = W * (x.sq ? 0.26 : 0.4), h = ask(x, w, Math.max(W * 0.1, Math.min(T.h * 0.4, T.h - th - 2 * rise - above - 2 * pad - g))), bh = (h || W * 0.08) + 2 * pad, y1 = T.y + T.h - th - (th ? g : 0) - rise, cy = Math.max(T.y + bh / 2 + rise, Math.min(y1 - bh / 2 - (th ? 0 : W * 0.04), T.y + T.h * 0.62)), free = cy - bh / 2 - rise - T.y;
  if (free < W * 0.16 && !c.fallback) return null;
  const band: Rect = { x: x.pg.w / 2 - (B.w + B.h) / 2, y: cy - bh / 2, w: B.w + B.h, h: bh }, pw = T.w * wide, pr: Rect = { x: left ? T.x : T.x + T.w - pw, y: x.up, w: pw, h: Math.max(W * 0.12, cy - bh * 0.3 - x.up) };
  const typed: Rect = { x: left ? T.x : T.x + T.w * 0.14, y: cy + bh / 2 + rise + g * 0.6, w: T.w * 0.86, h: 0 }; typed.h = Math.max(W * 0.04, T.y + T.h - typed.y);
  // the picture runs on under the band; a small thing stands under the typed words where there is room
  const under = Math.min(W * 0.36, x.low - typed.y - th - g);
  return { forms: [{ r: band, rot, role, part: 'form', over: true }], arts: [...small(x, { x: left ? T.x + T.w - under : T.x, y: x.low - under, w: under, h: under }, two && under > W * 0.17), picture(x, pr, { rot: 0, tape: 0 })], rooms: h ? [room({ x: x.pg.w / 2 - w / 2, y: cy - h / 2, w, h }, role, 'mid', { rot })] : [], typed, tv: 'top' };
}

const PLANS: Record<string, (x: X) => Built> = { flyer, sleeve, page, torn, strips, blackmail, collage, banner };

export const punkLayout = {
  id: 'punk', layouts: PK_LAYOUTS, margin: PK_MARGIN,
  controls: ({ scene }): Control[] => [layoutPicker(PK_LAYOUTS), ...(PK_LEVEL.includes(scene.frame) ? [] : [withDrawn(paramChoice('layout.transform', 'Turn', ['none', 'tilt'], (v) => (v === 'tilt' ? 'Tilt' : 'None')), scene.transform)]), ...(scene.frame === 'blackmail' ? [] : [sizeControl(PK_SIZES)])],
  plan(c: PartCtx): Plan | null {
    const { W, H, spec } = c, name = pkLayoutOf(spec), ut = c.rf(), ua = c.rf(), photo = !!photoOf(spec.photo?.id);
    // the page is tilted only where it holds no logo and no further layer: both stand level in a room of their own
    const logos = logoHeights(spec, W, H * 0.16).map(Math.ceil), still = PK_LEVEL.includes(name) || logos.length > 0 || c.keep > 0 || c.fallback, asked = spec.params['layout.transform'];
    let turn: Transform = turnPick(['none', 'none', 'none', 'none', 'none', 'tilt'], ut, spec);
    if (asked === 'none' || asked === 'tilt') turn = asked;
    if (still) turn = 'none';
    const fr = frameFor(turn, (ua < 0.5 ? -1 : 1) * (4 + 3 * ((ua * 2) % 1)), W, H, c.story), pg = fr.page, M = PK_MARGIN, e = 4;
    const szv = spec.params['layout.size'], sz = c.cand(['normal', 'oversize', 'oversize'] as const, 'normal'), size: SizeClass = name === 'blackmail' ? 'oversize' : (PK_SIZES as readonly unknown[]).includes(szv) ? (szv as SizeClass) : sz;
    const slip = c.cand(['paper', 'paper', 'toner', 'accent'] as const, 'paper');
    const T0: Rect = turn === 'none' ? { x: M, y: c.top, w: W - 2 * M, h: c.bot - c.top } : { x: M * 0.7, y: M * 0.7, w: pg.w - 1.4 * M, h: pg.h - 1.4 * M }, head = logos.length > 0 && headLogo(spec), rolls: unknown[] = [];
    let b: Built = null, at: Rect | undefined, xx: X | null = null;
    // a logo is set smaller before the page is given up; each try reads the same rolls
    for (const lh of logos.length ? logos : [0]) {
      let i = 0;
      const again: PartCtx = { ...c, cand: <V,>(l: readonly V[], safe?: V): V => { if (i === rolls.length) rolls.push(c.cand(l, safe)); return rolls[i++] as V; } }, gap = lh ? lh + R0(W * 0.022) : 0, T: Rect = { ...T0, y: T0.y + (head ? gap : 0), h: T0.h - gap };
      at = lh ? { x: T0.x, y: head ? T0.y : T0.y + T0.h - lh, w: T0.w, h: lh } : undefined;
      xx = { c: again, W, H, name, pg, B: { x: fr.canvas.x - e, y: fr.canvas.y - e, w: fr.canvas.w + 2 * e, h: fr.canvas.h + 2 * e }, T, g: R0(W * 0.032), cap: W * (name === 'blackmail' ? 0.6 : size === 'oversize' ? 0.4 : 0.24) * c.cap, ease: size === 'oversize' ? 1 : 0.92, photo, sq: T.h < T.w * 1.2, up: c.story && !(lh && head) ? W * 0.12 : T.y, ...(lh ? { logo: head ? 'head' as const : 'foot' as const } : {}), low: c.story && !c.keep && !(lh && !head) ? H - W * 0.12 : T.y + T.h };
      b = PLANS[name](xx);
      if (b) break;
    }
    if (!b || !xx) return null;
    const p = basePlan(name, pg, M);
    p.size = size; p.transform = turn; p.xf = fr.xf; p.gutter = R0(W * 0.018);
    const main = b.arts.find((a) => !a.second), first = b.rooms[0];
    p.boxes = { text: { x: T0.x, y: T0.y, w: T0.w, h: T0.h }, ...(main ? { graphic: main.r } : {}), ...(first ? { title: first.r } : {}) };
    p.pk = { ...b, cap: xx.cap, slip, ...(c.keep ? { extra: { x: T0.x, y: c.bot + R0(W * 0.02), w: T0.w, h: c.keep - R0(W * 0.02) } } : {}), ...(at ? { logo: at } : {}) };
    const inert = [...(main ? [] : ['pick.motif']), ...(still && !PK_LEVEL.includes(name) ? ['layout.transform'] : [])];
    if (inert.length) p.inert = inert;
    return p;
  },
} satisfies import('../types').LayoutPart;
