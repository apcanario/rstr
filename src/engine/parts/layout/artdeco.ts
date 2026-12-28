/**
 * Art Deco layouts (spec 8.16, R36), all in the centred family: every piece stands on the axis of the page or is one of a
 * mirrored pair, nothing is turned. A page is a frame, one large form and the words in a room of clear ground beside it; only
 * `chevrons` sets them over the form, on a plate that hides it.
 *
 * Every plan reads the words and never a face (`adInk`), so the type seed moves no frame and no graphic (9.3).
 */
import { basePlan, type PartCtx, type Plan, type SizeClass } from '../types';
import type { Rect } from '../../geom';
import { layoutPicker, paramChoice, sizeControl, withDrawn, type Control } from '../../controls';
import { headLogo, logoHeights } from '../../logo';
import { photoOf } from '../../photo';
import { onAxis, setCentred } from '../shared/centred';
import { AD_FRAMES, AD_LAYOUTS, AD_MARGIN, AD_SIZES, ART_IN, TEXT_IN, adInk, frameOf, type AdArt, type AdBar, type AdFrame, type AdPlan } from '../shared/artdeco';
import { estW } from '../shared/constructivist';

const r2 = (v: number) => Math.round(v), even = (v: number) => 2 * Math.round(v / 2);
export const FRAME_NAMES: Record<string, string> = { none: 'None', line: 'One line', double: 'Two lines', stepped: 'Stepped' };

interface Ctx {
  c: PartCtx; W: number; H: number; cx: number; frame: AdFrame; photo: boolean;
  /** Where art may stand: inside the frame, or the whole page. */
  A: Rect;
  /** Where words may stand. */
  T: Rect;
  cap: number; ease: number;
  /** What the least sizes of the art are taken times where the page holds a logo too and has no room for all (1: as they are). */
  k: number;
  /** A square page with a photo and a logo: it is full, so no ornament stands on it and the gaps are the least. */
  full: boolean;
}
type Built = Pick<AdPlan, 'arts' | 'zone' | 'order'> & Partial<AdPlan> | null;

const words = (c: PartCtx) => ({ title: c.tx.title.on && !!c.tx.title.v.trim(), sub: c.tx.subtitle.on && !!c.tx.subtitle.v.trim(), info: c.tx.info.on ? c.tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim()) : [], cap: c.tx.caption.on && !!c.tx.caption.v.trim() });
/** The depth of tracked capitals of a text face in a width, guessed. */
const linesH = (s: string, px: number, w: number, track: number, lh: number) => s.split('\n').reduce((n, q) => n + Math.max(1, Math.ceil((estW(q.toUpperCase()) * 1.3 + track * [...q].length) * px * 1.08 / Math.max(1, w))), 0) * px * lh;
/** What the words beside the title want of a width: the subtitle, the pairs, the caption and the gaps between them. */
function restH(x: Ctx, w: number, not: { sub?: boolean; cap?: boolean } = {}): number {
  const { c, W } = x, on = words(c), gap = W * (x.full ? 0.03 : 0.034);
  let h = 0;
  if (on.sub && !not.sub) h += linesH(c.tx.subtitle.v, W * (x.full ? 0.028 : 0.036), w, x.full ? 0.12 : 0.2, 1.3) + gap;
  if (on.info.length) h += on.info.reduce((n, p) => n + W * ((estW(p.k) * 1.3 + estW(p.v) * 1.3 + 0.12 * [...p.k, ...p.v].length) * W * 0.029 + W * 0.08 > w ? 0.095 : 0.053), 0) + gap;
  if (on.cap && !not.cap) h += linesH(c.tx.caption.v, W * 0.023, w, 0.16, 1.35) + gap;
  // an ornament stands under the title
  return h + (on.title && !x.full && (on.sub || on.info.length) ? W * 0.05 : 0) + c.keep;
}
/** How deep the room of the words is, of at most `most`: what the title wants at its size class, and the rest. Null: no room for them. */
function zoneH(x: Ctx, w: number, most: number, not: { sub?: boolean; cap?: boolean } = {}, min = 0): number | null {
  const rest = restH(x, w, not), on = words(x.c);
  if (!on.title) return Math.min(most, Math.max(min, rest));
  const b = setCentred(x.c.tx.title.v, w * x.ease, most - rest, adInk, { track: 0.1, shape: 'centred', cap: x.cap, min: [...x.c.tx.title.v].length > 26 ? 34 : x.k < 1 ? 48 : 64 });
  if (!b) return x.c.fallback ? most : null;
  return Math.min(most, Math.max(min, rest + b.h * 1.12 + x.W * 0.03));
}

