/**
 * Art Deco (spec 8.16, row R36), on the stub measure: every Done-when line of R36 marked tested. The rules themselves are
 * `axisFailures` (src/engine/proof.ts), which the smoke part `artdeco` reads with the real fonts; the first test plants a fault for
 * each rule, so a rule that sees nothing is red here. The centred family alone is in tests/centred.test.ts.
 */
import { beforeAll, describe, expect, test } from 'vitest';
import { formOf } from '../src/data/palettes';
import { ARTDECO } from '../src/data/palettes/artdeco';
import { LIBRARY, LIBRARY_EDITION, tagsOf } from '../src/data/palettes/library';
import { roleColours } from '../src/data/palettes/library/complete';
import { defaultPairing, facesOf, isCoreFace, PAIRINGS } from '../src/data/pairings';
import { RECIPES, recipeOf } from '../src/data/moods';
import { NO_LOCKS, shuffle } from '../src/app/state';
import { advancedOf } from '../src/engine/advanced';
import { read } from '../src/engine/controls';
import { contrast } from '../src/engine/colour';
import { FAMILIES } from '../src/engine/elements';
import { FORMAT_LIST } from '../src/engine/formats';
import { bounds, contains, overlaps, rectQuad, type Rect } from '../src/engine/geom';
import { GRAPHICS } from '../src/engine/graphics';
import { shapeBounds, type Prim } from '../src/engine/graphics/construct';
import { scallopGeom } from '../src/engine/graphics/scallop';
import { zigguratGeom } from '../src/engine/graphics/ziggurat';
import { zigzagGeom } from '../src/engine/graphics/zigzag';
import { check } from '../src/engine/invariants';
import { solve } from '../src/engine/layout';
import { registerLogo } from '../src/engine/logo';
import { stubMeasure } from '../src/engine/measure';
import { moodLayout, paletteOffers } from '../src/engine/mood';
import { registerPhoto, testPhoto } from '../src/engine/photo';
import { AD_FRAMES, AD_GRAPHICS, AD_LAYOUTS, AD_TRACKS } from '../src/engine/parts/shared/artdeco';
import { axisFailures, drawsNow, runAxis, runEightLayers, runIndependence, runVariety, seedSet, varietyKey, type Opts } from '../src/engine/proof';
import type { GraphicItem, RectItem, Scene, TextItem } from '../src/engine/scene';
import { defaultSpec, type Spec } from '../src/engine/spec';
import { STYLES } from '../src/engine/styles';
import { FULL, seeds } from './tier';

const PHOTO = 'ad-photo', LOGO = 'ad-logo', TALL = 'ad-tall', SQUARE = 'ad-square', photo = { id: PHOTO, treatment: null, place: null }, logo = { id: LOGO, colour: null, place: null, size: 'm' as const };
beforeAll(() => {
  registerPhoto(testPhoto(PHOTO, 3000, 4000, 9));
  for (const [id, w, h] of [[LOGO, 340, 100], [TALL, 100, 300], [SQUARE, 200, 200]] as const) registerLogo({ id, kind: 'png', w, h, colours: ['#E4002B', '#1F3FBF'], all: ['#E4002B', '#1F3FBF'], map: true, held: true });
});
const sc = (s: Spec): Scene => solve(s, stubMeasure).scene;
const ad = (i: number, more: Partial<Spec> = {}, pick: Partial<Spec['pick']> = {}): Spec => { const d = defaultSpec(seedSet(i)); return { ...d, style: 'artdeco', format: FORMAT_LIST[i % 4], ...more, params: { ...drawsNow('artdeco'), ...more.params }, pick: { ...d.pick, ...pick } }; };
const titled = (s: Spec, v: string): Spec => ({ ...s, text: s.text.map((l) => (l.level === 'headline' ? { ...l, v } : l)) });
const rows = (S: Scene) => S.items.filter((i): i is TextItem => i.kind === 'text' && i.slot === 'title' && !i.extra);
const why = (s: Spec, S: Scene) => axisFailures(s, S, stubMeasure);
const clean = (o: Opts) => { const r = runAxis(stubMeasure, o); expect(r.failures.slice(0, 3).map((f) => [JSON.stringify([f.spec.seeds, f.spec.format, f.spec.pick]), ...f.failures])).toEqual([]); expect(r.fallbacks).toBe(0); expect(r.count).toBeGreaterThan(0); return r; };

