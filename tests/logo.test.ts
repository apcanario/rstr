/** Row R31: the logo (spec 3, 8.10, 9.4) on the stub measure, with test logos registered for layout. */
import { beforeAll, describe, expect, test } from 'vitest';
import { solve, choosePalette } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { contains, overlaps, rectQuad } from '../src/engine/geom';
import { check } from '../src/engine/invariants';
import { addLogo, behindQuad, firstMap, logoColours, logoFailures, logoItem, logoRef, logoSafe, pngColours, registerLogo, worstContrast, LOGO_RATIO, LOGO_SIZES, type LogoData, type LogoSpec } from '../src/engine/logo';
import { cleanSvg, svgModel, looksSvg, parseColour, parseXml } from '../src/engine/svg';
import { dirtySvg, gradientSvg, svgLogo, testPngPixels, testSvg } from '../src/engine/logoload';
import { runInvariants, seedSet, specs } from '../src/engine/proof';
import { defaultSpec, migrate, STYLE_IDS, type Spec } from '../src/engine/spec';
import { FORMAT_LIST } from '../src/engine/formats';
import { NO_LOCKS, setLogo, shuffle, withLogo, withStyle, reroll } from '../src/app/state';
import { editedForm } from '../src/engine/controls';
import { mix } from '../src/engine/rng';
import { parseHex } from '../src/engine/colour';
import { LOGO_TEST, LOGO_WHITE } from '../src/data/palettes/system';
import type { GraphicItem, Scene } from '../src/engine/scene';
import { floor, FULL, seeds } from './tier';

const [RED, BLUE] = LOGO_TEST;
const SVG = 'logo-svg', PNG = 'logo-png', GRAD = 'logo-grad', DIRTY = 'logo-dirty';
function pngLogo(id: string): LogoData {
  const w = 680, h = 200, px = testPngPixels(w, h, parseHex(RED), parseHex(BLUE)), c = pngColours(px, w, h);
  return { id, kind: 'png', w, h, colours: c.colours, all: c.all, map: c.flat };
}
beforeAll(() => {
  registerLogo(svgLogo(SVG, cleanSvg(testSvg(RED, BLUE)).svg));
  registerLogo(svgLogo(DIRTY, cleanSvg(dirtySvg(RED, BLUE)).svg));
  registerLogo(svgLogo(GRAD, gradientSvg(RED, BLUE)));
  registerLogo(pngLogo(PNG));
});
const L = (id: string, o: Partial<LogoSpec> = {}): LogoSpec => ({ id, colour: null, place: null, size: 'm', ...o });

