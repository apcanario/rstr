/**
 * Swiss layout (spec 8.0, 8.1, 8.5): the grid is the design. Eight layouts on a 6-column grid, the axis column,
 * the position of each text slot, then the variety on top: a tilt of the whole composition or a quarter turn
 * (each about one roll in six), and the title size class. Bleeding boxes reach the canvas edge however the page
 * is turned.
 *
 * Rules from the tuning pass (docs/tuning-R5.md): no small title on a tilted or turned page (review R13 item 2)
 * or in type only; no quarter turn with the vertical title (it would read upside down); in 9:16 the graphic
 * takes more of the page, so the text block is not left small in a tall field of ground (review R1). On a tilted
 * page every layout gives its text the room to keep the title within 25% of its upright size (review R5 S1). The
 * vertical layout's and the row split's graphic bleed (review R5 S2).
 */
import { bleed, frameFor } from '../frame';
import { SIZE_CLASSES, TRANSFORMS, type LayoutPart, type Plan, type SizeClass, type Transform } from '../types';
import type { Rect } from '../../geom';
import { SLOTS, type Slot } from '../../spec';
import { layoutPicker, paramChoice, sizeControl, transformControl, withDrawn, type Ranged } from '../../controls';
import { rng } from '../../rng';
import type { Xf } from '../../geom';

/** Zurich as R5 built it: eight layouts. */
export const SWISS_LAYOUTS_R5 = ['graphic-above', 'graphic-below', 'full-bleed', 'column', 'type-only', 'vertical', 'centred-low', 'split'];
/** The four constructive layouts of Zurich (spec 8.1, R24). */
export const SWISS_CONSTRUCTIVE = ['diagonal', 'centre', 'bands', 'corner'];
/** Zurich's twelve layouts (spec 8.1). */
export const SWISS_LAYOUTS = [...SWISS_LAYOUTS_R5, ...SWISS_CONSTRUCTIVE];
/** The grid's column counts (spec 8.1: 4, 6, 8 or 12, 6 about half the time; Advanced `layout.cols`). */
export const SWISS_COLS = [4, 6, 8, 12];
const COLS_ODDS = [4, 6, 6, 6, 8, 12];
/** The margin's range as a share of the style's own (spec 10.3: `layout.margin`, 0.5 to 1.5). */
export const SWISS_MARGIN = { min: 0.5, max: 1.5 };
/** What each constructive layout builds its graphic from (spec 8.1); the Elements filter narrows it, and wins. */
export const CONSTRUCTS: Record<string, string[]> = {
  diagonal: ['lines', 'bars', 'steps', 'blocks', 'rules'],
  centre: ['arcs', 'rings', 'rays', 'squares', 'disc'],
  corner: ['arcs', 'rays', 'steps', 'quarter'],
};
/** The terms of the progressions bands' depths step by (spec 8.0): arithmetic, doubling, Fibonacci, root two. */
const BAND_SERIES = [[1, 2, 3, 4], [1, 2, 4, 8], [1, 2, 3, 5], [1, Math.SQRT2, 2, 2 * Math.SQRT2]];
/** The positions of each text slot (spec 8.5), the first the default; weights by repetition. */
export const SWISS_POS: Record<Slot, string[]> = { title: ['top', 'low'], subtitle: ['under', 'over'], info: ['foot', 'head'], caption: ['foot', 'head'] };
const POS_ODDS: Record<Slot, string[]> = { title: ['top', 'top', 'low'], subtitle: ['under', 'under', 'under', 'over'], info: ['foot', 'foot', 'head'], caption: ['foot', 'foot', 'head'] };

/** What `layout.flag` means in each layout that reads it: the control's caption, then its labels for 0 and 1. */
const FLAG_OF: Record<string, [string, string, string]> = {
  'graphic-above': ['Graphic', 'Inset', 'Bleed'], 'graphic-below': ['Graphic', 'Inset', 'Bleed'], 'centred-low': ['Graphic', 'Inset', 'Bleed'],
  'full-bleed': ['Panel', 'Low', 'Top'], column: ['Column', 'Right', 'Left'], split: ['Field', 'Low', 'Top'],
};

