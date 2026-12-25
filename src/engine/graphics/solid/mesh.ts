/**
 * Bodies for Vaporwave's second draw (spec 8.4): meshes made by code, from primitives and from distance fields. A mesh is
 * plain arrays; `q` is each corner's place on the body before it was bent or turned, which the paint reads per pixel.
 */
export type V3 = [number, number, number];
export interface Mesh { pos: number[]; nor: number[]; q: number[]; idx: number[]; /** per triangle: which paint */ mat: number[]; }
export const mesh = (): Mesh => ({ pos: [], nor: [], q: [], idx: [], mat: [] });

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** A smooth curve through points [x, y] (x rising), monotone between them. */
export function curve(ps: [number, number][]): (x: number) => number {
  const n = ps.length, m = ps.map((_, i) => {
    if (i === 0 || i === n - 1) { const j = i ? i - 1 : 0; return (ps[j + 1][1] - ps[j][1]) / (ps[j + 1][0] - ps[j][0]); }
    const a = (ps[i][1] - ps[i - 1][1]) / (ps[i][0] - ps[i - 1][0]), b = (ps[i + 1][1] - ps[i][1]) / (ps[i + 1][0] - ps[i][0]);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (x) => {
    if (x <= ps[0][0]) return ps[0][1];
    if (x >= ps[n - 1][0]) return ps[n - 1][1];
    let i = 1; while (ps[i][0] < x) i++;
    const [x0, y0] = ps[i - 1], [x1, y1] = ps[i], h = x1 - x0, t = (x - x0) / h, u = 1 - t;
    return y0 * (1 + 2 * t) * u * u + m[i - 1] * h * t * u * u + y1 * t * t * (3 - 2 * t) - m[i] * h * t * t * u;
  };
}
export const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
/** Signed distance to a polygon in the plane. */
export function poly(ps: [number, number][]): (x: number, y: number) => number {
  const n = ps.length;
  return (x, y) => {
    let d = Infinity, s = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ex = ps[j][0] - ps[i][0], ey = ps[j][1] - ps[i][1], wx = x - ps[i][0], wy = y - ps[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), bx = wx - ex * t, by = wy - ey * t;
      d = Math.min(d, bx * bx + by * by);
      const a = y >= ps[i][1], b = y < ps[j][1], c = ex * wy > ey * wx;
      if ((a && b && c) || (!a && !b && !c)) s = -s;
    }
    return s * Math.sqrt(d);
  };
}
/** A flat plate of a polygon, its edge round: thickness 2r. */
export const plate = (d2: number, z: number, r: number) => Math.hypot(Math.max(d2 + r, 0), z) - r;
export const ell = (x: number, y: number, z: number, a: number, b: number, c: number) => {
  const k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c));
  return k1 < 1e-9 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
};
export function cone(x: number, y: number, z: number, a: V3, b: V3, r1: number, r2: number): number {
  const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * ax + py * ay + pz * az) / (ax * ax + ay * ay + az * az), 0, 1);
  return Math.hypot(px - ax * t, py - ay * t, pz - az * t) - (r1 + (r2 - r1) * t);
}

/**
 * The surface of a distance field in a box, as a mesh (surface nets). Only the cells near the surface are read: a coarse
 * pass drops the rest. `at` gives a corner's `q` (default: its place) and `mat` its paint.
 */
