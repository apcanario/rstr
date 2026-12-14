/**
 * Tiles graphics (spec 8.12, R38): one graphic per graphic module, centred in its tile inside the padding, drawn in the
 * tile's text colour alone (no plate, no cut-in, no tint, no word or number); two graphic modules draw different
 * graphics where the list allows; the Elements filter applies. The design's one photo goes in the first photo module,
 * edge to edge, cropped to cover its tile about `photo.focus` at the layout stream's scale (1 to 1.6), in its treatment:
 * `tile` six rolls in ten, else halftone, threshold or dither, each in the tile's text colour on its field. A photo
 * module with no photo to draw is drawn as a graphic module. Everything here is the graphic stream's or the plan's, so
 * it never moves text.
 */
import { luminance } from '../../colour';
import { GRAPHICS, prepare } from '../../graphics';
import { chooseParams, paramKey } from '../../graphics/params';
import { mkGraphic } from '../../items';
import { coverRect, photoItem, photoOf, type PhotoData } from '../../photo';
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
/** Library ranges Tiles draws less of: gradgrid without its tint grade (a tint is a second colour, 8.12), topo's renders. */
export const TILES_RANGES: Record<string, Record<string, [number, number]>> = { gradgrid: { what: [0, 1] }, topo: { render: [0, 4] } };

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

function photoAt(c: Parameters<GraphicsPart['place']>[0], p: PhotoData, t: PlanTile, i: number, field: string, text: string): GraphicItem {
  const { spec, P, W } = c;
  const tr = treatOf(spec, P, TILES_TREATMENTS);
  // its two colours are the tile's (spec 8.12): the text colour and the field, darkest first; a halftone's dots are the
  // text colour on the field, light dots on a deep field
  if (tr.name !== 'colour' && tr.name !== 'mono' && tr.name !== 'posterise') {
    tr.colours = [text, field].sort((a, b) => luminance(a) - luminance(b));
    if (tr.name === 'halftone') tr.inv = luminance(field) < luminance(text);
    delete tr.duo;
  }
  const { x, y } = focusCrop(t.r, p.w, p.h, t.scale ?? 1, spec.photo?.focus);
  const g = photoItem(p, { role: 'box', box: t.r, layer: 'back', at: 0, cut: 'rect' }, t.scale ?? 1, x, y, P.ground, tr, W / 1080);
  return { ...g, tile: i, params: { ...g.params, focusX: spec.photo?.focus?.x ?? 0.5, focusY: spec.photo?.focus?.y ?? 0.5 } };
}

export const tilesGraphics: GraphicsPart = {
  id: 'tiles', uses: TILES_GRAPHICS, vocab: TILES_GRAPHICS, motifs: TILES_GRAPHICS,
  treatments: TILES_TREATMENTS,
  ranges: TILES_RANGES,
  ownPhoto: true,
  // a picked graphic is drawn in the first graphic module (the tests force each graphic this way)
  pickFor: (name) => ({ motif: name }),
  // spec 10.3 Tiles: the first graphic module's graphic and the parameters of each graphic drawn; no second, no cut-in
  controls: (q) => [motifPicker(TILES_GRAPHICS, 'Graphic'), ...libraryControls(q, TILES_GRAPHICS, TILES_RANGES)],
  place(c, plan) {
    const tp = plan.tiles;
    if (!tp) return [];
    const { spec, rg, W } = c, cols = tileColours(tp.tiles, c.P, spec.seeds.colour);
    const allowed = allowedOf(spec.pick.elements, TILES_GRAPHICS);
    const motif = spec.pick.motif && allowed.includes(spec.pick.motif) ? spec.pick.motif : null;
    const photo = photoOf(spec.photo?.id);
    const out: Item[] = [], used: string[] = [];
    let photoDone = false, j = 0;
    tp.tiles.forEach((t, i) => {
      const { field, text } = cols[i];
      if (t.mod.kind === 'photo' && photo && !photoDone) { photoDone = true; out.push(photoAt(c, photo, t, i, field, text)); return; }
      if (t.mod.kind !== 'graphic' && t.mod.kind !== 'photo') return;
      // every graphic module takes the same draws whatever is picked, so a pick moves nothing else
      const u = rg(), pool = allowed.filter((n) => !used.includes(n)), from = pool.length ? pool : allowed;
      if (!from.length) { j++; return; }
      const name = j === 0 && motif ? motif : from[Math.floor(u * from.length)];
      used.push(name);
      const G = GRAPHICS[name], ps = chooseParams(G, spec.params, rg), ur = rg(), ui = rg(), ul = rg(), uc = rg();
      if (name === 'topo') {
        const set = spec.params[paramKey('topo', 'render')];
        ps.render = typeof set === 'number' ? topoRender(Math.round(set)) : TILES_TOPO[Math.floor(ur * TILES_TOPO.length)];
        ps.interval ??= 6 + Math.floor(ui * 30);
        ps.landform ??= Math.floor(ul * 7);
        ps.crop ??= uc * 0.6;
      }
      if (name === 'flow') { ps.interval ??= 6 + Math.floor(ui * 30); ps.landform ??= Math.floor(ul * 7); }
      if (name === 'gradgrid' && ps.what === 2) ps.what = 0;
      const pad = tp.pad, box = { x: t.r.x + pad, y: t.r.y + pad, w: Math.max(1, t.r.w - 2 * pad), h: Math.max(1, t.r.h - 2 * pad) };
      const colours = { a: text, ink: text, bg: field };
      const g = prepare(mkGraphic(name, box, mix(spec.seeds.graphic, 0x6100 + j), 0, colours, [text], { W, mod: tp.grid.w / 6, oneInk: true, ...ps }), G);
      out.push({ ...g, layer: 'back', tile: i, ...(j === 0 ? { lead: true } : {}) });
      j++;
    });
    return out as GraphicItem[];
  },
};
