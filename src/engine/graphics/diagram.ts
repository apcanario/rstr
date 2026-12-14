/**
 * What the four diagrams of Tiles share (spec 8.12, R38): polylines and dashes drawn as segments (no line dash state,
 * so a software context draws them too), arrowheads, and the box inset that keeps every stroke, node and head inside
 * the item's box. Colour: the ink alone (Tiles draws them in the tile's text colour).
 */
import type { Rect } from '../geom';
import type { Ctx } from './types';

export type P2 = [number, number];
/** The box less `m` on every side. */
export const inset = (b: Rect, m: number): Rect => ({ x: b.x + m, y: b.y + m, w: Math.max(1, b.w - 2 * m), h: Math.max(1, b.h - 2 * m) });
/** The line weight in px: a share of the box's short side, at least 1. */
export const weightPx = (b: Rect, share: number) => Math.max(1, Math.min(b.w, b.h) * share);

/** One open polyline, stroked. */
export function polyline(ctx: Ctx, pts: P2[], lw: number) {
  if (pts.length < 2) return;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.stroke();
}
/** A polyline drawn as dashes of `dash` px with gaps as long, along its length. */
export function dashed(ctx: Ctx, pts: P2[], lw: number, dash: number) {
  let on = true, left = dash, cur: P2[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    let [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    let L = Math.hypot(bx - ax, by - ay);
    while (L > 1e-9) {
      const s = Math.min(L, left), t = s / L, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      if (on) cur.push([x, y]);
      left -= s; L -= s; ax = x; ay = y;
      if (left <= 1e-9) {
        if (on && cur.length > 1) polyline(ctx, cur, lw);
        on = !on; left = dash; cur = [[x, y]];
      }
    }
  }
  if (on && cur.length > 1) polyline(ctx, cur, lw);
}
/** A filled arrowhead with its tip at `tip`, pointing along angle `a` (radians), `s` px long. */
export function head(ctx: Ctx, tip: P2, a: number, s: number) {
  const w = s * 0.55, bx = tip[0] - Math.cos(a) * s, by = tip[1] - Math.sin(a) * s, nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
  ctx.beginPath();
  ctx.moveTo(tip[0], tip[1]); ctx.lineTo(bx + nx, by + ny); ctx.lineTo(bx - nx, by - ny); ctx.closePath();
  ctx.fill();
}
/** Points along an arc of a circle (angles in radians). */
export function arcPts(cx: number, cy: number, r: number, a0: number, a1: number, n = 48): P2[] {
  return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as P2; });
}
/** A filled disc. */
export function dot(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.closePath(); ctx.fill();
}
