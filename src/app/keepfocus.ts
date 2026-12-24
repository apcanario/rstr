/**
 * The keyboard keeps its place in the panel. A key on a control can take that control away or put it off (a row that opens, a
 * page that is another one), and the browser then puts the focus on the page, at its start. After a drawing it goes to the same
 * control where that is there again, else to the first one that can be used in the nearest part of the panel that is left.
 */
const CAN = 'button:not(:disabled), input:not(:disabled):not([hidden]), textarea, [tabindex="0"]';
let held: HTMLElement | null = null, around: HTMLElement[] = [], byKey = false;

if (typeof document !== 'undefined') {
  addEventListener('keydown', () => { byKey = true; }, true);
  addEventListener('pointerdown', () => { byKey = false; }, true);
  addEventListener('focusin', (e) => {
    held = e.target as HTMLElement;
    around = [];
    // a person who types and loses the field (a phone that is turned) goes on typing: the next space would press a button
    if (held.matches('textarea, input:not([type=range])')) { held = null; return; }
    for (let p = held.parentElement; p; p = p.parentElement) { around.push(p); if (p.classList.contains('panel')) return; }
    held = null; // not in the panel: a sheet gives the focus back itself
  }, true);
}

/** The same control by what the page calls it: its own data attributes. */
const nameOf = (el: HTMLElement) => [...el.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('');

export function keepFocus(): void {
  const el = held, now = document.activeElement;
  if (!byKey || !el || !(now === document.body || now === el) || (el.isConnected && !(el as HTMLButtonElement).disabled)) return;
  const name = nameOf(el), again = name ? document.querySelector<HTMLElement>(`.panel ${name}`) : null;
  if (again && !(again as HTMLButtonElement).disabled) { again.focus(); return; }
  for (const p of around) if (p.isConnected) { const c = p.querySelector<HTMLElement>(CAN); if (c) { c.focus(); return; } }
  document.querySelector<HTMLElement>(`.panel :is(${CAN})`)?.focus();
}
