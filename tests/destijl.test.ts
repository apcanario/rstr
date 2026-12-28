/**
 * De Stijl (spec 8.14, row R34), on the stub measure: every Done-when line of R34 marked tested. The rules themselves are
 * `fieldFailures` (src/engine/proof.ts), which the smoke run's part `destijl` reads with the real fonts; the first test
 * plants one fault for each rule, so a rule that sees nothing is red here.
 */
import { beforeAll, describe, expect, test } from 'vitest';
import { formOf } from '../src/data/palettes';
import { ARTDECO } from '../src/data/palettes/artdeco';
import { PUNK } from '../src/data/palettes/punk';
import { CONSTRUCTIVIST } from '../src/data/palettes/constructivist';
import { DESTIJL } from '../src/data/palettes/destijl';
import { LIBRARY, LIBRARY_EDITION, tagsOf } from '../src/data/palettes/library';
import { roleColours } from '../src/data/palettes/library/complete';
import { defaultPairing, facesOf, isCoreFace, PAIRINGS } from '../src/data/pairings';
import { recipeOf } from '../src/data/moods';
import { newDesign, NO_LOCKS, reroll, shuffle } from '../src/app/state';
import { advancedOf } from '../src/engine/advanced';
import { contrast, mixHex, parseHex } from '../src/engine/colour';
import { FORMAT_LIST } from '../src/engine/formats';
import { contains, rectQuad, type Rect } from '../src/engine/geom';
import { GRAPHICS } from '../src/engine/graphics';
import { paintPrims, paramsOf, shapeBounds, type Prim } from '../src/engine/graphics/construct';
import { partitionGeom } from '../src/engine/graphics/partition';
import { gradgrid, gradgridGeom } from '../src/engine/graphics/gradgrid';
import { apart, planeGap, planes, planesGeom } from '../src/engine/graphics/planes';
import { bars } from '../src/engine/graphics/bars';
import { clock } from '../src/engine/graphics/clock';
import { choosePalette, solve } from '../src/engine/layout';
import { check } from '../src/engine/invariants';
import { firstMap, registerLogo } from '../src/engine/logo';
import { stubMeasure } from '../src/engine/measure';
import { editionOf, moodLayout, paletteOffers } from '../src/engine/mood';
import { DS_GRAPHICS, DS_LAYOUTS, greyOf, titleDepth } from '../src/engine/parts/shared/destijl';
import { strokePitch } from '../src/engine/parts/graphics/destijl';
import { byShare } from '../src/data/pairings';
import { DS_NOW, DS_SECOND, secondDraw } from '../src/engine/parts/shared/destijl-lists';
import { chipsFor, markDraws, pinPalette } from '../src/engine/mood';
import { withEnergy, withMood, withStyle } from '../src/app/state';
import { choosePairing } from '../src/engine/layout';
import { registerPhoto, testPhoto } from '../src/engine/photo';
import { fieldFailures, runEightLayers, runFields, runIndependence, runVariety, seedSet, specs, type Opts } from '../src/engine/proof';
import { rng } from '../src/engine/rng';
import { inkW, wrap } from '../src/engine/text';
import type { GraphicItem, RectItem, Scene, TextItem } from '../src/engine/scene';
import { defaultSpec, type Spec } from '../src/engine/spec';
import { STYLES } from '../src/engine/styles';
import { FULL, seeds } from './tier';
import { Raster } from './raster';

const PHOTO = 'destijl-photo', LOGO = 'destijl-logo', photo = { id: PHOTO, treatment: null, place: null }, logo = { id: LOGO, colour: null, place: null, size: 'm' as const };
beforeAll(() => {
  registerPhoto(testPhoto(PHOTO, 3000, 4000, 9));
  registerLogo({ id: LOGO, kind: 'png', w: 340, h: 100, colours: ['#E4002B', '#1F3FBF'], all: ['#E4002B', '#1F3FBF'], map: true, held: true });
});
const sc = (s: Spec): Scene => solve(s, stubMeasure).scene;
const ds = (i: number, more: Partial<Spec> = {}, pick: Partial<Spec['pick']> = {}): Spec => { const d = defaultSpec(seedSet(i)); return { ...d, style: 'destijl', format: FORMAT_LIST[i % 4], ...more, params: { ...DS_NOW, ...more.params }, pick: { ...d.pick, ...pick } }; };
const clean = (o: Opts) => { const r = runFields(stubMeasure, o); expect(r.failures.slice(0, 3).map((f) => [JSON.stringify([f.spec.seeds, f.spec.format, f.spec.pick]), ...f.failures])).toEqual([]); expect(r.fallbacks).toBe(0); expect(r.count).toBeGreaterThan(0); return r; };

