/**
 * Brutalist type in the dialects of R27 (spec 8.3).
 *
 * Raw: the title in the pairing's `plain` face (its bold where it has one), as typed unless Advanced `type.case` says,
 * flush left, set solid (leading 0.82 to 0.95), one size for every line (not stretched, the lines ragged); an underline
 * of 0.06 em under its last line about one roll in three. Every other text at text size, which is at most a quarter of
 * the title's: the subtitle and the table's values in the plain face, the caption and the labels in the mono. The table
 * has every cell bordered and tight (0.4 em inside). The accent on one thing at most here (the underline or a cell): the
 * graphics part holds the other.
 *
 * Neo: every block a card (a flat fill, the ink outline, the hard shadow): the title upper case in the display face, set
 * to its card's width on one to three lines; the subtitle on its own card; the info in a window (a title bar with three
 * squares) or a table card; the caption in a pill (the one rounded form) or a tag. On the billboard the title is huge on
 * the accent field, outlined, with an echo of itself in ink as its shadow.
 */
import { drawsNew } from '../../draws';
import { contrast, firstInk, needRatio } from '../../colour';
import type { Rect } from '../../geom';
import { mkRect, mkText } from '../../items';
import type { Item, TextItem } from '../../scene';
import { allJp, bare, clashLead, clashWords, hasJp, joinWords } from '../../japanese';
import { fitVertical } from '../../vertical';
import { holdVertical, wholeColumns } from '../shared/vertical';
import { fit, fitLine, inkW, wrapWhole } from '../../text';
import { mix, rng } from '../../rng';
import type { Spec } from '../../spec';
import type { LevelSets, PartCtx, Plan } from '../types';
import { lv } from '../shared/layers';
import { upper } from '../shared/text';
import { cardIn, neoLines, neoMetrics, rawMetrics } from '../shared/brutal-dialects';

const MIN = { title: 40, subtitle: 16, info: 16, caption: 16 };
/** Raw's least title size at width W (spec 8.3: sizes clash; every other text at most a quarter of it, so at least 4 x 26 px). */
export const RAW_TITLE_MIN = (W: number) => Math.round(W * 0.1);
/** The title's case (spec 10.3 `type.case`: as typed, upper, lower; Raw's own is as typed). */
export const rawCase = (v: string, k: unknown) => (k === 'upper' ? upper(v) : k === 'lower' ? v.toLocaleLowerCase() : v);

/** Text layers beyond the slots (spec 8.6) in Raw: as typed, at text size, the plain face or the mono, on ground plates. */
export const RAW_LEVELS: LevelSets = {
  headline: lv('plain', false, 0.1, 40, 0.9, 3, 0),
  subhead: lv('plain', false, 0.024, 16, 1.25, 3, 0),
  body: lv('plain', false, 0.022, 16, 1.25, 5, 0),
  label: lv('mono', false, 0.02, 16, 1, 1, 0),
  caption: lv('mono', false, 0.02, 16, 1, 1, 0, 'bottom'),
  data: lv('plain', false, 0.024, 16, 1.2, 1, 0, 'bottom'),
};
/** Neo: the mono, labels upper case, on ground plates. */
export const NEO_LEVELS: LevelSets = {
  headline: lv('display', true, 0.08, 40, 0.92, 3, 0),
  subhead: lv('text', false, 0.032, 16, 1.2, 3, 0),
  body: lv('text', false, 0.024, 16, 1.3, 5, 0),
  label: lv('mono', true, 0.02, 16, 1, 1, 0.08),
  caption: lv('mono', true, 0.02, 16, 1, 1, 0.08, 'bottom'),
  data: lv('text', false, 0.028, 16, 1.2, 1, 0, 'bottom'),
};

