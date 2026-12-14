/** Tiles' lists (spec 8.12), apart from shared/tiles.ts so a part can read them at load time without an import cycle. */
/** The eight tilings (spec 8.12). */
export const TILE_LAYOUTS = ['head', 'head-side', 'foot', 'band', 'spine', 'columns', 'rows', 'mosaic'] as const;
export type TileLayout = (typeof TILE_LAYOUTS)[number];
/** The style's list of 20 graphics (spec 8.12). */
export const TILES_GRAPHICS = ['network', 'loop', 'nest', 'plot', 'rings', 'arcs', 'rays', 'quarter', 'gradgrid', 'steps', 'squares', 'tri', 'moire', 'topo', 'flow', 'lines', 'dots', 'disc', 'arrow', 'crosshairs'];

