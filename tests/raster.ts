/**
 * A small software 2D context for the unit tests (R22): enough of CanvasRenderingContext2D for the constructed
 * graphics' draw path (paths of lines and arcs, nonzero fill, clip, save and restore, translate and scale, linear and
 * radial gradients) to rasterise in Node, one sample per pixel centre, no antialiasing. Pixels are RGB, starting at
 * the `bg` colour. Not a canvas: it exists so a test can read what a graphic paints.
 */
import { parseHex } from '../src/engine/colour';

type Pt = [number, number];
interface Grad { kind: 'lin' | 'rad'; a: number[]; stops: [number, string][]; addColorStop(t: number, c: string): void; }

export class Raster {
  w: number; h: number; px: Uint8ClampedArray;
  fillStyle: string | Grad = '#000000';
  strokeStyle = '#000000';
  lineWidth = 1;
  lineCap = 'butt';
  lineJoin = 'miter';
  canvas: { width: number; height: number };
  private paths: Pt[][] = [];
  private clip0: Uint8Array | null = null;
  private m = [1, 0, 0, 1, 0, 0];
  private stack: { clip: Uint8Array | null; m: number[]; fill: string | Grad }[] = [];
  constructor(w: number, h: number, bg = '#FFFFFF') {
    this.w = w; this.h = h; this.canvas = { width: w, height: h }; this.px = new Uint8ClampedArray(w * h * 3);
    const [r, g, b] = parseHex(bg);
    for (let i = 0; i < w * h; i++) { this.px[i * 3] = r; this.px[i * 3 + 1] = g; this.px[i * 3 + 2] = b; }
  }
  private tf(x: number, y: number): Pt { const m = this.m; return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  save() { this.stack.push({ clip: this.clip0, m: [...this.m], fill: this.fillStyle }); }
  restore() { const s = this.stack.pop(); if (s) { this.clip0 = s.clip; this.m = s.m; this.fillStyle = s.fill; } }
  translate(x: number, y: number) { const m = this.m; m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; }
  scale(x: number, y: number) { const m = this.m; m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y; }
  rotate(a: number) { const m = this.m, c = Math.cos(a), s = Math.sin(a); this.m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, -m[0] * s + m[2] * c, -m[1] * s + m[3] * c, m[4], m[5]]; }
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number) { this.m = [a, b, c, d, e, f]; }
  getTransform() { const [a, b, c, d, e, f] = this.m; return { a, b, c, d, e, f }; }
  beginPath() { this.paths = []; }
  moveTo(x: number, y: number) { this.paths.push([this.tf(x, y)]); }
  lineTo(x: number, y: number) { if (!this.paths.length) this.paths.push([]); this.paths[this.paths.length - 1].push(this.tf(x, y)); }
  closePath() { const p = this.paths[this.paths.length - 1]; if (p?.length) this.paths.push([p[0]]); }
  rect(x: number, y: number, w: number, h: number) { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath(); }
  arc(x: number, y: number, r: number, a0: number, a1: number, ccw = false) {
    let span = ccw ? a0 - a1 : a1 - a0;
    if (span < 0) span += Math.PI * 2 * Math.ceil(-span / (Math.PI * 2));
    if (Math.abs(a1 - a0) >= Math.PI * 2 - 1e-9) span = Math.PI * 2;
    const n = Math.max(8, Math.ceil(span * Math.max(4, r) / 2));
    for (let k = 0; k <= n; k++) { const a = a0 + (ccw ? -1 : 1) * span * (k / n); this.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  }
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): Grad { return this.grad('lin', [x0, y0, x1, y1]); }
  createRadialGradient(x0: number, y0: number, r0: number, _x1: number, _y1: number, r1: number): Grad { return this.grad('rad', [x0, y0, r0, r1]); }
  private grad(kind: 'lin' | 'rad', a: number[]): Grad { const g: Grad = { kind, a, stops: [], addColorStop(t, c) { g.stops.push([t, c]); } }; return g; }
  /** Every run of covered pixels (nonzero winding at the pixel centres): cb(y, x0, x1), x1 inclusive. */
  private spans(cb: (y: number, x0: number, x1: number) => void, evenodd = false) {
    const edges: [number, number, number, number][] = [];
    for (const p of this.paths) for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if (a[1] !== b[1]) edges.push([a[0], a[1], b[0], b[1]]); }
    if (!edges.length) return;
    // each edge gives its crossing to the rows that it reaches, and to no other
    const rows = new Map<number, [number, number][]>();
    for (const [ax, ay, bx, by] of edges) for (let y = Math.max(0, Math.floor(Math.min(ay, by))), end = Math.min(this.h, Math.ceil(Math.max(ay, by)) + 1); y < end; y++) {
      const sy = y + 0.5;
      if (!((ay <= sy && by > sy) || (by <= sy && ay > sy))) continue;
      const x: [number, number] = [ax + ((sy - ay) * (bx - ax)) / (by - ay), by > ay ? 1 : -1], row = rows.get(y);
      if (row) row.push(x); else rows.set(y, [x]);
    }
    for (const y of [...rows.keys()].sort((p, q) => p - q)) {
      const xs = rows.get(y)!;
      xs.sort((p, q) => p[0] - q[0]);
      let wind = 0;
      for (let k = 0; k < xs.length - 1; k++) {
        wind += xs[k][1];
        if (evenodd ? (k + 1) % 2 === 0 : wind === 0) continue;
        const from = Math.max(0, Math.ceil(xs[k][0] - 0.5)), to = Math.min(this.w - 1, Math.ceil(xs[k + 1][0] - 0.5) - 1);
        if (to >= from) cb(y, from, to);
      }
    }
  }
  quadraticCurveTo(x1: number, y1: number, x: number, y: number) {
    const p = this.paths[this.paths.length - 1], [ax, ay] = p[p.length - 1], [bx, by] = this.tf(x1, y1), [cx, cy] = this.tf(x, y);
    for (let k = 1; k <= 16; k++) { const t = k / 16, u = 1 - t; p.push([u * u * ax + 2 * u * t * bx + t * t * cx, u * u * ay + 2 * u * t * by + t * t * cy]); }
  }
  clip(rule?: string) {
    const c = new Uint8Array(this.w * this.h);
    this.spans((y, a, b) => c.fill(1, y * this.w + a, y * this.w + b + 1), rule === 'evenodd');
    if (this.clip0) for (let i = 0; i < c.length; i++) c[i] &= this.clip0[i];
    this.clip0 = c;
  }
  fill(rule?: string) {
    const f = this.fillStyle, solid = typeof f === 'string' ? parseHex(f) : null, clip = this.clip0;
    this.spans((y, a, b) => {
      for (let x = a; x <= b; x++) {
        const i = y * this.w + x;
        if (clip && !clip[i]) continue;
        const rgb = solid ?? this.gradAt(f as Grad, x + 0.5, y + 0.5);
        this.px[i * 3] = rgb[0]; this.px[i * 3 + 1] = rgb[1]; this.px[i * 3 + 2] = rgb[2];
      }
    }, rule === 'evenodd');
  }
  /**
   * Stroke the current path (R23): each segment as a rectangle of the line's width, with a disc at every point (round
   * caps and joins), all in the stroke colour. Not closed: a stroked shape here is an open polyline.
   */
  stroke() {
    const m = this.m, k = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])), hw = (this.lineWidth * k) / 2, paths = this.paths, fill = this.fillStyle;
    const saved = this.m;
    this.m = [1, 0, 0, 1, 0, 0];
    this.fillStyle = this.strokeStyle;
    for (const p of paths) for (let i = 0; i < p.length; i++) {
      const [ax, ay] = p[i];
      if (hw >= 0.5) { this.paths = []; const n = 12; for (let q = 0; q <= n; q++) this.lineTo(ax + Math.cos((q / n) * Math.PI * 2) * hw, ay + Math.sin((q / n) * Math.PI * 2) * hw); this.fill(); }
      if (i === 0) continue;
      const [bx, by] = p[i - 1], L = Math.hypot(ax - bx, ay - by);
      if (L === 0) continue;
      const nx = (-(ay - by) / L) * hw, ny = ((ax - bx) / L) * hw;
      this.paths = [[[bx + nx, by + ny], [ax + nx, ay + ny], [ax - nx, ay - ny], [bx - nx, by - ny]]];
      this.fill();
    }
    this.paths = paths; this.m = saved; this.fillStyle = fill;
  }
  fillRect(x: number, y: number, w: number, h: number) { this.beginPath(); this.rect(x, y, w, h); this.fill(); }
  private gradAt(g: Grad, x: number, y: number): [number, number, number] {
    let t: number;
    if (g.kind === 'lin') { const [x0, y0, x1, y1] = g.a, dx = x1 - x0, dy = y1 - y0; t = ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1); }
    else { const [cx, cy, r0, r1] = g.a; t = (Math.hypot(x - cx, y - cy) - r0) / (r1 - r0 || 1); }
    t = Math.max(0, Math.min(1, t));
    const a = parseHex(g.stops[0][1]), b = parseHex(g.stops[g.stops.length - 1][1]);
    return [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * t)) as [number, number, number];
  }
  /** The RGB of one pixel. */
  at(x: number, y: number): [number, number, number] { const i = (Math.floor(y) * this.w + Math.floor(x)) * 3; return [this.px[i], this.px[i + 1], this.px[i + 2]]; }
}
