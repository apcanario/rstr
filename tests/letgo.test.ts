import { expect, test } from 'vitest';
import { letGo } from '../src/engine/view';

test('what a finish has read is given back at once: the big arrays, not the small ones, and a layer has no pixels left', () => {
  const big = new Uint8ClampedArray(1 << 20), small = new Uint8ClampedArray(64), layer = { canvas: { width: 3240, height: 5760 } };
  letGo(big, null, undefined, small, layer as never);
  expect([big.length, small.length, layer.canvas.width, layer.canvas.height]).toEqual([0, 64, 0, 0]);
});