describe('R36: the rules of 8.16 are read, and read rightly', () => {
  test('a fault planted for each rule is named', () => {
    const find = (what: string, make: (S: Scene) => void, f: (S: Scene) => boolean = () => true, params: Spec['params'] = {}) => {
      for (let i = 0; i < 400; i++) { const s = ad(i, { params }), S = structuredClone(sc(s)); if (!f(S)) continue; expect(why(s, S)).toEqual([]); make(S); expect(why(s, S).join('; '), what).toContain(what); return; }
      throw new Error(`no design for: ${what}`);
    };
    const shift = (i: { quad: number[][] }, d: number) => { i.quad = i.quad.map(([x, y]) => [x + d, y]); }, G = (S: Scene, pair = false) => S.items.find((i): i is GraphicItem => i.kind === 'graphic' && !!i.flip === pair && (pair || !!i.mirror))!;
    find('the page is turned', (S) => { S.transform = 'tilt'; });
    find('is turned', (S) => { const t = rows(S)[0]; t.quad = t.quad.map(([x, y], i) => [x, y + 5 * i]); });
    find('frame', (S) => { S.slant = 'x'; });
    find('of title.line0 is 3.0 px off the axis', (S) => { rows(S)[0].runs[0].x += 3; });
    find('of info.', (S) => { S.items.forEach((i) => { if (i.kind === 'text' && i.slot === 'info') i.runs[0].x += 4; }); });
    find('no diamond', (S) => { S.items = S.items.filter((i) => !(i.kind === 'rect' && i.part === 'gemrow')); });
    find('not in capitals', (S) => { rows(S)[0].runs[0].s = 'Signal'; });
    find('is not in the list', (S) => { G(S).name = 'topo'; }, (S) => S.frame === 'medallion');
    find('is not mirrored on the axis', (S) => { delete G(S).mirror; }, (S) => S.frame === 'medallion');
    find('is not mirrored on the axis', (S) => { shift(G(S), 4); }, (S) => S.frame === 'sunrise');
    find('nor one of a pair', (S) => { delete G(S, true).flip; }, (S) => S.frame === 'pylons');
    find('frame is off the axis', (S) => { shift(S.items.find((i): i is RectItem => i.kind === 'rect' && i.part === 'frame' && bounds(i.quad).w < 20)!, 3); }, (S) => S.slant === 'line');
    find('tracked', (S) => { rows(S)[0].tracking = 0; });
    find('more than one size', (S) => { rows(S)[0].size += 1; rows(S)[0].tracking = rows(S)[0].size * 0.1; }, (S) => rows(S).length > 1);
    find('of the widest line', (S) => { const t = rows(S), k = t.map((x) => bounds(x.quad).w), n = k.indexOf(Math.max(...k)); t.forEach((x, i) => { if (i !== n) { x.tracking = 0.1 * x.size; const b = bounds(x.quad); x.quad = rectQuad({ ...b, x: b.x + b.w * 0.2, w: b.w * 0.6 }); } }); }, (S) => rows(S).length > 1, { 'type.shape': 'measure' });
  });
});

