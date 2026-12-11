/** Row R28 (spec 10.1): the full-size preview's gestures, zoom sizes and rows, and its swipes as Shuffle and Back. */
import { describe, expect, test } from 'vitest';
import { clamp, fitIn, gesture, home, isTap, NO_GESTURE, pan, pinch, settleStep, swipeOf, visibleRows, zoomAbout, zoomLabel, SWIPE_MIN, type Gesture, type PanZoom, type PointerIn } from '../src/app/gesture';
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

describe('the controls sit on bands of black at 1x (review R28 S2)', () => {
  // 360 x 640 with Close (56 px at 10 px) above and the hint below, as the preview measures them
  const tight = { w: 360, h: 640, top: 74, bottom: 62 };
  test('a 9:16 design at 360 x 640 fits between the bands, centred between them', () => {
    const f = fitIn(tight, ...FORMATS['9:16']);
    expect(f.h).toBeCloseTo(640 - 74 - 62);
    expect(f.w).toBeCloseTo(((640 - 74 - 62) * 1080) / 1920);
    const h = home(tight, f);
    near(h.ty, 74);
    near(h.tx, (360 - f.w) / 2);
  });
  test('zoomed, the design moves smoothly to the box\'s edges and pans over the bands', () => {
    const f = fitIn(tight, ...FORMATS['9:16']);
    let last = home(tight, f).ty;
    for (let z = 1.01; z <= 1.3; z += 0.01) {
      const ty = clamp({ z, tx: 0, ty: 0 }, tight, f).ty;
      // no jump: it moves by no more than the design grows (0.01 of its height per step)
      expect(Math.abs(ty - last)).toBeLessThanOrEqual(f.h * 0.01 + 1e-6);
      expect(ty).toBeGreaterThanOrEqual(0);
      if (f.h * z <= 640) expect(ty + f.h * z).toBeLessThanOrEqual(640 + 1e-6);
      else expect(ty).toBe(0);
      last = ty;
    }
    const z4 = zoomAbout(home(tight, f), 4, 180, 320, tight, f);
    expect(pan(z4, 0, 9999, tight, f).ty).toBe(0);
    near(pan(z4, 0, -9999, tight, f).ty, 640 - f.h * 4);
  });
  test('without bands, as before', () => {
    expect(fitIn(box, ...FORMATS['3:4'])).toEqual(fit);
  });
});

describe('the stroke reducer (review R28 S1, E1)', () => {
  const f = fitIn(box, ...FORMATS['3:4']);
  type Ev = [PointerIn['type'], number, number, number];
  /** Run events from a view; the last output, and every settle and action asked for. */
  function run(pz: PanZoom, evs: Ev[], g: Gesture = NO_GESTURE) {
    let o = { g, pz, settle: false, action: null as 'shuffle' | 'back' | null };
    const settles: number[] = [], actions: string[] = [];
    evs.forEach(([type, id, x, y], k) => {
      o = gesture(o.g, o.pz, { type, id, p: [x, y] }, box, f);
      if (o.settle) settles.push(k);
      if (o.action) actions.push(o.action);
    });
    return { ...o, settles, actions };
  }
  const z4 = zoomAbout(home(box, f), 4, 206, 457, box, f);
  test('a pan that rests before the finger lifts asks for a settle when it lifts (E1)', () => {
    const r = run(z4, [['down', 1, 200, 600], ['move', 1, 200, 500], ['move', 1, 200, 350], ['up', 1, 200, 350]]);
    near(r.pz.ty, z4.ty - 250);
    expect(r.settles).toEqual([3]);
    expect(r.actions).toEqual([]);
    expect(r.g.stroke.mode).toBe('none');
  });
  test('a pinch whose last finger rests before lifting asks for a settle when it lifts (E1)', () => {
    const r = run(home(box, f), [['down', 1, 150, 450], ['down', 2, 250, 450], ['move', 1, 100, 450], ['move', 2, 300, 450], ['up', 2, 300, 450], ['up', 1, 100, 450]]);
    expect(r.pz.z).toBeCloseTo(2);
    // the pinch's own end is not at rest (a finger is still down); the last lift is
    expect(r.settles).toEqual([5]);
  });
  test('a pinch that ends close to 1x goes home, and asks for a settle when its last finger lifts', () => {
    const r = run(home(box, f), [['down', 1, 150, 450], ['down', 2, 250, 450], ['move', 2, 252, 450], ['up', 1, 150, 450], ['up', 2, 252, 450]]);
    expect(r.pz).toEqual(home(box, f));
    expect(r.settles).toEqual([4]);
  });
  test('a cancelled stroke and a tap ask for a settle; a swipe does not, it asks for its action', () => {
    expect(run(z4, [['down', 1, 200, 600], ['move', 1, 150, 600], ['cancel', 1, 150, 600]]).settles).toEqual([2]);
    expect(run(home(box, f), [['down', 1, 200, 600], ['up', 1, 202, 601]]).settles).toEqual([1]);
    const l = run(home(box, f), [['down', 1, 300, 600], ['move', 1, 200, 605], ['up', 1, 120, 606]]);
    expect(l.actions).toEqual(['shuffle']);
    expect(l.settles).toEqual([]);
    expect(run(home(box, f), [['down', 1, 100, 600], ['up', 1, 280, 590]]).actions).toEqual(['back']);
    // zoomed, the same stroke pans and is no swipe
    expect(run(z4, [['down', 1, 300, 600], ['up', 1, 120, 606]]).actions).toEqual([]);
  });
  test('a finger left after a pinch pans and is never a swipe', () => {
    const r = run(home(box, f), [['down', 1, 150, 450], ['down', 2, 250, 450], ['move', 2, 350, 450], ['up', 2, 350, 450], ['move', 1, 0, 460], ['up', 1, 0, 460]]);
    expect(r.actions).toEqual([]);
    expect(r.pz.z).toBeGreaterThan(1.05);
  });
  test('events of a pointer that is not down change nothing', () => {
    const r = gesture(NO_GESTURE, z4, { type: 'up', id: 9, p: [0, 0] }, box, f);
    expect(r).toEqual({ g: NO_GESTURE, pz: z4, settle: false, action: null });
  });
});

describe('the snap to a tenth is made about the fingers (review R28 M3)', () => {
  test('after an off-centre pinch the point under the fingers stays put', () => {
    const f = fitIn(box, ...FORMATS['3:4']);
    const m: [number, number] = [60, 200];
    const p = pinch(home(box, f), 100, m, 246, m, box, f);
    expect(zoomStep(p.z)).not.toBe(p.z);
    const s = settleStep(p, m, box, f)!;
    expect(s.z).toBe(zoomStep(p.z));
    near((m[0] - p.tx) / p.z, (m[0] - s.tx) / s.z);
    near((m[1] - p.ty) / p.z, (m[1] - s.ty) / s.z);
    expect(settleStep(s, m, box, f)).toBe(null);
  });
});

describe('a tap opens the preview, a drag does not (review R28 M4)', () => {
  test('under 10 px is a tap', () => {
    expect(isTap(3, 4)).toBe(true);
    expect(isTap(9, 0)).toBe(true);
    expect(isTap(8, 8)).toBe(false);
    expect(isTap(120, 80)).toBe(false);
  });
});
