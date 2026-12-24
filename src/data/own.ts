/**
 * The font families that a person brought (spec 6.1), as layout and the pickers know them: names, weights and letters. The
 * files are kept by src/ownfonts.ts. A design holds only the name, `pick.pairing: "own:<family>"`; the type seed never
 * draws one (it would change every design that is already made), so a design reads the same on a phone that has no font.
 */
export interface OwnFace { /** The phone refused to keep the file: it goes when the app closes. */ visit?: boolean; weight: number; italic: boolean; variable: boolean; cover: number[]; /** A short sum of the file's bytes. */ sum: string; }
export interface OwnFamily { name: string; faces: OwnFace[]; /** The name the browser knows it by: a family of a built-in name, or a new file, is never mixed with another. */ css: string; }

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

export function setOwnFaces(faces: readonly (OwnFace & { family: string })[]): void {
  const out: { name: string; faces: OwnFace[] }[] = [];
  for (const { family, ...f } of faces) {
    const g = out.find((x) => same(x.name, family)) ?? out[out.push({ name: family, faces: [] }) - 1];
    g.faces.push(f);
  }
  list = out.map(({ name, faces }) => {
    faces.sort((a, b) => a.weight - b.weight || Number(a.italic) - Number(b.italic));
    return { name, faces, css: `${CSS}${name} ${[...faces.map((f) => f.sum).join()].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0}` };
  });
}

/** The face nearest a weight, upright before italic; of two as near, the heavier. */
export const nearest = (F: OwnFamily, weight: number): OwnFace => {
  const up = F.faces.filter((f) => !f.italic), from = up.length ? up : F.faces;
  return from.reduce((a, b) => (Math.abs(b.weight - weight) <= Math.abs(a.weight - weight) ? b : a));
};
/** The weights its title can take: the upright ones, or those of a family that is italic only. */
export const ownWeights = (F: OwnFamily): number[] => {
  const up = F.faces.filter((f) => !f.italic);
  return (up.length ? up : F.faces).map((f) => f.weight);
};
/** A person's font belongs to no style: a design keeps it where a new style drops the pairing picked of the old one. */
export const keepOwn = (id: string | null): string | null => (ownName(id) ? id : null);

/** The files of the own font that a pairing draws with, in one word; empty for any other pairing. */
export const fontFiles = (pairing: string | null | undefined): string => (ownFamily(ownName(pairing ?? null) ?? '')?.faces ?? []).map((f) => `${f.weight}${f.italic ? 'i' : ''} ${f.sum}`).sort().join();
