/**
 * Font loading (spec 6). The core set and the UI face are bundled and loaded at start. Any other face is
 * fetched from Google Fonts on demand, only the faces a pairing names; the service worker (public/sw.js)
 * caches every file fetched, so a pairing used once works offline. An APK build that ran
 * tools/fetch_fonts.py ships fonts/gf/manifest.json, and then every face comes from there instead.
 * A font that a person brought (spec 6.1) is read from the phone's storage (./ownfonts), never fetched.
 * Layout only ever runs with faces this registry reports loaded (see resolvePairing in the engine).
 */
import { CORE_FONTS, UI_FONTS, facesOf, faceKey, isJpKey, jpFacesOf, jpKey, PAIRINGS, weightsOffered, withWeight, type Pairing } from './data/pairings';
import { isOwnCss, ownByCss, type OwnFace } from './data/own';
import { onOwnChange, ownBytes } from './ownfonts';
import { byFamily, cssUrl, jpRules, parseCss, rulesFor, spansOf } from './fontcss';
import { jpAlias, type FontRef, type JpRef } from './engine/scene';

/** Spec 6: how long layout waits for a pairing's fonts before drawing with the style's default. */
export const WAIT_MS = 4000;

type State = 'loaded' | 'failed' | Promise<boolean>;
const faces = new Map<string, State>();
const failedCore: string[] = [];
const listeners = new Set<() => void>();
type Local = Record<string, { file: string; range?: string }[]>;
/** The bundle's Japanese voice slices (spec 8.11, R32: manifest entries marked jp), by face; apart from the Latin files. */
let localJp: Record<string, { file: string; range?: string }[]> = {};
let manifest: Promise<Local | null> | null = null;

/** Where the bundled fonts are. In the worker (./makework) the page says it: there an address is read from the script's place. */
let where: string = import.meta.env.BASE_URL;
export const setFontBase = (url: string): void => { where = url; };
const base = () => where;
/** The fonts of the page, or of the worker that makes files. */
const fontSet: FontFaceSet = typeof document !== 'undefined' ? document.fonts : (globalThis as unknown as { fonts: FontFaceSet }).fonts;
const desc = (f: FontRef, unicodeRange?: string): FontFaceDescriptors => ({ weight: String(f.weight), style: f.italic ? 'italic' : 'normal', ...(unicodeRange ? { unicodeRange } : {}) });
const label = (f: FontRef) => `${f.family} ${f.weight}${f.italic ? ' italic' : ''}`;

export function onFontsChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const changed = () => listeners.forEach((fn) => fn());

/** Loads the bundled core fonts and the UI face. A face that fails does not block the rest; the note names it. */
export function loadCoreFonts(): Promise<void> {
  const all = [...CORE_FONTS, ...UI_FONTS].map((f) => {
    const ref: FontRef = { family: f.family, weight: f.weight, italic: (f as { italic?: boolean }).italic };
    const face = new FontFace(f.family, `url(${base()}fonts/${f.file}) format('woff2')`, desc(ref));
    fontSet.add(face);
    return face.load().then(
      () => { faces.set(faceKey(ref), 'loaded'); },
      () => { faces.set(faceKey(ref), 'failed'); failedCore.push(label(ref)); },
    );
  });
  return Promise.all(all).then(() => { changed(); });
}

/** Core or UI faces that failed to load, for the note. */
export const coreFailures = () => [...failedCore];

export const isKeyLoaded = (key: string) => (isJpKey(key) ? jpKeyLoaded(key) : faces.get(key) === 'loaded');
export const isLoaded = (f: FontRef) => isKeyLoaded(faceKey(f));
/** True when every face the pairing names is loaded, and its Japanese voice covers the design's Japanese (spec 8.11). */
export const available = (p: Pairing) => facesOf(p).every(isLoaded) && jpFacesOf(p).every((j) => jpReady(j, p.jpChars ?? ''));

// ---------------------------------------------------------------------------------------------------------------
// Japanese voices (spec 8.11, R32). A voice's family is served as about 120 slices, each a file covering some
// characters (its unicode-range). Every slice is registered as a face of the voice's own family name (jpAlias), not
// loaded; a design loads only the slices that hold its Japanese characters, so a short title fetches a few small files,
// not the family's several megabytes. Nothing is registered or fetched until a design holds Japanese.

