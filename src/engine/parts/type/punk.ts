/**
 * Punk / Zine type (spec 8.17, R37). The title in one of two letterings. `ransom`: every letter is cut from print, with a face, a
 * size, a case, a turn and a scrap of its own; the letters and the scraps are one title. `scrawl`: the pairing's marker, stencil or
 * sprayed face, each row as large as it goes and a little off level, straight on a flat sheet or on a strip. Everything else is
 * typed: the subtitle on cut strips, the data in rows with a row of dots, the caption on a slip, one block on one left edge. Every typed
 * layer lies on paper of its own, so no graphic need keep off it. The rooms are the layout's.
 */
import { needRatio, contrast } from '../../colour';
import { bounds, type Rect } from '../../geom';
import { mkText } from '../../items';
import { phrasesOf, wordsOf } from '../../japanese';
import { mix, rng } from '../../rng';
import type { FontRef, Item, RectItem, TextItem } from '../../scene';
import type { Measure } from '../../measure';
import { capControl, paramChoice, withDrawn } from '../../controls';
import { extrasOf } from '../../spec';
import { fit } from '../../text';
import { piecePoly } from '../../graphics/tear';
import { moveItems } from '../shared/block';
import { lv, soloPlan } from '../shared/layers';
import { upper } from '../shared/text';
import { LETTER_LEAST, PK_FLIPS, PK_LETTERINGS, PK_LETTERS, PK_MIN, flipOf, letteringOf, pkHex, pkInk, pkRect, pkSpot, rowsOf, typedPx, isRtl, wordsIn, type PkPlan, type PkRole, type PkRoom, type PkWord } from '../shared/punk';
import type { LevelSets, PartCtx, Plan, TypePart } from '../types';

export const PK_LEVELS: LevelSets = {
  headline: lv('display', true, 0.09, PK_MIN.title, 1.2, 3, 0, 'top', 'left', 'paper', true),
  subhead: lv('text', true, 0.034, 22, 1.4, 4, 0.02, 'top', 'left', 'paper', true),
  body: lv('text', false, 0.026, 22, 1.4, 8, 0, 'top', 'left', 'paper', true),
  label: lv('text', false, 0.0225, 22, 1.3, 1, 0, 'top', 'left', 'paper', true),
  caption: lv('text', false, 0.0215, 22, 1.35, 3, 0, 'bottom', 'left', 'paper', true),
  data: lv('text', true, 0.026, 22, 1.4, 1, 0, 'bottom', 'left', 'paper', true),
};
const R0 = Math.round, DEG = Math.PI / 180;

// ---- the letters of a ransom title ------------------------------------------------------------------------------

/** One cutting: its letter, face and size, share of the row's; its ink, its scrap, and what it takes of the row at size 1. */
interface Cut { s: string; font: FontRef; f: number; rot: number; dy: number; dip: number; ink: { l: number; r: number; a: number; d: number }; w: number; h: number; ew: number; eh: number; iw: number; over: number; poly: number[]; u: number; }
const OUT_OF_SQUARE = 0.055;
/** A small mark (a full stop, a hyphen) is cut with the room of a letter round it, where it stands on the line. */
const LOW = 0.42;

