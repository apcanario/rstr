/**
 * Where a person's own fonts live on the phone (spec 6.1): IndexedDB, a database of its own beside the photos' (no change
 * of version there, so no older tab is in the way). One record for each face, the file's bytes apart from what was read
 * from it: the list is read at the start, the bytes only when a design draws with them. Nothing here sends anything
 * anywhere. A phone that refuses the storage keeps the font for this visit, and the app says so.
 */
import { cleanName, hasAxis, ownByCss, ownFamily, setOwnFaces, type OwnFace, type OwnFile } from './data/own';
import { stored } from './look';
import { FontRefused, MAX_BYTES, readFont, type Refusal } from './own/fontfile';

type Face = OwnFile & { family: string; id: string };
const DB = stored('rstr-fonts'), FACES = 'faces', BYTES = 'bytes';
/** How long the start waits for the list: a phone whose storage hangs still opens the app. */
const START_MS = 2000;
/** How long one write may take before the font counts as not kept. */
const WRITE_MS = 10000;
/** The storage did not answer the last time: the next wait is short, so an add does not stand still for each file. */
let mute = false;

let db: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  db ??= new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(FACES, { keyPath: 'id' }); r.result.createObjectStore(BYTES); };
    r.onsuccess = () => { r.result.onversionchange = r.result.onclose = () => { r.result.close(); db = null; }; ok(r.result); };
    r.onerror = r.onblocked = () => { db = null; no(r.error); };
  });
  db.catch(() => { db = null; });
  return db;
}
function tx<T>(mode: IDBTransactionMode, f: (faces: IDBObjectStore, bytes: IDBObjectStore) => IDBRequest<T>, ms = WRITE_MS): Promise<T> {
  let done = false;
  return Promise.race([new Promise<never>((_, no) => setTimeout(() => { if (!done) mute = true; no(new Error('the storage does not answer')); }, mute ? 500 : ms)), open().then((d) => new Promise<T>((ok, no) => {
    const t = d.transaction([FACES, BYTES], mode), q = f(t.objectStore(FACES), t.objectStore(BYTES));
    t.oncomplete = () => { mute = false; ok(q.result); };
    t.onerror = t.onabort = () => no(t.error);
  })).finally(() => { done = true; })]);
}

const listeners = new Set<() => void>();
export const onOwnChange = (fn: () => void): (() => void) => { listeners.add(fn); return () => listeners.delete(fn); };
let faces: Face[] = [];
/** The files that the phone refused to keep, for this visit. */
const visit = new Map<string, ArrayBuffer>();
function put(next: Face[]): void { faces = next; setOwnFaces(next); listeners.forEach((f) => f()); }

/** The place of a file: one for each family, weight and slope; a variable font has its own, so the file of its default weight does not take it away. */
const slot = (f: { family: string; weight: number; italic: boolean; axis?: [number, number] }) => `${f.family.toLowerCase()}|${f.weight}|${f.italic ? 'i' : 'n'}${hasAxis(f) ? '|v' : ''}`;
/** FNV-1a over the bytes, and their number: a new version of a file is another font to the browser and to every cache. */
function sumOf(b: Uint8Array): string {
  let h = 2166136261;
  for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619);
  return (h >>> 0).toString(36) + b.length.toString(36);
}

/** Files that are made now draw with the fonts as they were at the tap: what changes the list waits for the last of them. */
let making = 0;
const waiting: (() => void)[] = [];
export function holdOwnFonts(): () => void {
  making++;
  return () => { if (--making === 0) for (const go of waiting.splice(0)) go(); };
}
const quiet = (): Promise<void> => (making ? new Promise((ok) => { waiting.push(ok); }) : Promise.resolve());

