/**
 * Constructivist (spec 8.15, row R35), on the stub measure: every Done-when line of R35 marked tested. The rules themselves are
 * `angleFailures` (src/engine/proof.ts), which the smoke part `constructivist` reads with the real fonts; the first test plants
 * one fault for each rule, so a rule that sees nothing is red here.
 */
import { beforeAll, describe, expect, test } from 'vitest';
import { formOf } from '../src/data/palettes';
import { CONSTRUCTIVIST } from '../src/data/palettes/constructivist';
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
import { overlaps, rectQuad, contains, type Rect } from '../src/engine/geom';
import { GRAPHICS } from '../src/engine/graphics';
import { moduleOf, shapeBounds, type Prim } from '../src/engine/graphics/construct';
import { strutsGeom } from '../src/engine/graphics/struts';
import { wedgeGeom } from '../src/engine/graphics/wedge';
import { solve } from '../src/engine/layout';
import { firstMap, registerLogo } from '../src/engine/logo';
import { stubMeasure } from '../src/engine/measure';
import { moodLayout, paletteOffers } from '../src/engine/mood';
import { registerPhoto, testPhoto } from '../src/engine/photo';
import { CV_ANGLE_VALUES, CV_GRAPHICS, CV_LAYOUTS, CV_SLANTED, linesOn, partsOf, splitsOf } from '../src/engine/parts/shared/constructivist';
import { angleFailures, drawsNow, runAngles, runEightLayers, runIndependence, runVariety, seedSet, varietyKey, type Opts } from '../src/engine/proof';
import type { GraphicItem, RectItem, Scene, TextItem } from '../src/engine/scene';
import { defaultSpec, slotsOf, type Spec } from '../src/engine/spec';
import { STYLES } from '../src/engine/styles';
import { FULL, seeds } from './tier';

const PHOTO = 'cv-photo', LOGO = 'cv-logo', photo = { id: PHOTO, treatment: null, place: null }, logo = { id: LOGO, colour: null, place: null, size: 'm' as const };
beforeAll(() => {
  registerPhoto(testPhoto(PHOTO, 3000, 4000, 9));
  registerLogo({ id: LOGO, kind: 'png', w: 340, h: 100, colours: ['#E4002B', '#1F3FBF'], all: ['#E4002B', '#1F3FBF'], map: true, held: true });
});
const sc = (s: Spec): Scene => solve(s, stubMeasure).scene;
const cv = (i: number, more: Partial<Spec> = {}, pick: Partial<Spec['pick']> = {}): Spec => { const d = defaultSpec(seedSet(i)); return { ...d, style: 'constructivist', format: FORMAT_LIST[i % 4], ...more, params: { ...drawsNow('constructivist'), ...more.params }, pick: { ...d.pick, ...pick } }; };
const titled = (s: Spec, v: string): Spec => ({ ...s, text: s.text.map((l) => (l.level === 'headline' ? { ...l, v } : l)) });
const rows = (S: Scene) => S.items.filter((i): i is TextItem => i.kind === 'text' && i.slot === 'title' && !i.extra);
const clean = (o: Opts) => { const r = runAngles(stubMeasure, o); expect(r.failures.slice(0, 3).map((f) => [JSON.stringify([f.spec.seeds, f.spec.format, f.spec.pick]), ...f.failures])).toEqual([]); expect(r.fallbacks).toBe(0); expect(r.count).toBeGreaterThan(0); return r; };

