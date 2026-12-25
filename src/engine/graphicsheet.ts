/**
 * One library graphic drawn alone (row R22): for its contact sheet (`shots/graphics-<id>.jpg`, twelve cells across its
 * parameter extremes) and for timing a 1080 render of it. Drawing stays in the engine; the tools only ask for it.
 */
import { GRAPHICS, prepare } from './graphics';
import { clock } from './graphics/clock';
import type { Ctx } from './graphics/types';
import { mkGraphic } from './items';
import { rng, skip } from './rng';
import type { GraphicItem } from './scene';

/** Three colours do for most graphics; `more` names the rest where a sheet wants a graphic in its style's own (Vaporwave's bodies). */
export interface Roles3 { ground: string; ink: string; accent: string; more?: Record<string, string>; }

function item(name: string, params: Record<string, number>, P: Roles3, w: number, h: number, margin: number, seed: number): GraphicItem {
  const box = { x: margin, y: margin, w: w - 2 * margin, h: h - 2 * margin };
  // the extra keys let the other styles' graphics (sun, gradbars, stars) draw for the timing
  const C = { a: P.accent, accent: P.accent, ink: P.ink, bg: P.ground, ground: P.ground, b: P.ink, accent2: P.ink, accent3: P.ink, sky1: P.ground,
    // Vaporwave's second draw (spec 8.4)
    c: P.ink, chrome: P.ground, dark: P.ink, colour: P.accent, line: P.accent, tile: P.ink, core: P.ground, fill: P.ink, light: P.accent, deep: P.ink, window: P.ground, bar: P.accent, shade: P.ink, shadow: P.accent, ...P.more };
  return prepare(mkGraphic(name, box, seed, 0, C, Object.values(C), { W: w, mod: (w - 2 * margin) / 6, ...params }), GRAPHICS[name]);
}

/** The graphic on its ground at w x h, its box `margin` in from every edge. */
export function graphicCanvas(name: string, params: Record<string, number>, P: Roles3, w = 1080, h = 1440, margin = 72, seed = 11): HTMLCanvasElement | OffscreenCanvas {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = c.getContext('2d') as Ctx, g = item(name, params, P, w, h, margin, seed);
  ctx.fillStyle = P.ground;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath(); ctx.rect(g.box.x, g.box.y, g.box.w, g.box.h); ctx.clip();
  GRAPHICS[name].draw(ctx, g, skip(rng(g.seed), g.skip), clock(null));
  ctx.restore();
  return c;
}

/**
 * Milliseconds to draw the graphic once over a 1080 x 1920 box (the whole 9:16 canvas), median of `n` runs after one
 * warm-up, the pixels read back each time so the GPU work is counted.
 */
export function graphicTime(name: string, params: Record<string, number>, P: Roles3, n = 5): number {
  const w = 1080, h = 1920;
  const c = new OffscreenCanvas(w, h), ctx = c.getContext('2d', { willReadFrequently: true } as CanvasRenderingContext2DSettings) as Ctx;
  const g = item(name, params, P, w, h, 0, 11), out: number[] = [];
  for (let k = 0; k <= n; k++) {
    ctx.fillStyle = P.ground; ctx.fillRect(0, 0, w, h);
    const t0 = performance.now();
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    GRAPHICS[name].draw(ctx, g, skip(rng(g.seed), g.skip), clock(null));
    ctx.restore();
    ctx.getImageData(0, 0, 1, 1);
    if (k) out.push(performance.now() - t0);
  }
  return out.sort((a, b) => a - b)[Math.floor(out.length / 2)];
}
