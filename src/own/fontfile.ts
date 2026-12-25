/**
 * What the app reads from a font file that a person brings (spec 6.1): the family, the weight and the italic mark (tables
 * `name` and `OS/2`), whether it is variable (`fvar`), and which characters it has (`cmap`). OTF, TTF, WOFF and WOFF2.
 * The browser draws from the file as it came; nothing here changes it.
 */
import { cleanName } from '../data/own';
import { unbrotli } from './brotli';

export interface FontInfo {
  family: string; weight: number; italic: boolean; variable: boolean;
  /** The ends of the weight axis of a variable font; both are its weight where it has no such axis. */
  axis?: [number, number];
  /** The characters it has: first, last, first, last, in order. */
  cover: number[];
}
/** Why a file is refused: it is no font that can be read here, it is damaged, or it is too large. */
export type Refusal = 'notfont' | 'damaged' | 'large';
export class FontRefused extends Error { constructor(readonly why: Refusal) { super(why); } }
/** The largest file taken, as for a picture (spec 8.10). */
export const MAX_BYTES = 25e6;
/** The most that the tables of one file may unpack to, and one table that is read here: a small file that says more is not a font. */
const MAX_UNPACKED = 100e6, MAX_TABLE = 5e6;
/** The most names that are looked at, and the bytes of one: a file made to hold the page up has more. */
const MAX_NAMES = 5000, MAX_NAME = 400;

const NEED = ['name', 'OS/2', 'head', 'cmap', 'fvar'];
type Tables = Record<string, DataView>;
const damaged = (): never => { throw new FontRefused('damaged'); };
const cut = (b: Uint8Array, at: number, len: number): Uint8Array => (at + len > b.length ? damaged() : b.subarray(at, at + len));
const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const tagAt = (d: DataView, at: number) => String.fromCharCode(d.getUint8(at), d.getUint8(at + 1), d.getUint8(at + 2), d.getUint8(at + 3));

function sfntTables(b: Uint8Array): Tables {
  const d = view(b), out: Tables = {};
  for (let i = 0, n = d.getUint16(4); i < n; i++) {
    const at = 12 + 16 * i, tag = tagAt(d, at), table = cut(b, d.getUint32(at + 8), d.getUint32(at + 12));
    if (NEED.includes(tag)) { if (out[tag] || table.length > MAX_TABLE) damaged(); out[tag] = view(table); }
  }
  return out;
}