interface Slice { face: FontFace; spans: [number, number][]; state: 'idle' | 'loaded' | 'failed' | Promise<boolean>; family: string; url: string; range?: string; }
const jpRegs = new Map<string, Slice[] | Promise<Slice[] | null> | null>();

/** The slices of a voice's face, registered once: from the APK's bundle if it has them, else from Google Fonts. */
function registerJp(j: JpRef): Promise<Slice[] | null> {
  const key = jpKey(j), have = jpRegs.get(key);
  if (Array.isArray(have)) return Promise.resolve(have);
  if (have instanceof Promise) return have;
  const job = (async (): Promise<Slice[] | null> => {
    await loadManifest();
    let srcs: { url: string; range?: string }[];
    if (localJp[faceKey({ family: j.family, weight: j.weight })]) srcs = localJp[faceKey({ family: j.family, weight: j.weight })].map((x) => ({ url: `${base()}fonts/gf/${x.file}`, range: x.range }));
    else {
      await swReady();
      const res = await fetch(cssUrl(j.family, [{ family: j.family, weight: j.weight }]), { mode: 'cors', credentials: 'omit' });
      if (!res.ok) throw new Error(`fonts css ${res.status}`);
      srcs = jpRules(parseCss(await res.text()), j.weight).map((r) => ({ url: r.url, range: r.unicodeRange }));
    }
    if (!srcs.length) return null;
    return srcs.map(({ url, range }) => ({ face: sliceFace(jpAlias(j), url, range), spans: spansOf(range), state: 'idle' as const, family: jpAlias(j), url, range }));
  })().then((r) => { jpRegs.set(key, r); return r; }, () => { jpRegs.delete(key); return null; });
  jpRegs.set(key, job);
  return job;
}
/** A slice as a face of the voice's alias family, added to the page (not loaded): every weight and style asked for maps to it. */
function sliceFace(family: string, url: string, range?: string): FontFace {
  const face = new FontFace(family, `url(${url}) format('woff2')`, { weight: '1 1000', ...(range ? { unicodeRange: range } : {}) });
  fontSet.add(face);
  return face;
}
const codes = (chars: string) => [...chars].map((c) => c.codePointAt(0)!);
const needed = (sl: Slice[], chars: string) => { const cs = codes(chars); return sl.filter((x) => cs.some((c) => x.spans.some(([a, b]) => a <= c && c <= b))); };
/** The voice's face covers these characters now: every slice that holds one of them is loaded. */
function jpReady(j: JpRef, chars: string): boolean {
  const sl = jpRegs.get(jpKey(j));
  return Array.isArray(sl) && needed(sl, chars).every((x) => x.state === 'loaded');
}
/** A Japanese face as the Scene lists it: registered, with no slice asked for still loading or failed, and one loaded. */
function jpKeyLoaded(key: string): boolean {
  const sl = jpRegs.get(key);
  return Array.isArray(sl) && sl.some((x) => x.state === 'loaded') && sl.every((x) => x.state === 'loaded' || x.state === 'idle');
}
/** Load the slices of a voice's face that hold these characters; true when they are all loaded. */
async function loadJp(j: JpRef, chars: string): Promise<boolean> {
  const sl = await registerJp(j);
  if (!sl) return false;
  const jobs = needed(sl, chars).map((x) => {
    if (x.state === 'loaded') return Promise.resolve(true);
    if (x.state instanceof Promise) return x.state;
    // a slice that failed before is tried again as a new face (a FontFace that failed stays failed): the network may be back
    if (x.state === 'failed') { fontSet.delete(x.face); x.face = sliceFace(x.family, x.url, x.range); }
    const p = x.face.load().then(() => true, () => false).then((ok) => { x.state = ok ? 'loaded' : 'failed'; changed(); return ok; });
    x.state = p;
    return p;
  });
  return (await Promise.all(jobs)).every(Boolean);
}
/** Load every Japanese face the pairing draws with for its characters (spec 8.11). */
const loadJpOf = (p: Pairing): Promise<boolean> => Promise.all(jpFacesOf(p).map((j) => loadJp(j, p.jpChars ?? ''))).then((r) => r.every(Boolean));
/** Tools: load a voice's face for some characters, at most ms; true when loaded. */
export const ensureJp = (j: JpRef, chars: string, ms = WAIT_MS) => Promise.race([loadJp(j, chars), new Promise<boolean>((r) => setTimeout(() => r(false), ms))]);
/** Tools: the Japanese faces registered so far, by key (none until a design holds Japanese). */
export const jpRegistered = () => [...jpRegs.keys()].sort();
/** Families with at least one loaded face. */
export function loadedFamilies(): string[] {
  return [...new Set([...faces.entries()].filter(([, s]) => s === 'loaded').map(([k]) => k.split('|')[0]))];
}

