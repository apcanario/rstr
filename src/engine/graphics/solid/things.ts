/** The other bodies of Vaporwave's second draw (spec 8.4): palm, column, computer, car, and the plain solids. */
import { add, box, curve, face, mesh, sheet, type Mesh, type V3 } from './mesh';
import { gloss, lit, over, paintOf, type Cols } from './skins';
import { blend, channels, type RGB, type Skin } from './raster';

const TAU = Math.PI * 2;
/** A small fixed series, so a body's shape is the same wherever it is drawn. */
const series = (s: number) => () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; };

/** A palm: a leaning ringed trunk and a crown of feathered leaves; paint 0 trunk, 1 leaves, 2 nuts. */
export function palm(kind: number): Mesh {
  const M = mesh(), r = series(77 + kind * 131), lean = [0.34, -0.26, 0.12, 0.5][kind % 4], n = 13 + (kind % 3) * 2;
  const at = (t: number): V3 => [lean * t * t, -0.95 + 1.35 * t, 0.06 * Math.sin(t * 3)];
  sheet(M, 14, 130, (u, v) => { const [x, y, z] = at(v), a = u * TAU, k = (0.052 - 0.022 * v + 0.05 * Math.pow(1 - v, 9)) * (1 + 0.13 * (1 - ((v * 26) % 1))); return [x + Math.sin(a) * k, y, z + Math.cos(a) * k]; }, 0);
  const top = at(1);
  for (let i = 0; i < 5; i++) { const a = r() * TAU; add(M, ball(8, 2), { at: [top[0] + 0.06 * Math.sin(a), top[1] - 0.045 - 0.02 * r(), top[2] + 0.06 * Math.cos(a)], s: 0.038 }); }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.3, up = 0.25 + 0.75 * ((i * 7) % n) / n, len = 0.8 + 0.2 * r(), drop = 0.55 + 0.5 * r(), ca = Math.cos(a), sa = Math.sin(a);
    const rib = (t: number): V3 => { const o = len * t * (1 - 0.24 * t * t), h = up * t * 1.25 - drop * t * t; return [top[0] + ca * o, top[1] + h * 0.9 + 0.02, top[2] + sa * o]; };
    const N = 17;
    for (let j = 1; j <= N; j++) {
      const t = 0.06 + (0.94 * j) / N, p = rib(t), q = rib(t + 0.05), L = 0.25 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + 0.88 * t)), 0.75) + 0.03;
      const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], dl = Math.hypot(dx, dy, dz) || 1;
      for (const s of [1, -1]) {
        // a leaflet: out to the side, along the rib and down
        const tip: V3 = [p[0] + (-sa * s * 0.72 + (dx / dl) * 0.62) * L, p[1] + (-0.62 + (dy / dl) * 0.4) * L, p[2] + (ca * s * 0.72 + (dz / dl) * 0.62) * L];
        face(M, [p, tip, [p[0] + dx * 1.1, p[1] + dy * 1.1, p[2] + dz * 1.1]], 1, [[t, 0, s], [t, 1, s], [t, 0, s]]);
      }
    }
    sheet(M, 1, 12, (u, v) => { const p = rib(v); return [p[0] - sa * (u - 0.5) * 0.02, p[1] + 0.004, p[2] + ca * (u - 0.5) * 0.02]; }, 1, (_u, v) => [v, 0, 0]);
  }
  return M;
}
export function palmSkin(look: number, C: Cols): Skin[] {
  const d = channels(C.dark), a = channels(C.a), b = channels(C.b), c = channels(C.c), w = channels(C.chrome);
  if (look === 3) return [{ paint: (h, o) => { const e = Math.pow(1 - Math.abs(h.nz), 2) * (h.nx > 0 ? 1 : 0.4); mixTo(o, d, a, e); } }, { paint: (h, o) => mixTo(o, d, h.q1 > 0.6 || h.q0 > 0.93 ? a : b, h.q1 * h.q1 * 0.55), both: true, fine: true }, { paint: gloss(C, C.dark) }];
  const trunk = paintOf(look === 0 ? 0 : 2, C, C.a);
  return [{ paint: trunk }, { both: true, fine: true, paint: (h, o) => {
    // each leaf from cold at the root to hot at the tip, lit from above
    const l = 0.72 + 0.5 * Math.abs(h.ny * 0.7 - h.nx * 0.5), k = h.q0 * 0.75 + h.q1 * 0.3, m = k < 0.5 ? blend(b, a, k * 2) : blend(a, c, (k - 0.5) * 2), s = h.back ? 0.62 : 1;
    for (let i = 0; i < 3; i++) o[i] = d[i] * (1 - l) * 0.5 + m[i] * l * s + (look === 0 && h.q1 > 0.85 ? w[i] * 0.3 : 0);
  } }, { paint: gloss(C, C.c) }];
}
const mixTo = (o: RGB, a: RGB, b: RGB, k: number) => { const t = Math.min(1, Math.max(0, k)); for (let i = 0; i < 3; i++) o[i] = a[i] + (b[i] - a[i]) * t; };

