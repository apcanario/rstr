/**
 * Row R26: Brutalist's Heavy widened (spec 5, 8.3, 10.3) on the stub measure: four graphics of its own, 14 palettes,
 * the margin, the cropped title under its waiver of rule 1, the wall, the repeated title and the exposed grid, and the
 * line fills. The outlined line read on pixels and the cropped title with real fonts are in the smoke run.
 */
import { beforeAll, describe, expect, test } from 'vitest';
import { PALETTES } from '../src/data/palettes';
import { advancedOf } from '../src/engine/advanced';
import { contrast } from '../src/engine/colour';
import { FORMAT_LIST } from '../src/engine/formats';
import { overlaps, rectQuad, xfQuad, type Rect } from '../src/engine/geom';
import { BRUTAL_OWN, GRAPHICS, prepare } from '../src/engine/graphics';
import { clock } from '../src/engine/graphics/clock';
import { isConstructed, paramsOf, type Constructed } from '../src/engine/graphics/construct';
import { SHADE_RENDERS } from '../src/engine/graphics/shade';
import { behind, check } from '../src/engine/invariants';
import { mkGraphic } from '../src/engine/items';
import { choosePairing, choosePalette, partCtx, solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { BRUTAL_GRAPHICS } from '../src/engine/parts/graphics/brutal';
import { BRUTAL_ADVANCED, BRUTAL_LAYOUTS, brutalLayout, cropOf } from '../src/engine/parts/layout/brutal';
import { drawnFill, lineFillOf } from '../src/engine/parts/type/brutal';
import { registerPhoto, testPhoto } from '../src/engine/photo';
import { runCropped, runIndependence, runInvariants, runVariety, shuffleSeeds, specs } from '../src/engine/proof';
import { rng, skip } from '../src/engine/rng';
import type { GraphicItem, Item, Scene, TextItem } from '../src/engine/scene';
import { defaultSpec, type Spec } from '../src/engine/spec';
import { STORY_TEXT_BOTTOM, STORY_TEXT_TOP } from '../src/engine/formats';
import { Raster } from './raster';
import { inQuad, Rec, stubOffscreen, type TextCall } from './recorder';
import { paintText } from '../src/engine/paint';
import { floor, FULL, seeds, some } from './tier';

beforeAll(() => { registerPhoto(testPhoto('test-portrait', 3000, 4000, 7)); });

const brutal = (i: number, f: Spec['format'] = '3:4', base = 0x2626): Spec => { const s = defaultSpec(shuffleSeeds(i, base)); s.style = 'brutal'; s.format = f; s.mode = i % 2 ? 'dark' : 'light'; s.pick.dialect = 'heavy'; return s; };
const planOf = (s: Spec, sc: Scene) => brutalLayout.plan(partCtx(s, stubMeasure, choosePalette(s), choosePairing(s), sc.layout === 'fallback' ? -1 : Number(sc.layout.slice(1))))!;
const texts = (sc: Scene) => sc.items.filter((i): i is TextItem => i.kind === 'text');
const show = (fs: unknown[]) => fs.slice(0, 3).map((f) => JSON.stringify(f)).join('\n');
const PHOTO = { id: 'test-portrait', treatment: null, place: null };

// ---- the four graphics (spec 8.3; the tests of R22: box, determinism, extremes) ----
const W = 540, BOX = { x: 30, y: 40, w: 480, h: 640 };
const C = { a: '#FF3B00', ink: '#0A0A0A', bg: '#EDEDEA' };
const item = (name: string, params: Record<string, number> = {}, seed = 7): GraphicItem => prepare(mkGraphic(name, BOX, seed, 0, C, [], { W, mod: 80, ...params }), GRAPHICS[name]);
function draw(g: GraphicItem): Raster {
  const R = new Raster(W, 720, '#FFFFFF');
  GRAPHICS[g.name].draw(R as unknown as CanvasRenderingContext2D, g, skip(rng(g.seed), g.skip), clock(null));
  return R;
}
function where(R: Raster): { out: number; in: number } {
  let out = 0, inn = 0;
  for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
    const i = (y * R.w + x) * 3;
    if (R.px[i] === 255 && R.px[i + 1] === 255 && R.px[i + 2] === 255) continue;
    if (x >= BOX.x && x < BOX.x + BOX.w && y >= BOX.y && y < BOX.y + BOX.h) inn++; else out++;
  }
  return { out, in: inn };
}
const same = (a: Raster, b: Raster) => a.px.every((v, i) => v === b.px[i]);
/** Where a parameter acts only with another set: its extremes are compared with that one set. */
const CONTEXT: Record<string, Record<string, Record<string, number>>> = {
  hazard: { size: { form: 0 }, at: { form: 0, size: 0.2 } },
  cells: { rows: { form: 0 }, fill: { form: 0 } },
  placeholder: { gap: { count: 4 } },
  burst: { weight: { outline: 1 } },
};

