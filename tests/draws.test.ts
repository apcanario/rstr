/**
 * What only a new design draws (RSTR-9, `src/engine/draws.ts`): Pedro's answers of 25 December 2026 (Swiss: no text on a
 * line; Grunge: warm paper; Tiles: bigger titles) and the small rules the run took with them. A design with no key is as it
 * was: tests/snapshot.test.ts holds that by its hashes.
 */
import { describe, expect, test } from 'vitest';
import { DRAW, DRAW_NOW } from '../src/engine/draws';
import { solve } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { drawsNow, seedSet } from '../src/engine/proof';
import { markDraws } from '../src/engine/mood';
import { advancedOf, allControls } from '../src/engine/advanced';
import { PAPER, paperOf, WARM_PAPER } from '../src/engine/finish';
import { segsOf } from '../src/engine/graphics/rulings';
import { bounds } from '../src/engine/geom';
import { shortLines, wholeOf, joinWords } from '../src/engine/japanese';
import { cutsWord, fit } from '../src/engine/text';
import { fitVertical } from '../src/engine/vertical';
import { spineWords, titleFill } from '../src/engine/parts/shared/tiles';
import { newDesign, NO_LOCKS, reroll, shuffle, withStyle } from '../src/app/state';
import { defaultSpec, type Spec, type StyleId } from '../src/engine/spec';
import { FORMAT_LIST } from '../src/engine/formats';
import type { GraphicItem, Scene, TextItem } from '../src/engine/scene';
import { seeds } from './tier';

const at = (i: number, style: StyleId, more: Partial<Spec> = {}, pick: Partial<Spec['pick']> = {}, now = true): Spec => {
  const d = defaultSpec(seedSet(i));
  return { ...d, style, format: FORMAT_LIST[i % 4], ...more, params: { ...(now ? drawsNow(style) : {}), ...more.params }, pick: { ...d.pick, ...pick } };
};
const titled = (s: Spec, v: string): Spec => ({ ...s, text: s.text.map((l) => (l.level === 'headline' ? { ...l, v } : l)) });
const sceneOf = (s: Spec): Scene => solve(s, stubMeasure).scene;
const texts = (sc: Scene) => sc.items.filter((i): i is TextItem => i.kind === 'text');
const titles = (sc: Scene) => texts(sc).filter((i) => i.slot === 'title');
const controlsOf = (s: Spec, sc: Scene) => allControls(advancedOf(s, sc));
const N = seeds(48, 12);
const each = (f: (i: number) => void) => { for (let i = 0; i < N; i++) f(i); };

describe('which design has the keys', () => {
  test('a new design has both; a new layout seed brings the one, a new colour seed or Grunge the other; a style alone brings none', () => {
    expect(newDesign().params).toMatchObject(DRAW_NOW);
    const kept = defaultSpec(seedSet(3));
    expect(Object.keys(reroll(kept, 'layout').params)).toEqual([DRAW.layout]);
    expect(Object.keys(reroll(kept, 'colour').params)).toEqual([DRAW.paper]);
    for (const f of ['type', 'graphic'] as const) expect(reroll(kept, f).params).toEqual({});
    expect(withStyle(kept, 'tiles').params).toEqual({});
    expect(markDraws(kept, { ...kept, finish: 'grunge' }).params).toEqual({ [DRAW.paper]: 2 });
    expect(markDraws(kept, { ...kept, finish: 'grain' }).params).toEqual({});
    const grunge: Spec = { ...kept, finish: 'grunge' };
    expect(markDraws(grunge, { ...grunge, mode: 'dark' }).params).toEqual({});
    expect(shuffle(kept, { ...NO_LOCKS, layout: true, colour: true }).params).toEqual({});
    expect(shuffle(kept, NO_LOCKS).params).toMatchObject(DRAW_NOW);
  });
});

