/**
 * Tiles graphics (spec 8.12, R38): one graphic per graphic module, centred in its tile inside the padding, drawn in the
 * tile's text colour alone (no plate, no cut-in, no tint, no word or number); two graphic modules draw different
 * graphics where the list allows; the Elements filter applies. The design's photos (up to four from R39) go one per photo
 * module in list order, each edge to edge, cropped to cover its tile about its own focus at the layout stream's scale
 * (1 to 1.6), in its own treatment:
 * `tile` six rolls in ten, else halftone, threshold or dither, each in the tile's text colour on its field. A photo
 * module with no photo to draw is drawn as a graphic module. Everything here is the graphic stream's or the plan's, so
 * it never moves text.
 */
import { luminance } from '../../colour';
import { GRAPHICS, prepare } from '../../graphics';
import { chooseParams, paramKey } from '../../graphics/params';
import { squaresGeom } from '../../graphics/squares';
import { mkGraphic } from '../../items';
import { coverRect, photoItem, photoOf, photosOf, type PhotoData } from '../../photo';
import { mix } from '../../rng';
import type { GraphicItem, Item } from '../../scene';
import { libraryControls, motifPicker } from '../../controls';
import { allowedOf } from '../../elements';
import { treatOf, type TreatList } from '../../treat';
import { tileColours, type PlanTile } from '../shared/tiles';
import { TILES_GRAPHICS } from '../shared/tiles-lists';
import type { GraphicsPart } from '../types';
import type { Rect } from '../../geom';

/** The treatments Tiles draws from (spec 8.12): `tile` six rolls in ten (4.5 against 1 each for the other three). */
export const TILES_TREATMENTS: TreatList = { allow: ['tile', 'halftone', 'threshold', 'dither'], favourite: 'tile', fav: 4.5 };
/** Topo's renders Tiles allows (spec 8.12): hairline, index and dashed; the others move to the nearest of them. */
export const TILES_TOPO = [0, 1, 4];
const topoRender = (v: number) => (v <= 0 ? 0 : v === 1 || v === 2 ? 1 : v === 3 ? 4 : 4);
/**
 * Library ranges Tiles draws less of: gradgrid without its tint grade (a tint is a second colour, 8.12), topo's renders;
 * tri as a row with no lean (review R38 S4: a wedge, chevrons and a tessellation run past their box, and a leaning
 * apex past its side, so the box cut them mid-shape); rings centred (they run to the box's farthest corner, so an
 * off-centre target was cut). A range of one value shows no control.
 */
export const TILES_RANGES: Record<string, Record<string, [number, number]>> = {
  gradgrid: { what: [0, 1] }, topo: { render: [0, 4] }, tri: { form: [1, 1], dir: [0, 0] }, rings: { cx: [0.5, 0.5], cy: [0.5, 0.5] },
  // review bundle 13 M4: in a tile the accent and the ink are one colour, so squares in 'a and ink' or 'ink and a'
  // filled one plain square; a loop at a small size was a small ring in its tile; a small satellite read as a bump on
  // the disc's edge, so it is at least the size that reads as a part of it
  squares: { fill: [0, 0] }, loop: { size: [0.85, 1] }, disc: { sat: [0.1, 0.14] },
};

/**
 * A parameter put into Tiles' range (TILES_RANGES): a value set by hand is clamped into it, a value the stream drew is
 * mapped across it from the library's range, so the stream takes the same draws. Pure.
 */
export function tilesRange(name: string, ps: Record<string, number>, set: (k: string) => boolean): Record<string, number> {
  const own = TILES_RANGES[name], G = GRAPHICS[name];
  if (!own || !G) return ps;
  const out = { ...ps };
  for (const [k, [lo, hi]] of Object.entries(own)) {
    const R = G.params[k], v = out[k];
    if (!R || typeof v !== 'number') continue;
    const u = R.max > R.min ? (v - R.min) / (R.max - R.min) : 0;
    const w = set(k) ? Math.max(lo, Math.min(hi, v)) : lo + (hi - lo) * Math.max(0, Math.min(1, u));
    out[k] = R.int ? Math.round(w) : w;
  }
  return out;
}

/**
 * Squares in a tile (review bundle 13 M4): with many squares in a small box the insets fell to a pixel or two and the
 * nest read as a plate. A count the stream drew is lowered until the narrowest inset is at least 2% of the box's short
 * side (and 3 px at 1080 wide); a count set by hand is kept. Pure.
 */