/** The faces of the cut lists whose capital I has feet. */
export const SERIFED = ['Alfa Slab One', 'Playfair Display', 'Abril Fatface', 'Ultra', 'Libre Baskerville', 'Courier Prime', 'Tinos', 'Instrument Serif', 'DM Mono', 'Cousine', 'Space Mono'];
function cutsOf(m: Measure, words: PkWord[], faces: FontRef[], seed: number, flip: number): Cut[][] {
  const r = rng(seed); let last = -1;
  return words.map((w) => w.cells.map((g) => {
    const uf = r(), ff = r(), us = r(), ur = r(), ud = r(), ux = r(), uy = r(), uo = r(), u = r(), pr = rng(mix(seed, Math.floor(r() * 1e9)));
    // no face twice in a row; a capital I is a bare bar in a face without serifs, and is cut from one that has them
    const s = ff < flip ? g.toLocaleLowerCase('en') : g, first = last < 0 ? Math.floor(uf * faces.length) : (last + 1 + Math.floor(uf * (faces.length - 1))) % faces.length;
    let at = first; if (/^[Il|]$/.test(s)) for (let i = 0; i < faces.length; i++) { const j = (first + i) % faces.length; if (j !== last && SERIFED.includes(faces[j].family)) { at = j; break; } }
    last = at;
    const font = faces[at], f = 0.8 + 0.45 * us, q = m(s, font, 100), k = f / 100;
    const ink = { l: q.left * k, r: q.right * k, a: q.ascent * k, d: q.descent * k }, iw = Math.max(0.02, ink.l + ink.r), ih = Math.max(0.02, ink.a + ink.d), low = ih < LOW * f;
    const h0 = low ? Math.max(0.72 * f, ih) : ih, w0 = Math.max(iw, 0.26), wide = Math.min(1, 1.4 / w0), px = 0.07 + 0.075 * ux + 0.045 * w0 * wide, py = 0.07 + 0.07 * uy + 0.045 * h0;
    // a cutting that holds a whole word is no more turned or out of square, in px, than one of a letter
    const sw = w0 + 2 * px, sh = h0 + 2 * py, rot = (ur * 2 - 1) * 5.6 * wide * DEG, c = Math.cos(rot), n = Math.abs(Math.sin(rot));
    // where the middle of the ink stands on the scrap: a low mark on the line of the letters
    const dip = low ? (ink.a > 0.45 * f ? -(h0 / 2 - ih / 2) : h0 / 2 - ih / 2) : 0;
    return { s, font, f, rot, dy: (ud - 0.5) * 0.12, dip, ink, w: sw, h: sh, ew: sw * c + sh * n, eh: sw * n + sh * c, iw: iw * c + (ih + 2 * Math.abs(dip)) * n, over: uo * 0.22 - 0.07, poly: piecePoly(pr, OUT_OF_SQUARE * wide), u };
  }));
}
/** The middles of the scraps of a word at size 1, its first scrap from 0; two neighbours overlap a little at the most, and no scrap comes on another's letter. */
function lay(cuts: Cut[]): { x: number[]; w: number } {
  const x: number[] = [];
  cuts.forEach((k, i) => {
    if (!i) { x.push(k.ew / 2); return; }
    const p = cuts[i - 1], e = 0.012, o = Math.min(0.14, k.over) * Math.min(p.w, k.w);
    x.push(x[i - 1] + Math.max(p.ew / 2 + k.ew / 2 - o, p.iw / 2 + k.ew / 2 + e, p.ew / 2 + k.iw / 2 + e));
  });
  return { x, w: cuts.length ? x[x.length - 1] + cuts[cuts.length - 1].ew / 2 : 0 };
}
/** A word space: 0.35 of the row's size at the least. */
const SPACE = 0.38;

/**
 * The roles that the scraps take in turn, no two of one colour (on Xerox the spot is the ink), and none of the colour that they lie on; on
 * the sheet itself a scrap may be of its colour, and the letter stands on the sheet then. Fewer than two: the sheet and the second colour too.
 */
function scrapRoles(on: PkRole, P: PartCtx['P']): PkRole[] {
  const under = on === 'ground' ? '' : pkHex(P, on).toLowerCase(), out: PkRole[] = [];
  for (const r of ['paper', 'toner', 'accent', 'ground', 'accent2'] as PkRole[]) if ((r !== 'ground' && r !== 'accent2') || out.length < 2) { const h = pkHex(P, r).toLowerCase(); if (h !== under && !out.some((q) => pkHex(P, q).toLowerCase() === h)) out.push(r); }
  return out.length ? out : ['paper'];
}

