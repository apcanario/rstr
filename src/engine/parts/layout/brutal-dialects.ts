/**
 * Brutalist layouts in the dialects of R27 (spec 8.3): Raw and Neo, three layouts each. Heavy's are in ./brutal.ts,
 * which picks the dialect (`brutalDialectOf`) and calls `brutalDialectPlan` for the six here.
 *
 * Each plan reads the layout stream in its own fixed order (layout, transform, tilt angle, the size class,
 * then twelve draws of its own), so the type seed never moves a graphic and the colour seed moves nothing (9.3). Every
 * depth is estimated from the words alone (`estLines`), never a face.
 *
 * - Raw (no tilt, a quarter turn about one roll in six): `document` (one column in reading order, full-width rules
 *   between the parts, the foot empty or one graphic), `frames` (the page tiled by bordered boxes on a grid of 2 to 4
 *   columns, a layer in a box, the others free), `clash` (the title's longest word huge, everything else at text size
 *   butted under it).
 * - Neo (a tilt of the whole about one roll in six, no quarter turn): `cards` (three to six cards stacked and overlapping
 *   down the page, the title's the largest), `window` (one window over most of the page with the title in it, smaller
 *   windows on its lower corners, a graphic card behind a top corner), `billboard` (the title huge on a full-bleed accent
 *   field, the other layers on cards at the foot).
 */
import { drawsNew } from '../../draws';
import { bleed, frameFor, type Frame } from '../frame';
import { basePlan, type PartCtx, type Plan, type SizeClass, type Transform } from '../types';
import type { Rect } from '../../geom';
import type { Dialect } from '../../spec';
import { cardIn, estLines, neoMetrics, rawMetrics } from '../shared/brutal-dialects';
import { NEO_LAYOUTS, NEO_OUTLINE, NEO_SHADOW, RAW_COLS, RAW_LAYOUTS } from '../shared/brutal-lists';
import { turnOdds } from '../../energy';
import { bare, clashWords, joinWords } from '../../japanese';
import { uprightFor } from '../shared/vertical';

type Role = 'accent' | 'accent2' | 'accent3' | 'ground';

const has = (tx: PartCtx['tx']) => ({
  title: tx.title.on && !!tx.title.v.trim(), sub: tx.subtitle.on && !!tx.subtitle.v.trim(), cap: tx.caption.on && !!tx.caption.v.trim(),
  pairs: tx.info.on ? tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim()).length : 0,
});

interface Start { name: string; transform: Transform; size: SizeClass; k: number[]; fr: Frame; pg: Rect; M: number; gap: number; top: number; bot: number; x0: number; iw: number; plan: Plan; }

