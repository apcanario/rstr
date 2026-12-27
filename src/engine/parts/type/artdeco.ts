/**
 * Art Deco type (spec 8.16, R36): the setter of the centred family. The middle of the ink of every line stands on the axis; upper
 * case by rule in every level but body text. The title in the display face, tracked 0.06 to 0.30 em, every line at one tracking
 * (`centred`) or tracked out to the widest (`measure`); in the ink, or the accent where that is read, or out of a band. The
 * subtitle tracked 0.2 em; the data one line a pair with a small diamond between; the caption small at the foot. Ornaments stand
 * between the layers and move with them. The rooms are the layout's: a face decides only how large its words come out in them.
 */
import { contrast, firstInk, needRatio } from '../../colour';
import type { Form } from '../../../data/palettes/types';
import type { Rect } from '../../geom';
import { mkRect, mkText } from '../../items';
import type { FontRef, Item, RectItem, TextItem } from '../../scene';
import { capControl, paramChoice, withDrawn } from '../../controls';
import { extrasOf } from '../../spec';
import { fit } from '../../text';
import { lv, soloPlan } from '../shared/layers';
import { upper } from '../shared/text';
import { inkOf, setCentred, startOf, widthAt, type CentredBlock } from '../shared/centred';
import { AD_MIN, AD_SHAPES, AD_TRACKS, GEMS, trackOf, type AdPlan, type AdRole } from '../shared/artdeco';
import type { LevelSets, PartCtx, Plan, TypePart } from '../types';

export const AD_LEVELS: LevelSets = {
  headline: lv('display', true, 0.09, AD_MIN.title, 1.2, 3, 0.1, 'top', 'centre'),
  subhead: lv('text', true, 0.036, 22, 1.3, 3, 0.2, 'top', 'centre'),
  body: lv('text', false, 0.027, 22, 1.36, 6, 0.01, 'top', 'centre'),
  label: lv('text', true, 0.0215, 22, 1.3, 1, 0.16, 'top', 'centre'),
  caption: lv('text', true, 0.0215, 22, 1.35, 2, 0.16, 'bottom', 'centre'),
  data: lv('text', true, 0.026, 22, 1.2, 1, 0.08, 'bottom', 'centre'),
};
const roleHex = (P: Form, r: AdRole): string => P[r] ?? P.accent;

/** What stands in the room of the words: its depth, and how it is drawn with its head at y. */
interface Piece { kind: 'title' | 'subtitle' | 'info' | 'caption' | 'gem'; h: number; draw(y: number): Item[]; }

/** A text in lines on the axis: as large as asked or less, tracked as asked or less before a word is cut. */
function lines(c: PartCtx, ad: AdPlan, o: { slot: 'subtitle' | 'info' | 'caption'; part: string; v: string; font: FontRef; px: number; track: number; lh: number; w: number; h: number; on?: AdRole; most?: number }): Piece | null {
  let f: ReturnType<typeof fit> = null;
  for (const track of [o.track, o.track * 0.6, o.track * 0.25]) {
    const q = fit(c.m, { text: upper(o.v.trim()), font: o.font, maxW: o.w, maxH: Math.max(1, o.h), start: Math.max(22, Math.round(o.px)), min: 22, lh: o.lh, maxLines: o.most ?? 10, track, step: 1, force: true, pair: true });
    f = q ?? f;
    if (q && !q.shortened) break;
  }
  if (!f) return null;
  const g = f, fill = inkOn(c.P, o.on ?? 'ground', g.size);
  return { kind: o.slot, h: g.height, draw: (y) => [mkText(c.m, { slot: o.slot, part: o.part, font: o.font, size: g.size, tracking: g.tracking, runs: g.lines.map((s, i) => ({ s, x: startOf(c.m, s, o.font, g.size, g.tracking, ad.cx), y: y + g.asc + i * g.size * o.lh })), fill, ink: [fill], min: AD_MIN[o.slot] })] };
}
const inkOn = (P: Form, on: AdRole, px: number): string => (on === 'ground' ? P.ink : on === 'ink' ? P.ground : firstInk([P.ground, P.ink], [roleHex(P, on)], needRatio(px)));

