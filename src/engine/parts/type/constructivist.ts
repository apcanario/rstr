/**
 * Constructivist type (spec 8.15, R35). Upper case by rule in every level but body text. The title in the display face, in two
 * parts, one 1.6 to 2.4 times the size of the other, each row scaled whole; ink on the page, or reversed out of a bar, a block
 * or a field; one row at most in the accent. The subtitle in the bold of the text face, tracked 0.06 em; the data a level table
 * with a heavy rule over each row; the caption small, tracked 0.1 em, level or up the right edge. Every box is the layout's: a
 * face only decides how large its words come out in it.
 */
import { contrast, firstInk, needRatio } from '../../colour';
import { drawsNew } from '../../draws';
import type { Rect, Xf } from '../../geom';
import { mkRect, mkText } from '../../items';
import type { FontRef, Item } from '../../scene';
import type { Measure } from '../../measure';
import type { Form } from '../../../data/palettes/types';
import { capControl } from '../../controls';
import { extrasOf } from '../../spec';
import { fit, type Fit } from '../../text';
import { lv, soloPlan } from '../shared/layers';
import { upper } from '../shared/text';
import type { LevelSets, PartCtx, Plan, TypePart } from '../types';
import { CLASH, CV_MIN, LEAD, easeOf, gapOf, partsOf, setBlock, splitsOf, type CvPlan, type CvRole, type CvRow, type Ink } from '../shared/constructivist';

export const CV_LEVELS: LevelSets = {
  headline: lv('display', true, 0.09, CV_MIN.title, 1, 3, 0),
  subhead: lv('label', true, 0.035, 22, 1.16, 3, 0.06),
  body: lv('text', false, 0.026, 22, 1.3, 5, 0),
  label: lv('label', true, 0.0215, 22, 1.25, 1, 0.1),
  caption: lv('text', true, 0.0215, 22, 1.3, 2, 0.1, 'bottom'),
  data: lv('text', true, 0.026, 22, 1.2, 1, 0, 'bottom'),
};

const inks = new WeakMap<Measure, Map<string, Ink>>();
/** A row's ink in ems; a row is measured once for a design, whatever the palette that it is set for. */
const inkOf = (m: Measure, font: FontRef) => {
  const by = inks.get(m) ?? new Map<string, Ink>();
  inks.set(m, by);
  return (s: string): Ink => {
    const key = `${font.family}|${font.weight}|${font.jp?.weight ?? ''}|${s}`;
    let k = by.get(key);
    // (at 1000 px: a browser gives the ink's box in whole pixels, and at 200 a large title came out 3 px deeper than its field)
    if (!k) { const q = m(s, font, 1000); if (by.size > 2000) by.clear(); by.set(key, k = { w: (Math.max(0, q.left) + q.right) / 1000, up: q.ascent / 1000, down: Math.max(0, q.descent) / 1000 }); }
    return k;
  };
};
const roleHex = (P: Form, r: CvRole): string => P[r] ?? P.ground;
/** The colour of text on a role: ink on the page, the page's colour on ink, and on a colour the first of the two that reads. */
const textOn = (P: Form, on: CvRole, px: number): string => (on === 'ground' ? P.ink : on === 'ink' ? P.ground : firstInk([P.ground, P.ink], [roleHex(P, on)], needRatio(px)));

interface Placed { s: string; big: boolean; size: number; x: number; y: number; on: CvRole; }

