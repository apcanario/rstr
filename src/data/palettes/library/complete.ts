/**
 * The palette library's two rules that read colour (spec 5.1): the completion of `accent2`, `accent3` and `gradient`,
 * the same for every style (it takes no style), and the tags, computed in OKLCH from the light form.
 */
import { mixHex, parseHex } from '../../../engine/colour';
import type { Roles } from '../types';
import type { Tag } from './types';

const lin = (c: number) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
/** OKLCH (Björn Ottosson's OKLab, 2020) of a hex colour: L 0 to 1, C, h in degrees. tools/palettes.py has the same. */
export function oklch(hex: string): { L: number; C: number; h: number } {
  const [r, g, b] = parseHex(hex).map(lin);
  const cb = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 1 / 3);
  const l = cb(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = cb(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = cb(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L, C: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
}
/** OKLCH chroma rounded as the tool rounds it, so both order colours alike. */
export const chroma = (hex: string) => Math.round(oklch(hex).C * 1e6) / 1e6;

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** Colours most chromatic first; ties keep their order. */
export const byChroma = (cs: string[]) => cs.map((c, i) => ({ c, i, k: chroma(c) })).sort((a, b) => b.k - a.k || a.i - b.i).map((x) => x.c);

/**
 * A form with the roles a style may need filled by one fixed rule (5.1): `accent2` is the next most chromatic colour
 * after the accent (of the colours that are not ground, ink or accent), or the accent; `accent3` the next, or
 * `accent2`; `gradient` runs from accent to `accent2`, or from accent to accent mixed half with ground where the two
 * are equal. A role the form already has is kept. It reads no style, so a palette is the same under every style.
 */
export function complete(form: Roles, colours: string[]): Roles {
  const used = [form.ground, form.ink, form.accent];
  const left = byChroma(colours.filter((c, i) => !used.some((u) => same(u, c)) && colours.findIndex((x) => same(x, c)) === i));
  const accent2 = form.accent2 ?? left[0] ?? form.accent;
  const rest = left.filter((c) => !same(c, accent2));
  const accent3 = form.accent3 ?? rest[0] ?? accent2;
  const gradient = form.gradient ?? (same(form.accent, accent2) ? [form.accent, mixHex(form.accent, form.ground, 0.5)] : [form.accent, accent2]);
  return { ...form, accent2, accent3, gradient };
}

/** Every colour a hand-written form names (House, Movement): its roles in order, each once. */
export function roleColours(form: Roles): string[] {
  const out: string[] = [];
  const add = (c?: string) => { if (c && !out.some((x) => same(x, c))) out.push(c); };
  [form.ground, form.ink, form.accent, form.accent2, form.accent3].forEach(add);
  form.gradient?.forEach(add);
  [form.paper, form.toner, form.spot, form.window, form.windowInk, form.chrome].forEach(add);
  return out;
}

/** The figures of 5.1. A threshold moved by R29 is recorded in the changelog. */
export const TAG_RULE = {
  // R30 (Carried R30 from R29 S1): a pastel palette also has a tint, some colour but ink of C 0.03 or more, so a dark ink
  // on a white or grey paper alone is not pastel
  pastel: { L: 0.8, C: 0.1, tint: 0.03 },
  // R30 (Carried R30 from R29 S2): muted is every palette with no colour of C 0.15 or more that is not pastel, so the 43
  // palettes whose loudest colour lay between C 0.10 and 0.15 carry a tag a mood can draw
  muted: { C: 0.15 },
  vibrant: { C: 0.15 },
  fluoro: { C: 0.22, L: 0.65 },
  mono: { C: 0.04 },
  clash: { C: 0.15, from: 120, to: 240 },
};

/**
 * The tags of a palette (5.1), from its colours and its light form's ground and ink. pastel: every colour but ink has
 * L >= 0.80 and C <= 0.10, and one of them C >= 0.03. muted: no colour has C of 0.15 or more, and not pastel. vibrant:
 * some colour has C >= 0.15, and not pastel. So every palette is exactly one of pastel, muted and vibrant (R30: Carried
 * R30 from R29 S1 and S2, from bundle 11 M2). fluoro: some colour has C >= 0.22 with L >= 0.65, or is a riso ink named
 * Fluorescent. mono: at most one colour besides ground and ink has C above 0.04. clash: two colours with C >= 0.15
 * whose hues are 120 to 240 degrees apart.
 */
export function tagsOf(colours: string[], light: { ground: string; ink: string }, inks?: string[]): Tag[] {
  const T = TAG_RULE, all = colours.map((c) => ({ c, ...oklch(c) }));
  const tags: Tag[] = [];
  const lights = all.filter((x) => !same(x.c, light.ink));
  const pastel = lights.every((x) => x.L >= T.pastel.L && x.C <= T.pastel.C) && lights.some((x) => x.C >= T.pastel.tint);
  if (pastel) tags.push('pastel');
  const loud = all.some((x) => x.C >= T.vibrant.C);
  if (!pastel && !loud) tags.push('muted');
  if (!pastel && loud) tags.push('vibrant');
  if (all.some((x) => x.C >= T.fluoro.C && x.L >= T.fluoro.L) || (inks ?? []).some((n) => /^Fluorescent\b/.test(n))) tags.push('fluoro');
  if (all.filter((x) => !same(x.c, light.ground) && !same(x.c, light.ink) && x.C > T.mono.C).length <= 1) tags.push('mono');
  const louds = all.filter((x) => x.C >= T.clash.C);
  const apart = (a: number, b: number) => { const d = Math.abs(a - b); return d >= T.clash.from && d <= T.clash.to; };
  if (louds.some((a, i) => louds.some((b, j) => j > i && apart(a.h, b.h)))) tags.push('clash');
  return tags;
}
