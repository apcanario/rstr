/** A person's own fonts (spec 6.1): the reader of the files, the families as pairings, and what Shuffle does with them. */
import { readFileSync } from 'node:fs';
import { brotliCompressSync, constants } from 'node:zlib';
import { afterEach, describe, expect, test } from 'vitest';
import { drawOwn, OWN_SHARE, reroll, shuffle, withStyle, NO_LOCKS } from '../src/app/state';
import { AXES, cleanName, fontFiles, nearest, ownFamilies, ownFamily, ownId, ownName, ownWeights, setOwnFaces, type OwnFile } from '../src/data/own';
import { ALT_FAMILY, faceKey, facesOf, ownPairing, PAIRINGS, pairingOf, pairingsOf, weightsOffered } from '../src/data/pairings';
import { apply, stepChoice } from '../src/engine/controls';
import { advancedOf } from '../src/engine/advanced';
import { check } from '../src/engine/invariants';
import { choosePairing, layout } from '../src/engine/layout';
import { stubMeasure } from '../src/engine/measure';
import { fontCss, type Scene, type TextItem } from '../src/engine/scene';
import { defaultSpec, migrate, STYLE_ORDER, type Spec } from '../src/engine/spec';
import { missingOf, missingWords } from '../src/own/missing';
import { unbrotli } from '../src/own/brotli';
import { covers, FontRefused, MAX_BYTES, readFont } from '../src/own/fontfile';
import { FULL, seeds } from './tier';

const DIR = 'tests/fixtures/own/', bytes = (n: string) => new Uint8Array(readFileSync(DIR + n));
const WORDS = new Uint8Array(readFileSync('public/fonts/brotli-words.bin')), words = async () => WORDS;
const read = (b: Uint8Array, name = 'file.ttf') => readFont(b, name, words);
const why = (b: Uint8Array) => read(b).then(() => 'taken', (e) => (e instanceof FontRefused ? e.why : `threw ${e}`));
const FILES = ['proof-regular.ttf', 'proof-bold.otf', 'proof-italic.woff', 'proof-extrabold.woff2'];

/** A font of tables alone: what the reader looks at, with no drawing. */
function font(o: { names?: [number, string][]; weight?: number | null; width?: number; select?: number; mac?: number; map?: Uint8Array }): Uint8Array {
  const be = (...v: number[]) => { const b = new Uint8Array(v.length * 2), d = new DataView(b.buffer); v.forEach((x, i) => d.setUint16(2 * i, x)); return b; };
  const cat = (l: Uint8Array[]) => { const b = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of l) { b.set(x, p); p += x.length; } return b; };
  const strings = (o.names ?? []).map(([, s]) => be(...Array.from(s, (c) => c.charCodeAt(0))));
  let at = 0;
  const name = cat([be(0, strings.length, 6 + 12 * strings.length), ...(o.names ?? []).map(([id], i) => { const r = be(3, 1, 0x409, id, strings[i].length, at); at += strings[i].length; return r; }), ...strings]);
  const head = new Uint8Array(54), os2 = new Uint8Array(96), D = new DataView(os2.buffer);
  new DataView(head.buffer).setUint16(44, o.mac ?? 0);
  D.setUint16(4, o.weight ?? 0); D.setUint16(6, o.width ?? 5); D.setUint16(62, o.select ?? 0);
  // A to Z, by their distance from the glyph numbers
  const cmap = o.map ?? cat([be(0, 1, 3, 1, 0, 12), be(4, 32, 0, 4, 4, 1, 0, 90, 0xffff, 0, 65, 0xffff, 0x10000 - 64, 1, 0, 0)]);
  const tables: [string, Uint8Array][] = [...(o.weight === null ? [] : [['OS/2', os2] as [string, Uint8Array]]), ['cmap', cmap], ['head', head], ['name', name]];
  const dir = new Uint8Array(12 + 16 * tables.length), d = new DataView(dir.buffer);
  d.setUint32(0, 0x00010000); d.setUint16(4, tables.length);
  let p = dir.length;
  tables.forEach(([tag, t], i) => { for (let k = 0; k < 4; k++) dir[12 + 16 * i + k] = tag.charCodeAt(k); d.setUint32(12 + 16 * i + 8, p); d.setUint32(12 + 16 * i + 12, t.length); p += t.length; });
  return cat([dir, ...tables.map(([, t]) => t)]);
}
const face = (family: string, weight: number, more: Partial<OwnFile> = {}) => ({ family, weight, italic: false, variable: false, cover: [32, 126], sum: 's' + weight, ...more });
afterEach(() => setOwnFaces([]));

