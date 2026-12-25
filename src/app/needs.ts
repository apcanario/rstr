/**
 * The pictures (photos and logos) that each tab needs, in a small database of all tabs. The design and the steps of a tab are in its own
 * storage, which no other tab can read, and a tab that the phone put away holds no lock (item 154). So the names are here, and
 * the clean-up of another tab leaves those pictures alone. A tab that was closed looks the same as one that was put away, so a
 * row goes `KEEP` after the tab was last used. Not in the storage of the design: that has one key (review bundle 4 M6).
 */
const DB = 'rstr-tabs', STORE = 'needs', NAMED = 'rstr.tab.name', KEEP = 90 * 86_400_000;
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

/** The name of this tab, the same after a new start. A tab that was made as a copy of an open one has a copy of its name too, and gets a new one: the lock tells. */
async function claim(): Promise<string> {
  let was: string | null = null;
  try { was = sessionStorage.getItem(NAMED); } catch { /* blocked: a new one */ }
  const take = (id: string) => Promise.race([
    new Promise<boolean>((ok) => {
      if (!navigator.locks) return ok(false);
      navigator.locks.request(`rstr-tab ${id}`, { ifAvailable: true }, (lock) => { ok(!!lock); return lock ? new Promise(() => undefined) : undefined; }).catch(() => ok(false));
    }),
    new Promise<boolean>((ok) => { setTimeout(() => ok(false), 1000); }),
  ]);
  if (was && await take(was)) {
    // a copy of a tab that is put away finds the name free: nothing tells the two apart, so what the name stands for stays in a row
    // of its own too. A reload is the same tab for sure
    const how = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
    if (how !== 'reload') await leave(was).catch(() => undefined);
    return was;
  }
  // not from the numbers that make a design: a name moves no seed
  const id = crypto.randomUUID?.() ?? `${performance.timeOrigin}-${performance.now()}`;
  void take(id);
  try { sessionStorage.setItem(NAMED, id); } catch { /* blocked: a new one at each start */ }
  return id;
}
/** A second row for a tab's pictures, joined with the one it left before. */
async function leave(tab: string): Promise<void> {
  const own = await rows<Row | undefined>('readonly', (s) => s.get(tab)), left = `${tab} left`;
  if (!own?.ids.length) return;
  const was = await rows<Row | undefined>('readonly', (s) => s.get(left));
  const row: Row = { name: left, at: Date.now(), ids: [...new Set([...(was?.ids ?? []), ...own.ids])] };
  await rows('readwrite', (s) => s.put(row));
}
let name = '', need: string[] | null = null, claimed: Promise<void> | null = null;
function write(): void {
  if (!name || !need) return;
  const row: Row = { name, at: Date.now(), ids: need };
  const put = () => rows<unknown>('readwrite', (s) => (row.ids.length ? s.put(row) : s.delete(name)));
  // once more on a new connection: the browser can close one
  put().catch(() => { db = null; return row.ids === need ? put() : undefined; }).catch(() => undefined);
}
/** This tab needs these pictures now: those of its design and of its steps. */
export function sayNeeds(ids: Iterable<string>): void {
  const next = [...new Set(ids)];
  // a design without a picture is most of them: then nothing is written at each change
  if (need && next.join() === need.join()) return;
  if (!need) document.addEventListener('visibilitychange', () => { if (document.hidden) write(); });
  need = next;
  claimed ??= claim().then((id) => { name = id; write(); });
  write();
}
/** Once on each phone: `stored`, every picture that is there, is kept for the tabs of before. At the start, so that a new one is not among them. */
export async function before(stored: () => Promise<string[]>): Promise<void> {
  if (await rows<Row | undefined>('readonly', (s) => s.get(BEFORE))) return;
  const row: Row = { name: BEFORE, at: Date.now(), ids: await stored() };
  await rows('readwrite', (s) => s.put(row));
}
/** The pictures that a tab needs, open or not. */
export async function needed(stored: () => Promise<string[]>): Promise<Set<string>> {
  const now = Date.now(), out = new Set<string>();
  await before(stored);
  for (const row of await rows<Row[]>('readonly', (s) => s.getAll())) {
    // written while the clock was ahead: its time begins now
    if (row.at > now) await rows('readwrite', (s) => s.put({ ...row, at: now }));
    if (now - row.at < KEEP) for (const id of row.ids) out.add(id);
    // the row of before stays, empty, so that it is written once only
    else await rows<unknown>('readwrite', (s) => (row.name === BEFORE ? s.put({ ...row, at: now, ids: [] }) : s.delete(row.name)));
  }
  return out;
}
