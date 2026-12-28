/**
 * Row R17: text layers (spec 8.6). The four Done-when lines that are tested here: a v1 design from Kept draws the same
 * Scene after migration; 9.2 for 1 to 8 layers in every mix of levels, per style, over 200 seed sets; a layer that
 * cannot fit is flagged, never dropped; and the state functions the Text tab calls. (The Text tab fitting without
 * scrolling at 8 layers is tested in the browser by tools/appcheck.py, run by `npm run smoke`.)
 */
import { pairingOf } from '../src/data/pairings';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import { solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { layerCase, layerMix, runLayers } from '../src/engine/proof';
import { registerPhoto, testPhoto } from '../src/engine/photo';
import { check } from '../src/engine/invariants';
import { defaultSpec, extrasOf, leadsOf, LEVELS, MAX_LAYERS, migrate, slotsOf, STYLE_IDS, type Spec, type TextLayer } from '../src/engine/spec';
import { addLayer, moveLayer, removeLayer, restore, serialize, setLayerText, setLevel, toggleLayer, NO_LOCKS } from '../src/app/state';
import type { GraphicItem, Scene, TextItem } from '../src/engine/scene';
import { overlaps } from '../src/engine/geom';
import { FORMAT_LIST } from '../src/engine/formats';
import { floor, FULL, LISTS, seeds, some } from './tier';

/**
 * The fixture: 672 v1 specs (every style x format x mode x text variant, 3 seed sets; a quarter with marks, some with
 * the test photo, Swiss and Postmodern with positions set) and a hash of the whole Scene each drew, written by the
 * engine at e510dbc, the commit before R17. The hash leaves out only what R17 adds to a Scene (`lid`, `flagged`) and
 * what R12 adds (`mixed`, the recipe of a colour mixed from two roles; `boxed`, the photocopy boxed word's mark). R12
 * (Carried from bundle 3) pushes a photocopy boxed word clear of earlier words' paper halos on purpose: the 16 entries
 * marked `since: "R12"` (photocopy copy-stack designs whose boxed word moved) were recorded again at R12. Review R12 E1
 * chooses the photo's place once over every form of the palette list: the 6 entries marked `since: "R12 E1"` (Swiss
 * designs with the test photo, of 101 with it) were recorded again then. Review bundle 6 S1 keeps later words' paper
 * halos off the boxed word's letters: the 16 entries marked `since: "bundle 6 S1"` (photocopy copy-stack designs, 8 of
 * them R12's) were recorded again then. R21 (28 Nov 2026) grows the Swiss pairings from 16 to 32 and the Brutalist from
 * 10 to 27 (and sets a small line's ink on the accent bar at its own ratio), so the type seed picks another pairing for
 * most of them: every Swiss entry (168 of 168) and 112 of 168 Brutalist entries were recorded again then, marked
 * `since: "R21"`; the Postmodern and Vaporwave entries are unchanged. R22 (29 Nov 2026) adds the ten constructed
 * graphics to the Swiss list (12 to 22) and eight to the Brutalist (12 to 20), so the graphic stream picks another first
 * graphic or cut-in for most designs that draw one: 112 of 168 Swiss entries (the rest draw no graphic) and 166 of 168
 * Brutalist entries were recorded again then, marked `since: "R22"`; the Postmodern and Vaporwave entries are unchanged.
 * R23 (30 Nov 2026) adds the four topography graphics to the Swiss list (22 to 26), weights topo for the first graphic
 * and gives the topo family the design's height field, so the graphic stream picks another graphic for most Swiss
 * designs that draw one: 112 of 168 Swiss entries (every one that draws a graphic; no frame changed) were recorded
 * again then; they had been recorded again at R22 too, so they are marked `since: ["R22", "R23"]` (review R23 M4: the
 * single mark `R23` had overwritten `R22`). The R23 review fixes give every topo family graphic the box its crop counts
 * lines in and the interval it counts by (E2), so the 56 Swiss entries that draw one (of the 112 that draw a graphic; no
 * frame changed) were recorded again then, `"R23 review"` added to their marks; nothing else changed. R24 (1 Dec 2026)
 * lands spec v3 (Swiss twelve layouts on a grid of 4 to 12 columns, 27 graphics, 14 palettes, the lower-case roll): 0
 * of the 168 Swiss entries still draw the same Scene (every one changed frame), so all 168 were recorded again, `"R24"`
 * added to their marks; all 504 Postmodern, Brutalist and Vaporwave entries draw the same Scene as before. R26 (6 Dec
 * 2026) widens Brutalist's Heavy (eleven layouts rolled where eight were, 24 graphics, 14 palettes, the line fills): 0 of
 * the 168 Brutalist entries still draw the same Scene (every one changed frame), so all 168 were recorded again, `"R26"`
 * added to their marks; all 504 Swiss, Postmodern and Vaporwave entries draw the same Scene as before. The R26 review
 * fixes (7 Dec 2026: an outlined line's stroke outside its contours and its glyphs set smaller in the same box, S1; a
 * one-line title outlined by an outline fill, S2; a split line's repeats in its item's box, E1) change 32 of the 168
 * Brutalist entries (no frame changed), recorded again with `"R26 review"` added to their marks; all 504 others hold. R20 (17 Dec 2026) holds an outlined
 * line's stroke to 0.08 of its height in its thicker direction too (a line scaled unevenly drew it up to 0.114; Retouch
 * (from R26) item 4): 24 Brutalist entries, every one with an outlined line or repeat (no frame changed), were recorded
 * again, `"R20"` added to their marks; all 648 others hold.
 */
const FIX: { spec: Record<string, unknown>; fp: string; frame: string }[] = JSON.parse(readFileSync(new URL('./fixtures/v1-kept.json', import.meta.url), 'utf8'));
const strip = (k: string, v: unknown) => (k === 'lid' || k === 'flagged' || k === 'mixed' || k === 'boxed' ? undefined : v);
function fp(sc: unknown): string {
  const s = JSON.stringify(sc, strip);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16) + ':' + s.length;
}

