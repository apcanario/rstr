/**
 * Swiss type (spec 8.1, 8.5): flush left on the axis column, heavy title with tight tracking, regular subtitle,
 * info as label/value columns, caption small, tracked and upper case beside a rule. Each slot sits where the
 * plan's positions say: the title at the top of the text area or low, above the foot; the subtitle under or over
 * the title; info and caption at the foot (info above the rule, caption under it) or at the head (caption over
 * its rule when alone there; with info, the foot's order: info, rule, caption). Info apart from the caption keeps
 * a rule of its own under it. The title may read up the page (plan.titleUp). Sizes are set against the canvas width,
 * not the page, so a tilted or turned page gives the text less room, never smaller type (graphics pay for the
 * tilt). Text on a field of colour takes the ink that reads on it.
 */
import { firstInk, needRatio } from '../../colour';
import { mix, rng } from '../../rng';
import type { Rect } from '../../geom';
import { mkRect, mkText, type TextIn } from '../../items';
import type { FontRef, Item } from '../../scene';
import { fit, fitLine, inkW, type FitIn } from '../../text';
import { fitVertical } from '../../vertical';
import { allJp, joinWords, wordsOf } from '../../japanese';
import { holdVertical } from '../shared/vertical';
import type { Measure, Metrics } from '../../measure';
import { SLOTS } from '../../spec';
import { fieldColour, inkOn } from '../shared/field';
import { upper } from '../shared/text';
import type { PartCtx, Plan, SizeClass, TypePart } from '../types';
import { baselCase, dialectType, nowCase } from './swiss-dialects';
import { BASEL_LEVELS, NOW_LEVELS, PROGRAMME_LEVELS } from './swiss-levels';
import { capControl, paramChoice, withDrawn, type Choice, type ControlQuery, type Ranged } from '../../controls';
import { PAIRINGS, weightsOffered } from '../../../data/pairings';
import { bothPlaces, lv, soloPlan } from '../shared/layers';
import type { LevelSets } from '../types';
/** Text layers beyond the slots (spec 8.6): flush left on the text area, as the slots of 8.1 are set, on ground plates. */
// a plate of ground across a graphic is a ref look only in the full-bleed layout (8.1): only there may body and label go over one
export const SWISS_LEVELS: LevelSets = bothPlaces({
  headline: lv('display', false, 0.09, 40, 0.94, 3, -0.028, 'top', 'left', 'ground', ['full-bleed']),
  subhead: lv('serif', false, 0.036, 20, 1.18, 2, 0, 'top', 'left', 'ground', ['full-bleed']),
  body: lv('text', false, 0.028, 16, 1.3, 5, 0, 'top', 'left', 'ground', ['full-bleed']),
  label: lv('label', true, 0.017, 16, 1, 1, 0.14, 'top', 'left', 'ground', ['full-bleed']),
  caption: lv('mono', true, 0.0185, 16, 1, 1, 0.12, 'bottom', 'left', 'ground', ['full-bleed']),
  data: lv('text', false, 0.026, 16, 1.2, 1, 0, 'bottom', 'left', 'ground', ['full-bleed']),
});


/** Title case (spec 10.3 Type): as typed, upper or lower case. */
export const titleCase = (v: string, k: unknown) => (k === 'upper' ? upper(v) : k === 'lower' ? v.toLocaleLowerCase() : v);
/** The salt of the type stream's case roll (spec 8.1 Zurich: about one title in five all in lower case). */
export const CASE_SALT = 0xca5e;
/** Share of titles the type stream sets in lower case (spec 8.1: about one roll in five, as the Tonhalle posters are). */
export const LOWER_SHARE = 0.2;
/**
 * The title's case for a design (spec 8.1, 10.3): Advanced `type.case` (`typed`, `upper`, `lower`) wins; unset, the
 * type stream sets about one title in five in lower case and the rest as typed.
 */
export function caseOf(spec: { seeds: { type: number }; params: Record<string, unknown> }): string {
  const k = spec.params['type.case'];
  if (k === 'typed' || k === 'upper' || k === 'lower') return k;
  return rng(mix(spec.seeds.type, CASE_SALT))() < LOWER_SHARE ? 'lower' : 'typed';
}

