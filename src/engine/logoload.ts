/**
 * The logo's file (spec 8.10, R31): import and decode. Kept in the engine (CLAUDE.md: all drawing sits in src/engine/);
 * the app hands it a file and stores what it gets back. Nothing here leaves the phone.
 *
 * An SVG is cleaned (svg.ts) and its cleaned text kept. Any other picture the browser can read is kept as a PNG, with
 * its transparency, at a long edge of LOGO_EDGE at most.
 */
import type { Ctx } from './graphics/types';
import { cleanSvg, looksSvg, svgModel, LogoRefused, SVG_MAX_BYTES } from './svg';
import { pngColours, type LogoData } from './logo';

/** The long edge a PNG logo is kept at, at most (an L logo at A3 is about 1000 px wide). */
export const LOGO_EDGE = 4096;
/** The most bytes a picture logo may have before it is read (review R31 S4); an SVG's own limit is SVG_MAX_BYTES. */
export const LOGO_MAX_BYTES = 25 * 1024 * 1024;
/** The long edge a PNG's colours are read at. */
const READ_EDGE = 1024;

export type LogoFile = { kind: 'svg'; text: string; removed: number } | { kind: 'png'; blob: Blob; w: number; h: number };

function surface(w: number, h: number): { c: HTMLCanvasElement | OffscreenCanvas; ctx: Ctx } {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  return { c, ctx: c.getContext('2d', { willReadFrequently: true } as CanvasRenderingContext2DSettings) as Ctx };
}
async function pngOf(c: HTMLCanvasElement | OffscreenCanvas): Promise<Blob> {
  if ('convertToBlob' in c) return c.convertToBlob({ type: 'image/png' });
  return new Promise((ok, no) => (c as HTMLCanvasElement).toBlob((b) => (b ? ok(b) : no(new Error('encode failed'))), 'image/png'));
}

/** A file from the phone as the logo is kept. Throws if it is neither an SVG that draws something nor a picture the browser reads. */
export async function importLogo(file: Blob): Promise<LogoFile> {
  if (file.size > LOGO_MAX_BYTES) throw new LogoRefused('large');
  const head = await file.slice(0, 8192).text().catch(() => '');
  if (file.type === 'image/svg+xml' || looksSvg(head)) {
    if (file.size > SVG_MAX_BYTES) throw new LogoRefused('large');
    const { svg, removed } = cleanSvg(await file.text());
    svgModel(svg);
    return { kind: 'svg', text: svg, removed: removed.elements.length + removed.attributes.length };
  }
  const bmp = await createImageBitmap(file);
  try {
    const k = Math.min(1, LOGO_EDGE / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k)), { c, ctx } = surface(w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, w, h);
    return { kind: 'png', blob: await pngOf(c), w, h };
  } finally { bmp.close(); }
}

/** A kept SVG as a logo ready to draw (pure: the unit tests use it). */
export function svgLogo(id: string, text: string): LogoData {
  const m = svgModel(text);
  return { id, kind: 'svg', w: m.vb[2], h: m.vb[3], colours: m.colours, all: m.all.length ? m.all : m.colours, map: !m.gradient && m.colours.length > 0, svg: m, undrawn: m.undrawn };
}

/** A kept PNG decoded, with its colours read (spec 8.10: By colour offered only for at most four flat colours). */
export async function decodePng(id: string, blob: Blob): Promise<LogoData> {
  const img = await createImageBitmap(blob, { premultiplyAlpha: 'none' });
  const k = Math.min(1, READ_EDGE / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k)), { ctx } = surface(w, h);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, w, h);
  const c = pngColours(ctx.getImageData(0, 0, w, h).data, w, h);
  return { id, kind: 'png', w: img.width, h: img.height, colours: c.colours, all: c.all, map: c.flat, img };
}