/** The rows of a title and its cuttings: geometry alone, the same in every form of every palette, so it is found once for a measure. */
interface Found { rows: ReturnType<typeof rowsOf>; use: PkWord[]; cuts: Cut[][]; lays: { x: number[]; w: number }[]; line: (a: number, b: number) => { w: number; up: number; down: number; s: string }; }
const found = new WeakMap<Measure, Map<string, Found>>();
function findRows(c: PartCtx, o: { words: PkWord[]; ransom: boolean; faces: FontRef[]; seed: number; flip: number; W0: number; h: number; cap: number; gap: number; pad: number; strips: boolean; turned: boolean; rot: boolean; min?: number }): Found {
  let of = found.get(c.m); if (!of) found.set(c.m, of = new Map());
  const key = JSON.stringify([o, c.T.id, c.T.display]); let f = of.get(key);
  if (!f) { if (of.size > 400) of.clear(); of.set(key, f = findNow(c, o)); }
  return f;
}
function findNow(c: PartCtx, { words, ransom, faces, seed, flip, W0, h: H, cap, gap, pad, strips, turned, rot, min }: Parameters<typeof findRows>[1]): Found {
  // a cutting is 0.8 of its row at the least, a scrawled row is all of one size
  const least = ransom ? LETTER_LEAST : 26, { m, T } = c, upW = new Map<number, { w: number; up: number; down: number; s: string }>();
  let use = words, cuts: Cut[][] = [], lays: { x: number[]; w: number }[] = [];
  const line = (a: number, b: number) => { const k = a * 512 + b; let v = upW.get(k); if (!v) { const s = use.slice(a, b).reduce((q, w, i) => q + (i && !w.glue ? ' ' : '') + w.cells.join(''), ''), q = m(s, T.display, 100); upW.set(k, v = { s, w: (q.left + q.right) / 100, up: q.ascent / 100, down: q.descent / 100 }); } return v; };
  const rowInk = (a: number, b: number) => {
    if (!ransom) { const q = line(a, b); return { w: q.w, h: q.up + q.down + (rot ? 0 : 0.05 * q.w) }; }
    let w = 0, h = 0; for (let i = a; i < b; i++) { w += lays[i].w + (i > a && !use[i].glue ? SPACE : 0); for (const k of cuts[i]) h = Math.max(h, k.eh + 2 * Math.abs(k.dy)); }
    return { w, h };
  };
  let rows: ReturnType<typeof rowsOf> = null, less = 0;
  for (;;) {
    upW.clear();
    if (ransom) { cuts = cutsOf(m, use, faces, seed, flip); lays = cuts.map(lay); }
    const tilt = turned ? 0.055 * W0 : 0;
    rows = null;
    for (const most of [5, 9]) { rows = rowsOf(use, (a, b) => { const q = rowInk(a, b); return { w: q.w, h: q.h }; }, { w: W0, h: H - (strips ? 2 * pad : 0), cap, gap: gap + (strips ? 1.6 * pad + tilt : 0), most, min }) ?? rows; if (rows && Math.min(...rows.rows.map((q) => q.size)) >= (most === 5 ? 60 : least)) break; }
    if (rows && Math.min(...rows.rows.map((q) => q.size)) >= least) break;
    // more words than the room holds: the last ones go, and the row of the layer says so
    const one = use.length > 1 ? [] : [...use[0].cells.join('')].filter((q) => q !== '…');
    if (++less >= 60 || (use.length <= 1 && one.length < 3)) break;
    // the last word goes; of the only one its last letters, a word that is one cutting (Arabic) with them
    if (use.length > 1) { const z = use[use.length - 2]; use = [...use.slice(0, -2), { ...z, cells: [...z.cells.filter((q) => q !== '…'), '…'] }]; }
    else { const keep = one.slice(0, Math.max(2, Math.min(one.length - 1, Math.floor(one.length * 0.9)))); use = [{ cells: use[0].cells.length > 1 ? [...keep, '…'] : [keep.join('') + '…'] }]; }
  }
  return { rows: rows && !rows.rows.some((q) => q.size * (ransom ? 0.8 : 1) < PK_MIN.title) ? rows : null, use, cuts, lays, line };
}

