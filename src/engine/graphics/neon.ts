/**
 * The flat half of Vaporwave's second draw (spec 8.4): a floor of light to the horizon, a city of lines, walls of light, the
 * light through a blind, water, a window dragged across the page, a figure in neon, and scraps of pattern. Each inside its box.
 */
import { scaleOf } from '../view';
import { stroke, swell } from '../photoswell';
import { TAU } from './clock';
import { val } from './params';
import type { Ctx, Graphic } from './types';

const W0 = (g: { params: Record<string, unknown>; box: { w: number } }) => Number(g.params.W) || g.box.w;
/** Stroke the path as a tube of light: wide and faint, then its colour, then a white-hot core. */
function tube(ctx: Ctx, colour: string, core: string | null, w: number, blur: number) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = colour; ctx.shadowColor = colour; ctx.shadowBlur = blur * scaleOf(ctx); ctx.lineWidth = w; ctx.stroke();
  ctx.shadowBlur = blur * 0.4 * scaleOf(ctx); ctx.stroke(); ctx.shadowBlur = 0;
  if (core) { ctx.strokeStyle = core; ctx.lineWidth = w * 0.36; ctx.stroke(); }
}

/** The floor (or, turned over, the ceiling): lines or tiles that run to the horizon, lit there. Colours: line, tile, glow, ground. */
export const deck: Graphic = {
  name: 'deck',
  params: {
    rays: { min: 5, max: 16, def: 10, int: true },
    depth: { min: 0.6, max: 1.8, def: 1 },          // how fast the rows close up
    kind: { min: 0, max: 2, def: 0, int: true },    // lines, tiles, both
    weight: { min: 0.0016, max: 0.005, def: 0.003 },
    haze: { min: 0.1, max: 0.6, def: 0.35 },        // the light over the far rows, share of the box
  },
  draw(ctx, g, _r, T) {
    const G = deck, B = g.box, C = g.colours, W = W0(g), up = !!g.params.over, near = up ? B.y : B.y + B.h, far = up ? B.y + B.h : B.y, H = near - far;
    const n = val(g, G, 'rays'), depth = val(g, G, 'depth'), kind = val(g, G, 'kind'), vx = B.x + B.w * Number(g.params.vx ?? 0.5), off = T.on ? (T.ph * 6) % 1 : 0;
    // rows at equal steps of depth: row k stands at 1 / (1 + k * depth / 3) of the way back to the viewer
    const row = (k: number) => far + H / (1 + (k * depth) / 3), step = (B.w * 1.15) / n, x = (i: number, y: number) => vx + i * step * ((y - far) / H), rows = Math.ceil(90 / depth), cols = Math.ceil(n * 7);
    if (kind > 0) {
      ctx.fillStyle = C.tile;
      for (let k = 0; k < Math.min(60, rows); k++) {
        const y0 = k ? row(k - 1 + 1 - off) : near, y1 = row(k + 1 - off), wide = Math.min(cols, Math.ceil((B.w * H) / (step * Math.abs(y1 - far))) + 2);
        ctx.beginPath();
        for (let i = -wide; i < wide; i++) if ((i + k) & 1) { ctx.moveTo(x(i, y0), y0); ctx.lineTo(x(i + 1, y0), y0); ctx.lineTo(x(i + 1, y1), y1); ctx.lineTo(x(i, y1), y1); ctx.closePath(); }
        ctx.fill();
      }
    }
    if (kind !== 1) {
      ctx.beginPath();
      for (let i = -cols; i <= cols; i++) { ctx.moveTo(vx + (x(i, near) - vx) * 0.004, far + H * 0.004); ctx.lineTo(x(i, near), near); }
      for (let k = 0; k < rows; k++) { const y = row(k - off); if (Math.abs(y - far) < W * 0.002) break; ctx.moveTo(B.x, y); ctx.lineTo(B.x + B.w, y); }
      tube(ctx, C.line, null, Math.max(1.5, W * val(g, G, 'weight')), W * 0.012);
    }
    const haze = ctx.createLinearGradient(0, far, 0, far + H * val(g, G, 'haze'));
    haze.addColorStop(0, C.glow); haze.addColorStop(1, C.glow + '00');
    ctx.fillStyle = haze; ctx.fillRect(B.x, Math.min(near, far), B.w, B.h);
  },
};

