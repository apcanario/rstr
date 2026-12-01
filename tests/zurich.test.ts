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
import { runInvariants, runVariety, shuffleSeeds, specs } from '../src/engine/proof';
import { defaultSpec, lead, migrate, STYLE_IDS, STYLE_ORDER, type Spec, type StyleId } from '../src/engine/spec';
import { STYLES } from '../src/engine/styles';
import { SWISS_COLS, SWISS_CONSTRUCTIVE, SWISS_LAYOUTS, swissLayout } from '../src/engine/parts/layout/swiss';
import { SWISS_GRAPHICS } from '../src/engine/parts/graphics/swiss';
import { SECOND } from '../src/engine/parts/graphics/vapor';
import { allowedOf, familiesOf, familyOn, FAMILIES, toggleElement, toggleFamily } from '../src/engine/elements';
import { apply, elementControls, read } from '../src/engine/controls';
import { reroll, shuffle, withStyle, NO_LOCKS } from '../src/app/state';
import { registerPhoto, testPhoto } from '../src/engine/photo';
import { unapply } from '../src/engine/geom';
import { PALETTES, formOf } from '../src/data/palettes';
import { contrast } from '../src/engine/colour';
import { caseOf } from '../src/engine/parts/type/swiss';
import { FORMAT_LIST } from '../src/engine/formats';
import type { GraphicItem, Scene, TextItem } from '../src/engine/scene';

beforeAll(() => { registerPhoto(testPhoto('test-portrait', 3000, 4000, 7)); });

const unpinned = (i: number, style: StyleId = 'swiss'): Spec => { const s = defaultSpec(shuffleSeeds(i, 0x2424)); s.style = style; s.format = FORMAT_LIST[i % 4]; s.mode = i % 2 ? 'dark' : 'light'; return s; };