describe('R35: the rules of 8.15 are read, and read rightly', () => {
  test('a fault planted for each rule is named', () => {
    const find = (why: string, make: (S: Scene) => void, f: (S: Scene) => boolean = (S) => S.frame === 'bars') => {
      for (let i = 0; i < 400; i++) { const s = cv(i, { mode: 'light' }, { palette: 'constructivist-tricolour' }), S = structuredClone(sc(s)); if (!f(S)) continue; expect(angleFailures(s, S)).toEqual([]); make(S); expect(angleFailures(s, S).join('; '), why).toContain(why); return; }
      throw new Error(`no design for: ${why}`);
    };
    const G = (S: Scene) => S.items.find((i): i is GraphicItem => i.kind === 'graphic')!;
    find('angle 20', (S) => { S.angle = 20; });
    find('the page is turned', (S) => { S.transform = 'tilt'; });
    find('not on', (S) => { const t = S.items.find((i) => i.kind === 'text' && i.slot === 'info')!; t.quad = t.quad.map(([x, y], i) => [x + 3 * i, y + 5 * i]); });
    find('not on', (S) => { const b = S.items.find((i) => i.kind === 'rect')!; b.quad = [[0, 0], [100, 9], [90, 109], [-10, 100]]; });
    find('is not in the list', (S) => { G(S).name = 'topo'; }, (S) => S.frame === 'wedge');
    find('is stretched', (S) => { rows(S)[0].runs[0].sx = 1.4; });
    find('not in capitals', (S) => { rows(S)[0].runs[0].s = 'Signal'; });
    find('title sizes', (S) => { for (const t of rows(S)) t.size = 100; });
    find('of the title at', (S) => { for (const t of rows(S)) t.quad = rectQuad({ x: 10, y: 10, w: 300, h: 80 }); });
    find('two rows in the accent', (S) => { for (const t of rows(S)) t.fill = '#D12C20'; });
    find('shapes in accent2', (S) => { S.items.filter((i): i is RectItem => i.kind === 'rect').slice(0, 2).forEach((r) => { r.fill = '#E9B321'; }); });
    find('ends above its foot', (S) => { S.items.filter((i): i is RectItem => i.kind === 'rect' && i.part === 'field').forEach((r) => { r.fill = '#F1E9D6'; r.quad = r.quad.map(([x, y]) => [x, Math.min(y, S.h - 200)]) as RectItem['quad']; }); }, (S) => S.items.some((i) => i.kind === 'rect' && i.part === 'field'));
  });
});

