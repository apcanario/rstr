/**
 * Punk / Zine (spec 8.17, row R37), on the stub measure: every Done-when line of R37 marked tested. The rules themselves are
 * `punkFailures` (src/engine/proof.ts), which the smoke part `punk` reads with the real fonts; the first test plants a fault for each
 * rule, so a rule that sees nothing is red here.
 */
import { beforeAll, describe, expect, test } from 'vitest';
import { formOf } from '../src/data/palettes';
import { PUNK } from '../src/data/palettes/punk';
import { LIBRARY, LIBRARY_EDITION, tagsOf } from '../src/data/palettes/library';
import { roleColours } from '../src/data/palettes/library/complete';
import { defaultPairing, faceKey, facesOf, isCoreFace, namedFaces, PAIRINGS } from '../src/data/pairings';
import { RECIPES, recipeOf } from '../src/data/moods';
import { NO_LOCKS, shuffle } from '../src/app/state';
import { advancedOf } from '../src/engine/advanced';
import { contrast, luminance } from '../src/engine/colour';
import { FORMAT_LIST } from '../src/engine/formats';
import { bounds, contains, overlaps, pad, rectQuad, type Rect } from '../src/engine/geom';
import { GRAPHICS } from '../src/engine/graphics';
import { shapeBounds, type Prim } from '../src/engine/graphics/construct';
import { cutoutsGeom } from '../src/engine/graphics/cutouts';
import { SPRAY_SHAPES, sprayGeom } from '../src/engine/graphics/spray';
import { check } from '../src/engine/invariants';
import { choosePairing, resolvePairing, solve } from '../src/engine/layout';
import { registerLogo } from '../src/engine/logo';
import { stubMeasure } from '../src/engine/measure';
import { moodLayout, paletteOffers } from '../src/engine/mood';
import { registerPhoto, testPhoto } from '../src/engine/photo';
import { PK_FLIPS, PK_GRAPHICS, PK_LAYOUTS, PK_LETTERS, letteringOf, pkInk, type PkRole, pkHex } from '../src/engine/parts/shared/punk';
import { SERIFED } from '../src/engine/parts/type/punk';
import { drawsNow, punkFailures, runEightLayers, runIndependence, runPunk, runVariety, seedSet, type Opts } from '../src/engine/proof';
import { rng } from '../src/engine/rng';
import type { GraphicItem, RectItem, Scene, TextItem } from '../src/engine/scene';
import { defaultSpec, type Spec } from '../src/engine/spec';
import { STYLES } from '../src/engine/styles';
import { FULL, seeds } from './tier';

const PHOTO = 'pk-photo', LOGO = 'pk-logo', TALL = 'pk-tall', SQUARE = 'pk-square', photo = { id: PHOTO, treatment: null, place: null }, logo = { id: LOGO, colour: null, place: null, size: 'm' as const };
beforeAll(() => {
  registerPhoto(testPhoto(PHOTO, 3000, 4000, 9));
  for (const [id, w, h] of [[LOGO, 340, 100], [TALL, 100, 300], [SQUARE, 200, 200]] as const) registerLogo({ id, kind: 'png', w, h, colours: ['#E4002B', '#1F3FBF'], all: ['#E4002B', '#1F3FBF'], map: true, held: true });
});
const sc = (s: Spec): Scene => solve(s, stubMeasure).scene;
const pk = (i: number, more: Partial<Spec> = {}, pick: Partial<Spec['pick']> = {}): Spec => { const d = defaultSpec(seedSet(i)); return { ...d, style: 'punk', format: FORMAT_LIST[i % 4], ...more, params: { ...drawsNow('punk'), ...more.params }, pick: { ...d.pick, ...pick } }; };
const titled = (s: Spec, v: string): Spec => ({ ...s, text: s.text.map((l) => (l.level === 'headline' ? { ...l, v } : l)) });
const rows = (S: Scene) => S.items.filter((i): i is TextItem => i.kind === 'text' && i.slot === 'title' && !i.extra), isCut = (t: TextItem) => /^r\d/.test(t.part);
const scraps = (S: Scene) => S.items.filter((i): i is RectItem => i.kind === 'rect' && i.part === 'scrap');
const clean = (o: Opts, falls = 0) => { const r = runPunk(stubMeasure, o); expect(r.failures.slice(0, 3).map((f) => [JSON.stringify([f.spec.seeds, f.spec.format, f.spec.pick]), ...f.failures.slice(0, 4)])).toEqual([]); expect(r.fallbacks).toBe(falls); expect(r.count).toBeGreaterThan(0); return r; };
const P0 = drawsNow('punk');

