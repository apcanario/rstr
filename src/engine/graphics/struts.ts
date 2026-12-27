/**
 * Struts (spec 8.15, R35): straight members joined at nodes into an open frame: a mast, a truss or a tripod, one to three of
 * them thick beams, the others thin; a disc or a square may stand on a node. Every member is level, upright or on the
 * angular module of spec 8.0 (tested). Colours: ink (the members), a (the first beam and the node's disc or square). The
 * frame is built in units of its own and scaled to the box less half a beam, so nothing leaves the box (tested).
 */
import type { Rect } from '../geom';
import { MODULE_RANGE, bar, moduleOf, paintPrims, paramsOf, type Constructed, type Prim } from './construct';

export const STRUT_FORMS = ['mast', 'truss', 'tripod'] as const;
type Pt = [number, number];

export function strutsGeom(R: Rect, p: Record<string, number>) {
  const n = Math.max(3, Math.min(9, Math.round(p.members))), f = STRUT_FORMS[Math.round(p.form)] ?? 'mast', mod = moduleOf(p.module);
  // the slant of the braces: the largest multiple of the module up to 60 degrees
  const deg = Math.max(1, Math.floor(60 / mod)) * mod, t = Math.tan((deg * Math.PI) / 180), m: [Pt, Pt][] = [];
  if (f === 'tripod') {
    // legs from one head to a level foot, one upright and the others leaning by the module, tied by level bars
    const lean = Math.min(45, Math.max(mod, mod < 15 ? 22.5 : mod)), k = Math.tan((lean * Math.PI) / 180), legs = n >= 4 ? 3 : 2;
    const xs = legs === 3 ? [0, -k, k] : [0, k];
    for (const x of xs) m.push([[0, 0], [x, 1]]);
    for (let i = 0; i < n - legs; i++) { const y = 1 - (i + 0.5) / (n - legs + 0.6), over = 0.12; m.push([[(legs === 3 ? -k * y : 0) - over, y], [k * y + over, y]]); }
  } else {
    // two chords with a zigzag of braces between them, upright (the mast) or level (the truss)
    const d = n - 2, step = f === 'mast' ? t : 1 / t, len = d * step, at = (i: number): Pt => [i % 2, i * step];
    const flip = ([x, y]: Pt): Pt => (f === 'mast' ? [x, y] : [y, x]);
    m.push([flip([0, 0]), flip([0, len])], [flip([1, 0]), flip([1, len])]);
    for (let i = 0; i < d; i++) m.push([flip(at(i)), flip(at(i + 1))]);
  }
  const thick = Math.max(1, p.weight * Math.min(R.w, R.h)), thin = Math.max(1, thick * 0.4), beams = Math.max(1, Math.min(3, Math.round(p.beams)));
  const node = Math.round(p.node), nr = node ? Math.min(0.09 * Math.min(R.w, R.h), Math.max(thick * 1.5, 0.045 * Math.min(R.w, R.h))) : 0;
  const all = m.flat(), x0 = Math.min(...all.map((q) => q[0])), x1 = Math.max(...all.map((q) => q[0])), y0 = Math.min(...all.map((q) => q[1])), y1 = Math.max(...all.map((q) => q[1]));
  const pad = Math.max(nr, thick * 0.75), k = Math.min((R.w - 2 * pad) / (x1 - x0), (R.h - 2 * pad) / (y1 - y0));
  const put = ([x, y]: Pt): Pt => [R.x + R.w / 2 + (x - (x0 + x1) / 2) * k, R.y + R.h / 2 + (y - (y0 + y1) / 2) * k];
  const members = m.map(([a, b], i) => {
    const [ax, ay] = put(a), [bx, by] = put(b), ang = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
    return { a: ang, w: i < beams ? thick : thin, beam: i < beams, pts: bar(ax, ay, ang, Math.hypot(bx - ax, by - ay), i < beams ? thick : thin) };
  });
  const [nx, ny] = put(m[0][0]);
  const top: Prim[] = node === 1 ? [{ t: 'disc', x: nx, y: ny, r: nr, c: 'a' }] : node === 2 ? [{ t: 'rect', x: nx - nr, y: ny - nr, w: 2 * nr, h: 2 * nr, c: 'a' }] : [];
  const prims: Prim[] = [...members.map((q, i): Prim => ({ t: 'poly', pts: q.pts, c: i === 0 ? 'a' : 'ink' })), ...top];
  return { prims, members, module: mod, slant: deg, form: f, beams };
}

export const struts: Constructed = {
  name: 'struts',
  series: ['members', 'weight', 'beams'],
  params: {
    members: { min: 3, max: 9, def: 7, int: true },
    form: { min: 0, max: 2, def: 0, int: true },      // a mast, a truss, a tripod
    module: { ...MODULE_RANGE, def: 3 },
    beams: { min: 1, max: 3, def: 2, int: true },     // how many of them are thick
    weight: { min: 0.004, max: 0.06, def: 0.04 },     // a beam's weight, share of the box's short side
    node: { min: 0, max: 2, def: 1, int: true },      // nothing, a disc or a square on the first node
  },
  geom: (box, p) => strutsGeom(box, p),
  shows: () => ['a', 'ink'],
  draw(ctx, g, _r, T) {
    paintPrims(ctx, g.box, strutsGeom(g.box, paramsOf(g, struts)).prims, g.colours, T);
  },
};