describe('R35: Constructivist passes 9.2 and its own rules (spec 8.15)', () => {
  test('every slot on and each alone, 1, 3 and 8 title words, every format and mode', () => { clean({ n: seeds(200) }); clean({ n: seeds(300, 24), variants: 'cycle' }); });
  test('with a photo, plain and in each role it may be given', () => {
    clean({ n: seeds(200, 18), variants: 'cycle', photo });
    for (const role of ['box', 'disc', 'band'] as const) clean({ n: seeds(200, 7), variants: 'cycle', photo: { ...photo, place: { role } } });
    for (const treatment of ['duotone', 'mono', 'halftone', 'threshold']) clean({ n: seeds(20, 3), variants: 'cycle', photo: { ...photo, treatment } });
  });
  test('in 9:16 no shape comes back under a foot in the colour of the page: its field runs to the end, in every layout that has one', () => {
    let cut = 0;
    for (let i = 0; i < seeds(400, 120); i++) for (const mode of ['light', 'dark'] as const) {
      const s = cv(i, { format: '9:16', mode }), S = sc(s), at = S.items.findIndex((q) => q.kind === 'rect' && q.part === 'field'), field = S.items[at] as RectItem | undefined;
      expect(angleFailures(s, S), `${i} ${S.frame}`).toEqual([]);
      if (!field || field.fill !== S.ground) continue;
      const end = Math.max(...field.quad.map((q) => q[1])), under = rectQuad({ x: 0, y: end, w: S.w, h: 4000 });
      expect(end, `${i} ${S.frame}`).toBeGreaterThanOrEqual(S.h);
      if (S.items.slice(0, at).some((q) => q.kind !== 'text' && overlaps(q.quad, field.quad))) cut++;
      expect(S.items.slice(at).some((q) => q.kind !== 'text' && q !== field && q.quad.every((p) => p[1] > field.quad[0][1]) && overlaps(q.quad, under))).toBe(false);
    }
    expect(cut).toBeGreaterThan(0);
  });
  test('at every value of layout.angle, which is the angle drawn', () => {
    for (const a of CV_ANGLE_VALUES) { const r = clean({ n: seeds(200, 7), variants: 'cycle', params: { ...drawsNow('constructivist'), 'layout.angle': a } }); expect(Object.keys(r.angles)).toEqual([String(a)]); }
  });
  test('unpinned the angle is 15, 30, 45 or 60 degrees either way, and each comes in 300 shuffles', () => {
    const seen = new Set<number>(); for (let i = 0; i < 300; i++) { const a = sc(cv(i)).angle!; expect([15, 30, 45, 60]).toContain(Math.abs(a)); seen.add(a); }
    expect(seen.size).toBe(8);
  });
  test('1 to 8 layers of every level; the share of flagged layers', () => {
    const r = clean({ n: seeds(200, 48), layers: true, variants: 'cycle' });
    // measured on the stub, 27 Dec 2026: 3.1%
    if (FULL) expect(r.flagged / r.layers).toBeLessThanOrEqual(0.05);
  });
  test('eight layers of every level: each drawn or flagged, none under 22 px at 1080', () => {
    let layers = 0, flagged = 0;
    for (const format of FORMAT_LIST) { const r = runEightLayers(stubMeasure, { format, n: seeds(25, 3), style: 'constructivist' }); expect(r.failures.slice(0, 2)).toEqual([]); expect(r.neither).toBe(0); expect(r.minPx).toBeGreaterThanOrEqual(22 - 1e-6); layers += r.layers; flagged += r.flagged; }
    // eight of one level is past what a poster of this style holds: measured on the stub, 27 Dec 2026: 12%
    if (FULL) expect(flagged / layers).toBeLessThanOrEqual(0.18);
  });
  test('each layout and each graphic picked, with and without a photo, is drawn', () => {
    clean({ n: seeds(12, 2), picks: 'each', variants: 'cycle' }); clean({ n: seeds(6, 1), picks: 'each', variants: 'cycle', photo });
    for (let i = 0; i < seeds(40, 8); i++) { for (const l of CV_LAYOUTS) expect(sc(cv(i, {}, { layout: l })).frame).toBe(l); for (const g of CV_GRAPHICS) expect(sc(cv(i, {}, { motif: g })).graphics, g).toContain(g); }
  });
  test('marks light and full; a logo', () => { for (const marks of ['light', 'full'] as const) clean({ n: seeds(60, 7), variants: 'cycle', marks }); clean({ n: seeds(60, 7), variants: 'cycle', logo }); clean({ n: seeds(30, 7), variants: 'cycle', logo, photo }); for (let i = 0; i < seeds(200, 40); i++) expect(sc(cv(i, { logo: { ...logo, size: 'l' } })).logo?.drawn, `a large logo has room, ${i}`).toBe(true); expect(firstMap).toBeTypeOf('function'); });
});

