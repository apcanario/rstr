import { expect, test } from 'vitest';
import { othersDesign, startWith, stepUnder, sumOf } from '../src/app/start';
import { serialize, NO_LOCKS } from '../src/app/state';
import { defaultSpec, type Spec } from '../src/engine/spec';

const d = (n: number): Spec => defaultSpec({ layout: n, colour: n, graphic: n, type: n } as never), nr = (s: Spec) => s.seeds.layout;
const text = (spec: Spec, back: Spec[] = [], kept: Spec[] = []) => serialize({ spec, back, kept, locks: { ...NO_LOCKS }, advanced: false });
const tab = (spec: Spec, back: Spec[], wrote: string) => JSON.stringify({ ...JSON.parse(text(spec, back)), sum: sumOf(wrote) });
const go = (raw: string | null, own: string | null, open: boolean) => { const { saved, theirs } = startWith(raw, own, open, () => d(99)); return [nr(saved.spec), saved.back.map(nr), saved.kept.map(nr), theirs && nr(theirs)]; };

test('a tab that starts goes on with its own design, or with the newer one of a tab that is closed, and loses neither (RSTR-4)', () => {
  const mine = text(d(2), [d(1)]), theirs = text(d(5), [d(4)], [d(7)]);
  expect(go(null, null, false)).toEqual([99, [], [], null]);
  expect(go(theirs, null, true), 'a new tab').toEqual([5, [4], [7], null]);
  expect(go(mine, tab(d(2), [d(1)], mine), false), 'the only tab').toEqual([2, [1], [], null]);
  expect(go(theirs, tab(d(2), [d(1)], mine), true), 'the other tab is open: its design stays in the storage').toEqual([2, [1], [7], 5]);
  expect(go(theirs, tab(d(2), [d(1)], mine), false), 'the other tab is closed: its design, and this one a step back').toEqual([5, [4, 1, 2], [7], null]);
  expect(go(theirs, tab(d(5), [d(4)], mine), false), 'the same design is no step').toEqual([5, [4], [7], null]);
  // the storage was full: what it has is older than what the tab has, and this tab wrote it
  expect(go(mine, tab(d(3), [d(1), d(2)], mine), false)).toEqual([3, [1, 2], [], null]);
  // the storage of the tab could not be written: it is older than what the tab wrote to the phone
  expect(go(mine, tab(d(1), [], text(d(1))), false)).toEqual([2, [1], [], null]);
  // a text that is damaged is no text
  for (const own of ['', '{{', 'null', '[]', '5', '{"spec":7}', '{"spec":[]}', '{}']) { expect(go(theirs, own, true), own).toEqual([5, [4], [7], null]); expect(othersDesign(theirs, own)).toBe(null); }
  // the storage of the phone has a damaged text: what the tab has is all there is
  expect(go('{"v":1,"spec":', tab(d(2), [d(1)], mine), false)).toEqual([2, [1], [], null]);
});

test('each start gives the next one a text to go on from, also where the storage takes nothing', () => {
  const old = text(d(2), [d(1)]), fresh = () => d(99);
  let own: string | null = null;
  // a new tab, a change that the full storage does not take, then two starts
  let s = startWith(old, own, false, fresh); own = JSON.stringify({ ...JSON.parse(text(d(3), [d(1), d(2)])), sum: s.sum });
  for (let i = 0; i < 3; i++) { s = startWith(old, own, false, fresh); expect([nr(s.saved.spec), s.saved.back.map(nr)]).toEqual([3, [1, 2]]); own = JSON.stringify({ ...JSON.parse(text(s.saved.spec, s.saved.back)), sum: s.sum }); }
});

test('a design that was written over goes under the last step, one time, and the steps stay thirty', () => {
  expect(stepUnder([d(1), d(2)], d(5)).map(nr)).toEqual([1, 5, 2]); expect(stepUnder([d(1), d(5)], d(5)).map(nr)).toEqual([1, 5]); expect(stepUnder([], d(5)).map(nr)).toEqual([5]);
  const many = Array.from({ length: 30 }, (_, i) => d(i)), out = stepUnder(many, d(50)).map(nr); expect(out).toHaveLength(30); expect(out.slice(-2)).toEqual([50, 29]);
});