interface Set1 { plates: RectItem[]; texts: TextItem[]; }
/** The rows of a title in its room, in the page. */
function title(c: PartCtx, plan: Plan, pk: PkPlan, rm: PkRoom, words: PkWord[], seed: number, lettering: 'ransom' | 'scrawl'): Set1 {
  const { m, P, T, spec } = c, out: Set1 = { plates: [], texts: [] }, r = rng(mix(seed, 0x51)), R = rm.r, ease = plan.size === 'oversize' ? 1 : 0.92, strips = rm.strips === 'all' || (rm.strips === 'scrawl' && lettering === 'scrawl'), turned = rm.strips === 'all';
  const ransom = lettering === 'ransom', faces = ransom ? T.cut ?? [T.display] : [], rtl = isRtl(c.tx.title.v), align = r() < 0.75 !== rtl ? 0 : 1, gap = c.W * (ransom ? 0.01 : 0.022), pad = strips ? Math.min(c.W * 0.02, R.h * 0.045) : 0, W0 = R.w * ease * (turned ? 0.94 : 1) - 2 * pad;
  const dir = r() < 0.5 ? -1 : 1, turns = Array.from({ length: 24 }, () => r()), { rows, use, cuts, lays, line } = findRows(c, { words, ransom, faces, seed, flip: flipOf(spec), W0, h: R.h, cap: pk.cap * (ransom ? 1 : 1.25), gap, pad, strips, turned, rot: !!rm.rot, min: rm.minRows });
  if (!rows) return out;
  // how far a row is turned, whatever it says: a strip 2 to 7 degrees, less where it is long and there are many; a scrawled row at most 3
  const roles = scrapRoles(strips ? 'ground' : rm.on, P), ends: PkRole[] = (['toner', 'accent', 'paper'] as PkRole[]), k0 = Math.floor(r() * 3);
  let n = Math.floor(r() * roles.length), y = 0; const deep: { y: number; h: number }[] = [], tiltOf = (i: number) => (turned ? dir * (2 + 1.6 * turns[i % 24]) : (turns[i % 24] * 2 - 1) * 2.4) * DEG;
  const rects: Item[][] = [], sets: Item[][] = [];
  rows.rows.forEach((q, i) => {
    const S = q.size, w = q.w * S, h = q.h * S, plates: Item[] = [], texts: Item[] = [], on: PkRole = strips ? ends[(i + k0) % 3] : rm.on;
    if (ransom) {
      const mine = strips ? scrapRoles(on, P) : roles, order = Array.from({ length: q.to - q.from }, (_, j) => q.from + j); let x = -w / 2;
      // a script that is read from the right has its first word there
      if (rtl) order.reverse();
      // (the items stay in the order that they are read in)
      const words: [Item[], Item[]][] = [];
      for (const [o, j] of order.entries()) {
        if (o && !use[rtl ? order[o - 1] : j].glue) x += SPACE * S;
        const ps: Item[] = [], ts: Item[] = []; words.push([ps, ts]);
        cuts[j].forEach((k, z) => {
          // three roles in turn, now and then the other way round: never the same twice in a row
          n = (n + (mine.length > 2 && k.u > 0.62 ? 2 : 1)) % mine.length;
          const role = mine[n], cx = x + lays[j].x[z] * S, cy = k.dy * S, px = Math.max(1, Math.floor(S * k.f)), spot = role === 'toner' && k.u < 0.4 ? pkSpot(P, role, px) : null, fill = spot ?? pkInk(P, role, px), v = px / (k.f * 100) * 100;
          const sw = k.w * S, sh = k.h * S;
          ps.push(...moveItems([pkRect(P, { x: -sw / 2, y: -sh / 2, w: sw, h: sh }, role, { poly: k.poly, plate: true, part: 'scrap' })], { x: cx, y: cy, rot: k.rot }));
          ts.push(...moveItems([mkText(m, { slot: 'title', part: `r${i + (rm.part ? 10 : 0)}w${j}c${z}`, font: k.font, size: px, runs: [{ s: k.s, x: ((k.ink.l - k.ink.r) / 2) * v, y: ((k.ink.a - k.ink.d) / 2 + k.dip) * v }], fill, ink: [fill], min: PK_MIN.title, group: 'title' })], { x: cx, y: cy, rot: k.rot }));
        });
        x += lays[j].w * S;
      }
      for (const [ps, ts] of rtl ? words.reverse() : words) { plates.push(...ps); texts.push(...ts); }
    } else {
      const L = line(q.from, q.to), px = Math.floor(S), z = m(L.s, T.display, px), loud = turns[(i + 9) % 24] < 0.3 && !strips ? pkSpot(P, rm.on, px) : null, fill = loud ?? pkInk(P, on, px);
      texts.push(mkText(m, { slot: 'title', part: 'line' + (i + (rm.part ? 10 : 0)), font: T.display, size: px, runs: [{ s: L.s, x: (z.left - z.right) / 2, y: (z.ascent - z.descent) / 2 }], fill, ink: [fill], min: PK_MIN.title, group: 'title' }));
    }
    if (strips) { const inkH = ransom ? h : (line(q.from, q.to).up + line(q.from, q.to).down) * S, sw = w + 2 * pad, sh = inkH + 1.5 * pad; plates.unshift(pkRect(P, { x: -sw / 2, y: -sh / 2, w: sw, h: sh }, on, { poly: piecePoly(rng(mix(seed, 77 + i)), 0.012, { left: 0.016, right: 0.02 }), plate: true, part: 'strip' })); }
    // the turn a scrawled row has room for: 5 in 100 of its width were kept for it
    const inkW = w / S, rot = ransom && !turned ? 0 : rm.rot ? 0 : turned ? tiltOf(i) * Math.min(1, (0.055 * W0) / Math.max(1, w * Math.sin(Math.abs(tiltOf(i))))) : tiltOf(i) * Math.min(1, 0.045 / Math.max(1e-6, Math.sin(Math.abs(tiltOf(i))))) * (inkW > 0 ? 1 : 0);
    const P0 = moveItems(plates, { x: 0, y: 0, rot }), T1 = moveItems(texts, { x: 0, y: 0, rot }), b = boxes([...P0, ...T1]);
    const step = turned && rows!.rows.length > 1 ? i / (rows!.rows.length - 1) : 0, room = R.w - b.w, x0 = R.x + (turned ? Math.max(0, room) * (dir < 0 ? 1 - step : step) : align ? room : 0) - b.x;
    if (i) y += gap * (strips ? 0.7 : 1);
    deep.push({ y, h: b.h });
    rects.push(moveItems(P0, { x: x0, y: y - b.y, rot: 0 })); sets.push(moveItems(T1, { x: x0, y: y - b.y, rot: 0 }));
    y += b.h;
  });
  // the room that is left stands between the rows, a little, and at the free side
  const left = R.h - y, open = rows.rows.length > 1 ? Math.max(0, Math.min(left / (rows.rows.length - 1), c.W * (rm.minRows ? 0.05 : 0.012))) : 0, all = y + open * (rows.rows.length - 1), top = R.y + (rm.v === 'top' ? 0 : rm.v === 'bot' ? R.h - all : (R.h - all) / 2);
  rows.rows.forEach((_, i) => { out.plates.push(...(moveItems(rects[i], { x: 0, y: top + open * i, rot: 0 }) as RectItem[])); out.texts.push(...(moveItems(sets[i], { x: 0, y: top + open * i, rot: 0 }) as TextItem[])); });
  if (rm.rot) { const cx = R.x + R.w / 2, cy = R.y + R.h / 2, turn = (l: Item[]) => moveItems(moveItems(l, { x: -cx, y: -cy, rot: 0 }), { x: cx, y: cy, rot: rm.rot! }); out.plates = turn(out.plates) as RectItem[]; out.texts = turn(out.texts) as TextItem[]; }
  return out;
}
/** The bounds of what is drawn: a strip, a scrap, else the letters. */
const boxes = (items: Item[]): Rect => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const i of items) { const b = bounds(i.quad); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); } return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; };

