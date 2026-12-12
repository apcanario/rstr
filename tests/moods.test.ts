/**
 * Row R30: Simple on moods and energy (spec 3 v4, 9.4, 10.2, 10.4), on the stub measure. The smoke run repeats the 9.2
 * and 9.3 runs with the real fonts (`moods` part); the DOM lines (names, icons) are tested in the smoke's app part.
 */
import { beforeAll, describe, expect, test } from 'vitest';
import { solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { registerPhoto, testPhoto } from '../src/engine/photo';
import { moodSpecs, runMoodIndependence, runMoods, seedSet } from '../src/engine/proof';
import { defaultSpec, ENERGIES, FACETS, migrate, MOODS, validate, type Mood, type Spec } from '../src/engine/spec';
import { linesOf, moodDraw, moodLayout, paletteOffers, poolOf } from '../src/engine/mood';
import { turnOdds, turnPick } from '../src/engine/energy';
import { ENERGY_LIST, HIDDEN_NAMES, RECIPES, recipeOf } from '../src/data/moods';
import { LIBRARY, plainName } from '../src/data/palettes/library';
import { STYLES } from '../src/engine/styles';
import { FAMILIES } from '../src/engine/elements';
import { NO_LOCKS, newDesign, pushBack, reroll, shuffle, stepBack, withEnergy, withMood, withStyle } from '../src/app/state';
import { mix } from '../src/engine/rng';
import type { Item, Scene } from '../src/engine/scene';

const PHOTO = 'mood-photo';
beforeAll(() => { registerPhoto(testPhoto(PHOTO, 3000, 4000, 5)); });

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
  test('an empty Elements list draws no graphic; Text only draws none over 300 seeds (tested on the Scene)', () => {
    const drew: string[] = [];
    for (let i = 0; i < 300; i++) {
      const s = { ...moodSpec('textonly', i, ENERGIES[i % 3]), format: (['1:1', '3:4', '9:16', 'A'] as const)[i % 4], mode: (i % 2 ? 'dark' : 'light') as Spec['mode'] };
      expect(s.pick.elements).toEqual([]);
      const g = graphicsIn(solve(s, stubMeasure).scene);
      if (g.length) drew.push(`${i} ${s.style} ${s.pick.dialect}: ${g.join(',')}`);
    }
    expect(drew).toEqual([]);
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
      for (let i = 0; i < 300; i++) {
        s = shuffle(s, NO_LOCKS, counter(i * 10 + 7));
        const k = `${s.style} ${s.pick.dialect}`;
        n[k] = (n[k] ?? 0) + 1;
      }
      for (const l of linesOf(m)) {
        const got = n[`${l.style} ${l.dialect}`] ?? 0;
        expect(got, `${m}: ${l.style} ${l.dialect} ${JSON.stringify(n)}`).toBeGreaterThan(0);
        expect((got / 300) * 100, `${m}: ${l.style} ${l.dialect} ${JSON.stringify(n)}`).toBeLessThanOrEqual(l.w + 10);
      }
      expect(Object.keys(n).length, m).toBe(linesOf(m).length);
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
      for (const m of ['clean', 'quirky', 'raw', 'dreamy'] as Mood[]) for (let i = 0; i < 60; i++) if (solve({ ...moodSpec(m, i, e), format: '3:4' }, stubMeasure).scene.transform !== 'none') t++;
      return t;
    };
    expect(turned('soft')).toBe(0);
    const b = turned('bold'), w = turned('wild');
    expect(w).toBeGreaterThan(b * 1.4);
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
      const r = runMoodIndependence(stubMeasure, { moods: [m], n: 12 });
      expect(r.count).toBe(12 * 3 * 4 * 2);
      expect(r.failures.map((f) => `${f.facet}: ${f.spec.pick.energy} ${f.spec.style} ${f.spec.pick.dialect} ${f.spec.format} ${f.spec.mode} ${JSON.stringify(f.spec.seeds)}`)).toEqual([]);
    }, 1200000);
  }
});

describe('9.2 for every mood at every energy over 200 seeds, every format and mode (spec 9.4)', () => {
  for (const m of MOODS) for (const photo of [false, true]) {
    test(`${m}${photo ? ', with a photo' : ''}`, () => {
      const r = runMoods(stubMeasure, { moods: [m], n: 200, ...(photo ? { photo: { id: PHOTO, treatment: null, place: null } } : {}) });
      expect(r.count).toBe(200 * 3 * 4 * 2);
      // a fallback the mood causes: none; one the same design with no mood falls back on too is the style's (stub measure)
      expect(r.fallbacks, `${m} fallbacks: ${JSON.stringify(r.fallbackSpecs.slice(0, 2))}`).toBe(0);
      expect(r.inherited, `${m}: fallbacks of the styles themselves`).toBeLessThanOrEqual(4);
      expect(fails(r)).toEqual([]);
      for (const l of linesOf(m)) expect(r.styles[`${l.style}${l.dialect ? ' ' + l.dialect : ''}`] ?? 0, `${m} drew ${l.style} ${l.dialect}`).toBeGreaterThan(0);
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
  test('a new design in Simple starts with mood Clean, energy Bold', () => {
    const n = newDesign({ layout: 1, colour: 2, graphic: 3, type: 4 });
    expect([n.pick.mood, n.pick.energy, n.style]).toEqual(['clean', 'bold', 'swiss']);
  });
});

describe('proposed palettes (spec 10.2)', () => {
  test('five offers, the first drawn; New palettes changes the palette and no box, graphic or pairing', () => {
    for (let i = 0; i < 40; i++) {
      const s = { ...moodSpec(MOODS[i % 6], i, ENERGIES[i % 3]), format: (['1:1', '3:4', '9:16', 'A'] as const)[i % 4] };
      const offers = paletteOffers(s.seeds.colour, s.pick.energy);
      expect(offers).toHaveLength(5);
      expect(new Set(offers.map((p) => p.id)).size).toBe(5);
      const a = solve(s, stubMeasure).scene;
      expect(a.palette).toBe(offers[0].id);
      const n = reroll(s, 'colour', counter(i));
      expect(n.seeds.colour).not.toBe(s.seeds.colour);
      for (const f of FACETS) if (f !== 'colour') expect(n.seeds[f]).toBe(s.seeds[f]);
      const b = solve(n, stubMeasure).scene;
      expect(b.palette).toBe(paletteOffers(n.seeds.colour, n.pick.energy)[0].id);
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
  test('names Simple shows carry no style, dialect or movement name', () => {
    const words = HIDDEN_NAMES.map((w) => new RegExp(`\\b${w}\\b`, 'i'));
    for (const p of LIBRARY) {
      const n = plainName(p.id);
      expect(n.length, p.id).toBeGreaterThan(0);
      for (const w of words) expect(n, p.id).not.toMatch(w);
    }
    for (const r of RECIPES) for (const w of words) expect(r.name).not.toMatch(w);
  });
  test('every mood design over the proof seeds draws from its energy\'s pool', () => {
    for (const s of moodSpecs({ n: 4 })) {
      const id = solve(s, stubMeasure).scene.palette;
      expect(poolOf(s.pick.energy).some((p) => p.id === id), `${s.pick.energy} ${id}`).toBe(true);
    }
  });
});
