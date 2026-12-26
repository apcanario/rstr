import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const at = (f: string) => join(__dirname, '..', f);
/** What a PNG file says of itself: its width and height, and its colour type (2 has no alpha). */
const head = (f: string) => { const b = readFileSync(at(f)); expect(b.subarray(1, 4).toString(), f).toBe('PNG'); return [b.readUInt32BE(16), b.readUInt32BE(20), b[25]]; };

test('the icon is the drawing that Pedro chose on 26 Dec 2026, in one source', () => {
  expect(createHash('sha256').update(readFileSync(at('public/icon.svg'), 'utf8').trimEnd()).digest('hex')).toBe('dbb314797f4b135bd52c5060b24048dc0c6cad84604a961b97a3fc41388d06cc');
  expect(existsSync(at('docs/play/icon.svg')), 'a second source').toBe(false);
});

// made by `python3 docs/play/shots.py icons`; an icon with alpha gets a ground of the phone's own
test.each([['public/favicon-48.png', 48, 48], ['public/apple-touch-icon.png', 180, 180], ['docs/play/icon-512.png', 512, 512], ['docs/play/feature-graphic-1024x500.png', 1024, 500]])('%s is %i x %i, with no alpha', (f, w, h) => {
  expect(head(f)).toEqual([w, h, 2]);
});

test('the page names each icon file, in its size', () => {
  const links = [...readFileSync(at('index.html'), 'utf8').matchAll(/<link\b[^>]*>/g)].map(([l]) => l);
  expect(links).toEqual([
    '<link rel="icon" href="/favicon-48.png" sizes="48x48" type="image/png" />',
    '<link rel="icon" href="/icon.svg" sizes="any" type="image/svg+xml" />',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png" />',
  ]);
  expect(readFileSync(at('public/privacy.html'), 'utf8')).toContain('<link rel="icon" href="icon.svg" type="image/svg+xml">');
});
