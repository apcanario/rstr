/** Punk / Zine's ground (spec 8.17, R37): the sheet, which the Scene fills, and the pass of the copier over everything, the one of the photocopy dialect (8.2). */
import { copierPass } from '../shared/copier';
import { libraryControls } from '../../controls';
import type { GroundPart } from '../types';

export const punkGround: GroundPart = {
  id: 'punk', uses: ['copier'],
  controls: (q) => libraryControls(q, ['copier']),
  ground: () => [],
  // a clean copy: finer grain, no dark edges but by hand, and the greys pushed out
  pass: (c, _plan, items) => copierPass(c, items, { grain: 0.55, streaks: 0.012, edges: 0, contrast: 1.2 }),
};