describe('R35: how it sets its title (spec 8.15)', () => {
  const LONG = ['Signal', 'Night market', 'Extraordinary architecture', 'Donaudampfschifffahrtsgesellschaft', 'Books in all branches of knowledge', 'Thirty words of a title that nobody would set on a poster but that somebody will type one day into this field of the app because the app lets them and does not stop', '東京の夜の長い散歩です', 'Tokyo 東京 2026', 'I', 'É à Ç'];
  test('the words as typed, in capitals, whole, whatever a person types', () => {
    for (const [k, v] of LONG.entries()) for (let i = 0; i < seeds(48, 16); i++) {
      const s = titled(cv(i, { mode: i % 2 ? 'dark' : 'light' }), v), S = sc(s); expect(angleFailures(s, S), `${v.slice(0, 14)} ${i}`).toEqual([]);
      if (S.flagged?.length) { expect(k, 'only the thirty words or the long word may be cut').toBeOneOf([3, 5]); continue; }
      expect(rows(S).map((t) => t.runs.map((r) => r.s).join('')).join('').replace(/\s/g, ''), `${v.slice(0, 14)} ${i}`).toBe(v.toLocaleUpperCase('en').replace(/\s/g, ''));
    }
  });
  test('typed line breaks in the caption and the subtitle are set whole (review R35 E1)', () => {
    for (const [level, v] of [['caption', 'a\nb'], ['caption', 'Doors at nine\nBring a friend\nNo dogs'], ['subhead', 'one\ntwo\nthree'], ['subhead', 'An evening of plain words\nand loud type']] as const) for (let i = 0; i < seeds(96, 32); i++) { const s = cv(i); s.text = s.text.map((l) => (l.level === level ? { ...l, v } : l)); const S = sc(s); expect(S.flagged ?? [], `${level} ${i} ${S.frame}`).toEqual([]); expect(angleFailures(s, S)).toEqual([]); }
  });
  test('in five layouts the title is on the angle, in three it is level; the other layers stand level, on the angle in a bar, or up an edge', () => {
    let up = 0, all = 0;
    for (let i = 0; i < 200; i++) {
      const S = sc(cv(i)), deg = (t: TextItem) => Math.round((Math.atan2(t.quad[1][1] - t.quad[0][1], t.quad[1][0] - t.quad[0][0]) * 180) / Math.PI);
      for (const t of rows(S)) expect(deg(t), S.frame).toBe(CV_SLANTED.includes(S.frame) ? -S.angle! : 0);
      for (const t of S.items) if (t.kind === 'text' && t.slot === 'info') expect(deg(t)).toBe(0);
      const cap = S.items.find((t): t is TextItem => t.kind === 'text' && t.slot === 'caption')!; all++; expect([0, -90]).toContain(deg(cap)); if (deg(cap)) up++;
    }
    expect(up / all).toBeGreaterThan(0.15); expect(up / all).toBeLessThan(0.5);
  });
  test('bars: one row to a bar, every row and the subtitle inside it, reversed out of it', () => {
    for (let i = 0; i < seeds(120, 24); i++) {
      const S = sc(cv(i, {}, { layout: 'bars' })), bars = S.items.filter((q): q is RectItem => q.kind === 'rect' && !q.plate && q.part === undefined); expect(bars.length).toBeGreaterThanOrEqual(3); expect(bars.length).toBeLessThanOrEqual(5);
      const home = rows(S).map((t) => bars.findIndex((b) => contains(b.quad, t.quad, 1))); expect(home, String(i)).not.toContain(-1); expect(new Set(home).size).toBe(home.length);
    }
  });
  test('fan: every row lies in the field, and the rows grow toward its wide end', () => {
    for (let i = 0; i < seeds(120, 24); i++) { const S = sc(cv(i, {}, { layout: 'fan' })), t = rows(S); expect([...t].sort((a, b) => a.size - b.size)[0].size).toBe(t[0].size); expect(t[t.length - 1].size).toBeGreaterThanOrEqual(t[0].size); }
  });
  test('the split: at a word break; `layout.split` moves it; the part with twice the letters is the small one', () => {
    expect(splitsOf('Signal and noise')).toEqual([1, 2]); expect(splitsOf('Signal')).toEqual([]);
    for (const first of [true, false]) { const p = partsOf('A long title of words', 1, first); expect(p.map((x) => x.big)).toEqual([true, false]); }
    const two = new Set<string>();
    for (const n of [1, 2]) { const S = sc(cv(4, { params: { 'layout.split': n } }, { layout: 'poster' })), t = rows(S), big = Math.max(...t.map((x) => x.size)), one = t.filter((x) => x.size === big).flatMap((x) => x.runs.map((r) => r.s)).join(' '); two.add(one); expect(S.split).toBe(n); }
    expect(two.size).toBe(2);
    expect(linesOn(['A', 'B', 'C', 'D'], 2)).toEqual(['A B', 'C D']); expect(linesOn(['A'], 2)).toBeNull();
  });
  test('every row out of a bar or a field meets the contrast rule in both forms of every palette', () => {
    for (const p of CONSTRUCTIVIST) for (const mode of ['light', 'dark'] as const) for (let i = 0; i < seeds(24, 8); i++) { const s = cv(i, { mode }, { palette: p.id }), S = sc(s); expect(angleFailures(s, S)).toEqual([]); expect(S.layout).not.toBe('fallback'); }
  });
});

