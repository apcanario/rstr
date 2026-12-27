/**
 * Art Deco graphics (spec 8.16, R36), all flat. Every library graphic is drawn by its left half and reflected (`mirror`), in a box
 * on the axis, or stands on the left with its reflection on the right (`flip`). The boxes, what suits each and what its place
 * holds it to are the layout's (`AdArt`); the layout's own bars and forms lie under or over them; a photo fills its panel.
 * The parts stay few and large: one accent, `accent2` on a cut-in at most. A value set by hand is drawn as set.
 */
import type { Form } from '../../../data/palettes/types';
import { GRAPHICS, prepare } from '../../graphics';
import { chooseParams, paramKey } from '../../graphics/params';
import type { Rect } from '../../geom';
import { mkGraphic, mkRect } from '../../items';
import { mix, pick, rng } from '../../rng';
import type { GraphicItem, Item } from '../../scene';
import { photoChoice, photoItem, photoOf } from '../../photo';
import { treatOf, type TreatList } from '../../treat';
import { allowedOf } from '../../elements';
import { libraryControls, motifPicker, paramChoice, withDrawn } from '../../controls';
import { contrast } from '../../colour';
import type { GraphicsPart, PartCtx } from '../types';
import { reflected } from '../shared/centred';
import { AD_GRAPHICS, type AdArt, type AdRole } from '../shared/artdeco';

/** Spec 8.16: duotone in ink and accent (the favourite), mono, posterise, colour. */
const TREATMENTS: TreatList = { allow: ['duotone', 'mono', 'posterise', 'colour'], favourite: 'duotone' };
/** What reads in a small disc that is cut into another graphic: a stepped form or a tooth cut by a circle looks like a face. */
const IN_DISC = ['scallop', 'rays', 'rings', 'squares', 'gradgrid', 'arcs', 'disc'];
const hexOf = (P: Form, r: AdRole): string => P[r] ?? P.accent;
/** What stands whole in its panel: nothing is cut into it by the seed. */
const WHOLE = ['ziggurat', 'steps', 'tri', 'disc', 'squares', 'gradgrid'];
/** A graphic's colours on a role: on the page in the accent, with the ink beside it; on a colour in what shows on it. */
function tones(P: Form, bg: AdRole): Record<string, string> {
  const B = hexOf(P, bg), shows = (h: string) => contrast(h, B) >= 1.35, a = (bg === 'accent' ? [P.ink, P.ground] : [P.accent, P.ink, P.ground]).filter(shows).find((h) => h !== B) ?? P.ink, k = [P.ink, P.ground, P.accent].filter((h) => h !== a && h !== B).find(shows) ?? a;
  return { a, ink: k, bg: B };
}

