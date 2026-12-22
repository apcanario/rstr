/**
 * Bauhaus graphics (spec 8.13, R33). First the library graphic in the box the layout gave it, by the combination rule of
 * spec 8.0 (Dessau: about six rolls in ten cut a second graphic in, one in ten a third; Neue, the quiet dialect: about three
 * in ten cut one in, never a third); then the layout's own forms (the `forms` layout's trio, `diagonal`'s lone forms);
 * then the bars, the layout's own geometry, as `rect` items over everything under the text. Every draw is the graphic
 * stream's; boxes are the layout's, so the type and colour seeds move none of them (9.3).
 *
 * Colour. The forms take fixed colours wherever they are drawn (spec 8.13): the square `accent`, the triangle `accent2`, the
 * circle `accent3`. In Dessau a library graphic that is one of those forms takes its colour too (disc, rings, arcs and
 * quarter the circle's; tri the triangle's; squares and blocks the square's). Neue puts the accent on one thing: where
 * the layout gave it to a bar the graphics are in ink, else the first graphic carries it.
 */
import type { Form } from '../../../data/palettes/types';
import { GRAPHICS, prepare } from '../../graphics';
import { chooseParams, paramKey } from '../../graphics/params';
import { contrast } from '../../colour';
import { mkGraphic, mkRect } from '../../items';
import { mix, rng } from '../../rng';
import type { GraphicItem, Item } from '../../scene';
import type { GraphicsPart, PartCtx } from '../types';
import { libraryControls, motifPicker, paramChoice, withDrawn } from '../../controls';
import { CUTS, drawItems, swissDraw } from './swiss';
import { BH_GRAPHICS, DESSAU_GRAPHICS, NEUE_GRAPHICS, bauhausDialectOf } from '../shared/bauhaus';

const CIRCLE = ['disc', 'rings', 'arcs', 'quarter'], TRIANGLE = ['tri'];
/** The colour a Dessau graphic takes by the form it is (spec 8.13: Kandinsky's pairing). */
export const formRole = (name: string): 'accent' | 'accent2' | 'accent3' => (CIRCLE.includes(name) ? 'accent3' : TRIANGLE.includes(name) ? 'accent2' : 'accent');
/** The three forms' colours (trio's keys). */
export const formColours = (P: Form) => ({ sq: P.accent, tr: P.accent2 ?? P.accent, ci: P.accent3 ?? P.accent2 ?? P.accent, bg: P.ground });
/** The least contrast a form's fixed colour keeps with the plate it is drawn on; under it the plate's own mark colour stands in. */
const FORM_SHOWS = 1.3;
/** A Dessau graphic's colours: the form's fixed colour (`formRole`) wherever it shows on what is under it, first or cut in. */
function formTone(C: Record<string, string>, P: Form, name: string): Record<string, string> {
  const x = P[formRole(name)] ?? P.accent;
  if (x === C.a || contrast(x, C.bg) < FORM_SHOWS) return C;
  // the second mark colour is another than the form's own
  return { ...C, a: x, ink: C.ink.toLowerCase() === x.toLowerCase() ? C.a : C.ink };
}
/** Constructed graphics that alternate two colours: in one colour the second is the ground, not the tint `prepare` would mix (construct.ts). */
const TWO = ['squares', 'steps'];
/** A Neue graphic in one colour on `bg` (spec 8.13: ground, ink and one accent, so no tint; review R33 M6). */
const flat = (name: string, a: string, bg: string): Record<string, string> => ({ a, ink: TWO.includes(name) ? bg : a, bg });
/** The salt of Neue's quiet roll, and the roll: about three designs in ten with a graphic cut a second in (tested). */
const QUIET_SALT = 0x9e1e;
export const NEUE_CUT = 0.3;

const listOf = (d: string | undefined) => (d === 'neue' ? NEUE_GRAPHICS : DESSAU_GRAPHICS);

function trioItem(c: PartCtx, box: import('../../geom').Rect, one: number, k: number): GraphicItem {
  const C = formColours(c.P);
  const params = { W: c.W, ...chooseParams(GRAPHICS.trio, c.spec.params, c.rg), one };
  const g = prepare(mkGraphic('trio', box, mix(c.spec.seeds.graphic, 301 + k), 0, C, Object.values(C), params), GRAPHICS.trio);
  g.layer = 'back';
  return g;
}

