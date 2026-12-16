/**
 * Row R32: Japanese text (spec 8.11, 9.4). Tested here with the stub measure (a Japanese character a full em): the line
 * rule of 8.11 on the units and on `wrap`; mixed and all-Japanese titles drawn in full over 200 seeds in every format and
 * every style, every line and column within the rule; a vertical title passing 9.2 in Swiss and in Brutalist over 200
 * seeds; and no Japanese face set or asked for by a design with no Japanese. The same runs with the real fonts, and the
 * network read of what a design with no Japanese requests, are in `npm run smoke` (part `japanese`).
 */
import { describe, expect, test } from 'vitest';
import { allJp, badBreak, GLUE, hasJp, joinWords, jpChars, NO_END, NO_START, wordsOf } from '../src/engine/japanese';
import { wrap } from '../src/engine/text';
import { stubMeasure } from '../src/engine/measure';
import { choosePairing, solve } from '../src/engine/layout';
import { jpFacesOf, PAIRINGS, VOICE_IDS, VOICES, voiceFace, withJp } from '../src/data/pairings';
import { jpSpec, runJapanese } from '../src/engine/proof';
import { FORMAT_LIST } from '../src/engine/formats';
import { defaultSpec, STYLE_IDS, type StyleId } from '../src/engine/spec';
import { columnsOf, fitVertical } from '../src/engine/vertical';
import { fontCss } from '../src/engine/scene';
import { verticalOf } from '../src/engine/parts/shared/vertical';
import { advancedOf } from '../src/engine/advanced';

const N = 200;
const F = { family: 'Inter Tight', weight: 800 };

describe('the line rule of 8.11', () => {
  test('Latin text is cut and joined exactly as before', () => {
    for (const s of ['Signal and noise', '  two  spaces ', 'Eight plain words make a long poster title', 'a\tb']) {
      expect(wordsOf(s)).toEqual(s.split(/\s+/).filter(Boolean));
      expect(joinWords(wordsOf(s))).toBe(s.split(/\s+/).filter(Boolean).join(' '));
    }
  });
  test('Japanese breaks between characters, never before a NO_START or after a NO_END one, and joins back unchanged', () => {
    for (const s of ['東京の夜', '雨の日の午後、静かな部屋で。', 'ラーメン「一番」', 'スーパーマーケット', 'ちょっと待って', 'Kyoto（京都）の朝', 'Signal と noise の間で、静かに待つ']) {
      const ws = wordsOf(s);
      expect(joinWords(ws)).toBe(s);
      for (const w of ws) {
        const b = [...w.replace(GLUE, '')];
        expect(NO_START.has(b[0]) && hasJp(b[0]), `${s}: unit ${w} starts badly`).toBe(false);
        expect(NO_END.has(b[b.length - 1]) && hasJp(b[b.length - 1]), `${s}: unit ${w} ends badly`).toBe(false);
      }
    }
    expect(wordsOf('東京の夜').length).toBe(4);
    expect(wordsOf('ラーメン').map((w) => w.replace(GLUE, ''))).toEqual(['ラー', 'メ', 'ン']);
    expect(wordsOf('「一番」').map((w) => w.replace(GLUE, ''))).toEqual(['「一', '番」']);
  });
  test('wrap breaks no line against the rule, at every width', () => {
    const texts = ['雨の日の午後、静かな部屋で。', 'スーパーマーケット「ちょっと」ー', 'ちょっと、まって。ゃゅょっ', 'Kyoto（京都）の朝ごはん、おいしい。'];
    for (const s of texts) for (let w = 40; w <= 600; w += 7) {
      const lines = wrap(stubMeasure, s, F, 40, 0, w);
      expect(lines.join(''), s).toBe(s.replace(/\s+/g, '').length === s.length ? s : lines.join(''));
      for (const l of lines) expect(badBreak(l), `${s} at ${w}: ${l}`).toBe('');
    }
  });
  test('columns break by the same rule', () => {
    for (let per = 2; per < 10; per++) {
      // a column too short for a unit (番」ー is one) takes no columns: the size steps down
      const cols = columnsOf('雨の日の午後、静かな部屋で。「一番」ー', per);
      expect(cols === null).toBe(per < 3);
      for (const c of cols ?? []) expect(badBreak(c.join('')), c.join('')).toBe('');
    }
  });
  test('what counts as Japanese', () => {
    expect(allJp('東京の夜')).toBe(true);
    expect(allJp('東京 の夜')).toBe(true);
    expect(allJp('Tokyo 東京')).toBe(false);
    expect(allJp('')).toBe(false);
    expect(jpChars('Tokyo 東京東')).toBe('京東');
  });
});

