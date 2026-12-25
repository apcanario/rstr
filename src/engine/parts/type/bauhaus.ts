/**
 * Bauhaus type (spec 8.13, R33). Nothing is centred: every line is flush left on its room's edge; only Neue's labels and
 * caption in `axis` are flush right against the axis. Dessau sets every item in lower case (Advanced `type.case`), the
 * title in the display face at its heaviest, tight, the rest in the text face at regular weight; Neue sets two sizes and
 * two weights only: the title, and the text size for every other item, bold (the display face) and regular. One item that
 * is not the title may be set a quarter turn, reading upward, in the strip the layout gives it; in `column` the title is.
 * Everything sits on the ground in ink: the layout keeps text off bars, forms and graphics.
 */
import { drawsNew } from '../../draws';
import { firstInk } from '../../colour';
import { mix, rng } from '../../rng';
import type { Rect, Xf } from '../../geom';
import { mkRect, mkText } from '../../items';
import type { FontRef, Item, TextItem } from '../../scene';
import { fit, cutsWord, inkW, type Fit } from '../../text';
import type { Dialect, Slot } from '../../spec';
import { upper } from '../shared/text';
import { BH_TRACK, trackControl, trackOf } from '../shared/track';
import { lv, soloPlan } from '../shared/layers';
import { capControl, paramChoice, withDrawn } from '../../controls';
import type { LevelSets, PartCtx, Plan, SizeClass, TypePart } from '../types';
import type { BhPlan } from '../shared/bauhaus';

export const BH_MIN = { title: 40, subtitle: 22, info: 22, caption: 22 };
/** The title's start size per class, a share of the width (spec 8.13: Dessau normal and oversize, Neue small and normal). */
const TITLE: Record<Dialect | 'x', Partial<Record<SizeClass, { k: number; lines: number }>>> = {
  dessau: { normal: { k: 0.11, lines: 4 }, oversize: { k: 0.16, lines: 5 } },
  neue: { small: { k: 0.06, lines: 3 }, normal: { k: 0.085, lines: 3 } },
  x: {},
} as never;
export const CASE_SALT_BH = 0xbca5;

/**
 * The case (spec 8.13, 10.3 `type.case`): Dessau sets every item in lower case unless Advanced says otherwise; Neue sets
 * its title as typed, or upper case on about one roll in four (a salted type stream), and every other item as typed.
 */
export function bhCase(spec: { seeds: { type: number }; params: Record<string, unknown> }, d: Dialect | undefined): string {
  const k = spec.params['type.case'];
  if (k === 'typed' || k === 'upper' || k === 'lower') return k;
  if (d === 'neue') return rng(mix(spec.seeds.type, CASE_SALT_BH))() < 0.25 ? 'upper' : 'typed';
  return 'lower';
}
const caseOf = (v: string, k: string) => (k === 'upper' ? upper(v) : k === 'lower' ? v.toLocaleLowerCase() : v);

/** Text layers beyond the slots (spec 8.6): flush left on ground plates, at the text size. */
const L = (font: Parameters<typeof lv>[0], size: number, lines: number, track = 0, from: 'top' | 'bottom' = 'top') => lv(font, false, size, 22, 1.2, lines, track, from, 'left', 'ground', false);
export const BH_LEVELS: LevelSets = {
  headline: { ...lv('display', false, 0.08, 40, 0.95, 3, -0.015, 'top', 'left', 'ground', false), lower: true },
  subhead: { ...L('text', 0.04, 2), lower: true },
  body: { ...L('text', 0.026, 5), lower: true },
  label: { ...L('labels', 0.026, 1), lower: true },
  caption: { ...L('text', 0.026, 2, 0.08, 'bottom'), lower: true },
  data: { ...L('text', 0.026, 1, 0, 'bottom'), lower: true },
};
export const NEUE_LEVELS: LevelSets = {
  headline: lv('display', false, 0.06, 40, 1.05, 3, 0, 'top', 'left', 'ground', false),
  subhead: L('display', 0.026, 2),
  body: L('text', 0.026, 5),
  label: L('labels', 0.026, 1),
  caption: L('text', 0.026, 2, 0.08, 'bottom'),
  data: L('text', 0.026, 1, 0, 'bottom'),
};

