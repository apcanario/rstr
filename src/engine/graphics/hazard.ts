/**
 * Hazard stripes (spec 8.3, R26): stripes at 45 degrees, from pinstripe to slab, as a band across the box, a block
 * filling it or a border round it. The stripes are the accent; with `base` on they lie on a field of ink (the warning
 * sign's two colours), else on whatever is under them. Colours: a, and ink with a base.
 */
import type { Rect } from '../geom';
import { bar, paintPrims, paramsOf, type Constructed, type Prim } from './construct';

export const HAZARD_FORMS = ['band', 'block', 'border'] as const;

export function hazardGeom(R: Rect, p: Record<string, number>, _r: () => number) {
  const form = HAZARD_FORMS[Math.round(p.form)] ?? 'band', short = Math.min(R.w, R.h);
  // the stripes' pitch, perpendicular to them: a share of the box's short side, from a pinstripe to a slab
  const pitch = Math.max(3, short * p.pitch), w = pitch * p.weight;
  const regions: Rect[] = [];
  if (form === 'block') regions.push({ ...R });
  else if (form === 'band') {
    const h = Math.max(pitch, R.h * p.size), y = R.y + (R.h - h) * p.at;
    regions.push({ x: R.x, y, w: R.w, h });
  } else {
    const t = Math.max(pitch * 0.6, short * 0.5 * p.size * 0.5);
    regions.push({ x: R.x, y: R.y, w: R.w, h: t }, { x: R.x, y: R.y + R.h - t, w: R.w, h: t }, { x: R.x, y: R.y + t, w: t, h: R.h - 2 * t }, { x: R.x + R.w - t, y: R.y + t, w: t, h: R.h - 2 * t });
  }
  const a = Math.round(p.dir) ? -45 : 45, prims: Prim[] = [];
  let stripes = 0;
  for (const g of regions) {
    const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180), nx = -s, ny = c;
    const cx = g.x + g.w / 2, cy = g.y + g.h / 2, diag = Math.hypot(g.w, g.h);
    const span = Math.abs(nx) * g.w / 2 + Math.abs(ny) * g.h / 2;
    const items: Prim[] = Math.round(p.base) ? [{ t: 'rect', ...g, c: 'ink' }] : [];
    // stripes on a lattice anchored at the box's corner, so the regions of a border line up
    const k0 = Math.floor(((cx - R.x) * nx + (cy - R.y) * ny - span) / pitch) - 1, k1 = Math.ceil(((cx - R.x) * nx + (cy - R.y) * ny + span) / pitch) + 1;
    for (let k = k0; k <= k1; k++) {
      const t = k * pitch - ((cx - R.x) * nx + (cy - R.y) * ny);
      items.push({ t: 'poly', pts: bar(cx + nx * t, cy + ny * t, a, diag, w, diag), c: 'a' });
      stripes++;
    }
    prims.push({ t: 'clip', shape: { t: 'rect', ...g }, items });
  }
  return { prims, regions, pitch, width: w, form, stripes };
}

export const hazard: Constructed = {
  name: 'hazard',
  params: {
    form: { min: 0, max: 2, def: 0, int: true },     // band, block, border
    pitch: { min: 0.03, max: 0.5, def: 0.12, log: true },  // share of the box's short side
    weight: { min: 0.25, max: 0.75, def: 0.5 },       // the stripe's share of the pitch
    size: { min: 0.15, max: 0.6, def: 0.35 },         // the band's share of the height; the border's thickness
    at: { min: 0, max: 1, def: 0.5 },                 // where the band sits
    dir: { min: 0, max: 1, def: 0, int: true },        // up to the right, or down
    base: { min: 0, max: 1, def: 1, int: true },       // on a field of ink, or bare
  },
  inert: (p) => (Math.round(Number(p.form)) === 1 ? ['size', 'at'] : Math.round(Number(p.form)) === 2 ? ['at'] : []),
  geom: hazardGeom,
  shows: (p) => (Math.round(p.base) ? ['a', 'ink'] : ['a']),
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, hazardGeom(g.box, paramsOf(g, hazard), r).prims, g.colours, T);
  },
};
