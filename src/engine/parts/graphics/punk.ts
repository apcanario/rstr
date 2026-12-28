/**
 * Punk / Zine graphics (spec 8.17, R37), all flat and all under the type: one picture on a print of its own, a small thing beside it at
 * the most, and the layout's own forms (a torn sheet, a band, a rule, a field). The boxes and what suits each are the layout's
 * (`PkArt`); the photo takes the picture's print. Every typed layer lies on paper, so nothing keeps off it. A value set by hand is
 * drawn as set.
 */
import type { Form } from '../../../data/palettes/types';
import { contrast } from '../../colour';
import { libraryControls, motifPicker, paramChoice, withDrawn } from '../../controls';
import { allowedOf } from '../../elements';
import { rectQuad, xfQuad, type Rect, type Xf } from '../../geom';
import { GRAPHICS, prepare } from '../../graphics';
import { chooseParams, paramKey } from '../../graphics/params';
import { mkGraphic } from '../../items';
import { photoChoice, photoItem, photoOf } from '../../photo';
import { mix, pick, rng } from '../../rng';
import type { GraphicItem, Item } from '../../scene';
import { treatOf, type TreatList } from '../../treat';
import type { GraphicsPart, PartCtx } from '../types';
import { PK_GRAPHICS, pkHex, pkRect, type PkArt, type PkRole } from '../shared/punk';

/** Spec 8.17: the copier's picture, threshold (the favourite), halftone, dither, mono. */
const TREATMENTS: TreatList = { allow: ['threshold', 'halftone', 'dither', 'mono'], favourite: 'threshold' };
/** A graphic's colours on a role: `a` the loud one that is seen there, `ink` the next, `bg` the paper that prints lie on. */
function tones(P: Form, on: PkRole, name: string, r: () => number): Record<string, string> {
  const B = pkHex(P, on), seen = (h: string) => contrast(h, B) >= 1.35, toner = pkHex(P, 'toner'), paper = pkHex(P, 'paper'), order = r() < 0.62 ? [P.accent, toner, paper] : [toner, P.accent, paper], a = order.find(seen) ?? P.ink;
  // print is black on paper, whatever it lies on, with one piece in the spot
  if (name === 'cutouts') return { a: contrast(P.accent, B) >= 1.2 && P.accent !== toner ? P.accent : contrast(paper, B) >= 1.2 ? pkHex(P, 'tape') : P.accent, ink: toner, bg: paper };
  const k = [toner, paper, P.accent].filter((h) => h !== a).find(seen) ?? a;
  return name === 'arrow' ? { ink: a } : { a, ink: k };
}
/** The drawn values held to the manner: few parts, coarse, even. */
function held(c: PartCtx, name: string, p: Record<string, number>, art: PkArt): Record<string, number> {
  const out = { ...p }, own = (k: string) => typeof c.spec.params[paramKey(name, k)] === 'number', set = (k: string, v: number) => { if (!own(k)) out[k] = v; }, from = (k: string, a: number, z: number) => { const R = GRAPHICS[name].params[k]; set(k, a + ((z - a) * (p[k] - R.min)) / (R.max - R.min || 1)); if (R.int) set(k, Math.round(out[k])); }, tall = art.r.h > art.r.w * 1.15;
  if (name === 'dots') { from('pitch', art.full ? 0.034 : 0.022, art.full ? 0.085 : 0.05); from('falloff', 0.5, 1.5); set('fx', [0, 1, 0.5, 0, 1][Math.floor(p.fx * 4.99)]); set('fy', [0, 0, 1, 1, 0.5][Math.floor(p.fy * 4.99)]); }
  if (name === 'lines') { from('count', art.full ? 9 : 6, art.full ? 26 : 16); from('weight', 0.42, 0.66); from('prog', 0, 0.8); set('inkEvery', 0); }
  if (name === 'torn') { set('cover', art.full ? 0.45 + 0.25 * p.cover : 0.6 + 0.3 * p.cover); from('teeth', 40, 90); from('depth', 0.008, 0.018); }
  if (name === 'tape') { from('count', 2, 4); from('length', 0.16, 0.26); from('width', 0.04, 0.06); from('turn', 0.2, 0.9); }
  if (name === 'scribble') { from('points', 22, 46); from('weight', 0.007, 0.014); from('spread', 0.3, 0.5); }
  if (name === 'redact') { from('count', 3, 5); from('height', 0.035, 0.05); from('length', 0.75, 1); }
  if (name === 'burst') { set('outline', 0); from('points', 11, 20); from('depth', 0.62, 0.8); from('scale', 0.9, 1); }
  if (name === 'arrow') { set('dir', tall ? 2 + (p.dir % 2) : p.dir % 2); from('count', 1, art.second ? 1 : 3); from('weight', 0.32, 0.46); from('head', 0.32, 0.5); }
  if (name === 'hazard') { set('form', 1); from('pitch', art.full ? 0.09 : 0.14, art.full ? 0.2 : 0.3); set('weight', 0.5); set('base', 0); }
  if (name === 'disc') { set('sat', 0); from('radius', 0.44, 0.49); set('cx', 0.5); set('cy', 0.5); }
  if (name === 'spray') { from('size', 0.62, 0.82); set('shape', art.second ? p.shape : [0, 2, 3, 4, 2][p.shape] ?? 0); if (tall && out.shape === 1) set('shape', 2); }
  if (name === 'cutouts') { from('pieces', 2, art.full ? 5 : 4); from('size', 0.6, 0.75); from('turn', 0, 9); from('print', 0.45, 1); from('screen', 0.022, 0.05); }
  return out;
}
const inset = (r: Rect, d: number): Rect => ({ x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d });

