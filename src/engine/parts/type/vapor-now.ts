/**
 * Vaporwave's second type (spec 8.4, "The second draw"): the lockup, wide capitals in chrome, in a block or in neon, with the
 * second line in a brush script across their foot; the info in a window; the caption on a strip across the page. The type
 * seed picks the treatment, the script's lean and its side. The contrast rule reads the letters' outline, as in the first draw.
 */
import { firstInk, needRatio } from '../../colour';
import { contains, overlaps, rectQuad, xfQuad, type Rect } from '../../geom';
import { OUTLINE_MIN, sample } from '../../invariants';
import { mkRect, mkText } from '../../items';
import { hasJp } from '../../japanese';
import { mix, rng } from '../../rng';
import type { Item, Linear, Paint, TextItem } from '../../scene';
import { fit, fitLine, inkW, type Fit } from '../../text';
import { drawsNew } from '../../draws';
import { trackOf, VAPOR_DRAWN } from '../shared/track';
import { casedTitle, fitLines, upper } from '../shared/text';
import type { PartCtx, Plan } from '../types';
import { CHROME_INNER, INNER_FINISHES } from './vapor';

const MIN = { title: 40, subtitle: 16, info: 16, caption: 16 };
/** How the capitals are drawn. */
const TREATS = ['chrome', 'chrome', 'neon', 'neon', 'block', 'slats'] as const;
/** The script's lean, radians: up to the right. */
const LEAN = 0.085;

