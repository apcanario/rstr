/**
 * Where logos live on the phone (spec 8.10, R31): IndexedDB, beside the photos (the same database, a store of its own),
 * one record per id: the cleaned SVG text, or the PNG. The spec holds only the id. Nothing here sends anything anywhere.
 * Logos no design refers to any more (current, Back, Kept) are deleted (`pruneLogos`).
 */
import { decodePng, importLogo, svgLogo } from './engine/logoload';
import { logoOf, registerLogo } from './engine/logo';
import { open, LOGO_STORE } from './photos';

function tx<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then((d) => new Promise<T>((ok, no) => {
    const t = d.transaction(LOGO_STORE, mode), q = f(t.objectStore(LOGO_STORE));
    t.oncomplete = () => ok(q.result);
    t.onerror = t.onabort = () => no(t.error);
  }));
}
function newId(): string {
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  return 'l' + Date.now().toString(36) + a[0].toString(36) + a[1].toString(36);
}
type Rec = { id: string; kind: 'svg'; text: string } | { id: string; kind: 'png'; blob: Blob; w: number; h: number };
const decode = (r: Rec) => (r.kind === 'svg' ? Promise.resolve(svgLogo(r.id, r.text)) : decodePng(r.id, r.blob));

const fresh = new Set<string>();
const loading = new Map<string, Promise<boolean>>();

/** Import a file from the phone: cleaned or kept as spec 8.10 says, stored, decoded and registered. Returns its id. */
export async function addLogo(file: Blob): Promise<string> {
  const f = await importLogo(file);
  const id = newId();
  const rec: Rec = f.kind === 'svg' ? { id, kind: 'svg', text: f.text } : { id, kind: 'png', blob: f.blob, w: f.w, h: f.h };
  registerLogo(await decode(rec));
  fresh.add(id);
  await tx('readwrite', (s) => s.put({ ...rec, added: Date.now() }));
  return id;
}

/** Make a logo ready to draw: true if it is, false if it is not on this phone. */
export function ensureLogo(id: string | null | undefined): Promise<boolean> {
  if (!id) return Promise.resolve(false);
  if (logoOf(id)) return Promise.resolve(true);
  let p = loading.get(id);
  if (!p) {
    p = tx<Rec | undefined>('readonly', (s) => s.get(id))
      .then(async (rec) => { if (!rec) return false; registerLogo(await decode(rec)); return true; })
      .catch(() => false)
      .finally(() => loading.delete(id));
    loading.set(id, p);
  }
  return p;
}

export const storedLogos = (): Promise<string[]> => tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys()).then((k) => k.map(String)).catch(() => []);

/** Delete stored logos no design refers to (`used`), except those added in this session. */
export async function pruneLogos(used: Set<string>): Promise<void> {
  for (const id of await storedLogos()) if (!used.has(id) && !fresh.has(id)) await tx('readwrite', (s) => s.delete(id)).catch(() => undefined);
}