describe('R34: the rules of 8.14 are read, and read rightly', () => {
  test('a fault planted for each rule is named', () => {
    const base = (f: (s: Scene) => boolean, from = 0) => { for (let i = from; i < from + 400; i++) { const s = ds(i), S = sc(s); if (f(S)) return { s, S: structuredClone(S) }; } throw new Error('no such design'); };
    const bars = (S: Scene) => S.items.filter((i): i is RectItem => i.kind === 'rect' && i.part === 'bar'), text = (S: Scene) => S.items.find((i): i is TextItem => i.kind === 'text' && i.slot !== 'title')!;
    const find = (why: string, make: (S: Scene) => void, f: (S: Scene) => boolean = (S) => S.frame === 'corner') => { const { s, S } = base(f); expect(fieldFailures(s, S)).toEqual([]); make(S); expect(fieldFailures(s, S).join('; '), why).toContain(why); };
    const colour = (S: Scene) => S.fields!.filter((x) => x.kind === 'colour'), G = (S: Scene) => S.items.find((i): i is GraphicItem => i.kind === 'graphic')!;
    find('not at a right angle', (S) => { const t = text(S); t.quad = t.quad.map(([x, y], i) => [x + i, y + 2 * i]); });
    find('the page is turned', (S) => { S.transform = 'tilt'; });
    find(' bars', (S) => { S.items = S.items.filter((i) => !bars(S).includes(i as RectItem)); });
    find(' px', (S) => { const b = bars(S)[0]; if (b.r.w > b.r.h) b.r.h += 40; else b.r.w += 40; });
    find('a bar ends in a field', (S) => { const b = bars(S)[0]; if (b.r.w > b.r.h) b.r.w *= 0.6; else b.r.h *= 0.6; });
    find('its own mirror image', (S) => { const b = bars(S)[0].r, g = S.lattice!.r, at = b.w > b.h ? { ...b, x: g.x, w: g.w, y: g.y + (g.h - b.h) / 2 } : { ...b, y: g.y, h: g.h, x: g.x + (g.w - b.w) / 2 }; S.items = S.items.filter((i) => !(i.kind === 'rect' && i.part === 'bar')); S.items.push({ ...({ kind: 'rect', fill: '#000', part: 'bar' } as RectItem), r: at, quad: rectQuad(at) }, { ...({ kind: 'rect', fill: '#000', part: 'bar' } as RectItem), r: at, quad: rectQuad(at) }); });
    find('0 colour fields', (S) => { for (const f of colour(S)) f.kind = 'ground'; });
    find('over a fifth of the page', (S) => { S.fields!.find((f) => f.lead)!.kind = 'colour'; });
    find('colour on', (S) => { S.fields!.find((f) => f.lead)!.kind = 'colour'; });
    find('ground on', (S) => { S.fields!.find((f) => f.lead)!.kind = 'tint'; });
    find('3 grey fields', (S) => { S.fields!.filter((f) => f.kind === 'ground').slice(0, 3).forEach((f) => { f.kind = 'tint'; }); }, (S) => S.frame === 'corner' && S.fields!.every((f) => f.kind !== 'tint') && S.fields!.filter((f) => f.kind === 'ground').length > 2);
    find('two fields overlap', (S) => { S.fields![0].r.w += 200; S.fields![0].r.h += 200; });
    find('two fields on one bar have one accent', (S) => { const one = colour(S)[0].fill; for (const f of colour(S)) f.fill = one; }, (S) => S.frame === 'cross' && colour(S).length >= 3);
    find('a field is not drawn as it is', (S) => { (S.items.find((i) => i.kind === 'rect' && i.part === 'field') as RectItem).fill = '#123456'; });
    find('not the grey of the palette', (S) => { const f = S.fields!.find((x) => x.kind === 'tint')!; f.fill = '#888888'; }, (S) => S.fields!.some((x) => x.kind === 'tint'));
    find('of the page or of the bars', (S) => { colour(S)[0].fill = S.ground; });
    find('more than two fields are grey', (S) => { for (const f of colour(S)) f.fill = '#8f9092'; }, (S) => S.frame === 'corner' && colour(S).length >= 3);
    find('no field has a colour', (S) => { for (const f of colour(S)) f.fill = '#8f9092'; });
    find('outside every field', (S) => { const t = text(S); t.quad = t.quad.map(([x, y]) => [x + S.w / 2, y + S.h / 2]); });
    find('over a bar', (S) => { const b = bars(S)[0]; text(S).quad = b.quad; S.fields!.push({ r: b.r, kind: 'ground', hold: 'none', lids: [], accent: -1, fill: '' }); });
    find('a field holds', (S) => { const t = text(S), q = G(S), f = S.fields!.find((x) => contains(rectQuad(x.r), t.quad, 0.5))!; q.quad = rectQuad(f.r); }, (S) => S.frame === 'corner' && S.graphics.length > 0);
    find('on a colour field', (S) => { const t = text(S); S.fields!.find((x) => contains(rectQuad(x.r), t.quad, 0.5))!.kind = 'colour'; });
    find('at 20.0 px', (S) => { text(S).px = 20; });
    find('text on a plate', (S) => { const t = text(S); S.items.unshift({ ...({ kind: 'rect', fill: '#fff', plate: true } as RectItem), r: { x: 0, y: 0, w: 1, h: 1 }, quad: t.quad }); });
    find('is not in the list', (S) => { G(S).name = 'disc'; }, (S) => S.frame === 'corner' && S.graphics.length > 0);
    find('bars: angle 45', (S) => { G(S).params.angle = 45; }, (S) => S.graphics[0] === 'bars');
    find('blocks: disc', (S) => { G(S).params.disc = 0.3; }, (S) => S.graphics[0] === 'blocks');
    find('a turned partition outside counter', (S) => { G(S).params.turn = 45; }, (S) => S.graphics[0] === 'partition' && S.frame !== 'counter');
    find('without its square panel', (S) => { G(S).params.turn = 0; }, (S) => S.frame === 'counter');
  });
});

describe('R34: De Stijl passes 9.2 and its own rules (spec 8.14)', () => {
  // each run reads: 9.2; right angles; 2 to 7 bars, 4 to 12 fields; no mirror image; the shares; the accents; no overlap; each text in its place
  test('every slot on and each alone, 1, 3 and 8 title words, every format and mode; 300 seeds a format', () => { clean({ n: seeds(200) }); clean({ n: seeds(300, 30), variants: 'cycle' }); });
  test('with a photo, which fills its field', () => { clean({ n: seeds(200), variants: 'cycle', photo }); });
  test('1 to 8 layers of every level; the share of flagged layers', () => {
    const r = clean({ n: seeds(200, 48), layers: true, variants: 'cycle' });
    // measured on the stub, 25 Dec 2026: 0.1%
    if (FULL) expect(r.flagged / r.layers).toBeLessThanOrEqual(0.02);
  });
  test('each layout and each graphic picked, with and without a photo, is drawn', () => {
    clean({ n: seeds(12, 2), picks: 'each', variants: 'cycle' }); clean({ n: seeds(6, 1), picks: 'each', variants: 'cycle', photo });
    // review R34 N1: `planes` picked by hand gave a graphic more than the boxes of `open`
    const n1 = ds(0, { format: '9:16', seeds: { layout: 2616554800, colour: 4060653008, graphic: 3910327204, type: 2700580799 } }, { motif: 'planes' }); expect(fieldFailures(n1, sc(n1))).toEqual([]);
    for (let i = 0; i < seeds(40, 8); i++) { for (const l of DS_LAYOUTS) expect(sc(ds(i, {}, { layout: l })).frame).toBe(l); for (const g of DS_GRAPHICS) expect(sc(ds(i, {}, { motif: g })).graphics[0], g).toBe(g); }
  });
  test('marks: the lattice inside the strip, the free marks on the strip, the title\'s underline alone in a field', () => {
    clean({ n: seeds(60), variants: 'cycle', marks: 'light' }); clean({ n: seeds(60), variants: 'cycle', marks: 'full' });
    let under = 0;
    for (const s of specs({ styles: ['destijl'], n: seeds(40, 8), variants: 'cycle', marks: 'full' })) {
      const S = sc(s), g = S.lattice!.r; expect([g.x, g.y]).toEqual([80, 80]);
      for (const m of S.items.filter((i): i is GraphicItem => i.kind === 'graphic' && i.layer === 'mark')) {
        expect(['status', 'label', 'bar']).toContain(m.params.kind);
        const out = m.box.x + m.box.w <= g.x || m.box.y + m.box.h <= g.y || m.box.x >= g.x + g.w || m.box.y >= g.y + g.h, home = S.fields!.find((f) => f.lead);
        if (m.params.kind === 'bar') under++;
        expect(out || (!!home && contains(rectQuad(home.r), m.quad)), `${m.params.kind} on the lattice`).toBe(true);
      }
    }
    expect(under).toBeGreaterThan(0);
  });
  test('the logo inside one ground or grey field, never across a bar', () => {
    clean({ n: seeds(60), variants: 'cycle', logo }); clean({ n: seeds(30, 7), variants: 'cycle', logo, photo });
    let drawn = 0, all = 0; for (const s of specs({ styles: ['destijl'], n: seeds(40, 8), variants: 'cycle', logo })) { all++; if (sc(s).logo?.drawn) drawn++; }
    expect(drawn / all).toBeGreaterThan(0.95); expect(firstMap).toBeTypeOf('function');
  });
  test('eight layers of every level: each drawn or flagged, none under 22 px at 1080', () => {
    let layers = 0, flagged = 0;
    for (const format of FORMAT_LIST) { const r = runEightLayers(stubMeasure, { format, n: seeds(25, 3), style: 'destijl' }); expect(r.failures.slice(0, 2)).toEqual([]); expect(r.neither).toBe(0); expect(r.minPx).toBeGreaterThanOrEqual(22); layers += r.layers; flagged += r.flagged; }
    if (FULL) expect(flagged / layers).toBeLessThanOrEqual(0.02);
  });
  test('9:16: a text lies inside the text zone; a field wholly in a story zone holds no text', () => {
    for (let i = 0; i < seeds(100, 12); i++) for (const f of sc(ds(i, { format: '9:16' })).fields!) if (f.r.y + f.r.h <= 260 || f.r.y >= 1600) expect(f.hold).not.toBe('text');
  });
});