describe('the files', () => {
  test('family, weight, italic mark and letters of OTF, TTF, WOFF and WOFF2', async () => {
    const got = await Promise.all(FILES.map(async (n) => read(bytes(n), n)));
    expect(got.map((i) => [i.family, i.weight, i.italic, i.variable])).toEqual([['Proof Sans', 400, false, false], ['Proof Sans', 700, false, false], ['Proof Sans', 400, true, false], ['Proof Sans', 800, false, false]]);
    for (const i of got) { for (const c of 'Slow Water.') expect(covers(i.cover, c), c).toBe(true); for (const c of '05éç€') expect(covers(i.cover, c), c).toBe(false); }
    expect(await read(bytes('proof-variable.ttf'))).toMatchObject({ family: 'Proof Flex', weight: 800, variable: true, axis: [200, 800] });
    expect(await read(bytes('proof-variable.woff2'))).toEqual(await read(bytes('proof-variable.ttf')));
    expect(got.map((i) => i.axis)).toEqual([undefined, undefined, undefined, undefined]);
  });
  test('the ends of a weight axis: in the weights that CSS knows, around the default; a font with no such axis has its one weight', async () => {
    const at = (v: number[], tag = 'wght') => {
      const b = bytes('proof-variable.ttf'), d = new DataView(b.buffer);
      for (let i = 0; i < d.getUint16(4); i++) if (new TextDecoder().decode(b.subarray(12 + 16 * i, 16 + 16 * i)) === 'fvar') {
        const f = d.getUint32(12 + 16 * i + 8), a = f + d.getUint16(f + 4) + d.getUint16(f + 10); // the second axis
        b.set(new TextEncoder().encode(tag), a);
        v.forEach((x, k) => d.setInt32(a + 4 + 4 * k, x * 65536));
      }
      return read(b).then((i) => [i.weight, i.axis]);
    };
    expect(await at([100, 400, 900])).toEqual([400, [100, 900]]);
    expect(await at([0, 80.4, 2000])).toEqual([80, [1, 1000]]);
    expect(await at([500, 400, 300])).toEqual([400, [400, 400]]);
    expect(await at([200, 800, 800], 'XXXX')).toEqual([400, [400, 400]]);
  });
  test('names 16 and 17 come before 1 and 2; the style name helps where the weight is not set', async () => {
    const i = async (o: Parameters<typeof font>[0]) => { const r = await read(font(o), 'My-Draft.ttf'); return [r.family, r.weight, r.italic]; };
    expect(await i({ names: [[1, 'Foo Black'], [2, 'Regular'], [16, 'Foo'], [17, 'Black Italic']], weight: 900, select: 1 })).toEqual(['Foo', 900, true]);
    expect(await i({ names: [[1, 'Foo'], [2, 'Bold']], weight: 700 })).toEqual(['Foo', 700, false]);
    for (const [style, w] of [['Thin', 100], ['ExtraLight', 200], ['Light', 300], ['Regular', 400], ['Medium', 500], ['Semi Bold', 600], ['DemiBold', 600], ['Bold', 700], ['Extra Bold', 800], ['Black', 900]] as const) expect(await i({ names: [[1, 'Foo'], [2, 'Regular'], [17, style]], weight: 400 }), style).toEqual(['Foo', w, false]);
    expect(await i({ names: [[1, 'Foo'], [2, 'Light']], weight: 350 })).toEqual(['Foo', 350, false]);
    expect(await i({ names: [[1, 'Foo'], [2, 'Regular']], weight: 7 })).toEqual(['Foo', 700, false]);
    expect(await i({ names: [[1, 'Foo'], [2, 'Bold Italic']], weight: null, mac: 3 })).toEqual(['Foo', 700, true]);
    expect(await i({ names: [], weight: 5000 })).toEqual(['My-Draft', 400, false]);
    // two widths of one family do not share a place
    expect(await i({ names: [[1, 'Foo'], [2, 'Regular']], weight: 400, width: 3 })).toEqual(['Foo Condensed', 400, false]);
    expect(await i({ names: [[1, 'Foo Narrow'], [2, 'Regular']], weight: 400, width: 3 })).toEqual(['Foo Narrow', 400, false]);
  });
  test('a name is fit for a list, a design and a font list', () => {
    expect(cleanName('  A "quoted"\\ |name|\u202e / of\u0000 \u200bfont  ')).toBe('A quoted name - of font');
    expect(cleanName('x'.repeat(90))).toHaveLength(48);
    expect(cleanName('Cafe\u0301')).toBe('Café');
    expect(cleanName('\u200b"')).toBe('');
    // what a design holds reads as the name of the file: clean once is clean
    for (const s of ['Cafe\u200b\u0301 Sans', 'a\u061cb', '\u3164', 'x\u{e0041}y', 'A' + '\u0301'.repeat(80), 'q/\u0338r', ' \u00a0b ', '\ud800z', 'x'.repeat(47) + ' yz']) expect(cleanName(cleanName(s)), JSON.stringify(s)).toBe(cleanName(s));
    expect([cleanName('Cafe\u200b\u0301 Sans'), cleanName('\u3164')]).toEqual(['Café Sans', '']);
  });
  test('what is no font, is damaged or is too large', async () => {
    for (const b of ['', 'x', '<!doctype html><p>a page of a server</p>', '%PDF-1.7 and more of it', 'ttcf\0\u0001\0\0\0\0\0\u0002\0\0\0\0', 'wOF2ttcf\0\0\0\0\0\0\0\0\0']) expect(await why(new TextEncoder().encode(b)), b).toBe('notfont');
    expect(await why(new Uint8Array(MAX_BYTES + 1))).toBe('large');
    for (const n of FILES) for (const part of [0.02, 0.2, 0.5, 0.8]) expect(await why(bytes(n).slice(0, bytes(n).length * part)), `${part} of ${n}`).toBe('damaged');
    expect(await why(font({ names: [[1, 'Foo']], map: new Uint8Array(4) }))).toBe('damaged');
    // a small file that says that it unpacks to far more
    const bomb = bytes('proof-italic.woff'), d = new DataView(bomb.buffer);
    for (let i = 0; i < d.getUint16(12); i++) d.setUint32(44 + 20 * i + 12, 0x7fffffff);
    expect(await why(bomb)).toBe('damaged');
  });
  test('a file made to hold the page up is refused at once', async () => {
    const t0 = performance.now(), u16 = (...v: number[]) => { const b = new Uint8Array(v.length * 2), d = new DataView(b.buffer); v.forEach((x, i) => d.setUint16(2 * i, x)); return b; };
    // 8000 ranges that are each the whole alphabet of 65535
    const n = 8000, map = u16(0, 1, 3, 1, 0, 12, 4, 0, 0, 2 * n, 0, 0, 0, ...Array(n).fill(0xfffe), 0, ...Array(n).fill(0), ...Array(n).fill(1), ...Array(n).fill(0));
    expect(['taken', 'damaged']).toContain(await why(font({ names: [[1, 'Foo']], map })));
    // 5000 names of 30000 hidden characters each, over the same bytes
    const many = font({ names: Array.from({ length: 2 }, () => [1, '\u200b'.repeat(30000)] as [number, string]) });
    expect((await read(many, 'Kept.ttf')).family).toBe('Kept');
    // the same table two times
    const twice = bytes('proof-italic.woff'), d = new DataView(twice.buffer);
    for (let i = 0; i < d.getUint16(12); i++) twice.set([0x6e, 0x61, 0x6d, 0x65], 44 + 20 * i);
    expect(await why(twice)).toBe('damaged');
    expect(performance.now() - t0).toBeLessThan(3000);
  });
  test('bytes that are changed at random: read or refused, never another error', async () => {
    let r = 1;
    const next = (n: number) => { r = (r * 16807) % 2147483647; return r % n; };
    for (const n of [...FILES, 'proof-variable.ttf', 'proof-variable.woff2']) for (let k = 0; k < seeds(400, 60); k++) {
      const b = bytes(n);
      for (let i = 0; i <= next(12); i++) b[next(k % 2 ? 400 : b.length)] = next(256);
      expect(['taken', 'damaged', 'notfont'], `${n} ${k}`).toContain(await why(b));
    }
  });
  test('the word list that cannot be fetched is another fault than a damaged file', async () => {
    await expect(readFont(bytes(FILES[3]), 'x.woff2', () => Promise.reject(new Error('offline')))).rejects.toThrow('offline');
  });
  test('the Brotli decoder gives what the encoder of Node took in', () => {
    const texts = ['src/app/App.tsx', 'docs/SPEC.md', DIR + 'proof-regular.ttf', 'portfolio/shots/look.jpg'].map((f) => new Uint8Array(readFileSync(f)));
    let n = 0;
    for (const t of texts) for (const q of FULL ? [0, 1, 2, 4, 5, 9, 10, 11] : [1, 5, 11]) for (const w of [10, 22]) {
      const src = t.subarray(0, 30000 + n * 7), k = n++ % 4;
      const packed = new Uint8Array(brotliCompressSync(src, { params: { [constants.BROTLI_PARAM_QUALITY]: q, [constants.BROTLI_PARAM_LGWIN]: w, [constants.BROTLI_PARAM_MODE]: n % 3, [constants.BROTLI_PARAM_NPOSTFIX]: k, [constants.BROTLI_PARAM_NDIRECT]: (n % 5) << k } }));
      expect(Buffer.compare(unbrotli(packed, src.length, WORDS), src), `q ${q} w ${w}`).toBe(0);
      expect(Buffer.compare(unbrotli(packed, 9999, WORDS), src.subarray(0, 9999))).toBe(0);
      expect(() => unbrotli(packed.subarray(0, packed.length >> 1), src.length, WORDS)).toThrow();
    }
  });
});

