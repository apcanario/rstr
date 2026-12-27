/**
 * Spec 10.1: text on a tile or button never wraps and never overflows: it shrinks to fit, then shortens.
 * A label is an element with `data-fit` holding its text and no children of its own; fitAll sets its text.
 * `data-fit-min` (px) raises the smallest size it shrinks to; on the desktop layout nothing goes under DESK_TEXT.
 */
import { DESK_TEXT, onDesk } from './desk';

const MIN_SCALE = 0.72;

export function fit(el: HTMLElement): void {
  const full = el.dataset.fit ?? '';
  el.style.fontSize = '';
  if (el.textContent !== full) el.textContent = full;
  el.title = '';
  // the text's own width against the label's, unrounded (scrollWidth and clientWidth are whole pixels)
  // where a label may break (the desktop layout) it has two lines and no third
  const cs = getComputedStyle(el), high = cs.whiteSpace === 'normal' ? 2 * parseFloat(cs.lineHeight) + 2 : Infinity;
  const range = document.createRange();
  const over = () => {
    range.selectNodeContents(el);
    return el.scrollWidth > el.clientWidth || el.scrollHeight > high || range.getBoundingClientRect().width > el.getBoundingClientRect().width + 0.01;
  };
  if (!el.clientWidth || !over()) return;
  const base = parseFloat(getComputedStyle(el).fontSize);
  // data-fit-min: a floor in px below which the label shortens instead of shrinking (review R16 S4)
  const floor = Math.min(base, Math.max(base * MIN_SCALE, Number(el.dataset.fitMin) || 0, onDesk() ? DESK_TEXT : 0));
  let size = base;
  while (over() && size > floor) {
    size = Math.max(floor, size - 0.5);
    el.style.fontSize = `${size}px`;
  }
  if (!over()) return;
  // shorten: the longest start of the text that fits with an ellipsis
  let lo = 0, hi = full.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    el.textContent = full.slice(0, mid).trimEnd() + '…';
    if (over()) hi = mid - 1; else lo = mid;
  }
  el.textContent = full.slice(0, lo).trimEnd() + '…';
  el.title = full;
}

export function fitAll(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-fit]').forEach(fit);
  // the rows with one word in data-fit-row set every label at the size that the smallest of them needed (review R15 S5: the
  // Treatment tiles; item 017: both of their rows, on a small screen too)
  const rows = new Map<string, HTMLElement[]>();
  root.querySelectorAll<HTMLElement>('[data-fit-row]').forEach((row) => { const k = row.dataset.fitRow ?? ''; rows.set(k, [...(rows.get(k) ?? []), ...row.querySelectorAll<HTMLElement>('[data-fit]')]); });
  for (const ls of rows.values()) {
    if (ls.length < 2 || !ls.some((l) => l.style.fontSize)) continue;
    const min = Math.min(...ls.map((l) => parseFloat(getComputedStyle(l).fontSize)));
    for (const l of ls) if (parseFloat(getComputedStyle(l).fontSize) > min) l.style.fontSize = `${min}px`;
  }
}