beforeAll(() => { registerPhoto(testPhoto('test-portrait', 3000, 4000, 7)); });

describe('migration (spec 8.6): every v1 design in Kept opens and draws the same layout', () => {
  test('the fixture is v1 and covers every style, format and mode', () => {
    expect(FIX.length).toBe(672);
    expect(FIX.every((f) => f.spec.v === 1 && !Array.isArray(f.spec.text))).toBe(true);
    expect(new Set(FIX.map((f) => `${f.spec.style} ${f.spec.format} ${f.spec.mode}`)).size).toBe(32);
  });
  test('restored from the saved Kept list, each draws the same Scene as before R17 (tested on the Scene)', () => {
    const raw = JSON.stringify({ v: 1, spec: FIX[0].spec, back: [], kept: FIX.map((f) => f.spec), locks: NO_LOCKS, advanced: false });
    const saved = restore(raw, () => defaultSpec());
    expect(saved.kept).toHaveLength(Math.min(FIX.length, 500));
    const off: string[] = [];
    saved.kept.forEach((s, i) => {
      expect(s.v).toBe(4);
      expect(s.text.map((l) => [l.id, l.level])).toEqual([['t1', 'headline'], ['t2', 'subhead'], ['t3', 'data'], ['t4', 'caption']]);
      if (!FULL && i % 9) return;
      const sc = solve(s, stubMeasure).scene;
      if (fp(sc) !== FIX[i].fp) off.push(`${i} ${FIX[i].frame} -> ${sc.frame} ${JSON.stringify(FIX[i].spec)}`);
      expect(sc.flagged ?? []).toEqual([]);
    });
    expect(off, off.slice(0, 3).join('\n')).toEqual([]);
  }, 240000);
  test('the rest of the fixture (past Kept\'s 500) migrates the same way through migrate()', () => {
    const off = some(FIX.slice(500), 9).filter((f) => fp(solve(migrate(f.spec), stubMeasure).scene) !== f.fp);
    expect(off.length).toBe(0);
  }, 240000);
  test('a migrated design saves and opens again unchanged; slots map to levels and keep on/off, words and position', () => {
    const v1 = FIX.find((f) => (f.spec.text as any).title.pos)!.spec;
    const s = migrate(v1);
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(restore(serialize({ spec: s, back: [s], kept: [s], locks: NO_LOCKS, advanced: false }), () => defaultSpec()).kept[0]).toEqual(s);
    const t = v1.text as any;
    expect(slotsOf(s.text)).toEqual({ title: t.title, subtitle: t.subtitle, info: t.info, caption: t.caption });
  });
});

