import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Ahead, type Want } from '../src/ahead';
import { rng } from '../src/engine/rng';
import { defaultSpec } from '../src/engine/spec';
import { seeds } from './tier';

/** A worker that answers when it wants, says no, goes silent, dies, or does not start. */
let r = rng(1), made: Fake[] = [];
class Fake {
  onmessage: ((e: { data: unknown }) => void) | null = null; onerror: (() => void) | null = null; dead = false;
  constructor() { if (r() < 0.02) throw new Error('no worker'); made.push(this); }
  terminate() { this.dead = true; }
  postMessage(m: { id: number; start?: true }) {
    const x = r(); if (x < 0.04) return; // silent for ever
    setTimeout(() => { if (this.dead) return; if (x < 0.06) return this.onerror?.(); this.onmessage?.({ data: m.start ? { id: m.id, ready: true } : x < 0.12 ? { id: m.id, blob: null } : { id: m.id, blob: `file ${m.id}` } }); }, r() * 900);
  }
}
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('Worker', Fake); vi.stubGlobal('OffscreenCanvas', class {}); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const FORMATS = ['1:1', '3:4', '9:16', 'A'] as const, SIZES = ['1x', '2x', '3x', 'print'] as const, FINISH = ['clean', 'grain'] as const;
const want = (design: number, f: number, z: number): Want => ({ spec: { ...defaultSpec({ layout: design % 3, colour: 1, graphic: 1, type: 1 } as never), format: FORMATS[f], finish: FINISH[design % 2] }, use: {}, font: '', size: SIZES[z], bleed: false, kind: 'jpeg', limits: {}, photos: {}, logo: false });

test('any order of choices, taps, closings and dying workers: each file that a tap waits for ends, and nothing is thrown', async () => {
  for (let run = 0; run < seeds(1500, 200); run++) {
    r = rng(run + 1); made = [];
    const a = new Ahead('app.js', '/', 1 + Math.floor(r() * 2), true), open: { end: Promise<unknown>; done: boolean }[] = [];
    let design = 0;
    for (let i = 0; i < 25; i++) {
      const z = Math.floor(r() * 4), list = FORMATS.map((_, f) => f).filter(() => r() < 0.5).map((f) => want(design, f, z)), x = r();
      if (x < 0.45) a.want(list);
      else if (x < 0.65) {
        const t = a.take(list, () => undefined);
        for (let h = t.help(); h; h = t.help()) { expect(list[h.i].spec.finish).toBe('clean'); h.give(null); }
        const one = { done: false, end: Promise.all(t.files).then((l) => { one.done = true; expect(l).toHaveLength(list.length); t.release(); }) };
        open.push(one);
      } else if (x < 0.75) a.rest(); else if (x < 0.85) { design++; a.clear(); } else if (x < 0.9) a.warm(); else a.want([]);
      await vi.advanceTimersByTimeAsync(r() * 700);
      expect(made.filter((w) => !w.dead).length, `run ${run}: workers`).toBeLessThanOrEqual(2);
    }
    a.want([]); a.rest();
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(made.filter((w) => !w.dead).length, `run ${run}: workers after a closed sheet`).toBeLessThanOrEqual(1);
    expect(open.filter((o) => !o.done).length, `run ${run}: taps that wait for ever`).toBe(0);
  }
}, 120_000);

test('a worker that hangs at its start holds a tap for 3 s and not longer; one that goes silent with a file, for its limit', async () => {
  class Hangs extends Fake { override postMessage() { /* no answer */ } }
  vi.stubGlobal('Worker', Hangs);
  const at = async (a: Ahead, z: number) => { let end = 0; const t0 = performance.now(); void Promise.all(a.take([want(1, 0, z)], () => undefined).files).then(() => { end = performance.now() - t0; }); await vi.advanceTimersByTimeAsync(400_000); return end; };
  r = () => 0.5;
  const t = await at(new Ahead('app.js', '/', 2, true), 2);
  expect(t).toBeGreaterThan(2900); expect(t).toBeLessThan(5000);
  vi.stubGlobal('Worker', class extends Fake { override postMessage(m: { id: number; start?: true }) { if (m.start) super.postMessage(m); } });
  const small = await at(new Ahead('app.js', '/', 1, true), 0), big = await at(new Ahead('app.js', '/', 1, true), 2);
  expect(small).toBeGreaterThan(45_000); expect(small).toBeLessThan(48_000);
  expect(big).toBeGreaterThan(150_000); expect(big).toBeLessThan(153_000);
  // four big files and a worker that goes silent with each: the page takes over after the first
  let end = 0; const t0 = performance.now(); void Promise.all(new Ahead('app.js', '/', 1, true).take([0, 1, 2, 3].map((f) => want(1, f, 2)), () => undefined).files).then(() => { end = performance.now() - t0; });
  await vi.advanceTimersByTimeAsync(1_000_000); expect(end).toBeGreaterThan(150_000); expect(end).toBeLessThan(153_000);
});