describe('R26: hazard, cells, placeholder, burst (spec 8.3)', () => {
  test('all four are in the library and Brutalist\'s list of 24, constructed, with three or more parameters, taking t', () => {
    expect(BRUTAL_OWN).toEqual(['hazard', 'cells', 'placeholder', 'burst']);
    expect(BRUTAL_GRAPHICS).toHaveLength(24);
    for (const n of BRUTAL_OWN) {
      expect(BRUTAL_GRAPHICS, n).toContain(n);
      expect(isConstructed(GRAPHICS[n]), n).toBe(true);
      expect(Object.keys(GRAPHICS[n].params).length, n).toBeGreaterThanOrEqual(3);
      expect(GRAPHICS[n].draw.length, n).toBe(4);
    }
  });
  for (const name of BRUTAL_OWN) {
    test(`${name}: inside its box, deterministic, every parameter's two extremes differ in pixels`, () => {
      const base = draw(item(name)), w0 = where(base);
      expect(w0.out, `${name} default: pixels outside its box`).toBe(0);
      expect(w0.in, `${name} default: draws nothing`).toBeGreaterThan(500);
      expect(same(base, draw(item(name))), `${name}: two draws differ`).toBe(true);
      const G = GRAPHICS[name] as Constructed, p = paramsOf(item(name), G);
      expect(JSON.stringify(G.geom(BOX, p, rng(5)))).toBe(JSON.stringify(G.geom(BOX, p, rng(5))));
      for (const [k, R] of Object.entries(G.params)) {
        const ctx = CONTEXT[name]?.[k] ?? {}, lo = draw(item(name, { ...ctx, [k]: R.min })), hi = draw(item(name, { ...ctx, [k]: R.max }));
        for (const [v, r] of [[R.min, lo], [R.max, hi]] as const) {
          const w = where(r);
          expect(w.out, `${name}.${k} = ${v}: pixels outside its box`).toBe(0);
          expect(w.in, `${name}.${k} = ${v}: draws nothing`).toBeGreaterThan(0);
        }
        expect(same(lo, hi), `${name}.${k}: ${R.min} and ${R.max} give the same pixels`).toBe(false);
      }
    }, 60000);
  }
  test('the spec\'s ranges: burst 8 to 32 points solid or outlined, cells borders 2 to 14 px, placeholder one to six', () => {
    expect([GRAPHICS.burst.params.points.min, GRAPHICS.burst.params.points.max]).toEqual([8, 32]);
    expect([GRAPHICS.cells.params.border.min, GRAPHICS.cells.params.border.max]).toEqual([2, 14]);
    expect([GRAPHICS.placeholder.params.count.min, GRAPHICS.placeholder.params.count.max]).toEqual([1, 6]);
    expect([GRAPHICS.hazard.params.form.min, GRAPHICS.hazard.params.form.max]).toEqual([0, 2]);
  });
});

describe('R26: palettes and variety (spec 5, 8.0)', () => {
  test('Brutalist passes the variety tests with 24 graphics and 14 palettes, every format (stub)', () => {
    expect(PALETTES.brutal).toHaveLength(14);
    for (const f of some(['1:1', '3:4', '9:16', 'A'] as const, 4, 1)) {
      const v = runVariety(stubMeasure, 'brutal', f, seeds(300, 60));
      expect(v.repeats60, f).toBe(0);
      // the coverage and the top layout's share are of 300 shuffles
      if (FULL) expect(v.pass, `brutal ${f}: ${JSON.stringify(v.missing)} top ${v.top.layout} ${v.top.share}`).toEqual({ sixty: true, coverage: true, share: true });
    }
  }, 240000);
});

