/**
 * Vaporwave's second layout (spec 8.4, "The second draw"): eight scenes, each with a floor, a middle and a sky, a hero that
 * leaves its frame, and the title over its foot or its head.
 *
 *   leap    it jumps over the sun; the title on the floor        screen  it breaks out of an old window that holds the title
 *   idol    it stands huge between columns; the title across it  shore   it rises from the water between palms; the title in the sky
 *   desk    the computer on the grid; the title above it         warp    things fall down a tunnel round the title
 *   drive   the car goes for the city; the title above           void    floor and ceiling of light, a figure in neon, the title below
 *
 * Every box comes from the layout stream (read in a fixed order) and from which text is on, never from a face (9.3).
 */
import type { Rect } from '../../geom';
import { basePlan, SIZE_CLASSES, type PartCtx, type Plan, type SizeClass } from '../types';
import { VP_LAYOUTS, VP_ROLL, type VpLayout, type VpPlan } from '../shared/vapor-lists';

/** The layouts with a sky over a floor that meet in a line. */
export const VP_OPEN: readonly string[] = ['leap', 'idol', 'desk', 'drive', 'shore', 'void'];
/** Which layout a picked graphic needs. */
const NEEDS: Record<string, VpLayout> = {
  computer: 'desk', car: 'drive', bust: 'idol', dolphin: 'leap', palm: 'shore', column: 'idol', solid: 'warp', tunnel: 'warp', city: 'drive', trails: 'drive', water: 'shore', neon: 'void', cascade: 'screen', windows: 'screen',
  mountains: 'desk', deck: 'desk', horizon: 'desk', sun: 'leap', checker: 'screen', gradbars: 'screen', rings: 'screen', dots: 'screen', waves: 'screen', sphere: 'screen', grid: 'screen', blinds: 'screen', scraps: 'screen', stars: 'screen',
};
export const vpLayoutFor = (graphic: string): VpLayout => NEEDS[graphic] ?? 'leap';

const sq = (cx: number, cy: number, s: number): Rect => ({ x: cx - s / 2, y: cy - s / 2, w: s, h: s });

