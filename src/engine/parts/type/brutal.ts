/**
 * Brutalist type (spec 8.3): caption strip between rules, info table, subtitle in an ink bar, the title stretched to
 * fill, one line on a full-bleed accent bar. Every title line spans the full width of its area: where the lines
 * cannot fit the height even at the least stretch, words join onto fewer lines (shared/brutal.ts). The title may read
 * up the edge (plan.titleUp) or be split in two parts (boxes.title2). A panel is drawn as a thick border (boxed).
 */
import { drawsNew } from '../../draws';
import { contrast, firstInk, needRatio } from '../../colour';
import { mix, rng } from '../../rng';
import type { Spec } from '../../spec';
import { paramChoice, withDrawn } from '../../controls';
import type { Rect, Xf } from '../../geom';
import { mkRect, mkText } from '../../items';
import type { Item, TextItem } from '../../scene';
import { fitLine } from '../../text';
import { blockInk, breaksFrom, brutalBlock, brutalFit, brutalLines, brutalMetrics, HEAVY_TRACK, KX_OK, KY_MAX, KY_MIN, type BlockLine } from '../shared/brutal';
import { upper } from '../shared/text';
import type { PartCtx, TypePart } from '../types';
import { allJp, joinWords, wordsOf } from '../../japanese';
import { fitVertical, stretchVertical } from '../../vertical';
import { holdVertical, wholeColumns } from '../shared/vertical';
import { lv, soloPlan } from '../shared/layers';
import type { LevelSets } from '../types';
import { NEO_LEVELS, RAW_LEVELS, neoSet, rawSet, rawTypeOf } from './brutal-dialects';
import { NEO_LAYOUTS, RAW_LAYOUTS } from '../shared/brutal-lists';
import { trackControl, tracked, trackOf } from '../shared/track';
/** Text layers beyond the slots (spec 8.6): upper case, heavy face or mono (8.3), on ground plates. */
export const BRUTAL_LEVELS: LevelSets = {
  headline: lv('display', true, 0.1, 40, 0.92, 3, 0),
  subhead: lv('mono', true, 0.03, 16, 1.15, 2, 0.1),
  body: lv('mono', true, 0.024, 16, 1.3, 5, 0.04),
  label: lv('mono', true, 0.018, 16, 1, 1, 0.12),
  caption: lv('mono', true, 0.018, 16, 1, 1, 0.08, 'bottom'),
  data: lv('display', false, 0.03, 16, 1.2, 1, 0, 'bottom'),
};


/** Brutalist's line fills (spec 8.3, R26; Advanced `type.fill`): solid, outline (alternate lines stroked), split. */
export const LINE_FILLS = ['solid', 'outline', 'split'] as const;
export type LineFill = (typeof LINE_FILLS)[number];
/** How the repeats of the `repeat` layout are drawn (spec 8.3): in outline, in the accent, or in alternating fills. */
export const REPEAT_FILLS = ['outline', 'accent', 'alternate'] as const;
const FILL_SALT = 0x46494c4c;
/**
 * The line fill of a design and its settings, from the type stream (a salted stream of the type seed, so no older draw
 * moves): solid about six rolls in ten, outline and split two each; which lines an outline strokes (every other one,
 * from the first or the second); the stroke's share of the line's height (0.04 to 0.08); where a split cuts the line
 * (0.35 to 0.65 of its height); how repeats are drawn. Advanced `type.fill` wins over the roll.
 */
export function lineFillOf(spec: Pick<Spec, 'seeds' | 'params'>): { fill: LineFill; start: number; frac: number; cut: number; rep: (typeof REPEAT_FILLS)[number] } {
  const r = rng(mix(spec.seeds.type, FILL_SALT)), u = r(), u2 = r(), u3 = r(), u4 = r(), u5 = r();
  const set = spec.params['type.fill'];
  const fill: LineFill = (LINE_FILLS as readonly string[]).includes(String(set)) ? (set as LineFill) : u < 0.6 ? 'solid' : u < 0.8 ? 'outline' : 'split';
  return { fill, start: u2 < 0.5 ? 0 : 1, frac: 0.04 + 0.04 * u3, cut: 0.35 + 0.3 * u4, rep: REPEAT_FILLS[Math.min(2, Math.floor(u5 * 3))] };
}

/**
 * The line fill a Scene draws (spec 8.3, 10.3; review R26 S2): outline where a title line or a repeat is outlined,
 * split where a split line's two parts differ in colour, else solid.
 */
