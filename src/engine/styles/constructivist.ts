/** Constructivist (spec 8.15, R35): one angle, the wedge and the circle, capitals in two sizes; no dialects. */
import { constructivistGraphics } from '../parts/graphics/constructivist';
import { plainGround } from '../parts/ground/plain';
import { constructivistLayout } from '../parts/layout/constructivist';
import { constructivistPalette } from '../parts/palette/constructivist';
import { constructivistType } from '../parts/type/constructivist';
import { style } from './types';

export const constructivist = style('constructivist', 'Constructivist', 'Wedges on one angle', { ground: plainGround, layout: constructivistLayout, type: constructivistType, graphics: constructivistGraphics, palette: constructivistPalette });
