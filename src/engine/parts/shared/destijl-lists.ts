/** De Stijl's lists (spec 8.14), apart from shared/destijl.ts so a part can read them at load time without an import cycle. */
/** The eight layouts (spec 8.14), each a rule for the first bars. */
export const DS_LAYOUTS = ['lattice', 'cross', 'corner', 'column', 'band', 'frame', 'open', 'counter'] as const;
export type DsLayout = (typeof DS_LAYOUTS)[number];
/** The style's list of 12 graphics (spec 8.14): the two of its own first. */
export const DS_GRAPHICS = ['partition', 'planes', 'bars', 'blocks', 'rules', 'lines', 'steps', 'squares', 'grid', 'cells', 'gradgrid', 'checker'];
/** The bars' weight, px at 1080 (Advanced `layout.bar`), and what the layout stream draws from. */
export const DS_BAR = { min: 10, max: 28, roll: [10, 12, 14, 16, 18, 20, 24, 28] };
/** How many colour fields a design has (Advanced `layout.colours`). */
export const DS_COLOURS = { min: 1, max: 4 };
