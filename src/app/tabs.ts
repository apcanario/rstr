/** Whether the app is open in another tab: photos and logos that only that tab uses are not cleared away then (item 143). */
const NAME = 'rstr-open';
/** This tab says that it is open, until it closes. */
export function sayOpen(): void {
  navigator.locks?.request(NAME, { mode: 'shared' }, () => new Promise(() => undefined)).catch(() => undefined);
}
/** Whether a tab says so, asked before this one does. False where the browser cannot tell. */
export async function someOpen(): Promise<boolean> {
  try { return ((await navigator.locks.query()).held ?? []).some((l) => l.name === NAME); } catch { return false; }
}
/** True when no other tab says so; true too where the browser cannot tell (Safari before 15.4), as it was before. */
export async function alone(): Promise<boolean> {
  try { return ((await navigator.locks.query()).held ?? []).filter((l) => l.name === NAME).length < 2; } catch { return true; }
}
