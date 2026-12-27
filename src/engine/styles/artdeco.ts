/** Art Deco (spec 8.16, R36): symmetry on the axis of the page, capitals set wide, a metal on a deep colour; no dialects. */
import { artdecoGraphics } from '../parts/graphics/artdeco';
import { artdecoGround } from '../parts/ground/artdeco';
import { artdecoLayout } from '../parts/layout/artdeco';
import { artdecoPalette } from '../parts/palette/artdeco';
import { artdecoType } from '../parts/type/artdeco';
import { style } from './types';

export const artdeco = style('artdeco', 'Art Deco', 'Symmetry on one axis', { ground: artdecoGround, layout: artdecoLayout, type: artdecoType, graphics: artdecoGraphics, palette: artdecoPalette });