/** The pairs, one line each: the label, a small diamond, the value; a pair too long for its line stands on two. */
function info(c: PartCtx, ad: AdPlan, w: number, h: number): Piece | null {
  const { T, W, m } = c, pairs = c.tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim()), bold = T.label ?? T.text, rows: Piece[] = [], lead = W * 0.02;
  const one = (s: string) => upper(s.trim().replace(/\s+/g, ' '));
  for (const [i, p] of pairs.entries()) {
    const k = one(p.k), v = one(p.v), all = { slot: 'info' as const, lh: 1.25, w, h: h / pairs.length - lead };
    if (!k || !v) { const q = lines(c, ad, { ...all, part: (v ? 'value' : 'label') + i, v: v || k, font: v ? bold : T.text, px: W * (v ? 0.029 : 0.024), track: 0.1, most: 2 }); if (!q) return null; rows.push(q); continue; }
    let row: Piece | null = null;
    for (const [px, tk, tv] of [[0.029, 0.16, 0.08], [0.025, 0.12, 0.05], [0.0205, 0.06, 0.02]]) {
      const lp = Math.max(22, Math.round(W * px * 0.84)), vp = Math.max(22, Math.round(W * px)), a = m(k, T.text, lp, tk * lp), b = m(v, bold, vp, tv * vp), g = r2(vp * 0.62), d = r2(vp * 0.42), aw = a.left + a.right, bw = b.left + b.right, all2 = aw + bw + 2 * g + d;
      if (all2 > w) continue;
      const up = Math.max(a.ascent, b.ascent), down = Math.max(a.descent, b.descent, 0), cap = Math.max(a.ascent, b.ascent);
      row = { kind: 'info', h: up + down, draw: (y) => {
        const x = ad.cx - all2 / 2, base = y + up, fill = c.P.ink, t = (part: string, s: string, font: FontRef, size: number, track: number, at: number) => mkText(m, { slot: 'info', part: part + i, font, size, tracking: track, runs: [{ s, x: at, y: base }], fill, ink: [fill], min: AD_MIN.info });
        return [mkRect({ x: x + aw + g, y: base - cap / 2 - d / 2, w: d, h: d }, gemHex(c.P), { part: 'gemrow' }), t('label', k, T.text, lp, tk * lp, x + a.left), t('value', v, bold, vp, tv * vp, x + aw + 2 * g + d + b.left)].map((q) => (q.kind === 'rect' ? { ...q, poly: GEMS.gem.poly } : q));
      } };
      break;
    }
    if (!row) {
      const a = lines(c, ad, { ...all, part: 'label' + i, v: k, font: T.text, px: 22, track: 0.12, most: 2 }), b = lines(c, ad, { ...all, part: 'value' + i, v, font: bold, px: 24, track: 0.05, most: 3 });
      if (!a || !b) return null;
      const g = W * 0.011;
      row = { kind: 'info', h: a.h + g + b.h, draw: (y) => [...a.draw(y), ...b.draw(y + a.h + g)] };
    }
    rows.push(row);
  }
  if (!rows.length) return null;
  return { kind: 'info', h: rows.reduce((n, q, i) => n + q.h + (i ? lead : 0), 0), draw: (y) => rows.flatMap((q) => { const out = q.draw(y); y += q.h + lead; return out; }) };
}
const r2 = Math.round;
/** An ornament in the accent, where that shows on the page. */
const gemHex = (P: Form) => (contrast(P.accent, P.ground) >= 1.6 ? P.accent : P.ink);

function titlePiece(c: PartCtx, ad: AdPlan, b: CentredBlock, solo: boolean): Piece {
  const { m, P, T, W } = c, font = T.display, gap = LINE(b);
  // a title too small for the accent of a band stands in ink on the page
  const band = ad.band && !solo ? { ...ad.band, role: b.size >= 60 ? ad.band.role : ('ink' as const) } : undefined, pad = band ? r2(W * 0.034) : 0;
  const loud = !band && ad.loud && b.size >= 60 && contrast(P.accent, P.ground) >= 3 && P.accent !== P.ink, fill = band ? inkOn(P, band.role, b.size) : loud ? P.accent : P.ink;
  return { kind: 'title', h: b.h + 2 * pad, draw: (y0) => {
    const out: Item[] = [];
    let role = band?.role;
    if (band) { const bad = contrast(fill, roleHex(P, band.role)) < needRatio(b.size); if (bad) role = 'ink'; out.push(mkRect({ x: band.x, y: y0, w: band.w, h: b.h + 2 * pad }, roleHex(P, role!), { plate: true, part: 'form' })); }
    const hex = band && role !== band.role ? P.ground : fill;
    let y = y0 + pad;
    b.lines.forEach((l, i) => {
      if (i) y += gap;
      y += l.ink.up * b.size;
      const track = l.track * b.size;
      out.push(mkText(m, { slot: 'title', part: 'line' + i, font, size: b.size, tracking: track, runs: [{ s: l.s, x: startOf(m, l.s, font, b.size, track, ad.cx), y }], fill: hex, ink: [hex], min: AD_MIN.title }));
      y += l.ink.down * b.size;
    });
    return out;
  } };
}
/** The space between two lines of a block, as `setCentred` counted it. */
const LINE = (b: CentredBlock) => (b.lines.length > 1 ? (b.h - b.size * b.lines.reduce((n, l) => n + l.ink.up + l.ink.down, 0)) / (b.lines.length - 1) : 0);

