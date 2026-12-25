/**
 * De Stijl graphics (spec 8.14, R34): none to three, each alone in a field of its own, inside its padding, in ink and the
 * accents; every one held to right angles (`fixed` below). In `open` the `planes` stand in two to four boxes of the page;
 * in `counter` the panel holds a `partition` turned 45 degrees and cut by the panel's edges. The photo fills its field,
 * cropped to cover it, with nothing over it. Which graphic, its parameters and its accent are the graphic stream's, where
 * it stands is the plan's, so nothing here moves text.
 */
import { contrast } from '../../colour';
import type { Rect } from '../../geom';
import { blockCells, FILLS } from '../../graphics/blocks';
import { libraryControls, motifPicker } from '../../controls';
import { GRAPHICS, prepare } from '../../graphics';
import { chooseParams, paramKey } from '../../graphics/params';
import { mkGraphic } from '../../items';
import { photoChoice, photoItem, photoOf } from '../../photo';
import { mix } from '../../rng';
import type { GraphicItem, Item } from '../../scene';
import { treatOf, type TreatList } from '../../treat';
import { accentsIn, allowedHere, DS_GRAPHICS, greyOf } from '../shared/destijl';
import type { GraphicsPart, PartCtx, Plan } from '../types';

export const DS_TREATMENTS: TreatList = { allow: ['mono', 'duotone', 'halftone', 'threshold'], favourite: 'mono' };
/**
 * The parameters De Stijl fixes, so nothing is turned and nothing is round (spec 8.14); their controls are not shown. The
 * squares are nested and inside their box; the blocks have no disc; the graded grid is of squares or bars, and grades size
 * or weight, for a tint is a colour more.
 */
export const DS_FIXED: Record<string, Record<string, number>> = {
  bars: { angle: 0 }, blocks: { disc: 0 }, squares: { turn: 0, module: 0 }, gradgrid: { prim: 2, series: 3 }, checker: { spread: 1 },
};
/** Ranges narrower than the library's: squares and the elements of the graded grid stay inside their box and apart; the grid is not a weave of hairlines. */
const NARROW: Record<string, Record<string, [number, number]>> = {
  squares: { size: [0.8, 1] }, gradgrid: { what: [0, 1], hi: [0.6, 0.92], cols: [4, 14], levels: [3, 5] }, cells: { cols: [2, 7], rows: [2, 7], border: [6, 14] }, lines: { count: [3, 20] }, rules: { count: [6, 16] }, steps: { count: [3, 9] }, partition: { weight: [0.025, 0.06] },
  grid: { rays: [4, 12], rows: [4, 14] }, checker: { cols: [3, 8], rows: [3, 12] },
};
export const DS_RANGES: Record<string, Record<string, [number, number]>> = Object.fromEntries([...new Set([...Object.keys(DS_FIXED), ...Object.keys(NARROW)])].map((n) => [n, {
  ...Object.fromEntries(Object.entries(DS_FIXED[n] ?? {}).map(([k, v]) => [k, [v, v] as [number, number]])), ...(NARROW[n] ?? {}),
}]));

/**
 * A graphic beside heavy bars is not a screen of hairlines (review R34 S8): the counts that the stream drew go down until a
 * cell or a pitch is at least 3% of the page's width; the blocks fill a third of their box or more. A value set by hand stays.
 */