export const MIN = { title: 40, subtitle: 20, info: 16, caption: 16 };
/** Title size classes (spec 8.0): the start size, as a share of the normal one, and the most lines. */
const SIZE: Record<SizeClass, { k: number; lines: number }> = { small: { k: 0.65, lines: 2 }, normal: { k: 1, lines: 3 }, oversize: { k: 1.5, lines: 4 } };

/** A block of text laid out with its top at 0: what it draws, and how tall it is. */
interface Block { h: number; texts: TextIn[]; rects: { r: Rect; fill: string; xf?: { x: number; y: number; rot: number } }[]; }
const inside = (r: Rect, F: Rect) => r.x >= F.x - 0.5 && r.y >= F.y - 0.5 && r.x + r.w <= F.x + F.w + 0.5 && r.y + r.h <= F.y + F.h + 0.5;

/** The title's tracking in ems (spec 8.1: tight; spec 10.3 Type: tracking), narrowed to what passes 9.2. */
export const SWISS_TRACK = { def: -0.028, min: -0.06, max: 0.04 };
export const titleTrack = (s: { params: Record<string, unknown> }) => {
  const v = s.params['type.track'];
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(SWISS_TRACK.min, Math.min(SWISS_TRACK.max, v)) : SWISS_TRACK.def;
};
/**
 * The title weight (spec 10.3 Type, R21): every weight the display family of the pairing drawn offers, as a stepper
 * showing the weight drawn. Picking one asks the app for that face (spec 6: fetched with the 4 s wait).
 */
export function weightControl(q: ControlQuery): Choice | null {
  const p = PAIRINGS.swiss.find((x) => x.id === q.scene.pairing);
  const ws = p ? weightsOffered(p.display.family) : [];
  if (ws.length < 2) return null;
  const title = q.scene.items.find((i) => i.kind === 'text' && i.slot === 'title');
  const drawn = title && title.kind === 'text' ? title.font.weight : p!.display.weight;
  return withDrawn(paramChoice('type.weight', 'Weight', ws, (v) => String(v)), drawn);
}
const trackControl = (): Ranged => ({ kind: 'range', id: 'type.track', label: 'Tracking', where: { at: 'params', key: 'type.track' }, facet: 'type', min: SWISS_TRACK.min, max: SWISS_TRACK.max, step: 0.002, shown: SWISS_TRACK.def });

export const swissType: TypePart = {
  levels: SWISS_LEVELS,
  // Basel, Programme and Now set their layers by their own treatments (R25)
  levelsOf: { zurich: SWISS_LEVELS, basel: BASEL_LEVELS, programme: PROGRAMME_LEVELS, now: NOW_LEVELS },
  // the faces beyond the drawn roles each dialect sets text in (spec 6): fetched only where the dialect is drawn
  rolesOf: { programme: ['labels'], now: ['labels', 'narrow', 'wide'] },
  // a second layer of a slot's level: the room is its text area, on the axis, over the field where the room is in it
  solo: (plan, slot, room) => soloPlan(plan, slot, room, { boxes: { text: room, title: room, ...(plan.boxes.field ? { field: plan.boxes.field } : {}) }, infoCols: undefined }),
  id: 'swiss', min: MIN, titleWeight: true,
  controls: (q) => {
    // Auto is the type stream's roll (about one title in five lower case, spec 8.1; Now: as typed or upper; Basel: as
    // typed); the rest pin the case. Programme is lower case by rule (spec 10.3): no Case control there
    const f = q.scene.frame, drawnCase = ['edge', 'orbit', 'ticket'].includes(f) ? nowCase(q.spec) : ['letter', 'contrast', 'counter'].includes(f) ? baselCase(q.spec) : caseOf(q.spec);
    const k = withDrawn(paramChoice('type.case', 'Case', ['typed', 'upper', 'lower'], (v) => (v === 'upper' ? 'Upper' : v === 'lower' ? 'Lower' : 'As typed')), drawnCase);
    const w = weightControl(q);
    return [k, ...(w ? [w] : []), capControl(), trackControl()];
  },
  // up the edge the title has its own strip: the subtitle has nothing to go over or under (review R10 S1). Read by
  // compose, not written by set (Carried R20 (from R24): the set step stays pure)
  inertOf: (c, plan) => (c.tx.title.on && !!c.tx.title.v.trim() && !!plan.titleUp && !!plan.boxes.title ? ['pos.subtitle'] : []),
  set(c, plan) {
    // Basel, Programme and Now (spec 8.1, R25) set their text by their own rules, on the same setter
    if (plan.dialect && plan.dialect !== 'zurich') return dialectType(c, plan);
    return setSwiss(c, plan, { caseK: caseOf(c.spec), track: titleTrack(c.spec), labAccent: true, capUpper: true, labUpper: true });
  },
};