describe('R36: Art Deco passes 9.2 and its own rules (spec 8.16)', () => {
  test('every slot on and each alone, 1, 3 and 8 title words, every format and mode', () => { clean({ n: seeds(200) }); clean({ n: seeds(300, 24), variants: 'cycle' }); });
  test('with a photo, in each treatment', () => { clean({ n: seeds(200, 18), variants: 'cycle', photo }); for (const treatment of ['duotone', 'mono', 'posterise', 'colour']) clean({ n: seeds(20, 3), variants: 'cycle', photo: { ...photo, treatment } }); });
  test('at every value of layout.frame, type.track and type.shape, which is what is drawn', () => {
    for (const v of AD_FRAMES) expect(Object.keys(clean({ n: seeds(100, 7), variants: 'cycle', params: { ...drawsNow('artdeco'), 'layout.frame': v } }).frames)).toEqual([v]);
    for (const v of AD_TRACKS) { clean({ n: seeds(60, 5), variants: 'cycle', params: { ...drawsNow('artdeco'), 'type.track': v, 'type.shape': 'centred' } }); for (let i = 0; i < 12; i++) for (const t of rows(sc(titled(ad(i, { params: { 'type.track': v, 'type.shape': 'centred' } }), 'Night market')))) expect(t.tracking / t.size).toBeCloseTo(v, 6); }
    clean({ n: seeds(100, 12), variants: 'cycle', params: { ...drawsNow('artdeco'), 'type.shape': 'measure' } });
  });
  test('1 to 8 layers of every level; the share of flagged layers', () => {
    const r = clean({ n: seeds(200, 48), layers: true, variants: 'cycle' });
    if (FULL) expect(r.flagged / r.layers).toBeLessThanOrEqual(FLAGGED);
  });
  test('eight layers of every level: each drawn or flagged, none under 22 px at 1080', () => {
    let layers = 0, flagged = 0;
    for (const format of FORMAT_LIST) { const r = runEightLayers(stubMeasure, { format, n: seeds(25, 3), style: 'artdeco' }); expect(r.failures.slice(0, 2)).toEqual([]); expect(r.neither).toBe(0); expect(r.minPx).toBeGreaterThanOrEqual(22 - 1e-6); layers += r.layers; flagged += r.flagged; }
    if (FULL) expect(flagged / layers).toBeLessThanOrEqual(EIGHT);
  });
  test('each layout and each graphic picked, with and without a photo, is drawn', () => {
    clean({ n: seeds(12, 2), picks: 'each', variants: 'cycle' }); clean({ n: seeds(6, 1), picks: 'each', variants: 'cycle', photo });
    for (let i = 0; i < seeds(40, 8); i++) { for (const l of AD_LAYOUTS) expect(sc(ad(i, {}, { layout: l })).frame).toBe(l); for (const g of AD_GRAPHICS) expect(sc(ad(i, {}, { motif: g, layout: 'arch' })).graphics[0], g).toBe(g); }
  });
  test('marks light and full: four brackets, a label at the foot, a bar on the axis; a logo at the head or the foot of the axis, each size, wide and tall', () => {
    for (const marks of ['light', 'full'] as const) clean({ n: seeds(60, 7), variants: 'cycle', marks });
    clean({ n: seeds(60, 7), variants: 'cycle', logo }); clean({ n: seeds(30, 7), variants: 'cycle', logo, photo });
    let bars = 0; for (let i = 0; i < 40; i++) { const S = sc(ad(i, { marks: 'full' })), m = S.items.filter((g): g is GraphicItem => g.kind === 'graphic' && g.layer === 'mark'); expect(m.filter((g) => g.params.mark === 'brackets').length).toBe(8); if (m.some((g) => g.params.kind === 'bar' && g.box.w > 300)) bars++; } expect(bars).toBeGreaterThan(8);
    for (let i = 0; i < seeds(200, 40); i++) for (const id of [LOGO, TALL]) for (const place of ['corner', 'footer'] as const) {
      const S = sc(ad(i, { logo: { ...logo, id, place, size: 'l' } })), g = S.items.find((x) => x.kind === 'graphic' && x.name === 'logo') as GraphicItem; expect(S.logo?.drawn, `a large logo has room, ${i}`).toBe(true);
      const b = bounds(g.quad); for (const t of rows(S)) expect(place === 'corner' ? b.y < bounds(t.quad).y : b.y > bounds(t.quad).y, `${i} ${place}`).toBe(true);
    }
  });
  test('a photo and a logo together, wide, square and tall, small and large, in each layout: the layout is drawn, with both (review R36 E1)', () => {
    for (const id of [LOGO, SQUARE, TALL]) { clean({ n: seeds(60, 9), variants: 'cycle', logo: { ...logo, id }, photo }); clean({ n: seeds(6, 1), picks: 'each', variants: 'cycle', logo: { ...logo, id, size: 'l' }, photo }); clean({ n: seeds(6, 1), picks: 'each', variants: 'cycle', logo: { ...logo, id, size: 'l' } }); }
    // each format with each layout; the photo is at the least 0.17 of the page wide beside a logo, and 0.22 without one
    for (let i = 0; i < seeds(100, 14); i++) for (const id of [null, LOGO, SQUARE, TALL]) for (const layout of AD_LAYOUTS) for (const format of FORMAT_LIST) { const S = sc(ad(i, { format, photo, ...(id ? { logo: { ...logo, id } } : {}) }, { layout })), g = S.items.find((q): q is GraphicItem => q.kind === 'graphic' && q.name === 'photo'), at = `${i} ${id} ${layout} ${format}`; expect([S.layout === 'fallback', S.frame, S.logo?.drawn ?? null, !!g], at).toEqual([false, layout, id ? true : null, true]); expect(g!.box.w / S.w, at).toBeGreaterThanOrEqual(id ? 0.17 : 0.22); }
  });
  test('more words than a page holds: the last resort is legal too, and says what it cut', () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => ['plain', 'words', 'on', 'paper'][i % 4]).join(' ');
    for (let i = 0; i < seeds(60, 24); i++) for (const [a, b, t] of [[40, 50, 3], [90, 120, 3], [90, 120, 30]]) { const s = ad(i, i % 2 ? { photo, logo: { ...logo, id: SQUARE } } : {}); s.text = s.text.map((l) => (l.level === 'subhead' ? { ...l, v: many(a) } : l.level === 'caption' ? { ...l, v: many(b) } : l.level === 'headline' ? { ...l, v: many(t) } : t > 9 && l.level === 'data' ? { ...l, v: [1, 2, 3].map(() => ({ k: many(12), v: many(14) })) } : l)); const S = sc(s); expect([...check(S), ...why(s, S)], `${i} ${a}`).toEqual([]); }
  });
  test('a title on a band stands as far from its ends as from its head and foot, or further (review R36 S4)', () => { let n = 0; for (let i = 0; i < seeds(300, 80); i++) { const S = sc(ad(i)); for (const b of S.items) if (b.kind === 'rect' && b.plate && b.part === 'form') for (const t of rows(S)) { n++; expect(bounds(t.quad).x - bounds(b.quad).x, `${i} ${S.frame}`).toBeGreaterThanOrEqual(35); } } expect(n).toBeGreaterThan(10); });
  test('nothing is turned, whatever the energy or the transform asked for', () => {
    for (const energy of ['soft', 'bold', 'wild'] as const) for (const t of [undefined, 'tilt', 'quarter']) for (let i = 0; i < seeds(60, 8); i++) { const s = ad(i, { params: t ? { 'layout.transform': t } : {} }, { mood: 'geometric', energy }), S = sc(s); expect(S.transform).toBe('none'); expect(why(s, S)).toEqual([]); }
  });
});

