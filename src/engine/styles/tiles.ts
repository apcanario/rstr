/** Tiles (spec 8.12): the page cut into flat-colour tiles, each holding one thing. One manner, no dialects. */
import { tilesGraphics } from '../parts/graphics/tiles';
import { tilesGround } from '../parts/ground/tiles';
import { tilesLayout } from '../parts/layout/tiles';
import { tilesPalette } from '../parts/palette/tiles';
import { tilesType } from '../parts/type/tiles';
import { style } from './types';

export const tiles = style('tiles', 'Tiles', 'Flat tiles, one thing in each', { ground: tilesGround, layout: tilesLayout, type: tilesType, graphics: tilesGraphics, palette: tilesPalette });
