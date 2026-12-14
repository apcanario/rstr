/**
 * The Focus pad of Tiles' Photo tab (spec 8.12, 10.3, R38): the design's photo drawn whole in a small canvas with a mark
 * at its focus, so a tap can say which point must stay in view. Drawing stays in the engine; the app hands it a canvas
 * and maps a tap back with `focusAt`.
 */
import { photoOf } from './photo';
import type { Rect } from './geom';
import { FOCUS_MARK } from '../data/palettes/system';

/** Where the photo is drawn in a w x h pad: whole, centred. */
export function thumbRect(iw: number, ih: number, w: number, h: number): Rect {
  const k = Math.min(w / iw, h / ih);
  return { x: (w - iw * k) / 2, y: (h - ih * k) / 2, w: iw * k, h: ih * k };
}

/** The focus a tap at (x, y) in a w x h pad sets: 0 to 1 each way across the photo, clamped; null without a photo. */
export function focusAt(id: string, x: number, y: number, w: number, h: number): { x: number; y: number } | null {
  const p = photoOf(id);
  if (!p) return null;
  const r = thumbRect(p.w, p.h, w, h), c = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000;
  return { x: c((x - r.x) / r.w), y: c((y - r.y) / r.h) };
}

/** The photo whole in the canvas (device px w x h) and a ring with a cross at the focus. */
export function photoThumb(canvas: HTMLCanvasElement, id: string, focus: { x: number; y: number } | null | undefined, w: number, h: number): void {
  const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h));
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const c = canvas.getContext('2d');
  if (!c) return;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, W, H);
  const p = photoOf(id);
  if (!p || !p.img) return;
  const r = thumbRect(p.w, p.h, W, H), f = focus ?? { x: 0.5, y: 0.5 };
  c.drawImage(p.img, r.x, r.y, r.w, r.h);
  const fx = r.x + f.x * r.w, fy = r.y + f.y * r.h, R = Math.max(6, Math.min(W, H) * 0.08);
  for (const [col, lw] of [[FOCUS_MARK[0], 5], [FOCUS_MARK[1], 2.5]] as const) {
    c.strokeStyle = col; c.lineWidth = lw;
    c.beginPath(); c.arc(fx, fy, R, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(fx - R * 1.6, fy); c.lineTo(fx + R * 1.6, fy); c.moveTo(fx, fy - R * 1.6); c.lineTo(fx, fy + R * 1.6); c.stroke();
  }
}