// ---- the typed words --------------------------------------------------------------------------------------------

interface Piece { h: number; draw(y: number): { plates: RectItem[]; texts: TextItem[] }; }
const typedText = (c: PartCtx, slot: 'subtitle' | 'info' | 'caption', part: string, s: string, font: FontRef, px: number, x: number, y: number, fill: string) => mkText(c.m, { slot, part, font, size: px, runs: [{ s, x, y }], fill, ink: [fill], min: PK_MIN[slot] });

/** The subtitle: a cut strip a line, one under the other, like slips from one sheet. */
function subtitle(c: PartCtx, x: number, w: number, h: number, k: number, role: PkRole, seed: number): Piece | null {
  const p = typedPx(c.W, c.story), font = c.T.text, f = fit(c.m, { text: upper(c.tx.subtitle.v.trim()), font, maxW: w - 2 * p.pad, maxH: h, start: Math.max(22, R0(p.sub * k)), min: 22, lh: 1.5, maxLines: 12, step: 1, force: true, pair: true });
  if (!f) return null;
  const pitch = f.size * 1.5, H = pitch * f.lines.length, fill = pkInk(c.P, role, f.size), r = rng(mix(seed, 0x5b));
  return { h: H, draw: (y) => {
    const plates: RectItem[] = [], texts: TextItem[] = [];
    f.lines.forEach((s, i) => {
      const q = c.m(s, font, f.size), iw = q.left + q.right, sw = Math.min(w, iw + 2 * p.pad), top = y + i * pitch;
      plates.push(pkRect(c.P, { x, y: top, w: sw, h: pitch + (i < f.lines.length - 1 ? 1 : 0) }, role, { poly: [0, 0, 1 - 0.006 * r(), 0, 1 - 0.012 * r(), 1, 0, 1], plate: true, part: 'strip' }));
      texts.push(typedText(c, 'subtitle', 'line' + i, s, font, f.size, x + p.pad + q.left, top + pitch / 2 + (0.7 * f.size) / 2, fill));
    });
    return { plates, texts };
  } };
}
/** The data: a row a pair on one slip, the label, a row of dots, the value; a pair too long for its row stands on two. */
function info(c: PartCtx, x: number, w: number, h: number, k: number, role: PkRole, seed: number): Piece | null {
  const { m } = c, font = c.T.text, p = typedPx(c.W, c.story), pairs = c.tx.info.v.slice(0, 3).filter((q) => q.k.trim() || q.v.trim()), in1 = w - 2 * p.pad, one = (s: string) => upper(s.trim().replace(/\s+/g, ' '));
  // a little smaller before a pair stands on two rows beside others that stand on one
  const start = Math.max(22, R0(p.info * k)), wide = (px: number) => pairs.every((q) => !q.k.trim() || !q.v.trim() || m(one(q.k), font, px).width + m(one(q.v), font, px).width + px * 2.4 <= in1), px = [1, 0.94, 0.88, 0.82, 0.76].map((z) => Math.max(22, R0(start * z))).find(wide) ?? start;
  if (!pairs.length) return null;
  const rows: { kind: 'pair' | 'line'; part: string; a: string; b?: string }[] = [], room = Math.floor(h / (px * 1.5));
  for (const [i, q] of pairs.entries()) {
    const a = one(q.k), b = one(q.v), wa = m(a, font, px).width, wb = m(b, font, px).width;
    if (a && b && wa + wb + px * 2.4 <= in1) { rows.push({ kind: 'pair', part: String(i), a, b }); continue; }
    const most = Math.max(1, Math.floor((room - 0) / pairs.length / (a && b ? 2 : 1)));
    for (const [part, s] of [['label', a], ['value', b]]) if (s) { const f = fit(m, { text: s, font, maxW: in1, maxH: 1e5, start: px, min: px, lh: 1.5, maxLines: most, step: 1, force: true }); if (!f) return null; f.lines.forEach((l, z) => rows.push({ kind: 'line', part: `${part}${i}${z ? '.' + z : ''}`, a: l })); }
  }
  const pitch = px * 1.5, H = rows.length * pitch + 1.4 * p.pad, fill = pkInk(c.P, role, px);
  return { h: H, draw: (y) => {
    const plates: RectItem[] = [pkRect(c.P, { x, y, w, h: H }, role, { poly: piecePoly(rng(mix(seed, 0x1f)), 0.008), plate: true, part: 'strip' })], texts: TextItem[] = [];
    rows.forEach((q, i) => {
      const base = y + 0.7 * p.pad + i * pitch + pitch / 2 + 0.35 * px, A = m(q.a, font, px);
      if (q.kind === 'line') { texts.push(typedText(c, 'info', q.part, q.a, font, px, x + p.pad + A.left, base, fill)); return; }
      const B = m(q.b!, font, px), x1 = x + p.pad + A.left + A.right, x2 = x + w - p.pad - B.left - B.right;
      texts.push(typedText(c, 'info', 'label' + q.part, q.a, font, px, x + p.pad + A.left, base, fill), typedText(c, 'info', 'value' + q.part, q.b!, font, px, x2 + B.left, base, fill));
      // the dots of a typewriter: one a letter's width, on the line
      const d = Math.max(3, R0(px * 0.13)), lead = px * 0.62, n = Math.floor((x2 - x1 - px * 0.9) / lead), from = x2 - px * 0.5 - n * lead;
      if (n > 0) { const L: Rect = { x: from, y: base - d, w: n * lead, h: d }, on = contrast(fill, pkHex(c.P, role)) >= needRatio(px) && fill === c.P.ink ? 'ink' : fill === c.P.ground ? 'ground' : 'paper'; plates.push(pkRect(c.P, L, on, { polys: Array.from({ length: n }, (_, j) => { const a = (j * lead) / L.w, b = (j * lead + d) / L.w; return [a, 0, b, 0, b, 1, a, 1]; }), part: 'leader' })); }
    });
    return { plates, texts };
  } };
}
/** The caption: as typed, small, on a slip as wide as its words. */
function caption(c: PartCtx, x: number, w: number, h: number, k: number, role: PkRole, seed: number): Piece | null {
  const p = typedPx(c.W, c.story), font = c.T.text, pad = p.pad * 0.8, f = fit(c.m, { text: c.tx.caption.v.trim(), font, maxW: w - 2 * pad, maxH: Math.max(1, h - pad), start: Math.max(22, R0(p.cap * k)), min: 22, lh: 1.35, maxLines: 20, step: 1, force: true, pair: true });
  if (!f) return null;
  const H = f.lines.length * f.size * 1.35 + pad, fill = pkInk(c.P, role, f.size);
  return { h: H, draw: (y) => ({ plates: [pkRect(c.P, { x, y, w: Math.min(w, f.width + 2 * pad), h: H }, role, { poly: piecePoly(rng(mix(seed, 0x33)), 0.01), plate: true, part: 'strip' })], texts: [mkText(c.m, { slot: 'caption', part: 'cap', font, size: f.size, runs: f.lines.map((s, i) => { const q = c.m(s, font, f.size); return { s, x: x + pad + q.left, y: y + pad / 2 + (i + 0.5) * f.size * 1.35 + 0.33 * f.size }; }), fill, ink: [fill], min: PK_MIN.caption })] }) };
}
/** The typed layers that are on, one under the other on the left edge of the room, as large as the room allows. */
function typed(c: PartCtx, pk: PkPlan, R: Rect, v: 'top' | 'mid' | 'bot', seed: number): Set1 | null {
  const { tx } = c, has = (s: string) => !!s.trim(), gap = typedPx(c.W, c.story).gap, want = { sub: tx.subtitle.on && has(tx.subtitle.v), info: tx.info.on && tx.info.v.slice(0, 3).some((q) => has(q.k) || has(q.v)), cap: tx.caption.on && has(tx.caption.v) }, n = +want.sub + +want.info + +want.cap;
  if (!n) return { plates: [], texts: [] };
  // the subtitle on another paper than the rest
  const main: PkRole = 'paper', other: PkRole = pk.slip === main ? 'toner' : pk.slip, build = (k: number, share: boolean): (Piece | null)[] => [
    ...(want.sub ? [subtitle(c, R.x, R.w, share ? R.h * 0.34 : 1e5, k, other, seed)] : []), ...(want.info ? [info(c, R.x, R.w, share ? R.h * 0.4 : 1e5, k, main, seed)] : []), ...(want.cap ? [caption(c, R.x, R.w, share ? R.h * 0.2 : 1e5, k, main, seed)] : [])];
  let q: (Piece | null)[] = [], g = gap; const depth = () => q.reduce((t, z) => t + (z?.h ?? 1e6), 0) + (q.length - 1) * g;
  for (const k of [1, 0.94, 0.88, 0.82, 0.76, 0.7, 0.64, 0.58]) { q = build(k, false); g = gap * Math.max(0.4, k * k); if (depth() <= R.h + 0.5) break; }
  if (depth() > R.h + 0.5) {
    // the last resort: each layer keeps to a share of the room and is cut there; what still has no room is left out from the foot up
    q = build(0.58, true).filter(Boolean); g = gap * 0.35;
    while (q.length && depth() > R.h + 0.5) q.pop();
  }
  const all = depth(), out: Set1 = { plates: [], texts: [] };
  let y = q.length ? R.y + (v === 'top' ? 0 : v === 'bot' ? R.h - all : (R.h - all) / 2) : 0;
  for (const z of q) { const d = z!.draw(y); out.plates.push(...d.plates); out.texts.push(...d.texts); y += z!.h + g; }
  return out;
}