describe('R26: the cropped title (spec 8.3, waiver of rule 1)', () => {
  test('never appears in 600 shuffles, and the Advanced Layout picker offers it', () => {
    expect(BRUTAL_ADVANCED).toEqual(['cropped']);
    expect(BRUTAL_LAYOUTS).toContain('cropped');
    for (let i = 0; i < seeds(600, 40); i++) {
      const s = brutal(i, FORMAT_LIST[i % 4]), sc = solve(s, stubMeasure).scene;
      expect(sc.frame, JSON.stringify(s.seeds)).not.toBe('cropped');
      if (i < 4) {
        const lay = advancedOf(s, sc).tabs.layout.find((c) => c.id === 'pick.layout');
        expect(lay && lay.kind === 'choice' && lay.options.some((o) => o.v === 'cropped')).toBe(true);
      }
    }
    // picked, it shows its crop controls
    const s = brutal(3); s.pick.layout = 'cropped';
    const ids = advancedOf(s, solve(s, stubMeasure).scene).tabs.layout.map((c) => c.id);
    expect(ids).toContain('layout.crop');
    expect(ids).toContain('layout.cropBy');
  });
  test('over 200 seeds in every format: the limits, one side, 9:16 at a side only, 60% of every glyph, rules 2 to 5 (and 1 for the rest)', () => {
    for (const f of FORMAT_LIST) {
      const r = runCropped(stubMeasure, { n: seeds(200), formats: [f], variants: 'cycle' });
      console.log(`cropped ${f}: ${r.count} designs, ${r.titled} with a title, ${r.cropped} cropped ${JSON.stringify(r.sides)}, ${r.glyphs} glyphs, ${r.fallbacks} fallbacks`);
      expect(r.fallbacks, f).toBe(0);
      expect(r.failures, `${f}\n${show(r.failures)}`).toEqual([]);
      expect(r.lowGlyph, `${f}\n${show(r.lowGlyph)}`).toEqual([]);
      if (FULL) expect(r.cropped / r.titled, f).toBeGreaterThan(0.9);
      if (f === '9:16') expect(Object.keys(r.sides).every((k) => k === 'left' || k === 'right')).toBe(true);
      else if (FULL) expect(Object.keys(r.sides).sort(), f).toEqual(['bottom', 'left', 'right', 'top']);
    }
  }, 240000);
  test('the waiver reads what it says: a line off by more than 12%, both sides, or the top and a side fail rule 1', () => {
    const s = brutal(5); s.pick.layout = 'cropped'; s.params = { 'layout.crop': 'left', 'layout.cropBy': 1 };
    const sc = solve(s, stubMeasure).scene;
    expect(sc.frame).toBe('cropped');
    expect(check(sc)).toEqual([]);
    const move = (dx: number, dy: number, which = (t: TextItem) => t.slot === 'title') => ({ ...sc, items: sc.items.map((i) => (i.kind === 'text' && which(i) ? { ...i, quad: i.quad.map(([x, y]) => [x + dx, y + dy]) as TextItem['quad'] } : i)) });
    expect(check(move(-0.2 * sc.w, 0)).some((f) => f.rule === 1)).toBe(true);
    const t0 = texts(sc).find((t) => t.slot === 'title')!;
    expect(check(move(sc.w, 0, (t) => t === t0)).some((f) => f.rule === 1)).toBe(true);
    const top = Math.min(...texts(sc).filter((t) => t.slot === 'title').flatMap((t) => t.quad.map((p) => p[1])));
    expect(check(move(0, -top - 10)).some((f) => f.rule === 1 && / and /.test(f.msg))).toBe(true);
    // rule 1 still holds for every other item
    expect(check(move(-60, 0, (t) => t.slot === 'caption')).some((f) => f.rule === 1 && f.part.startsWith('caption'))).toBe(true);
  });
  test('cropOf replays the layout stream\'s sixth and seventh draws, which the plan draws for the crop and for nothing else (review R26 M3)', () => {
    let n = 0;
    const seen = new Set<string>();
    for (let i = 0; i < seeds(400, 40); i++) {
      const s = brutal(i, FORMAT_LIST[i % 4]); if (i % 2) s.pick.layout = 'cropped';
      const sc = solve(s, stubMeasure).scene, k = sc.layout === 'fallback' ? -1 : Number(sc.layout.slice(1));
      if (k !== 0) continue;
      // count the plan's draws from the layout stream (c.rf, and one per c.cand); turn the sixth and seventh
      const ctx = (turn: boolean) => {
        const c = partCtx(s, stubMeasure, choosePalette(s), choosePairing(s), 0), rf = c.rf, cand = c.cand.bind(c), at: number[] = [];
        let d = 0;
        c.rf = () => { const v = rf(); d++; if (d === 6 || d === 7) { at.push(d); return turn ? (v + 0.5) % 1 : v; } return v; };
        c.cand = ((list: readonly unknown[], safe?: unknown) => { d++; return cand(list as never, safe as never); }) as typeof c.cand;
        return { c, at };
      };
      const a = ctx(false), b = ctx(true), pa = brutalLayout.plan(a.c)!, pb = brutalLayout.plan(b.c)!;
      // the sixth and seventh draws are plain draws (c.rf), as cropOf reads them
      expect(a.at, JSON.stringify(s.seeds)).toEqual([6, 7]);
      if (sc.frame === 'cropped') {
        n++;
        const c = cropOf(s);
        expect(pa.crop, JSON.stringify(s.seeds)).toEqual({ side: c.side, s: c.s });
        // and cropOf reads those two draws: the stream's sixth picks the side, its seventh the amount
        const r = rng(s.seeds.layout); for (let j = 0; j < 5; j++) r();
        const uc = r(), uk = r();
        let side = (['left', 'right', 'left', 'right', 'top', 'bottom'] as const)[Math.floor(uc * 6)] as string;
        if (s.format === '9:16' && (side === 'top' || side === 'bottom')) side = side === 'top' ? 'left' : 'right';
        expect([c.side, c.by], JSON.stringify(s.seeds)).toEqual([side, 0.5 + 0.5 * uk]);
        seen.add(c.side);
      } else expect(JSON.stringify(pb), `${JSON.stringify(s.seeds)}: the crop's draws move a plan that is not cropped`).toBe(JSON.stringify(pa));
    }
    expect(n).toBeGreaterThan(floor(100));
    if (FULL) expect(seen.size).toBe(4);
  });
});

