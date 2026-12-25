/** De Stijl (spec 8.14, R34): bars and right angles, three primaries, most of the page white. One manner, no dialects. */
import { destijlGraphics } from '../parts/graphics/destijl';
import { destijlGround } from '../parts/ground/destijl';
import { destijlLayout } from '../parts/layout/destijl';
import { destijlPalette } from '../parts/palette/destijl';
import { destijlType } from '../parts/type/destijl';
import { style } from './types';

export const destijl = style('destijl', 'De Stijl', 'Bars and right angles', { ground: destijlGround, layout: destijlLayout, type: destijlType, graphics: destijlGraphics, palette: destijlPalette });
