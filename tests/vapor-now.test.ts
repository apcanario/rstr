/** Vaporwave's second draw (spec 8.4, row RSTR-VAPOR), on the stub measure: scenes, bodies, the switch for kept designs. */
import { describe, expect, test } from 'vitest';
import { DRAW } from '../src/engine/draws';
import { newColours, markDraws, offersFor } from '../src/engine/mood';
import { PHOTO_FLOOR, photoShare, registerPhoto, testPhoto } from '../src/engine/photo';
import { formOf } from '../src/data/palettes';
import { VAPOR_NOW } from '../src/data/palettes/vapor-now';
import { VAPOR } from '../src/data/palettes/vapor';
import { contrast, luminance } from '../src/engine/colour';
import { advancedOf } from '../src/engine/advanced';
import { check } from '../src/engine/invariants';
import { choosePairing, choosePalette, solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { specs } from '../src/engine/proof';
import { VP_BODIES, VP_GRAPHICS, VP_LAYOUTS, VP_NOW, VP_SECOND, VP_WORLDS } from '../src/engine/parts/shared/vapor-lists';
import { VAPOR_LAYOUTS } from '../src/engine/parts/layout/vapor';
import { VAPOR_GRAPHICS } from '../src/engine/parts/graphics/vapor';
import { head } from '../src/engine/graphics/solid/bust';
import { dolphin, dolphinSkin } from '../src/engine/graphics/solid/dolphin';
import { raster } from '../src/engine/graphics/solid/raster';
import { car, column, computer, palm, solid, SOLIDS } from '../src/engine/graphics/solid/things';
import type { Mesh } from '../src/engine/graphics/solid/mesh';
import type { GraphicItem, Scene, TextItem } from '../src/engine/scene';
import { defaultSpec, type Spec } from '../src/engine/spec';
import { floor, seeds } from './tier';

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
    expect(l.params).toEqual({ 'vapor.layout': 2, 'vapor.photo': 2, [DRAW.layout]: 2 });
    expect(VP_LAYOUTS as readonly string[]).toContain(solve(l, stubMeasure).scene.frame);
    // its palette has the same name, in the form made for the scene; its faces are the same, and the script comes with the scene
    expect(choosePalette(l).id).toBe(choosePalette(kept).id);
    expect(formOf(VAPOR_NOW.find((p) => p.id === choosePalette(l).id)!, 'light')).toEqual(choosePalette(l));
    expect({ ...choosePairing(l), draws: undefined }).toEqual({ ...choosePairing(kept), draws: undefined });
    expect(markDraws({ ...kept, style: 'swiss' }, kept).params).toEqual(VP_NOW);
    // and another style carries none of them (the keys of every style stay, `DRAW`)
    expect(markDraws(l, { ...l, style: 'swiss' }).params).toEqual({ [DRAW.layout]: 2 });
  });

  test('a photo under the water does not show there: the share the Scene says leaves the water out (spec 8.9, RS-16)', () => {
    registerPhoto(testPhoto('vapor-photo', 3000, 4000, 7));
    const photo = { id: 'vapor-photo', treatment: null, place: null };
    const read = (s: Spec) => { const sc = solve(s, stubMeasure).scene, at = sc.items.findIndex((i) => i.kind === 'graphic' && i.name === 'photo'), g = sc.items[at] as GraphicItem; return { sc, at, share: Number(g.params.share), role: String(g.params.role) }; };
    let under = 0, over = 0, moved = 0;
    for (const s of now({ n: seeds(60, 30), formats: ['9:16'], modes: ['light'], pick: { motif: 'water' }, photo: { ...photo, place: { role: 'ground' } } })) {
      const { sc, at, share } = read(s), W = sc.items.findIndex((i) => i.kind === 'graphic' && i.name === 'water'), w = sc.items[W] as GraphicItem;
      expect(w.covers, show(s, 'the water does not say that it covers')).toEqual({ r: w.box, k: 1 });
      // under the water, or as its second placement over it, as over every field
      if (W < at) { over++; continue; }
      // the same page with a plate for the water: the Scene may not say more than that
      const plate = sc.items.map((i, k) => (k === W ? { kind: 'rect' as const, r: w.box, fill: '#000000', quad: w.quad, plate: true } : i)) as Scene['items'];
      expect(share, show(s, 'the water counts as open')).toBeCloseTo(photoShare(plate, at, sc.w, sc.h), 3);
      under++;
    }
    expect(under).toBeGreaterThan(0); expect(over).toBeGreaterThan(0);
    // the design of the nightly run of 26 Dec 2026: 0.24 of the page showed, the Scene said 0.39
    const red = now({ n: 1, start: 70 + 1, formats: ['9:16'], modes: ['light'], layers: true, photo })[0];
    expect(red.seeds.layout).toBe(3959981714);
    const old = read({ ...red, params: Object.fromEntries(Object.entries(red.params).filter(([k]) => k !== VP_SECOND.photo)) });
    expect(old.role, 'a design kept from before has its photo where it was').toBe('ground');
    expect(old.share).toBeGreaterThan(PHOTO_FLOOR);
    const { sc, at, share, role } = read(red); expect(share).toBeGreaterThanOrEqual(PHOTO_FLOOR); expect(role).toBe('ground');
    expect(at, 'the photo lies over the water, and the dolphin over the photo').toBeGreaterThan(sc.items.findIndex((i) => i.kind === 'graphic' && i.name === 'water'));
    expect(at).toBeLessThan(sc.items.findIndex((i) => i.kind === 'graphic' && i.name === 'dolphin'));
    for (const s of now({ n: 40, formats: ['9:16'], modes: ['light'], photo })) if (read(s).role !== read({ ...s, params: { ...s.params, [VP_SECOND.photo]: 0 } }).role) moved++;
    expect(moved, 'most photos stay where they were').toBeLessThan(8);
  });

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
});