describe('R26: wall, repeat, cells (spec 8.3)', () => {
  for (const layout of ['wall', 'repeat', 'cells']) {
    test(`${layout}: 9.2 over 200 seeds in every format and mode, with and without a photo`, () => {
      for (const photo of [null, PHOTO]) {
        const r = runInvariants(stubMeasure, { styles: ['brutal'], n: seeds(200), variants: 'cycle', pick: { layout }, ...(photo ? { photo } : {}) });
        console.log(`${layout} ${photo ? 'photo' : 'no photo'}: ${r.count} designs, ${r.fallbacks} fallbacks, ${r.failures.length} failing`);
        expect(r.failures, `${layout} ${photo ? 'photo' : ''}\n${show(r.failures)}`).toEqual([]);
        expect(r.fallbacks, `${layout} ${photo ? 'photo' : ''}`).toBe(0);
      }
    }, 600000);
  }
  test('the layouts are drawn as picked for nearly every design (a layout gives way to the title at the top only where the text cannot fit)', () => {
    for (const layout of ['wall', 'repeat', 'cells']) {
      // (with no title they give way by rule: counted over the designs with one)
      let n = 0, as = 0;
      for (const s of specs({ styles: ['brutal'], n: seeds(60), variants: 'cycle', pick: { layout } })) { if (!s.text[0].on) continue; n++; if (solve(s, stubMeasure).scene.frame === layout) as++; }
      if (FULL) expect(as / n, layout).toBeGreaterThan(0.85);
    }
  });
  test('repeat: the repeats are the title item\'s own (echoes of its first line), drawn down the area, and cover no other text', () => {
    let with_ = 0, n = 0;
    for (const s of specs({ styles: ['brutal'], n: seeds(200), variants: 'cycle', pick: { layout: 'repeat' } })) {
      const sc = solve(s, stubMeasure).scene;
      if (sc.frame !== 'repeat') continue;
      n++;
      const rep = texts(sc).find((t) => t.slot === 'title' && t.echoes?.length);
      if (!rep) continue;
      with_++;
      expect(rep.part).toBe('line0');
      const r = rep.runs[0], mt = stubMeasure(r.s, rep.font, rep.size), sx = r.sx ?? 1, sy = r.sy ?? 1;
      const ink: Rect = { x: r.x - mt.left * sx, y: r.y - mt.ascent * sy, w: (mt.left + mt.right) * sx, h: (mt.ascent + mt.descent) * sy };
      for (const e of rep.echoes!) {
        const lw = e.outline ? e.outline / Math.min(sx, sy) : 0;
        // in the item's own frame, put on the canvas as the item is (a turned page)
        const q = xfQuad(rep.xf, rectQuad({ x: ink.x + e.dx - (lw * sx) / 2, y: ink.y + e.dy - (lw * sy) / 2, w: ink.w + lw * sx, h: ink.h + lw * sy }));
        for (const t of texts(sc)) if (t !== rep) expect(overlaps(q, t.quad), `${t.slot}.${t.part} under a repeat ${JSON.stringify(s.seeds)} ${s.format}`).toBe(false);
        expect(e.dy).toBeGreaterThan(0);
      }
    }
    if (FULL) expect(with_ / n).toBeGreaterThan(0.9);
  }, 120000);
  test('wall: the title\'s box covers at least 80% of the page (9:16: of the band text may use), no band, over 200 seeds in every format', () => {
    let n = 0;
    for (const s of specs({ styles: ['brutal'], n: seeds(200), variants: 'cycle', pick: { layout: 'wall' } })) {
      const sc = solve(s, stubMeasure).scene;
      if (sc.frame !== 'wall' || !texts(sc).some((t) => t.slot === 'title')) continue;
      n++;
      const p = planOf(s, sc), b = p.boxes.title!;
      const pageH = s.format === '9:16' && p.transform === 'none' ? STORY_TEXT_BOTTOM - STORY_TEXT_TOP : p.page.h;
      expect((b.w * b.h) / (p.page.w * pageH), `${s.format} ${p.transform} ${JSON.stringify(s.seeds)}`).toBeGreaterThanOrEqual(0.8);
      expect(p.boxes.graphic).toBeUndefined();
    }
    expect(n).toBeGreaterThan(floor(800));
  }, 120000);
  test('cells: every text layer in its own bordered cell, the title\'s the largest', () => {
    let n = 0;
    for (const s of specs({ styles: ['brutal'], n: seeds(100), variants: 'cycle', pick: { layout: 'cells' } })) {
      const sc = solve(s, stubMeasure).scene;
      if (sc.frame !== 'cells') continue;
      n++;
      const p = planOf(s, sc), frames = p.frames!;
      const inside = (b: Rect) => frames.filter((f) => b.x >= f.x && b.y >= f.y && b.x + b.w <= f.x + f.w && b.y + b.h <= f.y + f.h);
      const cell = (k: 'title' | 'caption' | 'info' | 'subtitle') => (p.boxes[k] ? inside(p.boxes[k]!) : null);
      for (const k of ['title', 'caption', 'info', 'subtitle'] as const) { const c = cell(k); if (c) expect(c.length, k).toBe(1); }
      const tc = cell('title')![0], area = (r: Rect) => r.w * r.h;
      for (const f of frames) expect(area(f)).toBeLessThanOrEqual(area(tc) + 1e-6);
    }
    expect(n).toBeGreaterThan(floor(400));
  });
});