describe('SVG cleaning (spec 8.10)', () => {
  test('a script, a foreignObject, event attributes, an image and outside references are gone; it still draws', () => {
    const { svg, removed } = cleanSvg(dirtySvg(RED, BLUE));
    for (const bad of ['<script', 'foreignObject', 'onload', 'onclick', 'onmouseover', 'alert', 'https:', 'javascript:', '<image', '@import', 'xlink', 'example.com']) expect(svg, bad).not.toContain(bad);
    expect(removed.elements).toEqual(expect.arrayContaining(['script', 'foreignObject', 'image', 'use']));
    expect(removed.attributes).toEqual(expect.arrayContaining(['onload', 'onclick', 'onmouseover', 'href']));
    // what is left draws the same shapes and colours as the clean logo
    const m = svgModel(svg), clean = svgModel(testSvg(RED, BLUE));
    expect(m.shapes.length).toBe(clean.shapes.length + 1);
    expect(m.shapes.map((s) => s.d)).toEqual(expect.arrayContaining(clean.shapes.map((s) => s.d)));
    expect(m.colours).toEqual([RED, BLUE]);
    // cleaning a cleaned file changes nothing
    expect(cleanSvg(svg).svg).toBe(svg);
  });
  test('the cleaner would fail if it kept them: the dirty file itself holds every one', () => {
    const raw = dirtySvg(RED, BLUE);
    for (const bad of ['<script', 'foreignObject', 'onload', '<image', 'https:']) expect(raw).toContain(bad);
  });
  test('a doctype with entities is dropped unread; a file with no svg element is refused', () => {
    const svg = cleanSvg('<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY x "boom">]><svg viewBox="0 0 10 10"><rect width="10" height="10" fill="#E4002B"/><title>&x;</title></svg>').svg;
    expect(svg).not.toContain('boom');
    expect(svg).not.toContain('ENTITY');
    expect(() => cleanSvg('<html><body/></html>')).toThrow();
    expect(() => svgModel('<svg viewBox="0 0 10 10"></svg>')).toThrow();
    expect(looksSvg('<?xml version="1.0"?>\n<!-- x --><svg xmlns="http://www.w3.org/2000/svg">')).toBe(true);
    expect(looksSvg('\x89PNG')).toBe(false);
  });
  test('colours: hex, short hex, rgb(), named, currentColor, none', () => {
    expect(parseColour('#e4002b')).toEqual([RED, 1]);
    expect(parseColour('#f00')?.[0]).toBe('#FF0000');
    expect(parseColour('none')).toBeNull();
    expect(parseColour('red')?.[0]).toBe('#FF0000');
    expect(parseColour('rgb(228, 0, 43)')?.[0]).toBe(RED);
    expect(parseColour('currentColor', BLUE)?.[0]).toBe(BLUE);
    expect(parseXml('<svg><g/></svg>').kids.length).toBe(1);
  });
  test('a style element, classes, transforms and use are read', () => {
    const m = svgModel(`<svg viewBox="0 0 100 50"><style>.a{fill:${BLUE}} #b{fill:${RED}}</style><defs><path id="p" d="M0 0h10v10z"/></defs><rect class="a" width="40" height="40"/><g transform="translate(50 0)"><use href="#p" id="b" x="5"/></g></svg>`);
    expect(m.colours).toEqual([BLUE, RED]);
    expect(m.shapes[1].m[4]).toBe(55);
    expect(m.vb).toEqual([0, 0, 100, 50]);
  });
});

describe('the logo’s colours (spec 8.10)', () => {
  test('the red and blue SVG offers By colour with its two colours; a gradient SVG does not', () => {
    const d = svgLogo('x', testSvg(RED, BLUE));
    expect(d.colours).toEqual([RED, BLUE]);
    expect(d.map).toBe(true);
    const g = svgLogo('g', gradientSvg(RED, BLUE));
    expect(g.map).toBe(false);
    expect(g.all).toEqual(expect.arrayContaining([RED, BLUE]));
  });
  test('a flat PNG has two colours with its edges set aside; a PNG with more than four does not offer By colour', () => {
    const d = pngLogo('p');
    expect(d.map).toBe(true);
    expect(d.colours.length).toBe(2);
    const near = (a: string, b: string) => parseHex(a).every((v, i) => Math.abs(v - parseHex(b)[i]) <= 3);
    expect(d.colours.some((c) => near(c, RED)) && d.colours.some((c) => near(c, BLUE))).toBe(true);
    // a ramp of colours: every opaque pixel its own shade
    const w = 120, h = 40, px = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; px[i] = x * 2; px[i + 1] = 255 - x * 2; px[i + 2] = (x * 7) % 255; px[i + 3] = 255; }
    expect(pngColours(px, w, h).flat).toBe(false);
  });
  test('One colour white paints with white only; By colour maps two colours to two roles exactly', () => {
    const P = choosePalette(defaultSpec());
    const one = logoColours(L(SVG, { colour: { one: 'white' } }), svgLogo('x', testSvg(RED, BLUE)), P);
    expect(one).toEqual({ mode: 'one', colours: { one: LOGO_WHITE }, fills: [LOGO_WHITE] });
    const map = logoColours(L(SVG, { colour: { map: { [RED]: 'ink', [BLUE]: 'accent' } } }), svgLogo('x', testSvg(RED, BLUE)), P);
    expect(map.mode).toBe('map');
    expect(map.colours).toEqual({ [RED]: P.ink, [BLUE]: P.accent });
    // By colour on a gradient logo draws as uploaded
    expect(logoColours(L(GRAD, { colour: { map: { [RED]: 'ink' } } }), svgLogo('g', gradientSvg(RED, BLUE)), P).mode).toBe('original');
    expect(firstMap(svgLogo('x', testSvg(RED, BLUE)))).toEqual({ [RED]: 'ink', [BLUE]: 'accent' });
  });
});

