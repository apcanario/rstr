/** The centred family (spec 8.16, row R36): the axis, the setter that centres and balances lines, pairs, panels, and the mirror of the painter. */
import { describe, expect, test } from 'vitest';
import { inPanel, PANEL_CUTS, panelPts } from '../src/engine/cuts';
import { mkGraphic } from '../src/engine/items';
import { stubMeasure } from '../src/engine/measure';
import { paint } from '../src/engine/paint';
import { breaksOf, inkOf, isOnAxis, isPair, onAxis, reflected, setCentred, startOf, TRACK, widthAt } from '../src/engine/parts/shared/centred';
import type { GraphicItem, Scene } from '../src/engine/scene';
import { Raster } from './raster';

const font = { family: 'Anton', weight: 400 }, ink = inkOf(stubMeasure, font);
describe('R36: the centred family', () => {
  test('a box on the axis, and a pair that is each other\'s reflection', () => {
    expect(isOnAxis(onAxis(540, 10, 301, 5), 540)).toBe(true); const a = { x: 56, y: 9, w: 100, h: 40 }; expect(reflected(a, 540)).toEqual({ x: 924, y: 9, w: 100, h: 40 }); expect(isPair(a, reflected(a, 540), 540)).toBe(true); expect(isPair(a, { ...a, x: 925 }, 540)).toBe(false);
  });
  test('a line starts so that the middle of its ink is on the axis, at any tracking', () => { for (const s of ['A', 'SIGNAL', 'AND NOISE']) for (const t of [0, 12, 60]) { const q = stubMeasure(s, font, 200, t), x = startOf(stubMeasure, s, font, 200, t, 540); expect((x - q.left + x + q.right) / 2).toBeCloseTo(540, 6); } });
  test('the ways to break a title: a line more each time, typed breaks kept, no empty line', () => {
    expect(breaksOf('Signal and noise', 4)).toEqual([['SIGNAL AND NOISE'], ['SIGNAL', 'AND NOISE'], ['SIGNAL', 'AND', 'NOISE']]);
    for (const b of breaksOf('One\n\ntwo three\nfour', 9)) { expect(b[0]).toBe('ONE'); expect(b[b.length - 1]).toBe('FOUR'); expect(b.every(Boolean)).toBe(true); }
    expect(breaksOf('  ', 4)).toEqual([]); expect(breaksOf('a b c d e f', 4).length).toBe(4);
  });
  test('set in a room: it fits; no line under 0.45 of the longest where the words allow; `measure` tracks out to one width or to 0.30 em', () => {
    for (const t of ['Signal and noise', 'Books in all branches of knowledge', 'A long title of a few words', 'Night market']) for (const [w, h] of [[900, 400], [500, 700], [300, 900]]) for (const shape of ['centred', 'measure'] as const) for (const track of [0.06, 0.2]) {
      const b = setCentred(t, w, h, ink, { track, shape, cap: 400, min: 10 })!; expect(b.w).toBeLessThanOrEqual(w); expect(b.h).toBeLessThanOrEqual(h);
      const ws = b.lines.map((l) => widthAt(l.ink, l.track)), W = Math.max(...ws); expect(W * b.size).toBeLessThanOrEqual(w);
      for (const [i, l] of b.lines.entries()) if (shape === 'centred') expect(l.track).toBe(track); else expect(ws[i] > 0.98 * W || l.track === TRACK.max, `${t} ${l.s}`).toBe(true);
      const fair = breaksOf(t, 4).some((q) => { const z = q.map((s) => widthAt(ink(s), track)); return Math.min(...z) >= 0.45 * Math.max(...z); }); if (fair && w >= 500) { const z = b.lines.map((l) => widthAt(l.ink, track)); expect(Math.min(...z) / Math.max(...z)).toBeGreaterThanOrEqual(0.4); }
    }
    expect(setCentred('Signal', 20, 20, ink, { track: 0.1, shape: 'centred', cap: 400, min: 24 })).toBeNull();
  });
  test('each panel is the same from both sides (a fan is one of a pair), inside its box, and holds its middle', () => {
    for (const cut of PANEL_CUTS) for (const b of [{ x: 10, y: 20, w: 300, h: 400 }, { x: 0, y: 0, w: 200, h: 90 }]) { const p = panelPts(cut, b); for (let i = 0; i < p.length; i += 2) { expect(p[i]).toBeGreaterThanOrEqual(b.x - 1e-6); expect(p[i]).toBeLessThanOrEqual(b.x + b.w + 1e-6); expect(p[i + 1]).toBeGreaterThanOrEqual(b.y - 1e-6); expect(p[i + 1]).toBeLessThanOrEqual(b.y + b.h + 1e-6); }
      if (cut.startsWith('fan')) continue; expect(inPanel(p, b.x + b.w / 2, b.y + b.h / 2)).toBe(true); for (let i = 1; i < 40; i++) for (let j = 1; j < 40; j++) { const x = (b.w * (i + 0.013)) / 41, y = b.y + (b.h * (j + 0.017)) / 40; expect(inPanel(p, b.x + x, y)).toBe(inPanel(p, b.x + b.w - x, y)); } }
  });
  test('the painter: `mirror` gives a right half that is the left one reflected; without it the pixels are not; `flip` is the whole reflected', () => {
    const draw = (o: Partial<GraphicItem>) => { const g = { ...mkGraphic('steps', { x: 10, y: 10, w: 80, h: 60 }, 5, 0, { a: '#FF0000', ink: '#0000FF', bg: '#FFFFFF' }, ['#FF0000', '#0000FF'], { W: 100, count: 6 }), ...o }; const c = new Raster(100, 80); paint(c as never, { w: 100, h: 80, ground: '#FFFFFF', items: [g] } as unknown as Scene); return (x: number, y: number) => c.px.slice((y * 100 + x) * 3, (y * 100 + x) * 3 + 3).join(); };
    const at = (p: ReturnType<typeof draw>, x: number, y: number) => p(x, y), alike = (p: ReturnType<typeof draw>, q = p) => { let n = 0, all = 0; for (let y = 0; y < 80; y++) for (let x = 0; x < 100; x++) { all++; if (at(p, x, y) === at(q, 99 - x, y)) n++; } return n / all; };
    const plain = draw({}); expect(alike(plain)).toBeLessThan(0.9); expect(alike(draw({ mirror: true }))).toBeGreaterThan(0.99); expect(alike(draw({ flip: true }), plain)).toBeGreaterThan(0.99);
  });
});
