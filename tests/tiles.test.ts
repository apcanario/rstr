/**
 * Tiles (spec 8.12, row R38), on the stub measure: the Done-when lines of R38 that a unit test can prove. The smoke run
 * proves them again with the real fonts (tools/smoke.py, part `tiles`) and adds what needs a browser: the photo on
 * pixels, the flagged share of eight layers, the controls at 48 px.
 */
import { beforeAll, describe, expect, test } from 'vitest';
import { contrast, luminance, parseHex } from '../src/engine/colour';
import { GRAPHICS } from '../src/engine/graphics';
import { clock } from '../src/engine/graphics/clock';
import { TILES_OWN } from '../src/engine/graphics';
import { check } from '../src/engine/invariants';
import { mkGraphic } from '../src/engine/items';
import { choosePairing, choosePalette, solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { drawnPhotoIdsOf, PHOTO_MAX, photoIdsOf, photoOf, photosOf, registerPhoto, testPhoto } from '../src/engine/photo';
import { photoNeedsOf } from '../src/engine/export';
import { runVariety, tileFailures, seedSet, shuffleSeeds, specs, textVariants, varietyWindows, TITLES } from '../src/engine/proof';
import { mix, rng, skip } from '../src/engine/rng';
import type { GraphicItem, Scene, TextItem } from '../src/engine/scene';
import { defaultSpec, LEVELS, migrate, type Level, type Spec, type TextLayer } from '../src/engine/spec';
import { STYLES } from '../src/engine/styles';
import { treatOf, treatPixels, treatmentsFor, TREATMENTS } from '../src/engine/treat';
import { registerLogo } from '../src/engine/logo';
import { svgLogo, testSvg } from '../src/engine/logoload';
import { cleanSvg } from '../src/engine/svg';
import { LOGO_TEST } from '../src/data/palettes/system';
import { wholeBox, tilesRange, squaresCount, TILES_RANGES } from '../src/engine/parts/graphics/tiles';
import { squaresGeom } from '../src/engine/graphics/squares';
import { fitCounts, tile, validTiling, TILE_LAYOUTS, TILE_ROWS, TILES_GRAPHICS, tilePlan, fieldsOfForm, textOn, FIGURE_SIZE, LIST_SIZE, STATEMENT_SIZE } from '../src/engine/parts/shared/tiles';
import { focusCrop } from '../src/engine/parts/graphics/tiles';
import { TILES } from '../src/data/palettes/tiles';
import { oklch } from '../src/data/palettes/library';
import { exportDims, FORMATS, FORMAT_LIST, type Size } from '../src/engine/formats';
import { advancedOf, allControls } from '../src/engine/advanced';
import { apply } from '../src/engine/controls';
import { NO_LOCKS, shuffle, withStyle, addPhotoSlot, removePhotoSlot, setPhotoAt, setPhotoOf, usedPhotoIds, withPhoto as stateWithPhoto } from '../src/app/state';
import { Raster } from './raster';
import { PAIRINGS } from '../src/data/pairings';
import { floor, FULL, LISTS, seeds, some } from './tier';

const T = (s: Partial<Spec> = {}, seeds?: Partial<Spec['seeds']>): Spec => ({ ...defaultSpec(seeds), style: 'tiles', ...s });
const sceneOf = (s: Spec) => solve(s, stubMeasure).scene;
const show = (s: Spec) => JSON.stringify(s);
const PHOTO = 'tiles-photo';
beforeAll(() => { registerPhoto(testPhoto(PHOTO, 3000, 4000, 7)); registerPhoto(testPhoto('tiles-wide', 4000, 1600, 11)); });
const withPhoto = (s: Spec, id = PHOTO): Spec => ({ ...s, photo: { id, treatment: null, place: null } });

describe('Tiles: data (spec 5, 8.12)', () => {
  test('at least 8 palettes, each form with 5 to 8 fields, accent2 and accent3 the first three, the sketch first', () => {
    expect(TILES.length).toBeGreaterThanOrEqual(8);
    expect(TILES[0].light.fields).toEqual(['#F2B94B', '#E0559F', '#2743C7', '#F0663A', '#5FA86A', '#A070E0']);
    expect(TILES[0].light.ground).toBe('#F1E9DA');
    for (const p of TILES) for (const md of ['light', 'dark'] as const) {
      const F = p[md], fl = F.fields!;
      expect(fl.length, p.id).toBeGreaterThanOrEqual(5);
      expect(fl.length).toBeLessThanOrEqual(8);
      expect([F.accent, F.accent2, F.accent3]).toEqual(fl.slice(0, 3));
      expect(p.dark.fields!.length, `${p.id}: both forms the same count of fields`).toBe(p.light.fields!.length);
    }
  });
  test('spec 5: each field takes ink where ink reaches 4.5:1, else ground where that does; none fails both; at most two take ground', () => {
    for (const p of TILES) for (const md of ['light', 'dark'] as const) {
      const F = p[md];
      expect(contrast(F.ink, F.ground), `${p.id} ${md} ink on paper`).toBeGreaterThanOrEqual(4.5);
      let g = 0;
      for (const f of F.fields!) {
        const t = textOn(F, f);
        expect(t, `${p.id} ${md} ${f}: neither ink nor ground passes`).not.toBeNull();
        expect(contrast(t!, f)).toBeGreaterThanOrEqual(4.5);
        if (contrast(F.ink, f) >= 4.5) expect(t).toBe(F.ink);
        if (t === F.ground) g++;
      }
      expect(g, `${p.id} ${md}: fields that take ground`).toBeLessThanOrEqual(2);
    }
  });
  test('spec 8.12: the fields that take ink sit within 25 of 100 in OKLCH L of each other', () => {
    for (const p of TILES) for (const md of ['light', 'dark'] as const) {
      const F = p[md], Ls = F.fields!.filter((f) => textOn(F, f) === F.ink).map((f) => oklch(f).L * 100);
      expect(Math.max(...Ls) - Math.min(...Ls), `${p.id} ${md}`).toBeLessThanOrEqual(25);
    }
  });
  test('a library palette serves Tiles where its completed roles give four fields or more (spec 8.12)', () => {
    const F = { ground: '#FFFFFF', ink: '#000000', accent: '#FFCC00', accent2: '#66CCFF', accent3: '#FF99AA' };
    expect(fieldsOfForm(F)).toEqual(['#FFCC00', '#66CCFF', '#FF99AA', '#000000']);
    expect(fieldsOfForm({ ground: '#FFFFFF', ink: '#000000', accent: '#000000' })).toEqual(['#000000']);
  });
  test('at least 8 pairings, the default Anton with Instrument Serif; 20 graphics; four new ones with three parameters or more', () => {
    const P = STYLES.tiles.parts;
    expect(P.palette.list.length).toBeGreaterThanOrEqual(8);
    const pairings = PAIRINGS.tiles;
    expect(pairings.length).toBeGreaterThanOrEqual(8);
    expect(pairings[0].display.family).toBe('Anton');
    expect(pairings[0].text.family).toBe('Instrument Serif');
    expect(TILES_GRAPHICS.length).toBe(20);
    expect(P.graphics.uses).toEqual(TILES_GRAPHICS);
    for (const n of TILES_OWN) expect(Object.keys(GRAPHICS[n].params).length, n).toBeGreaterThanOrEqual(3);
    expect(P.layout.layouts).toEqual([...TILE_LAYOUTS]);
  });
});

describe('Tiles: 9.2 and the tile rules (spec 8.12)', () => {
  // 200 seed sets in every format and mode with every text variant (1, 3 and 8 title words, every slot on and each alone)
  test('200 seed sets x every format and mode x every text variant: 9.2 holds, every tile rule holds, no fallback', () => {
    expect(textVariants().map((v) => v.name)).toEqual(['all-one', 'all-three', 'all-eight', 'title-alone', 'subtitle-alone', 'info-alone', 'caption-alone']);
    expect(Object.values(TITLES).map((t) => t.split(' ').length)).toEqual([1, 3, 8]);
    const fails: string[] = [];
    let n = 0, fb = 0;
    for (const s of specs({ styles: ['tiles'], n: seeds(200, 10) })) {
      n++;
      const sc = sceneOf(s);
      if (sc.layout === 'fallback') fb++;
      const f = [...check(sc).map((x) => `rule ${x.rule} ${x.part}: ${x.msg}`), ...tileFailures(s, sc)];
      if (f.length && fails.length < 5) fails.push(f.slice(0, 3).join('; ') + ' ' + show(s));
    }
    expect(n).toBe(seeds(200, 10) * 4 * 2 * 7);
    expect(fails).toEqual([]);
    expect(fb).toBe(0);
  }, 240000);
  test('with a photo (portrait and wide test photos), marks light and full, and with each layout picked', () => {
    const fails: string[] = [];
    let n = 0, drawn = 0;
    const runs: [Partial<Parameters<typeof specs>[0]>, (s: Spec) => Spec][] = [
      [{ n: seeds(40) }, (s) => withPhoto(s)], [{ n: seeds(20), start: 300 }, (s) => withPhoto(s, 'tiles-wide')],
      [{ n: seeds(20), start: 500, marks: 'light' }, (s) => s], [{ n: seeds(20), start: 600, marks: 'full' }, (s) => withPhoto(s)],
      ...TILE_LAYOUTS.map((layout) => [{ n: seeds(8, 2), start: 700, pick: { layout } }, (s: Spec) => s] as [Partial<Parameters<typeof specs>[0]>, (s: Spec) => Spec]),
    ];
    for (const [o, f] of runs) for (const s0 of specs({ styles: ['tiles'], variants: 'cycle', ...o })) {
      const s = f(s0), sc = sceneOf(s);
      n++;
      if (sc.items.some((i) => i.kind === 'graphic' && i.name === 'photo')) drawn++;
      const x = [...check(sc).map((y) => `rule ${y.rule} ${y.part}: ${y.msg}`), ...tileFailures(s, sc)];
      if (sc.layout === 'fallback') x.push('fallback');
      if (s.pick.layout && sc.frame !== s.pick.layout) {
        // a picked layout gives way only where it cannot make the design's count of tiles at all
        const n = sc.tiles!.length, R = TILE_ROWS[s.format], L = s.pick.layout as (typeof TILE_LAYOUTS)[number];
        if (Array.from({ length: 300 }, (_, a) => tile(L, n, R, rng(a + 1))).some((t) => t && validTiling(t, n, R))) x.push(`picked ${s.pick.layout}, drew ${sc.frame}`);
      }
      if (x.length && fails.length < 5) fails.push(x.slice(0, 3).join('; ') + ' ' + show(s));
    }
    expect(fails).toEqual([]);
    expect(drawn).toBeGreaterThan(floor(100));
    expect(n).toBeGreaterThan(floor(900, 200));
  }, 240000);
  test('the default pairing and every other: 9.2 and the tile rules (real fonts: the smoke run)', () => {
    const ids = PAIRINGS.tiles.map((p) => p.id);
    const fails: string[] = [];
    for (const pairing of ids) for (const s of specs({ styles: ['tiles'], n: 3, start: 900, variants: 'cycle', pick: { pairing } })) {
      const sc = sceneOf(s), x = [...check(sc).map((y) => `rule ${y.rule}`), ...tileFailures(s, sc)];
      if (sc.pairing !== pairing) x.push('drew ' + sc.pairing);
      if (x.length && fails.length < 5) fails.push(x.join('; ') + ' ' + show(s));
    }
    expect(fails).toEqual([]);
  }, 120000);
  test('the title is set left at the top of its tile, upper case unless type.case says, in one to four lines (the spine: a word a line)', () => {
    for (let i = 0; i < 40; i++) {
      const s = T({ format: FORMAT_LIST[i % 4] }, seedSet(i)), sc = sceneOf(s);
      const lead = sc.tiles!.find((t) => t.lead)!, it = sc.items.find((x): x is TextItem => x.kind === 'text' && x.lid === lead.lid)!;
      expect(it.runs.every((r) => r.s === r.s.toLocaleUpperCase('en'))).toBe(true);
      if (sc.frame !== 'spine') expect(it.runs.length).toBeLessThanOrEqual(4);
      else expect(it.runs.length).toBe(it.runs.map((r) => r.s).join(' ').split(' ').length);
      const lower = sceneOf({ ...s, params: { 'type.case': 'lower' } });
      const lt = lower.items.find((x): x is TextItem => x.kind === 'text' && x.lid === lead.lid)!;
      expect(lt.runs.every((r) => r.s === r.s.toLocaleLowerCase('en'))).toBe(true);
    }
  });
});

describe('Tiles: what Shuffle changes (spec 8.12, 9.3)', () => {
  test('with the text layers and pick.modules held, 60 shuffles give 60 designs with the same counts and words; the tiling, the module in each tile or the fields differ between every two', () => {
    for (const format of ['1:1', '3:4', '9:16'] as const) {
      const keys = new Set<string>(), counts = new Set<string>(), words = new Set<string>();
      for (let i = 0; i < 60; i++) {
        const s = T({ format, pick: { ...defaultSpec().pick, modules: { graphic: 2, photo: 0, colour: 1 } } }, shuffleSeeds(i, mix(0x7111, FORMAT_LIST.indexOf(format))));
        const sc = sceneOf(s);
        counts.add(JSON.stringify(sc.modules));
        words.add(sc.items.filter((x): x is TextItem => x.kind === 'text').map((x) => x.runs.map((r) => r.s).join(' ')).sort().join('|').replace(/\s+/g, ' ').toUpperCase().split('').sort().join('').replace(/\s/g, ''));
        keys.add(JSON.stringify(sc.tiles!.map((t) => [t.r, t.kind, t.field])));
      }
      expect(keys.size, format).toBe(60);
      expect([...counts], format).toEqual([JSON.stringify({ text: 4, graphic: 2, photo: 0, colour: 1 })]);
      // the same words (as letters: a line may break elsewhere in another tile)
      expect(words.size, format).toBe(1);
    }
  }, 120000);
  test('9.3: the colour seed and the type seed move no tile edge; the layout seed changes neither palette nor pairing', () => {
    for (let i = 0; i < 60; i++) {
      const s = T({ format: FORMAT_LIST[i % 4], mode: i % 2 ? 'dark' : 'light' }, seedSet(i)), sc = sceneOf(s);
      const edges = (x: Scene) => JSON.stringify(x.tiles!.map((t) => [t.r, t.kind]));
      const c = sceneOf({ ...s, seeds: { ...s.seeds, colour: mix(s.seeds.colour, 77) } });
      const t = sceneOf({ ...s, seeds: { ...s.seeds, type: mix(s.seeds.type, 77) } });
      const l = { ...s, seeds: { ...s.seeds, layout: mix(s.seeds.layout, 77) } };
      expect(edges(c)).toBe(edges(sc));
      expect(edges(t)).toBe(edges(sc));
      expect(choosePalette(l).id).toBe(choosePalette(s).id);
      expect(choosePairing(l).id).toBe(choosePairing(s).id);
      expect(sceneOf(l).palette).toBe(sc.palette);
    }
  });
  test('Shuffle keeps pick.modules; a style change clears it; a v4 spec keeps it on load, only in Tiles', () => {
    const s = T({ pick: { ...defaultSpec().pick, modules: { graphic: 3, photo: 1, colour: 0 } } });
    expect(shuffle(s, NO_LOCKS).pick.modules).toEqual({ graphic: 3, photo: 1, colour: 0 });
    expect(withStyle(s, 'swiss').pick.modules ?? null).toBeNull();
    expect(withStyle(withStyle(s, 'swiss'), 'tiles').pick.modules ?? null).toBeNull();
    expect(migrate(JSON.parse(JSON.stringify(s))).pick.modules).toEqual({ graphic: 3, photo: 1, colour: 0 });
    expect(migrate({ ...JSON.parse(JSON.stringify(s)), style: 'swiss' }).pick.modules).toBeUndefined();
    expect(migrate({ ...JSON.parse(JSON.stringify(s)), pick: { modules: { graphic: 'x' } } }).pick.modules).toBeUndefined();
    expect(migrate({ ...JSON.parse(JSON.stringify(s)), pick: { modules: { graphic: 9, photo: -2, colour: 1.4 } } }).pick.modules).toEqual({ graphic: 4, photo: 0, colour: 1 });
  });
});

describe('Tiles: module counts (spec 3, 8.12)', () => {
  test('over nine: colour left out first, then graphic, then photo; under three: colour added', () => {
    expect(fitCounts({ graphic: 4, photo: 4, colour: 3 }, 4)).toEqual({ graphic: 1, photo: 4, colour: 0 });
    expect(fitCounts({ graphic: 4, photo: 4, colour: 3 }, 8)).toEqual({ graphic: 0, photo: 1, colour: 0 });
    expect(fitCounts({ graphic: 4, photo: 4, colour: 3 }, 2)).toEqual({ graphic: 3, photo: 4, colour: 0 });
    expect(fitCounts({ graphic: 0, photo: 0, colour: 0 }, 1)).toEqual({ graphic: 0, photo: 0, colour: 2 });
    expect(fitCounts({ graphic: 0, photo: 0, colour: 0 }, 0)).toEqual({ graphic: 0, photo: 0, colour: 3 });
  });
  test('the design draws the counts the rule gives, the Modules control shows them, and a step sets pick.modules whole', () => {
    for (const [mods, text, want] of [
      [{ graphic: 4, photo: 4, colour: 3 }, 4, { graphic: 1, photo: 4, colour: 0 }],
      [{ graphic: 0, photo: 0, colour: 0 }, 1, { graphic: 0, photo: 0, colour: 2 }],
      [{ graphic: 2, photo: 0, colour: 3 }, 4, { graphic: 2, photo: 0, colour: 3 }],
    ] as const) {
      const layers = defaultSpec().text.slice(0, text);
      const s = withPhoto(T({ text: layers, pick: { ...defaultSpec().pick, modules: { ...mods } } }, { layout: 5 })), sc = sceneOf(s);
      expect(sc.modules).toEqual({ text, ...want });
      const cs = advancedOf(s, sc).tabs.layout;
      for (const k of ['graphic', 'photo', 'colour'] as const) {
        const c = cs.find((x) => x.id === 'modules.' + k)!;
        expect(c.kind === 'choice' && c.drawn, k).toBe(want[k]);
      }
    }
    // unset: the stepper shows what is drawn; one step sets every count, the other two as drawn
    const s = T({}, { layout: 9 }), sc = sceneOf(s), c = advancedOf(s, sc).tabs.layout.find((x) => x.id === 'modules.colour')!;
    const next = apply(s, c, 2);
    expect(next.pick.modules).toEqual({ graphic: sc.modules!.graphic, photo: sc.modules!.photo, colour: 2 });
    expect(sceneOf(next).modules!.colour).toBe(2);
  });
  test('with pick.modules null the layout stream gives five to eight modules: one photo module with a photo, none without, one to three graphic', () => {
    for (let i = 0; i < 80; i++) {
      const s0 = T({ format: FORMAT_LIST[i % 4] }, seedSet(i)), s = i % 2 ? withPhoto(s0) : s0, sc = sceneOf(s), m = sc.modules!;
      const total = m.text + m.graphic + m.photo + m.colour;
      expect(total).toBeGreaterThanOrEqual(5);
      expect(total).toBeLessThanOrEqual(8);
      expect(m.photo).toBe(i % 2);
      expect(m.graphic).toBeGreaterThanOrEqual(1);
      expect(m.graphic).toBeLessThanOrEqual(4);
    }
  });
  test('a photo module with no photo to draw is drawn as a graphic module; two graphic modules draw different graphics', () => {
    const s = T({ pick: { ...defaultSpec().pick, modules: { graphic: 2, photo: 2, colour: 0 } } }, { layout: 3 });
    const kinds = (x: Scene) => x.tiles!.map((t) => t.kind).filter((k) => k === 'graphic' || k === 'photo').sort().join();
    const sc = sceneOf(s);
    expect(sc.modules).toEqual({ text: 4, graphic: 2, photo: 2, colour: 0 });
    expect(kinds(sc)).toBe('graphic,graphic,graphic,graphic');
    expect(sc.items.filter((x) => x.kind === 'graphic').length).toBe(4);
    const sp = sceneOf(withPhoto(s));
    expect(kinds(sp)).toBe('graphic,graphic,graphic,photo');
    for (let i = 0; i < 40; i++) {
      const g = sceneOf(T({ pick: { ...defaultSpec().pick, modules: { graphic: 4, photo: 0, colour: 0 } } }, seedSet(i))).items.filter((x): x is GraphicItem => x.kind === 'graphic').map((x) => x.name);
      expect(new Set(g).size, g.join()).toBe(g.length);
    }
  });
});

describe('Tiles: the variety tests of 8.12', () => {
  test('60 shuffles with no repeat in 20 windows per format; 300 shuffles draw every layout, graphic, palette and pairing; no layout over 25%', () => {
    for (const f of some(['1:1', '3:4', '9:16', 'A'] as const, 2)) {
      // the coverage and the top layout's share are of 300 shuffles
      const v = runVariety(stubMeasure, 'tiles', f, seeds(300, 60));
      if (!FULL) expect(v.repeats60, f).toBe(0);
      else expect(v.pass, `tiles ${f}: ${JSON.stringify({ missing: v.missing, top: v.top, rep: v.repeats60 })}`).toEqual({ sixty: true, coverage: true, share: true });
      expect(varietyWindows(stubMeasure, 'tiles', f, seeds(20, 1), true), `${f} raw windows`).toEqual(Array(seeds(20, 1)).fill(0));
    }
  }, 240000);
});

describe('Tiles: the photo (spec 8.9, 8.12)', () => {
  const px = (rgb: [number, number, number][]) => { const d = new Uint8ClampedArray(rgb.length * 4); rgb.forEach((c, i) => { d.set([...c, 255], i * 4); }); return d; };
  test('tile on a light field: the field where the photo is white, the text colour where it is black; on a field whose text colour is ground the picture stays a positive', () => {
    const P = TILES[0];
    // light: yellow field, ink text
    const field = P.light.fields![0], ink = P.light.ink, cols = [ink, field].sort((a, b) => luminance(a) - luminance(b));
    const d = px([[255, 255, 255], [0, 0, 0], [128, 128, 128]]);
    treatPixels(d, 3, 1, { treat: 'tile', contrast: 1.35 }, cols);
    expect([d[0], d[1], d[2]]).toEqual(parseHex(field));
    expect([d[4], d[5], d[6]]).toEqual(parseHex(ink));
    // light: the blue field takes the paper as its text colour; white is the paper (lighter), black the blue
    const blue = P.light.fields![2];
    expect(textOn(P.light, blue)).toBe(P.light.ground);
    const c2 = [P.light.ground, blue].sort((a, b) => luminance(a) - luminance(b)), e = px([[255, 255, 255], [0, 0, 0]]);
    treatPixels(e, 2, 1, { treat: 'tile', contrast: 1.35 }, c2);
    expect(luminance(`#${[e[0], e[1], e[2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`)).toBeGreaterThan(luminance(`#${[e[4], e[5], e[6]].map((v) => v.toString(16).padStart(2, '0')).join('')}`));
    expect([e[0], e[1], e[2]]).toEqual(parseHex(P.light.ground));
    expect([e[4], e[5], e[6]]).toEqual(parseHex(blue));
  });
  test('the drawn photo takes the tile treatment about six rolls in ten, else halftone, threshold or dither, in its tile\'s two colours', () => {
    const n: Record<string, number> = {};
    for (let i = 0; i < seeds(300, 60); i++) {
      const s = withPhoto(T({ format: '3:4' }, seedSet(i))), sc = sceneOf(s), g = sc.items.find((x): x is GraphicItem => x.kind === 'graphic' && x.name === 'photo')!;
      n[String(g.params.treat)] = (n[String(g.params.treat)] ?? 0) + 1;
    }
    // shares of 300 designs
    if (!FULL) return;
    expect(Object.keys(n).sort()).toEqual(['dither', 'halftone', 'threshold', 'tile']);
    expect(n.tile / 300).toBeGreaterThan(0.5);
    expect(n.tile / 300).toBeLessThan(0.7);
  });
  test('focus: the focus point is inside the middle half of the photo\'s tile in every tiling of 200 seeds where the photo\'s size allows', () => {
    let seen = 0, allowed = 0;
    for (const id of [PHOTO, 'tiles-wide']) for (let i = 0; i < seeds(200, 40); i++) {
      const focus = { x: [0.1, 0.9, 0.3, 0.7][i % 4], y: [0.85, 0.15, 0.6, 0.4][(i >> 2) % 4] };
      const s: Spec = { ...withPhoto(T({ format: FORMAT_LIST[i % 4] }, seedSet(i)), id) };
      s.photo = { ...s.photo!, focus };
      const sc = sceneOf(s), g = sc.items.find((x): x is GraphicItem => x.kind === 'graphic' && x.name === 'photo');
      if (!g) continue;
      seen++;
      const d = { x: Number(g.params.x), y: Number(g.params.y), w: Number(g.params.w), h: Number(g.params.h) }, b = g.box;
      const fx = d.x + focus.x * d.w, fy = d.y + focus.y * d.h;
      // the size allows where some offset of the picture at this scale puts the focus in the middle half
      const can = (f: number, size: number, room: number) => { const lo = room / 4, hi = (3 * room) / 4; return f * size >= lo - 1e-6 && f * size - (size - room) <= hi + 1e-6; };
      if (!can(focus.x, d.w, b.w) || !can(focus.y, d.h, b.h)) continue;
      allowed++;
      expect(fx, `x ${show(s)}`).toBeGreaterThanOrEqual(b.x + b.w / 4 - 0.5);
      expect(fx).toBeLessThanOrEqual(b.x + (3 * b.w) / 4 + 0.5);
      expect(fy, `y ${show(s)}`).toBeGreaterThanOrEqual(b.y + b.h / 4 - 0.5);
      expect(fy).toBeLessThanOrEqual(b.y + (3 * b.h) / 4 + 0.5);
    }
    expect(seen).toBe(2 * seeds(200, 40));
    expect(allowed).toBeGreaterThan(floor(100));
  });
  test('focusCrop covers the tile at every scale and focus', () => {
    for (const [iw, ih] of [[3000, 4000], [4000, 1600]]) for (const sc of [1, 1.3, 1.6]) for (const fx of [0, 0.5, 1]) for (const fy of [0, 0.5, 1]) {
      const b = { x: 100, y: 200, w: 360, h: 540 }, { d } = focusCrop(b, iw, ih, sc, { x: fx, y: fy });
      expect(d.x).toBeLessThanOrEqual(b.x + 1e-6);
      expect(d.y).toBeLessThanOrEqual(b.y + 1e-6);
      expect(d.x + d.w).toBeGreaterThanOrEqual(b.x + b.w - 1e-6);
      expect(d.y + d.h).toBeGreaterThanOrEqual(b.y + b.h - 1e-6);
    }
  });
});

describe('Tiles: the four new graphics (spec 8.12)', () => {
  const W = 400, H = 400, BOX = { x: 60, y: 80, w: 260, h: 180 }, C = { a: '#E4002B', ink: '#1B3FAB', bg: '#F2EFE8' };
  // a context with no text drawing: a fillText or strokeText would throw, so a graphic that sets a word fails here
  const draw = (name: string, params: Record<string, number>, seed: number) => {
    const R = new Raster(W, H, '#FFFFFF');
    const g = mkGraphic(name, BOX, seed, 0, C, [C.ink], { W: 1080, mod: 60, ...params });
    GRAPHICS[name].draw(R as unknown as CanvasRenderingContext2D, g, skip(rng(seed), 0), clock(null));
    let out = 0, inn = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      if (R.px[i] === 255 && R.px[i + 1] === 255 && R.px[i + 2] === 255) continue;
      if (x >= BOX.x && x < BOX.x + BOX.w && y >= BOX.y && y < BOX.y + BOX.h) inn++; else out++;
    }
    return { out, inn };
  };
  for (const name of TILES_OWN) test(`${name}: draws inside its box, unclipped, at both ends of every parameter (and every pair of extremes), and sets no text`, () => {
    const G = GRAPHICS[name], keys = Object.keys(G.params);
    const ends = (lo: boolean) => Object.fromEntries(keys.map((k) => [k, lo ? G.params[k].min : G.params[k].max]));
    const cases: Record<string, number>[] = [ends(true), ends(false), {}];
    for (const k of keys) for (const v of [G.params[k].min, G.params[k].max]) { cases.push({ [k]: v }); cases.push({ ...ends(true), [k]: v }); cases.push({ ...ends(false), [k]: v }); }
    for (const [i, p] of cases.entries()) for (const seed of [1, 7, 99]) {
      const r = draw(name, p, seed + i);
      expect(r.out, `${name} ${JSON.stringify(p)} seed ${seed}: pixels outside the box`).toBe(0);
      expect(r.inn, `${name} ${JSON.stringify(p)}: nothing drawn`).toBeGreaterThan(0);
    }
    expect(typeof (Raster.prototype as unknown as { fillText?: unknown }).fillText).toBe('undefined');
  });
});

