/** Punk / Zine (spec 8.17, R37): scissors, glue and a copier: letters cut from print or scrawled, the rest typed, one loud colour; no dialects. */
import { punkGraphics } from '../parts/graphics/punk';
import { punkGround } from '../parts/ground/punk';
import { punkLayout } from '../parts/layout/punk';
import { punkPalette } from '../parts/palette/punk';
import { punkType } from '../parts/type/punk';
import { style } from './types';

export const punk = style('punk', 'Punk', 'Cut letters, typed words', { ground: punkGround, layout: punkLayout, type: punkType, graphics: punkGraphics, palette: punkPalette });
