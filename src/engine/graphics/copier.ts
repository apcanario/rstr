/**
 * The copier pass (Postmodern photocopy, spec 8.2): a pass over everything drawn so far, type included, as a
 * photocopier leaves it: raised contrast, grain, dust, faint horizontal streaks and dark edges. It reads the
 * canvas's pixels and writes them back, so it ignores the item's box and draws once per render. Port of the
 * spike's `photocopy`: the ideas, not the code. Deterministic from the graphic stream. The dark edges never reach
 * a text item (review R6 S3); grain, dust and contrast do, as texture.
 */
import { val } from './params';
import type { Graphic } from './types';
import { noiseAt } from '../rng';
import { letGo, viewOf } from '../view';

export const copier: Graphic = {
  name: 'copier',
  params: {
    grain: { min: 0.2, max: 1.6, def: 1 },           // noise, x the spike's
    streaks: { min: 0, max: 0.08, def: 0.03 },       // share of rows darkened as a streak
    edges: { min: 0, max: 1, def: 0.55 },            // chance of a dark edge on each side
    contrast: { min: 1, max: 1.3, def: 1.14 },
  },
  draw(ctx, g, r, _T) {
    // W, H: the whole export's pixels; the canvas may be one strip of it, from export row `top` (R16)
    const G = copier, cv = ctx.canvas, v = viewOf(ctx), W = v.W, H = v.H, top = v.top, rows = cv.height;
    if (!W || !H || !rows) return;
    const amt = val(g, G, 'grain'), stk = val(g, G, 'streaks'), pe = val(g, G, 'edges'), k = val(g, G, 'contrast');
    // sizes are shares of the canvas, so a preview and an export look alike
    const u = W / 1080;
    const streak = new Float32Array(H);
    for (let y = 0; y < H; y++) streak[y] = r() < stk ? -(8 + r() * 40) : 0;
    let eL = r() < pe ? W * (0.02 + r() * 0.05) : 0, eR = r() < pe ? W * (0.02 + r() * 0.05) : 0, eT = r() < pe * 0.7 ? H * (0.01 + r() * 0.025) : 0;
    // the dark edges stop short of the text (review R6 S3): g.keep holds the free distance from each side to the
    // nearest text quad, as shares of the page, set by the ground part from the finished Scene
    const kp = g.keep ?? { l: 1, r: 1, t: 1 };
    eL = Math.min(eL, Math.max(0, kp.l) * W); eR = Math.min(eR, Math.max(0, kp.r) * W); eT = Math.min(eT, Math.max(0, kp.t) * H);
    const s = ((r() * 4294967296) >>> 0) || 1;
    const y0 = Math.max(0, top), y1 = Math.min(H, top + rows);
    if (y1 <= y0) return;
    const im = ctx.getImageData(0, y0 - top, W, y1 - y0), d = im.data;
    const dust = 0.0014 / Math.max(0.25, u * u);
    for (let y = y0, i = 0; y < y1; y++) for (let x = 0; x < W; x++, i += 4) {
      const n = noiseAt(s, y * W + x);
      let v = (n - 0.5) * 70 * amt + streak[y];
      if (n > 1 - dust) v += 140; else if (n < dust) v -= 170;
      if (x < eL) v -= 255 * Math.pow(1 - x / eL, 1.4) * (0.5 + n);
      if (x > W - eR) v -= 255 * Math.pow(1 - (W - x) / eR, 1.4) * (0.5 + n);
      if (y < eT) v -= 255 * Math.pow(1 - y / eT, 1.4) * (0.5 + n);
      for (let c = 0; c < 3; c++) { const p = (d[i + c] - 128) * k + 128 + v; d[i + c] = p < 0 ? 0 : p > 255 ? 255 : p; }
    }
    ctx.putImageData(im, 0, y0 - top);
    letGo(d);
  },
};