/** The shared start: the layout, the transform, the size class, twelve draws, the frame and the text area. */
function start(c: PartCtx, list: string[], dialect: Dialect, turns: 'quarter' | 'tilt'): Start {
  const { W, H, spec, story } = c, prm = spec.params;
  const ul = c.rf(), ut = c.rf(), ua = c.rf();
  const p = spec.pick.layout, name = p && list.includes(p) ? p : list[Math.floor(ul * list.length)];
  let transform: Transform = ut < turnOdds(1 / 6, spec) ? turns : 'none';
  const pt = prm['layout.transform'];
  if (pt === 'none' || pt === turns) transform = pt;
  transform = uprightFor(c, transform);
  // the size class from the stream itself, not a candidate's: every candidate (and the fallback) keeps the same boxes, so
  // a pairing that needs a later candidate moves no graphic (9.3); later candidates set the title smaller (c.cap)
  const us = c.rf();
  let size: SizeClass = us < 2 / 3 ? 'normal' : 'oversize';
  if (prm['layout.size'] === 'normal' || prm['layout.size'] === 'oversize') size = prm['layout.size'] as SizeClass;
  const k = Array.from({ length: 12 }, () => c.rf());
  const deg = (ua < 0.5 ? -1 : 1) * (9 + 5 * ((ua * 2) % 1));
  const fr = frameFor(transform, deg, W, H, story), pg = fr.page;
  const mkv = prm['layout.margin'], mg = typeof mkv === 'number' && Number.isFinite(mkv) ? Math.max(0.5, Math.min(1.5, mkv)) : 1;
  const M = Math.round(W * 0.045 * mg), gap = Math.round(W * 0.02);
  // with marks on (spec 7.2), a free strip at the canvas's top and bottom edges (the sides on a quarter turn), as Heavy keeps
  const mk = spec.marks !== 'off' && !(story && transform === 'none') ? Math.round(W * 0.04) : 0;
  const sideMk = transform === 'quarter' ? mk : 0, endMk = transform === 'quarter' ? 0 : mk;
  const top = (transform === 'none' ? (story ? c.top : M) : M) + endMk;
  const bot = (transform === 'none' ? (story ? c.bot : H - M - c.keep) : pg.h - M - c.keep) - endMk;
  const x0 = M + sideMk, iw = pg.w - 2 * M - 2 * sideMk;
  const plan = basePlan(name, pg, M);
  plan.transform = transform;
  plan.xf = fr.xf;
  plan.dialect = dialect;
  plan.gutter = gap;
  plan.size = size;
  plan.titleSide = 'top';
  plan.boxes = { text: { x: x0, y: top, w: iw, h: bot - top } };
  return { name, transform, size, k, fr, pg, M, gap, top, bot, x0, iw, plan };
}
const finishG = (s: Start, g: Rect | null) => { if (g) s.plan.boxes.graphic = s.transform !== 'none' ? bleed(g, s.pg, s.fr.canvas) : g; return s.plan; };

// ---------------------------------------------------------------------------------------------------------------
// Raw

/** Raw's title area: the least height it takes (a line of the least title size, set solid). */
const RAW_TITLE_FLOOR = (W: number) => W * 0.12;

