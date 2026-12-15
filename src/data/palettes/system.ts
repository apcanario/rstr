/**
 * Colours that are not part of any design: the mask the knock-outs cut with, the marker colour the
 * knock-out proof paints graphics in, and the mid grey the colour-edit checks set a design colour to. Kept here so no colour literal lives outside src/data/palettes/.
 */
export const MASK = '#000000';
export const MARKER = '#13F7A9';
export const EDIT_GREY = '#808080';
/** What a photo can show anywhere (spec 8.9), for every check that does not measure it: no ink passes against all three. */
export const PHOTO_ANY = ['#000000', '#767676', '#FFFFFF'];
/** What a photo with transparency is flattened on when it is kept (spec 8.9). */
export const PHOTO_FLAT = '#ffffff';
/** The two flat pictures the photo-shows proof paints the photo as (review R14 S1): pixels that differ are the photo's. */
export const PHOTO_PROBE = ['#000000', '#ffffff'] as const;
/** The logo's fixed colours (spec 8.10, R31): One colour or By colour may paint it white or black, beside the roles. */
export const LOGO_WHITE = '#FFFFFF';
export const LOGO_BLACK = '#000000';
/** An SVG shape with no fill named fills black (the SVG default); a pattern fill, which the reader does not draw, is drawn in this grey. */
export const SVG_DEFAULT_FILL = '#000000';
export const SVG_PATTERN_FILL = '#808080';
/** The test logo's two colours (spec 9.4, R31: "a red and blue logo"), for the tools and the tests. */
export const LOGO_TEST: readonly [string, string] = ['#E4002B', '#1F3FBF'];
/** The two names `logo.colour` gives the fixed colours (spec 8.10): written here, as they name colours. */
export const WHITE_ID = 'white' as const;
export const BLACK_ID = 'black' as const;
/** The Focus pad's mark on the photo (R38, spec 8.12): a dark ring under a light one, so it shows on any picture. */
export const FOCUS_MARK: readonly [string, string] = ['#000000', '#FFFFFF'];

/**
 * The marks on the contact sheets' test photos (review R39 M5): a tint per photo, laid over it at 45%, and the numeral's
 * fill and edge, so four test photos read apart on a sheet. Never drawn in a design the app makes.
 */
export const TEST_MARK = { tints: ['#E0301E', '#1FAE4B', '#1F6FE0', '#E0A81E'] as readonly string[], fill: '#FFFFFF', edge: '#000000' };
