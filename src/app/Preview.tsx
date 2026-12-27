/**
 * The full-size preview (spec 10.1, row R28): the design alone on black, the zoom level top left, Close top right.
 * At 1x it shows the stage's pixels (the 1x export's). Pinch zooms to 4x and a drag pans; once a gesture rests, the
 * rows on screen are drawn again by the engine at the zoomed size (../engine/preview), over the 1x pixels scaled up,
 * which show only until that draw lands. Not zoomed, a swipe left is Shuffle and a swipe right is Back.
 * This is the one place a finger moves the picture. The dialog round it is the library's (./Sheet): Escape closes it, the focus is
 * on Close, and the page behind it is not read. The gestures are the app's own.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { FORMATS } from '../engine/formats';
import { mirror, renderZoom, zoomDims, zoomStep, type Zoomed } from '../engine/preview';
import type { Use } from '../engine/layout';
import type { Scene } from '../engine/scene';
import type { Spec } from '../engine/spec';
import { clamp, fitIn, gesture, home, NO_GESTURE, settleStep, previewKey, visibleRows, wheelZoom, zoomAbout, zoomLabel, type Box, type Gesture, type PanZoom, type PointerIn } from './gesture';
import { Icon } from './icons';
import { Sheet } from './Sheet';

/** A gesture rests this long (ms) before the zoomed rows are drawn. */
const SETTLE = 160;

/** What the tools read and set (window.__rstr.app.preview). */
export interface PreviewHooks {
  state(): { zoom: number; label: string; tx: number; ty: number; box: Box; fit: Box; sharp: (Zoomed & { shown: boolean }) | null };
  /** Zoom to z with the design's point (fx, fy), as fractions of its width and height, at the box's centre; resolves once drawn. */
  zoomTo(z: number, fx: number, fy: number): Promise<boolean>;
  /** Drop the zoomed draw at its next step: the first thing back does (bundle 11 S1), before the preview unmounts. */
  cancel(): void;
}

interface Props {
  spec: Spec;
  scene: Scene | null;
  stage: { current: HTMLCanvasElement | null };
  use: () => Use;
  idle: () => Promise<void>;
  onShuffle: () => void;
  onBack: () => void;
  onClose: () => void;
  /** The desktop layout with a mouse, and no tablet: the hint names what the mouse and the keys do. */
  mouse: boolean;
  hooks: { current: PreviewHooks | null };
}

