/**
 * The logo (spec 8.10, row R31). One per design, a transparent PNG or an SVG, kept on the phone beside the photo; the
 * spec holds its id, its colour, its place and its size. The app registers a decoded logo here (`registerLogo`); a spec
 * whose logo is not registered draws as if it had none.
 *
 * It is one more item of the Scene, added after the layout is solved, the marks placed and the colour edits made: it
 * takes room the layout leaves and never moves a text box. It stays inside the margins (in 9:16 inside the text zone
 * too), keeps a gap off every text item, mark and text plate, and against what is behind it reaches 3:1 or sits on a
 * plate. Where it goes is the layout stream's (a stream of its own from the layout seed), so a design without a logo
 * draws exactly as before; `place` pins a corner or the footer. The place is read from boxes only, never from colours,
 * so the colour seed moves no logo (9.3); whether it needs a plate is read from colours. Of the boxes, only those the
 * graphic seed does not move are read for a spot's preference (fields and the photo, never a library graphic), so the
 * graphic seed moves no logo either (review R31 E1). The type seed still can: the logo keeps off the set text, whose
 * quads the pairing changes; spec 8.10 records it and `tests/logo.test.ts` bounds it (LOGO_TYPE_MOVES).
 */
import { contrast, luminance } from './colour';
import { contains, overlaps, rectQuad, type Quad, type Rect } from './geom';
import { sample } from './invariants';
import { measureUnder, photoOf, photoShare, ANY_COLOUR, PHOTO_FLOOR } from './photo';
import { mix, rng, shuffle } from './rng';
import type { GraphicItem, Item, Scene } from './scene';
import type { Spec } from './spec';
import { STYLES } from './styles';
import { STORY_TEXT_BOTTOM, STORY_TEXT_TOP } from './formats';
import type { Form } from '../data/palettes/types';
import { BLACK_ID, LOGO_BLACK, LOGO_WHITE, WHITE_ID } from '../data/palettes/system';
import type { SvgModel } from './svg';

export { logoRef, type LogoPlace, type LogoSize, type LogoSpec, type LogoTarget } from './logospec';
import { type LogoPlace, type LogoSize, type LogoSpec, type LogoTarget } from './logospec';

/** The longer side as a share of the canvas width (spec 8.10: a first pick, moved on the sheet). */
export const LOGO_SIZES: Record<LogoSize, number> = { s: 0.14, m: 0.2, l: 0.28 };
/** Where no place at the size asked has room, these smaller shares are tried in turn (the Logo page says so). */
const SMALLER = [0.2, 0.14, 0.11, 0.08];
/** The contrast the logo reaches against what is behind it, or it sits on a plate (spec 8.10). */
export const LOGO_RATIO = 3;
/** A PNG with more than this many flat colours offers Original and One colour only (spec 8.10). */
export const PNG_MAX_FLAT = 4;

/** A logo ready to draw: its size (the SVG's view box, or the PNG's pixels), its own colours, whether By colour is offered. */
export interface LogoData {
  id: string;
  kind: 'svg' | 'png';
  w: number; h: number;
  /** Its flat colours, #RRGGBB: what By colour maps (spec 8.10). */
  colours: string[];
  /** Every colour it can show (gradient stops, a PNG's main colours): what the contrast rule reads. */
  all: string[];
  /** By colour is offered: an SVG with no gradient or pattern, a PNG of at most PNG_MAX_FLAT flat colours. */
  map: boolean;
  svg?: SvgModel;
  img?: CanvasImageSource;
  /** What an SVG holds that is not drawn (text, mask, filter, marker, pattern): the Logo page names it (review R31 S3). */
  undrawn?: string[];
  /** Never released (the tools' test logos). */
  held?: boolean;
}

const registry = new Map<string, LogoData>();
export const registerLogo = (d: LogoData) => { registry.set(d.id, d); };
export const logoOf = (id: string | null | undefined): LogoData | undefined => (id ? registry.get(id) : undefined);
export const forgetLogo = (id: string) => { registry.delete(id); };
export const registeredLogos = (): string[] => [...registry.keys()];
/**
 * Which decoded logos to release (review R31 S6: a PNG logo is kept at up to 4096 px, about 64 MB decoded): every one
 * not in `keep` (the current design's and the shown Kept page's) and not held, as for photos (`toRelease`). Pure.
 */
