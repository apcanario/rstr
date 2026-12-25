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
export const hasJp = (s: string): boolean => {
  // no code of Japanese text lies under U+3000: Latin text is told by its char codes alone
  for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) >= 0x3000) { for (const ch of s) if (isJpChar(ch)) return true; return false; }
  return false;
};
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
  if (!hasJp(String(s))) return String(s).split(/\s+/).filter(Boolean);
  const out: string[] = [];
  // a NO_END character left at the end of a word (an opening bracket before a typed space) goes with the next word, the
  // space kept inside the unit, so no line ends with it (review R32 M3)
  let over = '', overSep = '';
  for (const word of String(s).split(/\s+/).filter(Boolean)) {
    // a bracket typed against the word before (no space) stays glued to it: its unit carries GLUE
    const lead = () => (overSep ? '' : GLUE) + over + ' ';
    if (!hasJp(word)) { out.push(over ? lead() + word : word); over = ''; continue; }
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
    // what the word before left over (an opening bracket before a typed space) starts this word, the space kept
    if (over && units.length) units[0] = lead() + units[0];
    else if (over) { carry = over + ' ' + carry; if (!overSep) { over = ''; out[out.length - 1] += carry.trimEnd(); carry = ''; } }
    over = '';
    if (carry) {
      // a word that ends in an opening bracket: it goes with the next word; with none, it stays where it was typed
      over = carry;
      overSep = units.length ? '' : ' ';
    }
    if (!units.length) continue;
    // a word that starts with a NO_START character after a typed space joins the unit before it, the space kept (M3)
    const first = [...bare(units[0])][0];
    let from = 0;
    if (out.length && !units[0].startsWith(GLUE) && NO_START.has(first) && isJpChar(first)) { out[out.length - 1] += ' ' + units[0]; from = 1; }
    units.forEach((u, i) => { if (i >= from) out.push(i === 0 || u.startsWith(GLUE) ? u : GLUE + u); });
  }
  if (over) { if (out.length) out[out.length - 1] += overSep + over; else out.push(over); }
  return out;
}

/**
 * A break between two units that reads well (review R32 M1): at a typed space, where Latin meets Japanese, after
 * Japanese punctuation, or where hiragana gives way to kanji or katakana (about where a phrase ends). Any other break
 * inside a run of Japanese is legal (spec 8.11) but cuts a word. Between Latin words every break is a soft one.
 */
export function softBreak(prev: string, next: string): boolean {
  if (!next.startsWith(GLUE)) return true;
  const a = [...bare(prev)].pop() ?? '', b = [...bare(next)][0] ?? '';
  if (isJpChar(a) !== isJpChar(b)) return true;
  if (NO_START.has(a) && !/[ぁ-ゖァ-ヺー々〻ゝゞヽヾ]/.test(a)) return true;
  // the honorific prefix お or ご belongs to the word it starts (お知らせ, ご案内): no phrase ends after it (bundle 14 S3)
  if (/[おご]/.test(a) && /[\u4e00-\u9fff々]/.test(b)) return false;
  return /[ぁ-ゖ]/.test(a) && !/[ぁ-ゖ]/.test(b);
}

/** の before お or ご (展示会の / お知らせ): two words, though both letters are hiragana. Read in a new design's title alone. */
const joinsHonorific = (prev: string, next: string): boolean => bare(prev).endsWith('の') && /^[おご]/.test(bare(next));

/** A phrase of Japanese longer than this is cut into parts of about PHRASE_PART characters (bundle 14 S3). */
export const PHRASE_MAX = 6;
export const PHRASE_PART = 4;
/**
 * The units of `wordsOf` grouped into phrases (review bundle 14 S3): inside a run of Japanese the characters of one
 * phrase (up to a soft break, `softBreak`) are one unit, and a phrase over PHRASE_MAX characters is cut into parts of
 * about PHRASE_PART, where a line may break (8.11). Latin words stay as they are. A unit glued to the one before keeps
 * its GLUE, so `joinWords` gives the text back unchanged. `max`: Infinity in a new design's title (`wholeOf`).
 */
export function phrasesOf(ws: readonly string[], max = PHRASE_MAX): string[] {
  const out: string[] = [];
  let cur: string[] = [];
  const flush = () => {
    if (!cur.length) return;
    const len = cur.reduce((a, w) => a + [...bare(w)].length, 0);
    const parts = len > max ? chunksOf(cur, Math.ceil(len / PHRASE_PART)) : [cur];
    parts.forEach((p, i) => { const t = joinWords(p); out.push(i === 0 ? (p[0].startsWith(GLUE) ? GLUE + t : t) : GLUE + t); });
    cur = [];
  };
  for (const w of ws) {
    if (cur.length && (softBreak(cur[cur.length - 1], w) || (max === Infinity && joinsHonorific(cur[cur.length - 1], w)))) flush();
    cur.push(w);
  }
  flush();
  return out;
}

/** The units of a title that no line of a new design cuts (RSTR-9, item 043): a Latin word, a phrase of Japanese of any length. */
export const wholeOf = (s: string): string[] => phrasesOf(wordsOf(s), Infinity);
/** Lines of one or two Japanese letters, where the text has more than one line (item 042). */
export const shortLines = (lines: readonly string[]): number => (lines.length < 2 ? 0 : lines.filter((l) => { const ch = [...l.replace(/\s/g, '')]; return ch.length < 3 && ch.every(isJpChar); }).length);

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
 * `whole` (a new design): with Japanese, its first phrases as one word and the others uncut.
 * The words of a Brutalist Raw `clash` title (spec 8.3: the longest word alone, huge): a Latin word, or a run of
 * Japanese as one word (cut into units it would give the huge size to one character). Without Japanese, the words.
 */
export function clashWords(s: string, whole = false): string[] {
  if (whole && hasJp(s)) {
    // the title reads in its order: its first words, three letters at least, are the huge one, and the rest stands under it
    const ws = wholeOf(s); let n = 1;
    while (n < ws.length && ws[n].startsWith(GLUE) && [...joinWords(ws.slice(0, n))].length < 3) n++;
    return n < ws.length ? [joinWords(ws.slice(0, n)), ...ws.slice(n)] : [joinWords(ws)];
  }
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

/** The huge word of `clash`: the longest, the first of equals; in a new design with Japanese the first (`clashWords`), so the title reads in its order. */
export const clashLead = (words: string[], title: string, whole: boolean): string => (whole && hasJp(title) ? words[0] ?? '' : words.reduce((a, x) => (bare(x).length > bare(a).length ? x : a), ''));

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
