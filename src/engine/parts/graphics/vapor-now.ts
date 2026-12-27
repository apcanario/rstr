/**
 * Vaporwave's second graphics (spec 8.4, "The second draw"): the scene, back to front. The sky with its sun, the city or a
 * figure in neon; the floor of light, the tiles or the water; the small things, out of place and out of scale; the hero;
 * then what stands in front. Everything keeps a halo off the letters. All of it comes from the graphic stream and the plan.
 */
import type { Form } from '../../../data/palettes/types';
import type { Rect } from '../../geom';
import { GRAPHICS } from '../../graphics';
import { chooseParams, paramKey } from '../../graphics/params';
import { mkGraphic, mkRect } from '../../items';
import { mix } from '../../rng';
import type { Item } from '../../scene';
import type { PartCtx, Plan } from '../types';
import { allowedOf } from '../../elements';
import { photoOf } from '../../photo';
import { secondDraw } from '../shared/second';
import { VP_BODIES, VP_GRAPHICS, VP_HEROES, VP_PICTURES, type VpLayout } from '../shared/vapor-lists';

/** The palette's roles as every graphic of this draw knows them. */
function colours(P: Form): Record<string, string> {
  const sky = P.gradient ?? [P.ground, P.ground], a = P.accent, b = P.accent2 ?? a, c = P.accent3 ?? a, dark = P.mode === 'dark' ? P.ground : P.windowInk ?? P.ink;
  return { a, b, c, chrome: P.chrome ?? P.window ?? P.ground, dark, body: P.window ?? P.ground, ...(P.mode === 'dark' ? { glow: a } : {}), sky0: sky[0], sky1: sky[1] ?? sky[0], sky2: sky[2] ?? sky[0], sky3: sky[sky.length - 1] };
}
/** How high the skyline stands, as a share of the width: far off behind the sea, near on the road. */
const CITY: Record<string, number> = { drive: 0.32, shore: 0.12, leap: 0.28, idol: 0.24, desk: 0.24 };
/** Where the foot of each body is, as a share of its box from the top. */
const FOOT: Record<string, number> = { bust: 0.93, palm: 0.86, column: 0.97, computer: 0.77, car: 0.64, solid: 0.86 };
/**
 * What of a photo under them these hide, a share of their box (the sun: of the square round its disc), read on pixels over 56
 * designs (RS-16): the most that was read, for the sun the middle. The deck by its kind: lines, tiles, both. What is not here
 * was met too seldom, or hides about the half that every open graphic counts for.
 */
const HIDES: Record<string, number> = { water: 1, sun: 0.8, computer: 0.35, column: 0.27, bust: 0.26, solid: 0.26, palm: 0.14, dolphin: 0.12, neon: 0.07, tunnel: 0.05, trails: 0.04, blinds: 0, stars: 0, horizon: 0 };
const DECK_HIDES = [0.37, 0.46, 0.69];
const PICKED = (C: Record<string, string>, ...ks: string[]) => Object.fromEntries(ks.map((k) => [k, C[k]]));