const HALF = { rays: { fan: 1, cx: 0.5, cy: 1 }, arcs: { cx: 0.5, cy: 1, length: 1 }, rings: { cx: 0.5, cy: 1 }, scallop: { hang: 0 }, gradgrid: { fx: 0.5, fy: 1 }, quarter: { rule: 1 } };
const ROUND = { rays: { fan: 0, cx: 0.5, cy: 0.5 }, arcs: { cx: 0.5, cy: 0.5, length: 1 }, rings: { cx: 0.5, cy: 0.5 }, gradgrid: { fx: 0.5, fy: 0.5 }, quarter: { rule: 1 } };
/** The sun: half a disc that stands on the line `y`. */
const dome = (cx: number, y: number, r: number, role: AdBar['role']): AdBar => ({ r: { x: cx - r, y: y - r, w: 2 * r, h: r }, role, poly: [Array.from({ length: 65 }, (_, i) => { const a = Math.PI * (1 - i / 64); return [0.5 + Math.cos(a) / 2, 1 - Math.sin(a)]; }).flat()], part: 'form', over: true });
const ring = (cx: number, cy: number, r: number, role: AdBar['role']): AdBar => ({ r: { x: cx - r, y: cy - r, w: 2 * r, h: 2 * r }, role, poly: [Array.from({ length: 96 }, (_, i) => { const a = (Math.PI * 2 * i) / 96; return [0.5 + Math.cos(a) / 2, 0.5 + Math.sin(a) / 2]; }).flat()], part: 'form' });

/** A sunburst fills the page over a horizon, a sun on its middle; the words under it. */
function sunrisePlan(x: Ctx): Built {
  const { c, W, A, T, cx } = x, at = c.cand([0.55, 0.6, 0.65, 0.7], 0.55), sun = c.cand([0.15, 0.2, 0, 0.17], 0.15), role = c.cand(['accent', 'ink', 'accent'] as const, 'accent'), low = A.y + A.h * 0.36 * x.k;
  const h = zoneH(x, T.w, T.y + T.h - low - W * 0.05);
  if (h === null) return null;
  const y = even(Math.max(low, Math.min(x.H * at, T.y + T.h - h - W * 0.045))), bar = r2(W * 0.013), arts: AdArt[] = [{ r: { x: A.x, y: A.y, w: A.w, h: y - A.y }, pool: ['rays', 'arcs', 'rings', 'rays'], own: 78, hold: HALF }], bars: AdBar[] = [{ r: { x: A.x, y, w: A.w, h: bar }, role: 'ink', part: 'rule' }];
  if (x.photo) { const d = even(Math.min(W * 0.56, (y - A.y) * 1.12)); arts.push({ r: onAxis(cx, y - d * 0.8, d, d * 0.8), pool: [], own: 0, cut: 'arch', photo: true }); }
  else if (sun) { const r = even(Math.min(W * sun, (y - A.y) * 0.62)); bars.push(dome(cx, y, r + r2(W * 0.017), 'ground'), dome(cx, y, r, role)); }
  const z = y + bar + r2(W * 0.035);
  return { arts, bars, zone: { ...T, y: z, h: T.y + T.h - z }, order: ['title', 'subtitle', 'info'] };
}

/** Type first: the words in their frame, one small graphic on the axis over them, or none. */
function marqueePlan(x: Ctx): Built {
  const { c, W, T, cx } = x, k = c.cand([0, 0.2, 0.26, 0.32], 0), cut = c.cand(['disc', 'octagon', 'arch'] as const, 'disc'), first = c.cand([true, false], true), on = c.cand(['ground', 'accent', 'ink'] as const, 'ground');
  let d = even(W * (x.photo ? (x.H < W * 1.2 ? 0.29 : 0.42) * x.k : k));
  const h = zoneH(x, T.w, T.h - (d ? d + W * 0.04 : 0), {}, 0);
  // the last resort has the words alone
  if (h === null || (c.fallback && x.photo)) { if (!c.fallback && (x.photo || !d)) return null; d = 0; }
  const arts: AdArt[] = d ? [{ r: onAxis(cx, T.y, d, d), pool: ['rays', 'scallop', 'tri', 'squares', 'rings', 'disc'], own: 22, cut, on, photo: true, hold: cut === 'arch' ? HALF : ROUND }] : [], y = T.y + (d ? d + r2(W * 0.04) : 0);
  return { arts, zone: { ...T, y, h: T.y + T.h - y }, order: first ? ['title', 'subtitle', 'info'] : ['subtitle', 'title', 'info'] };
}