/** Flagged share of the 200-list run per style, measured at the R17 fixes (stub measure), plus a margin. */
// R38: Tiles flagged 0 of 900 layers on the stub when a statement could fall to 24 px; review R38 S1 sets none under its
// level's least size and flags what does not fit there: 20 of 900 (2.2%, 14 Dec 2026). Review R38 M9: the ceiling sits
// near the measurement, so growth shows. R33: Bauhaus flagged 6 of 900 (0.7%, 21 Dec 2026); its ceiling 2%. R35: Constructivist flagged
// 15 of 900 (1.7%, 27 Dec 2026)
const FLAG_CEILING: Record<string, number> = { swiss: 0.09, pomo: 0.08, brutal: 0.1, vapor: 0.09, tiles: 0.03, bauhaus: 0.02, destijl: 0.02, constructivist: 0.03, artdeco: 0.05, punk: 0.05 };
const texts = (sc: Scene, id: string) => sc.items.filter((i): i is TextItem => i.kind === 'text' && i.lid === id);
const maxPx = (ts: TextItem[]) => Math.max(0, ...ts.map((t) => t.px));

describe('9.2 for 1 to 8 layers in every mix of levels, per style (tested over 200 seed sets)', () => {
  test('the mixes: every count 1 to 8, every level alone at every count, and mixed levels', () => {
    const ns = new Set<number>(), alone = new Set<string>();
    let mixed = 0;
    for (let i = 0; i < 200; i++) {
      const L = layerMix(i), lv = new Set(L.map((l) => l.level));
      ns.add(L.length);
      if (lv.size === 1) alone.add(`${[...lv][0]} ${L.length}`);
      if (lv.size > 2) mixed++;
    }
    expect([...ns].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const l of LEVELS) for (let n = 1; n <= 8; n++) expect(alone.has(`${l} ${n}`), `${l} x${n}`).toBe(true);
    expect(mixed).toBeGreaterThan(80);
  });
  test('every block of 64 lists has every count x format x mode (review R17 E2)', () => {
    for (const b of [0, 64, 128]) {
      const seen = new Set<string>();
      for (let i = b; i < b + 64; i++) { const c = layerCase(i); seen.add(`${layerMix(i).length} ${c.format} ${c.mode}`); }
      expect(seen.size).toBe(64);
    }
    // with one format given (smoke runs each format on its own), every count in both modes within 16 lists
    const one = new Set<string>();
    for (let i = 0; i < 16; i++) one.add(`${layerMix(i).length} ${layerCase(i, ['9:16']).format} ${layerCase(i, ['9:16']).mode}`);
    expect(one.size).toBe(16);
  });
  for (const style of STYLE_IDS) {
    test(style, () => {
      const r = runLayers(stubMeasure, { styles: [style], start: LISTS, n: seeds(200, 24) });
      expect(r.count).toBe(seeds(200, 24));
      expect(r.failures, r.failures.slice(0, 2).map((f) => JSON.stringify(f)).join('\n')).toEqual([]);
      expect(r.drawnOrFlagged, 'a layer neither drawn nor flagged').toEqual([]);
      // Carried R12 (from R17): a second layer's room is checked in every palette and mode before it is taken, so no
      // list falls back where its slots alone would not (was up to 4 of 200 per format in Swiss and Vaporwave)
      expect(r.layerFallbacks, 'a fallback caused by the layers').toEqual([]);
      // most layers find room: a run that flagged nearly everything would pass the two lines above. The ceiling is the
      // share this run flags plus a margin (review R17 S5); a third of the lists are one level throughout, up to eight
      // headlines, which cannot all be set at the lead's size (spec 8.6: set alike, else flagged)
      if (FULL) expect(r.flagged / r.layers, `${r.flagged} of ${r.layers} flagged`).toBeLessThan(FLAG_CEILING[style]);
    });
  }
});