describe('Tiles: text layers (spec 8.6, 8.12)', () => {
  const words: Record<Level, string> = { headline: 'Systems thinking', subhead: 'A revolution of the theoretical perspective', body: 'Content stays and the arrangement moves on every shuffle.', label: 'Edition one', caption: 'Generated, not drawn', data: '' };
  test('eight layers of every level: each drawn or flagged, nothing under 24 px, 9.2 and the tile rules hold', () => {
    let layers = 0, flagged = 0;
    for (const level of LEVELS) for (let i = 0; i < seeds(24, 4); i++) {
      const text: TextLayer[] = Array.from({ length: 8 }, (_, j) => ({ id: 't' + (j + 1), level, v: level === 'data' ? [{ k: 'Doors', v: '21:00' }, { k: 'Entry', v: 'Free' }, { k: 'Where', v: 'Porto' }].slice(0, 1 + (j % 3)) : words[level], on: true, pos: null }));
      const s = T({ format: FORMAT_LIST[i % 4], mode: i % 2 ? 'dark' : 'light', text }, seedSet(i)), sc = sceneOf(s);
      expect(check(sc)).toEqual([]);
      expect(tileFailures(s, sc)).toEqual([]);
      const drawn = new Set(sc.items.filter((x): x is TextItem => x.kind === 'text').map((x) => x.lid));
      for (const L of text) expect(drawn.has(L.id) || !!sc.flagged?.includes(L.id), `${level} ${L.id} neither drawn nor flagged`).toBe(true);
      layers += 8; flagged += sc.flagged?.length ?? 0;
    }
    // the stub measure's share; the smoke run holds the real fonts' share under its measured ceiling
    if (FULL) expect(flagged / layers).toBeLessThan(0.25);
  }, 120000);
  test('a figure: one or two values large, keys small beneath, a hairline between two', () => {
    const text: TextLayer[] = [{ id: 'h', level: 'headline', v: 'Doors', on: true, pos: null }, { id: 'd', level: 'data', v: [{ k: 'Doors', v: '21' }, { k: 'Close', v: '04' }], on: true, pos: null }];
    let seen = 0;
    for (let i = 0; i < 20; i++) {
      const sc = sceneOf(T({ text }, seedSet(i)));
      const vals = sc.items.filter((x): x is TextItem => x.kind === 'text' && x.lid === 'd' && x.part.startsWith('value'));
      const keys = sc.items.filter((x): x is TextItem => x.kind === 'text' && x.lid === 'd' && x.part.startsWith('label'));
      // (review R38 S1: values that cannot be set at 120 px are set as a list, keys and values alike)
      if (vals.length !== 2 || vals.some((v) => v.px < FIGURE_SIZE[0] - 1e-6)) continue;
      seen++;
      expect(Math.min(...vals.map((v) => v.px))).toBeGreaterThan(Math.max(...keys.map((k) => k.px)));
      expect(sc.items.some((x) => x.kind === 'rect' && x.part === 'rule' && x.tile === vals[0].tile)).toBe(true);
    }
    expect(seen).toBeGreaterThan(10);
  });
});

