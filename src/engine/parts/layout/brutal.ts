/**
 * Brutalist layout (spec 8.0, 8.3): eight layouts built from the same rows (caption strip, title block, a band for
 * blunt graphics, subtitle bar, info table) in different orders, plus the title up the edge, the boxed page and the
 * slab; a tilt of the whole composition or a quarter turn on top (each about one roll in six); the title size class.
 *
 * The band is what the title leaves: the size class sets the share of the title area the title takes (small 50%,
 * normal 70%, oversize all of it), held between the height the rule's own lines need at the least stretch (one word
 * per line, by the tallest bundled face) and the most the title takes at the greatest stretch. The band never takes
 * height those lines need: words join onto fewer lines only where the area itself is too low for them (spec 8.3). Those heights are measured with the bundled display faces of the
 * style's pairings, never the pairing in use, so the type seed cannot move the band (9.3), and only core faces count:
 * they are always loaded (review R1, the band risk). Every face then stretches to fill its own area.
 *
 * Everything that shapes a graphic box comes from the layout stream in a fixed order (c.rf), the same for every
 * candidate; the emphasised line is a candidate decision read by type only.
 */
import { drawsNew } from '../../draws';
import { isCoreFace, PAIRINGS } from '../../../data/pairings';
import type { Rect } from '../../geom';
import { bleed, frameFor } from '../frame';
import { breaksFrom, brutalHeightAt, brutalLines, brutalMetrics, brutalMinHeight, blockInk, HEAVY_TRACK, KY_MAX, KY_MIN } from '../shared/brutal';
import { tracked, trackOf } from '../shared/track';
import { rng } from '../../rng';
import { basePlan, SIZE_CLASSES, TRANSFORMS, type LayoutPart, type SizeClass, type Transform } from '../types';
import { choice, human, layoutPicker, paramChoice, sizeControl, transformControl, withDrawn, type Control, type Ranged } from '../../controls';
import { mix } from '../../rng';
import type { Dialect, Spec } from '../../spec';
import { BRUTAL_DIALECTS, BRUTAL_DIALECT_ODDS, BRUTAL_DIALECT_SALT, NEO_GRAPHICS, NEO_LAYOUTS, NEO_OUTLINE, NEO_SHADOW, RAW_COLS, RAW_GRAPHICS, RAW_LAYOUTS } from '../shared/brutal-lists';
/** The graphics Raw and Neo list (spec 8.3); Heavy lists every one. */
const BRUTAL_GRAPHICS_OF: Partial<Record<Dialect, string[]>> = { raw: RAW_GRAPHICS, neo: NEO_GRAPHICS };
import { brutalDialectPlan } from './brutal-dialects';
import { turnPick } from '../../energy';
import { moodLayoutsOf } from '../../../data/moods';
import { uprightFor, withVertical } from '../shared/vertical';
export { BRUTAL_DIALECTS, NEO_LAYOUTS, RAW_LAYOUTS };

/** Every Heavy layout (spec 8.3): R8's eight, R26's three, and `cropped`, which Shuffle never rolls (Advanced only). */
export const BRUTAL_LAYOUTS = ['title-top', 'title-bottom', 'table-first', 'split', 'boxed', 'title-up', 'screen', 'slab', 'wall', 'repeat', 'cells', 'cropped'];
/** Each dialect's layouts (spec 8.3): Heavy's twelve, Raw's and Neo's three. */
export const BRUTAL_LAYOUTS_OF: Partial<Record<Dialect, string[]>> = { heavy: BRUTAL_LAYOUTS, raw: RAW_LAYOUTS, neo: NEO_LAYOUTS };
/** Every Brutalist layout: Heavy's twelve, then Raw's and Neo's (spec 8.0: 18). */
export const BRUTAL_ALL_LAYOUTS = [...BRUTAL_LAYOUTS, ...RAW_LAYOUTS, ...NEO_LAYOUTS];
/**
 * The dialect a Brutalist spec draws in (spec 3, 8.3): a picked layout names its dialect and wins; then `pick.dialect`;
 * else the layout seed by BRUTAL_DIALECT_ODDS, from a salted stream, and where a first graphic picked by hand is not in
 * the drawn dialect's list, Heavy, the dialect that lists every graphic (review R27 E1: a graphic picked on a Raw or Neo
 * design keeps its dialect). Never the colour or type seed (9.3).
 */
