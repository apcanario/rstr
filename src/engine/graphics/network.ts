/**
 * A network (spec 8.12, R38, after the references' line diagrams): up to 5 to 14 nodes of two or three sizes joined by
 * straight or arced links, some dashed, inside a dotted ring or none. Every node, link and ring dot stays inside the
 * box; nodes keep apart by their radii and a link's weight where the stream finds room. Colour: ink.
 */
import { arcPts, dashed, dot, inset, polyline, weightPx, type P2 } from './diagram';
import { val } from './params';
import type { Graphic } from './types';

export const network: Graphic = {
  name: 'network',
  params: {
    count: { min: 5, max: 14, def: 8, int: true },     // nodes
    sizes: { min: 2, max: 3, def: 3, int: true },      // node size classes
    node: { min: 0.012, max: 0.05, def: 0.025 },       // the smallest node's radius, share of the box's short side
    arced: { min: 0, max: 1, def: 0.3 },               // share of the links drawn as arcs
    dashed: { min: 0, max: 1, def: 0.4 },              // share of the links dashed
    ring: { min: 0, max: 1, def: 0.5 },                // over a half: the nodes sit inside a dotted ring
    weight: { min: 0.002, max: 0.012, def: 0.005 },    // the links' weight, share of the short side
  },
  draw(ctx, g, r, _T) {
    const G = network, b = g.box, n = val(g, G, 'count'), k = val(g, G, 'sizes'), ring = val(g, G, 'ring') > 0.5;
    const lw = weightPx(b, val(g, G, 'weight')), cls = [1, 1.8, 3].slice(0, k), top = k === 3 ? 3 : 2;
    // the nodes fit their room (review bundle 13 M4): the smallest radius shrinks until the nodes' discs, each with the
    // room around it, take at most the room they are placed in (a quarter of it), so a large node size does not leave
    // room for one node only
    const mean2 = cls.reduce((a, c) => a + c * c, 0) / cls.length;
    const roomOf = (r: number) => {
      const bg = r * top, J = inset(b, bg + lw * 2), Rr = Math.min(J.w, J.h) / 2;
      return ring ? Math.PI * Math.max(0, Rr - bg) ** 2 : J.w * J.h;
    };
    let r0 = Math.min(b.w, b.h) * val(g, G, 'node');
    for (let t = 0; t < 30 && n * Math.PI * mean2 * r0 * r0 * 4 > roomOf(r0); t++) r0 *= 0.9;
    const big = r0 * top;
    ctx.fillStyle = g.colours.ink; ctx.strokeStyle = g.colours.ink;
    const I = inset(b, big + lw * 2);
    const cx = I.x + I.w / 2, cy = I.y + I.h / 2, R = Math.min(I.w, I.h) / 2;
    // the ring's dots, then nodes inside it (or over the whole inner box)
    if (ring) {
      const dots = Math.max(24, Math.round((Math.PI * 2 * (R + big)) / (lw * 6 + 6)));
      for (const [x, y] of arcPts(cx, cy, R + big * 0.5, 0, Math.PI * 2, dots).slice(1)) dot(ctx, x, y, Math.max(0.8, lw * 0.7));
    }
    const pts: { p: P2; s: number }[] = [];
    for (let i = 0; i < n; i++) {
      const s = cls[Math.min(k - 1, Math.floor(r() * k))] * r0;
      // nodes keep apart (review R38 M6: they clumped into blobs): a spot within the two drawn radii and a link's weight
      // of another node is drawn again from the stream, up to 12 times; a node with no room left then is not drawn
      // (review bundle 13 M4: keeping the last spot merged nodes at the large node sizes)
      const at = (): P2 => {
        if (ring) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * Math.max(0, R - big - s); return [cx + Math.cos(a) * d, cy + Math.sin(a) * d]; }
        return [I.x + r() * I.w, I.y + r() * I.h];
      };
      const near = (q: P2) => pts.some((o) => Math.hypot(o.p[0] - q[0], o.p[1] - q[1]) < o.s + s + lw);
      let p = at();
      for (let t = 0; t < 12 && near(p); t++) p = at();
      if (near(p)) continue;
      pts.push({ p, s });
    }
    // each node joined to one or two others
    const ua = val(g, G, 'arced'), ud = val(g, G, 'dashed');
    const m = pts.length;
    for (let i = 0; i < m && m > 1; i++) for (let j = 0; j < 1 + (r() < 0.4 ? 1 : 0); j++) {
      const q = (i + 1 + Math.floor(r() * (m - 1))) % m, A = pts[i].p, B = pts[q].p;
      let line: P2[] = [A, B];
      if (r() < ua) {
        // an arc through the two nodes, bowed toward the box's centre so it stays inside
        const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
        let nx = -(B[1] - A[1]) / L, ny = (B[0] - A[0]) / L;
        if ((cx - mx) * nx + (cy - my) * ny < 0) { nx = -nx; ny = -ny; }
        const bow = L * 0.25;
        const cl = (v: number, a: number, z: number) => Math.max(a, Math.min(z, v));
        line = Array.from({ length: 25 }, (_, t) => { const u = t / 24, w = 4 * u * (1 - u) * bow; return [cl(A[0] + (B[0] - A[0]) * u + nx * w, I.x, I.x + I.w), cl(A[1] + (B[1] - A[1]) * u + ny * w, I.y, I.y + I.h)] as P2; });
      }
      if (r() < ud) dashed(ctx, line, lw, lw * 4 + 4); else polyline(ctx, line, lw);
    }
    for (const { p, s } of pts) dot(ctx, p[0], p[1], s);
  },
};