const RAW_SALT = 0x52415721;
/** Raw's type stream (a salted stream of the type seed): the underline (about one in three), the leading, where the accent goes. */
export function rawTypeOf(spec: Pick<Spec, 'seeds' | 'params'>): { under: boolean; lead: number; accent: 'line' | 'cell' | null } {
  const r = rng(mix(spec.seeds.type, RAW_SALT)), u = r(), u2 = r(), u3 = r();
  const set = spec.params['type.underline'];
  const under = set === 'on' ? true : set === 'off' ? false : u < 1 / 3;
  return { under, lead: 0.82 + 0.13 * u2, accent: under ? (u3 < 0.5 ? 'line' : null) : u3 < 0.4 ? 'cell' : null };
}

const wantsOf = (tx: PartCtx['tx']) => {
  const pairs = tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim());
  return { pairs, caption: tx.caption.on && !!tx.caption.v.trim(), info: tx.info.on && pairs.length > 0, subtitle: tx.subtitle.on && !!tx.subtitle.v.trim(), title: tx.title.on && !!tx.title.v.trim() };
};
const inkOn = (P: PartCtx['P'], bg: string, px: number) => firstInk([P.ink, P.ground], [bg], needRatio(px));

// ---------------------------------------------------------------------------------------------------------------
// Raw

