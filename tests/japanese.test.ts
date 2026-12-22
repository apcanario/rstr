/**
 * Row R32: Japanese text (spec 8.11, 9.4). Tested here with the stub measure (a Japanese character a full em): the line
 * rule of 8.11 on the units and on `wrap`; mixed and all-Japanese titles drawn in full over 200 seeds in every format and
 * every style, every line and column within the rule; a vertical title passing 9.2 in Swiss and in Brutalist over 200
 * seeds; and no Japanese face set or asked for by a design with no Japanese. The same runs with the real fonts, and the
 * network read of what a design with no Japanese requests, are in `npm run smoke` (part `japanese`).
 */
import { describe, expect, test } from 'vitest';
import { allJp, badBreak, bare as bareOf, GLUE, hasJp, joinWords, jpChars, NO_END, NO_START, phrasesOf, wordsOf } from '../src/engine/japanese';
import { fit, hardBreaks, inkW, SOFTER_DOWN, wrap } from '../src/engine/text';
import { stubMeasure } from '../src/engine/measure';
import { choosePairing, solve } from '../src/engine/layout';
import { jpFacesOf, PAIRINGS, VOICE_IDS, VOICES, voiceFace, withJp } from '../src/data/pairings';
import { JP_TITLES, jpSpec, onSide, runJapanese, tileRows } from '../src/engine/proof';
import { subtitleWords, unitsOf } from '../src/engine/parts/type/pomo-copy';
import type { TextItem } from '../src/engine/scene';
import { FORMAT_LIST } from '../src/engine/formats';
import { defaultSpec, STYLE_IDS, type StyleId } from '../src/engine/spec';
import { columnsOf, fitVertical, stretchVertical } from '../src/engine/vertical';
import { fontCss } from '../src/engine/scene';
import { verticalOf } from '../src/engine/parts/shared/vertical';
import { advancedOf } from '../src/engine/advanced';
import { FULL, seeds } from './tier';

