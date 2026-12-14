/**
 * Tiles layout (spec 8.12, R38): the page cut into tiles of whole cells (6 columns by 6, 8 or 10 rows), no gutter, no
 * margin, the tiling inside the marks' strip where marks are on; eight layouts, each a rule for the first cuts, then
 * cuts in two along grid lines until there is a tile for every module; the need of each text module (from its words);
 * the module in each tile; the title's size class. Everything is the layout stream's (shared/tiles.ts `tilePlan`).
 * No tilt, no quarter turn, no bleed, no oversize title (8.12: nothing crosses a tile's edge).
 */
import { choice, layoutPicker, sizeControl, withDrawn, type Choice, type ControlQuery, type Value } from '../../controls';
import { MODULE_MAX, type Spec } from '../../spec';
import { tilePlan } from '../shared/tiles';
import { TILE_LAYOUTS } from '../shared/tiles-lists';
import { basePlan, type LayoutPart } from '../types';

const MODULE_LABEL = { graphic: 'Graphic', photo: 'Photo', colour: 'Colour' } as const;

/**
 * The Modules steppers (spec 10.3): one per kind with its count, Auto first (the layout stream's counts). A step sets
 * `pick.modules` whole, from what the design draws for the other two kinds, so only the stepped count moves.
 */
export function moduleControls(q: ControlQuery): Choice[] {
  const drawn = q.scene.modules ?? { graphic: 0, photo: 0, colour: 0, text: 0 };
  return (['graphic', 'photo', 'colour'] as const).map((k) => {
    const c = choice('modules.' + k, MODULE_LABEL[k], { at: 'modules', key: k }, null, Array.from({ length: MODULE_MAX[k] + 1 }, (_, i) => i), (v) => String(v));
    c.set = (s: Spec, v: Value): Spec => {
      if (v === null) return { ...s, pick: { ...s.pick, modules: null } };
      const base = s.pick.modules ?? { graphic: drawn.graphic, photo: drawn.photo, colour: drawn.colour };
      return { ...s, pick: { ...s.pick, modules: { ...base, [k]: Math.max(0, Math.min(MODULE_MAX[k], Number(v))) } } };
    };
    return withDrawn(c, drawn[k]);
  });
}

export const tilesLayout: LayoutPart = {
  id: 'tiles', layouts: [...TILE_LAYOUTS], margin: 45,
  // spec 10.3 Tiles: the layout picker, Modules, the title size (small, normal); no transform, margin, columns or share
  controls: (q) => [layoutPicker(TILE_LAYOUTS), ...moduleControls(q), sizeControl(['small', 'normal'])],
  plan(c) {
    const tp = tilePlan(c.spec, c.W, c.H, c.k);
    if (!tp) return null;
    const page = { x: 0, y: 0, w: c.W, h: c.H };
    const plan = basePlan(tp.layout, page, Math.round(tp.pad));
    plan.size = tp.size;
    plan.module = tp.grid.w / 6;
    plan.cols = 6;
    plan.tiles = tp;
    const lead = tp.tiles.find((t) => t.mod.lead);
    plan.boxes = { text: page, ...(lead ? { title: lead.inner } : {}) };
    return plan;
  },
};