/** The APK's bundled faces (tools/fetch_fonts.py), by face; null in the web app, which has none. */
function loadManifest(): Promise<Local | null> {
  manifest ??= fetch(`${base()}fonts/gf/manifest.json`).then((r) => (r.ok ? r.json() : null)).then(
    (j: { faces?: { family: string; weight: number; italic?: boolean; file: string; range?: string; jp?: boolean }[] } | null) => {
      if (!j?.faces) return null;
      const out: Local = {};
      for (const f of j.faces) ((f.jp ? localJp : out)[faceKey({ family: f.family, weight: f.weight, italic: f.italic })] ??= []).push({ file: f.file, range: f.range || undefined });
      return out;
    },
    () => null,
  );
  return manifest;
}

/**
 * Before the first online fetch, give the service worker a moment to take control, so the file is cached.
 * The grace counts against the 4 s wait, so it is short (review R3 M8); a file fetched before the worker
 * controls the page is simply fetched again, and cached, on its next use.
 */
let sw: Promise<unknown> | null = null;
function swReady(): Promise<unknown> {
  if (!('serviceWorker' in navigator) || navigator.serviceWorker.controller) return Promise.resolve();
  sw ??= Promise.race([
    new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true })),
    new Promise((r) => setTimeout(r, 500)),
  ]);
  return sw;
}

/** Fetch the file (through the service worker and its cache) and add it as a face. */
async function addFace(f: FontRef, url: string, unicodeRange?: string): Promise<void> {
  const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (!res.ok) throw new Error(`font ${res.status}`);
  const face = new FontFace(f.family, await res.arrayBuffer(), desc(f, unicodeRange));
  await face.load();
  fontSet.add(face);
}

/** The faces of a person's own family in the page, to take out when the family goes or changes: one for each span of weights. */
const own = new Map<string, FontFace>();
/** The files that are read now: the weights of one variable font wait for one reading. */
const reading = new Map<string, Promise<FontFace>>();
/** The bytes of a file, read once for all its spans that load at the same time. */
const files = new Map<string, Promise<ArrayBuffer | null>>();
function bytesOf(css: string, x: OwnFace): Promise<ArrayBuffer | null> {
  const key = `${css}|${x.file}|${x.italic}|${x.sum}`, job = files.get(key) ?? ownBytes(css, x).finally(() => files.delete(key));
  files.set(key, job);
  return job;
}
async function loadOwnFamily(css: string, want: FontRef[]): Promise<void> {
  for (const f of want) {
    const x = ownByCss(css)?.faces.find((o) => o.weight === f.weight && o.italic === !!f.italic);
    if (!x) throw new Error('not on this phone');
    const [lo, hi] = x.span, key = `${css}|${lo} ${hi}|${x.italic}`;
    if (own.has(key)) continue;
    const job = reading.get(key) ?? bytesOf(css, x).then((bytes) => {
      if (!bytes) throw new Error('not on this phone');
      return new FontFace(css, bytes, { ...desc(f), weight: lo === hi ? `${lo}` : `${lo} ${hi}` }).load();
    }).finally(() => reading.delete(key));
    reading.set(key, job);
    const face = await job;
    // the family can be taken away, or get another file, while this one is read
    if (!ownByCss(css)) throw new Error('gone');
    if (own.has(key)) continue;   // another weight of the span put it in, or taken away and added again meanwhile: the first one is in
    fontSet.add(face);
    own.set(key, face);
  }
}
onOwnChange(() => {
  const gone = (k: string) => { const css = k.split('|')[0]; return isOwnCss(css) && !ownByCss(css); };
  for (const k of [...faces.keys()].filter(gone)) faces.delete(k);
  for (const [k, face] of [...own]) if (gone(k)) { fontSet.delete(face); own.delete(k); }
});

