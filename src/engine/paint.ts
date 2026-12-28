/** paint(ctx, scene, t): draws a Scene. No decisions, no randomness beyond the seeds the Scene carries. */
import { MASK } from '../data/palettes/system';
import { GRAPHICS } from './graphics';
import { drawMark } from './markdraw';
import { drawLogo } from './logodraw';
import { photoOf } from './photo';
import { clipSwell } from './photoswell';
import { isPanelCut, panelPath, panelPts } from './cuts';
import { isTreatment, treatColours, treatPixels, treatReach } from './treat';
import { clock, type Time } from './graphics/clock';
import type { Ctx } from './graphics/types';
import type { Quad } from './geom';
import { rng, skip } from './rng';
import { fontCss, type GraphicItem, type Item, type Paint, type RectItem, type Scene, type TextItem } from './scene';
import { banded, base, letGo, scaleOf, surfaceLike, viewOf } from './view';

function style(ctx: Ctx, p: Paint, size = 1): string | CanvasGradient {
  if (typeof p === 'string') return p;
  const k = p.em ? size : 1;
  const g = ctx.createLinearGradient(p.x0 * k, p.y0 * k, p.x1 * k, p.y1 * k);
  for (const [t, c] of p.stops) g.addColorStop(t, c);
  return g;
}
function place(ctx: Ctx, xf?: { x: number; y: number; rot: number }) {
  if (!xf) return;
  ctx.translate(xf.x, xf.y);
  ctx.rotate(xf.rot);
}

/** A rounded rectangle as arcs (no reliance on roundRect, which an older WebView lacks). */
function roundPath(ctx: Ctx, x: number, y: number, w: number, h: number, q: number) {
  ctx.moveTo(x + q, y);
  ctx.lineTo(x + w - q, y);
  ctx.arc(x + w - q, y + q, q, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - q);
  ctx.arc(x + w - q, y + h - q, q, 0, Math.PI / 2);
  ctx.lineTo(x + q, y + h);
  ctx.arc(x + q, y + h - q, q, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + q);
  ctx.arc(x + q, y + q, q, Math.PI, Math.PI * 1.5);
  ctx.closePath();
}

function paintRect(ctx: Ctx, it: RectItem) {
  ctx.save();
  place(ctx, it.xf);
  const r = it.r;
  if (it.round) {
    // Neo's pill (spec 8.3, R27): the one rounded form; its shadow, fill and outline share the radius
    const path = (x: number, y: number) => { ctx.beginPath(); roundPath(ctx, x, y, r.w, r.h, Math.min(it.round!, r.w / 2, r.h / 2)); };
    if (it.shadow) { ctx.fillStyle = it.shadow.fill; path(r.x + it.shadow.dx, r.y + it.shadow.dy); ctx.fill(); }
    ctx.fillStyle = style(ctx, it.fill);
    path(r.x, r.y); ctx.fill();
    if (it.stroke) { ctx.strokeStyle = it.stroke.colour; ctx.lineWidth = it.stroke.width; path(r.x, r.y); ctx.stroke(); }
    ctx.restore();
    return;
  }
  if (it.poly) {
    ctx.fillStyle = style(ctx, it.fill);
    ctx.beginPath();
    for (const p of it.poly) panelPath(ctx, p.map((v, i) => (i % 2 ? r.y + v * r.h : r.x + v * r.w)));
    ctx.fill();
    ctx.restore();
    return;
  }
  if (it.shadow) { ctx.fillStyle = it.shadow.fill; ctx.fillRect(r.x + it.shadow.dx, r.y + it.shadow.dy, r.w, r.h); }
  ctx.fillStyle = style(ctx, it.fill);
  ctx.fillRect(r.x, r.y, r.w, r.h);
  // square corners (spec 8.3: no rounded corner): a mitred outline
  if (it.stroke) { ctx.strokeStyle = it.stroke.colour; ctx.lineWidth = it.stroke.width; ctx.lineJoin = 'miter'; ctx.strokeRect(r.x, r.y, r.w, r.h); }
  ctx.restore();
}

/**
 * The scene rows a text item's drawing can reach, with room to spare: its box, a whole size more each way (glyphs
 * past the box, a turned item's corners), its outline, echoes and any pad. Only bands of a big render that meet
 * these rows are drawn for it (R16); skipping the rest changes nothing, as nothing of it lies there.
 */