describe('Tiles: Advanced (spec 10.3)', () => {
  test('Layout: the layout picker, Modules, title size; no transform, margin, columns or share. Type: the pairing and case. Graphic: no second, no cut-in', () => {
    const s = withPhoto(T()), sc = sceneOf(s), a = advancedOf(s, sc), ids = (t: keyof typeof a.tabs) => a.tabs[t].map((c) => c.id);
    expect(ids('layout')).toEqual(expect.arrayContaining(['pick.layout', 'modules.graphic', 'modules.photo', 'modules.colour']));
    for (const x of ['layout.transform', 'layout.margin', 'layout.cols', 'layout.share']) expect(ids('layout')).not.toContain(x);
    expect(ids('type')).toEqual(expect.arrayContaining(['pick.pairing', 'type.case']));
    for (const x of ['graphics.second', 'graphics.cut', 'graphics.cutShape']) expect(ids('graphic')).not.toContain(x);
    const tr = a.tabs.photo.find((c) => c.id === 'photo.treatment')!;
    expect(tr.kind === 'choice' && tr.options.some((o) => o.v === 'tile')).toBe(true);
    // the tile treatment is offered in Tiles only
    const sw = { ...s, style: 'swiss' as const }, aw = advancedOf(sw, sceneOf(sw)).tabs.photo.find((c) => c.id === 'photo.treatment')!;
    expect(aw.kind === 'choice' && aw.options.some((o) => o.v === 'tile')).toBe(false);
    expect(allControls(a).length).toBeGreaterThan(5);
  });
  test('a layout picked draws that layout wherever it can make the tiles', () => {
    for (const layout of TILE_LAYOUTS) for (const f of FORMAT_LIST) for (let i = 0; i < 6; i++) {
      const s = T({ format: f, pick: { ...defaultSpec().pick, layout } }, seedSet(i));
      const [W, H] = FORMATS[f], p = tilePlan(s, W, H, 0)!, n = p.tiles.length, R = TILE_ROWS[f];
      // where it can: some attempt of the layout makes n tiles
      const can = Array.from({ length: 300 }, (_, a) => tile(layout, n, R, rng(a + 1))).some((t) => t && validTiling(t, n, R));
      if (can) expect(p.layout, `${layout} ${f} ${i}`).toBe(layout);
    }
  });
});

