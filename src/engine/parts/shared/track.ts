/**
 * The title's tracking (spec 10.3 Type, `type.track`) for the type parts that read it beside Swiss's own: Brutalist
 * Heavy, Postmodern ice cream strips and Vaporwave chrome (Carried R20 (from R10)). Each part names its range, in ems,
 * found by the 9.2 run over every pairing's real fonts (tools/smoke.py, part `track`); unset, the part's own default.
 */
import type { Ranged } from '../../controls';
import type { Measure } from '../../measure';

export interface TrackRange { def: number; min: number; max: number; }

/** The tracking a spec asks for, in ems, held to the range; unset or not a number: the default. */
export const trackOf = (s: { params: Record<string, unknown> }, R: TrackRange): number => {
  const v = s.params['type.track'];
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(R.min, Math.min(R.max, v)) : R.def;
};

/** The Advanced Tracking stepper for a range (the Swiss one has the same id, key, facet and step). */
export const trackControl = (R: TrackRange): Ranged => ({ kind: 'range', id: 'type.track', label: 'Tracking', where: { at: 'params', key: 'type.track' }, facet: 'type', min: R.min, max: R.max, step: 0.002, shown: R.def });

/** A measure that sets every string it reads with `em` more tracking (of the size read at); the measure itself at 0. */
export const tracked = (m: Measure, em: number): Measure => (em ? (s, f, px, tr = 0) => m(s, f, px, tr + em * px) : m);

/**
 * Brutalist Heavy (spec 8.3): every line still spans the full width, so tracking opens or closes the letters and the
 * line's height follows; the layout's estimates of the title's height read it too. Raw and Neo set their own type.
 */
export const HEAVY_TRACK: TrackRange = { def: 0, min: -0.04, max: 0.08 };
/**
 * Postmodern ice cream (spec 8.2): the title set as strips reads it; a title on letter tiles (each letter its own tile)
 * and the photocopy words (each word its own face and size, colliding) do not, and the control is not shown there.
 */
export const POMO_TRACK: TrackRange = { def: 0, min: -0.08, max: 0.12 };
/** Vaporwave's chrome title (spec 8.4). To -0.04 since RSTR-9 (item 040): at -0.06 the letters of a word ran together. */
export const VAPOR_TRACK: TrackRange = { def: 0, min: -0.04, max: 0.04 };
/** What is drawn: a design kept with the old least value keeps its look. */
export const VAPOR_DRAWN: TrackRange = { ...VAPOR_TRACK, min: -0.06 };
/** Bauhaus Dessau's title (spec 8.13: 0 to -0.03 em). */
export const BH_TRACK: TrackRange = { def: -0.015, min: -0.03, max: 0 };
