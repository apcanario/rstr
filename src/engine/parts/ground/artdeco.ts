/** Art Deco's ground (spec 8.16, R36): the paper, which the Scene fills, and the frame one margin in from its edges. */
import { mkRect } from '../../items';
import { contrast } from '../../colour';
import { frameBars } from '../shared/artdeco';
import type { GroundPart } from '../types';

export const artdecoGround: GroundPart = {
  id: 'artdeco', uses: [],
  ground(c, plan) {
    const ad = plan.ad;
    if (!ad) return [];
    // in the metal, where that shows on the page
    const hex = contrast(c.P.accent, c.P.ground) >= 1.6 ? c.P.accent : c.P.ink;
    return frameBars(ad.frame, c.W, c.H).map((r) => mkRect(r, hex, { part: 'frame' }));
  },
};