/** A skyline of black towers with lit edges, on the box's foot. Colours: fill, a, b, c. */
export const city: Graphic = {
  name: 'city',
  params: {
    count: { min: 9, max: 26, def: 16, int: true },
    rise: { min: 0.35, max: 1, def: 0.75 },
    lit: { min: 0.1, max: 0.8, def: 0.4 },
    peak: { min: 0, max: 1, def: 0.5 },   // how much the middle rises over the ends
  },
  draw(ctx, g, r, T) {
    const G = city, B = g.box, C = g.colours, W = W0(g), n = val(g, G, 'count'), rise = val(g, G, 'rise'), lit = val(g, G, 'lit'), peak = val(g, G, 'peak'), foot = B.y + B.h, lw = Math.max(1.5, W * 0.0024);
    for (const back of [1, 0]) for (let i = 0; i < n; i++) {
      const w = (B.w / n) * (0.75 + 0.75 * r()), x = B.x + ((i + 0.5) / n) * B.w - w / 2 + (back ? B.w / n / 2 : 0), mid = 1 - Math.abs(((x + w / 2 - B.x) / B.w) * 2 - 1), h = B.h * rise * (back ? 0.95 : 0.62) * (0.35 + 0.65 * r()) * (1 - peak + peak * (0.25 + 0.85 * mid)) * T.rev(i * 0.05), y = foot - h, col = [C.a, C.b][Math.floor(r() * 2)], side = w * 0.24 * (x + w / 2 < B.x + B.w / 2 ? 1 : -1), top = r(), u = r();
      ctx.beginPath();
      ctx.rect(x, y, w, h + lw * 2);
      ctx.moveTo(side > 0 ? x + w : x, y); ctx.lineTo((side > 0 ? x + w : x) + side, y + h * 0.05); ctx.lineTo((side > 0 ? x + w : x) + side, foot + lw * 2);
      if (top < 0.22) { ctx.moveTo(x, y); ctx.lineTo(x + w / 2, y - w * 0.7); ctx.lineTo(x + w, y); } else if (top < 0.42) { ctx.rect(x + w * 0.2, y - w * 0.3, w * 0.6, w * 0.3); ctx.moveTo(x + w / 2, y - w * 0.3); ctx.lineTo(x + w / 2, y - w); }
      ctx.fillStyle = C.fill; ctx.fill(); tube(ctx, col, null, lw, W * 0.008);
      // windows: small lights on a grid
      const s = Math.max(3, w * 0.09), nx = Math.max(1, Math.floor(w / (s * 2.1))), ny = Math.floor(h / (s * 2.4));
      ctx.fillStyle = u < 0.5 ? C.c : col;
      for (let b = 0; b < Math.min(ny, 40); b++) for (let a = 0; a < nx; a++) if (r() < lit * (back ? 0.5 : 1)) ctx.fillRect(x + ((a + 0.5) / nx) * w - s / 2, y + (b + 0.7) * s * 2.4, s, s * 0.8);
    }
  },
};

/** Walls of light that race to the horizon and turn at right angles. Colours: a, b, core. */
export const trails: Graphic = {
  name: 'trails',
  params: {
    count: { min: 1, max: 5, def: 3, int: true },
    high: { min: 0.03, max: 0.16, def: 0.08 },    // the wall, share of the width at the viewer's feet
    turns: { min: 0, max: 3, def: 2, int: true },
  },
  draw(ctx, g, r, T) {
    const G = trails, B = g.box, C = g.colours, W = W0(g), far = B.y, H = B.h, vx = B.x + B.w * Number(g.params.vx ?? 0.5), n = val(g, G, 'count'), high = val(g, G, 'high') * W, turns = val(g, G, 'turns');
    // floor (x across, z back; z 1 at the viewer's feet) to the page
    const P = (x: number, z: number): [number, number] => [vx + (x * B.w) / z, far + H / z];
    const walls = Array.from({ length: n }, (_, i) => {
      let x = (i % 2 ? 1 : -1) * (0.16 + 0.55 * r()), z = 0.8; const ps: [number, number][] = [[x, z]], home = Math.sign(x);
      for (let k = 0; k < turns; k++) { z *= 1.7 + r() * 1.6; ps.push([x, z]); x += (r() < 0.5 ? 1 : -1) * (0.35 + r() * 0.9) * (z / 3); if (Math.sign(x) !== home && r() < 0.6) x = home * 0.2; ps.push([x, z]); }
      ps.push([x, 60]);
      return { ps, col: i % 2 ? C.b : C.a };
    }).sort((p, q) => Math.max(...q.ps.map((x) => x[1])) - Math.max(...p.ps.map((x) => x[1])));
    for (const { ps, col } of walls) {
      for (let k = ps.length - 1; k > 0; k--) {
        const [x0, y0] = P(...ps[k - 1]), [x1, y1] = P(...ps[k]), h0 = (high / ps[k - 1][1]) * T.rev(0), h1 = high / ps[k][1];
        ctx.globalAlpha = 0.42; ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - h1); ctx.lineTo(x0, y0 - h0); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
      }
      ctx.beginPath(); ps.forEach((p, k) => { const [x, y] = P(...p); if (k) ctx.lineTo(x, y - high / p[1]); else ctx.moveTo(x, y - high / p[1]); });
      tube(ctx, col, C.core, Math.max(3, W * 0.0055), W * 0.02);
    }
  },
};