describe('R34: how it sets its text (spec 8.14)', () => {
  test('the title is in capitals, in one to four lines, the largest text; a subhead 1.4 to 2 times the text size and bold; a quarter turn only in a field over twice as tall as wide', () => {
    let up = 0, on = 0;
    for (let i = 0; i < 200; i++) {
      const S = sc(ds(i)), T = S.items.find((x): x is TextItem => x.kind === 'text' && x.slot === 'title')!, sub = S.items.find((x) => x.kind === 'text' && x.slot === 'subtitle') as TextItem, cap = S.items.find((x) => x.kind === 'text' && x.slot === 'caption') as TextItem, f = S.fields!.find((x) => x.lead)!;
      expect(T.runs.map((r) => r.s).join(' ')).toBe('SIGNAL AND NOISE'); expect(T.runs.length).toBeLessThanOrEqual(4);
      expect(T.px).toBeGreaterThan(sub.px); expect(sub.font.weight).toBe(700); /* (RSTR-8: down to the text size where it would stand one word to a line) */ expect(sub.px).toBeGreaterThanOrEqual(25.9); expect(cap.px).toBeLessThanOrEqual(33); expect(cap.runs.map((r) => r.s).join(' ')).toContain('generated');
      if (T.xf) { up++; expect(T.xf.rot).toBeCloseTo(-Math.PI / 2); expect(f.r.h).toBeGreaterThan(2 * f.r.w); }
      if (f.kind === 'colour') { on++; expect(['cross', 'counter']).toContain(S.frame); }
    }
    // about one title in twelve reads upward, one in thirty lies on a colour (PRINT)
    expect(up).toBeGreaterThan(4); expect(on).toBeGreaterThan(2);
    if (process.env.DS_PRINT) console.error('up', up, 'on', on);
  });
  test('the title is the largest that its room holds, and larger than every other text, a long word too', () => {
    const words = ['Signal and noise', 'Donaudampfschifffahrtsgesellschaft', 'Thirty words of a title that nobody would set on a poster but that somebody will type one day into this field of the app because the app lets them and does not stop', '東京の夜の長い散歩です', 'I'], least = [40, 30, 22, 36, 60];
    for (const [k, v] of words.entries()) for (let i = 0; i < seeds(40, 8); i++) {
      const s = ds(i); s.text = s.text.map((l) => (l.level === 'headline' ? { ...l, v } : l)); const S = sc(s), T = S.items.find((x): x is TextItem => x.kind === 'text' && x.slot === 'title')!, at = `${v.slice(0, 12)} ${i}`;
      expect(fieldFailures(s, S)).toEqual([]); expect(T.px, at).toBeGreaterThanOrEqual(least[k]);
      for (const x of S.items) if (x.kind === 'text' && x !== T) expect(x.px, `${at} ${x.slot}`).toBeLessThanOrEqual(Math.max(T.px, 33));
      // alone in its field, 6% larger does not fit
      const f = S.fields!.find((q) => q.lead)!; if (f.lids.length > 1 || T.runs.length === 4 || /[^\x00-\x7f]/.test(v) || S.flagged?.includes(T.lid!)) continue;
      const pad = S.lattice!.pad, story = s.format === '9:16', y0 = Math.max(f.r.y + pad, story ? 260 : 0), y1 = Math.min(f.r.y + f.r.h - pad, story ? 1600 : S.h), room = T.xf ? [y1 - y0, f.r.w - 2 * pad] : [f.r.w - 2 * pad, y1 - y0], z = T.size * 1.06;
      const rows = wrap(stubMeasure, T.runs.map((q) => q.s).join(' '), T.font, z, 0, room[0]), wide = Math.max(...rows.map((q) => { return inkW(stubMeasure(q, T.font, z)); }));
      expect(wide > room[0] || rows.length > 4 || (0.72 + (rows.length - 1) * 1.24 * 0.72) * z > room[1] * 0.96, at).toBe(true);
    }
  });
  test('frame: of two opposite margins one is plainly the larger', () => {
    for (let i = 0; i < seeds(150, 24); i++) { const S = sc(ds(i, {}, { layout: 'frame' })), f = S.fields!.find((q) => q.lead)!, b = S.items.filter((q): q is RectItem => q.kind === 'rect' && q.part === 'bar').slice(0, 4).map((q) => q.r), x = b.filter((q) => q.h === S.h).map((q) => q.x).sort((p, q) => p - q), y = b.filter((q) => q.w === S.w).map((q) => q.y).sort((p, q) => p - q);
      expect(f).toBeDefined(); expect(x.length).toBeGreaterThanOrEqual(2); expect(y.length).toBeGreaterThanOrEqual(2);
      const w = Math.min(b[0].w, b[0].h); expect(Math.abs(x[0] - (S.w - x[x.length - 1] - w)) / S.w).toBeGreaterThan(0.045); expect(Math.abs(y[0] - (S.h - y[y.length - 1] - w)) / S.h).toBeGreaterThan(0.045); }
  });
  test('open: the planes of a page have one scale: at most about sixteen pieces, none a speck', () => {
    for (let i = 0; i < seeds(100, 16); i++) { const S = sc(ds(i, {}, { layout: 'open' })), gs = S.items.filter((q): q is GraphicItem => q.kind === 'graphic' && q.name === 'planes'); expect(gs.length).toBeGreaterThanOrEqual(2); expect(new Set(gs.map((g) => g.params.unit)).size).toBe(1); expect(gs.reduce((s, g) => s + Number(g.params.count), 0)).toBeLessThanOrEqual(18);
      const all = gs.map((g) => planesGeom(g.box, paramsOf(g, planes), rng(g.seed)).pieces); expect(all.flat().length).toBeGreaterThanOrEqual(8);
      for (const ps of all) { expect(ps.length).toBeGreaterThanOrEqual(2); for (const q of ps) { if (q.role === 'ink') expect(Math.max(q.r.w, q.r.h)).toBeGreaterThanOrEqual(0.069 * S.w); else expect(Math.min(q.r.w, q.r.h)).toBeGreaterThanOrEqual(0.029 * S.w); } }
      for (const f of S.fields!) if (f.kind === 'colour') expect(Math.min(f.r.w, f.r.h)).toBeGreaterThanOrEqual(0.025 * S.w); }
  });
  test('strokes stay apart, not all in ink, and the graded grid loses no cell (review R34 N3)', () => {
    for (let i = 0; i < seeds(100, 24); i++) {
      for (const n of ['lines', 'bars', 'rules', 'steps']) {
        const S = sc(ds(i, {}, { motif: n })), g = S.items.find((q): q is GraphicItem => q.kind === 'graphic' && q.name === n)!, p = g.params as Record<string, number>, bar = Math.min(...S.items.filter((q): q is RectItem => q.kind === 'rect' && q.part === 'bar').map((q) => Math.min(q.r.w, q.r.h))), pitch = strokePitch(n, g.box, p);
        const air = n === 'steps' ? p.gap * (p.form === 1 ? 1 : pitch) : n === 'rules' ? pitch - p.weight * S.w : pitch * (1 - p.weight);
        if (n === 'steps' && p.form === 1) expect(air).toBeGreaterThanOrEqual(0.2); else expect(air, n).toBeGreaterThanOrEqual(Math.min(0.6 * pitch, Math.max(0.4 * bar, 0.2 * pitch)) - 0.5);
        expect(p.inkEvery).not.toBe(1);
      }
      const T = sc(ds(i, {}, { motif: 'gradgrid' })), q = T.items.find((x): x is GraphicItem => x.kind === 'graphic' && x.name === 'gradgrid')!, e = gradgridGeom(q.box, paramsOf(q, gradgrid), rng(q.seed));
      expect(Math.min(...e.factors)).toBeGreaterThanOrEqual(0.5 - 1e-9); expect(e.elems.length * e.cell * e.cell).toBeCloseTo(q.box.w * q.box.h, 0);
    }
  });
  test('two layers of one field stay in the order of the list, the title first', () => {
    for (let i = 0; i < seeds(100, 20); i++) { const s = ds(i), S = sc(s), order = s.text.map((l) => l.id); for (const f of S.fields!) { const at = f.lids.map((id) => order.indexOf(id)); expect(at).toEqual([...at].sort((a, b) => a - b)); const ys = f.lids.map((id) => Math.min(...S.items.filter((x) => x.kind === 'text' && x.lid === id).flatMap((x) => x.quad.map((p) => p[1])))); expect(ys).toEqual([...ys].sort((a, b) => a - b)); } }
  });
});