const N = seeds(200, 20);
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
  test('a typed space does not free a NO_START or NO_END character (review R32 M3)', () => {
    for (const s of ['東京 、大阪', '東京 」です', '東京「 大阪」', '東京 「 大阪」', 'Tokyo 「東京」 、です']) {
      expect(joinWords(wordsOf(s)), s).toBe(s);
      for (const w of wordsOf(s)) {
        const b = [...w.replace(GLUE, '')];
        expect(NO_START.has(b[0]) && hasJp(b[0]), `${s}: unit ${w} starts badly`).toBe(false);
        expect(NO_END.has(b[b.length - 1]) && hasJp(b[b.length - 1]), `${s}: unit ${w} ends badly`).toBe(false);
      }
    }
  });
  test('wrap prefers a break at a space, a change of script or a phrase end within the last three characters (review R32 M1)', () => {
    // at these widths the first legal break cut 東京 and ポスター; Latin text breaks exactly as before
    expect(wrap(stubMeasure, 'Tokyo 東京 2026', F, 40, 0, 200)).toEqual(['Tokyo', '東京 2026']);
    expect(wrap(stubMeasure, '新しい季節が始まる', F, 40, 0, 250)).toEqual(['新しい季節が', '始まる']);
    // Latin: the plain greedy wrap at spaces, at every width
    const greedy = (t: string, w: number) => {
      const out: string[] = []; let line = '';
      for (const x of t.split(' ')) { const c = line ? line + ' ' + x : x; if (!line || inkW(stubMeasure(c, F, 40)) <= w) line = c; else { out.push(line); line = x; } }
      return [...out, line];
    };
    for (let w = 60; w <= 900; w += 23) expect(wrap(stubMeasure, 'Eight plain words make a long poster title', F, 40, 0, w)).toEqual(greedy('Eight plain words make a long poster title', w));
  });
  test('wrap breaks no line against the rule, at every width', () => {
    const texts = ['雨の日の午後、静かな部屋で。', 'スーパーマーケット「ちょっと」ー', 'ちょっと、まって。ゃゅょっ', 'Kyoto（京都）の朝ごはん、おいしい。', '東京 、大阪 」です 「 名古屋'];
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

// Stub measure, N = 200: the fallbacks each run takes, measured 17 Dec 2026 after the R32 review fixes; a run not listed
// takes none (review R32 S3: a ceiling per run, so none can grow unseen)
const STUB_FALLBACKS: Record<string, number> = { 'brutal 1:1': 2, 'brutal 3:4': 1, 'brutal 9:16': 1, 'brutal A': 1, 'pomo 1:1': 2, 'brutal 1:1 vertical': 1 };
// Stub measure, N = 200: designs of each vertical run set vertically or with the setting inert (Raw clash, a pinned
// quarter turn), measured 17 Dec 2026, less 2 (review R32 S4)
const STUB_VERTICAL: Record<string, number> = { 'swiss 1:1': 186, 'swiss 3:4': 191, 'swiss 9:16': 188, 'swiss A': 191, 'brutal 1:1': 194, 'brutal 3:4': 198, 'brutal 9:16': 198, 'brutal A': 198 };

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
      expect(r.fallbacks, `${r.fallbacks} fallbacks`).toBeLessThanOrEqual(STUB_FALLBACKS[`${style} ${format}`] ?? 0);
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
      if (FULL) expect(r.vertical + r.inert, `${r.vertical} of ${N} vertical, ${r.inert} inert`).toBeGreaterThanOrEqual(STUB_VERTICAL[`${style} ${format}`]);
      expect(r.fallbacks, `${r.fallbacks} fallbacks`).toBeLessThanOrEqual(STUB_FALLBACKS[`${style} ${format} vertical`] ?? 0);
    }, 600_000);
  }
  test('the layout stream sets about half of all-Japanese titles vertically, never a mixed one; Advanced wins', () => {
    let v = 0;
    for (let i = 0; i < seeds(400, 40); i++) if (verticalOf(jpSpec('swiss', '3:4', i * 2, { kind: 'all' }))) v++;
    if (FULL) expect(v).toBeGreaterThan(150);
    if (FULL) expect(v).toBeLessThan(250);
    for (let i = 0; i < seeds(50, 40); i++) expect(verticalOf(jpSpec('swiss', '3:4', i, { kind: 'mixed' }))).toBe(false);
    expect(verticalOf(jpSpec('swiss', '3:4', 0, { kind: 'all', vertical: false }))).toBe(false);
  });
  test('the Layout tab offers the setting only for an all-Japanese title, in Swiss and Brutalist', () => {
    const has = (s: ReturnType<typeof jpSpec>) => advancedOf(s, solve(s, stubMeasure).scene).tabs.layout.some((c) => c.id === 'layout.vertical');
    expect(has(jpSpec('swiss', '3:4', 0, { kind: 'all' }))).toBe(true);
    expect(has(jpSpec('brutal', '3:4', 0, { kind: 'all' }))).toBe(true);
    expect(has(jpSpec('swiss', '3:4', 1, { kind: 'mixed' }))).toBe(false);
    expect(has(jpSpec('pomo', '3:4', 0, { kind: 'all' }))).toBe(false);
  });
  test('a pinned Vertical set across shows Across as drawn (review R32 S4)', () => {
    let seen = 0;
    for (const style of ['swiss', 'brutal'] as const) for (let i = 0; i < seeds(200, 40) && seen < 4; i++) {
      const s = jpSpec(style, '1:1', i, { kind: 'all', vertical: true }), sc = solve(s, stubMeasure).scene;
      if (sc.items.some((t) => t.kind === 'text' && t.slot === 'title' && t.vertical)) continue;
      const c = advancedOf(s, sc).tabs.layout.find((x) => x.id === 'layout.vertical');
      if (sc.inert?.includes('layout.vertical')) { expect(c, 'an inert setting is not offered').toBeUndefined(); continue; }
      expect(c && 'drawn' in c ? c.drawn : undefined, `${style} ${i}`).toBe(false);
      seen++;
    }
    expect(seen).toBeGreaterThan(0);
  });
  test('a vertical title is never under a quarter turn; a quarter turn pinned in Advanced sets it across (review R32 S1)', () => {
    let turned = 0;
    for (const style of ['swiss', 'brutal'] as const) for (const format of ['3:4', '9:16'] as const) for (let i = 0; i < seeds(200, 40); i++) {
      const sc = solve(jpSpec(style, format, i, { kind: 'all', vertical: true }), stubMeasure).scene;
      const v = sc.items.some((t) => t.kind === 'text' && t.slot === 'title' && t.vertical);
      expect(v && sc.transform === 'quarter', `${style} ${format} ${i}`).toBe(false);
      // the same seeds with the title across keep the layout stream's turn
      if (sc.transform !== 'quarter' && solve(jpSpec(style, format, i, { kind: 'all', vertical: false }), stubMeasure).scene.transform === 'quarter') turned++;
    }
    expect(turned, 'quarter turns given up for a vertical title').toBeGreaterThan(0);
    for (const style of ['swiss', 'brutal'] as const) for (let i = 0; i < 20; i++) {
      const s = jpSpec(style, '3:4', i, { kind: 'all', vertical: true });
      s.params = { ...s.params, 'layout.transform': 'quarter' };
      const sc = solve(s, stubMeasure).scene;
      if (sc.transform !== 'quarter') continue;
      expect(sc.items.some((t) => t.kind === 'text' && t.slot === 'title' && t.vertical), `${style} ${i}`).toBe(false);
      expect(sc.inert ?? []).toContain('layout.vertical');
    }
  });
  test('a Brutalist block keeps its columns further apart than its characters down a column (review R32 M2)', () => {
    const v = fitVertical(stubMeasure, { text: '雨の日の午後', font: F, maxW: 300, maxH: 300, start: 200, min: 20, maxCols: 4 })!;
    expect(v.cols.length).toBeGreaterThan(1);
    const f = stretchVertical(v, 300, 900, 1, 1.9);
    const across = ((v.colPitch ?? 1.4) * v.size - v.cw!) * f.sx, down = ((v.pitch ?? 1) * v.size - v.ch!) * f.sy;
    expect(across).toBeGreaterThanOrEqual(1.5 * down - 1e-6);
    // four characters or fewer: one column where one fits
    expect(fitVertical(stubMeasure, { text: '東京の夜', font: F, maxW: 400, maxH: 400, start: 300, min: 20, maxCols: 4, short: true })!.cols).toEqual(['東京の夜']);
  });
  test('fitVertical keeps its block inside the box', () => {
    for (let h = 120; h < seeds(900, 40); h += 37) {
      const v = fitVertical(stubMeasure, { text: '雨の日の午後、静かな部屋で。', font: F, maxW: 500, maxH: h, start: 200, min: 20, maxCols: 6 });
      if (!v) continue;
      expect(v.width).toBeLessThanOrEqual(500);
      expect(v.height).toBeLessThanOrEqual(h);
    }
  });
});

