/**
 * The icons of options (spec 10.1, R30: every option of a segmented row carries an icon; a label is never the only cue).
 * Pure data and one small function, so a unit test reads them without the DOM.
 */
import type { IconName } from './icons';

export const TREAT_ICON: Record<string, IconName> = { auto: 'auto', colour: 'colour', mono: 'mono', duotone: 'duotone', halftone: 'halftone', threshold: 'threshold', posterise: 'posterise', dither: 'dither', tile: 'famShapes' };
export const FAMILY_ICON: Record<string, IconName> = { lines: 'famLines', dots: 'famDots', topo: 'famTopo', circles: 'famCircles', shapes: 'famShapes', signs: 'famSigns', more: 'famMore' };
/** By value, where the value names a kind. */
const VALUE_ICON: Record<string, IconName> = { none: 'off', off: 'off', tilt: 'tilt', quarter: 'quarter', small: 'small', normal: 'normal', oversize: 'oversize', typed: 'typed', upper: 'upper', lower: 'lower', on: 'underline' };
/** Where a text slot or layer goes (`pos.<slot>`, `layer.<id>`; spec 8.5, 8.6): review R30 S4. */
export const PLACE_ICON: Record<string, IconName> = { top: 'posTop', low: 'posLow', head: 'posHead', foot: 'posFoot', over: 'posOver', under: 'posUnder', left: 'posLeft', right: 'posRight' };
/** How a cut-in is cut (`graphics.cutShape`, spec 8.0): review R30 S4. */
export const CUT_ICON: Record<string, IconName> = { disc: 'famCircles', column: 'cutColumn', band: 'cutBand', block: 'cutBlock', strip: 'cutStrip' };
/** How the lines of Art Deco's title stand (`type.shape`, spec 8.16): each as wide as its words, or all of one width. */
export const SHAPE_ICON: Record<string, IconName> = { centred: 'setAcross', measure: 'famLines' };
/** Punk's two letterings (`type.lettering`, spec 8.17): letters cut out, or written on a line. */
export const LETTERING_ICON: Record<string, IconName> = { ransom: 'cutBlock', scrawl: 'underline' };
/** Brutalist Heavy's line fills (`type.fill`, spec 8.3): review R30 S4. */
export const FILL_ICON: Record<string, IconName> = { solid: 'fillSolid', outline: 'fillOutline', split: 'fillSplit' };
/** A count or a column (`graphics.cut` 0 to 2, `layout.axis` columns 1 to 3, `vapor.extras` 0, Raw's `layout.cols` 2 to 4): review R30 S4. */
const COUNT_ICON: IconName[] = ['off', 'n1', 'n2'];
const COLUMN_ICON: IconName[] = ['n1', 'n2', 'n3'];
/** After which word Constructivist's title is split (`layout.split`, spec 8.15): 1 to 4. */
const WORD_ICON: Record<number, IconName> = { 1: 'n1', 2: 'n2', 3: 'n3', 4: 'n4' };
/** Swiss `layout.flag`, whose two labels change with the layout: by label (review R30 S4). */
const FLAG_ICON: Record<string, IconName> = { Inset: 'inset', Bleed: 'bleedOut', Low: 'posLow', Top: 'posTop', Right: 'posRight', Left: 'posLeft' };
/**
 * Rows whose options are names (spec 10.1, review R30 S4): a layout or a dialect is its own content, so each option
 * carries the icon of its control, and its name is the cue.
 */
const CONTROL_ICON: Record<string, IconName> = { 'pick.layout': 'layout', 'pick.dialect': 'style' };

/** The icon of an option of a generated Advanced choice (spec 10.1, R30): by its value where it names a kind, else by its control. */
export function optionIcon(id: string, v: unknown, label?: string): IconName {
  if (v === null) return 'auto';
  if (id === 'photo.treatment' && typeof v === 'string') return TREAT_ICON[v] ?? 'tune';
  if ((id.startsWith('pos.') || id.startsWith('layer.')) && typeof v === 'string' && PLACE_ICON[v]) return PLACE_ICON[v];
  if (id === 'graphics.cutShape' && typeof v === 'string' && CUT_ICON[v]) return CUT_ICON[v];
  if (id === 'type.shape' && typeof v === 'string' && SHAPE_ICON[v]) return SHAPE_ICON[v];
  if (id === 'type.lettering' && typeof v === 'string' && LETTERING_ICON[v]) return LETTERING_ICON[v];
  if (id === 'type.fill' && typeof v === 'string' && FILL_ICON[v]) return FILL_ICON[v];
  if ((id === 'graphics.cut' || id === 'vapor.extras') && typeof v === 'number' && COUNT_ICON[v]) return COUNT_ICON[v];
  // Vaporwave's floor (spec 8.4, the second draw): lit lines, or water
  if (id === 'vapor.second' && (v === 'deck' || v === 'water')) return v === 'deck' ? 'famLines' : 'famTopo';
  if (id === 'layout.axis' && typeof v === 'number' && COLUMN_ICON[v]) return COLUMN_ICON[v];
  if (id === 'layout.split' && typeof v === 'number' && WORD_ICON[v]) return WORD_ICON[v];
  if (id === 'layout.flag' && label && FLAG_ICON[label]) return FLAG_ICON[label];
  // the Setting of an all-Japanese title (spec 8.11, 10.3): bundle 14 S2
  if (id === 'layout.vertical' && typeof v === 'boolean') return v ? 'setVertical' : 'setAcross';
  if (CONTROL_ICON[id]) return CONTROL_ICON[id];
  if (typeof v === 'string' && VALUE_ICON[v]) return VALUE_ICON[v];
  // Brutalist Raw's frames: 2, 3 or 4 columns (a segmented row); Swiss's 4 to 12 are a stepper
  if (id === 'layout.cols') return ({ 2: 'n2', 3: 'n3', 4: 'n4' } as Record<number, IconName>)[v as number] ?? 'cols';
  return 'tune';
}
