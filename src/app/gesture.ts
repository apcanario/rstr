/**
 * The preview's gestures as pure functions (spec 10.1, row R28): pinch to 4x about the fingers' midpoint, drag to
 * pan, and, not zoomed, a swipe left (Shuffle) or right (Back). No DOM here, so the unit tests run them directly.
 * Positions are CSS px in the preview's box; `t` is where the design's top-left corner sits, `z` its zoom.
 */
import { ZOOM_MAX, zoomStep } from '../engine/preview';

/**
 * The preview's box (CSS px). `top` and `bottom`: the bands the controls take (Close and the zoom level above, the
 * hint below; review R28 S2). At 1x the design sits between them, clear of the controls; zoomed it may lie under them.
 */
export interface Box { w: number; h: number; top?: number; bottom?: number; }
export interface PanZoom { z: number; tx: number; ty: number; }

/** The design at 1x: as large as the box between its bands allows, its aspect kept. */
export function fitIn(box: Box, W: number, H: number): Box {
  const k = Math.max(0, Math.min(box.w / W, (box.h - (box.top ?? 0) - (box.bottom ?? 0)) / H));
  return { w: W * k, h: H * k };
}

/**
 * Where the design fits in the box on an axis, it is centred between lo and hi (the bands' edges), moving smoothly to
 * the box's edge as it grows; larger than the box, no edge of the box shows past it.
 */
function clampAxis(t: number, size: number, room: number, lo = 0, hi = room): number {
  if (size <= room) return Math.min(room - size, Math.max(0, lo + (hi - lo - size) / 2));
  return Math.min(0, Math.max(room - size, t));
}
export function clamp(p: PanZoom, box: Box, fit: Box): PanZoom {
  const z = Math.min(ZOOM_MAX, Math.max(1, p.z));
  return { z, tx: clampAxis(p.tx, fit.w * z, box.w), ty: clampAxis(p.ty, fit.h * z, box.h, box.top ?? 0, box.h - (box.bottom ?? 0)) };
}
/** Not zoomed: the design centred in the box. */
export const home = (box: Box, fit: Box): PanZoom => clamp({ z: 1, tx: 0, ty: 0 }, box, fit);

/** Zoom to z keeping the design's point under (mx, my) where it was, then clamp. */
export function zoomAbout(p: PanZoom, z: number, mx: number, my: number, box: Box, fit: Box): PanZoom {
  const nz = Math.min(ZOOM_MAX, Math.max(1, z));
  const px = (mx - p.tx) / p.z, py = (my - p.ty) / p.z;
  return clamp({ z: nz, tx: mx - px * nz, ty: my - py * nz }, box, fit);
}

/**
 * A pinch: at its start the zoom, offset, fingers' distance d0 and midpoint m0; now the distance d and midpoint m.
 * The design's point under m0 follows m, scaled by d / d0.
 */
export function pinch(start: PanZoom, d0: number, m0: [number, number], d: number, m: [number, number], box: Box, fit: Box): PanZoom {
  const z = Math.min(ZOOM_MAX, Math.max(1, (start.z * d) / Math.max(1, d0)));
  const px = (m0[0] - start.tx) / start.z, py = (m0[1] - start.ty) / start.z;
  return clamp({ z, tx: m[0] - px * z, ty: m[1] - py * z }, box, fit);
}

/** A drag by (dx, dy) from where the pan started. */
export const pan = (start: PanZoom, dx: number, dy: number, box: Box, fit: Box): PanZoom => clamp({ ...start, tx: start.tx + dx, ty: start.ty + dy }, box, fit);

/** A swipe must travel this far (CSS px, at least) and mostly sideways. */
export const SWIPE_MIN = 56;
/**
 * What one finger's stroke from start to end does, not zoomed: 'shuffle' (left), 'back' (right), 'tap' (hardly
 * moved), or nothing. Zoomed, a stroke pans and is never a swipe.
 */
export function swipeOf(dx: number, dy: number, z: number, boxW: number): 'shuffle' | 'back' | 'tap' | null {
  if (z > 1) return null;
  if (isTap(dx, dy)) return 'tap';
  if (Math.abs(dx) < Math.max(SWIPE_MIN, boxW * 0.15) || Math.abs(dx) < 1.5 * Math.abs(dy)) return null;
  return dx < 0 ? 'shuffle' : 'back';
}

/** A pointer that moved less than this (CSS px) between down and up is a tap (spec 10.1: a tap opens the preview). */
export const isTap = (dx: number, dy: number): boolean => Math.hypot(dx, dy) < 10;

/** The zoom level as the preview shows it: 1x, 2.5x, 4x. */
export const zoomLabel = (z: number): string => `${Math.round(z * 10) / 10}x`;

/**
 * The rows of the zoomed export that are on screen: the design at zoom z is H export rows tall over fit.h * z CSS px,
 * its top at ty.
 */
export function visibleRows(p: PanZoom, box: Box, fit: Box, H: number): [number, number] {
  const k = H / (fit.h * p.z);
  return [Math.max(0, Math.floor(-p.ty * k)), Math.min(H, Math.ceil((box.h - p.ty) * k))];
}

/**
 * Once a zoom rests it snaps to its step (a tenth, as it is drawn) about `mid`, the last pinch's midpoint, so the
 * point under the fingers stays put (review R28 M3); the box's centre when there was no pinch. Null: already on a step.
 */
export function settleStep(p: PanZoom, mid: [number, number] | null, box: Box, fit: Box): PanZoom | null {
  const zq = zoomStep(p.z);
  if (zq === p.z) return null;
  const [mx, my] = mid ?? [box.w / 2, box.h / 2];
  return zoomAbout(p, zq, mx, my, box, fit);
}

