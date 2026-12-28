/** Review R31's fixes (spec 8.10, 9.3): the logo's independence of the seeds, the SVG reader's limits and what it does not draw, the release, the photo floor. */
import { beforeAll, describe, expect, test } from 'vitest';
import { solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { overlaps } from '../src/engine/geom';
import { logoItem, logosToRelease, registerLogo, type LogoSpec } from '../src/engine/logo';
import { cleanSvg, svgModel, parseXml, LogoRefused, SVG_MAX_BYTES, SVG_MAX_DEPTH, SVG_MAX_SHAPES } from '../src/engine/svg';
import { svgLogo, testSvg } from '../src/engine/logoload';
import { freshDraw, runIndependence, seedSet, specs } from '../src/engine/proof';
import { defaultSpec, STYLE_IDS, type Spec, type StyleId } from '../src/engine/spec';
import { FORMAT_LIST } from '../src/engine/formats';
import { mix } from '../src/engine/rng';
import { NO_LOCKS, shuffleFresh } from '../src/app/state';
import { PHOTO_FLOOR, photoShare, registerPhoto, testPhoto } from '../src/engine/photo';
import { LOGO_TEST } from '../src/data/palettes/system';
import { palettePicker, stepChoice } from '../src/engine/controls';
import type { GraphicItem } from '../src/engine/scene';
import { floor, seeds } from './tier';

const [RED, BLUE] = LOGO_TEST;
const SVG = 'fix-svg';
const L = (o: Partial<LogoSpec> = {}): LogoSpec => ({ id: SVG, colour: null, place: null, size: 'm', ...o });
beforeAll(() => {
  registerLogo(svgLogo(SVG, cleanSvg(testSvg(RED, BLUE)).svg));
  registerPhoto(testPhoto('fix-photo', 3000, 4000, 7));
});
const show = (f: { spec: Spec; facet: string }[]) => f.slice(0, 4).map((x) => `${x.facet}: ${JSON.stringify(x.spec.seeds)} ${x.spec.style} ${x.spec.format}`).join('\n');

/**
 * The most designs per style, of 288 (Auto, Corner and Footer, 96 designs each: 12 seed sets in four formats and two
 * modes), in which the type seed alone may move the logo (spec 8.10, 9.3: the recorded exception; review R31 E1). The
 * logo keeps off the set text, whose quads the pairing changes, so a new type seed can block the spot it took or free an
 * earlier one. Measured on the stub at the fix (13 Dec 2026): swiss 4, pomo 16, brutal 2, vapor 12 (34 of 1152); the
 * ceiling holds the count so it cannot grow unseen. Before the fix the graphic seed moved it too (50 of 320 on this
 * probe's first form); that is now 0, tested below. R38: Tiles 22 of 288 on the stub (14 Dec 2026), the logo in a text
 * tile where the design had no colour tile; review R38 S2: with a logo the stream's counts always hold a colour module
 * and the logo tries every colour tile at every size first, so 0 of 288 (14 Dec 2026).
 */
const LOGO_TYPE_MOVES: Record<StyleId, number> = { swiss: 4, pomo: 16, brutal: 2, vapor: 12, tiles: 0, bauhaus: 0, destijl: 0, constructivist: 0, artdeco: 0, punk: 0 };
// R33: Bauhaus 0 of 288 on the stub (21 Dec 2026)

describe('9.3 with a logo (review R31 E1)', () => {
  for (const style of STYLE_IDS) {
    test(style, () => {
      let moved = 0, count = 0, gmoved = 0;
      const per: string[] = [];
      for (const place of [null, 'corner', 'footer'] as const) {
        const r = runIndependence(stubMeasure, { styles: [style], n: seeds(12, 1), variants: 'cycle', logo: L({ place }) });
        // the colour seed and the mode move no box, the graphic seed no text box; the type seed moves no graphic but the logo
        const f = r.failures.filter((x) => x.facet !== 'type moved the logo');
        expect(f, `${place ?? 'auto'}\n${show(f)}`).toEqual([]);
        moved += r.failures.length - f.length;
        count += r.count;
        per.push(`${place ?? 'auto'} ${r.failures.length - f.length}/${r.count}`);
        // the graphic seed moves no logo: Layout locked holds it (spec 8.10: it moves with the layout seed)
        for (const s of specs({ styles: [style], n: seeds(12, 1), variants: 'cycle', logo: L({ place }) })) {
          const v = structuredClone(s);
          v.seeds.graphic = mix(v.seeds.graphic, 77);
          const a = logoItem(solve(s, stubMeasure).scene), b = logoItem(solve(v, stubMeasure).scene);
          if (JSON.stringify([a?.quad, a?.params]) !== JSON.stringify([b?.quad, b?.params])) gmoved++;
        }
      }
      const msg = `9.3 logo ${style}: type seed moved the logo in ${moved} of ${count} (${per.join(', ')}); graphic seed in ${gmoved}`;
      process.stdout.write(msg + '\n');
      expect(gmoved, msg).toBe(0);
      expect(moved, msg).toBeLessThanOrEqual(LOGO_TYPE_MOVES[style]);
    }, 900000);
  }
});

describe('the SVG reader’s limits (review R31 S4): refused with a reason, never by the stack', () => {
  const refused = (f: () => unknown) => { try { f(); } catch (e) { return e instanceof LogoRefused ? e.why : `other: ${(e as Error).message}`; } return 'read'; };
  test('one path of 200000 points draws, its bounds read by a loop', () => {
    let d = 'M0 0';
    for (let i = 1; i < 200000; i++) d += `L${i % 1000} ${Math.floor(i / 1000)}`;
    const m = svgModel(`<svg viewBox="0 0 1000 200"><path fill="${RED}" d="${d}"/></svg>`);
    expect(m.shapes[0].box).toEqual([0, 0, 999, 199]);
  });
  test('20000 shapes with no view box: their bounds read by a loop', () => {
    const r = Array.from({ length: 20000 }, (_, i) => `<rect x="${i}" y="${i % 7}" width="1" height="1"/>`).join('');
    const m = svgModel(`<svg>${r}</svg>`);
    expect(m.vb).toEqual([0, 0, 20000, 7]);
  });
  test(`more than ${SVG_MAX_SHAPES} shapes are refused as too large`, () => {
    const r = '<rect width="1" height="1"/>'.repeat(SVG_MAX_SHAPES + 2);
    expect(refused(() => svgModel(`<svg>${r}</svg>`))).toBe('large');
  });
  test(`elements nested deeper than ${SVG_MAX_DEPTH} are refused as too deep, by the reader, cleaner and model alike`, () => {
    const deep = (n: number) => `<svg viewBox="0 0 10 10">${'<g>'.repeat(n)}<rect width="5" height="5"/>${'</g>'.repeat(n)}</svg>`;
    expect(refused(() => parseXml(deep(20000)))).toBe('deep');
    expect(refused(() => cleanSvg(deep(20000)))).toBe('deep');
    expect(refused(() => svgModel(deep(20000)))).toBe('deep');
    // a file inside the limit is read, cleaned and drawn
    expect(cleanSvg(deep(SVG_MAX_DEPTH - 4)).svg).toContain('<rect');
    expect(svgModel(deep(20)).shapes.length).toBe(1);
  });
  test('a clipPath holding a group that uses itself is read (the loop is cut), and the logo draws', () => {
    const m = svgModel(`<svg viewBox="0 0 10 10"><defs><clipPath id="c"><g id="g"><rect width="8" height="8"/><use href="#g"/></g></clipPath></defs><rect width="10" height="10" fill="${RED}" clip-path="url(#c)"/></svg>`);
    expect(m.shapes.length).toBe(1);
    expect(m.shapes[0].clips.length).toBeGreaterThan(0);
    expect(m.shapes[0].clips.length).toBeLessThan(20);
  });
  test(`a text over ${SVG_MAX_BYTES} characters is refused as too large`, () => {
    const big = `<svg viewBox="0 0 1 1"><rect width="1" height="1"/><desc>${'x'.repeat(SVG_MAX_BYTES)}</desc></svg>`;
    expect(refused(() => cleanSvg(big))).toBe('large');
  });
});

describe('what the SVG holds that is not drawn is named (review R31 S3)', () => {
  test('text, a mask, a filter, a marker and a pattern are named; a plain logo names none', () => {
    const src = `<svg viewBox="0 0 100 50"><defs><pattern id="p" width="2" height="2"><rect width="1" height="1"/></pattern><mask id="m"><rect width="9" height="9" fill="#FFFFFF"/></mask></defs>
<rect width="40" height="40" fill="${RED}" mask="url(#m)"/><path d="M0 0L9 9" stroke="${BLUE}" marker-end="url(#a)"/><rect x="50" width="9" height="9" fill="url(#p)" style="filter:url(#f)"/><text x="60" y="30">ACME</text></svg>`;
    const m = svgModel(cleanSvg(src).svg);
    expect(m.undrawn).toEqual(['text', 'mask', 'filter', 'marker', 'pattern']);
    expect(svgModel(testSvg(RED, BLUE)).undrawn).toEqual([]);
    expect(svgLogo('u', cleanSvg(src).svg).undrawn).toEqual(m.undrawn);
    // an empty text element draws nothing either way and is not named
    expect(svgModel(`<svg viewBox="0 0 9 9"><rect width="9" height="9"/><text> </text></svg>`).undrawn).toEqual([]);
  });
});

describe('cleaning, minor (review R31 M1, M2)', () => {
  test('a style attribute holding one outside url() keeps its other declarations', () => {
    const { svg } = cleanSvg(`<svg viewBox="0 0 9 9"><rect width="9" height="9" style="fill:${RED};filter:url(http://e/f)"/></svg>`);
    expect(svg).not.toContain('http://e');
    expect(svgModel(svg).colours).toEqual([RED]);
  });
  test('a CSS-escaped url( or @import is not stored', () => {
    for (const css of ['.a{fill:#E4002B;background:u\\72l(http://e/z)}', '@\\69mport url(http://e/x.css); .a{fill:#E4002B}']) {
      const { svg } = cleanSvg(`<svg viewBox="0 0 9 9"><style>${css}</style><rect class="a" width="9" height="9"/></svg>`);
      expect(svg, css).not.toContain('http://e');
      expect(svg, css).not.toContain('\\');
    }
    expect(cleanSvg(`<svg viewBox="0 0 9 9"><rect width="9" height="9" fill="u\\72l(http://e/z)"/></svg>`).svg).not.toContain('http://e');
  });
});

describe('nested svg and symbol sizes, a hidden root (review R31 M3)', () => {
  test('a nested svg maps its view box onto its width and height', () => {
    const m = svgModel(`<svg viewBox="0 0 100 100"><svg x="10" y="20" width="50" height="50" viewBox="0 0 10 10"><rect width="10" height="10" fill="${RED}"/></svg></svg>`);
    expect(m.shapes[0].m).toEqual([5, 0, 0, 5, 10, 20]);
  });
  test('a use of a symbol with a view box fits it into the use’s size, meet and centred', () => {
    const m = svgModel(`<svg viewBox="0 0 100 100"><symbol id="s" viewBox="0 0 10 20"><rect width="10" height="20" fill="${RED}"/></symbol><use href="#s" x="0" y="0" width="40" height="40"/></svg>`);
    expect(m.shapes[0].m).toEqual([2, 0, 0, 2, 10, 0]);
    const n = svgModel(`<svg viewBox="0 0 100 100"><symbol id="s" viewBox="0 0 10 20" preserveAspectRatio="none"><rect width="10" height="20" fill="${RED}"/></symbol><use href="#s" width="40" height="40"/></svg>`);
    expect(n.shapes[0].m).toEqual([4, 0, 0, 2, 0, 0]);
  });
  test('a root with display none draws nothing', () => {
    expect(() => svgModel(`<svg viewBox="0 0 9 9" display="none"><rect width="9" height="9"/></svg>`)).toThrow();
  });
});

describe('the release (review R31 S6)', () => {
  test('every logo not kept and not held is released', () => {
    const reg = [{ id: 'a' }, { id: 'b' }, { id: 'c', held: true }, { id: 'd' }];
    expect(logosToRelease(reg, ['b'])).toEqual(['a', 'd']);
    expect(logosToRelease(reg, ['b', undefined, null, 'd', 'gone'])).toEqual(['a']);
    expect(logosToRelease(reg, [])).toEqual(['a', 'b', 'd']);
  });
});

describe('no room: Shuffle draws again (review R31 S5)', () => {
  test('freshDraw draws again while a draw is rejected, at most its tries', () => {
    let i = 0;
    expect(freshDraw(() => i++, String, [], 8, (v) => v < 3).value).toBe(3);
    i = 0;
    expect(freshDraw(() => i++, String, [], 8).value).toBe(0);
    i = 0;
    expect(freshDraw(() => i++, String, [], 2, () => true).value).toBe(2);
  });
  test('a shuffle whose first draw finds no room for the logo is drawn again and draws it', () => {
    const noRoom = (s: Spec) => !solve(s, stubMeasure).scene.logo?.drawn;
    // R34: De Stijl keeps a field for the logo; R35: Constructivist's foot has room for it; R36: Art Deco keeps a room for it on the axis; R37: Punk at its margin
    const ANY = STYLE_IDS.filter((x) => x !== 'destijl' && x !== 'constructivist' && x !== 'artdeco' && x !== 'punk');
    let found = 0;
    for (let k = 0; k < 400 && found < 2; k++) {
      const base: Spec = { ...defaultSpec(seedSet(k)), style: ANY[k % ANY.length], format: FORMAT_LIST[k % 4], logo: L({ size: 'l' }) };
      const seeds = () => { let n = k * 101; return () => mix(0x51, n++); };
      const plain = shuffleFresh(base, NO_LOCKS, [], () => 'k', seeds());
      if (!noRoom(plain.spec)) continue;
      found++;
      const fixed = shuffleFresh(base, NO_LOCKS, [], () => 'k', seeds(), noRoom);
      expect(noRoom(fixed.spec)).toBe(false);
    }
    expect(found).toBeGreaterThan(0);
  }, 600000);
});

describe('the logo and the photo (review R31 M7, spec 8.9)', () => {
  test('with a logo over it, the photo still shows PHOTO_FLOOR of its box, or what it showed without the logo', () => {
    let over = 0, n = 0;
    for (const style of STYLE_IDS) for (let i = 0; i < seeds(24, 6); i++) {
      const s: Spec = { ...defaultSpec(seedSet(700 + i)), style, format: FORMAT_LIST[i % 4], photo: { id: 'fix-photo', treatment: null, place: null }, logo: L({ size: i % 2 ? 'l' : 'm', place: i % 3 ? null : 'corner' }) };
      const sc = solve(s, stubMeasure).scene, g = logoItem(sc);
      const pi = sc.items.findIndex((x) => x.kind === 'graphic' && x.name === 'photo');
      if (!g || pi < 0) continue;
      n++;
      if (!overlaps(sc.items[pi].quad, g.quad)) continue;
      over++;
      const without = { ...sc, items: sc.items.filter((x) => x !== g) };
      const cover = { ...g, plate: g.plate ?? '#000000' } as GraphicItem;
      const withLogo = sc.items.map((x) => (x === g ? cover : x));
      const a = photoShare(without.items, pi, sc.w, sc.h), b = photoShare(withLogo, pi, sc.w, sc.h);
      expect(b, `${style} ${i}`).toBeGreaterThanOrEqual(Math.min(PHOTO_FLOOR, a) - 1e-9);
    }
    process.stdout.write(`logo over photo: ${over} of ${n} designs with both\n`);
    expect(n).toBeGreaterThan(floor(40));
    expect(over).toBeGreaterThan(0);
  }, 600000);
});


describe('a stepper never sticks (review R31 M11)', () => {
  test('unset, from the last option drawn, Next picks the first; from the first drawn, Previous picks the last', () => {
    const c = palettePicker([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }]);
    // the last palette drawn: Next was Auto, which is unset already, so the tap set nothing (the sheet's failure)
    expect(stepChoice({ ...c, drawn: 'c' }, null, 1)).toBe('a');
    expect(stepChoice({ ...c, drawn: 'a' }, null, -1)).toBe('c');
    // otherwise as before: from the one drawn, the next; set, from the one set; the last set wraps to Auto
    expect(stepChoice({ ...c, drawn: 'a' }, null, 1)).toBe('b');
    expect(stepChoice({ ...c, drawn: 'b' }, null, -1)).toBe('a');
    expect(stepChoice(c, 'c', 1)).toBe(null);
    expect(stepChoice(c, 'a', -1)).toBe(null);
    // a palette of another shelf steps to the start or the end of the list
    const o = palettePicker([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], 'Other');
    expect(stepChoice(o, 'zz', 1)).toBe('a');
    expect(stepChoice(o, 'zz', -1)).toBe('b');
  });
});
