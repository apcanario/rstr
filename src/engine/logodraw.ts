/**
 * Drawing the logo (spec 8.10, R31). An SVG is drawn as vector: its shapes as paths under the canvas's transform, so an
 * export at any size (A3 included) draws its edges at that size. A PNG is drawn like a photo, from its pixels. One
 * colour paints every visible pixel in one colour and keeps its transparency; By colour maps each of its own colours.
 */
import type { Ctx } from './graphics/types';
import type { GraphicItem } from './scene';
import { forgetLogo, logoOf, logosToRelease, nearestColour, registeredLogoData, type LogoData } from './logo';
import { parseHex } from './colour';
import { I6, type M6, type SvgModel, type SvgPaint } from './svg';

const paths = new WeakMap<SvgModel, Map<string, Path2D>>();
function pathOf(m: SvgModel, d: string): Path2D {
  let k = paths.get(m);
  if (!k) { k = new Map(); paths.set(m, k); }
  let p = k.get(d);
  if (!p) { p = new Path2D(d); k.set(d, p); }
  return p;
}
const dm = (m: M6) => new DOMMatrix(m);
/** A colour with an alpha, as 8-digit hex (no colour literal: the digits are made here). */
const withAlpha = (hex: string, a: number) => hex.slice(0, 7) + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');

/** The colour a flat colour of the logo is drawn in: as uploaded, the one colour, or its mapped colour. */
function recolour(hex: string, mode: string, colours: Record<string, string>): string {
  if (mode === 'one') return colours.one ?? hex;
  if (mode === 'map') return colours[hex] ?? hex;
  return hex;
}

function styleOf(c: Ctx, p: SvgPaint, mode: string, colours: Record<string, string>): { style: string | CanvasGradient; a: number; X: M6 | null } {
  if (p.kind === 'flat') return { style: recolour(p.hex, mode, colours), a: p.a, X: null };
  const g = p.kind === 'linear' ? c.createLinearGradient(p.c[0], p.c[1], p.c[2], p.c[3]) : c.createRadialGradient(p.c[3], p.c[4], 0, p.c[0], p.c[1], Math.max(1e-6, p.c[2]));
  for (const s of p.stops) g.addColorStop(s.at, withAlpha(recolour(s.hex, mode, colours), s.a));
  return { style: g, a: 1, X: p.m };
}

/** The SVG's shapes in rect r (the view box mapped onto it; r has the view box's aspect). */
export function drawSvg(c: Ctx, m: SvgModel, r: { x: number; y: number; w: number; h: number }, mode: string, colours: Record<string, string>): void {
  if (typeof Path2D === 'undefined') return;
  const [vx, vy, vw, vh] = m.vb, kx = r.w / vw, ky = r.h / vh;
  const B = c.getTransform().multiply(dm([kx, 0, 0, ky, r.x - vx * kx, r.y - vy * ky]));
  for (const s of m.shapes) {
    c.save();
    for (const cl of s.clips) { c.setTransform(B.multiply(dm(cl.m))); c.clip(pathOf(m, cl.d), cl.rule); }
    const T = B.multiply(dm(s.m)), p = pathOf(m, s.d);
    if (s.fill) {
      const st = styleOf(c, s.fill, mode, colours);
      c.globalAlpha = s.op * s.fo * st.a;
      if (st.X) {
        // a gradient: drawn in its own space (the shape's bounds where in bounding-box units, then its transform)
        const [bx, by, bw, bh] = s.box, bb: M6 = s.fill.kind !== 'flat' && s.fill.bbox ? [bw || 1, 0, 0, bh || 1, bx, by] : I6;
        const X = dm(bb).multiply(dm(st.X));
        if (Math.abs(X.a * X.d - X.b * X.c) > 1e-12) {
          const q = new Path2D();
          q.addPath(p, X.inverse());
          c.setTransform(T.multiply(X));
          c.fillStyle = st.style;
          c.fill(q, s.rule);
        }
      } else {
        c.setTransform(T);
        c.fillStyle = st.style;
        c.fill(p, s.rule);
      }
    }
    if (s.stroke) {
      // a gradient stroke is drawn in the colour of its middle stop
      const sp: SvgPaint = s.stroke.kind === 'flat' ? s.stroke : { kind: 'flat', hex: s.stroke.stops[Math.floor(s.stroke.stops.length / 2)].hex, a: s.stroke.stops[Math.floor(s.stroke.stops.length / 2)].a };
      const st = styleOf(c, sp, mode, colours);
      c.setTransform(T);
      c.globalAlpha = s.op * s.so * st.a;
      c.strokeStyle = st.style;
      c.lineWidth = s.sw;
      c.lineCap = (['butt', 'round', 'square'].includes(s.cap) ? s.cap : 'butt') as CanvasLineCap;
      c.lineJoin = (['miter', 'round', 'bevel'].includes(s.join) ? s.join : 'miter') as CanvasLineJoin;
      c.miterLimit = s.miter;
      c.setLineDash(s.dash.length % 2 ? [...s.dash, ...s.dash] : s.dash);
      c.stroke(p);
    }
    c.restore();
  }
}

