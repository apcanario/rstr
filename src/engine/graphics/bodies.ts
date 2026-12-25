/**
 * The bodies of Vaporwave's second draw (spec 8.4): each a mesh made by code (./solid), painted as chrome, stone, gloss or
 * black glass, with coloured copies behind it where it is dragged. Colours: a, b, c (the accents), chrome, dark, colour.
 */
import type { GraphicItem } from '../scene';
import { bustSkin, head, sliced } from './solid/bust';
import { dolphin as dolphinMesh, dolphinSkin } from './solid/dolphin';
import { mirrored, type Mesh } from './solid/mesh';
import { drawSolid, type Pose, type Skin } from './solid/raster';
import { car as carMesh, carSkin, column as columnMesh, columnSkin, computer as computerMesh, computerSkin, palm as palmMesh, palmSkin, solid as solidMesh, solidSkin, SOLIDS } from './solid/things';
import { val } from './params';
import type { Graphic, Range } from './types';

const made = new Map<string, Mesh>();
/** A mesh, made once: a dolphin takes a sixth of a second to make and some hundredths to draw. */
function once(k: string, make: () => Mesh): Mesh {
  let m = made.get(k);
  if (m) made.delete(k); else m = make();
  made.set(k, m);
  while (made.size > 24) made.delete(made.keys().next().value as string);
  return m;
}
const LOOK: Range = { min: 0, max: 3, def: 0, int: true }, DRAG: Range = { min: 0, max: 5, def: 0, int: true, own: true }, GLOW: Range = { min: 0, max: 1, def: 0, own: true };