describe('R26: the margin and the line fills (spec 8.3, 10.3)', () => {
  for (const margin of [0.5, 1.5]) {
    test(`layout.margin at ${margin} passes 9.2 over 200 seeds in every format, and moves the margin`, () => {
      const r = runInvariants(stubMeasure, { styles: ['brutal'], n: seeds(200), variants: 'cycle', pick: { dialect: 'heavy' }, params: { 'layout.margin': margin } });
      expect(r.failures, show(r.failures)).toEqual([]);
      expect(r.fallbacks).toBe(0);
      const s = brutal(2); s.params = { 'layout.margin': margin, 'layout.transform': 'none' }; s.pick.layout = 'title-top';
      const p = planOf(s, solve(s, stubMeasure).scene);
      expect(p.boxes.title!.x).toBe(Math.round(1080 * 0.045 * margin));
    }, 240000);
  }
  test('the type stream rolls solid, outline and split near 6, 2 and 2 in 10; type.fill wins', () => {
    const n = { solid: 0, outline: 0, split: 0 };
    for (let i = 0; i < 1000; i++) n[lineFillOf(brutal(i)).fill]++;
    expect(Math.abs(n.solid / 1000 - 0.6)).toBeLessThan(0.05);
    expect(Math.abs(n.outline / 1000 - 0.2)).toBeLessThan(0.04);
    const s = brutal(1); s.params = { 'type.fill': 'split' };
    expect(lineFillOf(s).fill).toBe('split');
    expect(advancedOf(s, solve(s, stubMeasure).scene).tabs.type.some((c) => c.id === 'type.fill')).toBe(true);
  });
  test('an outlined line: stroked alone, the stroke 0.04 to 0.08 of its height, its ink at 3:1 or more against what is behind it', () => {
    let lines = 0, lo = 1, hi = 0, thickHi = 0;
    const SHARE_TOL = 0.1;
    for (let i = 0; i < seeds(200, 40); i++) {
      const s = brutal(i, FORMAT_LIST[i % 4]); s.params = { 'type.fill': 'outline' };
      const sc = solve(s, stubMeasure).scene;
      sc.items.forEach((t, k) => {
        if (t.kind !== 'text' || !t.hollow) return;
        lines++;
        const r = t.runs[0], h = (stubMeasure(r.s, t.font, t.size).ascent + stubMeasure(r.s, t.font, t.size).descent) * (r.sy ?? 1);
        // the line's height before the stroke (review R26 S3): its glyphs and the outside stroke above and below them,
        // the box a solid line would take, estimated from the run (the line's own height is not on the item). The share
        // of the stroke's thinner width is 0.04 to 0.08 of it, within SHARE_TOL (10%) each way: the stroke is narrowed
        // with the glyphs where the line is scaled unevenly, and the estimate runs a little under the line's height
        const lw = t.stroke!.width / Math.min(r.sx ?? 1, r.sy ?? 1), H = h + 2 * lw * (r.sy ?? 1), share = t.stroke!.width / H;
        lo = Math.min(lo, share); hi = Math.max(hi, share);
        expect(share, `${JSON.stringify(s.seeds)} ${t.part}`).toBeGreaterThanOrEqual(0.04 * (1 - SHARE_TOL));
        expect(share, `${JSON.stringify(s.seeds)} ${t.part}`).toBeLessThanOrEqual(0.08 * (1 + SHARE_TOL));
        // the thicker way too (Retouch (from R26) item 4: an uneven scale drew it up to 0.114 of the height): a canvas
        // stroke runs thicker by the ratio of the run's two scales
        const thick = share * Math.max(r.sx ?? 1, r.sy ?? 1) / Math.min(r.sx ?? 1, r.sy ?? 1);
        thickHi = Math.max(thickHi, thick);
        expect(thick, `${JSON.stringify(s.seeds)} ${t.part} thicker way`).toBeLessThanOrEqual(0.08 * (1 + SHARE_TOL));
        expect(t.lineFill).toBe('outline');
        for (const b of behind(sc, k)) expect(contrast((t.stroke!.paint as string), b), `${JSON.stringify(s.seeds)} ${t.part}`).toBeGreaterThanOrEqual(3);
      });
    }
    console.log(`outlined lines: ${lines}, stroke share ${lo.toFixed(4)} to ${hi.toFixed(4)} of the line's height, thicker way at most ${thickHi.toFixed(4)}`);
    expect(lines).toBeGreaterThan(floor(150));
  });
  test('an outline fill outlines something on every design with a title, and the Fill control shows the fill the Scene draws (review R26 S2)', () => {
    let n = 0, one = 0, alike = 0;
    for (let i = 0; i < seeds(240, 40); i++) {
      for (const fill of ['outline', 'split'] as const) {
        const s = brutal(i, FORMAT_LIST[i % 4]); s.params = { 'type.fill': fill }; if (i % 3 === 0) s.pick.layout = 'repeat';
        s.text[0].v = i % 4 === 1 ? 'SIGNAL' : s.text[0].v;
        const sc = solve(s, stubMeasure).scene, title = texts(sc).filter((t) => t.slot === 'title');
        if (!title.length) continue;
        const drawn = advancedOf(s, sc).tabs.type.find((c) => c.id === 'type.fill') as { drawn?: unknown } | undefined;
        expect(drawn, JSON.stringify(s.seeds)).toBeDefined();
        if (fill === 'outline') {
          n++;
          if (new Set(title.map((t) => t.part.replace(/s$/, ''))).size === 1) one++;
          expect(title.some((t) => t.hollow || t.echoes?.some((e) => e.outline)), `${JSON.stringify(s.seeds)} ${s.format} ${sc.frame}`).toBe(true);
          expect(drawnFill(sc)).toBe('outline');
        } else {
          const pairs = title.filter((t) => t.lineFill === 'split' && !/s$/.test(t.part));
          const differ = pairs.some((a) => title.some((b) => b.part === a.part + 's' && b.fill !== a.fill));
          if (!differ) alike++;
          expect(drawnFill(sc), JSON.stringify(s.seeds)).toBe(differ ? 'split' : 'solid');
        }
        expect(drawn!.drawn, JSON.stringify(s.seeds)).toBe(drawnFill(sc));
      }
    }
    console.log(`outline fill: ${n} titled designs, ${one} with one line; split drawn alike in ${alike}`);
    expect(one).toBeGreaterThan(floor(10));
  });
  test('a split line\'s two parts are in register: the same run, face and size, their clips meeting at one height; two colours', () => {
    let pairs = 0, two = 0;
    for (let i = 0; i < 200; i++) {
      const s = brutal(i, FORMAT_LIST[i % 4]); s.params = { 'type.fill': 'split' };
      const sc = solve(s, stubMeasure).scene;
      for (const a of texts(sc)) {
        if (a.slot !== 'title' || a.lineFill !== 'split' || /s$/.test(a.part)) continue;
        const b = texts(sc).find((t) => t.slot === 'title' && t.part === a.part + 's')!;
        expect(b, a.part).toBeDefined();
        pairs++;
        expect(JSON.stringify(b.runs)).toBe(JSON.stringify(a.runs));
        expect(JSON.stringify([b.font, b.size, b.tracking, b.xf])).toBe(JSON.stringify([a.font, a.size, a.tracking, a.xf]));
        expect(Math.abs(a.clip!.y + a.clip!.h - b.clip!.y)).toBeLessThan(1e-6);
        if (b.fill !== a.fill) two++;
        expect(a.group).toBe(b.group);
      }
    }
    expect(pairs).toBeGreaterThan(150);
    // two colours wherever one reads on what is behind the line (else both parts in the line's ink, 9.3)
    expect(two / pairs).toBeGreaterThan(0.5);
  });
  test('no design has two fills other than solid (outlined repeats count as outline), over 300 shuffles and every fill and layout set', () => {
    const kinds = (sc: Scene) => new Set([...texts(sc).flatMap((t) => (t.lineFill ? [t.lineFill] : [])), ...texts(sc).flatMap((t) => (t.echoes?.some((e) => e.outline) ? ['outline'] : []))]);
    const seen = new Set<string>();
    for (let i = 0; i < seeds(300, 40); i++) {
      const s = brutal(i, FORMAT_LIST[i % 4]), sc = solve(s, stubMeasure).scene;
      expect(kinds(sc).size, JSON.stringify(s.seeds)).toBeLessThanOrEqual(1);
      kinds(sc).forEach((k) => seen.add(k));
    }
    if (FULL) expect([...seen].sort()).toEqual(['outline', 'split']);
    for (const fill of ['outline', 'split']) for (const layout of ['repeat', 'wall', 'cells', 'title-up', 'split']) for (let i = 0; i < seeds(24, 8); i++) {
      const s = brutal(i, FORMAT_LIST[i % 4]); s.params = { 'type.fill': fill }; s.pick.layout = layout;
      expect(kinds(solve(s, stubMeasure).scene).size, `${fill} ${layout} ${i}`).toBeLessThanOrEqual(1);
    }
  });
});