describe('R34: the streams apart (spec 9.3)', () => {
  const lattice = (S: Scene) => JSON.stringify([S.items.filter((i) => i.kind === 'rect' && i.part === 'bar').map((i) => i.quad), S.fields!.map((f) => [f.r, f.kind, f.hold])]);
  test('the colour seed changes the palette and the accents alone; the type seed moves no bar and no graphic', () => {
    for (const o of [{}, { photo }, { logo }]) { const r = runIndependence(stubMeasure, { styles: ['destijl'], n: seeds(40), variants: 'cycle', ...o }); expect(r.failures.slice(0, 3).map((f) => [f.facet, f.spec.seeds])).toEqual([]); expect(r.typeMoved).toBeGreaterThan(0); }
    let moved = 0;
    for (let i = 0; i < seeds(100, 20); i++) {
      const s = ds(i, {}, { palette: 'destijl-primary' }), S = sc(s), c = sc({ ...s, seeds: { ...s.seeds, colour: s.seeds.colour + 9 } }), t = sc({ ...s, seeds: { ...s.seeds, type: s.seeds.type + 9 } });
      expect(lattice(c)).toBe(lattice(S)); expect(lattice(t)).toBe(lattice(S)); if (c.fields!.some((f, k) => f.accent !== S.fields![k].accent)) moved++;
      expect(sc({ ...s, mode: 'dark' }).fields!.map((f) => f.accent)).toEqual(S.fields!.map((f) => f.accent));
    }
    expect(moved).toBeGreaterThan(0);
  });
});

describe('R34: variety (spec 8.14)', () => {
  test('60 shuffles repeat no design; 300 show each layout, graphic, palette and pairing, no layout over 25%', () => {
    for (const f of FORMAT_LIST) { const v = runVariety(stubMeasure, 'destijl', f, seeds(300, 60)); expect(v.repeats60, f).toBe(0); if (FULL) { expect(v.missing, f).toEqual({ layouts: [], graphics: [], palettes: [], pairings: [] }); expect(v.top.share, f).toBeLessThanOrEqual(0.25); } }
  });
});