/** The layouts whose graphic takes a share of the text area's height (`layout.share`), and set text on the axis. */
const SHARE_LAYOUTS = ['graphic-above', 'graphic-below'];
/** The layouts whose inset graphic bleeds on a tilted or turned page whatever `layout.flag` says. */
const BLEED_TURNED = ['graphic-above', 'graphic-below', 'centred-low'];
/**
 * The graphic's share of the text area (spec 10.3 graphic share), as a share of the one the style gives this design:
 * the most is the style's own (a larger graphic dropped a tilted 3:4 page to the fallback, review R10 fix), the least
 * six tenths of it.
 */
export const SWISS_SHARE = { min: 0.6, max: 1 };
/** The graphic's share the style rolls with no Advanced value: on a tilted page (smaller than the canvas) the graphic
 * gives up room so the title keeps its size (spec 8.1: graphics pay for the tilt); a quarter turn keeps the page's
 * size, so its graphic keeps its share (review R5 S2). */
const shareOf = (transform: string, tall: boolean, square: boolean) => (transform === 'tilt' ? (square ? 0.3 : 0.36) : transform !== 'none' ? (square ? 0.4 : 0.44) : tall ? 0.6 : square ? 0.54 : 0.58);
const shareControl = (): Ranged => ({ kind: 'range', id: 'layout.share', label: 'Graphic', where: { at: 'params', key: 'layout.share' }, facet: 'layout', min: SWISS_SHARE.min, max: SWISS_SHARE.max, step: 0.02, shown: 1 });

/**
 * The grid's column count: Advanced `layout.cols`, else the layout stream's second draw (`u`; read from the stream's
 * start where no draw is given, so the Layout tab can show the count drawn, spec 10.3).
 */
export function colsOf(spec: { seeds: { layout: number }; params: Record<string, unknown> }, u?: number): number {
  if (SWISS_COLS.includes(Number(spec.params['layout.cols']))) return Number(spec.params['layout.cols']);
  if (u === undefined) { const r = rng(spec.seeds.layout); r(); u = r(); }
  return COLS_ODDS[Math.floor(u * COLS_ODDS.length)];
}
const snap = (v: number, mod: number) => Math.max(mod, Math.round(v / mod) * mod);
const marginControl = (): Ranged => ({ kind: 'range', id: 'layout.margin', label: 'Margin', where: { at: 'params', key: 'layout.margin' }, facet: 'layout', min: SWISS_MARGIN.min, max: SWISS_MARGIN.max, step: 0.05, shown: 1 });
/** The layouts that refuse a transform: `diagonal` keeps every text item level while its graphic runs at the angle. */
const LEVEL_ONLY = ['diagonal'];