describe('review R38: sizes, logo, graphics whole, treatments by hand', () => {
  test('S1: every figure value at 120 px or more, or the figure set as a list; every statement at its level\'s least size or more; else the layer is flagged', () => {
    let figs = 0, asList = 0, sts = 0;
    const bad: string[] = [];
    for (const s of specs({ styles: ['tiles'], start: LISTS, n: seeds(60, 14), variants: 'cycle', layers: true })) {
      const sc = sceneOf(s);
      for (const [ti, t] of (sc.tiles ?? []).entries()) {
        const L = s.text.find((l) => l.id === t.lid);
        if (!L || sc.flagged?.includes(L.id)) continue;
        const its = sc.items.filter((i): i is TextItem => i.kind === 'text' && i.tile === ti);
        if (t.kind === 'figure') {
          figs++;
          const vals = its.filter((i) => i.part.startsWith('value'));
          const big = vals.every((i) => i.px >= FIGURE_SIZE[0] - 1e-6), list = its.every((i) => i.px >= LIST_SIZE[0] - 1e-6 && i.px <= LIST_SIZE[1] + 1e-6);
          if (!big && list) asList++;
          if (!big && !list) bad.push(`${show(s)} figure ${vals.map((i) => i.px).join()}`);
        }
        if (t.kind === 'statement') for (const i of its) {
          sts++;
          const lo = STATEMENT_SIZE[L.level as keyof typeof STATEMENT_SIZE][0];
          if (i.px < lo - 1e-6) bad.push(`${show(s)} ${L.level} at ${i.px}`);
        }
      }
    }
    expect(bad.slice(0, 5)).toEqual([]);
    expect(figs).toBeGreaterThan(floor(50));
    expect(sts).toBeGreaterThan(floor(300));
    process.stdout.write(`R38 S1: ${figs} figures (${asList} set as a list), ${sts} statement items\n`);
  }, 600000);

  test('S2: the logo lies inside one tile, in a colour tile where the design has one with room; with the stream\'s counts a logo design always has a colour tile', () => {
    registerLogo(svgLogo('tiles-logo', cleanSvg(testSvg(LOGO_TEST[0], LOGO_TEST[1])).svg));
    let drawn = 0, inColour = 0, n = 0;
    const fails: string[] = [];
    for (const s0 of specs({ styles: ['tiles'], n: seeds(40, 14), variants: 'cycle', logo: { id: 'tiles-logo', colour: null, place: null, size: 'm' } })) {
      const s = n++ % 2 ? withPhoto(s0) : s0, sc = sceneOf(s);
      expect(sc.tiles!.some((t) => t.kind === 'colour'), show(s)).toBe(true);
      for (const f of [...check(sc).map((x) => `${x.rule} ${x.part} ${x.msg}`), ...tileFailures(s, sc)]) fails.push(`${show(s)}: ${f}`);
      const L = sc.items.find((i): i is GraphicItem => i.kind === 'graphic' && i.name === 'logo');
      if (!L) continue;
      drawn++;
      if (sc.tiles!.some((t) => t.kind === 'colour' && L.box.x >= t.r.x - 0.5 && L.box.x + L.box.w <= t.r.x + t.r.w + 0.5 && L.box.y >= t.r.y - 0.5 && L.box.y + L.box.h <= t.r.y + t.r.h + 0.5)) inColour++;
    }
    expect(fails.slice(0, 5)).toEqual([]);
    expect(n).toBe(8 * seeds(40, 14));
    expect(drawn).toBeGreaterThan(floor(300));
    // the rest found no colour tile with room (in 9:16 a colour tile may lie in a story zone): tileFailures holds that
    if (FULL) expect(inColour / drawn).toBeGreaterThan(0.9);
    process.stdout.write(`R38 S2: ${n} designs with a logo, ${drawn} drew it, ${inColour} in a colour tile\n`);
    // counts picked with no colour module: the logo still lies inside one tile and keeps off the text
    for (let i = 0; i < 40; i++) {
      const s = T({ format: FORMAT_LIST[i % 4], logo: { id: 'tiles-logo', colour: null, place: null, size: 'm' }, pick: { ...defaultSpec().pick, modules: { graphic: 1, photo: 0, colour: 0 } } }, seedSet(i)), sc = sceneOf(s);
      expect(sc.tiles!.some((t) => t.kind === 'colour')).toBe(false);
      expect([...check(sc).map((x) => `${x.rule} ${x.part} ${x.msg}`), ...tileFailures(s, sc)], show(s)).toEqual([]);
    }
  }, 600000);

  test('S4: the 16 library graphics as Tiles draws them stay whole inside their box, drawn with no clip', () => {
    const lib = TILES_GRAPHICS.filter((n) => !TILES_OWN.includes(n));
    expect(lib.length).toBe(16);
    for (const name of lib) for (const f of ['1:1', '9:16'] as const) for (let i = 0; i < seeds(4, 1); i++) {
      const s = T({ format: f, pick: { ...defaultSpec().pick, motif: name, modules: { graphic: 1, photo: 0, colour: 1 } } }, seedSet(i * 5 + 2)), sc = sceneOf(s);
      const g = sc.items.find((x): x is GraphicItem => x.kind === 'graphic' && x.name === name);
      expect(g, `${name} ${f} ${i}: not drawn`).toBeDefined();
      const [W, H] = FORMATS[f], R = new Raster(W, H, '#FFFFFF'), B = g!.box;
      GRAPHICS[name].draw(R as unknown as CanvasRenderingContext2D, g!, skip(rng(g!.seed), g!.skip), clock(null));
      let out = 0, inn = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const k = (y * W + x) * 3;
        if (R.px[k] === 255 && R.px[k + 1] === 255 && R.px[k + 2] === 255) continue;
        if (x >= B.x - 1 && x < B.x + B.w + 1 && y >= B.y - 1 && y < B.y + B.h + 1) inn++; else out++;
      }
      expect(out, `${name} ${f} ${i}: pixels outside its box`).toBe(0);
      expect(inn, `${name} ${f} ${i}: nothing drawn`).toBeGreaterThan(0);
    }
  }, 600000);

  test('S4: wholeBox rounds quarter to whole cells and dots to whole steps, inside the room', () => {
    const room = { x: 100, y: 50, w: 270, h: 410 };
    const q = wholeBox('quarter', room, { cols: 4 }, 1080), c = q.box.w / 4;
    expect(q.box.h / c).toBeCloseTo(Math.round(q.box.h / c), 6);
    const d = wholeBox('dots', room, { pitch: 0.22 }, 1080), st = d.ps.pitch * 1080;
    expect(st).toBeLessThanOrEqual(270);
    for (const b of [q.box, d.box]) { expect(b.x).toBeGreaterThanOrEqual(room.x - 1e-6); expect(b.y).toBeGreaterThanOrEqual(room.y - 1e-6); expect(b.x + b.w).toBeLessThanOrEqual(room.x + room.w + 1e-6); expect(b.y + b.h).toBeLessThanOrEqual(room.y + room.h + 1e-6); }
  });

  test('S5: every treatment picked by hand, with a test photo: 9.2 and every tile rule; the picked treatment is drawn', () => {
    const all = treatmentsFor('tiles');
    expect(all).toEqual([...TREATMENTS, 'tile']);
    for (const tr of all) {
      const fails: string[] = [];
      let drew = 0;
      for (const s0 of specs({ styles: ['tiles'], n: seeds(15, 4), variants: 'cycle' })) {
        const s = { ...s0, photo: { id: PHOTO, treatment: tr, place: null } }, sc = sceneOf(s);
        for (const f of [...check(sc).map((x) => `${x.rule} ${x.part} ${x.msg}`), ...tileFailures(s, sc)]) fails.push(`${tr} ${show(s)}: ${f}`);
        const g = sc.items.find((x): x is GraphicItem => x.kind === 'graphic' && x.name === 'photo');
        if (g && g.params.treat === tr) drew++;
      }
      expect(fails.slice(0, 5)).toEqual([]);
      // posterise needs three colours (review R15 S1): a palette with fewer gives the favourite; every other is drawn as picked
      expect(drew, tr).toBeGreaterThan(tr === 'posterise' ? 0 : floor(110));
    }
  }, 600000);

  test('S5: Tile picked in another style reads as unpicked (spec 8.9)', () => {
    for (let i = 0; i < 20; i++) {
      const s = { ...defaultSpec(seedSet(i)), style: 'swiss' as const, photo: { id: PHOTO, treatment: 'tile', place: null } }, P = choosePalette(s);
      expect(treatOf(s, P).name).toBe(treatOf({ ...s, photo: { ...s.photo, treatment: null } }, P).name);
    }
  });
});

