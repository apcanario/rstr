/**
 * De Stijl type (spec 8.14, R34): each text layer is set in its field and nowhere else, flush left at the top, in the first
 * of ink and ground that reads there. The title in the display face, upper case by rule, one to four lines at the largest
 * size that the room takes; in a tall field a quarter turn, reading upward. Every other layer in the text face as typed:
 * a subhead 1.4 to 2 times the text size and bold, body, label and caption at the text size, data in rows with a hairline
 * between them. Layers of one field lie under each other. Where the real face needs more room than the words were given,
 * the small text shrinks first, to 22 px at 1080; what still does not fit is shortened, and its row is flagged (8.6).
 */
import { drawsNew } from '../../draws';
import { needRatio } from '../../colour';
import { hasJp } from '../../japanese';
import type { Xf } from '../../geom';
import { mkRect, mkText } from '../../items';
import type { Measure } from '../../measure';
import type { FontRef, Item, Run } from '../../scene';
import { LEVEL_SLOT, pairsOf, stringOf, type TextLayer } from '../../spec';
import { fit, inkW, wrap } from '../../text';
import { DS_GAP, DS_MIN, fieldFills, innerOf, upperOf } from '../shared/destijl';
import type { LevelSet, LevelSets, TypePart } from '../types';

/** The levels as the shared placer would read them: De Stijl sets every layer itself (`all`), so these are never placed. */
const LV: LevelSet = { font: 'text', upper: false, size: 0.027, min: DS_MIN, lh: 1.28, lines: 4, track: 0, from: 'top', align: 'left', plate: 'ground', places: ['head'], over: false };
export const DESTIJL_LEVELS: LevelSets = { headline: LV, subhead: LV, body: LV, label: LV, caption: LV, data: LV };

/** One layer set at a size: its depth, and what draws it with its top at y. */
interface Set { h: number; ok: boolean; draw: (y: number) => void; }

