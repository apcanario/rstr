/**
 * The height field of the topo family (spec 8.0 Topography, row R23): one field per design, made from the graphic
 * seed, read by every graphic of the family (topo, ridges, flow, relief, sections), so a topo and a relief cut into
 * it describe the same land. The field is a sum of shaped hills in the page's own coordinates, one of seven
 * landforms, cropped by a zoom about its landmark (the summit, the basin floor, the saddle point), so the landmark
 * sits on the same page point at every crop. Pure: nothing here draws.
 *
 * A graphic finds its field in its item's params: `fs` (the field's seed), `land`, `crop` and the page `fx`, `fy`,
 * `fw`, `fh` (in the item's own frame). The Swiss graphics part writes them (`fieldParams`); a graphic drawn alone
 * (a contact sheet, a test) has none and takes a field made from its own stream over its own box.
 */
import type { Rect } from '../geom';
import { rng } from '../rng';
import type { Range } from './types';

/** The seven landforms of spec 8.0, in the order of the `landform` parameter. */
export const LANDFORMS = ['summit', 'twin', 'ridge', 'basin', 'saddle', 'coast', 'islands'] as const;
/** Every graphic that reads the design's height field. */
export const TOPO_FAMILY = ['topo', 'ridges', 'flow', 'relief', 'sections'] as const;
export const isTopoFamily = (n: string) => (TOPO_FAMILY as readonly string[]).includes(n);

/** The field's two parameters (topo's `landform` and `crop`, spec 8.0): they belong to the design, not to one graphic. */
export const LANDFORM_RANGE: Range = { min: 0, max: 6, def: 0, int: true, own: true };
export const CROP_RANGE: Range = { min: 0, max: 1, def: 0, own: true };
/** The zoom at the closest crop: the whole massif at crop 0, a close-up of three or four lines at crop 1. */
export const MAX_ZOOM = 6;

export interface FieldSpec { seed: number; land: number; crop: number; page: Rect; }
interface Hill { x: number; y: number; a: number; sx: number; sy: number; c: number; s: number; }
export interface Field {
  spec: FieldSpec;
  /** Height at a point of the item's frame. */
  at(x: number, y: number): number;
  /** The lowest and highest heights over the whole page at crop 0 (contour levels are spaced over these). */
  lo: number; hi: number;
  /** The landmark, in the frame: summit, basin floor or saddle point; the zoom keeps it in place. */
  mark: [number, number];
  /** A coast or islands: heights at the sea are 0 exactly, and the shoreline is drawn heavy. */
  sea: boolean;
}

/** The field's parameters as an item's params carry them. */
export function fieldParams(fs: FieldSpec): Record<string, number> {
  return { fs: fs.seed, land: fs.land, crop: fs.crop, fx: fs.page.x, fy: fs.page.y, fw: fs.page.w, fh: fs.page.h };
}
/** The field an item's params name, or (drawn alone) one from the stream over the box. */
export function fieldSpecOf(p: Record<string, number>, box: Rect, r: () => number): FieldSpec {
  if (typeof p.fs === 'number' && typeof p.fw === 'number') return { seed: p.fs, land: p.land ?? 0, crop: p.crop ?? 0, page: { x: p.fx, y: p.fy, w: p.fw, h: p.fh } };
  return { seed: Math.floor(r() * 4294967296), land: p.landform ?? p.land ?? 0, crop: p.crop ?? 0, page: box };
}

const memo = new Map<string, Field>();
/** The field of a spec (memoised: every graphic of a design asks for the same one). */
export function fieldOf(fs: FieldSpec): Field {
  const key = `${fs.seed}|${fs.land}|${fs.crop}|${fs.page.x}|${fs.page.y}|${fs.page.w}|${fs.page.h}`;
  let f = memo.get(key);
  if (!f) {
    f = build(fs);
    if (memo.size > 64) memo.clear();
    memo.set(key, f);
  }
  return f;
}