/** The sun through a blind, with the shadow of a palm in it. Colours: light, dark. */
export const blinds: Graphic = {
  name: 'blinds',
  params: {
    slats: { min: 6, max: 18, def: 11, int: true },
    slant: { min: -0.35, max: 0.35, def: 0.18 },
    alpha: { min: 0.12, max: 0.4, def: 0.24 },
    leaf: { min: 0, max: 1, def: 1, int: true },
  },
  draw(ctx, g, r, T) {
    const G = blinds, B = g.box, C = g.colours, n = val(g, G, 'slats'), s = val(g, G, 'slant'), al = val(g, G, 'alpha') * T.rev(0), p = B.h / n;
    const slat = (y: number, h: number) => { ctx.moveTo(B.x, y + s * B.w * 0.5); ctx.lineTo(B.x + B.w, y - s * B.w * 0.5); ctx.lineTo(B.x + B.w, y + h - s * B.w * 0.5); ctx.lineTo(B.x, y + h + s * B.w * 0.5); ctx.closePath(); };
    ctx.fillStyle = C.light; ctx.globalAlpha = al; ctx.beginPath();
    for (let i = -Math.ceil(n / 2); i < n * 1.5; i++) slat(B.y + i * p, p * 0.56);
    ctx.fill();
    if (val(g, G, 'leaf')) {
      ctx.fillStyle = C.dark; ctx.globalAlpha = Math.min(0.45, al * 1.7);
      const right = r() < 0.5, x0 = right ? B.x + B.w * 1.02 : B.x - B.w * 0.02, y0 = B.y + B.h * (0.05 + 0.3 * r()), d = right ? -1 : 1;
      ctx.beginPath();
      for (let k = 0; k < 5; k++) frond(ctx, x0, y0, d > 0 ? -1.0 + k * 0.5 : Math.PI + 1.0 - k * 0.5, B.w * (0.55 + 0.25 * r()));
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },
};
/** One palm leaf as an outline: a rib that hangs, leaflets both ways. */
function frond(ctx: Ctx, x: number, y: number, a: number, len: number) {
  const at = (t: number): [number, number] => [x + Math.cos(a) * len * t, y + Math.sin(a) * len * t + len * 0.45 * t * t];
  const n = 21, rib: [number, number][] = [], back: [number, number][] = [];
  for (let i = 1; i < n; i++) {
    const t = i / n, [px, py] = at(t), [qx, qy] = at(t + 0.75 / n), dir = Math.atan2(qy - py, qx - px), L = len * 0.3 * Math.pow(Math.sin(Math.PI * (0.08 + 0.9 * t)), 0.8);
    for (const s of [1, -1]) {
      const b = dir + s * 0.8, tx = px + Math.cos(b) * L, ty = py + Math.sin(b) * L + L * 0.25, mx = px + Math.cos(b - s * 0.2) * L * 0.6, my = py + Math.sin(b - s * 0.2) * L * 0.6;
      // both sides turn the same way round, so where they cross the shadow stays whole
      if (s > 0) { ctx.moveTo(px, py); ctx.lineTo(qx, qy); ctx.quadraticCurveTo(mx + (qx - px), my + (qy - py), tx, ty); ctx.quadraticCurveTo(mx, my, px, py); }
      else { ctx.moveTo(px, py); ctx.quadraticCurveTo(mx, my, tx, ty); ctx.quadraticCurveTo(mx + (qx - px), my + (qy - py), qx, qy); ctx.lineTo(px, py); }
    }
    rib.push([px, py - len * 0.004]); back.unshift([px, py + len * 0.004]);
  }
  [...rib, ...back].forEach(([u, v], i) => (i ? ctx.lineTo(u, v) : ctx.moveTo(u, v))); ctx.closePath();
}

/** Water: the light of the sky broken into strokes, closing up at the horizon. Colours: deep, a, b, light. */
export const water: Graphic = {
  name: 'water',
  params: {
    rows: { min: 14, max: 44, def: 28, int: true },
    chop: { min: 0.2, max: 1, def: 0.6 },
    path: { min: 0.1, max: 0.45, def: 0.24 },   // half the width of the sun's path at the horizon
  },
  draw(ctx, g, r, T) {
    const G = water, B = g.box, C = g.colours, n = val(g, G, 'rows'), chop = val(g, G, 'chop'), path = val(g, G, 'path') * B.w, cx = B.x + B.w * Number(g.params.vx ?? 0.5);
    const sky = ctx.createLinearGradient(0, B.y, 0, B.y + B.h);
    sky.addColorStop(0, C.a); sky.addColorStop(0.42, C.b); sky.addColorStop(1, C.deep);
    ctx.fillStyle = sky; ctx.fillRect(B.x, B.y, B.w, B.h);
    for (let i = 0; i < n; i++) {
      const t = Math.pow((i + 0.5) / n, 1.9), y = B.y + t * B.h, h = B.h * (0.004 + 0.022 * t);
      // dark strokes over the whole width, then the sun's own path
      ctx.fillStyle = C.deep; ctx.globalAlpha = 0.5;
      for (let k = 0; k < 5; k++) lens(ctx, B.x + r() * B.w, y + (r() - 0.5) * h * 2, B.w * (0.05 + 0.2 * r()) * (0.4 + t), h * chop);
      ctx.fillStyle = C.light; ctx.globalAlpha = 0.95 * (1 - t * 0.55) * T.rev(i * 0.02);
      const w = path * (1 - 0.45 * t) * (0.55 + 0.6 * r());
      lens(ctx, cx + (r() - 0.5) * path * 0.35 * chop, y, w, h * 0.8);
      if (r() < 0.5) lens(ctx, cx + (r() < 0.5 ? -1 : 1) * path * (0.9 + 0.6 * r()), y + h, w * 0.22, h * 0.5);
    }
    // a photo lies in it (RS-18, `photoswell.ts`): its light in the gaps of the photo's two edges, flat
    if (g.params.bandH) { ctx.globalAlpha = 1; for (const s of swell({ x: B.x, y: Number(g.params.bandY), w: B.w, h: Number(g.params.bandH) }, g.seed, Number(g.params.vx)).sun) { ctx.beginPath(); stroke(ctx, s); ctx.fill(); } }
    ctx.globalAlpha = 1;
  },
};
function lens(ctx: Ctx, x: number, y: number, w: number, h: number) { ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y - h, x + w, y); ctx.quadraticCurveTo(x, y + h, x - w, y); ctx.fill(); }

