/**
 * The full-size preview (spec 10.1, row R28). At 1x the preview shows the stage's own pixels, which are the 1x
 * export's (review R16 M3, tested). Zoomed, the visible rows are drawn again at the zoomed size from the spec: the
 * design as an export of z times its size, rows [from, to) of it, so type and grain are drawn, never scaled up.
 *
 * The pixel passes of the finishes read whole rows of the export (./view), so a zoomed draw is a strip of full rows;
 * the preview shows the part of it that is on screen.
 */
import type { ExportDims } from './formats';
import type { Ctx } from './graphics/types';
import { BAND, renderRowsStepped } from './export';
import { browserMeasure, scene as sceneOf } from './index';
import type { Use } from './layout';
import type { Spec } from './spec';

/** Pinch zooms to this (spec 10.1). */
export const ZOOM_MAX = 4;
/** A zoom is drawn at a tenth of a step: 1, 1.1 … 4. */
export const zoomStep = (z: number): number => Math.min(ZOOM_MAX, Math.max(1, Math.round(z * 10) / 10));

/** The export of z times a design's size (scene px w x h): no bleed. */
export function zoomDims(w: number, h: number, z: number): ExportDims {
  const W = Math.round(w * z), H = Math.round(h * z);
  return { trimW: W, trimH: H, w: W, h: H, bleed: [0, 0, 0, 0] };
}

/** Rows of a zoomed draw: [from, to) widened to band lines. */
export function zoomRows(H: number, from: number, to: number): [number, number] {
  const y0 = Math.max(0, Math.floor(from / BAND) * BAND), y1 = Math.min(H, Math.max(y0 + 1, Math.ceil(to / BAND) * BAND));
  return [y0, y1];
}

export interface Zoomed { z: number; W: number; H: number; y0: number; y1: number; }

/**
 * Draw rows [from, to) (widened to band lines) of the design at z times its size onto `canvas`, which is resized to
 * the export's width and those rows. Drawn a band at a time with `step` awaited between bands, so a pinch or a pan is
 * answered while it draws (review R28 S3); `step` resolving false drops the job and leaves `canvas` as it was (null).
 */
export async function renderZoom(canvas: HTMLCanvasElement | OffscreenCanvas, spec: Spec, use: Use, z: number, from: number, to: number, step: () => Promise<boolean>): Promise<Zoomed | null> {
  const sc = sceneOf(spec, browserMeasure(), use), D = zoomDims(sc.w, sc.h, z);
  // a step between the layout and the first band, so back or a finger is answered between the two (bundle 11 S1)
  if (!(await step())) return null;
  const [y0, y1] = zoomRows(D.trimH, from, to);
  const d = await renderRowsStepped(spec, sc, D, y0, y1, step);
  if (!d) return null;
  if (canvas.width !== D.trimW) canvas.width = D.trimW;
  if (canvas.height !== y1 - y0) canvas.height = y1 - y0;
  const x = canvas.getContext('2d', { willReadFrequently: true } as CanvasRenderingContext2DSettings) as Ctx;
  x.putImageData(new ImageData(d as unknown as Uint8ClampedArray<ArrayBuffer>, D.trimW, y1 - y0), 0, 0);
  return { z, W: D.trimW, H: D.trimH, y0, y1 };
}

/** The stage's pixels onto the preview's canvas, byte for byte (no compositing, no resampling). */
export function mirror(dst: HTMLCanvasElement, src: HTMLCanvasElement): void {
  if (src.width < 1 || src.height < 1) return;
  if (dst.width !== src.width) dst.width = src.width;
  if (dst.height !== src.height) dst.height = src.height;
  const s = src.getContext('2d', { willReadFrequently: true } as CanvasRenderingContext2DSettings) as Ctx;
  const d = dst.getContext('2d', { willReadFrequently: true } as CanvasRenderingContext2DSettings) as Ctx;
  d.putImageData(s.getImageData(0, 0, src.width, src.height), 0, 0);
}