/**
 * How a Swiss dialect sets the slots on the shared setter (spec 8.1). Zurich: the title's case and tracking, labels in
 * the accent on the ground, caption and labels upper case. The dialects of R25 add: a box of the title's own (`titleBox`,
 * the subtitle with it where `subWith`), its fill (`titleFill`, reversed out of a form), every other layer at its least
 * size (`smallest`), the faces of labels and caption, the title's faces line by line (`titleFonts`, Now's widths), the
 * size classes, and the info pairs in fields of the layout's (`Plan.infoCols`).
 */
export interface SwissOpts {
  caseK: string; track: number; labAccent: boolean; capUpper: boolean; labUpper: boolean;
  titleBox?: Rect; subWith?: boolean; titleFill?: string; titlePlate?: string; smallest?: boolean;
  labelFace?: FontRef; capFace?: FontRef; titleFonts?: FontRef[]; sizes?: Record<SizeClass, { k: number; lines: number }>;
  /** The caption's and labels' case where not upper: as typed, or lower. */
  lower?: boolean;
}

/** The Swiss setter (spec 8.1, 8.5): Zurich's rules, with the options a dialect sets. */
export function setSwiss(c: PartCtx, plan: Plan, o: SwissOpts): Item[] | null {
  {
    const { W, spec, m, P, T, story } = c;
    const tx = { ...c.tx, title: { ...c.tx.title, v: titleCase(c.tx.title.v, o.caseK) } };
    if (!SLOTS.some((s) => tx[s].on)) return [];
    const TR = plan.boxes.text, panel = plan.boxes.panel ?? null, F = plan.boxes.field;
    const pos = plan.pos ?? {}, up = !!plan.titleUp && !!plan.boxes.title;
    const axis = plan.axis, mod = plan.module, G = plan.gutter;
    const cls = (o.sizes ?? SIZE)[plan.size] ?? SIZE.normal;
    const items: Item[] = [];
    if (panel) items.push(mkRect(panel, P.ground, { plate: true }));
    const force = c.fallback;
    // what the text sits on, and the inks that read there
    const bg = F && inside(TR, F) ? fieldColour(P) : P.ground;
    const ink = inkOn(P, bg, 4.5);
    const labInk = bg === P.ground && o.labAccent ? firstInk([P.accent, P.ink], [P.ground], 4.5) : ink;
    const ax = TR.x + (panel ? 0 : axis * mod), aw = TR.w - (panel ? 0 : axis * mod);
    // in 9:16 the small text is a step larger: the page is tall and the story frame crops nothing of it (review R1)
    const kS = story && plan.transform === 'none' ? 1.12 : 1;
    let capS = Math.round(W * 0.0185 * kS), infS = Math.round(W * 0.026 * kS), labS = Math.round(W * 0.017 * kS), subS = Math.round(W * 0.036 * kS);
    // every other layer at its least size (Basel contrast, spec 8.1)
    if (o.smallest) { capS = MIN.caption; infS = MIN.info; labS = MIN.info; subS = MIN.subtitle; }
    const label = o.labelFace ?? T.label ?? T.text, capFace = o.capFace ?? T.mono;
    const capCase = (v: string) => (o.capUpper ? upper(v) : o.lower ? v.toLocaleLowerCase() : v);
    const labCase = (v: string) => (o.labUpper ? upper(v) : o.lower ? v.toLocaleLowerCase() : v);
    const rh = Math.max(2, W * 0.003);
    const emit = (b: Block, dy: number) => {
      for (const r of b.rects) items.push(r.xf ? mkRect(r.r, r.fill, { xf: { ...r.xf, y: r.xf.y + dy } }) : mkRect({ ...r.r, y: r.r.y + dy }, r.fill));
      for (const t of b.texts) items.push(mkText(m, { ...t, runs: t.runs.map((r) => ({ ...r, y: r.y + dy })) }));
    };

    // caption and its rule: under the rule at the foot, over it at the head; with info at the head too the head
    // takes the foot's order, info above the rule and the caption under it (spec 8.1, review R5 M4)
    const infoOn = tx.info.on && tx.info.v.slice(0, 3).some((p) => p.k.trim() || p.v.trim());
    const bothHead = pos.caption === 'head' && pos.info === 'head' && infoOn;
    let caption: Block | null = null;
    if (tx.caption.on && tx.caption.v.trim()) {
      const f = fitLine(m, capCase(tx.caption.v), capFace, capS, MIN.caption, TR.w, 0.12, force);
      if (!f) { if (!force) return null; }
      else {
        const foot = pos.caption !== 'head' || bothHead, lh = f.asc + f.desc, gap = G * 0.55;
        const ty = foot ? rh + gap : 0, ry = foot ? 0 : lh + gap;
        caption = {
          h: lh + gap + rh,
          texts: [{ slot: 'caption', part: 'line0', font: capFace, size: f.size, tracking: f.tracking, runs: [{ s: f.lines[0], x: TR.x + f.metrics[0].left, y: ty + f.asc }], fill: ink, ink: [ink], min: MIN.caption }],
          rects: [{ r: { x: TR.x, y: ry, w: TR.w, h: rh }, fill: ink }],
        };
      }
    }
    // info: up to three label / value columns on the axis, labels on one line, values under them
    let info: Block | null = null;
    if (tx.info.on) {
      const pairs = tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim());
      // the columns sit on the grid (spec 8.1: text sits on column lines): each pair takes whole columns, two or
      // three pairs' worth of the measure as before
      const want = Math.max(pairs.length, panel || TR.w < (5 / 6) * (plan.cols ?? 6) * mod ? 2 : 3), avail = Math.floor((aw + G) / mod + 1e-6);
      const n = avail >= pairs.length ? Math.min(want, avail) : want;
      // whole columns each: first the columns each pair needs at the smallest size (its label or its value, the wider),
      // then the columns left over one at a time from the first pair (five columns for three short pairs: 2, 2, 1)
      const needOf = (i: number) => {
        const it = pairs[i], w = (f: ReturnType<typeof fitLine>) => (f ? f.width : 0);
        const lw = it?.k.trim() ? w(fitLine(m, labCase(it.k), label, MIN.info, MIN.info, 1e6, 0.14)) : 0;
        const vw = it?.v.trim() ? w(fitLine(m, it.v, T.text, MIN.info, MIN.info, 1e6)) : 0;
        // the last column stops at the measure's end, a gutter short of the grid line
        return Math.max(1, Math.ceil((Math.max(lw, vw) + (i === n - 1 ? G : G * 0.5)) / mod - 1e-6));
      };
      let spans: number[] | null = null;
      if (avail >= n) {
        spans = Array.from({ length: n }, (_, i) => (i < pairs.length ? needOf(i) : 1));
        if (spans.reduce((a, c) => a + c, 0) > avail) spans = Array.from({ length: n }, (_, i) => Math.floor(avail / n) + (i < avail % n ? 1 : 0));
        else for (let left = avail - spans.reduce((a, c) => a + c, 0), i = 0; left > 0; left--, i = (i + 1) % n) spans[i]++;
      }
      // in fields of the layout's (Now), each pair in its own field
      const IC = plan.infoCols;
      const at = (i: number) => (IC?.[i] ? IC[i].x - ax : spans ? spans.slice(0, i).reduce((a, b) => a + b, 0) * mod : (i * aw) / n);
      const span = (i: number) => (IC?.[i] ? IC[i].w + G * 0.5 : spans ? spans[i] * mod : aw / n);
      const b: Block = { h: 0, texts: [], rects: [] };
      let ok = true;
      // a column's measure: its share of the grid, the last one stopping at the measure's end
      const colW = (i: number) => Math.min(span(i) - G * 0.5, aw - at(i));
      const labs = pairs.map((it, i) => (it.k.trim() ? fitLine(m, labCase(it.k), label, labS, MIN.info, colW(i), 0.14, force) : null));
      if (pairs.some((it, i) => it.k.trim() && !labs[i])) ok = false;
      const labH = Math.max(0, ...labs.map((l) => (l ? l.asc + l.desc : 0)));
      const vTop = labH ? labH + labS * 0.45 : 0;
      // values set on one line, all at one size, when every value fits on one line at MIN.info or more; only then
      // may a value wrap to two (review bundle 2 S2: "23 Nov / 2026" broke in a narrow column)
      const one = pairs.map((it, i) => (it.v.trim() ? fitLine(m, it.v, T.text, infS, MIN.info, colW(i)) : null));
      const oneOk = pairs.every((it, i) => !it.v.trim() || one[i]);
      const oneS = Math.min(infS, ...one.map((f) => (f ? f.size : infS)));
      pairs.forEach((it, i) => {
        const x = ax + at(i), l = labs[i];
        if (l) b.texts.push({ slot: 'info', part: 'label' + i, font: label, size: l.size, tracking: l.tracking, runs: [{ s: l.lines[0], x: x + l.metrics[0].left, y: labH - l.desc }], fill: labInk, ink: [labInk], min: MIN.info });
        // the label's arrow (Now, spec 8.1; review R25 S2): half an em after its ink, centred on its x-height
        if (l && plan.labelArrow && !plan.solo) b.rects.push(...arrowRects(plan.labelArrow, x + l.metrics[0].left + l.width + l.size * 0.5, labH - l.desc, l.size, Math.max(2, W * 0.0019), labInk));
        if (it.v.trim()) {
          const v = oneOk
            ? fit(m, { text: it.v.replace(/\s*\n\s*/g, ' '), font: T.text, maxW: colW(i), maxH: infS * 2.4, start: oneS, step: 1, min: MIN.info, lh: 1.2, maxLines: 1 })
            : fit(m, { text: it.v, font: T.text, maxW: colW(i), maxH: infS * 2.4, start: infS, min: MIN.info, lh: 1.2, maxLines: 2, force });
          if (!v) { ok = false; return; }
          b.texts.push({ slot: 'info', part: 'value' + i, font: T.text, size: v.size, runs: v.lines.map((s, j) => ({ s, x: x + v.metrics[j].left, y: vTop + v.asc + j * v.size * 1.2 })), fill: ink, ink: [ink], min: MIN.info });
          b.h = Math.max(b.h, vTop + v.height);
        } else b.h = Math.max(b.h, labH);
      });
      if (!ok && !force) return null;
      if (b.texts.length) info = b;
    }
    // info sits above a rule wherever it is (spec 8.1): when the caption is not at the same end to bring its rule,
    // info draws its own (review bundle 2 M3)
    if (info && !(caption && (pos.info === 'head') === (pos.caption === 'head'))) {
      const gap = G * 0.55;
      info.rects.push({ r: { x: TR.x, y: info.h + gap, w: TR.w, h: rh }, fill: ink });
      info.h += gap + rh;
    }
    // the head and the foot of the text area
    const head: Block[] = [], foot: Block[] = [];
    if (info && pos.info === 'head') head.push(info);
    if (caption && pos.caption === 'head') head.push(caption);
    if (info && pos.info !== 'head') foot.push(info);
    if (caption && pos.caption !== 'head') foot.push(caption);
    const gapOf = (a: Block) => (a === caption ? G * 0.9 : G);
    let y = TR.y;
    for (const b of head) { emit(b, y); y += b.h + gapOf(b); }
    let yb = TR.y + TR.h;
    for (const b of foot.slice().reverse()) { yb -= b.h; emit(b, yb); yb -= gapOf(b); }
    if (yb < y - 1e-6 && !force) return null;

    // title and subtitle in what is left, at the top or low
    const hasT = tx.title.on && !!tx.title.v.trim(), hasS = tx.subtitle.on && !!tx.subtitle.v.trim();
    const font = T.serif ?? T.text;
    const room = yb - y;
    let tb: Block | null = null;
    const vert = hasT && !!plan.vertical && allJp(tx.title.v);
    // an all-Japanese title set vertically (spec 8.11) in the strip: columns from its right edge, from its head; the
    // fallback sets one with no room for its columns up the strip, as any title
    const vUp = vert && up ? fitVertical(m, { text: tx.title.v, font: T.display, maxW: plan.boxes.title!.w, maxH: plan.boxes.title!.h, start: W * 0.15 * c.cap * cls.k, min: MIN.title, maxCols: Math.min(2, cls.lines), short: true }) : null;
    if (vert && up && !vUp && holdVertical(c)) return null;
    if (vUp) {
      const S = plan.boxes.title!, v = vUp;
      {
        const vInk = inkOn(P, F && inside(S, F) ? fieldColour(P) : P.ground, needRatio(v.size));
        const ox = S.x + S.w - v.width, oy = pos.title !== 'top' ? S.y + S.h - v.height : S.y;
        items.push(mkText(m, { slot: 'title', part: 'block', font: T.display, size: v.size, vertical: v.cols, runs: v.runs.map((r) => ({ ...r, x: r.x + ox, y: r.y + oy })), fill: vInk, ink: [vInk], min: MIN.title }));
      }
    } else if (hasT && up) {
      // reading up the page in its own strip: lines stack rightward, low starts at the strip's foot, top ends at its head
      const S = plan.boxes.title!;
      const t = fit(m, { text: tx.title.v, font: T.display, maxW: S.h, maxH: S.w, start: W * 0.15 * c.cap * cls.k, min: MIN.title, lh: 0.94, maxLines: Math.min(2, cls.lines), track: titleTrack(spec), force });
      if (!t) { if (!force) return null; }
      else {
        const lo = pos.title !== 'top';
        items.push(mkText(m, {
          slot: 'title', part: 'block', font: T.display, size: t.size, tracking: t.tracking, xf: { x: S.x, y: S.y + S.h, rot: -Math.PI / 2 },
          runs: t.lines.map((l, i) => { const mt = t.metrics[i], w = Math.max(0, mt.left) + mt.right; return { s: l, x: lo ? mt.left : S.h - w + mt.left, y: t.asc + i * t.size * 0.94 }; }),
          fill: inkOn(P, F && inside(S, F) ? fieldColour(P) : P.ground, 4.5), ink: [inkOn(P, F && inside(S, F) ? fieldColour(P) : P.ground, 4.5)], min: MIN.title,
        }));
      }
    } else if (hasT) {
      // the title in a box of its own (a dialect's, spec 8.1), the subtitle with it where it goes there too
      const TB = o.titleBox, sW = !!TB && !!o.subWith;
      const tRoom = TB ? TB.h : room, tx0 = TB ? TB.x : ax, tw = TB ? TB.w : aw;
      const maxH = tRoom - (hasS && (!TB || sW) ? subS * 1.3 + G : 0);
      // type only is carried by its title: it starts large and fits down until the width or the room binds (review R5 S2)
      // a long title in type only may take two more lines, so it grows into the room instead of leaving the lower
      // part of the page bare (review bundle 2 M2)
      const only = plan.frame === 'type-only', kT = cls.k * (only ? 1.75 : 1);
      const fo = { text: tx.title.v, font: T.display, maxW: tw, maxH, start: W * 0.15 * c.cap * kT, min: MIN.title, lh: 0.94, maxLines: cls.lines + (only ? 2 : 0), track: o.track, force };
      const fonts = o.titleFonts && new Set(o.titleFonts.map((f) => `${f.family}|${f.weight}`)).size > 1 && !vert ? o.titleFonts : null;
      // an all-Japanese title set vertically (spec 8.11): columns, flush left on the axis like the lines they replace
      const v = vert && maxH > 0 ? fitVertical(m, { text: tx.title.v, font: T.display, maxW: tw, maxH, start: fo.start, min: MIN.title, maxCols: fo.maxLines + 1, short: true }) : null;
      const alt = fonts && maxH > 0 ? fitAlt(m, fo, fonts) : null;
      // a late candidate and the fallback set a title that has no room for its columns across, as any title (ACROSS_FROM)
      const t = alt || v || (vert && holdVertical(c)) ? null : maxH > 0 ? fit(m, fo) : null;
      if (v) {
        const tInk = o.titleFill ?? (o.titlePlate ? inkOn(P, o.titlePlate, needRatio(v.size)) : inkOn(P, bg, needRatio(v.size))), d = G * 0.33;
        tb = { h: v.height, texts: [{ slot: 'title', part: 'block', font: T.display, size: v.size, vertical: v.cols, runs: v.runs.map((r) => ({ ...r, x: r.x + tx0 })), fill: tInk, ink: [tInk], min: MIN.title }],
          rects: o.titlePlate ? [{ r: { x: tx0 - d, y: -d, w: v.width + 2 * d, h: v.height + 2 * d }, fill: o.titlePlate }] : [] };
      } else if (!t && !alt) { if (!force) return null; }
      else {
        const size = alt ? alt.size : t!.size, need = needRatio(size);
        const tInk = o.titleFill ?? (o.titlePlate ? inkOn(P, o.titlePlate, need) : inkOn(P, bg, need));
        const texts: TextIn[] = alt
          ? alt.lines.map((l, i) => ({ slot: 'title' as const, part: 'line' + i, font: alt.fonts[i], size, tracking: alt.tracking, runs: [{ s: l, x: tx0 + alt.metrics[i].left, y: alt.ys[i] }], fill: tInk, ink: [tInk], min: MIN.title }))
          : [{ slot: 'title', part: 'block', font: T.display, size, tracking: t!.tracking, runs: t!.lines.map((l, i) => ({ s: l, x: tx0 + t!.metrics[i].left, y: t!.asc + i * size * 0.94 })), fill: tInk, ink: [tInk], min: MIN.title }];
        const h = alt ? alt.height : t!.height, wd = alt ? alt.width : t!.width, d = G * 0.33;
        tb = { h, texts, rects: o.titlePlate ? [{ r: { x: tx0 - d, y: -d, w: wd + 2 * d, h: h + 2 * d }, fill: o.titlePlate }] : [] };
      }
    }
    let sb: Block | null = null;
    const TB = !up ? o.titleBox : undefined, sW = !!TB && !!o.subWith;
    if (hasS) {
      const avail = (sW ? TB!.h : room) - (tb && (!TB || sW) ? tb.h + G : 0), sx = sW ? TB!.x : ax, sw = sW ? TB!.w : aw;
      const s = avail > 0 ? fit(m, { text: tx.subtitle.v, font, maxW: sw, maxH: avail, start: subS, min: MIN.subtitle, lh: 1.18, maxLines: 2, force }) : null;
      if (!s) { if (!force) return null; }
      else sb = { h: s.height, texts: [{ slot: 'subtitle', part: 'block', font, size: s.size, runs: s.lines.map((l, i) => ({ s: l, x: sx + s.metrics[i].left, y: s.asc + i * s.size * 1.18 })), fill: ink, ink: [ink], min: MIN.subtitle }], rects: [] };
    }
    const gapMid = (a: Block) => (a === sb && pos.subtitle === 'over' ? G * 0.6 : G);
    const stack = (bs: Block[], y0: number, y1: number, low: boolean) => {
      const total = bs.reduce((s, b, i) => s + b.h + (i < bs.length - 1 ? gapMid(b) : 0), 0);
      let my = low ? Math.max(y0, y1 - total) : y0;
      for (const b of bs) { emit(b, my); my += b.h + gapMid(b); }
    };
    const order = (a: Block | null, b: Block | null) => (pos.subtitle === 'over' ? [b, a] : [a, b]).filter((x): x is Block => !!x);
    if (TB) {
      // the title (and the subtitle with it) in its box; else the subtitle in what is left of the text area
      stack(sW ? order(tb, sb) : tb ? [tb] : [], TB.y, TB.y + TB.h, pos.title === 'low');
      if (!sW && sb) stack([sb], y, yb, false);
    } else stack(order(tb, sb), y, yb, pos.title === 'low' && !up);
    return items;
  }
}