/** A window of an old system dragged over the page, its copies left behind it. Colours: window, bar, ink, a, b, c. */
export const cascade: Graphic = {
  name: 'cascade',
  params: {
    count: { min: 3, max: 6, def: 4, int: true },
    size: { min: 0.26, max: 0.5, def: 0.36 },
    bend: { min: -1, max: 1, def: 0.5 },
    kind: { min: 0, max: 3, def: 0, int: true },   // what it holds: a warning, a sum, files, a picture
  },
  draw(ctx, g, r, T) {
    const G = cascade, B = g.box, C = g.colours, W = W0(g), n = val(g, G, 'count'), w = B.w * val(g, G, 'size'), h = w * 0.66, bend = val(g, G, 'bend'), kind = val(g, G, 'kind'), dir = r() < 0.5 ? 1 : -1, y0 = B.y + B.h * 0.02 * r();
    for (let i = 0; i < n; i++) {
      const t = i / Math.max(1, n - 1), u = dir > 0 ? t : 1 - t, x = B.x + (B.w - w) * u, y = y0 + (B.h - h) * (0.5 - 0.5 * Math.cos(Math.PI * t)) * (1 - Math.abs(bend) * 0.35) + Math.sin(t * Math.PI) * bend * B.h * 0.12;
      ctx.globalAlpha = T.rev(i * 0.05);
      pane(ctx, x, y, w, h, C, W, (kind + n - 1 - i) % 4);
    }
    ctx.globalAlpha = 1;
  },
};
function pane(ctx: Ctx, x: number, y: number, w: number, h: number, C: Record<string, string>, W: number, kind: number) {
  const bar = h * 0.15, lw = Math.max(2, W * 0.0025), q = bar * 0.5, bevel = Math.max(2, W * 0.004);
  ctx.fillStyle = C.shade; ctx.fillRect(x + bevel * 1.5, y + bevel * 1.5, w, h);
  ctx.fillStyle = C.window; ctx.fillRect(x, y, w, h);
  const top = ctx.createLinearGradient(x, 0, x + w, 0); top.addColorStop(0, C.bar); top.addColorStop(1, C.a);
  ctx.fillStyle = top; ctx.fillRect(x + bevel, y + bevel, w - 2 * bevel, bar);
  for (let k = 0; k < 3; k++) { ctx.fillStyle = C.window; ctx.fillRect(x + w - bevel * 2 - (k + 1) * q * 1.3, y + bevel + bar * 0.22, q, q * 1.12); ctx.fillStyle = C.ink; ctx.fillRect(x + w - bevel * 2 - (k + 1) * q * 1.3 + q * 0.25, y + bevel + bar * 0.22 + q * (k === 1 ? 0.2 : 0.75), q * 0.5, q * (k === 1 ? 0.6 : 0.16)); }
  ctx.strokeStyle = C.ink; ctx.lineWidth = lw; ctx.strokeRect(x, y, w, h);
  const bx = x + w * 0.08, by = y + bar + h * 0.1, bw = w * 0.84, bh = h - bar - h * 0.2;
  if (kind === 0) {
    // a warning with no words: a sign, three grey lines, two buttons
    const s = bh * 0.52; ctx.fillStyle = C.c; ctx.strokeStyle = C.ink; ctx.beginPath(); ctx.moveTo(bx + s * 0.55, by); ctx.lineTo(bx + s * 1.1, by + s); ctx.lineTo(bx, by + s); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = C.ink; ctx.fillRect(bx + s * 0.5, by + s * 0.36, s * 0.1, s * 0.34); ctx.fillRect(bx + s * 0.5, by + s * 0.78, s * 0.1, s * 0.1);
    for (let k = 0; k < 3; k++) ctx.fillRect(bx + s * 1.4, by + s * (0.12 + k * 0.3), (bw - s * 1.4) * [1, 0.86, 0.5][k], s * 0.12);
    for (let k = 0; k < 2; k++) { ctx.fillStyle = k ? C.window : C.b; ctx.fillRect(bx + bw * (0.24 + k * 0.3), by + bh * 0.72, bw * 0.24, bh * 0.26); ctx.strokeRect(bx + bw * (0.24 + k * 0.3), by + bh * 0.72, bw * 0.24, bh * 0.26); }
  } else if (kind === 1) {
    // a bar that never fills
    ctx.fillStyle = C.ink; ctx.fillRect(bx, by + bh * 0.1, bw * 0.55, bh * 0.1); ctx.fillRect(bx, by + bh * 0.3, bw * 0.38, bh * 0.1);
    ctx.lineWidth = lw; ctx.strokeRect(bx, by + bh * 0.58, bw, bh * 0.3); ctx.fillStyle = C.a; for (let k = 0; k < 11; k++) ctx.fillRect(bx + bw * (0.015 + k * 0.062), by + bh * 0.63, bw * 0.05, bh * 0.2);
  } else if (kind === 2) {
    for (let k = 0; k < 8; k++) { const s = bh * 0.3, ix = bx + (k % 4) * (bw / 4) + bw * 0.03, iy = by + Math.floor(k / 4) * bh * 0.52; ctx.fillStyle = [C.c, C.b, C.a][k % 3]; ctx.fillRect(ix, iy + s * 0.12, s * 1.25, s * 0.85); ctx.fillRect(ix, iy, s * 0.55, s * 0.2); ctx.lineWidth = lw * 0.8; ctx.strokeRect(ix, iy + s * 0.12, s * 1.25, s * 0.85); ctx.fillStyle = C.ink; ctx.fillRect(ix + s * 0.1, iy + s * 1.12, s * 1.05, s * 0.09); }
  } else if (kind === 3) {
    const s = ctx.createLinearGradient(0, by, 0, by + bh); s.addColorStop(0, C.bar); s.addColorStop(0.6, C.a); s.addColorStop(0.61, C.ink); s.addColorStop(1, C.b);
    ctx.fillStyle = s; ctx.fillRect(bx, by, bw, bh); ctx.fillStyle = C.c; ctx.beginPath(); ctx.arc(bx + bw / 2, by + bh * 0.6, bh * 0.38, Math.PI, TAU); ctx.fill(); ctx.strokeRect(bx, by, bw, bh);
  }
}