export function squaresCount(box: Rect, ps: Record<string, number>, W: number): number {
  const m = Math.min(box.w, box.h), floor = Math.max(0.02 * m, (3 * W) / 1080);
  let n = Math.round(ps.count);
  for (; n > 3; n--) {
    const { insets } = squaresGeom(box, { ...ps, count: n }, () => 0);
    if (Math.min(...insets) >= floor) break;
  }
  return n;
}

/**
 * A library graphic's box in its tile as Tiles draws it (spec 8.12: centred in its tile inside the padding; nothing
 * crosses a tile's edge, so no element is cut by the box either, review R38 S4): quarter's box is a whole number of its
 * square cells, dots' a whole number of its screen steps (the step no larger than the room), rings' a centred square,
 * each centred in the room. Every graphic is drawn with `inside`: rings out to the box's nearest side, crosshairs' arms
 * ending at its sides.
 * The parameters as drawn: the stream's, with a dot step that fits. Pure.
 */
export function wholeBox(name: string, room: Rect, ps: Record<string, number>, W: number): { box: Rect; ps: Record<string, number> } {
  const centred = (w: number, h: number): Rect => ({ x: room.x + (room.w - w) / 2, y: room.y + (room.h - h) / 2, w, h });
  if (name === 'quarter') {
    const cols = Math.max(1, Math.round(ps.cols ?? GRAPHICS.quarter.params.cols.def)), c = Math.min(room.w / cols, room.h);
    const rows = Math.max(1, Math.floor(room.h / c + 1e-9));
    return { box: centred(cols * c, rows * c), ps };
  }
  if (name === 'rings') {
    // centred in a square of the room's short side, drawn inside it (`inside`): the outermost ring stays whole
    const side = Math.min(room.w, room.h);
    return { box: centred(side, side), ps: { ...ps, cx: 0.5, cy: 0.5 } };
  }
  if (name === 'dots') {
    const step = Math.min(W * (ps.pitch ?? GRAPHICS.dots.params.pitch.def), room.w, room.h);
    const nx = Math.max(1, Math.floor(room.w / step + 1e-9)), ny = Math.max(1, Math.floor(room.h / step + 1e-9));
    // a hair under whole steps, so the screen's loop stops at the last whole dot whatever the rounding
    return { box: centred(nx * step - step * 1e-6, ny * step - step * 1e-6), ps: { ...ps, pitch: step / W } };
  }
  return { box: room, ps };
}

/**
 * The crop of a photo in its tile (spec 8.12): covering it at `scale`, the focus put at the tile's centre as far as the
 * picture allows. The offsets as `coverRect` reads them (0 to 1 across the room the scale leaves).
 */
export function focusCrop(b: Rect, iw: number, ih: number, scale: number, focus?: { x: number; y: number } | null): { x: number; y: number; d: Rect } {
  const f = focus ?? { x: 0.5, y: 0.5 }, d0 = coverRect(b, iw, ih, scale, 0, 0);
  const off = (size: number, room: number, fx: number) => (size - room > 0.5 ? Math.max(0, Math.min(1, (fx * size - room / 2) / (size - room))) : 0.5);
  const x = off(d0.w, b.w, f.x), y = off(d0.h, b.h, f.y);
  return { x, y, d: coverRect(b, iw, ih, scale, x, y) };
}

function photoAt(c: Parameters<GraphicsPart['place']>[0], p: PhotoData, t: PlanTile, i: number, field: string, text: string, k: number, focus: { x: number; y: number } | undefined): GraphicItem {
  const { spec, P, W } = c;
  const tr = treatOf(spec, P, TILES_TREATMENTS, k);
  // its two colours are the tile's (spec 8.12): the text colour and the field, darkest first; a halftone's dots are the
  // text colour on the field, light dots on a deep field
  if (tr.name !== 'colour' && tr.name !== 'mono' && tr.name !== 'posterise') {
    tr.colours = [text, field].sort((a, b) => luminance(a) - luminance(b));
    if (tr.name === 'halftone') tr.inv = luminance(field) < luminance(text);
    delete tr.duo;
  }
  const { x, y } = focusCrop(t.r, p.w, p.h, t.scale ?? 1, focus);
  const g = photoItem(p, { role: 'box', box: t.r, layer: 'back', at: 0, cut: 'rect' }, t.scale ?? 1, x, y, P.ground, tr, W / 1080);
  return { ...g, tile: i, params: { ...g.params, focusX: focus?.x ?? 0.5, focusY: focus?.y ?? 0.5 } };
}