/** A stepped tower rises from the foot, or hangs from the head; the words beside its top. */
function towerPlan(x: Ctx): Built {
  const { c, W, A, T, cx } = x, hang = c.cand([false, false, true], false), wide = c.cand([0.72, 0.86, 1], 0.86), keep = c.cand([0.5, 0.42, 0.36], 0.36), g = r2(W * 0.045);
  const h = zoneH(x, T.w, T.h - A.h * keep * x.k);
  if (h === null) return null;
  const y = hang ? A.y : r2(T.y + h + g), th = hang ? r2(T.y + T.h - h - g - A.y) : A.y + A.h - y, r = onAxis(cx, y, even(Math.min(A.w * wide, th * 1.7)), th);
  const arts: AdArt[] = [{ r, pool: ['ziggurat', 'steps', 'ziggurat', 'zigzag'], own: 82, hold: { ziggurat: { hang: hang ? 1 : 0 }, steps: { side: hang ? 2 : 0 } } }];
  if (x.photo) { const w = even(Math.max(W * 0.34, Math.min(W * 0.4, r.w * 0.5))), ph = r2(Math.min(th * 0.8, w * 1.35)); arts.push({ r: onAxis(cx, hang ? A.y : r.y + r.h - ph, w, ph), pool: [], own: 0, cut: hang ? undefined : 'arch', photo: true }); }
  const z = hang ? r.y + r.h + g : T.y;
  return { arts, zone: { ...T, y: z, h: hang ? T.y + T.h - z : r2(h) }, order: ['title', 'subtitle', 'info'] };
}

/** A disc or an octagon in the upper half, in a ring; the title beneath, a pair of fans in the lower corners. */
function medallionPlan(x: Ctx): Built {
  const { c, W, A, T, cx } = x, k = c.cand([0.66, 0.58, 0.5], 0.5), cut = c.cand(['disc', 'octagon', 'disc'] as const, 'disc'), fans = c.cand([true, false], false) && !c.story && !c.keep && !x.full, on = c.cand(['accent', 'ground', 'ink'] as const, 'ground'), inCap = words(c).cap && fans && [...c.tx.caption.v].length < 34 && !c.tx.caption.v.includes('\n'), s = r2(W * 0.17), least = W * (x.H < W * 1.2 ? 0.29 : 0.36) * x.k;
  const h = zoneH(x, T.w, T.h - least - W * 0.03 - (fans ? s * 0.8 : 0), { cap: inCap });
  if (h === null) return null;
  const foot = fans ? A.y + A.h - s - r2(W * 0.012) : T.y + T.h, d = even(Math.min(W * k, foot - T.y - h - W * 0.03));
  if (d < least * 0.98) return c.fallback ? { arts: [], zone: T, order: ['title', 'subtitle', 'info'] } : null;
  const R = onAxis(cx, T.y, d, d), rim = r2(W * 0.013), z = R.y + d + r2(W * 0.035);
  // (a photo keeps closer to the rim)
  const inset = x.photo ? rim * 1.2 : rim * 2, arts: AdArt[] = [{ r: { x: R.x + inset, y: R.y + inset, w: d - inset * 2, h: d - inset * 2 }, pool: ['rays', 'scallop', 'rings', 'squares', 'gradgrid', 'zigzag', 'tri', 'arcs', 'lines', 'bars', 'disc'], own: 14, cut, on, photo: true, cutAt: { y: R.y + d / 2, d: d * 0.36 }, hold: ROUND }];
  if (fans) arts.push({ r: { x: A.x, y: A.y + A.h - s, w: s, h: s }, pool: ['rays', 'arcs'], own: 65, pair: true, cut: 'fanfoot', second: true, hold: { rays: { fan: 2, cx: 0, cy: 1 }, arcs: { cx: 0, cy: 1, length: 1 } } });
  const oct = cut === 'octagon' ? [[0.2929, 0, 0.7071, 0, 1, 0.2929, 1, 0.7071, 0.7071, 1, 0.2929, 1, 0, 0.7071, 0, 0.2929]] : undefined, rim1 = ring(cx, R.y + d / 2, d / 2, 'ink'), rim2 = ring(cx, R.y + d / 2, d / 2 - rim * 0.6, 'ground');
  return { arts, bars: [rim1, rim2].map((b) => (oct ? { ...b, poly: oct } : b)), zone: { ...T, y: z, h: foot - z }, order: ['title', 'subtitle', 'info'], ...(inCap ? { cap: { x: A.x + s + W * 0.03, y: A.y + A.h - s * 0.6, w: A.w - 2 * s - W * 0.06, h: s * 0.6 - (x.frame === 'none' ? AD_MARGIN : W * 0.02) } } : {}) };
}