/** Plans whose title is the same in both shapes: one line, or lines of one width (Advanced shows no control for the shape). */
const shapes = new WeakMap<Plan, boolean>();
/** `tight`: the last resort, where the words are more than the page holds: each layer keeps to a share of the room and is cut there. */
function set(c: PartCtx, plan: Plan, tight = false): Item[] | null {
  const ad = plan.ad;
  if (!ad) return null;
  const { tx, T, W, spec } = c, Z = ad.zone, solo = !!plan.solo, out: Item[] = [], base = W * 0.03, has = (v: string) => !!v.trim(), wide = plan.size === 'oversize' ? 1 : 0.84;
  const subAt = tx.subtitle.on && has(tx.subtitle.v), capAt = tx.caption.on && has(tx.caption.v), titleAt = tx.title.on && has(tx.title.v), infoAt = tx.info.on && tx.info.v.slice(0, 3).some((p) => has(p.k) || has(p.v));
  const put = (R: Rect, q: Piece | null) => { if (!q) return false; out.push(...q.draw(R.y + (R.h - q.h) / 2)); return true; };
  const cap = (w: number, h: number) => lines(c, ad, { slot: 'caption', part: 'cap', v: tx.caption.v, font: T.text, px: W * 0.023, track: 0.16, lh: 1.35, w, h }), sub = (w: number, h: number, most = 10) => lines(c, ad, { most, slot: 'subtitle', part: 'sub', v: tx.subtitle.v, font: T.text, px: W * (ad.full ? 0.028 : 0.036), track: ad.full ? 0.12 : 0.2, lh: 1.3, w, h });
  // the rooms beside the main one: the subtitle between two fans, the caption at the foot of the frame
  let end = Z.y + Z.h;
  const apart = { sub: false, cap: false };
  if (subAt && ad.sub && !solo) { const q = sub(ad.sub.w, ad.sub.h, 2); if (q && !cut(q)) { put(ad.sub, q); apart.sub = true; } }
  if (capAt && ad.cap && !solo) { const q = cap(ad.cap.w, ad.cap.h); if (q && !cut(q)) { out.push(...q.draw(ad.cap.y + ad.cap.h - q.h)); apart.cap = true; } }
  const parts = new Map<string, Piece>();
  let alike = true;
  if (capAt && !apart.cap) { const q = cap(Z.w, tight ? Z.h * 0.16 : Z.h); if (!q) return null; parts.set('caption', q); }
  if (subAt && !apart.sub) { const q = sub(Z.w, tight ? Z.h * 0.16 : Z.h); if (!q) return null; parts.set('subtitle', q); }
  if (infoAt) { const q = info(c, ad, Z.w, tight ? Z.h * 0.3 : Z.h); if (!q) return null; parts.set('info', q); }
  const order = ad.order.filter((k) => parts.has(k) || (k === 'title' && titleAt)), foot = parts.get('caption');
  // the caption stands at the foot of the room, where other words stand over it
  if (foot && order.length) { end -= foot.h; out.push(...foot.draw(end)); end -= base; } else if (foot) order.push('caption' as never);
  const g = GEMS[ad.gem === 'none' ? 'gem' : ad.gem], gems = (ad.gem === 'none' || solo ? [] : order.slice(0, -1).map((k, i) => (k === 'title' || order[i + 1] === 'title' ? i : -1)).filter((i) => i >= 0)).slice(0, 1), k = W / 1080, rest = [...order].filter((q) => q !== 'title').reduce((n, q) => n + parts.get(q)!.h, 0) + (order.length - 1) * base + gems.length * (g.h * k + base);
  if (titleAt) {
    const onBand = !!ad.band && !solo, tw = onBand ? Math.min(Z.w, ad.band!.w - 2 * W * 0.034) : Z.w, room = end - Z.y - rest - (onBand ? 2 * W * 0.034 : 0), t = trackOf(spec), o = { cap: W * (plan.size === 'oversize' ? 0.4 : 0.15) * c.cap, min: AD_MIN.title, shape: t.shape }, ink = inkOf(c.m, T.display);
    // a wide tracking gives way where it would make the words small, and the lines may be more than four then
    let b = setCentred(tx.title.v, tw * wide, room, ink, { ...o, track: t.track });
    if ((!b || b.size < 56) && typeof spec.params['type.track'] !== 'number') b = setCentred(tx.title.v, tw * wide, room, ink, { ...o, track: 0.06 }) ?? b;
    if (!b || b.size < 44) { const q = setCentred(tx.title.v, tw, room, ink, { ...o, track: b && typeof spec.params['type.track'] === 'number' ? t.track : 0.06, most: 9 }); if (q && (!b || q.size > b.size)) b = q; }
    if (b) { alike = b.lines.length < 2 || Math.max(...b.lines.map((l) => widthAt(l.ink, t.track))) < 1.001 * Math.min(...b.lines.map((l) => widthAt(l.ink, t.track))); parts.set('title', titlePiece(c, ad, b, solo)); }
    else if (c.fallback) {
      // the last resort: shortened where it must be
      const f = fit(c.m, { text: upper(tx.title.v), font: T.display, maxW: Z.w, maxH: Math.max(tight ? 40 : 1, room), start: 120, min: AD_MIN.title, lh: 1.25, maxLines: 9, track: 0.06, force: true });
      if (!f) return tight ? null : set(c, plan, true);
      parts.set('title', { kind: 'title', h: f.height, draw: (y) => [mkText(c.m, { slot: 'title', part: 'line0', font: T.display, size: f.size, tracking: f.tracking, runs: f.lines.map((s, i) => ({ s, x: startOf(c.m, s, T.display, f.size, f.tracking, ad.cx), y: y + f.asc + i * f.size * 1.25 })), fill: c.P.ink, ink: [c.P.ink], min: AD_MIN.title })] });
    } else return null;
  }
  if (!solo) shapes.set(plan, alike);
  const stack: Piece[] = [];
  order.forEach((q, i) => { stack.push(parts.get(q)!); if (gems.includes(i)) stack.push({ kind: 'gem', h: g.h * k, draw: (y) => [{ ...mkRect({ x: ad.cx - (g.w * k) / 2, y, w: g.w * k, h: g.h * k }, gemHex(c.P), { part: 'gem' }), poly: g.poly } as RectItem] }); });
  if (stack.length) {
    const depth = () => stack.reduce((n, q) => n + q.h, 0), left = () => end - Z.y - depth() - (stack.length - 1) * base;
    // what the last resort still has no room for is left out, from the foot up: its row says so (spec 8.6)
    while (tight && stack.length > 1 && left() < -1) stack.pop();
    const deep = depth(), slack = left();
    if (slack < -1) { if (!c.fallback) return null; if (!tight) return set(c, plan, true); }
    // the room left opens the gaps to twice their depth at most; the rest stands over and under the words
    const gap = base + Math.max(0, Math.min(base, slack / (stack.length + 1)));
    let y = Z.y + Math.max(0, (end - Z.y - deep - (stack.length - 1) * gap) / 2);
    // a band stands against the art, without a slit
    for (const q of stack) { out.push(...q.draw(y)); y += q.h + gap; }
  }
  return [...out.filter((i) => i.kind !== 'text'), ...out.filter((i) => i.kind === 'text')];
}
const cut = (q: Piece): boolean => q.draw(0).some((i) => i.kind === 'text' && i.runs.some((r) => r.s.includes('…')));