describe('R34: partition and planes (spec 8.14, 8.0)', () => {
  const B: Rect = { x: 40, y: 60, w: 300, h: 420 };
  /** Each parameter at each of its ends, the others at the default, and all at one end. */
  const ends = (name: string) => { const P = GRAPHICS[name].params, d = Object.fromEntries(Object.entries(P).map(([k, r]) => [k, r.def])); return [...Object.entries(P).flatMap(([k, r]) => [{ ...d, [k]: r.min }, { ...d, [k]: r.max }]), Object.fromEntries(Object.entries(P).map(([k, r]) => [k, r.min])), Object.fromEntries(Object.entries(P).map(([k, r]) => [k, r.max]))]; };
  const boxes = [B, { x: 0, y: 0, w: 120, h: 600 }, { x: 5, y: 5, w: 700, h: 110 }], inside = (R: Rect, p: Prim) => p.t !== 'line' && p.t !== 'clip' && contains(rectQuad(R), rectQuad(shapeBounds(p)), 0.01);
  test('three parameters or more each; both are shapes in the Elements families', async () => {
    const { FAMILIES } = await import('../src/engine/elements');
    for (const n of ['partition', 'planes']) { expect(Object.keys(GRAPHICS[n].params).length).toBeGreaterThanOrEqual(3); expect(FAMILIES.find((f) => f.id === 'shapes')!.members).toContain(n); }
  });
  test('partition: inside its box at every end; as many bars as asked; the filled rectangles apart, never the largest', () => {
    for (const R of boxes) for (const p of ends('partition')) for (let i = 0; i < seeds(60, 12); i++) {
      const g = partitionGeom(R, p, rng(i)); expect(g.prims.every((q) => inside(R, q))).toBe(true); expect(g.bars.length).toBe(p.bars); expect(g.cells.length).toBe(p.bars + 1);
      expect(g.filled.length).toBe(Math.min(p.fills, p.bars)); expect(new Set(g.filled.map((f) => f.role)).size).toBeLessThanOrEqual(p.roles);
      const big = Math.max(...g.cells.map((c) => c.w * c.h)); if (g.cells.filter((c) => c.w * c.h === big).length === 1) expect(g.filled.every((f) => f.r.w * f.r.h < big)).toBe(true);
    }
  });
  test('partition turned: nothing is painted outside its box', () => {
    for (let i = 0; i < seeds(20, 5); i++) {
      const R = { x: 20, y: 20, w: 60, h: 60 }, px = new Raster(100, 100, '#ffffff'), p = { ...ends('partition')[0], turn: 45 };
      paintPrims(px as unknown as CanvasRenderingContext2D, R, partitionGeom(R, p, rng(i)).prims, { a: '#ff0000', b: '#ffff00', c: '#0000ff', ink: '#000000' }, clock(null));
      let out = 0, on = 0; for (let y = 0; y < 100; y++) for (let x = 0; x < 100; x++) { const k = (y * 100 + x) * 3, white = px.px[k] === 255 && px.px[k + 1] === 255 && px.px[k + 2] === 255; if (!white) { if (x < 20 || y < 20 || x >= 80 || y >= 80) out++; else on++; } }
      expect(out).toBe(0); expect(on).toBeGreaterThan(50);
    }
  });
  test('planes: 4 to 14 pieces inside the box, level and upright, none touching, a quarter of the smaller one\'s short side apart or more', () => {
    for (const R of boxes) for (const p of ends('planes')) for (let i = 0; i < seeds(60, 12); i++) {
      const g = planesGeom(R, p, rng(i)); expect(g.pieces.length).toBe(p.count); expect(g.prims.every((q) => q.t === 'rect' && inside(R, q))).toBe(true);
      g.pieces.forEach((a, k) => g.pieces.slice(k + 1).forEach((b) => { const d = apart(a.r, b.r); expect(d).toBeGreaterThan(0); expect(d).toBeGreaterThanOrEqual(planeGap(a.r, b.r, 0.25) - 1e-9); }));
    }
  });
});

describe('R34: palettes and pairings (spec 5, 6, 8.14)', () => {
  test('8 palettes: ink on ground 4.5:1, a title on each accent 3:1 with no plate, three accents apart; tags as computed, on the Movement shelf', () => {
    expect(DESTIJL.length).toBeGreaterThanOrEqual(8);
    for (const p of DESTIJL) for (const mode of ['light', 'dark'] as const) {
      const P = formOf(p, mode), at = `${p.id} ${mode}`, grey = mixHex(P.ground, P.ink, 0.22);
      expect(contrast(P.ink, P.ground), at).toBeGreaterThanOrEqual(4.5); expect(contrast(P.ink, grey), at).toBeGreaterThanOrEqual(4.5); expect(greyOf(P).hex).toBe(grey);
      const a = [P.accent, P.accent2!, P.accent3!]; expect(new Set(a).size, at).toBe(3); for (const c of a) expect(Math.max(contrast(P.ink, c), contrast(P.ground, c)), `${at} ${c}`).toBeGreaterThanOrEqual(3);
      // a colour field shows on the page, and is not taken for a bar
      const far = (x: string, y: string) => Math.max(...parseHex(x).map((v, i) => Math.abs(v - parseHex(y)[i])));
      for (const c of a) { expect(far(c, P.ground), `${at} ${c}`).toBeGreaterThan(60); expect(far(c, P.ink), `${at} ${c}`).toBeGreaterThan(60); }
    }
    for (const p of DESTIJL) { const l = LIBRARY.find((x) => x.id === p.id)!; expect(l.shelf).toBe('movement'); expect(l.tags).toEqual(tagsOf(roleColours(p.light), p.light)); }
  });
  test('12 pairings, each legal here; the default draws from the core fonts alone', () => {
    expect(PAIRINGS.destijl.length).toBeGreaterThanOrEqual(8); expect(facesOf(defaultPairing('destijl')).every(isCoreFace)).toBe(true);
    const r = clean({ n: seeds(6, 1), pairings: true, variants: 'cycle' }); expect(r.pairings.sort()).toEqual(PAIRINGS.destijl.map((p) => p.id).sort());
  });
  test('any palette of the library: the text is repaired from its own colours', () => {
    const list = LIBRARY.filter((p) => p.style !== 'destijl').filter((_, i) => FULL || i % 20 === 0); for (const [i, p] of list.entries()) for (const mode of ['light', 'dark'] as const) { const s = ds(i, { mode }, { palette: p.id }), S = sc(s); expect(S.palette).toBe(p.id); expect(fieldFailures(s, S), `${p.id} ${mode} ${i}`).toEqual([]); }
  });
});