export function logosToRelease(registered: readonly { id: string; held?: boolean }[], keep: Iterable<string | null | undefined>): string[] {
  const k = new Set([...keep].filter((x): x is string => !!x));
  return registered.filter((d) => !d.held && !k.has(d.id)).map((d) => d.id);
}
/** The registered logos, for the release (logodraw.ts also drops their tinted copies). */
export const registeredLogoData = (): LogoData[] => [...registry.values()];

/** The colour mode a logo is drawn in: By colour on a logo that does not offer it draws as uploaded. */
export function modeOf(spec: LogoSpec, d: LogoData): 'original' | 'one' | 'map' {
  const c = spec.colour;
  if (!c || c === 'original') return 'original';
  if ('one' in c) return 'one';
  return d.map ? 'map' : 'original';
}

/** A target as a colour of this design (its edited form): a role it lacks reads as its accent, then its ink. */
export function targetHex(t: LogoTarget, E: Form): string {
  if (t === WHITE_ID) return LOGO_WHITE;
  if (t === BLACK_ID) return LOGO_BLACK;
  return E[t] ?? E.accent ?? E.ink;
}

/** The colours the logo is drawn in, for paint (`colours`) and the contrast rule (`fills`). */
export function logoColours(spec: LogoSpec, d: LogoData, E: Form): { mode: 'original' | 'one' | 'map'; colours: Record<string, string>; fills: string[] } {
  const mode = modeOf(spec, d);
  if (mode === 'one') { const h = targetHex((spec.colour as { one: LogoTarget }).one, E); return { mode, colours: { one: h }, fills: [h] }; }
  if (mode === 'map') {
    const m = (spec.colour as { map: Record<string, LogoTarget> }).map, colours: Record<string, string> = {};
    for (const c of d.colours) colours[c] = m[c] ? targetHex(m[c], E) : c;
    return { mode, colours, fills: [...new Set(d.colours.map((c) => colours[c]))] };
  }
  return { mode, colours: {}, fills: [...d.all] };
}

/** The By colour map Advanced starts from: the first colour to ink, the second to accent, the rest to ink (spec 8.10). */
export function firstMap(d: LogoData): Record<string, LogoTarget> {
  return Object.fromEntries(d.colours.map((c, i) => [c, i === 1 ? 'accent' : 'ink'] as [string, LogoTarget]));
}

// ---------------------------------------------------------------------------------------------------------------
// what is behind it

/**
 * Every colour that can sit behind a quad among items[0..upto): rects and graphics over it (a photo measured on its
 * grid where the quad lies wholly in it), down to the first opaque item that holds it, else the ground. Text is not
 * read: the logo keeps off it.
 */
export function behindQuad(items: readonly Item[], upto: number, q: Quad, ground: string): string[] {
  const out = new Set<string>();
  for (let j = upto - 1; j >= 0; j--) {
    const it = items[j];
    if (it.kind === 'text') continue;
    if (it.kind === 'graphic') {
      if (it.pass || it.layer === 'mark' || !overlaps(it.quad, q)) continue;
      if (it.name === 'photo') {
        const p = photoOf(String(it.params.id)), m = p ? measureUnder(p, it, q) : null;
        if (m) { out.add(m.lo); out.add(m.hi); return [...out]; }
        (p ? it.fills : ANY_COLOUR).forEach((c) => out.add(c));
        continue;
      }
      it.fills.forEach((c) => out.add(c));
      if (it.plate) out.add(it.plate);
      continue;
    }
    if (overlaps(it.quad, q)) {
      sample(it.fill, q).forEach((c) => out.add(c));
      if (contains(it.quad, q)) return [...out];
    }
    if (it.shadowQuad && it.shadow && overlaps(it.shadowQuad, q)) out.add(it.shadow.fill);
  }
  out.add(ground);
  return [...out];
}