/** Recoloured copies of PNG logos, by logo, colours and size (a finish paints a Scene more than once). */
const tinted = new Map<string, { id: string; img: CanvasImageSource }>();
const TINT_KEEP = 6;
/** Drop every tinted copy (`id` absent), or those of one logo (the smoke's determinism read, review R31 M6; the release). */
export function clearTints(id?: string): void {
  for (const [k, v] of [...tinted]) if (id === undefined || v.id === id) tinted.delete(k);
}
/** How many tinted copies are kept (the smoke's release read). */
export const tintCount = (): number => tinted.size;
/**
 * Release every decoded logo but those in `keep` and the held ones, with their tinted copies (review R31 S6, as
 * `releasePhotos`). A released logo is read from the phone again when a design needs it.
 */
export function releaseLogos(keep: Iterable<string | null | undefined>): string[] {
  const gone = logosToRelease(registeredLogoData(), keep);
  for (const id of gone) {
    const d = logoOf(id);
    forgetLogo(id);
    clearTints(id);
    if (d?.img && 'close' in d.img && typeof d.img.close === 'function') d.img.close();
  }
  return gone;
}
/**
 * A PNG logo as uploaded, or with every pixel painted in one colour (alpha kept), or each pixel in the colour its nearest flat colour
 * maps to; at the size it is drawn (`dw` x `dh` device px, at most the stored size: review R31 S6), not the stored size.
 */
export function tintedPng(d: LogoData, mode: 'original' | 'one' | 'map', colours: Record<string, string>, dw = d.w, dh = d.h): CanvasImageSource | null {
  if (!d.img) return null;
  const w = Math.max(1, Math.round(Math.min(d.w, dw))), h = Math.max(1, Math.round(Math.min(d.h, dh)));
  const key = JSON.stringify([d.id, mode, colours, w, h]);
  const kept = tinted.get(key);
  if (kept) return kept.img;
  const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const x = cv.getContext('2d', { willReadFrequently: true } as CanvasRenderingContext2DSettings) as Ctx | null;
  if (!x) return null;
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = 'high';
  x.drawImage(d.img, 0, 0, w, h);
  const im = x.getImageData(0, 0, w, h), px = im.data;
  if (mode === 'original') { /* the copy at the drawn size only: drawn through the same resampling as a recoloured one */ }
  else if (mode === 'one') {
    const [r, g, b] = parseHex(colours.one);
    for (let i = 0; i < px.length; i += 4) { px[i] = r; px[i + 1] = g; px[i + 2] = b; }
  } else {
    const from = d.colours.map(parseHex), to = d.colours.map((c) => parseHex(colours[c] ?? c));
    for (let i = 0; i < px.length; i += 4) {
      if (!px[i + 3]) continue;
      const k = nearestColour(px[i], px[i + 1], px[i + 2], from);
      px[i] = to[k][0]; px[i + 1] = to[k][1]; px[i + 2] = to[k][2];
    }
  }
  x.putImageData(im, 0, 0);
  tinted.set(key, { id: d.id, img: cv as CanvasImageSource });
  while (tinted.size > TINT_KEEP) tinted.delete(tinted.keys().next().value as string);
  return cv as CanvasImageSource;
}

/** The logo item (paint's `logo` graphic): the logo in its rect, in its colours. Not registered (still loading, or gone): nothing. */
export function drawLogo(c: Ctx, g: GraphicItem): void {
  const d = logoOf(String(g.params.id));
  if (!d) return;
  const P = g.params as Record<string, number>, r = { x: P.x, y: P.y, w: P.w, h: P.h }, mode = String(g.params.mode);
  if (d.kind === 'svg' && d.svg) { drawSvg(c, d.svg, r, mode, g.colours); return; }
  // tinted at the size it is drawn on the device (the canvas's scale times its rect), so an S logo on a phone is not a 4096 px copy
  const T = c.getTransform(), sx = Math.hypot(T.a, T.b), sy = Math.hypot(T.c, T.d);
  // as uploaded it is drawn from a copy at the same size, so its transparency matches a recoloured one pixel for pixel
  const src = tintedPng(d, mode === 'one' || mode === 'map' ? mode : 'original', mode === 'one' || mode === 'map' ? g.colours : {}, Math.ceil(r.w * sx), Math.ceil(r.h * sy));
  if (!src) return;
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(src, r.x, r.y, r.w, r.h);
}

/**
 * The Logo page's small copy (spec 10.3): the logo fitted into a canvas `w` x `h` device px, in the colours the design
 * draws it in (`g`, the Scene's logo item) or as uploaded. The page's checks show its transparency.
 */
export function logoThumb(canvas: HTMLCanvasElement, id: string, w: number, h: number, g?: GraphicItem): void {
  const d = logoOf(id), W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h));
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const c = canvas.getContext('2d') as Ctx | null;
  if (!c) return;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, W, H);
  if (!d) return;
  const k = Math.min((W * 0.86) / d.w, (H * 0.8) / d.h), r = { x: (W - d.w * k) / 2, y: (H - d.h * k) / 2, w: d.w * k, h: d.h * k };
  const item = { params: { id, mode: g?.params.mode ?? 'original', ...r }, colours: g?.colours ?? {} } as unknown as GraphicItem;
  drawLogo(c, item);
}