/** A fluted column: whole, or broken off; paint 0 stone, 1 the break. */
export function column(kind: number): Mesh {
  const M = mesh(), broken = kind % 2 === 1, top = broken ? 0.35 : 0.72, r = series(9 + kind);
  const wave = [r() * 0.12, r() * 0.12, r() * TAU, r() * TAU];
  const edge = (a: number) => (broken ? top + wave[0] * Math.sin(a + wave[2]) + wave[1] * Math.sin(2 * a + wave[3]) + 0.025 * Math.sin(7 * a) : top);
  sheet(M, 160, 24, (u, v) => { const a = u * TAU, y = -0.74 + v * (edge(a) + 0.74), k = (0.215 - 0.03 * (y + 0.74) / 1.46) * (1 - 0.085 * Math.pow(Math.abs(Math.sin(a * 10)), 0.7)); return [Math.sin(a) * k, y, Math.cos(a) * k]; }, 0, (_u, _v, p) => p);
  const ring = (y0: number, ps: [number, number][]) => { const c = curve(ps.map(([, y], i) => [i / (ps.length - 1), y])), k = curve(ps.map(([x], i) => [i / (ps.length - 1), x])); sheet(M, 56, 16, (u, v) => [Math.sin(u * TAU) * k(v), y0 + c(v), Math.cos(u * TAU) * k(v)], 0, (_u, _v, p) => p); };
  ring(-0.86, [[0.285, 0], [0.3, 0.03], [0.285, 0.06], [0.235, 0.075], [0.25, 0.1], [0.235, 0.12], [0.21, 0.13]]);
  box(M, [-0.32, -0.97, -0.32], [0.32, -0.86, 0.32], 0.012, 0);
  if (broken) face(M, Array.from({ length: 48 }, (_, i): V3 => { const a = (i / 48) * TAU, k = 0.188; return [Math.sin(a) * k, edge(a) - 0.01, Math.cos(a) * k]; }), 1);
  else {
    ring(0.7, [[0.186, 0], [0.2, 0.02], [0.19, 0.035], [0.215, 0.06], [0.27, 0.1]]);
    // two scrolls, as cylinders across, and the slab on them
    for (const s of [1, -1]) for (const z of [1]) { const S = mesh(); void z; sheet(S, 28, 1, (u, v) => [Math.sin(u * TAU) * 0.085, Math.cos(u * TAU) * 0.085, (v - 0.5) * 0.46], 0, (_u, _v, p) => p); face(S, Array.from({ length: 28 }, (_, i): V3 => [Math.sin((-i / 28) * TAU) * 0.085, Math.cos((-i / 28) * TAU) * 0.085, 0.23]), 2, Array.from({ length: 28 }, (_, i): V3 => [Math.sin((-i / 28) * TAU), Math.cos((-i / 28) * TAU), s])); add(M, S, { at: [s * 0.225, 0.785, 0] }); }
    box(M, [-0.3, 0.84, -0.27], [0.3, 0.9, 0.27], 0.012, 0);
  }
  return M;
}
export function columnSkin(look: number, C: Cols): Skin[] {
  const p = paintOf(look, C, C.b), d = channels(look === 3 ? C.b : C.dark);
  return [{ paint: p }, { paint: gloss(C, C.c), both: true }, over(p, (h, o) => {
    // the scroll's line, wound in
    const a = Math.atan2(h.q1, h.q0 * h.q2), r = Math.hypot(h.q0, h.q1), k = ((r * 2.6 - a / TAU) % 1 + 1) % 1;
    if (k > 0.24 || r < 0.12 || r > 0.97) return false;
    for (let i = 0; i < 3; i++) o[i] = o[i] * 0.3 + d[i] * 0.5; return true;
  }, true)];
}