describe('R36: how it sets its words (spec 8.16)', () => {
  const LONG = ['Signal', 'Night market', 'Extraordinary architecture', 'Donaudampfschifffahrtsgesellschaft', 'Books in all branches of knowledge', 'Thirty words of a title that nobody would set on a poster but that somebody will type one day into this field of the app because the app lets them and does not stop', '東京の夜の長い散歩です', 'Tokyo 東京 2026', 'I', 'É à Ç', 'One\ntwo three\nfour'];
  test('the words as typed, in capitals, whole, whatever a person types', () => {
    for (const [k, v] of LONG.entries()) for (let i = 0; i < seeds(48, 16); i++) {
      const s = titled(ad(i, { mode: i % 2 ? 'dark' : 'light' }), v), S = sc(s); expect(why(s, S), `${v.slice(0, 14)} ${i}`).toEqual([]);
      if (S.flagged?.length) { expect(k, 'only the thirty words or the long word may be cut').toBeOneOf([3, 5]); continue; }
      expect(rows(S).map((t) => t.runs[0].s).join('').replace(/\s/g, ''), `${v.slice(0, 14)} ${i}`).toBe(v.toLocaleUpperCase('en').replace(/\s/g, ''));
      if (k === 10) expect(rows(S).map((t) => t.runs[0].s)).toEqual(expect.arrayContaining(['ONE', 'FOUR']));
    }
  });
  test('typed line breaks in the caption and the subtitle, and long pairs, are set whole', () => {
    for (const [level, v] of [['caption', 'Doors at nine\nBring a friend\nNo dogs'], ['subhead', 'one\ntwo\nthree'], ['data', [{ k: 'The place where it all happens', v: 'Galeria Municipal do Porto, Jardins do Palácio de Cristal' }, { k: '', v: 'Free' }]]] as const) for (let i = 0; i < seeds(96, 32); i++) { const s = ad(i); s.text = s.text.map((l) => (l.level === level ? { ...l, v: v as never } : l)); const S = sc(s); expect(S.flagged ?? [], `${level} ${i} ${S.frame}`).toEqual([]); expect(why(s, S)).toEqual([]); }
  });
  test('no word stands on a graphic: under each lies the page, a band or the plate', () => {
    for (let i = 0; i < seeds(400, 60); i++) { const S = sc(ad(i, i % 3 ? {} : { photo })); for (const t of S.items) if (t.kind === 'text') for (const g of S.items) if (g.kind === 'graphic' && overlaps(g.quad, t.quad, 1)) { const over = S.items.slice(S.items.indexOf(g)).some((r) => r.kind === 'rect' && r.plate && contains(r.quad, t.quad)); expect(over, `${i} ${S.frame} ${g.name} under ${t.part}`).toBe(true); } }
  });
  test('Title changes the title in each layout', () => {
    for (const layout of AD_LAYOUTS) { let moved = 0; for (let i = 0; i < 24; i++) { const q = (z: string) => Math.max(...rows(sc(ad(i, { params: { 'layout.size': z } }, { layout }))).map((x) => x.size)); if (q('oversize') > q('normal')) moved++; } expect(moved, layout).toBeGreaterThan(8); }
  });
  test('in both forms of every palette every word meets the contrast rule', () => { for (const p of ARTDECO) for (const mode of ['light', 'dark'] as const) for (let i = 0; i < seeds(24, 8); i++) { const s = ad(i, { mode }, { palette: p.id }), S = sc(s); expect(why(s, S)).toEqual([]); expect(S.layout).not.toBe('fallback'); } });
});