/** Take the list from the store again: another tab can have changed it. What is here for this visit alone stays. */
export const syncOwnFonts = (): Promise<void> => sync();
async function sync(): Promise<void> {
  await quiet();
  const all = await tx<Face[]>('readonly', (f) => f.getAll(), START_MS).catch(() => null);
  if (!all) return;
  const next = [...all.filter((f) => !visit.has(f.id)), ...faces.filter((f) => visit.has(f.id))], of = (l: Face[]) => l.map((f) => `${f.id} ${f.sum} ${f.axis ?? ''}`).sort().join();
  if (of(next) !== of(faces)) put(next);
}
/** The list of the kept fonts, read at the start and when the app comes to the front again. */
export function loadOwnFonts(): Promise<void> {
  const read = () => sync().then(() => { void readAxes(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void read(); });
  return read();
}
/** A variable font that a version before kept says nothing of its axis: its file is read again, one time. */
async function readAxes(): Promise<void> {
  for (const f of faces.filter((x) => x.variable && !x.axis)) {
    const b = await tx<ArrayBuffer | undefined>('readonly', (_, y) => y.get(f.id)).catch(() => undefined);
    const axis = b && (await readFont(new Uint8Array(b), f.family, brotliWords).catch(() => null))?.axis;
    if (!axis || sumOf(new Uint8Array(b)) !== f.sum) continue;
    const it = (x?: Face) => !!x && x.id === f.id && x.sum === f.sum;
    await quiet();
    // it moves to the place of a variable font; where the phone does not write it, the next start tries again
    await tx('readwrite', (s, y) => {
      const q = s.get(f.id) as IDBRequest<Face | undefined>;
      q.onsuccess = () => { if (!it(q.result)) return; const id = slot({ ...f, axis }); s.delete(f.id); y.delete(f.id); s.put({ ...q.result, axis, id }); y.put(b, id); };
      return q;
    }).then(sync, () => undefined);
  }
}

/** The Brotli dictionary, for a WOFF2 alone. The service worker keeps it, as each file of the app. */
let words: Promise<Uint8Array> | null = null;
export function brotliWords(): Promise<Uint8Array> {
  words ??= fetch(`${import.meta.env.BASE_URL}fonts/brotli-words.bin`).then(async (r) => { if (!r.ok) throw new Error('no words'); return new Uint8Array(await r.arrayBuffer()); });
  words.catch(() => { words = null; });
  return words;
}

export interface Added { family: string; weight: number; italic: boolean; replaced: boolean; }
/** `offline`: a WOFF2 whose dictionary could not be fetched. */
export interface AddResult { added: Added[]; refused: { file: string; why: Refusal | 'offline' }[]; kept: boolean; }

/** Take font files from the phone: each one is read, tried in the browser, kept and listed. A file refused stops no other. */
export async function addFonts(files: readonly File[]): Promise<AddResult> {
  const out: AddResult = { added: [], refused: [], kept: true };
  await sync();
  for (const file of files) {
    try {
      if (file.size > MAX_BYTES) throw new FontRefused('large');
      await quiet();
      const buf = await file.arrayBuffer().catch(() => { throw new FontRefused('damaged'); }), b = new Uint8Array(buf);
      let offline = false;
      const info = await readFont(b, file.name, () => brotliWords().catch((e) => { offline = true; throw e; })).catch((e) => { if (offline) return null; throw e; });
      if (!info) { out.refused.push({ file: cleanName(file.name), why: 'offline' }); continue; }
      // the browser has the last word on whether it can draw with the file
      await new FontFace('rstr-try', buf.slice(0)).load().catch(() => { throw new FontRefused('damaged'); });
      const family = ownFamily(info.family)?.name ?? info.family;
      const face: Face = { ...info, family, id: slot({ ...info, family }), sum: sumOf(b) };
      await quiet(); // a Save can have begun while the file was read
      const kept = await tx('readwrite', (f, y) => { f.put(face); return y.put(buf, face.id); }).then(() => true, () => false);
      if (kept) visit.delete(face.id); else { visit.set(face.id, buf); face.visit = true; out.kept = false; }
      out.added.push({ family, weight: face.weight, italic: face.italic, replaced: faces.some((f) => f.id === face.id && f.sum !== face.sum) });
      put([...faces.filter((f) => f.id !== face.id), face]);
    } catch (e) { out.refused.push({ file: cleanName(file.name), why: e instanceof FontRefused ? e.why : 'damaged' }); }
  }
  // ask the browser not to clear the store when the phone is short of room; a no changes nothing here
  if (out.added.length && out.kept) navigator.storage?.persist?.().catch(() => undefined);
  return out;
}

/**
 * Take a family away, its files too, also the weights that another tab added. A design that names it falls back, and says
 * so. False when the phone does not let go of the files: then the family stays in the list. It waits for files that are made.
 */
export async function removeFont(name: string): Promise<boolean> {
  await quiet();
  const mine = (f: { family: string }) => f.family.toLowerCase() === name.toLowerCase();
  const gone = await tx('readwrite', (f, b) => {
    const q = f.getAll() as IDBRequest<Face[]>;
    q.onsuccess = () => { for (const x of q.result.filter(mine)) { f.delete(x.id); b.delete(x.id); } };
    return q;
  }).then(() => true, () => false);
  if (!gone && faces.some((f) => mine(f) && !visit.has(f.id))) return false;
  for (const f of faces.filter(mine)) visit.delete(f.id);
  put(faces.filter((f) => !mine(f)));
  return true;
}

/** The file that one face of a family by its CSS name comes from; null when the phone does not have it any more, or has another in its place. */
export async function ownBytes(css: string, of: OwnFace): Promise<ArrayBuffer | null> {
  const F = ownByCss(css), f = F && faces.find((x) => x.family.toLowerCase() === F.name.toLowerCase() && x.weight === of.file && x.italic === of.italic && x.sum === of.sum);
  if (!f) return null;
  const b = visit.get(f.id) ?? (await tx<ArrayBuffer | undefined>('readonly', (_, y) => y.get(f.id)).catch(() => undefined));
  if (b && sumOf(new Uint8Array(b)) === f.sum) return b;
  // another tab has put another file there, or taken it away: the list is read again, and the design is drawn again with it
  void sync();
  return null;
}
