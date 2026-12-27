/**
 * Constructivist graphics (spec 8.15, R35), all flat. The library graphic of the design goes in the box that the layout gave
 * it, in the frame of the design's angle, or cut to the layout's disc; then the layout's own bars and forms (wedge, struts,
 * arrow), then the field under the foot. Its parameters are held so that every stroke is on the angle or square to it and
 * the parts stay few and large; a value set by hand is drawn as set. `accent2` goes on one shape at most: the disc.
 */
import type { Form } from '../../../data/palettes/types';
import { GRAPHICS, prepare } from '../../graphics';
import { chooseParams, paramKey } from '../../graphics/params';
import { FILLS } from '../../graphics/blocks';
import { rectQuad, xfQuad, type Rect } from '../../geom';
import { mkGraphic, mkRect } from '../../items';
import { mix, pick, rng } from '../../rng';
import type { GraphicItem, Item } from '../../scene';
import { photoOf } from '../../photo';
import { allowedOf } from '../../elements';
import { libraryControls, motifPicker, paramChoice, withDrawn } from '../../controls';
import type { GraphicsPart, PartCtx, Plan } from '../types';
import { CV_GRAPHICS, type CvBar, type CvPlan, type CvRole } from '../shared/constructivist';

const CUTS = ['disc', 'band'] as const;
const hexOf = (P: Form, r: CvRole): string => P[r] ?? P.ground;
/** What reads in a disc and in a band: strokes and rings. A block, a step or an arrow cut by a circle is a broken shape. */
const IN_DISC = ['rings', 'rays', 'tri', 'bars', 'lines', 'hazard', 'dots', 'struts'], IN_BAND = ['lines', 'bars', 'dots', 'hazard'];
/** Shapes that stand alone: nothing is cut into them, and a low corner of the page has no room for them. */
const ALONE = ['struts', 'wedge', 'arrow'];
/** A graphic's two colours on a role; where the palette has too few, the next that shows. */
function tones(P: Form, bg: CvRole, plain: boolean): Record<string, string> {
  const B = hexOf(P, bg), want: CvRole[] = bg === 'ground' ? ['accent', 'ink'] : bg === 'ink' ? (plain ? ['ground', 'ground'] : ['ground', 'accent']) : plain ? ['ink', 'ink'] : ['ink', 'ground'];
  const ok = (r: CvRole, not?: string) => hexOf(P, r) !== B && hexOf(P, r) !== not, a = [...want, 'ink', 'ground'].find((r) => ok(r as CvRole)) as CvRole;
  const k = plain ? a : (([want[1], 'ink', 'ground', 'accent'] as CvRole[]).find((r) => ok(r, hexOf(P, a))) ?? a);
  return { a: hexOf(P, a), ink: hexOf(P, k), bg: B };
}