/**
 * An arrow of hairline rects (a shaft and an open head of two arms), as a label's (Swiss Now, spec 8.1): its foot at x,
 * on the label's x-height above the baseline y (right), or standing on the baseline (up, down); about 0.9 em long.
 */
export function arrowRects(dir: 'right' | 'up' | 'down', x: number, y: number, em: number, lw: number, fill: string): { r: Rect; fill: string; xf?: { x: number; y: number; rot: number } }[] {
  const L = em * 0.9, h = em * 0.36;
  // the tip, and the shaft from the foot to it
  const right = dir === 'right', yc = y - em * 0.36;
  const tip = right ? { x: x + L, y: yc } : dir === 'up' ? { x: x + h, y: y - em * 0.72 } : { x: x + h, y };
  const shaft: Rect = right ? { x, y: yc - lw / 2, w: L - lw * 0.5, h: lw } : { x: tip.x - lw / 2, y: y - em * 0.72 + (dir === 'up' ? lw * 0.5 : 0), w: lw, h: em * 0.72 - lw * 0.5 };
  const a = right ? 0 : dir === 'up' ? -Math.PI / 2 : Math.PI / 2;
  // each arm from the tip backwards, 45 degrees off the shaft
  const arm = (rot: number) => ({ r: { x: -lw / 2, y: -lw / 2, w: h, h: lw }, fill, xf: { x: tip.x, y: tip.y, rot } });
  return [{ r: shaft, fill }, arm(a + Math.PI * 0.75), arm(a - Math.PI * 0.75)];
}

