/**
 * A Brotli decoder (RFC 7932), to read the name, the weight and the letters of a WOFF2 file: no browser gives an app
 * those, and not every browser can unpack Brotli for an app. The browser still draws from the file as it came.
 * `words` is the dictionary of the RFC (public/fonts/brotli-words.bin, 122784 bytes), fetched only for a WOFF2.
 */
const bad = (): never => { throw new Error('damaged'); };

/** The insert and copy length codes: base and extra bits (RFC 7932, 5). */
const INS: [number, number][] = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 1], [8, 1], [10, 2], [14, 2], [18, 3], [26, 3], [34, 4], [50, 4], [66, 5], [98, 5], [130, 6], [194, 7], [322, 8], [578, 9], [1090, 10], [2114, 12], [6210, 14], [22594, 24]];
const COPY: [number, number][] = [[2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [8, 0], [9, 0], [10, 1], [12, 1], [14, 2], [18, 2], [22, 3], [30, 3], [38, 4], [54, 4], [70, 5], [102, 5], [134, 6], [198, 7], [326, 8], [582, 9], [1094, 10], [2118, 24]];
/** The first codes of insert and of copy for each 64 symbols of the insert-and-copy alphabet. */
const CELL: [number, number][] = [[0, 0], [0, 8], [0, 0], [0, 8], [8, 0], [8, 8], [0, 16], [16, 0], [8, 16], [16, 8], [16, 16]];
/** The block count codes (6). */
const BLOCK: [number, number][] = [[1, 2], [5, 2], [9, 2], [13, 2], [17, 3], [25, 3], [33, 3], [41, 3], [49, 4], [65, 4], [81, 4], [97, 4], [113, 5], [145, 5], [177, 5], [209, 5], [241, 6], [305, 6], [369, 7], [497, 8], [753, 9], [1265, 10], [2289, 11], [4337, 12], [8433, 13], [16625, 24]];
const ORDER = [1, 2, 3, 4, 0, 5, 17, 6, 16, 7, 8, 9, 10, 11, 12, 13, 14, 15];
/** log2 of how many words the dictionary has of each length (8). */
const WORDS = [0, 0, 0, 0, 10, 10, 11, 11, 10, 10, 10, 10, 10, 9, 9, 8, 7, 7, 8, 7, 7, 6, 6, 5, 5];
/** The 121 transforms of a word (Appendix B): what goes before it, what is done to it (-n off its end, +n off its front, u the first letter upper case, U all), what goes after it. */
const TRANSFORMS = "||~|| ~ || ~|+1|~|u| ~|| the ~ ||~s || ~|| of ~|u|~|| and ~|+2|~|-1|~, || ~||, ~ |u| ~|| in ~|| to ~e || ~||\"~||.~||\">~||\n~|-3|~||]~|| for ~|+3|~|-2|~|| a ~|| that ~ |u|~||. ~.||~ ||, ~|+4|~|| with ~||'~|| from ~|| by ~|+5|~|+6|~ the ||~|-4|~||. The ~|U|~|| on ~|| as ~|| is ~|-7|~|-1|ing ~||\n\t~||:~ ||. ~||ed ~|+9|~|+7|~|-6|~||(~|u|, ~|-8|~|| at ~||ly ~ the || of ~|-5|~|-9|~ |u|, ~|u|\"~.||(~|U| ~|u|\">~||=\"~ ||.~.com/||~ the || of the ~|u|'~||. This ~||,~.|| ~|u|(~|u|.~|| not ~ ||=\"~||er ~ |U| ~||al ~ |U|~||='~|U|\"~|u|. ~ ||(~||ful ~ |u|. ~||ive ~||less ~|U|'~||est ~ |u|.~|U|\">~ ||='~|u|,~||ize ~|U|.~Â ||~ ||,~|u|=\"~|U|=\"~||ous ~|U|, ~|u|='~ |u|,~ |U|=\"~ |U|, ~|U|,~|U|(~|U|. ~ |U|.~|U|='~ |U|. ~ |u|=\"~ |U|='~ |u|='".split('~').map((x) => x.split('|'));
const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
/** One word, as transform t makes it. */
function word(words: Uint8Array, len: number, index: number, t: number): number[] {
  let from = 0;
  for (let l = 4; l < len; l++) from += l * 2 ** WORDS[l];
  const [pre, op, post] = TRANSFORMS[t] ?? bad(), at = from + index * len, k = Math.min(len, Number(op.slice(1)) || 0);
  const w = [...words.subarray(at, at + len)].slice(op[0] === '+' ? k : 0, op[0] === '-' ? len - k : len);
  for (let i = 0; (op === 'u' && i < 1) || (op === 'U' && i < w.length);) {
    if (w[i] < 0xc0) { if (w[i] >= 97 && w[i] <= 122) w[i] ^= 32; i++; } else if (w[i] < 0xe0) { if (i + 1 < w.length) w[i + 1] ^= 32; i += 2; } else { if (i + 2 < w.length) w[i + 2] ^= 5; i += 3; }
  }
  return [...ascii(pre), ...w, ...ascii(post)];
}
/** The context of a literal by the two bytes before it (7.1): the kind of a byte for text, and for signed numbers. */
const VOWEL = 'AEIOUaeiou', KIND1 = (b: number) => {
  const c = String.fromCharCode(b);
  if (b >= 128) return b < 192 ? b & 1 : 2 + (b & 1);
  const k = '\t\n\r'.includes(c) ? 1 : c === ' ' ? 2 : b < 32 || b === 127 ? 0 : '"\''.includes(c) ? 4 : c === '%' ? 5 : '(<[{'.includes(c) ? 6 : ')>]}'.includes(c) ? 7 : ',;:'.includes(c) ? 8 : c === '.' ? 9 : c === '=' ? 10
    : /[0-9]/.test(c) ? 11 : /[A-Z]/.test(c) ? (VOWEL.includes(c) ? 12 : 13) : /[a-z]/.test(c) ? (VOWEL.includes(c) ? 14 : 15) : 3;
  return 4 * k;
}, KIND2 = (b: number) => (b >= 224 ? 2 : b >= 128 || b <= 32 || b === 127 ? 0 : /[a-z]/.test(String.fromCharCode(b)) ? 3 : /[A-Z0-9]/.test(String.fromCharCode(b)) ? 2 : 1);
const SIGNED = (b: number) => (b === 0 ? 0 : b < 16 ? 1 : b < 64 ? 2 : b < 128 ? 3 : b < 192 ? 4 : b < 240 ? 5 : b < 255 ? 6 : 7);
const LUT = [KIND1, KIND2, SIGNED].map((f) => Uint8Array.from({ length: 256 }, (_, b) => f(b)));
const context = (mode: number, p1: number, p2: number) => (mode === 0 ? p1 & 63 : mode === 1 ? p1 >> 2 : mode === 2 ? LUT[0][p1] | LUT[1][p2] : (LUT[2][p1] << 3) | LUT[2][p2]);

/** The most codes of one stream. */
const MAX_CODES = 400000;
/** Prefix codes: symbols in the order of their codes, how many codes each length has, and a table of the codes of 9 bits or fewer. */
interface Code { count: Uint16Array; symbol: Uint16Array; one: number; fast: Uint16Array; }
const NONE = new Uint16Array(0);
function codeOf(len: Uint8Array, n: number): Code {
  const count = new Uint16Array(16), at = new Uint16Array(17), symbol = new Uint16Array(n);
  let used = 0, one = -1;
  for (let i = 0; i < n; i++) if (len[i]) { count[len[i]]++; used++; one = i; }
  if (used === 1) return { count, symbol, one, fast: NONE };
  let space = 0;
  for (let l = 1; l < 16; l++) { at[l + 1] = at[l] + count[l]; space += count[l] << (15 - l); }
  if (space !== 32768) bad();
  for (let i = 0; i < n; i++) if (len[i]) symbol[at[len[i]]++] = i;
  const fast = new Uint16Array(512);
  for (let l = 1, code = 0, i = 0; l < 10; l++, code <<= 1) for (let k = 0; k < count[l]; k++, code++, i++) {
    let r = 0;
    for (let b = 0; b < l; b++) if (code & (1 << b)) r |= 1 << (l - 1 - b);
    for (; r < 512; r += 1 << l) fast[r] = (l << 10) | symbol[i];
  }
  return { count, symbol, one: -1, fast };
}

/** The first `size` bytes that `src` unpacks to; it throws on anything that is not a whole Brotli stream so far. */
export function unbrotli(src: Uint8Array, size: number, words: Uint8Array): Uint8Array {
  const out = new Uint8Array(size);
  const total = src.length * 8;
  let bit = 0, n = 0, work = 0;
  const one = () => { const i = bit >> 3; if (i >= src.length) bad(); const b = (src[i] >> (bit & 7)) & 1; bit++; return b; };
  const bits = (k: number) => { let v = 0; for (let i = 0; i < k;) { const j = bit >> 3, o = bit & 7, t = Math.min(8 - o, k - i); if (j >= src.length) bad(); v += ((src[j] >> o) & ((1 << t) - 1)) * 2 ** i; bit += t; i += t; } return v; };
  const read = (c: Code) => {
    if (c.one >= 0) return c.one;
    const j = bit >> 3, f = c.fast[((src[j] | (src[j + 1] << 8)) >> (bit & 7)) & 511];
    if (f) { bit += f >> 10; return bit > total ? bad() : f & 1023; }
    let code = 0, first = 0, index = 0;
    for (let l = 1; l < 16; l++) {
      code |= one();
      const k = c.count[l];
      if (code - k < first) return c.symbol[index + (code - first)];
      index += k; first = (first + k) << 1; code <<= 1;
    }
    return bad();
  };
  const readCode = (alphabet: number): Code => {
    const skip = bits(2), len = new Uint8Array(alphabet);
    if (skip === 1) {
      const k = bits(2) + 1, w = Math.max(1, 32 - Math.clz32(alphabet - 1)), s: number[] = [];
      for (let i = 0; i < k; i++) { const v = bits(w); if (v >= alphabet || s.includes(v)) bad(); s.push(v); }
      const shape = k === 1 ? [1] : k === 2 ? [1, 1] : k === 3 ? [1, 2, 2] : one() ? [1, 2, 3, 3] : [2, 2, 2, 2];
      s.forEach((v, i) => { len[v] = shape[i]; });
      return codeOf(len, alphabet);
    }
    const cl = new Uint8Array(18);
    let space = 32, codes = 0;
    for (let i = skip; i < 18 && space > 0; i++) {
      // the fixed code of the code lengths: 00 0, 10 3 (as read: low bit first) and so on
      const b = bits(2), v = b === 0 ? 0 : b === 1 ? 4 : b === 2 ? 3 : one() === 0 ? 2 : one() === 0 ? 1 : 5;
      cl[ORDER[i]] = v;
      if (v) { space -= 32 >> v; codes++; }
    }
    if (!(codes === 1 || space === 0)) bad();
    const c = codeOf(cl, 18);
    let i = 0, prev = 8, rep = 0, last = 0, left = 32768;
    while (i < alphabet && left > 0) {
      const s = read(c);
      if (s < 16) { len[i++] = s; rep = 0; if (s) { prev = s; left -= 32768 >> s; } continue; }
      const extra = s - 14, v = s === 16 ? prev : 0;
      if (last !== v || rep === 0) { rep = 0; last = v; }
      const old = rep;
      if (rep > 0) rep = (rep - 2) << extra;
      rep += bits(extra) + 3;
      const add = rep - old;
      if (i + add > alphabet) bad();
      len.fill(v, i, i + add);
      i += add;
      if (v) left -= add * (32768 >> v);
    }
    if (left !== 0) bad();
    return codeOf(len, alphabet);
  };
  const count256 = () => { if (!one()) return 1; const k = bits(3); return 1 + (1 << k) + bits(k); };
  const contextMap = (n: number, trees: number): Uint8Array => {
    const map = new Uint8Array(n);
    if (trees < 2) return map;
    const rle = one() ? bits(4) + 1 : 0, c = readCode(trees + rle);
    for (let i = 0; i < n;) {
      const s = read(c);
      if (s === 0) i++;
      else if (s <= rle) { i += (1 << s) + bits(s); if (i > n) bad(); } else map[i++] = s - rle;
    }
    if (one()) { const mtf = Array.from({ length: 256 }, (_, i) => i); for (let i = 0; i < n; i++) { const j = map[i], v = mtf[j]; map[i] = v; mtf.splice(j, 1); mtf.unshift(v); } }
    return map;
  };
  const ranged = ([base, extra]: [number, number]) => base + bits(extra);

  const wbits = (() => { if (!one()) return 16; const a = bits(3); if (a) return 17 + a; const b = bits(3); return b === 1 ? bad() : b ? 8 + b : 17; })();
  const window = 2 ** wbits - 16, dist = [16, 15, 11, 4];
  let di = 0;
  const lastDist = (k: number) => dist[(di - k + 4) & 3];
  for (let final = 0; !final && n < size;) {
    final = one();
    if (final && one()) break;
    const nib = bits(2);
    if (nib === 3) { if (one()) bad(); const k = bits(2), skip = k ? bits(8 * k) + 1 : 0; bit = (bit + 7) & ~7; bit += 8 * skip; continue; }
    const len = bits(4 * (nib + 4)) + 1, whole = n + len, end = Math.min(whole, size);
    if (!final && one()) { bit = (bit + 7) & ~7; const i = bit >> 3; if (i + len > src.length) bad(); out.set(src.subarray(i, i + end - n), n); n = end; bit += 8 * len; continue; }
    // the three kinds of block: literals, insert and copy, distances
    const kinds = [0, 1, 2].map(() => {
      const types = count256();
      if (types < 2) return { types, code: null as Code | null, count: null as Code | null, left: Infinity, now: 0, old: 1 };
      const code = readCode(types + 2), count = readCode(26);
      return { types, code, count, left: ranged(BLOCK[read(count)]), now: 0, old: 1 };
    });
    const step = (k: (typeof kinds)[number]) => {
      if (k.left === 0) { const s = read(k.code!), t = s === 0 ? k.old : s === 1 ? (k.now + 1) % k.types : s - 2; k.old = k.now; k.now = t; k.left = ranged(BLOCK[read(k.count!)]); }
      k.left--;
    };
    const [L, I, D] = kinds, post = bits(2), direct = bits(4) << post;
    const modes = Array.from({ length: L.types }, () => bits(2));
    const lt = count256(), lmap = contextMap(L.types * 64, lt), dt = count256(), dmap = contextMap(D.types * 4, dt);
    // many small blocks with many codes each would hold the page up: no real font comes near this
    work += lt + dt + I.types + L.types + D.types;
    if (work > MAX_CODES) bad();
    const lits = Array.from({ length: lt }, () => readCode(256)), cmds = Array.from({ length: I.types }, () => readCode(704));
    const dists = Array.from({ length: dt }, () => readCode(16 + direct + (48 << post)));
    while (n < end) {
      step(I);
      const c = read(cmds[I.now]), cell = CELL[c >> 6], ins = ranged(INS[cell[0] + ((c >> 3) & 7)]), copy = ranged(COPY[cell[1] + (c & 7)]);
      if (n + ins > whole) bad();
      for (let i = 0; i < ins && n < end; i++) { step(L); const p1 = n > 0 ? out[n - 1] : 0, p2 = n > 1 ? out[n - 2] : 0; out[n++] = read(lits[lmap[L.now * 64 + context(modes[L.now], p1, p2)]]); }
      if (n >= end) break;
      const max = Math.min(window, n);
      let d: number, code = 0;
      if (c < 128) d = lastDist(1);
      else {
        step(D);
        code = read(dists[dmap[D.now * 4 + Math.min(copy, 5) - 2]]);
        if (code < 4) d = lastDist(code + 1);
        else if (code < 16) d = code < 10 ? lastDist(1) + [-1, 1, -2, 2, -3, 3][code - 4] : lastDist(2) + [-1, 1, -2, 2, -3, 3][code - 10];
        else if (code < 16 + direct) d = code - 15;
        else { const x = code - 16 - direct, h = x >> post, nb = 1 + (h >> 1), low = x & ((1 << post) - 1); d = ((2 + (h & 1)) * 2 ** nb - 4 + bits(nb)) * 2 ** post + low + direct + 1; }
        if (d <= 0) bad();
      }
      if (d <= max) {
        if (code) { dist[di & 3] = d; di++; }
        if (n + copy > whole) bad();
        for (let i = 0; i < copy && n < end; i++, n++) out[n] = out[n - d];
      } else {
        if (copy < 4 || copy > 24) bad();
        const id = d - max - 1, w = word(words, copy, id % 2 ** WORDS[copy], Math.floor(id / 2 ** WORDS[copy]));
        if (n + w.length > whole) bad();
        for (let i = 0; i < w.length && n < end; i++) out[n++] = w[i];
      }
    }
  }
  if (n !== size) bad();
  return out;
}
