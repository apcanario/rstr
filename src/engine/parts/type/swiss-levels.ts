/** How Swiss's Basel, Programme and Now dialects set the text layers beyond the slots (spec 8.6, 8.1, R25): data, apart so the Swiss type modules that import each other can read them at load. */
import { bothPlaces, lv } from '../shared/layers';
import type { LevelSets } from '../types';

/** Basel's levels: Zurich's, set on a ground plate over the glyph or the form where there is no room beside them. */
export const BASEL_LEVELS: LevelSets = bothPlaces({
  headline: lv('display', false, 0.09, 40, 0.94, 3, -0.028, 'top', 'left', 'ground', ['letter', 'counter']),
  subhead: lv('serif', false, 0.036, 20, 1.18, 2, 0, 'top', 'left', 'ground', ['letter', 'counter']),
  body: lv('text', false, 0.028, 16, 1.3, 5, 0, 'top', 'left', 'ground', ['letter', 'counter']),
  label: lv('label', true, 0.017, 16, 1, 1, 0.14, 'top', 'left', 'ground', ['letter', 'counter']),
  caption: lv('mono', true, 0.0185, 16, 1, 1, 0.12, 'bottom', 'left', 'ground', ['letter', 'counter']),
  data: lv('text', false, 0.026, 16, 1.2, 1, 0, 'bottom', 'left', 'ground', ['letter', 'counter']),
});
/** Every level in lower case (Programme, spec 8.1: all lower case; review bundle 9 S3). */
const lowerAll = (sets: LevelSets): LevelSets => Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, { ...v, lower: true }])) as LevelSets;
/** Programme's levels: small and even, lower case, labels and caption in the labels face, tracked. */
export const PROGRAMME_LEVELS: LevelSets = lowerAll(bothPlaces({
  headline: lv('display', false, 0.06, 40, 0.94, 3, -0.02, 'top', 'left', 'ground'),
  subhead: lv('text', false, 0.032, 20, 1.18, 2, 0, 'top', 'left', 'ground'),
  body: lv('text', false, 0.026, 16, 1.3, 5, 0, 'top', 'left', 'ground'),
  label: lv('labels', false, 0.017, 16, 1, 1, 0.12, 'top', 'left', 'ground'),
  caption: lv('labels', false, 0.0185, 16, 1, 1, 0.12, 'bottom', 'left', 'ground'),
  data: lv('text', false, 0.024, 16, 1.2, 1, 0, 'bottom', 'left', 'ground'),
}));
/** Now's levels: labels and caption in the labels face, upper case, tracked; over the frame's fields where set there. */
export const NOW_LEVELS: LevelSets = bothPlaces({
  headline: lv('display', false, 0.09, 40, 0.94, 3, -0.045, 'top', 'left', 'ground'),
  subhead: lv('text', false, 0.034, 20, 1.18, 2, 0, 'top', 'left', 'ground'),
  body: lv('text', false, 0.026, 16, 1.3, 5, 0, 'top', 'left', 'ground'),
  label: lv('labels', true, 0.016, 16, 1, 1, 0.16, 'top', 'left', 'ground'),
  caption: lv('labels', true, 0.017, 16, 1, 1, 0.16, 'bottom', 'left', 'ground'),
  data: lv('text', false, 0.024, 16, 1.2, 1, 0, 'bottom', 'left', 'ground'),
});