export const destijlType: TypePart = {
  id: 'destijl', min: { title: DS_MIN, subtitle: DS_MIN, info: DS_MIN, caption: DS_MIN },
  levels: DESTIJL_LEVELS,
  all: true,
  solo: (plan) => plan,
  set(c, plan) {
    // another style's layout (a mix, spec 8.8) has no fields: this type cannot hold the text there
    if (!plan.ds) return null;
    const ds = plan.ds;
    const { m, T, W, spec } = c, k = W / 1080, min = DS_MIN * k, fills = fieldFills(ds, c.P, spec.seeds.colour), bold = T.label ?? T.text, rules: Item[] = [], out: Item[] = [];
    // the title first: no other text is set as large as it (a long word can be small), so a subhead stays under 0.7 of it
    const order = ds.fields.map((f, i) => ({ f, i })).sort((a, b) => Number(!!b.f.lead) - Number(!!a.f.lead));
    // the pitch of its lines: by the height of the face's capitals, which is 0.54 em in one and 0.8 in another
    const caps = m('H', T.display, 100).ascent / 100, jp = spec.text.some((l) => l.level === 'headline' && hasJp(stringOf(l))), pitch = Math.max((1.24 + (ds.lead - 0.94) * 0.8) * caps, jp ? 1.04 : 0);
    let sub = ds.sub;
    order.forEach(({ f, i }) => {
      if (f.hold !== 'text') return;
      const I = innerOf(f.r, ds.pad, c.story), ls = f.lids.map((id) => spec.text.find((l) => l.id === id)).filter((l): l is TextLayer => !!l);
      if (I.w <= 0 || I.h <= 0) return;
      const text = (L: TextLayer, part: string, font: FontRef, px: number, runs: Run[], xf?: Xf) => {
        const ink = fills[i].ink(needRatio(px / k));
        out.push({ ...mkText(m, { slot: LEVEL_SLOT[L.level], part, font, size: px, runs, xf, fill: ink, ink: [ink], min }), lid: L.id });
      };
      const title = f.lead ? ls[0] : undefined, small = f.lead ? ls.slice(1) : ls, gap = DS_GAP * ds.text;
      if (title && f.up) {
        // reading upward: the line runs from the foot of the field to its head, the first line at the left
        const b = titleFit(m, upperOf(stringOf(title)), T.display, I.h, I.w, c.cap, pitch, min, drawsNew(c.spec, 'layout'));
        if (b) { text(title, 'line0', T.display, b.size, b.lines.map((s, j) => ({ s, x: b.metrics[j].left, y: b.asc + j * pitch * b.size })), { x: I.x, y: I.y + I.h, rot: -Math.PI / 2 }); capSub(b.size); }
        return;
      }
      // the small text first, as large as the design's sizes where the field holds it; the title takes what is left
      const least = title ? Math.min(I.h * 0.4, 60 * k) + 1.6 * ds.text : 0, room = I.h - least, x = I.x;
      let sets: Set[] = [];
      const largest = () => { for (let s = 1; ; s = Math.max(min / ds.text, s * 0.95)) { sets = small.map((L) => setting(L, s)); if ((sets.every((q) => q.ok) && depth() <= room) || s <= min / ds.text) return; } };
      largest();
      // the title's size is known now: where it makes the subhead smaller, the small text is set again
      const was = sub, b0 = title ? lines() : null;
      if (b0) capSub(b0.size);
      if (sub !== was) largest();
      function lines() { return titleFit(m, upperOf(stringOf(title!)), T.display, I.w, I.h - (sets.length ? depth() + 1.6 * ds.text : 0), c.cap, pitch, min, drawsNew(c.spec, 'layout')); }
      function depth() { return sets.reduce((h, q) => h + q.h, 0) + Math.max(0, sets.length - 1) * gap; }
      // still too much: the layers from the last are shortened to the room that the ones before them leave
      if (sets.some((q) => !q.ok) || depth() > room) {
        let left = room;
        sets = small.map((L, j) => { const later = small.length - j - 1, q = setting(L, min / ds.text, Math.max(0, left - later * (gap + min * 1.3))); left -= q.h + gap; return q; });
      }
      let y = I.y;
      if (title) {
        const b = lines();
        if (b) { text(title, 'line0', T.display, b.size, b.lines.map((s, j) => ({ s, x: x + b.metrics[j].left, y: y + b.asc + j * pitch * b.size }))); y += b.height + 1.6 * ds.text; }
      }
      for (const q of sets) { q.draw(y); y += q.h + gap; }

      /** A layer at the share `s` of the design's sizes; with `to`, shortened to that depth. */
      function setting(L: TextLayer, s: number, to?: number): Set {
        if (L.level === 'data') return rows(L, Math.max(min, ds.text * s), to);
        const head = L.level === 'headline', font = head ? T.display : L.level === 'subhead' ? bold : T.text, lh = head ? pitch : 1.28;
        // a subhead that stands one word to a line reads as a list: down to the text size it is set smaller until two words meet
        const oneWord = (z0: number) => {
          const n = words.split(/\s+/).length, low = Math.max(min, ds.text * Math.min(1, s));
          if (!ds.second || L.level !== 'subhead' || n < 3) return z0;
          let z = z0;
          while (z > low && wrap(m, words, font, z, 0, I.w).length >= n) z = Math.max(low, z * 0.94);
          return wrap(m, words, font, z, 0, I.w).length < n ? z : z0;
        };
        const px = Math.max(min, (head || L.level === 'subhead' ? Math.max(sub * s, Math.min(sub, 1.4 * min)) : ds.text * s)), words = head ? upperOf(stringOf(L)) : stringOf(L).trim();
        const floor = head || L.level === 'subhead' ? Math.ceil(Math.min(sub, 1.4 * min)) : min, size = to === undefined ? oneWord(px) : floor, lines = wrap(m, words, font, size, 0, I.w), mt = lines.map((l) => m(l, font, size));
        const h = (mt[0]?.ascent ?? 0) + (lines.length - 1) * lh * size + (mt[mt.length - 1]?.descent ?? 0), ok = mt.every((q) => inkW(q) <= I.w);
        if (to === undefined || (ok && h <= to)) return { h, ok, draw: (y) => text(L, 'line0', font, size, lines.map((l, j) => ({ s: l, x: x + mt[j].left, y: y + mt[0].ascent + j * lh * size }))) };
        const at = (z: number) => fit(m, { text: words, font, maxW: I.w, maxH: to, start: z, min: z, lh, maxLines: 99, force: true }), b = to > 0 ? at(floor) ?? at(min) : null;
        return b && b.lines.length ? { h: b.height, ok: true, draw: (y) => text(L, 'line0', font, b.size, b.lines.map((l, j) => ({ s: l, x: x + b.metrics[j].left, y: y + b.asc + j * lh * b.size }))) } : { h: 0, ok: true, draw: () => undefined };
      }
      /** Rows of label and value, the values on one edge, a hairline in ink between two rows; where one row is too wide, the value goes under its label. */
      function rows(L: TextLayer, px: number, to?: number): Set {
        const hair = Math.max(1.5, 2 * k), air = px * 0.42, ps = pairsOf(L).map((p) => ({ k: p.k.trim(), v: p.v.trim() }));
        const short = (s: string, font: FontRef, w: number) => { let t = s; while (t.length > 1 && inkW(m(t, font, px)) > w) t = t.slice(0, -2).replace(/[\s.,;:—–-]+$/, '') + '…'; return t; };
        const cells = ps.map((p) => ({ k: to === undefined ? p.k : short(p.k, T.text, I.w), v: to === undefined ? p.v : short(p.v, bold, I.w) })).map((p) => ({ ...p, km: p.k ? m(p.k, T.text, px) : null, vm: p.v ? m(p.v, bold, px) : null }));
        const key = Math.max(0, ...cells.map((q) => (q.km ? inkW(q.km) : 0))), col = key ? key + px : 0, wide = cells.some((q) => q.vm && col + inkW(q.vm) > I.w), ok = cells.every((q) => (!q.km || inkW(q.km) <= I.w) && (!q.vm || inkW(q.vm) <= I.w));
        const up = Math.max(0, ...cells.flatMap((q) => [q.km?.ascent ?? 0, q.vm?.ascent ?? 0])), low = Math.max(0, ...cells.flatMap((q) => [q.km?.descent ?? 0, q.vm?.descent ?? 0]));
        const hs = cells.map((q) => up + low + (wide && q.km && q.vm ? 1.25 * px : 0)), all = (n: number) => hs.slice(0, n).reduce((a, b) => a + b, 0) + Math.max(0, n - 1) * (2 * air + hair);
        let n = cells.length;
        if (to !== undefined) while (n > 0 && all(n) > to) n--;
        return { h: all(n), ok, draw: (y0) => {
          let y = y0;
          cells.slice(0, n).forEach((q, j) => {
            const last = j === n - 1 && n < cells.length, under = wide && q.km && q.vm, from = wide ? 0 : col, v = last ? short(q.v + '…', bold, I.w - from) : q.v;
            if (q.km) text(L, `label${j + 1}`, T.text, px, [{ s: q.k, x: x + q.km.left, y: y + up }]);
            if (q.vm) text(L, `value${j + 1}`, bold, px, [{ s: v, x: x + from + q.vm.left, y: y + up + (under ? 1.25 * px : 0) }]);
            y += hs[j] + air;
            if (j < n - 1) { rules.push(mkRect({ x, y, w: I.w, h: hair }, fills[i].ink(3), { part: 'rule' })); y += hair + air; }
          });
        } };
      }
    });
    function capSub(px: number) { sub = Math.max(min, Math.min(sub, 0.7 * px)); }
    return [...rules, ...out];
  },
};

/** The largest size at which a title fits a room in one to four lines; at the least size, shortened. */
function titleFit(m: Measure, s: string, font: FontRef, w: number, h: number, cap: number, lh: number, min: number, whole: boolean) {
  const word = Math.max(1, ...s.split(/\s+/).map((q) => inkW(m(q, font, 100)))), start = Math.max(min, Math.min((w / word) * 100, h / Math.max(0.3, m(s, font, 100).ascent / 100)) * cap);
  return h > 0 && s ? fit(m, { text: s, font, maxW: w, maxH: h, start, min, lh, maxLines: 4, force: true, whole }) : null;
}