interface Body { kinds: number; yaw: [number, number, number]; pitch: [number, number, number]; roll: [number, number, number]; pose: Partial<Pose> & { zoom: number }; mesh(kind: number, g: GraphicItem): [string, () => Mesh]; skins(look: number, g: GraphicItem, kind: number): Skin[]; more?: Record<string, Range>; looks?: number; }
function body(name: string, B: Body): Graphic {
  const range = ([min, max, def]: [number, number, number]): Range => ({ min, max, def });
  const G: Graphic = {
    name,
    params: { kind: { min: 0, max: B.kinds - 1, def: 0, int: true }, look: { ...LOOK, max: B.looks ?? 3 }, yaw: range(B.yaw), pitch: range(B.pitch), roll: range(B.roll), drag: DRAG, glow: GLOW, ...B.more },
    draw(ctx, g, _r, _T) {
      const kind = val(g, G, 'kind'), look = val(g, G, 'look'), drag = val(g, G, 'drag'), glow = val(g, G, 'glow'), [mk, make] = B.mesh(kind, g), C = g.colours;
      const flip = g.params.flip ? -1 : 1, pose: Pose = { ...B.pose, ...(name === 'bust' && kind > 1 ? { zoom: 0.55, y: -0.1 } : {}), yaw: val(g, G, 'yaw') * flip + Number(g.params.turn ?? 0), pitch: val(g, G, 'pitch'), roll: val(g, G, 'roll') * (g.params.back ? -1 : g.params.back === undefined && name === 'dolphin' ? 1 : flip) };
      const p = Number(g.params.room ?? 0), box = { x: g.box.x + p, y: g.box.y + p, w: g.box.w - 2 * p, h: g.box.h - 2 * p }, s = Math.min(box.w, box.h), W = Number(g.params.W) || 1080, dx = Number(g.params.dx ?? 0.05) * s, dy = Number(g.params.dy ?? -0.02) * s;
      // what stands in water is cut off at its line
      const key = `${mk}|${look}|${JSON.stringify(g.params)}|${Object.values(C).join()}`, draw = (b: typeof box, o: Parameters<typeof drawSolid>[7]) => drawSolid(ctx, b, name, () => once(`${name}|${mk}`, make), pose, B.skins(look, g, kind), key, o);
      if (g.params.shade) {
        // its shadow on the floor it stands on
        const y = box.y + box.h * Number(g.params.shade), fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        fade.addColorStop(0, C.dark + 'C0'); fade.addColorStop(0.55, C.dark + '70'); fade.addColorStop(1, C.dark + '00');
        ctx.save(); ctx.translate(box.x + box.w / 2, y); ctx.scale(box.w * 0.44, box.w * 0.1); ctx.fillStyle = fade; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
      }
      if (g.params.sink !== undefined) {
        // in the water: its picture upside down, broken into strokes that thin out; then the rest above a line of foam
        const y0 = Number(g.params.sink), foot = g.box.y + g.box.h, n = 15, wide = box.w * 0.62, cx = box.x + box.w / 2;
        ctx.save(); ctx.beginPath();
        for (let i = 0; i < n; i++) { const t = i / n, y = y0 + (foot - y0) * t, h = ((foot - y0) / n) * (0.78 - 0.5 * t), sway = Math.sin(i * 2.3) * box.w * 0.02 * (1 + 2 * t), w = wide * (1 - 0.35 * t * Math.abs(Math.sin(i * 1.7))); ctx.moveTo(cx + sway - w, y + h / 2); ctx.quadraticCurveTo(cx + sway, y - h * 0.4, cx + sway + w, y + h / 2); ctx.quadraticCurveTo(cx + sway, y + h * 1.4, cx + sway - w, y + h / 2); }
        ctx.clip(); ctx.globalAlpha = 0.5;
        draw({ ...box, y: 2 * y0 - box.y - box.h }, { mirror: true });
        ctx.restore();
        ctx.save(); ctx.beginPath();
        // the line it goes under is a wave, not a ruler's
        ctx.moveTo(g.box.x, g.box.y - g.box.h); ctx.lineTo(g.box.x, y0);
        for (let i = 0; i < 24; i++) { const a = g.box.x + (g.box.w * i) / 24, b = g.box.w / 24; ctx.quadraticCurveTo(a + b / 2, y0 + (i & 1 ? 1 : -1) * box.w * 0.012, a + b, y0); }
        ctx.lineTo(g.box.x + g.box.w, g.box.y - g.box.h); ctx.closePath(); ctx.clip();
      }
      draw(box, { glow: glow && C.glow ? { colour: C.glow, blur: W * 0.045 * glow } : undefined, drag: Array.from({ length: drag }, (_, i) => ({ dx: dx * (drag - i), dy: dy * (drag - i), colour: [C.a, C.b, C.c][(drag - i - 1) % 3] })) });
      if (g.params.sink !== undefined) {
        ctx.restore(); ctx.fillStyle = C.chrome;
        const y0 = Number(g.params.sink), cx = box.x + box.w / 2;
        for (let i = 0; i < 9; i++) { const w = box.w * (0.05 + 0.055 * ((i * 5) % 4)), x = cx + (((i * 7) % 9) / 8 - 0.5) * box.w * 0.86, y = y0 + (((i * 4) % 5) - 1) * box.w * 0.008, h = box.w * 0.007; ctx.globalAlpha = 0.9 - (i % 3) * 0.2; ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y - h, x + w, y); ctx.quadraticCurveTo(x, y + h, x - w, y); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
    },
  };
  return G;
}

export const dolphin = body('dolphin', {
  kinds: 3, yaw: [0.12, 0.6, 0.35], pitch: [0.2, 0.5, 0.32], roll: [-0.15, 0.5, 0.1], pose: { zoom: 0.385, x: 0.1, y: 0.12 },
  mesh: (k, g) => [`${k}${g.params.back ? 'r' : 'l'}`, () => { const m = once(`dolphin|${k}`, () => dolphinMesh(k)); return g.params.back ? mirrored(m) : m; }], skins: (look, g) => dolphinSkin(look, g.colours),
});
export const bust = body('bust', {
  kinds: 4, yaw: [-0.85, 0.85, 0.5], pitch: [-0.1, 0.15, 0.05], roll: [-0.12, 0.12, 0], pose: { zoom: 0.6, y: -0.04 },
  // the two heads, and each cut and slid apart
  mesh: (k) => [`${k}`, () => (k < 2 ? head(k) : sliced(once(`bust|${k - 2}`, () => head(k - 2)), 0.62))], skins: (look, g) => bustSkin(look, g.colours),
});
export const palm = body('palm', {
  kinds: 4, yaw: [-3.1, 3.1, 0.4], pitch: [-0.1, 0.2, 0.05], roll: [-0.12, 0.12, 0], pose: { zoom: 0.4, y: 0.06 },
  mesh: (k) => [`${k}`, () => palmMesh(k)], skins: (look, g) => palmSkin(look, g.colours),
});
export const column = body('column', {
  kinds: 2, yaw: [-0.7, 0.7, 0.3], pitch: [0.02, 0.25, 0.12], roll: [-0.1, 0.1, 0], pose: { zoom: 0.5, y: 0.03 },
  mesh: (k) => [`${k}`, () => columnMesh(k)], skins: (look, g) => columnSkin(look, g.colours),
});
export const computer = body('computer', {
  kinds: 2, yaw: [-0.65, 0.65, 0.45], pitch: [0.05, 0.35, 0.2], roll: [-0.1, 0.1, 0], pose: { zoom: 0.48, dist: 4.5, y: -0.02 },
  mesh: (k, g) => (g.params.sink === undefined ? [`${k}`, () => computerMesh(k)] : [`${k}w`, () => computerMesh(k, false)]), skins: (look, g) => computerSkin(look, g.colours, Math.round(Number(g.params.screen ?? 0))),
  more: { screen: { min: 0, max: 3, def: 0, int: true } },
});
export const car = body('car', {
  kinds: 2, yaw: [-0.55, 0.55, 0.4], pitch: [0.08, 0.3, 0.18], roll: [-0.04, 0.04, 0], pose: { zoom: 0.44, dist: 4 },
  // 0 from behind, 1 from the front (the part that places it turns it)
  mesh: () => ['0', carMesh], skins: (look, g) => carSkin(look, g.colours),
});
export const solid = body('solid', {
  kinds: SOLIDS.length, looks: 5, yaw: [-3.1, 3.1, 0.5], pitch: [-0.2, 0.9, 0.45], roll: [-0.6, 0.6, 0.2], pose: { zoom: 0.42 },
  mesh: (k) => [`${k}`, () => solidMesh(k)], skins: (look, g) => solidSkin(look, g.colours, g.colours.colour ?? g.colours.a),
});
