/**
 * De Stijl ground (spec 8.14, R34): the paper, the grey and the colour fields, then the bars over them in ink. Which accent
 * a colour field takes is the colour stream's; where everything lies is the plan's.
 */
import { mkRect } from '../../items';
import { fieldFills } from '../shared/destijl';
import type { GroundPart } from '../types';

export const destijlGround: GroundPart = {
  id: 'destijl', uses: [],
  ground(c, plan) {
    const ds = plan.ds;
    if (!ds) return [];
    const fills = fieldFills(ds, c.P, c.spec.seeds.colour);
    return [
      ...ds.fields.flatMap((f, i) => (f.kind === 'ground' ? [] : [{ ...mkRect(f.r, fills[i].fill, { part: 'field' }), ...(fills[i].mixed ? { mixed: { fill: fills[i].mixed! } } : {}) }])),
      ...ds.bars.map((b) => mkRect(b.r, c.P.ink, { part: 'bar' })),
    ];
  },
};