describe('a layer that cannot fit is flagged, never dropped (spec 8.6)', () => {
  const crowd = (): TextLayer[] => Array.from({ length: 8 }, (_, i) => ({ id: 't' + (i + 1), level: 'headline' as const, v: 'Eight plain words make a long poster title and six more words of it', on: true, pos: null }));
  for (const style of STYLE_IDS) {
    test(`${style}: eight long headlines on a 1:1 flag what does not fit; it stays in the spec, every other layer is drawn, 9.2 holds`, () => {
      const s = defaultSpec({ layout: 31, colour: 32, graphic: 33, type: 34 });
      s.style = style; s.format = '1:1'; s.text = crowd();
      const before = JSON.stringify(s.text);
      const sc = solve(s, stubMeasure).scene;
      expect(JSON.stringify(s.text)).toBe(before);
      const drawn = new Set(sc.items.filter((i): i is TextItem => i.kind === 'text').map((i) => i.lid));
      // Tiles sets each headline in a tile of its own, smaller where it must (spec 8.12), so it may flag none
      // R33: Bauhaus Neue sets a title small (spec 8.13: small and normal), so a candidate holds all eight at the lead's
      // size (stub: `rule`, eight at 43 to 47 px on two lines each) and the solver takes it; it may flag none
      if (style !== 'tiles' && style !== 'bauhaus' && style !== 'destijl') expect(sc.flagged?.length ?? 0).toBeGreaterThan(0);
      // (De Stijl draws what fits of a headline, shortened, and flags it)
      for (const L of s.text) expect(style === 'destijl' ? drawn.has(L.id) || !!sc.flagged?.includes(L.id) : drawn.has(L.id) !== !!sc.flagged?.includes(L.id), L.id).toBe(true);
      // the lead headline is never what gives way
      expect(sc.flagged ?? []).not.toContain('t1');
      expect(check(sc)).toEqual([]);
    });
  }
  test('the lowest levels shrink first: in every crowded design, a label set by the placer is never larger than a second subhead placed before it, and a second caption is set like the lead caption (t2 and t4 lead their slots)', () => {
    let seen = 0;
    for (const style of STYLE_IDS) for (let i = 0; i < seeds(40, 8); i++) {
      const s = defaultSpec({ layout: 900 + i, colour: 2, graphic: 3, type: 4 });
      s.style = style; s.format = '1:1';
      s.text = [{ id: 't1', level: 'headline', v: 'Signal', on: true, pos: null }, ...['subhead', 'subhead', 'caption', 'label', 'caption'].map((level, j) => ({ id: 't' + (j + 2), level: level as TextLayer['level'], v: 'A short line of words', on: true, pos: null }))];
      const sc = solve(s, stubMeasure).scene, px = (id: string) => (sc.items.find((it) => it.kind === 'text' && it.lid === id) as TextItem | undefined)?.px;
      const sub = px('t3'), low = [px('t5')].filter((v): v is number => v != null);
      if (sub == null) continue;
      seen++;
      for (const v of low) expect(v).toBeLessThanOrEqual(sub + 1e-6);
      const c1 = px('t4'), c2 = px('t6');
      if (c1 != null && c2 != null && !sc.items.some((it) => it.kind === 'text' && it.lid === 't4' && it.extra)) expect(Math.abs(c2 / c1 - 1)).toBeLessThanOrEqual(0.25 + 1e-6);
    }
    expect(seen).toBeGreaterThan(floor(100));
  });
  test('a v1 design shortened in its fallback flags the slot\'s layer (nothing shortened in silence)', () => {
    // a subtitle of 60 words cannot fit any candidate: the fallback shortens it (review R17 M5: asserted, not assumed)
    const s = defaultSpec({ layout: 5, colour: 6, graphic: 7, type: 8 });
    s.format = '1:1';
    const long = Array.from({ length: 60 }, () => 'word').join(' ');
    s.text = s.text.map((l) => (l.level === 'subhead' ? { ...l, v: long } : l));
    const sc = solve(s, stubMeasure).scene;
    expect(sc.layout).toBe('fallback');
    const sub = texts(sc, 't2');
    expect(sub.length).toBeGreaterThan(0);
    expect(sub.some((i) => i.runs.some((r) => r.s.includes('…')))).toBe(true);
    expect(sc.flagged).toEqual(['t2']);
    // the same words, short enough to fit, flag nothing
    const ok = { ...s, text: s.text.map((l) => (l.level === 'subhead' ? { ...l, v: 'A few words' } : l)) };
    expect(solve(ok, stubMeasure).scene.flagged ?? []).toEqual([]);
  });
});

