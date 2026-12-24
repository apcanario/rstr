import type { Spec } from '../engine/spec';
import { pushBack, restore, type Saved } from './state';

/**
 * What a tab starts with. The storage of the phone (`STORE_KEY`) is of all tabs of the app and has the design that was written last;
 * the storage of the tab has this tab's own, and which text of the first it wrote itself last (`sum`).
 */
export const TAB_KEY = 'rstr.tab.v1';
/** A short sum of a text: the same text or another one. */
export function sumOf(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36) + s.length.toString(36);
}
interface Own { sum?: unknown; spec?: unknown; }
function ownOf(own: string | null): Own | null {
  try { const o = own ? JSON.parse(own) as Own : null; return o && typeof o === 'object' && o.spec && typeof o.spec === 'object' && !Array.isArray(o.spec) ? o : null; } catch { return null; }
}
/** Whether another tab wrote the storage after this one did: then it matters if that tab is still open. */
export const othersWrote = (raw: string | null, own: string | null): boolean => { const o = ownOf(own); return !!o && raw !== null && o.sum !== sumOf(raw); };

/**
 * The saved state that this tab goes on with, and whether the design in the storage is of another tab. `open`: another tab is open.
 * Two open tabs have a design each. A tab that starts alone goes on with what was written last; its own is one step back, not lost.
 */
export function startWith(raw: string | null, own: string | null, open: boolean, fresh: () => Spec): { saved: Saved; theirs: boolean } {
  const all = restore(raw, fresh);
  if (!ownOf(own)) return { saved: all, theirs: false };
  const mine = restore(own, () => all.spec), theirs = othersWrote(raw, own), { kept, gone } = all;
  if (!theirs || open) return { saved: { ...mine, kept, ...(gone ? { gone } : {}) }, theirs };
  const has = [all.spec, ...all.back].some((s) => JSON.stringify(s) === JSON.stringify(mine.spec));
  return { saved: has ? all : { ...all, back: pushBack(all.back, mine.spec) }, theirs: false };
}