/** The drawn values held to the manner: few parts, even, on the axis. */
function held(c: PartCtx, art: Pick<AdArt, 'hold' | 'r'>, name: string, p: Record<string, number>, small: boolean): Record<string, number> {
  const out = { ...p }, own = (k: string) => typeof c.spec.params[paramKey(name, k)] === 'number', set = (k: string, v: number) => { if (!own(k)) out[k] = v; }, most = (k: string, v: number) => set(k, Math.min(out[k], v)), least = (k: string, v: number) => set(k, Math.max(out[k], v)), from = (k: string, a: number, z: number) => { const R = GRAPHICS[name].params[k]; set(k, a + ((z - a) * (p[k] - R.min)) / (R.max - R.min || 1)); if (R.int) set(k, Math.round(out[k])); }, long = art.r.h / art.r.w;
  if ('inkEvery' in out) set('inkEvery', p.inkEvery === 2 || p.inkEvery === 3 ? p.inkEvery : 0);
  if (name === 'rays') { set('kind', 1); set('period', 8); set('series', 0); set('weight', 0.5 + 0.12 * p.weight); const full = Number(art.hold?.rays?.fan ?? 0) === 0, quarter = art.hold?.rays?.fan === 2; const t = [[12, 1], [16, 0], [18, 1], [20, 3], [24, 1], [32, 0]][Math.floor(p.count) % 6]; if (!own('count')) { const n = small ? 12 : t[0], turn = full ? 2 : quarter ? 0.5 : 1; out.count = Math.max(4, Math.round(n * turn)); if (!own('module')) out.module = t[1]; } set('inkEvery', 0); out.even = 1; }
  if (name === 'arcs') { from('count', 5, small ? 6 : 11); set('reach', 1); from('gap', 0.35, 0.9); set('grow', 0); if (p.series === 1 || p.series === 2) set('series', 3); }
  if (name === 'rings') { from('count', small ? 3 : 5, small ? 6 : 12); from('weight', 0.4, 0.7); from('prog', 0, 0.5); }
  if (name === 'scallop') { from('across', small ? 3 : 4, small ? 5 : 9); least('weight', 0.2); from('rise', 0.5, 0.62); if (small) { most('arcs', 3); set('inkEvery', 0); } if (art.r.w < c.W * 0.2) { set('across', 3); most('arcs', 2); } }
  if (name === 'ziggurat') { if (p.render === 1 && p.lines > 16) set('render', p.lines % 2 ? 0 : 2); from('steps', 4, long > 2.4 ? 9 : 7); least('weight', small ? 0.02 : 0.009); most('weight', long > 2.4 ? 0.06 : 0.026); set('series', p.series === 3 ? 3 : 0); from('lines', long > 2.4 ? 4 : 14, long > 2.4 ? 6 : 30); if (long > 2.4) set('weight', 0.035); }
  if (name === 'zigzag') { from('teeth', long > 2.4 ? 1 : small ? 2 : 3, long > 2.4 ? 2 : small ? 4 : 9); from('rows', long > 2.4 ? 8 : 3, long > 2.4 ? 20 : small ? 6 : 10); from('weight', 0.35, 0.7); from('slope', 0.7, 1.4); }
  if (name === 'tri') { if (p.form !== 1) set('form', 2); from('count', small ? 4 : 7, small ? 6 : 12); set('dir', 0); set('series', p.series === 3 ? 3 : 0); set('period', 8); set('module', 3); if (out.form === 1) { set('count', 3 + (Math.floor(p.count) % 3) * 2); set('series', 0); set('period', 2); } }
  if (name === 'steps') { from('count', long > 2.4 ? 9 : 7, long > 2.4 ? 18 : 15); if (!art.hold?.steps) set('side', 0); if (long <= 2.4) most('count', Math.max(5, Math.floor(art.r.w / (c.W * 0.021)))); set('form', 0); least('top', 0.86); most('gap', 0.3); set('period', 24); set('series', p.series === 3 ? 3 : 0); }
  if (name === 'disc') { set('sat', 0); set('radius', 0.44); set('cx', 0.5); set('cy', 0.5); }
  if (name === 'lines') { from('count', 5, small ? 8 : long > 2.4 ? 24 : 15); from('weight', 0.4, 0.65); from('prog', 0, 0.6); }
  if (name === 'bars') { set('angle', 0); from('count', 9, small ? 12 : 19); from('weight', 0.4, 0.65); from('prog', 0, 0.4); }
  if (name === 'quarter') { set('rule', 1); set('half', 0); set('tiles', 0); set('roles', 1); set('cols', 2 * Math.max(1, Math.min(small ? 2 : 4, Math.round(p.cols / 3)))); }
  if (name === 'squares') { most('count', small ? 5 : 8); set('turn', p.turn === 2 ? 0 : p.turn); if (out.turn === 1) set('module', 4); set('size', 1); set('cx', 0.5); set('cy', 0.5); set('fill', 0); set('period', 13); }
  if (name === 'gradgrid') { set('cols', 2 * Math.round(Math.max(3, Math.min(small ? 4 : 7, p.cols / 3)))); if (p.what === 2) set('what', 0); if (![0, 1, 2].includes(p.prim)) set('prim', 0); set('grade', p.grade === 3 ? 3 : 2); least('hi', 0.8); most('hi', 1); }
  for (const [k, v] of Object.entries(art.hold?.[name] ?? {})) set(k, v);
  return out;
}