describe('the spec field (spec 3)', () => {
  test('a design with no logo keeps its JSON; a logo is read, bad values take defaults, junk is dropped', () => {
    const s = defaultSpec();
    expect('logo' in migrate(JSON.parse(JSON.stringify(s)))).toBe(false);
    expect(JSON.stringify(migrate({ ...s, v: 3 }))).toBe(JSON.stringify(migrate(s)));
    expect(migrate({ ...s, logo: { id: 'l1', colour: { one: 'white' }, place: 'corner', size: 'l' } }).logo).toEqual({ id: 'l1', colour: { one: 'white' }, place: 'corner', size: 'l' });
    expect(migrate({ ...s, logo: { id: 'l1', colour: { one: 'pink' }, place: 'middle', size: 'xl' } }).logo).toEqual({ id: 'l1', colour: null, place: null, size: 'm' });
    expect(migrate({ ...s, logo: { id: 'l1', colour: { map: { '#e4002b': 'ink', bad: 'ink', '#1f3fbf': 'nope' } } } }).logo?.colour).toEqual({ map: { [RED]: 'ink' } });
    expect('logo' in migrate({ ...s, logo: 'yes' })).toBe(false);
    expect(logoRef({ id: '' })).toBeNull();
  });
  test('Shuffle, a reroll and a style change keep the logo and its settings; Remove takes the field away', () => {
    const s = setLogo(withLogo(defaultSpec(), SVG), { colour: { one: 'white' }, place: 'footer', size: 'l' });
    let n = 1;
    expect(shuffle(s, NO_LOCKS, () => n++).logo).toEqual(s.logo);
    expect(reroll(s, 'layout', () => 9).logo).toEqual(s.logo);
    expect(withStyle(s, 'brutal').logo).toEqual(s.logo);
    expect('logo' in withLogo(s, null)).toBe(false);
    expect(withLogo(s, 'other').logo).toEqual({ id: 'other', colour: null, place: null, size: 'l' });
  });
});

const logoOfScene = (sc: Scene) => logoItem(sc);

/** The room that holds the logo: the page inside its margins; in De Stijl (spec 8.14) one ground or grey field inside its padding. */
const roomOf = (s: Spec, sc: Scene, g: GraphicItem) => {
  const p = g.params as Record<string, number>, room = { x: p.sx, y: p.sy, w: p.sw, h: p.sh };
  // R36: Art Deco keeps a room for it on the axis, inside the frame and the margins
  if (sc.logoRoom) { expect(room).toEqual(sc.logoRoom); expect(contains(rectQuad(logoSafe(s, sc.w, sc.h)), rectQuad(room))).toBe(true); return room; }
  if (!sc.fields) return logoSafe(s, sc.w, sc.h);
  expect(sc.fields.filter((f) => f.kind !== 'colour' && room.x - f.r.x >= sc.lattice!.pad - 0.01 && f.r.x + f.r.w - room.x - room.w >= sc.lattice!.pad - 0.01 && room.y - f.r.y >= sc.lattice!.pad - 0.01 && f.r.y + f.r.h - room.y - room.h >= sc.lattice!.pad - 0.01).length).toBe(1);
  return room;
};

