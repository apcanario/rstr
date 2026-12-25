/**
 * Tiles type (spec 8.12, R38): every text layer that is on is one module, set in its tile and nowhere else, in the
 * tile's text colour (ink, or the paper on a deep field). The title in the pairing's condensed display face, upper case
 * unless `type.case` says, left, at the top of its tile, one to four lines of one size (the spine: a word to a line),
 * leading from the layout stream, scaled to the largest size at which every line fits (normal) or 0.7 of it (small),
 * never stretched. Statements in the text serif at their level's size, with a short rule under the first block where a
 * typed line break makes two. A list: rows of key and value, a hairline between rows. A figure: one or two values set
 * very large, a hairline between two, the keys small beneath; where the values cannot be set at 120 px, a list. Nothing
 * under its level's least size (24 px at 1080 for the title); what cannot fit there is shortened with an ellipsis, and the
 * layer is flagged on its row (8.6).
 */
import { drawsNew } from '../../draws';
import { mkRect, mkText } from '../../items';
import type { Measure, Metrics } from '../../measure';
import type { FontRef, Item, Run } from '../../scene';
import { LEVEL_SLOT, pairsOf, stringOf, type InfoPair, type TextLayer } from '../../spec';
import { inkW, wrap, wrapWhole } from '../../text';
import { choice, withDrawn } from '../../controls';
import { spineWords, figureGeometry, FIGURE_SIZE, LIST_SIZE, STATEMENT_SIZE, TILE_MIN, tileColours, titleText } from '../shared/tiles';
import type { LevelSet, LevelSets, TypePart } from '../types';
import type { Rect } from '../../geom';
import { hasJp } from '../../japanese';

/** The levels as the shared placer would read them: Tiles sets every layer itself (`all`), so these are never placed. */
const LV: LevelSet = { font: 'text', upper: false, size: 0.03, min: 24, lh: 1.22, lines: 4, track: 0, from: 'top', align: 'left', plate: 'ground', places: ['head'], over: false };
// (written out, not read from spec.ts: this module may load inside an import cycle through the shared helpers)
export const TILES_LEVELS: LevelSets = { headline: LV, subhead: LV, body: LV, label: LV, caption: LV, data: LV };

/** A block of lines at one size: its lines, their metrics, and its ink height at a line pitch. */
interface Block { px: number; lines: string[]; mt: Metrics[]; h: number; w: number; }
function block(m: Measure, lines: string[], f: FontRef, px: number, lh: number): Block {
  const mt = lines.map((l) => m(l, f, px));
  const h = lines.length ? mt[0].ascent + (lines.length - 1) * lh * px + mt[mt.length - 1].descent : 0;
  return { px, lines, mt, h, w: Math.max(0, ...mt.map(inkW)) };
}
/** The largest size from `hi` down to `lo` at which the text fits w x h in at most `max` lines (or as `split` gives them). */
function largestFit(m: Measure, s: string, f: FontRef, hi: number, lo: number, w: number, h: number, lh: number, max: number, split?: (px: number) => string[]): Block | null {
  for (let px = Math.floor(hi); px >= Math.ceil(lo); px = px > 60 ? Math.floor(px * 0.97) : px - 1) {
    const lines = split ? split(px) : wrap(m, s, f, px, 0, w);
    if (lines.length > max) continue;
    const b = block(m, lines, f, px, lh);
    if (b.w <= w + 1e-6 && b.h <= h + 1e-6) return b;
  }
  return null;
}
/** The text shortened with an ellipsis to fit w x h at px (fewer lines, the last cut), or null. */
function shortFit(m: Measure, s: string, f: FontRef, px: number, w: number, h: number, lh: number, max: number): Block | null {
  let lines = wrap(m, s, f, px, 0, w);
  let cut = false;
  const fitsH = (ls: string[]) => block(m, ls, f, px, lh).h <= h + 1e-6;
  while (lines.length && (lines.length > max || !fitsH(lines))) { lines = lines.slice(0, -1); cut = true; }
  if (!lines.length) return null;
  const short = (l: string, ell: boolean) => {
    let t = ell ? l + '…' : l;
    while (t.length > 1 && inkW(m(t, f, px)) > w) t = t.slice(0, -2).replace(/[\s.,;:—–-]+$/, '') + '…';
    return inkW(m(t, f, px)) <= w ? t : '';
  };
  lines = lines.map((l, i) => short(l, cut && i === lines.length - 1));
  if (lines.some((l) => !l)) return null;
  return block(m, lines, f, px, lh);
}

