/**
 * A shaped gradient (spec 8.0, R22): one shape (disc, ring, half disc, square, band, triangle, pill) whose fill runs
 * from one role to another (a to ground, or a to ink), straight at a module angle or radial. Five renders: steps (flat
 * tints mixed from the two roles, s0 to s8), halftone (dots of a that grow), line screen (lines of a that thicken),
 * dither (hard cells in an ordered 4 x 4 pattern) and blend (a smooth run). A style lists the renders it may draw
 * (`allowRender`): Swiss steps, halftone and line screen; Brutalist those and dither; blend waits for Now (R25).
 */
import type { Rect } from '../geom';
import { MODULE_RANGE, bar, merged, moduleOf, shapeBounds, paintPrims, paramsOf, type Constructed, type KeyMix, type Prim, type Shape } from './construct';

export const SHADE_SHAPES = ['disc', 'ring', 'half', 'square', 'band', 'triangle', 'pill'] as const;
export const SHADE_RENDERS = ['steps', 'halftone', 'screen', 'dither', 'blend'] as const;
export type ShadeRender = (typeof SHADE_RENDERS)[number];
/** The renders each prime style may draw (spec 8.1, 8.3), as values of the `render` parameter. */
export const SWISS_RENDERS = [0, 1, 2];
export const BRUTAL_RENDERS = [0, 1, 2, 3];
/** A render value a style does not allow is moved to one it does (the same value always to the same one). */
export const allowRender = (v: number, allowed: readonly number[]): number => (allowed.includes(Math.round(v)) ? Math.round(v) : allowed[Math.abs(Math.round(v)) % allowed.length]);

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function shadeShape(R: Rect, p: Record<string, number>): Shape {
  // the whole box (an item param, not a ranged one: the layout's choice, Swiss Now `edge`, review R25 S3)
  if (p.whole === 1) return { t: 'rect', x: R.x, y: R.y, w: R.w, h: R.h };
  const S = Math.min(R.w, R.h) * p.size, cx = R.x + R.w / 2, cy = R.y + R.h / 2, h = S / 2;
  switch (SHADE_SHAPES[Math.round(p.shape)] ?? 'disc') {
    case 'ring': return { t: 'ring', x: cx, y: cy, r0: h * 0.45, r1: h };
    case 'half': return { t: 'ring', x: cx, y: cy + h / 2, r0: 0, r1: h, a0: 180, a1: 360 };
    case 'square': return { t: 'rect', x: cx - h, y: cy - h, w: S, h: S };
    case 'band': return { t: 'rect', x: R.x, y: cy - h / 2, w: R.w, h };
    case 'triangle': return { t: 'poly', pts: [cx, cy - h, cx + h, cy + h, cx - h, cy + h] };
    case 'pill': {
      const r = h / 2, a = Math.min(R.w * 0.45, S) - r, pts: number[] = [];
      for (let k = 0; k <= 16; k++) { const t = -Math.PI / 2 + (Math.PI * k) / 16; pts.push(cx + a + Math.cos(t) * r, cy + Math.sin(t) * r); }
      for (let k = 0; k <= 16; k++) { const t = Math.PI / 2 + (Math.PI * k) / 16; pts.push(cx - a + Math.cos(t) * r, cy + Math.sin(t) * r); }
      return { t: 'poly', pts };
    }
    default: return { t: 'disc', x: cx, y: cy, r: h };
  }
}
export function shadeGeom(R: Rect, p: Record<string, number>, _r: () => number) {
  const shape = shadeShape(R, p), B = shapeBounds(shape), render = SHADE_RENDERS[Math.round(p.render)] ?? 'steps';
  const n = Math.round(p.steps), radial = Math.round(p.radial) === 1, to = Math.round(p.to) === 1 ? 'ink' : 'bg';
  const cx = B.x + B.w / 2, cy = B.y + B.h / 2, half = Math.hypot(B.w, B.h) / 2;
  const ang = Math.round(p.dir) * moduleOf(p.module), rad = (ang * Math.PI) / 180, dx = Math.cos(rad), dy = Math.sin(rad);
  // u: 0 at the a end, 1 at the other; straight: across the shape's bounds along the angle; radial: out from the centre
  const ext = Math.abs(dx) * B.w / 2 + Math.abs(dy) * B.h / 2 || 1;
  const u = (x: number, y: number) => Math.max(0, Math.min(1, radial ? Math.hypot(x - cx, y - cy) / half : ((x - cx) * dx + (y - cy) * dy) / (2 * ext) + 0.5));
  // the screen's pitch: from a fine screen (1% of the width) to a few huge dots or bars (14%)
  const pitch = Number(p.W) * 0.01 * Math.pow(14, p.screen);
  const items: Prim[] = [];
  if (render === 'steps') {
    for (let j = 0; j < n; j++) {
      const c = 's' + j;
      if (radial) items.push({ t: 'disc', x: cx, y: cy, r: half * (1 - j / n) + 1, c: 's' + (n - 1 - j) });
      else { const o = ((j + 0.5) / n - 0.5) * 2 * ext; items.push({ t: 'poly', pts: bar(cx + dx * o, cy + dy * o, ang + 90, half, (2 * ext) / n + 1, half), c }); }
    }
  } else if (render === 'blend') {
    items.push({ ...shape, c: radial ? { rad: [cx, cy, 0, half], from: 'a', to } : { lin: [cx - dx * ext, cy - dy * ext, cx + dx * ext, cy + dy * ext], from: 'a', to } } as Prim);
  } else {
    items.push({ ...shape, c: to } as Prim);
    if (render === 'halftone') {
      // dots on a grid turned by the angle; area grows with 1 - u, so the a end is solid
      const c = Math.cos(rad + Math.PI / 4), s = Math.sin(rad + Math.PI / 4), m = Math.ceil(half / pitch) + 1;
      for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
        const x = cx + (i * c - j * s) * pitch, y = cy + (i * s + j * c) * pitch;
        const r = pitch * 0.72 * Math.sqrt(1 - u(x, y));
        if (r > 0.4) items.push({ t: 'disc', x, y, r, c: 'a' });
      }
    } else if (render === 'screen') {
      if (radial) for (let k = 0; k * pitch < half; k++) {
        const r = (k + 0.5) * pitch, w = pitch * (1 - u(cx + r, cy));
        if (w > 0.4) items.push({ t: 'ring', x: cx, y: cy, r0: Math.max(0, r - w / 2), r1: r + w / 2, c: 'a' });
      } else for (let k = -Math.ceil(half / pitch); k * pitch < half; k++) {
        const ox = cx + dx * (k + 0.5) * pitch, oy = cy + dy * (k + 0.5) * pitch, w = pitch * (1 - u(ox, oy));
        if (w > 0.4) items.push({ t: 'poly', pts: bar(ox, oy, ang + 90, half, w, half), c: 'a' });
      }
    } else {
      // dither: hard cells a quarter of the pitch, at least 2 px, a or not by the ordered 4 x 4 threshold; runs merged
      const cell = Math.max(2, pitch / 4), nx = Math.ceil(B.w / cell), ny = Math.ceil(B.h / cell);
      for (let j = 0; j < ny; j++) {
        let run = -1;
        for (let i = 0; i <= nx; i++) {
          const on = i < nx && 1 - u(B.x + (i + 0.5) * cell, B.y + (j + 0.5) * cell) > (BAYER[(j % 4) * 4 + (i % 4)] + 0.5) / 16;
          if (on && run < 0) run = i;
          if (!on && run >= 0) { items.push({ t: 'rect', x: B.x + run * cell, y: B.y + j * cell, w: (i - run) * cell, h: cell, c: 'a' }); run = -1; }
        }
      }
    }
  }
  // a screen's or a dither's marks are one colour on one ground: filled as one path (the ground stays first)
  const list = render === 'steps' || render === 'blend' ? items : [items[0], ...merged(items.slice(1))];
  return { prims: [{ t: 'clip', shape, items: list }] as Prim[], shape, render, pitch, to };
}