function build(fs: FieldSpec): Field {
  const r = rng(fs.seed), P = fs.page, S = Math.max(1, Math.min(P.w, P.h));
  const land = Math.max(0, Math.min(LANDFORMS.length - 1, Math.round(fs.land))), form = LANDFORMS[land];
  const U = P.w / S, V = P.h / S;
  // the landmark, in page units (the shorter side is 1), well inside the page
  const mx = U * (0.3 + 0.4 * r()), my = V * (0.3 + 0.4 * r());
  const th = r() * Math.PI, dx = Math.cos(th), dy = Math.sin(th);
  const hills: Hill[] = [];
  const hill = (x: number, y: number, a: number, sx: number, sy = sx, ang = 0) => hills.push({ x, y, a, sx, sy, c: Math.cos(ang), s: Math.sin(ang) });
  const minor = (n: number, spread: number, amp: number, size: number) => {
    for (let i = 0; i < n; i++) hill(mx + (r() - 0.5) * 2 * spread * U, my + (r() - 0.5) * 2 * spread * V, amp * (0.3 + 0.7 * r()), size * (0.5 + r()));
  };
  // the lie of the land round the form: broad, low swells over the whole page, so the lines reach its edges
  const terrain = (n: number, amp: number) => {
    for (let i = 0; i < n; i++) hill(U * r(), V * r(), amp * (0.4 + 0.6 * r()) * (r() < 0.3 ? -1 : 1), 0.3 + 0.3 * r(), 0.3 + 0.3 * r(), r() * Math.PI);
  };
  let sea = 0, slope: { k: number } | null = null;
  switch (form) {
    case 'summit':
      hill(mx, my, 1, 0.3 + 0.1 * r(), 0.24 + 0.1 * r(), th);
      minor(4, 0.45, 0.28, 0.1);
      terrain(5, 0.3);
      break;
    case 'twin': {
      const d = 0.28 + 0.12 * r();
      hill(mx, my, 1, 0.17 + 0.05 * r());
      hill(mx + dx * d, my + dy * d, 0.72 + 0.18 * r(), 0.15 + 0.05 * r());
      minor(3, 0.45, 0.2, 0.09);
      terrain(5, 0.28);
      break;
    }
    case 'ridge':
      hill(mx, my, 1, 0.55 + 0.25 * r(), 0.08 + 0.06 * r(), th);
      for (let i = 0; i < 4; i++) { const t = (r() - 0.5) * 0.9; hill(mx + dx * t, my + dy * t, 0.12 + 0.18 * r(), 0.06 + 0.06 * r()); }
      minor(2, 0.5, 0.15, 0.08);
      terrain(5, 0.25);
      break;
    case 'basin': {
      hill(mx, my, -1, 0.26 + 0.08 * r());
      const n = 7, R = 0.3 + 0.05 * r();
      for (let i = 0; i < n; i++) { const a = th + (i / n) * Math.PI * 2 + r() * 0.4; hill(mx + Math.cos(a) * R, my + Math.sin(a) * R, 0.15 + 0.3 * r(), 0.1 + 0.06 * r()); }
      terrain(4, 0.25);
      break;
    }
    case 'saddle': {
      const d = 0.24 + 0.06 * r(), s = 0.17 + 0.04 * r();
      hill(mx + dx * d, my + dy * d, 1, s); hill(mx - dx * d, my - dy * d, 0.85 + 0.15 * r(), s);
      hill(mx - dy * d, my + dx * d, -0.75, s); hill(mx + dy * d, my - dx * d, -0.7 - 0.1 * r(), s);
      terrain(4, 0.2);
      break;
    }
    case 'coast':
      // the land rises across the page from a sea on one side; the summit is a hill on the land
      slope = { k: 0.9 + 0.4 * r() };
      hill(mx, my, 0.9, 0.22 + 0.08 * r());
      minor(5, 0.5, 0.22, 0.08);
      sea = 0.3;
      break;
    case 'islands': {
      hill(mx, my, 1, 0.11 + 0.05 * r());
      const n = 3 + Math.floor(r() * 5);
      for (let i = 0; i < n; i++) hill(U * (0.08 + 0.84 * r()), V * (0.08 + 0.84 * r()), 0.45 + 0.4 * r(), 0.05 + 0.08 * r());
      sea = 0.28;
      break;
    }
  }
  const raw = (u: number, v: number) => {
    let z = 0;
    for (const h of hills) {
      const ex = u - h.x, ey = v - h.y, a = (ex * h.c + ey * h.s) / h.sx, b = (-ex * h.s + ey * h.c) / h.sy;
      z += h.a * Math.exp(-(a * a + b * b));
    }
    if (slope) z += slope.k * ((u - mx) * dx + (v - my) * dy + 0.32);
    return sea ? Math.max(0, z - sea) : z;
  };
  const Z = Math.pow(MAX_ZOOM, Math.max(0, Math.min(1, fs.crop)));
  // levels over the whole massif at crop 0: a close-up shows a few of them, not a new set
  let lo = Infinity, hi = -Infinity;
  for (let j = 0; j <= 48; j++) for (let i = 0; i <= 48; i++) { const z = raw((U * i) / 48, (V * j) / 48); if (z < lo) lo = z; if (z > hi) hi = z; }
  if (sea) lo = 0;
  if (hi - lo < 1e-6) hi = lo + 1;
  const mxW = P.x + mx * S, myW = P.y + my * S;
  return {
    spec: fs, lo, hi, sea: sea > 0, mark: [mxW, myW],
    at: (x, y) => raw(mx + ((x - P.x) / S - mx) / Z, my + ((y - P.y) / S - my) / Z),
  };
}