describe('the four voices (spec 8.11)', () => {
  test('every pairing names one of the four voices; Swiss takes the gothic, Brutalist the heavy one', () => {
    for (const s of STYLE_IDS) for (const p of PAIRINGS[s]) expect(VOICE_IDS, p.id).toContain(p.jp);
    for (const p of PAIRINGS.swiss) expect(p.jp, p.id).toBe('gothic');
    for (const p of PAIRINGS.brutal) expect(p.jp, p.id).toBe('heavy');
    expect(Object.values(VOICES).map((v) => v.family)).toEqual(['Noto Sans JP', 'Dela Gothic One', 'Shippori Mincho', 'M PLUS Rounded 1c']);
  });
  test('a face takes the voice at its nearest weight', () => {
    expect(voiceFace('gothic', 800).weight).toBe(900);
    expect(voiceFace('gothic', 500).weight).toBe(400);
    expect(voiceFace('gothic', 600).weight).toBe(700);
    expect(voiceFace('heavy', 100).weight).toBe(400);
  });
  test('a design with no Japanese sets no Japanese face and asks for none (spec 8.11: fetched only when needed)', () => {
    for (const style of STYLE_IDS) for (let i = 0; i < 40; i++) {
      const s = { ...defaultSpec({ layout: i, colour: i + 1, graphic: i + 2, type: i + 3 }), style };
      const p = choosePairing(s);
      expect(p.jpChars, style).toBeUndefined();
      expect(jpFacesOf(p)).toEqual([]);
      const sc = solve(s, stubMeasure).scene;
      for (const it of sc.items) if (it.kind === 'text') expect(it.font.jp, `${style} ${it.slot}`).toBeUndefined();
      expect(sc.faces.filter((k) => k.startsWith('jp:'))).toEqual([]);
    }
  });
  test('a design with Japanese carries the voice on every face and the characters to cover', () => {
    const s = jpSpec('swiss', '3:4', 0);
    const p = choosePairing(s);
    expect(p.jpChars).toBe(jpChars(s.text.map((l) => (typeof l.v === 'string' ? l.v : l.v.map((q) => q.k + q.v).join(''))).join('')));
    expect(p.display.jp?.family).toBe('Noto Sans JP');
    expect(fontCss(p.display, 100)).toContain('"rstr-jp Noto Sans JP');
    const sc = solve(s, stubMeasure).scene;
    expect(sc.faces.some((k) => k.startsWith('jp:Noto Sans JP|'))).toBe(true);
    expect(withJp(p, '')).toBe(p);
  });
});

describe('Japanese titles fit their boxes (spec 9.4)', () => {
  const styles: StyleId[] = ['swiss', 'brutal', 'pomo', 'vapor', 'tiles'];
  for (const style of styles) for (const format of FORMAT_LIST) {
    test(`${style} ${format}: mixed and all-Japanese titles drawn in full over ${N} seeds, every line within the rule`, () => {
      const r = runJapanese(stubMeasure, { style, format, n: N });
      expect(r.count).toBe(N);
      expect(r.failures.map((f) => JSON.stringify(f.failures.slice(0, 2))).slice(0, 3)).toEqual([]);
      expect(r.unfit.map((u) => u.why + ' ' + JSON.stringify(u.spec.text[0].v)).slice(0, 3)).toEqual([]);
      expect(r.breaks.map((b) => b.why + ' ' + b.line).slice(0, 3)).toEqual([]);
      expect(r.faces.map((b) => b.why).slice(0, 3)).toEqual([]);
    }, 600_000);
  }
});

describe('vertical titles (spec 8.11, layout.vertical)', () => {
  for (const style of ['swiss', 'brutal'] as const) for (const format of FORMAT_LIST) {
    test(`${style} ${format}: a vertical title passes 9.2 over ${N} seeds, set vertically, columns within the rule`, () => {
      const r = runJapanese(stubMeasure, { style, format, n: N, vertical: true });
      expect(r.failures.map((f) => JSON.stringify(f.failures.slice(0, 2))).slice(0, 3)).toEqual([]);
      expect(r.unfit.map((u) => u.why + ' ' + JSON.stringify(u.spec.text[0].v)).slice(0, 3)).toEqual([]);
      expect(r.breaks.map((b) => b.why + ' ' + b.line).slice(0, 3)).toEqual([]);
      // set vertically but where the layout has no room for the columns in its first ten candidates (then across,
      // shared/vertical.ts ACROSS_FROM) and Raw's clash, which sets its longest word alone across (spec 8.3)
      expect(r.vertical, `${r.vertical} of ${N} vertical`).toBeGreaterThanOrEqual(N * 0.85);
      expect(r.fallbacks, `${r.fallbacks} fallbacks`).toBeLessThanOrEqual(N * 0.01);
    }, 600_000);
  }
  test('the layout stream sets about half of all-Japanese titles vertically, never a mixed one; Advanced wins', () => {
    let v = 0;
    for (let i = 0; i < 400; i++) if (verticalOf(jpSpec('swiss', '3:4', i * 2, { kind: 'all' }))) v++;
    expect(v).toBeGreaterThan(150);
    expect(v).toBeLessThan(250);
    for (let i = 0; i < 50; i++) expect(verticalOf(jpSpec('swiss', '3:4', i, { kind: 'mixed' }))).toBe(false);
    expect(verticalOf(jpSpec('swiss', '3:4', 0, { kind: 'all', vertical: false }))).toBe(false);
  });
  test('the Layout tab offers the setting only for an all-Japanese title, in Swiss and Brutalist', () => {
    const has = (s: ReturnType<typeof jpSpec>) => advancedOf(s, solve(s, stubMeasure).scene).tabs.layout.some((c) => c.id === 'layout.vertical');
    expect(has(jpSpec('swiss', '3:4', 0, { kind: 'all' }))).toBe(true);
    expect(has(jpSpec('brutal', '3:4', 0, { kind: 'all' }))).toBe(true);
    expect(has(jpSpec('swiss', '3:4', 1, { kind: 'mixed' }))).toBe(false);
    expect(has(jpSpec('pomo', '3:4', 0, { kind: 'all' }))).toBe(false);
  });
  test('fitVertical keeps its block inside the box', () => {
    for (let h = 120; h < 900; h += 37) {
      const v = fitVertical(stubMeasure, { text: '雨の日の午後、静かな部屋で。', font: F, maxW: 500, maxH: h, start: 200, min: 20, maxCols: 6 });
      if (!v) continue;
      expect(v.width).toBeLessThanOrEqual(500);
      expect(v.height).toBeLessThanOrEqual(h);
    }
  });
});