export function brutalDialectOf(spec: Pick<Spec, 'pick' | 'seeds'> & { style?: Spec['style'] }): Dialect {
  if (spec.style && spec.style !== 'brutal') return 'heavy';
  const l = spec.pick.layout;
  if (l) for (const d of BRUTAL_DIALECTS) if (BRUTAL_LAYOUTS_OF[d]!.includes(l)) return d;
  if (spec.pick.dialect && BRUTAL_DIALECTS.includes(spec.pick.dialect)) return spec.pick.dialect;
  const u = rng(mix(spec.seeds.layout, BRUTAL_DIALECT_SALT))() * 100;
  let acc = 0, d: Dialect = 'heavy';
  for (const [x, w] of BRUTAL_DIALECT_ODDS) { acc += w; if (u < acc) { d = x; break; } }
  const m = spec.pick.motif;
  return m && !(BRUTAL_GRAPHICS_OF[d] ?? []).includes(m) ? 'heavy' : d;
}
/** The Dialect control (spec 8.3, 10.2): Any lets the layout stream pick; a picked layout of another dialect goes. */
export function brutalDialectControl() {
  const names: Record<string, string> = { heavy: 'Heavy', raw: 'Raw', neo: 'Neo' };
  const d = choice('pick.dialect', 'Dialect', { at: 'pick', key: 'dialect' }, null, BRUTAL_DIALECTS, (v) => names[String(v)] ?? String(v));
  d.options[0].label = 'Any';
  d.set = (s, v) => {
    const dialect = (v === null ? null : v) as Dialect | null, of = dialect ? BRUTAL_LAYOUTS_OF[dialect] : null;
    return { ...s, pick: { ...s.pick, dialect, layout: of && s.pick.layout && !of.includes(s.pick.layout) ? null : s.pick.layout } };
  };
  return d;
}
const rangeControl = (key: string, label: string, R: { min: number; max: number }, step: number): Ranged => ({ kind: 'range', id: key, label, where: { at: 'params', key }, facet: 'layout', min: R.min, max: R.max, step, shown: (R.min + R.max) / 2 });

/** The layouts offered only by the Advanced Layout picker, never rolled (spec 8.3: `cropped`, off by default). */
export const BRUTAL_ADVANCED = ['cropped'];
/** The layouts the layout stream rolls. */
export const BRUTAL_ROLLED = BRUTAL_LAYOUTS.filter((l) => !BRUTAL_ADVANCED.includes(l));
/** The layouts where every title line spans the full inner width (all but the fallback; title-up spans the strip's height; cropped spans past it). */
export const FULL_WIDTH = ['title-top', 'title-bottom', 'table-first', 'split', 'boxed', 'screen', 'slab', 'wall', 'repeat', 'cells'];
/** The margin's range as a share of the style's own (spec 10.3: `layout.margin`, 0.5 to 1.5 of about 48 px at 1080). */
export const BRUTAL_MARGIN = { min: 0.5, max: 1.5 };
/** The cropped title's limits (spec 8.3, the waiver of rule 1): a side crop of a line's width, a top or bottom crop of the block's height. */
export const CROP_SIDE_MAX = 0.12, CROP_END_MAX = 0.15;
export const CROP_SIDES = ['left', 'right', 'top', 'bottom'] as const;
export type CropSide = (typeof CROP_SIDES)[number];
/** The cropped title's amount as a share of its limit (Advanced `layout.cropBy`); unset, the layout stream draws 0.5 to 1. */
export const CROP_BY = { min: 0.25, max: 1 };
const marginControl = (): Ranged => ({ kind: 'range', id: 'layout.margin', label: 'Margin', where: { at: 'params', key: 'layout.margin' }, facet: 'layout', min: BRUTAL_MARGIN.min, max: BRUTAL_MARGIN.max, step: 0.05, shown: 1 });
const cropControls = (drawn?: { side: string; by: number }): Control[] => [
  withDrawn(paramChoice('layout.crop', 'Crop', CROP_SIDES, (v) => human(String(v))), drawn?.side),
  { kind: 'range', id: 'layout.cropBy', label: 'Crop by', where: { at: 'params', key: 'layout.cropBy' }, facet: 'layout', min: CROP_BY.min, max: CROP_BY.max, step: 0.05, shown: drawn?.by ?? 1 },
];
/** The bundled display faces of the Brutalist pairings: the band's reference. */
const REF_FACES = [...new Map(PAIRINGS.brutal.filter((p) => isCoreFace(p.display)).map((p) => [p.display.family + p.display.weight, p.display])).values()];
const SHARE: Record<SizeClass, number> = { small: 0.5, normal: 0.7, oversize: 1 };

type Force = { name: string; transform: Transform } | null;

