/**
 * What the app writes for a part of apcanario/toolkit that it draws itself (`data-controlled`, src/lib/): the roles, the state and
 * the one stop of the Tab key. The library hears the taps and the keys, moves the focus and says `partchange`. Data and pure functions.
 */

/** What the library says before a change. `item` is the button; `value` its value; `open` is for a sheet. */
export type PartChange = CustomEvent<{ open?: boolean; value?: string; item: HTMLElement }>;
/** The listener as a prop: Preact takes the name of any event. A part inside this one sends its own, which is not heard here. */
export const onPart = (f: (d: PartChange['detail']) => void) => ({ onpartchange: (e: PartChange) => { if (e.target === e.currentTarget) f(e.detail); } });

/**
 * One of many (src/lib/choice.js): one stop of the Tab key, the arrow keys choose, a screen reader hears "2 of 5". `row` is for the
 * element that holds the buttons, `item(i)` for button i. A tap on the chosen one says nothing.
 */
export function oneOf<T>(list: readonly T[], cur: T, on: (v: T) => void, off: (v: T) => boolean = () => false) {
  const at = list.indexOf(cur), stop = at >= 0 && !off(list[at]) ? at : list.findIndex((v) => !off(v));
  return {
    row: { role: 'radiogroup', 'data-part': 'choice', 'data-controlled': true, ...onPart((d) => on(list[Number(d.value)])) } as const,
    item: (i: number) => ({ role: 'radio', 'data-el': 'item', value: i, 'aria-checked': i === at, tabIndex: i === stop ? 0 : -1, disabled: off(list[i]) }) as const,
  };
}