export const artdecoGraphics: GraphicsPart = {
  id: 'artdeco', uses: AD_GRAPHICS, vocab: AD_GRAPHICS, motifs: AD_GRAPHICS,
  treatments: TREATMENTS,
  // the photo fills the panel that the layout gives it: no search for its place
  ownPhoto: true,
  pickFor: () => ({ layout: 'arch' }),
  controls: (q) => {
    const first = q.scene.graphics[0], cutIn = q.scene.items.find((g) => g.kind === 'graphic' && typeof g.params.cutAs === 'string'), none = q.spec.params['graphics.cut'] === 0;
    return [
      withDrawn(motifPicker(AD_GRAPHICS, 'Graphic'), first),
      paramChoice('graphics.cut', 'Cut in', [0, 1], (v) => String(v)),
      ...(none ? [] : [withDrawn(paramChoice('graphics.second', 'Second', AD_GRAPHICS.filter((n) => n !== first)), cutIn?.kind === 'graphic' ? cutIn.name : undefined)]),
      ...libraryControls(q, AD_GRAPHICS),
    ];
  },
  place(c, plan) {
    const ad = plan.ad, under: Item[] = [], over: Item[] = [];
    if (!ad) return [];
    const { P, W, spec } = c, params = spec.params, can = allowedOf(spec.pick.elements, AD_GRAPHICS), hand = spec.pick.motif && AD_GRAPHICS.includes(spec.pick.motif) ? spec.pick.motif : null, photo = photoOf(spec.photo?.id);
    const make = (name: string, r: Rect, k: number, on: AdRole, p: Record<string, number>): GraphicItem => { const C = tones(P, on), plate = on === 'ground' ? undefined : C.bg, g = mkGraphic(name, r, mix(spec.seeds.graphic, 0xad0 + k), 0, C, [...new Set(Object.values(C))], { W, mod: plan.module, ...p }); if (plate) g.plate = plate; const q = prepare(g, GRAPHICS[name]); q.layer = 'back'; return q; };
    let lead = false;
    const used: string[] = [];
    ad.arts.forEach((art, i) => {
      const r = rng(mix(spec.seeds.graphic, 0xad00 + i));
      if (photo && art.photo) {
        const ch = photoChoice(spec), q = photoItem(photo, { role: 'box', box: art.r, layer: 'back', at: 0, cut: art.cut ?? 'rect' }, ch.scale, ch.x, ch.y, P.ground, treatOf(spec, P, TREATMENTS), W / 1080);
        q.params.share = 1;
        under.push(q);
        return;
      }
      if (!art.pool.length) return;
      const u = r() * 100, own = can.filter((n) => art.pool.includes(n)), fit = own.length ? own : can, other = fit.filter((n) => n !== art.pool[0] && !used.includes(n));
      const name = !art.second && hand ? hand : (u < art.own && fit.includes(art.pool[0])) || !other.length ? (fit.includes(art.pool[0]) ? art.pool[0] : fit[0]) : pick(r, other), small = Math.max(art.r.w, art.r.h) < W * (art.cut ? 0.56 : 0.36);
      used.push(name);
      const g = make(name, art.r, i, art.on ?? 'ground', held(c, art, name, chooseParams(GRAPHICS[name], params, r), small));
      if (art.cut) g.cut = art.cut;
      if (art.pair) under.push(g, { ...g, box: reflected(art.r, ad.cx), quad: g.quad.map(([x, y]) => [2 * ad.cx - x, y]) as GraphicItem['quad'], flip: true }); else { g.mirror = true; under.push(g); }
      if (!art.second && !lead) { g.lead = true; lead = true; }
      // a disc on the axis is cut into the panel of a medallion or an arch, now and then
      const n = params['graphics.cut'], second = params['graphics.second'], asked = typeof second === 'string' && AD_GRAPHICS.includes(second), v = r();
      if (art.second || art.pair || !(typeof n === 'number' ? n > 0 : asked || (art.cutAt && !WHOLE.includes(name) && v < 0.45))) return;
      const at = art.cutAt ?? { y: art.r.y + art.r.h * 0.5, d: Math.min(art.r.w, art.r.h) * 0.42 }, d = 2 * Math.round(Math.min(at.d, art.r.w * 0.6, art.r.h * 0.6) / 2), pool = can.filter((x) => x !== name && IN_DISC.includes(x)), nm = asked && second !== name ? (second as string) : pool.length ? pick(r, pool) : name;
      const roles = (['ground', 'ink', 'accent', 'accent2'] as AdRole[]).filter((x) => hexOf(P, x) !== hexOf(P, art.on ?? 'ground') && (x !== 'accent2' || P.accent2)), role = roles.length ? pick(r, roles) : 'ink', box: Rect = { x: ad.cx - d / 2, y: at.y - d / 2, w: d, h: d };
      const h = make(nm, box, 40 + i, role, held(c, { r: box, hold: { rays: { fan: 0, cx: 0.5, cy: 0.5 }, arcs: { cx: 0.5, cy: 0.5, length: 1 }, rings: { cx: 0.5, cy: 0.5 }, gradgrid: { fx: 0.5, fy: 0.5 } } }, nm, chooseParams(GRAPHICS[nm], params, r), true));
      h.plate = h.colours.bg; h.cut = 'disc'; h.mirror = true; h.layer = 'front'; h.params.cutAs = 'disc';
      over.push(h);
    });
    const bar = (b: (typeof ad.bars)[number]) => ({ ...mkRect(b.r, hexOf(P, b.role), { part: b.part }), ...(b.poly ? { poly: b.poly } : {}) });
    const top: Item[] = [];
    if (ad.plate) { const R = ad.plate, hex = contrast(P.accent, P.ground) >= 1.6 ? P.accent : P.ink, rim = (d: number, t: number) => [{ x: R.x + d, y: R.y + d, w: R.w - 2 * d, h: t }, { x: R.x + d, y: R.y + R.h - d - t, w: R.w - 2 * d, h: t }, { x: R.x + d, y: R.y + d, w: t, h: R.h - 2 * d }, { x: R.x + R.w - d - t, y: R.y + d, w: t, h: R.h - 2 * d }].map((q) => mkRect(q, hex, { part: 'frame' })); top.push(mkRect(R, P.ground, { plate: true }), ...rim(14, 6), ...(ad.frame === 'double' || ad.frame === 'stepped' ? rim(28, 2) : [])); }
    // the rim of a panel lies under what the panel holds, the sun over the rays
    return [...ad.bars.filter((b) => !b.over).map(bar), ...under, ...ad.bars.filter((b) => b.over).map(bar), ...over, ...top];
  },
};