export function textSpan(it: TextItem, pad: number): [number, number] {
  const ys = it.quad.map((p) => p[1]);
  const e = Math.max(0, ...(it.echoes ?? []).map((x) => Math.abs(x.dy))), r = it.size + pad + 2 * (it.stroke?.width ?? 0) + e + 8 + 2 * (it.glow?.blur ?? 0);
  return [Math.min(...ys) - r, Math.max(...ys) + r];
}

/**
 * Where a text item's inner outline is drawn (`stroke.inner`, Vaporwave's chrome title under Grain and Grunge; review R20
 * E1): cells in scene px, each with the inner width it takes. Set by finish.ts (`chromeCells`), which reads every cell of
 * the title on Clean; an item with no entry draws no inner outline, so the fill is never covered where it is not needed.
 */
export interface InnerCell { x: number; y: number; w: number; h: number; width: number; }
const innerCells = new WeakMap<TextItem, InnerCell[]>();
export const setInnerCells = (it: TextItem, cells: InnerCell[]): void => { innerCells.set(it, cells); };
export const innerCellsOf = (it: TextItem): InnerCell[] | undefined => innerCells.get(it);
function byWidth(cells: InnerCell[]): [number, InnerCell[]][] {
  const m = new Map<number, InnerCell[]>();
  for (const c of cells) if (c.width > 0) { const a = m.get(c.width); if (a) a.push(c); else m.set(c.width, [c]); }
  return [...m.entries()].sort((a, b) => a[0] - b[0]);
}