/** A PNG logo from RGBA pixels (the tools' test PNG), as the app keeps and decodes one. */
export async function pngFromPixels(id: string, w: number, h: number, px: Uint8ClampedArray): Promise<LogoData> {
  const { c, ctx } = surface(w, h);
  ctx.putImageData(new ImageData(new Uint8ClampedArray(px), w, h), 0, 0);
  return decodePng(id, await pngOf(c));
}

// ---------------------------------------------------------------------------------------------------------------
// test logos (spec 9.4: "a test logo"), pure

/** A red and blue SVG logo: a mark of a ring and a bar in the first colour, four letter forms in the second. */
export function testSvg(a: string, b: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 100" width="340" height="100">
<path fill="${a}" fill-rule="evenodd" d="M50 6a44 44 0 1 0 0.01 0ZM50 20a30 30 0 1 1 -0.01 0Z"/>
<rect x="44" y="6" width="12" height="88" fill="${a}"/>
<g fill="${b}">
<path fill-rule="evenodd" d="M130 22a28 28 0 1 0 0.01 0ZM130 34a16 16 0 1 1 -0.01 0Z"/>
<path d="M170 22h26a16 16 0 0 1 4 31l14 25h-14l-12-23h-6v23h-12ZM182 34v10h13a5 5 0 0 0 0-10Z" fill-rule="evenodd"/>
<path d="M222 22h12v44h28v12h-40Z"/>
<path fill-rule="evenodd" d="M290 22h12l26 56h-13l-5-11h-29l-5 11h-13ZM296 38l-9 18h18Z"/>
</g>
</svg>`;
}

/** The same logo holding a script, a foreignObject, event attributes, an image and outside references (spec 8.10 cleaning). */
export function dirtySvg(a: string, b: string): string {
  return testSvg(a, b)
    .replace('<svg xmlns="http://www.w3.org/2000/svg"', '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" onload="alert(1)"')
    .replace('<g fill=', `<script type="text/javascript">alert('x')</script>
<style>@import url(https://example.com/x.css); .k{fill:url(https://example.com/p.svg#q)}</style>
<foreignObject x="0" y="0" width="10" height="10"><div xmlns="http://www.w3.org/1999/xhtml">hi</div></foreignObject>
<image href="https://example.com/x.png" x="0" y="0" width="10" height="10"/>
<use xlink:href="https://example.com/a.svg#b"/>
<a href="javascript:alert(2)"><rect class="k" fill="${b}" x="0" y="0" width="1" height="1" onclick="alert(3)"/></a>
<g onmouseover="alert(4)" fill=`);
}

/** A logo with a gradient: By colour is not offered for it (spec 8.10). */
export function gradientSvg(a: string, b: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><defs><linearGradient id="g"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect x="10" y="10" width="180" height="80" rx="20" fill="url(#g)"/></svg>`;
}

/**
 * A flat red and blue PNG logo on transparency, w x h, edges smoothed by 4 x 4 samples: a red disc with a blue bar across
 * it, and a blue block beside it, so its edges meet transparency and each other. RGBA. Pure.
 */
export function testPngPixels(w: number, h: number, a: [number, number, number], b: [number, number, number]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4), S = 4;
  const at = (x: number, y: number): 0 | 1 | 2 => {
    const u = x / h, v = y / h;
    if (u > 0.3 && u < 2.6 && v > 0.42 && v < 0.58) return 2;
    if (Math.hypot(u - 0.5, v - 0.5) < 0.45) return 1;
    if (u > 1.4 && u < 2.6 && v > 0.15 && v < 0.85 && !(u > 1.75 && u < 2.25 && v > 0.3 && v < 0.7)) return 2;
    return 0;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let na = 0, nb = 0;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = at(x + (i + 0.5) / S, y + (j + 0.5) / S); if (k === 1) na++; else if (k === 2) nb++; }
    const n = na + nb, o = (y * w + x) * 4;
    if (!n) continue;
    for (let c = 0; c < 3; c++) out[o + c] = Math.round((a[c] * na + b[c] * nb) / n);
    out[o + 3] = Math.round((255 * n) / (S * S));
  }
  return out;
}