/** A run of lines set flush left (or flush right at `right`) from a fit, its first baseline at y. */
function runsOf(f: Fit, x: number, y: number, lh: number, right?: number) {
  return f.lines.map((s, i) => ({ s, x: right !== undefined ? right - f.metrics[i].right : x + f.metrics[i].left, y: y + i * f.size * lh }));
}
const UP: number = -Math.PI / 2;
/** The frame of a strip read upward: local x runs up the strip from its foot, local y across it to the right. */
const upFrame = (B: Rect): Xf => ({ x: B.x, y: B.y + B.h, rot: UP });

interface Set { items: Item[]; }
interface Faces { title: FontRef; bold: FontRef; text: FontRef; label: FontRef; }

/** The setter (spec 8.13): the title, the turned item, the other layers in their room; null where they cannot fit. */
function setBauhaus(c: PartCtx, plan0: Plan): Item[] | null {
  const plan = plan0.bh ? plan0 : withPlain(c, plan0), bh = plan.bh!;
  const { m, T, P, W, spec } = c, d = plan.dialect ?? 'dessau', neue = d === 'neue', force = c.fallback;
  const k = bhCase(spec, d);
  const tc = (v: string) => caseOf(v, k), rc = (v: string) => (neue ? v : caseOf(v, k));
  const F: Faces = { title: T.display, bold: T.display, text: T.text, label: T.labels ?? T.text };
  const ink = P.ink, labInk = neue ? ink : firstInk([P.accent, P.ink], [P.ground], 4.5);
  const out: Item[] = [];
  const tx = c.tx;
  // ---- the title
  let titleBottom: number | null = null;
  if (tx.title.on && tx.title.v.trim() && plan.boxes.title) {
    const B = plan.boxes.title, cls = TITLE[d]?.[plan.size] ?? TITLE[d]?.normal ?? { k: 0.09, lines: 3 };
    const track = neue ? 0 : trackOf(c.spec, BH_TRACK);
    const lh = neue ? 1.05 : 0.95, text = tc(tx.title.v);
    if (bh.titleTurn) {
      const o = { text, font: F.title, maxW: B.h, maxH: B.w, start: W * cls.k * c.cap, min: BH_MIN.title, lh, maxLines: 2, track, whole: drawsNew(c.spec, 'layout'), pair: drawsNew(c.spec, 'layout') && !!plan.solo };
      // a title that will not fit on its lines at the least size takes more lines where the room has them, so the
      // pairing (the type seed) never sends the solver to another candidate (9.3)
      const f = fit(m, o) ?? (plan.solo ? (force ? fit(m, { ...o, force }) : null) : fit(m, { ...o, maxLines: 4, force }));
      if (!f) return null;
      const y0 = bh.titleAlign === 'bottom' ? B.w - f.height + f.asc : f.asc;
      out.push(mkText(m, { slot: 'title', part: 'title', font: F.title, size: f.size, tracking: f.tracking, runs: runsOf(f, 0, y0, lh), xf: upFrame(B), fill: ink, ink: [ink], min: BH_MIN.title }));
    } else {
      // where the subtitle follows the title in its box (Neue `list`), room for it is kept under the title
      const keepSub = bh.flow && bh.turn !== 'subtitle' && tx.subtitle.on && tx.subtitle.v.trim() ? Math.round(bh.text * 3.4) : 0;
      const o = { text, font: F.title, maxW: B.w, maxH: Math.max(BH_MIN.title * 1.2, B.h - keepSub), start: W * cls.k * (bh.titleGrow ?? 1) * c.cap, min: BH_MIN.title, lh, maxLines: cls.lines, track, whole: drawsNew(c.spec, 'layout'), pair: drawsNew(c.spec, 'layout') && !!plan.solo };
      // Neue's second headline is set at the lead's own size, or not here (spec 8.13: two sizes; review R33 E2)
      if (bh.fixed?.title) { o.start = bh.fixed.title; o.min = bh.fixed.title; }
      // (not for a second headline set alike, spec 8.6: it is held to the lead's lines, else flagged)
      let f = fit(m, o) ?? (plan.solo ? (force ? fit(m, { ...o, force }) : null) : fit(m, { ...o, maxLines: cls.lines + 6, force }));
      // a Japanese word that its lines cut: more lines, where none is cut on them (item 043)
      if (f && o.whole && !plan.solo && cutsWord(f.lines)) { const g = fit(m, { ...o, maxLines: cls.lines + 6 }); if (g && !cutsWord(g.lines)) f = g; }
      if (!f) return null;
      const y0 = bh.titleAlign === 'bottom' ? B.y + B.h - f.height + f.asc : B.y + f.asc;
      const it = mkText(m, { slot: 'title', part: 'title', font: F.title, size: f.size, tracking: f.tracking, runs: runsOf(f, B.x, y0, lh), fill: ink, ink: [ink], min: BH_MIN.title });
      out.push(it);
      titleBottom = y0 - f.asc + f.height;
    }
  }
  // ---- everything else, at one scale of the text size, down to the least
  const S0 = bh.text;
  const scales: number[] = [];
  if (bh.fixed) scales.push(1);
  else {
    for (let s = 1; S0 * s >= BH_MIN.info - 1e-9; s -= 0.06) scales.push(s);
    scales.push(BH_MIN.info / S0);
  }
  for (const [i, s] of scales.entries()) {
    const last = i === scales.length - 1;
    const r = setRest(c, plan, bh, F, { ink, labInk, rc, neue, S: Math.max(BH_MIN.info, Math.round(S0 * s)), force: force && last, titleBottom });
    if (r) return [...out, ...r.items];
  }
  return null;
}