const brutalLayout0: LayoutPart = {
  id: 'brutal', layouts: BRUTAL_ALL_LAYOUTS, advanced: BRUTAL_ADVANCED, margin: 49, dialects: BRUTAL_DIALECTS, layoutsOf: BRUTAL_LAYOUTS_OF,
  dialectOf: (spec) => brutalDialectOf(spec),
  // spec 10.3 Layout: the layout, the transform (no quarter turn for the title already up the edge, none for the
  // cropped title), the title size class (the screen, slab, wall and repeat layouts set their own; where no class moves
  // the band, Advanced's trial hides it), the margin (not on the wall, which has none), and the crop (`cropped` only)
  controls: ({ scene, spec }) => {
    const d = brutalDialectOf(spec), dc = withDrawn(brutalDialectControl(), d);
    const list = spec.pick.dialect ? BRUTAL_LAYOUTS_OF[spec.pick.dialect] ?? BRUTAL_ALL_LAYOUTS : BRUTAL_ALL_LAYOUTS;
    // Raw: no tilt, the size class normal or oversize, the frames' columns; Neo: no quarter turn, the outline and the
    // shadow (spec 8.3); both the margin
    if (d === 'raw') return [dc, layoutPicker(list), transformControl(['none', 'quarter']), sizeControl(['normal', 'oversize']),
      ...(scene.frame === 'frames' ? [paramChoice('layout.cols', 'Columns', RAW_COLS, (v) => String(v))] : []), marginControl()];
    if (d === 'neo') return [dc, layoutPicker(list), transformControl(['none', 'tilt']), marginControl(),
      rangeControl('layout.outline', 'Outline', NEO_OUTLINE, 1), rangeControl('layout.shadow', 'Shadow', NEO_SHADOW, 1)];
    return [dc, ...heavyControls(scene, spec, list)];
  },
  plan(c) {
    const dialect = brutalDialectOf(c.spec);
    if (dialect !== 'heavy') return brutalDialectPlan(c, dialect);
    const p = heavyPlan(c);
    if (p) p.dialect = 'heavy';
    return p;
  },
};

function heavyControls(scene: { frame: string }, spec: Spec, list: string[]): Control[] {
  return [
    layoutPicker(list),
    ...(scene.frame === 'cropped' ? [] : [transformControl(scene.frame === 'title-up' ? ['none', 'tilt'] : undefined)]),
    ...(['screen', 'slab', 'wall', 'repeat'].includes(scene.frame) ? [] : [sizeControl()]),
    ...(scene.frame === 'wall' ? [] : [marginControl()]),
    ...(scene.frame === 'cropped' ? cropControls(cropOf(spec)) : []),
  ];
}

function heavyPlan(c: Parameters<LayoutPart['plan']>[0]): ReturnType<LayoutPart['plan']> {
  {
    // a picked motif needs a band; where the rolled layout and transform leave none (the band never takes the
    // title's own lines, review R8 E1), the plan is made again as the title at the top, untilted, from the same
    // draws (replayed, so the layout stream reads as it did), unless Advanced or a picked layout set them
    const draws: number[] = [], cands: unknown[] = [];
    const rec = { ...c, rf: () => { const v = c.rf(); draws.push(v); return v; }, cand: <V>(l: readonly V[], s?: V) => { const v = c.cand(l, s); cands.push(v); return v; } } as typeof c;
    const replay = (force: Force) => {
      let i = 0, j = 0;
      return planWith({ ...c, rf: () => draws[i++], cand: () => cands[j++] } as unknown as typeof c, force);
    };
    const p = planWith(rec, null);
    const sp = c.spec, tOn = c.tx.title.on && !!c.tx.title.v.trim();
    if (!p || !sp.pick.motif || p.boxes.graphic || !tOn || sp.pick.layout || TRANSFORMS.includes(sp.params['layout.transform'] as Transform)) return p;
    if (p.frame === 'title-top' && p.transform === 'none') return p;
    const out = replay({ name: 'title-top', transform: 'none' }) ?? p;
    return out;
  }
}

/**
 * The cropped title's side and amount (spec 8.3, 10.3 `layout.crop`, `layout.cropBy`): Advanced's, else the layout
 * stream's sixth and seventh draws (after the emphasised line's), so the Layout tab can show the crop drawn. 9:16 takes
 * only a side crop: its top and bottom belong to the story interface.
 */