describe('R34: moods, the library and the controls', () => {
  test('Geometric gives De Stijl 10 in 100, within 6 points over 600 shuffles; no other mood draws it', () => {
    const ls = recipeOf('geometric').lines; expect(ls.reduce((a, l) => a + l.w, 0)).toBeCloseTo(100); expect(ls.find((l) => l.style === 'destijl')!.w).toBe(10);
    let s = moodLayout(ds(3, {}, { mood: 'geometric', energy: 'bold' })), n = 0, k = 1000;
    for (let i = 0; i < 600; i++) { s = shuffle(s, NO_LOCKS, () => ++k * 7919); if (s.style === 'destijl') n++; }
    expect(Math.abs(n / 6 - 10)).toBeLessThanOrEqual(6);
  });
  test('a design from before keeps its palette; a new colour seed draws from the whole library', () => {
    const old = ds(1, { style: 'swiss' }, { mood: 'clean', energy: 'bold' }); expect(editionOf(old)).toBe(1);
    let mine = 0; for (let i = 0; i < 1500; i++) { const p = paletteOffers(i, 'bold', 1, 'swiss', 1)[0]; expect(p.style).not.toBe('destijl'); if (paletteOffers(i, 'bold', 1, 'swiss')[0].style === 'destijl') mine++; } expect(mine).toBeGreaterThan(0);
    // the mark stands where it changes an offer, and there alone; then the design draws from the whole library
    let marked = 0; const N = 400;
    for (let i = 0; i < N; i++) for (const s of [newDesign({ ...old.seeds, colour: i }), shuffle(old, NO_LOCKS, () => i), reroll(old, 'colour', () => i)]) {
      const all = paletteOffers(i, s.pick.energy, 5, s.style).map((p) => p.id), first = paletteOffers(i, s.pick.energy, 5, s.style, 1).map((p) => p.id), on = editionOf(s) === LIBRARY_EDITION; if (on) marked++;
      expect(on).toBe(all.join() !== first.join()); expect(choosePalette(s).id).toBe(all[0]);
      // the others keep their order
      expect(first.filter((id) => all.includes(id))).toEqual(all.filter((id) => !DESTIJL.some((p) => p.id === id) && !CONSTRUCTIVIST.some((p) => p.id === id) && !ARTDECO.some((p) => p.id === id) && !PUNK.some((p) => p.id === id)));
    }
    expect(marked).toBeGreaterThan(0); expect(marked / (3 * N)).toBeLessThan(0.4);
    const held = shuffle(old, { ...NO_LOCKS, colour: true }); expect(editionOf(held)).toBe(1); expect(choosePalette(held).id).toBe(choosePalette(old).id);
    for (const f of ['layout', 'graphic', 'type'] as const) expect(choosePalette(reroll(old, f)).id).toBe(choosePalette(old).id);
  });
  test('Bar and Colours write their keys and act; no turn, margin, columns, title size or cut-in; Bar is not shown where no bar is drawn', () => {
    const s = ds(2, {}, { layout: 'cross' }), ids = (x: Spec) => Object.values(advancedOf(x, sc(x)).tabs).flat().map((c) => c.id);
    expect(ids(s)).toEqual(expect.arrayContaining(['pick.layout', 'layout.bar', 'layout.colours'])); expect(ids(s).filter((i) => /transform|margin|columns|layout\.size|graphics\.(cut|second)/.test(i))).toEqual([]); expect(ids(ds(2, {}, { layout: 'open' }))).not.toContain('layout.bar');
    for (const b of [10, 28]) { clean({ n: seeds(20, 3), variants: 'cycle', params: { 'layout.bar': b } }); const q = sc({ ...s, params: { 'layout.bar': b } }).items.find((i) => i.kind === 'rect' && i.part === 'bar') as RectItem; expect(Math.min(q.r.w, q.r.h)).toBe(b); }
    let right = 0, all = 0;
    for (const n of [1, 2, 3, 4]) { clean({ n: seeds(20, 3), variants: 'cycle', params: { 'layout.colours': n } }); for (let i = 0; i < 40; i++) { all++; if (sc(ds(i, { params: { 'layout.colours': n } })).fields!.filter((f) => f.kind === 'colour').length === n) right++; } }
    expect(right / all).toBeGreaterThan(0.95);
  });
  test('the photo fills one field whole, mono the favourite; its crop is moved by hand', () => {
    const by: Record<string, number> = {};
    for (let i = 0; i < 120; i++) { const g = sc(ds(i, { photo })).items.find((x) => x.kind === 'graphic' && x.name === 'photo') as GraphicItem, p = g.params as Record<string, number>; by[String(g.params.treat)] = (by[String(g.params.treat)] ?? 0) + 1; expect(p.x <= g.box.x + 0.5 && p.y <= g.box.y + 0.5 && p.x + p.w >= g.box.x + g.box.w - 0.5 && p.y + p.h >= g.box.y + g.box.h - 0.5).toBe(true); }
    expect(Object.keys(by).sort()).toEqual([...STYLES.destijl.parts.graphics.treatments.allow].sort()); expect(Math.max(...Object.values(by))).toBe(by.mono);
    const s = ds(4, { photo }), a = advancedOf(s, sc(s)).tabs.photo.map((c) => c.id); expect(a).toContain('photo.scale'); expect(a).not.toContain('photo.role');
  });
});

describe('RS-3: the bars of `bars` stand whole in their box (spec 8.0, 8.14)', () => {
  const at = (i: number, params: Spec['params']) => { const s: Spec = { ...ds(i, {}, { motif: 'bars' }), params }, S = sc(s); return { s, S, g: S.items.find((q): q is GraphicItem => q.kind === 'graphic' && q.name === 'bars')! }; };
  /** What the graphic fills, along its box: from its near edge, each cut to the box as the drawing is. */
  const drawn = (g: GraphicItem) => {
    const down = g.params.angle === 90, L = down ? g.box.h : g.box.w, out: { a: number; z: number; w: number }[] = [], ctx = { save() {}, restore() {}, translate() {}, rotate() {}, fillRect(x: number, _y: number, w: number) { const a = Math.max(0, x + L / 2), z = Math.min(L, x + L / 2 + w); if (z - a > 0.01) out.push({ a, z, w }); } };
    bars.draw(ctx as never, g, rng(g.seed), clock(null)); return { L, out };
  };
  test('a new design: no bar is cut, the first and the last stand on the edges, the widths go one way, a fifth of the pitch is free', () => {
    const ways = new Set<number>(), dirs = new Set<string>();
    for (let i = 0; i < seeds(240, 48); i++) {
      const { g } = at(i, DS_NOW); if (!g) continue;
      const { L, out } = drawn(g), n = out.length, d = out.slice(1).map((b, k) => b.w - out[k].w); ways.add(g.params.angle as number);
      expect(n, String(i)).toBeGreaterThanOrEqual(2); for (const b of out) expect(b.z - b.a, String(i)).toBeCloseTo(b.w, 6);
      expect(out[0].a).toBeCloseTo(0, 6); expect(out[n - 1].z).toBeCloseTo(L, 6);
      const up = d.every((x) => x >= -1e-9), down = d.every((x) => x <= 1e-9); expect(up || down, String(i)).toBe(true); dirs.add(up ? 'up' : 'down');
      for (let k = 1; k < n; k++) expect(out[k].a - out[k - 1].z, String(i)).toBeGreaterThanOrEqual(0.2 * (L / n) - 1e-6);
    }
    expect([...ways].sort((a, b) => a - b)).toEqual([0, 90]); expect(dirs.size).toBe(2);
  });
  test('a design kept from before draws as it did, cut by its box; only a new graphic seed changes that', () => {
    let cut = 0; const { [DS_SECOND.graphic]: _, ...three } = DS_NOW;
    for (let i = 0; i < 24; i++) { const { s, g } = at(i, three); if (!g) continue; expect(g.params.whole).toBeUndefined(); if (drawn(g).out.some((b) => b.z - b.a < b.w - 0.01)) cut++; expect(reroll(s, 'layout').params[DS_SECOND.graphic]).toBeUndefined(); expect(reroll(s, 'graphic').params[DS_SECOND.graphic]).toBe(2); }
    expect(cut).toBeGreaterThan(0);
  });
});

