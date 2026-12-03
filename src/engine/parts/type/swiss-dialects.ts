/**
 * Swiss type in the dialects of R25 (spec 8.1, 8.6): Basel, Programme and Now, on the Swiss setter (./swiss.ts).
 *
 * - Basel: the title as typed (Advanced `type.case` wins), tight; labels in ink, not the accent (the accent is on one
 *   item at most, and that is a graphic). `contrast`: the title oversize in its band, every other layer at its least
 *   size in the far corner. `counter`: the title reversed out of the form, on a plate of the form's colour.
 * - Programme: small and even, no oversize class, all lower case (the title always, by rule); labels and caption in the
 *   pairing's `labels` face (its label face where it has none), tracked. The cells' indices are label text in that face,
 *   one under each cell (review R25 S7).
 * - Now: the title as typed or upper case (the type stream; Advanced `type.case` wins), very tight; width contrast, the
 *   pairing's `narrow` and `wide` on alternate lines (where it has one of them, against the display face; with neither,
 *   the display weight against the text weight); labels and caption in the `labels` face, small, upper case, tracked.
 *
 * Every text level of 8.6 is set: the slots here, body and label by the shared placer from each dialect's LevelSets.
 */
import { mix, rng } from '../../rng';
import { needRatio } from '../../colour';
import { mkText } from '../../items';
import { fitLine } from '../../text';
import { inkOn } from '../shared/field';
import type { FontRef, Item } from '../../scene';
import type { Pairing } from '../../../data/pairings';
import type { PartCtx, Plan, SizeClass } from '../types';
import { MIN, setSwiss, titleTrack, type SwissOpts } from './swiss';

export { BASEL_LEVELS, NOW_LEVELS, PROGRAMME_LEVELS } from './swiss-levels';

/** Programme's size classes (spec 8.1: small and even, no oversize class): the start as a share of the normal one. */
export const PROGRAMME_SIZE: Record<SizeClass, { k: number; lines: number }> = { small: { k: 0.42, lines: 2 }, normal: { k: 0.58, lines: 3 }, oversize: { k: 0.58, lines: 3 } };
/** Basel's: no oversize but where the layout says so (`contrast`, whose band sets the size). */
export const BASEL_SIZE: Record<SizeClass, { k: number; lines: number }> = { small: { k: 0.65, lines: 2 }, normal: { k: 1, lines: 3 }, oversize: { k: 1.6, lines: 4 } };
/** Now's: `edge` sets the title as large as fits. */
export const NOW_SIZE: Record<SizeClass, { k: number; lines: number }> = { small: { k: 0.65, lines: 2 }, normal: { k: 1, lines: 3 }, oversize: { k: 2.2, lines: 3 } };
/** Now's title tracking (spec 8.1: very tight), in ems, where Advanced `type.track` is unset. */
export const NOW_TRACK = -0.045;
/** The salt of Now's case roll on the type stream (spec 8.1: as typed or upper case). */
export const NOW_CASE_SALT = 0xca5f;

/** Now's title case: Advanced `type.case` wins; else the type stream, as typed or upper case about half each. */
export function nowCase(spec: { seeds: { type: number }; params: Record<string, unknown> }): string {
  const k = spec.params['type.case'];
  if (k === 'typed' || k === 'upper' || k === 'lower') return k;
  return rng(mix(spec.seeds.type, NOW_CASE_SALT))() < 0.5 ? 'upper' : 'typed';
}
/** Basel's title case: as typed (spec 8.1), Advanced `type.case` wins. */
export const baselCase = (spec: { params: Record<string, unknown> }): string => {
  const k = spec.params['type.case'];
  return k === 'upper' || k === 'lower' ? k : 'typed';
};
/**
 * Now's title faces line by line (spec 8.1: width contrast): narrow against wide where the pairing has both; one of them
 * against the display face; with neither, the display weight against the text weight.
 */
export function widthFaces(T: Pairing, weight = false): FontRef[] {
  // a title weight picked in Advanced (spec 10.3 `type.weight`) is the display face's: it leads, against one width
  if (weight) return [T.display, T.narrow ?? T.wide ?? T.text];
  if (T.narrow && T.wide) return [T.narrow, T.wide];
  if (T.narrow) return [T.display, T.narrow];
  if (T.wide) return [T.wide, T.display];
  return [T.display, T.text];
}
const trackOf = (spec: { params: Record<string, unknown> }, def: number) => (typeof spec.params['type.track'] === 'number' ? titleTrack(spec) : def);