function coarse(name: string, box: Rect, ps: Record<string, number>, set: (k: string) => boolean, W: number, u: number): void {
  const most = (k: string, room: number, least: number) => { if (!set(k)) ps[k] = Math.max(GRAPHICS[name].params[k].min, Math.min(ps[k], Math.floor(room / (least * W)))); };
  if (name === 'lines') most('count', ps.vertical ? box.w : box.h, 0.032);
  if (name === 'rules') most('count', box.h, 0.032);
  if (name === 'steps') most('count', ps.side % 2 ? box.h : box.w, 0.035);
  if (name === 'gradgrid') most('cols', box.w, 0.045);
  if (name === 'bars') most('count', Math.hypot(box.w, box.h), 0.045);
  if (name === 'grid') { most('rays', box.w, 0.045); most('rows', box.h, 0.05); }
  if (name === 'cells' || name === 'checker') { most('cols', box.w, 0.045); most('rows', box.h, 0.045); }
  if (name === 'squares') most('count', Math.min(box.w, box.h), 0.035);
  if (name === 'blocks' && !set('fill')) {
    const cs = blockCells(box, { sx: ps.sx, sy: ps.sy, side: ps.side }, Math.max(box.w / 6, W / 24)).map((q) => (q.w * q.h) / (box.w * box.h)), full = (i: number) => FILLS[i].reduce((s, f, j) => s + (f ? cs[j] : 0), 0);
    // two blocks or more, one of them in the accent
    const good = (i: number) => full(i) >= 0.35 && full(i) <= 0.85 && FILLS[i].filter(Boolean).length > 1 && FILLS[i].includes('a');
    if (!good(ps.fill)) { const ok = FILLS.map((_, i) => i).filter(good); if (ok.length) ps.fill = ok[Math.floor(u * ok.length)]; }
  }
}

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
    const order = accentOrder(rg()), boxes = ds.fields.filter((f) => f.hold === 'planes');
    // the planes of one page are one graphic in some places: the same parameters, about sixteen pieces in all
    const planes = boxes.length ? held('planes', chooseParams(GRAPHICS.planes, spec.params, rg), () => true, rg()) : null;
    if (planes && typeof spec.params[paramKey('planes', 'count')] !== 'number') planes.count = Math.max(4, Math.round(Math.min(planes.count * boxes.length, 16) / boxes.length));
    let j = 0;
    ds.fields.forEach((f) => {
      const grey = f.kind === 'tint', inside = { x: f.r.x + ds.pad, y: f.r.y + ds.pad, w: Math.max(1, f.r.w - 2 * ds.pad), h: Math.max(1, f.r.h - 2 * ds.pad) };
      if (f.hold === 'photo') {
        const p = photoOf(spec.photo?.id), ch = photoChoice(spec);
        if (p) out.push(photoItem(p, { role: 'box', box: f.r, layer: 'back', at: 0, cut: 'rect' }, ch.scale, ch.x, ch.y, c.P.ground, treatOf(spec, c.P, DS_TREATMENTS), c.W / 1080));
        return;
      }
      if (f.hold === 'planes') { out.push(one(c, plan, 'planes', f.r, j++, order, grey, { ...planes, unit: c.W })); return; }
      if (f.hold === 'panel') { out.push(one(c, plan, 'partition', f.r, j++, order, grey, { turn: 45, bar: ds.bar })); return; }
      if (f.hold !== 'graphic') return;
      // in a long field the squares are a target, the partition a ladder and the checker a zigzag; in the other fields they come three times as often
      const long = Math.max(inside.w, inside.h) > 1.6 * Math.min(inside.w, inside.h);
      const near = ['squares', 'partition', 'checker'], u = rg(), all = can.filter((n) => !used.includes(n) && n !== motif), pool = long ? all.filter((n) => !near.includes(n)) : [...all, ...all.filter((n) => near.includes(n)), ...all.filter((n) => near.includes(n))], from = pool.length ? pool : can, name = j === 0 && motif ? motif : from[Math.floor(u * from.length)];
      used.push(name);
      out.push(one(c, plan, name, inside, j++, order, grey, {}));
    });
    return out;
  },
};

const ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
const accentOrder = (u: number) => ORDERS[Math.floor(u * ORDERS.length) % ORDERS.length];

function one(c: PartCtx, plan: Plan, name: string, box: GraphicItem['box'], j: number, order: number[], grey: boolean, extra: Record<string, number>): GraphicItem {
  const { spec, rg, P, W } = c, G = GRAPHICS[name], g = greyOf(P), bg = grey ? g.hex : P.ground;
  const ps = held(name, chooseParams(G, spec.params, rg), (k) => typeof spec.params[paramKey(name, k)] === 'number', rg());
  coarse(name, box, ps, (k) => typeof spec.params[paramKey(name, k)] === 'number', W, rg());
  const list = accentsIn(P), acc = order.map((i) => list[i].hex), a = acc[j % 3], b = acc[(j + 1) % 3], d = acc[(j + 2) % 3];
  const mixes = (cs: Record<string, string>) => Object.fromEntries(Object.entries(cs).flatMap(([k, v]) => { const m = list.find((x) => x.hex === v)?.mix; return m ? [[k, m]] : []; }));
  // what is drawn in one accent alone takes one that shows on its field, else the ink
  const alone = [a, b, d].find((x) => contrast(x, bg) >= 1.45) ?? P.ink;
  const colours: Record<string, string> = name === 'partition' || name === 'planes' ? { a, b, c: d, ink: P.ink, bg } : name === 'grid' ? { line: P.ink, bg } : name === 'checker' ? { a: alone, b: bg } : { a: alone, ink: P.ink, bg };
  const it = prepare(mkGraphic(name, box, mix(spec.seeds.graphic, 0xde50 + j), 0, colours, [...new Set(Object.values(colours))], { W, mod: Math.max(box.w / 6, W / 24), level: 1, ...(name === 'grid' ? { line: Math.max(4 * (W / 1080), 0.4 * (plan.ds?.bar ?? 0)) } : {}), ...ps, ...extra }), G);
  const mixed = { ...mixes(colours), ...it.mixed, ...(grey ? { [name === 'checker' ? 'b' : 'bg']: g.mix } : {}) };
  return { ...it, layer: 'back', ...(Object.keys(mixed).length ? { mixed } : {}), ...(j === 0 ? { lead: true } : {}) };
}
