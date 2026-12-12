/**
 * Bundle 11 E1: a width measured before its face loaded must not be used once the face has loaded. The page here is
 * a stub: a font set whose one face loads when the test says so, and a canvas that measures 10 px a character in the
 * fallback face and 20 px in the loaded one.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

function stubPage() {
  const face = { family: 'Michroma', status: 'unloaded' as string };
  const faces: (typeof face)[] = [];
  const fonts = { get size() { return faces.length; }, forEach: (fn: (f: typeof face) => void) => faces.forEach(fn) };
  const ctx = {
    font: '', letterSpacing: '0px',
    measureText(s: string) {
      const real = this.font.includes('Michroma') && faces.includes(face) && face.status === 'loaded';
      const width = s.length * (real ? 20 : 10);
      return { width, actualBoundingBoxLeft: 0, actualBoundingBoxRight: width, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 0 };
    },
  };
  class Off { constructor(public width: number, public height: number) {} getContext() { return ctx; } }
  vi.stubGlobal('document', { fonts });
  vi.stubGlobal('OffscreenCanvas', Off);
  return {
    add: () => { faces.push(face); face.status = 'loading'; },
    load: () => { face.status = 'loaded'; },
  };
}

describe('browserMeasure and fonts that load later (bundle 11 E1)', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
  const font = { family: 'Michroma', weight: 400 };

  it('measures again once a face not yet in the page has loaded', async () => {
    const page = stubPage();
    vi.resetModules();
    const { browserMeasure } = await import('../src/engine/index');
    expect(browserMeasure()('A MODULAR', font, 32, 13.44).width).toBe(90);
    page.add(); page.load();   // the app's way for a fetched face: loaded, then added
    expect(browserMeasure()('A MODULAR', font, 32, 13.44).width).toBe(180);
  });

  it('measures again once a face added while loading has loaded', async () => {
    const page = stubPage();
    vi.resetModules();
    const { browserMeasure } = await import('../src/engine/index');
    page.add();                // the core fonts' way: added, then loaded
    expect(browserMeasure()('A MODULAR', font, 32).width).toBe(90);
    page.load();
    expect(browserMeasure()('A MODULAR', font, 32).width).toBe(180);
  });

  it('keeps one Measure, and its cache, while no face loads', async () => {
    stubPage();
    vi.resetModules();
    const { browserMeasure } = await import('../src/engine/index');
    expect(browserMeasure()).toBe(browserMeasure());
  });
});
