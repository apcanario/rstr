/**
 * De Stijl graphics (spec 8.14, R34): none to three, each alone in a field of its own, inside its padding, in ink and the
 * accents; every one held to right angles (`fixed` below). In `open` the `planes` stand in two to four boxes of the page;
 * in `counter` the panel holds a `partition` turned 45 degrees and cut by the panel's edges. The photo fills its field,
 * cropped to cover it, with nothing over it. Which graphic, its parameters and its accent are the graphic stream's, where
 * it stands is the plan's, so nothing here moves text.
 */
import { contrast } from '../../colour';
import { libraryControls, motifPicker } from '../../controls';
import { GRAPHICS, prepare } from '../../graphics';
import { chooseParams, paramKey } from '../../graphics/params';
import { mkGraphic } from '../../items';
import { photoChoice, photoItem, photoOf } from '../../photo';
import { mix } from '../../rng';
import type { GraphicItem, Item } from '../../scene';
import { treatOf, type TreatList } from '../../treat';
import { accentHex, allowedHere, DS_GRAPHICS, greyOf } from '../shared/destijl';
import type { GraphicsPart, PartCtx } from '../types';

export const DS_TREATMENTS: TreatList = { allow: ['mono', 'duotone', 'halftone', 'threshold'], favourite: 'mono' };
/**
 * The parameters De Stijl fixes, so nothing is turned and nothing is round (spec 8.14); their controls are not shown. The
 * squares are nested and inside their box; the blocks have no disc; the graded grid is of squares or bars, and grades size
 * or weight, for a tint is a colour more.
 */
export const DS_FIXED: Record<string, Record<string, number>> = {
  bars: { angle: 0 }, blocks: { disc: 0 }, squares: { turn: 0, module: 0 }, gradgrid: { prim: 2 }, checker: { spread: 1 },
};
/** Ranges narrower than the library's: squares and the elements of the graded grid stay inside their box and apart; the grid is not a weave of hairlines. */
const NARROW: Record<string, Record<string, [number, number]>> = {
  squares: { size: [0.8, 1] }, gradgrid: { what: [0, 1], hi: [0.5, 0.92], cols: [4, 14] }, cells: { cols: [2, 7], rows: [2, 7] }, lines: { count: [3, 20] }, rules: { count: [6, 16] }, steps: { count: [3, 9] }, partition: { weight: [0.025, 0.06] },
  grid: { rays: [4, 12], rows: [4, 14] }, checker: { cols: [3, 8], rows: [3, 12] },
};
export const DS_RANGES: Record<string, Record<string, [number, number]>> = Object.fromEntries([...new Set([...Object.keys(DS_FIXED), ...Object.keys(NARROW)])].map((n) => [n, {
  ...Object.fromEntries(Object.entries(DS_FIXED[n] ?? {}).map(([k, v]) => [k, [v, v] as [number, number]])), ...(NARROW[n] ?? {}),
}]));

/** The parameters of a graphic as De Stijl draws it: the stream's draw spread over the narrower range, a value set by hand kept inside it. */
function held(name: string, ps: Record<string, number>, set: (k: string) => boolean, u: number): Record<string, number> {
  const G = GRAPHICS[name], out = { ...ps };
  for (const [k, [a, z]] of Object.entries(NARROW[name] ?? {})) {
    const R = G.params[k], v = out[k];
    if (typeof v !== 'number') continue;
    const w = set(k) ? Math.max(a, Math.min(z, v)) : a + ((z - a) * (v - R.min)) / (R.max - R.min || 1);
    out[k] = R.int ? Math.round(w) : w;
  }
  Object.assign(out, DS_FIXED[name] ?? {});
  if (name === 'bars' && !set('angle')) out.angle = u < 0.6 ? 0 : 90;
  if (name === 'gradgrid' && !set('prim')) out.prim = u < 0.65 ? 2 : 6;
  return out;
}