interface RestOpts { ink: string; labInk: string; rc: (v: string) => string; neue: boolean; S: number; force: boolean; titleBottom: number | null; }

/** One block of the rest: its items with tops at 0 (level), and its depth. */
interface Block { h: number; items: (dy: number) => Item[]; }

function setRest(c: PartCtx, plan: Plan, bh: BhPlan, F: Faces, o: RestOpts): Set | null {
  const { m, tx } = c, { S, ink, rc, neue, force } = o;
  const R = bh.rest, items: Item[] = [];
  const gap = Math.round(S * 0.9);
  const line = (slot: Slot, part: string, font: FontRef, size: number, v: string, maxW: number, lines: number, track = 0, lh = 1.18): Fit | null =>
    fit(m, { text: v, font, maxW, maxH: Infinity, start: size, min: size, lh, maxLines: lines, track, step: 1, force, pair: slot === 'subtitle' && !!plan.solo && drawsNew(c.spec, 'layout') });
  // the turned item, in its strip, reading upward
  if (bh.turn && bh.turnBox && !bh.axis) {
    const B = bh.turnBox, slot = bh.turn, v = rc(slot === 'subtitle' ? tx.subtitle.v : tx.caption.v);
    const font = slot === 'subtitle' && neue ? F.bold : F.text, track = slot === 'caption' ? 0.08 : 0;
    const f = fit(m, { text: v, font, maxW: B.h, maxH: B.w, start: S, min: S, lh: 1.2, maxLines: 2, track, step: 1, force });
    if (!f) return null;
    items.push(mkText(m, { slot, part: 'turned', font, size: f.size, tracking: f.tracking, runs: runsOf(f, 0, f.asc, 1.2), xf: upFrame(B), fill: ink, ink: [ink], min: BH_MIN[slot] }));
  }
  const on = (s: Slot) => s !== bh.turn && (s === 'info' ? tx.info.on && tx.info.v.some((p) => p.k.trim() || p.v.trim()) : tx[s].on && !!tx[s].v.trim());
  const pairs = tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim());
  const blocks = (x: number, w: number, slots: Slot[]): Block[] | null => {
    const out: Block[] = [];
    for (const s of slots) {
      if (!on(s)) continue;
      if (s === 'subtitle') {
        const size = neue ? S : Math.round(S * bh.subK), font = neue ? F.bold : F.text;
        const f = line('subtitle', 'sub', font, size, rc(tx.subtitle.v), w, 3, 0, 1.15);
        if (!f) return null;
        out.push({ h: f.height, items: (dy) => [mkText(m, { slot: 'subtitle', part: 'sub', font, size: f.size, tracking: f.tracking, runs: runsOf(f, x, dy + f.asc, 1.15), fill: ink, ink: [ink], min: BH_MIN.subtitle })] });
      } else if (s === 'caption') {
        const f = line('caption', 'cap', F.text, S, rc(tx.caption.v), w, 2, 0.08, 1.25);
        if (!f) return null;
        out.push({ h: f.height, items: (dy) => [mkText(m, { slot: 'caption', part: 'cap', font: F.text, size: f.size, tracking: f.tracking, runs: runsOf(f, x, dy + f.asc, 1.25), fill: ink, ink: [ink], min: BH_MIN.caption })] });
      } else {
        // data: Dessau a column, each label over its value; Neue a row, the label then the value on one tab
        const its: ((dy: number) => Item)[] = [];
        let y = 0;
        if (neue) {
          const labs = pairs.map((p) => p.k.trim()), lw = Math.max(0, ...labs.map((l) => (l ? inkW(m(l, F.label, S, 0)) : 0)));
          const tab = lw ? lw + S : 0;
          // the values on one tab where every one fits beside its label; else each value under its label, flush left
          const beside = pairs.every((p) => !p.v.trim() || !!line('info', 'v', F.text, S, p.v.trim(), w - tab, 1));
          for (const [i, p] of pairs.entries()) {
            const vx = beside ? tab : 0;
            const fv = p.v.trim() ? line('info', 'v', F.text, S, p.v.trim(), w - vx, 1) : null, fl = labs[i] ? line('info', 'l', F.label, S, labs[i], beside ? Math.max(1, tab - S * 0.5) : w, 1) : null;
            if ((p.v.trim() && !fv) || (labs[i] && !fl)) return null;
            if (beside) {
              const asc = Math.max(fv?.asc ?? 0, fl?.asc ?? 0), base = y + asc;
              if (fl) its.push((dy) => mkText(m, { slot: 'info', part: 'label' + i, font: F.label, size: fl.size, tracking: fl.tracking, runs: runsOf(fl, x, dy + base, 1), fill: o.labInk, ink: [o.labInk], min: BH_MIN.info }));
              if (fv) its.push((dy) => mkText(m, { slot: 'info', part: 'value' + i, font: F.text, size: fv.size, tracking: fv.tracking, runs: runsOf(fv, x + vx, dy + base, 1), fill: ink, ink: [ink], min: BH_MIN.info }));
              y = base + Math.max(fv?.desc ?? 0, fl?.desc ?? 0);
            } else {
              if (fl) { const yy = y + fl.asc; its.push((dy) => mkText(m, { slot: 'info', part: 'label' + i, font: F.label, size: fl.size, tracking: fl.tracking, runs: runsOf(fl, x, dy + yy, 1), fill: o.labInk, ink: [o.labInk], min: BH_MIN.info })); y = yy + fl.desc + S * 0.3; }
              if (fv) { const yy = y + fv.asc; its.push((dy) => mkText(m, { slot: 'info', part: 'value' + i, font: F.text, size: fv.size, tracking: fv.tracking, runs: runsOf(fv, x, dy + yy, 1), fill: ink, ink: [ink], min: BH_MIN.info })); y = yy + fv.desc; }
            }
            if (i < pairs.length - 1) y += S * 0.45;
          }
        } else {
          for (const [i, p] of pairs.entries()) {
            const k = rc(p.k.trim()), v = rc(p.v.trim());
            const fl = k ? line('info', 'l', F.label, Math.max(BH_MIN.info, Math.round(S * 0.85)), k, w, 1) : null, fv = v ? line('info', 'v', F.text, S, v, w, 1) : null;
            if ((k && !fl) || (v && !fv)) return null;
            if (fl) { const yy = y + fl.asc; its.push((dy) => mkText(m, { slot: 'info', part: 'label' + i, font: F.label, size: fl.size, tracking: fl.tracking, runs: runsOf(fl, x, dy + yy, 1), fill: o.labInk, ink: [o.labInk], min: BH_MIN.info })); y = yy + fl.desc + S * 0.3; }
            if (fv) { const yy = y + fv.asc; its.push((dy) => mkText(m, { slot: 'info', part: 'value' + i, font: F.text, size: fv.size, tracking: fv.tracking, runs: runsOf(fv, x, dy + yy, 1), fill: ink, ink: [ink], min: BH_MIN.info })); y = yy + fv.desc; }
            if (i < pairs.length - 1) y += S * 0.6;
          }
        }
        if (its.length) out.push({ h: y, items: (dy) => its.map((f) => f(dy)) });
      }
    }
    return out;
  };
  const stack = (bs: Block[], x: Rect, from: 'top' | 'bottom', y0?: number) => {
    const total = bs.reduce((a, b) => a + b.h, 0) + Math.max(0, bs.length - 1) * gap;
    if (total > x.h + 1 && !force) return null;
    let y = y0 ?? (from === 'top' ? x.y : x.y + x.h - total);
    const its: Item[] = [];
    for (const b of bs) { its.push(...b.items(y)); y += b.h + gap; }
    return { its, bottom: y - gap };
  };
  // ---- Neue `axis`: the subtitle under the title, the info rows across the axis, the caption flush right against it
  if (bh.axis) {
    const A = bh.axis, rx = R.x, rw = R.w, lx = plan.margin, rgt = A.x - plan.gutter, lw = rgt - lx;
    let y = o.titleBottom !== null ? o.titleBottom + gap : R.y;
    const sub = blocks(rx, rw, ['subtitle']);
    if (!sub) return null;
    for (const b of sub) { items.push(...b.items(y)); y += b.h + gap; }
    if (on('info')) {
      y = Math.max(y, A.leftTop);
      for (const [i, p] of pairs.entries()) {
        const fv = p.v.trim() ? line('info', 'v', F.text, S, p.v.trim(), rw, 1) : null, fl = p.k.trim() ? line('info', 'l', F.label, S, p.k.trim(), lw, 1) : null;
        if ((p.v.trim() && !fv) || (p.k.trim() && !fl)) return null;
        const base = y + Math.max(fv?.asc ?? 0, fl?.asc ?? 0);
        if (fl) items.push(mkText(m, { slot: 'info', part: 'label' + i, font: F.label, size: fl.size, tracking: fl.tracking, runs: runsOf(fl, 0, base, 1, rgt), fill: ink, ink: [ink], min: BH_MIN.info }));
        if (fv) items.push(mkText(m, { slot: 'info', part: 'value' + i, font: F.text, size: fv.size, tracking: fv.tracking, runs: runsOf(fv, rx, base, 1), fill: ink, ink: [ink], min: BH_MIN.info }));
        y = base + Math.max(fv?.desc ?? 0, fl?.desc ?? 0) + S * 0.45;
      }
    }
    const bot = R.y + R.h;
    if (y > bot + 1 && !force) return null;
    // the turned item runs up the axis from the foot, its last line against the axis; a caption the rows leave no room
    // for up the axis is set level
    let turned = false;
    if (bh.turn && bh.turnBox) {
      const B = bh.turnBox, slot = bh.turn, font = slot === 'subtitle' ? F.bold : F.text;
      const f = fit(m, { text: slot === 'subtitle' ? tx.subtitle.v : tx.caption.v, font, maxW: B.h, maxH: B.w, start: S, min: S, lh: 1.2, maxLines: 2, track: slot === 'caption' ? 0.08 : 0, step: 1, force: false });
      if (f && bot - f.width >= Math.max(y + gap * 0.5, A.leftTop)) {
        turned = true;
        items.push(mkText(m, { slot, part: 'turned', font, size: f.size, tracking: f.tracking, runs: runsOf(f, 0, B.w - f.height + f.asc, 1.2), xf: upFrame(B), fill: ink, ink: [ink], min: BH_MIN[slot] }));
      } else if (slot !== 'caption') return null;
    }
    if (!turned && tx.caption.on && tx.caption.v.trim()) {
      const f = line('caption', 'cap', F.text, S, tx.caption.v, lw, 3, 0.08, 1.25);
      if (!f) return null;
      const top = bot - f.height;
      // the caption keeps clear of the rows on its side and of the accent at the left side's head
      if ((top < y + gap * 0.5 || top < A.leftTop) && !force) return null;
      items.push(mkText(m, { slot: 'caption', part: 'cap', font: F.text, size: f.size, tracking: f.tracking, runs: runsOf(f, 0, top + f.asc, 1.25, rgt), fill: ink, ink: [ink], min: BH_MIN.caption }));
    }
    return { items };
  }
  // ---- Neue `list`: the data rows under the heavy rule, hairlines between them, every value on one tab
  if (bh.list) {
    const Lr = bh.list.r, tab = bh.list.tab, n = pairs.length, pitch = Lr.h / Math.max(1, n), hair = Math.max(2, Math.round(c.W * 0.002));
    if (on('info')) for (const [i, p] of pairs.entries()) {
      const fv = p.v.trim() ? line('info', 'v', F.text, S, p.v.trim(), Lr.x + Lr.w - tab, 1) : null, fl = p.k.trim() ? line('info', 'l', F.label, S, p.k.trim(), tab - Lr.x - S, 1) : null;
      if ((p.v.trim() && !fv) || (p.k.trim() && !fl)) return null;
      const asc = Math.max(fv?.asc ?? 0, fl?.asc ?? 0), base = Lr.y + i * pitch + (pitch - asc) / 2 + asc * 0.85;
      if (fl) items.push(mkText(m, { slot: 'info', part: 'label' + i, font: F.label, size: fl.size, tracking: fl.tracking, runs: runsOf(fl, Lr.x, base, 1), fill: ink, ink: [ink], min: BH_MIN.info }));
      if (fv) items.push(mkText(m, { slot: 'info', part: 'value' + i, font: F.text, size: fv.size, tracking: fv.tracking, runs: runsOf(fv, tab, base, 1), fill: ink, ink: [ink], min: BH_MIN.info }));
      if (i < n - 1) items.unshift(mkRect({ x: Lr.x, y: Math.round(Lr.y + (i + 1) * pitch - hair / 2), w: Lr.w, h: hair }, ink, { part: 'rule' }));
    }
    if (bh.flow && on('subtitle') && plan.boxes.title) {
      const TB = plan.boxes.title, y = o.titleBottom !== null ? o.titleBottom + gap * 0.6 : TB.y;
      const b = blocks(TB.x, TB.w, ['subtitle']);
      if (!b) return null;
      const h = b.reduce((a, x) => a + x.h, 0);
      if (y + h > TB.y + TB.h + 1 && !force) return null;
      for (const x of b) items.push(...x.items(y));
    }
    const rest = blocks(R.x, R.w, bh.flow ? ['caption'] : ['subtitle', 'caption']);
    if (!rest) return null;
    const st = stack(rest, R, bh.restFrom);
    if (!st) return null;
    items.push(...st.its);
    return { items };
  }
  const bs = blocks(R.x, R.w, ['subtitle', 'info', 'caption']);
  if (!bs) return null;
  const st = stack(bs, R, bh.restFrom);
  if (!st) return null;
  items.push(...st.its);
  return { items };
}