describe('Swiss: no text on a line (items 009, 024, 025, 034)', () => {
  /** The pairs of a text and a hairline of the layout's that runs through it. */
  const crossed = (sc: Scene): string[] => {
    const out: string[] = [];
    for (const g of sc.items.filter((i): i is GraphicItem => i.kind === 'graphic' && i.name === 'rulings')) {
      const [o, x, , y] = g.quad, w = Math.hypot(x[0] - o[0], x[1] - o[1]), h = Math.hypot(y[0] - o[0], y[1] - o[1]);
      const pt = (a: number, b: number) => [o[0] + ((x[0] - o[0]) * a) / w + ((y[0] - o[0]) * b) / h, o[1] + ((x[1] - o[1]) * a) / w + ((y[1] - o[1]) * b) / h];
      for (const s of segsOf(g.params.segs)) for (const t of texts(sc)) {
        const b = bounds(t.quad);
        for (let i = 0; i <= 200; i++) { const [px, py] = pt(s[0] + ((s[2] - s[0]) * i) / 200, s[1] + ((s[3] - s[1]) * i) / 200); if (px > b.x + 1 && px < b.x + b.w - 1 && py > b.y + 1 && py < b.y + b.h - 1) { out.push(`${t.slot} ${t.part}`); break; } }
      }
    }
    return out;
  };
  test('Now: no hairline of the ticket, the orbit or the frame runs through a text', () => {
    for (const layout of ['ticket', 'orbit', 'edge']) each((i) => { const s = at(i, 'swiss', {}, { dialect: 'now', layout }); expect(crossed(sceneOf(s)), JSON.stringify(s)).toEqual([]); });
  });
  test('Now with further layers: fewer lines run into a text than before, and none of the ticket\'s into its pairs', () => {
    const more = (s: Spec): Spec => ({ ...s, text: [...s.text, { id: 'a', level: 'headline', v: 'A longer line of words', on: true, pos: null }, { id: 'b', level: 'body', v: 'Rules and seeded randomness on a phone', on: true, pos: null }] });
    let was = 0, is = 0;
    for (const layout of ['ticket', 'orbit', 'edge']) for (let i = 0; i < 24; i++) {
      const c = crossed(sceneOf(more(at(i, 'swiss', {}, { dialect: 'now', layout })))), b = crossed(sceneOf(more(at(i, 'swiss', {}, { dialect: 'now', layout }, false))));
      if (c.length) is++; if (b.length) was++;
      if (layout === 'ticket') expect(c.filter((x) => x.startsWith('info')), `${i}`).toEqual([]);
    }
    expect(is, `${was} before`).toBeLessThan(was * 0.6);
  });
  test('the ticket holds with long values, a wide and a narrow margin, few columns, and slots left out', () => {
    each((i) => {
      const s = at(i, 'swiss', { params: { 'layout.margin': [0.5, 1, 1.5][i % 3], 'layout.cols': [4, 6, 12][i % 3] } }, { dialect: 'now', layout: 'ticket' });
      const v = i % 2 ? 'Supercalifragilisticexpialidocious hall, second floor' : 'Lisboa', off = ['caption', 'data', 'subhead', 'headline'][i % 4];
      s.text = s.text.map((l) => (Array.isArray(l.v) ? { ...l, v: l.v.map((p) => ({ ...p, v })) } : l)).map((l) => (l.level === off ? { ...l, on: false } : l));
      expect(crossed(sceneOf(s)), JSON.stringify(s)).toEqual([]);
    });
  });
  test('the check finds the fault: some tickets drawn as before have it', () => {
    let n = 0;
    for (let i = 0; i < 48; i++) n += crossed(sceneOf(at(i, 'swiss', {}, { dialect: 'now', layout: 'ticket' }, false))).length;
    expect(n).toBeGreaterThan(0);
  });
  test('Programme: a level line that would cut a text is taken away over the whole page, all but a nick at each line down', () => {
    let cut = 0;
    each((i) => {
      const sc = sceneOf(at(i, 'swiss', {}, { dialect: 'programme' })), g = sc.items.find((x): x is GraphicItem => x.kind === 'graphic' && x.name === 'rulings');
      if (!g) return;
      const boxes = texts(sc).map((t) => bounds(t.quad)), gone = (x: number, y: number) => (g.avoid ?? []).some((q) => { const b = bounds(q); return x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h; });
      for (const s of segsOf(g.params.segs)) {
        if (s[1] !== s[3]) continue;
        if (!boxes.some((b) => s[1] > b.y && s[1] < b.y + b.h && s[0] < b.x + b.w && s[2] > b.x)) { if (s[2] - s[0] < 80 && !boxes.some((b) => s[1] > b.y - 20 && s[1] < b.y + b.h + 20 && s[0] < b.x + b.w + 20 && s[2] > b.x - 20)) expect(gone((s[0] + s[2]) / 2, s[1]), `the tick at ${s[1]}`).toBe(false); continue; }
        cut++;
        let left = 0;
        for (let x = s[0]; x <= s[2]; x++) if (!gone(x + 0.5, s[1])) left++;
        expect(left, `${i} at ${s[1]}`).toBeLessThan(0.05 * (s[2] - s[0]));
      }
    });
    expect(cut).toBeGreaterThan(0);
  });
});

