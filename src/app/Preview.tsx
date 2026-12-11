/**
 * The full-size preview (spec 10.1, row R28): the design alone on black, the zoom level top left, Close top right.
 * At 1x it shows the stage's pixels (the 1x export's). Pinch zooms to 4x and a drag pans; once a gesture rests, the
 * rows on screen are drawn again by the engine at the zoomed size (../engine/preview), over the 1x pixels scaled up,
 * which show only until that draw lands. Not zoomed, a swipe left is Shuffle and a swipe right is Back.
 * This is the one place a finger moves the picture.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { FORMATS } from '../engine/formats';
import { mirror, renderZoom, zoomDims, zoomStep, type Zoomed } from '../engine/preview';
import type { Use } from '../engine/layout';
import type { Scene } from '../engine/scene';
import type { Spec } from '../engine/spec';
import { clamp, fitIn, home, pan, pinch, swipeOf, visibleRows, zoomAbout, zoomLabel, type Box, type PanZoom } from './gesture';
import { Icon } from './icons';

/** A gesture rests this long (ms) before the zoomed rows are drawn. */
const SETTLE = 160;

/** What the tools read and set (window.__rstr.app.preview). */
export interface PreviewHooks {
  state(): { zoom: number; label: string; tx: number; ty: number; box: Box; fit: Box; sharp: (Zoomed & { shown: boolean }) | null };
  /** Zoom to z with the design's point (fx, fy), as fractions of its width and height, at the box's centre; resolves once drawn. */
  zoomTo(z: number, fx: number, fy: number): Promise<boolean>;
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
  hooks: { current: PreviewHooks | null };
}

type Stroke = { mode: 'none' } | { mode: 'one'; id: number; x0: number; y0: number; start: PanZoom; z0: number } | { mode: 'pinch'; d0: number; m0: [number, number]; start: PanZoom };