describe('review bundle 14', () => {
  test('S1: an all-Japanese title is never on its side in Swiss or Brutalist unless Across or the turn is pinned', () => {
    const side = (sc: ReturnType<typeof solve>['scene']) => sc.items.some((t) => t.kind === 'text' && t.slot === 'title' && !t.vertical && onSide(t));
    let pinnedSide = 0;
    for (const style of ['swiss', 'brutal'] as const) for (const format of ['1:1', '9:16'] as const) for (let i = 0; i < seeds(100, 40); i++) {
      const s = jpSpec(style, format, i, { kind: 'all' });
      expect(side(solve(s, stubMeasure).scene), `${style} ${format} ${i}`).toBe(false);
      // pinned Across, the layout's own turn stays
      if (side(solve(jpSpec(style, format, i, { kind: 'all', vertical: false }), stubMeasure).scene)) pinnedSide++;
    }
    expect(pinnedSide, 'Across pinned keeps the turn somewhere').toBeGreaterThan(0);
    // Swiss's title strip up the edge sets an all-Japanese title in upright columns, unpinned
    for (let i = 0; i < 20; i++) {
      const s = jpSpec('swiss', '3:4', i * 2, { kind: 'all' });
      s.pick = { ...s.pick, layout: 'vertical', dialect: 'zurich' };
      const sc = solve(s, stubMeasure).scene;
      if (sc.layout !== 'vertical') continue;
      expect(side(sc), `swiss vertical ${i}`).toBe(false);
    }
  });
  test('S3: Photocopy title units and subtitle strips are phrases, not characters', () => {
    expect(unitsOf('新しい季節が始まる')).toEqual(['新しい', '季節が', '始まる']);
    expect(unitsOf('KYOTO（京都）の朝').some((u) => u.includes('京') !== u.includes('都'))).toBe(false);
    expect(subtitleWords('小さな展示会のお知らせ').map(bareOf)).toEqual(['小さな', '展示会の', 'お知らせ']);
    // Latin is as before; a long phrase is cut where a line may break; the text joins back unchanged
    expect(phrasesOf(wordsOf('Signal and noise'))).toEqual(['Signal', 'and', 'noise']);
    for (const t of [...JP_TITLES.all, ...JP_TITLES.mixed]) {
      expect(joinWords(phrasesOf(wordsOf(t)))).toBe(joinWords(wordsOf(t)));
      for (const u of phrasesOf(wordsOf(t))) expect(badBreak(bareOf(u)), u).toBe('');
    }
    expect(phrasesOf(wordsOf('スーパーマーケット')).length).toBeGreaterThan(1);
  });
  test('M1: a fit that breaks inside a Japanese word takes a slightly smaller size that breaks softly', () => {
    expect(hardBreaks(['RSTR ポ', 'スター展'])).toBe(1);
    expect(hardBreaks(['RSTR', 'ポスター展'])).toBe(0);
    let seen = 0;
    for (let w = 160; w <= 400; w += 8) {
      const f = fit(stubMeasure, { text: 'RSTR ポスター展', font: F, maxW: w, maxH: 1000, start: 60, min: 10, lh: 1, maxLines: 3 });
      if (!f) continue;
      const plain = wrap(stubMeasure, 'RSTR ポスター展', F, f.size, 0, w);
      if (hardBreaks(f.lines) === 0 && hardBreaks(wrap(stubMeasure, 'RSTR ポスター展', F, Math.min(60, f.size / SOFTER_DOWN), 0, w)) > 0) seen++;
      expect(f.lines).toEqual(plain);
    }
    expect(seen, 'a softer setting was taken at some width').toBeGreaterThan(0);
  });
});

describe("Postmodern's tile title (review R32 S7, M10)", () => {
  test('a Japanese title is set at the letter gap, a Latin one at the word gap; its rows are read by the line rule', () => {
    let seen = 0;
    for (let i = 0; i < seeds(400, 40) && seen < 3; i++) {
      const s = jpSpec('pomo', '3:4', i * 2, { kind: 'all' });
      s.text.find((l) => l.level === 'headline')!.v = '東京の夜';
      const sc = solve(s, stubMeasure).scene;
      const tiles = sc.items.filter((t) => t.kind === 'text' && /^tile\d+$/.test(t.part)) as TextItem[];
      if (tiles.length !== 4) continue;
      seen++;
      expect(tileRows(sc.items).join('')).toBe('東京の夜');
      // centres along each row evenly spaced (the stub sets every character a full em, so every tile is as wide)
      const rows = tileRows(sc.items);
      if (rows[0].length >= 3) {
        const c = tiles.slice(0, rows[0].length).map((t) => t.xf!), d = c.slice(1).map((q, k) => Math.hypot(q.x - c[k].x, q.y - c[k].y));
        expect(Math.max(...d) - Math.min(...d), d.join(' ')).toBeLessThan(tiles[0].size * 0.05);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});
