/**
 * Japanese text (spec 8.11, R32): what counts as Japanese, where a line may break, and the vertical forms. Pure.
 *
 * A run of Japanese has no spaces, so a line may break between any two of its characters, except where the rule of
 * 8.11 forbids it: no line starts with a closing bracket, a full stop, a comma, a long vowel mark or a small kana
 * (NO_START), and none ends with an opening bracket (NO_END). `wordsOf` cuts text into the units a line may break
 * between (a Latin word, or one Japanese character with what may not be parted from it) and `joinWords` puts units
 * back together: a unit that followed the one before it with no space carries GLUE at its start, so code that wraps
 * words joined by spaces wraps Japanese with the same loop. For text with no Japanese, `wordsOf` is
 * `split(/\s+/).filter(Boolean)` and `joinWords` is `join(' ')`.
 */

/** Marks a unit that follows the one before it with no space between (a break inside a run of Japanese). */
export const GLUE = '⁠';

/** True for a code point of Japanese text: kana, kanji, Japanese punctuation, full-width forms, the vertical forms. */
export function isJpCode(c: number): boolean {
  return (c >= 0x3000 && c <= 0x30ff) || (c >= 0x31f0 && c <= 0x31ff) || (c >= 0x3400 && c <= 0x4dbf) || (c >= 0x4e00 && c <= 0x9fff)
    || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xff00 && c <= 0xffef) || (c >= 0xfe10 && c <= 0xfe1f) || (c >= 0xfe30 && c <= 0xfe4f)
    || (c >= 0x20000 && c <= 0x3134f);
}
export const isJpChar = (ch: string) => isJpCode(ch.codePointAt(0) ?? 0);
/** Holds at least one Japanese character. */
export const hasJp = (s: string): boolean => { for (const ch of s) if (isJpChar(ch)) return true; return false; };
/** Every character that is not a space is Japanese (spec 8.11: a title that may be set vertically); false if empty. */
export function allJp(s: string): boolean {
  let any = false;
  for (const ch of s) {
    if (/\s/.test(ch) && ch !== '　') continue;
    if (!isJpChar(ch)) return false;
    any = true;
  }
  return any;
}
/** The Japanese characters of some text, each once, sorted: what the fonts must cover (spec 6, 8.11). */
export function jpChars(s: string): string {
  const set = new Set<string>();
  for (const ch of s) if (isJpChar(ch)) set.add(ch);
  return [...set].sort().join('');
}

/** May not start a line (spec 8.11): closing brackets, full stops and commas, the long vowel mark, small kana, and the like. */
export const NO_START = new Set([...
  ')]}）〕］｝〉》」』】〙〗〟’”｠»' +
  '、。，．,.・：；:;！？!?‼⁇⁈⁉…‥' +
  'ー〜～ｰ' +
  'ぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶㇰㇱㇲㇳㇴㇵㇶㇷㇸㇹㇺㇻㇼㇽㇾㇿｧｨｩｪｫｬｭｮｯ' +
  'ゝゞヽヾ々〻' +
  // their vertical forms (a vertical column follows the same rule)
  '︐︑︒︓︔︕︖︙︰︱︶︸︺︼︾﹀﹂﹄﹈',
]);
/** May not end a line (spec 8.11): opening brackets. */
export const NO_END = new Set([...'([{（〔［｛〈《「『【〘〖〝‘“｟«' + '︵︷︹︻︽︿﹁﹃﹇']);

/** The bare text of a unit (without GLUE). */
export const bare = (w: string) => (w.startsWith(GLUE) ? w.slice(1) : w);

/**
 * The units a line may break between, in order (see the head of this file). A typed space stays a break with a space;
 * inside a run of Japanese every character is a unit, joined with GLUE, except that a NO_START character joins the unit
 * before it and a NO_END character the unit after it; a Latin word written against Japanese is a unit of its own.
 */
