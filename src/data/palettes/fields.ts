/** Tiles' fields (spec 5, 8.12, R38): read from a palette's forms, for the style and for the library's picker. */
import { contrast } from '../../engine/colour';
import type { Palette } from './types';

/**
 * A form's fields (spec 5): its own `fields`, or for a library palette (5.1) the colours of its completed roles that
 * are not its ground and on which ink or ground reaches 4.5:1, at most two of them taking ground.
 */
export function fieldsOfForm(F: { ground: string; ink: string; accent: string; accent2?: string; accent3?: string; fields?: string[] }): string[] {
  if (F.fields?.length) return F.fields;
  const out: string[] = [];
  let g = 0;
  for (const c of [F.accent, F.accent2, F.accent3, F.ink]) {
    if (!c || out.some((x) => x.toLowerCase() === c.toLowerCase()) || c.toLowerCase() === F.ground.toLowerCase()) continue;
    const t = textOn(F, c);
    if (!t) continue;
    if (t === F.ground) { if (g >= 2) continue; g++; }
    out.push(c);
  }
  return out;
}
/** The text colour of a field (spec 5): ink where ink reaches 4.5:1 on it, else ground where that does; null where neither. */
export function textOn(F: { ground: string; ink: string }, field: string): string | null {
  if (field.toLowerCase() === F.ground.toLowerCase()) return F.ink;
  if (contrast(F.ink, field) >= 4.5) return F.ink;
  if (contrast(F.ground, field) >= 4.5) return F.ground;
  return null;
}
/** A library palette serves Tiles (spec 8.12) where its completed roles give four fields or more, in both forms. */
// (the paper counts as one of the four, as spec 5 counts it as one more field: three fields besides it)
export const servesTiles = (p: Palette) => fieldsOfForm(p.light).length >= 3 && fieldsOfForm(p.dark).length >= 3;

