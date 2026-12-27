/**
 * What a new design draws and a kept one does not (RSTR-9, spec 3 "A design from before"). A change of the look that Pedro
 * asked for must not touch a design that somebody kept, so such a rule is read only where the design's params have its key:
 * - `draw.layout`: the rules of the layout and the setting of the text; it comes with a new layout seed;
 * - `draw.paper`: Grunge's warm paper; it comes with a new colour seed, or with Grunge chosen.
 * A new style alone brings neither, so a kept design that tries a style and comes back is as it was.
 * The keys belong to no facet (`facetOfParam`), so a locked facet keeps what it has. De Stijl and Vaporwave have keys of
 * their own (`SECOND_KEYS`, parts/shared/second.ts). `markDraws` (./mood.ts) writes them all.
 */
export const DRAW = { layout: 'draw.layout', paper: 'draw.paper' } as const;
export const DRAW_NOW: Record<string, number> = { [DRAW.layout]: 2, [DRAW.paper]: 2 };
export const drawsNew = (s: { params: Record<string, unknown> }, k: keyof typeof DRAW): boolean => s.params[DRAW[k]] === 2;