/**
 * The lowest contrast of any logo colour against any colour behind. Where more than one colour is behind it, a logo
 * colour whose luminance lies between theirs reads as 1: their edges blend through every colour between them (a hairline,
 * a star at part opacity), and one of those blends is as light as the logo colour. So the logo must be lighter or darker
 * than everything behind it, as text over a photo must (spec 8.9).
 */
export function worstContrast(fills: readonly string[], bg: readonly string[]): number {
  let w = Math.min(...fills.flatMap((c) => bg.map((b) => contrast(c, b))), Infinity);
  if (bg.length > 1) {
    const ls = bg.map(luminance), lo = Math.min(...ls), hi = Math.max(...ls);
    for (const c of fills) { const L = luminance(c); if (L > lo + 1e-9 && L < hi - 1e-9) w = Math.min(w, 1); }
  }
  return w;
}

// ---------------------------------------------------------------------------------------------------------------
// placing it

/** The room the logo stays inside (spec 8.10: the margins; in 9:16 the text zone of spec 3 too). */
export function logoSafe(spec: Spec, W: number, H: number): Rect {
  const prm = spec.params['layout.margin'], own = STYLES[spec.style].margin;
  const k = (spec.style === 'swiss' || spec.style === 'brutal') && typeof prm === 'number' && Number.isFinite(prm) ? Math.max(0.5, Math.min(1.5, prm)) : 1;
  const M = own * k, story = spec.format === '9:16';
  const top = story ? STORY_TEXT_TOP : M, bot = story ? STORY_TEXT_BOTTOM : H - M;
  return { x: M, y: top, w: W - 2 * M, h: bot - top };
}

/** Whether Art Deco and Punk / Zine set the logo at the head of the page: `corner` is the head and `footer` the foot (spec 8.16), else the layout seed. */
export const headLogo = (spec: Spec): boolean => (spec.logo?.place ? spec.logo.place === 'corner' : rng(mix(spec.seeds.layout, 0x1063))() < 0.5);
/** The heights of a logo's box that a room of `h` holds, from the size that the design asks for down; empty without a logo. */
export function logoHeights(spec: Spec, W: number, h: number): number[] {
  const d = logoOf(spec.logo?.id);
  if (!d || !spec.logo) return [];
  const want = LOGO_SIZES[spec.logo.size];
  return [want, ...SMALLER.filter((s) => s < want - 1e-9)].map((s) => boxAt(d, s, W).bh).filter((x) => x <= h);
}

/** The logo's own rect and the box round it (the plate's room, always kept) at a share of the width. */
function boxAt(d: LogoData, share: number, W: number): { lw: number; lh: number; pad: number; bw: number; bh: number } {
  const long = share * W, a = d.w / d.h;
  const lw = a >= 1 ? long : long * a, lh = a >= 1 ? long / a : long;
  const p = Math.max(10, 0.12 * Math.min(lw, lh));
  return { lw, lh, pad: p, bw: lw + 2 * p, bh: lh + 2 * p };
}

/** The gap the logo's box keeps off text, marks and text plates, as a share of the width. */
const GAP = 0.012;
/** Where the logo item goes among the items: before the copier pass (spec 8.10: the pass applies to it), else last. */
const insertAt = (items: readonly Item[]) => { const i = items.findIndex((it) => it.kind === 'graphic' && it.pass); return i < 0 ? items.length : i; };

/** Candidate top-left corners for a box bw x bh in `safe`, in the order a place tries them. */
function candidates(place: LogoPlace | null, safe: Rect, bw: number, bh: number, seed: number): { x: number; y: number; at: string }[] {
  const x0 = safe.x, y0 = safe.y, x1 = safe.x + safe.w - bw, y1 = safe.y + safe.h - bh, xm = safe.x + (safe.w - bw) / 2;
  if (x1 < x0 - 1e-6 || y1 < y0 - 1e-6) return [];
  const r = rng(mix(seed, 0x1060));
  const corners = shuffle(r, [{ x: x0, y: y0, at: 'corner' }, { x: x1, y: y0, at: 'corner' }, { x: x0, y: y1, at: 'corner' }, { x: x1, y: y1, at: 'corner' }]);
  const footer = [{ x: xm, y: y1, at: 'footer' }, ...shuffle(r, [{ x: x0, y: y1, at: 'footer' }, { x: x1, y: y1, at: 'footer' }])];
  const grid: { x: number; y: number; at: string }[] = [];
  const N = 8;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) grid.push({ x: x0 + ((x1 - x0) * i) / N, y: y0 + ((y1 - y0) * j) / N, at: 'free' });
  const auto = [...shuffle(r, [...corners, footer[0], { x: xm, y: y0, at: 'top' }]), ...shuffle(r, grid)];
  if (place === 'corner') return [...corners, ...auto];
  if (place === 'footer') return [...footer, ...auto];
  return auto;
}

