/**
 * The font families that a person brought (spec 6.1), as layout and the pickers know them: names, weights and letters. The
 * files are kept by src/ownfonts.ts. A design holds only the name, `pick.pairing: "own:<family>"`; the type seed never
 * draws one (it would change every design that is already made), so a design reads the same on a phone that has no font.
 */
export interface OwnFile { /** The phone refused to keep the file: it goes when the app closes. */ visit?: boolean; /** Of a variable font: its default. */ weight: number; italic: boolean; variable: boolean; /** The ends of the weight axis of a variable font. */ axis?: [number, number]; cover: number[]; /** A short sum of the file's bytes. */ sum: string; }
/** One weight that a family draws in. `file`: the weight of the file that it comes from; `span`: the weights beside it that come from the same file, first and last. */
export interface OwnFace extends OwnFile { file: number; span: [number, number]; }
export interface OwnFamily { name: string; files: OwnFile[]; /** Each weight on offer: one of a file, and each one of the axis of a variable font. */ faces: OwnFace[]; /** The name the browser knows it by: a family of a built-in name, or a new file, is never mixed with another. */ css: string; }

/**
 * A name fit for a list, for a design and for a list of families in CSS: no quotes, no marks that split, no hidden or
 * blank characters. What is clean stays as it is, so a name read from a file and the same name in a design are one.
 */
export function cleanName(s: string): string {
  const t = s.replace(/[\p{C}\u2028\u2029\u034f\u115f\u1160\u17b4\u17b5\u2800\u3164\ufe00-\ufe0f\uffa0\ufffd"\\|]/gu, '').replace(/\//g, '-').normalize('NFC').replace(/\s+/g, ' ').trim();
  return [...t].slice(0, 48).join('').trim();
}
/** The name in a note under the poster, which has two lines. */
export const shortName = (s: string): string => { const l = [...s]; return l.length > 26 ? `${l.slice(0, 25).join('').trim()}…` : s; };

const PRE = 'own:', CSS = 'rstr-own ';
let list: OwnFamily[] = [];
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export const ownFamilies = (): readonly OwnFamily[] => list;
export const ownFamily = (name: string): OwnFamily | undefined => list.find((f) => same(f.name, name));
export const ownByCss = (css: string): OwnFamily | undefined => list.find((f) => f.css === css);
export const isOwnCss = (css: string): boolean => css.startsWith(CSS);
export const ownId = (name: string): string => PRE + name;
/** The family that a pairing id names, if it names one of a person's. A link can hold any words: they are cleaned as a file's are. */
export const ownName = (id: string | null | undefined): string | null => (id && id.startsWith(PRE) && cleanName(id.slice(PRE.length, 400))) || null;

/** A variable font with more than one weight. */
export const hasAxis = (f: { axis?: [number, number] }): boolean => !!f.axis && f.axis[0] < f.axis[1];
/** The weights that a file has: of an axis its ends, its default and each hundred between them. */
function weightsIn(f: OwnFile): number[] {
  const [lo, hi] = f.axis ?? [f.weight, f.weight], out = new Set([lo, f.weight, hi]);
  for (let w = Math.ceil(lo / 100) * 100; w <= hi; w += 100) out.add(w);
  return [...out];
}
const inOrder = (a: OwnFile, b: OwnFile) => a.weight - b.weight || Number(a.italic) - Number(b.italic);
/**
 * Each weight once: a file of one weight has that one always, then a variable font its default, and an axis has the others. The browser gets one font for
 * each span, and no weight is in two of them: of two that have it, the browser alone would choose.
 */
function facesIn(files: readonly OwnFile[]): OwnFace[] {
  return [false, true].flatMap((italic) => {
    const mine = files.filter((f) => f.italic === italic), at = new Map(mine.filter((f) => !hasAxis(f)).map((f) => [f.weight, f]));
    for (const f of mine) if (!at.has(f.weight)) at.set(f.weight, f);
    for (const f of mine) for (const w of weightsIn(f)) if (!at.has(w)) at.set(w, f);
    const row = [...at].sort((a, b) => a[0] - b[0]);
    return row.map(([weight, f], i): OwnFace => {
      let a = i, b = i;
      while (row[a - 1]?.[1] === f) a--;
      while (row[b + 1]?.[1] === f) b++;
      return { ...f, weight, file: f.weight, span: [row[a][0], row[b][0]] };
    });
  }).sort(inOrder);
}

export function setOwnFaces(all: readonly (OwnFile & { family: string })[]): void {
  const out: { name: string; files: OwnFile[] }[] = [];
  for (const { family, ...f } of all) {
    const g = out.find((x) => same(x.name, family)) ?? out[out.push({ name: family, files: [] }) - 1];
    g.files.push(f);
  }
  list = out.map(({ name, files }) => {
    files.sort(inOrder);
    return { name, files, faces: facesIn(files), css: `${CSS}${name} ${[...files.map((f) => f.sum + (f.axis ?? '')).join()].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0}` };
  });
}

/**
 * The mark of a design that knows the weights of an axis: each way to set a person's font, or its title weight, writes it. A
 * design from before (25 Dec 2026) has none, and keeps its look: of a variable font it has the default alone, and the
 * title weight does nothing outside Swiss. It belongs to no facet, so Shuffle and a new style keep it.
 */
export const AXES = 'own.axes';
export const knowsAxes = (s: { params: Record<string, unknown> }): boolean => s.params[AXES] === true;

/** The face nearest a weight, upright before italic; of two as near, the heavier. */
export const nearest = <T extends OwnFile>(F: { faces: readonly T[] }, weight: number): T => {
  const up = F.faces.filter((f) => !f.italic), from = up.length ? up : F.faces;
  return from.reduce((a, b) => (Math.abs(b.weight - weight) <= Math.abs(a.weight - weight) ? b : a));
};
/** The weights its title can take: the upright ones, or those of a family that is italic only. */
export const ownWeights = (F: { faces: readonly OwnFile[] }): number[] => {
  const up = F.faces.filter((f) => !f.italic);
  return (up.length ? up : F.faces).map((f) => f.weight);
};
/** A person's font belongs to no style: a design keeps it where a new style drops the pairing picked of the old one. */
export const keepOwn = (id: string | null): string | null => (ownName(id) ? id : null);

/** The files of the own font that a pairing draws with, in one word; empty for any other pairing. */
export const fontFiles = (pairing: string | null | undefined): string => (ownFamily(ownName(pairing ?? null) ?? '')?.files ?? []).map((f) => `${f.weight}${f.italic ? 'i' : ''} ${f.sum}${f.axis ? ` ${f.axis}` : ''}`).sort().join();