describe('the families', () => {
  const FOO = [face('Foo', 700), face('Foo', 400), face('Foo', 400, { italic: true }), face('Foo', 900)];
  test('one family with its weights; a name in other letters is the same family', () => {
    setOwnFaces([...FOO, face('foo', 300), face('Bar', 400)]);
    expect(ownFamilies().map((f) => [f.name, f.faces.map((x) => `${x.weight}${x.italic ? 'i' : ''}`).join()])).toEqual([['Foo', '300,400,400i,700,900'], ['Bar', '400']]);
    expect(ownFamily('FOO')).toBe(ownFamilies()[0]);
    expect(nearest(ownFamily('Foo')!, 800).weight).toBe(900);
    expect(weightsOffered(ownFamily('Foo')!.css)).toEqual([300, 400, 700, 900]);
    const css = ownFamily('Bar')!.css;
    setOwnFaces([face('Bar', 400, { sum: 'other' })]);
    expect(ownFamily('Bar')!.css).not.toBe(css);
  });
  test('it is a pairing of each style: the faces are weights that it has, and the rest is the default', () => {
    setOwnFaces([...FOO, face('Fat', 900), face('Inter Tight', 700)]);
    for (const style of STYLE_ORDER) {
      expect(pairingsOf(style)).toHaveLength(PAIRINGS[style].length + 3);
      const F = ownFamily('Foo')!, p = pairingOf(style, 'own:Foo')!, base = PAIRINGS[style][0];
      expect(p.display).toEqual({ family: F.css, weight: 900, alt: ALT_FAMILY });
      expect(p.text).toEqual({ family: F.css, weight: 400, alt: ALT_FAMILY });
      expect(p.pixel).toEqual(base.pixel);
      const fat = ownPairing(style, ownFamily('Fat')!);
      expect([fat.display.weight, fat.text, fat.name]).toEqual([900, base.text, `Fat / ${base.text.family}`]);
      expect(pairingOf(style, 'own:Inter Tight')!.name).toMatch(/^Inter Tight \(yours\)/);
      expect(pairingOf(style, 'own:Other')).toBeUndefined();
    }
    expect(fontCss({ family: 'x', weight: 400, alt: 'Inter Tight', jp: { family: 'J', weight: 400 } }, 10)).toBe('400 10px "x", "Inter Tight", "rstr-jp J 400"');
  });
  test('the type seed never reads the list: a design draws the same whatever fonts a phone has', () => {
    const at = (n: number): Spec => ({ ...defaultSpec({ layout: n, colour: n + 1, graphic: n + 2, type: n * 97 }), style: STYLE_ORDER[n % STYLE_ORDER.length] });
    const list = Array.from({ length: seeds(60, 12) }, (_, n) => at(n)), was = list.map((s) => layout(s, stubMeasure)), far = list.map((s) => choosePairing({ ...s, pick: { ...s.pick, pairing: 'own:Foo' } }).id);
    setOwnFaces(FOO);
    expect(list.map((s) => layout(s, stubMeasure))).toEqual(was);
    // a design that names a font that is not here falls back to the seed's own pairing
    setOwnFaces([]);
    expect(far).toEqual(list.map((s) => choosePairing(s).id));
  });
  const flex = (family: string, weight: number, lo: number, hi: number, more: Partial<OwnFile> = {}) => face(family, weight, { variable: true, axis: [lo, hi], ...more });
  const has = (name: string) => ownFamily(name)!.faces.map((f) => `${f.weight}${f.italic ? 'i' : ''} of ${f.file} in ${f.span.join('-')}`);
  test('a variable font has the weights of its axis; a weight that is a file of its own stays that file, and no weight is in two spans', () => {
    setOwnFaces([flex('Flex', 430, 250, 700), face('One', 400, { variable: true, axis: [400, 400] }), face('Old', 400, { variable: true })]);
    expect(weightsOffered(ownFamily('Flex')!.css)).toEqual([250, 300, 400, 430, 500, 600, 700]);
    expect([has('One'), has('Old')]).toEqual([['400 of 400 in 400-400'], ['400 of 400 in 400-400']]);
    setOwnFaces([flex('Mix', 400, 100, 900), face('Mix', 700), flex('Mix', 500, 400, 800, { italic: true })]);
    expect(has('Mix')).toEqual(['100 of 400 in 100-600', '200 of 400 in 100-600', '300 of 400 in 100-600', '400 of 400 in 100-600', '400i of 500 in 400-800', '500 of 400 in 100-600', '500i of 500 in 400-800', '600 of 400 in 100-600', '600i of 500 in 400-800', '700 of 700 in 700-700', '700i of 500 in 400-800', '800 of 400 in 800-900', '800i of 500 in 400-800', '900 of 400 in 800-900']);
    expect(ownWeights(ownFamily('Mix')!)).toEqual([100, 200, 300, 400, 500, 600, 700, 800, 900]);
    // the file of the default weight beside the variable font: it has that weight, and the axis has the others
    setOwnFaces([flex('Reg', 400, 100, 600), face('Reg', 400, { sum: 'plain' })]);
    expect(ownFamily('Reg')!.faces.map((f) => [f.weight, f.sum, ...f.span])).toEqual([[100, 's400', 100, 300], [200, 's400', 100, 300], [300, 's400', 100, 300], [400, 'plain', 400, 400], [500, 's400', 500, 600], [600, 's400', 500, 600]]);
    // two variable fonts with one name: each keeps its default
    setOwnFaces([flex('Two', 400, 100, 900), flex('Two', 700, 100, 900)]);
    expect(has('Two').filter((x) => x.includes('of 700'))).toEqual(['700 of 700 in 700-700']);
    // a version before kept no axis: the family is another one to the browser when the axis is known
    const css = () => ownFamily('Foo')!.css, files = () => fontFiles('own:Foo');
    setOwnFaces([face('Foo', 400, { variable: true })]);
    const was = [css(), files()];
    setOwnFaces([flex('Foo', 400, 100, 900)]);
    expect([css() === was[0], files() === was[1]]).toEqual([false, false]);
  });
  test('the title weight, in each style: the control offers each weight of the family, the title is drawn at it, and no rule breaks', () => {
    setOwnFaces([flex('Flex', 400, 100, 900), ...FOO, face('Fat', 900)]);
    const seen = new Map<string, Set<string>>();
    for (let n = 0; n < seeds(180, 36); n++) for (const name of ['Flex', 'Foo']) {
      const style = STYLE_ORDER[n % STYLE_ORDER.length], css = ownFamily(name)!.css, ws = weightsOffered(css), w = ws[Math.floor(n / STYLE_ORDER.length) % ws.length], d = defaultSpec({ layout: n * 7919, colour: n, graphic: n * 31, type: n });
      const s: Spec = { ...d, style, finish: Math.floor(n / STYLE_ORDER.length) % 3 === 1 ? 'grain' : 'clean', pick: { ...d.pick, pairing: `own:${name}` }, params: { 'type.weight': w, [AXES]: true } }, sc = layout(s, stubMeasure), at = `${name} ${style} ${sc.frame} ${n} ${w}`;
      expect([sc.pairing, check(sc)], at).toEqual([`own:${name}`, []]);
      const mine = sc.items.filter((i): i is TextItem => i.kind === 'text' && i.slot === 'title' && i.font.family === css), want = s.finish === 'clean' || w >= 400 ? w : ws.find((x) => x > w);
      const lead = sc.frame === 'contrast' || ['edge', 'orbit', 'ticket'].includes(sc.frame);
      if (mine.length) (seen.get(style) ?? seen.set(style, new Set()).get(style)!).add(name);
      // Swiss Now sets a title in two faces by rule: the weight leads (spec 8.1)
      if (lead) expect(mine.some((i) => i.font.weight === want) || !mine.length, at).toBe(true); else expect(mine.map((i) => i.font.weight), at).toEqual(mine.map(() => want));
      const c = advancedOf(s, sc).tabs.type.filter((x) => x.id === 'type.weight');
      expect(c.length, at).toBe(mine.length || style === 'swiss' ? 1 : 0);
      if (c[0]?.kind === 'choice') expect([c[0].label, c[0].options.map((o) => o.v)], at).toEqual(['Weight', [null, ...ws]]);
      // every face that the design draws with is one that the family has, and the app loads
      const got = new Set(facesOf(choosePairing(s)).map(faceKey));
      for (const k of sc.faces.filter((x) => x.startsWith(css))) expect([ownFamily(name)!.faces.some((f) => k === faceKey({ family: css, weight: f.weight, italic: f.italic })), got.has(k)], `${at} ${k}`).toEqual([true, true]);
    }
    expect([...seen].map(([k, v]) => [k, v.size]).sort()).toEqual(STYLE_ORDER.map((k) => [k, 2]).sort());
    // unset it shows what is drawn; one weight alone has no control, and a built-in family has none outside Swiss
    const s = (style: Spec['style'], pairing: string | null): Spec => ({ ...defaultSpec({ layout: 5, colour: 6, graphic: 7, type: 8 }), style, pick: { ...defaultSpec().pick, pairing }, params: { [AXES]: true } });
    const of = (x: Spec) => advancedOf(x, layout(x, stubMeasure)).tabs.type.find((c) => c.id === 'type.weight');
    for (const style of STYLE_ORDER) {
      const c = of(s(style, 'own:Flex'));
      if (c) expect(c.kind === 'choice' && [700, 800, 900].includes(c.drawn as number), style).toBe(true);
      expect([of(s(style, 'own:Fat')), style === 'swiss' || !of(s(style, null))], style).toEqual([undefined, true]);
      const p = PAIRINGS[style][0];
      if (style !== 'swiss') expect(choosePairing({ ...s(style, p.id), params: { 'type.weight': 400, [AXES]: true } }).display).toEqual(p.display);
    }
  });
  test('a design from before the weights of an axis keeps its look, in each style; a tap on the font or on its weight changes it', () => {
    const old = (n: number): Spec => { const d = defaultSpec({ layout: n * 7919, colour: n, graphic: n * 31, type: n }); return { ...d, style: STYLE_ORDER[n % STYLE_ORDER.length], finish: n % 4 === 3 ? 'grain' : 'clean', pick: { ...d.pick, pairing: 'own:Flex' }, params: n % 5 ? {} : { 'type.weight': 700 } }; };
    // as that version had the files: a variable font was one weight (the stub measures by the family's name, which has a sum of the files in it)
    for (const def of [300, 400, 800]) {
      const list = Array.from({ length: seeds(60, 18) }, (_, n) => old(n)), drawn = () => { const css = ownFamily('Flex')!.css, m: typeof stubMeasure = (t, f, px, k) => stubMeasure(t, f.family === css ? { ...f, family: 'Flex' } : f, px, k); return list.map((s) => JSON.stringify(layout(s, m)).replaceAll(css, 'Flex')); };
      setOwnFaces([face('Flex', def, { variable: true })]);
      const was = drawn();
      setOwnFaces([flex('Flex', def, 100, 900)]);
      expect(drawn(), String(def)).toEqual(was);
      expect(list.every((s) => !Object.keys(shuffle(s, { ...NO_LOCKS, type: true }, () => 5).params).includes(AXES))).toBe(true);
    }
    setOwnFaces([flex('Flex', 400, 100, 900)]);
    for (const style of STYLE_ORDER) {
      const s: Spec = { ...old(1), style, text: [{ id: 'a', level: 'headline', v: 'Slow water', on: true, pos: null }], params: {} }, weights = (x: Spec) => layout(x, stubMeasure).items.filter((i): i is TextItem => i.kind === 'text' && i.slot === 'title' && i.font.family === ownFamily('Flex')!.css).map((i) => i.font.weight);
      if (!weights(s).length) continue;
      const tab = (x: Spec) => advancedOf(x, layout(x, stubMeasure)).tabs.type, w = tab(s).find((c) => c.id === 'type.weight'), p = tab(s).find((c) => c.id === 'pick.pairing')!;
      if (w?.kind !== 'choice') throw new Error(`no weight in ${style}`);
      expect([w.drawn, new Set(weights(s))], style).toEqual([400, new Set([400])]);
      expect(weights(apply(s, w, stepChoice(w, null, 1))), style).toContain(500);
      // Photocopy's second face is at 900 by its own rule
      expect(Math.min(...weights(apply({ ...s, pick: { ...s.pick, pairing: null } }, p, 'own:Flex'))), style).toBeGreaterThanOrEqual(style === 'swiss' ? 400 : 700);
    }
    // New type that takes the font makes a new design
    const taken = Array.from({ length: 60 }, (_, i) => drawOwn({ ...defaultSpec(), seeds: { ...defaultSpec().seeds, type: i * 7717 } })).filter((s) => s.pick.pairing);
    expect(taken.length).toBeGreaterThan(5);
    for (const s of taken) expect(s.params[AXES]).toBe(true);
  });
  test('a weight at which the font is too wide does not take the control away', () => {
    setOwnFaces([flex('Flex', 400, 100, 900)]);
    const css = ownFamily('Flex')!.css, m: typeof stubMeasure = (s, f, px, t) => { const r = stubMeasure(s, f, px, t), k = f.family === css && f.weight > 300 ? 8 : 1; return { ...r, width: r.width * k, right: r.right * k }; };
    let gave = 0;
    for (let n = 0; n < 24; n++) {
      const d = defaultSpec({ layout: n * 7919, colour: n, graphic: n * 31, type: n }), s: Spec = { ...d, style: STYLE_ORDER[n % STYLE_ORDER.length], text: [{ id: 'a', level: 'headline', v: 'Architecture and other extraordinary misunderstandings', on: true, pos: null }], pick: { ...d.pick, pairing: 'own:Flex' }, params: { 'type.weight': 900, [AXES]: true } }, sc = layout(s, m);
      if (sc.pairing === 'own:Flex') continue;
      gave++;
      const c = advancedOf(s, sc).tabs.type.find((x) => x.id === 'type.weight');
      expect(c?.kind === 'choice' && [c.drawn, c.options.map((o) => o.v)], `${n} ${s.style}`).toEqual([undefined, [null, 100, 200, 300, 400, 500, 600, 700, 800, 900]]);
    }
    expect(gave).toBeGreaterThan(0);
  });
  test('posters in it break no rule, in each style', () => {
    setOwnFaces([...FOO, face('Fat', 900)]);
    for (let n = 0; n < seeds(120, 18); n++) for (const id of ['own:Foo', 'own:Fat']) {
      const d = defaultSpec({ layout: n * 7919, colour: n, graphic: n * 31, type: n }), s: Spec = { ...d, style: STYLE_ORDER[n % STYLE_ORDER.length], finish: n % 2 ? 'grain' : 'clean', pick: { ...d.pick, pairing: id } }, sc = layout(s, stubMeasure);
      expect([sc.pairing, check(sc)], `${id} ${n}`).toEqual([id, []]);
    }
  });
  test('a font so wide that words are lost gives way to the default, and only then', () => {
    setOwnFaces([face('Wide', 800)]);
    const css = ownFamily('Wide')!.css, wide: typeof stubMeasure = (s, f, px, t) => { const m = stubMeasure(s, f, px, t); return f.family === css ? { ...m, width: m.width * 6, right: m.right * 6 } : m; };
    let gave = 0;
    for (let n = 0; n < seeds(48, 18); n++) for (const v of ['Go', 'Architecture and other extraordinary misunderstandings']) {
      const d = defaultSpec({ layout: n * 7919, colour: n, graphic: n * 31, type: n }), s: Spec = { ...d, style: STYLE_ORDER[n % STYLE_ORDER.length], text: [{ id: 'a', level: 'headline', v, on: true, pos: null }], pick: { ...d.pick, pairing: 'own:Wide' } }, sc = layout(s, wide), plain = layout(s, wide, { pairing: PAIRINGS[s.style][0].id });
      expect(check(sc), `${n} ${v}`).toEqual([]);
      expect((sc.flagged ?? []).length, `${n} ${v}`).toBeLessThanOrEqual((plain.flagged ?? []).length);
      if (sc.pairing !== 'own:Wide') gave++;
    }
    expect(gave).toBeGreaterThan(0);
  });
  test('Shuffle and New type take one in about a third of the designs, by the seed; a lock and a new style keep it', () => {
    const d = defaultSpec(), n = 600, run = () => Array.from({ length: n }, (_, i) => drawOwn({ ...d, seeds: { ...d.seeds, type: i * 7717 } }).pick.pairing);
    expect(drawOwn(d)).toBe(d);
    setOwnFaces([...FOO, face('Bar', 400)]);
    const got = run(), some = got.filter(Boolean);
    expect(Math.abs(some.length / n - OWN_SHARE)).toBeLessThan(0.07);
    expect(new Set(some)).toEqual(new Set(['own:Foo', 'own:Bar']));
    expect(run()).toEqual(got);
    let k = 0;
    const seed = () => ++k * 104729, own: Spec = { ...d, pick: { ...d.pick, pairing: 'own:Foo' } }, moody = migrate({ ...own, pick: { ...own.pick, mood: 'clean', energy: 'bold' } });
    const styles = new Set<string>();
    for (let i = 0; i < 40; i++) { const s = shuffle(moody, { ...NO_LOCKS, type: true }, seed); styles.add(s.style); expect(s.pick.pairing).toBe('own:Foo'); }
    expect(styles.size).toBeGreaterThan(1);
    expect(withStyle(own, 'vapor').pick.pairing).toBe('own:Foo');
    expect(withStyle({ ...own, pick: { ...own.pick, pairing: 'sw-inter-tight' } }, 'vapor').pick.pairing).toBeNull();
    const news = Array.from({ length: 60 }, () => reroll(own, 'type', seed).pick.pairing);
    expect(news.filter(Boolean).length).toBeGreaterThan(5);
    expect(news.filter((x) => !x).length).toBeGreaterThan(5);
    expect(reroll(own, 'colour', seed).pick.pairing).toBe('own:Foo');
  });
  test('the name in a design: kept as it is, and cleaned where it is read', () => {
    expect(migrate(JSON.stringify({ v: 4, pick: { pairing: 'own:Foo' } })).pick.pairing).toBe('own:Foo');
    expect([ownName('own:Foo'), ownName('own:'), ownName('sw-inter-tight'), ownName(null), ownName('own:"\u202e'), ownName(ownId('A B'))]).toEqual(['Foo', null, null, null, null, 'A B']);
    expect(ownName('own:' + 'long '.repeat(9999))!.length).toBeLessThanOrEqual(48);
  });
});

test('the letters that are missing: each one once, not a space, not a Japanese one, not one that can be put together', () => {
  setOwnFaces([face('Foo', 400, { cover: [32, 32, 65, 90, 97, 122, 0x301, 0x301] })]);
  const css = ownFamily('Foo')!.css, item = (s: string, family = css) => ({ kind: 'text', font: { family, weight: 400 }, runs: [{ s }] });
  const sc = { items: [item('Ab é 2ç2'), item('水 9'), item('77', 'Anton'), { kind: 'rect' }] } as unknown as Scene;
  expect(missingOf(sc)).toEqual([{ family: 'Foo', letters: ['2', 'ç', '9'] }]);
  const cut = { items: [item('Ab…')] } as unknown as Scene;
  expect([missingOf(cut, 'Abcdef'), missingOf(cut, 'Ab…')]).toEqual([[], [{ family: 'Foo', letters: ['…'] }]]);
  expect(missingWords(missingOf(sc)[0])).toBe('No 2 ç 9 in Foo: another font draws them');
  expect(missingWords({ family: 'Foo', letters: [...'0123456789'] })).toBe('No 0 1 2 3 4 5 6 7 and 2 more in Foo: another font draws them');
});