describe('review R26 E1, E2: repeats under a split fill, outlined lines inside their boxes', () => {
  /** The local ink box of an echo of run r, as paint draws it (an outlined echo reaches its whole stroke past the glyphs). */
  const echoInk = (t: TextItem, e: NonNullable<TextItem['echoes']>[number]): Rect => {
    const r = t.runs[0], mt = stubMeasure(r.s, t.font, t.size), sx = r.sx ?? 1, sy = r.sy ?? 1, lw = e.outline ? e.outline / Math.min(sx, sy) : 0;
    return { x: r.x - mt.left * sx + e.dx - lw * sx, y: r.y - mt.ascent * sy + e.dy - lw * sy, w: (mt.left + mt.right) * sx + 2 * lw * sx, h: (mt.ascent + mt.descent) * sy + 2 * lw * sy };
  };
  test('repeat with a split fill: every repeat lies inside its item\'s box and is drawn outside the split\'s clip', () => {
    let n = 0, reps = 0;
    for (let i = 0; i < 160; i++) {
      const s = brutal(i, FORMAT_LIST[i % 4]); s.params = { 'type.fill': 'split' }; s.pick.layout = 'repeat';
      const sc = solve(s, stubMeasure).scene;
      const t = texts(sc).find((x) => x.slot === 'title' && x.echoes?.length && x.lineFill === 'split');
      if (!t) continue;
      n++;
      expect(t.clip, JSON.stringify(s.seeds)).toBeDefined();
      // the box rules 2 and 3 read holds every repeat
      for (const e of t.echoes!) for (const p of xfQuad(t.xf, rectQuad(echoInk(t, e)))) expect(inQuad(p as [number, number], t.quad as [number, number][], 0.5), `${JSON.stringify(s.seeds)} ${s.format}: a repeat outside the item's box`).toBe(true);
      // paint draws each repeat where no clip cuts it: the middle of its ink is inside every clip in force
      const rec = new Rec(sc.w, sc.h);
      paintText(rec as unknown as CanvasRenderingContext2D, t);
      const r = t.runs[0], sx = r.sx ?? 1, sy = r.sy ?? 1, mt = stubMeasure(r.s, t.font, t.size);
      for (const e of t.echoes!) {
        const calls = rec.calls.filter((c) => c.op === 'fillText' && Math.abs(c.x - e.dx / sx) < 1e-6 && Math.abs(c.y - e.dy / sy) < 1e-6);
        expect(calls.length, `${JSON.stringify(s.seeds)}: repeat at ${e.dy} not drawn`).toBeGreaterThan(0);
        for (const c of calls) {
          reps++;
          const mid = Rec.at(c, c.x + (mt.right - mt.left) / 2, c.y - mt.ascent / 2);
          for (const q of c.clips) expect(inQuad(mid, q), `${JSON.stringify(s.seeds)} ${s.format}: the repeat at ${e.dy} is cut away by the split's clip`).toBe(true);
        }
      }
      // the run itself is still cut at the split
      const own = rec.calls.filter((c) => c.op === 'fillText' && c.x === 0 && c.y === 0);
      expect(own.length).toBeGreaterThan(0);
      for (const c of own) expect(c.clips.length).toBe(1);
    }
    console.log(`repeat + split: ${n} designs, ${reps} repeats drawn`);
    expect(n).toBeGreaterThan(40);
  });
  test('an outlined line or repeat: an outside stroke, its joins mitred only up to a right angle (no spike past the box)', () => {
    const log: TextCall[] = [];
    const undo = stubOffscreen(log);
    let strokes = 0, lines = 0;
    try {
      for (let i = 0; i < 120; i++) {
        const s = brutal(i, FORMAT_LIST[i % 4]); s.params = { 'type.fill': 'outline' }; if (i % 2) s.pick.layout = 'repeat';
        const sc = solve(s, stubMeasure).scene;
        for (const t of texts(sc)) {
          if (!t.hollow && !t.echoes?.some((e) => e.outline)) continue;
          lines++;
          const rec = new Rec(sc.w, sc.h, log), from = log.length;
          paintText(rec as unknown as CanvasRenderingContext2D, t);
          const mine = log.slice(from);
          for (const [k, c] of mine.entries()) {
            if (c.op !== 'strokeText') continue;
            strokes++;
            const why = `${JSON.stringify(s.seeds)} ${t.part}: join ${c.lineJoin}, mitre limit ${c.miterLimit}`;
            expect(c.lineJoin === 'bevel' || (c.lineJoin === 'miter' && c.miterLimit <= 1.5), why).toBe(true);
            // on a layer, the glyphs then cut out of the stroke: only its outside shows
            expect(c.ctx, why).not.toBe(rec);
            const cut = mine.slice(k + 1).find((d) => d.op === 'fillText' && d.ctx === c.ctx && d.s === c.s && d.x === c.x && d.y === c.y);
            expect(cut?.gco, why).toBe('destination-out');
          }
          expect(rec.images.length, `${t.part}: the layer laid on`).toBeGreaterThan(0);
        }
      }
    } finally { undo(); }
    console.log(`outlined: ${lines} items, ${strokes} strokes`);
    expect(lines).toBeGreaterThan(80);
  });
});