/**
 * Tiles (spec 8.12): candidates inside one tile, never across an edge: colour tiles first (with `colourOnly`, only
 * them: `addLogo` tries them at every size before any other tile), then the tiles that hold text
 * (the logo keeps off the text itself), then graphic and photo tiles; in each, the corners of the tile's padded room and
 * its centre. Each carries the tile's room as its safe area. Paper tiles are not preferred: which tile is paper is the
 * colour seed's, and the colour seed moves no logo (9.3).
 */
function tileCandidates(sc: Scene, place: LogoPlace | null, bw: number, bh: number, seed: number, colourOnly = false): { x: number; y: number; at: string; safe: Rect }[] {
  const tiles = sc.tiles ?? [], r = rng(mix(seed, 0x1061)), pad = sc.w / 24, story = sc.format === '9:16';
  const rank = (t: (typeof tiles)[number]) => (t.kind === 'colour' ? 0 : t.kind === 'graphic' || t.kind === 'photo' ? 2 : 1);
  const groups = [0, 1, 2].map((k) => shuffle(r, tiles.filter((t) => rank(t) === k))).slice(0, colourOnly ? 1 : 3);

  const out: { x: number; y: number; at: string; safe: Rect }[] = [];
  for (const g of groups) for (const t of g) {
    let y0 = t.r.y + pad, y1 = t.r.y + t.r.h - pad;
    if (story) { y0 = Math.max(y0, STORY_TEXT_TOP); y1 = Math.min(y1, STORY_TEXT_BOTTOM); }
    const safe = { x: t.r.x + pad, y: y0, w: t.r.w - 2 * pad, h: y1 - y0 };
    const x0 = safe.x, x1 = safe.x + safe.w - bw, ya = safe.y, yb = safe.y + safe.h - bh;
    if (x1 < x0 - 1e-6 || yb < ya - 1e-6) continue;
    // a tile at the foot of the page gives the footer its foot corners (spec 8.10: Footer keeps to the foot)
    const foot = t.r.y + t.r.h >= sc.h - 1 || (story && t.r.y + t.r.h >= STORY_TEXT_BOTTOM);
    const corners = shuffle(r, [{ x: x0, y: ya }, { x: x1, y: ya }, { x: x0, y: yb }, { x: x1, y: yb }]).map((c) => ({ ...c, at: foot && c.y === yb ? 'footer' : 'corner', safe }));
    out.push(...corners, { x: (x0 + x1) / 2, y: (ya + yb) / 2, at: 'free', safe });
  }
  return out;
}

/**
 * De Stijl (spec 8.14): candidates inside one ground or grey field, never across a bar: the field kept for the logo, then
 * the empty ones, then those that hold text (the logo keeps off the text itself); in each, the corners of its padded room.
 */