describe('layers in the spec and the Text tab\'s state (spec 8.6, 10.2, 10.3)', () => {
  test('add up to eight, remove, reorder, change level, type, switch off', () => {
    let s: Spec = defaultSpec();
    s = { ...s, text: [] };
    for (const l of LEVELS) s = addLayer(s, l);
    s = addLayer(addLayer(addLayer(s, 'body'), 'body'), 'body');
    expect(s.text).toHaveLength(MAX_LAYERS);
    expect(new Set(s.text.map((l) => l.id)).size).toBe(MAX_LAYERS);
    s = removeLayer(s, s.text[2].id);
    expect(s.text).toHaveLength(7);
    const id = s.text[3].id;
    s = moveLayer(s, id, -1);
    expect(s.text[2].id).toBe(id);
    expect(moveLayer(s, s.text[0].id, -1)).toBe(s);
    s = setLayerText(s, id, 'Where: Lisboa · When: Today');
    s = setLevel(s, id, 'data');
    expect(s.text[2].v).toEqual([{ k: 'Where', v: 'Lisboa' }, { k: 'When', v: 'Today' }]);
    s = setLevel(s, id, 'body');
    expect(s.text[2].v).toBe('Where: Lisboa · When: Today');
    s = toggleLayer(s, id);
    expect(s.text[2].on).toBe(false);
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  test('no layers is a background plate: no text drawn, nothing flagged, 9.2 holds', () => {
    for (const style of STYLE_IDS) {
      const s = { ...defaultSpec(), style, text: [] };
      const sc = solve(s, stubMeasure).scene;
      expect(sc.items.some((i) => i.kind === 'text')).toBe(false);
      expect(sc.flagged).toBeUndefined();
      expect(check(sc)).toEqual([]);
    }
  });
  test('with two headlines the first in the list leads; reordering them swaps the lead', () => {
    const s = defaultSpec();
    s.text = [{ id: 'a', level: 'headline', v: 'First', on: true, pos: null }, { id: 'b', level: 'headline', v: 'Second', on: true, pos: null }];
    expect(leadsOf(s.text).title?.id).toBe('a');
    expect(extrasOf(s.text).map((l) => l.id)).toEqual(['b']);
    expect(leadsOf(moveLayer(s, 'b', -1).text).title?.id).toBe('b');
    // a headline that is off does not lead
    expect(leadsOf(toggleLayer(s, 'a').text).title?.id).toBe('b');
  });
  test('two layers of one level are set alike (same face, case and ink role) and kept apart', () => {
    let n = 0;
    for (const style of STYLE_IDS) for (let i = 0; i < seeds(30, 12); i++) {
      const s = defaultSpec({ layout: 400 + i, colour: 1, graphic: 2, type: 3 });
      s.style = style;
      s.text = [{ id: 'h', level: 'headline', v: 'Signal', on: true, pos: null }, { id: 'b1', level: 'body', v: 'One user, one phone.', on: true, pos: null }, { id: 'b2', level: 'body', v: 'Rules, not drawings.', on: true, pos: null }];
      const sc = solve(s, stubMeasure).scene;
      const a = sc.items.find((it): it is TextItem => it.kind === 'text' && it.lid === 'b1'), b = sc.items.find((it): it is TextItem => it.kind === 'text' && it.lid === 'b2');
      if (!a || !b) continue;
      n++;
      expect(b.font).toEqual(a.font);
      expect(b.fill).toEqual(a.fill);
      expect(check(sc)).toEqual([]);
    }
    expect(n).toBeGreaterThan(floor(100));
  });
  test('a migrated spec with junk layers keeps the good ones, at most eight, ids unique', () => {
    const s = migrate({ v: 2, style: 'swiss', text: [null, { level: 'nope', v: 'x' }, ...Array.from({ length: 12 }, () => ({ id: 'same', level: 'body', v: 'x', on: true }))] });
    expect(s.text).toHaveLength(MAX_LAYERS);
    expect(new Set(s.text.map((l) => l.id)).size).toBe(MAX_LAYERS);
    expect(migrate({ v: 2, text: 'junk' }).text).toHaveLength(4);
  });
});

describe('review R17: a second layer of a slot\'s level is set like the lead (spec 8.6), and placed by the rules', () => {
  const caseOf = (ts: TextItem[]) => (ts.every((t) => t.runs.every((r) => r.s === r.s.toLocaleUpperCase('en'))) ? 'upper' : 'mixed');
  const pairs = [
    { level: 'headline', a: 'Signal and noise', b: 'Second title here' },
    { level: 'subhead', a: 'A modular identity system', b: 'Set by hand' },
    { level: 'caption', a: 'Vol. 01 generated', b: 'Lisboa 2026' },
  ] as const;
  // Brutalist in each of its dialects (R27): Heavy's second headline at the full width; Raw's and Neo's set free (their
  // own title rules), every other level held to 0.8 to 1.25 of the lead
  // not Tiles: it sets each layer as a module of its own (spec 8.12), with no slot lead to set a second layer like; nor
  // De Stijl (8.14): each layer in its field, and a further headline at the subhead's size (tests/destijl.test.ts)
  for (const [style, dialect] of [...STYLE_IDS.filter((x) => x !== 'brutal' && x !== 'tiles' && x !== 'destijl').map((x) => [x, null] as const), ['brutal', 'heavy'], ['brutal', 'raw'], ['brutal', 'neo']] as const) {
    test(`${style}${dialect ? ' ' + dialect : ''}: lead and second layer of one level: same faces, same case, size 0.8 to 1.25 of the lead (Brutalist Heavy: every line at the full width), 9.2 holds`, () => {
      let n = 0;
      for (const p of pairs) for (let i = 0; i < seeds(24, 8); i++) {
        const s = defaultSpec({ layout: 600 + i, colour: 7, graphic: 8, type: 9 });
        s.style = style; s.format = FORMAT_LIST[i % 4]; s.mode = i % 8 < 4 ? 'light' : 'dark';
        if (dialect) s.pick.dialect = dialect;
        s.text = [{ id: 'a', level: p.level, v: p.a, on: true, pos: null }, { id: 'b', level: p.level, v: p.b, on: true, pos: null }];
        if (p.level !== 'headline') s.text.unshift({ id: 'h', level: 'headline', v: 'Signal', on: true, pos: null });
        const sc = solve(s, stubMeasure).scene;
        expect(check(sc)).toEqual([]);
        const A = texts(sc, 'a'), B = texts(sc, 'b');
        if (!B.length) { expect(sc.flagged).toContain('b'); continue; }
        n++;
        expect(A.every((t) => !t.extra) && B.every((t) => t.extra)).toBe(true);
        // the photocopy title takes a face per word from the pairing's three (8.2): the second's are among the lead's
        // R37: a ransom title of Punk takes them from the pairing's six (8.17), so the second's are among those, each letter in a case of its own
        const cut = style === 'punk' && p.level === 'headline' && A.every((t) => /^r\d/.test(t.part)), fa = new Set(cut ? pairingOf('punk', sc.pairing)!.cut!.map((f) => f.family) : A.map((t) => t.font.family));
        if (cut) expect(A.every((t) => fa.has(t.font.family)) && B.every((t) => /\.r\d/.test(t.part))).toBe(true);
        for (const t of B) expect(fa.has(t.font.family), `${style} ${p.level} ${t.font.family} not in ${[...fa]}`).toBe(true);
        if (!cut && !(style === 'pomo' && sc.frame.startsWith('copy-') && p.level === 'headline')) expect(caseOf(B)).toBe(caseOf(A));
        if (style === 'brutal' && dialect !== 'heavy' && p.level === 'headline') continue;
        // R36: Art Deco the same (8.16), R37: Punk too (8.17). R35: Constructivist's lead title is up to half the page wide a letter, a further headline stands small at the foot (spec 8.15, "As built")
        if ((style === 'constructivist' || style === 'artdeco' || style === 'punk') && p.level === 'headline') { expect(maxPx(B)).toBeLessThanOrEqual(maxPx(A) * 1.25); expect(maxPx(B)).toBeGreaterThanOrEqual(40); continue; }
        if (style === 'brutal' && p.level === 'headline') {
          // every line of the second block at the full width of the rows, as the lead's are (8.3)
          const w = (t: TextItem) => { const r = t.runs[0], mt = stubMeasure(r.s, t.font, t.size); return (mt.left + mt.right) * (r.sx ?? 1); };
          const ws = B.map(w);
          for (const x of ws) expect(Math.abs(x - ws[0]) / ws[0]).toBeLessThan(0.01);
          if (sc.frame !== 'title-up') expect(Math.abs(ws[0] - w(A[0])) / w(A[0])).toBeLessThan(0.01);
        } else {
          const r = maxPx(B) / maxPx(A);
          expect(r, `${style} ${p.level} seed ${i}`).toBeGreaterThanOrEqual(0.8 - 1e-6);
          expect(r, `${style} ${p.level} seed ${i}`).toBeLessThanOrEqual(1.25 + 1e-6);
        }
      }
      expect(n, 'second layers drawn').toBeGreaterThan(floor(40));
    });
  }

  test('Vaporwave: no layer beyond the slots covers the sun (8.4, review R17 S2)', () => {
    let seen = 0;
    for (let i = 0; i < seeds(160, 40); i++) {
      const s = defaultSpec({ layout: 300 + i, colour: 5, graphic: 6, type: 7 });
      s.style = 'vapor'; s.format = FORMAT_LIST[i % 4];
      s.text = layerMix(64 + i);
      const sc = solve(s, stubMeasure).scene;
      const suns = sc.items.filter((it): it is GraphicItem => it.kind === 'graphic' && it.name === 'sun');
      if (!suns.length) continue;
      seen++;
      for (const it of sc.items) if (it.kind === 'text' && it.extra) for (const g of suns) expect(overlaps(g.quad, it.quad), `${i} ${it.part} over the sun`).toBe(false);
    }
    expect(seen).toBeGreaterThan(floor(30));
  });

  test('Brutalist and Swiss outside full-bleed: no body or label layer sits across a graphic the style\'s own text keeps off (review R17 S3)', () => {
    let n = 0;
    for (const style of ['brutal', 'swiss'] as const) for (let i = 0; i < seeds(120, 40); i++) {
      const s = defaultSpec({ layout: 500 + i, colour: 5, graphic: 6, type: 7 });
      s.style = style; s.format = FORMAT_LIST[i % 4];
      s.text = [{ id: 'h', level: 'headline', v: 'Signal and noise', on: true, pos: null }, { id: 'b', level: 'body', v: 'One user, one phone.', on: true, pos: null }, { id: 'l', level: 'label', v: 'Free entry', on: true, pos: null }];
      const sc = solve(s, stubMeasure).scene;
      // where the style sets text on a plate across its graphic itself (Swiss full-bleed; Basel's glyph and form, R25)
      if (style === 'swiss' && ['full-bleed', 'letter', 'counter'].includes(sc.frame)) continue;
      const lead = sc.items.filter((it): it is TextItem => it.kind === 'text' && !it.extra);
      const gs = sc.items.filter((it): it is GraphicItem => it.kind === 'graphic' && it.layer !== 'ground' && !it.pass && !it.yields && it.layer !== 'mark' && !lead.some((t) => overlaps(it.quad, t.quad)));
      for (const t of sc.items) if (t.kind === 'text' && t.extra) { n++; for (const g of gs) expect(overlaps(g.quad, t.quad), `${style} ${i} ${t.part} on ${g.name}`).toBe(false); }
    }
    expect(n).toBeGreaterThan(floor(200));
  });

  test('a layer\'s position (Swiss, Postmodern) chooses the end of the text area it is looked for from (spec 10.3, review R17 S4)', () => {
    let moved = 0, n = 0;
    for (const style of ['swiss', 'pomo'] as const) for (let i = 0; i < 30; i++) {
      const s = defaultSpec({ layout: 800 + i, colour: 1, graphic: 2, type: 3 });
      s.style = style; s.format = '3:4';
      const L = (pos: string | null): TextLayer[] => [{ id: 'h', level: 'headline', v: 'Signal', on: true, pos: null }, { id: 'b', level: 'body', v: 'One user, one phone.', on: true, pos }];
      const y = (sc: Scene) => { const t = texts(sc, 'b'); return t.length ? Math.min(...t[0].quad.map((p) => p[1])) : null; };
      const head = y(solve({ ...s, text: L('head') }, stubMeasure).scene), foot = y(solve({ ...s, text: L('foot') }, stubMeasure).scene);
      if (head == null || foot == null) continue;
      n++;
      if (head < foot - 1) moved++;
      expect(head).toBeLessThanOrEqual(foot + 1e-6);
    }
    expect(n).toBeGreaterThan(40);
    expect(moved / n).toBeGreaterThan(0.6);
  });

  test('the lowest levels give way first: a flagged layer weighs more than any number below it, and a lower lead that took its room makes way (review R17 S1)', () => {
    let crowded = 0, fixed = 0;
    for (const style of STYLE_IDS) for (let i = 0; i < seeds(40, 6); i++) {
      const s = defaultSpec({ layout: 950 + i, colour: 2, graphic: 3, type: 4 });
      s.style = style; s.format = '9:16';
      s.text = [
        { id: 'h1', level: 'headline', v: 'Signal and noise', on: true, pos: null },
        { id: 's1', level: 'subhead', v: 'A modular identity system', on: true, pos: null },
        { id: 'd1', level: 'data', v: [{ k: 'Where', v: 'Lisboa' }, { k: 'When', v: '23 Nov 2026' }], on: true, pos: null },
        { id: 'c1', level: 'caption', v: 'Printed in an edition of forty, numbered by hand', on: true, pos: null },
        { id: 's2', level: 'subhead', v: 'Rules and seeded randomness, set by hand', on: true, pos: null },
        { id: 'h2', level: 'headline', v: 'Second title', on: true, pos: null },
      ];
      const sc = solve(s, stubMeasure).scene;
      const fl = sc.flagged ?? [];
      // a design whose four slots fit no candidate falls back to the style's own fallback, which keeps no room
      if (!fl.length || sc.layout === 'fallback') continue;
      crowded++;
      const rank = (id: string) => ['headline', 'subhead', 'data', 'body', 'label', 'caption'].indexOf(s.text.find((l) => l.id === id)!.level);
      const top = Math.min(...fl.map(rank));
      // the same list with every layer below the highest flagged one off: if that frees the room, a lower layer took it
      const off = { ...s, text: s.text.map((l) => (rank(l.id) > top ? { ...l, on: false } : l)) };
      const fl2 = solve(off, stubMeasure).scene.flagged ?? [];
      const still = fl.filter((id) => rank(id) === top && fl2.includes(id));
      if (still.length < fl.filter((id) => rank(id) === top).length) fixed++;
    }
    // a lower layer is seldom what keeps a higher one out: at most a tenth of the crowded designs (review R25 E1 put the
    // ceiling back from 12% and fixed Basel `contrast` and `letter`, where the rise came from)
    console.log(`a lower layer took the room: ${fixed} of ${crowded} crowded designs`);
    if (FULL) expect(fixed, `${fixed} of ${crowded} crowded designs`).toBeLessThanOrEqual(Math.ceil(crowded * 0.1));
  });
});