export function Preview({ spec, scene, stage, use, idle, onShuffle, onBack, onClose, hooks }: Props) {
  const boxEl = useRef<HTMLDivElement>(null);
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
  const pts = useRef(new Map<number, [number, number]>());
  const stroke = useRef<Stroke>({ mode: 'none' });
  const waiters = useRef<(() => void)[]>([]);

  // the box's size, now and on resize
  useLayoutEffect(() => {
    const m = () => { const r = boxEl.current?.getBoundingClientRect(); if (r) setBox({ w: r.width, h: r.height }); };
    m();
    addEventListener('resize', m);
    return () => removeEventListener('resize', m);
  }, []);
  // a new design (a swipe, or the box's size): back to 1x, centred
  useLayoutEffect(() => { setPz(home(box, fit)); setDrawn(null); }, [key, box.w, box.h]);
  // the stage's pixels each time the stage has drawn
  useLayoutEffect(() => { if (base.current && stage.current) mirror(base.current, stage.current); }, [scene, key]);

  // once a zoom rests: its step (a tenth), then the rows on screen drawn at that size
  useEffect(() => {
    if (pz.z <= 1 || !box.w) { waiters.current.splice(0).forEach((f) => f()); return; }
    let stop = false;
    const t = setTimeout(async () => {
      if (stop || stroke.current.mode !== 'none') return;
      const zq = zoomStep(pz.z);
      if (zq !== pz.z) { setPz(zoomAbout(pz, zq, box.w / 2, box.h / 2, box, fit)); return; }
      const Hz = zoomDims(W, H, zq).trimH, [from, to] = visibleRows(pz, box, fit, Hz), d = drawnRef.current;
      if (d && d.key === key && d.z === zq && d.y0 <= from && d.y1 >= Math.min(to, d.H)) { waiters.current.splice(0).forEach((f) => f()); return; }
      await idle();
      if (stop || !sharp.current || keyRef.current !== key) return;
      const r = renderZoom(sharp.current, spec, use(), zq, from, to);
      if (stop) return;
      setDrawn({ ...r, key });
      waiters.current.splice(0).forEach((f) => f());
    }, SETTLE);
    return () => { stop = true; clearTimeout(t); };
  }, [pz, key, box.w, box.h]);

  hooks.current = {
    state: () => {
      const p = pzRef.current, d = drawnRef.current;
      return { zoom: p.z, label: zoomLabel(p.z), tx: p.tx, ty: p.ty, box: boxRef.current, fit: fitRef.current, sharp: d ? { z: d.z, W: d.W, H: d.H, y0: d.y0, y1: d.y1, shown: d.key === keyRef.current && d.z === p.z } : null };
    },
    zoomTo: (z, fx, fy) => new Promise<boolean>((ok) => {
      const b = boxRef.current, f = fitRef.current, zq = zoomStep(z);
      waiters.current.push(() => ok(true));
      setPz(clamp({ z: zq, tx: b.w / 2 - fx * f.w * zq, ty: b.h / 2 - fy * f.h * zq }, b, f));
    }),
  };

  const at = (e: PointerEvent): [number, number] => { const r = boxEl.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const startPinch = () => {
    const [a, b] = [...pts.current.values()];
    stroke.current = { mode: 'pinch', d0: Math.hypot(a[0] - b[0], a[1] - b[1]), m0: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], start: pzRef.current };
  };
  const startOne = (id: number, p: [number, number]) => { stroke.current = { mode: 'one', id, x0: p[0], y0: p[1], start: pzRef.current, z0: pzRef.current.z }; };
  const down = (e: PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    pts.current.set(e.pointerId, at(e));
    if (pts.current.size === 2) startPinch();
    else if (pts.current.size === 1) startOne(e.pointerId, at(e));
  };
  const move = (e: PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, at(e));
    const s = stroke.current;
    if (s.mode === 'pinch' && pts.current.size >= 2) {
      const [a, b] = [...pts.current.values()];
      setPz(pinch(s.start, s.d0, s.m0, Math.hypot(a[0] - b[0], a[1] - b[1]), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], boxRef.current, fitRef.current));
    } else if (s.mode === 'one' && s.id === e.pointerId && s.z0 > 1) {
      const p = at(e);
      setPz(pan(s.start, p[0] - s.x0, p[1] - s.y0, boxRef.current, fitRef.current));
    }
  };
  const up = (e: PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return;
    const p = at(e), s = stroke.current;
    pts.current.delete(e.pointerId);
    if (s.mode === 'one' && s.id === e.pointerId && !pts.current.size) {
      stroke.current = { mode: 'none' };
      const what = e.type === 'pointercancel' ? null : swipeOf(p[0] - s.x0, p[1] - s.y0, s.z0, boxRef.current.w);
      if (what === 'shuffle') onShuffle();
      else if (what === 'back') onBack();
      return;
    }
    if (s.mode === 'pinch') {
      // the pinch ends: a zoom close to 1 goes home; a finger still down pans from here (never a swipe)
      const cur = pzRef.current;
      if (cur.z < 1.05) setPz(home(boxRef.current, fitRef.current));
      const left = [...pts.current.entries()][0];
      if (left) stroke.current = { mode: 'one', id: left[0], x0: left[1][0], y0: left[1][1], start: cur.z < 1.05 ? home(boxRef.current, fitRef.current) : cur, z0: 2 };
      else stroke.current = { mode: 'none' };
      // a pinch that ended at rest re-runs the settle step
      if (!left) setPz((x) => ({ ...x }));
      return;
    }
    if (!pts.current.size) { stroke.current = { mode: 'none' }; setPz((x) => ({ ...x })); }
  };

  const k = fit.h * pz.z;
  const showSharp = !!drawn && drawn.key === key && drawn.z === pz.z && pz.z > 1;
  return (
    <div class="preview" data-testid="preview" role="dialog" aria-label="Full-size preview">
      <div class="pvbox" ref={boxEl} data-testid="preview-box" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <canvas ref={base} data-testid="preview-base" style={{ left: `${pz.tx}px`, top: `${pz.ty}px`, width: `${fit.w * pz.z}px`, height: `${fit.h * pz.z}px` }} />
        <canvas ref={sharp} data-testid="preview-sharp" data-shown={showSharp ? '' : undefined}
          style={showSharp && drawn ? { left: `${pz.tx}px`, top: `${pz.ty + (drawn.y0 * k) / drawn.H}px`, width: `${fit.w * pz.z}px`, height: `${((drawn.y1 - drawn.y0) * k) / drawn.H}px` } : { display: 'none' }} />
      </div>
      <div class="pvzoom" data-testid="preview-zoom" aria-live="polite">{zoomLabel(pz.z)}</div>
      <button class="pvclose" data-testid="preview-close" aria-label="Close preview" onClick={onClose}><Icon n="close" /></button>
      {pz.z <= 1 && <div class="pvhint" data-testid="preview-hint">Swipe to shuffle · pinch to zoom</div>}
    </div>
  );
}
