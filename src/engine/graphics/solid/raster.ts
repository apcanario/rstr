/**
 * Turns a mesh into a picture (spec 8.4, the second draw): a depth buffer at two by two samples a pixel, and paint per
 * pixel. It draws straight on the canvas's own pixel grid, only the rows that the canvas holds, so a strip of a big export
 * has exactly the pixels of the same rows of the whole and no picture is ever scaled.
 */
import { parseHex } from '../../colour';
import type { Rect } from '../../geom';
import { scaleOf, viewOf } from '../../view';
import type { Ctx } from '../types';
import { turn, type Mesh, type V3 } from './mesh';

export type RGB = [number, number, number];
/** What a paint is told of one sample: normal and place in the view (x right, y up, z to the viewer), and the body's own `q`. */
export interface Hit { nx: number; ny: number; nz: number; x: number; y: number; z: number; q0: number; q1: number; q2: number; back: boolean; }
export type Paint = (h: Hit, out: RGB) => boolean | void;
/** One way to paint: `fine` reads all four samples of a pixel everywhere (a pattern); a paint that returns true asks for them there (an edge in it). `both`: faces seen from behind are drawn too. */
export interface Skin { paint: Paint; fine?: boolean; both?: boolean; }
export interface Pose { yaw: number; pitch: number; roll: number; /** the size: how much of the box one unit takes */ zoom: number; /** nearer is a stronger perspective; units */ dist?: number; x?: number; y?: number; }

export const channels = (hex: string): RGB => parseHex(hex);
export const blend = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

const pics = new Map<string, { c: CanvasImageSource; x: number; y: number }>();
const PICS = 16;
/** Samples that the two tables of `raster` hold at the most, 8 bytes each. */
const SLAB = 1 << 19;

export function drawSolid(ctx: Ctx, box: Rect, name: string, M: () => Mesh, pose: Pose, skins: Skin[], key: string, o: { glow?: { colour: string; blur: number }; drag?: { dx: number; dy: number; colour: string }[]; mirror?: boolean } = {}): void {
  if (typeof ctx.getTransform !== 'function') return;
  const m = ctx.getTransform(), v = viewOf(ctx), W = ctx.canvas?.width ?? 0, H = ctx.canvas?.height ?? 0, sx = Math.hypot(m.a, m.b), sy = Math.hypot(m.c, m.d);
  if (!(sx > 0) || !(sy > 0) || !W || !H || typeof m.a !== 'number') return;
  const turned = Math.abs(m.b) > 1e-6 || Math.abs(m.c) > 1e-6;
  // the box on the canvas; a turned page draws the box upright, then turns the picture
  const ox = turned ? box.x * sx : box.x * m.a + m.e, oy = turned ? box.y * sy : box.y * m.d + m.f, bw = box.w * sx, bh = box.h * sy;
  const X0 = turned ? Math.floor(ox) : Math.max(0, Math.floor(ox)), Y0 = turned ? Math.floor(oy) : Math.max(0, Math.floor(oy)), X1 = turned ? Math.ceil(ox + bw) : Math.min(W, Math.ceil(ox + bw)), Y1 = turned ? Math.ceil(oy + bh) : Math.min(H, Math.ceil(oy + bh));
  const w = X1 - X0, h = Y1 - Y0;
  if (w < 1 || h < 1) return;
  const k = v.band ? '' : [name, key, o.mirror ? 'm' : '', JSON.stringify(pose), ox, oy, bw, bh, X0, Y0, w, h].join('|');
  let pic = k ? pics.get(k) : undefined;
  if (pic) { pics.delete(k); pics.set(k, pic); }
  else {
    const L = canvasOf(w, h);
    if (!L) return;
    const im = L.createImageData(w, h);
    raster(im.data, w, h, M(), pose, skins, ox + bw / 2 - X0, oy + bh / 2 - Y0, Math.min(bw, bh), o.mirror);
    L.putImageData(im, 0, 0);
    pic = { c: L.canvas as CanvasImageSource, x: X0, y: Y0 };
    if (k) { pics.set(k, pic); while (pics.size > PICS) pics.delete(pics.keys().next().value as string); }
  }
  const alpha = ctx.globalAlpha;
  ctx.save();
  if (turned) ctx.scale(1 / sx, 1 / sy); else ctx.setTransform(1, 0, 0, 1, 0, 0);
  // the copies it was dragged from: its outline in flat colour, whole pixels apart
  for (const d of o.drag ?? []) {
    const F = canvasOf(w, h);
    if (!F) break;
    F.drawImage(pic.c, 0, 0); F.globalCompositeOperation = 'source-in'; F.fillStyle = d.colour; F.fillRect(0, 0, w, h);
    // the farthest is the faintest
    ctx.globalAlpha = Math.min(1, 0.45 + (0.55 * (1 + (o.drag ?? []).indexOf(d))) / (o.drag ?? []).length);
    ctx.drawImage(F.canvas as CanvasImageSource, pic.x + Math.round(d.dx * sx), pic.y + Math.round(d.dy * sy));
  }
  ctx.globalAlpha = alpha;
  if (o.glow) { ctx.shadowColor = o.glow.colour; ctx.shadowBlur = o.glow.blur * scaleOf(ctx); }
  ctx.drawImage(pic.c, pic.x, pic.y);
  ctx.restore();
}
function canvasOf(w: number, h: number): Ctx | null {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h).getContext('2d');
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d'); }
  return null;
}