/** The drawn parameters held to the manner: few parts, on the angle; a parameter set by hand stays. */
function held(c: PartCtx, plan: Plan, cv: CvPlan, name: string, p: Record<string, number>, plain: boolean): Record<string, number> {
  const out = { ...p }, set = (k: string, v: number) => { if (typeof c.spec.params[paramKey(name, k)] !== 'number') out[k] = v; }, most = (k: string, v: number) => set(k, Math.min(out[k], v)), least = (k: string, v: number) => set(k, Math.max(out[k], v));
  const corner = plan.frame === 'corner', disc = !!cv.disc;
  if (name === 'bars') { set('angle', plan.gframe ? (p.angle > 0 ? 90 : 0) : cv.angle > 0 ? 90 - cv.angle : -90 - cv.angle); most('count', disc ? 7 : 12); least('weight', 0.5); }
  if (name === 'lines') { most('count', disc ? 8 : 14); least('weight', 0.4); }
  if (name === 'rings') { most('count', 8); least('weight', 0.35); if (disc) { set('cx', 0.5); set('cy', 0.5); } }
  if (name === 'arcs') { most('count', 8); if (disc) { set('cx', 0.5); set('cy', 0.5); } else { set('cx', Math.max(0.1, Math.min(0.9, p.cx))); set('cy', Math.max(0.3, Math.min(1, p.cy))); } }
  if (name === 'rays') { most('count', corner ? 18 : 24); set('kind', 1); least('weight', 0.4); if (corner) { set('cx', cv.angle > 0 ? 1 : 0); set('cy', 0); set('fan', 2); } else if (disc) { set('fan', 0); set('cx', 0.5); set('cy', 0.5); } }
  if (name === 'tri') { most('form', 2); most('count', 9); }
  if (name === 'steps') { most('count', 10); least('top', 0.7); }
  if (name === 'dots') { if (disc) set('pitch', Math.max(0.02, Math.min(0.034, p.pitch))); else set('pitch', Math.max(0.035, Math.min(0.09, p.pitch))); }
  if (name === 'disc') { set('sat', 0); set('radius', 0.5); }
  if (name === 'arrow') { most('count', 3); least('weight', 0.34); }
  if (name === 'hazard') { set('form', 1); set('pitch', Math.max(0.12, Math.min(0.3, p.pitch))); set('base', 0); }
  if (name === 'blocks') { set('disc', 0); if (typeof c.spec.params[paramKey(name, 'fill')] !== 'number' && FILLS[p.fill].filter(Boolean).length < 2) { const two = FILLS.map((f, i) => (f.filter(Boolean).length >= 2 ? i : -1)).filter((i) => i >= 0); out.fill = two[p.fill % two.length]; } }
  if (name === 'wedge') set('dir', 2 * Math.floor(p.dir / 2));
  if (name === 'struts') { least('weight', 0.045); least('members', 6); if (corner) { most('members', 7); set('weight', 0.06); } if (plan.frame === 'tower') { least('members', 7); most('beams', 2); } }
  if (plain && 'inkEvery' in out) set('inkEvery', 0);
  return out;
}

const framed = (g: GraphicItem, plan: Plan): GraphicItem => (plan.gframe ? { ...g, frame: plan.gframe, quad: xfQuad(plan.gframe, rectQuad(g.box)) } : g);
const barItem = (P: Form, b: CvBar, part: 'field' | undefined) => mkRect(b.r, hexOf(P, b.role), { ...(b.xf ? { xf: b.xf } : {}), ...(part ? { part } : {}) });

