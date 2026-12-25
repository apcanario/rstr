/**
 * De Stijl layout (spec 8.14, R34): the lattice is the layout. Bars, level and upright, divide the page into fields; eight
 * layouts, each a rule for the first bars; then bars along free positions until there is a field for everything the design
 * holds. All of it is the layout stream's and the words' (shared/destijl.ts `dsPlan`). No tilt, no quarter turn, no bleed.
 */
import { choice, layoutPicker, type Control, type Ranged } from '../../controls';
import { DS_BAR, DS_COLOURS, DS_LAYOUTS, dsPlan, innerOf } from '../shared/destijl';
import { basePlan, type LayoutPart } from '../types';

export const destijlLayout: LayoutPart = {
  id: 'destijl', layouts: [...DS_LAYOUTS], margin: 45,
  // spec 8.14, 10.3: the bar, how many colour fields, the layout picker; no transform, margin, columns or cut-in
  controls: (q) => {
    const at = q.scene.items.find((i) => i.kind === 'rect' && i.part === 'bar'), bar = at && at.kind === 'rect' ? (Math.min(at.r.w, at.r.h) * 1080) / q.scene.w : undefined;
    const range: Ranged = { kind: 'range', id: 'layout.bar', label: 'Bar', where: { at: 'params', key: 'layout.bar' }, facet: 'layout', min: DS_BAR.min, max: DS_BAR.max, step: 1, ...(bar ? { shown: Math.round(bar) } : {}) };
    const n = q.scene.fields?.filter((f) => f.kind === 'colour').length, colours = choice('layout.colours', 'Colours', { at: 'params', key: 'layout.colours' }, 'layout', Array.from({ length: DS_COLOURS.max }, (_, i) => i + DS_COLOURS.min), (v) => String(v));
    return [layoutPicker(DS_LAYOUTS), range, n ? { ...colours, drawn: n } : colours] as Control[];
  },
  plan(c) {
    const ds = dsPlan(c.spec, c.W, c.H, c.k), page = { x: 0, y: 0, w: c.W, h: c.H }, plan = basePlan(ds.layout, page, ds.pad), lead = ds.fields.find((f) => f.lead), g = ds.fields.find((f) => f.hold === 'graphic' || f.hold === 'planes' || f.hold === 'panel');
    plan.ds = ds;
    plan.module = ds.grid.w / 8;
    plan.titleUp = !!lead?.up;
    plan.boxes = { text: { x: ds.pad, y: c.top, w: c.W - 2 * ds.pad, h: c.bot - c.top }, ...(lead ? { title: innerOf(lead.r, ds.pad, c.story) } : {}), ...(g ? { graphic: g.r } : {}) };
    // `open` has no bar
    if (!ds.bars.length) plan.inert = ['layout.bar'];
    return plan;
  },
};