describe('R37: the rules of 8.17 are read, and read rightly', () => {
  test('a fault planted for each rule is named', () => {
    const find = (what: string, make: (S: Scene) => void, f: (S: Scene) => boolean = () => true) => {
      for (let i = 0; i < 400; i++) { const s = pk(i), S = structuredClone(sc(s)); if (!f(S)) continue; expect(punkFailures(s, S)).toEqual([]); make(S); expect(punkFailures(s, S).join('; '), what).toContain(what); return; }
      throw new Error(`no design for: ${what}`);
    };
    const ransom = (S: Scene) => rows(S).filter(isCut).length > 5, shift = (i: { quad: number[][] }, d: number) => { i.quad = i.quad.map(([x, y]) => [x + d, y]); };
    find('is turned', (S) => { S.transform = 'quarter'; });
    find('blackmail is turned', (S) => { S.transform = 'tilt'; }, (S) => S.frame === 'blackmail');
    find('is not in the list', (S) => { (S.items.find((g) => g.kind === 'graphic' && !g.pass) as GraphicItem).name = 'topo'; }, (S) => S.graphics.length > 0);
    find('does not take this lettering', (S) => { S.frame = 'page'; }, (S) => ransom(S) && S.frame !== 'blackmail');
    find('letters on', (S) => { S.items = S.items.filter((i) => i !== scraps(S)[0]); }, ransom);
    find('has no scrap that holds it', (S) => { shift(rows(S)[0], -400); }, ransom);
    find('lies on the ink of', (S) => { const q = scraps(S); q[1].xf!.x = q[0].xf!.x; }, ransom);
    find('px', (S) => { rows(S)[0].size *= 2; }, ransom);
    find('are both in', (S) => { rows(S)[1].font = rows(S)[0].font; }, (S) => ransom(S) && rows(S)[1].part.startsWith('r0w'));
    find('lie over one another', (S) => { const q = scraps(S)[1]; q.r = { ...q.r, x: q.r.x - q.r.w * 0.5, w: q.r.w * 1.5 }; }, (S) => ransom(S) && rows(S)[1].part.startsWith('r0w'));
    find('lies on no paper', (S) => { S.items = S.items.filter((i) => !(i.kind === 'rect' && i.part === 'strip')); });
    find('tape under', (S) => { const t = S.items.find((i): i is TextItem => i.kind === 'text' && i.slot === 'info')!, k = S.items.indexOf(t); S.items.splice(k, 0, { ...S.items.find((i): i is RectItem => i.kind === 'rect' && i.part === 'tape')!, quad: t.quad }); }, (S) => S.items.some((i) => i.kind === 'rect' && i.part === 'tape') && S.items.some((i) => i.kind === 'text' && i.slot === 'info'));
    find('leader under', (S) => { const t = S.items.find((i): i is TextItem => i.kind === 'text' && i.slot === 'info')!; S.items.filter((i): i is RectItem => i.kind === 'rect' && i.part === 'leader')[0].quad = t.quad; }, (S) => S.items.some((i) => i.kind === 'rect' && i.part === 'leader'));
  });
});