function titleItems(c: PartCtx, plan: Plan, cv: CvPlan): Item[] | null {
  const { m, P, T, W } = c, t = cv.title!, font = T.display, ink = inkOf(m, font), cap = W * (plan.size === 'oversize' ? 0.5 : 0.2) * c.cap, out: Placed[] = [];
  const at = (r: Rect, w: number) => (t.centre ? r.x + (r.w - w) / 2 : t.right ? r.x + r.w - w : r.x);
  if (t.rows) {
    const size = (big: boolean) => Math.min(cap, ...t.rows!.filter((r) => r.big === big).map((r) => { const k = ink(r.s); return Math.min((r.r.w - 1) / Math.max(1e-6, k.w), (r.r.h - 2) / Math.max(1e-6, k.up + k.down)); }));
    // in `bars` the size class sets the bars themselves
    const ease = plan.frame === 'bars' ? 1 : easeOf(plan.size);
    let B = size(true) * ease, S = size(false) * ease;
    if (t.rows.some((r) => !r.big)) { S = Math.min(S, B / CLASH.min); B = Math.min(B, S * CLASH.max); }
    B = Math.floor(B * 10) / 10; S = Math.min(Math.floor(S * 10) / 10, Math.floor((B / CLASH.min) * 10) / 10);
    for (const r of t.rows as CvRow[]) {
      const k = ink(r.s), z = r.big ? B : S;
      if (z < CV_MIN.title) return null;
      out.push({ s: r.s, big: r.big, size: z, x: at(r.r, k.w * z), y: r.r.y + (r.r.h - (k.up + k.down) * z) / 2 + k.up * z, on: r.on });
    }
    // the rows of the fan close up toward its wide end, where the box of the next row is as wide as the words
    if (t.centre) for (let i = out.length - 2; i >= 0; i--) {
      const a = out[i], b = out[i + 1], ka = ink(a.s), kb = ink(b.s), y = b.y - kb.up * b.size - LEAD * 1.3 * Math.max(ka.up * a.size, kb.up * b.size) - ka.down * a.size;
      if (y > a.y && ka.w * a.size <= t.rows[i + 1].r.w) a.y = y;
    }
  } else {
    const R = t.room!, can = splitsOf(c.tx.title.v), b = setBlock(partsOf(c.tx.title.v, cv.split ?? can[0] ?? null, cv.first ?? true), R.w, R.h, ink, cap, CV_MIN.title, easeOf(plan.size));
    if (!b) return null;
    let y = t.foot ? R.y + R.h - b.h : t.on === 'ground' ? R.y : R.y + (R.h - b.h) / 2;
    b.rows.forEach((r, i) => {
      const z = r.big ? b.big : b.small;
      if (i) y += gapOf(b.rows[i - 1], r, b.big, b.small);
      out.push({ s: r.s, big: r.big, size: z, x: at(R, r.ink.w * z), y: y + r.ink.up * z, on: t.on });
      y += (r.ink.up + r.ink.down) * z;
    });
  }
  // one row at most is set in the accent: the large part, where it is one row and the accent reads on the page as large text
  const large = out.filter((r) => r.big), loud = t.accent && t.on === 'ground' && large.length === 1 && large[0].size >= 60 && contrast(P.accent, P.ground) >= 3 && P.accent !== P.ink ? large[0] : null;
  const items: Item[] = [];
  out.forEach((r, i) => {
    let fill = r === loud ? P.accent : textOn(P, r.on, r.size);
    const back = roleHex(P, r.on), low = contrast(fill, back) < needRatio(r.size), x0 = m(r.s, font, r.size).left;
    // words that came out too small for a colour get a plate of ink (spec 8, "Text on a colour")
    if (low) fill = P.ground;
    const it = mkText(m, { slot: 'title', part: `row${i}`, font, size: r.size, runs: [{ s: r.s, x: r.x + Math.max(0, x0), y: r.y }], ...(t.xf ? { xf: t.xf } : {}), fill, ink: [fill], min: CV_MIN.title });
    if (low) { const k = ink(r.s), d = r.size * 0.16; items.push(mkRect({ x: r.x - d, y: r.y - k.up * r.size - d, w: k.w * r.size + 2 * d, h: (k.up + k.down) * r.size + 2 * d }, P.ink, { xf: t.xf, plate: true })); }
    items.push(it);
  });
  return [...items.filter((i) => i.kind !== 'text'), ...items.filter((i) => i.kind === 'text')];
}

interface Line { slot: 'subtitle' | 'info' | 'caption'; part: string; v: string; font: FontRef; start: number; r: Rect; xf?: Xf; on: CvRole; track: number; lines: number; lh: number; middle?: boolean; }
/** A text in its box: as large as asked or less, down to the least; with no room at that it is shortened, and its row says so. */
function line(c: PartCtx, o: Line): Item | null {
  // a wide face closes up before a word is cut
  let f: Fit | null = null;
  for (const track of [o.track, o.track * 0.4, 0]) {
    const q = fit(c.m, { text: upper(o.slot === 'info' ? o.v.trim().replace(/\s+/g, ' ') : o.v.trim()), font: o.font, maxW: o.r.w, maxH: o.r.h, start: Math.max(22, Math.round(o.start)), min: 22, lh: o.lh, maxLines: o.lines, track, step: 1, force: true, pair: o.slot === 'subtitle' && drawsNew(c.spec, 'layout') });
    f = q ?? f;
    if (q && !q.shortened) break;
  }
  if (!f) return null;
  const y = o.r.y + (o.middle ? (o.r.h - f.height) / 2 : 0) + f.asc, fill = textOn(c.P, o.on, f.size);
  return mkText(c.m, { slot: o.slot, part: o.part, font: o.font, size: f.size, tracking: f.tracking, runs: f.lines.map((s, i) => ({ s, x: o.r.x + Math.max(0, f.metrics[i].left), y: y + i * f.size * o.lh })), ...(o.xf ? { xf: o.xf } : {}), fill, ink: [fill], min: CV_MIN[o.slot] });
}

