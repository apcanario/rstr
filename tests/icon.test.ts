import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { INSTALLED } from './name';

const at = (f: string) => join(__dirname, '..', f);
/** What a PNG file says of itself: its width and height, and its colour type (2 has no alpha, 6 has one: 32 bits). */
const head = (f: string) => { const b = readFileSync(at(f)); expect(b.subarray(1, 4).toString(), f).toBe('PNG'); return [b.readUInt32BE(16), b.readUInt32BE(20), b[25]]; };

test('the icon is the drawing that Pedro chose on 26 Dec 2026, in one source', () => {
  expect(createHash('sha256').update(readFileSync(at('public/icon.svg'), 'utf8').trimEnd()).digest('hex')).toBe('dbb314797f4b135bd52c5060b24048dc0c6cad84604a961b97a3fc41388d06cc');
  expect(existsSync(at('docs/play/icon.svg')), 'a second source').toBe(false);
});

// made by `python3 docs/play/shots.py icons`; a home screen gives an icon with alpha a ground of its own, but Play asks for 32 bits, so there the alpha is full
test.each([['public/favicon-48.png', 48, 48], ['public/apple-touch-icon.png', 180, 180], ['docs/play/feature-graphic-1024x500.png', 1024, 500]])('%s is %i x %i, with no alpha', (f, w, h) => {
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

describe('the limits of Google Play', () => {
  test('the icon: 512 x 512, 32 bits, under 1 MB', () => {
    expect(head('docs/play/icon-512.png')).toEqual([512, 512, 6]);
    expect(statSync(at('docs/play/icon-512.png')).size).toBeLessThan(1024 * 1024);
  });
  test.each([['phone', 4, 1080, 1920], ['tablet-7', 2, 1296, 2304], ['tablet-10', 2, 1620, 2880]])('%s: %i to 8 pictures, each %i x %i', (dir, least, w, h) => {
    const names = readdirSync(at(`docs/play/${dir}`)).map((f) => `docs/play/${dir}/${f}`);
    expect(names.length).toBeGreaterThanOrEqual(least);
    expect(names.length).toBeLessThanOrEqual(8);
    for (const f of names) expect(head(f), f).toEqual([w, h, 2]);
    expect(Math.min(w, h)).toBeGreaterThanOrEqual(320);
    expect(Math.max(w, h)).toBeLessThanOrEqual(3840);
    expect(Math.max(w, h) / Math.min(w, h)).toBeLessThanOrEqual(2);
  });
  test('each caption has at most 4 words, and they are words of the listing or a button of the app', () => {
    const script = readFileSync(at('docs/play/shots.py'), 'utf8'), shots = script.slice(script.indexOf('SHOTS = ['), script.indexOf('ICON = '));
    const words = [...shots.matchAll(/\], "([^"]+)"\)/g)].map((m) => m[1]);
    expect(words.length).toBe(['phone', 'tablet-7', 'tablet-10'].flatMap((d) => readdirSync(at(`docs/play/${d}`))).length);
    const said = (readFileSync(at('docs/play/listing.md'), 'utf8').split('## Pictures')[0] + readFileSync(at('src/app/App.tsx'), 'utf8')).toLowerCase();
    for (const w of words) { expect(w.split(' ').length, w).toBeLessThanOrEqual(4); expect(said, w).toContain(w.toLowerCase()); }
  });
  test('the listing: a title of 30 that starts with the installed name, 80 and 4,000 for the descriptions', () => {
    const [title, short, full] = [...readFileSync(at('docs/play/listing.md'), 'utf8').matchAll(/```\n([^]*?)\n```/g)].map((m) => m[1]);
    expect(title.startsWith(`${INSTALLED}: `), title).toBe(true);
    expect(title.length).toBeLessThanOrEqual(30);
    // Pedro, 26 Dec 2026: ks stands only in the name of the installed app and in the title of the store
    expect(short + full + readFileSync(at('docs/play/shots.py'), 'utf8')).not.toMatch(/\bks\b/i);
    expect(short.length).toBeLessThanOrEqual(80);
    expect(full.length).toBeLessThanOrEqual(4000);
  });
});
