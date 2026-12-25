/**
 * Vertical setting as a layout option (spec 8.11, R32): Swiss and Brutalist, for a title that is all Japanese. Advanced
 * `layout.vertical` (true: vertical, false: across); unset, a salted stream of the layout seed picks it about one design
 * in two, so no older draw of the layout stream moves. Pure; reads no part.
 */
import { drawsNew } from '../../draws';
import { allJp } from '../../japanese';
import { mix, rng } from '../../rng';
import { slotsOf, type Spec } from '../../spec';
import { paramChoice, withDrawn, type Control, type ControlQuery } from '../../controls';
import type { LayoutPart } from '../types';

export const VERTICAL_SALT = 0x76657274;
/** Share of all-Japanese titles the layout stream sets vertically. */
export const VERTICAL_SHARE = 0.5;

/**
 * From this candidate on (of the solver's 20), a title the layout has no room to set vertically is set across instead,
 * so a design whose layout cannot hold the columns still draws one of its own layouts, not the fallback.
 */
export const ACROSS_FROM = 10;
/** The candidate gives up on a vertical title that did not fit (the next candidate tries again): true before ACROSS_FROM. */
export const holdVertical = (c: { k: number; fallback: boolean; spec: Spec }) => !c.fallback && c.k < ACROSS_FROM && !wholeColumns(c.spec);
/** A new design's columns cut no word (item 043): a title that has no room for that is set across at once, but not where Vertical is picked by hand. */
export const wholeColumns = (spec: Pick<Spec, 'params'>): boolean => drawsNew(spec, 'layout') && spec.params['layout.vertical'] !== true;

/** The title is all Japanese, on and with words: the only title that may be set vertically. */
export function jpTitle(spec: Pick<Spec, 'text'>): boolean {
  const t = slotsOf(spec.text).title;
  return t.on && allJp(t.v);
}
/** Whether the design sets its title vertically (spec 8.11). */
export function verticalOf(spec: Pick<Spec, 'text' | 'params' | 'seeds'>): boolean {
  if (!jpTitle(spec)) return false;
  const v = spec.params['layout.vertical'];
  if (v === true || v === false) return v;
  return rng(mix(spec.seeds.layout, VERTICAL_SALT))() < VERTICAL_SHARE;
}
/**
 * Whether an all-Japanese title may be set vertically: the setting is not pinned Across (review bundle 14 S1). Unset,
 * a layout that would turn the title a quarter (a quarter turn the layout stream rolls, Swiss `vertical`, Brutalist
 * `title-up`) sets it in columns instead, so a Japanese title never lies on its side reading bottom to top.
 */
export function mayVertical(spec: Pick<Spec, 'text' | 'params'>): boolean {
  return jpTitle(spec) && spec.params['layout.vertical'] !== false;
}
/**
 * Specs whose rolled quarter turn gave way to none for an all-Japanese title in the plan being made (read by
 * `withVertical`, cleared before each plan; keyed by the spec, which every copy of a part's context shares).
 */
const UNTURNED = new WeakSet<object>();
/**
 * The transform a design with an all-Japanese title takes (review R32 S1, bundle 14 S1): columns under a quarter turn
 * would lie on their side and read right to left across, against 8.11, and characters set across under one read
 * bottom to top. A quarter turn the layout stream rolled gives way to none (the title then set vertically); one pinned
 * in Advanced wins, and the title is then set across (`withVertical` marks `layout.vertical` inert); with the setting
 * pinned Across the turn stays.
 */
export function uprightFor<T extends string>(c: { spec: Pick<Spec, 'text' | 'params' | 'seeds'> }, t: T): T | 'none' {
  if (t !== 'quarter' || c.spec.params['layout.transform'] === 'quarter' || !mayVertical(c.spec)) return t;
  UNTURNED.add(c.spec);
  return 'none';
}
/** The Layout tab's control (spec 10.3), shown only where the title is all Japanese. */
export function verticalControls(q: ControlQuery): Control[] {
  // Raw `clash` sets its one huge word across whatever the setting says (item 042)
  if (!jpTitle(q.spec) || q.scene.frame === 'clash') return [];
  const drawn = q.scene.items.some((i) => i.kind === 'text' && i.slot === 'title' && !!i.vertical);
  return [withDrawn(paramChoice('layout.vertical', 'Setting', [true, false], (v) => (v ? 'Vertical' : 'Across')), drawn)];
}
const unpinned = (spec: Pick<Spec, 'text' | 'params'>) => jpTitle(spec) && spec.params['layout.vertical'] !== true && spec.params['layout.vertical'] !== false;
/** A layout part whose plans carry the vertical option, and whose controls offer it. */
export function withVertical(p: LayoutPart): LayoutPart {
  return {
    ...p,
    // the part says whether the title may be set vertically, so the app fetches the vertical forms whenever it can be
    verticalOf: (spec) => mayVertical(spec),
    plan: (c) => {
      UNTURNED.delete(c.spec);
      const plan = p.plan(c);
      // unpinned, a title the layout would turn a quarter is set in columns (bundle 14 S1)
      const turned = !!plan && unpinned(c.spec) && (!!plan.titleUp || UNTURNED.has(c.spec));
      if (plan && (verticalOf(c.spec) || turned)) {
        // never under a quarter turn (S1): only a turn pinned in Advanced is left there, and then the setting does nothing
        if (plan.transform === 'quarter') plan.inert = [...(plan.inert ?? []), 'layout.vertical'];
        else plan.vertical = true;
      }
      return plan;
    },
    controls: (q) => [...(p.controls?.(q) ?? []), ...verticalControls(q)],
  };
}