function footItems(c: PartCtx, cv: CvPlan): Item[] | null {
  const { tx, T, W, P } = c, F = cv.foot, bold = T.label ?? T.text, out: (Item | null)[] = [], has = (v: string) => !!v.trim();
  if (tx.subtitle.on && has(tx.subtitle.v)) {
    const q = { slot: 'subtitle' as const, part: 'sub', v: tx.subtitle.v, font: bold, track: 0.06, lh: 1.16 };
    if (cv.sub) out.push(line(c, { ...q, start: Math.min(W * 0.052, cv.sub.r.h * 0.95), r: cv.sub.r, xf: cv.sub.xf, on: cv.sub.on, lines: 2, middle: true }));
    else if (F.sub) out.push(line(c, { ...q, start: W * 0.035, r: F.sub, on: F.on, lines: 10 }));
  }
  if (tx.caption.on && has(tx.caption.v)) {
    const q = { slot: 'caption' as const, part: 'cap', v: tx.caption.v, font: T.text, start: W * 0.0215, track: 0.1, lh: 1.3, on: F.on, lines: 10 };
    if (cv.cap) out.push(line(c, { ...q, r: cv.cap.r, xf: cv.cap.xf })); else if (F.cap) out.push(line(c, { ...q, r: F.cap }));
  }
  if (F.info) {
    const { r, row } = F.info, th = Math.max(3, Math.round(W * 0.0065)), pairs = tx.info.v.slice(0, 3).filter((p) => has(p.k) || has(p.v)), long = Math.max(0, ...pairs.map((p) => [...p.k.trim()].length)), tab = long ? Math.max(r.w * 0.34, Math.min(r.w * 0.46, long * 0.8 * 22 + W * 0.0135)) : 0, S = W * 0.027, hex = F.on === 'ink' ? P.ground : P.ink;
    pairs.forEach((p, i) => {
      const y = r.y + i * row, box = { y: y + th, h: row - th };
      out.push(mkRect({ x: r.x, y, w: r.w, h: th }, hex, { part: 'rule' }));
      const alone = !has(p.v) || !has(p.k);
      if (has(p.k)) out.push(line(c, { slot: 'info', part: 'label' + i, v: p.k, font: T.text, start: W * 0.0215, r: { ...box, x: r.x, w: alone ? r.w : tab - S * 0.5 }, on: F.on, track: 0.08, lines: 2, lh: 1.1, middle: true }));
      if (has(p.v)) out.push(line(c, { slot: 'info', part: 'value' + i, v: p.v, font: bold, start: S, r: { ...box, x: r.x + tab, w: r.w - tab }, on: F.on, track: 0.02, lines: 2, lh: 1.1, middle: true }));
    });
  }
  return out.some((i) => !i) ? null : (out as Item[]);
}

function set(c: PartCtx, plan: Plan): Item[] | null {
  const cv = plan.cv;
  if (!cv) return null;
  const out: Item[] = [];
  if (cv.title && c.tx.title.on && c.tx.title.v.trim()) {
    let t = titleItems(c, plan, cv);
    if (!t && c.fallback && cv.title.room) {
      // the last resort: one size, shortened where it must be
      const R = cv.title.room, f = fit(c.m, { text: upper(c.tx.title.v), font: c.T.display, maxW: R.w, maxH: R.h, start: 200, min: CV_MIN.title, lh: 1, maxLines: 8, force: true });
      if (f) t = [mkText(c.m, { slot: 'title', part: 'row0', font: c.T.display, size: f.size, runs: f.lines.map((s, i) => ({ s, x: R.x + Math.max(0, f.metrics[i].left), y: R.y + f.asc + i * f.size })), fill: c.P.ink, ink: [c.P.ink], min: CV_MIN.title })];
    }
    if (!t) return null;
    out.push(...t);
  }
  const f = footItems(c, cv);
  return f && [...out.filter((i) => i.kind !== 'text'), ...f.filter((i) => i.kind !== 'text'), ...out.filter((i) => i.kind === 'text'), ...f.filter((i) => i.kind === 'text')];
}

/** One more layer of a slot's level, level, in a room at the foot (spec 8.6): the lead's face, case and rules. */
function solo(c: PartCtx, plan: Plan): Item[] | null {
  const cv = plan.cv, R = plan.boxes.text, tx = c.tx, W = c.W, on = cv?.foot.on ?? 'ground', n = tx.info.on ? tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim()).length : 0, row = Math.round(W * 0.046);
  if (n && n * row > R.h) return null;
  // every further layer has a part of the room, so the first headline does not take it all
  const rest = extrasOf(c.spec.text).length, low = cv?.extra ? Math.max(W * 0.055, (cv.extra.h / Math.max(1, rest)) * 0.9) : R.h, room: Rect = tx.title.on ? { ...R, h: Math.min(R.h, low) } : R;
  const one: CvPlan = { angle: 0, title: tx.title.on ? { room, on, foot: false } : null, foot: { on, ...(tx.subtitle.on ? { sub: R } : {}), ...(tx.caption.on ? { cap: R } : {}), ...(n ? { info: { r: { ...R, h: n * row }, row } } : {}) }, bars: [], forms: [], share: 0 };
  const items = set({ ...c, cap: tx.title.on ? 0.5 : c.cap }, { ...plan, size: 'normal', cv: one });
  // a room too low for the words is no room
  return items && items.some((i) => i.kind === 'text' && i.runs.some((r) => r.s.includes('…'))) ? null : items;
}

export const constructivistType: TypePart = {
  id: 'constructivist', min: CV_MIN, levels: CV_LEVELS,
  solo: (plan, slot, room) => soloPlan(plan, slot, room),
  // further layers are small and level at the foot, whatever the size of the lead (spec 8.15, "As built")
  soloFree: ['title', 'subtitle', 'info', 'caption'],
  controls: () => [capControl()],
  set: (c, plan) => (plan.solo ? solo(c, plan) : set(c, plan)),
};