/** The field sampled on a lattice over a box: heights at (x0 + i step, y0 + j step), for the marching and the screens. */
export interface Grid { x0: number; y0: number; step: number; nx: number; ny: number; z: Float32Array; }
export function sample(f: Field, box: Rect, step: number): Grid {
  const nx = Math.ceil(box.w / step) + 1, ny = Math.ceil(box.h / step) + 1, z = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = f.at(box.x + i * step, box.y + j * step);
  return { x0: box.x, y0: box.y, step, nx, ny, z };
}
/**
 * The lattice one step wider than the box all round, its outer ring set below every height: every contour of it is a
 * closed ring, so the region above a level is the even-odd fill of that level's rings (clipped to the box).
 */
export function sampleClosed(f: Field, box: Rect, step: number): Grid {
  const g = sample(f, { x: box.x - step, y: box.y - step, w: box.w + 2 * step, h: box.h + 2 * step }, step), { nx, ny, z } = g;
  const low = f.lo - (f.hi - f.lo) - 1;
  for (let i = 0; i < nx; i++) { z[i] = low; z[(ny - 1) * nx + i] = low; }
  for (let j = 0; j < ny; j++) { z[j * nx] = low; z[j * nx + nx - 1] = low; }
  return g;
}
/** A height read off the lattice, bilinear. */
export function gridAt(g: Grid, x: number, y: number): number {
  const u = Math.max(0, Math.min(g.nx - 1.000001, (x - g.x0) / g.step)), v = Math.max(0, Math.min(g.ny - 1.000001, (y - g.y0) / g.step));
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * g.nx + i;
  return (g.z[k] * (1 - a) + g.z[k + 1] * a) * (1 - b) + (g.z[k + g.nx] * (1 - a) + g.z[k + g.nx + 1] * a) * b;
}
/** The slope off the lattice (height per px), x and y. */
export function gridGrad(g: Grid, x: number, y: number): [number, number] {
  const h = g.step * 0.5;
  return [(gridAt(g, x + h, y) - gridAt(g, x - h, y)) / (2 * h), (gridAt(g, x, y + h) - gridAt(g, x, y - h)) / (2 * h)];
}