export function skin(f: (x: number, y: number, z: number) => number, lo: V3, hi: V3, res: number, at?: (x: number, y: number, z: number) => V3, mat = 0): Mesh {
  const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), h = size / res, B = 4;
  const nx = Math.ceil((hi[0] - lo[0]) / h / B) * B + 1, ny = Math.ceil((hi[1] - lo[1]) / h / B) * B + 1, nz = Math.ceil((hi[2] - lo[2]) / h / B) * B + 1;
  const V = new Float32Array(nx * ny * nz).fill(9), id = (i: number, j: number, k: number) => i + nx * (j + ny * k), near: [number, number, number][] = [];
  for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
    const d = f(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h);
    if (Math.abs(d) < h * B * 1.15) near.push([i, j, k]);
  }
  for (const [i0, j0, k0] of near) for (let k = k0; k <= k0 + B; k++) for (let j = j0; j <= j0 + B; j++) for (let i = i0; i <= i0 + B; i++) {
    const n = id(i, j, k);
    if (V[n] === 9) V[n] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  }
  const M = mesh(), vert = new Int32Array(nx * ny * nz).fill(-1), e = h * 0.6;
  const cells: number[] = [];
  for (const [i0, j0, k0] of near) for (let k = k0; k < k0 + B; k++) for (let j = j0; j < j0 + B; j++) for (let i = i0; i < i0 + B; i++) {
    let n = 0, sx = 0, sy = 0, sz = 0;
    const g = (a: number, b: number, c: number) => V[id(i + a, j + b, k + c)];
    const edge = (a: number, b: number, c: number, x: number, y: number, z: number) => { const p = g(a, b, c), q = g(x, y, z); if (p < 0 !== q < 0) { const t = p / (p - q); sx += a + (x - a) * t; sy += b + (y - b) * t; sz += c + (z - c) * t; n++; } };
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { edge(0, a, b, 1, a, b); edge(a, 0, b, a, 1, b); edge(a, b, 0, a, b, 1); }
    if (!n) continue;
    const x = lo[0] + (i + sx / n) * h, y = lo[1] + (j + sy / n) * h, z = lo[2] + (k + sz / n) * h;
    const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e), gx = a - b - c + d, gy = c + d - a - b, gz = b + d - a - c, L = Math.hypot(gx, gy, gz) || 1;
    vert[id(i, j, k)] = M.pos.length / 3;
    // onto the surface itself, so a thin fin has a clean edge
    const off = clamp(f(x, y, z), -h, h) * 0.9, X = x - (gx / L) * off, Y = y - (gy / L) * off, Z = z - (gz / L) * off;
    M.pos.push(X, Y, Z); M.nor.push(gx / L, gy / L, gz / L); M.q.push(...(at ? at(X, Y, Z) : [X, Y, Z]));
    cells.push(i, j, k);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) M.idx.push(a, b, c, a, c, d); else M.idx.push(a, c, b, a, d, c); M.mat.push(mat, mat); };
  for (let n = 0; n < cells.length; n += 3) {
    const i = cells[n], j = cells[n + 1], k = cells[n + 2], s = V[id(i, j, k)] < 0;
    if (j && k && s !== V[id(i + 1, j, k)] < 0) quad(vert[id(i, j, k)], vert[id(i, j - 1, k)], vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], s);
    if (i && k && s !== V[id(i, j + 1, k)] < 0) quad(vert[id(i, j, k)], vert[id(i, j, k - 1)], vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], s);
    if (i && j && s !== V[id(i, j, k + 1)] < 0) quad(vert[id(i, j, k)], vert[id(i - 1, j, k)], vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], s);
  }
  return M;
}

