/**
 * The palette library (spec 5.1, row R29): every palette of every shelf in both forms with its roles completed, the
 * tags, the completion rule that reads no style, the roles the import tool assigned, the picker's lists, and 9.2 with
 * any library palette picked for any style (the Any style switch of 10.3), on the stub measure.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { contrast, luminance } from '../src/engine/colour';
import { choosePalette, solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { runLibrary, seedSet, tileFailures, textVariants } from '../src/engine/proof';
import { defaultSpec, STYLE_IDS } from '../src/engine/spec';
import { PALETTES } from '../src/data/palettes';
import { chroma, complete, OWN_LISTS, LIBRARY, libraryPalette, pickerList, SHELVES, shelfOf, shelvesIn, TAGS, tagsOf } from '../src/data/palettes/library';
import { fieldsOfForm, servesTiles } from '../src/data/palettes/fields';
import { FORMAT_LIST } from '../src/engine/formats';
import { RISO } from '../src/data/palettes/library/riso';
import { FLAT } from '../src/data/palettes/library/movement';
import { WADA } from '../src/data/palettes/library/wada';
import { CHROMOTOME } from '../src/data/palettes/library/chromotome';
import { seeds } from './tier';

const ROLES = ['ground', 'ink', 'accent', 'accent2', 'accent3', 'gradient'] as const;

describe('the library (spec 5.1)', () => {
  test('five shelves, every id unique, every palette citing its source', () => {
    expect(SHELVES).toEqual(['house', 'movement', 'wada', 'riso', 'chromotome']);
    expect(new Set(LIBRARY.map((p) => p.id)).size).toBe(LIBRARY.length);
    for (const s of SHELVES) expect(shelfOf(s).length, s).toBeGreaterThan(0);
    for (const p of LIBRARY) expect(p.source.length, p.id).toBeGreaterThan(8);
    // House is every palette the styles list, each once
    // (Tiles' own palettes joined the House shelf with its mood recipes at R39: 44 at R38, 52 at R39)
    // (R33: Bauhaus' own palettes are its Movement set, spec 5.1, not House)
    expect(shelfOf('house').length).toBe(STYLE_IDS.filter((s) => s !== 'bauhaus' && s !== 'destijl' && s !== 'constructivist' && s !== 'artdeco' && s !== 'punk').reduce((n, s) => n + PALETTES[s].length, 0));
    expect(shelfOf('movement').filter((p) => p.style === 'bauhaus').map((p) => p.ownId)).toEqual(PALETTES.bauhaus.map((p) => p.id));
    expect(shelfOf('movement').filter((p) => p.style === 'destijl').map((p) => p.ownId)).toEqual(PALETTES.destijl.map((p) => p.id));
    expect(shelfOf('movement').filter((p) => p.style === 'constructivist').map((p) => p.ownId)).toEqual(PALETTES.constructivist.map((p) => p.id));
    expect(shelfOf('movement').filter((p) => p.style === 'artdeco').map((p) => p.ownId)).toEqual(PALETTES.artdeco.map((p) => p.id));
    expect(shelfOf('movement').filter((p) => p.style === 'punk').map((p) => p.ownId)).toEqual(PALETTES.punk.map((p) => p.id));
    expect(shelfOf('house').filter((p) => p.style === 'tiles').map((p) => p.ownId)).toEqual(PALETTES.tiles.map((p) => p.id));
  });

  test('every palette of every shelf passes the contrast rule of 5 in both forms, with its roles completed', () => {
    const bad: string[] = [];
    for (const p of LIBRARY) for (const mode of ['light', 'dark'] as const) {
      const F = p[mode];
      for (const r of ROLES) if (!F[r]) bad.push(`${p.id} ${mode}: no ${r}`);
      if ((F.gradient?.length ?? 0) < 2) bad.push(`${p.id} ${mode}: gradient of ${F.gradient?.length}`);
      const c = contrast(F.ink, F.ground);
      if (!(c >= 4.5)) bad.push(`${p.id} ${mode}: ink on ground ${c.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });

  test('every colour is written #RRGGBB (the tool writes chromotome\'s #fff out in six)', () => {
    for (const p of LIBRARY) for (const c of [...p.colours, ...ROLES.flatMap((r) => [p.light[r], p.dark[r]].flat())]) expect(c, p.id).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  test('the dark form is the darker: its ground darker than the light form\'s', () => {
    for (const p of LIBRARY) expect(luminance(p.dark.ground), p.id).toBeLessThan(luminance(p.light.ground));
  });

  test('roles by tool: each imported form is the rule of 5.1 applied to its colours', () => {
    // every colour tried as ground; ink the highest contrast against it; accent the most chromatic left (the ink where
    // the palette has two colours); light the lightest passing ground, dark the darkest
    const assign = (cs: string[]) => {
      const pass = cs.flatMap((g) => {
        const rest = cs.filter((c) => c !== g);
        let ink = rest[0];
        for (const c of rest) if (Math.round(contrast(c, g) * 1e6) > Math.round(contrast(ink, g) * 1e6)) ink = c;
        if (contrast(ink, g) < 4.5) return [];
        const left = rest.filter((c) => c !== ink);
        let accent = left[0] ?? ink;
        for (const c of left) if (chroma(c) > chroma(accent)) accent = c;
        return [{ ground: g, ink, accent }];
      });
      const by = [...pass].sort((a, b) => luminance(a.ground) - luminance(b.ground) || cs.indexOf(b.ground) - cs.indexOf(a.ground));
      return { light: by[by.length - 1], dark: by[0] };
    };
    for (const p of [...WADA, ...RISO, ...CHROMOTOME]) {
      const a = assign(p.colours);
      expect({ light: p.light, dark: p.dark }, p.id).toEqual(a);
    }
  });

  test('a palette\'s colours are the same under every style: the completion rule reads no style', () => {
    expect(complete.length).toBe(2);
    for (const p of LIBRARY.filter((_, i) => i % 3 === 0)) for (const mode of ['light', 'dark'] as const) {
      // Tiles reads a palette that cannot serve it as unpicked (spec 8.12, 10.4, R39): it is left out of the comparison
      const styles = STYLE_IDS.filter((style) => style !== 'tiles' || p.style === 'tiles' || servesTiles(p));
      if (!styles.includes('tiles')) {
        const s = defaultSpec(); s.style = 'tiles'; s.mode = mode; s.pick = { ...s.pick, palette: p.id };
        expect(choosePalette(s).id, `${p.id} under Tiles`).not.toBe(p.id);
      }
      const forms = styles.map((style) => {
        const s = defaultSpec(); s.style = style; s.mode = mode; s.pick = { ...s.pick, palette: p.style === style ? p.ownId! : p.id };
        const F = choosePalette(s);
        return Object.fromEntries(ROLES.map((r) => [r, F[r]]));
      });
      // a House palette under its own style is its own list's form, which may lack a role the completion adds: every
      // role it has is the library's
      for (const [i, f] of forms.entries()) for (const r of ROLES) if (f[r] !== undefined) expect(f[r], `${p.id} ${styles[i]} ${mode} ${r}`).toEqual(p[mode][r]);
      const foreign = forms.filter((_, i) => p.style !== styles[i]);
      for (const f of foreign) expect(f).toEqual(foreign[0]);
    }
  });

  test('completion: accent2 the next most chromatic, accent3 the next, the gradient accent to accent2', () => {
    const F = complete({ ground: '#FFFFFF', ink: '#000000', accent: '#FF0000' }, ['#FFFFFF', '#000000', '#FF0000', '#808080', '#0000FF', '#FFAA00']);
    expect(F.accent2).toBe('#0000FF');
    expect(F.accent3).toBe('#FFAA00');
    expect(F.gradient).toEqual(['#FF0000', '#0000FF']);
    // two colours: accent is the ink, accent2 and accent3 the accent, the gradient runs to the accent mixed with ground
    const G = complete({ ground: '#FFFFFF', ink: '#000000', accent: '#000000' }, ['#FFFFFF', '#000000']);
    expect([G.accent2, G.accent3]).toEqual(['#000000', '#000000']);
    expect(G.gradient).toEqual(['#000000', '#808080']);
    // a role a form has is kept
    expect(complete({ ground: '#FFFFFF', ink: '#000000', accent: '#FF0000', accent2: '#00FF00' }, ['#0000FF']).accent2).toBe('#00FF00');
  });
});

describe('tags (spec 5.1)', () => {
  test('computed for every palette of every shelf, never written by hand', () => {
    for (const p of LIBRARY) expect(p.tags, p.id).toEqual(tagsOf(p.colours, p.light, p.inks));
    for (const src of ['wada', 'riso', 'chromotome', 'movement']) expect(readFileSync(new URL(`../src/data/palettes/library/${src}.ts`, import.meta.url), 'utf8')).not.toMatch(/\btags\s*:/);
  });
  test('every tag holds at least 12 palettes', () => {
    const n = Object.fromEntries(TAGS.map((t) => [t, LIBRARY.filter((p) => p.tags.includes(t)).length]));
    console.log('R29 tags:', JSON.stringify(n));
    for (const t of TAGS) expect(n[t], t).toBeGreaterThanOrEqual(12);
  });
  test('the figures of 5.1 on cases made to sit each side of them', () => {
    const lt = { ground: '#FFFFFF', ink: '#000000' };
    expect(tagsOf(['#FFFFFF', '#000000', '#F4D9E0', '#D9EEF4'], lt)).toContain('pastel');
    expect(tagsOf(['#FFFFFF', '#000000', '#F4D9E0', '#D9EEF4'], lt)).not.toContain('muted');
    expect(tagsOf(['#FFFFFF', '#000000', '#8A8070'], lt)).toEqual(expect.arrayContaining(['muted', 'mono']));
    expect(tagsOf(['#FFFFFF', '#000000', '#FF0000'], lt)).toContain('vibrant');
    expect(tagsOf(['#FFFFFF', '#000000', '#FF00FF'], lt)).toContain('fluoro');
    expect(tagsOf(['#FFFFFF', '#000000', '#2030A0'], lt)).not.toContain('fluoro');
    expect(tagsOf(['#FFFFFF', '#000000', '#2030A0'], lt, ['Fluorescent Pink'])).toContain('fluoro');
    expect(tagsOf(['#FFFFFF', '#000000', '#FF0000', '#0000FF'], lt)).not.toContain('mono');
    expect(tagsOf(['#FFFFFF', '#000000', '#FF0000', '#0060FF'], lt)).toContain('clash');
    expect(tagsOf(['#FFFFFF', '#000000', '#FF0000', '#FF8000'], lt)).not.toContain('clash');
  });
  // R30 (Carried R30 from R29 S1, S2 and bundle 11 M2): a pastel has a tint; pastel, muted and vibrant are exclusive
  test('R30: dark ink on bare paper is not pastel; pastel, muted and vibrant are one each; no palette is untagged', () => {
    const lt = { ground: '#F2EFE8', ink: '#000000' };
    expect(tagsOf(['#F2EFE8', '#000000'], lt)).not.toContain('pastel');
    expect(tagsOf(['#F2EFE8', '#000000'], lt)).toContain('muted');
    // chromotome-dt01's shape: a vivid ink on pastel paper is pastel, not vibrant
    expect(tagsOf(['#172A89', '#F7F7F3', '#F3ABB0'], { ground: '#F7F7F3', ink: '#172A89' })).toEqual(expect.arrayContaining(['pastel']));
    expect(tagsOf(['#172A89', '#F7F7F3', '#F3ABB0'], { ground: '#F7F7F3', ink: '#172A89' })).not.toContain('vibrant');
    // a loudest colour between C 0.10 and 0.15 is muted (it had no tag before R30)
    expect(tagsOf(['#FFFFFF', '#000000', '#C05A3A', '#3A70B0'], { ground: '#FFFFFF', ink: '#000000' })).toContain('muted');
    for (const p of LIBRARY) {
      expect(p.tags.length, p.id).toBeGreaterThan(0);
      expect(p.tags.filter((t) => t === 'pastel' || t === 'muted' || t === 'vibrant'), p.id).toHaveLength(1);
    }
    expect(libraryPalette('riso-black')!.tags).not.toContain('pastel');
    expect(libraryPalette('chromotome-dt01')!.tags).not.toContain('vibrant');
  });
});

describe('shelves (spec 5.1)', () => {
  test('Riso: 24 sets written by hand on the Swiss House paper, at least 8 with a fluorescent ink', () => {
    expect(RISO).toHaveLength(24);
    expect(RISO.filter((p) => p.inks!.some((n) => n.startsWith('Fluorescent'))).length).toBeGreaterThanOrEqual(8);
    const paper = PALETTES.swiss.find((p) => p.id === 'paper')!.light.ground;
    for (const p of RISO) {
      expect(p.colours[0], p.id).toBe(paper);
      expect(p.inks!.length, p.id).toBeGreaterThanOrEqual(1);
      expect(p.inks!.length, p.id).toBeLessThanOrEqual(3);
    }
  });
  test('Movement starts with a Flat set of at least 6, its source named', () => {
    expect(FLAT.length).toBeGreaterThanOrEqual(6);
    // R33: after the Flat set, Bauhaus' own (spec 5.1: a phase 2 style's list is its Movement set), citing its own file
    for (const p of shelfOf('movement')) expect(p.source, p.id).toMatch(p.style === 'destijl' ? /src\/data\/palettes\/destijl\.ts/ : p.style === 'constructivist' ? /src\/data\/palettes\/constructivist\.ts/ : p.style === 'artdeco' ? /src\/data\/palettes\/artdeco\.ts/ : p.style === 'punk' ? /src\/data\/palettes\/punk\.ts/ : p.style === 'bauhaus' ? /src\/data\/palettes\/bauhaus\.ts/ : /Flat UI/);
    expect(shelfOf('movement').slice(0, FLAT.length).map((p) => p.id)).toEqual(FLAT.map((p) => p.id));
  });
  test('Le Corbusier\'s Polychromie is not imported', () => {
    for (const p of LIBRARY) expect(`${p.id} ${p.name} ${p.source}`, p.id).not.toMatch(/corbusier|polychrom/i);
  });
  test('the three licences and the Flat UI notice are in public/LICENSES.txt (review R29 M4)', () => {
    const t = readFileSync(new URL('../public/LICENSES.txt', import.meta.url), 'utf8');
    for (const n of ['dictionary-of-colour-combinations 1.0.2', 'riso-colors 1.0.1', 'chromotome 1.21.4', 'designmodo-flat-ui 2.3.0']) expect(t, n).toContain(n);
    expect(t).toContain('Attribution: Flat UI Free by Designmodo');
    expect(t.match(/MIT License|The MIT License/g)!.length).toBeGreaterThanOrEqual(3);
  });
});

describe('the picker and the colour seed (spec 10.3, 5.1)', () => {
  test('Any style off lists the style\'s own palettes; on, every palette of the library, its own under their own ids', () => {
    for (const style of STYLE_IDS) {
      expect(pickerList(style, false).map((e) => e.id)).toEqual(PALETTES[style].map((p) => p.id));
      const all = pickerList(style, true);
      // Tiles offers a library palette only where its completed roles give four fields (spec 8.12)
      // (Tiles' own are in the House shelf from R39, listed once, under their own ids)
      expect(all).toHaveLength(style === 'tiles' ? PALETTES.tiles.length + LIBRARY.filter((p) => p.style !== 'tiles' && servesTiles(p)).length : LIBRARY.length);
      expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
      for (const e of all) expect(choosePalette({ ...defaultSpec(), style, pick: { ...defaultSpec().pick, palette: e.id } }).id, `${style} ${e.id}`).toBe(e.id);
      for (const shelf of SHELVES) expect(pickerList(style, true, shelf).every((e) => e.shelf === shelf)).toBe(true);
      if (style !== 'tiles') expect(shelvesIn(all)).toEqual([...SHELVES]);
      expect(shelvesIn(pickerList(style, false))).toEqual([style === 'bauhaus' || style === 'destijl' || style === 'constructivist' || style === 'artdeco' || style === 'punk' ? 'movement' : 'house']);
    }
  });
  test('the colour seed still draws from the style\'s own list', () => {
    for (const style of STYLE_IDS) {
      const own = new Set(OWN_LISTS[style].map((p) => p.id));
      for (let i = 0; i < seeds(200, 40); i++) {
        const s = defaultSpec(seedSet(i)); s.style = style;
        expect(own.has(choosePalette(s).id), `${style} ${i}`).toBe(true);
      }
    }
  });
  test('a library id unknown to the library falls back to the colour seed', () => {
    const s = defaultSpec(seedSet(3));
    const a = choosePalette(s).id;
    expect(choosePalette({ ...s, pick: { ...s.pick, palette: 'no-such-palette' } }).id).toBe(a);
    expect(libraryPalette('no-such-palette')).toBeUndefined();
  });
});

describe('9.2 with Any style on: every library palette on every style (stub measure)', () => {
  for (const style of STYLE_IDS) for (const shelf of SHELVES) {
    test(`${style}, ${shelf}`, () => {
      // at small ten palettes spread over the shelf, one design each
      const n = seeds(Math.max(100, pickerList(style, true, shelf).length), 10);
      const r = runLibrary(stubMeasure, { style, shelf, n });
      // (a shelf with no palette Tiles can draw offers it none, spec 8.12)
      expect(r.count).toBe(pickerList(style, true, shelf).length ? n : 0);
      // every palette of the shelf was drawn at least once
      expect(r.palettes).toBe(seeds(pickerList(style, true, shelf).length, 10));
      // review R29 M1: a fallback passes 9.2 by shortening the text, so none is allowed
      expect(r.fallbacks, `${style} ${shelf}`).toBe(0);
      expect(r.failures.map((f) => `${f.spec.pick.palette} ${f.spec.format} ${f.spec.mode}: ${f.failures.map((x) => `${x.rule} ${x.part} ${x.msg}`).join('; ')}`)).toEqual([]);
    }, 600000);
  }
});

describe('Tiles on a library palette: the tile rules (review R38 E1, spec 8.12)', () => {
  // 33 of the 54 palettes Tiles is offered complete four fields in one form and three in the other; before the fix the
  // fourth field's tiles took the first field's colour in the shorter form, beside a tile of that colour (42 of 216)
  test('every palette Tiles is offered, nine modules, both modes, every format: no two neighbours share a field, paper at most a third', () => {
    const pals = LIBRARY.filter(servesTiles), V = textVariants(), fails: string[] = [];
    expect(pals.some((p) => fieldsOfForm(p.light).length !== fieldsOfForm(p.dark).length)).toBe(true);
    let n = 0;
    for (const p of pals) for (let i = 0; i < seeds(8, 2); i++) {
      const s = defaultSpec(seedSet(i * 13 + 1));
      s.style = 'tiles'; s.format = FORMAT_LIST[i % 4]; s.mode = Math.floor(i / 4) % 2 ? 'dark' : 'light';
      s.text = structuredClone(V[i % 3].text);
      s.pick = { ...s.pick, palette: p.id, modules: { graphic: 2, photo: 0, colour: 3 } };
      const sc = solve(s, stubMeasure).scene;
      n++;
      for (const f of tileFailures(s, sc)) fails.push(`${p.id} ${s.format} ${s.mode}: ${f}`);
    }
    expect(n).toBe(pals.length * seeds(8, 2));
    expect(fails.slice(0, 10)).toEqual([]);
  }, 600000);
});
