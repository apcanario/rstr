/**
 * A loop (spec 8.12, R38): a closed path with arrowheads on it, a circle, a figure of eight, or two discs joined by two
 * arcs (a cycle). Everything stays inside the box. Colour: ink.
 */
import { arcPts, dot, head, inset, polyline, weightPx, type P2 } from './diagram';
import { val } from './params';
import type { Graphic } from './types';

/** The loop's forms, in the order of `form`. */
export const LOOP_FORMS = ['circle', 'eight', 'cycle'] as const;

export const loop: Graphic = {
  name: 'loop',
  params: {
    form: { min: 0, max: 2, def: 0, int: true },
    arrows: { min: 1, max: 4, def: 2, int: true },     // arrowheads along the path
    weight: { min: 0.004, max: 0.03, def: 0.012 },     // share of the box's short side
    size: { min: 0.55, max: 1, def: 0.85 },            // share of the room the loop takes
    turn: { min: 0, max: 1, def: 0 },                  // where along the path the first arrow sits
  },
  draw(ctx, g, _r, _T) {
    const G = loop, b = g.box, form = LOOP_FORMS[val(g, G, 'form')] ?? 'circle', lw = weightPx(b, val(g, G, 'weight')), hs = Math.max(lw * 4, Math.min(b.w, b.h) * 0.06);
    ctx.fillStyle = g.colours.ink; ctx.strokeStyle = g.colours.ink;
    const I = inset(b, hs + lw * 2), sz = val(g, G, 'size'), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    let path: P2[] = [];
    if (form === 'circle') {
      // review bundle 13 M4: the circle takes the box's short side less only what its heads need. A head's tip is on the
      // circle and its base corners lie within sqrt(R^2 + hs^2) + 0.55 hs of the centre, so that, plus half the line
      // and a pixel, stays inside the box (the general inset of hs + 2 lw left a small ring in a wide tile)
      const H = Math.min(b.w, b.h) / 2 - hs * 0.55 - lw / 2 - 1;
      const R = Math.max(lw, Math.sqrt(Math.max(0, H * H - hs * hs))) * sz;
      path = arcPts(cx, cy, R, 0, Math.PI * 2, 96);
    } else if (form === 'eight') {
      // a lemniscate across the longer side
      const across = I.w >= I.h, A = ((across ? I.w : I.h) / 2) * sz, B = Math.min(A * 0.5, ((across ? I.h : I.w) / 2) * sz);
      path = Array.from({ length: 129 }, (_, i) => { const t = (i / 128) * Math.PI * 2, x = A * Math.sin(t), y = B * Math.sin(t) * Math.cos(t) * 2; return (across ? [cx + x, cy + y] : [cx + y, cy + x]) as P2; });
    } else {
      // two discs on the long axis, joined by an upper and a lower arc
      const across = I.w >= I.h, L = ((across ? I.w : I.h) / 2) * sz, dr = Math.min(L * 0.22, ((across ? I.h : I.w) / 2) * 0.4);
      const A: P2 = across ? [cx - L + dr, cy] : [cx, cy - L + dr], B: P2 = across ? [cx + L - dr, cy] : [cx, cy + L - dr];
      const span = Math.hypot(B[0] - A[0], B[1] - A[1]), bow = Math.min(span * 0.35, ((across ? I.h : I.w) / 2) * sz);
      const arc = (s: number) => Array.from({ length: 49 }, (_, i) => { const u = i / 48, w = s * 4 * u * (1 - u) * bow; return (across ? [A[0] + (B[0] - A[0]) * u, cy + w] : [cx + w, A[1] + (B[1] - A[1]) * u]) as P2; });
      path = [...arc(-1), ...arc(1).reverse()];
      dot(ctx, A[0], A[1], dr); dot(ctx, B[0], B[1], dr);
    }
    polyline(ctx, path, lw);
    // arrowheads along the path, evenly spaced from `turn`
    const n = val(g, G, 'arrows'), t0 = val(g, G, 'turn'), m = path.length - 1;
    for (let i = 0; i < n; i++) {
      const j = Math.min(m - 1, Math.floor(((t0 + i / n) % 1) * m)), p = path[j + 1], q = path[j];
      head(ctx, p, Math.atan2(p[1] - q[1], p[0] - q[0]), hs);
    }
  },
};