export function rawSet(c: PartCtx, plan: Plan): Item[] | null {
  const { W, m, P, T, spec } = c, force = c.fallback, B = plan.boxes, w = wantsOf(c.tx);
  if (!force && (['caption', 'info', 'subtitle', 'title'] as const).some((s) => w[s] && !B[s])) return null;
  const bw = plan.border ?? 3, { ts, pad, rw, capH } = rawMetrics(W, bw);
  const titleF = T.plainBold ?? T.plain ?? T.text, plainF = T.plain ?? T.text, mono = T.mono;
  const LF = rawTypeOf(spec);
  const rects: Item[] = [], texts: TextItem[] = [];
  let accentLeft = LF.accent;
  for (const r of plan.rules ?? []) rects.push(mkRect(r, P.ink, { part: 'rule' }));
  for (const r of plan.frames ?? []) for (const b of [{ x: r.x - bw / 2, y: r.y - bw / 2, w: r.w + bw, h: bw }, { x: r.x - bw / 2, y: r.y + r.h - bw / 2, w: r.w + bw, h: bw }, { x: r.x - bw / 2, y: r.y, w: bw, h: r.h }, { x: r.x + r.w - bw / 2, y: r.y, w: bw, h: r.h }]) rects.push(mkRect(b, P.ink));
  const caseK = spec.params['type.case'];
  const clash = plan.frame === 'clash' && !plan.solo;
  // the title's size, then the text size: at most a quarter of it
  let tpx = 0, tsz = ts;
  const at = (s: string, f: TextItem['font'], px: number, x: number, base: number, slot: TextItem['slot'], part: string, bg: string, min: number) => {
    const mt = m(s, f, px), ink = inkOn(P, bg, px);
    // the title's lines are set solid (spec 8.3): they may touch, as one group; in `clash` the huge word is a group of
    // its own, so the rest of the title, butted under it, is held to rule 2 against it (review R27 S1). A layer beyond
    // the slots takes its own group (shared/layers.ts), so a second headline is held to rule 2 against the lead
    texts.push(mkText(m, { slot, part, font: f, size: px, runs: [{ s, x: x + mt.left, y: base }], fill: ink, ink: [ink], min, ...(slot === 'title' ? { group: clash && part === 'line0' ? 'raw-word' : 'raw-title' } : {}) }));
    return mt;
  };
  /** The table: every cell bordered, tight; the label in the mono, the value in the plain face; the accent on one cell at most. */
  const table = (box: Rect, y0: number): number | null => {
    const lw = Math.round(box.w * 0.36), d = bw / 2 + pad;
    const rowH = Math.round(tsz * 1.25 + 2 * pad + bw);
    for (const [i, p] of w.pairs.entries()) {
      const y = y0 + i * rowH;
      const cells = [{ x: box.x, y, w: lw, h: rowH }, { x: box.x + lw, y, w: box.w - lw, h: rowH }];
      for (const [j, cell] of cells.entries()) {
        const acc = accentLeft === 'cell' && i === 0 && j === 0 && P.accent !== P.ground && P.accent !== P.ink;
        const fill = acc ? P.accent : P.ground;
        if (acc) accentLeft = null;
        rects.push(mkRect(cell, fill, { stroke: { colour: P.ink, width: bw }, part: 'cell' }));
        const s = j === 0 ? p.k.trim() : p.v.trim();
        if (!s) continue;
        const f = fitLine(m, s, j === 0 ? mono : plainF, tsz, MIN.info, cell.w - 2 * d, 0, force);
        if (!f) { if (!force) return null; continue; }
        const mt = f.metrics[0];
        const base = y + rowH / 2 + (mt.ascent - mt.descent) / 2;
        const ink = inkOn(P, fill, f.size);
        texts.push(mkText(m, { slot: 'info', part: (j ? 'value' : 'label') + i, font: j ? plainF : mono, size: f.size, runs: [{ s: f.lines[0], x: cell.x + d + mt.left, y: base }], fill: ink, ink: [ink], min: MIN.info }));
      }
    }
    return w.pairs.length * rowH;
  };
  const title = rawCase(c.tx.title.v.trim(), caseK);
  if (clash) {
    // clash sets its longest word alone across (spec 8.3): it has no vertical setting (spec 8.11)
    if (plan.vertical) plan.inert = [...(plan.inert ?? []), 'layout.vertical'];
    // the longest word alone at the largest size the width takes; the rest of the title and every other layer at text
    // size, butted under it (2 px apart: no gap, no overlap)
    const R = B.title ?? B.subtitle ?? B.info ?? B.caption ?? B.text, room = plan.titleRoom ?? R, butt = 2;
    const words = clashWords(title, drawsNew(c.spec, 'layout')), longest0 = clashLead(words, title, drawsNew(c.spec, 'layout')), longest = bare(longest0);
    const rest = joinWords(words.filter((x, i) => i !== words.indexOf(longest0)));
    const n0 = rects.length, t0 = texts.length;
    let y = R.y;
    if (w.title) {
      const mt = m(longest, titleF, 200), k = Math.min(room.w / Math.max(1, inkW(mt)), room.h / Math.max(1, mt.ascent + mt.descent));
      tpx = Math.floor(200 * k * c.cap);
      if (tpx < RAW_TITLE_MIN(W) && !force) return null;
      tpx = Math.max(MIN.title, tpx);
      const mb = m(longest, titleF, tpx);
      at(longest, titleF, tpx, R.x, y + mb.ascent, 'title', 'line0', P.ground, MIN.title);
      y += mb.ascent + mb.descent + butt;
      tsz = Math.min(ts, Math.floor(tpx / 4));
      if (tsz < MIN.subtitle && !force) return null;
      tsz = Math.max(MIN.subtitle, tsz);
      if (rest) {
        const f = fit(m, { text: rest, font: titleF, maxW: R.w, maxH: R.h, start: tsz, min: MIN.subtitle, lh: 1.15, maxLines: 4, force, whole: drawsNew(c.spec, 'layout') });
        if (!f) { if (!force) return null; }
        else { f.lines.forEach((l, i) => at(l, titleF, f.size, R.x, y + f.asc + i * 1.15 * f.size, 'title', 'line' + (i + 1), P.ground, MIN.subtitle)); y += f.height + butt; }
      }
    }
    if (w.subtitle) {
      const f = fit(m, { text: c.tx.subtitle.v.trim(), font: plainF, maxW: R.w, maxH: R.h, start: tsz, min: MIN.subtitle, lh: 1.25, maxLines: 3, force, pair: drawsNew(c.spec, 'layout') && !!plan.solo });
      if (!f) { if (!force) return null; }
      else { f.lines.forEach((l, i) => at(l, plainF, f.size, R.x, y + f.asc + i * 1.25 * f.size, 'subtitle', 'line' + i, P.ground, MIN.subtitle)); y += f.height + butt + bw / 2; }
    }
    if (w.info) { const h = table({ x: R.x, y, w: Math.min(R.w, Math.round(R.w * 0.8)), h: 0 }, y); if (h === null) return null; y += h + bw / 2 + butt; }
    if (w.caption) {
      // the caption a line of mono under a full-width rule (spec 8.3; review R27 M1)
      const f = fitLine(m, c.tx.caption.v.trim(), mono, tsz, MIN.caption, R.w, 0, force);
      if (!f) { if (!force) return null; }
      else {
        rects.push(mkRect({ x: R.x, y, w: R.w, h: rw }, P.ink, { part: 'rule' })); y += rw + butt;
        at(f.lines[0], mono, f.size, R.x, y + f.asc, 'caption', 'line0', P.ground, MIN.caption); y += f.height;
      }
    }
    if (y - R.y > R.h + 0.5 && !force) return null;
    // at the foot of the page, the block sits on the region's bottom
    if (plan.titleSide === 'bottom') {
      const d = R.y + R.h - y;
      const shift = (it: Item): Item => (it.kind === 'text' ? mkText(m, { ...it, runs: it.runs.map((r) => ({ ...r, y: r.y + d })) }) : mkRect({ ...(it as { r: Rect }).r, y: (it as { r: Rect }).r.y + d }, (it as { fill: string }).fill, { stroke: (it as { stroke?: { colour: string; width: number } }).stroke, part: (it as { part?: 'cell' }).part }));
      for (let i = n0; i < rects.length; i++) rects[i] = shift(rects[i]);
      for (let i = t0; i < texts.length; i++) texts[i] = shift(texts[i]) as TextItem;
    }
    return [...rects, ...texts];
  }
  if (w.title && B.title) {
    const box = B.title, start = Math.min(box.h, W * (plan.size === 'oversize' ? 0.42 : 0.3)) * c.cap;
    const solo = !!plan.solo, min = force || solo ? MIN.title : RAW_TITLE_MIN(W);
    // the underline takes the room under the last line where the box has it (one less draw on the title's size otherwise)
    const room = LF.under ? Math.ceil(start * 0.16) : 0;
    // an all-Japanese title set vertically (spec 8.11): columns against the box's right edge, from its head
    const v = plan.vertical && allJp(title) ? fitVertical(m, { text: title, font: titleF, maxW: box.w, maxH: box.h, start, min, maxCols: 8, short: true, whole: wholeColumns(c.spec) }) : null;
    if (plan.vertical && allJp(title) && !v && holdVertical(c)) return null;
    if (v) {
      tpx = v.size;
      const ink = inkOn(P, P.ground, v.size), ox = box.x + box.w - v.width;
      texts.push(mkText(m, { slot: 'title', part: 'block', font: titleF, size: v.size, vertical: v.cols, runs: v.runs.map((r) => ({ ...r, x: r.x + ox, y: r.y + box.y })), fill: ink, ink: [ink], min: MIN.title, group: 'raw-title' }));
    }
    const f = v ? null : fit(m, { text: title, font: titleF, maxW: box.w, maxH: box.h - room, start, min, lh: LF.lead, maxLines: 8, force: false, whole: drawsNew(c.spec, 'layout'), pair: drawsNew(c.spec, 'layout') && solo })
      ?? fit(m, { text: title, font: titleF, maxW: box.w, maxH: box.h, start, min, lh: LF.lead, maxLines: 8, force, whole: drawsNew(c.spec, 'layout'), pair: drawsNew(c.spec, 'layout') && solo });
    if (v) { /* set above */ }
    else if (!f) { if (!force) return null; }
    else {
      tpx = f.size;
      f.lines.forEach((l, i) => at(l, titleF, f.size, box.x, box.y + f.asc + i * LF.lead * f.size, 'title', 'line' + i, P.ground, MIN.title));
      if (LF.under && !solo) {
        const last = f.metrics[f.metrics.length - 1], base = box.y + f.asc + (f.lines.length - 1) * LF.lead * f.size;
        const th = Math.max(2, Math.round(0.06 * f.size)), y = base + last.descent + Math.round(0.05 * f.size);
        const acc = accentLeft === 'line' && P.accent !== P.ground && y + th <= box.y + box.h;
        if (acc) accentLeft = null;
        if (y + th <= box.y + box.h) rects.push(mkRect({ x: box.x, y, w: inkW(last), h: th }, acc ? P.accent : P.ink, { part: 'underline' }));
      }
    }
  }
  if (tpx) tsz = Math.min(ts, Math.floor(tpx / 4));
  if (tsz < MIN.subtitle) { if (!force && !plan.solo) return null; tsz = MIN.subtitle; }
  if (w.subtitle && B.subtitle) {
    const b = B.subtitle, f = fit(m, { text: c.tx.subtitle.v.trim(), font: plainF, maxW: b.w, maxH: b.h, start: plan.solo ? ts : tsz, min: MIN.subtitle, lh: 1.25, maxLines: 3, force, pair: drawsNew(c.spec, 'layout') && !!plan.solo });
    if (!f) { if (!force) return null; }
    else f.lines.forEach((l, i) => at(l, plainF, f.size, b.x, b.y + f.asc + i * 1.25 * f.size, 'subtitle', 'line' + i, P.ground, MIN.subtitle));
  }
  if (w.info && B.info) {
    // a box lower than the table at this size (a second table in a small room) sets it smaller
    const need = (s: number) => w.pairs.length * Math.round(s * 1.25 + 2 * pad + bw);
    while (need(tsz) > B.info.h + 0.5 && tsz > MIN.info) tsz--;
    if (need(tsz) > B.info.h + 0.5 && !force) return null;
    if (table(B.info, B.info.y) === null) return null;
  }
  if (w.caption && B.caption) {
    const b = B.caption, f = fitLine(m, c.tx.caption.v.trim(), mono, Math.min(tsz, capH), MIN.caption, b.w, 0, force);
    if (!f) { if (!force) return null; }
    else at(f.lines[0], mono, f.size, b.x, b.y + f.asc, 'caption', 'line0', P.ground, MIN.caption);
  }
  return [...rects, ...texts];
}