/** Lines of a block as runs, ink flush left at x, the first line's ink top at y. */
function runsOf(b: Block, x: number, y: number, lh: number): Run[] {
  const asc = b.mt[0]?.ascent ?? 0;
  return b.lines.map((s, i) => ({ s, x: x + b.mt[i].left, y: y + asc + i * lh * b.px }));
}

export const tilesType: TypePart = {
  id: 'tiles', min: { title: 24, subtitle: 24, info: 24, caption: 24 },
  levels: TILES_LEVELS,
  all: true,
  solo: (plan) => plan,
  // spec 10.3 Tiles: the pairing (generated) and the title case
  controls: () => [withDrawn(choice('type.case', 'Case', { at: 'params', key: 'type.case' }, 'type', ['typed', 'upper', 'lower'], (v) => (v === 'upper' ? 'Upper' : v === 'lower' ? 'Lower' : 'As typed')), 'upper')],
  set(c, plan) {
    const tp = plan.tiles;
    // another style's layout (a mix, spec 8.8) gives no tiles: this type cannot hold the text there
    if (!tp) return null;
    const { m, T, W, spec } = c, k = W / 1080, min = TILE_MIN * k, force = true;
    const cols = tileColours(tp.tiles, c.P, spec.seeds.colour);
    const rects: Item[] = [], texts: Item[] = [];
    const display = T.display, serif = T.text, keys = T.labels ?? T.text;
    const kase = spec.params['type.case'];
    tp.tiles.forEach((t, i) => {
      const L = spec.text.find((l) => l.id === t.mod.lid);
      if (!L) return;
      const ink = cols[i].text, I = t.inner, slot = LEVEL_SLOT[L.level];
      const text = (part: string, f: FontRef, px: number, runs: Run[]) => {
        const it = mkText(m, { slot, part, font: f, size: px, runs, fill: ink, ink: [ink], min });
        texts.push({ ...it, lid: L.id, tile: i });
      };
      const hair = (r: Rect) => rects.push({ ...mkRect(r, ink, { part: 'rule' }), tile: i });
      if (I.w <= 0 || I.h <= 0) return;
      if (t.mod.kind === 'title') setTitle(L, I, t.mod.lead && plan.frame === 'spine');
      else if (t.mod.kind === 'statement') setStatement(L, I);
      else if (t.mod.kind === 'list') setList(pairsOf(L), I);
      else setFigure(pairsOf(L), I);

      function setTitle(L: TextLayer, I: Rect, spine: boolean | undefined) {
        const s = titleText(stringOf(L), kase).trim(), lh = tp!.lead;
        const whole = drawsNew(spec, 'layout'), words = spineWords(s, whole);
        const split = spine ? () => words : undefined;
        const hi = Math.min(I.h / 0.7, I.w * 1.2) * c.cap;
        // a new design cuts no Japanese word where a smaller size saves it (item 043)
        const uncut = whole && !spine && hasJp(s) ? largestFit(m, s, display, hi, min, I.w, I.h, lh, 4, (px) => wrapWhole(m, s, display, px, 0, I.w) ?? ['', '', '', '', '']) : null;
        let b = uncut ?? largestFit(m, s, display, hi, min, I.w, I.h, lh, spine ? Math.max(4, words.length) : 4, split);
        if (b && tp!.size === 'small' && b.px * 0.7 >= min) b = block(m, b.lines, display, Math.floor(b.px * 0.7), lh);
        if (!b && force) b = shortFit(m, s, display, min, I.w, I.h, lh, spine ? 99 : 4);
        if (b) text('line0', display, b.px, runsOf(b, I.x, I.y, lh));
      }
      function setStatement(L: TextLayer, I: Rect) {
        // never under its level's least size (review R38 S1): where the words do not fit there, they are shortened at
        // it with an ellipsis and the layer is flagged on its row (8.6)
        const [lo0, hi] = STATEMENT_SIZE[L.level as keyof typeof STATEMENT_SIZE] ?? [24, 28], lo = Math.max(min, lo0 * k);
        const s = stringOf(L).trim(), lh = 1.22;
        const nl = s.indexOf('\n'), two = nl > 0 && s.slice(nl + 1).trim() ? [s.slice(0, nl).trim(), s.slice(nl + 1).trim()] : null;
        if (!two) {
          let b = largestFit(m, s, serif, hi * k, lo, I.w, I.h, lh, 99);
          if (!b && force) b = shortFit(m, s, serif, Math.ceil(lo), I.w, I.h, lh, 99);
          if (b) text('line0', serif, b.px, runsOf(b, I.x, I.y, lh));
          return;
        }
        // two blocks at one size, a short rule between them
        for (let px = Math.floor(hi * k); px >= Math.ceil(lo); px--) {
          const a = block(m, wrap(m, two[0], serif, px, 0, I.w), serif, px, lh), z = block(m, wrap(m, two[1], serif, px, 0, I.w), serif, px, lh);
          const gap = px * 0.55, rule = Math.max(2, px * 0.07);
          if (a.w > I.w || z.w > I.w || a.h + 2 * gap + rule + z.h > I.h) continue;
          text('line0', serif, px, runsOf(a, I.x, I.y, lh));
          hair({ x: I.x, y: I.y + a.h + gap, w: Math.min(I.w, Math.max(px * 2.5, I.w * 0.22)), h: rule });
          text('line1', serif, px, runsOf(z, I.x, I.y + a.h + 2 * gap + rule, lh));
          return;
        }
        // no size holds both: the words as one block
        let b = largestFit(m, s.replace(/\s*\n\s*/g, ' '), serif, hi * k, lo, I.w, I.h, lh, 99);
        if (!b) b = shortFit(m, s.replace(/\s*\n\s*/g, ' '), serif, Math.ceil(lo), I.w, I.h, lh, 99);
        if (b) text('line0', serif, b.px, runsOf(b, I.x, I.y, lh));
      }
      function setList(pairs: InfoPair[], I: Rect) {
        const hi = LIST_SIZE[1];
        // rows of key and value: on one line where both fit (the value set right), else the value under its key
        const tryAt = (px: number, shorten: boolean): boolean => {
          // rows measured by ink (spec 4): each row's height is its words' ascent and descent as set
          const lp = px * 1.3, gap = px * 0.45, hl = Math.max(1.5, 2 * k), rows: { y: number; kv: string; vv: string; one: boolean; end: number; asc: number }[] = [];
          let y = 0;
          for (const [j, p] of pairs.entries()) {
            if (j) y += gap + hl + gap;
            let kv = p.k.trim(), vv = p.v.trim();
            if (shorten) { kv = cut(kv, keys, px, I.w); vv = cut(vv, serif, px, I.w); if ((p.k.trim() && !kv) || (p.v.trim() && !vv)) return false; }
            const km = kv ? m(kv, keys, px) : null, vm = vv ? m(vv, serif, px) : null;
            const kw = km ? inkW(km) : 0, vw = vm ? inkW(vm) : 0;
            if (kw > I.w || vw > I.w) return false;
            const one = !kv || !vv || kw + px + vw <= I.w;
            const asc = one ? Math.max(km?.ascent ?? 0, vm?.ascent ?? 0) : km?.ascent ?? vm?.ascent ?? 0;
            const desc = one ? Math.max(km?.descent ?? 0, vm?.descent ?? 0) : (vm?.descent ?? km?.descent ?? 0);
            const h = asc + desc + (one ? 0 : lp);
            rows.push({ y, kv, vv, one, end: y + h, asc });
            y += h;
          }
          if (y > I.h) return false;
          for (const [j, row] of rows.entries()) {
            const base = I.y + row.y + row.asc;
            if (row.kv) { const mt = m(row.kv, keys, px); text('label' + (j + 1), keys, px, [{ s: row.kv, x: I.x + mt.left, y: base }]); }
            if (row.vv) {
              const mt = m(row.vv, serif, px);
              text('value' + (j + 1), serif, px, [{ s: row.vv, x: row.one && row.kv ? I.x + I.w - mt.right : I.x + mt.left, y: row.one ? base : base + lp }]);
            }
            if (j < rows.length - 1) hair({ x: I.x, y: I.y + row.end + gap, w: I.w, h: hl });
          }
          return true;
        };
        // never under the list's least size (review R38 S1): there the words are shortened and the layer flagged
        const lo = Math.max(min, LIST_SIZE[0] * k);
        for (let px = Math.floor(hi * k); px >= Math.ceil(lo); px--) if (tryAt(px, false)) return;
        tryAt(Math.ceil(lo), true);
      }
      function setFigure(pairs: InfoPair[], I: Rect) {
        // values 120 to 220 px at 1080 (spec 8.12); where they cannot be set at 120 in this tile, the pairs are set as a
        // list (review R38 S1: they used to fall to 24 px)
        const [lo, hi] = FIGURE_SIZE, two = pairs.length > 1, least = Math.ceil(lo * k);
        for (let px = Math.floor(hi * k); px >= least; px = px > least ? Math.max(least, Math.min(px - 1, Math.floor(px * 0.96))) : least - 1) {
          const { kp, gapX, col: colW, gapY } = figureGeometry(I.w, k, two, px);
          // the keys are small and shortened to their column where they must be
          const vals = pairs.map((p) => p.v.trim()), ks = pairs.map((p) => cut(p.k.trim(), keys, kp, colW));
          const vm = vals.map((v) => m(v || ' ', serif, px)), km = ks.map((s) => m(s || ' ', keys, kp));
          if (vm.some((x, j) => vals[j] && inkW(x) > colW) || km.some((x, j) => ks[j] && inkW(x) > colW)) continue;
          const asc = Math.max(...vm.map((x) => x.ascent)), desc = Math.max(...vm.map((x) => x.descent)), kasc = Math.max(...km.map((x) => x.ascent)), kdesc = Math.max(...km.map((x) => x.descent));
          const h = asc + desc + (ks.some(Boolean) ? gapY + kasc + kdesc : 0);
          if (h > I.h) continue;
          pairs.forEach((_, j) => {
            const x0 = I.x + (two ? j * (colW + gapX) : 0);
            if (vals[j]) text('value' + (j + 1), serif, px, [{ s: vals[j], x: x0 + vm[j].left, y: I.y + asc }]);
            if (ks[j]) text('label' + (j + 1), keys, kp, [{ s: ks[j], x: x0 + km[j].left, y: I.y + asc + desc + gapY + kasc }]);
          });
          if (two) hair({ x: I.x + colW + gapX / 2 - Math.max(0.75, k), y: I.y, w: Math.max(1.5, 2 * k), h });
          return;
        }
        setList(pairs, I);
      }
      function cut(s: string, f: FontRef, px: number, w: number): string {
        if (!s || inkW(m(s, f, px)) <= w) return s;
        let t = s;
        while (t.length > 1) { t = t.slice(0, -1); const e = t.replace(/[\s.,;:—–-]+$/, '') + '…'; if (inkW(m(e, f, px)) <= w) return e; }
        return '';
      }
    });
    return [...rects, ...texts];
  },
};