describe('R37: Punk passes 9.2 and its own rules (spec 8.17)', () => {
  test('every slot on and each alone, 1, 3 and 8 title words, every format and mode', () => { clean({ n: seeds(200, 16) }); clean({ n: seeds(300, 24), variants: 'cycle' }); });
  test('in each lettering, which is the one drawn where the layout takes it', () => { for (const v of ['ransom', 'scrawl'] as const) { clean({ n: seeds(100, 10), variants: 'cycle', params: { ...P0, 'type.lettering': v } }); for (let i = 0; i < seeds(200, 40); i++) { const S = sc(pk(i, { params: { 'type.lettering': v } })), can = PK_LETTERS[S.frame]; expect(rows(S).every(isCut), `${i} ${S.frame}`).toBe((can.includes(v) ? v : can[0]) === 'ransom'); } } });
  test('with a photo, in each treatment', () => { clean({ n: seeds(200, 18), variants: 'cycle', photo }); for (const treatment of STYLES.punk.parts.graphics.treatments.allow) clean({ n: seeds(20, 3), variants: 'cycle', photo: { ...photo, treatment } }); });
  test('tilted and level, small and large, at every share of lower case', () => {
    for (const t of ['none', 'tilt']) for (const z of ['normal', 'oversize']) clean({ n: seeds(60, 9), variants: 'cycle', params: { ...P0, 'layout.transform': t, 'layout.size': z } });
    for (const v of PK_FLIPS) clean({ n: seeds(30, 4), variants: 'cycle', params: { ...P0, 'type.flip': v } });
  });
  test('1 to 8 layers of every level; the share of flagged layers', () => { const r = clean({ n: seeds(200, 48), layers: true, variants: 'cycle' }); if (FULL) expect(r.flagged / r.layers).toBeLessThanOrEqual(FLAGGED); });
  test('eight layers of every level: each drawn or flagged, none under 22 px at 1080', () => {
    let layers = 0, flagged = 0;
    for (const format of FORMAT_LIST) { const r = runEightLayers(stubMeasure, { format, n: seeds(25, 3), style: 'punk' }); expect(r.failures.slice(0, 2)).toEqual([]); expect(r.neither).toBe(0); expect(r.minPx).toBeGreaterThanOrEqual(22 - 1e-6); layers += r.layers; flagged += r.flagged; }
    if (FULL) expect(flagged / layers).toBeLessThanOrEqual(EIGHT);
  });
  test('each layout and each graphic picked, with and without a photo, is drawn', () => {
    clean({ n: seeds(12, 2), picks: 'each', variants: 'cycle' }); clean({ n: seeds(6, 1), picks: 'each', variants: 'cycle', photo });
    for (let i = 0; i < seeds(40, 8); i++) { for (const l of PK_LAYOUTS) expect(sc(pk(i, {}, { layout: l })).frame).toBe(l); for (const g of PK_GRAPHICS) expect(sc(pk(i, {}, { motif: g, layout: 'flyer' })).graphics[0], g).toBe(g); }
  });
  test('marks light and full; a logo wide, square and tall, alone and beside a photo, in each layout: it is drawn, and the layout with it', () => {
    for (const marks of ['light', 'full'] as const) clean({ n: seeds(60, 10), variants: 'cycle', marks });
    for (const id of [LOGO, SQUARE, TALL]) for (const o of [{}, { photo }]) { clean({ n: seeds(40, 6), variants: 'cycle', logo: { ...logo, id }, ...o }); for (let i = 0; i < seeds(24, 4); i++) for (const layout of PK_LAYOUTS) for (const place of ['corner', 'footer'] as const) { const S = sc(pk(i, { logo: { ...logo, id, place, size: 'l' }, ...o }, { layout })); expect([S.logo?.drawn, S.frame, S.layout === 'fallback'], `${i} ${id} ${layout} ${S.format}`).toEqual([true, layout, false]); } }
  });
  test('the photo stands in every layout, not small; threshold the favourite', () => {
    const by: Record<string, number> = {};
    for (let i = 0; i < seeds(400, 160); i++) { const S = sc(pk(i, { photo })), g = S.items.find((x) => x.kind === 'graphic' && x.name === 'photo') as GraphicItem; expect(g, `${i} ${S.frame}`).toBeDefined(); by[String(g.params.treat)] = (by[String(g.params.treat)] ?? 0) + 1; expect((g.box.w * g.box.h) / (S.w * S.h), `${i} ${S.frame} ${S.format}`).toBeGreaterThan(0.045); }
    expect(Object.keys(by).sort()).toEqual([...STYLES.punk.parts.graphics.treatments.allow].sort()); expect(Math.max(...Object.values(by))).toBe(by.threshold);
  });
  test('more words than a page holds: legal, and it says what it cut', () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => ['plain', 'words', 'on', 'paper'][i % 4]).join(' ');
    for (let i = 0; i < seeds(60, 24); i++) for (const [a, b, t] of [[40, 50, 3], [90, 120, 3], [90, 120, 40]]) { const s = pk(i, i % 2 ? { photo, logo: { ...logo, id: SQUARE } } : {}); s.text = s.text.map((l) => (l.level === 'subhead' ? { ...l, v: many(a) } : l.level === 'caption' ? { ...l, v: many(b) } : l.level === 'headline' ? { ...l, v: many(t) } : l)); const S = sc(s); expect(check(S), `${i} ${a} ${b} ${t} ${S.frame}`).toEqual([]); expect(punkFailures(s, S)).toEqual([]); for (const l of s.text) if (l.on && !S.flagged?.includes(l.id)) expect(S.items.some((x) => x.kind === 'text' && x.lid === l.id), `${i} ${l.level}`).toBe(true); }
  });
});

