import { stored } from '../look';

/** Whether the app is open in another tab: photos and logos that only that tab uses are not cleared away then (item 143). */
const NAME = stored('rstr-open');
/** This tab says that it is open, until it closes. */
export function sayOpen(): void {
  navigator.locks?.request(NAME, { mode: 'shared' }, () => new Promise(() => undefined)).catch(() => undefined);
}
const DESIGN = stored('rstr-design ');
let has = '', leave: (() => void) | null = null;
/** This tab has this design now (its name: ./start), until it has another one or closes. */
export function sayDesign(id: string): void {
  if (id === has) return;
  has = id;
  const before = leave;
  navigator.locks?.request(DESIGN + id, { mode: 'shared' }, () => { before?.(); return new Promise<void>((ok) => { leave = ok; }); }).catch(() => undefined);
}
/** Whether an open tab has this design. False where the browser cannot tell; `late` where it does not answer. */
export function designOpen(id: string, late: boolean): Promise<boolean> {
  const ask = async () => { try { return ((await navigator.locks.query()).held ?? []).some((l) => l.name === DESIGN + id); } catch { return false; } };
  return Promise.race([ask(), new Promise<boolean>((ok) => { setTimeout(() => ok(late), 1000); })]);
}
/** True when no other tab says so; true too where the browser cannot tell (Safari before 15.4), as it was before. */
export async function alone(): Promise<boolean> {
  try { return ((await navigator.locks.query()).held ?? []).filter((l) => l.name === NAME).length < 2; } catch { return true; }
}