/** Fetch the faces of one family, from the APK's bundle if it has them, else from Google Fonts. */
async function loadFamily(family: string, want: FontRef[]): Promise<void> {
  if (isOwnCss(family)) return loadOwnFamily(family, want);
  const local = await loadManifest();
  if (local && want.every((f) => local[faceKey(f)])) {
    await Promise.all(want.flatMap((f) => local[faceKey(f)].map((x) => addFace(f, `${base()}fonts/gf/${x.file}`, x.range))));
    return;
  }
  await swReady();
  const res = await fetch(cssUrl(family, want), { mode: 'cors', credentials: 'omit' });
  if (!res.ok) throw new Error(`fonts css ${res.status}`);
  const rules = rulesFor(parseCss(await res.text()), want);
  for (const f of want) if (!rules.some((r) => r.face === f)) throw new Error('no face for ' + label(f));
  await Promise.all(rules.map(({ face, rule }) => addFace(face, rule.url, rule.unicodeRange)));
}

/** Start loading every face of the pairing not yet loaded (once per face); resolves true when all are loaded. */
function load(p: Pairing): Promise<boolean> {
  // every weight of a person's own family at once: each style takes another weight of it, and a tile of a style does not wait
  const all = new Map(facesOf(p).flatMap((f): FontRef[] => [f, ...(ownByCss(f.family)?.faces ?? []).map((x) => ({ family: f.family, weight: x.weight, italic: x.italic }))]).map((f) => [faceKey(f), f]));
  const need = [...all.values()].filter((f) => faces.get(faceKey(f)) !== 'loaded');
  if (!need.length) return Promise.resolve(true);
  const jobs: Promise<boolean>[] = [];
  const fresh: FontRef[] = [];
  for (const f of need) {
    const s = faces.get(faceKey(f));
    if (s instanceof Promise) jobs.push(s);
    else fresh.push(f);   // never tried, or failed before (retry: the network may be back)
  }
  // one job for a family, and one for each face of a person's own: a lost file takes no other with it
  for (const [family, fs] of [...byFamily(fresh)].flatMap(([k, l]): [string, FontRef[]][] => (isOwnCss(k) ? l.map((f) => [k, [f]]) : [[k, l]]))) {
    const job = loadFamily(family, fs).then(() => true, () => false).then((ok) => {
      for (const f of fs) faces.set(faceKey(f), ok ? 'loaded' : 'failed');
      changed();
      return ok;
    });
    for (const f of fs) faces.set(faceKey(f), job);
    jobs.push(job);
  }
  return Promise.all(jobs).then((r) => r.every(Boolean) || facesOf(p).every(isLoaded));
}

/**
 * Wait for a pairing's fonts at most `ms`: true if they are all loaded by then. Loading goes on after a
 * timeout, and onFontsChange fires when it ends, so the caller can draw again with the real fonts.
 */
export function ensure(p: Pairing, ms = WAIT_MS): Promise<boolean> {
  if (available(p)) return Promise.resolve(true);
  const both = Promise.all([load(p), loadJpOf(p)]).then((r) => r.every(Boolean));
  return Promise.race([both, new Promise<boolean>((r) => setTimeout(() => r(false), ms))]);
}

export const pairingById = (id: string) => Object.values(PAIRINGS).flat().find((p) => p.id === id);

/** The pairing at every title weight its display family offers (spec 10.3 `type.weight`, R21): the tools' preload. */
export const atEveryWeight = (p: Pairing): Pairing[] => weightsOffered(p.display.family).map((w) => withWeight(p, w));

/** The faces of the bundle (fonts/gf/manifest.json: the APK's, or tools/fetch_fonts.py's in the workspace), by key; null without one. */
export async function bundledFaces(): Promise<string[] | null> {
  const m = await loadManifest();
  return m ? Object.keys(m).sort() : null;
}