describe('RS-16: a count of the graded grid set by hand stays (spec 8.14)', () => {
  const at = (i: number, cols: number | null, params: Spec['params'] = DS_NOW) => { const s: Spec = { ...ds(i, {}, { motif: 'gradgrid' }), params: { ...params, ...(cols === null ? {} : { 'g.gradgrid.cols': cols }) } }, S = sc(s); return { s, S, g: S.items.find((q): q is GraphicItem => q.kind === 'graphic' && q.name === 'gradgrid') }; };
  test('a new design draws the count that was set, in whole cells inside its field; in a field too low for them they are as high as the field', () => {
    let low = 0;
    for (let i = 0; i < seeds(240, 60); i++) for (const cols of [4, 7]) {
      const { s, S, g } = at(i, cols), free = at(i, null).g; if (!g || !free) continue;
      expect(g.params.cols, String(i)).toBe(cols);
      const rows = g.box.h / (g.box.w / cols); expect(rows, String(i)).toBeCloseTo(Math.round(rows), 6); expect(rows).toBeGreaterThan(0.99);
      // from the same corner as the free one, and inside its field
      expect([g.box.x, g.box.y]).toEqual([free.box.x, free.box.y]); expect(g.box.w).toBeLessThanOrEqual(free.box.w + 1e-6);
      if (g.box.w < free.box.w - 0.01) { low++; expect(Math.round(rows)).toBe(1); }
      expect([...check(S), ...fieldFailures(s, S)], JSON.stringify(s)).toEqual([]);
    }
    expect(low, 'a field too low for a whole row was met').toBeGreaterThan(0);
  });
  test('a design kept from before draws as it did, with the count that its field raised; a new graphic seed brings the key', () => {
    let raised = 0; const { [DS_SECOND.count]: _, ...before } = DS_NOW;
    for (let i = 0; i < 60; i++) { const { s, g } = at(i, 4, before); if (!g) continue; if (g.params.cols !== 4) raised++; expect(reroll(s, 'layout').params[DS_SECOND.count]).toBeUndefined(); expect(reroll(s, 'graphic').params[DS_SECOND.count]).toBe(2); }
    expect(raised).toBeGreaterThan(0);
  });
});