/** A computer of the first kind for a desk, nobody's make: tube in a deep case, a drive under it, keys and a mouse. Paint 0 case, 1 screen, 2 dark, 3 keys, 4 lamp. */
export function computer(kind: number, keys = true): Mesh {
  const M = mesh(), wide = kind % 2 === 1;
  if (!wide) {
    // one tall body: screen above, slot below
    box(M, [-0.46, -0.5, -0.42], [0.46, 0.66, 0.4], 0.035, 0, 0, 0.12);
    box(M, [-0.385, 0.02, 0.395], [0.385, 0.585, 0.425], 0.02, 2);
    tube(M, 0, 0.3, 0.33, 0.235, 0.43);
    box(M, [0.05, -0.24, 0.395], [0.37, -0.2, 0.42], 0.006, 2); box(M, [-0.37, -0.3, 0.395], [-0.28, -0.26, 0.42], 0.004, 4);
    for (let i = 0; i < 5; i++) box(M, [-0.37 + i * 0.05, -0.17, 0.395], [-0.345 + i * 0.05, -0.05, 0.415], 0.003, 2);
  } else {
    // a tube on a flat box
    box(M, [-0.62, -0.5, -0.42], [0.62, -0.22, 0.42], 0.03, 0, 0);
    box(M, [0.1, -0.4, 0.415], [0.5, -0.365, 0.435], 0.005, 2); box(M, [0.1, -0.31, 0.415], [0.5, -0.275, 0.435], 0.005, 2); box(M, [-0.54, -0.42, 0.415], [-0.48, -0.38, 0.435], 0.004, 4);
    for (let i = 0; i < 7; i++) box(M, [-0.4 + i * 0.05, -0.43, 0.415], [-0.375 + i * 0.05, -0.28, 0.43], 0.003, 2);
    box(M, [-0.22, -0.22, -0.2], [0.22, -0.16, 0.2], 0.01, 2);
    box(M, [-0.48, -0.16, -0.02], [0.48, 0.64, 0.36], 0.04, 0); box(M, [-0.38, -0.08, -0.45], [0.38, 0.54, -0.02], 0.05, 0, 0, 0.25);
    box(M, [-0.405, -0.075, 0.355], [0.405, 0.565, 0.38], 0.02, 2);
    tube(M, 0, 0.245, 0.36, 0.28, 0.385);
  }
  if (!keys) return M;
  // the keys, on a slope
  const K = mesh(); box(K, [-0.56, -0.03, -0.17], [0.56, 0.03, 0.17], 0.018, 0);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 13; i++) { if (j === 3 && i > 2 && i < 10) { if (i === 3) box(K, [-0.28, 0.03, 0.105], [0.28, 0.055, 0.155], 0.008, 3); continue; } box(K, [-0.515 + i * 0.08, 0.03, -0.14 + j * 0.082], [-0.445 + i * 0.08, 0.057, -0.072 + j * 0.082], 0.01, 3); }
  add(M, K, { at: [-0.02, -0.44, 0.76], rx: 0.13 });
  const mouse = mesh(); box(mouse, [-0.055, -0.025, -0.09], [0.055, 0.03, 0.09], 0.02, 0); box(mouse, [-0.04, 0.028, -0.075], [0.04, 0.036, -0.02], 0.004, 3);
  add(M, mouse, { at: [0.68, -0.47, 0.8], ry: -0.25 });
  return M;
}
/** The face of a tube: a bulged screen; its q is 0 to 1 across and up. */
function tube(M: Mesh, x: number, y: number, a: number, b: number, z: number) {
  sheet(M, 14, 10, (u, v) => { const s = u * 2 - 1, t = v * 2 - 1, k = 1 - 0.035 * (s * s * t * t); return [x + s * a * k, y + t * b * k, z + 0.04 * (1 - 0.5 * (s * s + t * t))]; }, 1);
}
/** What the screen shows: 0 a sun over a grid, 1 bars, 2 a tunnel, 3 a face of blocks. */
export function computerSkin(look: number, C: Cols, screen: number): Skin[] {
  const d = channels(C.dark), a = channels(C.a), b = channels(C.b), c = channels(C.c), w = channels(C.chrome), body = look === 2 ? gloss(C, C.colour ?? C.a) : paintOf(look, C, C.a, false), dark = gloss(C, C.dark);
  const show = (u: number, v: number, o: RGB) => {
    const scan = Math.floor(v * 72) & 1 ? 0.8 : 1; let k: RGB = d;
    if (screen === 0) {
      if (v < 0.4) { const z = 0.1 / (0.42 - v), x = (u - 0.5) * z * 7; k = Math.abs(x - Math.round(x)) < 0.06 * Math.min(3, z * 2) || (z * 3.2) % 1 < 0.13 ? b : d; }
      else { const r = Math.hypot((u - 0.5) * 1.35, v - 0.52); k = r < 0.27 && !(v < 0.55 && Math.floor((v - 0.4) * 34) % 2 === 0) ? blend(a, c, (v - 0.4) * 2.4) : blend(a, d, Math.min(1, (v - 0.4) * 2.2)); }
    } else if (screen === 1) { const i = Math.floor(u * 7); k = v < 0.2 ? (Math.floor(u * 14) & 1 ? w : d) : [w, c, b, a, blend(a, b, 0.5), blend(d, a, 0.6), blend(d, b, 0.6)][Math.min(6, Math.max(0, i))]; }
    else if (screen === 2) { const r = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)), z = 0.2 / (r + 0.02); k = (z * 2.2) % 1 < 0.2 || Math.abs(Math.abs(u - 0.5) - Math.abs(v - 0.5)) < 0.012 ? (r < 0.2 ? c : b) : blend(d, a, r * 0.8); }
    else { const f = ['01111110', '10000001', '10100101', '10100101', '10000001', '10100101', '10011001', '01111110'], i = Math.floor((u - 0.2) / 0.075), j = Math.floor((0.88 - v) / 0.095); k = f[j]?.[i] === '1' ? c : (Math.floor(u * 24) + Math.floor(v * 18)) % 6 === 0 ? blend(d, a, 0.7) : blend(d, a, 0.35); }
    const g = 0.75 + 0.35 * (1 - 2 * Math.hypot(u - 0.5, v - 0.5));
    for (let i = 0; i < 3; i++) o[i] = k[i] * scan * g + 14;
  };
  return [{ paint: body }, { paint: (h, o) => { show(h.q0, h.q1, o); const s = h.nx * -0.42 + h.ny * 0.55 + h.nz * 0.72; if (s > 0.93) mixTo(o, [o[0], o[1], o[2]], w, (s - 0.93) * 2.5); }, fine: true }, { paint: dark }, { paint: look === 2 ? gloss(C, C.chrome) : paintOf(look === 0 ? 0 : 3, C) }, { paint: lit(C.c) }];
}