export const tilesGraphics: GraphicsPart = {
  id: 'tiles', uses: TILES_GRAPHICS, vocab: TILES_GRAPHICS, motifs: TILES_GRAPHICS,
  treatments: TILES_TREATMENTS,
  ranges: TILES_RANGES,
  ownPhoto: true,
  // a picked graphic is drawn in the first graphic module (the tests force each graphic this way)
  pickFor: (name) => ({ motif: name }),
  // spec 10.3 Tiles: the first graphic module's graphic and the parameters of each graphic drawn; no second, no cut-in
  controls: (q) => [motifPicker(TILES_GRAPHICS, 'Graphic'), ...libraryControls(q, TILES_GRAPHICS, TILES_RANGES).filter((c) => c.max > c.min)],
  place(c, plan) {
    const tp = plan.tiles;
    if (!tp) return [];
    const { spec, rg, W } = c, cols = tileColours(tp.tiles, c.P, spec.seeds.colour);
    const allowed = allowedOf(spec.pick.elements, TILES_GRAPHICS);
    const motif = spec.pick.motif && allowed.includes(spec.pick.motif) ? spec.pick.motif : null;
    // the photos in list order, one per photo module in the plan's order (R39); photo k goes in the k-th photo module,
    // and a module whose photo is not on this phone (or that has none) is drawn as a graphic module
    const photos = photosOf(spec);
    const out: Item[] = [], used: string[] = [];
    let pk = 0, j = 0;
    tp.tiles.forEach((t, i) => {
      const { field, text } = cols[i];
      if (t.mod.kind === 'photo') {
        const k = pk++, e = photos[k], photo = e && photoOf(e.id);
        if (photo) { out.push(photoAt(c, photo, t, i, field, text, k, e.focus)); return; }
      }
      if (t.mod.kind !== 'graphic' && t.mod.kind !== 'photo') return;
      // every graphic module takes the same draws whatever is picked, so a pick moves nothing else
      const u = rg(), pool = allowed.filter((n) => !used.includes(n)), from = pool.length ? pool : allowed;
      if (!from.length) { j++; return; }
      const name = j === 0 && motif ? motif : from[Math.floor(u * from.length)];
      used.push(name);
      const G = GRAPHICS[name], isSet = (k: string) => typeof spec.params[paramKey(name, k)] === 'number';
      const ps = tilesRange(name, chooseParams(G, spec.params, rg), isSet), ur = rg(), ui = rg(), ul = rg(), uc = rg();
      if (name === 'topo') {
        const set = spec.params[paramKey('topo', 'render')];
        ps.render = typeof set === 'number' ? topoRender(Math.round(set)) : TILES_TOPO[Math.floor(ur * TILES_TOPO.length)];
        ps.interval ??= 6 + Math.floor(ui * 30);
        ps.landform ??= Math.floor(ul * 7);
        ps.crop ??= uc * 0.6;
      }
      if (name === 'flow') { ps.interval ??= 6 + Math.floor(ui * 30); ps.landform ??= Math.floor(ul * 7); }
      if (name === 'gradgrid' && ps.what === 2) ps.what = 0;
      if (name === 'tri') { ps.form = 1; ps.dir = 0; }
      const pad = tp.pad, room = { x: t.r.x + pad, y: t.r.y + pad, w: Math.max(1, t.r.w - 2 * pad), h: Math.max(1, t.r.h - 2 * pad) };
      const { box, ps: drawn } = wholeBox(name, room, ps, W);
      if (name === 'squares' && !isSet('count')) drawn.count = squaresCount(box, drawn, W);
      const colours = { a: text, ink: text, bg: field };
      const g = prepare(mkGraphic(name, box, mix(spec.seeds.graphic, 0x6100 + j), 0, colours, [text], { W, mod: tp.grid.w / 6, oneInk: true, inside: 1, ...drawn }), G);
      out.push({ ...g, layer: 'back', tile: i, ...(j === 0 ? { lead: true } : {}) });
      j++;
    });
    return out as GraphicItem[];
  },
};
