import type { Spec } from '../engine/spec';
import { stored } from '../look';
import { BACK_STEPS, pushBack, restore, type Saved } from './state';

/**
 * What a tab starts with. The storage of the phone (`STORE_KEY`) is of all tabs of the app and has the design that was written last;
 * the storage of the tab has this tab's own, and which text of the first it wrote itself last (`sum`).
 */
export const TAB_KEY = stored('rstr.tab.v1');
/** A short sum of a text: the same text or another one. */
export function sumOf(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36) + s.length.toString(36);
}
/** The name of a design among the open tabs (./tabs). */
export const designId = (s: Spec): string => sumOf(JSON.stringify(s));

interface Own { sum?: string; spec?: unknown; }
/** A saved text that can be read and has a design; null for one that is damaged, empty or not there. */
function read(text: string | null): Own | null {
  try { const o = text ? JSON.parse(text) as Own : null; return o && typeof o === 'object' && o.spec && typeof o.spec === 'object' && !Array.isArray(o.spec) ? o : null; } catch { return null; }
}
/** The design in the storage when another tab wrote it after this one wrote last: then it matters if a tab still has it open. */
export function othersDesign(raw: string | null, own: string | null): Spec | null {
  const o = read(own);
  if (!o || !read(raw) || o.sum === sumOf(raw!)) return null;
  const theirs = restore(raw, () => null as never).spec;
  return designId(theirs) === designId(restore(own, () => null as never).spec) ? null : theirs;
}

/**
 * The saved state that this tab goes on with. `open`: a tab that is open has the design of the storage.
 * Then each goes on with its own, and `theirs` is the design that this tab must not write over in silence. Where no tab has it, this
 * one goes on with it, for it was written last; its own design and steps are the steps back from it. `sum`: the text that it goes on from.
 */
export function startWith(raw: string | null, own: string | null, open: boolean, fresh: () => Spec): { saved: Saved; theirs: Spec | null; sum: string | undefined } {
  const all = restore(raw, fresh), o = read(own), base = raw === null ? undefined : sumOf(raw);
  if (!o) return { saved: all, theirs: null, sum: base };
  const mine = restore(own, () => all.spec), theirs = othersDesign(raw, own), { kept, gone } = all;
  if (!theirs || open) return { saved: { ...mine, kept, ...(gone ? { gone } : {}) }, theirs, sum: o.sum };
  return { saved: { ...all, back: [...mine.back, mine.spec].reduce(stepOnce, all.back) }, theirs: null, sum: base };
}
/** A step more, but for a design that is a step already. */
const stepOnce = (back: Spec[], s: Spec): Spec[] => (back.some((x) => designId(x) === designId(s)) ? back : pushBack(back, s));
/** The steps with a design under the last one: this tab wrote over it, and the tab that had it is gone. */
export const stepUnder = (back: Spec[], s: Spec): Spec[] => (back.some((x) => designId(x) === designId(s)) ? back : [...back.slice(0, -1), s, ...back.slice(-1)].slice(-BACK_STEPS));
