/**
 * What the app writes for a part of apcanario/toolkit that it draws itself (`data-controlled`, src/lib/): the roles, the state and
 * the one stop of the Tab key. The library hears the taps and the keys, moves the focus and says `partchange`. Data and pure functions.
 */

/** What the library says before a change. `item` is the button; `value` its value; `open` is for a sheet, `at` for a pager (its page) and for a touch pad (0 to 1, from the left and from the foot), with `phase`, `by`, and `x`, `y` in the steps of its ranges. */
export interface PartDetail { open?: boolean; value?: string; at?: number | { x: number; y: number }; phase?: 'down' | 'move' | 'up'; by?: string; x?: number; y?: number; item: HTMLElement }
export type PartChange = CustomEvent<PartDetail>;
/** The listener as a prop: Preact takes the name of any event. A part inside this one sends its own, which is not heard here. */
export const onPart = (f: (d: PartChange['detail']) => void) => ({ onpartchange: (e: PartChange) => { if (e.target === e.currentTarget) f(e.detail); } });

/** A key that is held chooses one time: each repeat would be a step of Back, and 30 of them push out every design before. The library leaves a key that the app took. */
const oncePress = (e: KeyboardEvent) => { if (e.repeat && e.key.startsWith('Arrow')) e.preventDefault(); };

/**
 * One of many (src/lib/choice.js): one stop of the Tab key, the arrow keys choose, a screen reader hears "2 of 5". `row` is for the
 * element that holds the buttons, `item(i)` for button i. `name` is what a screen reader hears before it: the caption beside the
 * row, or a word that is not on the screen. A tap on the chosen one says nothing; with `again` it is the same tap as on another one
 * (it clears what was set by hand). An arrow key never does that.
 */
export function oneOf<T>(name: string, list: readonly T[], cur: T, on: (v: T) => void, { off = () => false, again = false }: { off?: (v: T) => boolean; again?: boolean } = {}) {
  const at = list.indexOf(cur), stop = at >= 0 && !off(list[at]) ? at : list.findIndex((v) => !off(v));
  return {
    row: { role: 'radiogroup', 'aria-label': name, 'data-part': 'choice', 'data-controlled': true, onKeyDown: oncePress, ...onPart((d) => on(list[Number(d.value)])) } as const,
    item: (i: number) => ({ role: 'radio', 'data-el': 'item', value: i, 'aria-checked': i === at, tabIndex: i === stop ? 0 : -1, disabled: off(list[i]), ...(again && i === at ? { onClick: () => on(list[i]) } : {}) }) as const,
  };
}
/** Many of many: each button is on or off and a stop of the Tab key, and the arrow keys only move. `on` hears the value that was tapped; what it means is the app's. */
export function someOf<T>(name: string, list: readonly T[], chosen: readonly T[], on: (v: T) => void) {
  return {
    row: { role: 'group', 'aria-label': name, 'data-part': 'choice', 'data-many': true, 'data-controlled': true, ...onPart((d) => on(list[Number(d.value)])) } as const,
    item: (i: number) => ({ 'data-el': 'item', value: i, 'aria-pressed': chosen.includes(list[i]) }) as const,
  };
}