/** The normal of a piece of surface from its two directions, of length one; 0 where it has no size. */
function across(u0: V3, u1: V3, v0: V3, v1: V3): V3 {
  const ux = u1[0] - u0[0], uy = u1[1] - u0[1], uz = u1[2] - u0[2], vx = v1[0] - v0[0], vy = v1[1] - v0[1], vz = v1[2] - v0[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, L = Math.hypot(x, y, z);
  return L < 1e-12 ? [0, 0, 0] : [x / L, y / L, z / L];
}
/** A grid of points as a surface: `p(u, v)` with u, v in 0 to 1; normals from the surface itself. */
export function sheet(M: Mesh, nu: number, nv: number, p: (u: number, v: number) => V3, mat = 0, q?: (u: number, v: number, at: V3) => V3): Mesh {
  const base = M.pos.length / 3, e = 1e-3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, a = p(u, v);
    let nx = 0, ny = 0, nz = 0;
    // at a pole the sheet has no width: its normal is read a little way in
    for (const w of [v, clamp(v, 0.02, 0.98)]) { [nx, ny, nz] = across(p(u - e, w), p(u + e, w), p(u, w - e), p(u, w + e)); if (Math.hypot(nx, ny, nz) > 0.5) break; }
    M.pos.push(...a); M.nor.push(nx, ny, nz); M.q.push(...(q ? q(u, v, a) : [u, v, 0] as V3));
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; M.idx.push(a, b, d, a, d, c); M.mat.push(mat, mat); }
  return M;
}
/** Flat faces: a polygon of corners, one normal. */
export function face(M: Mesh, ps: V3[], mat = 0, q?: V3[]): Mesh {
  const [a, b, c] = ps, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, L = Math.hypot(x, y, z) || 1, base = M.pos.length / 3;
  ps.forEach((p, i) => { M.pos.push(...p); M.nor.push(x / L, y / L, z / L); M.q.push(...(q?.[i] ?? p)); });
  for (let i = 2; i < ps.length; i++) { M.idx.push(base, base + i - 1, base + i); M.mat.push(mat); }
  return M;
}
/** A box from corner to corner with its edges cut (bevel r); `front` is the paint of the face toward the viewer (+z), its q 0 to 1 across and up. */
export function box(M: Mesh, a: V3, b: V3, r: number, mat = 0, front = mat, taper = 0): Mesh {
  // eight corners, each with its own point on the three faces it joins
  const P = (sx: number, sy: number, sz: number, ax: number): V3 => {
    const k = sz ? 1 : 1 - taper, cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, hx = ((b[0] - a[0]) / 2) * k, hy = ((b[1] - a[1]) / 2) * k;
    return [cx + (sx ? 1 : -1) * (hx - (ax === 0 ? 0 : r)), cy + (sy ? 1 : -1) * (hy - (ax === 1 ? 0 : r)), (sz ? b[2] : a[2]) - (sz ? 1 : -1) * (ax === 2 ? 0 : r)];
  };
  face(M, [P(0, 0, 1, 2), P(1, 0, 1, 2), P(1, 1, 1, 2), P(0, 1, 1, 2)], front, [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]);
  face(M, [P(1, 0, 0, 2), P(0, 0, 0, 2), P(0, 1, 0, 2), P(1, 1, 0, 2)], mat);
  face(M, [P(1, 0, 1, 0), P(1, 0, 0, 0), P(1, 1, 0, 0), P(1, 1, 1, 0)], mat); face(M, [P(0, 0, 0, 0), P(0, 0, 1, 0), P(0, 1, 1, 0), P(0, 1, 0, 0)], mat);
  face(M, [P(0, 1, 1, 1), P(1, 1, 1, 1), P(1, 1, 0, 1), P(0, 1, 0, 1)], mat); face(M, [P(0, 0, 0, 1), P(1, 0, 0, 1), P(1, 0, 1, 1), P(0, 0, 1, 1)], mat);
  if (r <= 0) return M;
  const E = (p: V3[]) => face(M, p, mat);
  for (const s of [0, 1]) {
    E(s ? [P(1, 0, 1, 2), P(1, 0, 1, 0), P(1, 1, 1, 0), P(1, 1, 1, 2)] : [P(0, 0, 1, 0), P(0, 0, 1, 2), P(0, 1, 1, 2), P(0, 1, 1, 0)]);
    E(s ? [P(1, 0, 0, 0), P(1, 0, 0, 2), P(1, 1, 0, 2), P(1, 1, 0, 0)] : [P(0, 0, 0, 2), P(0, 0, 0, 0), P(0, 1, 0, 0), P(0, 1, 0, 2)]);
    E(s ? [P(0, 1, 1, 2), P(1, 1, 1, 2), P(1, 1, 1, 1), P(0, 1, 1, 1)] : [P(0, 0, 1, 1), P(1, 0, 1, 1), P(1, 0, 1, 2), P(0, 0, 1, 2)]);
    E(s ? [P(0, 1, 0, 1), P(1, 1, 0, 1), P(1, 1, 0, 2), P(0, 1, 0, 2)] : [P(0, 0, 0, 2), P(1, 0, 0, 2), P(1, 0, 0, 1), P(0, 0, 0, 1)]);
    E(s ? [P(1, 1, 1, 0), P(1, 1, 0, 0), P(1, 1, 0, 1), P(1, 1, 1, 1)] : [P(0, 1, 0, 0), P(0, 1, 1, 0), P(0, 1, 1, 1), P(0, 1, 0, 1)]);
    E(s ? [P(1, 0, 0, 0), P(1, 0, 1, 0), P(1, 0, 1, 1), P(1, 0, 0, 1)] : [P(0, 0, 1, 0), P(0, 0, 0, 0), P(0, 0, 0, 1), P(0, 0, 1, 1)]);
  }
  for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) { const c = [P(x, y, z, 0), P(x, y, z, 1), P(x, y, z, 2)]; E((x + y + z) % 2 ? c : c.reverse()); }
  return M;
}
/** A mesh as in a mirror (z turned round), its faces still outward. */
export function mirrored(S: Mesh): Mesh {
  const z = (v: number[]) => v.map((x, i) => (i % 3 === 2 ? -x : x)), idx = S.idx.slice();
  for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  return { pos: z(S.pos), nor: z(S.nor), q: z(S.q), idx, mat: S.mat };
}
/** A mesh turned (about x, then y, then z), scaled and moved, added to another. */
export function add(M: Mesh, S: Mesh, o: { at?: V3; rx?: number; ry?: number; rz?: number; s?: number } = {}): Mesh {
  const base = M.pos.length / 3, R = turn(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0), s = o.s ?? 1, t = o.at ?? [0, 0, 0];
  for (let i = 0; i < S.pos.length; i += 3) {
    const [x, y, z] = [S.pos[i], S.pos[i + 1], S.pos[i + 2]], [a, b, c] = [S.nor[i], S.nor[i + 1], S.nor[i + 2]];
    M.pos.push((R[0] * x + R[1] * y + R[2] * z) * s + t[0], (R[3] * x + R[4] * y + R[5] * z) * s + t[1], (R[6] * x + R[7] * y + R[8] * z) * s + t[2]);
    M.nor.push(R[0] * a + R[1] * b + R[2] * c, R[3] * a + R[4] * b + R[5] * c, R[6] * a + R[7] * b + R[8] * c);
  }
  for (const v of S.q) M.q.push(v);
  for (const v of S.idx) M.idx.push(v + base);
  for (const v of S.mat) M.mat.push(v);
  return M;
}
export function turn(rx: number, ry: number, rz: number): number[] {
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  return [e * c, e * d * b - f * a, e * d * a + f * b, f * c, f * d * b + e * a, f * d * a - e * b, -d, c * b, c * a];
}