/** A flat wedge of a car, nobody's make. Paint 0 body, 1 glass, 2 lamps, 3 wheel, 4 hub, 5 dark. */
export function car(): Mesh {
  const M = mesh();
  // cuts from tail to nose: z, half width, sill, shoulder; and the cabin on it: half width, roof
  const cut: [number, number, number, number, number, number][] = [[-1, 0.4, -0.13, 0.13, 0.3, 0.14], [-0.93, 0.44, -0.17, 0.165, 0.31, 0.18], [-0.55, 0.455, -0.2, 0.155, 0.31, 0.255], [-0.12, 0.45, -0.2, 0.14, 0.27, 0.32], [0.12, 0.445, -0.2, 0.13, 0.27, 0.315], [0.52, 0.44, -0.2, 0.09, 0.33, 0.1], [0.9, 0.41, -0.19, 0.0, 0.33, 0.01], [1.03, 0.36, -0.16, -0.08, 0.3, -0.075]];
  const ring = ([z, w, s, h, cw, r]: (typeof cut)[0]): V3[] => [[-w * 0.94, s, z], [-w, s + 0.1, z], [-w * 0.95, h, z], [-cw, h + 0.006, z], [-cw * 0.86, r, z], [cw * 0.86, r, z], [cw, h + 0.006, z], [w * 0.95, h, z], [w, s + 0.1, z], [w * 0.94, s, z]];
  for (let i = 1; i < cut.length; i++) { const a = ring(cut[i - 1]), b = ring(cut[i]); for (let j = 1; j < a.length; j++) { const cab = j >= 4 && j <= 6, glassy = cab && ((i >= 3 && i <= 5) && !(j === 5 && i === 4)) || (j === 5 && i === 2); face(M, [a[j - 1], b[j - 1], b[j], a[j]], glassy ? 1 : 0, [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]); } }
  // the lines of light: round the tail, along the sill and the shoulder, over the cabin
  const rod = (p: V3, q: V3, k = 0.011) => { const d: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1, u: V3 = Math.abs(d[1] / L) < 0.9 ? [0, 1, 0] : [1, 0, 0], s: V3 = [(d[1] * u[2] - d[2] * u[1]) / L, (d[2] * u[0] - d[0] * u[2]) / L, (d[0] * u[1] - d[1] * u[0]) / L], w: V3 = [(s[1] * d[2] - s[2] * d[1]) / L, (s[2] * d[0] - s[0] * d[2]) / L, (s[0] * d[1] - s[1] * d[0]) / L];
    const c = (e: V3, a: number, b: number): V3 => [e[0] + (s[0] * a + w[0] * b) * k, e[1] + (s[1] * a + w[1] * b) * k, e[2] + (s[2] * a + w[2] * b) * k], O: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    for (let i = 0; i < 4; i++) { const [a, b] = O[i], [e, f] = O[(i + 1) % 4]; face(M, [c(p, a, b), c(p, e, f), c(q, e, f), c(q, a, b)], 6); } };
  const rings = cut.map(ring), tail = rings[0];
  for (let j = 0; j < 10; j++) rod(tail[j], tail[(j + 1) % 10]);
  for (const j of [1, 2, 4, 5, 7, 8]) for (let i = 1; i < rings.length; i++) if (!((j === 4 || j === 5) && i < 2)) rod(rings[i - 1][j], rings[i][j], 0.008);
  for (const j of [2, 3, 4, 5, 6]) rod(rings[5][j], rings[5][j + 1], 0.008);
  for (let i = 0; i < 5; i++) box(M, [-0.2, 0.19 + i * 0.026, -0.9 + i * 0.075], [0.2, 0.2 + i * 0.026, -0.86 + i * 0.075], 0.003, 6);
  const back = ring(cut[0]), front = ring(cut[cut.length - 1]); face(M, back, 5); face(M, [...front].reverse(), 5);
  for (let i = 1; i < cut.length; i++) { const a = ring(cut[i - 1]), b = ring(cut[i]); face(M, [a[0], a[9], b[9], b[0]], 5); }
  box(M, [-0.37, 0.01, -1.02], [0.37, 0.075, -0.99], 0.004, 2, 2); box(M, [-0.12, -0.1, -1.015], [0.12, -0.03, -0.99], 0.004, 5);
  box(M, [-0.45, 0.25, -1.02], [0.45, 0.275, -0.86], 0.006, 6); for (const s of [-1, 1]) { box(M, [s * 0.36 - 0.015, 0.12, -0.97], [s * 0.36 + 0.015, 0.255, -0.9], 0.004, 5); box(M, [s * 0.22 - 0.1, -0.08, 0.99], [s * 0.22 + 0.1, -0.03, 1.045], 0.003, 4, 7); }
  for (const s of [-1, 1]) for (const z of [-0.6, 0.62]) {
    const S = mesh(), w = 0.13; sheet(S, 30, 1, (u, v) => [(v - 0.5) * w, -Math.sin(u * TAU) * 0.15, Math.cos(u * TAU) * 0.15], 3, () => [9, 0, 0]);
    for (const e of [-1, 1]) face(S, Array.from({ length: 30 }, (_, i): V3 => { const a = (i / 30) * TAU * e; return [(e * w) / 2, Math.sin(a) * 0.15, -Math.cos(a) * 0.15]; }), 4, Array.from({ length: 30 }, (_, i): V3 => { const a = (i / 30) * TAU * e; return [Math.sin(a), Math.cos(a), 0]; }));
    add(M, S, { at: [s * 0.4, -0.135, z] });
  }
  return M;
}
export function carSkin(look: number, C: Cols): Skin[] {
  const d = channels(C.dark), a = channels(C.a), b = channels(C.b), p = paintOf(look, C, C.chrome);
  // lines of light along the edges of the body
  const edge = (h: { q0: number; q1: number }, e: number) => h.q0 < e || h.q0 > 1 - e;
  return [over(p, (h, o) => { if (look !== 3 || !edge(h, 0.045)) return false; o[0] = b[0]; o[1] = b[1]; o[2] = b[2]; return true; }, true), { paint: (h, o) => { const s = Math.pow(Math.max(0, 1 - Math.abs(h.x * 1.2 + h.y - 0.1) * 3), 2); mixTo(o, d, look === 3 ? a : b, s * 0.8 + 0.08); } }, { paint: lit(look === 3 ? C.a : C.c) }, { paint: gloss(C, C.dark) }, over(gloss(C, C.dark), (h, o) => { const r = Math.hypot(h.q0, h.q1); if (r > 0.86 || r < 0.12 || !(r > 0.76 || Math.floor((Math.atan2(h.q0, h.q1) / TAU + 1) * 10) % 2)) return false; o[0] = b[0]; o[1] = b[1]; o[2] = b[2]; return true; }, true), { paint: gloss(C, C.dark) }, { paint: look === 3 ? lit(C.b) : p, both: true }, { paint: lit(C.chrome) }];
}