function set(c: PartCtx, plan: Plan): Item[] | null {
  const pk = plan.pk; if (!pk) return null;
  const { spec, tx } = c, seed = mix(spec.seeds.type, 0x9a00), lettering = c.T.draws?.includes('cut') ? 'ransom' : 'scrawl', plates: Item[] = [], texts: Item[] = [];
  if (tx.title.on && tx.title.v.trim()) {
    const all = wordsIn(tx.title.v, (s) => phrasesOf(wordsOf(s), 4)), half = Math.ceil(all.length / 2);
    pk.rooms.forEach((rm, i) => {
      const ws = rm.part === undefined ? all : rm.part ? all.slice(half) : all.slice(0, half); if (!ws.length) return;
      // a word is cut in two only where it would be small, or where the page asks for more rows than there are words
      const longest = rm.minRows && ws.length < rm.minRows ? Math.max(2, Math.ceil(ws.reduce((n, w) => n + w.cells.length, 0) / rm.minRows)) : 13;
      const cut = ws.flatMap((w): PkWord[] => { const n = Math.ceil(w.cells.length / longest); if (n < 2) return [w]; const per = Math.ceil(w.cells.length / n); return Array.from({ length: n }, (_, k) => ({ ...w, ...(k ? { br: undefined, glue: true as const } : {}), cells: w.cells.slice(k * per, (k + 1) * per) })).filter((z) => z.cells.length) as PkWord[]; });
      const q = title(c, plan, pk, rm, cut, mix(seed, 3 + i), lettering); plates.push(...q.plates); texts.push(...q.texts);
    });
    if (!texts.length && !c.fallback) return null;
  }
  const t = typed(c, pk, pk.typed, pk.tv, seed); if (t) { plates.push(...t.plates); texts.push(...t.texts); }
  return [...plates, ...texts];
}
/** One more layer of a slot's level, in a room at the foot of the page (spec 8.6): the lead's lettering, paper and rules. */
function solo(c: PartCtx, plan: Plan): Item[] | null {
  const pk = plan.pk!, R = plan.boxes.text, rest = extrasOf(c.spec.text).length, low = pk.extra ? Math.max(c.W * 0.07, (pk.extra.h / Math.max(1, rest)) * 0.9) : R.h, r: Rect = c.tx.title.on ? { ...R, h: Math.min(R.h, low) } : R;
  const items = set(c, { ...plan, size: 'normal', pk: { ...pk, cap: Math.min(pk.cap, c.W * 0.11), rooms: [{ r, on: 'ground', v: 'top', strips: 'scrawl' }], typed: r, tv: 'top' } });
  return !items || !items.some((i) => i.kind === 'text') || items.some((i) => i.kind === 'text' && i.runs.some((q) => q.s.includes('…'))) ? null : items;
}

const letteringName = (v: unknown) => (v === 'ransom' ? 'Cut letters' : 'Scrawl');
export const punkType: TypePart = {
  id: 'punk', min: PK_MIN, levels: PK_LEVELS,
  solo: (plan, slot, room) => soloPlan(plan, slot, room),
  soloFree: ['title', 'subtitle', 'info', 'caption'],
  controls: (q) => { const l = letteringOf(q.spec); return [...((PK_LETTERS[q.scene.frame] ?? []).length > 1 ? [withDrawn(paramChoice('type.lettering', 'Title', PK_LETTERINGS, letteringName), l)] : []), ...(l === 'ransom' ? [withDrawn(paramChoice('type.flip', 'Case', PK_FLIPS, (v) => (Number(v) ? `${Math.round(Number(v) * 100)}% small` : 'Capitals')), flipOf(q.spec))] : []), capControl()]; },
  set: (c, plan) => (plan.solo ? solo(c, plan) : set(c, plan)),
};