export function setNow(c: PartCtx, plan: Plan, below: Item[], balanced: (text: string, font: PartCtx['T']['display'], px: number, n: number, maxW: number, tracking: number) => string | null): Item[] | null {
  const { W, m, P, T, tx } = c, force = c.fallback, B = plan.boxes, dark = P.mode === 'dark';
  const chrome = P.chrome ?? P.window ?? P.ground, win = P.window ?? P.ground, winInk = P.windowInk ?? P.ink, A = P.accent, A2 = P.accent2 ?? A, A3 = P.accent3 ?? A, deep = dark ? P.ground : winInk;
  const plates: Item[] = [], texts: TextItem[] = [];
  const rt = rng(mix(c.spec.seeds.type, 0x5c21)), treat = TREATS[Math.floor(rt() * TREATS.length)], uSide = rt(), uWay = rt();
  const behindOf = (r: Rect): string[] => {
    const q = xfQuad(plan.xf, rectQuad(r)), out = new Set<string>(), all = [...below, ...plates];
    for (let j = all.length - 1; j >= 0; j--) {
      const it = all[j];
      if (it.kind === 'text') continue;
      if (it.kind === 'graphic') { if (!it.knock && overlaps(it.quad, q)) it.fills.forEach((x) => out.add(x)); continue; }
      if (overlaps(it.quad, q)) { sample(it.fill, q).forEach((x) => out.add(x)); if (contains(it.quad, q)) return [...out]; }
      if (it.shadowQuad && it.shadow && overlaps(it.shadowQuad, q)) { out.add(it.shadow.fill); if (contains(it.shadowQuad, q)) return [...out]; }
    }
    out.add(P.ground);
    return [...out];
  };

  // ---- the lockup
  const box = B.title ?? B.text, sOn = tx.subtitle.on && !!tx.subtitle.v.trim(), tOn = tx.title.on && !!tx.title.v.trim();
  let t: Fit | null = null, s: Fit | null = null;
  const script = T.script && !hasJp(tx.subtitle.v) ? T.script : T.text, say = tx.subtitle.v.trim();
  if (sOn) {
    const o = { text: say, font: script, maxW: box.w * 0.86, start: Math.round(Math.min(W * (tOn ? 0.088 : 0.12), box.h * 0.4) * c.cap), min: 60, lh: 0.95, step: 2 };
    s = fit(m, { ...o, maxH: box.h * 0.4, maxLines: 1 }) ?? fit(m, { ...o, maxH: box.h * 0.45, maxLines: 2 });
    // too long for a script that reads: the text face, on its own strip
    if (!s) { s = fit(m, { text: upper(say), font: T.text, maxW: box.w * 0.9, maxH: box.h * 0.3, start: Math.round(W * 0.034), min: MIN.subtitle, lh: 1.25, maxLines: 3, track: 0.12, force }); if (!s && !force) return null; }
  }
  const brush = !!s && s.size >= 60, rise = s ? Math.sin(LEAN) * s.width * 0.5 : 0;
  // the script lies over the foot of the capitals by this share of its height
  const bite = brush && tOn ? s!.height * 0.3 : 0, edgeW = brush ? s!.size * 0.065 : 0, sH = s ? (brush ? s.height + 2 * rise + (tOn ? 1 : 2) * edgeW - bite : s.height + W * 0.055) : 0;
  const deepK = treat === 'block' ? 0.115 : 0.075, pad = (px: number) => px * (OUTLINE_MIN + deepK);
  if (tOn) {
    const size = { small: 0.78, normal: 1, oversize: 1.25 }[plan.size], wild = W * 0.215;
    const o = { text: casedTitle(tx.title.v, c.spec), font: T.display, track: trackOf(c.spec, VAPOR_DRAWN), maxW: box.w - W * 0.03, maxH: Math.max(0, (box.h - sH) / (1 + 2 * (OUTLINE_MIN + deepK) * 0.7)), start: Math.round(wild * size * c.cap), min: MIN.title, lh: 0.98, maxLines: 4, force, whole: drawsNew(c.spec, 'layout') };
    t = fit(m, o);
    if (!t) { if (!force) return null; }
    else if (t.lines.length > 1 && !t.shortened && !o.text.includes('\n') && !(o.whole && hasJp(o.text))) {
      const b = balanced(o.text, o.font, t.size, t.lines.length, o.maxW, t.tracking);
      if (b) { const f2 = fit(m, { ...o, text: b, start: t.size }); if (f2 && f2.size === t.size && f2.lines.length === t.lines.length) t = f2; }
    }
    // a short title that the height binds: smaller, until its outline and its block have their room too
    for (let i = 0; i < 6 && t && !force && t.height + 2 * pad(t.size) + sH > box.h + 0.5; i++) t = fit(m, { ...o, start: Math.floor(t.size * Math.min(0.98, (box.h - sH) / (t.height + 2 * pad(t.size)))) });
    if (!t && !force) return null;
  }
  const blockH = (t ? t.height + 2 * pad(t.size) : 0) + sH;
  if (blockH > box.h + 0.5 && !force) return null;
  const where = plan.pos?.title ?? 'top';
  let y = where === 'middle' ? box.y + (box.h - blockH) / 2 : where === 'bottom' ? box.y + box.h - blockH : box.y;
  const cx = box.x + box.w / 2;
  if (t) {
    const z = t.size, ow = z * OUTLINE_MIN, top = y + pad(z), way = uWay < 0.5 ? 1 : -1, inkBox: Rect = { x: box.x, y, w: box.w, h: t.height + 2 * pad(z) };
    const bg = behindOf(inkBox), need = needRatio(z);
    // chrome and block: the ink that reads round them; neon: the accent that reads, burning
    const neon = treat === 'neon' && dark, tInk = firstInk(neon ? [A, A2, A3, P.ink] : [P.ink, winInk, chrome], bg, need);
    const second = tInk === A ? A2 : A;
    const mirror: Linear = { kind: 'linear', em: true, x0: 0, y0: -0.76, x1: 0, y1: 0.02, stops: dark
      ? [[0, A2], [0.22, chrome], [0.44, chrome], [0.5, deep], [0.56, A], [0.8, A3], [1, chrome]]
      : [[0, chrome], [0.34, chrome], [0.47, A3], [0.5, winInk], [0.55, A], [0.82, A], [1, chrome]] };
    const slats: Linear = { kind: 'linear', em: true, x0: 0, y0: -0.76, x1: 0, y1: 0.02, stops: [0, 1, 2, 3, 4].flatMap((k): [number, string][] => { const a = 0.4 + k * 0.12; return k ? [[a, [A3, A, A, A, A][k]], [a + 0.12 - 0.02 * (k + 1), [A3, A, A, A, A][k]], [a + 0.12 - 0.02 * (k + 1), deep], [a + 0.12, deep]] : [[0, A3], [0.52, A]]; }) };
    const fill: Paint = neon ? chrome : treat === 'block' && dark ? chrome : treat === 'slats' && dark ? slats : mirror;
    // the block behind: the letters set back a step at a time, one colour, the last step dark
    const steps = neon ? 2 : treat === 'block' ? 9 : 7, far = z * deepK;
    texts.push(mkText(m, {
      slot: 'title', part: 'chrome', font: T.display, size: z, tracking: t.tracking,
      runs: t.lines.map((l, i) => { const mt = t!.metrics[i]; return { s: l, x: cx - (mt.left + mt.right) / 2 + mt.left, y: top + t!.asc + i * z * 0.98 }; }),
      fill, stroke: { paint: tInk, width: Math.max(2, ow), ...(INNER_FINISHES.includes(c.spec.finish) ? { inner: Math.max(2, ow) * CHROME_INNER } : {}) },
      echoes: Array.from({ length: steps }, (_, i) => { const k = 1 - i / steps; return { dx: way * far * k, dy: far * k, paint: neon ? second : i < 2 ? (dark ? A2 : winInk) : A }; }),
      ink: [tInk], min: MIN.title, ...(brush ? { group: 'lockup' } : {}), ...(dark ? { glow: { colour: neon ? tInk : second, blur: z * (neon ? 0.34 : 0.22) } } : {}),
    }));
    y = top + t.height + pad(z);
  }
  if (s) {
    if (brush) {
      const slack = Math.max(0, (box.w * 0.96 - s.width) / 2), x0 = cx + (uSide - 0.35) * 1.2 * slack - s.width / 2, yb = y - bite + rise + (tOn ? 0 : edgeW) + s.asc, r = -LEAN, cos = Math.cos(r), sin = Math.sin(r), px = x0 + s.width / 2, py = yb;
      // the script sits in its own dark edge, so it reads over the capitals and over the sky alike
      const edge = dark ? deep : winInk, ink = firstInk([A3, chrome, A2], [edge], needRatio(s.size));
      texts.push(mkText(m, {
        slot: 'subtitle', part: 'script', font: script, size: s.size, tracking: s.tracking, xf: { x: px - px * cos + py * sin, y: py - px * sin - py * cos, rot: r },
        runs: s.lines.map((l, i) => { const mt = s!.metrics[i]; return { s: l, x: x0 + (s!.width - inkW(mt)) / 2 + mt.left, y: yb + i * s!.size * 0.95 }; }),
        fill: ink, stroke: { paint: edge, width: s.size * 0.06, halo: true }, ink: [ink], min: MIN.subtitle, group: 'lockup', glow: { colour: dark ? A : chrome, blur: s.size * 0.3 },
      }));
    } else {
      const padX = W * 0.022, r: Rect = { x: cx - s.width / 2 - padX, y: y + W * 0.012, w: s.width + 2 * padX, h: s.height + W * 0.032 }, ink = firstInk([chrome, A3, P.window ?? chrome, winInk], [deep], needRatio(s.size));
      plates.push(mkRect(r, deep, { plate: true }));
      texts.push(mkText(m, { slot: 'subtitle', part: 'line0', font: T.text, size: s.size, tracking: s.tracking, runs: s.lines.map((l, i) => { const mt = s!.metrics[i]; return { s: l, x: cx - (mt.left + mt.right) / 2 + mt.left, y: r.y + W * 0.016 + s!.asc + i * s!.size * 1.25 }; }), fill: ink, ink: [ink], min: MIN.subtitle }));
    }
  }

  // ---- the info in its window
  const I = B.info;
  if (tx.info.on && I) {
    const pairs = tx.info.v.slice(0, 3).filter((p) => p.k.trim() || p.v.trim());
    if (pairs.length) {
      const px = T.pixel ?? T.mono, fs0 = Math.round(W * 0.021), f = fitLines(m, pairs.map((p) => (upper(p.k) + ': ' + p.v).trim()), px, fs0, MIN.info, I.w - fs0 * 2, 0, force);
      if (!f) { if (!force) return null; }
      else {
        const fs = f.size, lh = fs * 1.7, padX = fs, bar = fs * 1.8, bw = Math.min(I.w, Math.max(W * 0.3, Math.max(...f.lines.map((l) => m(l, px, fs).width)) + padX * 2)), bh = bar + f.lines.length * lh + padX, bx = plan.side === 'right' ? I.x + I.w - bw : I.x, by = I.y, lw = Math.max(2, W * 0.003);
        plates.push(mkRect({ x: bx, y: by, w: bw, h: bh }, win, { plate: true, shadow: { dx: fs * 0.6, dy: fs * 0.6, fill: A }, stroke: { colour: winInk, width: lw } }));
        plates.push(mkRect({ x: bx, y: by, w: bw, h: bar }, deep, { plate: true }));
        for (let i = 0; i < 3; i++) plates.push(mkRect({ x: bx + bw - (i + 1) * bar * 0.62 - padX * 0.2, y: by + bar * 0.28, w: bar * 0.42, h: bar * 0.42 }, [A, A3, A2][i]));
        const barInk = firstInk([A2, chrome, win], [deep], needRatio(fs));
        texts.push(mkText(m, { slot: 'info', part: 'bar', font: px, size: fs, runs: [{ s: 'INFO.TXT', x: bx + padX * 0.7, y: by + bar * 0.72 }], fill: barInk, ink: [barInk], min: MIN.info }));
        texts.push(mkText(m, { slot: 'info', part: 'lines', font: px, size: fs, runs: f.lines.map((l, i) => ({ s: l, x: bx + padX, y: by + bar + (i + 0.95) * lh })), fill: winInk, ink: [winInk], min: MIN.info }));
      }
    }
  }

  // ---- the caption on its strip
  const Cb = B.caption;
  if (tx.caption.on && tx.caption.v.trim() && Cb) {
    const cf = fitLine(m, upper(tx.caption.v), T.mono, Math.round(W * 0.02), MIN.caption, Cb.w, 0.24, force, Cb.h * 0.8);
    if (!cf) { if (!force) return null; }
    else {
      const mt = cf.metrics[0], yb = Cb.y + (Cb.h - cf.height) / 2 + cf.asc, full = !plan.solo && !c.story;
      // in 9:16 the page runs on under the text: a short plate, so the floor is one floor
      const wide = mt.left + mt.right + W * 0.06;
      const r: Rect = full ? { x: 0, y: Cb.y, w: plan.page.w, h: Cb.h } : { x: Cb.x + (Cb.w - wide) / 2, y: yb - cf.asc - W * 0.014, w: wide, h: cf.height + W * 0.028 };
      plates.push(mkRect(r, deep, { plate: true }));
      if (!plan.solo) { plates.push(mkRect({ x: r.x, y: r.y - W * 0.004, w: r.w, h: W * 0.004 }, A, { plate: true })); plates.push(mkRect({ x: r.x, y: r.y + r.h, w: r.w, h: W * 0.004 }, A2, { plate: true })); }
      const ink = firstInk([chrome, win, A3], [deep], needRatio(cf.size));
      texts.push(mkText(m, { slot: 'caption', part: 'line0', font: T.mono, size: cf.size, tracking: cf.tracking, runs: [{ s: cf.lines[0], x: Cb.x + Cb.w / 2 - (mt.left + mt.right) / 2 + mt.left, y: yb }], fill: ink, ink: [ink], min: MIN.caption }));
    }
  }
  return [...plates, ...texts];
}
