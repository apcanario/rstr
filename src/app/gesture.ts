/**
 * The preview's gestures as pure functions (spec 10.1, row R28): pinch to 4x about the fingers' midpoint, drag to
 * pan, and, not zoomed, a swipe left (Shuffle) or right (Back). No DOM here, so the unit tests run them directly.
 * Positions are CSS px in the preview's box; `t` is where the design's top-left corner sits, `z` its zoom.
 */
import { ZOOM_MAX } from '../engine/preview';

export interface Box { w: number; h: number; }
export interface PanZoom { z: number; tx: number; ty: number; }

/** The design at 1x: as large as the box allows, its aspect kept. */
export function fitIn(box: Box, W: number, H: number): Box {
  const k = Math.min(box.w / W, box.h / H);
  return { w: W * k, h: H * k };
}

/** Centred on an axis where the design is smaller than the box; else no edge of the box shows past the design. */
function clampAxis(t: number, size: number, room: number): number {
  if (size <= room) return (room - size) / 2;
  return Math.min(0, Math.max(room - size, t));
}
export function clamp(p: PanZoom, box: Box, fit: Box): PanZoom {
  const z = Math.min(ZOOM_MAX, Math.max(1, p.z));
  return { z, tx: clampAxis(p.tx, fit.w * z, box.w), ty: clampAxis(p.ty, fit.h * z, box.h) };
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
  if (Math.hypot(dx, dy) < 10) return 'tap';
  if (Math.abs(dx) < Math.max(SWIPE_MIN, boxW * 0.15) || Math.abs(dx) < 1.5 * Math.abs(dy)) return null;
  return dx < 0 ? 'shuffle' : 'back';
}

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