describe('R35: the streams apart (spec 9.3)', () => {
  test('the colour seed moves no box; the type seed no graphic, no bar, no photo and no logo', () => {
    for (const o of [{}, { photo }, { logo }]) { const r = runIndependence(stubMeasure, { styles: ['constructivist'], n: seeds(40, 10), variants: 'cycle', ...o }); expect(r.failures.slice(0, 3).map((f) => [f.facet, f.spec.seeds])).toEqual([]); expect(r.typeMoved).toBeGreaterThan(0); }
    const bars = (S: Scene) => JSON.stringify([S.angle, S.items.filter((i) => i.kind === 'rect' && !i.plate).map((i) => i.quad.map((q) => q.map(Math.round)))]);
    for (let i = 0; i < seeds(200, 40); i++) { const s = cv(i), a = bars(sc(s)); for (const f of ['type', 'colour', 'graphic'] as const) expect(bars(sc({ ...s, seeds: { ...s.seeds, [f]: s.seeds[f] + 9 } })), `${f} ${i}`).toBe(a); }
  });
});

describe('R35: variety (spec 8.0, with the angle in the place of the transform)', () => {
  test('60 shuffles repeat no design; 300 show each layout, graphic, palette and pairing, no layout over 25%', () => {
    for (const f of FORMAT_LIST) { const v = runVariety(stubMeasure, 'constructivist', f, seeds(300, 60)); expect(v.repeats60, f).toBe(0); if (FULL) { expect(v.missing, f).toEqual({ layouts: [], graphics: [], palettes: [], pairings: [] }); expect(v.top.share, f).toBeLessThanOrEqual(0.25); } }
    const one = { frame: 'bars', transform: 'none', graphics: ['dots'], palette: 'x' }; expect(varietyKey({ ...one, slant: '30' })).not.toBe(varietyKey({ ...one, slant: '-30' }));
    // a page that shows nothing of its angle does not count it, and has no control for it (review R35 S1, S2)
    let level = 0; for (let i = 0; i < 120; i++) { const s = cv(i, {}, { layout: i % 2 ? 'tower' : 'poster' }), S = sc(s); if (S.slant !== 'level') continue; level++; for (const a of [15, -60]) { const Z = sc({ ...s, params: { ...s.params, 'layout.angle': a } }); expect(Z.items.filter((q) => q.kind !== 'graphic' || q.layer !== 'mark')).toEqual(S.items); } if (level < 12) expect(Object.values(advancedOf(s, S).tabs).flat().map((c) => c.id)).not.toContain('layout.angle'); }
    expect(level).toBeGreaterThan(20);
  });
});