describe('R37: the two letterings (spec 8.17)', () => {
  const WORDS = ['Signal', 'Night market', 'Extraordinary architecture', 'Donaudampfschifffahrtsgesellschaft', 'Books in all branches of knowledge', '東京の夜の長い散歩です', 'Tokyo 東京 2026', 'I', 'É à Ç', 'One\ntwo three\nfour', 'No. 4 — "Go!"', 'مرحبا بالعالم', '👩‍👩‍👧 family'];
  test('the words as typed, whole, whatever a person types; every mark on a scrap', () => {
    for (const v of WORDS) for (const lettering of ['ransom', 'scrawl']) for (let i = 0; i < seeds(48, 16); i++) {
      const s = titled(pk(i, { mode: i % 2 ? 'dark' : 'light', params: { 'type.lettering': lettering } }), v), S = sc(s), at = `${v.slice(0, 12)} ${lettering} ${i} ${S.frame} ${S.format}`; expect(punkFailures(s, S), at).toEqual([]); expect(check(S), at).toEqual([]); expect(S.flagged ?? [], at).toEqual([]);
      expect(rows(S).map((t) => t.runs[0].s).join('').replace(/\s/g, '').toLocaleUpperCase('en'), at).toBe(v.toLocaleUpperCase('en').replace(/\s/g, ''));
    }
  });
  test('10 to 40 in 100 letters stand in lower case where nothing is asked, none at 0', () => {
    let low = 0, all = 0;
    for (let i = 0; i < seeds(300, 90); i++) { for (const t of rows(sc(pk(i))).filter(isCut)) { const c = t.runs[0].s; if (c.toLocaleUpperCase('en') === c.toLocaleLowerCase('en')) continue; all++; if (c !== c.toLocaleUpperCase('en')) low++; } for (const t of rows(sc(pk(i, { params: { 'type.flip': 0 } }))).filter(isCut)) expect(t.runs[0].s).toBe(t.runs[0].s.toLocaleUpperCase('en')); }
    expect(all).toBeGreaterThan(300); expect(low / all).toBeGreaterThan(0.1); expect(low / all).toBeLessThan(0.4);
  });
  test('a capital I is cut from a face with serifs, or it is a bare bar', () => { let n = 0; for (const p of PAIRINGS.punk) for (let i = 0; i < seeds(24, 6); i++) for (const t of rows(sc(titled(pk(i, { params: { 'type.lettering': 'ransom', 'type.flip': 0 } }, { pairing: p.id }), 'Lisbon in light')))) if (isCut(t) && t.runs[0].s === 'I') { n++; expect(SERIFED, `${p.id} ${i}`).toContain(t.font.family); } expect(n).toBeGreaterThan(30); });
  test('no two neighbouring scraps in one colour, in every palette, light and dark, and none in the colour that it lies on but on the sheet', () => {
    let n = 0; for (const p of PUNK) for (const mode of ['light', 'dark'] as const) for (let i = 0; i < seeds(24, 8); i++) { const S = sc(titled(pk(i, { mode, params: { 'type.lettering': 'ransom' } }, { palette: p.id }), 'It is on now')), t = rows(S), q = scraps(S), f = S.items.find((x) => x.kind === 'rect' && x.part === 'form'); if (!t.every(isCut)) continue; t.forEach((x, k) => { if (k && x.part.split('w')[0] === t[k - 1].part.split('w')[0]) { n++; expect(q[k].fill, `${p.id} ${mode} ${i} ${x.part}`).not.toBe(q[k - 1].fill); } if (S.frame === 'sleeve') expect(q[k].fill, `${p.id} ${mode} ${i}`).not.toBe((f as RectItem).fill); }); } expect(n).toBeGreaterThan(300);
  });
  test('the space between two words is 0.35 of the size of the row at least', () => {
    let n = 0; for (let i = 0; i < seeds(300, 80); i++) { const S = sc(titled(pk(i, { params: { 'type.lettering': 'ransom' } }), 'It is on now')), t = rows(S), q = scraps(S); if (!t.every(isCut)) continue; t.forEach((x, k) => { if (!k || x.part.split('w')[0] !== t[k - 1].part.split('w')[0] || x.part.split('c')[0] === t[k - 1].part.split('c')[0]) return; n++; const a = q[k - 1], b = q[k], reach = (z: RectItem) => z.r.w / 2, gap = Math.hypot(b.xf!.x - a.xf!.x, b.xf!.y - a.xf!.y) - reach(a) - reach(b), row = t.filter((y) => y.part.split('w')[0] === x.part.split('w')[0]).map((y) => y.size); expect(gap / (Math.min(...row) / 0.8), `${i} ${x.part}`).toBeGreaterThan(0.28); }); } expect(n).toBeGreaterThan(60);
  });
  test('a title that is read from the right has its first word there, each word one cutting', () => { let n = 0; for (const v of ['שלום לך עולם', 'من هنا الى هناك']) for (let i = 0; i < seeds(48, 16); i++) { const S = sc(titled(pk(i, { params: { 'type.lettering': 'ransom' } }), v)), t = rows(S); if (!t.every(isCut)) continue; expect(t.length, `${i} ${S.frame}`).toBe(v.split(' ').length); const byWord = [...t].sort((a, b) => v.split(' ').indexOf(a.runs[0].s) - v.split(' ').indexOf(b.runs[0].s)); byWord.forEach((x, k) => { if (k && x.part.split('w')[0] === byWord[k - 1].part.split('w')[0]) { n++; expect(bounds(x.quad).x, `${i} ${S.frame} ${x.part}`).toBeLessThan(bounds(byWord[k - 1].quad).x); } }); } expect(n).toBeGreaterThan(10); });
  test('a joined word longer than the page is shortened, not lost', () => { for (let i = 0; i < seeds(64, 32); i++) { const s = titled(pk(i, { params: { 'type.lettering': 'ransom' } }), 'مرحبا'.repeat(9)), S = sc(s); expect(S.layout, `${i} ${S.frame}`).not.toBe('fallback'); expect(rows(S).length).toBeGreaterThan(0); expect(punkFailures(s, S)).toEqual([]); if (rows(S).map((t) => t.runs[0].s).join('').includes('…')) expect(S.flagged).toContain(s.text[0].id); } });
  test('no letter and no other word leaves the canvas, and the style has no waiver', () => { for (let i = 0; i < seeds(400, 80); i++) { const S = sc(pk(i, i % 3 ? {} : { photo })); for (const t of S.items) if (t.kind === 'text') { expect(contains(rectQuad({ x: 0, y: 0, w: S.w, h: S.h }), t.quad)).toBe(true); expect(t.waive).toBeUndefined(); } for (const g of S.items) if (g.kind === 'graphic' && !g.pass) for (const t of S.items.slice(0, S.items.indexOf(g))) expect(t.kind === 'text' && overlaps(t.quad, g.quad)).toBe(false); } });
  test('a scrawled title off its strips has nothing under it but one flat colour', () => { let n = 0; for (let i = 0; i < seeds(400, 120); i++) { const S = sc(pk(i, i % 3 ? {} : { photo })); if (rows(S).some(isCut)) continue; for (const t of rows(S)) { const up = S.items.slice(0, S.items.indexOf(t)); let last = -1; up.forEach((q, k) => { if (q.kind === 'rect' && !q.poly?.some((z) => z.length > 40) && contains(q.quad, t.quad)) last = k; if (q.kind === 'rect' && q.poly && (q.part === 'form' || q.part === 'strip') && contains(pad(bounds(q.quad), 1) && q.quad, t.quad)) last = k; }); n++; for (const q of up.slice(last + 1)) expect(overlaps(q.quad, t.quad), `${i} ${S.frame} ${q.kind === 'graphic' ? q.name : q.kind} under ${t.part}`).toBe(false); } } expect(n).toBeGreaterThan(40); });
  test('Title changes the title in each layout that offers it', () => { for (const layout of PK_LAYOUTS.filter((l) => l !== 'blackmail')) { let moved = 0; for (let i = 0; i < 24; i++) { const q = (z: string) => rows(sc(pk(i, { params: { 'layout.size': z } }, { layout }))).reduce((a, x) => a + x.size, 0); if (q('oversize') > q('normal')) moved++; } expect(moved, layout).toBeGreaterThan(8); } });
});