export const bauhausGraphics: GraphicsPart = {
  id: 'bauhaus', uses: BH_GRAPHICS, vocab: BH_GRAPHICS, motifs: BH_GRAPHICS,
  vocabOf: { dessau: DESSAU_GRAPHICS, neue: NEUE_GRAPHICS },
  pickFor: (name) => (name === 'trio' ? { layout: 'forms' } : NEUE_GRAPHICS.includes(name) && !DESSAU_GRAPHICS.includes(name) ? { dialect: 'neue' } : {}),
  // spec 8.13: mono (the favourite), duotone in ink and accent, halftone, threshold
  treatments: { allow: ['mono', 'duotone', 'halftone', 'threshold'], favourite: 'mono' },
  // Neue's photo is in its picture box (spec 8.13 `typophoto`: the photo an equal of the type), so its page keeps 30% bare
  photoRolesOf: { neue: ['box'] },
  // spec 10.3 Graphic: the first graphic, how many cut in (Neue, the quiet dialect: none or one) and the second, and the
  // parameters of each graphic drawn; where the design's layout has no graphic box none of them (`Plan.inert`)
  controls: (q) => {
    const d = bauhausDialectOf(q.spec), list = listOf(d), first = q.scene.graphics[0];
    const cutIn = q.scene.items.find((g) => g.kind === 'graphic' && g.layer !== 'mark' && !!g.cut && g.name !== first);
    const none = q.spec.params['graphics.cut'] === 0;
    return [
      withDrawn(motifPicker(list, 'Graphic'), first),
      paramChoice('graphics.cut', 'Cut in', d === 'neue' ? [0, 1] : [0, 1, 2], (v) => String(v)),
      ...(none ? [] : [
        withDrawn(paramChoice('graphics.second', 'Second', list.filter((n) => n !== first)), cutIn?.kind === 'graphic' ? cutIn.name : undefined),
        withDrawn(paramChoice('graphics.cutShape', 'Cut as', CUTS.filter((x) => x !== 'block' || first === 'blocks')), cutIn?.kind === 'graphic' && typeof cutIn.params.cutAs === 'string' ? cutIn.params.cutAs : undefined),
      ]),
      ...libraryControls(q, list),
    ];
  },
  place(c, plan) {
    const bh = plan.bh, out: Item[] = [];
    if (!bh) return out;
    const d = plan.dialect, neue = d === 'neue', P = c.P;
    // the library graphic and its cut-ins (the combination rule of 8.0, by the shared Swiss draw). Neue, the quiet dialect,
    // has a roll of its own: one cut-in at most, none in a disc picture or on the axis's accent disc. In both a second
    // graphic or a cut shape picked by hand (spec 10.3) is cut in, unless Advanced set none
    const params = c.spec.params, set = params['graphics.cut'], single = !!bh.disc || !!plan.graphics;
    const pinned = (typeof params['graphics.second'] === 'string' && listOf(d).includes(params['graphics.second']) && params['graphics.second'] !== c.spec.pick.motif) || (typeof params['graphics.cutShape'] === 'string' && (CUTS as readonly string[]).includes(params['graphics.cutShape']));
    const quiet = rng(mix(c.spec.seeds.graphic, QUIET_SALT))() < NEUE_CUT;
    const n = single ? 0 : typeof set === 'number' ? (neue ? Math.min(1, set) : set) : neue ? (pinned || quiet ? 1 : 0) : pinned ? 1 : null;
    const cc = n === null ? c : { ...c, spec: { ...c.spec, params: { ...params, 'graphics.cut': n } } };
    const dr = plan.boxes.graphic ? swissDraw(cc, plan, listOf(d), (_n, p) => p) : null;
    // a first graphic picked by hand that the Swiss draw does not know (trio, elbow) is drawn as picked
    const hand = c.spec.pick.motif;
    if (dr && hand && listOf(d).includes(hand) && dr.first !== hand) { dr.first = hand; dr.params = chooseParams(GRAPHICS[hand], c.spec.params, rng(mix(c.spec.seeds.graphic, 0x707))); dr.cuts = dr.cuts.filter((k) => k.name !== hand); }
    // the second graphic picked by hand (spec 10.3): the first cut-in is that graphic, with its own parameters
    const second = c.spec.params['graphics.second'];
    if (dr && dr.cuts.length && typeof second === 'string' && listOf(d).includes(second) && second !== dr.first && second !== dr.cuts[0].name) {
      dr.cuts[0] = { ...dr.cuts[0], name: second, params: chooseParams(GRAPHICS[second], c.spec.params, rng(mix(c.spec.seeds.graphic, 0x708))) };
    }
    // what the design ignores (spec 10.3: a control is shown only where it changes the design): with no graphic box, the
    // graphic and its cut-ins; with no room for a cut-in (a disc picture, the axis's accent disc) the cut-ins
    const inert: string[] = [], CUT = ['graphics.cut', 'graphics.second', 'graphics.cutShape'];
    if (!plan.boxes.graphic) inert.push('pick.motif', ...CUT);
    else if (!dr) inert.push(...CUT);
    if (single) inert.push(...CUT, ...(plan.graphics ? ['pick.motif'] : []));
    if (dr) {
      const accentHere = bh.accent === 'graphic';
      if (neue) {
        // ground, ink and one accent, on one thing (spec 8.13): no plate in the accent, and no tint of the ink (`flat`
        // below; an elbow's two roles are both in its one colour)
        dr.reversed = false;
        for (const k of dr.cuts) { if (k.role === 'accent') k.role = 'ink'; if (k.name === 'elbow') k.params = { ...k.params, oneInk: 1 }; }
        if (dr.first === 'elbow' && !accentHere) { dr.params = { ...dr.params, oneInk: 1 }; inert.push(paramKey('elbow', 'roles')); }
      }
      const first = (C: Record<string, string>, name: string) => name === 'trio' ? { ...formColours(P), bg: C.bg } :
        neue ? (accentHere && P.accent !== P.ink ? { ...C, a: P.accent, ink: P.ink, bg: P.ground } : flat(name, P.ink, P.ground)) : formTone(C, P, name);
      const cut = (C: Record<string, string>, _r: string, name: string) => (name === 'trio' ? { ...formColours(P), bg: C.bg } : neue ? flat(name, C.bg === P.ink ? P.ground : P.ink, C.bg) : formTone(C, P, name));
      const its = drawItems(c, plan, dr, [], { first, cut });
      // a disc picture: the graphic in it is cut to the disc (spec 8.13 `typophoto`)
      if (bh.disc) for (const it of its) if (it.kind === 'graphic' && it.box === plan.boxes.graphic) it.cut = 'disc';
      out.push(...its);
    }
    // the layout's own forms, in their fixed colours
    if (bh.trio) out.push(trioItem(c, bh.trio, 0, 0));
    bh.forms.forEach((f, i) => out.push(trioItem(c, f.r, f.one, i + 1)));
    if (inert.length) plan.inert = [...new Set([...(plan.inert ?? []), ...inert])];
    // the bars over every graphic, under the text
    for (const b of bh.bars) out.push(mkRect(b.r, P[b.role], { part: 'bar' }));
    return out;
  },
};
