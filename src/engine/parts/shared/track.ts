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
