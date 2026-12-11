/** Row R28 (spec 10.1): the full-size preview's gestures, zoom sizes and rows, and its swipes as Shuffle and Back. */
import { describe, expect, test } from 'vitest';
import { clamp, fitIn, home, pan, pinch, swipeOf, visibleRows, zoomAbout, zoomLabel, SWIPE_MIN } from '../src/app/gesture';
import { NO_LOCKS, pushBack, shuffle, stepBack, type Locks } from '../src/app/state';
import { BAND } from '../src/engine/export';
import { FORMATS } from '../src/engine/formats';
import { ZOOM_MAX, zoomDims, zoomRows, zoomStep } from '../src/engine/preview';
import { defaultSpec, FACETS, type Spec } from '../src/engine/spec';

const box = { w: 412, h: 915 };
const fit = fitIn(box, ...FORMATS['3:4']);
const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6);

function counter(start = 1000) {
  let n = start;
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0);
}

describe('fit, zoom and pan (spec 10.1: pinch to 4x, drag to pan)', () => {
  test('1x: the design as large as the box allows, centred', () => {
    expect(fit.w).toBeCloseTo(412);
    expect(fit.h).toBeCloseTo(412 * 1440 / 1080);
    const h = home(box, fit);
    expect(h.z).toBe(1);
    near(h.tx, 0);
    near(h.ty, (915 - fit.h) / 2);
    const wide = fitIn({ w: 412, h: 300 }, 1080, 1080);
    expect(wide.w).toBeCloseTo(300);
  });
  test('zoom never under 1x or over 4x', () => {
    expect(clamp({ z: 9, tx: 0, ty: 0 }, box, fit).z).toBe(ZOOM_MAX);
    expect(clamp({ z: 0.3, tx: 0, ty: 0 }, box, fit).z).toBe(1);
    expect(ZOOM_MAX).toBe(4);
  });
  test('a pinch keeps the point under the fingers under them, and doubles with the fingers apart twice as far', () => {
    const start = home(box, fit), m: [number, number] = [200, 400];
    const p = pinch(start, 100, m, 200, m, box, fit);
    expect(p.z).toBeCloseTo(2);
    // the design's point under m before and after
    near((m[0] - start.tx) / start.z, (m[0] - p.tx) / p.z);
    near((m[1] - start.ty) / start.z, (m[1] - p.ty) / p.z);
    expect(pinch(start, 100, m, 1000, m, box, fit).z).toBe(4);
  });
  test('zoomed, a drag pans and no edge of the box shows past the design; a drag at 1x moves nothing', () => {
    const z = zoomAbout(home(box, fit), 3, 206, 457, box, fit);
    const far = pan(z, 5000, 5000, box, fit);
    expect(far.tx).toBe(0);
    expect(far.ty).toBe(0);
    const back = pan(z, -5000, -5000, box, fit);
    near(back.tx, box.w - fit.w * 3);
    near(back.ty, box.h - fit.h * 3);
    const one = pan(home(box, fit), 80, 30, box, fit);
    expect(one).toEqual(home(box, fit));
  });
  test('the zoom label', () => {
    expect(zoomLabel(1)).toBe('1x');
    expect(zoomLabel(2.5)).toBe('2.5x');
    expect(zoomLabel(4)).toBe('4x');
    expect(zoomStep(2.46)).toBe(2.5);
    expect(zoomStep(7)).toBe(4);
  });
});

describe('the zoomed draw: the export at that size, the rows on screen (spec 10.1)', () => {
  test('zoomDims is the export of z times the size; at 1x the 1x export', () => {
    expect(zoomDims(1080, 1440, 4)).toMatchObject({ trimW: 4320, trimH: 5760, w: 4320, h: 5760 });
    expect(zoomDims(1080, 1527, 1)).toMatchObject({ trimW: 1080, trimH: 1527 });
    expect(zoomDims(1080, 1920, 2.5)).toMatchObject({ trimW: 2700, trimH: 4800 });
  });
  test('rows are widened to band lines and cover what is on screen', () => {
    for (const z of [1.5, 2, 3.3, 4]) {
      const H = zoomDims(1080, 1440, z).trimH;
      const p = zoomAbout(home(box, fit), z, 206, 300, box, fit);
      const [from, to] = visibleRows(p, box, fit, H);
      expect(from).toBeGreaterThanOrEqual(0);
      expect(to).toBeLessThanOrEqual(H);
      // the rows on screen are the box's height in export px (or the whole design)
      expect(to - from).toBeGreaterThanOrEqual(Math.min(H, Math.floor((box.h * H) / (fit.h * z))) - 1);
      const [y0, y1] = zoomRows(H, from, to);
      expect(y0 % BAND).toBe(0);
      expect(y1 === H || y1 % BAND === 0).toBe(true);
      expect(y0).toBeLessThanOrEqual(from);
      expect(y1).toBeGreaterThanOrEqual(to);
    }
  });
});

describe('not zoomed: swipe left is Shuffle, swipe right is Back, locks as set (spec 10.1)', () => {
  test('what a stroke is', () => {
    expect(swipeOf(-120, 10, 1, 412)).toBe('shuffle');
    expect(swipeOf(120, -10, 1, 412)).toBe('back');
    expect(swipeOf(3, 2, 1, 412)).toBe('tap');
    // too short, or mostly up and down
    expect(swipeOf(-(SWIPE_MIN - 1), 0, 1, 360)).toBe(null);
    expect(swipeOf(-100, 90, 1, 412)).toBe(null);
    // zoomed, a stroke pans
    expect(swipeOf(-200, 0, 2, 412)).toBe(null);
  });
  test('a swipe left changes the seeds of the unlocked facets only; a swipe right returns the design before it', () => {
    const seed = counter(7);
    for (const lockSet of [[], ['colour'], ['layout', 'type'], ['graphic', 'colour', 'type']] as (keyof Locks)[][]) {
      const locks: Locks = { ...NO_LOCKS };
      for (const f of lockSet) locks[f] = true;
      let doc: { spec: Spec; back: Spec[] } = { spec: defaultSpec({ layout: 11, colour: 22, graphic: 33, type: 44 }), back: [] };
      const before = doc.spec;
      // the app's commit: the design before the change goes onto Back
      const next = shuffle(doc.spec, locks, seed);
      doc = { spec: next, back: pushBack(doc.back, doc.spec) };
      for (const f of FACETS) {
        if (locks[f]) expect(doc.spec.seeds[f]).toBe(before.seeds[f]);
        else expect(doc.spec.seeds[f]).not.toBe(before.seeds[f]);
      }
      const back = stepBack(doc);
      expect(back.spec).toEqual(before);
      expect(back.back).toEqual([]);
      // with no steps, Back changes nothing
      expect(stepBack(back)).toBe(back);
    }
  });
});