/**
 * A title whose lines alternate between faces (Swiss Now, spec 8.1: the pairing's narrow and wide against each other in
 * one title): the largest size, stepping down from the start, at which the words wrap into at most `maxLines` lines,
 * line i in fonts[i mod n], each line within the width, the block within the height. A title of two words or more takes
 * two lines at least, so both faces show. Null where nothing fits (the caller falls back to one face).
 */
export function fitAlt(m: Measure, o: FitIn, fonts: FontRef[]): { size: number; lines: string[]; fonts: FontRef[]; tracking: number; metrics: Metrics[]; asc: number; ys: number[]; height: number; width: number } | null {
  const words = wordsOf(o.text.trim());
  if (!words.length) return null;
  const f = (i: number) => fonts[i % fonts.length];
  for (let px = Math.round(o.start); px >= o.min; px -= o.step ?? 2) {
    const tr = (o.track ?? 0) * px, lines: string[] = [];
    let line: string[] = [];
    for (const w of words) {
      const t = [...line, w];
      if (!line.length || inkW(m(joinWords(t), f(lines.length), px, tr)) <= o.maxW) line = t;
      else { lines.push(joinWords(line)); line = [w]; }
    }
    lines.push(joinWords(line));
    // two words or more on one line: split at the middle word, so both widths show
    if (lines.length === 1 && words.length > 1) { const k = Math.ceil(words.length / 2); lines.splice(0, 1, joinWords(words.slice(0, k)), joinWords(words.slice(k))); }
    if (lines.length > o.maxLines) continue;
    const metrics = lines.map((l, i) => m(l, f(i), px, tr));
    if (metrics.some((mt) => inkW(mt) > o.maxW)) continue;
    // each baseline the pitch below the last, or lower where two faces' ink would meet (spacing by ink, spec 4)
    const asc = metrics[0].ascent, ys = [asc];
    for (let i = 1; i < lines.length; i++) ys.push(ys[i - 1] + Math.max(o.lh * px, metrics[i - 1].descent + metrics[i].ascent + px * 0.04));
    const height = ys[ys.length - 1] + metrics[metrics.length - 1].descent;
    if (height > o.maxH) continue;
    return { size: px, lines, fonts: lines.map((_, i) => f(i)), tracking: tr, metrics, asc, ys, height, width: Math.max(...metrics.map(inkW)) };
  }
  return null;
}