function raw(c: PartCtx): Plan {
  const s = start(c, RAW_LAYOUTS, 'raw', 'quarter'), { W } = c, { k, plan, x0, iw, top, bot, gap } = s;
  const B = plan.boxes, h = has(c.tx);
  const border = 2 + Math.min(4, Math.floor(k[0] * 5));
  plan.border = border;
  const { ts, pad, rw, rh, capH } = rawMetrics(W, border);
  // Raw has no tilt and no oversize as Heavy has it, no fill, no crop, no cut-ins of the Heavy kind
  plan.inert = ['layout.crop', 'layout.cropBy', 'graphics.cut', 'graphics.second', 'graphics.cutShape', 'type.fill'];
  if (s.name !== 'frames') plan.inert.push('layout.cols');
  const subLines = (w: number) => Math.min(3, estLines(c.tx.subtitle.v, ts, w));
  const share = s.size === 'oversize' ? 0.8 : 0.5 + 0.16 * k[1];
  // the height the title's words need at the least title size, set solid (an estimate from the words, never a face)
  const tNeed = h.title ? Math.ceil(estLines(c.tx.title.v, W * 0.1, iw, 0.58) * W * 0.1 * 0.95 + W * 0.1 * 0.4) : 0;
  if (s.name === 'document') {
    const rules: Rect[] = [];
    let y = top;
    // with Marks full (spec 7.2) the title's underline bar may sit over the title: the caption leaves it a row of its own
    const capGap = c.spec.marks === 'full' ? Math.round(W * 0.055) : gap;
    if (h.cap) { rules.push({ x: x0, y, w: iw, h: rw }); y += rw + pad; B.caption = { x: x0, y, w: iw, h: capH }; y += capH + capGap; }
    const subH = h.sub ? Math.ceil(subLines(iw) * ts * 1.3) + 4 : 0, tabH = h.pairs * rh;
    const after = (h.sub ? rw + pad + subH + gap : 0) + (h.pairs ? rw + pad + tabH + gap : 0);
    const area = bot - y - after;
    let foot = area;
    if (h.title) {
      let th = Math.max(Math.min(area, Math.max(tNeed, RAW_TITLE_FLOOR(W) * 1.5)), area * share);
      foot = area - th - gap;
      if (foot < W * 0.12) { th = area; foot = 0; }
      B.title = { x: x0, y, w: iw, h: th };
      y += th + gap;
    }
    if (h.sub) { rules.push({ x: x0, y, w: iw, h: rw }); y += rw + pad; B.subtitle = { x: x0, y, w: iw, h: subH }; y += subH + gap; }
    if (h.pairs) {
      rules.push({ x: x0, y, w: iw, h: rw }); y += rw + pad;
      const tw = Math.round(iw * (0.62 + 0.38 * k[2]));
      B.info = { x: k[3] < 0.7 ? x0 : x0 + iw - tw, y, w: tw, h: tabH }; y += tabH + gap;
    }
    plan.rules = rules;
    let g: Rect | null = null;
    if (bot - y >= W * 0.12) {
      const gw = Math.round(iw * (0.5 + 0.5 * k[4]));
      g = { x: k[5] < 0.5 ? x0 : x0 + iw - gw, y, w: gw, h: bot - y };
    }
    return finishG(s, g);
  }
  if (s.name === 'frames') {
    const pc = Number(c.spec.params['layout.cols']);
    const n = RAW_COLS.includes(pc) ? pc : RAW_COLS[Math.floor(k[6] * 3)];
    const cw = iw / n, X = (i: number) => x0 + i * cw;
    const frames: Rect[] = [], free: Rect[] = [];
    const ins = (r: Rect, d = border / 2 + pad): Rect => ({ x: r.x + d, y: r.y + d, w: r.w - 2 * d, h: r.h - 2 * d });
    let y = top;
    const row = (hh: number, span: number, right: boolean): { main: Rect; rest: Rect | null } => {
      const c0 = right ? n - span : 0;
      const main = { x: X(c0), y, w: span * cw, h: hh };
      const rest = span < n ? { x: right ? x0 : X(span), y, w: (n - span) * cw, h: hh } : null;
      return { main, rest };
    };
    const capRowH = capH + 2 * pad + border;
    const spanSub = Math.min(n, Math.ceil(n / 2) + Math.floor(k[7] * (n - Math.ceil(n / 2) + 1)));
    const subH = h.sub ? Math.ceil(subLines(spanSub * cw - 2 * pad - border) * ts * 1.3) + 2 * pad + border + 4 : 0;
    const spanInfo = Math.min(n, Math.max(Math.ceil(n * 0.6), Math.ceil(n / 2) + Math.floor(k[8] * n)));
    const infoH = h.pairs * rh;
    const fixed = (h.cap ? capRowH : 0) + subH + infoH;
    const area = bot - top - fixed;
    let th = 0, foot = area;
    if (h.title) {
      th = Math.max(Math.min(area, Math.max(tNeed + 2 * pad + border, RAW_TITLE_FLOOR(W) * 1.5)), area * (s.size === 'oversize' ? 0.72 : 0.42 + 0.14 * k[1]));
      foot = area - th;
      if (foot < W * 0.12) { th = area; foot = 0; }
    }
    if (h.cap) {
      // the caption is one line of mono: as many columns as its words need at text size, at least
      const want = Math.ceil((c.tx.caption.v.trim().length * ts * 0.62 + 2 * pad + border) / cw - 1e-9);
      const span = Math.min(n, Math.max(want, n === 2 ? 1 : 1 + Math.floor(k[9] * (n - 1))));
      const r = row(capRowH, span, k[10] < 0.4);
      frames.push(r.main); B.caption = ins(r.main);
      if (r.rest) { frames.push(r.rest); free.push(r.rest); }
      y += capRowH;
    }
    if (h.title) { const t = { x: x0, y, w: iw, h: th }; frames.push(t); B.title = ins(t); y += th; }
    if (h.sub) {
      const r = row(subH, spanSub, k[11] < 0.5);
      frames.push(r.main); B.subtitle = ins(r.main);
      if (r.rest) { frames.push(r.rest); free.push(r.rest); }
      y += subH;
    }
    if (h.pairs) {
      // the table's own cells are bordered (the type part): its box is the frame
      const r = row(infoH, spanInfo, k[10] >= 0.4);
      B.info = r.main;
      if (r.rest) { frames.push(r.rest); free.push(r.rest); }
      y += infoH;
    }
    if (foot > 0 && bot - y > 1) {
      // the foot row: one to n boxes on the grid
      const m = 1 + Math.floor(k[4] * n);
      let c0 = 0;
      for (let i = 0; i < m; i++) {
        const span = i === m - 1 ? n - c0 : Math.max(1, Math.round((n - c0) / (m - i) + (k[5] - 0.5)));
        if (span <= 0) break;
        const r = { x: X(c0), y, w: span * cw, h: bot - y };
        frames.push(r); free.push(r);
        c0 += span;
        if (c0 >= n) break;
      }
    }
    plan.frames = frames;
    plan.module = cw;
    plan.cols = n;
    // the graphic's box is the largest free box; the others take the ground, the ink, a graphic or a placeholder
    const inset = (r: Rect): Rect => ({ x: r.x + border / 2, y: r.y + border / 2, w: r.w - border, h: r.h - border });
    const order = free.filter((r) => r.w > W * 0.06 && r.h > W * 0.06).sort((a, b) => b.w * b.h - a.w * a.h);
    if (order.length) { plan.cells = order.slice(1).map(inset); return finishG(s, inset(order[0])); }
    return plan;
  }
  // clash: the longest word at the largest size the width takes, every other layer at text size butted under it
  const atTop = k[3] < 0.7;
  const words = clashWords(c.tx.title.v.trim(), drawsNew(c.spec, 'layout'));
  const longest0 = words.reduce((a, w) => (bare(w).length > bare(a).length ? w : a), '');
  const rest = joinWords(words.filter((w, i) => i !== words.indexOf(longest0)));
  const area = bot - top;
  const Hb = h.title ? Math.min(W * 0.62, area * (s.size === 'oversize' ? 0.46 : 0.3 + 0.08 * k[1])) : 0;
  let stack = 0;
  if (h.title && rest) stack += Math.min(4, estLines(rest, ts, iw)) * ts * 1.25;
  if (h.sub) stack += subLines(iw) * ts * 1.3;
  if (h.pairs) stack += h.pairs * rh;
  // the caption under its rule (spec 8.3)
  if (h.cap) stack += capH + rawMetrics(W, border).rw + 2;
  stack = Math.ceil(stack + ts);
  const bh = Math.min(area, Hb + stack);
  const region = { x: x0, y: atTop ? top : bot - bh, w: iw, h: bh };
  if (h.title) B.title = region;
  if (h.sub) B.subtitle = region;
  if (h.pairs) B.info = region;
  if (h.cap) B.caption = region;
  plan.titleSide = atTop ? 'top' : 'bottom';
  plan.titleRoom = { x: x0, y: region.y, w: iw, h: Hb };
  const free = area - bh - gap;
  return finishG(s, free >= W * 0.12 ? { x: x0, y: atTop ? region.y + bh + gap : top, w: iw, h: free } : null);
}