export function drawnFill(scene: { items: Item[] }): LineFill {
  const t = scene.items.filter((i): i is TextItem => i.kind === 'text' && i.slot === 'title');
  if (t.some((i) => i.hollow || i.echoes?.some((e) => e.outline))) return 'outline';
  if (t.some((i) => i.lineFill === 'split' && t.some((j) => j.part === i.part + 's' && j.fill !== i.fill))) return 'split';
  return 'solid';
}

/**
 * The `repeat` layout's block (spec 8.3): the title's lines and r repeats of its first line, stretched together to fill
 * the height A; as many repeats as fill it near no stretch, at least one. The first break that holds them at full width
 * within the stretch range; null where none does (the title is then set alone).
 */
function repeatFit(m: Parameters<typeof blockInk>[0], breaks: string[][], fam: TextItem['font'], A: number, len: number, gap: number, rgap = gap): { lines: string[]; ls: BlockLine[]; ky: number; kx: number; height: number; reps: number; rgap: number } | null {
  for (const lines of breaks) {
    const b = blockInk(m, lines, fam, len, gap), h0 = b.ls[0].h;
    for (let r = Math.max(1, Math.round((A - b.ink - b.gaps) / (h0 + rgap))); r >= 1; r--) {
      const ky = (A - b.gaps - r * rgap) / (b.ink + r * h0);
      if (ky < KY_MIN) continue;
      const k = Math.min(KY_MAX, ky);
      return { lines, ls: b.ls, ky: k, kx: 1, height: (b.ink + r * h0) * k + b.gaps + r * rgap, reps: r, rgap };
    }
  }
  return null;
}

const MIN = { title: 40, subtitle: 16, info: 16, caption: 16 };
/** The most an outline (spec 8.3: 0.04 to 0.08 of the line's height) may run in its thicker direction. */
export const STROKE_MAX = 0.08;
/**
 * An outline's world width on a line h px tall scaled sx by sy (Retouch (from R26) item 4): a canvas stroke under an
 * uneven scale is thicker one way by the ratio of the scales (up to 1.9 to 1 here), so the thinner way takes the fill's
 * share of the height, less where the thicker way would pass STROKE_MAX of it. The stretch range (0.55 to 1.9) keeps the
 * thinner way at 0.08 / 1.9 = 0.042 of the height or more.
 */
export const evenStroke = (frac: number, h: number, sx: number, sy: number): number =>
  Math.max(2, Math.min(frac * h, (STROKE_MAX * h) / (Math.max(sx, sy) / Math.min(sx, sy))));

/**
 * A vertical title (spec 8.11) in the box: the largest columns that fit at no stretch, then stretched to fill the box
 * (`stretchVertical`, 0.55 to 1.9 one way over the other), against its right edge and at the title's side; in ink.
 */
function vertTitle(c: PartCtx, box: Rect, side: 'top' | 'bottom'): TextItem | null {
  const { m, T, P, W } = c;
  const v = fitVertical(m, { text: c.tx.title.v, font: T.display, maxW: box.w, maxH: box.h, start: Math.min(box.h, W * 0.5) * c.cap, min: MIN.title, maxCols: 4, short: true, whole: wholeColumns(c.spec) });
  if (!v) return null;
  // never wider than tall (a column stretched wider reads as a row): down 1 to 1.9 times across
  const f = stretchVertical(v, box.w, box.h, 1, KY_MAX);
  const ox = box.x + box.w - f.width, oy = side === 'bottom' ? box.y + box.h - f.height : box.y;
  return mkText(m, { slot: 'title', part: 'block', font: T.display, size: f.size, vertical: f.cols, runs: f.runs.map((r) => ({ ...r, x: r.x + ox, y: r.y + oy })), fill: P.ink, ink: [P.ink], min: MIN.title });
}

/**
 * The ink of a title line on the accent bar, at its drawn size `px` (spec 5): ink, or ground where the accent is the
 * ink, at the ratio that size needs. A line set to the full width in a wide face can draw under the large-text size,
 * where 3:1 is not enough and 4.5:1 is asked (R21; review R21 M4).
 */
export function barInk(P: { ink: string; ground: string; accent: string }, px: number): string {
  return firstInk(P.accent === P.ink ? [P.ground, P.ink] : [P.ink, P.ground], [P.accent], needRatio(px));
}

