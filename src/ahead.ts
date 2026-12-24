/**
 * Files that are made while the Export sheet is open, before the tap: a browser opens the share sheet only for about 5 s after a
 * tap, and a phone can need longer. They are made in workers, so the page answers a finger meanwhile, the smallest first.
 * What nobody wants any more is stopped. A phone with no such worker makes its files at the tap, as before.
 */
import type { Use } from './engine';
import type { FileKind, Limits } from './engine/export';
import type { Size } from './engine/formats';
import type { Spec } from './engine/spec';

/** One file: all that decides its bytes. `photos`, `logo`: whether each picture is on this phone. */
export interface Want { spec: Spec; /** The files of a person's own font that the page draws with: another version in the store is another font. */ font: string; use: Use; size: Size; bleed: boolean; kind: FileKind; limits: Limits; photos: Record<string, boolean>; logo: boolean; }
/** The first question (`start`) loads the fonts of the app; a worker gets a file only after its answer. */
export type Ask = { id: number; base: string } & (Want | { start: true });
export type Answer = { id: number; at: [number, number] } | { id: number; blob: Blob | null } | { id: number; ready: true };
export const keyOf = (w: Want): string => JSON.stringify([w.spec, w.use, w.font, w.size, w.bleed, w.kind, w.photos, w.logo]);

interface Job { want: Want; done: Promise<Blob | null>; end: (b: Blob | null) => void; at?: (i: number, n: number) => void; state: 'waits' | 'runs' | 'made'; }
const BIG = (w: Want) => w.size === '3x' || w.size === 'print';
/** `key`: the file that it makes, or none. */
interface Hand { worker: Worker; key: string; id: number; ready: boolean; silent?: number; }
/** At a tap no worker is ready for this long (a network that hangs): the page makes the files. ms */
const START_MS = 3000;
/** A worker says nothing for this long while a person waits: it is dead (a phone can end it for want of memory). ms */
const SILENT_MS = 45000, SILENT_BIG_MS = 150000;

export class Ahead {
  private jobs = new Map<string, Job>();
  private hands: (Hand | null)[];
  private wanted: string[] = [];
  private held: string[] = [];
  private ids = 0;
  private off = !import.meta.env.PROD || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined';
  /** `script`: the address of the app's own bundle; `base`: where its fonts are. */
  constructor(private script: string, private base: string, hands = 1) { this.hands = Array(hands).fill(null); }

  /** Start one worker before there is anything to make: its fonts take longer than a small file. */
  warm(): void { if (!this.off && !this.hands[0]) this.hire(0); }
  /** The files that the sheet asks for now, in the order in which they are made. Another design than before throws all away. */
  want(list: Want[]): void {
    this.wanted = this.off ? [] : list.map((w) => this.add(w));
    const design = list[0] && this.designOf(list[0]);
    for (const [k, j] of this.jobs) if (!this.asked(k) && (j.state !== 'made' || (design && this.designOf(j.want) !== design))) this.drop(k, j);
    this.go();
  }
  /** The files of a tap: they are made also when the sheet closes, until `release`. Each is null where the page must make it itself. */
  take(list: Want[], at: (i: number, n: number) => void): { files: Promise<Blob | null>[]; help: () => { i: number; give: (b: Blob | null) => void } | null; release: () => void } {
    if (this.off) return { files: list.map(() => Promise.resolve(null)), help: () => null, release: () => undefined };
    const mine = list.map((w) => this.add(w));
    this.held.push(...mine);
    for (const k of mine) this.jobs.get(k)!.at = at;
    this.go();
    for (const h of this.hands) if (h?.key) this.watch(h);
    const late = setTimeout(() => { if (!this.hands.some((h) => h?.ready)) for (const k of mine) { const j = this.jobs.get(k); if (j?.state === 'waits') { this.jobs.delete(k); j.end(null); } } }, START_MS);
    // the page takes one that no worker has begun, the last first: a worker that still starts holds nobody up. Only a poster with no
    // effect, which is quick: a worker waits for the page's thread at the first draw on each new canvas (Chrome; measured), so a
    // page that draws for seconds would stop them all
    const help = () => {
      let i = mine.length - 1, j = this.jobs.get(mine[i]);
      while (i >= 0 && !(j?.state === 'waits' && !BIG(j.want) && j.want.spec.finish === 'clean')) j = this.jobs.get(mine[--i]);
      if (i < 0 || !j) return null;
      j.state = 'runs';
      return { i, give: (b: Blob | null) => { j!.state = 'made'; j!.end(b); } };
    };
    return { files: mine.map((k) => this.jobs.get(k)!.done), help, release: () => { clearTimeout(late); for (const k of mine) { this.held.splice(this.held.indexOf(k), 1); const j = this.jobs.get(k); if (j) j.at = undefined; } this.want(this.wanted.flatMap((k) => this.jobs.get(k)?.want ?? [])); } };
  }
  /** The design is another one, or gone: nothing of it stays but what a tap waits for. */
  clear(): void { this.wanted = []; for (const [k, j] of this.jobs) if (!this.asked(k)) this.drop(k, j); }

