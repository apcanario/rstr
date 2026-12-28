/**
 * Row R24 (Swiss: grids, constructions, elements). The Done-when lines tested on the stub measure: spec v3 and its
 * migration; the Elements filter in all four styles; the grid's column counts and text on column lines; the margin's
 * ends; the four constructive layouts through 9.2 with and without a photo; Zurich's twelve layouts and the variety
 * lists; the fourteen palettes; the lower-case roll. The family tiles' size and fit and the filter surviving Shuffle
 * and New graphic in the app are tested in the browser (tools/appcheck.py, run by `npm run smoke`).
 */
import { beforeAll, describe, expect, test } from 'vitest';
import { choosePairing, choosePalette, partCtx, solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { check } from '../src/engine/invariants';
import { layerMix, runInvariants, runVariety, shuffleSeeds, specs } from '../src/engine/proof';
import { defaultSpec, lead, migrate, STYLE_IDS, STYLE_ORDER, type Spec, type StyleId } from '../src/engine/spec';
import { STYLES } from '../src/engine/styles';
import { SWISS_COLS, SWISS_CONSTRUCTIVE, SWISS_LAYOUTS, swissLayout } from '../src/engine/parts/layout/swiss';
import { SWISS_GRAPHICS } from '../src/engine/parts/graphics/swiss';
import { SECOND } from '../src/engine/parts/graphics/vapor';
import { allowedOf, familiesOf, familyOn, FAMILIES, filterable, toggleElement, toggleFamily } from '../src/engine/elements';
import { apply, elementControls, read } from '../src/engine/controls';
import { advancedOf } from '../src/engine/advanced';
import { reroll, shuffle, withStyle, NO_LOCKS } from '../src/app/state';
import { registerPhoto, testPhoto } from '../src/engine/photo';
import { unapply } from '../src/engine/geom';
import { PALETTES, formOf } from '../src/data/palettes';
import { contrast } from '../src/engine/colour';
import { caseOf } from '../src/engine/parts/type/swiss';
import { FORMAT_LIST } from '../src/engine/formats';
import type { GraphicItem, Scene, TextItem } from '../src/engine/scene';
import { floor, FULL, LISTS, seeds, some } from './tier';

beforeAll(() => { registerPhoto(testPhoto('test-portrait', 3000, 4000, 7)); });

const unpinned = (i: number, style: StyleId = 'swiss'): Spec => { const s = defaultSpec(shuffleSeeds(i, 0x2424)); s.style = style; s.format = FORMAT_LIST[i % 4]; s.mode = i % 2 ? 'dark' : 'light'; return s; };

describe('spec v3 (spec 3)', () => {
  test('a v2 Swiss or Brutalist design loads as v3 in its first dialect; a dialect of another style reads as null', () => {
    const v2 = (style: string, dialect: string | null) => migrate({ v: 2, style, seeds: { layout: 1, colour: 2, graphic: 3, type: 4 }, pick: { dialect }, text: [] });
    expect(v2('swiss', null).v).toBe(4);
    expect(v2('swiss', null).pick.dialect).toBe('zurich');
    expect(v2('brutal', null).pick.dialect).toBe('heavy');
    expect(v2('swiss', 'photocopy').pick.dialect).toBe('zurich');
    expect(v2('pomo', 'photocopy').pick.dialect).toBe('photocopy');
    expect(v2('pomo', null).pick.dialect).toBe(null);
    expect(v2('vapor', 'heavy').pick.dialect).toBe(null);
    expect(v2('swiss', null).pick.elements).toBe(null);
    // a v1 design takes the first dialect too
    expect(migrate({ v: 1, style: 'brutal' }).pick.dialect).toBe('heavy');
    // a v3 design keeps what it says, and an id of another style reads as null
    const v3 = (style: string, dialect: unknown, elements?: unknown) => migrate({ v: 3, style, pick: { dialect, elements }, text: [] });
    expect(v3('swiss', null).pick.dialect).toBe(null);
    expect(v3('swiss', 'basel').pick.dialect).toBe('basel');
    expect(v3('swiss', 'heavy').pick.dialect).toBe(null);
    expect(v3('brutal', 'zurich').pick.dialect).toBe(null);
    expect(v3('pomo', 'neo').pick.dialect).toBe(null);
    expect(v3('swiss', null, ['topo', 'dots', 'topo', 5, 'x'.repeat(30)]).pick.elements).toEqual(['topo', 'dots']);
    expect(v3('swiss', null, 'topo').pick.elements).toBe(null);
    // it saves and opens again unchanged
    const s = v3('swiss', 'zurich', ['lines']);
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  test('a style change clears the dialect and the filter; Shuffle and New graphic keep them', () => {
    const s = { ...defaultSpec(), pick: { ...defaultSpec().pick, dialect: 'zurich' as const, elements: ['topo'] } };
    expect(withStyle(s, 'brutal').pick.elements).toBe(null);
    expect(withStyle(s, 'brutal').pick.dialect).toBe(null);
    let n = 0;
    const seed = () => ++n;
    expect(shuffle(s, NO_LOCKS, seed).pick.elements).toEqual(['topo']);
    expect(shuffle(s, NO_LOCKS, seed).pick.dialect).toBe('zurich');
    for (const f of ['layout', 'colour', 'graphic', 'type'] as const) expect(reroll(s, f, seed).pick.elements).toEqual(['topo']);
  });
  test('the Style tab\'s order: Swiss, Brutalist, Postmodern, Vaporwave; Tiles the fifth (R38, spec 8)', () => {
    expect(STYLE_ORDER).toEqual(['swiss', 'brutal', 'pomo', 'vapor', 'tiles', 'bauhaus', 'destijl', 'constructivist', 'artdeco', 'punk']);
    expect([...STYLE_ORDER].sort()).toEqual([...STYLE_IDS].sort());
  });
});

describe('the Elements filter (spec 8.0)', () => {
  test('family tiles and the per-graphic switches write the filter as the spec says', () => {
    const list = SWISS_GRAPHICS, fams = familiesOf(list);
    expect(fams.map((f) => f.id)).toEqual(['lines', 'dots', 'topo', 'circles', 'shapes', 'signs']);
    // every Swiss graphic is in exactly one family
    for (const g of list) expect(fams.filter((f) => f.members.includes(g)).length, g).toBe(1);
    const lines = fams[0], dots = fams[1];
    // with no filter, a tile sets the filter to its family; again it adds; again it takes away; none left is no filter
    const a = toggleFamily(null, lines, list);
    expect(a).toEqual(lines.members);
    expect(familyOn(a, lines, list)).toBe(true);
    const b = toggleFamily(a, dots, list)!;
    expect(new Set(b)).toEqual(new Set([...lines.members, ...dots.members]));
    expect(toggleFamily(b, lines, list)).toEqual(dots.members);
    expect(toggleFamily(toggleFamily(b, lines, list), dots, list)).toBe(null);
    // the switches: all on with no filter; one off filters to the rest; the last one stays on
    expect(toggleElement(null, 'topo', list)).toEqual(list.filter((x) => x !== 'topo'));
    expect(toggleElement(['topo'], 'topo', list)).toEqual(['topo']);
    expect(toggleElement(list.filter((x) => x !== 'topo'), 'topo', list)).toBe(null);
    // the Advanced switches read and write through the same functions
    const s = defaultSpec(), c = elementControls(list).find((x) => x.id === 'el.dots')!;
    expect(read(s, c.where)).toBe(null);
    const off = apply(s, c, 'off');
    expect(off.pick.elements).toEqual(list.filter((x) => x !== 'dots'));
    expect(read(off, c.where)).toBe('off');
    expect(apply(off, c, null).pick.elements).toBe(null);
    // every style's families cover its list
    for (const st of STYLE_IDS) {
      const l = filterable(STYLES[st].parts.graphics);
      expect(familiesOf(l).flatMap((f) => f.members).sort(), st).toEqual([...l].sort());
    }
    // a graphic a layout always fixes has no switch and no tile (review R24 M1)
    expect(filterable(STYLES.vapor.parts.graphics)).not.toContain('horizon');
    const vs = unpinned(0, 'vapor');
    expect(advancedOf(vs, solve(vs, stubMeasure).scene).tabs.graphic.some((c) => c.id === 'el.horizon')).toBe(false);
    expect(FAMILIES.length).toBe(6);
  });

  /** What a layout fixes whatever the filter says (spec 8.0): Vaporwave's horizon glow and, without a horizon, its own first graphic. */
  const fixedBy = (style: StyleId, sc: Scene): string[] => [...(STYLES[style].parts.graphics.fixed ?? []), ...(style === 'vapor' && SECOND[sc.frame] ? [SECOND[sc.frame].first] : [])];
  const filters: Record<StyleId, string[][]> = {
    swiss: [['lines', 'rules', 'bars', 'steps', 'rays', 'moire'], ['topo'], ['disc', 'rings', 'arcs', 'quarter', 'dots']],
    brutal: [['barcode', 'slab'], ['numeral'], ['disc', 'arcs', 'quarter', 'dots', 'gradgrid']],
    pomo: [['dots', 'topo', 'lines'], [...STYLES.pomo.parts.graphics.vocabOf!.icecream!.slice(0, 3), 'tape', 'scribble']],
    vapor: [['dots', 'rings'], ['grid', 'checker', 'stars', 'sun']],
    tiles: [['network', 'loop'], ['topo'], ['disc', 'rings', 'arcs', 'quarter', 'dots']],
    bauhaus: [['elbow', 'bars'], ['trio'], ['disc', 'rings', 'arcs', 'quarter']],
    destijl: [['partition', 'planes'], ['bars', 'lines', 'rules'], ['checker']],
    constructivist: [['bars', 'lines', 'struts'], ['wedge', 'disc'], ['rays']],
    artdeco: [['bars', 'lines', 'zigzag'], ['ziggurat', 'disc'], ['rays']],
    punk: [['cutouts', 'spray'], ['dots', 'hazard'], ['burst']],
  };
  for (const style of STYLE_IDS) {
    test(`${style}: with a filter set, 200 shuffles draw no graphic outside it except one a layout fixes`, () => {
      for (const f of filters[style]) {
        const out: string[] = [];
        let drawn = 0;
        for (let i = 0; i < seeds(200, 24); i++) {
          const s = unpinned(i, style);
          s.pick.elements = f;
          const sc = solve(s, stubMeasure).scene;
          expect(check(sc), JSON.stringify(s.seeds)).toEqual([]);
          const fixed = fixedBy(style, sc);
          for (const g of sc.items) {
            if (g.kind !== 'graphic' || g.layer === 'ground' || g.layer === 'mark' || g.pass || g.name === 'photo') continue;
            const id = g.tag ?? g.name;
            drawn++;
            if (!f.includes(id) && !fixed.includes(id)) out.push(`${id} in ${sc.frame} ${JSON.stringify(s.seeds)}`);
          }
        }
        expect(out, `${style} ${f.join(',')}`).toEqual([]);
        expect(drawn, `${style} ${f.join(',')} draws something`).toBeGreaterThan(floor(100));
      }
    }, 300000);
  }
  test('switching off, in Advanced, the first graphic a design draws changes the design and draws none of it (review R24 M6)', () => {
    for (const style of STYLE_IDS) {
      const list = filterable(STYLES[style].parts.graphics);
      let tried = 0;
      for (let i = 0; i < seeds(50, 10); i++) {
        const s = unpinned(i, style), sc = solve(s, stubMeasure).scene, first = sc.graphics[0];
        // a graphic the layout fixes is drawn whatever the filter says (spec 8.0), and has no switch
        if (!first || !list.includes(first) || fixedBy(style, sc).includes(first)) continue;
        tried++;
        const off = apply(s, elementControls(list).find((c) => c.id === 'el.' + first)!, 'off'), sc2 = solve(off, stubMeasure).scene;
        expect(JSON.stringify(sc2), `${style} ${first} ${JSON.stringify(s.seeds)}`).not.toBe(JSON.stringify(sc));
        const fixed2 = fixedBy(style, sc2);
        const left = sc2.items.filter((g) => g.kind === 'graphic' && g.layer !== 'ground' && g.layer !== 'mark' && !g.pass && (g.tag ?? g.name) === first && !fixed2.includes(first));
        expect(left.length, `${style} ${first} ${JSON.stringify(s.seeds)}`).toBe(0);
      }
      expect(tried, style).toBeGreaterThan(floor(20));
    }
  }, 300000);
  test('a motif picked by hand outside the filter wins for that design', () => {
    const s = unpinned(3);
    s.pick = { ...s.pick, elements: ['topo'], motif: 'disc', layout: 'graphic-above' };
    expect(solve(s, stubMeasure).scene.graphics[0]).toBe('disc');
  });
});

/** The plan the Scene was drawn from (the candidate that passed, or the fallback). */
const planOf = (s: Spec, sc: Scene) => {
  const k = sc.layout === 'fallback' ? -1 : Number(sc.layout.slice(1));
  return swissLayout.plan(partCtx(s, stubMeasure, choosePalette(s), choosePairing(s), k))!;
};

describe('the grid (spec 8.1)', () => {
  test('all four column counts appear in 300 shuffles, 6 about half the time; every text item\'s left edge sits on a column line within 1 px', () => {
    const n = new Map<number, number>(), off: string[] = [];
    let items = 0;
    for (let i = 0; i < seeds(300, 60); i++) {
      const s = unpinned(i), sc = solve(s, stubMeasure).scene, plan = planOf(s, sc);
      n.set(plan.cols!, (n.get(plan.cols!) ?? 0) + 1);
      const lines = Array.from({ length: plan.cols! + 1 }, (_, k) => plan.margin + k * plan.module);
      for (const t of sc.items) {
        if (t.kind !== 'text') continue;
        items++;
        const local = plan.xf ? t.quad.map((p) => unapply(plan.xf!, p)) : t.quad;
        // a title reading up the page starts on its strip's column line at its foot: its left edge is the strip's
        const left = Math.min(...local.map((p) => p[0]));
        if (!lines.some((x) => Math.abs(x - left) <= 1)) off.push(`${t.slot}.${t.part} at ${left.toFixed(1)} in ${sc.frame} ${sc.transform} cols ${plan.cols} ${JSON.stringify(s.seeds)} ${s.format}`);
      }
    }
    // the coverage and the share are of 300 shuffles
    if (FULL) expect([...n.keys()].sort((a, b) => a - b)).toEqual(SWISS_COLS);
    if (FULL) expect(Math.abs(n.get(6)! / 300 - 0.5)).toBeLessThan(0.1);
    expect(items).toBeGreaterThan(floor(2000, 200));
    expect(off.slice(0, 5)).toEqual([]);
  }, 120000);
  test('with text layers beyond the four slots, every text item\'s left edge sits on a column line within 1 px, the layers placed by the shared placer included (review R24 E1)', () => {
    const off: string[] = [];
    let items = 0, extra = 0;
    for (let i = 0; i < seeds(200, 32); i++) {
      const s = unpinned(i);
      s.text = layerMix(i + LISTS);
      const sc = solve(s, stubMeasure).scene, plan = planOf(s, sc);
      const lines = Array.from({ length: plan.cols! + 1 }, (_, k) => plan.margin + k * plan.module);
      for (const t of sc.items) {
        if (t.kind !== 'text') continue;
        items++;
        if (t.extra) extra++;
        const local = plan.xf ? t.quad.map((p) => unapply(plan.xf!, p)) : t.quad;
        const left = Math.min(...local.map((p) => p[0]));
        if (!lines.some((x) => Math.abs(x - left) <= 1)) off.push(`${t.extra ? 'extra ' : ''}${t.slot}.${t.part} at ${left.toFixed(1)} in ${sc.frame} ${sc.transform} cols ${plan.cols} ${JSON.stringify(s.seeds)} ${s.format}`);
      }
    }
    expect(items).toBeGreaterThan(floor(800, 100));
    expect(extra).toBeGreaterThan(floor(200));
    expect(off.length, off.slice(0, 5).join('\n')).toBe(0);
  }, 300000);
  test('layout.cols pins the count', () => {
    for (const cols of SWISS_COLS) for (let i = 0; i < 10; i++) {
      const s = unpinned(i);
      s.params = { 'layout.cols': cols };
      expect(planOf(s, solve(s, stubMeasure).scene).cols).toBe(cols);
    }
  });
  for (const margin of [0.5, 1.5]) {
    test(`layout.margin at ${margin} passes 9.2 over 200 seeds in every format`, () => {
      const r = runInvariants(stubMeasure, { styles: ['swiss'], n: seeds(200), variants: 'cycle', params: { 'layout.margin': margin } });
      expect(r.count).toBe(seeds(200) * 4 * 2);
      expect(r.failures.slice(0, 2)).toEqual([]);
      // the margin is the one asked for
      const s = unpinned(1);
      s.params = { 'layout.margin': margin, 'layout.transform': 'none' };
      expect(planOf(s, solve(s, stubMeasure).scene).margin).toBe(Math.round(1080 * 0.0667 * margin));
    }, 300000);
  }
});

describe('the four constructive layouts (spec 8.1)', () => {
  for (const layout of SWISS_CONSTRUCTIVE) {
    test(`${layout} passes 9.2 over 200 seeds in every format and mode, with and without a photo`, () => {
      for (const photo of [null, { id: 'test-portrait', treatment: null, place: null }]) {
        const r = runInvariants(stubMeasure, { styles: ['swiss'], n: seeds(200), variants: 'cycle', pick: { layout }, ...(photo ? { photo } : {}) });
        expect(r.count).toBe(seeds(200) * 4 * 2);
        expect(r.failures.slice(0, 2), `${layout} ${photo ? 'with' : 'without'} a photo`).toEqual([]);
        // it is drawn: no more than one design in ten falls back to the layout's fallback form
        if (FULL) expect(r.fallbacks / r.count, `${layout} fallbacks`).toBeLessThan(0.1);
      }
    }, 600000);
  }
  test('in diagonal no text item is turned, and the graphic runs at 30, 45 or 60 degrees', () => {
    const angles = new Set<number>();
    for (const s of specs({ styles: ['swiss'], n: seeds(60), variants: 'cycle', pick: { layout: 'diagonal' } })) {
      const sc = solve(s, stubMeasure).scene;
      expect(sc.frame).toBe('diagonal');
      expect(sc.transform).toBe('none');
      for (const t of sc.items) if (t.kind === 'text') expect(Math.abs((t as TextItem).xf?.rot ?? 0), `${t.slot} ${JSON.stringify(s.seeds)}`).toBe(0);
      const g = sc.items.find((i) => i.kind === 'graphic' && i.layer === 'back') as GraphicItem | undefined;
      if (g) angles.add(Math.round((Math.abs(g.frame?.rot ?? 0) * 180) / Math.PI));
    }
    expect([...angles].sort((a, b) => a - b)).toEqual([30, 45, 60]);
  }, 120000);
  test('diagonal: the graphic\'s side of the axis holds at least 45% of the page, the block at most two thirds of the measure, three columns of four (review R24 S1)', () => {
    const low: string[] = [];
    for (const format of FORMAT_LIST) for (let i = 0; i < seeds(200, 24); i++) {
      const s = unpinned(i);
      s.format = format;
      s.pick = { ...s.pick, layout: 'diagonal' };
      const sc = solve(s, stubMeasure).scene, plan = planOf(s, sc), g = plan.boxes.graphic!, f = plan.gframe!;
      expect(sc.frame).toBe('diagonal');
      const quad = [[g.x, g.y], [g.x + g.w, g.y], [g.x + g.w, g.y + g.h], [g.x, g.y + g.h]].map(([x, y]) => [f.x + x * Math.cos(f.rot) - y * Math.sin(f.rot), f.y + x * Math.sin(f.rot) + y * Math.cos(f.rot)]);
      const pg = plan.page, share = polyArea(clipToRect(quad, pg)) / (pg.w * pg.h);
      if (share < 0.45) low.push(`${format} ${share.toFixed(3)} ${JSON.stringify(s.seeds)}`);
      const T = plan.boxes.text, inner = pg.w - 2 * plan.margin;
      // a 4-column grid's block takes three columns: info's three pairs need whole columns to stay on the grid (spec 8.1,
      // the Done-when line tested above), which two of four cannot give
      if (plan.cols! > 4) expect(T.w).toBeLessThanOrEqual((2 / 3) * inner + 1);
      else expect(T.w).toBeCloseTo(3 * plan.module, 3);
    }
    expect(low.slice(0, 5)).toEqual([]);
  }, 300000);
  test('centre: on an upright page of 6 columns or more the construction\'s box covers at least 0.35 of the page in 90% of seeds per format, and no less than 0.3 in any; the block at most half the measure (review R24 S2)', () => {
    for (const format of FORMAT_LIST) {
      let ok = 0, n = 0, least = 1;
      for (let i = 0; i < 400 && n < seeds(200, 24); i++) {
        const s = unpinned(i);
        s.format = format;
        s.pick = { ...s.pick, layout: 'centre' };
        s.params = { 'layout.transform': 'none' };
        const sc = solve(s, stubMeasure).scene, plan = planOf(s, sc), g = plan.boxes.graphic!, pg = plan.page;
        if (plan.cols! < 6) continue;
        n++;
        const a = (Math.max(0, Math.min(pg.w, g.x + g.w) - Math.max(0, g.x)) * Math.max(0, Math.min(pg.h, g.y + g.h) - Math.max(0, g.y))) / (pg.w * pg.h);
        if (a >= 0.35) ok++;
        least = Math.min(least, a);
        expect(plan.boxes.text.w, JSON.stringify(s.seeds)).toBeLessThanOrEqual(0.5 * (pg.w - 2 * plan.margin) + 1);
      }
      expect(n).toBe(seeds(200, 24));
      if (FULL) expect(ok / n, format).toBeGreaterThanOrEqual(0.9);
      expect(least, format).toBeGreaterThanOrEqual(0.3);
    }
  }, 300000);
  test('centre, corner and diagonal keep their graphic off the text block', () => {
    for (const layout of ['centre', 'corner', 'diagonal']) for (const s of specs({ styles: ['swiss'], n: seeds(40, 3), variants: 'cycle', pick: { layout } })) {
      const sc = solve(s, stubMeasure).scene;
      // rule 4 holds over everything behind the text, so no text reads over the construction's colours
      expect(check(sc), `${layout} ${JSON.stringify(s.seeds)}`).toEqual([]);
    }
  }, 120000);
});

describe('Zurich: layouts, graphics, palettes, case (spec 8.1, 5)', () => {
  test('twelve layouts, none more than 25% of 300 shuffles; 27 graphics; 14 palettes; every one appears', () => {
    expect(SWISS_LAYOUTS).toHaveLength(12);
    expect(SWISS_GRAPHICS).toHaveLength(27);
    expect(SWISS_GRAPHICS).toContain('arrow');
    expect(PALETTES.swiss).toHaveLength(14);
    for (const f of some(['1:1', '3:4', '9:16'] as const, 3)) {
      const v = runVariety(stubMeasure, 'swiss', f, seeds(300, 60));
      expect(v.repeats60, f).toBe(0);
      // the coverage and the shares are of 300 shuffles
      if (!FULL) continue;
      expect(v.top.share, f).toBeLessThanOrEqual(0.25);
      expect(v.missing, f).toEqual({ layouts: [], graphics: [], palettes: [], pairings: [] });
      expect(v.pass, f).toEqual({ sixty: true, coverage: true, share: true });
    }
  }, 300000);
  test('all 14 palettes pass the contrast maths in both forms and carry accent2 and a gradient of two or three stops', () => {
    for (const p of PALETTES.swiss) for (const mode of ['light', 'dark'] as const) {
      const P = formOf(p, mode);
      expect(contrast(P.ink, P.ground), `${p.id} ${mode}`).toBeGreaterThanOrEqual(4.5);
      expect(P.accent2, `${p.id} ${mode}`).toMatch(/^#[0-9A-F]{6}$/i);
      expect(P.gradient!.length, `${p.id} ${mode}`).toBeGreaterThanOrEqual(2);
      expect(P.gradient!.length, `${p.id} ${mode}`).toBeLessThanOrEqual(3);
      for (const c of P.gradient!) expect(c).toMatch(/^#[0-9A-F]{6}$/i);
    }
    // the kinds spec 5 names: black and white with the accent equal to ink, a red ground, a black ground with one colour
    const L = (id: string) => PALETTES.swiss.find((p) => p.id === id)!;
    expect(L('mono').light.accent).toBe(L('mono').light.ink);
    expect(L('vermilion').light.ground).toMatch(/^#F/);
    expect(L('black').light.ground).toBe('#2E2E2E');
    expect(L('black').dark.ground).toBe('#000000');
    // its two forms read apart (review R24 M3): another ground, ink and accent
    for (const k of ['ground', 'ink', 'accent'] as const) expect(L('black').light[k]).not.toBe(L('black').dark[k]);
  });
  test('between 15% and 25% of 300 unpinned shuffles set the title in lower case; type.case wins', () => {
    let lower = 0;
    for (let i = 0; i < seeds(300, 60); i++) {
      const s = unpinned(i);
      // the roll is Zurich's (spec 8.1); the dialect pinned, its stream left to the seed (R25)
      s.pick.dialect = 'zurich';
      lead(s.text, 'title').v = 'Signal and Noise';
      const t = solve(s, stubMeasure).scene.items.find((x) => x.kind === 'text' && x.slot === 'title') as TextItem;
      const words = t.runs.map((r) => r.s).join(' ');
      if (words === words.toLowerCase()) { lower++; expect(caseOf(s)).toBe('lower'); }
      else expect(words.replace(/\s+/g, ' ')).toBe('Signal and Noise');
    }
    if (FULL) expect(lower / 300).toBeGreaterThanOrEqual(0.15);
    if (FULL) expect(lower / 300).toBeLessThanOrEqual(0.25);
    for (const k of ['typed', 'upper', 'lower']) for (let i = 0; i < 20; i++) expect(caseOf({ seeds: shuffleSeeds(i), params: { 'type.case': k } })).toBe(k);
  }, 120000);
});

describe('allowedOf', () => {
  test('no filter: the whole list; a filter: its members in list order', () => {
    expect(allowedOf(null, ['a', 'b'])).toEqual(['a', 'b']);
    expect(allowedOf(['b', 'z'], ['a', 'b'])).toEqual(['b']);
  });
});

/** A convex polygon clipped to a rectangle (Sutherland-Hodgman), and a polygon's area. */
function clipToRect(poly: number[][], r: { x: number; y: number; w: number; h: number }): number[][] {
  const edges: [(p: number[]) => number][] = [[(p) => p[0] - r.x], [(p) => r.x + r.w - p[0]], [(p) => p[1] - r.y], [(p) => r.y + r.h - p[1]]];
  let out = poly;
  for (const [f] of edges) {
    const inp = out;
    out = [];
    for (let i = 0; i < inp.length; i++) {
      const a = inp[i], b = inp[(i + 1) % inp.length], fa = f(a), fb = f(b);
      if (fa >= 0) out.push(a);
      if (fa >= 0 !== fb >= 0) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
  }
  return out;
}
function polyArea(p: number[][]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length]; a += u[0] * v[1] - v[0] * u[1]; }
  return Math.abs(a) / 2;
}