/**
 * Programme's cell indices (spec 8.1: labels in the `labels` face; review R25 S7): 01, 02, ... as label text, one in
 * the strip under each cell, tracked, at the label size and never under the minimum, in the ink that reads on the
 * ground. Text, so 9.2 reads them and the hairlines keep off them (`dialectAfter`).
 */
export const PROGRAMME_INDEX_TRACK = 0.08;
function cellIndices(c: PartCtx, plan: Plan, lab: FontRef): Item[] {
  const { W, m, P } = c, out: Item[] = [];
  const size = Math.max(MIN.info, Math.round(W * 0.017));
  plan.cellLabels!.forEach((r, i) => {
    const s = String(i + 1).padStart(2, '0');
    const f = fitLine(m, s, lab, size, MIN.info, r.w, PROGRAMME_INDEX_TRACK, false, Math.max(r.h, MIN.info * 1.2));
    if (!f) return;
    const ink = inkOn(P, P.ground, needRatio(f.size));
    out.push({ ...mkText(m, { slot: 'info', part: 'index' + i, font: lab, size: f.size, tracking: f.tracking, runs: [{ s: f.lines[0], x: r.x + f.metrics[0].left, y: r.y + f.asc }], fill: ink, ink: [ink], min: MIN.info }), furniture: true });
  });
  return out;
}

/** Every word of the four slots in lower case (Programme, spec 8.1). */
const lc = (v: string) => v.toLocaleLowerCase();
function lowerText(tx: PartCtx['tx']): PartCtx['tx'] {
  return {
    title: { ...tx.title, v: lc(tx.title.v) }, subtitle: { ...tx.subtitle, v: lc(tx.subtitle.v) }, caption: { ...tx.caption, v: lc(tx.caption.v) },
    info: { ...tx.info, v: tx.info.v.map((p) => ({ ...p, k: lc(p.k), v: lc(p.v) })) },
  };
}

/** The slots of Basel, Programme and Now (spec 8.1) on the Swiss setter. */
export function dialectType(c: PartCtx, plan: Plan): Item[] | null {
  const { spec, T, P } = c, solo = !!plan.solo;
  const box = solo ? undefined : plan.boxes.title && plan.boxes.title !== plan.boxes.text ? plan.boxes.title : undefined;
  let o: SwissOpts;
  if (plan.dialect === 'basel') {
    o = { caseK: baselCase(spec), track: titleTrack(spec), labAccent: false, capUpper: true, labUpper: true, sizes: BASEL_SIZE, titleBox: box };
    // contrast: every layer but the title at its least size, a further subhead, data or caption too (review R25 E1: set
    // at its own size it is more than 1.25 of its lead's and finds no room)
    if (plan.frame === 'contrast' && (!solo || !c.tx.title.on)) o.smallest = true;
    if (plan.frame === 'counter' && box) o.titlePlate = P.ink;
  } else if (plan.dialect === 'programme') {
    const lab = T.labels ?? T.label ?? T.text;
    o = { caseK: 'lower', track: titleTrack(spec), labAccent: false, capUpper: false, labUpper: false, lower: true, labelFace: lab, capFace: lab, sizes: PROGRAMME_SIZE, titleBox: box, subWith: true };
    // all lower case (spec 8.1): the subtitle and the info values too, not only the title, labels and caption (review
    // bundle 9 S3); a further layer of a slot's level comes through here as well
    const out = setSwiss({ ...c, tx: lowerText(c.tx) }, plan, o);
    return out && !solo && plan.cellLabels?.length ? [...out, ...cellIndices(c, plan, lab)] : out;
  } else {
    const lab = T.labels ?? T.label ?? T.text;
    o = { caseK: nowCase(spec), track: trackOf(spec, NOW_TRACK), labAccent: true, capUpper: true, labUpper: true, labelFace: lab, capFace: lab, sizes: NOW_SIZE, titleBox: box, subWith: true, titleFonts: widthFaces(T, typeof spec.params['type.weight'] === 'number') };
  }
  return setSwiss(c, plan, o);
}
