/**
 * The shaped panels of Art Deco (spec 8.16, R36): what a graphic or a photo is cut to beside the box and the disc. A `form` is a
 * polygon in shares of a box, x and y in turn; each is the same from both sides, so a panel on the axis is symmetrical.
 */
import type { Rect } from './geom';

export type PanelCut = 'arch' | 'octagon' | 'stepped' | 'fanhead' | 'fanfoot';
export const PANEL_CUTS: readonly PanelCut[] = ['arch', 'octagon', 'stepped', 'fanhead', 'fanfoot'];
export const isPanelCut = (c: unknown): c is PanelCut => (PANEL_CUTS as readonly unknown[]).includes(c);

/** The outline of a panel in its box, flat x, y: a round head, cut corners, a head of three steps, or a quarter disc from its upper or its lower left corner. */
export function panelPts(cut: PanelCut, b: Rect): number[] {
  const x1 = b.x + b.w, y1 = b.y + b.h, cx = b.x + b.w / 2;
  if (cut === 'octagon') { const k = Math.min(b.w, b.h) * 0.2929; return [b.x + k, b.y, x1 - k, b.y, x1, b.y + k, x1, y1 - k, x1 - k, y1, b.x + k, y1, b.x, y1 - k, b.x, b.y + k]; }
  if (cut === 'stepped') {
    const s = Math.min(b.w * 0.11, b.h * 0.12), t = Math.min(b.w * 0.09, b.h * 0.1), left: number[] = [b.x, y1, b.x, b.y + 3 * t], right: number[] = [];
    for (let i = 1; i <= 3; i++) left.push(b.x + i * s, b.y + (4 - i) * t, b.x + i * s, b.y + (3 - i) * t);
    for (let i = left.length - 2; i >= 0; i -= 2) right.push(2 * cx - left[i], left[i + 1]);
    return [...left, ...right];
  }
  if (cut === 'fanhead' || cut === 'fanfoot') { const r = Math.min(b.w, b.h), y = cut === 'fanhead' ? b.y : y1, k = cut === 'fanhead' ? 1 : -1; return [b.x, y, ...Array.from({ length: 33 }, (_, i) => { const a = (Math.PI * i) / 64; return [b.x + Math.cos(a) * r, y + k * Math.sin(a) * r]; }).flat()]; }
  const ry = Math.min(b.w / 2, b.h), out: number[] = [b.x, y1];
  for (let i = 0; i <= 64; i++) { const a = Math.PI * (1 - i / 64); out.push(cx + (Math.cos(a) * b.w) / 2, b.y + ry - Math.sin(a) * ry); }
  return [...out, x1, y1];
}
export function panelPath(c: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, pts: readonly number[]): void {
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
}
/** Whether a point lies in a polygon (even-odd). */
export function inPanel(pts: readonly number[], x: number, y: number): boolean {
  let on = false;
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) if (pts[i + 1] > y !== pts[j + 1] > y && x < ((pts[j] - pts[i]) * (y - pts[i + 1])) / (pts[j + 1] - pts[i + 1]) + pts[i]) on = !on;
  return on;
}
