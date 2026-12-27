// The desktop layout (DT-1, spec 10.1): the proof in the browser, and what the wheel and the keys do in the preview.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { DESK } from '../src/app/desk';
import { fitIn, home, previewKey, wheelZoom, type PanZoom } from '../src/app/gesture';

// named so that a change of the page runs this file (the gate follows imports); never called
export const page = () => import('../src/main');

const box = { w: 1440, h: 900, top: 74, bottom: 64 }, fit = fitIn(box, 1080, 1440), one = home(box, fit);
const zoomed = (o: ReturnType<typeof previewKey>): PanZoom => { if (!o || !('pz' in o)) throw new Error('no zoom'); return o.pz; };

test('the CSS and the app ask the same question', () => {
  expect(readFileSync(join(__dirname, '../src/app/app.css'), 'utf8')).toContain(`@media ${DESK} {`);
});

test('the wheel zooms between 1x and 4x, and comes back to 1x', () => {
  expect(wheelZoom(1, 100, false)).toBe(1);
  expect(wheelZoom(1, -100, false)).toBeCloseTo(1.22, 2);
  expect(wheelZoom(3.9, -100, false)).toBe(4);
  expect(wheelZoom(1.1, 100, false)).toBe(1);
  // two notches that the browser gives as one turn are two notches; a trackpad's pinch comes in small turns
  expect(wheelZoom(1, -200, false)).toBeCloseTo(wheelZoom(wheelZoom(1, -100, false), -100, false), 9);
  expect(wheelZoom(2, -10, true)).toBeGreaterThan(wheelZoom(2, -10, false));
});

test('the keys of the preview: the arrows are the swipes at 1x and move the view when zoomed', () => {
  expect(previewKey('ArrowRight', one, box, fit)).toEqual({ action: 'shuffle' });
  expect(previewKey('ArrowLeft', one, box, fit)).toEqual({ action: 'back' });
  for (const k of ['ArrowUp', 'ArrowDown', 'Enter', 'a']) expect(previewKey(k, one, box, fit)).toBeNull();
  let z = one;
  for (const want of [1.5, 2, 2.5, 3, 3.5, 4, 4]) { z = zoomed(previewKey('+', z, box, fit)); expect(z.z).toBe(want); }
  expect(zoomed(previewKey('ArrowRight', z, box, fit)).tx).toBeCloseTo(z.tx - 144, 6);
  expect(zoomed(previewKey('ArrowUp', z, box, fit)).ty).toBeCloseTo(z.ty + 90, 6);
  expect(zoomed(previewKey('-', z, box, fit)).z).toBe(3.5);
  expect(zoomed(previewKey('0', z, box, fit))).toEqual(one);
});

test('the desktop layout at 1024, 1440 and 1920 px, by mouse and by keys (node tests/front/desk.mjs)', async () => {
  const said = await new Promise<string>((ok) => {
    const p = spawn(process.execPath, [join(__dirname, 'front', 'desk.mjs')], { env: process.env });
    let out = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (b) => { out += b; });
    p.on('close', (code) => ok(`${out}\nexit ${code}`));
  });
  expect(said, said).toMatch(/^ALL RIGHT; [\s\S]*\nexit 0$/m);
}, 1_200_000);
