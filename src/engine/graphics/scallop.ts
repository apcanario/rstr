/**
 * Scallop (spec 8.16, R36): rows of half discs, each row half a step across from the last and laid over it: a fish-scale. A
 * scale holds one to five arcs, from a hairline to a solid one. Colours: a, ink (every n-th row), bg (between the arcs).
 * The field is cut by its box, so nothing leaves it (tested).
 */
import type { Rect } from '../geom';
import { paintPrims, paramsOf, type Constructed, type Prim } from './construct';

export function scallopGeom(R: Rect, p: Record<string, number>) {
  const n = Math.max(1, Math.round(p.across)), r = R.w / n / 2, k = Math.max(1, Math.round(p.arcs)), pitch = r * p.rise, rows = Math.ceil((R.h + r) / pitch) + 1, every = Math.round(p.inkEvery);
  const hang = Math.round(p.hang) === 1, items: Prim[] = [], ring = r / k;
  for (let j = 0; j < rows; j++) {
    // domes: the first row at the head, each row over the one before it; hanging: the same turned over
    const y = hang ? R.y + R.h - r - j * pitch : R.y + r + j * pitch, off = j % 2 ? 0 : -r, c = every > 0 && j % every === every - 1 ? 'ink' : 'a';
    for (let i = 0; i <= n + 1; i++) {
      const x = R.x + r + off + i * 2 * r;
      if (x - r > R.x + R.w || x + r < R.x) continue;
      items.push({ t: 'disc', x, y, r, c: 'bg' });
      for (let a = 0; a < k; a++) { const r1 = r - a * ring - r * 0.03, r0 = Math.max(0, r1 - Math.max(1, (ring - r * 0.05) * p.weight)); if (r1 > 0) items.push(r0 < 1 ? { t: 'disc', x, y, r: r1, c } : { t: 'ring', x, y, r0, r1, c }); }
    }
  }
  return { prims: [{ t: 'clip', shape: { t: 'rect', ...R }, items } as Prim], rows, r };
}

export const scallop: Constructed = {
  name: 'scallop',
  series: ['across', 'arcs', 'weight'],
  params: {
    across: { min: 3, max: 14, def: 6, int: true },
    arcs: { min: 1, max: 5, def: 3, int: true },
    weight: { min: 0.08, max: 1, def: 0.5 },         // an arc's weight, share of its place in the scale: from a hairline to solid
    rise: { min: 0.4, max: 1, def: 0.5 },            // how far a row lies from the last, share of a scale's radius
    hang: { min: 0, max: 1, def: 0, int: true },     // domes, or hanging
    inkEvery: { min: 0, max: 6, def: 0, int: true },
  },
  geom: (box, p) => scallopGeom(box, p),
  shows: (p) => (p.inkEvery > 0 ? ['a', 'ink', 'bg'] : ['a', 'bg']),
  draw(ctx, g, _r, T) {
    paintPrims(ctx, g.box, scallopGeom(g.box, paramsOf(g, scallop)).prims, g.colours, T);
  },
};