describe('R37: the faces (spec 6, 8.17)', () => {
  test('12 pairings, each legal here and each with six faces to cut from; the default draws a ransom title from the core fonts alone; the heavy voice', () => {
    expect(PAIRINGS.punk.length).toBe(12); for (const p of PAIRINGS.punk) { expect(new Set(p.cut!.map(faceKey)).size, p.id).toBe(6); expect(p.jp).toBe('heavy'); for (const f of p.cut!) expect(namedFaces(p)).toContain(faceKey(f)); }
    expect(facesOf({ ...defaultPairing('punk'), draws: ['cut'] }).every(isCoreFace)).toBe(true);
    const r = clean({ n: seeds(6, 2), pairings: true, variants: 'cycle' }); expect(r.pairings.sort()).toEqual(PAIRINGS.punk.map((p) => p.id).sort());
  });
  test('a design with no ransom title asks for none of the six; with one, for all, and draws the default until they are here', () => {
    const n = { ransom: 0, scrawl: 0 };
    for (let i = 0; i < 120; i++) { const s = pk(i), T = choosePairing(s), l = letteringOf(s), want = facesOf(T).map(faceKey), own = [faceKey(T.display), faceKey(T.text)]; n[l]++; if (l === 'scrawl') expect(want.every((k) => own.includes(k))).toBe(true); else for (const f of T.cut!) expect(want).toContain(faceKey(f)); if (T.id !== 'pk-core') expect(resolvePairing(s, (p) => facesOf(p).every(isCoreFace)).pairing).toBe('pk-core'); for (const t of rows(sc(s))) expect(isCut(t)).toBe(l === 'ransom'); }
    expect(n.ransom).toBeGreaterThan(30); expect(n.scrawl).toBeGreaterThan(15);
  });
});

