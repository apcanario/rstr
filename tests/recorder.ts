/**
 * A recording 2D context for the unit tests (review R26 E1, E2): no pixels, only what paint asks for. Every text call
 * is kept with the transform, the clips in force (as device quads) and the stroke's join and mitre limit at that
 * moment, so a test can say where a glyph run was drawn, under which clip and with which join. `OffscreenCanvas`
 * can be put in place of the browser's (`stubOffscreen`) so a layer paint draws on is recorded too.
 */
type M = [number, number, number, number, number, number];
type Pt = [number, number];
export interface TextCall { op: 'fillText' | 'strokeText'; s: string; x: number; y: number; m: M; clips: Pt[][]; lineJoin: string; miterLimit: number; lineWidth: number; gco: string; ctx: Rec; }

interface State { m: M; clips: Pt[][]; lineJoin: string; miterLimit: number; lineWidth: number; gco: string; alpha: number; font: string; fill: unknown; stroke: unknown; }

export class Rec {
  canvas: { width: number; height: number; getContext?: () => Rec };
  calls: TextCall[];
  images: { from: Rec | null; m: M; clips: Pt[][] }[] = [];
  private st: State = { m: [1, 0, 0, 1, 0, 0], clips: [], lineJoin: 'miter', miterLimit: 10, lineWidth: 1, gco: 'source-over', alpha: 1, font: '10px sans-serif', fill: '#000', stroke: '#000' };
  private stack: State[] = [];
  private path: Pt[][] = [];
  textBaseline = 'alphabetic';
  textAlign = 'start';
  letterSpacing = '0px';
  constructor(w: number, h: number, log?: TextCall[]) { this.canvas = { width: w, height: h }; this.calls = log ?? []; }
  get lineJoin() { return this.st.lineJoin; } set lineJoin(v: string) { this.st.lineJoin = v; }
  get miterLimit() { return this.st.miterLimit; } set miterLimit(v: number) { this.st.miterLimit = v; }
  get lineWidth() { return this.st.lineWidth; } set lineWidth(v: number) { this.st.lineWidth = v; }
  get globalCompositeOperation() { return this.st.gco; } set globalCompositeOperation(v: string) { this.st.gco = v; }
  get globalAlpha() { return this.st.alpha; } set globalAlpha(v: number) { this.st.alpha = v; }
  get font() { return this.st.font; } set font(v: string) { this.st.font = v; }
  get fillStyle() { return this.st.fill; } set fillStyle(v: unknown) { this.st.fill = v; }
  get strokeStyle() { return this.st.stroke; } set strokeStyle(v: unknown) { this.st.stroke = v; }
  save() { this.stack.push({ ...this.st, m: [...this.st.m] as M, clips: [...this.st.clips] }); }
  restore() { const s = this.stack.pop(); if (s) this.st = s; }
  private tf(x: number, y: number): Pt { const m = this.st.m; return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  translate(x: number, y: number) { const m = this.st.m; m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; }
  scale(x: number, y: number) { const m = this.st.m; m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y; }
  rotate(a: number) { const m = this.st.m, c = Math.cos(a), s = Math.sin(a); this.st.m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, -m[0] * s + m[2] * c, -m[1] * s + m[3] * c, m[4], m[5]]; }
  setTransform(a: number | { a: number; b: number; c: number; d: number; e: number; f: number }, b = 0, c = 0, d = 1, e = 0, f = 0) {
    this.st.m = typeof a === 'number' ? [a, b, c, d, e, f] : [a.a, a.b, a.c, a.d, a.e, a.f];
  }
  getTransform() { const [a, b, c, d, e, f] = this.st.m; return { a, b, c, d, e, f }; }
  beginPath() { this.path = []; }
  rect(x: number, y: number, w: number, h: number) { this.path.push([this.tf(x, y), this.tf(x + w, y), this.tf(x + w, y + h), this.tf(x, y + h)]); }
  moveTo() { /* paths other than rects are not recorded */ }
  lineTo() { /* idem */ }
  closePath() { /* idem */ }
  arc() { /* idem */ }
  clip() { if (this.path.length === 1) this.st.clips = [...this.st.clips, this.path[0]]; }
  fill() { /* no pixels */ }
  stroke() { /* no pixels */ }
  fillRect() { /* no pixels */ }
  strokeRect() { /* no pixels */ }
  clearRect() { /* no pixels */ }
  createLinearGradient() { return { addColorStop() { /* none */ } }; }
  measureText(s: string) { return { width: s.length * 10 }; }
  private text(op: TextCall['op'], s: string, x: number, y: number) {
    this.calls.push({ op, s, x, y, m: [...this.st.m] as M, clips: [...this.st.clips], lineJoin: this.st.lineJoin, miterLimit: this.st.miterLimit, lineWidth: this.st.lineWidth, gco: this.st.gco, ctx: this });
  }
  fillText(s: string, x: number, y: number) { this.text('fillText', s, x, y); }
  strokeText(s: string, x: number, y: number) { this.text('strokeText', s, x, y); }
  drawImage(img: { getContext?: () => Rec } | null) { this.images.push({ from: img?.getContext ? img.getContext() : null, m: [...this.st.m] as M, clips: [...this.st.clips] }); }
  /** A point of a call's local space on the device. */
  static at(c: TextCall, x: number, y: number): Pt { const m = c.m; return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
}

/** Whether p lies inside the convex quad q (either winding), with `tol` px to spare. */
export function inQuad(p: Pt, q: Pt[], tol = 0): boolean {
  let sign = 0;
  for (let i = 0; i < q.length; i++) {
    const a = q[i], b = q[(i + 1) % q.length], ex = b[0] - a[0], ey = b[1] - a[1], len = Math.hypot(ex, ey) || 1;
    const d = (ex * (p[1] - a[1]) - ey * (p[0] - a[0])) / len;
    if (Math.abs(d) <= tol) continue;
    const s = Math.sign(d);
    if (sign && s !== sign) return false;
    sign = s;
  }
  return true;
}

/** Put a recording OffscreenCanvas in place (layers drawn on are recorded into `log`); returns the undo. */
export function stubOffscreen(log: TextCall[]): () => void {
  const g = globalThis as { OffscreenCanvas?: unknown };
  const had = g.OffscreenCanvas;
  g.OffscreenCanvas = class {
    width: number; height: number; private ctx: Rec;
    constructor(w: number, h: number) { this.width = w; this.height = h; this.ctx = new Rec(w, h, log); (this.ctx as { canvas: unknown }).canvas = this; }
    getContext() { return this.ctx; }
  };
  return () => { g.OffscreenCanvas = had; };
}