export function planNow(c: PartCtx): Plan {
  const { W, H, spec, story, tx } = c, M = 72, prm = spec.params;
  const ul = c.rf(), us = c.rf(), uh = c.rf(), ux = c.rf(), uk = c.rf(), ue = c.rf(), ud = c.rf(), side = c.rf() < 0.5 ? -1 : 1;
  const picked = (VP_LAYOUTS as readonly string[]).includes(spec.pick.layout ?? '');
  const name: VpLayout = picked ? (spec.pick.layout as VpLayout) : spec.pick.motif ? vpLayoutFor(spec.pick.motif) : VP_ROLL[Math.floor(ul * VP_ROLL.length)];
  let size: SizeClass = (['small', 'normal', 'normal', 'oversize', 'oversize', 'oversize'] as SizeClass[])[Math.floor(us * 6)];
  if (SIZE_CLASSES.includes(prm['layout.size'] as SizeClass)) size = prm['layout.size'] as SizeClass;
  const plan = basePlan(name, { x: 0, y: 0, w: W, h: H }, M), up = c.top, gap = Math.round(W * 0.025);
  plan.size = size; plan.gutter = gap;
  plan.side = side > 0 ? 'right' : 'left';
  const cOn = tx.caption.on && !!tx.caption.v.trim();
  const pairs = tx.info.on ? tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim()).length : 0;
  const fs = Math.round(W * 0.021), winH = pairs ? Math.ceil(fs * (2.8 + 1.7 * pairs)) + 2 : 0, winW = Math.round(W * 0.42);
  const wordy = tx.title.on && tx.title.v.trim().split(/\s+/).length > 5 ? 1.2 : 1;
  // the caption's strip: across the whole page at the foot of the text area
  const capH = cOn ? Math.round(W * 0.046) : 0, dn = c.bot - (cOn && !story ? -Math.round(M * 0.45) : 0);
  const strip: Rect | undefined = cOn ? { x: 0, y: dn - capH, w: W, h: capH } : undefined;
  const E = cOn ? dn - capH - gap : c.bot, h = E - up;
  plan.boxes = { text: { x: M, y: up, w: W - 2 * M, h: c.bot - up } };
  const B = plan.boxes, pos: NonNullable<Plan['pos']> = (plan.pos = {});
  if (strip) B.caption = { x: M, y: strip.y, w: W - 2 * M, h: strip.h };
  const X = M * 0.6, TW = W - 2 * X;
  const vp: VpPlan = { hz: 0, hero: sq(W / 2, H / 2, W), side, props: [], clear: 0, ...(strip ? { strip } : {}) };
  /** The title's box: `k` of the text height, at the head or the foot. */
  const big = spec.format === '1:1' ? 1.14 : 1;
  const foot = (k: number) => { const t = Math.min(h * 0.62, Math.max(W * 0.3, h * k * big * wordy)); B.title = { x: X, y: E - t, w: TW, h: t }; pos.title = 'bottom'; };
  const head = (k: number) => { const t = Math.min(h * 0.62, Math.max(W * 0.3, h * k * big * wordy)); B.title = { x: X, y: up, w: TW, h: t }; pos.title = 'top'; vp.clear = up + t; };
  const info = (y: number, right: boolean) => { if (pairs) { B.info = { x: right ? W - M - winW : M, y, w: winW, h: winH }; plan.side = right ? 'right' : 'left'; } };
  const floorAt = (a: number, b: number) => {
    const ph = prm['layout.horizon'], u = typeof ph === 'number' && Number.isFinite(ph) ? Math.max(0, Math.min(1, (ph - 0.56) / 0.08)) : uh;
    return Math.round(H * (a + (b - a) * u));
  };
  // a thing at the side is seen for three quarters at the least
  const prop = (at: number, y: number, s0: number, floor = false, of?: readonly string[], s = floor && vp.clear ? Math.min(s0, (y - vp.clear) * 1.04) : s0, cx = Math.max(s * 0.25, Math.min(W - s * 0.25, at))) => vp.props.push({ ...(of ? { of } : {}), r: floor ? { x: cx - s / 2, y: y - s, w: s, h: s } : sq(cx, y, s), floor });

  // a palm as high as the page at one edge, its foot behind the title, its crown over what flies below
  const tall = (to: number, top: number) => { const y = top + W * 0.24, s = Math.min(W * 1.4, (y - up * (story ? 0.7 : 0.1)) / 0.86); vp.props.push({ of: ['palm'], floor: true, r: { x: W * (0.5 + to * 0.43) - s / 2, y: y - s, w: s, h: s } }); };
  if (name === 'leap') {
    foot(0.36);
    const top = B.title!.y;
    vp.hz = Math.min(floorAt(0.54, 0.6), Math.round(top));
    const y0 = up + winH * 0.6, mid = y0 + (top - y0) * 0.5, s = Math.min(W * 1.28, (top - y0) * 1.75) * (0.92 + uk * 0.16);
    vp.hero = sq(W * 0.5 + side * W * 0.03, mid + s * 0.02, s);
    info(up, side < 0);
    plan.focus = { x: W * (0.5 - side * 0.12 * ux), y: vp.hz - W * 0.16, r: W * (0.27 + 0.09 * ud) };
    prop(W * (0.5 - side * 0.4), vp.hz + H * 0.07, W * 0.6, true, ['palm']); prop(W * (0.5 + side * 0.4), vp.hz + H * 0.05, W * 0.52, true, ['computer', 'column']);
    vp.picture = { x: side > 0 ? W * 0.62 : W * 0.05, y: vp.hz - W * 0.27, w: W * 0.3, h: W * 0.24 };
  } else if (name === 'idol') {
    foot(0.33);
    vp.hz = Math.min(floorAt(0.6, 0.68), Math.round(B.title!.y));
    const y0 = up - W * 0.03 + winH * 0.6, s = Math.min(W * 1.25, (E - y0) * 0.98) * (0.94 + uk * 0.08);
    vp.hero = { x: W * (0.5 + (pairs ? side * (spec.format === '1:1' ? 0.15 : 0.1) : (ux - 0.5) * 0.12)) - s / 2, y: y0, w: s, h: s };
    info(up, side < 0);
    plan.focus = { x: W / 2, y: y0 + s * 0.38, r: s * 0.36 };
    vp.props.push({ r: { x: -W * 0.27, y: H * 0.86 - W * 0.8, w: W * 0.8, h: W * 0.8 }, floor: true }, { r: { x: W * 0.47, y: H * 0.86 - W * 0.8, w: W * 0.8, h: W * 0.8 }, floor: true });
    vp.picture = { x: side > 0 ? W * 0.05 : W * 0.65, y: B.title!.y - W * 0.36, w: W * 0.3, h: W * 0.24 };
  } else if (name === 'desk') {
    vp.hz = floorAt(0.5, 0.6);
    head(0.36);
    const t = B.title!.y + B.title!.h, s = Math.min(W * 0.8, (E - t) * 1.0) * (0.95 + uk * 0.08);
    vp.hero = { x: W * (0.5 - side * 0.22) - s / 2, y: E - s * 0.98 + W * 0.05, w: s, h: s };
    info(E - winH, side > 0);
    plan.focus = { x: W * (0.5 + side * 0.16), y: vp.hz - W * 0.1, r: W * (0.24 + 0.08 * ud) };
    const b = Math.min(W * 1.24, (E - t) * 1.35); vp.beast = { r: sq(W * (0.5 + side * 0.04), t + b * 0.34, b), of: ['dolphin'], over: true }; prop(W * (0.5 + side * 0.42), vp.hz + H * 0.09, W * 0.8, true, ['palm']);
    vp.picture = { x: side > 0 ? W * 0.05 : W * 0.65, y: t + W * 0.06, w: W * 0.3, h: W * 0.24 };
  } else if (name === 'drive') {
    vp.hz = floorAt(0.56, 0.62);
    head(0.34);
    const s = Math.min(W * 0.74, (E - vp.hz) * 1.5) * (0.92 + uk * 0.16);
    vp.hero = { x: W * (0.5 + side * 0.2) - s / 2, y: E - s * 0.8, w: s, h: s };
    info(E - winH, side < 0);
    plan.focus = { x: W * 0.5, y: vp.hz - W * 0.12, r: W * (0.28 + 0.1 * ud) };
    const top = B.title!.y + B.title!.h - W * 0.02, d = Math.min(W * 1.06, (E - top) * 1.05);
    vp.beast = { r: sq(W * (0.5 - side * 0.06), top + d * 0.36, d), of: ['dolphin'], over: false };
    prop(W * (0.5 + side * 0.44), vp.hz + H * 0.07, W * 0.6, true, ['palm']); if (spec.format !== '1:1') prop(W * (0.5 - side * 0.46), vp.hz + H * 0.12, W * 0.66, true, ['palm', 'column']);
  } else if (name === 'screen') {
    vp.hz = Math.round(H * 0.74);
    const t = Math.min(h * 0.6, Math.max(W * (spec.format === '1:1' ? 0.37 : 0.42), h * (spec.format === '1:1' ? 0.34 : 0.4) * wordy)), square = spec.format === '1:1', low = ue < 0.7 || square, row = pairs && !square ? winH + gap : 0, room = h - t - row;
    B.panel = { x: M * 0.75, y: low ? E - t - (square ? W * 0.03 : row) : up + room * 0.72, w: W - M * 1.5, h: t };
    const bar = W * 0.052;
    B.title = { x: B.panel.x + W * 0.02, y: B.panel.y + bar + W * 0.015, w: B.panel.w - W * 0.04, h: t - bar - W * 0.03 };
    pos.title = 'middle';
    // on a square page the info goes up beside the hero, and the hero has the room
    if (square) info(up, side < 0); else info(B.panel.y + B.panel.h + gap, side > 0);
    // it stands half in the window: its foot inside the frame, its head out over the bar
    const s = Math.min(W * 1.06, (B.panel.y + bar + W * 0.05 - Math.max(0, up - M * (story ? 1.5 : 0.95))) / 0.78);
    vp.hero = { x: W * (0.5 + side * 0.14) - s / 2, y: B.panel.y + bar + W * 0.05 - s * 0.78, w: s, h: s };
    plan.focus = { x: W * (0.5 - side * 0.2), y: B.panel.y - W * 0.05, r: W * (0.26 + 0.1 * ud) };
    prop(W * (0.5 - side * 0.4), B.panel.y + W * 0.1, W * 0.74, true, ['palm']); if (H - B.panel.y - B.panel.h > W * 0.3) prop(W * (0.5 - side * 0.3), E, Math.min(W * 0.46, E - B.panel.y - B.panel.h + W * 0.14), true, ['computer', 'solid']);
    vp.picture = { x: side > 0 ? W * 0.04 : W * 0.6, y: Math.max(up, B.panel.y - W * 0.36), w: W * 0.36, h: W * 0.28 };
  } else if (name === 'shore') {
    vp.hz = spec.format === '1:1' ? floorAt(0.7, 0.76) : floorAt(0.64, 0.7);
    head(0.32);
    const t = B.title!.y + B.title!.h, line = vp.hz + (H - vp.hz) * 0.1, s = Math.min(W * 1.06, (line - t) / 0.74) * (0.92 + uk * 0.12);
    vp.hero = { x: W * (0.5 + (ux - 0.5) * 0.14) - s / 2, y: line - s * 0.76, w: s, h: s };
    info(E - winH, side < 0);
    plan.focus = { x: W * (0.5 + (ux - 0.5) * 0.2), y: vp.hz - W * 0.13, r: W * (0.32 + 0.08 * ud) };
    const d = Math.min(W * 0.86, (E - t) * 1.05);
    vp.beast = { r: sq(W * (0.5 + side * 0.06), t + d * 0.42, d), of: ['dolphin'], over: true };
    prop(W * 0.04, vp.hz + H * 0.13, W * 1.02, true); prop(W * 0.97, vp.hz + H * 0.09, W * 0.86, true); prop(W * (0.5 + side * 0.32), t + W * 0.14, W * 0.36, false, ['dolphin']);
  } else if (name === 'warp') {
    vp.hz = H;
    foot(0.34);
    const top = B.title!.y, y0 = up + winH * 0.35, s = Math.min(W * 1.22, (top - y0) * 1.5) * (0.92 + uk * 0.14);
    plan.focus = { x: W * (0.5 + (ux - 0.5) * 0.12), y: y0 + (top - y0) * 0.46, r: Math.min(W * 0.33, (top - y0) * 0.34) };
    vp.hero = sq(W * (0.5 - side * 0.02), y0 + (top - y0) * 0.6, s);
    info(up, side < 0);
    tall(side, top); prop(W * (0.5 - side * 0.35), top - W * 0.08, W * 0.44, false, ['computer', 'solid']);
  } else {
    foot(0.34);
    const top = B.title!.y;
    vp.hz = Math.round(up + (top - up) * (0.56 + 0.14 * uh));
    const s = Math.min(W * 1.08, (top - up) * 1.3) * (0.92 + uk * 0.12);
    vp.hero = sq(W * (0.5 + (pairs ? side * (spec.format === '1:1' ? 0.15 : 0.1) : (ux - 0.5) * 0.08)), up + (top - up) * 0.59, s);
    info(up, side < 0);
    plan.focus = { x: W / 2, y: up + (top - up) * 0.5, r: Math.min(W * 0.44, (top - up) * 0.47) };
    tall(side, top); prop(W * (0.5 - side * 0.35), top - W * 0.04, W * 0.46, false, ['computer', 'solid']);
  }
  // a place for a thing that would stand under the info window is given up
  const I = B.info;
  if (I) vp.props = vp.props.filter((p) => { const ox = Math.min(p.r.x + p.r.w, I.x + I.w) - Math.max(p.r.x, I.x), oy = Math.min(p.r.y + p.r.h, I.y + I.h) - Math.max(p.r.y, I.y); return !(ox > 0 && oy > 0 && ox * oy > 0.16 * p.r.w * p.r.h); });
  if (I && vp.picture) { const p = vp.picture; if (Math.min(p.x + p.w, I.x + I.w) > Math.max(p.x, I.x) && Math.min(p.y + p.h, I.y + I.h) > Math.max(p.y, I.y)) p.x = W - p.x - p.w; if (Math.min(p.x + p.w, I.x + I.w) > Math.max(p.x, I.x) && Math.min(p.y + p.h, I.y + I.h) > Math.max(p.y, I.y)) p.y = I.y + I.h + gap; }
  // nor may the picture lie under the title
  if (vp.picture && B.title && !B.panel) { const p = vp.picture, t = B.title; if (p.y < t.y + t.h && t.y < p.y + p.h) vp.picture = undefined; }
  if (vp.picture && B.panel) { const p = vp.picture; p.y = Math.min(p.y, B.panel.y - p.h * 0.7); if (p.y < 0) vp.picture = undefined; }
  plan.horizon = VP_OPEN.includes(name) ? vp.hz : H;
  if (name === 'screen') plan.horizon = vp.hz;
  if (VP_OPEN.includes(name)) { B.sky = { x: 0, y: 0, w: W, h: vp.hz }; B.floor = { x: 0, y: vp.hz, w: W, h: H - vp.hz }; }
  B.graphic = { x: Math.max(0, vp.hero.x), y: Math.max(0, vp.hero.y), w: Math.min(W, vp.hero.x + vp.hero.w) - Math.max(0, vp.hero.x), h: Math.min(H, vp.hero.y + vp.hero.h) - Math.max(0, vp.hero.y) };
  plan.vp = vp;
  return plan;
}
