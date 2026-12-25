/** The perspective grid floor with a glow (Vaporwave). Colour: line. Defaults are the spike's look. */
import { val } from './params';
import type { Graphic } from './types';
import { scaleOf } from '../view';

export const grid: Graphic = {
  name: 'grid',
  params: {
    rays: { min: 4, max: 24, def: 14, int: true },   // rays each side of the centre
    rows: { min: 4, max: 30, def: 14, int: true },
    curve: { min: 1.2, max: 3.5, def: 2.2 },         // how the rows crowd toward the horizon
  },
  draw(ctx, g, _r, T) {
    const G = grid, C = g.colours, W = g.box.w, hz = g.box.y, H = g.box.y + g.box.h;
    const rays = val(g, G, 'rays'), rows = val(g, G, 'rows'), curve = val(g, G, 'curve');
    // `level` (the placing part's own, De Stijl, spec 8.14): no perspective and no glow, level and upright lines inside the box
    if (g.params.level) {
      const R = g.box, w = Math.max(2, Number(g.params.line) || Number(g.params.W) * 0.0032), n = Math.round(rays), m = Math.round(rows);
      ctx.fillStyle = C.line;
      for (let i = 0; i <= n; i++) ctx.fillRect(R.x + ((R.w - w) * i) / n, R.y, w, R.h * T.rev(i * 0.05));
      for (let k = 0; k <= m; k++) ctx.fillRect(R.x, R.y + (R.h - w) * Math.pow(k / m, curve / 2), R.w * T.rev(k * 0.05), w);
      return;
    }
    ctx.strokeStyle = C.line; ctx.lineWidth = Math.max(2, W * 0.003); ctx.shadowColor = C.line; ctx.shadowBlur = (W * 0.012) * scaleOf(ctx);
    ctx.beginPath();
    for (let i = -rays; i <= rays; i++) { ctx.moveTo(W / 2 + i * W * 0.035 * 14 / rays, hz); ctx.lineTo(W / 2 + i * W * 0.42 * 14 / rays, H); }
    const off = T.on ? (T.ph * 6) % 1 : 0;
    for (let k = 0; k < rows; k++) { const z = (k + off) / rows, yy = hz + (H - hz) * Math.pow(z, curve); ctx.moveTo(0, yy); ctx.lineTo(W, yy); }
    ctx.stroke();
    ctx.shadowBlur = 0;
  },
};