describe('spec v3 (spec 3)', () => {
  test('a v2 Swiss or Brutalist design loads as v3 in its first dialect; a dialect of another style reads as null', () => {
    const v2 = (style: string, dialect: string | null) => migrate({ v: 2, style, seeds: { layout: 1, colour: 2, graphic: 3, type: 4 }, pick: { dialect }, text: [] });
    expect(v2('swiss', null).v).toBe(3);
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
  test('the Style tab\'s order: Swiss, Brutalist, Postmodern, Vaporwave', () => {
    expect(STYLE_ORDER).toEqual(['swiss', 'brutal', 'pomo', 'vapor']);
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
      const l = STYLES[st].parts.graphics.vocab;
      expect(familiesOf(l).flatMap((f) => f.members).sort(), st).toEqual([...l].sort());
    }
    expect(FAMILIES.length).toBe(6);
  });

  /** What a layout fixes whatever the filter says (spec 8.0): Vaporwave's horizon glow and, without a horizon, its own first graphic. */
  const fixedBy = (style: StyleId, sc: Scene): string[] => (style === 'vapor' ? ['horizon', ...(SECOND[sc.frame] ? [SECOND[sc.frame].first] : [])] : []);
  const filters: Record<StyleId, string[][]> = {
    swiss: [['lines', 'rules', 'bars', 'steps', 'rays', 'moire'], ['topo'], ['disc', 'rings', 'arcs', 'quarter', 'dots']],
    brutal: [['barcode', 'slab'], ['numeral'], ['disc', 'arcs', 'quarter', 'dots', 'gradgrid']],
    pomo: [['dots', 'topo', 'lines'], [...STYLES.pomo.parts.graphics.vocabOf!.icecream!.slice(0, 3), 'tape', 'scribble']],
    vapor: [['dots', 'rings'], ['grid', 'checker', 'stars', 'sun']],
  };
  for (const style of STYLE_IDS) {
    test(`${style}: with a filter set, 200 shuffles draw no graphic outside it except one a layout fixes`, () => {
      for (const f of filters[style]) {
        const out: string[] = [];
        let drawn = 0;
        for (let i = 0; i < 200; i++) {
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
        expect(drawn, `${style} ${f.join(',')} draws something`).toBeGreaterThan(100);
      }
    }, 300000);
  }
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
    for (let i = 0; i < 300; i++) {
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
    expect([...n.keys()].sort((a, b) => a - b)).toEqual(SWISS_COLS);
    expect(Math.abs(n.get(6)! / 300 - 0.5)).toBeLessThan(0.1);
    expect(items).toBeGreaterThan(2000);
    expect(off.slice(0, 5)).toEqual([]);
  }, 120000);
  test('layout.cols pins the count', () => {
    for (const cols of SWISS_COLS) for (let i = 0; i < 10; i++) {
      const s = unpinned(i);
      s.params = { 'layout.cols': cols };
      expect(planOf(s, solve(s, stubMeasure).scene).cols).toBe(cols);
    }
  });
  for (const margin of [0.5, 1.5]) {
    test(`layout.margin at ${margin} passes 9.2 over 200 seeds in every format`, () => {
      const r = runInvariants(stubMeasure, { styles: ['swiss'], n: 200, variants: 'cycle', params: { 'layout.margin': margin } });
      expect(r.count).toBe(200 * 4 * 2);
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
        const r = runInvariants(stubMeasure, { styles: ['swiss'], n: 200, variants: 'cycle', pick: { layout }, ...(photo ? { photo } : {}) });
        expect(r.count).toBe(200 * 4 * 2);
        expect(r.failures.slice(0, 2), `${layout} ${photo ? 'with' : 'without'} a photo`).toEqual([]);
        // it is drawn: no more than one design in ten falls back to the layout's fallback form
        expect(r.fallbacks / r.count, `${layout} fallbacks`).toBeLessThan(0.1);
      }
    }, 600000);
  }
  test('in diagonal no text item is turned, and the graphic runs at 30, 45 or 60 degrees', () => {
    const angles = new Set<number>();
    for (const s of specs({ styles: ['swiss'], n: 60, variants: 'cycle', pick: { layout: 'diagonal' } })) {
      const sc = solve(s, stubMeasure).scene;
      expect(sc.frame).toBe('diagonal');
      expect(sc.transform).toBe('none');
      for (const t of sc.items) if (t.kind === 'text') expect(Math.abs((t as TextItem).xf?.rot ?? 0), `${t.slot} ${JSON.stringify(s.seeds)}`).toBe(0);
      const g = sc.items.find((i) => i.kind === 'graphic' && i.layer === 'back') as GraphicItem | undefined;
      if (g) angles.add(Math.round((Math.abs(g.frame?.rot ?? 0) * 180) / Math.PI));
    }
    expect([...angles].sort((a, b) => a - b)).toEqual([30, 45, 60]);
  }, 120000);
  test('centre, corner and diagonal keep their graphic off the text block', () => {
    for (const layout of ['centre', 'corner', 'diagonal']) for (const s of specs({ styles: ['swiss'], n: 40, variants: 'cycle', pick: { layout } })) {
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
    for (const f of ['1:1', '3:4', '9:16'] as const) {
      const v = runVariety(stubMeasure, 'swiss', f, 300);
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
    expect(L('black').light.ground).toBe('#1C1C1C');
  });
  test('between 15% and 25% of 300 unpinned shuffles set the title in lower case; type.case wins', () => {
    let lower = 0;
    for (let i = 0; i < 300; i++) {
      const s = unpinned(i);
      lead(s.text, 'title').v = 'Signal and Noise';
      const t = solve(s, stubMeasure).scene.items.find((x) => x.kind === 'text' && x.slot === 'title') as TextItem;
      const words = t.runs.map((r) => r.s).join(' ');
      if (words === words.toLowerCase()) { lower++; expect(caseOf(s)).toBe('lower'); }
      else expect(words.replace(/\s+/g, ' ')).toBe('Signal and Noise');
    }
    expect(lower / 300).toBeGreaterThanOrEqual(0.15);
    expect(lower / 300).toBeLessThanOrEqual(0.25);
    for (const k of ['typed', 'upper', 'lower']) for (let i = 0; i < 20; i++) expect(caseOf({ seeds: shuffleSeeds(i), params: { 'type.case': k } })).toBe(k);
  }, 120000);
});

describe('allowedOf', () => {
  test('no filter: the whole list; a filter: its members in list order', () => {
    expect(allowedOf(null, ['a', 'b'])).toEqual(['a', 'b']);
    expect(allowedOf(['b', 'z'], ['a', 'b'])).toEqual(['b']);
  });
});