/** One figure in tubes of light, a second inside it. Colours: a, b, core. */
export const neon: Graphic = {
  name: 'neon',
  params: {
    kind: { min: 0, max: 4, def: 0, int: true },   // triangle, ring, square, double wedge, hexagon
    weight: { min: 0.004, max: 0.012, def: 0.008 },
    inset: { min: 0.06, max: 0.2, def: 0.1 },
    turn: { min: -0.2, max: 0.2, def: 0 },
  },
  draw(ctx, g, _r, T) {
    const G = neon, B = g.box, C = g.colours, W = W0(g), kind = val(g, G, 'kind'), w = W * val(g, G, 'weight'), inset = val(g, G, 'inset'), R = Math.min(B.w, B.h) / 2 - w * 3;
    ctx.translate(B.x + B.w / 2, B.y + B.h / 2); ctx.rotate(val(g, G, 'turn') * (kind === 1 ? 0 : 1));
    const fig = (k: number) => {
      const r = R * k; ctx.beginPath();
      if (kind === 1) ctx.arc(0, 0, r, 0, TAU);
      else { const n = [3, 0, 4, 3, 6][kind], a0 = kind === 3 ? Math.PI / 2 : -Math.PI / 2 + (n === 4 ? Math.PI / 4 : 0), c = n === 3 ? (kind === 3 ? -0.14 : 0.14) * R : 0; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r + c); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r + c); } ctx.closePath(); }
    };
    ctx.globalAlpha = T.rev(0);
    fig(1); tube(ctx, C.a, C.core, w, W * 0.04);
    fig(1 - inset * (kind === 1 || kind === 4 ? 1 : 2)); tube(ctx, C.b, C.core, w * 0.7, W * 0.03);
    ctx.globalAlpha = 1;
  },
};