describe('R36: the streams apart (spec 9.3)', () => {
  test('the colour seed moves no box; the type seed no graphic, no frame, no photo and no logo', () => {
    for (const o of [{}, { photo }, { logo }]) { const r = runIndependence(stubMeasure, { styles: ['artdeco'], n: seeds(40, 10), variants: 'cycle', ...o }); expect(r.failures.slice(0, 3).map((f) => [f.facet, f.spec.seeds])).toEqual([]); expect(r.typeMoved).toBeGreaterThan(0); }
    const still = (S: Scene) => JSON.stringify([S.slant, S.items.filter((i) => (i.kind === 'graphic' && i.layer !== 'mark') || (i.kind === 'rect' && !i.plate && i.part !== 'gem' && i.part !== 'gemrow')).map((i) => i.quad.map((q) => q.map(Math.round)))]);
    for (let i = 0; i < seeds(200, 40); i++) { const s = ad(i, i % 2 ? { photo } : {}), a = still(sc(s)); for (const f of ['type', 'colour'] as const) expect(still(sc({ ...s, seeds: { ...s.seeds, [f]: s.seeds[f] + 9 } })), `${f} ${i}`).toBe(a); }
  });
});

describe('R36: variety (spec 8.0, with the frame in the place of the transform)', () => {
  test('60 shuffles repeat no design; 300 show each layout, graphic, palette and pairing, no layout over 25%', () => {
    for (const f of FORMAT_LIST) { const v = runVariety(stubMeasure, 'artdeco', f, seeds(300, 60)); expect(v.repeats60, f).toBe(0); if (FULL) { expect(v.missing, f).toEqual({ layouts: [], graphics: [], palettes: [], pairings: [] }); expect(v.top.share, f).toBeLessThanOrEqual(0.25); } }
    const one = { frame: 'arch', transform: 'none', graphics: ['rays'], palette: 'x' }; expect(varietyKey({ ...one, slant: 'line' })).not.toBe(varietyKey({ ...one, slant: 'double' }));
    const seen = new Set<string>(); for (let i = 0; i < 80; i++) seen.add(sc(ad(i)).slant!); expect([...seen].sort()).toEqual([...AD_FRAMES].sort());
  });
});