export function wordsOf(s: string): string[] {
  const out: string[] = [];
  for (const word of String(s).split(/\s+/).filter(Boolean)) {
    if (!hasJp(word)) { out.push(word); continue; }
    // the pieces of one spaceless word: each Japanese character, and each run of anything else
    const pieces: string[] = [];
    let latin = '';
    for (const ch of word) {
      if (isJpChar(ch)) { if (latin) { pieces.push(latin); latin = ''; } pieces.push(ch); }
      else latin += ch;
    }
    if (latin) pieces.push(latin);
    // glue the pieces that may not be parted: a NO_START piece to the one before, a NO_END piece to the one after;
    // Latin punctuation written against a piece goes with it (a closing mark back, an opening mark forward)
    const units: string[] = [];
    let carry = '';
    for (const p of pieces) {
      const first = [...p][0], last = [...p].pop()!;
      const startBad = NO_START.has(first);
      if (units.length && !carry && startBad) units[units.length - 1] += p;
      else if (NO_END.has(last) && [...p].length === 1) carry += p;
      else { units.push(carry + p); carry = ''; }
    }
    if (carry) { if (units.length) units[units.length - 1] += carry; else units.push(carry); }
    units.forEach((u, i) => out.push(i === 0 ? u : GLUE + u));
  }
  return out;
}

/** Units back into text: a GLUE unit joins the one before with no space, any other with one space. */
export function joinWords(ws: readonly string[]): string {
  let out = '';
  ws.forEach((w, i) => { out += i === 0 ? bare(w) : w.startsWith(GLUE) ? w.slice(1) : ' ' + w; });
  return out;
}

/** A line that breaks the rule of 8.11: it starts with a NO_START character or ends with a NO_END one. Empty: none. */
export function badBreak(line: string): string {
  const chars = [...line.trim()];
  if (!chars.length) return '';
  if (NO_START.has(chars[0]) && isJpChar(chars[0])) return `starts with ${chars[0]}`;
  if (NO_END.has(chars[chars.length - 1]) && isJpChar(chars[chars.length - 1])) return `ends with ${chars[chars.length - 1]}`;
  return '';
}

/**
 * The vertical presentation forms (spec 8.11, vertical setting): punctuation that sits in the upper right of its box,
 * brackets and the long vowel mark turned a quarter. Each voice of R32 covers every one of them (checked on its
 * @fontsource unicode ranges, 16 Dec 2026).
 */
export const VERTICAL_FORMS: Record<string, string> = {
  '、': '︑', '。': '︒', '，': '︐', '．': '︒', '：': '︓', '；': '︔', '！': '︕', '？': '︖', '…': '︙', '‥': '︰',
  'ー': '︱', '—': '︱', '–': '︲', '〜': '︴', '～': '︴', '（': '︵', '）': '︶', '｛': '︷', '｝': '︸', '〔': '︹', '〕': '︺', '【': '︻', '】': '︼',
  '《': '︽', '》': '︾', '〈': '︿', '〉': '﹀', '「': '﹁', '」': '﹂', '『': '﹃', '』': '﹄', '［': '﹇', '］': '﹈',
};
export const verticalForm = (ch: string) => VERTICAL_FORMS[ch] ?? ch;

/**
 * The words of a Brutalist Raw `clash` title (spec 8.3: the longest word alone, huge): a Latin word, or a run of
 * Japanese as one word (cut into units it would give the huge size to one character). Without Japanese, the words.
 */
export function clashWords(s: string): string[] {
  const out: string[] = [];
  for (const word of String(s).split(/\s+/).filter(Boolean)) {
    if (!hasJp(word)) { out.push(word); continue; }
    // a run of Japanese in words of about four characters, cut where a line may break (spec 8.11)
    let cur = '', first = true;
    for (const u of wordsOf(word)) {
      const b = bare(u);
      if (cur && [...cur].length + [...b].length > 4) { out.push(first ? cur : GLUE + cur); first = false; cur = ''; }
      cur += b;
    }
    if (cur) out.push(first ? cur : GLUE + cur);
  }
  return out;
}

/** Units in at most k groups, in order, of about as many characters each (none empty). */
export function chunksOf(ws: readonly string[], k: number): string[][] {
  const len = (w: string) => [...bare(w)].length, total = ws.reduce((a, w) => a + len(w), 0);
  const out: string[][] = [];
  let cur: string[] = [], acc = 0;
  for (const w of ws) {
    const target = (total * (out.length + 1)) / k;
    if (cur.length && out.length < k - 1 && acc + len(w) / 2 > target) { out.push(cur); cur = []; }
    cur.push(w); acc += len(w);
  }
  if (cur.length) out.push(cur);
  return out;
}
