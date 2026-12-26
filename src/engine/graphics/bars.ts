/** Angled bars in a weight progression (Swiss). Colours: a, ink (every n-th bar). */
import { TAU } from './clock';
import { val } from './params';
import type { Graphic } from './types';

/**
 * The bars of a level box, whole (`whole`, the placing part's own: De Stijl, RS-3): as many as the pitch gives along `L`,
 * three where they have 3% of the page each, the first on the box's one edge and the last on the other, so that no edge
 * cuts a bar and the widths keep their progression (spec 8.0). `at` and `w` are along the box.
 */
export function wholeBars(L: number, pitch: number, wt: number, prog: number, grow: boolean, W: number): { at: number; w: number }[] {
  const n = Math.max(L >= 0.09 * W ? 3 : 2, Math.round(L / pitch)), p = L / n;
  const ws = Array.from({ length: n }, (_, i) => p * wt * (1 - prog + (prog * (grow ? i + 1 : n - i)) / n)), step = (L - ws[n - 1]) / (n - 1);
  return ws.map((w, i) => ({ at: i * step, w }));
}

export const bars: Graphic = {
  name: 'bars',
  // what a Programme series may step (spec 8.1: a turn, a size, a weight, a count or a cut; review R25 S1)
  series: ['angle', 'count', 'weight'],
  params: {
    angle: { min: -75, max: 75, def: 45 },               // degrees
    count: { min: 3, max: 24, def: 8, int: true },
    weight: { min: 0.25, max: 0.95, def: 0.55 },          // the heaviest bar, share of the pitch
    prog: { min: 0, max: 1, def: 0.8 },                  // 0 all alike, 1 from hairline to the heaviest
    inkEvery: { min: 0, max: 6, def: 4, int: true },     // 0: no ink bar
  },
  draw(ctx, g, r, T) {
    const G = bars, R = g.box, C = g.colours;
    const n = val(g, G, 'count'), wt = val(g, G, 'weight'), prog = val(g, G, 'prog'), every = val(g, G, 'inkEvery');
    const ang = val(g, G, 'angle') * Math.PI / 180 + (T.on ? 0.03 * Math.sin(TAU * T.ph) : 0);
    const span = Math.hypot(R.w, R.h), pitch = span / n, grow = r() < 0.5;
    ctx.save(); ctx.translate(R.x + R.w / 2, R.y + R.h / 2); ctx.rotate(ang);
    if (g.params.whole) {
      const L = val(g, G, 'angle') === 0 ? R.w : R.h;
      wholeBars(L, pitch, wt, prog, grow, Number(g.params.W)).forEach((b, i) => {
        ctx.fillStyle = every && i % every === every - 1 ? C.ink : C.a;
        ctx.fillRect(-L / 2 + b.at, -span, b.w, span * 2 * T.rev(i * 0.35));
      });
      ctx.restore();
      return;
    }
    for (let i = 0; i < n; i++) {
      const k = grow ? (i + 1) / n : (n - i) / n, w = pitch * wt * (1 - prog + prog * k), e = T.rev(i * 0.35);
      ctx.fillStyle = every && i % every === every - 1 ? C.ink : C.a;
      ctx.fillRect(-span / 2 + i * pitch, -span, w, span * 2 * e);
    }
    ctx.restore();
  },
};
