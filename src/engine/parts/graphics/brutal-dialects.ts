/**
 * Brutalist graphics in the dialects of R27 (spec 8.3). Raw: its thirteen, in ink on the ground, the accent on one of
 * them at most; the free boxes of `frames` each empty, filled with ink, or holding a graphic. Neo: its fifteen, each
 * drawn as a card (a flat fill, the design's ink outline and its one hard shadow) in the boxes the layout gives; the
 * billboard's accent field. Everything from the graphic stream, after the plan: it never moves a box.
 */
import type { Form } from '../../../data/palettes/types';
import type { Rect } from '../../geom';
import { GRAPHICS, prepare } from '../../graphics';
import { mkGraphic, mkRect } from '../../items';
import { mix, pick } from '../../rng';
import type { GraphicItem, Item } from '../../scene';
import type { PartCtx, Plan } from '../types';
import { allowedOf } from '../../elements';
import { contrast } from '../../colour';
import { heavyParams, numeralFits } from './brutal';

/** Raw's graphics (spec 8.3): gradgrid in squares and crosses only, shade in dither only. */
export const RAW_GRAPHICS = ['cells', 'placeholder', 'rules', 'lines', 'barcode', 'bars', 'blocks', 'arrow', 'asterisks', 'numeral', 'hazard', 'gradgrid', 'shade'];
/** Neo's graphics (spec 8.3): shade in steps or halftone only. */
export const NEO_GRAPHICS = ['burst', 'cells', 'placeholder', 'arrow', 'asterisks', 'disc', 'blocks', 'quarter', 'tri', 'squares', 'steps', 'gradgrid', 'shade', 'hazard', 'barcode'];
/**
 * The library ranges each dialect draws (review R22 S2 kind): Raw's gradgrid between square (2) and cross (4) in size or
 * weight (no tint: two colours and one accent), a triangle drawn as a cross; shade dither (3). Neo's shade steps or halftone.
 */
export const RAW_RANGES: Record<string, Record<string, [number, number]>> = { gradgrid: { prim: [2, 4], what: [0, 1] }, shade: { render: [3, 3] } };
export const NEO_RANGES: Record<string, Record<string, [number, number]>> = { shade: { render: [0, 1] } };

function paramsIn(name: string, specParams: Record<string, unknown>, rg: () => number, ranges: Record<string, Record<string, [number, number]>>): Record<string, number> {
  const p = heavyParams(name, specParams, rg), R = ranges[name] ?? {};
  for (const [k, [a, b]] of Object.entries(R)) if (typeof p[k] === 'number') p[k] = Math.max(a, Math.min(b, Math.round(p[k])));
  // Raw's gradgrid: squares and crosses only (the range runs through the triangle, drawn as a cross)
  if (ranges === RAW_RANGES && name === 'gradgrid' && p.prim === 3) p.prim = 4;
  return p;
}

const seedOf = (c: PartCtx, k: number) => mix(c.spec.seeds.graphic, 301 + k);
function make(c: PartCtx, name: string, box: Rect, k: number, colours: Record<string, string>, params: Record<string, number>, mod: number): GraphicItem {
  let g = mkGraphic(name, box, seedOf(c, k), 0, colours, [...new Set(Object.values(colours))], { W: c.W, mod, ...params });
  g = prepare(g, GRAPHICS[name]);
  g.layer = 'back';
  return g;
}

/** Raw (spec 8.3): ink on the ground; `acc` the colour of the one graphic that may take the accent. */
export function rawPlace(c: PartCtx, plan: Plan): Item[] {
  const { spec, P, W, rg } = c, out: Item[] = [];
  const allowed = allowedOf(spec.pick.elements, RAW_GRAPHICS), hand = !!spec.pick.motif && RAW_GRAPHICS.includes(spec.pick.motif);
  const mod = (plan.page.w - 2 * plan.margin) / 6;
  const ink = { ink: P.ink, accent: P.ink, a: P.ink, bg: P.ground };
  const choose = (box: Rect, first: boolean): string | null => {
    const fits = allowed.filter((n) => n !== 'numeral' || numeralFits(box, W));
    if (first && hand) return spec.pick.motif!;
    return fits.length ? pick(rg, fits) : null;
  };
  let accentUsed = false;
  const box = plan.boxes.graphic;
  if (box) {
    const name = choose(box, true), ua = rg();
    if (name) {
      const acc = ua < 0.5 && P.accent !== P.ground ? P.accent : P.ink;
      accentUsed = acc === P.accent && acc !== P.ink;
      out.push(make(c, name, box, 0, { ink: P.ink, accent: acc, a: acc, bg: P.ground }, paramsIn(name, spec.params, rg, RAW_RANGES), mod));
    }
  }
  // the other free boxes of `frames`: empty, filled with ink, or a graphic in ink (never the accent: one graphic holds it)
  void accentUsed;
  (plan.cells ?? []).forEach((cell, k) => {
    const u = rg();
    if (u < 0.22) return;
    if (u < 0.42) { out.push(mkRect(cell, P.ink)); return; }
    const name = choose(cell, false);
    if (!name) return;
    out.push(make(c, name, cell, 1 + k, ink, paramsIn(name, spec.params, rg, RAW_RANGES), mod));
  });
  return out;
}

type Role = 'accent' | 'accent2' | 'accent3' | 'ground';
const fillOf = (P: Form, r: Role): string => (r === 'ground' ? P.ground : P[r] ?? P.accent);
/** Colours of a Neo graphic on a card of colour `under`: the ink (or the ground where the ink does not show), a flat accent of another role. */
export function neoColours(P: Form, under: string): Record<string, string> {
  const ink = contrast(P.ink, under) >= contrast(P.ground, under) ? P.ink : P.ground;
  const a = [P.accent, P.accent2, P.accent3, P.ground, P.ink].find((x): x is string => !!x && x !== under && x !== ink) ?? ink;
  return { ink, accent: a, a, bg: under };
}

/** Neo (spec 8.3): the billboard's field, then every graphic card (fill, outline, hard shadow) with its graphic. */
export function neoPlace(c: PartCtx, plan: Plan): Item[] {
  const { spec, P, W, rg } = c, out: Item[] = [], n = plan.neo!;
  if (plan.bill) out.push(mkRect(plan.bill, P.accent));
  const allowed = allowedOf(spec.pick.elements, NEO_GRAPHICS), hand = !!spec.pick.motif && NEO_GRAPHICS.includes(spec.pick.motif);
  const mod = (plan.page.w - 2 * plan.margin) / 6;
  (plan.cards ?? []).forEach((card, k) => {
    const under = fillOf(P, card.role);
    out.push(mkRect(card.r, under, { stroke: { colour: P.ink, width: n.o }, shadow: { dx: n.dx, dy: n.dy, fill: P.ink }, part: 'card' }));
    const inner = { x: card.r.x + n.o / 2, y: card.r.y + n.o / 2, w: card.r.w - n.o, h: card.r.h - n.o };
    const fits = allowed.filter((x) => x !== 'numeral' || numeralFits(inner, W));
    // the window's corner card holds the burst (spec 8.3) where the filter allows it
    let name = k === 0 && hand ? spec.pick.motif! : fits.length ? pick(rg, fits) : null;
    if (k === 0 && !hand && plan.frame === 'window' && fits.includes('burst')) name = 'burst';
    if (!name) return;
    out.push(make(c, name, inner, k, neoColours(P, under), paramsIn(name, spec.params, rg, NEO_RANGES), mod));
  });
  return out;
}
