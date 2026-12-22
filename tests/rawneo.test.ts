/**
 * Row R27 (Brutalist: Raw and Neo; spec 8.3). The Done-when lines tested on the stub measure: each new dialect's three
 * layouts through 9.2 in every format and mode with and without a photo and with 1, 3 and 8 title words; each dialect alone
 * through the 60-shuffle test and Brutalist through the variety tests counting all three; 9.3 with the dialect unpinned;
 * the dialects' shares in 600 unpinned shuffles; Raw's title, sizes, table borders and accent; Neo's cards, shadows,
 * corners and text; Heavy and Raw in ground, ink and one accent; eight layers of every level in each dialect; each
 * dialect's default pairing from the core fonts. The Dialect control in the app is tested in the browser
 * (tools/appcheck.py, run by `npm run smoke`).
 */
import { beforeAll, describe, expect, test } from 'vitest';
import { choosePairing, choosePalette, resolvePairing, solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { check } from '../src/engine/invariants';
import { runIndependence, runInvariants, runLayers, runVariety, shuffleSeeds, textVariants, varietyBase } from '../src/engine/proof';
import { defaultSpec, type Dialect, type Spec } from '../src/engine/spec';
import { STYLES } from '../src/engine/styles';
import { BRUTAL_ALL_LAYOUTS, BRUTAL_LAYOUTS_OF, brutalDialectOf } from '../src/engine/parts/layout/brutal';
import { NEO_GRAPHICS, RAW_GRAPHICS } from '../src/engine/parts/graphics/brutal-dialects';
import { BRUTAL_GRAPHICS } from '../src/engine/parts/graphics/brutal';
import { registerPhoto, testPhoto } from '../src/engine/photo';
import { FORMAT_LIST } from '../src/engine/formats';
import { contains, overlaps, rectQuad } from '../src/engine/geom';
import { runInk } from '../src/engine/items';
import { CORE_FONTS, defaultPairing, faceKey, facesOf, isCoreFace, PAIRINGS } from '../src/data/pairings';
import type { Item, RectItem, Scene, TextItem } from '../src/engine/scene';
import { contrast, mixOf, type Mix } from '../src/engine/colour';
import { floor, FULL, seeds, some } from './tier';

beforeAll(() => { registerPhoto(testPhoto('test-portrait', 3000, 4000, 7)); });

const DIALECTS: Dialect[] = ['heavy', 'raw', 'neo'];
const NEW: Dialect[] = ['raw', 'neo'];
const brutal = (i: number, dialect: Dialect | null, base = 0x2727): Spec => {
  const s = defaultSpec(shuffleSeeds(i, base));
  s.style = 'brutal'; s.format = FORMAT_LIST[i % 4]; s.mode = Math.floor(i / 4) % 2 ? 'dark' : 'light'; s.pick.dialect = dialect;
  return s;
};
const texts = (sc: Scene) => sc.items.filter((i): i is TextItem => i.kind === 'text');
const rects = (sc: Scene) => sc.items.filter((i): i is RectItem => i.kind === 'rect');
const show = (fs: unknown[]) => fs.slice(0, 3).map((f) => JSON.stringify(f)).join('\n');

describe('the two dialects\' layouts through 9.2 (spec 8.3, 9.2)', () => {
  test('18 layouts: Heavy\'s twelve and three in Raw and in Neo; each layout names its dialect', () => {
    expect(BRUTAL_ALL_LAYOUTS).toHaveLength(18);
    for (const d of NEW) expect(BRUTAL_LAYOUTS_OF[d], d).toHaveLength(3);
    for (const d of DIALECTS) for (const l of BRUTAL_LAYOUTS_OF[d]!) expect(brutalDialectOf({ ...defaultSpec(), style: 'brutal', pick: { ...defaultSpec().pick, layout: l, dialect: d === 'heavy' ? 'neo' : 'heavy' } }), l).toBe(d);
  });
  for (const d of NEW) for (const layout of BRUTAL_LAYOUTS_OF[d]!) {
    test(`${d} ${layout}: 9.2 over 200 seeds in every format and mode, with and without a photo, with 1, 3 and 8 title words`, () => {
      for (const photo of [null, { id: 'test-portrait', treatment: null, place: null }]) {
        const r = runInvariants(stubMeasure, { styles: ['brutal'], n: seeds(200), variants: 'cycle', pick: { layout, dialect: d }, ...(photo ? { photo } : {}) });
        expect(r.count).toBe(seeds(200) * 4 * 2);
        expect(r.failures.slice(0, 2), `${layout} ${photo ? 'with' : 'without'} a photo`).toEqual([]);
        // review R27 M2: none (the stub gives 0; smoke demands 0 unpinned with the real fonts)
        expect(r.fallbacks, `${layout} fallbacks`).toBe(0);
      }
    }, 900000);
  }
});

describe('variety (spec 8.0, 8.3)', () => {
  test('each dialect alone passes the 60-shuffle test in 10 windows per format and shows its whole lists in 300', () => {
    // at small each dialect in one format of the four, a different one each, and no further window
    for (const d of DIALECTS) for (const f of some(['1:1', '3:4', '9:16', 'A'] as const, 4, DIALECTS.indexOf(d))) {
      const v = runVariety(stubMeasure, 'brutal', f, seeds(300, 60), undefined, { dialect: d });
      console.log(`variety brutal ${d} ${f} (stub): repeats in 60 ${v.repeats60}; missing ${JSON.stringify(v.missing)}; top layout ${v.top.layout} ${(v.top.share * 100).toFixed(0)}%`);
      expect(v.pass.sixty, `${d} ${f}`).toBe(true);
      if (FULL) expect(v.missing, `${d} ${f}`).toEqual({ layouts: [], graphics: [], palettes: [], pairings: [] });
      // review R27 S6: each of a dialect's layouts is drawn one in three; through Shuffle's repeat guard none takes over 45%
      if (FULL && d !== 'heavy') expect(v.top.share, `${d} ${f}: ${JSON.stringify(v.shares)}`).toBeLessThanOrEqual(0.45);
      for (let w = 0; w < seeds(10, 0); w++) expect(runVariety(stubMeasure, 'brutal', f, 60, undefined, { dialect: d }, { base: varietyBase(f, w + 41) }).repeats60, `${d} ${f} window ${w}`).toBe(0);
    }
  }, 1800000);
  test('Brutalist unpinned passes the three variety tests counting all three dialects', () => {
    for (const f of some(['1:1', '3:4', '9:16', 'A'] as const, 4)) {
      const v = runVariety(stubMeasure, 'brutal', f, seeds(300, 60));
      console.log(`variety brutal any ${f} (stub): repeats ${v.repeats60}; missing ${JSON.stringify(v.missing)}; top ${v.top.layout} ${(v.top.share * 100).toFixed(0)}%`);
      expect(v.pass.sixty).toBe(true);
      if (FULL) expect(v.missing).toEqual({ layouts: [], graphics: [], palettes: [], pairings: [] });
      if (FULL) expect(v.top.share).toBeLessThanOrEqual(0.25);
    }
  }, 900000);
  test('the dialects\' lists: Raw 13 and Neo 15 of the Brutalist list, Heavy every one', () => {
    const g = STYLES.brutal.parts.graphics;
    expect(g.vocabOf!.raw).toEqual(RAW_GRAPHICS);
    expect(g.vocabOf!.neo).toEqual(NEO_GRAPHICS);
    expect(g.vocabOf!.heavy).toEqual(BRUTAL_GRAPHICS);
    for (const n of [...RAW_GRAPHICS, ...NEO_GRAPHICS]) expect(BRUTAL_GRAPHICS).toContain(n);
    expect(RAW_GRAPHICS).toHaveLength(13);
    expect(NEO_GRAPHICS).toHaveLength(15);
  });
  test('in 600 unpinned shuffles the dialects fall within 6 points of 50, 25 and 25 in 100, and each draws its own layouts', () => {
    const n: Record<string, number> = {};
    for (let i = 0; i < seeds(600, 40); i++) {
      const s = brutal(i, null, 0x600d), sc = solve(s, stubMeasure).scene, d = brutalDialectOf(s);
      n[d] = (n[d] ?? 0) + 1;
      expect(BRUTAL_LAYOUTS_OF[d], `${d} drew ${sc.frame}`).toContain(sc.frame);
    }
    console.log('brutal dialects in 600 unpinned shuffles:', JSON.stringify(n));
    const want: Record<string, number> = { heavy: 50, raw: 25, neo: 25 };
    if (FULL) for (const d of DIALECTS) expect(Math.abs((100 * (n[d] ?? 0)) / 600 - want[d]), `${d}: ${n[d]} of 600`).toBeLessThanOrEqual(6);
  }, 600000);
});

describe('9.3 with the dialect unpinned', () => {
  test('changing the layout seed changes neither the palette nor the pairing; the colour and type seeds move no box', () => {
    const ds = new Set<string>();
    for (let i = 0; i < seeds(200, 12); i++) {
      const s = brutal(i, null, 0x9393), sc = solve(s, stubMeasure).scene;
      ds.add(brutalDialectOf(s));
      for (const salt of [1, 2, 3]) {
        const t = structuredClone(s);
        t.seeds.layout = (s.seeds.layout * 31 + salt * 7919) >>> 0;
        const sc2 = solve(t, stubMeasure).scene;
        expect([sc2.palette, sc2.pairing], JSON.stringify(t.seeds)).toEqual([sc.palette, sc.pairing]);
        ds.add(brutalDialectOf(t));
      }
    }
    expect([...ds].sort()).toEqual([...DIALECTS].sort());
    const r = runIndependence(stubMeasure, { styles: ['brutal'], n: seeds(120, 2), variants: 'cycle' });
    expect(r.failures.slice(0, 3)).toEqual([]);
    for (const d of NEW) {
      const q = runIndependence(stubMeasure, { styles: ['brutal'], n: seeds(60, 1), variants: 'cycle', pick: { dialect: d } });
      expect(q.failures.slice(0, 3), d).toEqual([]);
    }
  }, 900000);
});

const N = seeds(300, 40);
const designs = (d: Dialect, base: number) => Array.from({ length: N }, (_, i) => { const s = brutal(i, d, base); s.marks = 'off'; return { s, sc: solve(s, stubMeasure).scene }; });
/** Every colour an item names: what it paints with (a graphic's colours and fills, a rect's fill, outline and shadow, a text's fill, ink, outline, echoes). */
function colours(it: Item): string[] {
  if (it.kind === 'graphic') return [...Object.values(it.colours), ...it.fills, ...(it.plate ? [it.plate] : [])];
  if (it.kind === 'rect') return [typeof it.fill === 'string' ? it.fill : '', it.stroke?.colour ?? '', it.shadow?.fill ?? ''].filter(Boolean);
  return [typeof it.fill === 'string' ? it.fill : '', ...it.ink, ...(it.stroke && typeof it.stroke.paint === 'string' ? [it.stroke.paint] : []), ...(it.echoes ?? []).map((e) => (typeof e.paint === 'string' ? e.paint : ''))].filter(Boolean);
}

describe('Raw (spec 8.3)', () => {
  test('the title is in the plain face and not stretched; nothing else is larger than a quarter of the title\'s size', () => {
    let n = 0;
    for (const { s, sc } of designs('raw', 0x7a40)) {
      const T = choosePairing(s), face = T.plainBold ?? T.plain!;
      const ts = texts(sc).filter((t) => t.slot === 'title' && !t.extra);
      if (!ts.length || sc.layout === 'fallback') continue;
      n++;
      for (const t of ts) {
        expect([t.font.family, t.font.weight], sc.frame).toEqual([face.family, face.weight]);
        for (const r of t.runs) expect([r.sx ?? 1, r.sy ?? 1]).toEqual([1, 1]);
      }
      const big = Math.max(...ts.map((t) => t.px));
      for (const t of texts(sc)) if (t.slot !== 'title') expect(t.px, `${t.slot}.${t.part} ${sc.frame} ${JSON.stringify(s.seeds)}`).toBeLessThanOrEqual(big / 4 + 1e-6);
    }
    expect(n).toBeGreaterThan(floor(200));
  }, 300000);
  test('with a photo, the accent is on two items at most; the plates under text over the photo do not count (spec 8.3, 8.9; review R27 M3)', () => {
    let some = 0, plated = 0;
    for (let i = 0; i < N; i++) {
      const s = brutal(i, 'raw', 0x7a43);
      s.marks = 'off'; s.photo = { id: 'test-portrait', treatment: null, place: null };
      const sc = solve(s, stubMeasure).scene, P = choosePalette(s);
      if (P.accent === P.ink || P.accent === P.ground) continue;
      const hit = sc.items.filter((it) => !(it.kind === 'graphic' && it.name === 'photo') && !(it.kind === 'rect' && it.plate) && colours(it).includes(P.accent));
      expect(hit.length, `${sc.frame} ${JSON.stringify(s.seeds)}`).toBeLessThanOrEqual(2);
      if (hit.length) some++;
      if (sc.items.some((it) => it.kind === 'rect' && it.plate)) plated++;
    }
    console.log(`raw with a photo: ${some} designs with the accent, ${plated} with plates`);
    expect(some).toBeGreaterThan(floor(30));
  }, 300000);
  test('every table cell has its border in the Scene (2 to 6 px); the accent is on two items at most', () => {
    let tables = 0, some = 0;
    for (const { s, sc } of designs('raw', 0x7a41)) {
      const P = choosePalette(s);
      const lead = texts(sc).filter((t) => t.slot === 'info' && !t.extra);
      if (lead.length) {
        tables++;
        // every label and value sits in a bordered cell
        const cells = rects(sc).filter((r) => r.part === 'cell');
        for (const t of lead) {
          const cell = cells.find((r) => contains(r.quad, t.quad));
          expect(cell, `${t.part} ${sc.frame} ${JSON.stringify(s.seeds)}`).toBeDefined();
          expect(cell!.stroke!.width).toBeGreaterThanOrEqual(2);
          expect(cell!.stroke!.width).toBeLessThanOrEqual(6);
          expect(cell!.stroke!.colour).toBe(P.ink);
        }
        const pairs = Math.max(...lead.map((t) => Number(t.part.replace(/\D/g, '')))) + 1;
        expect(cells.length, sc.frame).toBeGreaterThanOrEqual(2 * pairs);
      }
      if (P.accent === P.ink || P.accent === P.ground) continue;
      const hit = sc.items.filter((it) => colours(it).includes(P.accent));
      expect(hit.length, `${sc.frame} ${JSON.stringify(s.seeds)}: ${hit.map((h) => (h.kind === 'graphic' ? h.name : h.kind + ' ' + (h.kind === 'rect' ? h.part : ''))).join(', ')}`).toBeLessThanOrEqual(2);
      if (hit.length) some++;
    }
    expect(tables).toBeGreaterThan(floor(100));
    expect(some).toBeGreaterThan(floor(50));
  }, 300000);
  test('no tilt; a quarter turn about one roll in six; an underline about one roll in three', () => {
    let q = 0, u = 0, t = 0;
    for (const { sc } of designs('raw', 0x7a42)) {
      expect(sc.transform).not.toBe('tilt');
      if (sc.transform === 'quarter') q++;
      // (`clash` sets its title as one huge word and the rest at text size: no underline there)
      if (sc.frame !== 'clash' && texts(sc).some((x) => x.slot === 'title')) { t++; if (rects(sc).some((r) => r.part === 'underline')) u++; }
    }
    if (FULL) expect(Math.abs(q / N - 1 / 6)).toBeLessThan(0.06);
    if (FULL) expect(Math.abs(u / t - 1 / 3)).toBeLessThan(0.08);
  }, 300000);
});

describe('Neo (spec 8.3)', () => {
  test('every card has an outline and a shadow; one offset per design, flat ink; no card turned on its own; only the pill is rounded; text never under a card', () => {
    let cards = 0, pills = 0;
    const offsets = new Set<string>();
    for (const { s, sc } of designs('neo', 0x7e01)) {
      const P = choosePalette(s), cs = rects(sc).filter((r) => r.part === 'card' || r.part === 'pill');
      cards += cs.length;
      const off = new Set(cs.map((r) => `${r.shadow?.dx},${r.shadow?.dy}`));
      expect(off.size, `${sc.frame} ${JSON.stringify(s.seeds)}`).toBeLessThanOrEqual(1);
      for (const r of cs) {
        expect(r.stroke, sc.frame).toBeDefined();
        // review bundle 10 S2: the ink, or the ground where the ink is within 3:1 (tested below)
        expect([P.ink, P.ground]).toContain(r.stroke!.colour);
        expect(r.stroke!.width).toBeGreaterThan(0);
        expect(r.shadow, sc.frame).toBeDefined();
        expect([P.ink, P.ground]).toContain(r.shadow!.fill);
        expect(Math.abs(r.shadow!.dx)).toBeGreaterThanOrEqual(10);
        expect(Math.abs(r.shadow!.dx)).toBeLessThanOrEqual(28);
        expect(r.shadow!.dy).toBe(Math.abs(r.shadow!.dx));
        offsets.add(`${r.shadow!.dx}`);
        if (r.part === 'pill') pills++;
      }
      // no card turned on its own: every card shares the composition's one transform
      expect(new Set(cs.map((r) => JSON.stringify(r.xf ?? null))).size, sc.frame).toBeLessThanOrEqual(1);
      // the only rounded item is the pill
      for (const r of rects(sc)) if (r.round) expect(r.part).toBe('pill');
      // one outline weight per design, and the thinner second weight for small things
      expect(new Set(cs.map((r) => r.stroke!.width)).size, sc.frame).toBeLessThanOrEqual(2);
      // text never under a card: the last card (or shadow) over a text item holds the whole of it
      const items = sc.items;
      items.forEach((t, i) => {
        if (t.kind !== 'text') return;
        let top: RectItem | null = null;
        for (let j = items.length - 1; j >= 0; j--) {
          const r = items[j];
          if (r.kind !== 'rect' || (r.part !== 'card' && r.part !== 'pill')) continue;
          if (r.shadowQuad && overlaps(r.shadowQuad, t.quad) && !overlaps(r.quad, t.quad)) { top = r; break; }
          if (overlaps(r.quad, t.quad)) { top = r; break; }
        }
        if (top) expect(contains(top.quad, t.quad), `${t.slot}.${t.part} ${sc.frame} ${JSON.stringify(s.seeds)}`).toBe(true);
      });
    }
    expect(cards).toBeGreaterThan(N * 2);
    expect(pills).toBeGreaterThan(floor(30));
    expect(offsets.size).toBeGreaterThan(floor(10));
  }, 300000);
  test('cards: three to six cards, the title\'s the largest; the billboard\'s title outlined with an echo in ink', () => {
    let cardsN = 0, bills = 0, echoed = 0;
    for (const { s, sc } of designs('neo', 0x7e02)) {
      const cs = rects(sc).filter((r) => r.part === 'card' || r.part === 'pill');
      if (sc.frame === 'cards' && sc.layout !== 'fallback') {
        cardsN++;
        expect(cs.length, JSON.stringify(s.seeds)).toBeGreaterThanOrEqual(3);
        expect(cs.length).toBeLessThanOrEqual(6);
        const title = texts(sc).find((t) => t.slot === 'title' && !t.extra);
        if (title) {
          const own = cs.find((r) => contains(r.quad, title.quad))!;
          for (const r of cs) expect(r.r.w * r.r.h).toBeLessThanOrEqual(own.r.w * own.r.h + 1e-6);
        }
      }
      if (sc.frame === 'billboard') {
        const ts = texts(sc).filter((t) => t.slot === 'title' && !t.extra);
        if (!ts.length) continue;
        bills++;
        for (const t of ts) { expect(t.stroke).toBeDefined(); expect([choosePalette(s).ink, choosePalette(s).ground]).toContain(t.echoes?.[0]?.paint); }
        // review R27 M3: the echo is offset as the cards' shadows are (one offset per design)
        for (const t of ts) for (const r of cs) expect({ dx: t.echoes![0].dx, dy: t.echoes![0].dy }, JSON.stringify(s.seeds)).toEqual({ dx: r.shadow!.dx, dy: r.shadow!.dy });
        if (cs.length) echoed++;
      }
    }
    expect(cardsN).toBeGreaterThan(floor(50));
    expect(bills).toBeGreaterThan(floor(50));
    expect(echoed).toBeGreaterThan(floor(30));
  }, 300000);
  // review bundle 10 S2: an ink close to the accent (Link, Blackout, Klein, Terminal, Acid dark) lost the outlines and shadows
  test('every card\'s outline and window bar reach 3:1 on its fill and every shadow and echo 3:1 on the field under it', () => {
    let seen = 0, swapped = 0;
    for (const { s, sc } of designs('neo', 0x7e10)) {
      const P = choosePalette(s), field = sc.frame === 'billboard' ? P.accent : P.ground;
      const items = sc.items;
      items.forEach((r, i) => {
        if (r.kind !== 'rect') return;
        if (r.part === 'card' || r.part === 'pill') {
          const fill = r.fill as string, at = `${sc.frame} ${r.part} fill ${fill} on ${field} (${JSON.stringify(s.seeds)})`;
          seen++;
          expect(contrast(r.stroke!.colour, fill), `outline ${r.stroke!.colour} ${at}`).toBeGreaterThanOrEqual(3);
          expect(contrast(r.shadow!.fill, field), `shadow ${r.shadow!.fill} ${at}`).toBeGreaterThanOrEqual(3);
          if (r.stroke!.colour !== P.ink || r.shadow!.fill !== P.ink) swapped++;
        }
        if (r.part === 'winbar') {
          // the bar sits on the card drawn just before it
          const card = items.slice(0, i).reverse().find((x): x is RectItem => x.kind === 'rect' && x.part === 'card')!;
          expect(contrast(r.fill as string, card.fill as string), `winbar on ${card.fill as string} ${JSON.stringify(s.seeds)}`).toBeGreaterThanOrEqual(3);
        }
      });
      for (const t of texts(sc)) for (const e of t.echoes ?? []) if (sc.frame === 'billboard' && t.slot === 'title') expect(contrast(e.paint as string, P.accent), `echo on ${P.accent} ${JSON.stringify(s.seeds)}`).toBeGreaterThanOrEqual(3);
    }
    expect(seen).toBeGreaterThan(N * 2);
    expect(swapped).toBeGreaterThan(0);
  }, 300000);
  // review bundle 10 S1: with a leading of 0.92 a line's echo (10 to 28 px down) lay under the next line's letters
  test('on the billboard no title line\'s echo meets the next line\'s letters', () => {
    let pairs = 0;
    const variants = textVariants().filter((v) => v.name.startsWith('all-'));
    for (let i = 0; i < seeds(300, 40); i++) {
      // the billboard pinned, with one, three and eight title words (a long title is set small: the bundle's case)
      const s = brutal(i, 'neo', 0x7e11); s.marks = 'off'; s.pick.layout = 'billboard'; s.text = variants[i % 3].text;
      const sc = solve(s, stubMeasure).scene;
      if (sc.frame !== 'billboard') continue;
      const ls = texts(sc).filter((t) => t.slot === 'title' && !t.extra && /^line\d+$/.test(t.part ?? '')).sort((a, b) => a.runs[0].y - b.runs[0].y);
      for (let i = 0; i + 1 < ls.length; i++) {
        const a = ls[i], b = ls[i + 1], e = a.echoes![0];
        const ea = runInk(stubMeasure, a.font, a.size, a.tracking ?? 0, a.runs[0]), gb = runInk(stubMeasure, b.font, b.size, b.tracking ?? 0, b.runs[0]);
        const echo = { ...ea, x: ea.x + e.dx, y: ea.y + e.dy };
        pairs++;
        expect(overlaps(rectQuad(echo), rectQuad(gb)), `${a.runs[0].s} / ${b.runs[0].s} at ${a.size} px, echo ${e.dy} (${JSON.stringify(s.seeds)})`).toBe(false);
      }
    }
    expect(pairs).toBeGreaterThan(floor(100));
  }, 300000);
  test('no quarter turn; a tilt of the whole about one roll in six', () => {
    let t = 0;
    for (const { sc } of designs('neo', 0x7e03)) { expect(sc.transform).not.toBe('quarter'); if (sc.transform === 'tilt') t++; }
    if (FULL) expect(Math.abs(t / N - 1 / 6)).toBeLessThan(0.06);
  }, 300000);
});

/** The colours an item mixes from `own` by its recorded recipes (`mixed`), recomputed; a recipe may name a colour mixed by another. */
function mixedFrom(it: Item, own: Set<string>): Set<string> {
  const ok = new Set(own), lc = (x: string) => x.toLowerCase();
  const recipes: [string, Mix][] = it.kind === 'graphic' ? Object.entries(it.mixed ?? {}).map(([k, m]) => [it.colours[k] ?? '', m]) : it.mixed ? [[typeof it.fill === 'string' ? it.fill : '', it.mixed.fill]] : [];
  for (let more = true; more;) {
    more = false;
    for (const [c, m] of recipes) {
      if (!c || ok.has(lc(c)) || ![m.a, m.b, ...(m.c ? [m.c] : [])].every((x) => ok.has(lc(x)))) continue;
      if (lc(mixOf(m)) === lc(c)) { ok.add(lc(c)); more = true; }
    }
  }
  for (const x of own) ok.delete(x);
  return ok;
}

describe('colour (spec 8.3: two colours and one accent bind Heavy and Raw)', () => {
  test('Heavy and Raw designs paint with the ground, the ink and the accent only (steps mixed from them are recorded as mixed)', () => {
    for (const d of ['heavy', 'raw'] as Dialect[]) for (const { s, sc } of designs(d, 0xc010)) {
      const P = choosePalette(s), own = new Set([P.ground, P.ink, P.accent].map((x) => x.toLowerCase()));
      for (const it of sc.items) {
        if (it.kind === 'graphic' && (it.name === 'photo' || it.layer === 'mark')) continue;
        // review R27 M3: a mixed colour passes only where it is mixed from the ground, the ink and the accent (or from a
        // colour mixed from them), recomputed from its recipe
        const mixed = mixedFrom(it, own);
        for (const c of colours(it)) if (!own.has(c.toLowerCase()) && !mixed.has(c.toLowerCase())) throw new Error(`${d} ${sc.frame} ${it.kind} ${it.kind === 'graphic' ? it.name : ''} paints ${c} (${JSON.stringify(s.seeds)})`);
      }
    }
  }, 300000);
});

const BRUTAL_CEILING = 0.12;
describe('text layers in each dialect (spec 8.6)', () => {
  for (const d of DIALECTS) test(`${d}: 1 to 8 layers of every level over 200 lists, 9.2 holds, every layer drawn or flagged, under ${BRUTAL_CEILING * 100}% flagged`, () => {
    const r = runLayers(stubMeasure, { styles: ['brutal'], n: seeds(200, 32), dialect: d });
    console.log(`layers brutal ${d} (stub): ${r.flagged} of ${r.layers} flagged, ${r.fallbacks} fallbacks`);
    expect(r.failures, show(r.failures)).toEqual([]);
    expect(r.drawnOrFlagged).toEqual([]);
    if (FULL) expect(r.flagged / r.layers).toBeLessThan(BRUTAL_CEILING);
  }, 900000);
});

describe('fonts (spec 6)', () => {
  test('each dialect\'s default pairing draws offline from the core fonts', () => {
    const core = (p: { display: unknown }) => facesOf(p as never).every(isCoreFace);
    for (const d of DIALECTS) for (const layout of d === 'heavy' ? ['title-top', 'wall', 'cells'] : BRUTAL_LAYOUTS_OF[d]!) for (let i = 0; i < 8; i++) {
      const s = brutal(i, d, 0xf0f1);
      s.pick.layout = layout;
      const use = resolvePairing(s, core);
      const sc = solve(s, stubMeasure, use).scene;
      expect(sc.pairing).toBe(defaultPairing('brutal').id);
      expect(sc.faces.filter((k) => !CORE_FONTS.some((c) => faceKey(c) === k)), `${d} ${layout}`).toEqual([]);
      expect(check(sc), `${d} ${layout}`).toEqual([]);
    }
    for (const d of DIALECTS) {
      const s = brutal(0, d);
      s.pick.pairing = defaultPairing('brutal').id;
      expect(facesOf(choosePairing(s)).every(isCoreFace), d).toBe(true);
    }
  });
  test('Raw fetches the plain face and its bold, and only where Raw is drawn; a Scene measures no face it did not fetch', () => {
    const p = PAIRINGS.brutal.find((x) => x.plain && x.plainBold)!;
    const at = (d: Dialect) => { const s = brutal(1, d); s.pick.pairing = p.id; return new Set(facesOf(choosePairing(s)).map(faceKey)); };
    for (const f of [p.plain!, p.plainBold!]) expect(at('raw').has(faceKey(f))).toBe(true);
    for (const d of ['heavy', 'neo'] as Dialect[]) expect(at(d).has(faceKey(p.plainBold!)), d).toBe(false);
    for (const d of DIALECTS) for (let i = 0; i < 12; i++) {
      const s = brutal(i, d, 0xfe7d);
      s.pick.pairing = p.id;
      const sc = solve(s, stubMeasure).scene, fetched = new Set(facesOf(choosePairing(s)).map(faceKey));
      // (Heavy measures its band with the bundled core display faces, always loaded, never the pairing's: R8)
      expect(sc.faces.filter((k) => !fetched.has(k) && !CORE_FONTS.some((c) => faceKey(c) === k)), `${d} ${sc.frame}`).toEqual([]);
    }
  });
});

describe('review R27 fixes', () => {
  test('E1: a graphic picked on an unpinned Raw or Neo design keeps the dialect; one only Heavy lists draws Heavy', () => {
    const lists: Record<string, string[]> = { raw: RAW_GRAPHICS, neo: NEO_GRAPHICS };
    const seen: Record<string, number> = { raw: 0, neo: 0 };
    for (let i = 0; i < seeds(120, 40); i++) {
      const s = brutal(i, null, 0x5150), d = brutalDialectOf(s);
      if (d === 'heavy') continue;
      const sc = solve(s, stubMeasure).scene, g = sc.graphics[0];
      expect(BRUTAL_LAYOUTS_OF[d], `${d} drew ${sc.frame}`).toContain(sc.frame);
      if (g && lists[d].includes(g)) {
        const t = structuredClone(s);
        t.pick.motif = g;
        expect(brutalDialectOf(t), `${d} with ${g} picked`).toBe(d);
        expect(BRUTAL_LAYOUTS_OF[d], `${d} with ${g} picked drew ${solve(t, stubMeasure).scene.frame}`).toContain(solve(t, stubMeasure).scene.frame);
        seen[d]++;
      }
      // slab is Heavy's alone: picked, the design draws in Heavy
      const h = structuredClone(s);
      h.pick.motif = 'slab';
      expect(brutalDialectOf(h)).toBe('heavy');
      expect(BRUTAL_LAYOUTS_OF.heavy).toContain(solve(h, stubMeasure).scene.frame);
    }
    expect(seen.raw).toBeGreaterThan(floor(10));
    expect(seen.neo).toBeGreaterThan(floor(10));
  }, 300000);

  // a Raw or Neo design with a second headline layer (spec 8.6) set by the same setter as the lead
  const twoHeads = (i: number, d: Dialect): Spec => {
    const s = brutal(i, d, 0x5151);
    s.text = [
      { id: 't1', level: 'headline', v: 'Signal and noise', on: true, pos: null },
      { id: 't2', level: 'headline', v: 'Second headline', on: true, pos: null },
      { id: 't3', level: 'subhead', v: 'A modular identity system', on: true, pos: null },
    ];
    return s;
  };
  test('S1: a second headline\'s title lines are a group apart from the lead\'s, so rule 2 holds between them', () => {
    let n = 0;
    for (const d of NEW) for (let i = 0; i < 40; i++) {
      const sc = solve(twoHeads(i, d), stubMeasure).scene;
      const lead = texts(sc).filter((t) => t.slot === 'title' && !t.extra), extra = texts(sc).filter((t) => t.slot === 'title' && t.extra && t.group);
      if (!lead.length || !extra.length) continue;
      n++;
      for (const e of extra) for (const l of lead) expect(e.group, `${d} ${sc.frame}`).not.toBe(l.group);
      // the same item moved over the lead's first line: rule 2 must see it
      const moved = { ...extra[0], quad: lead[0].quad };
      const hand: Scene = { ...sc, items: [...sc.items, moved] };
      expect(check(hand, [2]).some((f) => f.rule === 2), `${d} ${sc.frame}`).toBe(true);
    }
    expect(n).toBeGreaterThan(floor(20));
  }, 300000);
  test('S1: in clash the rest of the title is held to rule 2 against the huge word', () => {
    let n = 0;
    for (let i = 0; i < seeds(60, 40); i++) {
      const s = brutal(i, 'raw', 0x5152);
      s.pick.layout = 'clash';
      const sc = solve(s, stubMeasure).scene, ts = texts(sc).filter((t) => t.slot === 'title' && !t.extra);
      const word = ts.find((t) => t.part === 'line0'), rest = ts.filter((t) => t.part !== 'line0');
      if (!word || !rest.length) continue;
      n++;
      for (const r of rest) expect(r.group).not.toBe(word.group);
    }
    expect(n).toBeGreaterThan(floor(20));
  }, 300000);
  test('M1: in clash the caption is a line of mono under a full-width rule', () => {
    let n = 0;
    for (let i = 0; i < seeds(60, 40); i++) {
      const s = brutal(i, 'raw', 0x5154);
      s.pick.layout = 'clash'; s.marks = 'off';
      const sc = solve(s, stubMeasure).scene, cap = texts(sc).find((t) => t.slot === 'caption' && !t.extra);
      if (!cap || sc.layout === 'fallback' || sc.transform !== 'none') continue;
      n++;
      const top = Math.min(...cap.quad.map((p) => p[1])), x0 = Math.min(...cap.quad.map((p) => p[0]));
      const rule = rects(sc).find((r) => r.part === 'rule' && r.r.y + r.r.h <= top + 0.5 && top - (r.r.y + r.r.h) < sc.w * 0.03 && r.r.x <= x0 + 0.5);
      expect(rule, JSON.stringify(s.seeds)).toBeDefined();
      expect(rule!.r.w).toBeGreaterThan(sc.w * 0.8);
    }
    expect(n).toBeGreaterThan(floor(30));
  }, 300000);
  test('S6: a billboard with the subtitle and the info both on draws a graphic card', () => {
    let n = 0, drawn = 0;
    for (let i = 0; i < seeds(200, 40); i++) {
      const s = brutal(i, 'neo', 0x5155);
      s.pick.layout = 'billboard';
      const sc = solve(s, stubMeasure).scene;
      if (sc.layout === 'fallback') continue;
      n++;
      if (sc.graphics.length) drawn++;
    }
    console.log(`billboard with the default text: ${drawn} of ${n} draw a graphic`);
    if (FULL) expect(drawn / n).toBeGreaterThan(0.6);
  }, 300000);
  test('S3: Neo window: where the big window stands aside from a corner, a graphic card sits in that corner', () => {
    let offset = 0, square = 0;
    for (let i = 0; i < seeds(400, 40); i++) {
      const s = brutal(i, 'neo', 0x5153);
      s.marks = 'off'; s.pick.layout = 'window';
      const sc = solve(s, stubMeasure).scene;
      if (sc.layout === 'fallback' || sc.transform !== 'none') continue;
      const title = texts(sc).find((t) => t.slot === 'title' && !t.extra);
      if (!title) continue;
      const cs = rects(sc).filter((r) => r.part === 'card');
      const big = cs.find((r) => contains(r.quad, title.quad))!;
      // the frame the window was cut from (layout/brutal-dialects.ts cardIn, inverted): its width against the text column's
      const o = big.stroke!.width, dx = big.shadow!.dx, Fx = big.r.x - o / 2 - Math.max(0, -dx), Fy = big.r.y - o / 2, Fw = big.r.w + o + Math.abs(dx);
      const M = Math.round(sc.w * 0.045), iw = sc.w - 2 * M;
      if (Fw >= iw - 0.5) { square++; continue; }
      offset++;
      // a card that holds no text, starting above the window, on the side it stands aside from
      const left = Fx > M + 0.5;
      const corner = cs.filter((r) => r !== big && !texts(sc).some((t) => contains(r.quad, t.quad)) && r.r.y < Fy && (left ? r.r.x < Fx : r.r.x + r.r.w > Fx + Fw));
      expect(corner.length, `window offset with no corner card ${JSON.stringify(s.seeds)} ${s.format}`).toBeGreaterThan(0);
    }
    console.log(`neo window: ${offset} offset, ${square} square`);
    expect(offset).toBeGreaterThan(floor(50));
  }, 300000);
});