describe('Grunge: warm paper (items 027, 028)', () => {
  const ground = (g: string) => ({ ground: g }) as Scene;
  test('beige on a white, a near white and a cream ground; the lean of before on a colour and on a dark ground; as it was with no key', () => {
    for (const g of ['#FFFFFF', '#F2EFE8', '#EEF3F6', '#FFF4D6']) { expect(paperOf(ground(g), true), g).toEqual(WARM_PAPER); expect(paperOf(ground(g)), g).not.toEqual(WARM_PAPER); }
    for (const g of ['#F6C700', '#C8FF2E', '#0E0E0E', '#F0452B']) expect(paperOf(ground(g), true), g).toEqual(paperOf(ground(g)));
    expect(WARM_PAPER[0] - WARM_PAPER[2]).toBeGreaterThan(20);
    expect(Math.abs(0.299 * WARM_PAPER[0] + 0.587 * WARM_PAPER[1] + 0.114 * WARM_PAPER[2] - PAPER)).toBeLessThan(8);
  });
});

describe('Tiles: bigger titles (items 038, 039, 049)', () => {
  test('the lead title fills more of its tile, and never in the small class but by hand', () => {
    const fills = (now: boolean) => { const out: number[] = []; for (let i = 0; i < 4 * N; i++) { const s = at(i, 'tiles', {}, {}, now), sc = sceneOf(s), k = sc.tiles!.findIndex((t) => t.lead), t = titles(sc).filter((x) => x.tile === k); if (k < 0 || !t.length) continue; const b = bounds(t.flatMap((x) => x.quad)), r = sc.tiles![k].r; out.push((b.w * b.h) / (r.w * r.h)); } return out.sort((a, b) => a - b); };
    const was = fills(false), is = fills(true), mid = (a: number[]) => a[a.length >> 1], small = (a: number[]) => a.filter((x) => x < 0.2).length / a.length;
    expect(mid(is)).toBeGreaterThan(mid(was) * 1.15);
    expect(small(is)).toBeLessThan(0.1);
    expect(small(was)).toBeGreaterThan(small(is));
    const px = (v: string) => titles(sceneOf(at(5, 'tiles', { params: { 'layout.size': v } })))[0].px;
    expect(px('small')).toBeLessThan(px('normal'));
  });
  test('the share a title fills is read on the stub, 0 to 1', () => {
    const L = defaultSpec().text[0], r = { x: 0, y: 0, w: 900, h: 300 };
    expect(titleFill(L, r, r, 1, { lead: 0.9 })).toBeGreaterThan(titleFill(L, r, { ...r, h: 900 }, 1, { lead: 0.9 }));
    expect(titleFill(undefined, r, r, 1, { lead: 0.9 })).toBe(0);
  });
});

