/**
 * Cut-outs (spec 8.17, R37; the `scraps` of the spec, whose name Vaporwave's scraps of pattern have): pieces of printed paper, cut
 * or torn, laid over one another in their box, the largest first. A piece is a flat tint, a coarse halftone that runs from full to
 * nothing, or a clipping of lines of newsprint. Colours: a, ink, bg (the paper). Flat: no shadow, no edge light. Nothing leaves the box (tested).
 */
import type { Rect } from '../geom';
import type { Rng } from '../rng';
import { paintPrims, paramsOf, turn, type Constructed, type Prim, type Shape } from './construct';
import { piecePoly } from './tear';

export function cutoutsGeom(R: Rect, p: Record<string, number>, r: Rng) {
  const n = Math.max(2, Math.round(p.pieces)), prims: Prim[] = [], boxes: Rect[] = [], m = Math.min(R.w, R.h), grow = Math.round(p.torn) === 1;
  // the pieces stand in the cells of a coarse grid, each in another one, so that they spread over the box
  const cells = [[0, 0], [1, 1], [1, 0], [0, 1], [0.5, 0.5], [0.5, 0]], from = Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const [u, v] = i < 4 ? cells[(i + from) % 4] : cells[i], k = Math.max(0.24, p.size * 1.35 * (i ? 0.92 - 0.12 * i : 1.1)), turned = (r() - 0.5) * 2 * p.turn * (i ? 1 : 0.4);
    // no longer than its turned corners have room for
    const c = Math.cos((Math.abs(turned) * Math.PI) / 180), s = Math.sin((Math.abs(turned) * Math.PI) / 180), tall = r() < 0.5;
    let w = R.w * Math.min(0.94, k * (tall ? 0.8 : 1.15)), h = R.h * Math.min(0.94, k * (tall ? 1.15 : 0.8));
    const fit = Math.min(1, R.w / (w * c + h * s), R.h / (w * s + h * c)); w *= fit; h *= fit;
    const bw = w * c + h * s, bh = w * s + h * c, x = R.x + (R.w - bw) * Math.min(1, Math.max(0, u + (r() - 0.5) * 0.3)) + bw / 2, y = R.y + (R.h - bh) * Math.min(1, Math.max(0, v + (r() - 0.5) * 0.3)) + bh / 2;
    const q: Rect = { x: x - w / 2, y: y - h / 2, w, h }, shape = piecePoly(r, 0.035, grow ? { right: 0.03 + 0.03 * r(), foot: r() < 0.6 ? 0.05 : undefined } : {}, w / h);
    const pts = turn(shape.map((z, j) => (j % 2 ? q.y + z * q.h : q.x + z * q.w)), turned, x, y), poly: Shape = { t: 'poly', pts };
    boxes.push({ x: x - bw / 2, y: y - bh / 2, w: bw, h: bh });
    const u2 = r(), kind = i === 0 ? (p.print > u2 ? 'half' : 'flat') : p.print > u2 ? (r() < 0.55 ? 'half' : 'news') : 'flat', col = ['ink', 'a', 'bg'][(i + (r() < 0.3 ? 1 : 0)) % 3];
    if (kind === 'flat') { prims.push({ ...poly, c: col }); if (r() < 0.5) continue; }
    else if (kind === 'half') {
      // dots on a lattice at 45 degrees, large at one end and gone at the other
      const under = col === 'a' ? 'a' : 'bg', step = m * p.screen, L = Math.hypot(w, h) / 2, dots: Shape[] = [], dir = Math.floor(r() * 4), N = Math.ceil(L / step) + 1;
      for (let a = -N; a <= N; a++) for (let b = -N; b <= N; b++) {
        const dx = (a - b) * step * 0.7071, dy = (a + b) * step * 0.7071; if (Math.abs(dx) > w / 2 + step || Math.abs(dy) > h / 2 + step) continue;
        const t = [dx / w, dy / h, -dx / w, -dy / h][dir] + 0.5, rad = step * 0.74 * Math.max(0, Math.min(1, 1.12 - 1.1 * t)); if (rad < step * 0.09) continue;
        const [px, py] = turn([x + dx, y + dy], turned, x, y); dots.push({ t: 'disc', x: px, y: py, r: rad });
      }
      prims.push({ t: 'clip', shape: poly, items: [{ ...poly, c: under }, { t: 'multi', parts: dots, c: 'ink' }] });
    } else {
      // newsprint: two or three columns of set lines under a headline bar, the words not to be read
      const cols = w > h * 1.1 ? 3 : 2, pad = w * 0.06, gw = w * 0.045, cw = (w - 2 * pad - (cols - 1) * gw) / cols, lh = Math.max(3, m * 0.026), bars: Shape[] = [], at = (bx: number, by: number, ww: number, hh: number) => bars.push({ t: 'poly', pts: turn([bx, by, bx + ww, by, bx + ww, by + hh, bx, by + hh], turned, x, y) });
      at(q.x + pad, q.y + pad, (w - 2 * pad) * (0.7 + 0.3 * r()), lh * 1.9);
      for (let j = 0; j < cols; j++) for (let yy = q.y + pad + lh * 3.4, z = 0; yy < q.y + h - pad; yy += lh, z++) at(q.x + pad + j * (cw + gw), yy, cw * (z % 7 === 6 ? 0.35 + 0.4 * r() : 1), lh * 0.46);
      prims.push({ t: 'clip', shape: poly, items: [{ ...poly, c: 'bg' }, { t: 'multi', parts: bars, c: 'ink' }] });
    }
  }
  return { prims, boxes };
}

export const cutouts: Constructed = {
  name: 'cutouts',
  params: {
    pieces: { min: 2, max: 6, def: 3, int: true },
    size: { min: 0.3, max: 0.75, def: 0.55 },        // the largest, share of the box
    turn: { min: 0, max: 14, def: 5 },               // how far a piece is turned, degrees
    torn: { min: 0, max: 1, def: 1, int: true },     // cut straight, or torn at one side or two
    print: { min: 0, max: 1, def: 0.6 },             // how many pieces are printed (halftone, newsprint) and not flat
    screen: { min: 0.018, max: 0.07, def: 0.035, log: true }, // the pitch of the halftone, share of the box's short side
  },
  geom: (box, p, r) => cutoutsGeom(box, p, r),
  shows: () => ['a', 'ink', 'bg'],
  draw(ctx, g, r, T) { paintPrims(ctx, g.box, cutoutsGeom(g.box, paramsOf(g, cutouts), r).prims, g.colours, T); },
};
