import { describe, expect, test } from 'vitest';
import { formOf, PALETTES, type Form } from '../src/data/palettes';
import { contrast, luminance, mixHex } from '../src/engine/colour';
import { STYLE_IDS, type StyleId } from '../src/engine/spec';

/** The better of ink and ground against a fill: what a style can set on a plate of that colour. */
const onPlate = (P: Form, fill: string) => Math.max(contrast(P.ink, fill), contrast(P.ground, fill));

/**
 * What each style asks of a form so that its fallback always passes 9.2 rule 4 (spec 5): small text is 4.5:1.
 * Swiss sets everything in ink on ground; Postmodern sets type on plates of each accent; Brutalist on the
 * accent bar and the ink bar; Vaporwave in the window, on its title bar and on the floor.
 */
const NEEDS: Record<StyleId, (P: Form) => [string, number][]> = {
  swiss: (P) => [['ink on ground', contrast(P.ink, P.ground)]],
  pomo: (P) => [['ink on ground', contrast(P.ink, P.ground)], ['type on accent', onPlate(P, P.accent)], ['type on accent2', onPlate(P, P.accent2!)], ['type on accent3', onPlate(P, P.accent3!)],
    // photocopy (R6): toner on paper, and type on a strip of the spot colour
    ['toner on paper', contrast(P.toner!, P.paper!)], ['type on spot', Math.max(contrast(P.toner!, P.spot!), contrast(P.paper!, P.spot!))]],
  // R26: Neo sets type on cards of accent2 and accent3 (spec 5, 8.3)
  brutal: (P) => [['ink on ground', contrast(P.ink, P.ground)], ['type on accent', onPlate(P, P.accent)], ['type on accent2', onPlate(P, P.accent2!)], ['type on accent3', onPlate(P, P.accent3!)]],
  vapor: (P) => [
    ['window ink', contrast(P.windowInk!, P.window!)],
    ['title bar', Math.max(contrast(P.chrome!, P.gradient![1]), contrast(P.windowInk!, P.gradient![1]))],
    ['type on floor', Math.max(contrast(P.ink, P.ground), contrast(P.windowInk!, P.ground))],
  ],
  // R38: Tiles sets type on every field in its text colour, ink or the paper (spec 5, 8.12)
  tiles: (P) => [['ink on paper', contrast(P.ink, P.ground)], ...(P.fields ?? []).map((f, i): [string, number] => [`text on field ${i}`, Math.max(contrast(P.ink, f), contrast(P.ground, f))])],
  // R33: Bauhaus sets every text item in ink on the ground (spec 8.13); bars, forms and graphics never carry text
  bauhaus: (P) => [['ink on ground', contrast(P.ink, P.ground)]],
  // R34: De Stijl sets text in ink on the ground and on the grey mixed of both (spec 8.14); a title on a colour is large
  // text, 3:1 (tests/destijl.test.ts)
  destijl: (P) => [['ink on ground', contrast(P.ink, P.ground)], ['text on grey', Math.max(contrast(P.ink, mixHex(P.ground, P.ink, 0.22)), contrast(P.ground, mixHex(P.ground, P.ink, 0.22)))]],
  // R35: Constructivist sets small text in ink on the page, or the page's colour on ink (spec 8.15); a title on the accent is
  // large text, 3:1 (tests/constructivist.test.ts)
  constructivist: (P) => [['ink on ground', contrast(P.ink, P.ground)]],
  // R36: Art Deco likewise (spec 8.16); a title in or on the accent is large text, 3:1 (tests/artdeco.test.ts)
  artdeco: (P) => [['ink on ground', contrast(P.ink, P.ground)]],
  // R37: Punk's typed words lie on its paper, its black or its spot (spec 8.17, tests/punk.test.ts)
  punk: (P) => [['ink on ground', contrast(P.ink, P.ground)]],
};

describe('palettes (spec 5)', () => {
  for (const style of STYLE_IDS) {
    test(style + ': at least 8, ids unique, every one with a light and a dark form written out', () => {
      const list = PALETTES[style];
      expect(list.length).toBeGreaterThanOrEqual(8);
      expect(new Set(list.map((p) => p.id)).size).toBe(list.length);
      for (const p of list) {
        expect(p.light, p.id).toBeTruthy();
        expect(p.dark, p.id).toBeTruthy();
        expect(JSON.stringify(p.light), p.id).not.toBe(JSON.stringify(p.dark));
        // dark is darker: its ground is darker than the light form's
        expect(luminance(p.dark.ground), p.id).toBeLessThan(luminance(p.light.ground));
      }
    });
    test(style + ': every form meets what the style asks of it, in both modes', () => {
      const bad: string[] = [];
      for (const p of PALETTES[style]) for (const mode of ['light', 'dark'] as const) {
        const P = formOf(p, mode);
        for (const [what, r] of NEEDS[style](P)) if (!(r >= 4.5)) bad.push(`${p.id} ${mode}: ${what} ${r.toFixed(2)}`);
      }
      expect(bad).toEqual([]);
    });
  }
  test('Swiss: ground, ink, accent, and at most a second accent and its gradient (spec 5, 8.1; R24)', () => {
    for (const p of PALETTES.swiss) for (const mode of ['light', 'dark'] as const)
      expect(Object.keys(p[mode]).sort(), p.id + ' ' + mode).toEqual(['accent', 'accent2', 'gradient', 'ground', 'ink']);
    expect(PALETTES.swiss.length).toBeGreaterThanOrEqual(14);
  });
  test('Brutalist: 14, every form with accent2 and accent3 (spec 5, 8.3; R26)', () => {
    for (const p of PALETTES.brutal) for (const mode of ['light', 'dark'] as const)
      expect(Object.keys(p[mode]).sort(), p.id + ' ' + mode).toEqual(['accent', 'accent2', 'accent3', 'ground', 'ink']);
    expect(PALETTES.brutal.length).toBeGreaterThanOrEqual(14);
    for (const id of ['plain', 'newsprint', 'link', 'terminal', 'pop', 'clash', 'riot']) expect(PALETTES.brutal.some((p) => p.id === id), id).toBe(true);
  });
  test('Vaporwave forms carry a sky, window and chrome; Postmodern forms three accents', () => {
    for (const p of PALETTES.vapor) for (const mode of ['light', 'dark'] as const) {
      const P = p[mode];
      expect(P.gradient?.length, p.id).toBeGreaterThanOrEqual(2);
      expect(P.window && P.windowInk && P.chrome && P.accent2 && P.accent3, p.id).toBeTruthy();
    }
    for (const p of PALETTES.pomo) for (const mode of ['light', 'dark'] as const) expect(p[mode].accent2 && p[mode].accent3, p.id).toBeTruthy();
  });
  test('Vaporwave light mode is a pastel sky with dark ink (spec 8.4)', () => {
    for (const p of PALETTES.vapor) {
      const L = p.light;
      expect(Math.min(...L.gradient!.map(luminance)), p.id).toBeGreaterThan(0.6);
      expect(luminance(L.ink), p.id).toBeLessThan(0.05);
    }
  });
});