/** One more layer of a slot's level, on the axis, in a room at the foot of the words (spec 8.6): the lead's face, case and rules. */
function solo(c: PartCtx, plan: Plan): Item[] | null {
  const ad = plan.ad!, R = plan.boxes.text, rest = extrasOf(c.spec.text).length;
  // every further layer has a part of the room, so the first headline does not take it all
  const low = ad.extra ? Math.max(c.W * 0.06, (ad.extra.h / Math.max(1, rest)) * 0.9) : R.h, zone: Rect = c.tx.title.on ? { ...R, h: Math.min(R.h, low) } : R;
  const items = set({ ...c, cap: c.tx.title.on ? 0.6 : c.cap }, { ...plan, size: 'normal', ad: { ...ad, zone, sub: undefined, cap: undefined, band: undefined, order: ['title', 'subtitle', 'info'] } });
  return items && items.some((i): i is TextItem => i.kind === 'text' && i.runs.some((r) => r.s.includes('…'))) ? null : items;
}

export const artdecoType: TypePart = {
  id: 'artdeco', min: AD_MIN, levels: AD_LEVELS,
  solo: (plan, slot, room) => soloPlan(plan, slot, room),
  // further layers are small at the foot of the words, whatever the size of the lead (as 8.15)
  soloFree: ['title', 'subtitle', 'info', 'caption'],
  controls: (q) => { const t = trackOf(q.spec); return [withDrawn(paramChoice('type.track', 'Tracking', AD_TRACKS, (v) => `${Math.round(Number(v) * 100)}%`), t.track), withDrawn(paramChoice('type.shape', 'Lines', AD_SHAPES, (v) => (v === 'measure' ? 'One width' : 'Centred')), t.shape), capControl()]; },
  inertOf: (_c, plan) => (shapes.get(plan) ? ['type.shape'] : []),
  set: (c, plan) => (plan.solo ? solo(c, plan) : set(c, plan)),
};