export const swissLayout: LayoutPart = {
  id: 'swiss', layouts: SWISS_LAYOUTS, margin: 72, positions: SWISS_POS,
  // spec 10.3 Layout: the layout, the transform, the title size class, the axis column, whether an inset graphic
  // bleeds and the graphic's share, each only where the design reads it (review R10 S1): the axis where the layout
  // sets text on it (column 3 only on an upright page: a tilted or turned one holds it to column 2), the flag where
  // the layout reads it (a tilted or turned page bleeds an inset graphic whatever it says), the share in the two
  // layouts whose graphic takes a share of the text area
  controls: ({ scene, spec }) => {
    const turned = scene.transform !== 'none', f = FLAG_OF[scene.frame];
    return [
      layoutPicker(SWISS_LAYOUTS), ...(LEVEL_ONLY.includes(scene.frame) ? [] : [transformControl()]), sizeControl(),
      withDrawn(paramChoice('layout.cols', 'Columns', SWISS_COLS, (v) => String(v)), colsOf(spec)), marginControl(),
      ...(SHARE_LAYOUTS.includes(scene.frame) ? [paramChoice('layout.axis', 'Axis', turned ? [0, 1] : [0, 1, 2], (v) => `Col ${Number(v) + 1}`)] : []),
      ...(f && !(turned && BLEED_TURNED.includes(scene.frame)) ? [paramChoice('layout.flag', f[0], [0, 1], (v) => f[v ? 2 : 1])] : []),
      ...(SHARE_LAYOUTS.includes(scene.frame) ? [shareControl()] : []),
    ];
  },
  plan(c) {
    const { W, H, spec, story } = c, prm = spec.params;
    // the layout stream, in a fixed order: layout, columns, axis, flag, transform, tilt angle, size class, band,
    // positions, then the constructive layouts' own draws (always taken, so nothing before them moves)
    const li = SWISS_LAYOUTS.indexOf(spec.pick.layout ?? '');
    const ua = c.rf();
    let arche = li >= 0 ? li : Math.floor(ua * SWISS_LAYOUTS.length);
    // type only cannot carry a picked motif
    if (li < 0 && spec.pick.motif && SWISS_LAYOUTS[arche] === 'type-only') arche = 1;
    const name = SWISS_LAYOUTS[arche];
    // the grid (spec 8.1): 4, 6, 8 or 12 columns, 6 about half the time; it shapes every graphic box, so it is the
    // layout stream's alone, the same for every candidate
    const cols = colsOf(spec, c.rf());
    const ax6 = c.cand([0, 0, 1, 2]);
    let flag = c.rf() < 0.5;
    if (typeof prm['layout.flag'] === 'number') flag = prm['layout.flag'] >= 0.5;
    const axSet = typeof prm['layout.axis'] === 'number' ? Math.max(0, Math.min(2, Math.round(prm['layout.axis']))) : ax6;
    // the transform shapes every graphic box, so it is the same for every candidate: the type seed never moves a graphic (9.3)
    let transform: Transform = (['none', 'none', 'none', 'none', 'tilt', 'quarter'] as Transform[])[Math.floor(c.rf() * 6)];
    const u = c.rf();
    let size: SizeClass = c.cand(['small', 'normal', 'normal', 'oversize'] as SizeClass[], 'normal');
    const band = c.rf();
    const pos: Partial<Record<Slot, string>> = {};
    for (const s of SLOTS) {
      const v = c.cand(POS_ODDS[s], SWISS_POS[s][0]), set = c.tx[s].pos;
      pos[s] = set && SWISS_POS[s].includes(set) ? set : v;
    }
    // the constructive layouts' draws (spec 8.1)
    const k1 = c.rf(), k2 = c.rf(), k3 = c.rf(), k4 = c.rf(), k5 = c.rf(), k6 = c.rf();
    const smallText = c.cand(['small', 'small', 'normal'] as SizeClass[], 'normal');
    // with info and caption both at the head, a title at the top too would leave the foot bare: it goes low (tuning)
    if (pos.info === 'head' && pos.caption === 'head' && !c.tx.title.pos) pos.title = 'low';
    const pt = prm['layout.transform'], ps = prm['layout.size'];
    if (name === 'vertical' && transform === 'quarter') transform = 'none';
    if (TRANSFORMS.includes(pt as Transform)) transform = pt as Transform;
    // diagonal keeps every text item level: its graphic runs at the angle, the page does not (spec 8.1)
    if (LEVEL_ONLY.includes(name)) transform = 'none';
    // centre sets its text small in the corner block; a long title (over four words) keeps the normal class, whose
    // three lines it needs at the block's width
    if (name === 'centre' && transform === 'none' && !SIZE_CLASSES.includes(ps as SizeClass) && c.tx.title.v.trim().split(/\s+/).length <= 4) size = smallText;
    if (size === 'small' && transform !== 'none') size = 'normal';
    // type only is carried by its title alone
    if (name === 'type-only') size = 'oversize';
    if (SIZE_CLASSES.includes(ps as SizeClass)) size = ps as SizeClass;
    const deg = (u < 0.5 ? -1 : 1) * (9 + 5 * ((u * 2) % 1));
    const fr = frameFor(transform, deg, W, H, story), pg = fr.page;
    // the margin (spec 8.1, 10.3: 72 px at 1080, Advanced 0.5 to 1.5 of it)
    const mk = typeof prm['layout.margin'] === 'number' && Number.isFinite(prm['layout.margin']) ? Math.max(SWISS_MARGIN.min, Math.min(SWISS_MARGIN.max, prm['layout.margin'])) : 1;
    const M = Math.round(W * 0.0667 * mk), G = Math.round(W * 0.028), innerW = pg.w - 2 * M, mod = innerW / cols;
    // depths snap to rows of a sixth of the measure at most (a 4-column grid's module is too coarse a row: review of
    // the tilted full-bleed at R24), so a column count never shrinks the room the text gets
    const ru = Math.min(mod, innerW / 6);
    /** Whole columns for a share of the grid. */
    const cn = (f: number) => Math.max(1, Math.round(f * cols));
    const top = transform === 'none' ? (story ? c.top : M) : M;
    const bot = transform === 'none' ? (story ? c.bot : H - M - c.keep) : pg.h - M - c.keep, innerH = bot - top;
    // the axis column (spec 8.1, 10.3 `layout.axis`): a sixth or two of the measure, on the nearest column line; a
    // tilted or turned page holds it to the first sixth
    let axis = Math.round(((transform !== 'none' ? Math.min(axSet, 1) : axSet) * cols) / 6);
    // text layers beyond the slots are text too (spec 8.6): a design of body or labels alone keeps its text area
    const any = SLOTS.some((s) => c.tx[s].on) || c.keep > 0;
    const turned = transform !== 'none', tilted = transform === 'tilt';
    const tall = story && transform === 'none', square = Math.abs(pg.h / pg.w - 1) < 0.05;
    /** The graphic's share of the text area's height. */
    let gshare = shareOf(transform, tall, square);
    const sh = prm['layout.share'];
    if (typeof sh === 'number' && Number.isFinite(sh)) gshare *= Math.max(SWISS_SHARE.min, Math.min(SWISS_SHARE.max, sh));

    // on a tilted or turned page an inset graphic would float in a field of ground: it bleeds instead (tuning)
    const out = flag || turned;
    let MR: Rect | null = { ...pg }, TR: Rect = { x: M, y: top, w: innerW, h: innerH }, title: Rect | null = null;
    let panel: Rect | null = null, field: Rect | null = null, titleUp = false;
    let gframe: Xf | undefined, fields: Rect[] | undefined, graphic2: Rect | undefined, anchor: { x: number; y: number } | undefined;
    const G1 = G * 1.4;
    if (any) {
      const mh = snap(innerH * gshare, ru);
      switch (name) {
        case 'graphic-above':
          MR = out ? { x: 0, y: 0, w: pg.w, h: top + mh } : { x: M, y: top, w: innerW, h: mh };
          TR = { x: M, y: top + mh + G1, w: innerW, h: innerH - mh - G1 };
          break;
        case 'graphic-below':
          MR = out ? { x: 0, y: bot - mh, w: pg.w, h: pg.h - bot + mh } : { x: M, y: bot - mh, w: innerW, h: mh };
          TR = { x: M, y: top, w: innerW, h: innerH - mh - G1 };
          break;
        case 'full-bleed': {
          // on a tilted or turned page the panel and the text take the page's whole width, so the title keeps its size (review R5 S1)
          const ph = snap(innerH * (turned ? 0.62 : tall ? 0.42 : 0.5), ru), atTop = flag, pc = Math.max(3, Math.floor((5 * cols) / 6));
          panel = { x: 0, y: atTop ? 0 : pg.h - (ph + (pg.h - bot) + M * 0.6), w: turned ? pg.w : M + mod * pc, h: ph + (atTop ? top : pg.h - bot) + M * 0.6 };
          // the text a gutter short of the panel's edge, so its info columns take whole columns of the grid
          TR = { x: M, y: atTop ? top : panel.y + M * 0.6, w: turned ? innerW : mod * pc - G, h: ph };
          break;
        }
        case 'column': {
          // the band takes half the grid (a quarter on a tilted page), leaving the text three columns at least; it
          // stops a gutter short of the column line the text starts on (spec 8.1: text sits on column lines)
          const cw = Math.max(1, Math.min(tilted ? cn(1 / 4) : cn(1 / 2), cols - 3)), bw = M + cw * mod;
          MR = flag ? { x: 0, y: 0, w: bw - G, h: pg.h } : { x: pg.w - bw, y: 0, w: bw, h: pg.h };
          TR = flag ? { x: bw, y: top, w: pg.w - M - bw, h: innerH } : { x: M, y: top, w: (cols - cw) * mod - G, h: innerH };
          axis = 0;
          break;
        }
        case 'type-only':
          // the title takes the whole measure: no axis indent (review R5 S2)
          MR = null;
          axis = 0;
          // on a tilted or turned page it takes part of the right margin and the bottom, so a title the width binds
          // keeps its size (S1); it starts on the margin's column line
          if (turned) TR = { x: M, y: M * 0.6, w: pg.w - M * 1.6, h: pg.h - M * 1.2 };
          break;
        case 'vertical': {
          const on = c.tx.title.on && !!c.tx.title.v.trim();
          // a tilted page is smaller: the strip keeps its columns and gives up most of its gutter, so the title keeps its size
          const sc = on ? Math.max(1, Math.min(cols - 3, band < 0.5 && !turned ? cn(1 / 4) : Math.ceil(cols / 3))) : 0, sw = sc * mod - (tilted ? G * 0.3 : G), x0 = M + sc * mod;
          // a tilted page gives the text more of its height: the graphic pays for the tilt (spec 8.1)
          const gh = snap(innerH * (tilted ? 0.56 : tall ? 0.7 : square ? 0.64 : 0.7), ru);
          if (on) { title = { x: M, y: top, w: sw, h: innerH }; titleUp = true; }
          // the graphic always bleeds off the top and the side: inset beside the title strip it left a frame of bare
          // ground (review R5 S2)
          MR = { x: x0, y: 0, w: pg.w - x0, h: top + gh };
          TR = { x: x0, y: top + gh + G1, w: pg.w - M - x0, h: innerH - gh - G1 };
          axis = 0;
          break;
        }
        case 'centred-low': {
          // on a tilted or turned page: no side indent and a smaller graphic, so the title keeps its size (review R5 S1)
          const gh = snap(innerH * (tilted ? (square ? 0.26 : 0.3) : tall ? 0.56 : square ? 0.44 : 0.5), ru), ind = turned || cols < 6 ? 0 : cn(1 / 6) * mod;
          field = { ...pg };
          MR = out ? { x: 0, y: 0, w: pg.w, h: top + gh } : { x: M, y: top, w: innerW, h: gh };
          TR = { x: M + ind, y: top + gh + G1, w: innerW - 2 * ind, h: innerH - gh - G1 };
          axis = 0;
          break;
        }
        case 'split': {
          if (band < 0.6) {
            // two fields meeting on a row line: the text on the coloured one, the graphic on the ground
            const th = snap(innerH * (turned ? 0.68 : tall ? 0.38 : 0.42), ru), y0 = flag ? 0 : bot - th - M * 0.6;
            field = flag ? { x: 0, y: 0, w: pg.w, h: top + th + M * 0.6 } : { x: 0, y: y0, w: pg.w, h: pg.h - y0 };
            TR = { x: M, y: flag ? top : y0 + M * 0.6, w: innerW, h: th };
            // the graphic fills the ground's field, edge to edge, so the two fields meet (review R5 S2: an inset
            // graphic left a frame of bare ground round it)
            MR = flag ? { x: 0, y: field.h, w: pg.w, h: pg.h - field.h } : { x: 0, y: 0, w: pg.w, h: y0 };
          } else {
            // on a column line: two thirds of the grid in colour with the text, the rest the graphic, bleeding; a
            // tilted page gives the text three quarters (review R5 S1); the text starts on a column line
            const fc = Math.max(3, Math.min(cols - 1, tilted ? cn(0.75) : cn(2 / 3)));
            if (flag) {
              const fw = M + fc * mod + G / 2;
              field = { x: 0, y: 0, w: fw, h: pg.h };
              TR = { x: M, y: top, w: fc * mod - G, h: innerH };
              MR = { x: fw, y: 0, w: pg.w - fw, h: pg.h };
            } else {
              const L = M + (cols - fc) * mod;
              field = { x: L - G, y: 0, w: pg.w - L + G, h: pg.h };
              TR = { x: L, y: top, w: pg.w - M - L, h: innerH };
              MR = { x: 0, y: 0, w: L - G - G / 2, h: pg.h };
            }
          }
          axis = 0;
          break;
        }
        case 'diagonal': {
          // the graphic built on an axis of 30, 45 or 60 degrees across the page, bleeding off, the text level in a
          // block at the foot (or the head) on the grid; the steeper the axis, the narrower the block, so the graphic
          // keeps a large part of the page (spec 8.1)
          const theta = [30, 45, 60][Math.floor(k1 * 3)], t = (theta * Math.PI) / 180, atTop = k2 < 0.35;
          const fracs = theta === 30 ? [2 / 3, 3 / 4, 1] : theta === 45 ? [1 / 2, 2 / 3, 3 / 4] : [1 / 2, 1 / 2, 2 / 3];
          const tc = Math.max(Math.min(cols, 3), cn(fracs[Math.floor(k3 * 3)]));
          const th = Math.min(innerH, snap(innerH * (tall ? 0.48 : 0.54), ru));
          // at the head, the block also takes the room kept for the layers beyond the slots (spec 8.6), which the foot of
          // the text area would otherwise give to the graphic
          TR = { x: M, y: atTop ? top : bot - th, w: tc * mod, h: atTop ? Math.min(pg.h - top - M, th + c.keep) : th };
          // the axis passes a gutter from the block's corner nearest the graphic; the graphic is the whole side of it
          const phi = atTop ? -t : t, ux = Math.cos(phi), uy = Math.sin(phi);
          const nx = atTop ? -uy : uy, ny = atTop ? ux : -ux;
          const cx = TR.x + TR.w, cy = atTop ? TR.y + TR.h : TR.y;
          const px = cx + nx * G1, py = cy + ny * G1, e = 4;
          const cs = [[0, 0], [pg.w, 0], [0, pg.h], [pg.w, pg.h]].map(([x, y]) => ({ s: (x - px) * ux + (y - py) * uy, d: (x - px) * nx + (y - py) * ny }));
          const s0 = Math.min(...cs.map((q) => q.s)) - e, s1 = Math.max(...cs.map((q) => q.s)) + e, D = Math.max(mod, ...cs.map((q) => q.d)) + e;
          MR = atTop ? { x: s0, y: 0, w: s1 - s0, h: D } : { x: s0, y: -D, w: s1 - s0, h: D };
          gframe = { x: px, y: py, rot: phi };
          axis = 0;
          break;
        }
        case 'centre': {
          // one construction large on a grid crossing, bleeding off up to two edges; the text small in a corner block.
          // The crossing is set off from the block along the axis with more room, by the construction's radius and a
          // gutter, so the construction never reaches the text
          // a tilted page is smaller: the block takes more of it, the construction pays (spec 8.1)
          const atTop = k1 < 0.5, tw = Math.max(Math.min(cols, 3), Math.round(cols * (turned ? 1 : 1 / 2)));
          const th = Math.min(innerH, snap(innerH * (tall ? 0.36 : turned ? 0.62 : 0.42), ru));
          // at the head, the block also takes the room kept for the layers beyond the slots (spec 8.6), which the foot of
          // the text area would otherwise give to the graphic
          TR = { x: M, y: atTop ? top : bot - th, w: tw * mod, h: atTop ? Math.min(pg.h - top - M, th + c.keep) : th };
          const TRr = TR.x + TR.w, TRb = TR.y + TR.h;
          const roomX = pg.w - TRr - G1, roomY = atTop ? pg.h - TRb - G1 : TR.y - G1;
          const across = roomX > roomY;
          let r = Math.max(mod / 2, (across ? roomX : roomY) * (0.55 + 0.35 * k2));
          let cx: number, cy: number;
          if (across) {
            cx = M + Math.ceil((TRr + G1 + r - M) / mod - 1e-9) * mod;
            const rows = Math.max(1, Math.round(innerH / mod));
            cy = top + Math.round(rows * (atTop ? 0.3 + 0.6 * k3 : 0.1 + 0.6 * k3)) * mod;
          } else {
            cx = M + Math.round(cols * (0.45 + 0.45 * k3)) * mod;
            cy = atTop ? top + Math.ceil((TRb + G1 + r - top) / mod - 1e-9) * mod : top + Math.floor((TR.y - G1 - r - top) / mod + 1e-9) * mod;
          }
          // up to two edges: never past both sides of an axis
          r = Math.min(r, Math.max(cx, pg.w - cx) - 1, Math.max(cy, pg.h - cy) - 1);
          MR = { x: cx - r, y: cy - r, w: 2 * r, h: 2 * r };
          anchor = { x: 0.5, y: 0.5 };
          axis = 0;
          break;
        }
        case 'corner': {
          // the graphic grows out of one corner, the text in the block at the opposite corner
          const atTop = k1 < 0.5, tw = Math.max(Math.min(cols, 3), Math.round(cols * (turned ? 1 : k2 < 0.5 ? 1 / 2 : 2 / 3)));
          const th = Math.min(innerH, snap(innerH * (tall ? 0.4 : turned ? 0.62 : 0.44), ru));
          // at the head, the block also takes the room kept for the layers beyond the slots (spec 8.6), which the foot of
          // the text area would otherwise give to the graphic
          TR = { x: M, y: atTop ? top : bot - th, w: tw * mod, h: atTop ? Math.min(pg.h - top - M, th + c.keep) : th };
          const dx = pg.w - (TR.x + TR.w) - G1, dy = atTop ? pg.h - (TR.y + TR.h) - G1 : TR.y - G1;
          // the square anchored at the far corner reaches the text block on neither axis
          const sz = Math.min(Math.max(pg.w, pg.h), Math.max(dx, dy));
          MR = sz >= mod / 2 ? { x: pg.w - sz, y: atTop ? pg.h - sz : 0, w: sz, h: sz } : null;
          anchor = { x: 1, y: atTop ? 1 : 0 };
          axis = 0;
          break;
        }
        case 'bands': {
          // the page in fields, across or down, whose depths step by a progression (spec 8.1): the largest carries the
          // text, the next to it a graphic, and about one design in two a second graphic in another
          const terms = BAND_SERIES[Math.floor(k2 * 4)].slice(0, k3 < 0.67 ? 3 : 4), sum = terms.reduce((a, b) => a + b, 0);
          // down needs the text's field half the grid or more (its info columns) and a column for each other field
          const kcDown = Math.max(Math.ceil(cols / 2), Math.round((terms[terms.length - 1] / sum) * cols));
          const down = !turned && cols >= 6 && k1 >= 0.7 && cols - kcDown >= terms.length - 1;
          const textFirst = k4 < 0.5;
          const rects: Rect[] = [];
          if (!down) {
            // across: boundaries on row lines; the text's field at the head or the foot, at least about half the page
            // (it holds every text layer), the others stepping by the progression in what is left, each a row or more
            // rows: the column module, or a tenth of the page where that is finer (a quarter-turned page is short)
            const rb = Math.min(ru, pg.h / 10);
            const Dt = Math.min(pg.h - rb, snap(Math.max(terms[terms.length - 1] / sum, tall ? 0.46 : turned ? 0.72 : 0.5) * pg.h + (textFirst ? c.keep : 0), rb));
            // as many other fields as whole rows are left for, the smallest terms dropped first
            const fit = Math.max(1, Math.min(terms.length - 1, Math.floor((pg.h - Dt) / rb + 1e-9)));
            const kept = [...terms.slice(terms.length - 1 - fit, terms.length - 1), terms[terms.length - 1]];
            const order = textFirst ? kept.slice().reverse() : kept.slice();
            const ti0 = textFirst ? 0 : order.length - 1;
            const others = order.filter((_, i) => i !== ti0), os = others.reduce((a, b) => a + b, 0), rest0 = pg.h - Dt;
            const depths: number[] = [];
            let acc = 0, prev = 0;
            others.forEach((t, i) => {
              acc += t;
              const left = others.length - 1 - i;
              const at = i === others.length - 1 ? rest0 : Math.max(prev + rb, Math.min(rest0 - left * rb, Math.round(((acc / os) * rest0) / rb) * rb));
              depths.push(at - prev);
              prev = at;
            });
            const all = textFirst ? [Dt, ...depths] : [...depths, Dt];
            let y = 0;
            for (const d of all) { rects.push({ x: 0, y, w: pg.w, h: d }); y += d; }
            const ti = textFirst ? 0 : rects.length - 1, f = rects[ti];
            const y0 = Math.max(top, f.y + M), y1 = Math.min(bot, f.y + f.h - M);
            TR = { x: M, y: y0, w: innerW, h: Math.max(0, y1 - y0) };
            const rest = rects.filter((_, i) => i !== ti);
            fields = rest;
            MR = rest[textFirst ? 0 : rest.length - 1];
            if (k5 < 0.5 && rest.length > 1) graphic2 = rest[textFirst ? rest.length - 1 : 0];
            if (k6 < 0.4) field = f;
          } else {
            // down: the text's field at the left on whole columns, the others to its right, on column lines
            const kc = kcDown, restCols = cols - kc, others = terms.slice(0, -1).reverse(), os = others.reduce((a, b) => a + b, 0);
            const f: Rect = { x: 0, y: 0, w: M + kc * mod - G / 2, h: pg.h };
            rects.push(f);
            let acc = 0, x = f.w;
            for (let i = 0; i < others.length; i++) {
              acc += others[i];
              const k = i === others.length - 1 ? restCols : Math.max(i + 1, Math.min(restCols - (others.length - 1 - i), Math.round((acc / os) * restCols)));
              const x1 = i === others.length - 1 ? pg.w : M + (kc + k) * mod - G / 2;
              rects.push({ x, y: 0, w: x1 - x, h: pg.h });
              x = x1;
            }
            TR = { x: M, y: top, w: kc * mod - G, h: innerH };
            const rest = rects.slice(1);
            fields = rest;
            MR = rest[0];
            if (k5 < 0.5 && rest.length > 1) graphic2 = rest[rest.length - 1];
            if (k6 < 0.4) field = f;
          }
          axis = 0;
          break;
        }
      }
    }
    // in 9:16 a graphic that ends at the foot of the text area runs on into the bottom story zone (graphics may
    // fill it), to a margin from the edge, so no band of bare ground is left under it (review R1, tuning)
    if (tall && MR && !gframe && !fields && Math.abs(MR.y + MR.h - bot) < 1) MR = { ...MR, h: H - M - MR.y };
    if (transform !== 'none') {
      if (MR && !gframe) MR = bleed(MR, pg, fr.canvas);
      if (panel) panel = bleed(panel, pg, fr.canvas);
      if (field) field = bleed(field, pg, fr.canvas);
      if (fields) {
        const map = new Map(fields.map((f) => [f, bleed(f, pg, fr.canvas)]));
        if (MR && map.has(MR)) MR = map.get(MR)!;
        if (graphic2 && map.has(graphic2)) graphic2 = map.get(graphic2)!;
        fields = fields.map((f) => map.get(f)!);
      }
    }
    const plan: Plan = {
      frame: name, transform, xf: fr.xf, page: pg, boxes: { text: TR, title: title ?? TR },
      margin: M, module: mod, gutter: G, axis, size, cols,
      titleSide: pos.title === 'low' ? 'bottom' : 'top', side: 'left',
      horizon: pg.y + pg.h, slant: 0, emphasis: 0, pos, titleUp, dialect: 'zurich',
    };
    if (MR) plan.boxes.graphic = MR;
    if (graphic2) plan.boxes.graphic2 = graphic2;
    if (panel) plan.boxes.panel = panel;
    if (field) plan.boxes.field = field;
    if (gframe) plan.gframe = gframe;
    if (fields) plan.fields = fields;
    if (anchor) plan.anchor = anchor;
    if (CONSTRUCTS[name]) plan.graphics = CONSTRUCTS[name];
    // a transform the layout refuses is not offered (spec 10.3)
    if (LEVEL_ONLY.includes(name)) plan.inert = [...(plan.inert ?? []), 'layout.transform'];
    return plan;
  },
};