describe('R37: the streams apart (spec 9.3)', () => {
  test('the colour seed moves no box; the type seed no graphic, no form, no photo and no logo', () => {
    for (const o of [{}, { photo }, { logo }]) { const r = runIndependence(stubMeasure, { styles: ['punk'], n: seeds(40, 10), variants: 'cycle', ...o }); expect(r.failures.slice(0, 3).map((f) => [f.facet, f.spec.seeds])).toEqual([]); expect(r.typeMoved).toBeGreaterThan(0); }
    const still = (S: Scene) => JSON.stringify(S.items.filter((i) => (i.kind === 'graphic' && i.layer !== 'mark') || (i.kind === 'rect' && !i.plate && i.part !== 'leader')).map((i) => i.quad.map((q) => q.map(Math.round))));
    for (let i = 0; i < seeds(200, 40); i++) { const s = pk(i, i % 2 ? { photo } : {}), a = still(sc(s)); for (const f of ['type', 'colour'] as const) expect(still(sc({ ...s, seeds: { ...s.seeds, [f]: s.seeds[f] + 9 } })), `${f} ${i}`).toBe(a); }
  });
});

describe('R37: variety (spec 8.0)', () => {
  test('60 shuffles repeat no design; 300 show each layout, graphic, palette and pairing, no layout over 25%', () => {
    for (const f of FORMAT_LIST) { const v = runVariety(stubMeasure, 'punk', f, seeds(300, 60)); expect(v.repeats60, f).toBe(0); if (FULL) { expect(v.missing, f).toEqual({ layouts: [], graphics: [], palettes: [], pairings: [] }); expect(v.top.share, f).toBeLessThanOrEqual(0.25); } }
    let tilt = 0, n = 0; for (let i = 0; i < seeds(600, 240); i++) { const S = sc(pk(i)); expect(S.transform).not.toBe('quarter'); if (S.frame === 'page' || S.frame === 'blackmail') { expect(S.transform).toBe('none'); continue; } n++; if (S.transform === 'tilt') tilt++; } expect(tilt / n).toBeGreaterThan(0.08); expect(tilt / n).toBeLessThan(0.26);
  });
});

