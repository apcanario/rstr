/**
 * A row that can be wider than its place (src/look.ts, `lanes`). It moves to the side under a finger, and a key stands at each end that has
 * more; a press on it goes on by most of what one sees. The keys are for the hand alone: the Tab key and the arrow keys reach each option, and the
 * browser brings it into sight. In a look without lanes the row stands alone, with nothing round it.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { LOOK } from '../look';
import { Icon } from './icons';

export const Lane = ({ children }: { children: ComponentChildren }) => (LOOK.lanes ? <Moves>{children}</Moves> : <>{children}</>);

/** Px at each end where a key of the lane can lie over an option. */
const EDGE = 56;
function Moves({ children }: { children: ComponentChildren }) {
  const run = useRef<HTMLDivElement>(null), was = useRef<Element | null>(null);
  /** Which end has more: written by hand, so that a finger that moves the row draws no page again. */
  const look = () => {
    const r = run.current;
    if (!r) return;
    r.parentElement!.toggleAttribute('data-left', r.scrollLeft > 2);
    r.parentElement!.toggleAttribute('data-right', r.scrollLeft + r.clientWidth < r.scrollWidth - 2);
  };
  useEffect(() => {
    const o = new ResizeObserver(look);
    o.observe(run.current!);
    for (const c of run.current!.children) o.observe(c);
    return () => o.disconnect();
  }, []);
  // the chosen one comes into sight when another one is chosen, and stays where the finger left it otherwise
  useLayoutEffect(() => {
    const r = run.current!, on = r.querySelector<HTMLElement>('[aria-checked="true"], [aria-selected="true"]');
    if (on && on !== was.current) {
      const a = on.getBoundingClientRect(), b = r.getBoundingClientRect();
      if (a.left < b.left + EDGE) r.scrollLeft += a.left - b.left - EDGE; else if (a.right > b.right - EDGE) r.scrollLeft += a.right - b.right + EDGE;
    }
    was.current = on;
    // after the words have their size (fitAll, the page's own layout effect, runs after this one)
    queueMicrotask(look);
  });
  const key = (to: 'left' | 'right') => (
    <button type="button" class="more" data-to={to} tabIndex={-1} aria-hidden="true"
      onClick={() => { const r = run.current!; r.scrollBy({ left: (to === 'left' ? -1 : 1) * Math.max(96, r.clientWidth - 2 * EDGE), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); }}><Icon n={to === 'left' ? 'prev' : 'next'} of="lane" /></button>
  );
  return <div class="lane"><div class="run" ref={run} onScroll={look}>{children}</div>{key('left')}{key('right')}</div>;
}