const blend = SHADE_RENDERS.indexOf('blend');
/** What spec 8.3 rules out on a Brutalist Scene item: a blend (a gradient fill, shade's blend render), a blur, a shadow. */
const bad = (it: Item): string | null => {
  if (it.kind === 'text') return typeof it.fill !== 'string' || (it.stroke && typeof it.stroke.paint !== 'string') || it.echoes?.some((e) => typeof e.paint !== 'string') ? 'a gradient text' : null;
  if (it.kind === 'rect') return typeof it.fill !== 'string' ? 'a gradient rect' : it.shadow ? 'a shadow' : null;
  if (it.layer === 'mark') return null;
  if (it.name === 'shade' && Math.round(Number(it.params.render)) === blend) return 'shade blend';
  const G = GRAPHICS[it.name];
  if (isConstructed(G)) {
    const prims = G.geom(it.box, paramsOf(it, G), skip(rng(it.seed), it.skip)).prims;
    const grad = (ps: typeof prims): boolean => ps.some((p) => (p.t === 'clip' ? grad(p.items) : p.t !== 'line' && typeof p.c !== 'string'));
    if (grad(prims)) return 'a constructed gradient ' + it.name;
  }
  return Object.keys(it.params).some((k) => /blur|soft|glow/i.test(k)) ? 'a blur' : null;
};