describe('R37: cutouts and spray (spec 8.17, 8.0)', () => {
  const ends = (name: string) => { const P = GRAPHICS[name].params, d = Object.fromEntries(Object.entries(P).map(([k, r]) => [k, r.def])); return [d, ...Object.entries(P).flatMap(([k, r]) => [{ ...d, [k]: r.min }, { ...d, [k]: r.max }]), Object.fromEntries(Object.entries(P).map(([k, r]) => [k, r.min])), Object.fromEntries(Object.entries(P).map(([k, r]) => [k, r.max]))] as Record<string, number>[]; };
  const boxes: Rect[] = [{ x: 40, y: 60, w: 300, h: 420 }, { x: 0, y: 0, w: 120, h: 900 }, { x: 5, y: 5, w: 700, h: 110 }], inside = (R: Rect, p: Prim): boolean => (p.t === 'clip' ? contains(rectQuad(R), rectQuad(shapeBounds(p.shape)), 0.01) : p.t !== 'line' && contains(rectQuad(R), rectQuad(shapeBounds(p)), 0.01));
  test('cut-outs: as many pieces as asked, each inside the box at the ends of every parameter', () => { expect(Object.keys(GRAPHICS.cutouts.params).length).toBeGreaterThanOrEqual(3); for (const R of boxes) for (const p of ends('cutouts')) for (let i = 0; i < 6; i++) { const g = cutoutsGeom(R, p, rng(i)); expect(g.boxes.length).toBe(p.pieces); expect(g.prims.every((q) => inside(R, q)), JSON.stringify([R, p, i])).toBe(true); } });
  test('spray: each shape inside the box with its specks and drips at the ends of every parameter', () => { expect(Object.keys(GRAPHICS.spray.params).length).toBeGreaterThanOrEqual(3); for (const R of boxes) for (const p0 of ends('spray')) for (let shape = 0; shape < 5; shape++) { const p: Record<string, number> = { ...p0, shape }, g = sprayGeom(R, p, rng(shape)); expect(g.shape).toBe(SPRAY_SHAPES[shape]); expect(g.specks).toBeGreaterThan(20); expect(g.drips).toBeLessThanOrEqual(p.drips); expect(g.prims.every((q) => inside(R, q)), JSON.stringify([R, p])).toBe(true); } });
});