  private designOf = (w: Want) => JSON.stringify({ ...w.spec, format: null });
  private asked = (k: string) => this.wanted.includes(k) || this.held.includes(k);
  private add(want: Want): string {
    const k = keyOf(want);
    if (!this.jobs.has(k)) { let end!: Job['end']; const done = new Promise<Blob | null>((ok) => { end = ok; }); this.jobs.set(k, { want, done, end, state: 'waits' }); }
    return k;
  }
  private drop(k: string, j: Job): void {
    this.jobs.delete(k);
    j.end(null);
    const i = this.hands.findIndex((h) => h?.key === k);
    // a big file that is half made: the worker goes with it, and its memory. A small one is ended sooner than a new worker starts
    if (i >= 0 && j.want.size !== '1x') this.dismiss(i);
  }
  private dismiss(i: number): void { const h = this.hands[i]; if (!h) return; clearTimeout(h.silent); h.worker.terminate(); this.hands[i] = null; }
  /** Dead or not: only while a person waits for it. */
  private watch(h: Hand): void {
    clearTimeout(h.silent);
    const j = this.jobs.get(h.key);
    if (!j || !this.held.includes(h.key)) return;
    h.silent = setTimeout(() => { const i = this.hands.indexOf(h); if (i < 0) return; this.jobs.delete(h.key); this.dismiss(i); j.end(null); this.go(); }, BIG(j.want) ? SILENT_BIG_MS : SILENT_MS) as unknown as number;
  }
  /** The sheet is closed: one worker is enough to be ready for the next time. */
  rest(): void { this.hands.forEach((h, i) => { if (i && h && !this.held.includes(h.key)) this.dismiss(i); }); }
  private go(): void {
    if (this.off) return;
    for (let i = 0; i < this.hands.length; i++) {
      const h = this.hands[i];
      if (h && (h.key || !h.ready)) continue;
      const k = [...this.held, ...this.wanted].find((x) => this.jobs.get(x)?.state === 'waits');
      if (!k) return;
      const j = this.jobs.get(k)!;
      // two at a time for the small sizes; a file of 3x or Print has the memory for itself
      if (i && (BIG(j.want) || this.hands.some((o) => o?.key && BIG(this.jobs.get(o.key)!.want)))) return;
      if (!h) { this.hire(i); continue; }
      j.state = 'runs';
      h.key = k; h.id = ++this.ids;
      this.ask(h, { ...j.want, id: h.id, base: this.base });
      this.watch(h);
    }
  }
  private ask(h: Hand, m: Ask): void { try { h.worker.postMessage(m); } catch { this.fail(); } }
  private hire(i: number): void {
    let worker: Worker;
    try { worker = new Worker(this.script, { type: 'module' }); } catch { return this.fail(); }
    const hand: Hand = this.hands[i] = { worker, key: '', id: 0, ready: false };
    hand.worker.onmessage = (e: MessageEvent<Answer>) => {
      const a = e.data, j = this.jobs.get(hand.key);
      if (this.hands[i] !== hand) return;
      if ('ready' in a) { hand.ready = true; return this.go(); }
      if (a.id !== hand.id) return;
      if ('at' in a) { this.watch(hand); j?.at?.(...a.at); return; }
      clearTimeout(hand.silent);
      hand.key = '';
      // nobody wants it any more: it was small, so it was let run to its end
      if (j) { j.state = 'made'; j.end(a.blob); }
      this.go();
    };
    // it did not start: the browser has no module worker, or the file is not there offline
    hand.worker.onerror = () => { if (this.hands[i] === hand) this.fail(); };
    this.ask(hand, { id: 0, base: this.base, start: true });
  }
  private fail(): void {
    this.off = true;
    this.hands.forEach((h) => { clearTimeout(h?.silent); h?.worker.terminate(); });
    for (const j of this.jobs.values()) j.end(null);
    this.jobs.clear(); this.wanted = [];
  }
}