describe('R26: 9.3 with the new layouts and fills', () => {
  test('the colour seed moves no box, the type seed no graphic, in wall, repeat, cells and cropped with every fill', () => {
    for (const layout of ['wall', 'repeat', 'cells', 'cropped']) for (const fill of ['solid', 'outline', 'split']) {
      const r = runIndependence(stubMeasure, { styles: ['brutal'], n: seeds(12, 1), variants: 'cycle', pick: { layout }, params: { 'type.fill': fill } });
      expect(r.failures.map((f) => f.facet + ' ' + JSON.stringify(f.spec.seeds)), `${layout} ${fill}`).toEqual([]);
    }
    const r = runIndependence(stubMeasure, { styles: ['brutal'], n: seeds(40, 2), variants: 'cycle' });
    expect(r.failures.length).toBe(0);
  }, 240000);
});

describe('R26: clean edges (spec 8.3: no blend, no blur, no soft shadow)', () => {
  test('no Scene item of any Brutalist design carries a blend, a blur or a soft shadow in 300 shuffles', () => {
    let items = 0;
    for (let i = 0; i < seeds(300, 40); i++) {
      const s = brutal(i, FORMAT_LIST[i % 4], 0x3030), sc = solve(s, stubMeasure).scene;
      for (const it of sc.items) { items++; const b = bad(it); expect(b, `${JSON.stringify(s.seeds)} ${it.kind}`).toBe(null); }
    }
    expect(items).toBeGreaterThan(floor(3000));
  }, 120000);
  test('the test of the test: a shade blend, a gradient fill and a shadow are caught', () => {
    expect(bad(item('shade', { render: blend }))).toBe('shade blend');
    expect(bad({ ...item('dots'), layer: 'back' })).toBe(null);
    const s = brutal(0), sc = solve(s, stubMeasure).scene, r = sc.items.find((i) => i.kind === 'rect')!;
    expect(bad({ ...r, shadow: { dx: 8, dy: 8, fill: '#000000' } } as Item)).toBe('a shadow');
    expect(bad({ ...r, fill: { kind: 'linear', x0: 0, y0: 0, x1: 0, y1: 1, stops: [[0, '#000000'], [1, '#ffffff']] } } as Item)).toBe('a gradient rect');
  });
});