/** A panel with a round or a stepped head; a pair of stepped bars at its sides; the words beneath. */
function archPlan(x: Ctx): Built {
  const { c, W, A, T, cx } = x, k = c.cand([0.52, 0.6, 0.46], 0.46), cut = c.cand(['arch', 'stepped', 'arch'] as const, 'arch'), on = c.cand(['accent', 'ink'] as const, 'accent'), side = c.cand([true, true, false], true), least = W * (x.H < W * 1.2 ? 0.27 : 0.34) * x.k;
  const h = zoneH(x, T.w, T.h - least - W * 0.05);
  if (h === null) return null;
  const base = even(T.y + T.h - h - r2(W * 0.045)), top = x.frame === 'none' ? T.y : A.y + r2(W * 0.012), ph = base - top, w = even(Math.min(W * k, ph * 0.95)), bar = r2(W * 0.013), g = r2(W * 0.022);
  const arts: AdArt[] = [{ r: onAxis(cx, top, w, ph), pool: ['rays', 'scallop', 'lines', 'zigzag', 'bars', 'ziggurat', 'tri', 'gradgrid', 'arcs', 'steps', 'squares', 'disc'], own: 16, cut, on, photo: true, cutAt: { y: base - w * 0.42, d: w * 0.46 }, hold: HALF }];
  const sw = r2((cx - w / 2 - g) - A.x);
  if (side && sw > W * 0.08) { const sh = r2(ph * 0.62); arts.push({ r: { x: A.x, y: base - sh, w: sw, h: sh }, pool: ['steps', 'lines', 'bars'], own: 62, pair: true, second: true, hold: { steps: { side: 0, form: 0, gap: 0.18, top: 1, period: 24, series: 0 }, lines: { vertical: 0, prog: 0 }, bars: { angle: 0 } } }); }
  const z = base + bar + r2(W * 0.035);
  return { arts, bars: [{ r: { x: A.x, y: base, w: A.w, h: bar }, role: 'ink', part: 'rule' }], zone: { ...T, y: z, h: T.y + T.h - z }, order: ['title', 'subtitle', 'info'] };
}

/** Chevrons from head to foot; the words on a framed plate over them. */
function chevronsPlan(x: Ctx): Built {
  const { c, W, A, T, cx } = x, at = c.cand([0.5, 0.62, 0.38], 0.5), narrow = c.cand([0.86, 1, 0.78], 1), pad = r2(W * 0.05);
  const w = even(Math.min(T.w, x.A.w * 0.82) * narrow), h = zoneH(x, w - 2 * pad, Math.min(T.h, x.H * 0.62) - 2 * pad);
  if (h === null) return null;
  const ph = r2(h + 2 * pad), free = T.h - ph, plate = onAxis(cx, r2(T.y + free * at), w, ph);
  return { arts: [{ r: A, pool: ['tri', 'zigzag', 'tri'], own: 80, photo: true, hold: { tri: { form: 2, full: 1 }, ...ROUND } }], plate, zone: { x: plate.x + pad, y: plate.y + pad, w: w - 2 * pad, h: ph - 2 * pad }, order: ['title', 'subtitle', 'info'] };
}