describe('placing it (spec 8.10, 9.2)', () => {
  test('a v3 design with no logo, or with a logo not on this phone, draws the same Scene as before R31', () => {
    for (const s of specs({ n: seeds(6, 2), variants: 'cycle' })) {
      const a = JSON.stringify(solve(s, stubMeasure).scene);
      const b = solve({ ...s, logo: L('not-here') }, stubMeasure).scene;
      expect(JSON.stringify(b)).toBe(a);
      expect(a).not.toContain('"logo"');
    }
  });
  test('9.2 and the logo rules with a test SVG and PNG, every style and format, both modes: inside the margins, over no text box', () => {
    let n = 0, drawn = 0, plated = 0;
    for (const id of [SVG, PNG]) for (const style of STYLE_IDS) for (const format of FORMAT_LIST) {
      const r = runInvariants(stubMeasure, { styles: [style], formats: [format], n: seeds(10, 3), variants: 'cycle', logo: L(id, { size: (['s', 'm', 'l'] as const)[n % 3] }) });
      n += r.count;
      drawn += r.logos!.drawn;
      plated += r.logos!.plated;
      expect(r.failures.map((f) => f.failures), `${id} ${style} ${format}`).toEqual([]);
    }
    for (const id of [SVG, PNG]) for (const style of STYLE_IDS) for (const format of FORMAT_LIST) for (let i = 0; i < seeds(4, 2); i++) {
      const s = { ...defaultSpec(seedSet(900 + i)), style, format, logo: L(id, { place: i % 2 ? 'corner' : 'footer', size: 'l' }) };
      const sc = solve(s, stubMeasure).scene, g = logoOfScene(sc);
      expect(check(sc), `${style} ${format}`).toEqual([]);
      if (!g) continue;
      expect(contains(rectQuad(roomOf(s, sc, g)), g.quad), `${style} ${format}`).toBe(true);
      for (const t of sc.items) if (t.kind === 'text') expect(overlaps(t.quad, g.quad)).toBe(false);
    }
    // nearly every design finds room for the logo
    if (FULL) expect(drawn / n).toBeGreaterThan(0.95);
    expect(plated).toBeLessThan(n);
  }, 600000);
  test('the logo rules fail a logo over text, outside the margins, or under 3:1 with no plate (the check can fail)', () => {
    const s = { ...defaultSpec(seedSet(3)), logo: L(SVG, { colour: { one: 'white' } }) };
    const sc = solve(s, stubMeasure).scene, g = logoOfScene(sc)!;
    expect(logoFailures(sc)).toEqual([]);
    const t = sc.items.find((i) => i.kind === 'text')!;
    const moved = (q: GraphicItem['quad'], o: Partial<GraphicItem> = {}): Scene => ({ ...sc, items: sc.items.map((i) => (i === g ? { ...g, quad: q, ...o } : i)) });
    expect(logoFailures(moved(t.quad)).some((f) => f.rule === 3)).toBe(true);
    expect(logoFailures(moved(rectQuad({ x: -20, y: -20, w: 100, h: 50 }))).some((f) => f.rule === 1)).toBe(true);
    const ground = sc.ground;
    const low: Scene = { ...sc, items: sc.items.map((i) => (i === g ? { ...g, plate: undefined, fills: [ground] } : i)) };
    expect(logoFailures(low).some((f) => f.rule === 4)).toBe(true);
  });
  test('against what is behind it the logo reads 3:1 or sits on a plate, in every colour mode', () => {
    let n = 0, plates = 0;
    for (const colour of [null, { one: 'white' }, { one: 'ink' }, { one: 'accent' }, { map: { [RED]: 'ground', [BLUE]: 'accent' } }] as LogoSpec['colour'][]) for (const style of STYLE_IDS) for (let i = 0; i < 6; i++) {
      const s = { ...defaultSpec(seedSet(400 + i)), style, format: FORMAT_LIST[i % 4], mode: i % 2 ? 'dark' as const : 'light' as const, logo: L(SVG, { colour }) };
      const sc = solve(s, stubMeasure).scene, at = sc.items.findIndex((x) => x.kind === 'graphic' && x.name === 'logo');
      if (at < 0) continue;
      const g = sc.items[at] as GraphicItem, P = g.params as Record<string, number>;
      n++;
      if (g.plate) { plates++; continue; }
      expect(worstContrast(g.fills, behindQuad(sc.items, at, rectQuad({ x: P.x, y: P.y, w: P.w, h: P.h }), sc.ground))).toBeGreaterThanOrEqual(LOGO_RATIO - 1e-9);
    }
    expect(n).toBeGreaterThan(floor(100));
    expect(plates).toBeLessThan(n);
  });
  test('pinned: Corner keeps to a corner and Footer to the foot of the margins where there is room; sizes S, M, L', () => {
    let corner = 0, footer = 0, tries = 0;
    for (const style of STYLE_IDS) for (let i = 0; i < 10; i++) {
      tries++;
      const base = { ...defaultSpec(seedSet(600 + i)), style };
      const c = solve({ ...base, logo: L(SVG, { place: 'corner', size: 's' }) }, stubMeasure).scene;
      const f = solve({ ...base, logo: L(SVG, { place: 'footer', size: 's' }) }, stubMeasure).scene;
      if (c.logo?.at === 'corner') corner++;
      if (f.logo?.at === 'footer') {
        footer++;
        const g = logoOfScene(f)!, safe = roomOf(base, f, g);
        expect(Math.abs(g.box.y + g.box.h - (safe.y + safe.h))).toBeLessThan(1e-6);
      }
    }
    if (FULL) expect(corner / tries).toBeGreaterThan(0.6);
    if (FULL) expect(footer / tries).toBeGreaterThan(0.4);
    const sizes = (['s', 'm', 'l'] as const).map((size) => solve({ ...defaultSpec(seedSet(7)), logo: L(SVG, { size }) }, stubMeasure).scene).map((sc) => logoOfScene(sc)!);
    for (const [k, g] of sizes.entries()) if (g && !sizes[k].params.share) throw new Error('no share');
    for (const g of sizes) if (g) expect(Math.max(+g.params.w, +g.params.h)).toBeCloseTo(+g.params.share * 1080, 6);
    expect(LOGO_SIZES).toEqual({ s: 0.14, m: 0.2, l: 0.28 });
  });
  test('the same spec gives the same Scene; the colour seed moves no logo; Shuffle moves an unpinned logo with the layout seed', () => {
    const s = { ...defaultSpec(seedSet(11)), logo: L(SVG) };
    expect(JSON.stringify(solve(s, stubMeasure).scene)).toBe(JSON.stringify(solve(structuredClone(s), stubMeasure).scene));
    let moved = 0;
    for (let i = 0; i < 20; i++) {
      const a = { ...defaultSpec(seedSet(200 + i)), logo: L(SVG) };
      const b = { ...a, seeds: { ...a.seeds, colour: mix(a.seeds.colour, 77) } };
      const ga = logoOfScene(solve(a, stubMeasure).scene), gb = logoOfScene(solve(b, stubMeasure).scene);
      expect(gb?.box).toEqual(ga?.box);
      const c = { ...a, seeds: { ...a.seeds, layout: mix(a.seeds.layout, 5) } }, gc = logoOfScene(solve(c, stubMeasure).scene);
      if (JSON.stringify(gc?.box) !== JSON.stringify(ga?.box)) moved++;
    }
    expect(moved).toBeGreaterThan(floor(10));
  });
  test('the logo goes before the copier pass (the pass applies to it), after every text item', () => {
    let seen = 0;
    for (let i = 0; i < 12; i++) {
      const s: Spec = { ...defaultSpec(seedSet(50 + i)), style: 'pomo', pick: { ...defaultSpec().pick, dialect: 'photocopy' }, logo: L(SVG) };
      const sc = solve(s, stubMeasure).scene, at = sc.items.findIndex((x) => x.kind === 'graphic' && x.name === 'logo'), pass = sc.items.findIndex((x) => x.kind === 'graphic' && x.pass);
      if (at < 0 || pass < 0) continue;
      seen++;
      expect(at).toBeLessThan(pass);
    }
    expect(seen).toBeGreaterThan(0);
  });
  test('a logo in edited colours takes the edit (spec 5)', () => {
    const s0 = { ...defaultSpec(seedSet(21)), logo: L(SVG, { colour: { one: 'accent' } }) };
    const P = choosePalette(s0);
    const s = { ...s0, pick: { ...s0.pick, colours: { light: { accent: '#123456' } } } };
    const g = logoOfScene(solve(s, stubMeasure).scene)!;
    expect(g.colours.one).toBe(editedForm(P, s).accent);
    expect(addLogo(solve(defaultSpec(), stubMeasure).scene, defaultSpec(), P).items.some((i) => i.kind === 'graphic' && i.name === 'logo')).toBe(false);
  });
});
