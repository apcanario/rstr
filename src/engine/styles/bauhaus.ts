/** Bauhaus / New Typography (spec 8.13, R33): bars, the three forms, nothing centred; two dialects, Dessau and Neue. */
import { plainGround } from '../parts/ground/plain';
import { bauhausGraphics } from '../parts/graphics/bauhaus';
import { bauhausLayout } from '../parts/layout/bauhaus';
import { bauhausPalette } from '../parts/palette/bauhaus';
import { bauhausType } from '../parts/type/bauhaus';
import { style } from './types';

export const bauhaus = style('bauhaus', 'Bauhaus', 'Bars, forms, lower case', { ground: plainGround, layout: bauhausLayout, type: bauhausType, graphics: bauhausGraphics, palette: bauhausPalette });