describe('Japanese titles (items 042, 043)', () => {
  const JP = ['スーパーマーケット', '新しい季節が始まる', '小さな展示会のお知らせです、ぜひ来てください。', '展示会のお知らせ', 'RSTR ポスター展', '東京の夜'];
  test('the words that no line cuts: whole phrases, joined back to the same text', () => {
    expect(wholeOf('展示会のお知らせ').map((w) => w.replace('\u2060', ''))).toEqual(['展示会の', 'お知らせ']);
    expect(wholeOf('スーパーマーケット')).toHaveLength(1);
    for (const t of JP) expect(joinWords(wholeOf(t))).toBe(t);
    expect(spineWords('東京都', true)).toEqual(['東京都']); expect(spineWords('東京都', false)).toEqual(['東', '京', '都']);
    expect(shortLines(['新し', 'い季節が'])).toBe(1); expect(shortLines(['夜'])).toBe(0);
  });
  test('fit goes down to the minimum before it cuts a word; without room it cuts as before, and never fails for it', () => {
    const o = { text: 'スーパーマーケット', font: { family: 'Inter', weight: 700 }, maxW: 500, maxH: 900, start: 200, min: 40, lh: 1, maxLines: 4 };
    const cut = fit(stubMeasure, o)!, kept = fit(stubMeasure, { ...o, whole: true })!;
    expect(cutsWord(cut.lines)).toBe(true); expect(cutsWord(kept.lines)).toBe(false); expect(kept.size).toBeLessThan(cut.size); expect(kept.size).toBeGreaterThanOrEqual(40);
    expect(fit(stubMeasure, { ...o, maxW: 200, whole: true })!.lines).toEqual(fit(stubMeasure, { ...o, maxW: 200 })!.lines);
    const v = { text: o.text, font: o.font, maxW: 900, maxH: 300, start: 200, min: 40, maxCols: 4 };
    expect(fitVertical(stubMeasure, v)!.cols.length).toBeGreaterThan(1); expect(fitVertical(stubMeasure, { ...v, whole: true })).toBeNull();
  });
  test('no title of a new design lies on its side in Postmodern and Vaporwave, but where the turn is picked by hand', () => {
    for (const style of ['pomo', 'vapor'] as StyleId[]) {
      each((i) => { const sc = sceneOf(titled(at(i, style), JP[1])); expect(sc.transform, `${style} ${i}`).not.toBe('quarter'); expect(sc.frame).not.toBe('title-side'); });
      let turned = 0;
      for (let i = 0; i < 48; i++) { const sc = sceneOf(titled(at(i, style, {}, {}, false), JP[1])); if (sc.transform === 'quarter' || sc.frame === 'title-side') turned++; }
      expect(turned, style).toBeGreaterThan(0);
    }
    // (Orb is a layout of Vaporwave's first draw, spec 8.4: the scenes of the second have no turn)
    const s = titled(at(1, 'vapor', { format: '3:4', params: { ...DRAW_NOW, 'layout.transform': 'quarter' } }, { layout: 'orb' }, false), JP[1]);
    expect(sceneOf(s).transform).toBe('quarter');
  });
  test('fewer titles are cut in a word than before, in each style', () => {
    const lines = (sc: Scene) => titles(sc).filter((t) => !/^tile/.test(t.part)).flatMap((t) => t.vertical ?? t.runs.map((r) => r.s));
    for (const style of ['swiss', 'pomo', 'vapor', 'tiles'] as StyleId[]) {
      const cuts = (now: boolean) => { let n = 0; for (let i = 0; i < 48; i++) if (cutsWord(lines(sceneOf(titled(at(i, style, {}, style === 'pomo' ? { dialect: 'icecream' } : {}, now), JP[i % 4]))))) n++; return n; };
      const was = cuts(false), is = cuts(true);
      expect(is, `${style}: ${was} before`).toBeLessThan(Math.max(1, was)); expect(is).toBeLessThanOrEqual(2);
    }
  });
  test('Postmodern strips: a typed line break and a title of two or three letters keep the size they had (review E1, E2)', () => {
    const px = (sc: Scene) => Math.max(...titles(sc).map((t) => t.px));
    for (const v of ['東京\n大阪', '東京\n大阪 2026', '写真展', '東京']) each((i) => {
      const [was, is] = [false, true].map((now) => sceneOf(titled(at(i, 'pomo', { format: '3:4' }, { dialect: 'icecream', layout: ['title-top', 'title-middle', 'stairs', 'big-shape'][i % 4] }, now), v)));
      expect(px(is), `${v} ${i}: ${px(was)} before`).toBeGreaterThanOrEqual(px(was) * 0.7);
      if (i % 4 === 2 && !/\n/.test(v)) expect(titles(is).flatMap((t) => t.runs.map((r) => r.s))).toEqual([v]);
    });
  });
  test('Raw `clash` reads in order: the huge word is the start of a Japanese title, the rest follows (review E3)', () => {
    for (const v of ['夜の音楽会', '小さな展示会のお知らせです、ぜひ来てください。', 'RSTR ポスター展', '展示会のお知らせ', '東京 大阪']) each((i) => {
      const t = titles(sceneOf(titled(at(i, 'brutal', {}, { dialect: 'raw', layout: 'clash' }), v)));
      expect(t.flatMap((x) => x.runs.map((r) => r.s)).join('').replace(/\s/g, ''), `${i}`).toBe(v.replace(/\s/g, ''));
      expect(t[0].px).toBe(Math.max(...t.map((x) => x.px)));
    });
  });
  test('Raw with one huge word shows no Vertical control; its other layouts do', () => {
    const has = (layout: string) => { const s = titled(at(2, 'brutal', {}, { dialect: 'raw', layout }), JP[1]); return controlsOf(s, sceneOf(s)).some((c) => c.id === 'layout.vertical'); };
    expect(has('clash')).toBe(false); expect(has('document')).toBe(true);
  });
});