export const punkGraphics: GraphicsPart = {
  id: 'punk', uses: PK_GRAPHICS, vocab: PK_GRAPHICS, motifs: PK_GRAPHICS,
  treatments: TREATMENTS,
  // the photo takes the print that the layout gives it: no search for its place
  ownPhoto: true,
  pickFor: () => ({ layout: 'flyer' }),
  controls: (q) => { const [a, b] = q.scene.graphics; return [withDrawn(motifPicker(PK_GRAPHICS, 'Graphic'), a), ...(b ? [withDrawn(paramChoice('graphics.second', 'Second', PK_GRAPHICS), b)] : []), ...libraryControls(q, PK_GRAPHICS)]; },
  place(c, plan) {
    const pk = plan.pk, out: Item[] = []; if (!pk) return out;
    const { P, W, spec } = c, params = spec.params, can = allowedOf(spec.pick.elements, PK_GRAPHICS), hand = spec.pick.motif && PK_GRAPHICS.includes(spec.pick.motif) ? spec.pick.motif : null, asked = params['graphics.second'], photo = photoOf(spec.photo?.id), forms = pk.forms.map((f) => ({ f, it: pkRect(P, f.r, f.role, { poly: f.poly, rot: f.rot, part: f.part }) }));
    out.push(...forms.filter((x) => !x.f.over && x.f.part === 'form').map((x) => x.it));
    const used: string[] = [], shown = photo ? pk.arts.findIndex((a) => a.photo) : -1; let lead = false;
    pk.arts.forEach((art, i) => {
      const r = rng(mix(spec.seeds.graphic, 0x9a00 + (art.second ? 7 : 0))), R = art.r, at: Xf | undefined = art.rot ? { x: R.x + R.w / 2, y: R.y + R.h / 2, rot: art.rot } : undefined, box: Rect = at ? { x: -R.w / 2, y: -R.h / 2, w: R.w, h: R.h } : R, set = (g: GraphicItem) => { if (at) { g.frame = at; g.quad = xfQuad(at, rectQuad(box)); } g.layer = 'back'; return g; };
      const print = () => {
        if (art.rim) out.push(pkRect(P, inset(R, art.rim.w), art.rim.role, { rot: art.rot, part: 'frame' }));
      }, tape = () => {
        const n = art.tape ?? 0, q = rng(mix(spec.seeds.layout, 0x7a9e)), w = W * 0.125, h = W * 0.044, d = art.rim?.w ?? 0;
        // over the upper corners, at 45 degrees or nearly
        for (const s of n === 2 ? [-1, 1] : n === 1 ? [q() < 0.5 ? -1 : 1] : []) {
          const u = s * (R.w / 2 + d - W * 0.012), v = -R.h / 2 - d + W * 0.012, co = Math.cos(art.rot ?? 0), si = Math.sin(art.rot ?? 0), end = (e: number, z: number) => Array.from({ length: 7 }, (_, j) => [e + (j % 2 ? z : 0) * (0.6 + 0.4 * q()), j / 6]);
          out.push(pkRect(P, { x: R.x + R.w / 2 + u * co - v * si - w / 2, y: R.y + R.h / 2 + u * si + v * co - h / 2, w, h }, 'tape', { poly: [...end(1, -0.035), ...end(0, 0.035).reverse()].flat(), rot: (art.rot ?? 0) + s * (0.7 + 0.16 * q()), part: 'tape' }));
        }
      };
      if (i === shown) {
        const ch = photoChoice(spec), q = photoItem(photo!, { role: art.full ? 'ground' : 'box', box, ...(at ? { frame: at } : {}), layer: 'back', at: 0, cut: 'rect' }, ch.scale, ch.x, ch.y, pkHex(P, 'paper'), treatOf(spec, P, TREATMENTS), W / 1080);
        q.params.share = 1;
        print(); out.push(q); tape();
        return;
      }
      if (photo && shown < 0 && !art.second) return;
      const u = r() * 100, mine = can.filter((n) => art.pool.includes(n)), from = mine.length ? mine : can, other = from.filter((n) => n !== art.pool[0] && !used.includes(n)), wish = art.second ? (typeof asked === 'string' && PK_GRAPHICS.includes(asked) ? asked : null) : hand;
      if (!from.length && !wish) return;
      const name = wish ?? ((u < art.own && from.includes(art.pool[0]) && !used.includes(art.pool[0])) || !other.length ? (from.includes(art.pool[0]) ? art.pool[0] : from[0]) : pick(r, other));
      used.push(name);
      // cut pieces lie on the sheet itself, everything else is printed on its own paper
      const bare = name === 'cutouts' && !art.full, on: PkRole = bare ? 'ground' : art.on ?? 'ground', C = tones(P, on, name, rng(mix(spec.seeds.graphic, 0x9b00 + i))), g = mkGraphic(name, box, mix(spec.seeds.graphic, 0x9c + i), 0, C, [...new Set(Object.values(C))], { W, mod: plan.module, ...held(c, name, chooseParams(GRAPHICS[name], params, r), art) });
      if (art.on && !bare) g.plate = pkHex(P, on);
      const q = set(prepare(g, GRAPHICS[name]));
      if (!art.second && !lead) { q.lead = true; lead = true; }
      if (!bare) print(); out.push(q); if (!bare) tape();
    });
    out.push(...forms.filter((x) => x.f.over || x.f.part !== 'form').map((x) => x.it));
    return out;
  },
};