/** Scraps: triangles, squiggles, rings, dots in a grid and bars, loose over the box. Colours: a, b, c, ink. */
export const scraps: Graphic = {
  name: 'scraps',
  params: {
    count: { min: 4, max: 9, def: 6, int: true },
    size: { min: 0.02, max: 0.07, def: 0.04, log: true },
    spin: { min: 0, max: 1, def: 0.6 },
  },
  draw(ctx, g, r, T) {
    const G = scraps, B = g.box, C = g.colours, W = W0(g), n = val(g, G, 'count'), sp = val(g, G, 'spin');
    ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
    for (let i = 0; i < n; i++) {
      const x = B.x + r() * B.w, y = B.y + r() * B.h, s = W * val(g, G, 'size') * (0.6 + 0.9 * r()) * T.rev(i * 0.03), col = [C.a, C.b, C.c][Math.floor(r() * 3)], kind = Math.floor(r() * 6), a = (r() - 0.5) * Math.PI * 2 * sp;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, s * 0.16); ctx.beginPath();
      if (kind === 0) { ctx.moveTo(0, -s); ctx.lineTo(s * 0.87, s * 0.5); ctx.lineTo(-s * 0.87, s * 0.5); ctx.closePath(); if (i % 2) ctx.fill(); else ctx.stroke(); }
      else if (kind === 1) { for (let k = 0; k <= 5; k++) { const px = (k - 2.5) * s * 0.6, py = (k & 1 ? 1 : -1) * s * 0.32; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke(); }
      else if (kind === 2) { ctx.arc(0, 0, s * 0.7, 0, TAU); ctx.stroke(); }
      else if (kind === 3) { for (let k = 0; k < 9; k++) { const px = ((k % 3) - 1) * s * 0.6, py = (Math.floor(k / 3) - 1) * s * 0.6; ctx.moveTo(px + s * 0.12, py); ctx.arc(px, py, s * 0.12, 0, TAU); } ctx.fill(); }
      else if (kind === 4) { ctx.rect(-s, -s * 0.16, 2 * s, s * 0.32); ctx.fill(); }
      else { ctx.rect(-s * 0.14, -s * 0.7, s * 0.28, s * 1.4); ctx.rect(-s * 0.7, -s * 0.14, s * 1.4, s * 0.28); ctx.fill(); }
      ctx.restore();
    }
  },
};
