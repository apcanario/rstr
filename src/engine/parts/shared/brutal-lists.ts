/**
 * Brutalist's dialects and their layouts (spec 8.3, R27): data, apart so the layout modules that import each other can
 * read them at load.
 */
import type { Dialect } from '../../spec';

/** Raw's three layouts (spec 8.3). */
export const RAW_LAYOUTS = ['document', 'frames', 'clash'];
/** Neo's three layouts (spec 8.3). */
export const NEO_LAYOUTS = ['cards', 'window', 'billboard'];
/** Raw's graphics (spec 8.3): gradgrid in squares and crosses only, shade in dither only. */
export const RAW_GRAPHICS = ['cells', 'placeholder', 'rules', 'lines', 'barcode', 'bars', 'blocks', 'arrow', 'asterisks', 'numeral', 'hazard', 'gradgrid', 'shade'];
/** Neo's graphics (spec 8.3): shade in steps or halftone only. */
export const NEO_GRAPHICS = ['burst', 'cells', 'placeholder', 'arrow', 'asterisks', 'disc', 'blocks', 'quarter', 'tri', 'squares', 'steps', 'gradgrid', 'shade', 'hazard', 'barcode'];
/** Brutalist's three dialects (spec 8.3), in the order of the Dialect control. */
export const BRUTAL_DIALECTS: Dialect[] = ['heavy', 'raw', 'neo'];
/** How the layout stream picks a dialect where none is set (spec 8.3: Heavy 50, Raw 25, Neo 25 in 100). */
export const BRUTAL_DIALECT_ODDS: [Dialect, number][] = [['heavy', 50], ['raw', 25], ['neo', 25]];
/**
 * The salt of the dialect's own draw from the layout seed: a stream apart from the one every layout reads, so a design
 * drawn in Heavy reads its layout stream as it did before R27 (a kept Heavy design draws the same Scene).
 */
export const BRUTAL_DIALECT_SALT = 0xb7a1;
/** Raw's grid of `frames` (spec 8.3: 2 to 4 columns; Advanced `layout.cols`). */
export const RAW_COLS = [2, 3, 4];
/** Neo's outline weight and shadow offset at 1080 (spec 8.3: 6 to 12 px, 10 to 28 px; Advanced `layout.outline`, `layout.shadow`). */
export const NEO_OUTLINE = { min: 6, max: 12 };
export const NEO_SHADOW = { min: 10, max: 28 };