export function placeNow(c: PartCtx, plan: Plan): Item[] {
  const { P, W, H, spec, rg } = c, vp = plan.vp!, f = plan.focus!, C = colours(P), dark = P.mode === 'dark', name = plan.frame as VpLayout, out: Item[] = [];
  // what hides a photo is written only where there is one
  const photo = !!photoOf(spec.photo?.id) && secondDraw(spec, 'photo');
  let n = 0;
  const page: Rect = { x: 0, y: 0, w: W, h: H }, open = !!plan.boxes.sky, hz = vp.hz;
  const allowed = allowedOf(spec.pick.elements, VP_GRAPHICS), ok = (x: string) => allowed.includes(x), motif = spec.pick.motif && VP_GRAPHICS.includes(spec.pick.motif) ? spec.pick.motif : null;
  const from = (l: readonly string[]) => { const a = l.filter(ok), u = rg(); return a.length ? a[Math.floor(u * a.length)] : ''; };
  const colOf = (g: string): Record<string, string> => {
    switch (g) {
      case 'sun': return { accent3: C.c, accent: C.a, sky1: dark ? C.a : C.sky2 };
      case 'stars': return { ink: C.chrome, ground: P.ground };
      case 'horizon': return { accent: dark ? C.b : C.chrome };
      case 'deck': return { line: dark ? C.b : C.a, tile: dark ? C.a : C.sky1, glow: C.a, ground: C.dark };
      case 'city': return { fill: C.dark, ...PICKED(C, 'a', 'b', 'c') };
      case 'trails': return { a: C.c, b: C.a, core: C.chrome };
      case 'blinds': return { light: dark ? C.a : C.chrome, dark: dark ? C.dark : C.chrome };
      case 'water': return { deep: C.dark, a: C.sky3, b: C.sky2, light: C.c };
      case 'cascade': return { window: dark ? C.sky1 : C.sky0, bar: C.b, ink: dark ? C.chrome : P.windowInk ?? P.ink, shade: C.dark, ...PICKED(C, 'a', 'b', 'c') };
      case 'neon': return { a: C.a, b: C.b, core: C.chrome };
      case 'scraps': return { ...PICKED(C, 'a', 'b', 'c'), ink: P.ink };
      case 'tunnel': case 'sphere': case 'grid': return { line: dark ? C.b : C.a };
      case 'windows': return { window: P.window ?? P.ground, bar: C.b, ink: P.windowInk ?? P.ink, shadow: C.a };
      case 'mountains': return { fill: C.dark, line: C.b };
      case 'checker': return { a: C.a, b: C.chrome };
      case 'gradbars': return { a: C.a, b: C.c };
      case 'rings': case 'dots': case 'waves': return { a: C.c, ink: C.a };
      default: return C;
    }
  };
  const add = (g: string, box: Rect, set: Record<string, number> = {}, fix: Record<string, number> = {}, o: { lead?: boolean; plate?: string; colours?: Record<string, string>; seed?: number } = {}) => {
    const cs = { ...colOf(g), ...o.colours }, drawn = chooseParams(GRAPHICS[g], spec.params, rg);
    // what the scene sets for its own reasons gives way to a value set in Advanced
    const mine = Object.fromEntries(Object.entries(set).filter(([k]) => typeof spec.params[paramKey(g, k)] !== 'number'));
    const it = mkGraphic(g, box, o.seed ?? mix(spec.seeds.graphic, 611 + n++), 0, cs, [...new Set([...Object.values(cs), ...(o.plate ? [o.plate] : [])])], { W, ...drawn, ...mine, ...fix }, { extent: clip(box, page) });
    it.layer = 'back';
    if (o.plate) it.plate = o.plate;
    if (o.lead) it.lead = true;
    if (photo) {
      const k = g === 'deck' ? DECK_HIDES[Math.round(Number(it.params.kind))] : HIDES[g], x = Number(fix.x), y = Number(fix.y), r = Number(fix.r);
      if (k !== undefined) it.covers = { r: g === 'sun' ? clip({ x: x - r, y: y - r, w: 2 * r, h: 2 * r }, it.box) : it.box, k };
    }
    it.knock = { glyphs: [], boxes: [], pad: 0 };
    it.joined = true;
    out.push(it);
    return it;
  };
  const clip = (r: Rect, to: Rect): Rect => { const x = Math.max(r.x, to.x), y = Math.max(r.y, to.y); return { x, y, w: Math.max(1, Math.min(r.x + r.w, to.x + to.w) - x), h: Math.max(1, Math.min(r.y + r.h, to.y + to.h) - y) }; };

  // ---- what the scene is made of, drawn in a fixed order
  const uHero = from(VP_HEROES[name].some(ok) ? VP_HEROES[name] : VP_BODIES), set1 = spec.params['vapor.first'];
  let hero = motif && (VP_BODIES as readonly string[]).includes(motif) && VP_HEROES[name].includes(motif) ? motif : uHero;
  if (typeof set1 === 'string' && (VP_BODIES as readonly string[]).includes(set1)) hero = set1;
  const uSky = rg(), uFloor = rg(), uBack = rg(), uFront = rg(), uDrag = rg(), uPic = rg(), uCopies = rg(), uSun = rg();
  const small = [0, 1, 2, 3].map((i) => from(vp.props[i]?.of?.some(ok) ? vp.props[i].of! : VP_BODIES)), smallU = Array.from({ length: 4 }, () => [rg(), rg(), rg()]);
  // a picked body that is no hero here stands beside it
  if (motif && (VP_BODIES as readonly string[]).includes(motif) && motif !== hero) small[0] = motif;
  // the floor: water or the lit deck, by the stream or as Advanced sets it
  const setF = spec.params['vapor.second'], sea = ok('water') && motif !== 'deck' && (setF === 'water' || motif === 'water' || (setF !== 'deck' && (name === 'shore' || (name === 'leap' && uFloor < 0.34) || !ok('deck'))));
  // no thing twice: the hero is not its own prop, and the props differ
  const seen = new Set([hero]);
  for (let i = 0; i < 4; i++) { if (seen.has(small[i])) { const rest = (vp.props[i]?.of ?? VP_BODIES).filter((x) => ok(x) && !seen.has(x)); small[i] = rest[Math.floor(smallU[i][0] * rest.length)] ?? ''; } seen.add(small[i]); }
  const looks: Record<string, number[]> = { dolphin: [0], bust: [1, 1, 1, 1], palm: [0, 2, 3], column: [1, 1, 0, 3], computer: [1, 0, 1, 2], car: [3, 3, 0], solid: [0, 0, 4, 4, 2, 5] };

  /** A body in a box; `lead`: the hero. */
  const thing = (g: string, r0: Rect, u: number, v: number, o: { lead?: boolean; hero?: boolean; floor?: boolean; look?: number; set?: Record<string, number>; drag?: number; glow?: number } = {}) => {
    if (!g) return;
    // what stands on the floor stands with its foot on the line, over its shadow; a dolphin has no foot and leaps
    const foot = FOOT[g], stands = !!o.floor && foot !== undefined, r = o.hero ? r0 : stands ? { ...r0, y: r0.y + r0.h * (0.97 - foot) } : o.floor ? { ...r0, y: Math.max(r0.y - r0.h * 0.3, vp.clear - r0.h * 0.2) } : r0;
    // black glass now and then (a mode never changes a look, 9.3)
    const ls = looks[g], look = o.look ?? (u > 0.9 && g === 'dolphin' ? 3 : ls[Math.floor(u * ls.length)]), flip = v < 0.5 ? 1 : 0, left = g === 'dolphin' && v >= 0.5;
    // black glass has its light behind it at night (`colours`: no light by day)
    const glow = o.glow ?? (look === 3 ? 0.8 : 0);
    const set: Record<string, number> = { ...(g === 'solid' ? { kind: [0, 0, 1, 1, 4][Math.floor(u * 4.99)], pitch: 0.62 } : g === 'bust' ? { kind: [2, 2, 3, 0, 2, 2, 2, 2][Math.floor(((v * 2) % 1) * 7.99)] } : g === 'column' ? { kind: 0 } : g === 'dolphin' ? { kind: v < 0.25 || (v > 0.5 && v < 0.75) ? 0 : 1 } : {}), look, drag: o.drag ?? 0, glow, ...(o.floor ? { roll: 0 } : {}), ...o.set };
    // room round it for its light and for the copies that it is dragged from
    const room = Math.round(Math.max(W * 0.055, set.drag * 0.055 * r.w));
    return add(g, { x: r.x - room, y: r.y - room, w: r.w + 2 * room, h: r.h + 2 * room }, set, { flip, room, ...(!stands ? {} : sea && open ? { sink: Math.round(r.y + r.h * (foot - 0.02)) } : { shade: foot }), ...(g === 'dolphin' ? { dx: left ? 0.04 : -0.04, dy: 0.012 } : g === 'bust' ? { dx: vp.side * 0.045 } : {}), ...(g === 'car' ? { turn: o.set?.kind === 1 ? 0 : Math.PI } : left ? { turn: Math.PI, back: 1 } : {}) }, { lead: o.lead, colours: { colour: [C.a, C.b, C.c][Math.floor(v * 3)] } });
  };

  // ---- the sky; one busy surface at a time: a blind's light, or a ceiling
  const lightIn = motif === 'blinds' || (name !== 'warp' && uBack < 0.36), blind = ok('blinds') && lightIn;
  if (ok('stars')) add('stars', page, { count: 34 + Math.floor(uSky * 50), size: 0.7 + uSky * 0.7, spread: 0.85 }, { hz: open ? hz : H });
  // the tunnel ends in the sun
  if (name === 'warp') { if (ok('sun')) add('sun', page, {}, { x: f.x, y: f.y, r: f.r }); if (ok('tunnel')) add('tunnel', { x: 0, y: f.y - H * 0.62, w: W, h: H * 1.24 }, { depth: 7 + Math.floor(uFloor * 4), rays: 3 + Math.floor(uBack * 3), curve: 2.4 }); }
  if (name === 'screen' && ok('sun') && uSun < 0.7) add('sun', page, {}, { x: f.x, y: f.y, r: f.r });
  if (name === 'screen' && ok('deck')) add('deck', { x: 0, y: hz, w: W, h: H - hz }, {}, {});
  if (name === 'void') {
    if (ok('sun')) add('sun', { x: 0, y: 0, w: W, h: hz }, {}, { x: f.x, y: hz - f.r * 0.25, r: f.r * 0.8 });
    if (ok('deck') && (!lightIn || !ok('blinds'))) add('deck', { x: 0, y: 0, w: W, h: hz }, { kind: 0, haze: 0.2 }, { over: 1 });
  }
  // the light through the blind lies on the sky alone
  const sky = open ? { x: 0, y: 0, w: W, h: hz } : page;
  if (name === 'leap' || name === 'desk' || name === 'drive' || name === 'shore') { if (ok('sun')) add('sun', sky, {}, { x: f.x, y: f.y, r: f.r }); }
  if (name === 'idol') { if (ok('neon') && uSky < 0.4 && motif !== 'sun') add('neon', { x: f.x - f.r * 1.15, y: f.y - f.r * 1.15, w: f.r * 2.3, h: f.r * 2.3 }, { kind: 1 }); else if (ok('sun')) add('sun', sky, {}, { x: f.x, y: f.y, r: f.r }); }
  if (blind) add('blinds', sky);
  if (open && name !== 'void') {
    const m = motif === 'mountains' || (motif !== 'city' && uBack > 0.62 && name !== 'drive' && !sea);
    if (m && ok('mountains')) add('mountains', { x: 0, y: hz - W * 0.17, w: W, h: W * 0.17 });
    else if (ok('city') && (motif === 'city' || name === 'drive' || sea || uBack > 0.25)) add('city', { x: 0, y: hz - W * CITY[name], w: W, h: W * CITY[name] });
  }

  // ---- the floor
  if (open) {
    const fl: Rect = { x: 0, y: hz, w: W, h: H - hz }, vx = f.x / W;
    if (sea && name !== 'void') add('water', fl, {}, { vx }, { lead: motif === 'water' });
    else if (ok('deck')) add('deck', fl, name === 'drive' ? { kind: 0 } : {}, { vx });
    if (name === 'drive' && ok('trails')) add('trails', fl, {}, { vx });
    add('horizon', { x: 0, y: hz - W * 0.03, w: W, h: W * 0.06 }, {}, { hz });
  }

  // ---- the middle: scraps behind all, windows, a picture, the small things
  if (ok('scraps') && (motif === 'scraps' || (uFront < 0.07))) add('scraps', { x: 0, y: open ? H * 0.03 : 0, w: W, h: open ? hz * 0.95 : H }, {});
  function beast() { const b = vp.beast!, l = b.of.filter((x) => ok(x) && x !== motif); if (l.length) { seen.add(l[0]); thing(l[0], b.r, smallU[2][0], vp.side > 0 ? 0.3 : 0.8, { look: 0 }); } }
  const pictures = ok('cascade') || ok('windows');
  if (pictures && (name === 'screen' || motif === 'cascade' || motif === 'windows')) {
    const old = motif === 'windows' || (motif !== 'cascade' && uPic < 0.15 && ok('windows')) || !ok('cascade');
    const y = open ? H * 0.06 : c.top * 0.8;
    add(old ? 'windows' : 'cascade', { x: W * 0.02, y, w: W * 0.96, h: (open ? hz * 0.9 : H * 0.62) - y * 0.5 }, old ? { size: 0.24, count: 6, step: 0.05, aspect: 0.7 } : {});
  }
  if (name === 'void' && ok('neon')) add('neon', { x: f.x - f.r, y: f.y - f.r, w: 2 * f.r, h: 2 * f.r }, {}, {}, { lead: motif === 'neon' });
  // the picture window: a thing of the first draw, framed
  const pic = motif && (VP_PICTURES as readonly string[]).includes(motif) && motif !== 'mountains' ? motif : from(VP_PICTURES);
  if (vp.picture && pic && (pic === motif || (uPic > 0.45 && name !== 'leap') || (name === 'leap' && uPic > 0.75))) frame(vp.picture, pic);
  function frame(r: Rect, g: string) {
    const bar = Math.round(W * 0.03), lw = Math.max(2, W * 0.003), ink = P.windowInk ?? P.ink, win = P.window ?? P.ground;
    out.push(mkRect(r, win, { shadow: { dx: W * 0.01, dy: W * 0.01, fill: C.dark }, stroke: { colour: ink, width: lw } }));
    out.push(mkRect({ x: r.x, y: r.y, w: r.w, h: bar }, C.b));
    for (let i = 0; i < 3; i++) out.push(mkRect({ x: r.x + r.w - (i + 1) * bar * 0.72, y: r.y + bar * 0.25, w: bar * 0.5, h: bar * 0.5 }, win));
    const p = W * 0.008;
    add(g, { x: r.x + p, y: r.y + bar + p, w: r.w - 2 * p, h: r.h - bar - 2 * p }, {}, { W: r.w * 1.6 }, { plate: C.dark });
  }
  const two = vp.props.map((p, i) => ({ p, i }));
  const palms = name === 'shore', cols = name === 'idol' && hero !== 'column';
  for (const { p, i } of two) {
    // the sea holds one dolphin: the small one gives way to the one that passes the computer
    if (name === 'shore' && i === 2 && hero === 'computer') continue;
    const [, u, v] = smallU[i];
    if ((palms || cols) && i < 2) { const g = palms || (i === 0) === vp.side > 0 ? 'palm' : 'column', palm = g === 'palm'; if (ok(g) && g !== hero) thing(g, p.r, palm ? u : smallU[0][1], i ? 0.2 : 0.8, { floor: true, ...(palm ? { look: u < 0.4 ? 3 : u < 0.75 ? 0 : 2, set: { roll: 0 } } : { set: { kind: 0 } }) }); continue; }
    // the plan's places in turn: the largest most often, the least one now and then
    if (v > (i ? 0.92 : 1) && small[i] !== motif) continue;
    // counted with the hero, so two pages with one hero are told apart (8.0)
    thing(small[i], p.r, u, v, { floor: p.floor, lead: small[i] !== 'palm' });
  }

  if (vp.beast && !vp.beast.over) beast();
  // ---- the window that holds the title, and the hero over its frame
  const panel = plan.boxes.panel;
  if (panel && name === 'screen') {
    const bar = Math.round(W * 0.052), ink = P.windowInk ?? P.ink, win = P.window ?? P.ground, hi = Math.max(3, W * 0.005);
    out.push(mkRect(panel, win, { plate: true, shadow: { dx: W * 0.018, dy: W * 0.018, fill: C.a }, stroke: { colour: ink, width: Math.max(3, W * 0.004) } }));
    out.push(mkRect({ x: panel.x + hi, y: panel.y + hi, w: panel.w - 2 * hi, h: bar - hi }, { kind: 'linear', x0: panel.x, y0: 0, x1: panel.x + panel.w, y1: 0, stops: [[0, C.b], [1, C.a]] }, { plate: true }));
    out.push(mkRect({ x: panel.x + W * 0.012, y: panel.y + bar + W * 0.008, w: panel.w - W * 0.024, h: panel.h - bar - W * 0.02 }, { kind: 'linear', x0: 0, y0: panel.y + bar, x1: 0, y1: panel.y + panel.h, stops: [[0, C.sky0], [1, C.sky1]] }, { plate: true, stroke: { colour: ink, width: Math.max(2, W * 0.0025) } }));
    for (let i = 0; i < 3; i++) out.push(mkRect({ x: panel.x + panel.w - (i + 1) * bar * 0.78 - hi, y: panel.y + bar * 0.26, w: bar * 0.56, h: bar * 0.56 }, win, { stroke: { colour: ink, width: Math.max(2, W * 0.002) } }));
  }
  // copies behind it where nothing else stands in their way
  const drag = uDrag < 0.4 && ['screen', 'shore'].includes(name) ? 2 + (uCopies < 0.5 ? 1 : 0) : 0;
  const u = rg(), v = rg();
  if (hero) {
    const set: Record<string, number> = hero === 'car' ? { kind: name === 'drive' ? 0 : 1 } : {};
    // a dolphin that leaps goes up; one that rises from the water stands higher still
    if (hero === 'dolphin' && name === 'shore') { set.roll = 0.72; const k = Math.min(1.35, (W * 1.25) / vp.hero.w), h = vp.hero; vp.hero = { x: h.x - (h.w * (k - 1)) / 2, y: h.y - h.h * 0.7 * (k - 1), w: h.w * k, h: h.h * k }; }
    if (hero === 'car' && name === 'drive') { set.pitch = 0.2 + 0.12 * v; set.look = u < 0.75 ? 3 : 0; set.yaw = 0.34 + 0.2 * u; }
    const g = thing(hero, vp.hero, u, vp.side > 0 ? 0.2 + v * 0.29 : 0.51 + v * 0.45, { lead: true, hero: true, drag: hero === 'bust' ? drag : 0, set, floor: name === 'desk' || name === 'drive' || name === 'idol', ...(name === 'shore' && hero === 'palm' ? { look: 0 } : {}) });
    // cut off by the water it stands in
    if (g && name === 'shore' && sea) g.params.sink = hz + (H - hz) * 0.1;
    if (vp.beast?.over && (name !== 'shore' || hero === 'computer')) beast();
  }
  return out;
}
