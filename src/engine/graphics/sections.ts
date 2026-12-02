/**
 * Sections (spec 8.0 Topography, R23): two to six cross-sections of the design's height field, cut across the page at
 * rows about its landmark, each drawn as a filled silhouette standing on its base line, stacked down the box. Colours: a and ink in turn
 * (the silhouettes), ink (the base lines).
 */
import type { Rect } from '../geom';
import { paintPrims, paramsOf, type Constructed, type Prim } from './construct';
import { fieldOf, fieldSpecOf, type Field } from './field';

/** The least height of one strip at 1080 wide (review R23 S4: under it a section reads as a stripe). */
export const SECTION_MIN_STRIP = 90;

export interface Section { at: number; base: number; xs: number[]; ys: number[]; }

export function sectionsGeom(box: Rect, p: Record<string, number>, r: () => number): { prims: Prim[]; sections: Section[]; field: Field } {
  // no more strips than give each at least SECTION_MIN_STRIP px at 1080 (review R23 S4)
  const W = p.W, f = fieldOf(fieldSpecOf(p, box, r)), n = Math.max(1, Math.min(Math.round(p.count), Math.floor(box.h / (SECTION_MIN_STRIP * (W / 1080))))), span = f.hi - f.lo;
  const strip = box.h / n, gap = strip * p.gap, H = (strip - gap) * p.height, dx = Math.max(2, W / 240), nx = Math.ceil(box.w / dx) + 1;
  const rule = W * 0.0019 * p.rule;
  const sections: Section[] = [], prims: Prim[] = [];
  // the cuts run across the land's landmark (the summit, the basin, the saddle), a tenth of the page apart, so each
  // silhouette is a section of the form and not of the flat round it
  const P = f.spec.page, apart = Math.min(P.w, P.h) * 0.1;
  for (let k = 0; k < n; k++) {
    const y0 = box.y + k * strip, base = y0 + strip - gap / 2, at = f.mark[1] + (k - (n - 1) / 2) * apart, xs: number[] = [], ys: number[] = [];
    for (let i = 0; i < nx; i++) {
      const x = Math.min(box.x + box.w, box.x + i * dx);
      xs.push(x); ys.push(base - H * Math.max(0, (f.at(x, at) - f.lo) / span));
    }
    sections.push({ at, base, xs, ys });
    const pts: number[] = [];
    for (let i = 0; i < nx; i++) pts.push(xs[i], ys[i]);
    pts.push(xs[nx - 1], base, xs[0], base);
    prims.push({ t: 'poly', pts, c: k % 2 === 0 ? 'a' : 'ink' });
    if (rule > 0) prims.push({ t: 'rect', x: box.x, y: base, w: box.w, h: rule, c: 'ink' });
  }
  return { prims, sections, field: f };
}

export const sections: Constructed = {
  name: 'sections',
  // what a Programme series may step (spec 8.1: a turn, a size, a weight, a count or a cut; review R25 S1)
  series: ['count', 'height', 'gap'],
  keepInk: true,
  params: {
    count: { min: 2, max: 6, def: 3, int: true },
    height: { min: 0.25, max: 1, def: 0.85 },               // a full peak, share of its strip
    gap: { min: 0, max: 0.5, def: 0.15 },                   // between strips, share of a strip
    rule: { min: 0, max: 4, def: 1 },                       // the base line, x the hairline (0: none)
  },
  geom: sectionsGeom,
  shows: () => ['a', 'ink'],
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, sectionsGeom(g.box, paramsOf(g, sections), r).prims, g.colours, T);
  },
};
