/** The shared graphics library (spec 8.0): every graphic by name, each with its ranged parameters and a draw that takes t. */
import { arrow } from './arrow';
import { asterisks } from './asterisks';
import { barcode } from './barcode';
import { bars } from './bars';
import { blocks } from './blocks';
import { disc } from './disc';
import { crosshairs } from './crosshairs';
import { dots } from './dots';
import { grid } from './grid';
import { horizon } from './horizon';
import { lattice } from './lattice';
import { lines } from './lines';
import { numeral } from './numeral';
import { pattern } from './pattern';
import { copier } from './copier';
import { redact } from './redact';
import { register } from './register';
import { scribble } from './scribble';
import { tape } from './tape';
import { torn } from './torn';
import { xmarks } from './xmarks';
import { rings } from './rings';
import { rules } from './rules';
import { shape } from './shape';
import { slab } from './slab';
import { stars } from './stars';
import { sun } from './sun';
import { topo } from './topo';
import { waves } from './waves';
import { sphere } from './sphere';
import { checker } from './checker';
import { windows } from './windows';
import { gradbars } from './gradbars';
import { mountains } from './mountains';
import { tunnel } from './tunnel';
import { gradgrid } from './gradgrid';
import { shade } from './shade';
import { arcs } from './arcs';
import { rays } from './rays';
import { quarter } from './quarter';
import { tri } from './tri';
import { steps } from './steps';
import { squares } from './squares';
import { moire } from './moire';
import { overprint } from './overprint';
import { ridges } from './ridges';
import { flow } from './flow';
import { relief } from './relief';
import { sections } from './sections';
import { glyph } from './glyph';
import { form } from './form';
import { rulings } from './rulings';
import { hazard } from './hazard';
import { cells } from './cells';
import { placeholder } from './placeholder';
import { burst } from './burst';
import { network } from './network';
import { loop } from './loop';
import { nest } from './nest';
import { plot } from './plot';
import { trio } from './trio';
import { elbow } from './elbow';
import type { Graphic } from './types';

export const GRAPHICS: Record<string, Graphic> = Object.fromEntries(
  [topo, blocks, bars, dots, disc, lines, rules, numeral, crosshairs, lattice, rings, waves, barcode, slab, asterisks, arrow, pattern, shape, stars, sun, grid, horizon, scribble, tape, xmarks, torn, register, redact, copier, sphere, checker, windows, gradbars, mountains, tunnel, gradgrid, shade, arcs, rays, quarter, tri, steps, squares, moire, overprint, ridges, flow, relief, sections, glyph, form, rulings, hazard, cells, placeholder, burst, network, loop, nest, plot, trio, elbow].map((g) => [g.name, g]),
);
export type { Graphic, Range } from './types';
/** The ten constructed graphics of spec 8.0 (R22), in the spec's order. */
export const CONSTRUCTED = ['gradgrid', 'shade', 'arcs', 'rays', 'quarter', 'tri', 'steps', 'squares', 'moire', 'overprint'];
export { prepare } from './construct';
/** The four graphics R26 adds for Brutalist (spec 8.3): hazard stripes, an exposed grid, a placeholder, a burst. */
export const BRUTAL_OWN = ['hazard', 'cells', 'placeholder', 'burst'];
/** The four graphics R23 adds to the topo family (spec 8.0 Topography); with topo they read one height field. */
export const TOPOGRAPHY = ['ridges', 'flow', 'relief', 'sections'];
/** The four diagrams R38 adds for Tiles (spec 8.12): a network, a loop, a nest, a plot. */
export const TILES_OWN = ['network', 'loop', 'nest', 'plot'];
/** The two graphics R33 adds for Bauhaus (spec 8.13): the three forms together, and heavy bars meeting at right angles. */
export const BAUHAUS_OWN = ['trio', 'elbow'];
export { TOPO_FAMILY, LANDFORMS } from './field';
export { RENDERS } from './topo';
