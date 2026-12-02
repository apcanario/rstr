/**
 * Quarter tiles (spec 8.0, R22): a grid of square cells, each holding a quarter disc (from one corner, radius the
 * cell) or a half disc (on one side), turned by a rule: ordered (turning along the diagonals), mirrored (four cells
 * make a whole), by row, or by the seed. One to three roles: a alone; a with ink tiles; a and ink alternating with ink
 * tiles carrying a. Colours: a, ink.
 */
import type { Rect } from '../geom';
import { paintPrims, paramsOf, type Constructed, type Prim } from './construct';

export const QUARTER_RULES = ['ordered', 'mirrored', 'row', 'seed'] as const;

export function quarterGeom(R: Rect, p: Record<string, number>, r: () => number) {
  const cols = Math.round(p.cols), c = R.w / cols, rows = Math.max(1, Math.ceil(R.h / c - 1e-9));
  const rule = QUARTER_RULES[Math.round(p.rule)] ?? 'ordered', roles = Math.round(p.roles);
  const cells: { i: number; j: number; turn: number; half: boolean; tile: boolean }[] = [], prims: Prim[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    // three draws per cell whatever the rule, so a rule change moves nothing else
    const u = r(), hv = r(), tv = r();
    const turn = rule === 'ordered' ? (i + j) % 4 : rule === 'mirrored' ? [0, 1, 3, 2][(i % 2) + 2 * (j % 2)] : rule === 'row' ? j % 4 : Math.floor(u * 4);
    const half = hv < p.half, tile = roles > 1 && tv < p.tiles;
    cells.push({ i, j, turn, half, tile });
    const x = R.x + i * c, y = R.y + j * c;
    if (tile) prims.push({ t: 'rect', x, y, w: c + 0.5, h: c + 0.5, c: 'ink' });
    const col = tile ? (roles === 3 ? 'a' : 'bg') : roles === 3 && (i + j) % 2 ? 'ink' : 'a';
    // corners in turn order: top left, top right, bottom right, bottom left
    const cx = turn === 1 || turn === 2 ? x + c : x, cy = turn >= 2 ? y + c : y;
    if (half) {
      // a half disc on the cell's side `turn`: top, right, bottom, left, bulging into the cell
      const mx = [x + c / 2, x + c, x + c / 2, x][turn], my = [y, y + c / 2, y + c, y + c / 2][turn], a0 = [0, 90, 180, 270][turn];
      prims.push({ t: 'ring', x: mx, y: my, r0: 0, r1: c / 2, a0, a1: a0 + 180, c: col });
    } else {
      const a0 = [0, 90, 180, 270][turn];
      prims.push({ t: 'ring', x: cx, y: cy, r0: 0, r1: c, a0, a1: a0 + 90, c: col });
    }
  }
  return { prims, cells, cell: c };
}

export const quarter: Constructed = {
  name: 'quarter',
  // what a Programme series may step (spec 8.1: a turn, a size, a weight, a count or a cut; review R25 S1)
  series: ['cols', 'tiles'],
  params: {
    cols: { min: 2, max: 12, def: 5, int: true },
    rule: { min: 0, max: 3, def: 1, int: true },     // ordered, mirrored, by row, by the seed
    roles: { min: 1, max: 3, def: 2, int: true },
    half: { min: 0, max: 1, def: 0.25 },             // share of cells holding a half disc
    tiles: { min: 0, max: 1, def: 0.35 },            // share of cells on an ink tile (two or three roles)
  },
  geom: quarterGeom,
  shows: (p) => (Math.round(p.roles) > 1 ? ['a', 'ink'] : ['a']),
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, quarterGeom(g.box, paramsOf(g, quarter), r).prims, g.colours, T);
  },
};
