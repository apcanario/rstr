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
/** `key`: the file that it makes, or none; `big`: that file has the memory for itself. The file can be one that nobody wants any more, so it is not in the list. */
interface Hand { worker: Worker; key: string; big: boolean; id: number; ready: boolean; heard: number; }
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
  private off: boolean;
  private static none = () => typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined';
  /** `script`: the address of the app's own bundle; `base`: where its fonts are. */
  constructor(private script: string, private base: string, hands = 1, on: boolean = import.meta.env.PROD) { this.hands = Array(hands).fill(null); this.off = !on || Ahead.none(); }

  /** Start one worker before there is anything to make: its fonts take longer than a small file. */
  warm(): void { if (!this.off && !this.hands[0]) this.hire(0); }
  /** The files that the sheet asks for now, in the order in which they are made. Another design than before throws all away. */
  want(list: Want[]): void {
    if (list.length) this.rests = false;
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
    const files = mine.map((k) => this.jobs.get(k)!.done); // before go(): where no worker starts the list is empty after it
    this.go();
    this.look();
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
    return { files, help, release: () => { for (const k of mine) { this.held.splice(this.held.indexOf(k), 1); const j = this.jobs.get(k); if (j) j.at = undefined; } this.want(this.wanted.flatMap((k) => this.jobs.get(k)?.want ?? [])); if (this.rests) this.rest(); } };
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
  private dismiss(i: number): void { const h = this.hands[i]; if (!h) return; const j = this.jobs.get(h.key); if (j?.state === 'runs') j.state = 'waits'; h.worker.terminate(); this.hands[i] = null; }
  private clock: ReturnType<typeof setTimeout> | null = null;
  private none = 0;
  /**
   * While a person waits, once a second: a worker that said nothing for too long is let go, with whatever it makes, and where no
   * worker was ready for some seconds the page gets the files that nobody has begun.
   */
  private look(): void {
    if (this.clock) return;
    this.none = performance.now();
    const again = () => {
      const now = performance.now();
      this.clock = null;
      if (!this.held.length || this.off) return;
      this.hands.forEach((h, i) => {
        if (!h || (h.ready && !h.key) || now - h.heard < (h.big ? SILENT_BIG_MS : SILENT_MS)) return;
        const j = this.jobs.get(h.key);
        this.jobs.delete(h.key);
        this.dismiss(i);
        j?.end(null);
        // the page makes the rest of the tap itself: the next worker can go silent too, and each costs its whole limit
        for (const k of [...this.held]) { const w = this.jobs.get(k); if (w?.state === 'waits') { this.jobs.delete(k); w.end(null); } }
      });
      if (this.hands.some((h) => h?.ready)) this.none = now;
      else if (now - this.none >= START_MS) for (const k of [...this.held]) { const j = this.jobs.get(k); if (j?.state === 'waits') { this.jobs.delete(k); j.end(null); } }
      this.go();
      this.clock = setTimeout(again, 1000);
    };
    this.clock = setTimeout(again, 1000);
  }
  /** The sheet is closed: one worker is enough to be ready for the next time; those that still make the files of a tap go after it. */
  rest(): void { this.rests = true; this.hands.forEach((h, i) => { if (i && h && !this.held.includes(h.key)) this.dismiss(i); }); }
  private rests = false;
  /** A fault in here must not hold a file back: the page makes it then. */
  private go(): void { try { this.give(); } catch { this.fail(); } }
  private give(): void {
    if (this.off) return;
    for (let i = 0; i < this.hands.length; i++) {
      const h = this.hands[i];
      if (h && (h.key || !h.ready)) continue;
      const k = [...this.held, ...this.wanted].find((x) => this.jobs.get(x)?.state === 'waits');
      if (!k) return;
      const j = this.jobs.get(k)!;
      // two at a time for the small sizes; a file of 3x or Print has the memory for itself
      if (this.hands.some((o) => o?.key && (o.big || BIG(j.want)))) return;
      if (!h) { if (i && BIG(j.want)) return; this.hire(i); continue; }
      j.state = 'runs';
      h.key = k; h.big = BIG(j.want); h.id = ++this.ids;
      h.heard = performance.now();
      this.ask(h, { ...j.want, id: h.id, base: this.base });
    }
  }
  private ask(h: Hand, m: Ask): void { try { h.worker.postMessage(m); } catch { this.fail(); } }
  private hire(i: number): void {
    let worker: Worker;
    try { worker = new Worker(this.script, { type: 'module' }); } catch { return this.fail(); }
    const hand: Hand = this.hands[i] = { worker, key: '', big: false, id: 0, ready: false, heard: performance.now() };
    hand.worker.onmessage = (e: MessageEvent<Answer>) => {
      const a = e.data, j = this.jobs.get(hand.key);
      if (this.hands[i] !== hand) return;
      if ('ready' in a) { hand.ready = true; return this.go(); }
      if (a.id !== hand.id) return;
      hand.heard = performance.now();
      if ('at' in a) { j?.at?.(...a.at); return; }
      if (hand.big) this.dismiss(i); else hand.key = ''; // what a big file took stays with its worker for as long as it lives (measured): both go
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
    this.hands.forEach((h) => h?.worker.terminate());
    for (const j of this.jobs.values()) j.end(null);
    this.jobs.clear(); this.wanted = [];
  }
}
