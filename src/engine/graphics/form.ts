/**
 * One flat form (Swiss Basel `counter`, spec 8.1, R25): a block, a disc, a half disc, a wedge or a quarter disc that
 * takes 45 to 70% of the page in one colour, the title reversed out of it. Its geometry is the layout's (the title sits
 * in it), carried in the item's params (`kind`, `px`, `py`, `a`, `b`, `sx`, `sy`); the ranged parameters change only
 * what lies outside the part the text is set in: `grow` scales the form out from its anchor; `line` and `at` cut one
 * ground-coloured hairline across its far half, in Advanced only (review R25 S5: rolled, the cut read as a glitch and
 * broke "one flat form"; they are `own`, so the graphic stream never draws them and the line stays 0). The form is the
 * layout's geometry more than a library graphic (spec 8.1), so it has one rolled parameter, not 8.0's three.
 * Colours: a (the form), bg (the cut).
 */
import { val } from './params';
import type { Rect } from '../geom';
import type { Graphic } from './types';

export const FORM_KINDS = ['block', 'disc', 'half', 'wedge', 'quarter'] as const;
export type FormKind = (typeof FORM_KINDS)[number];
/** A form's geometry: an anchor (px, py), extents a and b, the directions it runs in from the anchor (sx, sy, each 1 or -1). */
export interface FormGeom { kind: FormKind; px: number; py: number; a: number; b: number; sx: number; sy: number; }

/** True where (x, y) lies inside the form. */
export function inForm(f: FormGeom, x: number, y: number): boolean {
  const dx = (x - f.px) * f.sx, dy = (y - f.py) * f.sy;
  switch (f.kind) {
    case 'block': return dx >= 0 && dx <= f.a && dy >= 0 && dy <= f.b;
    case 'disc': return Math.hypot(x - f.px, y - f.py) <= f.a;
    case 'half': return dy >= 0 && Math.hypot(x - f.px, y - f.py) <= f.a;
    case 'quarter': return dx >= 0 && dy >= 0 && Math.hypot(dx, dy) <= f.a;
    default: return dx >= 0 && dy >= 0 && dx / f.a + dy / f.b <= 1;
  }
}
/** The form grown by k from its anchor. */
export const grown = (f: FormGeom, k: number): FormGeom => ({ ...f, a: f.a * k, b: f.b * k });
/** The share of a page the form covers, sampled on a 48-cell grid across. */
export function formShare(f: FormGeom, pg: Rect): number {
  const nx = 48, ny = Math.max(1, Math.round((48 * pg.h) / pg.w));
  let n = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (inForm(f, pg.x + ((i + 0.5) * pg.w) / nx, pg.y + ((j + 0.5) * pg.h) / ny)) n++;
  return n / (nx * ny);
}
/** True when every point of r (edges sampled every `step` px, and its centre) lies inside the form. */
export function rectInForm(f: FormGeom, r: Rect, step = 6): boolean {
  const nx = Math.max(1, Math.ceil(r.w / step)), ny = Math.max(1, Math.ceil(r.h / step));
  for (let i = 0; i <= nx; i++) for (const y of [r.y, r.y + r.h]) if (!inForm(f, r.x + (i * r.w) / nx, y)) return false;
  for (let j = 0; j <= ny; j++) for (const x of [r.x, r.x + r.w]) if (!inForm(f, x, r.y + (j * r.h) / ny)) return false;
  return true;
}
/** True when no point of r (a grid every `step` px) lies inside the form. */
export function rectClearOf(f: FormGeom, r: Rect, step = 8): boolean {
  const nx = Math.max(1, Math.ceil(r.w / step)), ny = Math.max(1, Math.ceil(r.h / step));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) if (inForm(f, r.x + (i * r.w) / nx, r.y + (j * r.h) / ny)) return false;
  return true;
}
export const formOf = (p: Record<string, number | string | boolean>): FormGeom => ({
  kind: FORM_KINDS[Number(p.kind)] ?? 'block', px: Number(p.px), py: Number(p.py), a: Number(p.a), b: Number(p.b), sx: Number(p.sx) || 1, sy: Number(p.sy) || 1,
});

function path(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, f: FormGeom) {
  ctx.beginPath();
  const { px, py, a, b, sx, sy } = f;
  switch (f.kind) {
    case 'block': ctx.rect(Math.min(px, px + sx * a), Math.min(py, py + sy * b), a, b); break;
    case 'disc': ctx.moveTo(px + a, py); ctx.arc(px, py, a, 0, Math.PI * 2); break;
    case 'half': { const a0 = sy > 0 ? 0 : Math.PI; ctx.moveTo(px + a * Math.cos(a0), py); ctx.arc(px, py, a, a0, a0 + Math.PI); ctx.closePath(); break; }
    case 'quarter': {
      const a0 = Math.atan2(0, sx), a1 = Math.atan2(sy, 0);
      ctx.moveTo(px, py); ctx.lineTo(px + sx * a, py); ctx.arc(px, py, a, a0, a1, sx * sy < 0); ctx.closePath(); break;
    }
    default: ctx.moveTo(px, py); ctx.lineTo(px + sx * a, py); ctx.lineTo(px, py + sy * b); ctx.closePath();
  }
}

export const form: Graphic = {
  name: 'form',
  params: {
    grow: { min: 1, max: 1.15, def: 1 },      // scale out from the anchor
    line: { min: 0, max: 0.01, def: 0, own: true },      // a ground-coloured hairline across the far half, share of the width (0: none); Advanced only
    at: { min: 0.55, max: 0.95, def: 0.8, own: true },   // where it crosses, share of the form's extent from the anchor; Advanced only
  },
  draw(ctx, g, _r, T) {
    const G = form, f = grown(formOf(g.params), val(g, G, 'grow') * T.rev(0));
    if (!(f.a > 0)) return;
    ctx.save();
    ctx.fillStyle = g.colours.a;
    path(ctx, f);
    ctx.fill();
    const lw = val(g, G, 'line') * Number(g.params.W ?? 1080);
    if (lw > 0.4) {
      ctx.clip();
      ctx.fillStyle = g.colours.bg;
      const k = val(g, G, 'at');
      // across the form at k of its extent from the anchor: a vertical cut for forms that run across, else horizontal
      if (f.kind === 'disc') ctx.fillRect(f.px + f.a * (2 * k - 1) - lw / 2, f.py - f.a, lw, 2 * f.a);
      else if (f.kind === 'half') ctx.fillRect(f.px - f.a, f.py + f.sy * f.a * k - lw / 2, 2 * f.a, lw);
      else ctx.fillRect(f.px + f.sx * f.a * k - lw / 2, Math.min(f.py, f.py + f.sy * Math.max(f.a, f.b)), lw, Math.max(f.a, f.b));
    }
    ctx.restore();
  },
};