export function cropOf(spec: { seeds: { layout: number }; params: Record<string, unknown>; format: string }): { side: CropSide; by: number; s: number } {
  const r = rng(spec.seeds.layout);
  for (let i = 0; i < 5; i++) r();
  const uc = r(), uk = r();
  let side: CropSide = (CROP_SIDES as readonly string[]).includes(String(spec.params['layout.crop'])) ? (spec.params['layout.crop'] as CropSide) : (['left', 'right', 'left', 'right', 'top', 'bottom'] as CropSide[])[Math.floor(uc * 6)];
  if (spec.format === '9:16' && (side === 'top' || side === 'bottom')) side = side === 'top' ? 'left' : 'right';
  const set = spec.params['layout.cropBy'];
  const by = typeof set === 'number' && Number.isFinite(set) ? Math.max(CROP_BY.min, Math.min(CROP_BY.max, set)) : 0.5 + 0.5 * uk;
  return { side, by, s: by * (side === 'left' || side === 'right' ? CROP_SIDE_MAX : CROP_END_MAX) };
}

function planWith(c: Parameters<LayoutPart['plan']>[0], force: Force): ReturnType<LayoutPart['plan']> {
    // every measure here estimates the title's block: at the tracking the type part sets it with (Carried R20 (from R10))
    const { W, H, spec, story } = c, m = tracked(c.m, trackOf(spec, HEAVY_TRACK)), prm = spec.params, tx = c.tx;
    // the layout stream, in a fixed order: layout, transform, tilt angle, size class, then the emphasised line
    const li = BRUTAL_LAYOUTS.indexOf(spec.pick.layout ?? '');
    const ul = c.rf(), ut = c.rf(), ua = c.rf(), us = c.rf();
    // a mood's recipe line may narrow the list (review R30 S3: Text only draws no `screen`)
    const only = spec.style === 'brutal' ? (moodLayoutsOf(spec.pick, 'brutal', 'heavy') ?? []).filter((l) => BRUTAL_ROLLED.includes(l)) : [];
    const rolled = only.length ? only : BRUTAL_ROLLED;
    let name = li >= 0 ? BRUTAL_LAYOUTS[li] : rolled[Math.floor(ul * rolled.length)];
    if (li < 0 && spec.pick.motif && name === 'screen') name = 'title-top';
    let transform: Transform = turnPick(['none', 'none', 'none', 'none', 'tilt', 'quarter'], ut, spec);
    if (force) { name = force.name; transform = force.transform; }
    if (TRANSFORMS.includes(prm['layout.transform'] as Transform)) transform = prm['layout.transform'] as Transform;
    // a title already up the edge is not turned again (it would read sideways): the style rule wins over Advanced,
    // whose Turn control does not offer it there (review R10 S2)
    if (name === 'title-up' && transform === 'quarter') transform = 'none';
    // the cropped title is cut by the canvas's own edge: never turned (spec 8.3)
    if (name === 'cropped') transform = 'none';
    transform = uprightFor(c, transform);
    let size: SizeClass = (['small', 'small', 'normal', 'normal', 'normal', 'oversize'] as SizeClass[])[Math.floor(us * 6)];
    // a picked motif needs a band: the small title (it leaves the most room), and the screen layout (whose band is
    // thin) gives way; an Advanced size still wins
    if (spec.pick.motif) size = 'small';
    if (SIZE_CLASSES.includes(prm['layout.size'] as SizeClass)) size = prm['layout.size'] as SizeClass;
    // with text layers beyond the slots (spec 8.6) the oversize title would take the room kept for them: normal
    // (review R17 S5), unless Advanced asks for it
    if (c.keep && size === 'oversize' && !SIZE_CLASSES.includes(prm['layout.size'] as SizeClass)) size = 'normal';
    if (name === 'screen' || name === 'wall') size = 'oversize';
    if (name === 'slab') size = 'small';
    // a repeated title fills its whole area with its repeats: no band, no class (spec 8.3)
    if (name === 'repeat') size = 'oversize';
    // the exposed grid keeps a row of empty cells under the title unless Advanced asks for the oversize title
    if (name === 'cells' && size === 'oversize' && !SIZE_CLASSES.includes(prm['layout.size'] as SizeClass)) size = 'normal';
    const hot = c.cand([0, 1, 2]);
    // the crop's two draws (cropOf reads them the same way), drawn for every layout so the stream reads alike
    c.rf(); c.rf();
    const deg = (ua < 0.5 ? -1 : 1) * (9 + 5 * ((ua * 2) % 1));
    const fr = frameFor(transform, deg, W, H, story), pg = fr.page;

    const BAND = W * 0.09, THIN = W * 0.065;
    // the margin (spec 8.3, 10.3: about 48 px at 1080, Advanced 0.5 to 1.5 of it)
    const mkv = prm["layout.margin"], mgn = typeof mkv === 'number' && Number.isFinite(mkv) ? Math.max(BRUTAL_MARGIN.min, Math.min(BRUTAL_MARGIN.max, mkv)) : 1;
    const M = Math.round(W * 0.045 * mgn), gap = Math.round(W * 0.02), { R, ms } = brutalMetrics(W);
    const up0 = transform === 'none' ? (story ? c.top : M) : M, dn0 = transform === 'none' ? (story ? c.bot : H - M - c.keep) : pg.h - M - c.keep;
    const plan = basePlan(name, pg, M);
    plan.transform = transform;
    plan.xf = fr.xf;
    plan.gutter = gap;
    plan.emphasis = hot;
    plan.size = size;
    plan.boxes = { text: { x: M, y: up0, w: pg.w - 2 * M, h: dn0 - up0 } };
    const B = plan.boxes;
    // with marks on, a free strip at the canvas's top and bottom edges for them (spec 7.2: marks go in free space
    // only, and a Brutalist page is otherwise filled to its margins; review R7: three marks on every design). On a
    // quarter turn those edges are the page's sides. In 9:16 the story zones are already free.
    const mk = spec.marks !== 'off' && !(story && transform === 'none') ? Math.round(W * 0.04) : 0;
    const sideMk = transform === 'quarter' ? mk : 0, endMk = transform === 'quarter' ? 0 : mk;
    // the boxed page: a thick border at the margin, everything inside it
    const boxed = name === 'boxed', inset = boxed ? R * 2 + gap : 0;
    if (boxed) B.panel = { x: M + sideMk, y: up0 + endMk, w: pg.w - 2 * M - 2 * sideMk, h: dn0 - up0 - 2 * endMk };
    const x0 = M + inset + sideMk, w0 = pg.w - 2 * M - 2 * inset - 2 * sideMk;
    let top = up0 + inset + endMk, bot = dn0 - inset - endMk;

    const hasT = tx.title.on && !!tx.title.v.trim();
    const capOn = tx.caption.on && !!tx.caption.v.trim();
    const pairs = tx.info.on ? tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim()).length : 0;
    const subOn = tx.subtitle.on && !!tx.subtitle.v.trim();
    const tiny = name === 'screen';
    // the split needs two lines and a table to put between them; otherwise it is set as the title at the top
    // the wall, the repeated title and the exposed grid are built round a title: with none, the rows at the top
    if (!hasT && ['wall', 'repeat', 'cells'].includes(name)) { name = 'title-top'; plan.frame = name; }
    let split = name === 'split' && hasT && brutalLines(tx.title.v, drawsNew(spec, 'layout')).length > 1 && (subOn || pairs > 0);
    const capH = R + ms * 2.1 + R / 2, rh = Math.round(W * (tiny ? 0.052 : 0.066)), bh = Math.round(W * (tiny ? 0.054 : 0.078));

    // title up the edge: a strip on the left reading up; the other rows stack in the column beside it
    if (name === 'title-up' && hasT) {
      // the caption strip runs across the top, over both
      if (capOn) { B.caption = { x: x0, y: top, w: w0, h: capH }; top += capH + gap; }
      const iw = w0, innerH = bot - top;
      const k = size === 'small' ? 0.75 : size === 'normal' ? 1.05 : 1.45;
      const ink = REF_FACES.map((f) => blockInk(m, brutalLines(tx.title.v, drawsNew(spec, 'layout')), f, innerH, gap));
      const thick = Math.min(...ink.map((b) => b.ink * k + b.gaps));
      // the rule's own lines at the least stretch, by the thickest bundled face: the strip grows to 0.7 of the width
      // to keep them before any words join (review R8 E1), or 0.55 where the info table needs the column beside it
      const need = Math.max(...ink.map((b) => b.ink * KY_MIN + b.gaps));
      const sw = Math.round(Math.max(iw * 0.3, Math.min(iw * 0.55, thick), Math.min(iw * (pairs ? 0.55 : 0.7), need)));
      plan.titleUp = true;
      const cx = x0 + sw + gap * 2, cw = iw - sw - gap * 2;
      let yb = bot;
      // the subtitle bar runs across the foot, under both
      if (subOn) { yb -= bh; B.subtitle = { x: x0, y: yb, w: iw, h: bh }; yb -= gap; }
      B.title = { x: x0, y: top, w: sw, h: yb - top };
      if (pairs) { B.info = { x: cx, y: yb - pairs * rh, w: cw, h: pairs * rh }; yb -= pairs * rh + gap; }
      if (yb - top > BAND) B.graphic = { x: cx, y: top, w: cw, h: yb - top };
      plan.titleSide = 'top';
      return plan;
    }

    // the wall (R26): no band and no margin; the title fills the page edge to edge and top to bottom at oversize, every
    // other layer in one thin strip of mono between two rules at the foot (spec 8.3)
    if (name === 'wall' && hasT) {
      // a hairline from the edge; with marks on (spec 7.2) the margin, as every other layout keeps, so they find room
      const e = mk ? M : Math.max(2, Math.round(W * 0.004));
      const wx = e + sideMk, ww = pg.w - 2 * e - 2 * sideMk;
      const wt = (transform === 'none' && story ? c.top : e) + endMk;
      const wb = (transform === 'none' ? (story ? c.bot : H - e - c.keep) : pg.h - e - c.keep) - endMk;
      const rows = (capOn ? 1 : 0) + (subOn ? 1 : 0) + (pairs ? 1 : 0);
      const stripH = rows ? rows * Math.round(ms * 1.6) + R : 0;
      if (rows) B.strip = { x: wx, y: wb - stripH, w: ww, h: stripH };
      B.title = { x: wx, y: wt, w: ww, h: wb - wt - (rows ? stripH + Math.round(gap / 2) : 0) };
      B.text = { x: wx, y: wt, w: ww, h: wb - wt };
      plan.margin = e;
      plan.titleSide = 'top';
      plan.inert = ['layout.margin'];
      return plan;
    }

    // the rows above and below the title area, in the layout's order
    const iw = w0;
    const takeTop = (h: number): Rect => { const r = { x: x0, y: top, w: iw, h }; top += h; return r; };
    const takeBot = (h: number): Rect => { bot -= h; return { x: x0, y: bot, w: iw, h }; };
    const lines = brutalLines(tx.title.v, drawsNew(spec, 'layout'));
    // the least and most height the title can take, by the bundled faces (the band never moves with the type seed)
    const typed = tx.title.v.includes('\n');
    const minH = (ls: string[], w = iw) => Math.max(...REF_FACES.map((f) => brutalMinHeight(m, breaksFrom(ls, typed, drawsNew(spec, 'layout')), f, w, gap)));
    const maxH = (ls: string[], w = iw) => Math.min(...REF_FACES.map((f) => brutalHeightAt(m, ls, f, w, gap, KY_MAX)));
    // the rule's own lines at the least stretch, by the tallest bundled face: in every size class a band never takes
    // the room the title needs to keep them (spec 8.3; review R8 E1, S2)
    const ruleH = (ls: string[], w = iw) => Math.max(...REF_FACES.map((f) => brutalHeightAt(m, ls, f, w, gap, 0)));
    /** The least height the title may be given: the rule's lines where the area holds them, else (height binds) the joined minimum. */
    const need = (A: number, ls: string[], w = iw) => (A >= ruleH(ls, w) ? ruleH(ls, w) : minH(ls, w));
    const band = (A: number, t: string[], share: number, w = iw) => {
      // where the rule's lines leave less than a band, a band down to THIN (never at oversize) rather than none
      if (A >= ruleH(t, w)) { const left = A - Math.max(ruleH(t, w), Math.min(maxH(t, w), A * share)) - gap; return left >= BAND || (size !== 'oversize' && left >= THIN) ? left : 0; }
      // the area is too low for the rule's lines (they join whatever the band does): only a thin band, not at
      // oversize, where the joined title leaves it room
      return size !== 'oversize' && A - Math.max(minH(t, w), Math.min(maxH(t, w), A * share)) - gap >= BAND * 1.2 ? Math.round(BAND * 1.2) : 0;
    };

    // the exposed grid (R26): every text layer in its own bordered cell, the title's the largest; the empty cells hold
    // the accent or a blunt graphic (spec 8.3). Where the title's cell cannot hold its lines, the title at the top.
    if (name === 'cells' && hasT) {
      const bw = Math.max(3, Math.round(R / 2)), pad = bw + Math.round(gap * 0.6);
      const ins = (r: Rect, d = pad): Rect => ({ x: r.x + d, y: r.y + d, w: r.w - 2 * d, h: r.h - 2 * d });
      const frames: Rect[] = [], empty: Rect[] = [];
      let y = top;
      const out: Partial<typeof B> = {};
      if (capOn) { const cell = { x: x0, y, w: w0, h: capH + 2 * pad }; frames.push(cell); out.caption = ins(cell); y += cell.h; }
      // the foot: the subtitle over the table in one column, an empty cell beside them, on a side the layout stream sets
      const footH = (subOn ? bh + 2 * pad : 0) + (pairs ? pairs * rh + 2 * pad : 0), tw = Math.round(w0 * 0.62);
      const left = (ul * 7) % 1 < 0.5, footY = bot - footH;
      if (footH) {
        const tx0 = left ? x0 : x0 + w0 - tw, ex = left ? x0 + tw : x0;
        let fy = footY;
        if (subOn) { const cell = { x: tx0, y: fy, w: tw, h: bh + 2 * pad }; frames.push(cell); out.subtitle = ins(cell); fy += cell.h; }
        if (pairs) { const cell = { x: tx0, y: fy, w: tw, h: pairs * rh + 2 * pad }; frames.push(cell); out.info = ins(cell); }
        const cell = { x: ex, y: footY, w: w0 - tw, h: footH };
        frames.push(cell); empty.push(cell);
      }
      const A = footY - y, iwT = w0 - 2 * pad;
      if (A - 2 * pad >= need(A - 2 * pad, lines, iwT) && A - 2 * pad >= 40 * 1.3) {
        // a row of two empty cells under the title where it leaves a band (the title keeps the rule's lines)
        const gb = band(A - 2 * pad, lines, SHARE[size], iwT);
        const g = gb ? gb + gap : 0;
        const tcell = { x: x0, y, w: w0, h: A - g };
        frames.push(tcell);
        out.title = ins(tcell);
        if (g) {
          const f = 0.38 + 0.24 * ((ut * 5) % 1), wl = Math.round(w0 * f);
          const a = { x: x0, y: y + A - g, w: wl, h: g }, b = { x: x0 + wl, y: y + A - g, w: w0 - wl, h: g };
          frames.push(a, b);
          empty.unshift(...(wl >= w0 - wl ? [a, b] : [b, a]));
        }
        Object.assign(B, out);
        if (empty.length) { B.graphic = ins(empty[0], bw); plan.cells = empty.slice(1).map((r) => ins(r, bw)); }
        plan.frames = frames;
        plan.titleSide = 'top';
        return plan;
      }
      name = 'title-top';
      plan.frame = name;
    }

    // the cropped title (R26, spec 8.3): the title at the top, cut by the canvas's edge at one side, or at the top or the
    // bottom of the canvas (the caption then at the foot, or the table at the top); the type part sets the cut
    const crop = name === 'cropped' ? cropOf(spec) : null;
    if (crop) { plan.crop = { side: crop.side, s: crop.s }; if (crop.side === 'top') top = 0; if (crop.side === 'bottom') bot = pg.h; }
    if (capOn) { if (crop?.side === 'top') { B.caption = takeBot(capH); bot -= gap; } else { B.caption = takeTop(capH); top += gap; } }
    // the split needs room for both halves at full width; where the table leaves too little, the title takes the top
    if (split) {
      const n1 = Math.ceil(lines.length / 2), tab = (pairs ? pairs * rh : 0) + (subOn ? bh : 0) + (pairs && subOn ? R * 1.4 : 0);
      // (each half at least the type part's least title area, 1.2 x 40 px: review R26, a wide margin on a tilt)
      if (bot - top - tab - 2 * gap < Math.max(48, minH(lines.slice(0, n1))) + Math.max(48, minH(lines.slice(n1)))) split = false;
    }
    if (name === 'table-first' || crop?.side === 'bottom') {
      if (pairs) { B.info = takeTop(pairs * rh); top += R * 1.4; }
      if (subOn) { B.subtitle = takeTop(bh); top += gap; }
    } else if (split) {
      // the table goes between the two halves of the title (below)
    } else {
      if (pairs) { B.info = takeBot(pairs * rh); }
      if (subOn) { if (pairs) bot -= R * 1.4; B.subtitle = takeBot(bh); }
    }
    if (!hasT) {
      // no title: the band takes what is left, so the page is not bare
      const hi = bot - (B.subtitle || B.info ? gap : 0);
      if (hi - top > BAND) B.graphic = { x: x0, y: top, w: iw, h: hi - top };
      return plan;
    }
    if (split) {
      // top half, a band, the table, the bottom half: the band and the halves share what the table leaves
      const n1 = Math.ceil(lines.length / 2), t1 = lines.slice(0, n1), t2 = lines.slice(n1);
      const tab = (pairs ? pairs * rh : 0) + (subOn ? bh : 0) + (pairs && subOn ? R * 1.4 : 0);
      const X = bot - top - tab - 2 * gap;
      // each half keeps the rule's lines where both fit; only where they cannot do the halves join (review R8 E1)
      const rule = X >= ruleH(t1) + ruleH(t2);
      const lo1 = rule ? ruleH(t1) : minH(t1), lo = lo1 + (rule ? ruleH(t2) : minH(t2)), hi = maxH(t1) + maxH(t2);
      const want = Math.max(lo, Math.min(hi, X * SHARE[size]));
      // where the halves join (height binds) the band is only thin, as in band() below
      const g = rule ? (X - want - gap >= BAND || (size !== 'oversize' && X - want - gap >= THIN) ? X - want - gap : 0) : size !== 'oversize' && X - want - gap >= BAND * 1.2 ? Math.round(BAND * 1.2) : 0;
      const T = X - (g ? g + gap : 0);
      const h1 = Math.max(48, Math.min(T * (lo1 / lo), T - 48));
      B.title = { x: x0, y: top, w: iw, h: h1 };
      let y = top + h1 + gap;
      if (g) { B.graphic = { x: x0, y, w: iw, h: g }; y += g + gap; }
      if (subOn) { B.subtitle = { x: x0, y, w: iw, h: bh }; y += bh + (pairs ? R * 1.4 : 0); }
      if (pairs) { B.info = { x: x0, y, w: iw, h: pairs * rh }; y += pairs * rh; }
      y += gap;
      B.title2 = { x: x0, y, w: iw, h: bot - y };
      plan.titleSide = 'top';
      return plan;
    }
    const areaTop = top, areaBot = bot - (B.subtitle || B.info ? gap : 0), A = areaBot - areaTop;
    const t = lines;
    let g = 0;
    if (name === 'slab') {
      // the big band takes only what the rule's lines leave; where the area binds them anyway, a thin one
      g = A >= ruleH(t) ? Math.min(A * 0.45, A - ruleH(t) - gap) : A - Math.max(minH(t), Math.min(maxH(t), A * SHARE.small)) - gap >= BAND * 1.2 ? Math.round(BAND * 1.2) : 0;
      if (g < BAND) g = 0;
    } else if (name === 'screen') {
      // the rest is tiny: a thin band of graphic over the footer, where the title leaves it room
      g = A - need(A, t) - gap >= BAND * 1.2 ? Math.round(BAND * 1.2) : 0;
    } else if (name === 'repeat') {
      // the repeated title (R26) takes the whole area: the title's lines and at least one repeat of its first line, at
      // the least stretch, by the tallest bundled face, its words joined onto one line where need be (the type part
      // tries the rule's lines first); where even that cannot fit, the title at the top
      const one = Math.max(...REF_FACES.map((f) => blockInk(m, [t.join(' ')], f, iw, gap).ink * KY_MIN));
      if (A < 2 * one + gap) { name = 'title-top'; plan.frame = name; g = band(A, t, SHARE[size]); }
    } else g = band(A, t, SHARE[size]);
    const graphicFirst = name === 'title-bottom' || name === 'slab' || crop?.side === 'bottom';
    if (g) {
      let gb: Rect = graphicFirst ? { x: x0, y: areaTop, w: iw, h: g } : { x: x0, y: areaBot - g, w: iw, h: g };
      // the slab bleeds off both sides of the page (spec 8.0 depth); on a tilt every band does, so the corners the
      // tilt leaves are covered by the band and the accent bar, and the title box stays as it is (review R8 M3)
      if (name === 'slab' || transform === 'tilt') { gb = { x: sideMk, y: gb.y, w: pg.w - 2 * sideMk, h: gb.h }; if (transform !== 'none' && !sideMk) gb = bleed(gb, pg, fr.canvas); }
      B.graphic = gb;
    }
    B.title = graphicFirst ? { x: x0, y: areaTop + (g ? g + gap : 0), w: iw, h: A - (g ? g + gap : 0) } : { x: x0, y: areaTop, w: iw, h: A - (g ? g + gap : 0) };
    // a side crop: the title's box runs from the canvas's edge to the far margin (its lines run past that edge)
    if (crop?.side === 'left') B.title = { ...B.title, x: 0, w: x0 + iw };
    if (crop?.side === 'right') B.title = { ...B.title, w: pg.w - x0 };
    plan.titleSide = name === 'table-first' || name === 'title-bottom' || crop?.side === 'bottom' ? 'bottom' : 'top';
    return plan;
}

/** The layout part, its plans carrying the vertical setting of an all-Japanese title and its controls offering it (spec 8.11). */
export const brutalLayout: LayoutPart = withVertical(brutalLayout0);