function fieldCandidates(sc: Scene, place: LogoPlace | null, bw: number, bh: number, seed: number): { x: number; y: number; at: string; safe: Rect }[] {
  const r = rng(mix(seed, 0x1062)), pad = sc.lattice!.pad, story = sc.format === '9:16', rank = ['logo', 'none', 'text'], out: { x: number; y: number; at: string; safe: Rect }[] = [];
  for (const k of rank) for (const f of shuffle(r, sc.fields!.filter((x) => x.hold === k && x.kind !== 'colour'))) {
    let y0 = f.r.y + pad, y1 = f.r.y + f.r.h - pad;
    if (story) { y0 = Math.max(y0, STORY_TEXT_TOP); y1 = Math.min(y1, STORY_TEXT_BOTTOM); }
    const safe = { x: f.r.x + pad, y: y0, w: f.r.w - 2 * pad, h: y1 - y0 }, x1 = safe.x + safe.w - bw, yb = safe.y + safe.h - bh;
    if (x1 < safe.x - 1e-6 || yb < safe.y - 1e-6) continue;
    const foot = f.r.y + f.r.h >= sc.h - 1 || (story && f.r.y + f.r.h >= STORY_TEXT_BOTTOM);
    out.push(...shuffle(r, [{ x: safe.x, y: safe.y }, { x: x1, y: safe.y }, { x: safe.x, y: yb }, { x: x1, y: yb }]).map((c) => ({ ...c, at: foot && c.y === yb ? 'footer' : 'corner', safe })));
  }
  // where a field without text holds it, no other: the set text moves with the type seed, the logo does not
  const bare = out.filter((c) => !sc.fields!.some((f) => f.hold === 'text' && contains(rectQuad(f.r), rectQuad(c.safe))));
  return bare.length ? bare : out;
}

/** Art Deco (spec 8.16): on the axis, in the room that the page keeps for it at the head or the foot of its words, and no other place; Punk / Zine (8.17) on the left margin of such a room (`left`). */
function axisCandidates(R: Rect, W: number, at: LogoPlace, bw: number, bh: number, left = false): { x: number; y: number; at: string; safe: Rect }[] {
  return bw <= R.w + 1e-6 && bh <= R.h + 1e-6 ? [{ x: left ? R.x : (W - bw) / 2, y: at === 'footer' ? R.y + R.h - bh : R.y, at, safe: R }] : [];
}

/** What the Scene says of its logo (the Logo page): where it went, at what share, on a plate or not, and why if moved. */
export interface LogoNote { drawn: boolean; at: string; share: number; plate: boolean; note?: string; }

/**
 * The Scene with the design's logo added (spec 8.10); unchanged where the spec has none or it is not registered. `E`
 * is the design's palette form as edited (spec 5): the colours a role names.
 */