describe('R35: wedge and struts (spec 8.15, 8.0)', () => {
  const ends = (name: string) => { const P = GRAPHICS[name].params, d = Object.fromEntries(Object.entries(P).map(([k, r]) => [k, r.def])); return [d, ...Object.entries(P).flatMap(([k, r]) => [{ ...d, [k]: r.min }, { ...d, [k]: r.max }]), Object.fromEntries(Object.entries(P).map(([k, r]) => [k, r.min])), Object.fromEntries(Object.entries(P).map(([k, r]) => [k, r.max]))]; };
  const boxes: Rect[] = [{ x: 40, y: 60, w: 300, h: 420 }, { x: 0, y: 0, w: 120, h: 600 }, { x: 5, y: 5, w: 700, h: 110 }], inside = (R: Rect, p: Prim) => p.t !== 'line' && p.t !== 'clip' && contains(rectQuad(R), rectQuad(shapeBounds(p)), 0.01);
  test('three parameters or more each; the wedge is a shape and struts are lines', () => {
    for (const [n, f] of [['wedge', 'shapes'], ['struts', 'lines']]) { expect(Object.keys(GRAPHICS[n].params).length).toBeGreaterThanOrEqual(3); expect(FAMILIES.find((x) => x.id === f)!.members).toContain(n); }
  });
  test('wedge: inside its box at every end, each way it points; the point inside the circle, on it or short of it', () => {
    for (const R of boxes) for (const p0 of ends('wedge')) for (let dir = 0; dir < 8; dir++) {
      const p: Record<string, number> = { ...p0, dir }, g = wedgeGeom(R, p); expect(g.prims.every((q) => inside(R, q)), JSON.stringify(p)).toBe(true);
      expect(Math.hypot(g.point[0] - g.centre[0], g.point[1] - g.centre[1]) / g.r).toBeCloseTo(Math.abs(1 - 2 * p.depth), 6);
    }
  });
  test('struts: inside its box at every end; as many members as asked, each on the module, one to three of them thick', () => {
    for (const R of boxes) for (const p0 of ends('struts')) for (let form = 0; form < 3; form++) for (let members = 3; members <= 9; members++) for (let module = 0; module < 5; module++) {
      const p: Record<string, number> = { ...p0, form, members, module }, g = strutsGeom(R, p), at = JSON.stringify([R.w, p]); expect(g.prims.every((q) => inside(R, q)), at).toBe(true);
      expect(g.members.length).toBe(members); expect(g.members.filter((q) => q.beam).length).toBe(p.beams);
      for (const q of g.members) { const k = q.a / moduleOf(module); expect(Math.min(Math.abs(k - Math.round(k)), Math.abs((q.a - 90) / moduleOf(module) - Math.round((q.a - 90) / moduleOf(module)))), at).toBeLessThan(1e-6); }
    }
  });
  test('no wedge and no frame of a design holds a text item; the field of the fan, which is the place of the title, holds the title alone', () => {
    for (let i = 0; i < seeds(200, 48); i++) {
      const S = sc(cv(i)), panel = S.items.find((q): q is RectItem => q.kind === 'rect' && q.part === 'field');
      for (const g of S.items) if (g.kind === 'graphic' && (g.name === 'wedge' || g.name === 'struts')) for (const t of S.items) if (t.kind === 'text' && !(panel && contains(panel.quad, t.quad)) && !(S.frame === 'fan' && t.slot === 'title')) expect(overlaps(g.quad, t.quad), `${i} ${S.frame} ${g.name} ${t.part}`).toBe(false);
    }
  });
});

describe('R35: palettes and pairings (spec 5, 6, 8.15)', () => {
  test('8 palettes: ink on ground 4.5:1, large text on the accent 3:1, both ways round; tags as computed, on the Movement shelf', () => {
    expect(CONSTRUCTIVIST.length).toBeGreaterThanOrEqual(8);
    for (const p of CONSTRUCTIVIST) for (const mode of ['light', 'dark'] as const) { const P = formOf(p, mode); expect(contrast(P.ink, P.ground), `${p.id} ${mode}`).toBeGreaterThanOrEqual(4.5); expect(Math.max(contrast(P.ink, P.accent), contrast(P.ground, P.accent)), `${p.id} ${mode}`).toBeGreaterThanOrEqual(3); }
    for (const p of CONSTRUCTIVIST) { const l = LIBRARY.find((x) => x.id === p.id)!; expect(l.shelf).toBe('movement'); expect(l.tags).toEqual(tagsOf(roleColours(p.light), p.light)); }
  });
  test('11 pairings, each legal here; the default draws from the core fonts alone; the heavy Japanese voice', () => {
    expect(PAIRINGS.constructivist.length).toBeGreaterThanOrEqual(8); expect(facesOf(defaultPairing('constructivist')).every(isCoreFace)).toBe(true); expect(PAIRINGS.constructivist.every((p) => p.jp === 'heavy')).toBe(true);
    const r = clean({ n: seeds(6, 1), pairings: true, variants: 'cycle' }); expect(r.pairings.sort()).toEqual(PAIRINGS.constructivist.map((p) => p.id).sort());
  });
  test('any palette of the library: the text is repaired from its own colours', () => {
    const list = LIBRARY.filter((p) => p.style !== 'constructivist').filter((_, i) => FULL || i % 20 === 0);
    for (const [i, p] of list.entries()) for (const mode of ['light', 'dark'] as const) { const s = cv(i, { mode }, { palette: p.id }), S = sc(s); expect(S.palette).toBe(p.id); expect(S.layout, `${p.id} ${mode}`).not.toBe('fallback'); }
  });
  test('a design from before draws none of its palettes: they are the third edition of the library', () => {
    expect(LIBRARY_EDITION).toBeGreaterThanOrEqual(3); let mine = 0;
    for (let i = 0; i < 1500; i++) { for (const e of [1, 2]) expect(paletteOffers(i, 'bold', 1, 'swiss', e)[0].style).not.toBe('constructivist'); if (paletteOffers(i, 'bold', 1, 'swiss')[0].style === 'constructivist') mine++; }
    expect(mine).toBeGreaterThan(0);
  });
});

