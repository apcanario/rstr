/**
 * Heavy bars meeting at right angles (spec 8.13, R33): an L, a T, a cross, or a stair of two or three steps; a small
 * square or disc may end the first arm. Weight 0.03 to 0.2 of the box's short side; the arms' lengths step by a named
 * progression (spec 8.0); one role (every bar `a`) or two (level bars `a`, upright bars `ink`). `turn` mirrors the
 * figure across, down or both, so every corner of the box can hold its joint. Everything lies inside the box (tested).
 */
import type { Rect } from '../geom';
import { SERIES_RANGE, paintPrims, paramsOf, seriesOf, terms, type Constructed, type Prim } from './construct';

export const ELBOW_FORMS = ['L', 'T', 'cross', 'stair'] as const;

export function elbowGeom(R: Rect, p: Record<string, number>, _r?: () => number) {
  const form = ELBOW_FORMS[Math.round(p.form) % 4], S = Math.min(R.w, R.h), wt = Math.max(1, S * Math.max(0.03, Math.min(0.2, p.weight)));
  const t = terms(seriesOf(p.series), 3), two = Math.round(p.roles) === 2;
  const turn = Math.round(p.turn) % 4, fx = turn === 1 || turn === 3, fy = turn >= 2;
  // in a unit frame: x across from the left, y down from the top, then mirrored into the box
  const W = R.w, H = R.h;
  const bars: { x: number; y: number; w: number; h: number; level: boolean }[] = [];
  const lv = (x: number, y: number, w: number) => bars.push({ x, y, w, h: wt, level: true });
  const up = (x: number, y: number, h: number) => bars.push({ x, y, w: wt, h, level: false });
  // the arms' lengths: the progression's terms, the longest the box's side
  const share = (i: number) => t[i] / t[2];
  let end: [number, number] = [0, 0];
  if (form === 'L') {
    // the joint at the bottom left: an upright arm and a level arm
    const a = H * Math.max(share(1), 0.5), b = W * Math.max(share(0) * 1.5, 0.45);
    up(0, H - a, a); lv(0, H - wt, b);
    end = [b - wt / 2, H - wt / 2];
  } else if (form === 'T') {
    // a level bar across the top, an upright stem from it, set off centre by the progression
    const x = (W - wt) * (t[0] / (t[0] + t[1])), a = H * Math.max(share(1), 0.5);
    lv(0, 0, W); up(x, 0, a);
    end = [x + wt / 2, a - wt / 2];
  } else if (form === 'cross') {
    const x = (W - wt) * (t[0] / (t[0] + t[2])), y = (H - wt) * (t[1] / (t[1] + t[2]));
    lv(0, y, W); up(x, 0, H);
    end = [W - wt / 2, y + wt / 2];
  } else {
    // a stair of two or three steps from the bottom left to the top right, each step's run and rise by the progression
    const n = Math.round(p.steps), runs = terms(seriesOf(p.series), n), rs = runs.reduce((a, b) => a + b, 0);
    let x = 0, y = H;
    for (let i = 0; i < n; i++) {
      const run = ((W - wt) * runs[i]) / rs, rise = ((H - wt) * runs[i]) / rs;
      lv(x, y - wt, run + wt); up(x + run, y - rise - wt, rise + wt);
      x += run; y -= rise;
    }
    end = [W - wt / 2, wt / 2];
  }
  const m = (b: { x: number; y: number; w: number; h: number }) => ({ x: R.x + (fx ? W - b.x - b.w : b.x), y: R.y + (fy ? H - b.y - b.h : b.y), w: b.w, h: b.h });
  const prims: Prim[] = bars.map((b) => ({ t: 'rect', ...m(b), c: two && !b.level ? 'ink' : 'a' }) as Prim);
  // a small square or disc ends the first arm, kept inside the box
  const cap = Math.round(p.cap), cs = Math.min(wt * 2.4, S * 0.3);
  if (cap > 0) {
    const ex = R.x + (fx ? W - end[0] : end[0]), ey = R.y + (fy ? H - end[1] : end[1]);
    const cx = Math.max(R.x + cs / 2, Math.min(R.x + W - cs / 2, ex)), cy = Math.max(R.y + cs / 2, Math.min(R.y + H - cs / 2, ey));
    prims.push(cap === 1 ? { t: 'rect', x: cx - cs / 2, y: cy - cs / 2, w: cs, h: cs, c: two ? 'ink' : 'a' } : { t: 'disc', x: cx, y: cy, r: cs / 2, c: two ? 'ink' : 'a' });
  }
  return { prims, bars: bars.map(m), weight: wt, form };
}

export const elbow: Constructed = {
  name: 'elbow',
  series: ['weight'],
  params: {
    form: { min: 0, max: 3, def: 0, int: true },     // an L, a T, a cross, a stair
    weight: { min: 0.03, max: 0.2, def: 0.08 },       // share of the box's short side
    series: { ...SERIES_RANGE, def: 1 },             // the arms' lengths
    turn: { min: 0, max: 3, def: 0, int: true },      // mirrored across, down or both
    cap: { min: 0, max: 2, def: 0, int: true },       // none, a square or a disc at the first arm's end
    roles: { min: 1, max: 2, def: 1, int: true },     // one role, or level and upright in two
    steps: { min: 2, max: 3, def: 2, int: true },     // a stair's steps
  },
  inert: (p) => (Number(p.form) === 3 ? [] : ['steps']),
  geom: elbowGeom,
  shows: (p) => (Math.round(p.roles) === 2 ? ['a', 'ink'] : ['a']),
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, elbowGeom(g.box, paramsOf(g, elbow), r).prims, g.colours, T);
  },
};