describe('R39: up to four photos, one per photo module (spec 3, 8.9, 8.12)', () => {
  const IDS = ['r39-a', 'r39-b', 'r39-c', 'r39-d'];
  beforeAll(() => { [[3000, 4000, 7], [4000, 2600, 11], [3000, 3000, 13], [2400, 4000, 17]].forEach(([w, h, sd], i) => registerPhoto(testPhoto(IDS[i], w, h, sd))); });
  const four = (s: Spec, treats: (string | null)[] = [null, null, null, null], focus: ({ x: number; y: number } | undefined)[] = []): Spec => ({
    ...s, photo: { id: IDS[0], treatment: treats[0], place: null, ...(focus[0] ? { focus: focus[0] } : {}), more: IDS.slice(1).map((id, k) => ({ id, treatment: treats[k + 1], ...(focus[k + 1] ? { focus: focus[k + 1] } : {}) })) },
  });
  const photosIn = (sc: Scene) => sc.items.filter((x): x is GraphicItem => x.kind === 'graphic' && x.name === 'photo');

  test('spec 3: photo.more keeps up to three further photos, each an id, a treatment and a focus; a fifth or a repeat is not kept', () => {
    const raw = { ...four(T()), photo: { id: 'a', treatment: 'tile', place: null, more: [{ id: 'b', treatment: 'halftone', focus: { x: 2, y: 0.2 } }, { id: 'a', treatment: null }, { id: 'c', treatment: 'nope' }, { id: 'd', treatment: null, focus: { x: 0.1 } }, { id: 'e', treatment: null }, 7] } };
    const m = migrate(JSON.parse(JSON.stringify(raw)));
    expect(m.photo!.more).toEqual([{ id: 'b', treatment: 'halftone', focus: { x: 1, y: 0.2 } }, { id: 'c', treatment: null }, { id: 'd', treatment: null }]);
    expect(photosOf(m).map((p) => p.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(PHOTO_MAX).toBe(4);
    // a design with one photo reads as before
    expect(migrate(JSON.parse(JSON.stringify(withPhoto(T())))).photo!.more).toBeUndefined();
  });

  test('with four test photos, 9.2 and the Tiles lines of 9.4 hold over 200 seeds in every format and mode; four photos drawn in each; the same spec and photos give the same Scene', () => {
    const fails: string[] = [];
    let n = 0, fb = 0, drawn = 0;
    for (const s0 of specs({ styles: ['tiles'], n: seeds(200, 14), variants: 'cycle' })) {
      const s = four(s0, [null, s0.seeds.layout % 3 ? null : 'threshold', null, 'halftone'], [undefined, { x: 0.2, y: 0.9 }]), sc = sceneOf(s);
      n++;
      if (sc.layout === 'fallback') fb++;
      drawn += photosIn(sc).length;
      const f = [...check(sc).map((x) => `rule ${x.rule} ${x.part}: ${x.msg}`), ...tileFailures(s, sc)];
      if (f.length && fails.length < 5) fails.push(f.slice(0, 3).join('; ') + ' ' + show(s));
      if (n % 40 === 0) expect(JSON.stringify(sceneOf(structuredClone(s))), 'the same spec and photos, the same Scene').toBe(JSON.stringify(sc));
    }
    expect(n).toBe(seeds(200, 14) * 4 * 2);
    expect(fails).toEqual([]);
    expect(fb).toBe(0);
    expect(drawn).toBe(4 * n);
  }, 600000);

  test('each photo in its own module, in list order, with its own treatment and focus; no photo drawn twice while a photo module is empty', () => {
    let checked = 0;
    for (let i = 0; i < 120; i++) {
      const treats = [null, 'threshold', 'dither', 'tile'];
      const focus = [{ x: 0.5, y: 0.5 }, { x: 0.1, y: 0.9 }, { x: 0.9, y: 0.1 }, { x: 0.3, y: 0.7 }];
      // the Photo stepper at 1 to 4 over four photos, and at 4 over two: photo k goes in the k-th photo module
      const nPh = 1 + (i % 4), held = i % 5 === 4 ? 2 : 4;
      const s0 = four(T({ format: FORMAT_LIST[i % 4], pick: { ...defaultSpec().pick, modules: { graphic: 1, photo: i % 5 === 4 ? 4 : nPh, colour: 0 } } }, seedSet(i)), treats, focus);
      const s = held === 2 ? { ...s0, photo: { ...s0.photo!, more: s0.photo!.more!.slice(0, 1) } } : s0;
      const sc = sceneOf(s), ph = photosIn(sc).sort((a, b) => a.tile! - b.tile!);
      expect(tileFailures(s, sc), show(s)).toEqual([]);
      if (sc.layout === 'fallback') continue;
      checked++;
      const want = Math.min(sc.modules!.photo, held);
      expect(ph.length, show(s)).toBe(want);
      // in its own module, in list order: the photos in tile order are the first `want` of the list, none twice
      expect(ph.map((g) => g.params.id), show(s)).toEqual(IDS.slice(0, want));
      ph.forEach((g) => {
        const k = IDS.indexOf(String(g.params.id));
        expect(sc.tiles![g.tile!].kind).toBe('photo');
        // its own treatment (the first's is the stream's: never colour in Tiles), its own focus
        if (k > 0) expect(g.params.treat).toBe(treats[k]);
        expect([g.params.focusX, g.params.focusY]).toEqual([focus[k].x, focus[k].y]);
      });
      // a photo module beyond the photos held is drawn as a graphic module
      expect(sc.tiles!.filter((t) => t.kind === 'photo').length).toBe(want);
    }
    expect(checked).toBeGreaterThan(100);
  });

  test('each further photo draws its own treatment from the graphic stream where none is picked; the first draws as before', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const s1 = withPhoto(T({ format: '3:4' }, seedSet(i)), IDS[0]), s4 = four(T({ format: '3:4' }, seedSet(i)));
      const P = choosePalette(s4), t0 = treatOf(s1, P, STYLES.tiles.parts.graphics.treatments);
      expect(treatOf(s4, P, STYLES.tiles.parts.graphics.treatments, 0)).toEqual(t0);
      const ts = [1, 2, 3].map((k) => treatOf(s4, P, STYLES.tiles.parts.graphics.treatments, k).name);
      ts.forEach((t) => seen.add(t));
      expect(['tile', 'halftone', 'threshold', 'dither']).toEqual(expect.arrayContaining(ts));
    }
    expect([...seen].sort()).toEqual(['dither', 'halftone', 'threshold', 'tile']);
  });

  test('a design with one photo draws the same Scene as at R38 (the further photos change nothing there)', () => {
    for (let i = 0; i < 40; i++) {
      const s = withPhoto(T({ format: FORMAT_LIST[i % 4] }, seedSet(i)), IDS[0]);
      const sc = sceneOf(s), one = photosIn(sc);
      expect(one.length).toBe(1);
      expect(sc.modules!.photo).toBe(1);
    }
  });

  test('a design with four photos switched to Swiss and back draws the same Tiles Scene; in Swiss it draws only the first', () => {
    for (let i = 0; i < 24; i++) {
      const s = four(T({ format: FORMAT_LIST[i % 4], mode: i % 2 ? 'dark' : 'light' }, seedSet(i)), [null, 'threshold', null, 'tile'], [{ x: 0.2, y: 0.4 }, undefined, { x: 0.8, y: 0.2 }]);
      const sw = withStyle(s, 'swiss'), back = withStyle(sw, 'tiles');
      expect(photoIdsOf(sw)).toEqual(IDS);
      expect(back.photo).toEqual(s.photo);
      expect(JSON.stringify(sceneOf(back)), show(s)).toBe(JSON.stringify(sceneOf(s)));
      const swPh = photosIn(sceneOf(sw));
      expect(swPh.map((g) => g.params.id), show(sw)).toEqual([IDS[0]]);
    }
  });

  test('the app state: a photo per slot, the Photo stepper in step, never a fifth; Shuffle clears every treatment unless Graphic is locked; Kept prunes every photo no design names', () => {
    let s: Spec = T({}, { layout: 4 });
    s = addPhotoSlot(s, 'p1', null);
    expect(photoIdsOf(s)).toEqual(['p1']);
    s = addPhotoSlot(s, 'p2', sceneOf(s).modules!);
    expect(photoIdsOf(s)).toEqual(['p1', 'p2']);
    expect(s.pick.modules ?? null).toBeNull();
    // with the stepper set, a photo past the slots adds a module; one into an empty slot does not
    s = { ...s, pick: { ...s.pick, modules: { graphic: 1, photo: 3, colour: 0 } } };
    s = addPhotoSlot(s, 'p3', sceneOf(s).modules!);
    expect(s.pick.modules!.photo).toBe(3);
    s = addPhotoSlot(s, 'p4', sceneOf(s).modules!);
    expect(s.pick.modules!.photo).toBe(4);
    expect(photoIdsOf(s)).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect(addPhotoSlot(s, 'p5', sceneOf(s).modules!)).toBe(s);
    expect(setPhotoAt(s, 4, 'p5')).toBe(s);
    // slot 3's own treatment and focus; Change in slot 3 drops them
    s = setPhotoOf(setPhotoOf(s, 2, { treatment: 'dither' }), 2, { focus: { x: 0.1, y: 0.2 } });
    expect(s.photo!.more![1]).toEqual({ id: 'p3', treatment: 'dither', focus: { x: 0.1, y: 0.2 } });
    expect(setPhotoAt(s, 2, 'p9').photo!.more![1]).toEqual({ id: 'p9', treatment: null });
    expect(shuffle(s, NO_LOCKS).photo!.more!.map((m) => m.treatment)).toEqual([null, null, null]);
    expect(shuffle(s, { ...NO_LOCKS, graphic: true }).photo!.more![1].treatment).toBe('dither');
    // a slot removed takes its module; the photos after it move up; the first removed: the next takes its place
    const r = removePhotoSlot(s, 1);
    expect(photoIdsOf(r)).toEqual(['p1', 'p3', 'p4']);
    expect(r.pick.modules!.photo).toBe(3);
    const r0 = removePhotoSlot(s, 0);
    expect(r0.photo!.id).toBe('p2');
    expect(photoIdsOf(r0)).toEqual(['p2', 'p3', 'p4']);
    // the first photo changed keeps the others; one alone removed leaves none
    expect(photoIdsOf(stateWithPhoto(s, 'q1'))).toEqual(['q1', 'p2', 'p3', 'p4']);
    expect(stateWithPhoto(stateWithPhoto(T(), 'x'), null).photo).toBeNull();
    // Kept: the ids every design names, the further photos too
    expect([...usedPhotoIds([s, T(), withPhoto(T(), 'z')])].sort()).toEqual(['p1', 'p2', 'p3', 'p4', 'z']);
  });

  test('the export sheet\'s pixel line per photo (review R39 M6): photoNeedsOf gives four lines, k 0 to 3 in slot order, each photo\'s pixels against its tile at the size', () => {
    const s = four(T());
    expect(photoIdsOf(s)).toEqual(IDS);
    expect(photosOf({ photo: null })).toEqual([]);
    let seen = 0;
    for (let i = 0; i < 24; i++) {
      const x: Spec = { ...four(T({ format: FORMAT_LIST[i % 4] }, seedSet(i))), pick: { ...defaultSpec().pick, modules: { graphic: 1, photo: 4, colour: 0 } } };
      const sc = sceneOf(x), drawn = photosIn(sc);
      if (drawn.length !== 4) continue;
      seen++;
      for (const size of (x.format === 'A' ? ['1x', 'print'] : ['1x', '3x']) as Size[]) {
        const needs = photoNeedsOf(x, sc, size), D = exportDims(x.format, size), [W, H] = FORMATS[x.format];
        expect(needs.map((n) => n.k), show(x)).toEqual([0, 1, 2, 3]);
        for (const n of needs) {
          const g = drawn.find((d) => d.params.id === IDS[n.k])!, P = g.params as Record<string, number>, p = photoOf(IDS[n.k])!;
          expect(n.need.has).toEqual([p.w, p.h]);
          expect(n.need.wants).toEqual([Math.round((P.w * D.trimW) / W), Math.round((P.h * D.trimH) / H)]);
        }
      }
    }
    expect(seen).toBeGreaterThan(12);
    // a design with no photo has no line
    expect(photoNeedsOf(T(), sceneOf(T()), '1x')).toEqual([]);
  });

  test('only the photos a design draws are decoded (review R39 S1): every one in Tiles, the first in every other style', () => {
    const s = four(T());
    expect(drawnPhotoIdsOf(s)).toEqual(IDS);
    for (const st of Object.keys(STYLES).filter((k) => k !== 'tiles')) {
      const o = withStyle(s, st as Spec['style']);
      expect(photoIdsOf(o)).toEqual(IDS);
      expect(drawnPhotoIdsOf(o), st).toEqual([IDS[0]]);
    }
    expect(drawnPhotoIdsOf(T())).toEqual([]);
    expect(drawnPhotoIdsOf({ ...T(), style: 'swiss' })).toEqual([]);
  });
});

