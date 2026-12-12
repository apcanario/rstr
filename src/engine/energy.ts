/**
 * The energy's weights over the layout transform (spec 10.4, row R30), read by the layout parts. Kept apart from
 * `./mood.ts` so the parts import nothing that imports the styles.
 */
import { energyOf } from '../data/moods';
import type { Spec } from './spec';
import type { Transform } from './parts/types';

/** The energy's transform scale for a design: 0 none, 1 the style's own, 2 twice; 1 without a mood (a v3 design draws as before). */
export const turnScale = (spec: Pick<Spec, 'pick'>): 0 | 1 | 2 => (spec.pick.mood ? energyOf(spec.pick.energy).turns : 1);

/**
 * A transform from a list of odds (each entry one share, 'none' first) and one draw u of the layout stream, with the
 * energy's weights: unchanged at scale 1; at 0 always 'none'; at 2 every turn's share doubled, 'none' taking the rest.
 */
export function turnPick(odds: readonly Transform[], u: number, spec: Pick<Spec, 'pick'>): Transform {
  const k = turnScale(spec);
  if (k === 1) return odds[Math.floor(u * odds.length)];
  if (k === 0) return 'none';
  const n = odds.length, turns = odds.filter((t) => t !== 'none').length, none = Math.max(0, n - 2 * turns);
  const w: number[] = odds.map((t) => (t === 'none' ? 0 : 2));
  // 'none' keeps what is left of the whole, spread on its entries
  const total = w.reduce((a, b) => a + b, 0) + none;
  let x = u * total;
  if (x < none) return 'none';
  x -= none;
  for (let i = 0; i < n; i++) { if (x < w[i]) return odds[i]; x -= w[i]; }
  return odds[n - 1];
}

/** A turn's odds (a threshold the layout stream's draw is compared with), with the energy's weights. */
export function turnOdds(p: number, spec: Pick<Spec, 'pick'>): number {
  const k = turnScale(spec);
  return k === 1 ? p : Math.min(1, p * k);
}
