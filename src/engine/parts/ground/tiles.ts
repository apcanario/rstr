/**
 * Tiles ground (spec 8.12, R38): the paper (the Scene's ground, the strip round the tiling where marks are on), and one
 * flat field per tile from the palette's fields and its paper, picked by the colour stream (shared/tiles.ts
 * `tileColours`): two tiles that share an edge never share one, paper takes at most a third of the tiles.
 */
import { mkRect } from '../../items';
import type { RectItem } from '../../scene';
import { tileColours } from '../shared/tiles';
import type { GroundPart } from '../types';

export const tilesGround: GroundPart = {
  id: 'tiles', uses: [],
  ground(c, plan) {
    const tp = plan.tiles;
    if (!tp) return [];
    const cols = tileColours(tp.tiles, c.P, c.spec.seeds.colour);
    return tp.tiles.map((t, i): RectItem => ({ ...mkRect(t.r, cols[i].field, { part: 'field' }), tile: i }));
  },
};
