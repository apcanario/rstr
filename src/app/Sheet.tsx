/**
 * A sheet of the frame (spec 10.1), and the full-size preview (`look="preview"`): a native modal dialog, the part `sheet` of apcanario/toolkit (src/lib/sheet.js). The app draws
 * it while it is open; the library keeps the focus inside and says when the close button or the scrim is tapped.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { onPart } from './part';

export function Sheet({ name, label, look = 'sheet', onClose, drawn, children }: { name: string; label: string; look?: 'sheet' | 'preview'; onClose: () => void; drawn?: number; children: ComponentChildren }) {
  const el = useRef<HTMLDialogElement>(null);
  // open before the labels are fitted (App's own layout effect runs after this one). close(), before the sheet leaves the
  // page, gives the focus back to the button that opened it
  useLayoutEffect(() => {
    const d = el.current!;
    d.showModal();
    return () => d.close();
  }, []);
  // closedby="none" leaves Android's back gesture alone: it leaves the app, as before. Escape is then the app's to hear
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) onClose(); };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, [onClose]);
  // onClose: a browser that closes it by itself; the app's own close() comes when the ref is empty
  return (
    <dialog ref={el} class={look} data-part="sheet" data-controlled closedby="none" data-testid={name} data-drawn={drawn} aria-label={label}
      onClose={() => { if (el.current) onClose(); }}
      onKeyDown={(e) => { if (e.repeat && e.key === 'Enter') e.preventDefault(); /* the key that opened it, still held, does not press Close */ }}
      {...onPart((d) => { if (d.open === false) onClose(); })}>
      {children}
    </dialog>
  );
}