/** The zoom after a turn of the wheel by dy (CSS px, up is closer): one notch of a mouse, 100 px, is a fifth. `fine`: the pinch of a trackpad, which comes as small turns. */
export const wheelZoom = (z: number, dy: number, fine: boolean): number => {
  const next = Math.min(ZOOM_MAX, Math.max(1, z * Math.exp(-dy * (fine ? 0.01 : 0.002))));
  // near 1x it is 1x again, on the way out
  return dy > 0 && next < 1.05 ? 1 : next;
};

/** What a key does in the preview: at 1x the arrows are the swipes (the right one is the next design); zoomed they move the view by a tenth of the box. */
export type PreviewKey = { action: 'shuffle' | 'back' } | { pz: PanZoom } | null;
export function previewKey(key: string, pz: PanZoom, box: Box, fit: Box): PreviewKey {
  const zoom = (z: number) => ({ pz: z <= 1.05 ? home(box, fit) : zoomAbout(pz, zoomStep(z), box.w / 2, box.h / 2, box, fit) });
  if (key === '+' || key === '=') return zoom(pz.z + 0.5);
  if (key === '-') return zoom(pz.z - 0.5);
  if (key === '0') return zoom(1);
  const by = ({ ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[key];
  if (!by) return null;
  if (pz.z > 1) return { pz: pan(pz, (by[0] * box.w) / 10, (by[1] * box.h) / 10, box, fit) };
  return key === 'ArrowRight' ? { action: 'shuffle' } : key === 'ArrowLeft' ? { action: 'back' } : null;
}

/** A stroke: none, one finger (where it went down, the view then, and the zoom it started at), or a pinch. */
export type Stroke =
  | { mode: 'none' }
  | { mode: 'one'; id: number; x0: number; y0: number; start: PanZoom; z0: number }
  | { mode: 'pinch'; d0: number; m0: [number, number]; start: PanZoom };

/** The fingers down (id, position in the box), the stroke, and the last pinch's midpoint. */
export interface Gesture { pts: [number, [number, number]][]; stroke: Stroke; mid: [number, number] | null; }
export const NO_GESTURE: Gesture = { pts: [], stroke: { mode: 'none' }, mid: null };

export interface PointerIn { type: 'down' | 'move' | 'up' | 'cancel'; id: number; p: [number, number]; }
/**
 * What one pointer event does (review R28 S1): the gesture after it, the view after it, `settle` when the stroke has
 * ended at rest so the zoomed rows must be drawn again for where the view now is (review R28 E1: every stroke that ends
 * without a swipe asks for it, including a pan or the last finger of a pinch that rested before lifting), and the
 * swipe's action, if any.
 */
export interface GestureOut { g: Gesture; pz: PanZoom; settle: boolean; action: 'shuffle' | 'back' | null; }

export function gesture(g: Gesture, pz: PanZoom, e: PointerIn, box: Box, fit: Box): GestureOut {
  const same: GestureOut = { g, pz, settle: false, action: null };
  const has = g.pts.some(([id]) => id === e.id);
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const dist = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (e.type === 'down') {
    if (has) return same;
    const pts = [...g.pts, [e.id, e.p] as [number, [number, number]]];
    if (pts.length === 2) { const [a, b] = [pts[0][1], pts[1][1]]; return { ...same, g: { ...g, pts, stroke: { mode: 'pinch', d0: dist(a, b), m0: mid(a, b), start: pz } } }; }
    if (pts.length === 1) return { ...same, g: { ...g, pts, stroke: { mode: 'one', id: e.id, x0: e.p[0], y0: e.p[1], start: pz, z0: pz.z } } };
    return { ...same, g: { ...g, pts } };
  }
  if (!has) return same;
  if (e.type === 'move') {
    const pts = g.pts.map(([id, q]) => [id, id === e.id ? e.p : q] as [number, [number, number]]), s = g.stroke;
    if (s.mode === 'pinch' && pts.length >= 2) {
      const [a, b] = [pts[0][1], pts[1][1]], m = mid(a, b);
      return { ...same, g: { ...g, pts, mid: m }, pz: pinch(s.start, s.d0, s.m0, dist(a, b), m, box, fit) };
    }
    if (s.mode === 'one' && s.id === e.id && s.z0 > 1) return { ...same, g: { ...g, pts }, pz: pan(s.start, e.p[0] - s.x0, e.p[1] - s.y0, box, fit) };
    return { ...same, g: { ...g, pts } };
  }
  // up or cancel
  const pts = g.pts.filter(([id]) => id !== e.id), s = g.stroke;
  if (s.mode === 'one' && s.id === e.id && !pts.length) {
    const what = e.type === 'cancel' ? null : swipeOf(e.p[0] - s.x0, e.p[1] - s.y0, s.z0, box.w);
    const action = what === 'shuffle' || what === 'back' ? what : null;
    // a stroke that was not a swipe rests here: draw the rows now on screen
    return { g: { ...g, pts, stroke: { mode: 'none' } }, pz, settle: !action, action };
  }
  if (s.mode === 'pinch') {
    // the pinch ends: a zoom close to 1 goes home; a finger still down pans from here (never a swipe)
    const npz = pz.z < 1.05 ? home(box, fit) : pz, left = pts[0];
    const stroke: Stroke = left ? { mode: 'one', id: left[0], x0: left[1][0], y0: left[1][1], start: npz, z0: 2 } : { mode: 'none' };
    return { g: { ...g, pts, stroke }, pz: npz, settle: !left, action: null };
  }
  if (!pts.length) return { g: { ...g, pts, stroke: { mode: 'none' } }, pz, settle: true, action: null };
  return { ...same, g: { ...g, pts } };
}
