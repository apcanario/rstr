/**
 * Cells (spec 8.3, R26): an exposed grid, the structure shown. Bordered cells across the box, or column lines only;
 * borders 2 to 14 px at 1080 wide; some cells filled with the accent, which ones from the graphic stream. Colours:
 * ink (the borders) and a (the filled cells).
 */
import type { Rect } from '../geom';
import { paintPrims, paramsOf, type Constructed, type Prim } from './construct';

export const CELL_FORMS = ['cells', 'columns'] as const;

export function cellsGeom(R: Rect, p: Record<string, number>, r: () => number) {
  const cols = Math.round(p.cols), rows = Math.round(p.rows), form = CELL_FORMS[Math.round(p.form)] ?? 'cells';
  const b = Math.max(1, (p.border * (p.W || 1080)) / 1080), cw = R.w / cols, ch = R.h / rows;
  const fills: Prim[] = [], lines: Prim[] = [], filled: { i: number; j: number }[] = [];
  // which cells are filled: one draw per cell, in reading order (columns: one per column)
  if (form === 'cells') {
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (r() < p.fill) { filled.push({ i, j }); fills.push({ t: 'rect', x: R.x + i * cw, y: R.y + j * ch, w: cw, h: ch, c: 'a' }); }
    for (let j = 0; j <= rows; j++) lines.push({ t: 'rect', x: R.x, y: Math.min(R.y + R.h - b, Math.max(R.y, R.y + j * ch - b / 2)), w: R.w, h: b, c: 'ink' });
  } else {
    for (let i = 0; i < cols; i++) if (r() < p.fill) { filled.push({ i, j: 0 }); fills.push({ t: 'rect', x: R.x + i * cw, y: R.y, w: cw, h: R.h, c: 'a' }); }
    lines.push({ t: 'rect', x: R.x, y: R.y, w: R.w, h: b, c: 'ink' }, { t: 'rect', x: R.x, y: R.y + R.h - b, w: R.w, h: b, c: 'ink' });
  }
  for (let i = 0; i <= cols; i++) lines.push({ t: 'rect', x: Math.min(R.x + R.w - b, Math.max(R.x, R.x + i * cw - b / 2)), y: R.y, w: b, h: R.h, c: 'ink' });
  return { prims: [...fills, ...lines], cols, rows, border: b, filled, form };
}

export const cells: Constructed = {
  name: 'cells',
  params: {
    cols: { min: 2, max: 12, def: 4, int: true },
    rows: { min: 2, max: 12, def: 5, int: true },
    border: { min: 2, max: 14, def: 6 },               // px at 1080 wide
    fill: { min: 0, max: 0.6, def: 0.25 },             // the share of cells filled with the accent
    form: { min: 0, max: 1, def: 0, int: true },        // bordered cells, or column lines
  },
  inert: (p) => (Math.round(Number(p.form)) === 1 ? ['rows'] : []),
  geom: cellsGeom,
  shows: (p) => (p.fill > 0 ? ['ink', 'a'] : ['ink']),
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, cellsGeom(g.box, paramsOf(g, cells), r).prims, g.colours, T);
  },
};