/** spread: grunge's ink spread (spec 7.1), an outline of the fill's own colour this many px wide at part strength. */
export function paintText(ctx: Ctx, it: TextItem, spread = 0) {
  banded(ctx, (c) => paintText1(c, it, spread), textSpan(it, spread));
}
function paintText1(ctx: Ctx, it: TextItem, spread: number) {
  // the chrome title's inner outline (review R20 E1): the cells it is drawn in, clipped in scene px (T0: before place)
  const cells = it.stroke?.inner ? innerCells.get(it) : undefined, T0 = cells?.length && typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
  ctx.save();
  place(ctx, it.xf);
  ctx.font = fontCss(it.font, it.size);
  (ctx as any).letterSpacing = it.tracking + 'px';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  for (const r of it.runs) {
    if (!r.s) continue;
    const sx = r.sx ?? 1, sy = r.sy ?? 1;
    if (it.glow && !it.hollow) {
      // the light first: the letters once more, with a soft shadow of the glow's colour, twice
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.scale(sx, sy);
      ctx.fillStyle = ctx.strokeStyle = ctx.shadowColor = it.glow.colour;
      ctx.lineJoin = 'round';
      ctx.lineWidth = (2 * (it.stroke?.width ?? 0)) / Math.min(sx, sy);
      for (const k of [1, 0.4]) { ctx.shadowBlur = it.glow.blur * k * scaleOf(ctx); if (it.stroke) ctx.strokeText(r.s, 0, 0); else ctx.fillText(r.s, 0, 0); }
      ctx.restore();
    }
    if (it.echoes?.length) {
      // the echoes first, under the run. A split line's cut (Brutalist) clips the run only, never its repeats, which lie
      // down the page past the cut (review R26 E1); any other clip (Postmodern's cut by the page's side) clips them too
      ctx.save();
      if (it.clip && it.lineFill !== 'split') { ctx.beginPath(); ctx.rect(it.clip.x, it.clip.y, it.clip.w, it.clip.h); ctx.clip(); }
      ctx.translate(r.x, r.y);
      ctx.scale(sx, sy);
      for (const e of it.echoes) {
        if (e.outline) {
          // an outlined echo (Brutalist's repeats, R26): an outside stroke, not filled
          outsideStroke(ctx, r.s, e.dx / sx, e.dy / sy, e.outline / Math.min(sx, sy), style(ctx, e.paint, it.size));
          continue;
        }
        if (e.halo && it.stroke) {
          ctx.lineWidth = (2 * it.stroke.width) / Math.min(sx, sy);
          ctx.lineJoin = 'round';
          ctx.strokeStyle = style(ctx, e.halo, it.size);
          ctx.strokeText(r.s, e.dx / sx, e.dy / sy);
        }
        ctx.fillStyle = style(ctx, e.paint, it.size);
        ctx.fillText(r.s, e.dx / sx, e.dy / sy);
      }
      ctx.restore();
    }
    ctx.save();
    if (it.clip) { ctx.beginPath(); ctx.rect(it.clip.x, it.clip.y, it.clip.w, it.clip.h); ctx.clip(); }
    ctx.translate(r.x, r.y);
    ctx.scale(sx, sy);
    if (it.hollow && it.stroke) {
      // a hollow line (Brutalist's outline fill, R26): the stroke alone, outside the contours (review R26 S1)
      outsideStroke(ctx, r.s, 0, 0, it.stroke.width / Math.min(sx, sy), style(ctx, it.stroke.paint, it.size));
      ctx.restore();
      continue;
    }
    if (it.stroke) {
      // an outline drawn under the fill at twice the width: only its outer half shows, so overlapping
      // contours inside a glyph never show as lines
      ctx.lineWidth = (2 * it.stroke.width) / Math.min(sx, sy);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = style(ctx, it.stroke.paint, it.size);
      ctx.strokeText(r.s, 0, 0);
    }
    if (spread > 0) {
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * 0.45;
      ctx.lineWidth = (2 * spread) / Math.min(sx, sy);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = style(ctx, it.fill, it.size);
      ctx.strokeText(r.s, 0, 0);
      ctx.globalAlpha = a;
    }
    ctx.fillStyle = style(ctx, it.fill, it.size);
    ctx.fillText(r.s, 0, 0);
    if (cells?.length && T0 && it.stroke) {
      // the stroke's inner part (R20, review R20 E1): over the fill, centred on the contours, so it reaches no further out
      // than the outline; only in the cells chromeCells chose, each at its own width (clipped in scene px)
      const m = ctx.getTransform();
      for (const [w, cs] of byWidth(cells)) {
        ctx.save();
        ctx.setTransform(T0);
        ctx.beginPath();
        for (const c of cs) ctx.rect(c.x, c.y, c.w, c.h);
        ctx.clip();
        ctx.setTransform(m);
        ctx.lineWidth = (2 * Math.min(w, it.stroke.inner ?? 0, it.stroke.width)) / Math.min(sx, sy);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = style(ctx, it.stroke.paint, it.size);
        ctx.strokeText(r.s, 0, 0);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  (ctx as any).letterSpacing = '0px';
  ctx.restore();
}

/**
 * The join of an outlined line's stroke (review R26 E2): mitred, as Brutalist has no rounded corner, but a mitre longer
 * than this many half widths is bevelled, so a sharp vertex draws no spike past the stroke's width. A right angle
 * (ratio 1.414) stays sharp.
 */
export const OUTLINE_MITER = 1.42;
const outlineLayers = new Map<string, Ctx>();
function outlineLayer(ctx: Ctx): Ctx | null {
  const c = ctx.canvas as { width?: number; height?: number } | undefined;
  if (!c?.width || !c.height) return null;
  const k = `${c.width}x${c.height}`;
  let L = outlineLayers.get(k);
  if (!L) {
    try { L = surfaceLike(ctx, false); } catch { return null; }
    if (outlineLayers.size >= 3) outlineLayers.clear();
    outlineLayers.set(k, L);
  }
  return L;
}
/**
 * An outside stroke (review R26 S1): `lw` wide (local units), all of it outside the glyphs' contours, so a face built
 * from overlapping contours draws no line inside its letters. Drawn on a layer as a stroke twice as wide with the
 * glyphs cut out, then laid on ctx (its clip, alpha and blend apply). ctx's transform, font and spacing are used.
 * With no layer to draw on, the stroke is centred on the contours.
 */
function outsideStroke(ctx: Ctx, s: string, x: number, y: number, lw: number, paint: string | CanvasGradient) {
  const L = outlineLayer(ctx);
  const setUp = (c: Ctx, w: number) => {
    c.lineWidth = w;
    c.lineJoin = 'miter';
    c.miterLimit = OUTLINE_MITER;
    c.strokeStyle = paint;
  };
  if (!L) { ctx.save(); setUp(ctx, lw); ctx.strokeText(s, x, y); ctx.restore(); return; }
  L.save();
  L.setTransform(1, 0, 0, 1, 0, 0);
  L.globalCompositeOperation = 'source-over';
  L.globalAlpha = 1;
  L.clearRect(0, 0, L.canvas.width, L.canvas.height);
  const m = ctx.getTransform();
  L.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
  L.font = ctx.font;
  (L as any).letterSpacing = (ctx as any).letterSpacing;
  L.textBaseline = ctx.textBaseline;
  L.textAlign = ctx.textAlign;
  setUp(L, 2 * lw);
  L.strokeText(s, x, y);
  L.globalCompositeOperation = 'destination-out';
  L.fillStyle = MASK;   // any opaque colour: destination-out keeps only the stroke outside the glyphs
  L.fillText(s, x, y);
  L.restore();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(L.canvas as CanvasImageSource, 0, 0);
  ctx.restore();
}

/** A text item's glyphs (and echoes) in the mask colour, grown by pad px all round: what a knock-out or a finish's ring reads. */
export function knockText(ctx: Ctx, it: TextItem, pad: number) {
  banded(ctx, (c) => knockText1(c, it, pad), textSpan(it, pad));
}
function knockText1(ctx: Ctx, it: TextItem, pad: number) {
  ctx.save();
  place(ctx, it.xf);
  // a split line's part (Brutalist, R26) keeps to its own side of the cut: past it lies the other part's ink, not what
  // is behind the text (the finish guard read it as background and put the whole title back)
  ctx.font = fontCss(it.font, it.size);
  (ctx as any).letterSpacing = it.tracking + 'px';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = MASK;
  ctx.strokeStyle = MASK;
  ctx.lineJoin = 'round';
  const split = it.lineFill === 'split' && it.clip;
  for (const r of it.runs) {
    if (!r.s) continue;
    const sx = r.sx ?? 1, sy = r.sy ?? 1;
    // the echoes are not cut by a split's clip (review R26 E1): only the run is
    // the run first, then its echoes: the order every knock-out was drawn in before R26's review (finish pixels hold)
    for (const [offs, cut] of [[[{ dx: 0, dy: 0, outline: undefined as number | undefined }], !!split], [it.echoes ?? [], false]] as const) {
      if (!offs.length) continue;
      ctx.save();
      if (cut && it.clip) { ctx.beginPath(); ctx.rect(it.clip.x - 2 * pad, it.clip.y, it.clip.w + 4 * pad, it.clip.h); ctx.clip(); }
      ctx.translate(r.x, r.y);
      ctx.scale(sx, sy);
      for (const o of offs) {
        // an outlined echo reaches its whole stroke past the glyphs (an outside stroke)
        ctx.lineWidth = (2 * pad + 2 * ((o.outline ?? 0) || (it.stroke?.width ?? 0))) / Math.min(sx, sy);
        ctx.fillText(r.s, o.dx / sx, o.dy / sy);
        ctx.strokeText(r.s, o.dx / sx, o.dy / sy);
      }
      ctx.restore();
    }
  }
  (ctx as any).letterSpacing = '0px';
  ctx.restore();
}

function quadPath(ctx: Ctx, q: Quad) {
  ctx.moveTo(q[0][0], q[0][1]);
  for (let i = 1; i < q.length; i++) ctx.lineTo(q[i][0], q[i][1]);
  ctx.closePath();
}

function layer(w: number, h: number): Ctx | null {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h).getContext('2d');
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d'); }
  return null;
}

function paintGraphic(ctx: Ctx, it: GraphicItem, scene: Scene, t: Time | null, noLayer = false, more: GraphicItem[] = []) {
  // a mark (spec 7.2) is drawn by the marks layer, not the graphics library
  // the photo (spec 8.9) is drawn from the picture the app registered, covering its box
  // the logo (spec 8.10) is drawn from the logo the app registered: an SVG as vector, a PNG from its pixels
  const G = it.name === 'mark' ? { draw: (c: Ctx, g: GraphicItem, r: ReturnType<typeof rng>) => drawMark(c, g, r) } : it.name === 'photo' ? { draw: drawPhoto } : it.name === 'logo' ? { draw: drawLogo } : GRAPHICS[it.name];
  if (!G) return;
  const T = clock(t);
  const run = (c: Ctx) => {
    if (!it.mirror && !it.flip) { half(c, 0); return; }
    if (it.flip) { half(c, 2); return; }
    half(c, 1);
    half(c, 3);
  };
  // 0: as it is; 1: its left half; 2: reflected; 3: its left half reflected (spec 8.16, the centred family)
  const half = (c: Ctx, as: 0 | 1 | 2 | 3) => {
    c.save();
    place(c, it.frame);
    const b = it.box, mid = b.x + b.w / 2;
    if (as) {
      if (as > 1) { c.translate(2 * mid, 0); c.scale(-1, 1); }
      if (as !== 2) {
        // where the axis falls inside a pixel, each half reaches one pixel past it, or a light line would stand there
        const m = c.getTransform(), k = Math.hypot(m.a, m.b) || 1, at = m.a * mid + m.e, over = Math.abs(at - Math.round(at)) < 1e-3 ? 0 : 1 / k;
        c.beginPath(); c.rect(b.x - 2, b.y - 2, b.w / 2 + 2 + over, b.h + 4); c.clip();
      }
    }
    if (it.cut === 'swell') clipSwell(c, it);
    else {
      c.beginPath();
      if (isPanelCut(it.cut)) panelPath(c, panelPts(it.cut, b));
      else if (it.cut === 'disc') c.arc(b.x + b.w / 2, b.y + b.h / 2, Math.min(b.w, b.h) / 2, 0, Math.PI * 2);
      else c.rect(b.x, b.y, b.w, b.h);
      c.clip();
    }
    if (it.plate) { c.fillStyle = it.plate; c.fillRect(b.x, b.y, b.w, b.h); }
    place(c, it.xf);
    G.draw(c, it, skip(rng(it.seed), it.skip), T);
    c.restore();
  };
  if (!it.avoid?.length) { run(ctx); return; }
  const bare = (c: Ctx, g: GraphicItem) => paintGraphic(c, { ...g, avoid: undefined }, scene, t);
  // draw on a layer, cut the text holes out, then lay it down (the layer is the canvas's size and view: R16)
  const L = noLayer ? null : (() => { try { return surfaceLike(ctx); } catch { return null; } })();
  if (!L) {
    // no layer to cut from: clip the whole canvas minus every avoided box (even-odd), so nothing lies behind the text
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, scene.w, scene.h);
    for (const q of it.avoid) quadPath(ctx, q);
    ctx.clip('evenodd');
    run(ctx);
    for (const g of more) bare(ctx, g);
    ctx.restore();
    return;
  }
  run(L);
  for (const g of more) bare(L, g);
  L.save();
  L.globalCompositeOperation = 'destination-out';
  if (it.knock) {
    // cut each glyph out with a halo of knock.pad px: the graphic shows between letters, never on them
    for (const i of it.knock.glyphs) {
      const t = scene.items[i];
      if (t && t.kind === 'text') knockText(L, t, it.knock.pad);
    }
    L.fillStyle = MASK;
    for (const q of it.knock.boxes) { L.beginPath(); quadPath(L, q); L.fill(); }
  } else {
    L.fillStyle = MASK;
    for (const q of it.avoid) { L.beginPath(); quadPath(L, q); L.fill(); }
  }
  L.restore();
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(L.canvas as CanvasImageSource, 0, 0);
  ctx.restore();
  letGo(L);
}

/**
 * Treated pictures kept for the next paint of the same design (a finish paints a Scene more than once): the stage and
 * the Style tab's four tiles make five per Shuffle, so six (review R15 M2).
 */
export const TREATED_KEEP = 6;
const treated = new Map<string, CanvasImageSource>();
/** Forget the kept layers and pictures of more than `area` pixels: those of a big export, which nothing draws again. */
export function dropBig(area: number): void {
  for (const m of [outlineLayers, treated] as Map<string, Ctx | CanvasImageSource>[]) for (const [k, x] of m) {
    const c = ('canvas' in x ? x.canvas : x) as { width: number; height: number };
    if (c.width * c.height > area) { m.delete(k); c.width = 0; c.height = 0; }
  }
}
/** Forget every kept treated picture (review R15 S2, M3: the determinism check and the timing treat afresh). */
export const clearTreated = (): void => treated.clear();
/** How many treated pictures are kept (tests). */
export const treatedKept = (): number => treated.size;

/**
 * The photo's box as its treatment draws it (spec 8.9, R15): the picture drawn into a canvas of the box's size in
 * device pixels (`s` per scene px), the treatment applied to those pixels, so a halftone screen or a dither pixel has
 * the same size on the poster at any scale. `fresh`: skip the kept copies (the timing). Null where there is no
 * picture or no canvas.
 */
export function treatedBox(g: GraphicItem, s: number, fresh = false): CanvasImageSource | null {
  const p = photoOf(String(g.params.id)), P = g.params as Record<string, number>, b = g.box;
  if (!p?.img) return null;
  const w = Math.max(1, Math.ceil(b.w * s)), h = Math.max(1, Math.ceil(b.h * s));
  const key = JSON.stringify([g.params, treatColours(g), s, b]);
  const kept = fresh ? undefined : treated.get(key);
  if (kept) { treated.delete(key); treated.set(key, kept); return kept; }
  const L = layer(w, h);
  if (!L) return null;
  L.imageSmoothingEnabled = true;
  L.imageSmoothingQuality = 'high';
  L.drawImage(p.img, (P.x - b.x) * s, (P.y - b.y) * s, P.w * s, P.h * s);
  const im = L.getImageData(0, 0, w, h);
  treatPixels(im.data, w, h, g.params, treatColours(g), s);
  L.putImageData(im, 0, 0);
  letGo(im.data);
  const out = L.canvas as CanvasImageSource;
  if (!fresh) {
    treated.set(key, out);
    while (treated.size > TREATED_KEEP) treated.delete(treated.keys().next().value as string);
  }
  return out;
}

/**
 * The photo's box in its treatment, straight on the canvas's pixel grid (R16): where the photo is not turned, the
 * treatment runs on the canvas pixels the box covers, from its origin's pixel, at the canvas's scale, so a 2x or 3x
 * export treats the photo at that size and a strip of a big render treats only its own rows (plus the rows a
 * halftone cell reads), exactly as the same rows of the whole. Null where the photo is turned (then treatedBox) or
 * nothing of the box is on the canvas.
 */
function treatedOnGrid(c: Ctx, g: GraphicItem, p: { img?: CanvasImageSource }): { img: CanvasImageSource; x: number; y: number; sy: number; h: number; w: number } | null | 'turned' {
  const m = c.getTransform();
  if (Math.abs(m.b) > 1e-9 || Math.abs(m.c) > 1e-9 || m.a <= 0 || m.d <= 0) return 'turned';
  const v = viewOf(c), cw = c.canvas.width, ch = c.canvas.height, b = g.box, P = g.params as Record<string, number>;
  const bx0 = b.x * m.a + m.e, by0 = b.y * m.d + m.f, bx1 = (b.x + b.w) * m.a + m.e, by1 = (b.y + b.h) * m.d + m.f;
  const X0 = Math.floor(bx0), Y0 = Math.floor(by0);
  // what shows: the box on this canvas; what the export holds of the box (rows in canvas px)
  const ex0 = 0, ex1 = cw, ey0 = -v.top, ey1 = v.H - v.top;
  const sx0 = Math.max(X0, ex0), sx1 = Math.min(Math.ceil(bx1), ex1), ry0 = Math.max(Y0, 0), ry1 = Math.min(Math.ceil(by1), ch);
  if (sx1 <= sx0 || ry1 <= ry0) return null;
  const s = m.a, { margin, align } = treatReach(g.params, s);
  let wy0 = Math.max(Y0, ey0, ry0 - margin);
  wy0 = Y0 + Math.floor((wy0 - Y0) / align) * align;
  const wy1 = Math.min(Math.ceil(by1), ey1, ry1 + margin), w = sx1 - sx0, h = wy1 - wy0;
  const key = JSON.stringify([g.params, treatColours(g), s, m.d, b, sx0, wy0 + v.top, w, h, X0, Y0 + v.top]);
  let T = treated.get(key);
  if (T) { treated.delete(key); treated.set(key, T); }
  else {
    const L = layer(w, h);
    if (!L) return null;
    L.imageSmoothingEnabled = true;
    L.imageSmoothingQuality = 'high';
    L.setTransform(m.a, 0, 0, m.d, m.e - sx0, m.f - wy0);
    L.drawImage(p.img!, P.x, P.y, P.w, P.h);
    L.setTransform(1, 0, 0, 1, 0, 0);
    const im = L.getImageData(0, 0, w, h);
    treatPixels(im.data, w, h, g.params, treatColours(g), s, { ox: sx0 - X0, oy: wy0 - Y0, x0: sx0 - X0, x1: sx1 - X0, y0: Math.max(Y0, ey0) - Y0, y1: Math.min(Math.ceil(by1), ey1) - Y0 });
    L.putImageData(im, 0, 0);
    letGo(im.data);
    T = L.canvas as CanvasImageSource;
    treated.set(key, T);
    while (treated.size > TREATED_KEEP) treated.delete(treated.keys().next().value as string);
  }
  return { img: T, x: sx0, y: ry0, sy: ry0 - wy0, h: ry1 - ry0, w };
}

/** The photo in its cover rect, in its treatment; a photo not registered (still loading, or gone) draws as a plain plate of the ground. */
function drawPhoto(c: Ctx, g: GraphicItem) {
  const p = photoOf(String(g.params.id)), P = g.params as Record<string, number>;
  if (!p?.img) { c.fillStyle = g.colours.missing; c.fillRect(g.box.x, g.box.y, g.box.w, g.box.h); return; }
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  if (isTreatment(g.params.treat) && g.params.treat !== 'colour') {
    const on = treatedOnGrid(c, g, p);
    if (on === null) return;
    if (on !== 'turned') {
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(on.img, 0, on.sy, on.w, on.h, on.x, on.y, on.w, on.h);
      c.restore();
      return;
    }
    const m = c.getTransform(), s = Math.hypot(m.a, m.b) || 1;
    const T = treatedBox(g, s);
    if (T) { c.drawImage(T, g.box.x, g.box.y, g.box.w, g.box.h); return; }
  }
  c.drawImage(p.img, P.x, P.y, P.w, P.h);
}

export interface PaintOpts {
  /** Paint no text items (the knock proof reads what lies under the text). */
  noText?: boolean;
  /** Paint only the items this keeps (the two passes of a finish, spec 7.1); indices stay those of the Scene. */
  only?: (it: Item) => boolean;
  /** Do not fill the ground first (a second pass over what is already painted). */
  noGround?: boolean;
  /** Grunge's ink spread on type, px (spec 7.1). */
  spread?: number;
  /** Take the no-layer path for knock-outs, as on a platform without offscreen canvases. */
  noLayer?: boolean;
}

export function paint(ctx: Ctx, scene: Scene, t: Time | null = null, o: PaintOpts = {}) {
  // the canvas's base transform: scene px to the export's px (R16; identity on a 1x canvas); in bands at export sizes
  base(ctx);
  banded(ctx, (c) => paint1(c, scene, t, o));
  base(ctx);
}
function paint1(ctx: Ctx, scene: Scene, t: Time | null, o: PaintOpts) {
  base(ctx);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  if (!o.noGround) {
    ctx.fillStyle = scene.ground;
    ctx.fillRect(0, 0, scene.w, scene.h);
  }
  for (let i = 0; i < scene.items.length; i++) {
    const it = scene.items[i];
    if (o.only && !o.only(it)) continue;
    if (it.kind === 'rect') paintRect(ctx, it);
    else if (it.kind === 'text') { if (!o.noText) paintText(ctx, it, o.spread ?? 0); }
    else {
      // the graphics after it that share its layer
      const more: GraphicItem[] = [];
      if (it.joined && it.avoid?.length) for (let n = scene.items[i + 1]; n?.kind === 'graphic' && n.joined && n.avoid === it.avoid && !(o.only && !o.only(n)); n = scene.items[i + 1]) { more.push(n); i++; }
      paintGraphic(ctx, it, scene, t, o.noLayer, more);
    }
  }
}
