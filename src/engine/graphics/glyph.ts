/**
 * One glyph at giant size (Swiss Basel `letter`, spec 8.1, R25): the first letter or figure of the title, 0.9 to 1.6
 * times the page height, cropped by the canvas, as a form in one colour. It is a graphic, not text: drawn in a bundled
 * core face the graphic seed chose (`face`), so the type seed does not move it (9.3). Colour: a.
 *
 * The character is a parameter (`char`, a string); the face is an index into GLYPH_FACES. `size` is the glyph's ink
 * height as a share of the box's height (the layout makes the box the page's height, bleeding); `x` and `y` move the
 * glyph from its box's left edge and centre line, as shares of the glyph's own size, so the canvas crops it.
 */
import { val } from './params';
import type { Graphic } from './types';
import { fontCss } from '../scene';

/** The bundled core grotesques a Basel glyph is drawn in (spec 6: always loaded, so it draws offline). */
export const GLYPH_FACES = [
  { family: 'Inter Tight', weight: 800 },
  { family: 'Archivo Black', weight: 400 },
  { family: 'Bricolage Grotesque', weight: 800 },
  { family: 'Anton', weight: 400 },
  { family: 'Unbounded', weight: 800 },
];

export const glyph: Graphic = {
  name: 'glyph',
  params: {
    face: { min: 0, max: GLYPH_FACES.length - 1, def: 0, int: true },
    size: { min: 0.9, max: 1.6, def: 1.2 },      // ink height, share of the box's height
    x: { min: -0.2, max: 0.1, def: 0 },          // left edge from the box's left, share of the glyph's height
    y: { min: -0.15, max: 0.15, def: 0 },        // centre from the box's centre line, share of the glyph's height
  },
  draw(ctx, g, _r, T) {
    const G = glyph, R = g.box, ch = String(g.params.char ?? 'a').slice(0, 2) || 'a';
    const face = GLYPH_FACES[val(g, G, 'face')] ?? GLYPH_FACES[0];
    const H = R.h * val(g, G, 'size') * T.rev(0);
    if (!(H > 1)) return;
    // the font size whose ink height is H: measured once at 100 px, scaled
    ctx.save();
    ctx.font = fontCss(face, 100);
    const mt = ctx.measureText(ch), ink = (mt.actualBoundingBoxAscent + mt.actualBoundingBoxDescent) || 72;
    const px = (100 * H) / ink;
    ctx.font = fontCss(face, px);
    const m2 = ctx.measureText(ch);
    const left = m2.actualBoundingBoxLeft, asc = m2.actualBoundingBoxAscent, desc = m2.actualBoundingBoxDescent;
    const x = R.x + left + val(g, G, 'x') * H, cy = R.y + R.h / 2 + val(g, G, 'y') * H;
    ctx.fillStyle = g.colours.a;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(ch, x, cy + (asc - desc) / 2);
    ctx.restore();
  },
};