/** A field of scallops in the lower half, the words over it, a pair of quarter fans in the upper corners. */
function fanPlan(x: Ctx): Built {
  const { c, W, A, T, cx } = x, sq = x.H < W * 1.2, keep = Math.max(c.cand([0.46, 0.4, 0.34], 0.34) * (sq ? 0.68 : 1), x.photo && sq ? 0.3 * x.k : 0), s = r2(W * c.cand([0.22, 0.26], 0.22) * (x.full ? 0.5 : sq ? 0.72 : 1) * x.k), g = r2(W * (sq ? 0.026 : 0.04)), sub = words(c).sub && !c.tx.subtitle.v.includes('\n') && !c.story && [...c.tx.subtitle.v].length < 60;
  const y0 = Math.max(T.y, A.y + s + g), h = zoneH(x, T.w, T.y + T.h - y0 - A.h * (c.story ? (x.photo ? 0.27 : 0.2) : keep), { sub });
  if (h === null) return null;
  const y = r2(y0 + h + g), arts: AdArt[] = [{ r: { x: A.x, y, w: A.w, h: A.y + A.h - y }, pool: ['scallop', 'quarter', 'arcs', 'scallop'], own: 82, hold: { ...HALF } }];
  if (x.photo) { const w = even(Math.min(W * 0.5, (A.y + A.h - y) * 1.1)), ph = Math.min(A.y + A.h - y, r2(w * 1.1)); arts.push({ r: onAxis(cx, A.y + A.h - ph, w, ph), pool: [], own: 0, cut: 'arch', photo: true }); }
  arts.push({ r: { x: A.x, y: A.y, w: s, h: s }, pool: ['rays', 'arcs'], own: 70, pair: true, cut: 'fanhead', second: true, hold: { rays: { fan: 2, cx: 0, cy: 0 }, arcs: { cx: 0, cy: 0, length: 1 } } });
  return { arts, zone: { ...T, y: y0, h: r2(h) }, order: ['title', 'subtitle', 'info'], ...(sub ? { sub: { x: A.x + s + W * 0.03, y: T.y, w: A.w - 2 * s - W * 0.06, h: y0 - g - T.y } } : {}) };
}

/** Two stepped columns the height of the page, the words in one stack between them. */
function pylonsPlan(x: Ctx): Built {
  const { c, W, A, T, cx } = x, k = c.cand([0.15, 0.18, 0.13], 0.13), g = r2(W * 0.045), w = r2(W * (x.photo && x.H < W * 1.2 ? 0.1 : k)), zone: Rect = { x: A.x + w + g, y: T.y, w: A.w - 2 * (w + g), h: T.h };
  const d = x.photo ? even(Math.min(zone.w * 0.9, W * (x.H < W * 1.2 ? 0.28 : 0.5) * x.k)) : 0, h = zoneH(x, zone.w, T.h - (d ? d * 1.05 + g : 0));
  if (h === null) return null;
  const arts: AdArt[] = [{ r: { x: A.x, y: A.y, w, h: A.h }, pool: ['ziggurat', 'steps', 'zigzag', 'lines', 'bars'], own: 45, pair: true, hold: { ziggurat: { top: 0.3 }, steps: { side: 1 }, bars: { angle: 0, whole: 1 }, lines: { vertical: 1, count: 4, prog: 0 } } }];
  if (d) arts.push({ r: onAxis(cx, T.y, d, r2(d * 1.05)), pool: [], own: 0, cut: 'arch', photo: true });
  const z = d ? T.y + r2(d * 1.05) + g : T.y;
  return { arts, zone: { ...zone, y: z, h: T.y + T.h - z }, order: c.cand([true, false], true) ? ['title', 'subtitle', 'info'] : ['subtitle', 'title', 'info'] };
}

const PLANS: Record<string, (x: Ctx) => Built> = { sunrise: sunrisePlan, marquee: marqueePlan, tower: towerPlan, medallion: medallionPlan, arch: archPlan, chevrons: chevronsPlan, fan: fanPlan, pylons: pylonsPlan };