export function addLogo(sc: Scene, spec: Spec, E: Form): Scene {
  const L = spec.logo, d = logoOf(L?.id);
  if (!L || !d) return sc;
  const W = sc.w, H = sc.h, safe = logoSafe(spec, W, H), at = insertAt(sc.items);
  const gap = GAP * W;
  // what the logo keeps off: every text item, every mark, every plate under text (boxes only: 9.3)
  // read on their own quads, so a turned text item keeps only its own room, not its bounds' (a tilted page has room)
  const keep = sc.items.filter((it) => it.kind === 'text' || (it.kind === 'graphic' && it.layer === 'mark') || (it.kind === 'rect' && (it.plate || it.repair))).map((it) => it.quad);
  // Constructivist (spec 8.15): first off the rooms of the text too, which no face changes; then off the text alone
  let rooms: readonly Quad[] = sc.rooms ?? [];
  const free = (b: Rect) => { const q = rectQuad(b); return ![...keep, ...rooms].some((k) => overlaps(q, k, -gap)); };
  // clear: no field edge and no photo under it, so it most likely needs no plate. Read from what the graphic seed does
  // not move (review R31 E1: a spot chosen by the library graphics under it moved with the graphic seed in 28 of 320)
  const clear = (b: Rect) => {
    const q = rectQuad(b);
    return sc.items.slice(0, at).every((it) => {
      if (it.kind === 'text' || (it.kind === 'graphic' && it.name !== 'photo') || !overlaps(it.quad, q)) return true;
      return it.kind === 'rect' && contains(it.quad, q);
    });
  };
  // the photo shows as much of its box as spec 8.9 asks with the logo over it (review R31 M7): the logo and its plate
  // count as a cover, and a spot that takes the share under PHOTO_FLOOR (or under what it was, where it was less) is skipped
  const pi = sc.items.findIndex((it, j) => j < at && it.kind === 'graphic' && it.name === 'photo');
  const base = pi < 0 ? 1 : photoShare(sc.items, pi, W, H);
  const shows = (b: Rect) => {
    if (pi < 0 || !overlaps(sc.items[pi].quad, rectQuad(b))) return true;
    const cover = { kind: 'rect', quad: rectQuad(b), fill: sc.ground } as unknown as Item;
    return photoShare([...sc.items.slice(0, at), cover, ...sc.items.slice(at)], pi, W, H) >= Math.min(PHOTO_FLOOR, base) - 1e-9;
  };
  const want = LOGO_SIZES[L.size];
  const shares = [want, ...SMALLER.filter((s) => s < want - 1e-9)];
  // Tiles (spec 8.12, review R38 S2): a colour tile at any of the sizes before a tile that holds something
  const passes = sc.tiles?.some((t) => t.kind === 'colour') ? [true, false] : sc.rooms ? [true, false] : [false];
  for (const colourOnly of passes) for (const share of shares) {
    if (sc.rooms) rooms = colourOnly ? sc.rooms : [];
    const g = boxAt(d, share, W);
    const list = (sc.logoRoom ? axisCandidates(sc.logoRoom, W, headLogo(spec) ? 'corner' : 'footer', g.bw, g.bh, sc.style === 'punk') : sc.fields ? fieldCandidates(sc, L.place, g.bw, g.bh, spec.seeds.layout) : sc.tiles ? tileCandidates(sc, L.place, g.bw, g.bh, spec.seeds.layout, colourOnly) : candidates(L.place, safe, g.bw, g.bh, spec.seeds.layout).map((c) => ({ ...c, safe })))
      .map((c) => ({ ...c, b: { x: c.x, y: c.y, w: g.bw, h: g.bh } }));
    const ok = list.filter((c) => free(c.b) && shows(c.b));
    if (!ok.length) continue;
    // a pinned place keeps to its own spots first; in each group, a clear spot before one over shapes
    const own = L.place ? ok.filter((c) => c.at === L.place) : [];
    const pool = own.length ? own : ok;
    const pick = pool.find((c) => clear(c.b)) ?? pool[0];
    const b = pick.b, q = rectQuad(b);
    const inner = { x: b.x + g.pad, y: b.y + g.pad, w: g.lw, h: g.lh };
    const col = logoColours(L, d, E);
    const bg = behindQuad(sc.items, at, rectQuad(inner), sc.ground);
    let plate: string | undefined;
    if (worstContrast(col.fills, bg) < LOGO_RATIO - 1e-9) {
      // the design colour (or white or black) that reads best with every colour of the logo
      const cands = [...new Set([E.ground, E.ink, E.accent, E.accent2, E.accent3, LOGO_WHITE, LOGO_BLACK].filter((c): c is string => !!c).map((c) => c.toUpperCase()))];
      let best = cands[0], score = -1;
      for (const c of cands) { const s = worstContrast(col.fills, [c]); if (s > score + 1e-9) { score = s; best = c; } }
      plate = best;
    }
    const moved = (L.place && pick.at !== L.place) ? `No room in the ${L.place}` : share < want - 1e-9 ? 'Smaller: no room at this size' : undefined;
    const item: GraphicItem = {
      kind: 'graphic', name: 'logo', box: b, seed: 0, skip: 0, colours: col.colours,
      params: { id: d.id, kind: d.kind, mode: col.mode, x: inner.x, y: inner.y, w: inner.w, h: inner.h, share, at: pick.at, sx: pick.safe.x, sy: pick.safe.y, sw: pick.safe.w, sh: pick.safe.h },
      fills: col.fills, quad: q, layer: 'front', tag: 'logo', ...(plate ? { plate } : {}),
    };
    const items = [...sc.items.slice(0, at), item, ...sc.items.slice(at)];
    return { ...sc, items, logo: { drawn: true, at: pick.at, share, plate: !!plate, ...(moved ? { note: moved } : {}) } };
  }
  return { ...sc, logo: { drawn: false, at: 'none', share: 0, plate: false, note: 'No room for the logo' } };
}