// ---------------------------------------------------------------------------------------------------------------
// Neo

export function neoSet(c: PartCtx, plan: Plan): Item[] | null {
  const { W, m, P, T } = c, force = c.fallback, B = plan.boxes, w = wantsOf(c.tx);
  if (!force && (['caption', 'info', 'subtitle', 'title'] as const).some((s) => w[s] && !B[s])) return null;
  const n = plan.neo ?? { o: 8, thin: 4, dx: 14, dy: 14 }, { ms, sts, pad: pad0, rh, bar } = neoMetrics(W);
  // a layer set in a room of its own (spec 8.6) takes a tighter card, so it fits where the page has little left
  const pad = plan.solo ? Math.round(pad0 * 0.5) : pad0;
  const rects: Item[] = [], texts: TextItem[] = [];
  const fillOf = (slot: 'title' | 'subtitle' | 'info' | 'caption') => { const r = plan.roles?.[slot] ?? (slot === 'title' ? 'accent' : 'ground'); return r === 'ground' ? P.ground : P[r] ?? P.accent; };
  // a solo layer (spec 8.6) is given a room: its card is set inside it, outline and shadow included
  const cardOf = (slot: 'title' | 'subtitle' | 'info' | 'caption'): Rect => (plan.solo ? cardIn(B[slot]!, n.o, n.dx, n.dy) : B[slot]!);
  // what the cards stand on: the billboard's accent field, else the page's ground; the outline and the shadow keep 3:1 on
  // the fill and on that field (review bundle 10 S2: an ink close to the accent lost both)
  const field = plan.bill ? P.accent : P.ground;
  const card = (r: Rect, fill: string, o = n.o, part: 'card' | 'pill' = 'card') => {
    const L = neoLines(P, fill, field);
    rects.push(mkRect(r, fill, { stroke: { colour: L.line, width: o }, shadow: { dx: n.dx, dy: n.dy, fill: L.shadow }, plate: true, part, ...(part === 'pill' ? { round: r.h / 2 } : {}) }));
  };
  const inset = (r: Rect, d: number): Rect => ({ x: r.x + d, y: r.y + d, w: r.w - 2 * d, h: r.h - 2 * d });
  const put = (s: string, f: TextItem['font'], px: number, x: number, base: number, slot: TextItem['slot'], part: string, bg: string, min: number, extra: Partial<Parameters<typeof mkText>[1]> = {}) => {
    const mt = m(s, f, px), ink = (extra.fill as string | undefined) ?? inkOn(P, bg, px);
    texts.push(mkText(m, { slot, part, font: f, size: px, runs: [{ s, x: x + mt.left, y: base }], fill: ink, ink: [ink], min, ...(slot === 'title' ? { group: 'neo-title' } : {}), ...extra }));
  };
  const winBar = (r: Rect, fill: string) => {
    // a title bar with three squares (spec 8.3), in the thinner weight, in the card's outline colour
    const b = { x: r.x, y: r.y, w: r.w, h: bar }, line = neoLines(P, fill, field).line, box = line === P.ink ? P.ground : P.ink;
    rects.push(mkRect(b, line, { stroke: { colour: line, width: n.thin }, part: 'winbar' }));
    const q = Math.round(bar * 0.42);
    for (let i = 0; i < 3; i++) rects.push(mkRect({ x: r.x + r.w - n.o / 2 - (i + 1) * q * 1.6, y: r.y + (bar - q) / 2, w: q, h: q }, box, { stroke: { colour: line, width: Math.max(2, Math.round(n.thin / 2)) }, part: 'winbox' }));
  };
  if (w.title && B.title) {
    const t = upper(c.tx.title.v.trim());
    if (plan.frame === 'billboard' && !plan.solo) {
      // huge on the accent field, outlined, its shadow an echo of itself in ink at the design's offset (spec 8.3)
      // inside the box by the outline weight, which the title's own outline never passes
      const box = { x: B.title.x + n.o, y: B.title.y + n.o, w: B.title.w - 2 * n.o, h: B.title.h - 2 * n.o }, ax = Math.abs(n.dx);
      // the lines open by the echo's drop, so a line's echo never lies under the next line's letters (review bundle 10 S1):
      // the leading is 0.92 of the size plus the offset, the size fitted with it
      const lhAt = (px: number) => 0.92 + n.dy / px;
      const o = { text: t, font: T.display, maxW: box.w - ax, maxH: box.h - n.dy, maxLines: 3 };
      let f: ReturnType<typeof fit> = null;
      if (drawsNew(c.spec, 'layout') && hasJp(t)) for (let px = Math.round(Math.min(box.h, W * 0.5) * c.cap); px >= MIN.title && !f; px -= 2) { const g = fit(m, { ...o, start: px, min: px, lh: lhAt(px), force: false, whole: true }); const ls = g && wrapWhole(m, t, T.display, px, 0, o.maxW); if (g && ls && ls.length <= o.maxLines) f = g; }
      for (let px = Math.round(Math.min(box.h, W * 0.5) * c.cap); px >= MIN.title && !f; px -= 2) f = fit(m, { ...o, start: px, min: px, lh: lhAt(px), force: false });
      if (!f && force) f = fit(m, { ...o, start: MIN.title, min: MIN.title, lh: lhAt(MIN.title), force });
      // an all-Japanese title set vertically (spec 8.11): columns centred on the field, in the ink that reads on the accent
      const v = plan.vertical && allJp(t) ? fitVertical(m, { text: t, font: T.display, maxW: box.w - ax, maxH: box.h - n.dy, start: Math.min(box.h, W * 0.5) * c.cap, min: MIN.title, maxCols: 4, short: true, whole: wholeColumns(c.spec) }) : null;
      if (plan.vertical && allJp(t) && !v && holdVertical(c)) return null;
      if (v) {
        const fill = contrast(P.ground, P.accent) >= needRatio(v.size) ? P.ground : P.ink;
        const ox = box.x + (n.dx < 0 ? ax : 0) + (box.w - ax - v.width) / 2, oy = box.y + (box.h - n.dy - v.height) / 2;
        texts.push(mkText(m, { slot: 'title', part: 'block', font: T.display, size: v.size, vertical: v.cols, runs: v.runs.map((r) => ({ ...r, x: r.x + ox, y: r.y + oy })), fill, ink: [fill], min: MIN.title, group: 'neo-title' }));
      } else if (!f) { if (!force) return null; }
      else {
        const need = needRatio(f.size), fill = contrast(P.ground, P.accent) >= need ? P.ground : P.ink;
        const sw = Math.max(1, Math.min(n.o, 0.035 * f.size)), lead = 0.92 * f.size + n.dy;
        // the echo in the ink, or in the ground where the ink is within 3:1 of the accent (review bundle 10 S2)
        const echo = neoLines(P, P.accent, P.accent).shadow;
        const y0 = box.y + Math.max(0, (box.h - n.dy - f.height) / 2) + f.asc, x = box.x + (n.dx < 0 ? ax : 0);
        f.lines.forEach((l, i) => put(l, T.display, f.size, x, y0 + i * lead, 'title', 'line' + i, P.accent, MIN.title,
          // a title on an echo of its own colour is outlined in the other, so the letters stand off their shadow
          { fill, ink: [fill], stroke: { paint: fill === P.ink ? P.ground : P.ink, width: sw }, echoes: [{ dx: n.dx, dy: n.dy, paint: echo }] }));
      }
    } else {
      const r = cardOf('title'), fill = fillOf('title');
      card(r, fill);
      const win = plan.frame === 'window' && !plan.solo;
      if (win) winBar(r, fill);
      const inner = win && plan.titleRoom ? plan.titleRoom : { x: r.x + n.o / 2, y: r.y + n.o / 2, w: r.w - n.o, h: r.h - n.o };
      // one to three lines inside the card's pad; where the widest faces (Climate Crisis, Rubik Mono) cannot hold a long
      // title so at the least size, a tighter pad, then a fourth line, before the design gives up
      let room = inset(inner, pad), f: ReturnType<typeof fit> = null;
      for (const [d, lines] of [[pad, 3], [Math.round(pad / 3), 3], [Math.round(pad / 3), 4]] as const) {
        room = inset(inner, d);
        if (room.w <= 0 || room.h <= 0) continue;
        f = fit(m, { text: t, font: T.display, maxW: room.w, maxH: room.h, start: Math.min(room.h, W * 0.3) * c.cap, min: MIN.title, lh: 0.92, maxLines: lines, force: false, whole: drawsNew(c.spec, 'layout'), pair: drawsNew(c.spec, 'layout') && !!plan.solo });
        if (f) break;
      }
      // an all-Japanese title set vertically (spec 8.11): columns centred in the card's room
      const vr = inset(inner, pad), v = plan.vertical && allJp(t) && vr.w > 0 && vr.h > 0 ? fitVertical(m, { text: t, font: T.display, maxW: vr.w, maxH: vr.h, start: Math.min(vr.h, W * 0.3) * c.cap, min: MIN.title, maxCols: 4, short: true, whole: wholeColumns(c.spec) }) : null;
      if (plan.vertical && allJp(t) && !v && holdVertical(c)) return null;
      if (v) {
        f = null;
        const ink = inkOn(P, fill, v.size), ox = vr.x + (vr.w - v.width) / 2, oy = vr.y + (vr.h - v.height) / 2;
        texts.push(mkText(m, { slot: 'title', part: 'block', font: T.display, size: v.size, vertical: v.cols, runs: v.runs.map((r) => ({ ...r, x: r.x + ox, y: r.y + oy })), fill: ink, ink: [ink], min: MIN.title, group: 'neo-title' }));
      } else if (!f && force && room.w > 0 && room.h > 0) f = fit(m, { text: t, font: T.display, maxW: room.w, maxH: room.h, start: Math.min(room.h, W * 0.3) * c.cap, min: MIN.title, lh: 0.92, maxLines: 4, force, whole: drawsNew(c.spec, 'layout'), pair: drawsNew(c.spec, 'layout') && !!plan.solo });
      if (v) { /* set above */ }
      else if (!f) { if (!force) return null; }
      else {
        const y0 = room.y + (room.h - f.height) / 2 + f.asc;
        f.lines.forEach((l, i) => put(l, T.display, f.size, room.x, y0 + i * 0.92 * f.size, 'title', 'line' + i, fill, MIN.title));
      }
    }
  }
  if (w.caption && B.caption) {
    const r = cardOf('caption'), fill = fillOf('caption'), pill = plan.capAs !== 'tag';
    card(r, fill, n.thin, pill ? 'pill' : 'card');
    const side = pill ? r.h / 2 : pad, f = fitLine(m, upper(c.tx.caption.v.trim()), T.mono, ms, MIN.caption, r.w - 2 * side - n.thin, 0, force, r.h - n.thin - 4);
    if (!f) { if (!force) return null; }
    else { const mt = f.metrics[0]; put(f.lines[0], T.mono, f.size, r.x + side, r.y + r.h / 2 + (mt.ascent - mt.descent) / 2, 'caption', 'line0', fill, MIN.caption); }
  }
  if (w.subtitle && B.subtitle) {
    const r = cardOf('subtitle'), fill = fillOf('subtitle');
    card(r, fill);
    const room = inset(r, n.o / 2 + pad);
    const f = fit(m, { text: c.tx.subtitle.v.trim(), font: T.text, maxW: room.w, maxH: room.h, start: sts, min: MIN.subtitle, lh: 1.2, maxLines: 3, force, pair: drawsNew(c.spec, 'layout') && !!plan.solo });
    if (!f) { if (!force) return null; }
    else f.lines.forEach((l, i) => put(l, T.text, f.size, room.x, room.y + (room.h - f.height) / 2 + f.asc + i * 1.2 * f.size, 'subtitle', 'line' + i, fill, MIN.subtitle));
  }
  if (w.info && B.info) {
    const r = cardOf('info'), fill = fillOf('info'), win = plan.infoAs === 'window';
    card(r, fill);
    if (win) winBar(r, fill);
    const room = inset({ x: r.x, y: r.y + (win ? bar : 0), w: r.w, h: r.h - (win ? bar : 0) }, n.o / 2 + pad);
    const k = w.pairs.length, rowH = Math.min(rh, room.h / k);
    if (rowH < 24 && !force) return null;
    for (const [i, p] of w.pairs.entries()) {
      const y = room.y + i * rowH;
      if (i) rects.push(mkRect({ x: room.x, y: y - 1, w: room.w, h: Math.max(2, Math.round(n.thin / 2)) }, inkOn(P, fill, 60), { part: 'rule' }));
      const lab = p.k.trim(), val = p.v.trim();
      let lw = 0;
      if (lab) {
        const f = fitLine(m, upper(lab), T.mono, Math.round(ms * 0.85), MIN.info, room.w * 0.4, 0, force, rowH * 0.8);
        if (!f) { if (!force) return null; }
        else { const mt = f.metrics[0]; lw = inkW(mt); put(f.lines[0], T.mono, f.size, room.x, y + rowH / 2 + (mt.ascent - mt.descent) / 2, 'info', 'label' + i, fill, MIN.info); }
      }
      if (val) {
        const f = fitLine(m, upper(val), T.display, Math.round(rowH * 0.56), MIN.info, room.w - lw - pad, 0, force, rowH * 0.8);
        if (!f) { if (!force) return null; }
        else { const mt = f.metrics[0]; put(f.lines[0], T.display, f.size, room.x + room.w - inkW(mt), y + rowH / 2 + (mt.ascent - mt.descent) / 2, 'info', 'value' + i, fill, MIN.info); }
      }
    }
  }
  return [...rects, ...texts];
}