/**
 * A plan another style's layout made (Mix, spec 8.8): the title hangs at the head of its box, every other layer stacks
 * at the foot of the text area, flush left, at Dessau's text size.
 */
function withPlain(c: PartCtx, plan: Plan): Plan {
  const T = plan.boxes.text, title = plan.boxes.title ?? { ...T, h: T.h * 0.45 }, G = plan.gutter;
  const rest = { x: T.x, y: Math.max(T.y, title.y + title.h + G), w: T.w, h: Math.max(0, T.y + T.h - Math.max(T.y, title.y + title.h + G)) };
  return { ...plan, boxes: { ...plan.boxes, title }, bh: { text: Math.round(c.W * 0.026), subK: 1.6, bars: [], forms: [], rest, restFrom: 'bottom', titleAlign: 'top', turn: null, accent: 'none', quiet: false } };
}

/** The setter alone, for one more layer of a slot's level in a room (spec 8.6): flush left, no turn, no axis or list. */
function setSolo(c: PartCtx, plan0: Plan): Item[] | null {
  const plan = plan0.bh ? plan0 : withPlain(c, plan0), bh = plan.bh!, room = plan.boxes.text;
  const solo: BhPlan = { ...bh, rest: room, restFrom: 'top', titleAlign: 'top', titleTurn: false, titleGrow: undefined, turn: null, turnBox: undefined, axis: undefined, list: undefined, flow: false };
  return setBauhaus(c, { ...plan, boxes: { ...plan.boxes, title: room }, bh: solo });
}

