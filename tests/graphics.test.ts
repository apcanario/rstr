import { FORMAT_LIST } from '../src/engine/formats';
import { advancedOf, allControls } from '../src/engine/advanced';
import { describe, expect, test } from 'vitest';
import { GRAPHICS } from '../src/engine/graphics';
import { BRUTAL_RENDERS, SWISS_RENDERS } from '../src/engine/graphics/shade';
import { chooseParams, lerpRange, paramKey } from '../src/engine/graphics/params';
import { check } from '../src/engine/invariants';
import { solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { freshDraw, pickForGraphic, pushRecent, runVariety, sceneKey, sceneSig, specs, textVariants, varietyBase, varietyOf, varietyWindows, VARIETY_WINDOW, type VarietyRow } from '../src/engine/proof';
import { rng } from '../src/engine/rng';
import type { GraphicItem } from '../src/engine/scene';
import { STYLES } from '../src/engine/styles';
import { STYLE_IDS, type StyleId } from '../src/engine/spec';
import { FULL, seeds, some } from './tier';

const RENDERS: Partial<Record<StyleId, number[]>> = { swiss: SWISS_RENDERS, brutal: BRUTAL_RENDERS };
const show = (fs: unknown[]) => fs.slice(0, 3).map((f) => JSON.stringify(f)).join('\n');
const usesOf = (s: StyleId) => [...STYLES[s].parts.ground.uses, ...STYLES[s].parts.graphics.uses];

describe('the shared graphics library (spec 8.0)', () => {
  test('every graphic has at least three ranged parameters, default inside the range', () => {
    for (const G of Object.values(GRAPHICS)) {
      const ps = Object.entries(G.params);
      expect(ps.length, G.name).toBeGreaterThanOrEqual(3);
      for (const [k, R] of ps) {
        expect(R.min, `${G.name}.${k}`).toBeLessThan(R.max);
        expect(R.def, `${G.name}.${k}`).toBeGreaterThanOrEqual(R.min);
        expect(R.def, `${G.name}.${k}`).toBeLessThanOrEqual(R.max);
      }
      expect(G.draw.length, G.name + ' takes (ctx, g, r, t)').toBe(4);
    }
  });
  test('every graphic is used by a style, and every style uses only library graphics', () => {
    const used = new Set(STYLE_IDS.flatMap(usesOf));
    expect([...used].sort()).toEqual(Object.keys(GRAPHICS).sort());
    expect(GRAPHICS.lines).toBeDefined();
  });
  test('drawn values cover each range end to end; an Advanced value wins and is clamped', () => {
    for (const G of Object.values(GRAPHICS)) for (const [k, R] of Object.entries(G.params)) {
      expect(lerpRange(R, 0)).toBeCloseTo(R.min, 9);
      // an `own` parameter is drawn by the part that places the graphic, not here (topo's four, R23: tests/topo.test.ts)
      if (R.own) { expect(chooseParams(G, {}, rng(7)).hasOwnProperty(k), `${G.name}.${k} drawn by the graphic stream`).toBe(false); expect(chooseParams(G, { [paramKey(G.name, k)]: R.max + 1000 }, rng(1))[k]).toBe(R.max); continue; }
      expect(lerpRange(R, 0.999999)).toBeCloseTo(R.max, 3);
      const r = rng(7), xs = Array.from({ length: 400 }, () => chooseParams(G, {}, r)[k]);
      expect(Math.min(...xs) - R.min, `${G.name}.${k} low end`).toBeLessThan((R.max - R.min) * 0.1 + (R.int ? 1 : 0));
      expect(R.max - Math.max(...xs), `${G.name}.${k} high end`).toBeLessThan((R.max - R.min) * 0.1 + (R.int ? 1 : 0));
      expect(chooseParams(G, { [paramKey(G.name, k)]: R.max + 1000 }, rng(1))[k]).toBe(R.max);
      expect(chooseParams(G, { [paramKey(G.name, k)]: R.min }).hasOwnProperty(k)).toBe(true);
    }
  });
});

describe('Advanced offers only the shade renders a style draws (review R22 S2)', () => {
  for (const style of ['swiss', 'brutal'] as const) test(style, () => {
    let seen = 0;
    for (const s of specs({ styles: [style], formats: ['3:4'], modes: ['light'], n: seeds(12), variants: 'cycle', pick: pickForGraphic(style, 'shade') })) {
      const sc = solve(s, stubMeasure).scene, c = allControls(advancedOf(s, sc)).find((x) => x.id === paramKey('shade', 'render'));
      if (!c || c.kind !== 'range') continue;
      seen++;
      expect(c.min).toBe(RENDERS[style]![0]);
      expect(c.max, 'the control ends at the style\'s last allowed render').toBe(RENDERS[style]![RENDERS[style]!.length - 1]);
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('9.2 with every graphic parameter at both ends of its range, per style', () => {
  // On the Scene this can only fail through placement: boxes and fills are set before parameters matter and
  // every draw is clipped to its box. What an extreme can break in pixels is checked in smoke (graphicLeak).
  // Here: every text variant at each end, no fallback, and the value reaches every Scene that has the graphic.
  // Each style's graphics run in parts of at most PART graphics, each its own test. Swiss's 27 whole ran within a few
  // per cent of the 240 s limit and timed out at 243 s in a full check with one more process beside it (review R25 M6),
  // so it ran in two halves; one of those timed out again at 240 s on the two-core Pages runner (Carried R20 (from R32):
  // the runs of d794e94 and of the R31 close). Parts of PART keep every test well under the limit on that runner.
  const PART = 6;
  const halves = (style: string): [string, string[]][] => {
    const all = usesOf(style as never);
    if (all.length <= PART) return [[style, all]];
    const k = Math.ceil(all.length / PART), size = Math.ceil(all.length / k), out: [string, string[]][] = [];
    for (let i = 0; i < all.length; i += size) out.push([`${style} (graphics ${i + 1} to ${Math.min(all.length, i + size)})`, all.slice(i, i + size)]);
    return out;
  };
  for (const style of STYLE_IDS) for (const [title, uses] of halves(style)) {
    test(title, () => {
      let ends = 0;
      const missing: string[] = [];
      // a parameter's ends as the style draws it: its own range where it draws less than the library (review R22 S2)
      const own = STYLES[style].parts.graphics.ranges ?? {};
      for (const name of uses) for (const [k, R0] of Object.entries(GRAPHICS[name].params)) for (const v of own[name]?.[k] ?? [R0.min, R0.max]) {
        // at small one design in each mode an end: the next format, and a title of one, three or eight words, for the next end
        const formats = some(FORMAT_LIST, 4, ends), o = FULL ? { n: 2, start: 40 } : { n: 1, start: 42 + (ends % 3), variants: 'cycle' as const };
        ends++;
        const pick = pickForGraphic(style, name);
        let reached = 0, absent = 0, n = 0, fallbacks = 0;
        const fails: unknown[] = [];
        for (const s of specs({ styles: [style], ...o, formats, params: { [paramKey(name, k)]: v, 'graphics.cut': 2 }, pick })) {
          n++;
          const sc = solve(s, stubMeasure).scene;
          if (sc.layout === 'fallback') fallbacks++;
          const f = check(sc);
          if (f.length) fails.push({ spec: s, f });
          const gs = sc.items.filter((i): i is GraphicItem => i.kind === 'graphic' && i.name === name);
          if (!gs.length) absent++;
          else if (gs.every((g) => g.params[k] === v)) reached++;
        }
        const label = `${style} ${name}.${k} = ${v}`;
        expect(fails, label + '\n' + show(fails)).toEqual([]);
        expect(fallbacks, label + ': fallbacks').toBe(0);
        // the value reaches every Scene the graphic is in; a Scene without it is one the style could not place it in
        expect(reached, label + ': Scenes with the graphic but not the value').toBe(n - absent);
        expect(absent, label + ': never placed').toBeLessThan(n);
        if (absent) missing.push(`${name}.${k}=${v}: ${absent}/${n}`);
        expect(n).toBe(o.n * formats.length * 2 * seeds(textVariants().length, 1));
      }
      // every style places its graphic (Brutalist's band too since R8: a picked motif takes the small title)
      expect(missing, style).toEqual([]);
      expect(ends).toBeGreaterThanOrEqual(uses.length * 6);
      // review bundle 6 S1: Postmodern's push of later words clear of the boxed word took this run from 83 s to 111 s
      // alone and past 120 s inside the whole check (two cores), so the limit is the config's 240 s
    }, 240000);
  }
});

describe('the variety tests of spec 8.0', () => {
  const lists = { layouts: ['a', 'b', 'c', 'd', 'e'], graphics: ['g1', 'g2'], palettes: ['p1', 'p2'], pairings: ['t1'] };
  const row = (frame: string, g: string[], palette = 'p1', transform = 'none'): VarietyRow => ({ frame, transform, graphics: g, palette, pairing: 't1' });
  test('catch a repeat in 60, something missing in 300, a layout over 25%', () => {
    const ok = Array.from({ length: 60 }, (_, i) => row('abcde'[i % 5], ['g1', 'g2'], 'p' + (i % 2 + 1), String(i)));
    expect(varietyOf(ok, lists).pass).toEqual({ sixty: true, coverage: true, share: true });
    const rep = [...ok.slice(0, 59), { ...ok[3] }];
    expect(varietyOf(rep, lists).repeats60).toBe(1);
    expect(varietyOf(rep, lists).pass.sixty).toBe(false);
    const miss = ok.map((r) => ({ ...r, graphics: ['g1'] }));
    expect(varietyOf(miss, lists).missing.graphics).toEqual(['g2']);
    const heavy = ok.map((r, i) => ({ ...r, frame: i < 16 ? 'a' : r.frame }));
    expect(varietyOf(heavy, lists).pass.share).toBe(false);
    // a repeat after the first 60 does not count against the 60-shuffle test
    expect(varietyOf([...ok, { ...ok[0] }], lists).repeats60).toBe(0);
  });
  test('Swiss passes all three in every format on the stub measure (row R5, Carried R13 item 4)', () => {
    for (const f of some(['1:1', '3:4', '9:16'] as const, 3, 0)) {
      const v = runVariety(stubMeasure, 'swiss', f, seeds(300, 60));
      console.log(`variety swiss ${f} (stub): repeats in 60 ${v.repeats60}; missing ${JSON.stringify(v.missing)}; top layout ${v.top.layout} ${(v.top.share * 100).toFixed(0)}%`);
      expect(v.count).toBe(seeds(300, 60));
      expect(v.repeats60, f).toBe(0);
      if (FULL) expect(v.pass, `swiss ${f}: ${JSON.stringify(v)}`).toEqual({ sixty: true, coverage: true, share: true });
    }
  }, 120000);
  test('Postmodern passes all three in every format counting both dialects, and each dialect alone meets the 60-shuffle test (row R6)', () => {
    for (const f of some(['1:1', '3:4', '9:16'] as const, 3, 1)) {
      const v = runVariety(stubMeasure, 'pomo', f, seeds(300, 60));
      console.log(`variety pomo ${f} (stub): repeats in 60 ${v.repeats60}; missing ${JSON.stringify(v.missing)}; top layout ${v.top.layout} ${(v.top.share * 100).toFixed(0)}%`);
      if (FULL) expect(v.pass, `pomo ${f}: ${JSON.stringify(v)}`).toEqual({ sixty: true, coverage: true, share: true });
      for (const dialect of ['icecream', 'photocopy'] as const) {
        const d = runVariety(stubMeasure, 'pomo', f, seeds(300, 60), undefined, { dialect });
        console.log(`variety pomo ${f} ${dialect} (stub): repeats in 60 ${d.repeats60}; missing ${JSON.stringify(d.missing)}; top layout ${d.top.layout} ${(d.top.share * 100).toFixed(0)}%`);
        expect(d.pass.sixty, `pomo ${f} ${dialect}: ${d.repeats60} repeats`).toBe(true);
        if (FULL) expect(d.missing, `pomo ${f} ${dialect}`).toEqual({ layouts: [], graphics: [], palettes: [], pairings: [] });
      }
    }
  }, 240000);
  test('Brutalist passes all three in every format on the stub measure (row R8, Carried R8 from R13)', () => {
    for (const f of some(['1:1', '3:4', '9:16'] as const, 3, 2)) {
      const v = runVariety(stubMeasure, 'brutal', f, seeds(300, 60));
      console.log(`variety brutal ${f} (stub): repeats in 60 ${v.repeats60}; missing ${JSON.stringify(v.missing)}; top layout ${v.top.layout} ${(v.top.share * 100).toFixed(0)}%`);
      expect(v.count).toBe(seeds(300, 60));
      expect(v.repeats60, f).toBe(0);
      if (FULL) expect(v.pass, `brutal ${f}: ${JSON.stringify(v)}`).toEqual({ sixty: true, coverage: true, share: true });
    }
  }, 120000);
  test('Vaporwave passes all three in every format on the stub measure (row R9, Carried R9 from R13)', () => {
    for (const f of some(['1:1', '3:4', '9:16'] as const, 3, 0)) {
      const v = runVariety(stubMeasure, 'vapor', f, seeds(300, 60));
      console.log(`variety vapor ${f} (stub): repeats in 60 ${v.repeats60}; missing ${JSON.stringify(v.missing)}; top layout ${v.top.layout} ${(v.top.share * 100).toFixed(0)}%`);
      expect(v.count).toBe(seeds(300, 60));
      expect(v.repeats60, f).toBe(0);
      if (FULL) expect(v.pass, `vapor ${f}: ${JSON.stringify(v)}`).toEqual({ sixty: true, coverage: true, share: true });
    }
  }, 240000);
  test('the 60-shuffle rule holds in 20 windows of 60 from different seed bases, every style and format, through Shuffle\'s guard (review R9 S1)', () => {
    for (const st of STYLE_IDS) for (const f of some(['1:1', '3:4', '9:16'] as const, 3, STYLE_IDS.indexOf(st))) {
      const w = varietyWindows(stubMeasure, st, f, seeds(20, 1));
      console.log(`variety windows ${st} ${f} (stub, guarded): ${JSON.stringify(w)}`);
      expect(w, `${st} ${f}`).toEqual(Array(seeds(20, 1)).fill(0));
    }
  }, 600000);
  test('the format runs are independent: each format has its own seed base (review R9 S1)', () => {
    const bases = (['1:1', '3:4', '9:16'] as const).map((f) => varietyBase(f));
    expect(new Set(bases).size).toBe(3);
    // the raw windows differ by format (before R9's fix the three runs drew the same 60 keys)
    const w = (['1:1', '3:4', '9:16'] as const).map((f) => JSON.stringify(varietyWindows(stubMeasure, 'vapor', f, 5, true)));
    expect(new Set(w).size, w.join(' ')).toBeGreaterThan(1);
  }, 120000);
  test('Vaporwave\'s own spread, without the guard: about 1.5 repeats in 60 or fewer on average over 20 windows (review R9 S1, measured)', () => {
    for (const f of ['1:1', '3:4', '9:16'] as const) {
      // the five facets of 8.0 are the first draw's. The second (705ec92, "lacks the tron meets miami vice ...") gives each page
      // a creature, turns no layout and has stars on nearly every page, which 8.0 counts as the second graphic: what tells its
      // pages apart is read by `sceneKey` (spec 8.4). Shuffle's guard still compares the five (the windows above, 0 repeats).
      for (const [draw, o] of [['first', { first: true }], ['second', { keyOf: sceneKey }]] as const) {
        const w = varietyWindows(stubMeasure, 'vapor', f, seeds(20, 1), true, o), mean = w.reduce((a, b) => a + b, 0) / w.length;
        console.log(`variety windows vapor ${f}, the ${draw} draw (stub, raw): ${JSON.stringify(w)}, mean ${mean.toFixed(2)}, clean ${w.filter((x) => x === 0).length} of 20`);
        if (FULL) expect(mean, `vapor ${f}, the ${draw} draw`).toBeLessThan(2.2);
      }
    }
  }, 300000);
  test('Vaporwave\'s scene key tells two pages apart by layout, the way they look, what is in them and palette, and by nothing else', () => {
    const g = (name: string, more: Partial<GraphicItem> = {}) => ({ kind: 'graphic', name, params: {}, ...more }) as GraphicItem, hero = (flip: number) => g('bust', { lead: true, params: { flip } });
    const key = (items: GraphicItem[], frame = 'idol', palette = 'p1') => sceneKey({ ...row(frame, [], palette), scene: sceneSig({ items }) }), a = key([g('stars'), g('sun'), hero(1)]);
    expect(key([g('sun'), g('horizon'), g('sun'), hero(1)]), 'stars, the glow and a second one of a kind tell nothing').toBe(a);
    for (const b of [key([g('sun'), hero(0)]), key([g('neon'), hero(1)]), key([g('sun'), g('city'), hero(1)]), key([g('sun'), hero(1)], 'leap'), key([g('sun'), hero(1)], 'idol', 'p2')]) expect(b).not.toBe(a);
  });
  test('freshDraw redraws a repeated key, at most the given number of times, and the recent list keeps 59', () => {
    let i = 0;
    const seq = ['a', 'a', 'b'];
    expect(freshDraw(() => seq[i++], (x) => x, ['a'])).toEqual({ value: 'b', key: 'b' });
    expect(freshDraw(() => 'a', (x) => x, ['a'], 3).key).toBe('a');
    let r: string[] = [];
    for (let k = 0; k < 100; k++) r = pushRecent(r, String(k));
    expect(r.length).toBe(VARIETY_WINDOW - 1);
    expect(r[r.length - 1]).toBe('99');
  });
});
