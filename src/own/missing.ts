/** The letters that a design asks of a person's font and the font does not have (spec 6.1), read off the drawn Scene. */
import { ownByCss, shortName } from '../data/own';
import { covers } from './fontfile';
import { hasJp } from '../engine/japanese';
import type { Scene } from '../engine/scene';

export interface Missing { family: string; letters: string[]; }
/**
 * One entry for each family, letters once each, in the order of the text. A Japanese letter has its own voice (spec 8.11);
 * `typed`: the person's words, so the dots of a shortened line are not taken for a letter of theirs.
 */
export function missingOf(sc: Scene, typed = ''): Missing[] {
  const out = new Map<string, Missing>();
  for (const i of sc.items) {
    const F = i.kind === 'text' ? ownByCss(i.font.family) : undefined, face = i.kind === 'text' ? F?.faces.find((f) => f.weight === i.font.weight && f.italic === !!i.font.italic) : undefined;
    if (!F || !face || i.kind !== 'text') continue;
    for (const c of i.runs.map((r) => r.s).join('').normalize('NFC')) {
      if (/[\s\p{C}\p{M}]/u.test(c) || hasJp(c) || (c === '…' && !typed.includes(c)) || covers(face.cover, c)) continue;
      const m = out.get(F.css) ?? { family: F.name, letters: [] };
      if (!m.letters.includes(c)) m.letters.push(c);
      out.set(F.css, m);
    }
  }
  return [...out.values()];
}
/** As the note under the poster says it: eight letters at the most, then how many more. */
export const missingWords = (m: Missing): string => `No ${m.letters.slice(0, 8).join(' ')}${m.letters.length > 8 ? ` and ${m.letters.length - 8} more` : ''} in ${shortName(m.family)}: another font draws ${m.letters.length === 1 ? 'it' : 'them'}`;