export function Preview({ spec, scene, stage, use, idle, onShuffle, onBack, onClose, mouse, hooks }: Props) {
  const boxEl = useRef<HTMLDivElement>(null);
  const closeEl = useRef<HTMLButtonElement>(null);
  const hintEl = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLCanvasElement>(null);
  const sharp = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState<Box>({ w: 0, h: 0 });
  const [W, H] = FORMATS[spec.format];
  const fit = fitIn(box, W, H);
  const [pz, setPz] = useState<PanZoom>({ z: 1, tx: 0, ty: 0 });
  const key = JSON.stringify(spec);
  const [drawn, setDrawn] = useState<(Zoomed & { key: string }) | null>(null);
  const pzRef = useRef(pz), boxRef = useRef(box), fitRef = useRef(fit), drawnRef = useRef(drawn), keyRef = useRef(key);
  pzRef.current = pz; boxRef.current = box; fitRef.current = fit; drawnRef.current = drawn; keyRef.current = key;
  const g = useRef<Gesture>(NO_GESTURE);
  const waiters = useRef<((drawn: boolean) => void)[]>([]);
  /** Set by back (cancel): no zoomed band is drawn after it. */
  const dead = useRef(false);

  // the box's size, now and on resize, and the bands its controls take (review R28 S2): Close and the zoom level above,
  // the hint below, each with 8 px of black between it and the design
  useLayoutEffect(() => {
    const m = () => {
      const r = boxEl.current?.getBoundingClientRect(), c = closeEl.current?.getBoundingClientRect(), h = hintEl.current?.getBoundingClientRect();
      if (!r) return;
      setBox((o) => ({ w: r.width, h: r.height, top: c ? Math.max(0, c.bottom - r.top + 8) : (o.top ?? 0), bottom: h ? Math.max(0, r.bottom - h.top + 8) : (o.bottom ?? 0) }));
    };
    m();
    addEventListener('resize', m);
    return () => removeEventListener('resize', m);
  }, []);
  // a new design (a swipe, or the box's size): back to 1x, centred
  useLayoutEffect(() => { setPz(home(box, fit)); setDrawn(null); }, [key, box.w, box.h, box.top, box.bottom]);
  // the stage's pixels each time the stage has drawn
  useLayoutEffect(() => { if (base.current && stage.current) mirror(base.current, stage.current); }, [scene, key]);

  // once a zoom rests: its step (a tenth), then the rows on screen drawn at that size
  useEffect(() => {
    if (pz.z <= 1 || !box.w) { waiters.current.splice(0).forEach((f) => f(true)); return; }
    let stop = false;
    // the job is dropped when the view or the design changes, or a finger goes down (review R28 S3)
    // (nor when the wheel turned since: the view of that turn is not drawn yet, and the step of the old one would take it back)
    const alive = () => !stop && !dead.current && pzRef.current === pz && g.current.stroke.mode === 'none' && keyRef.current === key;
    const t = setTimeout(async () => {
      if (!alive()) return;
      const snap = settleStep(pz, g.current.mid, box, fit);
      if (snap) { setPz(snap); return; }
      const zq = pz.z, Hz = zoomDims(W, H, zq).trimH, [from, to] = visibleRows(pz, box, fit, Hz), d = drawnRef.current;
      if (d && d.key === key && d.z === zq && d.y0 <= from && d.y1 >= Math.min(to, d.H)) { waiters.current.splice(0).forEach((f) => f(true)); return; }
      await idle();
      if (!alive() || !sharp.current) return;
      // a band at a time, the main thread free for a frame between bands
      const step = () => new Promise<boolean>((ok) => requestAnimationFrame(() => setTimeout(() => ok(alive()), 0)));
      const r = await renderZoom(sharp.current, spec, use(), zq, from, to, step);
      if (!r || !alive()) return;
      setDrawn({ ...r, key });
      waiters.current.splice(0).forEach((f) => f(true));
    }, SETTLE);
    return () => { stop = true; clearTimeout(t); };
  }, [pz, key, box.w, box.h, box.top, box.bottom]);
  // once closed, the tools' hooks go with it (review R28 M2)
  useEffect(() => () => { hooks.current = null; waiters.current.splice(0).forEach((f) => f(false)); }, []);

  hooks.current = {
    state: () => {
      const p = pzRef.current, d = drawnRef.current;
      return { zoom: p.z, label: zoomLabel(p.z), tx: p.tx, ty: p.ty, box: boxRef.current, fit: fitRef.current, sharp: d ? { z: d.z, W: d.W, H: d.H, y0: d.y0, y1: d.y1, shown: d.key === keyRef.current && d.z === p.z } : null };
    },
    zoomTo: (z, fx, fy) => new Promise<boolean>((ok) => {
      const b = boxRef.current, f = fitRef.current, zq = zoomStep(z);
      waiters.current.push(ok);
      setPz(clamp({ z: zq, tx: b.w / 2 - fx * f.w * zq, ty: b.h / 2 - fy * f.h * zq }, b, f));
    }),
    cancel: () => { dead.current = true; },
  };

  const at = (e: MouseEvent): [number, number] => { const r = boxEl.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  // every pointer event goes through the pure gesture reducer (./gesture, unit-tested)
  const on = (type: PointerIn['type']) => (e: PointerEvent) => {
    if (type === 'down' && e.button) return; // the right button of a mouse is no finger
    if (type === 'down') (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const o = gesture(g.current, pzRef.current, { type, id: e.pointerId, p: at(e) }, boxRef.current, fitRef.current);
    g.current = o.g;
    // a stroke that ends at rest re-runs the settle step, even where the view did not move (review R28 E1)
    if (o.pz !== pzRef.current || o.settle) { pzRef.current = o.pz; setPz(o.settle ? { ...o.pz } : o.pz); }
    if (o.action === 'shuffle') onShuffle();
    else if (o.action === 'back') onBack();
  };

  const show = (p: PanZoom) => { pzRef.current = p; setPz(p); };
  // the wheel of a mouse and the pinch of a trackpad (which comes as a wheel with ctrlKey) do what two fingers do, at the pointer
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (g.current.stroke.mode !== 'none' || !e.deltaY) return;
    const p = pzRef.current, dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 100 : 1), z = wheelZoom(p.z, dy, e.ctrlKey), m = at(e);
    if (z === p.z) return;
    g.current = { ...g.current, mid: m };
    show(z === 1 ? home(boxRef.current, fitRef.current) : zoomAbout(p, z, m[0], m[1], boxRef.current, fitRef.current));
  };
  // the same by the keys, heard from before the first painting
  useLayoutEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || g.current.stroke.mode !== 'none') return;
      const o = previewKey(e.key, pzRef.current, boxRef.current, fitRef.current);
      if (!o) return;
      e.preventDefault();
      if ('pz' in o) { g.current = { ...g.current, mid: null }; show(o.pz); }
      else if (!e.repeat) { if (o.action === 'shuffle') onShuffle(); else onBack(); }
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, [onShuffle, onBack]);

  const k = fit.h * pz.z;
  const showSharp = !!drawn && drawn.key === key && drawn.z === pz.z && pz.z > 1;
  return (
    <Sheet name="preview" label="Full-size preview" look="preview" onClose={onClose}>
      <div class="pvbox" ref={boxEl} data-testid="preview-box" onPointerDown={on('down')} onPointerMove={on('move')} onPointerUp={on('up')} onPointerCancel={on('cancel')} onWheel={onWheel}>
        <canvas ref={base} data-testid="preview-base" style={{ left: `${pz.tx}px`, top: `${pz.ty}px`, width: `${fit.w * pz.z}px`, height: `${fit.h * pz.z}px` }} />
        <canvas ref={sharp} data-testid="preview-sharp" data-shown={showSharp ? '' : undefined}
          style={showSharp && drawn ? { left: `${pz.tx}px`, top: `${pz.ty + (drawn.y0 * k) / drawn.H}px`, width: `${fit.w * pz.z}px`, height: `${((drawn.y1 - drawn.y0) * k) / drawn.H}px` } : { display: 'none' }} />
      </div>
      <div class="pvzoom" data-testid="preview-zoom" aria-live="polite">{zoomLabel(pz.z)}</div>
      <button ref={closeEl} class="pvclose" data-testid="preview-close" aria-label="Close preview" onClick={onClose}><Icon n="close" /></button>
      {pz.z <= 1 && <div ref={hintEl} class="pvhint" data-testid="preview-hint">{mouse ? 'Drag or arrow keys to shuffle · wheel or + to zoom' : 'Swipe to shuffle · pinch to zoom'}</div>}
    </Sheet>
  );
}