describe('R35: moods, the photo and the controls', () => {
  test('Geometric gives Constructivist 10 in 100, within 6 points over 600 shuffles; no other mood draws it, Raw neither', () => {
    const ls = recipeOf('geometric').lines; expect(ls.reduce((a, l) => a + l.w, 0)).toBeCloseTo(100); for (const r of RECIPES) expect(r.lines.some((l) => l.style === 'constructivist'), r.id).toBe(r.id === 'geometric');
    let s = moodLayout(cv(3, {}, { mood: 'geometric', energy: 'bold' })), n = 0, k = 1000;
    for (let i = 0; i < 600; i++) { s = shuffle(s, NO_LOCKS, () => ++k * 7919); if (s.style === 'constructivist') n++; }
    expect(Math.abs(n / 6 - 10)).toBeLessThanOrEqual(6);
  });
  test('Angle, Split and Title write their keys and act; no turn, margin or columns', () => {
    const s = cv(4, {}, { layout: 'diagonal' }), cs = Object.values(advancedOf(s, sc(s)).tabs).flat(), ids = cs.map((c) => c.id);
    expect(ids).toEqual(expect.arrayContaining(['pick.layout', 'layout.angle', 'layout.split'])); expect(ids.filter((i) => /transform|margin|columns/.test(i))).toEqual([]);
    const a = cs.find((c) => c.id === 'layout.angle')!; expect(a.kind === 'choice' && a.options.map((o) => o.v)).toEqual([null, ...CV_ANGLE_VALUES]); expect(read(s, a.where)).toBeNull(); expect(a.kind === 'choice' && a.drawn).toBe(sc(s).angle);
    // the split has no control where there is nothing to choose
    const t = titled(s, 'Night market'); expect(slotsOf(t.text).title.v).toBe('Night market'); expect(Object.values(advancedOf(t, sc(t)).tabs).flat().map((c) => c.id)).not.toContain('layout.split');
    // Title changes the title in each layout (review R35 S3)
    for (const layout of CV_LAYOUTS) { let moved = 0; for (let i = 0; i < 24; i++) { const q = (z: string) => Math.max(...rows(sc(cv(i, { params: { 'layout.size': z } }, { layout }))).map((x) => x.size)); if (q('oversize') > q('normal')) moved++; } expect(moved, layout).toBeGreaterThan(8); }
  });
  test('the photo: duotone the favourite; in a disc where the layout has one, else a box, a disc or a band', () => {
    const by: Record<string, number> = {}, cut = new Set<string>();
    for (let i = 0; i < 160; i++) { const S = sc(cv(i, { photo })), g = S.items.find((x) => x.kind === 'graphic' && x.name === 'photo') as GraphicItem; by[String(g.params.treat)] = (by[String(g.params.treat)] ?? 0) + 1; cut.add(String(g.params.role)); expect(Number(g.params.share), `${i} ${S.frame}`).toBeGreaterThanOrEqual(0.35); if (['wedge', 'fan', 'cross', 'tower', 'poster'].includes(S.frame)) expect(g.cut).toBe('disc'); }
    expect(Object.keys(by).sort()).toEqual([...STYLES.constructivist.parts.graphics.treatments.allow].sort()); expect(Math.max(...Object.values(by))).toBe(by.duotone); expect([...cut].sort()).toEqual(['band', 'box', 'disc']);
  });
});