export const brutalType: TypePart = {
  levels: BRUTAL_LEVELS,
  levelsOf: { heavy: BRUTAL_LEVELS, raw: RAW_LEVELS, neo: NEO_LEVELS },
  // Raw sets its title in the pairing's plain face, bold where it has one (spec 6, 8.3): fetched only where Raw is drawn
  rolesOf: { raw: ['plain', 'plainBold'] },
  // a second headline is a second full-width block of title lines (8.3), at its own unstretched height where the room
  // allows; no accent bar (one hot line per page); a second subtitle, table or caption strip as the slot's own row
  solo(plan, slot, room, _region, c) {
    // Raw and Neo set a second layer of a slot's level by their own rules in its room, without the page's furniture
    // (rules, frames, the graphic cards, the billboard, the window's room)
    if (plan.dialect === 'raw' || plan.dialect === 'neo') {
      let r = room;
      if (slot === 'info' && plan.dialect === 'raw') {
        const n = Math.max(1, c.tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim()).length);
        r = { ...r, h: Math.min(r.h, n * Math.round(c.W * 0.06)) };
      }
      return soloPlan(plan, slot, r, { rules: undefined, frames: undefined, cards: undefined, bill: undefined, titleRoom: undefined, emphasis: -1, frame: plan.dialect === 'raw' ? 'document' : 'cards', ...(plan.dialect === 'neo' ? { infoAs: 'table' as const } : {}) });
    }
    // the rows' own measure (inside a boxed page's border), not the whole text area
    const X = plan.boxes.caption ?? plan.boxes.subtitle ?? plan.boxes.info ?? (plan.titleUp ? undefined : plan.boxes.title);
    let r = X ? { ...room, x: X.x, w: X.w } : room;
    if (slot === 'title') {
      const lines = brutalLines(c.tx.title.v, drawsNew(c.spec, 'layout')), b = blockInk(tracked(c.m, trackOf(c.spec, HEAVY_TRACK)), lines, c.T.display, r.w, plan.gutter);
      r = { ...r, h: Math.min(r.h, b.ink + b.gaps) };
    } else if (slot === 'info') {
      const n = Math.max(1, c.tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim()).length);
      r = { ...r, h: Math.min(r.h, n * Math.round(c.W * 0.066)) };
    } else if (slot === 'subtitle') r = { ...r, h: Math.min(r.h, Math.round(c.W * 0.078)) };
    // the page's own furniture stays with the page: no crop, no repeats, no grid borders for a second layer (R26)
    return soloPlan(plan, slot, r, { emphasis: -1, titleSide: 'top', boxes: { text: r, [slot]: r }, crop: undefined, frames: undefined, frame: plan.frame === 'repeat' || plan.frame === 'wall' ? 'title-top' : plan.frame });
  },
  soloFree: ['title'],
  id: 'brutal', min: MIN,
  // spec 10.3 Type: the line fill (Brutalist Heavy, R26), where a title is drawn; it shows the fill the design draws
  // the fill shown as drawn is the one the Scene draws (review R26 S2): a split whose parts are alike, or an outline
  // fill that outlined nothing, is drawn solid
  controls: ({ scene, spec }) => {
    const titled = scene.items.some((i) => i.kind === 'text' && i.slot === 'title');
    // Raw: the title's case (spec 10.3, the case decision of 27 Nov 2026) and the underline; Neo sets its own type
    if (RAW_LAYOUTS.includes(scene.frame)) return titled ? [
      withDrawn(paramChoice('type.case', 'Case', ['typed', 'upper', 'lower'], (v) => (v === 'upper' ? 'Upper' : v === 'lower' ? 'Lower' : 'As typed')), 'typed'),
      // the underline where the layout sets the title in lines it can underline (not `clash`)
      ...(scene.frame === 'clash' ? [] : [withDrawn(paramChoice('type.underline', 'Underline', ['on', 'off'], (v) => (v === 'on' ? 'On' : 'Off')), rawTypeOf(spec).under ? 'on' : 'off')]),
    ] : [];
    if (NEO_LAYOUTS.includes(scene.frame)) return [];
    // tracking where the title is set in lines across (a vertical Japanese title is set in columns, spec 8.11)
    const across = scene.items.some((i) => i.kind === 'text' && i.slot === 'title' && !i.vertical);
    return titled
    ? [withDrawn(paramChoice('type.fill', 'Fill', LINE_FILLS, (v) => ({ solid: 'Solid', outline: 'Outline', split: 'Split' })[String(v)] ?? String(v)), drawnFill(scene)), ...(across ? [trackControl(HEAVY_TRACK)] : [])]
    : [];
  },
  set(c, plan) {
    if (plan.dialect === 'raw') return rawSet(c, plan);
    if (plan.dialect === 'neo') return neoSet(c, plan);
    const { W, H, spec, m, P, T } = c, tx = c.tx, force = c.fallback, B = plan.boxes;
    const { R, ms } = brutalMetrics(W), gap = plan.gutter;
    // a slot with text the layout gave no row cannot be held by this candidate
    const pairs = tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim());
    const wants = { caption: tx.caption.on && !!tx.caption.v.trim(), info: tx.info.on && pairs.length > 0, subtitle: tx.subtitle.on && !!tx.subtitle.v.trim(), title: tx.title.on && !!tx.title.v.trim() };
    // the wall's strip holds every slot but the title (spec 8.3, R26)
    const inStrip = (s: keyof typeof wants) => !!B.strip && s !== 'title';
    if (!force && (Object.keys(wants) as (keyof typeof wants)[]).some((s) => wants[s] && !B[s] && !inStrip(s))) return null;
    // the fallback under another style's layout (spec 8.8): a slot it gave no row gets one from the text area,
    // caption at its head, info and the subtitle at its foot, and the title keeps what is left
    if (force && !B.strip && (['caption', 'info', 'subtitle'] as const).some((s) => wants[s] && !B[s])) {
      const X = B.text, own = { ...B };
      let y0 = X.y, y1 = X.y + X.h;
      if (wants.caption && !own.caption) { own.caption = { x: X.x, y: y0, w: X.w, h: R + ms * 2.1 + R / 2 }; y0 += own.caption.h + gap; }
      if (wants.info && !own.info) { const h = pairs.length * Math.round(W * 0.066); own.info = { x: X.x, y: y1 - h, w: X.w, h }; y1 -= h + R * 1.4; }
      if (wants.subtitle && !own.subtitle) { const h = Math.round(W * 0.078); own.subtitle = { x: X.x, y: y1 - h, w: X.w, h }; y1 -= h + gap; }
      if (own.title) { const t0 = Math.max(own.title.y, y0), t1 = Math.min(own.title.y + own.title.h, y1); own.title = { ...own.title, y: t0, h: Math.max(0, t1 - t0) }; }
      return brutalType.set(c, { ...plan, boxes: own }, []);
    }
    const fam = T.display, mono = T.mono;
    const rects: Item[] = [], texts: TextItem[] = [];
    if (B.panel) {
      // the boxed page: a thick border
      const { x, y, w, h } = B.panel, t = R;
      for (const r of [{ x, y, w, h: t }, { x, y: y + h - t, w, h: t }, { x, y, w: t, h }, { x: x + w - t, y, w: t, h }]) rects.push(mkRect(r, P.ink));
    }
    if (B.strip) {
      // the wall's strip (spec 8.3): a rule, a row of mono for each slot (caption with the format tag, subtitle, the
      // table's pairs on one line), a rule
      const { x, y, w, h } = B.strip, rows = (['caption', 'subtitle', 'info'] as const).filter((s) => wants[s]);
      const rowH = (h - R) / Math.max(1, rows.length);
      rects.push(mkRect({ x, y, w, h: R / 2 }, P.ink), mkRect({ x, y: y + h - R / 2, w, h: R / 2 }, P.ink));
      for (const [i, slot] of rows.entries()) {
        const base = y + R / 2 + rowH * i + rowH * 0.5 + ms * 0.36;
        const tag = slot === 'caption' && !plan.solo ? 'RSTR/' + spec.format : '', tagW = tag ? m(tag, mono, ms).width : 0;
        const words = slot === 'caption' ? tx.caption.v : slot === 'subtitle' ? tx.subtitle.v : pairs.map((p) => [p.k, p.v].filter((x) => x.trim()).join(' ')).join(' / ');
        const f = fitLine(m, upper(words), mono, ms, MIN[slot], w - tagW - (tag ? ms * 2 : 0), 0.08, force);
        if (!f) { if (!force) return null; continue; }
        texts.push(mkText(m, { slot, part: slot === 'caption' ? 'line0' : 'row', font: mono, size: f.size, tracking: f.tracking, runs: [{ s: f.lines[0], x, y: base }], fill: P.ink, ink: [P.ink], min: MIN[slot] }));
        if (tag) texts.push(mkText(m, { slot: 'caption', part: 'tag', font: mono, size: ms, runs: [{ s: tag, x: x + w - tagW, y: base }], fill: P.ink, ink: [P.ink], min: MIN.caption }));
      }
    }
    if (B.caption) {
      const { x, y, w } = B.caption;
      rects.push(mkRect({ x, y, w, h: R }, P.ink));
      // the format tag marks the page once: a second caption strip (spec 8.6) has none
      const tag = plan.solo ? '' : 'RSTR/' + spec.format, tagW = tag ? m(tag, mono, ms).width : 0;
      const cf = fitLine(m, upper(tx.caption.v), mono, ms, MIN.caption, w - tagW - ms * 2, 0.08, force);
      if (!cf) { if (!force) return null; }
      const base = y + R + ms * 1.45;
      if (cf) texts.push(mkText(m, { slot: 'caption', part: 'line0', font: mono, size: cf.size, tracking: cf.tracking, runs: [{ s: cf.lines[0], x, y: base }], fill: P.ink, ink: [P.ink], min: MIN.caption }));
      if (tag) texts.push(mkText(m, { slot: 'caption', part: 'tag', font: mono, size: ms, runs: [{ s: tag, x: x + w - tagW, y: base }], fill: P.ink, ink: [P.ink], min: MIN.caption }));
      rects.push(mkRect({ x, y: y + R + ms * 2.1, w, h: R / 2 }, P.ink));
    }
    if (B.info) {
      const { x, w } = B.info, rh = B.info.h / pairs.length, yb = B.info.y, lab = Math.min(ms, Math.round(rh * 0.42));
      for (const [i, it] of pairs.entries()) {
        const ry = yb + i * rh;
        rects.push(mkRect({ x, y: ry, w, h: i ? R / 2 : R }, P.ink));
        if (it.k.trim()) {
          const l = fitLine(m, upper(it.k), mono, lab, MIN.info, w * 0.28, 0.08, force);
          if (!l) { if (!force) return null; }
          else texts.push(mkText(m, { slot: 'info', part: 'label' + i, font: mono, size: l.size, tracking: l.tracking, runs: [{ s: l.lines[0], x, y: ry + rh * 0.66 }], fill: P.ink, ink: [P.ink], min: MIN.info }));
        }
        if (it.v.trim()) {
          // the value's caps stay under the row's rule, measured (tiny rows: the screen layout)
          const room = rh * 0.74 - (i ? R / 2 : R) - 3;
          let start = Math.round(rh * 0.62), v = fitLine(m, upper(it.v), fam, start, MIN.info, w * 0.7, 0, force);
          while (v && v.metrics[0].ascent > room && start > MIN.info) { start = Math.max(MIN.info, Math.floor(start * room / v.metrics[0].ascent)); v = fitLine(m, upper(it.v), fam, start, MIN.info, w * 0.7, 0, force); if (start === MIN.info) break; }
          if (!v) { if (!force) return null; }
          else {
            const mt = v.metrics[0];
            texts.push(mkText(m, { slot: 'info', part: 'value' + i, font: fam, size: v.size, runs: [{ s: v.lines[0], x: x + w - mt.right, y: ry + rh * 0.74 }], fill: P.ink, ink: [P.ink], min: MIN.info }));
          }
        }
      }
      rects.push(mkRect({ x, y: B.info.y + B.info.h - R / 2, w, h: R / 2 }, P.ink));
    }
    if (B.subtitle) {
      const { x, y: yb, w, h: bh } = B.subtitle;
      const s = fitLine(m, upper(tx.subtitle.v), mono, Math.round(bh * 0.4), MIN.subtitle, w - bh * 0.6, 0.1, force);
      if (!s) { if (!force) return null; }
      else {
        rects.push(mkRect({ x, y: yb, w, h: bh }, P.ink, { plate: true }));
        const ink = firstInk([P.ground, P.accent], [P.ink], needRatio(s.size));
        texts.push(mkText(m, { slot: 'subtitle', part: 'bar', font: mono, size: s.size, tracking: s.tracking, runs: [{ s: s.lines[0], x: x + bh * 0.3, y: yb + bh * 0.5 + s.size * 0.36 }], fill: ink, ink: [ink], min: MIN.subtitle }));
      }
    }
    // an all-Japanese title set vertically (spec 8.11, `layout.vertical`): columns right to left, stretched to fill the
    // title's area as the lines across do (8.3: within the stretch range), set against its right edge; one part, so a
    // split layout's second part stays empty. The fallback sets one with no room for its columns across, as any title
    const vt = B.title && wants.title && plan.vertical && allJp(tx.title.v) ? vertTitle(c, B.title, plan.titleSide) : null;
    if (vt) texts.push(vt);
    else if (B.title && wants.title && plan.vertical && allJp(tx.title.v) && holdVertical(c)) return null;
    if (B.title && wants.title && !vt) {
      // the title's tracking: every measure of its lines reads it, and each line item carries it at its size of 200
      const tk = trackOf(spec, HEAVY_TRACK), tm = tracked(m, tk), tr200 = tk * 200;
      const up = !!plan.titleUp, hot = plan.emphasis, crop = plan.crop, wall = plan.frame === 'wall';
      const whole = drawsNew(spec, 'layout'), all = brutalLines(tx.title.v, whole), typed = upper(tx.title.v).includes('\n');
      // the line fill (spec 8.3, R26) and, in `repeat`, how the repeats are drawn: one fill other than solid at most
      const LF = lineFillOf(spec);
      // a split line is not set over a photo: the plate a photo puts under one part would carry the other (spec 8.9)
      let fill: LineFill = LF.fill === 'split' && spec.photo ? 'solid' : LF.fill, rep = LF.rep;
      const repeat = plan.frame === 'repeat' && !up && !B.title2 && !plan.solo;
      // every decision that shapes an item is the same in every palette form (9.3: the colour seed moves no box): a
      // split fill takes solid repeats; the accent repeats are in ink where the accent does not read on the ground
      const accentShows = contrast(P.accent, P.ground) >= 1.5;
      if (repeat && fill === 'split' && rep !== 'accent') rep = 'accent';
      // an outline fill always outlines something (review R26 S2): in `repeat` the first line carries the repeats, so
      // they are drawn alternately outlined where they would all be solid
      if (repeat && fill === 'outline' && rep === 'accent') rep = 'alternate';
      // the parts of the title: one, or two where the layout splits it (the first half of the lines on top)
      const n1 = B.title2 ? Math.ceil(all.length / 2) : all.length;
      const parts: { box: Rect; lines: string[]; side: 'top' | 'bottom' }[] = [{ box: B.title, lines: all.slice(0, n1), side: B.title2 ? 'bottom' : plan.titleSide }];
      if (B.title2 && all.length > n1) parts.push({ box: B.title2, lines: all.slice(n1), side: 'top' });
      let idx = 0, count = 0;
      type Fit = ReturnType<typeof brutalFit> & { reps?: number; rgap?: number; xs?: number[]; y0?: number; pitch?: number };
      const set: { box: Rect; f: Fit; side: 'top' | 'bottom' }[] = [];
      for (const p of parts) {
        // up the edge the lines run along the strip's height and stack across its width
        const len = up ? p.box.h : p.box.w, A = up ? p.box.w : p.box.h;
        if (A < MIN.title * 1.2) { if (!force) return null; continue; }
        const breaks = breaksFrom(p.lines, typed, whole);
        // a side crop sets the lines wider than the box by up to its share; a top or bottom crop sets the block taller
        const side = crop && (crop.side === 'left' || crop.side === 'right'), end = crop && !side;
        const lenF = side ? len / (1 - crop!.s) : len, AF = end ? A / (1 - crop!.s) : A;
        let f: Fit = (repeat && repeatFit(tm, breaks, fam, A, len, gap)) || brutalFit(tm, breaks, fam, AF, lenF, gap);
        // an outlined repeat reaches its whole stroke past its glyphs (an outside stroke, review R26 S1): the repeats
        // leave the last one that room at the foot, and are spaced by the gap and a stroke each side
        if (repeat && f.reps && rep !== 'accent') {
          for (let i = 0; i < 2 && f.reps; i++) {
            const h0 = f.ls[0].h * f.ky, over = Math.max(2, LF.frac * h0) * Math.max(1, f.ky) + 2;
            f = repeatFit(tm, [f.lines], fam, A - over, len, gap, gap + 2 * over) ?? f;
          }
        }
        // a candidate keeps every line at full width; only the fallback narrows them, and shortens the longest
        // line (then drops the last one) until every line is at least the minimum size
        if (f.kx < KX_OK && !force) return null;
        const smallest = (q: typeof f) => Math.min(...q.ls.map((o) => 200 * o.s * Math.min(1, q.ky)));
        let lines = f.lines;
        for (let guard = 0; force && smallest(f) < MIN.title && guard < 200; guard++) {
          const widest = f.ls.reduce((a, o) => (o.s < a.s ? o : a));
          const words = wordsOf(widest.l.replace(/…$/, ''));
          if (words.length > 1) lines = lines.map((l) => (l === widest.l ? joinWords(words.slice(0, -1)) + '…' : l));
          else if (widest.l.replace(/…$/, '').length > 3) lines = lines.map((l) => (l === widest.l ? widest.l.replace(/…$/, '').slice(0, -1) + '…' : l));
          else if (lines.length > 1) lines = lines.slice(0, -1);
          else break;
          f = { lines, ...brutalBlock(tm, lines, fam, AF, lenF, gap) };
        }
        if (side) {
          // each line loses at most the crop's share at its side, and at most 0.3 of the glyph at that end (its ink alone; kerning and side bearings in the line move it, so not 0.4) (spec 8.3:
          // at least 60% of every glyph's width stays on the canvas): it is set to reach the far margin from past the edge
          const xs: number[] = [];
          for (const o of f.ls) {
            const ch = crop!.side === 'left' ? o.l[0] : o.l[o.l.length - 1], g = tm(ch, fam, 200), lineInk = lenF / o.s;
            const si = Math.max(0, Math.min(crop!.s, (0.3 * (g.left + g.right)) / lineInk));
            const L = len / (1 - si), k = L / lenF;
            o.s *= k; o.h *= k;
            xs.push(crop!.side === 'left' ? p.box.x + len - L : p.box.x);
          }
          f = { ...f, xs, height: f.ls.reduce((a, o) => a + o.h * f.ky, 0) + gap * (f.ls.length - 1) };
        }
        if (end) {
          // the block runs past the canvas's top or bottom by what it is taller than its box, at most the crop's share
          // (a block shorter than its box is cut by the same share: it sits against the edge it is cut by)
          const off = crop!.s * f.height;
          f = { ...f, y0: crop!.side === 'top' ? p.box.y - off : p.box.y + A - f.height + off };
        }
        if (wall && f.ls.length > 1 && f.height < A) f = { ...f, pitch: gap + (A - f.height) / (f.ls.length - 1) };
        else if (wall && f.height < A) f = { ...f, y0: p.box.y + (A - f.height) / 2 };
        set.push({ box: p.box, f, side: p.side });
        count += f.ls.length;
      }
      // one line on the accent bar; none in `repeat`, whose first line carries its repeats
      const hotAt = count && hot >= 0 && !repeat ? hot % count : -1;
      for (const { box, f, side } of set) {
        const len = up ? box.h : box.w, A = up ? box.w : box.h;
        const xf: Xf | undefined = up ? { x: box.x, y: box.y + box.h, rot: -Math.PI / 2 } : undefined;
        const ox = up ? 0 : box.x, oy = up ? 0 : box.y, pitch = f.pitch ?? gap;
        let ty = f.y0 ?? oy + (side === 'bottom' ? A - f.height : 0);
        const reps = f.reps ?? 0;
        f.ls.forEach((o, li) => {
          const h = o.h * f.ky, on = idx === hotAt, lx = f.xs ? f.xs[li] : ox;
          // the accent bar bleeds off the canvas both ways, however the page is turned
          // up the edge it stops short of the caption strip above the title, where there is one
          // (its far end, up the page) and of the subtitle bar under it (its near end)
          const far = up && B.caption ? gap / 2 : 2 * (W + H), near = up && B.subtitle ? gap / 2 : 2 * (W + H);
          if (on) rects.push(mkRect({ x: ox - near, y: ty - gap / 2, w: len + near + far, h: h + gap }, P.accent, { plate: true, xf }));
          // the line's ink on the bar meets the ratio of its drawn size (spec 5, barInk)
          const px = 200 * o.s * Math.min(1, f.ky), ink = on ? barInk(P, px) : P.ink, under = on ? P.accent : P.ground;
          const group = reps ? 'title-repeat' : undefined;
          // the repeats of the first line (spec 8.3 `repeat`): part of its item, as echoes, down the rest of the area
          const echoes = reps && li === 0 ? Array.from({ length: reps }, (_, k) => {
            const rg = f.rgap ?? gap, yk = f.height - reps * (h + rg) + rg + k * (h + rg);
            const outline = rep === 'outline' || (rep === 'alternate' && k % 2 === 0) || (fill === 'outline' && rep === 'alternate');
            const w = evenStroke(LF.frac, h, f.ls[0].s, f.ls[0].s * f.ky);
            return outline ? { dx: 0, dy: yk, paint: ink, outline: w } : { dx: 0, dy: yk, paint: rep === 'accent' && accentShows ? P.accent : ink };
          }) : undefined;
          // alternate lines from the first or the second; a one-line title is outlined (review R26 S2)
          const outline = fill === 'outline' && (idx % 2 === LF.start || count === 1) && !(reps && li === 0);
          const sx = o.s, sy = o.s * f.ky;
          if (outline) {
            // stroked, not filled, the stroke 0.04 to 0.08 of the line's height, outside the contours (review R26 S1)
            // and inside the line's own box: the glyphs are narrowed and shortened by the stroke each side
            const wv = evenStroke(LF.frac, h, sx, sy), lw = wv / Math.min(sx, sy), ex = lw * sx, ey = lw * sy;
            const mt = tm(o.l, fam, 200), inkW = (mt.left + mt.right) * sx;
            const kx = Math.max(0.5, (inkW - 2 * ex) / inkW), kv = Math.max(0.5, (h - 2 * ey) / h);
            const sx2 = sx * kx, sy2 = sy * kv;
            // the narrowing moves the two scales a little: the thicker way is held to 0.08 of the height again
            const w2 = Math.min((ex * Math.min(sx2, sy2)) / sx2, (ey * Math.min(sx2, sy2)) / sy2, (STROKE_MAX * h) / (Math.max(sx2, sy2) / Math.min(sx2, sy2)));
            texts.push(mkText(m, {
              slot: 'title', part: 'line' + idx, font: fam, size: 200, tracking: tr200, xf, hollow: true, lineFill: 'outline',
              runs: [{ s: o.l, x: lx + ex + o.left * sx2, y: ty + ey + o.asc * sy2, sx: sx2, sy: sy2 }],
              fill: ink, stroke: { paint: ink, width: w2 }, ink: [ink], min: MIN.title, ...(group ? { group } : {}),
            }));
          } else {
            const run = { s: o.l, x: lx + o.left * sx, y: ty + o.asc * sy, sx, sy };
            // the second colour: the first of accent, ink and ground that reads on what is behind the line; where none
            // does the line's own ink (both parts drawn alike: the items are the same in every palette form, 9.3)
            const second = fill === 'split' ? [P.accent, P.ink, P.ground].find((c2) => c2 !== ink && contrast(c2, under) >= needRatio(px)) ?? ink : undefined;
            if (second) {
              // cut level at the design's height, the two parts in two colours, in register (spec 8.3)
              const cut = ty + h * LF.cut, wide = { x: lx - len, w: len * 3 };
              const g2 = group ?? 'split' + idx;
              texts.push(mkText(m, { slot: 'title', part: 'line' + idx, font: fam, size: 200, tracking: tr200, xf, runs: [run], clip: { ...wide, y: ty - h, h: cut - (ty - h) }, fill: ink, ink: [ink], min: MIN.title, group: g2, lineFill: 'split', ...(echoes ? { echoes } : {}) }));
              texts.push(mkText(m, { slot: 'title', part: 'line' + idx + 's', font: fam, size: 200, tracking: tr200, xf, runs: [run], clip: { ...wide, y: cut, h: ty + 2 * h - cut }, fill: second, ink: [second], min: MIN.title, group: g2, lineFill: 'split' }));
            } else {
              texts.push(mkText(m, {
                slot: 'title', part: 'line' + idx, font: fam, size: 200, tracking: tr200, xf, runs: [run],
                fill: ink, ink: [ink], min: MIN.title, ...(group ? { group } : {}), ...(echoes ? { echoes } : {}),
              }));
            }
          }
          ty += h + pitch;
          idx++;
        });
      }
    }
    // the exposed grid's borders (spec 8.3 `cells`), over the cells' graphics and the accent bar
    for (const r of plan.frames ?? []) {
      const t = Math.max(3, Math.round(R / 2));
      for (const b of [{ x: r.x, y: r.y, w: r.w, h: t }, { x: r.x, y: r.y + r.h - t, w: r.w, h: t }, { x: r.x, y: r.y, w: t, h: r.h }, { x: r.x + r.w - t, y: r.y, w: t, h: r.h }]) rects.push(mkRect(b, P.ink));
    }
    return [...rects, ...texts];
  },
};
