/**
 * Row R30: Simple on moods and energy (spec 3 v4, 9.4, 10.2, 10.4), on the stub measure. The smoke run repeats the 9.2
 * and 9.3 runs with the real fonts (`moods` part); the DOM lines (names, icons) are tested in the smoke's app part.
 */
import { secondDraw } from '../src/engine/parts/shared/second';
import { beforeAll, describe, expect, test } from 'vitest';
import { choosePalette, solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { registerPhoto, testPhoto } from '../src/engine/photo';
import { moodSpecs, runMoodIndependence, runMoods, seedSet } from '../src/engine/proof';
import { defaultSpec, ENERGIES, FACETS, migrate, MOODS, validate, type Mood, type Spec } from '../src/engine/spec';
import { chipsFor, editionOf, linesOf, moodDraw, moodLayout, offersFor, paletteOffers, poolOf } from '../src/engine/mood';
import { turnOdds, turnPick } from '../src/engine/energy';
import { ENERGY_LIST, HIDDEN_NAMES, RECIPES, hiddenIn, recipeOf } from '../src/data/moods';
import { LIBRARY, plainName } from '../src/data/palettes/library';
import { STYLES } from '../src/engine/styles';
import { FAMILIES } from '../src/engine/elements';
import { NO_LOCKS, newDesign, pushBack, reroll, shuffle, stepBack, withEnergy, withMood, withStyle } from '../src/app/state';
import { mix } from '../src/engine/rng';
import type { Item, Scene } from '../src/engine/scene';
import { readFileSync } from 'node:fs';
import { servesTiles } from '../src/data/palettes/fields';
import { floor, FULL, seeds, some } from './tier';

const PHOTO = 'mood-photo';
const V3_PHOTO = 'v3-library-photo';
beforeAll(() => { registerPhoto(testPhoto(PHOTO, 3000, 4000, 5)); registerPhoto(testPhoto(V3_PHOTO, 3000, 4000, 5)); });

/**
 * Review R30 E1: a v3 design with a library palette (Advanced's Any style switch, R29), as recorded at R29's build in
 * `tests/fixtures/v3-library-r29.json` (the same function made the fixture there): every fourth style and format,
 * light then dark, a palette of a shelf other than House.
 */
const V3_STY = ['swiss', 'brutal', 'pomo', 'vapor'] as const, V3_FMT = ['1:1', '3:4', '9:16', 'A'] as const;
function v3LibrarySpec(i: number, photo: boolean): Spec {
  // the library as it stood at R29 (R33's Bauhaus set joined the Movement shelf after it; the fixture's designs keep theirs)
  const d = defaultSpec(seedSet(i)), lib = LIBRARY.filter((p) => p.shelf !== 'house' && !p.style);
  return { ...d, style: V3_STY[i % 4], format: V3_FMT[(i >> 2) % 4], mode: (i >> 4) % 2 ? 'dark' : 'light',
    pick: { ...d.pick, palette: lib[(mix(i, 0x5eed) >>> 0) % lib.length].id }, photo: photo ? { id: V3_PHOTO, treatment: null, place: null } : null };
}
/** The FNV-1a hash of a Scene's JSON, R30's `repair` flag left out (it is new data on the same items). */
function v3SceneHash(s: Spec): { hash: string; layout: string } {
  const sc = solve(s, stubMeasure).scene, str = JSON.stringify(sc, (k, v) => (k === 'repair' ? undefined : v));
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return { hash: (h >>> 0).toString(16), layout: sc.layout };
}

const counter = (start = 1000) => { let n = start; return () => ++n; };
const moodSpec = (mood: Mood, i: number, energy: Spec['pick']['energy'] = 'bold'): Spec => {
  const d = defaultSpec(seedSet(i));
  return moodLayout({ ...d, pick: { ...d.pick, mood, energy } });
};
const fails = (r: { failures: { spec: Spec; failures: { rule: number; part: string; msg: string }[] }[] }) =>
  r.failures.map((f) => `${f.spec.pick.mood}/${f.spec.pick.energy} ${f.spec.style} ${f.spec.pick.dialect} ${f.spec.format} ${f.spec.mode} ${JSON.stringify(f.spec.seeds)}: ${f.failures.map((x) => `${x.rule} ${x.part} ${x.msg}`).join('; ')}`);
/** Graphics a design draws: every graphic item but the photo and the marks. */
const graphicsIn = (sc: Scene) => sc.items.filter((i: Item) => i.kind === 'graphic' && i.name !== 'photo' && i.layer !== 'mark').map((i) => (i as { name: string }).name);

describe('spec v4 (spec 3)', () => {
  test('a new spec is v4 with no mood; a v3 design migrates with no mood and no energy, its picks kept', () => {
    expect(defaultSpec().v).toBe(4);
    expect(validate(defaultSpec())).toEqual([]);
    const v3 = { v: 3, style: 'brutal', format: '1:1', seeds: { layout: 11, colour: 12, graphic: 13, type: 14 }, pick: { palette: 'newsprint', dialect: 'raw', elements: ['bars'], mood: 'dreamy' }, text: [] };
    const m = migrate(v3);
    expect(m.v).toBe(4);
    // a v3 file carries no mood: a field it holds by accident is read only where the build knows it (spec 3)
    expect([m.pick.palette, m.pick.dialect, m.pick.elements]).toEqual(['newsprint', 'raw', ['bars']]);
    const clean = migrate({ ...v3, pick: { palette: 'newsprint', dialect: 'raw', elements: ['bars'] } });
    expect([clean.pick.mood, clean.pick.energy]).toEqual([null, null]);
    expect(migrate({ ...v3, v: 4, pick: { mood: 'nope', energy: 'loud' } }).pick).toMatchObject({ mood: null, energy: null });
    expect(migrate({ ...v3, v: 4, pick: { mood: 'quirky', energy: 'wild' } }).pick).toMatchObject({ mood: 'quirky', energy: 'wild' });
    // saved and opened again unchanged
    const s = moodSpec('raw', 3, 'soft');
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  test('a v3 design draws the same Scene as before R30: with no mood the energy is read nowhere', () => {
    // the per-style Scene hashes of tests/snapshot.test.ts are unchanged at R30 (240 Scenes a style, v3 designs);
    // here: an energy on a design with no mood changes nothing
    for (let i = 0; i < 24; i++) {
      const s = defaultSpec(seedSet(i));
      s.style = (['swiss', 'brutal', 'pomo', 'vapor'] as const)[i % 4];
      s.format = (['1:1', '3:4', '9:16', 'A'] as const)[i % 4];
      const a = solve(s, stubMeasure).scene;
      for (const energy of ENERGIES) expect(JSON.stringify(solve({ ...s, pick: { ...s.pick, energy } }, stubMeasure).scene)).toBe(JSON.stringify(a));
    }
  });
  test('a v3 design with a library palette draws as at R29, except with a photo where R29 fell back (spec 3 v4, review R30 E1)', () => {
    const fx = JSON.parse(readFileSync(new URL('./fixtures/v3-library-r29.json', import.meta.url), 'utf8')) as { designs: { i: number; palette: string; plain: string; photo: string; photoLayout: string }[] };
    expect(fx.designs).toHaveLength(60);
    const moved: number[] = [];
    const read = some(fx.designs, 5);
    for (const d of read) {
      const a = v3LibrarySpec(d.i, false), b = v3LibrarySpec(d.i, true);
      expect(a.pick.palette, `seed set ${d.i}`).toBe(d.palette);
      // without a photo: the same Scene as R29 drew
      expect(v3SceneHash(a).hash, `seed set ${d.i}, no photo`).toBe(d.plain);
      const h = v3SceneHash(b);
      if (h.hash === d.photo) continue;
      // with a photo: only a design R29 drew as its fallback may differ, and it now draws a layout of its own
      expect(d.photoLayout, `seed set ${d.i}, with a photo: R29 drew ${d.photoLayout}, R30 draws another Scene`).toBe('fallback');
      expect(h.layout, `seed set ${d.i}, with a photo`).not.toBe('fallback');
      moved.push(d.i);
    }
    // spec 3: 13 of these 60, every one a fallback at R29
    expect(moved).toEqual(read.filter((d) => d.photoLayout === 'fallback').map((d) => d.i));
    if (FULL) expect(moved).toHaveLength(13);
  });
  test('an empty Elements list draws no graphic; Text only draws none, and no layout whose graphic box is left empty, over 300 seeds (tested on the Scene)', () => {
    const drew: string[] = [], boxed: string[] = [], seen = new Set<string>();
    // the layouts built round a graphic box (review R30 S3): Text only's recipe lines leave them out
    const graphicBoxed = ['graphic-above', 'graphic-below', 'full-bleed', 'column', 'diagonal', 'matrix', 'strip', 'modules', 'screen'];
    for (let i = 0; i < seeds(300, 40); i++) {
      const s = { ...moodSpec('textonly', i, ENERGIES[i % 3]), format: (['1:1', '3:4', '9:16', 'A'] as const)[i % 4], mode: (i % 2 ? 'dark' : 'light') as Spec['mode'] };
      expect(s.pick.elements).toEqual([]);
      const sc = solve(s, stubMeasure).scene, g = graphicsIn(sc);
      if (g.length) drew.push(`${i} ${s.style} ${s.pick.dialect}: ${g.join(',')}`);
      const line = linesOf('textonly').find((l) => l.style === s.style && l.dialect === s.pick.dialect)!;
      if (graphicBoxed.includes(sc.frame) || (line.layouts && !line.layouts.includes(sc.frame))) boxed.push(`${i} ${s.style} ${s.pick.dialect}: ${sc.frame} (${sc.layout})`);
      seen.add(sc.frame);
    }
    expect(drew).toEqual([]);
    expect(boxed).toEqual([]);
    // every layout of the lists is drawn: a coverage of 300 designs
    if (FULL) for (const l of linesOf('textonly')) for (const x of l.layouts ?? []) expect(seen.has(x), `${l.style} ${l.dialect} ${x}`).toBe(true);
  });
});

describe('the recipes (spec 10.4)', () => {
  test('six moods, three energies, weights summing to 100, every line a built style and dialect', () => {
    expect(RECIPES.map((r) => r.id)).toEqual([...MOODS]);
    expect(ENERGY_LIST.map((e) => e.id)).toEqual([...ENERGIES]);
    for (const r of RECIPES) {
      expect(r.lines.reduce((a, l) => a + l.w, 0), r.id).toBe(100);
      for (const l of r.lines) {
        const ds = STYLES[l.style].parts.layout.dialects ?? [];
        if (l.dialect) expect(ds, `${r.id} ${l.style}`).toContain(l.dialect);
        else expect(ds, `${r.id} ${l.style}`).toEqual([]);
        // a line's layout list (review R30 S3) names layouts of its dialect
        const own = l.dialect ? STYLES[l.style].parts.layout.layoutsOf?.[l.dialect] ?? [] : STYLES[l.style].parts.layout.layouts;
        for (const x of l.layouts ?? []) expect(own, `${r.id} ${l.style} ${l.dialect}`).toContain(x);
      }
    }
  });
  test('Geometric writes Lines, Dots, Circles and Shapes; every line of it can draw a graphic from them', () => {
    const fam = FAMILIES.filter((f) => ['lines', 'dots', 'circles', 'shapes'].includes(f.id)).flatMap((f) => f.members);
    for (const l of recipeOf('geometric').lines) {
      const own = STYLES[l.style].parts.graphics.vocabOf?.[l.dialect!] ?? STYLES[l.style].parts.graphics.vocab;
      expect(own.filter((x) => fam.includes(x)).length, `${l.style} ${l.dialect}`).toBeGreaterThan(0);
    }
    for (let i = 0; i < 40; i++) {
      const d = moodDraw('geometric', mix(9, i));
      expect(d.elements!.length).toBeGreaterThan(0);
      expect(d.elements!.every((x) => !['topo', 'ridges', 'flow', 'sections', 'waves', 'numeral', 'arrow', 'crosshairs', 'burst'].includes(x))).toBe(true);
    }
  });
  test('in 300 shuffles of each mood every style and dialect of its recipe appears, none above its weight plus 10 points', () => {
    for (const m of MOODS) {
      const n: Record<string, number> = {};
      let s = moodSpec(m, 0);
      for (let i = 0; i < seeds(300, 40); i++) {
        s = shuffle(s, NO_LOCKS, counter(i * 10 + 7));
        const k = `${s.style} ${s.pick.dialect}`;
        n[k] = (n[k] ?? 0) + 1;
      }
      for (const l of linesOf(m)) {
        const got = n[`${l.style} ${l.dialect}`] ?? 0;
        if (FULL) expect(got, `${m}: ${l.style} ${l.dialect} ${JSON.stringify(n)}`).toBeGreaterThan(0);
        if (FULL) expect((got / 300) * 100, `${m}: ${l.style} ${l.dialect} ${JSON.stringify(n)}`).toBeLessThanOrEqual(l.w + 10);
      }
      if (FULL) expect(Object.keys(n).length, m).toBe(linesOf(m).length);
    }
  });
});

describe('the energy (spec 10.4)', () => {
  test('Soft draws no transform; Wild turns at twice the style\'s odds; Bold as the style; no mood: as before', () => {
    const odds = ['none', 'none', 'none', 'none', 'tilt', 'quarter'] as const;
    const at = (mood: Mood | null, energy: Spec['pick']['energy']) => {
      const n: Record<string, number> = { none: 0, tilt: 0, quarter: 0 };
      for (let i = 0; i < 6000; i++) n[turnPick(odds, (i + 0.5) / 6000, { pick: { ...defaultSpec().pick, mood, energy } })]++;
      return n;
    };
    expect(at('clean', 'soft')).toEqual({ none: 6000, tilt: 0, quarter: 0 });
    expect(at('clean', 'bold')).toEqual({ none: 4000, tilt: 1000, quarter: 1000 });
    expect(at(null, 'wild')).toEqual({ none: 4000, tilt: 1000, quarter: 1000 });
    expect(at('clean', 'wild')).toEqual({ none: 2000, tilt: 2000, quarter: 2000 });
    const p = { pick: { ...defaultSpec().pick, mood: 'quirky' as Mood } };
    expect(turnOdds(1 / 6, { pick: { ...p.pick, energy: 'wild' } })).toBeCloseTo(1 / 3, 9);
    expect(turnOdds(1 / 6, { pick: { ...p.pick, energy: 'soft' } })).toBe(0);
  });
  test('on the Scene: Soft designs are never turned; Wild designs turn about twice as often as Bold', () => {
    const turned = (e: Spec['pick']['energy']) => {
      let t = 0;
      for (const m of ['clean', 'quirky', 'raw', 'dreamy'] as Mood[]) for (let i = 0; i < seeds(60, 10); i++) if (solve({ ...moodSpec(m, i, e), format: '3:4' }, stubMeasure).scene.transform !== 'none') t++;
      return t;
    };
    expect(turned('soft')).toBe(0);
    const b = turned('bold'), w = turned('wild');
    if (FULL) expect(w).toBeGreaterThan(b * 1.4);
  });
  test('the palette pools: every library palette is in Soft\'s or Bold\'s; Wild\'s holds the fluoro and clash ones', () => {
    const soft = new Set(poolOf('soft').map((p) => p.id)), bold = new Set(poolOf('bold').map((p) => p.id)), wild = poolOf('wild');
    for (const p of LIBRARY) expect(soft.has(p.id) || bold.has(p.id), p.id).toBe(true);
    expect(wild.every((p) => p.tags.includes('fluoro') || p.tags.includes('clash'))).toBe(true);
    for (const e of ENERGIES) expect(poolOf(e).length, e).toBeGreaterThanOrEqual(12);
  });
});

describe('9.3 and determinism with a mood set (spec 9.4)', () => {
  test('the same seeds, mood and energy give the same design', () => {
    for (const m of MOODS) for (const e of ENERGIES) for (let i = 0; i < 4; i++) {
      const a = moodSpec(m, i, e), b = moodSpec(m, i, e);
      expect(b).toEqual(a);
      expect(JSON.stringify(solve(b, stubMeasure).scene)).toBe(JSON.stringify(solve(a, stubMeasure).scene));
      // Shuffle from the same design with the same new seeds gives the same design
      expect(shuffle(a, NO_LOCKS, counter(i))).toEqual(shuffle(b, NO_LOCKS, counter(i)));
    }
  });
  for (const m of MOODS) {
    test(`${m}: the colour seed and the type seed move no box, the layout seed changes no palette, Light/Dark moves no box`, () => {
      const r = runMoodIndependence(stubMeasure, { moods: [m], n: seeds(12, 1) });
      expect(r.count).toBe(seeds(12, 1) * 3 * 4 * 2);
      expect(r.failures.map((f) => `${f.facet}: ${f.spec.pick.energy} ${f.spec.style} ${f.spec.pick.dialect} ${f.spec.format} ${f.spec.mode} ${JSON.stringify(f.spec.seeds)}`)).toEqual([]);
    }, 1200000);
  }
});

describe('9.2 for every mood at every energy over 200 seeds, every format and mode (spec 9.4)', () => {
  for (const m of MOODS) for (const photo of [false, true]) {
    test(`${m}${photo ? ', with a photo' : ''}`, () => {
      const r = runMoods(stubMeasure, { moods: [m], n: seeds(200, photo ? 3 : 7), ...(photo ? { photo: { id: PHOTO, treatment: null, place: null } } : {}) });
      expect(r.count).toBe(seeds(200, photo ? 3 : 7) * 3 * 4 * 2);
      // a fallback the mood causes: none; one the same design with no mood falls back on too is the style's (stub measure)
      expect(r.fallbacks, `${m} fallbacks: ${JSON.stringify(r.fallbackSpecs.slice(0, 2))}`).toBe(0);
      // the twin pins the mood design's palette, layout and transform (review R30 M6); measured at the R30 fix on the stub:
      // Text only 2 (Heavy 1:1, the eight-word title), every other mood 0
      expect(r.inherited, `${m}: fallbacks of the styles themselves`).toBeLessThanOrEqual(m === 'textonly' ? 2 : 0);
      expect(fails(r)).toEqual([]);
      if (FULL) for (const l of linesOf(m)) expect(r.styles[`${l.style}${l.dialect ? ' ' + l.dialect : ''}`] ?? 0, `${m} drew ${l.style} ${l.dialect}`).toBeGreaterThan(0);
    }, 3600000);
  }
});

describe('a mood and its energy (spec 10.4, 10.2)', () => {
  const base = (): Spec => ({ ...moodSpec('clean', 5), format: '9:16', mode: 'dark', finish: 'grunge', marks: 'full', photo: { id: PHOTO, treatment: 'duotone', place: { role: 'disc' } } });
  const kept = (s: Spec) => JSON.stringify([s.finish, s.marks, s.format, s.mode, s.photo, (s as { logo?: unknown }).logo ?? null]);
  test('change neither finish, marks, format, mode, photo nor logo', () => {
    const s = { ...base(), logo: { id: 'l1', colour: null, place: null, size: 'm' } } as Spec;
    for (const m of MOODS) {
      expect(kept(withMood(s, m)), m).toBe(kept(s));
      for (const e of ENERGIES) expect(kept(withEnergy(withMood(s, m), e)), `${m} ${e}`).toBe(kept(s));
      // Shuffle and New layout under a mood (which draw a new style) keep them as they do without one: the photo stays,
      // its place and treatment are the layout and graphic streams' (spec 3, 8.9) and go as they go with no mood
      const sh = shuffle(withMood(s, m), NO_LOCKS, counter(3)), sh0 = shuffle({ ...s, pick: { ...s.pick, mood: null } }, NO_LOCKS, counter(3));
      expect(kept(sh), m).toBe(kept(sh0));
      expect(sh.photo!.id).toBe(PHOTO);
      const nl = reroll(withMood(s, m), 'layout', counter(4)), nl0 = reroll({ ...s, pick: { ...s.pick, mood: null } }, 'layout', counter(4));
      expect(kept(nl), m).toBe(kept(nl0));
    }
  });
  test('a mood tile writes the draw its tile showed; Layout locked holds style, dialect and Elements; a style choice clears the mood', () => {
    const s = defaultSpec(seedSet(8));
    for (const m of MOODS) {
      const t = withMood(s, m), d = moodDraw(m, s.seeds.layout);
      expect([t.style, t.pick.dialect, t.pick.elements, t.pick.mood, t.pick.energy]).toEqual([d.style, d.dialect, d.elements, m, 'bold']);
      expect(t.seeds).toEqual(s.seeds);
      for (let i = 0; i < 20; i++) {
        const n = shuffle(t, { ...NO_LOCKS, layout: true }, counter(i * 5));
        expect([n.style, n.pick.dialect, n.pick.elements]).toEqual([t.style, t.pick.dialect, t.pick.elements]);
      }
    }
    expect(withStyle(withMood(s, 'quirky'), 'swiss').pick.mood).toBeNull();
    // a v3 design (no mood): Shuffle keeps its style until a mood is tapped (spec 10.4)
    const old = { ...defaultSpec(seedSet(2)), style: 'vapor' as const };
    for (let i = 0; i < 10; i++) expect(shuffle(old, NO_LOCKS, counter(i)).style).toBe('vapor');
  });
  test('an energy tap on a design with no mood keeps its palette pick and colour edits (review R30 S1)', () => {
    const v3 = { ...defaultSpec(seedSet(6)), style: 'swiss' as const, pick: { ...defaultSpec(seedSet(6)).pick, palette: 'night', colours: { light: { ink: '#112233' } } } } as Spec;
    for (const e of ENERGIES) {
      const t = withEnergy(v3, e);
      expect([t.pick.energy, t.pick.palette, t.pick.colours]).toEqual([e, 'night', { light: { ink: '#112233' } }]);
      expect(JSON.stringify(solve(t, stubMeasure).scene)).toBe(JSON.stringify(solve(v3, stubMeasure).scene));
    }
    // with a mood the energy draws a new palette: the pick and the edits go (spec 10.4)
    const m = withEnergy({ ...v3, pick: { ...v3.pick, mood: 'clean', energy: 'bold' } }, 'soft');
    expect([m.pick.palette, m.pick.colours]).toEqual([null, null]);
  });
  test('a mood that draws a new style carries an own palette id as its library id (review R30 S2)', () => {
    // Swiss's `night` and Vaporwave's `night` are two palettes: from Swiss to Vaporwave the pick is `swiss-night`
    const i = [...Array(400).keys()].find((k) => moodDraw('dreamy', defaultSpec(seedSet(k)).seeds.layout).style === 'vapor')!;
    const d = defaultSpec(seedSet(i));
    const v3 = { ...d, style: 'swiss' as const, pick: { ...d.pick, palette: 'night' } } as Spec;
    const t = withMood(v3, 'dreamy');
    expect(t.style).toBe('vapor');
    expect(t.pick.palette).toBe('swiss-night');
    expect(solve(t, stubMeasure).scene.palette).toBe('swiss-night');
    const a = choosePalette(v3), b = choosePalette(t);
    expect([b.ground, b.ink, b.accent]).toEqual([a.ground, a.ink, a.accent]);
    // the bug: the own id read in Vaporwave's list is Vaporwave's own Night, another palette
    const wrong = choosePalette({ ...t, pick: { ...t.pick, palette: 'night' } });
    expect([wrong.ground, wrong.ink, wrong.accent]).not.toEqual([a.ground, a.ink, a.accent]);
    // Shuffle with Colour locked under a mood: the same rule
    const j = [...Array(400).keys()].find((k) => moodDraw('dreamy', 5000 + k).style === 'vapor')!;
    const sh = shuffle({ ...d, style: 'swiss', pick: { ...d.pick, mood: 'dreamy', energy: 'bold', palette: 'night', dialect: 'now' } } as Spec, { ...NO_LOCKS, colour: true }, () => 5000 + j);
    expect([sh.style, sh.pick.palette]).toEqual(['vapor', 'swiss-night']);
    // the same style: the own id stays; a library id stays across styles
    const k = [...Array(400).keys()].find((x) => moodDraw('dreamy', defaultSpec(seedSet(x)).seeds.layout).style === 'swiss')!;
    expect(withMood({ ...defaultSpec(seedSet(k)), style: 'swiss', pick: { ...defaultSpec(seedSet(k)).pick, palette: 'night' } } as Spec, 'dreamy').pick.palette).toBe('night');
    expect(withMood({ ...v3, pick: { ...v3.pick, palette: 'wada-182' } }, 'dreamy').pick.palette).toBe('wada-182');
  });
  test('a new design in Simple starts with mood Clean, energy Bold', () => {
    const n = newDesign({ layout: 1, colour: 2, graphic: 3, type: 4 });
    // R33: Clean draws Bauhaus Neue too (spec 10.4); seed 1 now draws it, so the style is one of Clean's lines
    expect([n.pick.mood, n.pick.energy]).toEqual(['clean', 'bold']);
    expect(recipeOf('clean').lines.map((l) => l.style)).toContain(n.style);
  });
});

describe('proposed palettes (spec 10.2)', () => {
  test('five offers, the first drawn; New palettes changes the palette and no box, graphic or pairing', () => {
    for (let i = 0; i < 40; i++) {
      const s = { ...moodSpec(MOODS[i % 6], i, ENERGIES[i % 3]), format: (['1:1', '3:4', '9:16', 'A'] as const)[i % 4] };
      // (Tiles draws from the pool's palettes that serve it, R39; De Stijl from its own eight, RSTR-8; Vaporwave's second draw from its own eight too, RSTR-VAPOR)
      const own = s.style === 'destijl' || (s.style === 'vapor' && secondDraw(s, 'colour')), offers = own ? offersFor(s) : paletteOffers(s.seeds.colour, s.pick.energy, 5, s.style, editionOf(s));
      expect(offers).toHaveLength(5);
      expect(new Set(offers.map((p) => p.id)).size).toBe(5);
      const a = solve(s, stubMeasure).scene;
      expect(a.palette).toBe(offers[0].id);
      const n = reroll(s, 'colour', counter(i));
      expect(n.seeds.colour).not.toBe(s.seeds.colour);
      for (const f of FACETS) if (f !== 'colour') expect(n.seeds[f]).toBe(s.seeds[f]);
      const b = solve(n, stubMeasure).scene;
      expect(b.palette).toBe(own ? offersFor(n)[0].id : paletteOffers(n.seeds.colour, n.pick.energy, 1, n.style, editionOf(n))[0].id);
      const box = (sc: Scene) => JSON.stringify(sc.items.filter((x) => !(x.kind === 'rect' && x.repair)).map((x) => [x.kind, x.kind === 'graphic' ? [x.name, x.box, x.params.seed] : 0, x.quad.map((p) => p.map((v) => Math.round(v)))]));
      expect(box(b), `seed set ${i}`).toBe(box(a));
      expect(b.graphics).toEqual(a.graphics);
      expect(b.pairing).toBe(a.pairing);
    }
  });
  test('a chip tap sets pick.palette and draws it; Back returns the earlier offers', () => {
    const s = moodSpec('geometric', 4, 'wild');
    const offers = paletteOffers(s.seeds.colour, s.pick.energy);
    const chip = { ...s, pick: { ...s.pick, palette: offers[3].id } };
    expect(solve(chip, stubMeasure).scene.palette).toBe(offers[3].id);
    // the offers come from the colour seed: a chip tap leaves them as they were
    expect(paletteOffers(chip.seeds.colour, chip.pick.energy).map((p) => p.id)).toEqual(offers.map((p) => p.id));
    let doc: { spec: Spec; back: Spec[] } = { spec: chip, back: [] };
    const next = reroll(chip, 'colour', counter(77));
    expect(next.pick.palette).toBeNull();
    doc = { spec: next, back: pushBack(doc.back, doc.spec) };
    expect(paletteOffers(doc.spec.seeds.colour, doc.spec.pick.energy).map((p) => p.id)).not.toEqual(offers.map((p) => p.id));
    doc = stepBack(doc);
    expect(paletteOffers(doc.spec.seeds.colour, doc.spec.pick.energy).map((p) => p.id)).toEqual(offers.map((p) => p.id));
    expect(doc.spec.pick.palette).toBe(offers[3].id);
  });
  test('bundle 12 M2: a picked palette the offers lack is the first chip, then four offers; else the chips are the offers', () => {
    const s = moodSpec('geometric', 4, 'wild');
    const offers = offersFor(s).map((o) => o.id);
    expect(chipsFor(s).map((o) => o.id)).toEqual(offers);
    expect(chipsFor({ ...s, pick: { ...s.pick, palette: offers[2] } }).map((o) => o.id)).toEqual(offers);
    const other = LIBRARY.find((p) => !offers.includes(p.id))!;
    const chips = chipsFor({ ...s, pick: { ...s.pick, palette: other.id } });
    expect(chips.map((o) => o.id)).toEqual([other.id, ...offers.slice(0, 4)]);
    expect(chips[0].colours.length).toBeGreaterThan(1);
    // a style's own id (the sheet's Swiss design picks 'cobalt')
    const own = STYLES[s.style].parts.palette.list.find((p) => !offers.includes(p.id))!;
    const mine = chipsFor({ ...s, pick: { ...s.pick, palette: own.id } });
    expect(mine.map((o) => o.id)).toEqual([own.id, ...offers.slice(0, 4)]);
    expect(mine[0].colours.length).toBeGreaterThan(1);
  });
  test('names Simple shows carry no style, dialect or movement name', () => {
    for (const p of LIBRARY) {
      const n = plainName(p.id);
      expect(n.length, p.id).toBeGreaterThan(0);
      expect(hiddenIn(n), p.id).toEqual([]);
    }
    for (const r of RECIPES) expect(hiddenIn(r.name)).toEqual([]);
  });
  test('review R33 S2: hiddenIn sees every name, Bauhaus\' Neue among them, and reads a font\'s own name as the font\'s', () => {
    for (const w of HIDDEN_NAMES) expect(hiddenIn(`a ${w.toLowerCase()}, b`), w).toContain(w);
    expect(HIDDEN_NAMES).toContain('Neue');
    expect(hiddenIn('Bebas Neue')).toEqual([]);
    expect(hiddenIn('Dialect Neue, set in Bebas Neue')).toEqual(['Neue']);
    expect(hiddenIn('Nowhere')).toEqual([]);
    // no palette name loses a word to it
    for (const p of LIBRARY) expect(p.name, p.id).not.toMatch(/\bneue\b/i);
  });
  test('every mood design over the proof seeds draws from its energy\'s pool', () => {
    for (const s of moodSpecs({ n: seeds(4, 1) })) {
      const id = solve(s, stubMeasure).scene.palette;
      expect(poolOf(s.pick.energy).some((p) => p.id === id), `${s.pick.energy} ${id}`).toBe(true);
    }
  });
});

describe('R39: Tiles joins Geometric and Quirky (spec 10.4)', () => {
  test('Geometric and Quirky each give Tiles 20, the other lines scaled down by 0.8', () => {
    // R33 gives Bauhaus Dessau 10 and R34 De Stijl 10, these scaled by 0.8 (spec 10.4): Tiles 16 of 100
    expect(recipeOf('geometric').lines.map((l) => [l.style, l.dialect, l.w])).toEqual([['swiss', 'zurich', 19.2], ['swiss', 'now', 9.6], ['swiss', 'basel', 9.6], ['brutal', 'heavy', 9.6], ['tiles', null, 12], ['bauhaus', 'dessau', 10], ['destijl', null, 10], ['constructivist', null, 10], ['artdeco', null, 10]]);
    expect(recipeOf('quirky').lines.map((l) => [l.style, l.dialect, l.w])).toEqual([['pomo', 'icecream', 48], ['brutal', 'neo', 32], ['tiles', null, 20]]);
    for (const m of MOODS.filter((x) => x !== 'geometric' && x !== 'quirky')) expect(recipeOf(m).lines.some((l) => l.style === 'tiles'), m).toBe(false);
  });
  test('with a mood of Geometric or Quirky, Tiles is drawn within 6 points of 20 in 100 over 600 shuffles', () => {
    for (const m of ['geometric', 'quirky'] as Mood[]) {
      let s = moodSpec(m, 3), t = 0;
      for (let i = 0; i < seeds(600, 40); i++) {
        s = shuffle(s, NO_LOCKS, counter(i * 10 + 11));
        if (s.style === 'tiles') t++;
      }
      const pct = (t / 600) * 100;
      if (FULL) expect(Math.abs(pct - 20), `${m}: Tiles in ${pct.toFixed(1)} of 100`).toBeLessThanOrEqual(6);
    }
  });
  test('a Tiles design under a mood draws a palette of its energy\'s pool that serves Tiles; its offers are those; 9.2 and the tile rules hold (runMoods)', () => {
    let n = 0;
    for (const e of ENERGIES) for (let i = 0; i < 400 && n < seeds(60, 12) * (ENERGIES.indexOf(e) + 1); i++) {
      const s = moodSpec('geometric', 7000 + i, e);
      if (s.style !== 'tiles') continue;
      n++;
      const sc = solve(s, stubMeasure).scene, p = LIBRARY.find((x) => x.id === sc.palette)!;
      expect(p, sc.palette).toBeDefined();
      expect(servesTiles(p), `${sc.palette} ${e}`).toBe(true);
      expect(poolOf(e).some((x) => x.id === p.id)).toBe(true);
      expect(offersFor(s)[0].id).toBe(sc.palette);
      for (const o of offersFor(s)) expect(servesTiles(LIBRARY.find((x) => x.id === o.id)!), o.id).toBe(true);
    }
    expect(n).toBe(3 * seeds(60, 12));
    // the other styles draw from the whole pool, as before
    expect(poolOf('bold', 'swiss').length).toBe(poolOf('bold').length);
    expect(poolOf('bold', 'tiles').length).toBeLessThan(poolOf('bold').length);
  });
  test('review R39 S3: Tiles\' offers are the palettes of the whole pool\'s draw that serve Tiles, in its order; the other styles\' offers are unchanged', () => {
    for (const e of ENERGIES) for (let i = 0; i < seeds(60, 40); i++) {
      const seed = 900 + i * 7919, all = paletteOffers(seed, e, poolOf(e).length).map((p) => p.id);
      expect(paletteOffers(seed, e, 5, 'tiles').map((p) => p.id)).toEqual(all.filter((id) => servesTiles(LIBRARY.find((p) => p.id === id)!)).slice(0, 5));
      expect(paletteOffers(seed, e, 5, 'swiss').map((p) => p.id)).toEqual(all.slice(0, 5));
      // a first offer that serves Tiles is Tiles' first offer too
      if (servesTiles(LIBRARY.find((p) => p.id === all[0])!)) expect(paletteOffers(seed, e, 1, 'tiles')[0].id).toBe(all[0]);
    }
  });
  test('review R39 S3: with Colour locked under Geometric or Quirky the palette never moves over 600 shuffles; Tiles is drawn only where it serves the held palette', () => {
    for (const m of ['geometric', 'quirky'] as Mood[]) for (const e of ENERGIES) {
      let s = moodSpec(m, 5, e), t = 0, moved = 0, tilesBad = 0;
      // a few starts, each a palette of its own
      for (let start = 0; start < 6; start++) {
        s = shuffle(moodSpec(m, 40 + start, e), NO_LOCKS, counter(start * 9000));
        const pal = choosePalette(s).id;
        for (let i = 0; i < seeds(100, 40); i++) {
          s = shuffle(s, { ...NO_LOCKS, colour: true }, counter(start * 9000 + i * 10 + 11));
          if (choosePalette(s).id !== pal) moved++;
          if (s.style === 'tiles') { t++; if (!servesTiles(LIBRARY.find((p) => p.id === pal)!)) tilesBad++; }
        }
      }
      expect(moved, `${m} ${e}`).toBe(0);
      expect(tilesBad, `${m} ${e}`).toBe(0);
      // New layout holds it too
      const r = reroll(s, 'layout', counter(4242));
      expect(choosePalette(r).id).toBe(choosePalette(s).id);
    }
    // a held palette that serves Tiles still lets the mood draw Tiles
    const good = LIBRARY.find((p) => servesTiles(p) && p.tags.some((x) => ['vibrant', 'mono'].includes(x)))!;
    let s: Spec = { ...moodSpec('geometric', 3), pick: { ...moodSpec('geometric', 3).pick, palette: good.id } }, t = 0;
    for (let i = 0; i < seeds(300, 40); i++) { s = shuffle(s, { ...NO_LOCKS, colour: true }, counter(i * 10 + 3)); if (s.style === 'tiles') t++; expect(choosePalette(s).id).toBe(good.id); }
    expect(t).toBeGreaterThan(floor(30));
    // a held palette that does not serve Tiles: every other draw is the one the unpinned design makes
    const bad = LIBRARY.find((p) => !servesTiles(p))!;
    for (let i = 0; i < seeds(400, 40); i++) {
      const seed = 1000 + i * 31, a = moodDraw('quirky', seed), b = moodDraw('quirky', seed, true);
      if (a.style !== 'tiles') expect(b).toEqual(a);
      else expect(b.style).not.toBe('tiles');
    }
    expect(moodLayout({ ...moodSpec('quirky', 1), pick: { ...moodSpec('quirky', 1).pick, palette: bad.id } }).style).not.toBe('tiles');
    // no mood: Shuffle with Colour locked pins nothing
    const v3: Spec = { ...defaultSpec(seedSet(2)), style: 'tiles' };
    expect(shuffle(v3, { ...NO_LOCKS, colour: true }, counter(5)).pick.palette).toBeNull();
  });
  test('a library palette picked that cannot serve Tiles reads as unpicked there', () => {
    const bad = LIBRARY.find((p) => !servesTiles(p))!;
    const s = moodSpec('quirky', 11);
    const t: Spec = { ...s, style: 'tiles', pick: { ...s.pick, dialect: null, palette: bad.id } };
    expect(choosePalette(t).id).not.toBe(bad.id);
    expect(choosePalette({ ...t, style: 'swiss', pick: { ...t.pick, dialect: 'zurich' } }).id).toBe(bad.id);
  });
  test('Tiles\' eight palettes are in the library\'s House shelf (spec 5.1), named without the style in Simple', () => {
    const own = LIBRARY.filter((p) => p.shelf === 'house' && p.style === 'tiles');
    expect(own.length).toBe(STYLES.tiles.parts.palette.list.length);
    expect(own.length).toBeGreaterThanOrEqual(8);
    for (const p of own) {
      expect(p.id.startsWith('tiles-')).toBe(true);
      expect(p.light.fields!.length).toBeGreaterThanOrEqual(5);
      expect(plainName(p.id)).not.toMatch(/Tiles/);
      expect(p.tags.length).toBeGreaterThan(0);
    }
  });
});