describe('R36: scallop, ziggurat and zigzag (spec 8.16, 8.0)', () => {
  const ends = (name: string) => { const P = GRAPHICS[name].params, d = Object.fromEntries(Object.entries(P).map(([k, r]) => [k, r.def])); return [d, ...Object.entries(P).flatMap(([k, r]) => [{ ...d, [k]: r.min }, { ...d, [k]: r.max }]), Object.fromEntries(Object.entries(P).map(([k, r]) => [k, r.min])), Object.fromEntries(Object.entries(P).map(([k, r]) => [k, r.max]))] as Record<string, number>[]; };
  const boxes: Rect[] = [{ x: 40, y: 60, w: 300, h: 420 }, { x: 0, y: 0, w: 120, h: 900 }, { x: 5, y: 5, w: 700, h: 110 }], inside = (R: Rect, p: Prim): boolean => (p.t === 'clip' ? contains(rectQuad(R), rectQuad(shapeBounds(p.shape)), 0.01) : p.t !== 'line' && contains(rectQuad(R), rectQuad(shapeBounds(p)), 0.01));
  test('three parameters or more each, in the families that 8.16 gives', () => { for (const [n, f] of [['scallop', 'circles'], ['ziggurat', 'shapes'], ['zigzag', 'lines']]) { expect(Object.keys(GRAPHICS[n].params).length).toBeGreaterThanOrEqual(3); expect(FAMILIES.find((x) => x.id === f)!.members).toContain(n); } });
  test('scallop: cut by its box at every end; as many scales across as asked, a row half a step across from the last', () => { for (const R of boxes) for (const p of ends('scallop')) { const g = scallopGeom(R, p); expect(g.prims.every((q) => inside(R, q))).toBe(true); expect((2 * g.r * p.across) / R.w).toBeCloseTo(1, 9); const c = g.prims[0]; if (c.t === 'clip') { const xs = c.items.flatMap((q) => (q.t === 'disc' && q.c === 'bg' ? [[q.x, q.y]] : [])), y = [...new Set(xs.map((q) => q[1]))], at = (k: number) => Math.min(...xs.filter((q) => q[1] === y[k]).map((q) => q[0])); expect(Math.abs(at(0) - at(1))).toBeCloseTo(g.r, 6); } } });
  test('ziggurat: inside its box at every end and of its full height; each step narrower than the last, even about the middle', () => {
    for (const R of boxes) for (const p0 of ends('ziggurat')) for (const hang of [0, 1]) for (const render of [0, 1, 2]) {
      const p: Record<string, number> = { ...p0, hang, render }, g = zigguratGeom(R, p), at = JSON.stringify([R.w, p]); expect(g.prims.every((q) => inside(R, q)), at).toBe(true); expect(g.steps.length).toBe(p.steps); expect(g.steps[0].w).toBeCloseTo(R.w, 6); expect(g.steps[g.steps.length - 1].w / R.w).toBeCloseTo(p.top, 6); expect(g.steps.reduce((n, q) => n + q.h, 0)).toBeCloseTo(R.h, 6);
      g.steps.forEach((q, i) => { expect(q.x + q.w / 2).toBeCloseTo(R.x + R.w / 2, 6); if (i) expect(q.w, at).toBeLessThan(g.steps[i - 1].w); });
    }
  });
  test('zigzag: inside its box at every end, the same from both sides', () => { for (const R of boxes) for (const p of ends('zigzag')) { const g = zigzagGeom(R, p); expect(g.prims.every((q) => inside(R, q)), JSON.stringify([R, p])).toBe(true); expect(g.prims.length).toBe(p.rows); for (const q of g.prims) if (q.t === 'poly') for (let i = 0; i < q.pts.length / 4; i++) { const n = q.pts.length / 2 - 2; expect(q.pts[2 * i] + q.pts[n - 2 * i]).toBeCloseTo(2 * R.x + R.w, 6); expect(q.pts[2 * i + 1]).toBeCloseTo(q.pts[n - 2 * i + 1], 6); } } });
});

describe('R36: palettes and pairings (spec 5, 6, 8.16)', () => {
  test('8 palettes: ink on ground 4.5:1, large text on the accent 3:1 in one of the two; tags as computed, on the Movement shelf', () => {
    expect(ARTDECO.length).toBeGreaterThanOrEqual(8);
    for (const p of ARTDECO) for (const mode of ['light', 'dark'] as const) { const P = formOf(p, mode); expect(contrast(P.ink, P.ground), `${p.id} ${mode}`).toBeGreaterThanOrEqual(4.5); expect(Math.max(contrast(P.ink, P.accent), contrast(P.ground, P.accent)), `${p.id} ${mode}`).toBeGreaterThanOrEqual(3); }
    for (const p of ARTDECO) { const l = LIBRARY.find((x) => x.id === p.id)!; expect(l.shelf).toBe('movement'); expect(l.tags).toEqual(tagsOf(roleColours(p.light), p.light)); }
  });
  test('the gold on a light ground is for shapes: no word in it', () => { let n = 0; for (let i = 0; i < seeds(200, 60); i++) { const S = sc(ad(i, { mode: 'light' }, { palette: 'artdeco-gilt' })); for (const t of S.items) if (t.kind === 'text') { n++; expect(t.fill).not.toBe('#B8892B'); } } expect(n).toBeGreaterThan(100); });
  test('11 pairings, each legal here; the default draws from the core fonts alone; the mincho voice', () => {
    expect(PAIRINGS.artdeco.length).toBe(11); expect(facesOf(defaultPairing('artdeco')).every(isCoreFace)).toBe(true); expect(PAIRINGS.artdeco.every((p) => p.jp === 'mincho')).toBe(true);
    const r = clean({ n: seeds(6, 1), pairings: true, variants: 'cycle' }); expect(r.pairings.sort()).toEqual(PAIRINGS.artdeco.map((p) => p.id).sort());
  });
  test('any palette of the library: the text is repaired from its own colours', () => { for (const [i, p] of LIBRARY.filter((x) => x.style !== 'artdeco').filter((_, k) => FULL || k % 20 === 0).entries()) for (const mode of ['light', 'dark'] as const) { const S = sc(ad(i, { mode }, { palette: p.id })); expect(S.palette).toBe(p.id); expect(S.layout, `${p.id} ${mode}`).not.toBe('fallback'); } });
  test('a design from before draws none of its palettes: they are the fourth edition of the library', () => { expect(LIBRARY_EDITION).toBeGreaterThanOrEqual(4); let mine = 0; for (let i = 0; i < 1500; i++) { for (const e of [1, 2, 3]) expect(paletteOffers(i, 'soft', 1, 'swiss', e)[0].style).not.toBe('artdeco'); for (const e of ['soft', 'bold', 'wild'] as const) if (paletteOffers(i, e, 1, 'swiss')[0].style === 'artdeco') mine++; } expect(mine).toBeGreaterThan(0); });
});

