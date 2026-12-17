/**
 * Vertical setting as a layout option (spec 8.11, R32): Swiss and Brutalist, for a title that is all Japanese. Advanced
 * `layout.vertical` (true: vertical, false: across); unset, a salted stream of the layout seed picks it about one design
 * in two, so no older draw of the layout stream moves. Pure; reads no part.
 */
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
export const holdVertical = (c: { k: number; fallback: boolean }) => !c.fallback && c.k < ACROSS_FROM;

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
 * The transform a design with a vertical title takes (review R32 S1): columns under a quarter turn would lie on their
 * side and read right to left across, against 8.11. A quarter turn the layout stream rolled gives way to none; one
 * pinned in Advanced wins, and the title is then set across (`withVertical` marks `layout.vertical` inert).
 */
export function uprightFor<T extends string>(spec: Pick<Spec, 'text' | 'params' | 'seeds'>, t: T): T | 'none' {
  return t === 'quarter' && spec.params['layout.transform'] !== 'quarter' && verticalOf(spec) ? 'none' : t;
}
/** The Layout tab's control (spec 10.3), shown only where the title is all Japanese. */
export function verticalControls(q: ControlQuery): Control[] {
  if (!jpTitle(q.spec)) return [];
  const drawn = q.scene.items.some((i) => i.kind === 'text' && i.slot === 'title' && !!i.vertical);
  return [withDrawn(paramChoice('layout.vertical', 'Setting', [true, false], (v) => (v ? 'Vertical' : 'Across')), drawn)];
}
/** A layout part whose plans carry the vertical option, and whose controls offer it. */
export function withVertical(p: LayoutPart): LayoutPart {
  return {
    ...p,
    verticalOf: (spec) => verticalOf(spec),
    plan: (c) => {
      const plan = p.plan(c);
      if (plan && verticalOf(c.spec)) {
        // never under a quarter turn (S1): only a turn pinned in Advanced is left there, and then the setting does nothing
        if (plan.transform === 'quarter') plan.inert = [...(plan.inert ?? []), 'layout.vertical'];
        else plan.vertical = true;
      }
      return plan;
    },
    controls: (q) => [...(p.controls?.(q) ?? []), ...verticalControls(q)],
  };
}