/** Unpack one table of a WOFF (zlib); it stops when it gets more than the file says. */
async function inflate(b: Uint8Array, size: number): Promise<Uint8Array> {
  const out = new Uint8Array(size), r = new Blob([b as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  let n = 0;
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    if (n + value.length > size) { r.cancel().catch(() => undefined); return damaged(); }
    out.set(value, n); n += value.length;
  }
  return n === size ? out : damaged();
}
async function woffTables(b: Uint8Array): Promise<Tables> {
  const d = view(b), out: Tables = {};
  for (let i = 0, n = d.getUint16(12); i < n; i++) {
    const at = 44 + 20 * i, tag = tagAt(d, at), packed = d.getUint32(at + 8), size = d.getUint32(at + 12), table = cut(b, d.getUint32(at + 4), packed);
    if (!NEED.includes(tag)) continue;
    if (out[tag] || packed > size || size > MAX_TABLE) damaged();
    out[tag] = view(packed < size ? await inflate(table, size) : table);
  }
  return out;
}

/** The first tags of the table list of the WOFF2 format, those up to the last that is read by its number here. */
const TAGS2 = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca'];
const FVAR2 = 47;
function woff2Tables(b: Uint8Array, words: Uint8Array): Tables {
  const d = view(b), found: { tag: string; at: number; size: number }[] = [];
  let p = 48, at = 0, end = 0;
  const base128 = () => { let v = 0; for (let i = 0; i < 5; i++) { const x = d.getUint8(p++); v = v * 128 + (x & 127); if (!(x & 128)) return v; } return damaged(); };
  for (let i = 0, n = d.getUint16(12); i < n; i++) {
    const flags = d.getUint8(p++), k = flags & 63, how = flags >> 6;
    let tag = k === FVAR2 ? 'fvar' : TAGS2[k] ?? '';
    if (k === 63) { tag = tagAt(d, p); p += 4; }
    let size = base128();
    // glyf and loca are changed unless they say 3; each other table is changed unless it says 0
    if (tag === 'glyf' || tag === 'loca' ? how !== 3 : how !== 0) size = base128();
    if (NEED.includes(tag)) { if (size > MAX_TABLE || found.some((t) => t.tag === tag)) damaged(); found.push({ tag, at, size }); end = at + size; }
    at += size;
    if (at > MAX_UNPACKED) damaged();
  }
  const all = unbrotli(cut(b, p, d.getUint32(20)), end, words);
  return Object.fromEntries(found.map((t) => [t.tag, view(cut(all, t.at, t.size))]));
}

/** The names of the file by number; English of Windows first, then any of Windows, then Unicode, then the old Mac's. */
function names(d: DataView): (id: number) => string {
  const n = Math.min(MAX_NAMES, d.getUint16(2)), base = d.getUint16(4), best = new Map<number, { rank: number; s: string }>();
  for (let i = 0; i < n; i++) {
    const at = 6 + 12 * i, platform = d.getUint16(at), lang = d.getUint16(at + 4), id = d.getUint16(at + 6), len = Math.min(MAX_NAME, d.getUint16(at + 8)), from = base + d.getUint16(at + 10);
    if (![1, 2, 16, 17].includes(id) || from + len > d.byteLength) continue;
    const rank = platform === 3 ? (lang === 0x409 ? 0 : 1) : platform === 0 ? 2 : platform === 1 && d.getUint16(at + 2) === 0 ? 3 : 9;
    if (rank === 9 || (best.get(id)?.rank ?? 9) <= rank) continue;
    let s = '';
    if (rank < 3) for (let k = 0; k + 1 < len; k += 2) s += String.fromCharCode(d.getUint16(from + k));
    else for (let k = 0; k < len; k++) { const c = d.getUint8(from + k); s += c < 128 ? String.fromCharCode(c) : ''; }
    if (cleanName(s)) best.set(id, { rank, s: cleanName(s) });
  }
  return (id) => best.get(id)?.s ?? '';
}

const WORDS: [RegExp, number][] = [[/hairline|thin/i, 100], [/(extra|ultra)[ -]?light/i, 200], [/light/i, 300], [/medium/i, 500], [/(semi|demi)[ -]?bold|\bdemi\b/i, 600], [/(extra|ultra)[ -]?bold/i, 800], [/bold/i, 700], [/black|heavy|fat\b/i, 900]];
const WIDTHS = ['', 'Ultra Condensed', 'Extra Condensed', 'Condensed', 'Semi Condensed', '', 'Semi Expanded', 'Expanded', 'Extra Expanded', 'Ultra Expanded'];

/** The characters of the best Unicode map of the file, as ranges. */
function coverOf(d: DataView): number[] {
  let from = -1, best = 0, symbol = false;
  for (let i = 0, n = d.getUint16(2); i < n; i++) {
    const at = 4 + 8 * i, p = d.getUint16(at), e = d.getUint16(at + 2), o = d.getUint32(at + 4), f = o + 2 <= d.byteLength ? d.getUint16(o) : 0;
    if (f !== 4 && f !== 12 && f !== 6) continue;
    const rank = f === 12 ? 4 : p === 3 && e === 1 ? 3 : p === 0 ? 2 : p === 3 && e === 0 ? 1 : 0;
    if (rank > best) { best = rank; from = o; symbol = p === 3 && e === 0; }
  }
  const out: number[] = [], add = (a: number, b: number) => { if (out.length && a <= out[out.length - 1] + 1) out[out.length - 1] = Math.max(b, out[out.length - 1]); else out.push(a, b); };
  if (from < 0) return out;
  const format = d.getUint16(from);
  // the ranges of a map go up; one that goes back is not read, as the browser does not find it, so no letter is walked twice
  let done = -1;
  if (format === 12) {
    const n = d.getUint32(from + 12);
    for (let i = 0; i < n; i++) { const at = from + 16 + 12 * i, a = d.getUint32(at), b = Math.min(d.getUint32(at + 4), 0x10ffff), g = d.getUint32(at + 8); if (b >= a && a > done) { done = b; if (g) add(a, b); else if (b > a) add(a + 1, b); } }
  } else if (format === 6) {
    const a = d.getUint16(from + 6), n = d.getUint16(from + 8);
    for (let i = 0; i < n; i++) if (d.getUint16(from + 10 + 2 * i)) add(a + i, a + i);
  } else {
    const seg = d.getUint16(from + 6) >> 1, ends = from + 14, starts = ends + 2 * seg + 2, deltas = starts + 2 * seg, offs = deltas + 2 * seg;
    for (let i = 0; i < seg; i++) {
      const a = d.getUint16(starts + 2 * i), b = Math.min(d.getUint16(ends + 2 * i), 0xfffe), delta = d.getUint16(deltas + 2 * i), o = d.getUint16(offs + 2 * i);
      if (a <= done) continue;
      done = Math.max(done, b);
      for (let c = a; c <= b; c++) {
        let g = c;
        if (o) { const at = offs + 2 * i + o + 2 * (c - a); g = at + 2 <= d.byteLength ? d.getUint16(at) : 0; if (!g) continue; }
        if ((g + delta) & 0xffff) add(c, c);
      }
    }
  }
  // a symbol font keeps its letters at F000 and up, and the browser reads them from there
  return symbol ? out.flatMap((x, i) => (i % 2 ? [] : out[i + 1] >= 0xf020 && x <= 0xf0ff ? [Math.max(x, 0xf020) - 0xf000, Math.min(out[i + 1], 0xf0ff) - 0xf000] : [])) : out;
}

function describe(t: Tables, fallback: string): FontInfo {
  if (!t.cmap || !t.head) damaged();
  const id = t.name ? names(t.name) : () => '', style = id(17) || id(2), os2 = t['OS/2'];
  const said = WORDS.find(([r]) => r.test(style))?.[1], mac = t.head.getUint16(44), select = os2 && os2.byteLength >= 64 ? os2.getUint16(62) : 0;
  let weight = os2 ? os2.getUint16(4) : 0, variable = false, axis: [number, number] | undefined;
  if (weight >= 1 && weight <= 9) weight *= 100;
  // a draft often leaves 400 in every file: then the name of the style is the better word
  if (weight < 1 || weight > 1000 || weight === 400) weight = said ?? (mac & 1 || select & 32 ? 700 : 400);
  if (t.fvar) {
    const at = t.fvar.getUint16(4), n = t.fvar.getUint16(8), size = t.fvar.getUint16(10);
    variable = n > 0;
    // lowest, default, highest; CSS knows the weights 1 to 1000
    for (let i = 0; i < n; i++) if (tagAt(t.fvar, at + i * size) === 'wght') {
      const [lo, def, hi] = [4, 8, 12].map((k) => Math.max(1, Math.min(1000, Math.round(t.fvar.getInt32(at + i * size + k) / 65536))));
      weight = def; axis = [Math.min(lo, def), Math.max(hi, def)];
    }
    if (variable) axis ??= [weight, weight];
  }
  let family = id(16) || id(1) || cleanName(fallback.replace(/\.[^.]*$/, '')) || 'Font';
  const wide = os2 ? WIDTHS[os2.getUint16(6)] ?? '' : '';
  // the widths of a family share its name and its weights: each width is a family here
  if (wide && !/cond|narrow|compress|expand|extend|wide/i.test(family)) family = cleanName(`${family} ${wide}`);
  const cover = coverOf(t.cmap);
  if (!cover.length) damaged();
  return { family, weight, italic: !!(select & 1 || select & 512 || mac & 2 || /italic|oblique/i.test(style)), variable, ...(axis ? { axis } : {}), cover };
}

/** Read a font file. `words`: the dictionary that a WOFF2 needs. Throws FontRefused, or what `words` throws. */
export async function readFont(b: Uint8Array, fileName: string, words: () => Promise<Uint8Array>): Promise<FontInfo> {
  if (b.length > MAX_BYTES) throw new FontRefused('large');
  const d = view(b), sig = b.length > 12 ? d.getUint32(0) : 0;
  const kind = sig === 0x00010000 || sig === 0x74727565 || sig === 0x4f54544f ? 'sfnt' : sig === 0x774f4646 ? 'woff' : sig === 0x774f4632 ? 'woff2' : '';
  // a collection holds several fonts, and the browser takes the first alone: not taken here
  if (!kind || (kind !== 'sfnt' && d.getUint32(4) === 0x74746366)) throw new FontRefused('notfont');
  const dictionary = kind === 'woff2' ? await words() : null;
  try {
    return describe(kind === 'sfnt' ? sfntTables(b) : kind === 'woff' ? await woffTables(b) : woff2Tables(b, dictionary!), fileName);
  } catch { return damaged(); }
}

/** The font has this character, or the parts that the browser can put together to it. */
export function covers(cover: readonly number[], c: string): boolean {
  const has = (p: number) => { let a = 0, b = cover.length / 2 - 1; while (a <= b) { const m = (a + b) >> 1; if (p < cover[2 * m]) b = m - 1; else if (p > cover[2 * m + 1]) a = m + 1; else return true; } return false; };
  const parts = [...c.normalize('NFD')].map((x) => x.codePointAt(0)!);
  return has(c.codePointAt(0)!) || (parts.length > 1 && parts.every(has));
}