// ---------------------------------------------------------------------------------------------------------------
// Neo

function neo(c: PartCtx): Plan {
  const s = start(c, NEO_LAYOUTS, 'neo', 'tilt'), { W } = c, { k, plan, x0, iw, top, bot, gap } = s;
  const B = plan.boxes, h = has(c.tx), prm = c.spec.params;
  const num = (key: string, R: { min: number; max: number }, u: number) => { const v = prm[key]; return Math.round((typeof v === 'number' && Number.isFinite(v) ? Math.max(R.min, Math.min(R.max, v)) : R.min + (R.max - R.min) * u) * W / 1080); };
  const o = num('layout.outline', NEO_OUTLINE, k[0]), S = num('layout.shadow', NEO_SHADOW, k[1]);
  const dx = k[2] < 0.5 ? -S : S, dy = S;
  plan.neo = { o, thin: Math.max(3, Math.round(o / 2)), dx, dy };
  plan.inert = ['layout.crop', 'layout.cropBy', 'layout.size', 'layout.cols', 'graphics.cut', 'graphics.second', 'graphics.cutShape', 'type.fill', 'type.case'];
  const { ms, sts, pad, rh, bar } = neoMetrics(W);
  const C = (F: Rect) => cardIn(F, o, dx, dy);
  const extra = o + S, g2 = Math.round(gap * 1.2);
  // the roles of the text cards other than the title's (the dominant accent on the largest), turned by the stream
  const others: Role[] = (['accent2', 'accent3', 'ground'] as Role[]);
  const rot = Math.floor(k[3] * 3), roleAt = (i: number) => others[(i + rot) % 3];
  plan.infoAs = k[4] < 0.55 ? 'window' : 'table';
  plan.capAs = k[5] < 0.6 ? 'pill' : 'tag';
  const capH = Math.round(ms * 2.2) + extra;
  const capW = Math.min(iw * 0.8, Math.round(c.tx.caption.v.trim().length * ms * 0.66 + 2 * pad + ms * 2.2) + extra);
  const subW = (f: number) => Math.round(iw * f);
  const subH = (w: number) => Math.ceil(Math.min(3, estLines(c.tx.subtitle.v, sts, w - extra - 2 * pad, 0.64)) * sts * 1.25) + 2 * pad + extra;
  if (s.name === 'window') plan.infoAs = 'window';
  const infoH = (plan.infoAs === 'window' ? bar : 0) + h.pairs * rh + 2 * pad + extra;
  const cards: { r: Rect; role: Role }[] = [];
  const roles: Plan['roles'] = {};
  let ri = 0;
  const textCard = (slot: 'subtitle' | 'info' | 'caption', F: Rect) => { B[slot] = C(F); roles[slot] = roleAt(ri++); };
  const gcard = (F: Rect, role: Role) => { if (F.w >= W * 0.12 + extra && F.h >= W * 0.12 + extra) cards.push({ r: C(F), role }); };
  let y = top;
  if (s.name === 'cards') {
    if (h.cap) { const F = { x: k[6] < 0.5 ? x0 : x0 + iw - capW, y, w: capW, h: capH }; textCard('caption', F); y += capH + g2; }
    let sw = subW(0.58 + 0.24 * k[7]), sH = h.sub ? subH(sw) : 0;
    const iwi = Math.round(iw * (0.6 + 0.26 * k[8])), iH = h.pairs ? infoH : 0;
    let rows = (h.sub ? sH + g2 : 0) + (h.pairs ? iH + g2 : 0);
    // where stacking them leaves the title too little, the subtitle and the info share one row, side by side
    const minT = W * 0.24 + extra, pair = !!(h.sub && h.pairs) && bot - y - rows < minT;
    const half = Math.round(iw * 0.49);
    if (pair) { sw = half; sH = subH(half); rows = Math.max(sH, iH) + g2; }
    const avail = bot - y - rows;
    // a row of graphic cards at the foot where the page is tall enough; the title keeps the most
    const footH = avail > W * 0.75 ? Math.round(avail * (0.22 + 0.14 * k[9])) : 0;
    const Ht = avail - (footH ? footH + g2 : 0);
    if (h.title) { B.title = C({ x: x0, y, w: iw, h: Ht }); roles.title = 'accent'; y += Ht + g2; }
    else if (Ht > W * 0.12) { gcard({ x: x0, y, w: iw, h: Ht }, 'accent'); y += Ht + g2; }
    const side = (F: Rect, wT: number, right: boolean) => {
      // a graphic card beside a narrower text card, under it by up to a third of its own width, reaching up under the
      // card above by up to a third of its own height
      const free = iw - wT, ov = Math.round(free * 0.3), gw = free + ov;
      if (free < W * 0.16) return;
      const up = Math.round(Math.min(F.h / 3, g2 + o));
      gcard({ x: right ? x0 : x0 + iw - gw, y: F.y - up, w: gw, h: F.h + up }, roleAt(ri + cards.length + 1));
    };
    if (pair) {
      const right = k[10] < 0.5, rowH = Math.max(sH, iH);
      textCard('subtitle', { x: right ? x0 + iw - half : x0, y, w: half, h: sH });
      textCard('info', { x: right ? x0 : x0 + iw - half, y, w: half, h: iH });
      y += rowH + g2;
    } else {
      if (h.sub) { const right = k[10] < 0.5; const F = { x: right ? x0 + iw - sw : x0, y, w: sw, h: sH }; side(F, sw, right); textCard('subtitle', F); y += sH + g2; }
      if (h.pairs) { const right = k[10] >= 0.5; const F = { x: right ? x0 + iw - iwi : x0, y, w: iwi, h: iH }; side(F, iwi, right); textCard('info', F); y += iH + g2; }
    }
    if (footH) {
      const two = k[11] < 0.5 && iw > W * 0.6, gw = two ? Math.round(iw * (0.45 + 0.1 * k[9])) : iw;
      gcard({ x: x0, y, w: gw, h: bot - y }, roleAt(ri + cards.length));
      if (two) gcard({ x: x0 + gw - Math.round(gw / 4), y: y + Math.round((bot - y) * 0.2), w: iw - gw + Math.round(gw / 4), h: Math.round((bot - y) * 0.8) }, roleAt(ri + cards.length + 2));
    }
    // three to six cards in all; the title's the largest
    const textN = Object.keys(roles).length;
    while (cards.length && textN + cards.length > 6) cards.pop();
    const A = (r: Rect) => r.w * r.h, TA = B.title ? A(B.title) : Infinity;
    for (let i = cards.length - 1; i >= 0; i--) if (A(cards[i].r) > TA) cards.splice(i, 1);
  } else if (s.name === 'window') {
    if (h.cap) { const F = { x: k[6] < 0.5 ? x0 : x0 + iw - capW, y, w: capW, h: capH }; textCard('caption', F); y += capH + g2; }
    // the small windows on the big one's lower corners, over it by a third of their height
    const both = h.sub && h.pairs, sw = both ? Math.round(iw * 0.49) : Math.round(iw * (0.56 + 0.2 * k[7]));
    const sH = h.sub ? subH(sw) : 0, iH = h.pairs ? infoH : 0, small = Math.max(sH, iH);
    // the graphic card behind a top corner of the big window
    const gs = Math.round(Math.min(iw * 0.3, (bot - y) * 0.22) * (0.8 + 0.2 * k[8])), left = k[9] < 0.5;
    // where the corner card would leave the title less than three lines at its least size, the window takes the corner;
    // it takes it too where the card is under the least a graphic card may be (gcard), so the window never moves aside
    // for a card that is not drawn (review R27 S3)
    const roomAt = (e0: number) => bot - y - e0 - small - bar - o - 2 * pad;
    const corner = gs >= W * 0.12 + extra && roomAt(Math.round(gs / 2)) >= W * 0.15;
    const e = corner ? Math.round(gs / 2) : 0;
    const bigF = { x: left ? x0 + e : x0, y: y + e, w: iw - e, h: Math.round(bot - y - e - small * (2 / 3)) };
    if (corner) gcard({ x: left ? x0 : x0 + iw - gs, y, w: gs, h: gs }, roleAt(2));
    const big = C(bigF);
    if (h.title) {
      B.title = big; roles.title = 'accent';
      const yb = small ? bigF.y + bigF.h - small / 3 - o : big.y + big.h - o;
      plan.titleRoom = { x: big.x + o / 2, y: big.y + bar + o / 2, w: big.w - o, h: Math.max(0, yb - (big.y + bar + o / 2)) };
    } else gcard(bigF, 'accent');
    const ySmall = bigF.y + bigF.h - Math.round(small / 3);
    const subRight = k[10] < 0.5;
    if (h.sub) textCard('subtitle', { x: both ? (subRight ? x0 + iw - sw : x0) : (subRight ? x0 + iw - sw : x0), y: ySmall, w: sw, h: sH });
    if (h.pairs) textCard('info', { x: both ? (subRight ? x0 : x0 + iw - sw) : (subRight ? x0 : x0 + iw - sw), y: ySmall, w: sw, h: iH });
  } else {
    // billboard: the accent field over the whole page; the title huge on it; the other layers on cards at the foot
    plan.bill = { x: -2, y: -2, w: s.pg.w + 4, h: s.pg.h + 4 };
    if (s.transform !== 'none') plan.bill = bleed(plan.bill, s.pg, s.fr.canvas);
    let yb = bot;
    const both = h.sub && h.pairs, w2 = both ? Math.round(iw * 0.49) : Math.round(iw * (0.6 + 0.25 * k[7]));
    const sH = h.sub ? subH(w2) : 0, iH = h.pairs ? infoH : 0, rowH = Math.max(sH, iH);
    if (rowH) {
      yb -= rowH;
      const subRight = k[10] < 0.5;
      if (h.sub) textCard('subtitle', { x: subRight ? x0 + iw - w2 : x0, y: yb + rowH - sH, w: w2, h: sH });
      if (h.pairs) textCard('info', { x: both ? (subRight ? x0 : x0 + iw - w2) : (subRight ? x0 : x0 + iw - w2), y: yb + rowH - iH, w: w2, h: iH });
      // a graphic card in the row's free side
      if (!both) gcard({ x: subRight === !!h.sub ? x0 : x0 + w2 - Math.round((iw - w2) * 0.3), y: yb, w: iw - w2 + Math.round((iw - w2) * 0.3), h: rowH }, 'ground');
      yb -= g2;
    }
    if (h.cap) { yb -= capH; textCard('caption', { x: k[6] < 0.5 ? x0 : x0 + iw - capW, y: yb, w: capW, h: capH }); yb -= g2; }
    // where the foot row holds no graphic card (the subtitle and the info both on, or neither), a square graphic card on
    // the side the caption leaves free, its foot under the row's cards by up to a third of its height, the title ending
    // above it (review R27 S6: with no graphic, billboards differed only in palette and transform, and Shuffle's repeat
    // guard redrew them into cards about half the time)
    let tb = yb;
    if (h.title && !cards.length && !c.keep) {
      const gs = Math.round(Math.min(iw * 0.36, (yb - y) * 0.3) * (0.8 + 0.2 * k[8]));
      const free = h.cap ? iw - capW - g2 : iw;
      if (gs >= W * 0.12 + extra && free >= gs) {
        const gx = h.cap ? (k[6] < 0.5 ? x0 + iw - gs : x0) : (k[9] < 0.5 ? x0 : x0 + iw - gs);
        const rowTop = bot - rowH, gBot = rowH ? rowTop + Math.round(Math.min(gs / 3, rowH / 2)) : bot, gTop = gBot - gs;
        gcard({ x: gx, y: gTop, w: gs, h: gs }, 'ground');
        if (cards.length) tb = Math.min(yb, gTop - g2);
      }
    }
    // with layers beyond the slots (spec 8.6) the title leaves a band under it free for them
    if (h.title) B.title = { x: x0, y, w: iw, h: Math.round((tb - y) * (c.keep ? 0.66 : 1)) };
    else gcard({ x: x0, y, w: iw, h: yb - y }, 'ground');
  }
  plan.cards = cards;
  plan.roles = roles;
  // the photo's box (spec 8.9): the largest graphic card
  const big = [...cards].sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h)[0];
  if (big) B.graphic = { x: big.r.x + o / 2, y: big.r.y + o / 2, w: big.r.w - o, h: big.r.h - o };
  return plan;
}

/** The plan of a Raw or Neo design (spec 8.3). */
export function brutalDialectPlan(c: PartCtx, d: Dialect): Plan {
  return d === 'raw' ? raw(c) : neo(c);
}