describe('RSTR-8: the second draw (spec 8.14)', () => {
  const PIXEL = ['Silkscreen', 'Tiny5', 'Jersey 10', 'Pixelify Sans'], keys = Object.values(DS_SECOND), marks = (s: Spec) => keys.filter((k) => s.params[k] === 2), MOOD = { mood: 'geometric', energy: 'bold' } as const;
  const kept = (i: number, pick: Partial<Spec['pick']> = {}): Spec => ({ ...ds(i, {}, pick), params: {} });
  test('a pixel face in about one design of ten, the condensed and square grotesques first; the shares make 100', () => {
    expect(PAIRINGS.destijl.reduce((a, p) => a + p.share!, 0)).toBeCloseTo(100, 9);
    const n: Record<string, number> = {}; for (let i = 0; i < 1000; i++) { const f = choosePairing(ds(i)).display.family; n[f] = (n[f] ?? 0) + 1; }
    const pixel = PIXEL.reduce((a, f) => a + (n[f] ?? 0), 0); expect(pixel).toBeGreaterThanOrEqual(70); expect(pixel).toBeLessThanOrEqual(130);
    expect(Object.keys(n).length).toBe(12); expect(Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([f]) => f).sort()).toEqual(['Big Shoulders Display', 'Rajdhani', 'Squada One', 'Teko', 'Unica One']);
    expect(n['Big Shoulders Display']).toBeGreaterThan(n['Unica One']);
    expect(byShare(PAIRINGS.destijl, 0).id).toBe('ds-silkscreen'); expect(byShare(PAIRINGS.destijl, 1 - 1e-12).id).toBe('ds-big-shoulders');
  });
  test('under a mood it draws from its own eight, at each energy; the five offered are its own, the first the one drawn; no mood moves no colour', () => {
    const own = DESTIJL.map((p) => p.id), seen = new Set<string>();
    for (const energy of ['soft', 'bold', 'wild'] as const) for (let i = 0; i < 300; i++) { const s = ds(i, {}, { ...MOOD, energy }), id = choosePalette(s).id, chips = chipsFor(s).map((c) => c.id); seen.add(id); expect(own).toContain(id); expect(chips[0]).toBe(id); expect(new Set(chips).size).toBe(5); expect(chips.every((c) => own.includes(c))).toBe(true); expect(choosePalette(ds(i)).id).toBe(id); }
    expect(seen.size).toBe(8);
    const s = ds(3, {}, MOOD); expect(pinPalette(s).pick.palette).toBe(choosePalette(s).id); expect(choosePalette({ ...pinPalette(s), style: 'swiss' }).id).toBe(choosePalette(s).id);
  });
  test('a design kept from before stays as it is; each facet that gets a new seed draws the new way, and no other', () => {
    const old = kept(5, MOOD), same = (a: Spec, b: Spec) => { expect(choosePalette(b).id).toBe(choosePalette(a).id); expect(choosePairing(b).id).toBe(choosePairing(a).id); };
    expect(markDraws(old, old)).toEqual(old); same(old, reroll(old, 'graphic')); expect(marks(reroll(old, 'graphic'))).toEqual([DS_SECOND.graphic, DS_SECOND.count]);
    expect(marks(reroll(old, 'type'))).toEqual([DS_SECOND.type]); expect(choosePalette(reroll(old, 'type')).id).toBe(choosePalette(old).id);
    expect(marks(reroll(old, 'colour'))).toEqual([DS_SECOND.colour]); expect(choosePairing(reroll(old, 'colour')).id).toBe(choosePairing(old).id);
    for (const f of ['type', 'colour'] as const) { const s = shuffle({ ...old, pick: { ...old.pick, mood: null } }, { ...NO_LOCKS, [f]: true }); expect(marks(s)).not.toContain(DS_SECOND[f]); expect(marks(s).length).toBe(4); }
    // what a design has it keeps (review RSTR-8 S4): New graphic, a new energy or a logo take no mark away
    const now = ds(5, {}, MOOD); for (const s of [reroll(now, 'graphic'), reroll(now, 'type'), withEnergy(now, 'wild'), withMood(now, 'geometric')]) if (s.style === 'destijl') expect(marks(s)).toEqual(keys);
    for (const f of ['layout', 'type', 'colour'] as const) { const one: Spec = { ...now, params: { [DS_SECOND[f]]: 2 } }; expect(marks(reroll(one, 'graphic'))).toEqual([DS_SECOND[f], DS_SECOND.graphic, DS_SECOND.count]); }
    // the first mood of a kept design gives it new colours, and only them
    const plain = kept(5), first = markDraws(plain, { ...plain, pick: { ...plain.pick, ...MOOD } }); expect(marks(first)).toEqual([DS_SECOND.colour]);
    // an energy brings no other palette to the new draw, so it takes away none that is picked (S1)
    const held = { ...now, pick: { ...now.pick, palette: 'destijl-leck' } }; expect(withEnergy(held, 'soft').pick).toEqual({ ...held.pick, energy: 'soft' });
    const locked = shuffle(old, { layout: false, colour: true, graphic: false, type: true }); expect(choosePalette(locked).id).toBe(choosePalette(old).id);
  });
  test('a design that becomes De Stijl has every mark, by its tile, a mood or a shuffle; one of another style has none', () => {
    const swiss = defaultSpec(seedSet(2)); expect(marks(withStyle(swiss, 'destijl'))).toEqual(keys); expect(Object.keys(withStyle(withStyle(swiss, 'destijl'), 'swiss').params)).toEqual([]);
    let s = withMood(newDesign(seedSet(1)), 'geometric'), k = 1, hits = 0;
    for (let i = 0; i < 400; i++) { s = shuffle(s, NO_LOCKS, () => ++k * 7919); if (s.style === 'destijl') { hits++; expect(marks(s)).toEqual(keys); } else expect(marks(s)).toEqual([]); }
    // and by the tile of a mood alone
    let tiles = 0; for (let i = 0; i < 200; i++) { const t = withMood(defaultSpec(seedSet(i)), 'geometric'); if (t.style === 'destijl') { tiles++; expect(marks(t)).toEqual(keys); } } expect(tiles).toBeGreaterThan(5);
    expect(hits).toBeGreaterThan(10); expect(secondDraw({ style: 'swiss', params: DS_NOW }, 'type')).toBe(false);
  });
  test('no subhead of three words or more stands one word to a line', () => {
    let ones = 0, was = 0;
    const count = (s: Spec) => sc(s).items.some((q) => q.kind === 'text' && q.slot === 'subtitle' && q.runs.length >= 3 && q.runs.every((x) => !/\s/.test(x.s.trim())));
    for (let i = 0; i < 160; i++) { if (count(ds(i))) ones++; if (count(kept(i))) was++; }
    expect(was).toBeGreaterThan(0); expect(ones).toBe(0);
  });
  test('the quick look at a long title says what the wrapping says, whatever a person types', () => {
    const r = rng(77), one = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)], bits = ['SIGNAL', 'and', 'I', 'noise', 'Donaudampfschiff', '東京', '夜', 'の', '—', 'x', 'é', '1/2'], gaps = [' ', ' ', ' ', '   ', '\u00a0', '\n', '\t', '\u3000', '-', ' '.repeat(30)];
    const L = (v: string) => ({ id: 't', level: 'headline', v, on: true, pos: null }) as unknown as Parameters<typeof titleDepth>[0]; let no = 0, yes = 0;
    for (let i = 0; i < seeds(60000, 12000); i++) { const n = 1 + Math.floor(r() * 14); let v = ''; for (let j = 0; j < n; j++) v += one(bits) + one(gaps); const px = 22 + r() * 90, w = 60 + r() * 900, most = one([4, 4, 6]), slow = titleDepth(L(v), px, w, most, false); if (titleDepth(L(v), px, w, most) !== slow) expect([v, px, w, most, 'quick']).toEqual([v, px, w, most, 'slow']); if (slow === null) no++; else yes++; }
    expect(Math.min(no, yes)).toBeGreaterThan(1000);
    // just at the edge: four lines that are full, with their spaces
    for (let k = 1; k < 40; k++) { const v = Array(4).fill('I'.repeat(k)).join(' '); for (let w = 20; w < 900; w += 7) expect(titleDepth(L(v), 40, w)).toBe(titleDepth(L(v), 40, w, 4, false)); }
  });
  test('the title is not made small to fill its field; every layout comes as often as in the first draw, for a long Japanese title too', () => {
    const jp = (s: Spec): Spec => ({ ...s, text: s.text.map((l) => (l.level === 'headline' ? { ...l, v: '東京の夜の長い散歩です' } : l)) }), px = (s: Spec) => (sc(s).items.find((x): x is TextItem => x.kind === 'text' && x.slot === 'title')!).px;
    const mid = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1], n = seeds(240, 80), a: number[] = [], b: number[] = []; let same = 0;
    for (let i = 0; i < n; i++) { const s = jp(ds(i)), k = jp(kept(i)); a.push(px(s)); b.push(px(k)); if (sc(s).frame === sc(k).frame) same++; expect(sc(ds(i)).frame).toBe(sc(kept(i)).frame); }
    expect(mid(a)).toBeGreaterThan(mid(b)); expect(same / n).toBeGreaterThan(0.8);
  });
  test('less empty paper than the first draw left, under the title and in any field', () => {
    const bare = (s: Spec) => { const S = sc(s), f = S.fields!.find((q) => q.lead)!; return S.items.some((q) => q.kind === 'text' && q.slot === 'title' && q.xf) ? 0 : ((f.r.y + f.r.h - Math.max(...S.items.filter((q): q is TextItem => q.kind === 'text' && f.lids.includes(q.lid!)).flatMap((q) => q.quad.map((p) => p[1])))) * f.r.w) / (S.w * S.h); };
    let now = 0, was = 0; const n = seeds(400, 160); for (let i = 0; i < n; i++) { if (bare(ds(i)) > 0.2) now++; if (bare(kept(i)) > 0.2) was++; }
    expect(now).toBeLessThan(was); expect(now / n).toBeLessThanOrEqual(0.05);
    const hole = (s: Spec) => { const S = sc(s); return S.fields!.some((f) => { if (f.kind !== 'ground' || f.lead || (f.hold !== 'text' && f.hold !== 'none')) return false; const foot = Math.max(f.r.y, ...S.items.filter((q): q is TextItem => q.kind === 'text' && f.lids.includes(q.lid!)).flatMap((q) => q.quad.map((p) => p[1]))); return ((f.r.y + f.r.h - foot) * f.r.w) / (S.w * S.h) > 0.2; }); };
    let h1 = 0, h0 = 0; for (let i = 0; i < n; i++) { if (hole(ds(i))) h1++; if (hole(kept(i))) h0++; } if (process.env.DS_PRINT) console.error('bare', now, was, 'other fields', h1, h0, 'of', n); expect(h1).toBeLessThan(h0);
  });
});