describe('further layers (item 021)', () => {
  const two = (i: number, style: StyleId, v: string, now = true): Spec => { const s = at(i, style, {}, {}, now); return { ...s, text: [...s.text.filter((l) => l.level === 'headline'), { id: 'x', level: 'headline', v, on: true, pos: null }, { id: 'y', level: 'body', v: 'Made on a phone by one person for all of us', on: true, pos: null }] }; };
  const gap = (sc: Scene): number => {
    const t = titles(sc), a = t.filter((x) => x.lid !== 'x'), b = t.filter((x) => x.lid === 'x');
    if (!a.length || !b.length) return Infinity;
    const p = bounds(a.flatMap((x) => x.quad)), q = bounds(b.flatMap((x) => x.quad)), dy = Math.max(p.y - q.y - q.h, q.y - p.y - p.h), dx = Math.max(p.x - q.x - q.w, q.x - p.x - p.w);
    return Math.max(dx, dy) / Math.max(...t.map((x) => x.px));
  };
  test('two headlines stand clear of each other more often than before', () => {
    let was = 0, is = 0;
    for (const style of ['swiss', 'vapor', 'bauhaus'] as StyleId[]) each((i) => { if (gap(sceneOf(two(i, style, 'Signal', false))) < 0.35) was++; if (gap(sceneOf(two(i, style, 'Signal'))) < 0.35) is++; });
    expect(is, `${was} before`).toBeLessThan(was * 0.7);
  });
  test('photocopy: no word alone on the last strip of a subtitle', () => {
    each((i) => { const s = at(i, 'pomo', {}, { dialect: 'photocopy' }); s.text = s.text.map((l) => (l.level === 'subhead' ? { ...l, v: 'Rules and seeded randomness on a phone' } : l)); const t = texts(sceneOf(s)).filter((x) => x.slot === 'subtitle'); expect(t[t.length - 1].runs[0].s.split(' ').length).toBeGreaterThan(1); });
  });
  test('a second headline of five words or more stands on two lines or more in Brutalist', () => {
    each((i) => { const t = titles(sceneOf(two(i, 'brutal', 'Eight plain words make a long poster title'))).filter((x) => x.lid === 'x'); if (t.length) expect(t.reduce((n, x) => n + x.runs.length, 0), `${i}`).toBeGreaterThan(1); });
  });
  test('fit with `pair`: two words at least on the last line, and nothing lost', () => {
    const o = { font: { family: 'Inter', weight: 400 }, maxW: 420, maxH: 900, start: 40, min: 20, lh: 1.2, maxLines: 4, pair: true };
    for (const text of ['A small thing made with care by hand', 'Rules and seeded randomness on a phone', 'One two three']) {
      for (let maxW = 200; maxW < 700; maxW += 20) { const f = fit(stubMeasure, { ...o, text, maxW })!, was = fit(stubMeasure, { ...o, text, maxW, pair: false })!; expect(f.lines.join(' ')).toBe(text); expect(f.size).toBeLessThanOrEqual(was.size); expect(f.width).toBeLessThanOrEqual(maxW); }
    }
    const f = fit(stubMeasure, { ...o, text: 'A small thing made with care by hand', maxW: 420 })!;
    expect(f.lines[f.lines.length - 1].split(' ').length).toBeGreaterThan(1);
  });
});

describe('the title case in Postmodern and Vaporwave (item 013), the letter spacing (item 040)', () => {
  const said = (s: Spec) => titles(sceneOf(s)).flatMap((t) => t.runs.map((r) => r.s)).join(' ');
  test('unset, the design is as it was; picked, each word has the case', () => {
    for (const [style, pick] of [['vapor', {}], ['pomo', { dialect: 'icecream' }], ['pomo', { dialect: 'photocopy' }]] as [StyleId, Partial<Spec['pick']>][]) each((i) => {
      const s = at(i, style, {}, pick), sc = sceneOf(s), c = controlsOf(s, sc).find((x) => x.id === 'type.case');
      expect(c, `${style} ${i}`).toBeTruthy();
      const lower = said({ ...s, params: { ...s.params, 'type.case': 'lower' } }), upper = said({ ...s, params: { ...s.params, 'type.case': 'upper' } }), typed = said({ ...s, params: { ...s.params, 'type.case': 'typed' } });
      expect(lower).toBe(lower.toLowerCase()); expect(upper).toBe(upper.toUpperCase()); expect(typed).toContain('S'); expect(typed).toMatch(/[a-z]/);
      if (pick.dialect !== 'photocopy') expect(said(s)).toBe(upper);
    });
  });
  test('Vaporwave offers -0.04 at the least, and a kept design at -0.06 is drawn at -0.06', () => {
    const s = at(4, 'vapor'), c = controlsOf(s, sceneOf(s)).find((x) => x.id === 'type.track') as { min: number };
    expect(c.min).toBe(-0.04);
    const t = titles(sceneOf({ ...s, params: { ...s.params, 'type.track': -0.06 } }))[0];
    expect(t.tracking! / t.size).toBeCloseTo(-0.06, 5);
  });
});