export const shade: Constructed = {
  name: 'shade',
  // what a Programme series may step (spec 8.1: a turn, a size, a weight, a count or a cut; review R25 S1)
  series: (p) => (Math.round(p.render) === 0 ? ['steps', 'size'] : ['size']),
  params: {
    shape: { min: 0, max: 6, def: 0, int: true },    // disc, ring, half disc, square, band, triangle, pill
    render: { min: 0, max: 4, def: 0, int: true },   // steps, halftone, line screen, dither, blend
    steps: { min: 3, max: 9, def: 5, int: true },
    screen: { min: 0, max: 1, def: 0.35 },           // pitch of a screen or dither: 1% to 14% of the width
    radial: { min: 0, max: 1, def: 0, int: true },
    module: { ...MODULE_RANGE, def: 4 },
    dir: { min: 0, max: 7, def: 2, int: true },      // the straight run's angle, in modules
    to: { min: 0, max: 1, def: 0, int: true },       // from a to the ground, or to ink
    size: { min: 0.5, max: 1, def: 0.9 },            // the shape, share of the box's short side
  },
  geom: shadeGeom,
  shows: (p) => {
    const to = Math.round(p.to) === 1 ? 'ink' : 'bg', r = SHADE_RENDERS[Math.round(p.render)] ?? 'steps';
    if (r === 'steps') return Array.from({ length: Math.round(p.steps) }, (_, j) => 's' + j);
    if (r === 'blend') return Array.from({ length: 9 }, (_, j) => 'b' + j);
    return ['a', to];
  },
  mixes: (p) => {
    const to = Math.round(p.to) === 1 ? 'ink' : 'bg', r = SHADE_RENDERS[Math.round(p.render)] ?? 'steps', out: Record<string, KeyMix> = {};
    if (r === 'steps') { const n = Math.round(p.steps); for (let j = 0; j < n; j++) out['s' + j] = { a: 'a', b: to, k: j / (n - 1) }; }
    // a blend's colours for the contrast rule: nine samples along the run
    if (r === 'blend') for (let j = 0; j < 9; j++) out['b' + j] = { a: 'a', b: to, k: j / 8 };
    return out;
  },
  draw(ctx, g, r, T) {
    paintPrims(ctx, g.box, shadeGeom(g.box, paramsOf(g, shade), r).prims, g.colours, T);
  },
};