export const artdecoLayout = {
  id: 'artdeco', layouts: AD_LAYOUTS, margin: AD_MARGIN,
  controls: ({ scene }): Control[] => [layoutPicker(AD_LAYOUTS), withDrawn(paramChoice('layout.frame', 'Frame', AD_FRAMES, (v) => FRAME_NAMES[String(v)]), scene.slant), sizeControl(AD_SIZES)],
  plan(c: PartCtx): Plan | null {
    const { W, H, spec } = c, M = AD_MARGIN, cx = W / 2;
    const roll = c.cand(AD_LAYOUTS, 'marquee'), name = spec.pick.layout && AD_LAYOUTS.includes(spec.pick.layout) ? spec.pick.layout : roll;
    const rolled = c.cand(['none', 'line', 'double', 'stepped', 'stepped', 'double'] as const, 'line');
    // `marquee` is a frame with words in it: it is never drawn without one, but where Advanced says so
    const frame = frameOf(spec, name === 'marquee' && rolled === 'none' ? 'double' : rolled);
    const szv = spec.params['layout.size'], sz = c.cand(['normal', 'oversize', 'oversize'] as const, 'normal'), size: SizeClass = (AD_SIZES as readonly unknown[]).includes(szv) ? (szv as SizeClass) : sz;
    const gem = c.cand(['gem', 'chevrons', 'rule', 'gem'] as const, 'gem'), loud = c.cand([true, false], false), band = c.cand([null, null, 'ink', 'accent'] as const, null);
    const a = frame === 'none' ? 0 : M + ART_IN[frame], t = M + TEXT_IN[frame], A: Rect = { x: a, y: a, w: W - 2 * a, h: H - 2 * a };
    // the words stand inside the frame, and in 9:16 inside the zone for text too
    const head = Math.max(t, c.top0 ?? c.top), end = Math.min(H - t, c.bot0 ?? c.bot), T: Rect = { x: t, y: head, w: W - 2 * t, h: end - head };
    // the logo has a room of its own on the axis, at the head or the foot of the words; where the page then has no room for its
    // words or its photo, the logo is set smaller and then the photo too, before the page is given up. Each try reads the same rolls
    const rolls: unknown[] = [], T0 = T, top = headLogo(spec), logos = logoHeights(spec, W, T0.h * 0.24).map(Math.ceil), tries = logos.length ? [1, 0.93, 0.86, 0.8, 0.74, 0.68, 0.62].flatMap((k) => logos.map((lh) => ({ lh, k }))) : (photoOf(spec.photo?.id) ? [1, 0.92] : [1]).map((k) => ({ lh: 0, k }));
    // a page that holds a photo and a logo too sets its title smaller, so that the photo is seen
    const photo = !!photoOf(spec.photo?.id), full = photo && logos.length > 0 && H < W * 1.2, both = full ? W * 0.11 : photo && logos.length ? W * 0.2 : Infinity;
    let b: Built = null, room: Rect | undefined;
    for (const { lh, k } of tries) {
      let at = 0;
      const again: PartCtx = { ...c, cand: <V,>(l: readonly V[], safe?: V): V => { if (at === rolls.length) rolls.push(c.cand(l, safe)); return rolls[at++] as V; } }, gap = lh ? lh + r2(W * 0.03) : 0, T: Rect = { ...T0, y: T0.y + (top ? gap : 0), h: T0.h - gap };
      room = lh ? { x: T0.x, y: top ? T0.y : end - lh, w: T0.w, h: lh } : undefined;
      const x: Ctx = { c: again, W, H, cx, frame, photo, A: { ...A }, T, cap: Math.min(W * (size === 'oversize' ? 0.4 : 0.15) * c.cap, both), ease: size === 'oversize' ? 1 : 0.84, k, full };
      // where the logo stands on the side of the art, the art gives way to it
      if (room) { const y0 = top ? T.y : A.y, y1 = top ? A.y + A.h : T.y + T.h; if (name !== 'pylons') x.A = { ...A, y: y0, h: y1 - y0 }; }
      b = PLANS[name](x);
      if (b && b.zone.h >= (c.tx.title.on && !c.fallback ? 20 : 0)) break;
      b = null;
    }
    if (!b) return null;
    const p = basePlan(name, { x: 0, y: 0, w: W, h: H }, M);
    p.size = size; p.gutter = r2(W * 0.018); p.module = (W - 2 * M) / 6;
    const zone = c.keep ? { ...b.zone, h: b.zone.h - c.keep } : b.zone, extra: Rect | undefined = c.keep ? { x: b.zone.x, y: b.zone.y + b.zone.h - c.keep + r2(W * 0.02), w: b.zone.w, h: c.keep - r2(W * 0.02) } : undefined, main = b.arts.find((q) => q.pool.length && !q.second);
    p.boxes = { text: { x: M, y: c.top, w: W - 2 * M, h: c.bot - c.top }, ...(main ? { graphic: main.r } : {}), title: zone };
    const { bars, ...rest } = b, on = words(c);
    p.ad = {
      cx, frame, ...rest, bars: bars ?? [], zone, gem: full ? 'none' : gem, loud, ...(full ? { full: true as const } : {}), ...(extra ? { extra } : {}), ...(room ? { logo: room } : {}),
      ...(band && on.title && ['sunrise', 'tower', 'medallion', 'arch', 'fan'].includes(name) ? { band: { x: A.x, w: A.w, role: band } } : {}),
    };
    // a pair has nothing cut into it
    const inert = [...(main && !main.pair ? [] : ['graphics.cut', 'graphics.second']), ...(main ? [] : ['pick.motif'])];
    if (inert.length) p.inert = inert;
    return p;
  },
} satisfies import('../types').LayoutPart;