/**
 * Contour lines at each level (ascending) as polylines: marching squares in one pass over the cells (a cell meets
 * only the levels between its lowest and highest corner), segments chained across shared cell edges. Open lines end
 * on the box edge; closed ones repeat their first point.
 */
export function contourSet(g: Grid, levels: number[]): number[][][] {
  const { nx, ny, z, step, x0, y0 } = g, n = levels.length;
  const segs: number[][] = levels.map(() => []);
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const k = j * nx + i, a = z[k], b = z[k + 1], c = z[k + nx + 1], d = z[k + nx];
    const lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d);
    if (hi <= levels[0] || lo > levels[n - 1]) continue;
    const top = 2 * k, bot = 2 * (k + nx), lft = 2 * k + 1, rgt = 2 * (k + 1) + 1;
    // the first level at or above the cell's lowest corner (levels ascend)
    let q = 0, h = n;
    while (q < h) { const m = (q + h) >> 1; if (levels[m] < lo) q = m + 1; else h = m; }
    for (; q < n && levels[q] < hi; q++) {
      const L = levels[q], S = segs[q];
      const m = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0);
      switch (m) {
        case 1: case 14: S.push(lft, bot); break;
        case 2: case 13: S.push(bot, rgt); break;
        case 3: case 12: S.push(lft, rgt); break;
        case 4: case 11: S.push(top, rgt); break;
        case 6: case 9: S.push(top, bot); break;
        case 7: case 8: S.push(lft, top); break;
        case 5: S.push(lft, top, bot, rgt); break;
        case 10: S.push(lft, bot, top, rgt); break;
      }
    }
  }
  // each edge joins at most two segments (the cells on either side): adjacency in two typed arrays, reset per level
  const E = 2 * nx * ny, s0 = new Int32Array(E).fill(-1), s1 = new Int32Array(E).fill(-1);
  return segs.map((sg, li) => {
    const L = levels[li];
    const pt = (id: number, out: number[]) => {
      const k = id >> 1, i = k % nx, j = (k - i) / nx;
      if ((id & 1) === 0) { const a = z[k], b = z[k + 1]; out.push(x0 + (i + (L - a) / (b - a)) * step, y0 + j * step); }
      else { const a = z[k], b = z[k + nx]; out.push(x0 + i * step, y0 + (j + (L - a) / (b - a)) * step); }
    };
    for (let s = 0; s < sg.length; s += 2) for (let q = 0; q < 2; q++) { const e = sg[s + q]; if (s0[e] < 0) s0[e] = s; else s1[e] = s; }
    const used = new Uint8Array(sg.length / 2), out: number[][] = [];
    const free = (e: number) => (s0[e] >= 0 && !used[s0[e] / 2] ? s0[e] : s1[e] >= 0 && !used[s1[e] / 2] ? s1[e] : -1);
    // from edge e, along unused segments: the edges passed, in order (a closed line comes back to where it began)
    const extend = (e: number): number[] => {
      const ids: number[] = [];
      for (;;) {
        const cand = free(e);
        if (cand < 0) return ids;
        used[cand / 2] = 1;
        e = sg[cand] === e ? sg[cand + 1] : sg[cand];
        ids.push(e);
      }
    };
    for (let s = 0; s < sg.length; s += 2) {
      if (used[s / 2]) continue;
      used[s / 2] = 1;
      const a = sg[s], b = sg[s + 1], fwd = extend(b), bwd = extend(a);
      const line: number[] = [];
      for (let i = bwd.length - 1; i >= 0; i--) pt(bwd[i], line);
      pt(a, line); pt(b, line);
      for (const id of fwd) pt(id, line);
      out.push(line);
    }
    for (const e of sg) { s0[e] = -1; s1[e] = -1; }
    return out;
  });
}
/** Contour lines at one level (see contourSet). */
export const contours = (g: Grid, L: number): number[][] => contourSet(g, [L])[0];