export const constructivistGraphics: GraphicsPart = {
  id: 'constructivist', uses: CV_GRAPHICS, vocab: CV_GRAPHICS, motifs: CV_GRAPHICS,
  // the disc and the arrow that a layout sets are its own: the library's are drawn where the graphic has a page of its own
  pickFor: (name) => (name === 'disc' || name === 'arrow' ? { layout: 'corner' } : {}),
  // spec 8.15: duotone in ink and accent (the favourite), mono, halftone, threshold
  treatments: { allow: ['duotone', 'mono', 'halftone', 'threshold'], favourite: 'duotone' },
  // a box, a disc or a band on the angle; where the layout has a disc the photo fills it
  photoRoles: (plan) => (plan.cv?.disc ? ['box'] : ['box', 'disc', 'band']),
  controls: (q) => {
    const first = q.scene.graphics[0], cutIn = q.scene.items.find((g) => g.kind === 'graphic' && g.layer === 'front' && typeof g.params.cutAs === 'string'), none = q.spec.params['graphics.cut'] === 0;
    return [
      withDrawn(motifPicker(CV_GRAPHICS, 'Graphic'), first),
      paramChoice('graphics.cut', 'Cut in', [0, 1, 2], (v) => String(v)),
      ...(none ? [] : [
        withDrawn(paramChoice('graphics.second', 'Second', CV_GRAPHICS.filter((n) => n !== first)), cutIn?.kind === 'graphic' ? cutIn.name : undefined),
        withDrawn(paramChoice('graphics.cutShape', 'Cut as', CUTS), cutIn?.kind === 'graphic' ? String(cutIn.params.cutAs) : undefined),
      ]),
      ...libraryControls(q, CV_GRAPHICS),
    ];
  },
  place(c, plan) {
    const cv = plan.cv, out: Item[] = [];
    if (!cv) return out;
    const { P, W, spec } = c, R = plan.boxes.graphic, params = spec.params, back: Item[] = [], r = rng(mix(spec.seeds.graphic, 0xc0f5));
    const seed = (k: number) => mix(spec.seeds.graphic, 351 + k), photo = !!photoOf(spec.photo?.id);
    const make = (name: string, box: Rect, C: Record<string, string>, p: Record<string, number>, k: number, plate?: string): GraphicItem => {
      const g = mkGraphic(name, box, seed(k), 0, C, [...new Set([...Object.values(C), ...(plate ? [plate] : [])])], { W, mod: plan.module, ...p });
      if (plate) g.plate = plate;
      return framed(prepare(g, GRAPHICS[name]), plan);
    };
    if (R) {
      const role: CvRole = cv.disc ? (cv.disc.role === 'accent2' && !P.accent2 ? 'ground' : cv.disc.role) : 'ground', plain = plan.frame === 'wedge' || role === 'accent' || role === 'accent2', C = tones(P, role, plain);
      const formNames = cv.forms.map((f) => f.name as string), hand = spec.pick.motif && CV_GRAPHICS.includes(spec.pick.motif) ? spec.pick.motif : null;
      const u = r(), allowed = allowedOf(spec.pick.elements, CV_GRAPHICS).filter((n) => !formNames.includes(n) && (!cv.disc || IN_DISC.includes(n)) && !(plan.gframe && !cv.disc && R.h < W * 0.42 && ALONE.includes(n)));
      const own = plan.frame === 'corner' ? allowed.filter((n) => n === 'rays' || (n === 'struts' && !photo && R.h > W * 0.5)) : [], pool = own.length && r() < 0.8 ? own : allowed;
      // a second graphic or a way to cut it in picked by hand is drawn too, so the first is there to cut into
      const second = params['graphics.second'], shape = params['graphics.cutShape'], asked = (typeof second === 'string' && CV_GRAPHICS.includes(second)) || (typeof shape === 'string' && (CUTS as readonly string[]).includes(shape)), n = params['graphics.cut'];
      const name = hand ?? (pool.length ? pick(r, pool) : null), draws = !!name && !(cv.disc && name === 'disc') && (!!hand || asked || (typeof n === 'number' && n > 0) || (photo && !cv.disc) || u < cv.share);
      // the disc itself: plain or a ring, or the plate that the graphic and the photo are cut to
      if (cv.disc) {
        const hex = hexOf(P, role), g = make('disc', R, { a: hex, ink: hex }, { radius: 0.5, cx: 0.5, cy: 0.5, sat: 0, satAngle: 0, own: 1 }, 0);
        g.cut = 'disc'; g.layer = 'back'; g.lead = !draws;
        back.push(g);
        // a page of the disc's colour would lose it
        if (cv.disc.ring && !draws && !photo) { const d = R.w * 0.21, h = make('disc', { x: R.x + d, y: R.y + d, w: R.w - 2 * d, h: R.h - 2 * d }, { a: P.ground, ink: P.ground }, { radius: 0.5, cx: 0.5, cy: 0.5, sat: 0, satAngle: 0, own: 1 }, 0); h.cut = 'disc'; h.layer = 'back'; back.push(h); }
      }
      if (draws) {
        let box = R, gp = plan;
        if (plan.frame === 'corner' && name === 'struts') {
          // on the angle, from the corner across: as long as the box, its foot past the corner
          const a = (Math.abs(cv.angle) * Math.PI) / 180, w = Math.min(R.w * 0.42, R.h * 0.5), L = Math.min((R.w - w * Math.sin(a)) / Math.cos(a), (R.h - w * Math.cos(a)) / Math.sin(a));
          box = { x: -L / 2, y: -w / 2, w: L, h: w };
          gp = { ...plan, gframe: { x: R.x + R.w / 2, y: R.y + R.h / 2, rot: (-cv.angle * Math.PI) / 180 } };
        }
        // a frame, a wedge and an arrow stand whole in the part of a corner that the page shows
        if (plan.gframe && !cv.disc && ['struts', 'wedge', 'arrow'].includes(name!) && !photo) box = { x: R.x + R.w * 0.27, y: R.y + R.h * 0.42, w: R.w * 0.46, h: R.h * 0.58 };
        const p = held(c, plan, cv, name!, chooseParams(GRAPHICS[name!], params, r), plain);
        if (gp !== plan && typeof params[paramKey('struts', 'form')] !== 'number') p.form = 1;
        const g = prepare(mkGraphic(name!, box, seed(1), 0, C, [...new Set(Object.values(C))], { W, mod: plan.module, ...p, ...(plain ? { oneInk: 1 } : {}) }), GRAPHICS[name!]);
        const q = framed(g, gp);
        q.layer = 'back'; q.lead = true;
        if (cv.disc) q.cut = 'disc';
        back.push(q);
        // what is cut in: about six in ten with one, one in ten with two, where the graphic has a page of its own; a disc holds one
        const v = r(), num = typeof n === 'number' ? Math.max(0, Math.min(2, Math.round(n))) : asked ? 1 : cv.disc || photo || ALONE.includes(name!) || R.h < W * 0.45 ? 0 : v < 0.1 ? 2 : v < 0.62 ? 1 : 0, used = [name!];
        for (let k = 0; k < num; k++) {
          const sh = k === 0 && typeof shape === 'string' && (CUTS as readonly string[]).includes(shape) ? shape : k > 0 || plan.frame === 'corner' ? (r(), 'disc') : pick(r, CUTS), fresh = allowed.filter((x) => !used.includes(x) && (sh === 'disc' ? x === 'disc' || IN_DISC.includes(x) : IN_BAND.includes(x))), nm = k === 0 && typeof second === 'string' && CV_GRAPHICS.includes(second) && second !== name ? second : fresh.length ? pick(r, fresh) : name!;
          const a = r(), b = r();
          used.push(nm);
          const d = cv.disc ? R.w * 0.52 : Math.min(R.h * (0.44 + 0.2 * a), W * 0.4), bh = cv.disc ? R.h * 0.3 : Math.min(R.h * 0.3, W * (0.07 + 0.08 * a));
          // near the long side of a corner, which is the part of it on the page
          const y0 = R.y + R.h * (plan.gframe && !cv.disc ? 0.9 : 0.5 + 0.4 * b);
          const cb: Rect = sh === 'disc' ? { x: R.x + R.w * (cv.disc ? 0.5 : 0.34 + 0.32 * b) - d / 2, y: (cv.disc ? R.y + R.h / 2 + d / 2 : y0) - d, w: d, h: d } : { x: R.x, y: y0 - bh, w: R.w, h: bh };
          const plateRole = pick(r, (['accent', 'ink'] as CvRole[]).filter((x) => hexOf(P, x) !== C.bg)) ?? 'ink', C2 = tones(P, plateRole, plateRole === 'accent');
          const h = make(nm, cb, C2, held(c, { ...plan, frame: '' }, { ...cv, disc: sh === 'disc' ? { role: plateRole } : undefined }, nm, chooseParams(GRAPHICS[nm], params, r), false), 2 + k, C2.bg);
          h.cut = sh === 'disc' ? 'disc' : 'rect'; h.params.cutAs = sh; h.layer = 'front';
          back.push(h);
        }
      }
    }
    if (!cv.disc?.front) out.push(...back);
    for (const b of cv.bars) out.push(barItem(P, b, undefined));
    if (cv.disc?.front) out.push(...back);
    cv.forms.forEach((f, i) => {
      const a = hexOf(P, f.a), C = { a, ink: hexOf(P, f.ink), bg: P.ground }, G = GRAPHICS[f.name];
      const p = f.name === 'struts' ? { ...held(c, plan, cv, 'struts', chooseParams(G, params, r), false), ...(typeof params[paramKey('struts', 'form')] === 'number' ? {} : f.params) } : f.params;
      const g = prepare(mkGraphic(f.name, f.r, seed(20 + i), 0, C, [a], { W, mod: plan.module, ...p }), G), q = f.xf ? { ...g, frame: f.xf, quad: xfQuad(f.xf, rectQuad(g.box)) } : g;
      q.layer = 'front';
      if (f.rows) q.regions = f.rows.map((x) => ({ quad: xfQuad(f.xf, rectQuad(x)), fills: [a] }));
      out.push(q);
    });
    if (cv.panel) out.push(barItem(P, cv.panel, 'field'));
    return out;
  },
};
