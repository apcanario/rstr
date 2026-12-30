/**
 * One app, more than one theme. A theme is a folder with tokens.css, front/parts.css, style.css and front/theme.js, as for apcanario/esc;
 * tools/build.mjs --theme lays it over the app: the three sheets take the place of src/app/app.css (src/app/base.css stays), and theme.js that
 * of src/front/theme.ts. What a theme can say stands here, and each thing has the answer of rstr, so an empty theme is rstr. A theme says
 * where a part stands and how it looks; it draws no poster, saves nothing and never makes a part again.
 *
 * theme.js is loaded in the worker that makes files too (src/ahead.ts): it uses no `document`, `window` or `matchMedia` while it loads,
 * only in its functions. The build looks if it does.
 */
import type { Spec } from './engine/spec';
import own from './front/theme';

/** A place of the page, from its head to its foot. */
export type Place = 'bar' | 'stage' | 'format' | 'locks' | 'tabs' | 'panel' | 'foot';
/**
 * A part that can stand in the bar, in the foot and in the menu. `menu` opens the menu; `mode` is Simple or Advanced as a choice, where
 * `advanced` is one key; `full` opens the full-size view; `fonts` goes to a person's own fonts; `privacy` opens that page.
 */
export type Part = 'name' | 'seed' | 'kept' | 'advanced' | 'back' | 'shuffle' | 'keep' | 'export' | 'menu' | 'mode' | 'full' | 'fonts' | 'privacy';
/** The doors of the page, which are modal dialogs. `menu` and `layer` are there only when a theme asks for them. */
export type Door = 'kept' | 'export' | 'menu' | 'layer';
/** What the page is in, for a theme. */
export interface Shown { spec: Spec; tab: string; door: Door | null; advanced: boolean; desk: boolean; preview: boolean; locks: Record<string, boolean>; kept: number; busy: boolean }

export interface Look {
  /** The name of its settings in the storage; also the photos, the fonts and the tabs of the theme then have names of their own, so two themes on one site do not touch what the other saved. */
  key: string;
  /** { name: html } for the empty places: `bar-start`, `bar-end`, `menu-end`. A place that gets nothing is not on the page. */
  slots: Partial<Record<'bar-start' | 'bar-end' | 'menu-end', string>>;
  /** The places in their order, on a phone and on the desktop layout. `format` can be left out: then the formats of Export are where one changes it. Each other one stands one time. */
  frame: { phone: Place[]; desk: Place[] };
  /** The parts in the bar, in the foot and in the menu. */
  bar: Part[]; foot: Part[]; menu: Part[];
  /** The controls of a tab. `pages`: as many rows as there is room for, and a key for the next page. `names`: the names of the controls in one row, and the chosen one over it. `open`: all of them, one under the other. */
  panel: { phone: 'pages' | 'names' | 'open'; desk: 'pages' | 'names' | 'open' };
  /** A choice with so many options or fewer is a row of them all; one with more has a key for the one before and the next. Four is the least. */
  rowMax: number;
  /** A row that is wider than its place moves to the side, with a key at each end that has more. */
  lanes: boolean;
  /** The rest of a layer of words: `row`, in the place of its words; `door`. */
  layer: 'row' | 'door';
  /** { name: html } in the place of a sign of src/app/icons.tsx: an svg, or a word. `unlock layout` is for one lock alone. */
  icons: Record<string, string>;
  /** { word of the app: word of the theme }, for what the eye reads. */
  words: Record<string, string>;
  /**
   * The stage is drawn again: `paint` draws it into the canvas, at once. `fresh`: another design comes (Shuffle, a new layout, Back to one, Kept); without it the same one changed, as at each letter
   * of a word. A theme that moves a fresh one takes a copy of the old picture before, and takes away what it adds.
   */
  turn: ((stage: HTMLCanvasElement, paint: () => void, fresh: boolean) => void) | null;
  /** A door is about to leave the page, at once. A theme that moves it away moves a copy. */
  away: ((door: HTMLElement) => void) | null;
  /** One time, when the page is there. */
  start(app: { shown(): Shown; open(door: 'kept' | 'export' | 'menu' | null): void }): void;
  /** After each drawing of the page, before its words are fitted to their places. */
  drawn(now: Shown): void;
}

export const LOOK: Omit<Look, 'key'> & { key?: string } = {
  key: undefined, slots: {},
  frame: { phone: ['bar', 'stage', 'format', 'locks', 'panel', 'foot', 'tabs'], desk: ['bar', 'stage', 'format', 'locks', 'tabs', 'panel', 'foot'] },
  bar: ['name', 'seed', 'kept', 'advanced'], foot: ['back', 'shuffle', 'keep', 'export'], menu: [],
  panel: { phone: 'pages', desk: 'pages' }, rowMax: 4, lanes: false, layer: 'row', icons: {}, words: {}, turn: null, away: null, start() {}, drawn() {}, ...own,
};

/** The name of the app on the page and in the name of a file (tools/build.mjs --name). */
export const NAME: string = import.meta.env?.VITE_NAME || 'rstr';
/** The name of a thing that the app keeps in the browser: with a key, the theme's own. Every name goes through here (tests/look.test.ts). */
export const stored = (name: string): string => (LOOK.key ? `${LOOK.key} ${name}` : name);