export const destijlGraphics: GraphicsPart = {
  id: 'destijl', uses: DS_GRAPHICS, vocab: DS_GRAPHICS, motifs: DS_GRAPHICS,
  treatments: DS_TREATMENTS,
  ranges: DS_RANGES,
  ownPhoto: true,
  pickFor: (name) => ({ motif: name }),
  // no second, no cut-in (spec 8.14)
  controls: (q) => [motifPicker(DS_GRAPHICS, 'Graphic'), ...libraryControls(q, DS_GRAPHICS, DS_RANGES).filter((c) => c.max > c.min)],
  place(c, plan) {
    const ds = plan.ds;
    if (!ds) return [];
    const { spec, rg } = c, can = allowedHere(spec), out: Item[] = [], used: string[] = [], motif = spec.pick.motif && can.includes(spec.pick.motif) ? spec.pick.motif : null;
    // three draws first, whatever is drawn: the order of the accents
    const order = accentOrder(rg());
    let j = 0;
    ds.fields.forEach((f) => {
      const grey = f.kind === 'tint', inside = { x: f.r.x + ds.pad, y: f.r.y + ds.pad, w: Math.max(1, f.r.w - 2 * ds.pad), h: Math.max(1, f.r.h - 2 * ds.pad) };
      if (f.hold === 'photo') {
        const p = photoOf(spec.photo?.id), ch = photoChoice(spec);
        if (p) out.push(photoItem(p, { role: 'box', box: f.r, layer: 'back', at: 0, cut: 'rect' }, ch.scale, ch.x, ch.y, c.P.ground, treatOf(spec, c.P, DS_TREATMENTS), c.W / 1080));
        return;
      }
      if (f.hold === 'planes') { out.push(one(c, 'planes', f.r, j++, order, grey, {})); return; }
      if (f.hold === 'panel') { out.push(one(c, 'partition', f.r, j++, order, grey, { turn: 45 })); return; }
      if (f.hold !== 'graphic') return;
      const u = rg(), pool = can.filter((n) => !used.includes(n) && n !== motif), from = pool.length ? pool : can, name = j === 0 && motif ? motif : from[Math.floor(u * from.length)];
      used.push(name);
      out.push(one(c, name, inside, j++, order, grey, {}));
    });
    return out;
  },
};

const ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
const accentOrder = (u: number) => ORDERS[Math.floor(u * ORDERS.length) % ORDERS.length];

function one(c: PartCtx, name: string, box: GraphicItem['box'], j: number, order: number[], grey: boolean, extra: Record<string, number>): GraphicItem {
  const { spec, rg, P, W } = c, G = GRAPHICS[name], g = greyOf(P), bg = grey ? g.hex : P.ground;
  const ps = held(name, chooseParams(G, spec.params, rg), (k) => typeof spec.params[paramKey(name, k)] === 'number', rg());
  const acc = order.map((i) => accentHex(P, i)), a = acc[j % 3], b = acc[(j + 1) % 3], d = acc[(j + 2) % 3];
  // what is drawn in one accent alone takes one that shows on its field, else the ink
  const alone = [a, b, d].find((x) => contrast(x, bg) >= 1.45) ?? P.ink;
  const colours: Record<string, string> = name === 'partition' || name === 'planes' ? { a, b, c: d, ink: P.ink, bg } : name === 'grid' ? { line: P.ink, bg } : name === 'checker' ? { a: alone, b: bg } : { a: alone, ink: P.ink, bg };
  const it = prepare(mkGraphic(name, box, mix(spec.seeds.graphic, 0xde50 + j), 0, colours, [...new Set(Object.values(colours))], { W, mod: Math.max(box.w / 6, W / 24), level: 1, ...ps, ...extra }), G);
  return { ...it, layer: 'back', ...(grey ? { mixed: { ...it.mixed, [name === 'checker' ? 'b' : 'bg']: g.mix } } : {}), ...(j === 0 ? { lead: true } : {}) };
}