describe('R37: palettes, moods and controls', () => {
  test('8 palettes, two of them a loud sheet: what is written on each paper is read, small and large; tags as computed, on the Movement shelf', () => {
    expect(PUNK.length).toBeGreaterThanOrEqual(8);
    for (const p of PUNK) for (const mode of ['light', 'dark'] as const) { const P = formOf(p, mode); for (const on of ['ground', 'ink', 'paper', 'toner', 'accent'] as PkRole[]) for (const px of [22, 80]) expect(contrast(pkInk(P, on, px), pkHex(P, on)), `${p.id} ${mode} ${on} ${px}`).toBeGreaterThanOrEqual(px < 60 ? 4.5 : 3); if (mode === 'light') expect(contrast(P.paper!, P.ground), `${p.id}: a scrap is seen on the sheet`).toBeGreaterThanOrEqual(1.2); else expect(luminance(P.ground)).toBeLessThan(0.02); }
    for (const p of PUNK) { const l = LIBRARY.find((x) => x.id === p.id)!; expect(l.shelf).toBe('movement'); expect(l.tags).toEqual(tagsOf(roleColours(p.light), p.light)); }
  });
  test('in both forms of every palette every word is read', () => { for (const p of PUNK) for (const mode of ['light', 'dark'] as const) for (let i = 0; i < seeds(24, 8); i++) { const s = pk(i, { mode }, { palette: p.id }), S = sc(s); expect(check(S)).toEqual([]); expect(S.layout).not.toBe('fallback'); } });
  test('any palette of the library: the text is repaired from its own colours', () => { for (const [i, p] of LIBRARY.filter((x) => x.style !== 'punk').filter((_, k) => FULL || k % 20 === 0).entries()) for (const mode of ['light', 'dark'] as const) { const S = sc(pk(i, { mode }, { palette: p.id })); expect(S.palette).toBe(p.id); expect(S.layout, `${p.id} ${mode}`).not.toBe('fallback'); expect(check(S)).toEqual([]); } });
  test('a light palette of the library, which has no paper: the paper is lighter than the sheet, and what is read on the sheet is read on it, with no box of the repair', () => {
    let n = 0; for (const [i, p] of LIBRARY.filter((x) => !x.light.paper).filter((_, k) => FULL || k % 6 === 0).entries()) { const P = formOf(p, 'light'); if (luminance(P.ground) < luminance(P.ink) || contrast(P.ink, P.ground) < 4.5) continue; n++; expect(luminance(pkHex(P, 'paper')), p.id).toBeGreaterThanOrEqual(luminance(P.ground) - 1e-9); const S = sc(pk(i, { mode: 'light' }, { palette: p.id })), low = S.items.filter((x): x is TextItem => x.kind === 'text' && (x.slot === 'info' || x.slot === 'caption')); for (const r of S.items) if (r.kind === 'rect' && r.repair) for (const t of low) expect(overlaps(r.quad, t.quad), `${p.id} ${t.part}`).toBe(false); } expect(n).toBeGreaterThan(30);
  });
  test('a design from before draws none of its palettes: they are the fifth edition of the library', () => { expect(LIBRARY_EDITION).toBe(5); let mine = 0; for (let i = 0; i < 1500; i++) { for (const e of [1, 2, 3, 4]) expect(paletteOffers(i, 'wild', 1, 'swiss', e)[0].style).not.toBe('punk'); for (const e of ['soft', 'bold', 'wild'] as const) if (paletteOffers(i, e, 1, 'swiss')[0].style === 'punk') mine++; } expect(mine).toBeGreaterThan(0); });
  test('Raw gives Punk 30 in 100, within 6 points over 600 shuffles, the older lines times 0.7; no other mood draws it', () => {
    expect(recipeOf('raw').lines.map((l) => [l.style, l.dialect, l.w])).toEqual([['pomo', 'photocopy', 42], ['brutal', 'raw', 17.5], ['brutal', 'heavy', 10.5], ['punk', null, 30]]); for (const r of RECIPES) expect(r.lines.some((l) => l.style === 'punk'), r.id).toBe(r.id === 'raw');
    let s = moodLayout(pk(3, {}, { mood: 'raw', energy: 'bold' })), n = 0, k = 1000; for (let i = 0; i < 600; i++) { s = shuffle(s, NO_LOCKS, () => ++k * 7919); if (s.style === 'punk') n++; } expect(Math.abs(n / 6 - 30)).toBeLessThanOrEqual(6);
  });
  test('Title, Case, Turn and the size write their keys where the design has them', () => {
    const ids = (s: Spec) => Object.values(advancedOf(s, sc(s)).tabs).flat().map((c) => c.id), on = (layout: string, l: string) => ids(pk(4, { format: '3:4', params: { 'type.lettering': l } }, { layout }));
    expect(on('flyer', 'ransom')).toEqual(expect.arrayContaining(['pick.layout', 'layout.transform', 'layout.size', 'type.lettering', 'type.flip'])); expect(on('flyer', 'scrawl')).not.toContain('type.flip'); expect(on('banner', 'ransom')).not.toContain('type.lettering');
    expect(on('blackmail', 'ransom').filter((x) => x === 'layout.size' || x === 'layout.transform')).toEqual([]); expect(ids(pk(4, { photo }))).not.toContain('photo.role');
  });
});
/** Measured on the stub, 28 Dec 2026 (full counts): the share of flagged layers in mixed lists, and of eight layers of one level. */
const FLAGGED = 0.05, EIGHT = 0.18;