/** The logo item of a Scene, if it has one. */
export const logoItem = (sc: Scene): GraphicItem | undefined => sc.items.find((i): i is GraphicItem => i.kind === 'graphic' && i.name === 'logo');

/**
 * The rules of spec 8.10 on the Scene, as 9.2 failures: inside the margins (rule 1), over no text box (rule 3), 3:1
 * against what is behind it or on a plate (rule 4).
 */
export function logoFailures(sc: Scene): { rule: number; part: string; msg: string }[] {
  const out: { rule: number; part: string; msg: string }[] = [];
  sc.items.forEach((it, i) => {
    if (it.kind !== 'graphic' || it.name !== 'logo') return;
    const P = it.params as Record<string, number>, safe = { x: P.sx, y: P.sy, w: P.sw, h: P.sh };
    if (!contains(rectQuad(safe), it.quad)) out.push({ rule: 1, part: 'logo', msg: 'outside the margins' });
    for (const t of sc.items) if (t.kind === 'text' && overlaps(t.quad, it.quad)) out.push({ rule: 3, part: 'logo', msg: `over ${t.slot}.${t.part}` });
    if (!it.plate) {
      const bg = behindQuad(sc.items, i, rectQuad({ x: P.x, y: P.y, w: P.w, h: P.h }), sc.ground), r = worstContrast(it.fills, bg);
      if (r < LOGO_RATIO - 1e-6) out.push({ rule: 4, part: 'logo', msg: `contrast ${r.toFixed(2)} < ${LOGO_RATIO} with no plate` });
    }
  });
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// a PNG's colours

/**
 * A PNG's flat colours (spec 8.10), from its RGBA pixels: fully opaque pixels gathered into colours (each within 48 of
 * the first of its group), the edges (part-transparent pixels, and opaque groups under 1% of the opaque pixels) set
 * aside. `flat`: at most PNG_MAX_FLAT groups, together at least 95% of the opaque pixels. `all`: the groups of at
 * least 1%, most first, at most 12. Pure.
 */
export function pngColours(px: Uint8ClampedArray | Uint8Array, w: number, h: number): { colours: string[]; all: string[]; flat: boolean } {
  const bins = new Map<number, { n: number; r: number; g: number; b: number }>();
  let opaque = 0;
  for (let i = 0; i < w * h * 4; i += 4) {
    if (px[i + 3] < 255) continue;
    opaque++;
    const k = ((px[i] >> 3) << 10) | ((px[i + 1] >> 3) << 5) | (px[i + 2] >> 3);
    const e = bins.get(k);
    if (e) { e.n++; e.r += px[i]; e.g += px[i + 1]; e.b += px[i + 2]; } else bins.set(k, { n: 1, r: px[i], g: px[i + 1], b: px[i + 2] });
  }
  if (!opaque) return { colours: [], all: [], flat: false };
  const groups: { c: [number, number, number]; n: number }[] = [];
  for (const e of [...bins.values()].sort((a, b) => b.n - a.n)) {
    const c: [number, number, number] = [e.r / e.n, e.g / e.n, e.b / e.n];
    const g = groups.find((x) => Math.hypot(x.c[0] - c[0], x.c[1] - c[1], x.c[2] - c[2]) <= 48);
    if (g) g.n += e.n; else groups.push({ c, n: e.n });
  }
  const big = groups.filter((g) => g.n >= 0.01 * opaque).sort((a, b) => b.n - a.n);
  const hex = (c: [number, number, number]) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  const cover = big.reduce((a, g) => a + g.n, 0) / opaque;
  const flat = big.length >= 1 && big.length <= PNG_MAX_FLAT && cover >= 0.95;
  const all = big.slice(0, 12).map((g) => hex(g.c));
  return { colours: flat ? all : [], all, flat };
}

/** The flat colour a pixel maps from (By colour on a PNG): the nearest of `colours`. Pure. */
export function nearestColour(r: number, g: number, b: number, colours: readonly [number, number, number][]): number {
  let best = 0, bd = Infinity;
  for (let i = 0; i < colours.length; i++) { const c = colours[i], dd = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2; if (dd < bd) { bd = dd; best = i; } }
  return best;
}