/**
 * The mesh into RGBA, w by h, its middle at (cx, cy); `unit` px is one unit at zoom 1. Drawn in slabs of whole rows, so the
 * tables (the depth and the face of each sample) are small at every size and nothing of them stays after the call (RS-17).
 */
export function raster(out: Uint8ClampedArray, w: number, h: number, M: Mesh, pose: Pose, skins: Skin[], cx: number, cy: number, unit: number, mirror = false): void {
  const W = w * 2, rows = Math.min(h, Math.max(1, Math.floor(SLAB / (W * 2)))), zs = new Float32Array(W * rows * 2), ts = new Int32Array(W * rows * 2);
  // turned about its own upright, then tipped toward the viewer: a car seen from behind is still seen from above
  const Y = turn(0, pose.yaw, 0), pc = Math.cos(pose.pitch), ps = Math.sin(pose.pitch), R = [Y[0], Y[1], Y[2], pc * Y[3] - ps * Y[6], pc * Y[4] - ps * Y[7], pc * Y[5] - ps * Y[8], ps * Y[3] + pc * Y[6], ps * Y[4] + pc * Y[7], ps * Y[5] + pc * Y[8]], c = Math.cos(pose.roll), s = Math.sin(pose.roll), D = pose.dist ?? 6, f = unit * pose.zoom * 2;
  const N = M.pos.length / 3, P = new Float32Array(N * 3), Q = new Float32Array(N * 3), S = new Float32Array(N * 3);
  const rot = (x: number, y: number, z: number): V3 => { const a = R[0] * x + R[1] * y + R[2] * z, b = R[3] * x + R[4] * y + R[5] * z; return [a * c - b * s, a * s + b * c, R[6] * x + R[7] * y + R[8] * z]; };
  for (let i = 0; i < N; i++) {
    const p = rot(M.pos[3 * i], M.pos[3 * i + 1], M.pos[3 * i + 2]), q = rot(M.nor[3 * i], M.nor[3 * i + 1], M.nor[3 * i + 2]), iz = 1 / Math.max(0.05, D - p[2]);
    P.set(p, 3 * i); Q.set(q, 3 * i);
    S[3 * i] = cx * 2 + (p[0] + (pose.x ?? 0)) * f * D * iz; S[3 * i + 1] = cy * 2 - (p[1] + (pose.y ?? 0)) * f * D * iz * (mirror ? -1 : 1); S[3 * i + 2] = iz;
  }
  const I = M.idx;
  const hit: Hit = { nx: 0, ny: 0, nz: 1, x: 0, y: 0, z: 0, q0: 0, q1: 0, q2: 0, back: false }, col: RGB = [0, 0, 0];
  const shade = (i: number, x: number, y: number): boolean => {
    const t = ts[i], a = I[3 * t] * 3, b = I[3 * t + 1] * 3, d = I[3 * t + 2] * 3, x0 = S[a], y0 = S[a + 1], x1 = S[b], y1 = S[b + 1], x2 = S[d], y2 = S[d + 1], ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    let l0 = ((y1 - y2) * (x + 0.5 - x2) + (x2 - x1) * (y + 0.5 - y2)) / ar, l1 = ((y2 - y0) * (x + 0.5 - x2) + (x0 - x2) * (y + 0.5 - y2)) / ar, l2 = 1 - l0 - l1;
    const iz = l0 * S[a + 2] + l1 * S[b + 2] + l2 * S[d + 2];
    l0 *= S[a + 2] / iz; l1 *= S[b + 2] / iz; l2 *= S[d + 2] / iz;
    const g = (mirror ? -ar : ar) > 0 ? -1 : 1, q = M.q;
    let nx = (l0 * Q[a] + l1 * Q[b] + l2 * Q[d]) * g, ny = (l0 * Q[a + 1] + l1 * Q[b + 1] + l2 * Q[d + 1]) * g, nz = (l0 * Q[a + 2] + l1 * Q[b + 2] + l2 * Q[d + 2]) * g;
    const L = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= L; ny *= L; nz *= L;
    hit.nx = nx; hit.ny = ny; hit.nz = nz; hit.back = g < 0;
    hit.x = l0 * P[a] + l1 * P[b] + l2 * P[d]; hit.y = l0 * P[a + 1] + l1 * P[b + 1] + l2 * P[d + 1]; hit.z = l0 * P[a + 2] + l1 * P[b + 2] + l2 * P[d + 2];
    hit.q0 = l0 * q[a] + l1 * q[b] + l2 * q[d]; hit.q1 = l0 * q[a + 1] + l1 * q[b + 1] + l2 * q[d + 1]; hit.q2 = l0 * q[a + 2] + l1 * q[b + 2] + l2 * q[d + 2];
    return !!skins[M.mat[t]].paint(hit, col);
  };
  // the faces that are seen, each with its first and last row: read once, not for each slab
  const faces = I.length / 3, seen = new Int32Array(faces * 3);
  let n = 0;
  for (let t = 0; t < faces; t++) {
    const a = I[3 * t] * 3, b = I[3 * t + 1] * 3, d = I[3 * t + 2] * 3, x0 = S[a], y0 = S[a + 1], x1 = S[b], y1 = S[b + 1], x2 = S[d], y2 = S[d + 1];
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0), away = mirror ? -area : area;
    if (!area || (away > 0 && !skins[M.mat[t]]?.both)) continue;
    const ya = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5)), yb = Math.min(2 * h - 1, Math.floor(Math.max(y0, y1, y2) - 0.5));
    if (ya > yb) continue;
    seen[n] = t; seen[n + 1] = ya; seen[n + 2] = yb; n += 3;
  }
  // one slab: the nearest face of each sample, then the pixels. What the loops read comes in as arguments: read from around them, 30 drawings in a row took 5% longer (Chromium 153)
  const depth = (top: number, end: number, zs: Float32Array, ts: Int32Array, S: Float32Array, I: number[], W: number): void => {
    for (let k = 0; k < n; k += 3) {
      if (seen[k + 1] >= end || seen[k + 2] < top) continue;
      const t = seen[k], ya = Math.max(top, seen[k + 1]), yb = Math.min(end - 1, seen[k + 2]);
      const a = I[3 * t] * 3, b = I[3 * t + 1] * 3, d = I[3 * t + 2] * 3, x0 = S[a], y0 = S[a + 1], x1 = S[b], y1 = S[b + 1], x2 = S[d], y2 = S[d + 1];
      const ia = 1 / ((x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)), xa = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.5)), xb = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2) - 0.5));
      if (xa > xb) continue;
      const z0 = S[a + 2], z1 = S[b + 2], z2 = S[d + 2], ux = (y1 - y2) * ia, uy = (x2 - x1) * ia, vx = (y2 - y0) * ia, vy = (x0 - x2) * ia;
      for (let y = ya; y <= yb; y++) {
        const py = y + 0.5 - y2;
        for (let x = xa; x <= xb; x++) {
          const px = x + 0.5 - x2, l0 = ux * px + uy * py, l1 = vx * px + vy * py, l2 = 1 - l0 - l1;
          if (l0 < -1e-6 || l1 < -1e-6 || l2 < -1e-6) continue;
          const z = l0 * z0 + l1 * z1 + l2 * z2, i = (y - top) * W + x;
          if (z > zs[i]) { zs[i] = z; ts[i] = t; }
        }
      }
    }
  };
  const colour = (from: number, to: number, top: number, zs: Float32Array, ts: Int32Array, W: number, w: number, out: Uint8ClampedArray): void => {
    for (let y = from; y < to; y++) for (let x = 0; x < w; x++) {
      const i = (2 * y - top) * W + 2 * x, j = i + W, a = ts[i], b = ts[i + 1], c2 = ts[j], d = ts[j + 1], o = 4 * (y * w + x);
      const cover = (a >= 0 ? 1 : 0) + (b >= 0 ? 1 : 0) + (c2 >= 0 ? 1 : 0) + (d >= 0 ? 1 : 0);
      if (!cover) continue;
      const z = zs[i];
      if (cover === 4 && M.mat[a] === M.mat[b] && M.mat[a] === M.mat[c2] && M.mat[a] === M.mat[d] && !skins[M.mat[a]].fine && Math.abs(zs[i + 1] - z) + Math.abs(zs[j] - z) + Math.abs(zs[j + 1] - z) < z * 0.02) {
        if (!shade(i, 2 * x, 2 * y)) { out[o] = col[0]; out[o + 1] = col[1]; out[o + 2] = col[2]; out[o + 3] = 255; continue; }
      }
      let r = 0, g = 0, bl = 0;
      if (a >= 0) { shade(i, 2 * x, 2 * y); r += clip(col[0]); g += clip(col[1]); bl += clip(col[2]); }
      if (b >= 0) { shade(i + 1, 2 * x + 1, 2 * y); r += clip(col[0]); g += clip(col[1]); bl += clip(col[2]); }
      if (c2 >= 0) { shade(j, 2 * x, 2 * y + 1); r += clip(col[0]); g += clip(col[1]); bl += clip(col[2]); }
      if (d >= 0) { shade(j + 1, 2 * x + 1, 2 * y + 1); r += clip(col[0]); g += clip(col[1]); bl += clip(col[2]); }
      out[o] = r / cover; out[o + 1] = g / cover; out[o + 2] = bl / cover; out[o + 3] = Math.round((255 * cover) / 4);
    }
  };
  for (let from = 0; from < h; from += rows) {
    const to = Math.min(h, from + rows);
    zs.fill(-1e9); ts.fill(-1);
    depth(2 * from, 2 * to, zs, ts, S, I, W); colour(from, to, 2 * from, zs, ts, W, w, out);
  }
}
const clip = (x: number) => (x < 0 ? 0 : x > 255 ? 255 : x);
