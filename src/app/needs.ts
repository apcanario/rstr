/**
 * The pictures (photos and logos) that each tab needs, in a small database of all tabs. The design and the steps of a tab are in its own
 * storage, which no other tab can read, and a tab that the phone put away holds no lock (item 154). So the names are here, and
 * the clean-up of another tab leaves those pictures alone. A tab that was closed looks the same as one that was put away, so a
 * row goes `KEEP` after the tab was last used. Not in the storage of the design: that has one key (review bundle 4 M6).
 */
import { stored } from '../look';

const DB = stored('rstr-tabs'), STORE = 'needs', NAMED = stored('rstr.tab.name'), LEFT = stored('rstr.tab.left'), KEEP = 90 * 86_400_000;
/** The pictures that were on the phone when the app first had such rows: each can be of a tab that was put away before, also one that an open tab has too. */
const BEFORE = 'before';
interface Row { name: string; at: number; ids: string[]; }

function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'name' }); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; r.result.onclose = () => { db = null; }; ok(r.result); };
    r.onerror = r.onblocked = () => { db = null; no(r.error ?? new Error('blocked')); };
  });
}
let db: Promise<IDBDatabase> | null = null;
async function rows<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const d = await (db ??= open());
  return new Promise<T>((ok, no) => {
    const t = d.transaction(STORE, mode), q = f(t.objectStore(STORE));
    t.oncomplete = () => ok(q.result as T);
    t.onerror = t.onabort = () => no(t.error);
  });
}

/** Whether no open tab has this name. False where the browser does not answer; true where it has no locks. */
function free(tab: string): Promise<boolean> {
  if (!navigator.locks) return Promise.resolve(true);
  return Promise.race([
    navigator.locks.request(stored(`rstr-tab ${tab}`), { ifAvailable: true }, (lock) => !!lock).catch(() => false),
    new Promise<boolean>((ok) => { setTimeout(() => ok(false), 1000); }),
  ]);
}
let name = '', last: string | null = null, need: string[] | null = null;
/**
 * A new name at each start, so no two tabs ever have one row: a copy of a tab has a copy of its storage, and nothing tells it from
 * the tab itself. The row of the start before stays, for it can be the row of the tab that this one is a copy of, and goes `KEEP` after
 * it was written. Only a reload is the same tab for sure, and only where the page said at its end, a moment ago, that it goes (LEFT): a copy
 * can be reloaded too before the app ever ran in it. That start takes the row of the one before with it (`write`).
 */
function begin(): void {
  // not from the numbers that make a design: a name moves no seed
  name = crypto.randomUUID?.() ?? `${performance.timeOrigin}-${performance.now()}`;
  navigator.locks?.request(stored(`rstr-tab ${name}`), { mode: 'shared' }, () => new Promise(() => undefined)).catch(() => undefined);
  try {
    const was = sessionStorage.getItem(NAMED);
    sessionStorage.setItem(NAMED, name);
    // the page that is reloaded ends after the reload has begun; one that was left before, and copied, ended earlier. The wall clock on both sides:
    // `timeOrigin` can lag behind it by the time that the phone slept
    const [who, at] = (sessionStorage.getItem(LEFT) ?? '').split(' ');
    sessionStorage.removeItem(LEFT);
    const how = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
    if (how === 'reload' && who === was && Number(at) > Date.now() - performance.now() - 500) last = was;
    addEventListener('pagehide', () => { try { sessionStorage.setItem(LEFT, `${name} ${Date.now()}`); } catch { /* full: the row goes with its time */ } });
  } catch { /* blocked: the rows go with their time */ }
}
async function write(): Promise<void> {
  if (!need) return;
  const row: Row = { name, at: Date.now(), ids: need };
  const put = () => rows('readwrite', (s) => (row.ids.length ? s.put(row) : s.delete(name)));
  const mine = db ??= open();
  try { await put(); } catch {
    // once more on a new connection: the browser can close one
    void mine.then((d) => d.close(), () => undefined);
    if (db === mine) db = null;
    // a newer list is on its way: that write does the rest
    if (row.ids !== need) return;
    await put();
  }
  // what this tab needs is written: now the row of the start before can go
  const old = last;
  last = null;
  if (old && await free(old)) await rows('readwrite', (s) => s.delete(old));
}
/** This tab needs these pictures now: those of its design and of its steps. */
export function sayNeeds(ids: Iterable<string>): void {
  const next = [...new Set(ids)], say = () => { write().catch(() => undefined); };
  // a design without a picture is most of them: then nothing is written at each change
  if (need && next.join() === need.join()) return;
  if (!need) { begin(); document.addEventListener('visibilitychange', () => { if (document.hidden) say(); }); }
  need = next;
  say();
}
/** Once on each phone: `stored`, every picture that is there, is kept for the tabs of before. At the start, so that a new one is not among them. */
export async function before(stored: () => Promise<string[]>): Promise<void> {
  if (await rows<Row | undefined>('readonly', (s) => s.get(BEFORE))) return;
  const row: Row = { name: BEFORE, at: Date.now(), ids: await stored() };
  await rows('readwrite', (s) => s.put(row));
}
/** The pictures that a tab needs, open or not. */
export async function needed(stored: () => Promise<string[]>): Promise<Set<string>> {
  await before(stored);
  const out = new Set<string>(), d = await (db ??= open());
  // read and tidied in one transaction, so that no row that a tab writes meanwhile is lost
  return new Promise((ok, no) => {
    const t = d.transaction(STORE, 'readwrite'), q = t.objectStore(STORE).openCursor(), now = Date.now();
    q.onsuccess = () => {
      const c = q.result;
      if (!c) return;
      const row = c.value as Row;
      // written while the clock was ahead: its time begins now
      if (row.at > now) c.update({ ...row, at: now });
      if (now - row.at < KEEP) for (const id of row.ids) out.add(id);
      // the row of before stays, empty, so that it is written once only
      else if (row.name === BEFORE) c.update({ ...row, at: now, ids: [] });
      else c.delete();
      c.continue();
    };
    t.oncomplete = () => ok(out);
    t.onerror = t.onabort = () => no(t.error);
  });
}