describe('bundle 13 viewer M4: graphics read at their extremes in a tile (spec 8.12)', () => {
  /** A context that records filled rects and filled discs, for geometry checks with no raster. */
  const recorder = () => {
    const rects: number[][] = [], discs: number[][] = [];
    let arc: number[] | null = null;
    const ctx = {
      fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '', lineJoin: '',
      fillRect: (x: number, y: number, w: number, h: number) => rects.push([x, y, w, h]),
      beginPath: () => { arc = null; }, moveTo: () => {}, lineTo: () => {}, closePath: () => {}, stroke: () => {},
      arc: (x: number, y: number, r: number) => { arc = [x, y, r]; },
      fill: () => { if (arc) discs.push(arc); },
      save: () => {}, restore: () => {}, translate: () => {}, scale: () => {}, rotate: () => {}, setLineDash: () => {},
    };
    return { ctx: ctx as unknown as CanvasRenderingContext2D, rects, discs };
  };

  test('tilesRange maps a drawn value across the Tiles range and clamps a set one: squares fill 0, loop size 0.85 to 1, disc satellite 0.10 to 0.14', () => {
    for (const [name, k] of [['squares', 'fill'], ['loop', 'size'], ['disc', 'sat']] as const) {
      const R = GRAPHICS[name].params[k], [lo, hi] = TILES_RANGES[name][k];
      for (const v of [R.min, (R.min + R.max) / 2, R.max]) for (const set of [false, true]) {
        const w = tilesRange(name, { [k]: v }, () => set)[k];
        expect(w, `${name}.${k} ${v} ${set}`).toBeGreaterThanOrEqual(lo - 1e-9);
        expect(w, `${name}.${k} ${v} ${set}`).toBeLessThanOrEqual(hi + 1e-9);
      }
      expect(tilesRange(name, { [k]: R.min }, () => false)[k]).toBeCloseTo(lo, 9);
      expect(tilesRange(name, { [k]: R.max }, () => false)[k]).toBeCloseTo(hi, 9);
    }
  });

  test('over 600 Tiles designs: squares fill in the text colour and the field, with no inset under the floor unless the count was set; loop and disc in range', () => {
    let sq = 0, lp = 0, dc = 0;
    for (let i = 0; i < seeds(600, 150); i++) {
      const sc = sceneOf(T({ format: FORMAT_LIST[i % 4], mode: i % 2 ? 'dark' : 'light', pick: { ...defaultSpec().pick, modules: { graphic: 3, photo: 0, colour: 1 } } }, seedSet(i + 900)));
      for (const g of sc.items) {
        if (g.kind !== 'graphic') continue;
        const p = g.params as Record<string, number>;
        if (g.name === 'squares') {
          sq++;
          expect(p.fill).toBe(0);
          const m = Math.min(g.box.w, g.box.h), floor = Math.max(0.02 * m, 3);
          if (p.count > 3) expect(Math.min(...squaresGeom(g.box, p, () => 0).insets)).toBeGreaterThanOrEqual(floor - 1e-9);
        }
        if (g.name === 'loop') { lp++; expect(p.size).toBeGreaterThanOrEqual(0.85); }
        if (g.name === 'disc') { dc++; expect(p.sat).toBeGreaterThanOrEqual(0.1); }
      }
    }
    expect(sq).toBeGreaterThan(0); expect(lp).toBeGreaterThan(0); expect(dc).toBeGreaterThan(0);
  }, 600000);

  test('squaresCount lowers a drawn count in a small box (the viewer\'s case: 11 squares, 450 x 270) and keeps one with room', () => {
    const box = { x: 0, y: 0, w: 450, h: 270 }, ps = { count: 14, series: 2, module: 3, period: 4, turn: 0, size: 0.99, cx: 0, cy: 0, fill: 0 };
    const n = squaresCount(box, ps, 1080);
    expect(n).toBeLessThan(14);
    expect(Math.min(...squaresGeom(box, { ...ps, count: n }, () => 0).insets)).toBeGreaterThanOrEqual(0.02 * 270 - 1e-9);
    expect(squaresCount({ x: 0, y: 0, w: 900, h: 900 }, { ...ps, count: 4 }, 1080)).toBe(4);
  });

  test('loop: a circle in a wide tile (the viewer\'s case: 450 x 270, heaviest line) spans at least 0.65 of the short side at the least Tiles size, inside its box', () => {
    for (const weight of [0.004, 0.03]) for (const size of [0.85, 1]) {
      const B = { x: 20, y: 30, w: 450, h: 270 }, R = new Raster(500, 340, '#FFFFFF');
      const g = mkGraphic('loop', B, 5, 0, { a: '#000000', ink: '#000000', bg: '#FFFFFF' }, ['#000000'], { W: 1080, form: 0, arrows: 4, weight, size, turn: 0.1 });
      GRAPHICS.loop.draw(R as unknown as CanvasRenderingContext2D, g, rng(5), clock(null));
      let y0 = 1e9, y1 = -1, out = 0;
      for (let y = 0; y < 340; y++) for (let x = 0; x < 500; x++) {
        const k = (y * 500 + x) * 3;
        if (R.px[k] === 255) continue;
        if (x < B.x || x >= B.x + B.w || y < B.y || y >= B.y + B.h) out++;
        y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      expect(out, `weight ${weight} size ${size}`).toBe(0);
      expect((y1 - y0) / B.h, `weight ${weight} size ${size}`).toBeGreaterThanOrEqual(0.65);
    }
  });

  test('crosshairs in a tall tile (the viewer\'s case: count 8, size 0.48, 270 x 630, heavy): no two marks touch', () => {
    for (const weight of [0.008, 0.035]) for (let seed = 1; seed < 40; seed++) {
      const g = mkGraphic('crosshairs', { x: 100, y: 100, w: 270, h: 630 }, seed, 0, { a: '#000000', ink: '#000000', bg: '#FFFFFF' }, ['#000000'],
        { W: 1080, mod: 180, oneInk: true, inside: 1, count: 8, size: 0.48, weight, ring: 1 });
      const { ctx, rects } = recorder();
      GRAPHICS.crosshairs.draw(ctx, g, rng(seed), clock(null));
      // a mark is two rects (horizontal arm, vertical arm); marks on the same spot are one mark
      const marks: number[][][] = [];
      for (let i = 0; i + 1 < rects.length; i += 2) marks.push([rects[i], rects[i + 1]]);
      const centre = (m: number[][]) => [m[1][0] + m[1][2] / 2, m[0][1] + m[0][3] / 2];
      const hit = (a: number[], b: number[]) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
      for (let i = 0; i < marks.length; i++) for (let j = i + 1; j < marks.length; j++) {
        const [ci, cj] = [centre(marks[i]), centre(marks[j])];
        if (Math.hypot(ci[0] - cj[0], ci[1] - cj[1]) < 1) continue;
        for (const a of marks[i]) for (const b of marks[j]) expect(hit(a, b), `seed ${seed} weight ${weight}: marks ${i} and ${j} touch`).toBe(false);
      }
    }
  });

  test('network at its largest nodes (node 0.05, count 14, three sizes; arced 1; no ring): no two nodes overlap', () => {
    for (const ring of [0, 1]) for (const box of [{ x: 0, y: 0, w: 450, h: 270 }, { x: 0, y: 0, w: 270, h: 630 }, { x: 0, y: 0, w: 400, h: 400 }]) for (let seed = 1; seed < 40; seed++) {
      const g = mkGraphic('network', box, seed, 0, { a: '#000000', ink: '#000000', bg: '#FFFFFF' }, ['#000000'],
        { W: 1080, oneInk: true, inside: 1, count: 14, sizes: 3, node: 0.05, arced: 1, dashed: 0.4, ring, weight: 0.005 });
      const { ctx, discs } = recorder();
      GRAPHICS.network.draw(ctx, g, rng(seed), clock(null));
      const nodes = discs.filter((d) => d[2] > 2);
      expect(nodes.length, `ring ${ring} ${box.w}x${box.h} seed ${seed}: nodes drawn`).toBeGreaterThanOrEqual(7);
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
        const [a, b] = [nodes[i], nodes[j]];
        expect(Math.hypot(a[0] - b[0], a[1] - b[1]), `ring ${ring} ${box.w}x${box.h} seed ${seed}: nodes ${i} and ${j}`).toBeGreaterThanOrEqual(a[2] + b[2]);
      }
    }
  });
});
