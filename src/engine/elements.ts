/**
 * The Elements filter (spec 8.0, row R24): `pick.elements` is null or a list of graphic ids of the style's list; with a
 * list, the first, second and third graphic are drawn only from it. Data and small pure functions: the graphics parts
 * read `allowedOf`, the Look tab's family tiles and the Advanced Graphic tab's switches write through `toggleFamily` and
 * `toggleElement`. Nothing here knows a style; the style's list is passed in.
 */
export interface Family { id: string; label: string; members: readonly string[]; }

/** The families of spec 8.0, in order; `lattice` is Swiss's grid. R26 puts Brutalist's own four where they read: hazard
 * stripes with the lines, cells and the placeholder with the shapes, the burst with the signs. Whatever else a style lists goes in `more`. */
export const FAMILIES: readonly Family[] = [
  { id: 'lines', label: 'Lines', members: ['lines', 'rules', 'bars', 'steps', 'rays', 'moire', 'hazard', 'elbow', 'struts', 'zigzag'] },
  { id: 'dots', label: 'Dots', members: ['dots', 'gradgrid', 'relief'] },
  { id: 'topo', label: 'Topo', members: ['topo', 'ridges', 'flow', 'sections', 'waves'] },
  { id: 'circles', label: 'Circles', members: ['disc', 'rings', 'arcs', 'quarter', 'scallop'] },
  { id: 'shapes', label: 'Shapes', members: ['blocks', 'squares', 'tri', 'shade', 'overprint', 'grid', 'lattice', 'cells', 'placeholder', 'trio', 'partition', 'planes', 'wedge', 'ziggurat'] },
  { id: 'signs', label: 'Signs', members: ['numeral', 'arrow', 'crosshairs', 'burst'] },
];
export const MORE: Family = { id: 'more', label: 'More', members: [] };

/** The families a style's list fills, each with the members the style lists, and `More` for the rest. */
export function familiesOf(list: readonly string[]): Family[] {
  const out: Family[] = [];
  for (const f of FAMILIES) { const m = f.members.filter((x) => list.includes(x)); if (m.length) out.push({ ...f, members: m }); }
  const rest = list.filter((x) => !FAMILIES.some((f) => f.members.includes(x)));
  if (rest.length) out.push({ ...MORE, members: rest });
  return out;
}

/**
 * What the Elements filter switches for a graphics part: its list without the graphics a layout always fixes (review
 * R24 M1: Vaporwave's horizon glow), which no filter removes, so they have no switch or tile.
 */
export const filterable = (part: { vocab: readonly string[]; fixed?: readonly string[] }): string[] => part.vocab.filter((x) => !part.fixed?.includes(x));

/** What may be drawn: the whole list with no filter, else the list's members the filter names (spec 8.0). */
export const allowedOf = (elements: readonly string[] | null | undefined, list: readonly string[]): string[] =>
  elements ? list.filter((x) => elements.includes(x)) : [...list];

/** A filter that names the whole list is no filter. */
const tidy = (next: string[], list: readonly string[]): string[] | null => (list.every((x) => next.includes(x)) ? null : next);

/**
 * A family tile (spec 8.0, 10.2): with no filter, the tile sets the filter to its family ("only lines"); with one, it
 * switches its members on, or off where all of them are on. A filter left empty, or naming the whole list, is cleared.
 */
export function toggleFamily(elements: readonly string[] | null, fam: Family, list: readonly string[]): string[] | null {
  const m = fam.members.filter((x) => list.includes(x));
  if (!m.length) return elements ? [...elements] : null;
  if (!elements) return tidy(m, list);
  const cur = allowedOf(elements, list);
  if (m.every((x) => cur.includes(x))) { const next = cur.filter((x) => !m.includes(x)); return next.length ? next : null; }
  return tidy([...cur, ...m.filter((x) => !cur.includes(x))], list);
}
/** A family tile is on where a filter is set and names every member the style lists. */
export const familyOn = (elements: readonly string[] | null, fam: Family, list: readonly string[]): boolean =>
  !!elements && fam.members.filter((x) => list.includes(x)).every((x) => elements.includes(x));

/**
 * One graphic's switch (spec 10.3 Graphic, Elements: every graphic of the style, on or off): with no filter every one is
 * on, and switching one off filters to the rest; switching the last one off does nothing.
 */
export function toggleElement(elements: readonly string[] | null, id: string, list: readonly string[]): string[] | null {
  const cur = allowedOf(elements, list);
  if (!list.includes(id)) return elements ? [...elements] : null;
  if (cur.includes(id)) { const next = cur.filter((x) => x !== id); return next.length ? next : elements ? [...elements] : null; }
  return tidy([...cur, id], list);
}