export const bauhausType: TypePart = {
  id: 'bauhaus', min: BH_MIN,
  levels: BH_LEVELS,
  levelsOf: { dessau: BH_LEVELS, neue: NEUE_LEVELS },
  rolesOf: { dessau: ['labels'], neue: ['labels'] },
  solo: (plan, slot, room) => soloPlan(plan, slot, room, { boxes: { text: room, title: room } }),
  // Neue (spec 8.13): two sizes and two weights over every layer, so the layers beyond the slots take the sizes the slots
  // were set at (review R33 E2)
  layerPlan: (plan, text) => {
    if (plan.dialect !== 'neue' || !plan.bh) return plan;
    const ts = text.filter((i): i is TextItem => i.kind === 'text'), px = ts.find((t) => t.slot !== 'title')?.size ?? plan.bh.text;
    return { ...plan, layerPx: px, bh: { ...plan.bh, text: px, fixed: { text: px, title: ts.find((t) => t.slot === 'title')?.size ?? null } } };
  },
  controls: (q) => {
    const d = q.scene.frame && ['axis', 'rule', 'list', 'typophoto'].includes(q.scene.frame) ? 'neue' : 'dessau';
    const k = withDrawn(paramChoice('type.case', 'Case', ['typed', 'upper', 'lower'], (v) => (v === 'upper' ? 'Upper' : v === 'lower' ? 'Lower' : 'As typed')), bhCase(q.spec, d));
    return [k, capControl(), ...(d === 'dessau' ? [trackControl(BH_TRACK)] : [])];
  },
  set(c, plan) {
    return plan.solo ? setSolo(c, plan) : setBauhaus(c, plan);
  },
};

