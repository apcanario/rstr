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
/**
 * De Stijl draws in a second way since RSTR-8 (spec 8.14, "The second draw"): its faces by weight, its palettes under a mood
 * from its own list, and a lattice with less empty paper. A design from before says nothing in its params and is drawn as it
 * was, so nobody's kept poster changes; one key for each seed, written with a new seed or when a design becomes De Stijl
 * (`markDraws`, src/engine/mood.ts), so a locked facet keeps what it has.
 * `graphic` came later (RS-3): the graphic `bars` stands whole in its box, so a design made before it has the other three alone.
 * `count` later still (RS-16), with a new graphic seed: a count of the graded grid set by hand is drawn as it was set.
 */
export const DS_SECOND = { layout: 'destijl.layout', colour: 'destijl.colour', type: 'destijl.type', graphic: 'destijl.graphic', count: 'destijl.count' } as const;
export const DS_NOW: Record<string, number> = Object.fromEntries(Object.values(DS_SECOND).map((k) => [k, 2]));
export const secondDraw = (s: { style: string; params: Record<string, unknown> }, f: keyof typeof DS_SECOND): boolean => s.style === 'destijl' && s.params[DS_SECOND[f]] === 2;
