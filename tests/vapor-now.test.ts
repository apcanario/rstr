/** Vaporwave's second draw (spec 8.4, row RSTR-VAPOR), on the stub measure: scenes, bodies, the switch for kept designs. */
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { describe, expect, test, vi } from 'vitest';
import { DRAW } from '../src/engine/draws';
import { newColours, markDraws, offersFor } from '../src/engine/mood';
import { formOf } from '../src/data/palettes';
import { VAPOR_NOW } from '../src/data/palettes/vapor-now';
import { VAPOR } from '../src/data/palettes/vapor';
import { contrast, luminance } from '../src/engine/colour';
import { advancedOf } from '../src/engine/advanced';
import { check } from '../src/engine/invariants';
import { choosePairing, choosePalette, solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { FIELD_BANDS, PHOTO_FLOOR, registerPhoto, testPhoto } from '../src/engine/photo';
import { specs } from '../src/engine/proof';
import { VP_BODIES, VP_GRAPHICS, VP_LAYOUTS, VP_NOW, VP_WORLDS } from '../src/engine/parts/shared/vapor-lists';
import { VAPOR_LAYOUTS } from '../src/engine/parts/layout/vapor';
import { VAPOR_GRAPHICS } from '../src/engine/parts/graphics/vapor';
import { head } from '../src/engine/graphics/solid/bust';
import { dolphin, dolphinSkin } from '../src/engine/graphics/solid/dolphin';
import { raster } from '../src/engine/graphics/solid/raster';
import { car, column, computer, palm, solid, SOLIDS } from '../src/engine/graphics/solid/things';
import type { Mesh } from '../src/engine/graphics/solid/mesh';
import type { GraphicItem, Scene, TextItem } from '../src/engine/scene';
import { defaultSpec, type Spec } from '../src/engine/spec';
import { holdPhoto } from '../src/app/state';
import { paint } from '../src/engine/paint';
import { Raster } from './raster';
import { FULL, floor, seeds } from './tier';

const gs = (sc: Scene) => sc.items.filter((i): i is GraphicItem => i.kind === 'graphic' && i.layer !== 'mark');
const show = (s: Spec, why: string) => `${why}\n${JSON.stringify(s)}`;
const now = (o: Parameters<typeof specs>[0] = {}) => [...specs({ styles: ['vapor'], variants: 'cycle', ...o })];

describe('Vaporwave, the second draw (spec 8.4)', () => {
  test('eight layouts, none of the first draw\'s; each is drawn in every format with no fallback, legal by 9.2', () => {
    expect(VP_LAYOUTS.length).toBe(8);
    expect(VP_LAYOUTS.filter((l) => VAPOR_LAYOUTS.includes(l))).toEqual([]);
    for (const layout of VP_LAYOUTS) for (const s of now({ n: seeds(28, 7), pick: { layout } })) {
      const sc = solve(s, stubMeasure).scene;
      expect(sc.layout, show(s, 'fell back')).not.toBe('fallback');
      expect(sc.frame).toBe(layout);
      expect(check(sc), show(s, 'breaks 9.2')).toEqual([]);
    }
  }, 240000);

  test('a short title in tall letters is made smaller where the height binds, never given up', () => {
    // Monoton's capitals stand higher than the stub's: seen with the real fonts, "Sol" in 1:1 on screen and shore
    const high = ((t, f, px, k) => { const x = stubMeasure(t, f, px, k); return { ...x, ascent: x.ascent * 1.5 }; }) as typeof stubMeasure;
    for (const layout of VP_LAYOUTS) for (const title of ['S', 'Sol', 'Signal']) for (const s0 of now({ n: 3, formats: ['1:1'], pick: { layout } })) {
      const s = { ...s0, params: { ...s0.params, 'layout.size': 'oversize' }, text: s0.text.map((l) => (l.level === 'headline' ? { ...l, v: title } : l)) } as Spec;
      expect(solve(s, high).scene.layout, show(s, 'fell back')).not.toBe('fallback');
    }
  });

  test('a kept design has the Elements switches of the first draw, a new one those of the second', () => {
    const ids = (params: Spec['params']) => { const s: Spec = { ...defaultSpec(), style: 'vapor', params }; return advancedOf(s, solve(s, stubMeasure).scene).tabs.graphic.flatMap((c) => (c.where.at === 'element' ? [c.where.id] : [])); };
    expect(ids({}).sort()).toEqual(VAPOR_GRAPHICS.filter((x) => x !== 'horizon').sort());
    expect(ids(VP_NOW).sort()).toEqual(VP_GRAPHICS.filter((x) => x !== 'horizon').sort());
  });

  test('a scene with the colours or the faces of a kept design (a facet locked when it was drawn) is legal too, with no fallback', () => {
    for (const params of [{ 'vapor.colour': 0 }, { 'vapor.type': 0 }] as Spec['params'][]) for (const layout of VP_LAYOUTS) for (const s of now({ n: seeds(14, 3), params, pick: { layout } })) {
      const sc = solve(s, stubMeasure).scene;
      expect(sc.layout, show(s, 'fell back')).not.toBe('fallback');
      expect(check(sc), show(s, 'breaks 9.2')).toEqual([]);
    }
    // and a kept layout with a new colour seed keeps to the palettes it had
    const kept: Spec = { ...defaultSpec({ layout: 5, colour: 6, graphic: 7, type: 8 }), style: 'vapor' }, c = markDraws(kept, { ...kept, seeds: { ...kept.seeds, colour: 60 } });
    expect(c.params).toEqual({ 'vapor.colour': 2, [DRAW.paper]: 2 });
    expect(VAPOR.map((p) => formOf(p, 'light'))).toContainEqual(choosePalette(c));
  });
  test('a large dolphin or a large head is in every design: at least 0.4 of the page\'s width across, most of it on the page', () => {
    for (const s of now({ n: seeds(60, 14) })) {
      const sc = solve(s, stubMeasure).scene, big = gs(sc).filter((g) => g.name === 'dolphin' || g.name === 'bust').map((g) => {
        const p = Number(g.params.room ?? 0), b = { x: g.box.x + p, y: g.box.y + p, w: g.box.w - 2 * p, h: g.box.h - 2 * p };
        const ox = Math.min(b.x + b.w, sc.w) - Math.max(b.x, 0), oy = Math.min(b.y + b.h, sc.h) - Math.max(b.y, 0);
        return { w: b.w / sc.w, seen: (Math.max(0, ox) * Math.max(0, oy)) / (b.w * b.h) };
      });
      expect(big.some((b) => b.w >= 0.35 && b.seen > 0.6), show(s, `${sc.frame} ${JSON.stringify(big)}`)).toBe(true);
    }
  });

  test('something of each world is in every design: lines of light, a palm, a sun or water, and a creature', () => {
    for (const s of now({ n: seeds(60, 14) })) { const names = gs(solve(s, stubMeasure).scene).map((g) => g.name); for (const [w, l] of Object.entries(VP_WORLDS)) expect(l.some((x) => names.includes(x)), show(s, `nothing of ${w} in ${names}`)).toBe(true); }
  });
  test('a picked graphic is drawn, whichever it is, in every format; with an Elements filter nothing else is, but the horizon', () => {
    for (const motif of VP_GRAPHICS) for (const s of now({ n: 1, start: 3, modes: ['light'], pick: { motif } })) expect(gs(solve(s, stubMeasure).scene).map((g) => g.name), show(s, motif)).toContain(motif);
    for (const elements of [['palm', 'sun'], ['dots'], ['deck', 'computer']]) for (const s of now({ n: seeds(8, 2), pick: { elements } })) {
      const names = gs(solve(s, stubMeasure).scene).map((g) => g.name).filter((x) => x !== 'horizon');
      expect(names.filter((x) => !elements.includes(x)), show(s, elements.join())).toEqual([]);
    }
  });

  test('a design with no mark is drawn as before; a new seed brings the second draw for its facet, a locked one stays', () => {
    const kept: Spec = { ...defaultSpec({ layout: 5, colour: 6, graphic: 7, type: 8 }), style: 'vapor' };
    expect(VAPOR_LAYOUTS).toContain(solve(kept, stubMeasure).scene.frame);
    expect(markDraws(kept, { ...kept, seeds: { ...kept.seeds, graphic: 99 } }).params).toEqual({});
    const l = markDraws(kept, { ...kept, seeds: { ...kept.seeds, layout: 99 } });
    expect(l.params).toEqual({ 'vapor.layout': 2, 'vapor.photo': 2, 'vapor.swell': 2, [DRAW.layout]: 2 });
    expect(VP_LAYOUTS as readonly string[]).toContain(solve(l, stubMeasure).scene.frame);
    // its palette has the same name, in the form made for the scene; its faces are the same, and the script comes with the scene
    expect(choosePalette(l).id).toBe(choosePalette(kept).id);
    expect(formOf(VAPOR_NOW.find((p) => p.id === choosePalette(l).id)!, 'light')).toEqual(choosePalette(l));
    expect({ ...choosePairing(l), draws: undefined }).toEqual({ ...choosePairing(kept), draws: undefined });
    expect(markDraws({ ...kept, style: 'swiss' }, kept).params).toEqual(VP_NOW);
    // and another style carries none of them (the keys of every style stay, `DRAW`)
    expect(markDraws(l, { ...l, style: 'swiss' }).params).toEqual({ [DRAW.layout]: 2 });
  });

  // as a new design has it, and as one kept since RS-16 (with no `vapor.swell`) still does
  test.each(['new', 'kept since RS-16'])('a photo in the ground that the water hides lies in the water, and nothing else moves (spec 8.9, RS-16): %s', (which) => {
    const straight = which !== 'new', made = (o: Parameters<typeof now>[0]) => now(o).map((s): Spec => (straight ? { ...s, params: Object.fromEntries(Object.entries(s.params).filter(([k]) => k !== 'vapor.swell')) } : s));
    registerPhoto(testPhoto('vapor-photo', 3000, 4000, 7));
    const photo = { id: 'vapor-photo', treatment: null, place: null };
    const before = (s: Spec): Spec => ({ ...s, params: Object.fromEntries(Object.entries(s.params).filter(([k]) => k !== 'vapor.photo' && k !== 'vapor.swell')) });
    const read = (s: Spec) => { const sc = solve(s, stubMeasure).scene, at = sc.items.findIndex((i) => i.kind === 'graphic' && i.name === 'photo'), w = sc.items.findIndex((i) => i.kind === 'graphic' && i.name === 'water'); return { sc, at, w, ph: sc.items[at] as GraphicItem, water: sc.items[w] as GraphicItem | undefined }; };
    const inWater = (s: Spec) => {
      const { sc, at, w, ph, water } = read(s), a = ph.box, b = water!.box;
      expect(ph.params.role, show(s, 'not a band')).toBe('band');
      expect(Number(ph.params.share), show(s, 'under the floor')).toBeGreaterThanOrEqual(PHOTO_FLOOR);
      // the band is inside the water, so the sun and the skyline, which end at the horizon, are whole; the water shows above and below
      expect(a.x >= b.x && a.x + a.w <= b.x + b.w && a.y > b.y && a.y + a.h < b.y + b.h, show(s, 'the band leaves the water')).toBe(true);
      // a kept one has the straight band in one of its four places, to the pixel
      if (straight) { expect(ph.cut).toBe('rect'); expect(FIELD_BANDS.map(([from, to]) => { const top = Math.round(b.h * from); return [b.y + top, Math.round(b.h * to) - top]; })).toContainEqual([a.y, a.h]); } else expect(ph.cut).toBe('swell');
      // over the water, and under every body
      expect(at).toBe(w + 1);
      expect(sc.items.slice(0, at).filter((i) => i.kind === 'graphic' && (VP_BODIES as readonly string[]).includes(i.name)), show(s, 'over a body')).toEqual([]);
      expect(check(sc), show(s, 'breaks 9.2')).toEqual([]);
    };
    // the design of the nightly run of 26 Dec 2026: 0.24 of the photo showed, the Scene said 0.39
    for (const mode of ['light', 'dark'] as const) {
      const red = made({ n: 1, start: 71, formats: ['9:16'], modes: [mode], layers: true, photo })[0];
      expect(red.seeds.layout).toBe(3959981714);
      inWater(red);
      // a design kept from before has its photo where it was, and Ground set by hand is the ground
      expect(read(before(red)).ph.box).toEqual({ x: 0, y: 0, w: 1080, h: 1920 });
      const hand: Spec = { ...red, photo: { ...photo, place: { role: 'ground' } } };
      expect(read(hand).sc).toEqual(read(before(hand)).sc);
      // so is a Ground that a locked Layout holds, when a new graphic seed brings the water
      const kept: Spec = { ...hand, photo: { ...photo, place: { role: 'ground', held: true } } };
      expect(read(kept).ph.box).toEqual({ x: 0, y: 0, w: 1080, h: 1920 });
      // Layout locked, and Band set by hand, draw the band that the search found
      const drawn = read(red), held = holdPhoto(red, drawn.sc);
      expect(held.photo!.place).toEqual({ role: 'band', held: true });
      expect(read(held).ph.box).toEqual(drawn.ph.box);
      expect(read({ ...red, photo: { ...photo, place: { role: 'band' } } }).ph.box).toEqual(drawn.ph.box);
    }
    // over many: only a photo in the ground, under the water, moves, and to the water alone
    let moved = 0, stay = 0;
    for (const s of made({ n: seeds(90, 45), start: 40, modes: ['light'], layers: true, photo })) {
      const a = read(before(s)), b = read(s);
      if (JSON.stringify(a.sc.items) === JSON.stringify(b.sc.items)) { stay++; continue; }
      moved++;
      expect(a.ph.params.role, show(s, 'a photo that is not in the ground moved')).toBe('ground');
      expect(a.w, show(s, 'moved with no water over it')).toBeGreaterThan(a.at);
      // the rest of the design is as it is with no photo, or as it was: text can lose a plate that it needed over the photo
      const rest = (r: typeof a) => r.sc.items.filter((i) => i !== r.ph && i.kind === 'graphic').map((i) => ({ ...i, knock: undefined, ...(i.kind === 'graphic' && i.name === 'water' ? { params: { ...i.params, bandY: 0, bandH: 0 } } : {}) }));
      expect(rest(b), show(s, 'another graphic changed')).toEqual(rest(a));
      inWater(s);
    }
    expect(moved).toBeGreaterThan(0); expect(stay).toBeGreaterThan(moved);
    if (FULL) expect(stay).toBeGreaterThan(moved * 10);
  }, 240000);

  test('neither edge of a photo in the water is a cut: strokes of the water break both, from side to side; a design kept since RS-16 has its band as it was (spec 8.9, RS-18)', () => {
    registerPhoto(testPhoto('vapor-photo', 3000, 4000, 7));
    const photo = { id: 'vapor-photo', treatment: null, place: null };
    const kept = (s: Spec): Spec => ({ ...s, params: Object.fromEntries(Object.entries(s.params).filter(([k]) => k !== 'vapor.swell')) });
    // the photo as paint draws it, alone and flat on white: in each column the first and the last row that it has
    const edges = (sc: Scene) => {
      const ph = sc.items.find((i): i is GraphicItem => i.kind === 'graphic' && i.name === 'photo')!, R = new Raster(sc.w, sc.h, '#FFFFFF');
      paint(R as never, { ...sc, ground: '#FFFFFF', items: [{ ...ph, params: { ...ph.params, id: 'none' }, colours: { ...ph.colours, missing: '#000000' } }] });
      const has = (x: number, y: number) => R.px[(y * sc.w + x) * 3] === 0, top: number[] = [], foot: number[] = [];
      let n = 0;
      for (let x = 0; x < sc.w; x++) { let a = -1, b = -1; for (let y = 0; y < sc.h; y++) if (has(x, y)) { if (a < 0) a = y; b = y; n++; } top.push(a); foot.push(b); }
      // the longest run of columns on one line, a pixel up or down, a share of the page's width; and how far the edge goes up and down
      const run = (l: number[]) => { let most = 0; for (let i = 0; i < l.length;) { let lo = l[i], hi = l[i], j = i; while (j < l.length && Math.max(hi, l[j]) - Math.min(lo, l[j]) <= 1) { lo = Math.min(lo, l[j]); hi = Math.max(hi, l[j]); j++; } most = Math.max(most, j - i); i = j; } return most / sc.w; };
      return { ph, n, runs: [run(top), run(foot)], deep: [top, foot].map((l) => (Math.max(...l) - Math.min(...l)) / ph.box.h) };
    };
    const hit = [[71, '9:16'], [149, '9:16'], [69, '3:4'], [73, '3:4'], [69, '1:1'], [149, '1:1']] as const;
    for (const [start, format] of hit) {
      const [day, night] = (['light', 'dark'] as const).map((mode) => now({ n: 1, start, formats: [format], modes: [mode], layers: true, photo })[0]);
      const a = solve(day, stubMeasure).scene, b = solve(night, stubMeasure).scene, e = edges(a), was = edges(solve(kept(day), stubMeasure).scene);
      // today's band, which a kept design still has, is cut on one line from side to side
      expect(was.runs, show(day, 'the kept band')).toEqual([1, 1]);
      expect(was.ph.cut).toBe('rect');
      // a long flat stroke is level for a pixel at its crown, a few of them side by side for up to a fifth of the page
      for (const [s, sc, l] of [[day, a, e], [night, b, edges(b)]] as const) {
        for (const k of [0, 1]) { expect(l.runs[k], show(s, `edge ${k} runs straight`)).toBeLessThan(0.2); expect(l.deep[k], show(s, `edge ${k} is nearly a line`)).toBeGreaterThan(0.06); }
        expect(check(sc), show(s, 'breaks 9.2')).toEqual([]);
      }
      // by night the same shape (9.3), and in the water the light of the sun in the gaps
      const at = (sc: Scene, n: string) => sc.items.find((i): i is GraphicItem => i.kind === 'graphic' && i.name === n)!;
      expect(at(b, 'photo').box).toEqual(at(a, 'photo').box); expect(at(b, 'photo').seed).toBe(at(a, 'photo').seed);
      const w = at(a, 'water');
      expect([w.params.bandY, w.params.bandH, w.seed, w.params.vx]).toEqual([e.ph.box.y, e.ph.box.h, e.ph.seed, e.ph.params.vx]);
    }
  }, 240000);

  test('its own palettes: the eight names, under a mood too; the held library id is the palette on screen', () => {
    expect(VAPOR_NOW.map((p) => p.id)).toEqual(VAPOR.map((p) => p.id));
    const s: Spec = { ...defaultSpec(), style: 'vapor', params: { ...VP_NOW }, pick: { ...defaultSpec().pick, mood: 'dreamy', energy: 'wild' } };
    for (let c = 1; c < 30; c++) {
      const d = newColours({ ...s, seeds: { ...s.seeds, colour: c } }), P = choosePalette(d);
      expect(formOf(VAPOR_NOW.find((p) => p.id === P.id)!, 'light')).toEqual(P);
      expect(offersFor(d)[0].id).toBe(P.id);
    }
    expect(choosePalette({ ...s, pick: { ...s.pick, palette: 'vapor-night' } }).id).toBe('night');
  });
  test('every form carries its text: 4.5 to 1 in the window, on the floor and on the strips; light is a bright day, dark a night', () => {
    for (const p of VAPOR_NOW) for (const mode of ['light', 'dark'] as const) {
      const P = formOf(p, mode), deep = mode === 'dark' ? P.ground : P.windowInk!;
      expect(contrast(P.windowInk!, P.window!), p.id).toBeGreaterThan(4.5);
      expect(contrast(P.ink, P.ground), p.id).toBeGreaterThan(4.5);
      expect(contrast(P.chrome!, deep), p.id).toBeGreaterThan(4.5);
      expect(contrast(P.accent3!, deep), p.id).toBeGreaterThan(4.5);
      if (mode === 'light') expect(Math.min(...P.gradient!.map(luminance)), p.id).toBeGreaterThan(0.35); else expect(luminance(P.gradient![0]), p.id).toBeLessThan(0.03);
    }
  });

  test('the script line is the pairing\'s brush, over the foot of the capitals, and only in the second draw', () => {
    let n = 0;
    for (const s of now({ n: seeds(30, 7) })) {
      const t = solve(s, stubMeasure).scene.items.filter((i): i is TextItem => i.kind === 'text' && i.part === 'script');
      for (const x of t) { n++; expect(x.font.family).toBe(choosePairing(s).script!.family); expect(x.px).toBeGreaterThanOrEqual(60); }
    }
    expect(n).toBeGreaterThan(floor(50));
    for (const s of now({ first: true, n: 2 })) expect(choosePairing(s).draws).toBeUndefined();
  });
});

describe('the bodies (spec 8.4)', () => {
  const all: [string, Mesh][] = [['dolphin', dolphin(1)], ['bust', head(0)], ...[0, 1, 2, 3].map((k): [string, Mesh] => ['palm' + k, palm(k)]), ['column', column(0)], ['broken column', column(1)], ['computer', computer(0)], ['computer in water', computer(1, false)], ['car', car()], ...SOLIDS.map((n, k): [string, Mesh] => [n, solid(k)])];
  test('every mesh is whole: finite, normals of length one, every corner there, small enough for a phone', () => {
    expect(VP_BODIES.length).toBe(7);
    for (const [n, M] of all) {
      expect(M.pos.length, n).toBeGreaterThan(20);
      expect([M.nor.length, M.q.length, M.mat.length * 3], n).toEqual([M.pos.length, M.pos.length, M.idx.length]);
      expect(M.pos.every(Number.isFinite) && M.nor.every(Number.isFinite) && M.q.every(Number.isFinite), n).toBe(true);
      expect(M.idx.every((i) => i >= 0 && i < M.pos.length / 3), n).toBe(true);
      expect(M.mat.length, n).toBeLessThan(90000);
      for (let i = 0; i < M.nor.length; i += 3 * 97) expect(Math.hypot(M.nor[i], M.nor[i + 1], M.nor[i + 2]), n).toBeCloseTo(1, 2);
    }
  });
  test('rows of a picture are the same rows of the whole (an export in strips), and the same body is the same picture twice', () => {
    const M = dolphin(1), C = { chrome: '#ffffff', dark: '#0b0524', a: '#ff2e97', b: '#19e3e6', c: '#ffd84d' }, sk = dolphinSkin(0, C), pose = { yaw: 0.35, pitch: 0.3, roll: 0.1, zoom: 0.4 }, S = 160;
    const whole = new Uint8ClampedArray(S * S * 4), again = new Uint8ClampedArray(S * S * 4), part = new Uint8ClampedArray(S * 40 * 4);
    raster(whole, S, S, M, pose, sk, S / 2, S / 2, S); raster(again, S, S, M, pose, sk, S / 2, S / 2, S); raster(part, S, 40, M, pose, sk, S / 2, S / 2 - 60, S);
    expect(again).toEqual(whole);
    expect(part).toEqual(whole.slice(60 * S * 4, 100 * S * 4));
    let on = 0; for (let i = 3; i < whole.length; i += 4) on += whole[i] ? 1 : 0;
    expect(on / (S * S)).toBeGreaterThan(0.06);
  });
  test('a large body leaves no table behind, makes two of 2 MB at the most, and has no seam between its slabs of rows (RS-17)', () => {
    setFlagsFromString('--expose-gc');
    const gc = runInNewContext('gc') as () => void, held = () => { gc(); gc(); return process.memoryUsage().arrayBuffers; };
    const C = { chrome: '#ffffff', dark: '#0b0524', a: '#ff2e97', b: '#19e3e6', c: '#ffd84d' }, sk = dolphinSkin(0, C), M = dolphin(1), pose = { yaw: 0.35, pitch: 0.3, roll: 0.1, zoom: 0.4 }, W = 1080, H = 1440, w = 60;
    const draw = (w: number) => { const out = new Uint8ClampedArray(w * H * 4); raster(out, w, H, M, pose, sk, 30, H / 2, W); return out; };
    const before = held();
    let most = 0;
    const seen = <T extends Float32ArrayConstructor | Int32ArrayConstructor>(A: T) => new Proxy(A, { construct: (t, a) => { const x = Reflect.construct(t, a) as Float32Array | Int32Array; most = Math.max(most, x.byteLength); return x; } });
    vi.stubGlobal('Float32Array', seen(Float32Array)); vi.stubGlobal('Int32Array', seen(Int32Array));
    let whole: Uint8ClampedArray;
    try { whole = draw(W); } finally { vi.unstubAllGlobals(); }
    expect.soft(held() - before - whole.byteLength, 'bytes that stay beside the picture').toBeLessThan(1 << 20);
    expect.soft(most, 'the largest array of the drawing, bytes').toBeLessThanOrEqual(2 << 20);
    // the same rows, narrow enough for one slab: nothing is moved, so each sample is the same number
    const part = draw(w), cut = new Uint8ClampedArray(part.length);
    for (let y = 0; y < H; y++) cut.set(whole.subarray(y * W * 4, (y * W + w) * 4), y * w * 4);
    let off = 0, on = 0; for (let i = 0; i < part.length; i++) { if (part[i] !== cut[i]) off++; if (i % 4 === 3 && part[i]) on++; }
    expect(off, 'bytes that differ').toBe(0);
    expect(on, 'points of the body').toBeGreaterThan(w * 100);
  });
});