describe('R36: moods, the photo and the controls', () => {
  test('Geometric gives Art Deco 10 in 100, within 6 points over 600 shuffles; no other mood draws it', () => {
    const ls = recipeOf('geometric').lines; expect(ls.reduce((a, l) => a + l.w, 0)).toBeCloseTo(100); for (const r of RECIPES) expect(r.lines.some((l) => l.style === 'artdeco'), r.id).toBe(r.id === 'geometric');
    let s = moodLayout(ad(3, {}, { mood: 'geometric', energy: 'bold' })), n = 0, k = 1000; for (let i = 0; i < 600; i++) { s = shuffle(s, NO_LOCKS, () => ++k * 7919); if (s.style === 'artdeco') n++; } expect(Math.abs(n / 6 - 10)).toBeLessThanOrEqual(6);
  });
  test('Frame, Tracking, Lines and Title write their keys and show what is drawn; no turn, no margin, no columns', () => {
    const s = ad(4), S = sc(s), cs = Object.values(advancedOf(s, S).tabs).flat(), ids = cs.map((c) => c.id); expect(ids).toEqual(expect.arrayContaining(['pick.layout', 'layout.frame', 'layout.size', 'type.track', 'type.shape'])); expect(ids.filter((i) => /transform|margin|columns/.test(i))).toEqual([]);
    const f = cs.find((c) => c.id === 'layout.frame')!; expect(f.kind === 'choice' && f.options.map((o) => o.v)).toEqual([null, ...AD_FRAMES]); expect(read(s, f.where)).toBeNull(); expect(f.kind === 'choice' && f.drawn).toBe(S.slant);
    const p = ad(4, { photo }); expect(Object.values(advancedOf(p, sc(p)).tabs).flat().map((c) => c.id)).not.toContain('photo.role');
  });
  test('the photo: in its panel on the axis in every layout, not small; duotone the favourite', () => {
    const by: Record<string, number> = {}, cuts = new Set<string>();
    for (let i = 0; i < 160; i++) { const S = sc(ad(i, { photo })), g = S.items.find((x) => x.kind === 'graphic' && x.name === 'photo') as GraphicItem; expect(g, `${i} ${S.frame}`).toBeDefined(); by[String(g.params.treat)] = (by[String(g.params.treat)] ?? 0) + 1; cuts.add(String(g.cut)); expect((g.box.w * g.box.h) / (S.w * S.h), `${i} ${S.frame}`).toBeGreaterThan(0.05); }
    expect(Object.keys(by).sort()).toEqual([...STYLES.artdeco.parts.graphics.treatments.allow].sort()); expect(Math.max(...Object.values(by))).toBe(by.duotone); for (const c of ['arch', 'disc', 'octagon', 'rect']) expect([...cuts]).toContain(c);
  });
});
/** Measured on the stub, 27 Dec 2026 (full counts): the share of flagged layers in mixed lists, and of eight layers of one level. */
const FLAGGED = 0.05, EIGHT = 0.18;