export function ball(n: number, mat = 0): Mesh { return sheet(mesh(), n * 2, n, (u, v) => { const a = u * TAU, b = (v - 0.5) * Math.PI; return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; }, mat); }
export const SOLIDS = ['ball', 'ring', 'cone', 'cube', 'coil', 'gem'] as const;
export function solid(kind: number): Mesh {
  const M = mesh();
  switch (SOLIDS[kind]) {
    case 'ring': return sheet(M, 64, 24, (u, v) => { const a = u * TAU, b = -v * TAU, k = 0.68 + 0.27 * Math.cos(b); return [Math.sin(a) * k, 0.27 * Math.sin(-b), Math.cos(a) * k]; });
    case 'cone': sheet(M, 48, 8, (u, v) => { const a = u * TAU, k = 0.68 * (1 - v) + 1e-3; return [Math.sin(a) * k, -0.8 + 1.7 * v, Math.cos(a) * k]; }); return face(M, Array.from({ length: 48 }, (_, i): V3 => [Math.sin((-i / 48) * TAU) * 0.68, -0.8, Math.cos((-i / 48) * TAU) * 0.68]));
    case 'cube': return box(M, [-0.62, -0.62, -0.62], [0.62, 0.62, 0.62], 0.05);
    case 'coil': return sheet(M, 12, 150, (u, v) => { const a = v * TAU * 3.5, b = u * TAU, k = 0.5 + 0.13 * Math.cos(b); return [Math.cos(a) * k, -0.85 + 1.7 * v + 0.13 * Math.sin(b), Math.sin(a) * k]; });
    case 'gem': { const s = 0.72, y = 0.95, c: V3[] = [[s, 0, s], [s, 0, -s], [-s, 0, -s], [-s, 0, s]]; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; face(M, [a, b, [0, y, 0]], 0, [[0, 0, 0], [1, 0, 0], [0.5, 1, 0]]); face(M, [b, a, [0, -y, 0]], 0, [[1, 0, 0], [0, 0, 0], [0.5, 1, 0]]); } return M; }
    default: return ball(40);
  }
}
/** The solids' paint: a look, or (4) a checker in two colours, or (5) stripes. */
export function solidSkin(look: number, C: Cols, colour: string): Skin[] {
  if (look < 4) return [{ paint: paintOf(look, C, colour) }];
  const A = gloss(C, colour), B = gloss(C, C.chrome);
  return [{ fine: true, paint: (h, o) => ((look === 4 ? (Math.floor(h.q0 * 16) + Math.floor(h.q1 * 8)) & 1 : Math.floor((h.q1 + h.q0) * 10) & 1) ? A : B)(h, o) }];
}
