/**
 * The logo's SVG (spec 8.10, row R31): read, cleaned and turned into shapes the engine draws as vector at any size.
 * Pure TypeScript, no DOM, so the unit tests run it as the app does.
 *
 * Cleaning (spec 8.10): `script`, `foreignObject`, `image` and every element the reader does not know are removed with
 * what they hold; every event attribute (`on…`), every reference outside the file (an `href` not to `#id`, a `url()`
 * not to `#id`, `@import`) and every prefixed attribute but `xlink:href` (written `href`) is removed. A link (`a`)
 * keeps what it holds as a group. A doctype and its entities are dropped unread. What is left is stored.
 *
 * Drawing: paths and the basic shapes, groups, `use` of an element of the file, presentation attributes, `style`
 * attributes and a `style` element of simple selectors (tag, `.class`, `#id`), transforms, opacity, linear and radial
 * gradients, `clipPath`, a nested `svg`'s and a used `symbol`'s view box and size (fitted as `xMidYMid meet`, or
 * stretched with `preserveAspectRatio="none"`; their viewport does not clip). Not drawn: `text` (it needs the logo's
 * own font; kept in the stored file), masks, filters, markers; a pattern fill is drawn in one grey. What a file holds
 * of these is named (`SvgModel.undrawn`) and the Logo page says so (review R31 S3). Group opacity multiplies into each
 * shape (a group of overlapping shapes at part opacity draws a little darker where they overlap than a browser would).
 *
 * Limits (review R31 S4): a file over SVG_MAX_BYTES, elements nested deeper than SVG_MAX_DEPTH and more than
 * SVG_MAX_SHAPES shapes are refused with their own reason (`LogoRefused`), never by running out of stack.
 */
import { SVG_CURRENT, SVG_NAMED, SVG_TRANSPARENT } from '../data/palettes/svgcolours';
import { SVG_DEFAULT_FILL, SVG_PATTERN_FILL } from '../data/palettes/system';
import { toHex } from './colour';

// ---------------------------------------------------------------------------------------------------------------
// XML

export interface El { name: string; attrs: [string, string][]; kids: XNode[]; }

/** The most bytes an SVG logo may have (review R31 S4). */
export const SVG_MAX_BYTES = 5 * 1024 * 1024;
/** The deepest elements may nest: deeper files are refused, so no reader below recurses past it (review R31 S4). */
export const SVG_MAX_DEPTH = 128;
/** The most shapes an SVG logo may draw (review R31 S4). */
export const SVG_MAX_SHAPES = 50000;
/** An SVG refused for its size, not because it cannot be read: `why` names which limit (the Logo page says it). */
export class LogoRefused extends Error {
  constructor(readonly why: 'large' | 'deep') { super(why === 'large' ? 'too large for a logo' : 'nested too deep'); }
}
export type XNode = El | { text: string };
const isEl = (n: XNode): n is El => 'name' in n;

const ENT: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    }
    return ENT[e.toLowerCase()] ?? '';
  });
}

/** A small XML reader: elements, attributes, text and CDATA; comments, processing instructions and the doctype skipped. Throws on what is not XML. */
export function parseXml(src: string): El {
  let i = 0;
  const root: El = { name: '#root', attrs: [], kids: [] }, stack: El[] = [root];
  const n = src.length;
  if (n > SVG_MAX_BYTES) throw new LogoRefused('large');
  while (i < n) {
    const lt = src.indexOf('<', i);
    if (lt < 0) { stack[stack.length - 1].kids.push({ text: decode(src.slice(i)) }); break; }
    if (lt > i) stack[stack.length - 1].kids.push({ text: decode(src.slice(i, lt)) });
    i = lt;
    if (src.startsWith('<!--', i)) { const e = src.indexOf('-->', i + 4); i = e < 0 ? n : e + 3; continue; }
    if (src.startsWith('<![CDATA[', i)) {
      const e = src.indexOf(']]>', i + 9);
      stack[stack.length - 1].kids.push({ text: src.slice(i + 9, e < 0 ? n : e) });
      i = e < 0 ? n : e + 3;
      continue;
    }
    if (src.startsWith('<?', i)) { const e = src.indexOf('?>', i + 2); i = e < 0 ? n : e + 2; continue; }
    if (src.startsWith('<!', i)) {
      // a doctype, with an internal subset in brackets: skipped whole, its entities never expanded
      let depth = 0, j = i + 2;
      for (; j < n; j++) { const c = src[j]; if (c === '[') depth++; else if (c === ']') depth--; else if (c === '>' && depth <= 0) break; }
      i = j + 1;
      continue;
    }
    if (src[i + 1] === '/') {
      const e = src.indexOf('>', i);
      const name = src.slice(i + 2, e < 0 ? n : e).trim();
      i = e < 0 ? n : e + 1;
      // close up to the matching element (a stray end tag closes nothing)
      for (let k = stack.length - 1; k > 0; k--) if (stack[k].name === name) { stack.length = k; break; }
      continue;
    }
    // a start tag
    let j = i + 1;
    while (j < n && !/[\s/>]/.test(src[j])) j++;
    const el: El = { name: src.slice(i + 1, j), attrs: [], kids: [] };
    if (!el.name) throw new Error('not XML');
    let self = false;
    for (;;) {
      while (j < n && /\s/.test(src[j])) j++;
      if (j >= n) throw new Error('not XML');
      if (src[j] === '>') { j++; break; }
      if (src[j] === '/' && src[j + 1] === '>') { self = true; j += 2; break; }
      let k = j;
      while (k < n && !/[\s=/>]/.test(src[k])) k++;
      const an = src.slice(j, k);
      j = k;
      while (j < n && /\s/.test(src[j])) j++;
      let av = '';
      if (src[j] === '=') {
        j++;
        while (j < n && /\s/.test(src[j])) j++;
        const q = src[j];
        if (q === '"' || q === "'") { const e = src.indexOf(q, j + 1); av = src.slice(j + 1, e < 0 ? n : e); j = e < 0 ? n : e + 1; }
        else { let e = j; while (e < n && !/[\s>]/.test(src[e])) e++; av = src.slice(j, e); j = e; }
      }
      if (an) el.attrs.push([an, decode(av)]);
      else j++;
    }
    stack[stack.length - 1].kids.push(el);
    if (!self) { stack.push(el); if (stack.length > SVG_MAX_DEPTH) throw new LogoRefused('deep'); }
    i = j;
  }
  const svg = root.kids.find((k): k is El => isEl(k) && local(k.name) === 'svg');
  if (!svg) throw new Error('no svg element');
  return svg;
}
const local = (name: string) => (name.includes(':') ? name.slice(name.indexOf(':') + 1) : name);
const prefix = (name: string) => (name.includes(':') ? name.slice(0, name.indexOf(':')) : '');

// ---------------------------------------------------------------------------------------------------------------
// cleaning (spec 8.10)

/** Elements kept; everything else goes with what it holds. `a` is kept as a group. */
const KEEP = new Set(['svg', 'g', 'a', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'defs', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'use', 'style', 'symbol', 'title', 'desc', 'pattern', 'text', 'tspan']);
/** Elements whose text is kept. */
const TEXTY = new Set(['style', 'title', 'desc', 'text', 'tspan']);
const NAME_OK = /^[A-Za-z_][-A-Za-z0-9_.]*$/;
/** A `url(...)` that points outside the file (anything but `#id`), a script or an import. */
function outside(v: string): boolean {
  // a CSS escape can spell url( or @import past the reader (review R31 M2): a value holding a backslash is dropped
  if (v.includes('\\')) return true;
  const s = v.replace(/\s+/g, '').toLowerCase();
  if (s.includes('javascript:') || s.includes('@import') || s.includes('expression(')) return true;
  for (const m of s.matchAll(/url\(([^)]*)\)/g)) { const u = m[1].replace(/^['"]|['"]$/g, ''); if (!u.startsWith('#')) return true; }
  return false;
}
/** A style sheet with every outside reference gone: rules and declarations that hold one are dropped. */
function cleanCss(css: string): string {
  const out: string[] = [];
  const body = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import[^;]*;?/gi, '');
  for (const m of body.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    const decls = m[2].split(';').map((d) => d.trim()).filter((d) => d && d.includes(':') && !outside(d));
    // a selector holding an outside reference or an escape (what was an escaped @import) is dropped with its rule
    if (decls.length && !outside(m[1])) out.push(`${m[1].trim()}{${decls.join(';')}}`);
  }
  return out.join('\n');
}
function cleanStyleAttr(v: string): string {
  return v.split(';').map((d) => d.trim()).filter((d) => d && d.includes(':') && !outside(d)).join(';');
}

/** What cleaning took out, by kind, for the tests and the record. */
export interface Removed { elements: string[]; attributes: string[]; }

function cleanEl(el: El, rm: Removed): El | null {
  const name = local(el.name), pre = prefix(el.name);
  if ((pre && pre !== 'svg') || !KEEP.has(name)) { rm.elements.push(el.name); return null; }
  const attrs: [string, string][] = [];
  for (const [k0, v] of el.attrs) {
    const k = k0 === 'xlink:href' ? 'href' : k0;
    const kl = k.toLowerCase();
    const drop = kl.startsWith('on') || (k.includes(':') && k !== 'xml:space') || kl === 'xmlns' || !NAME_OK.test(k.replace(':', '_'))
      || ((kl === 'href') && !v.trim().startsWith('#')) || kl === 'xml:base' || kl === 'externalresourcesrequired' || (kl !== 'style' && outside(v));
    if (drop) { rm.attributes.push(k0); continue; }
    // a style attribute loses only the declarations that hold an outside reference, not its whole style (review R31 M1)
    const cv = kl === 'style' ? cleanStyleAttr(v) : v;
    if (kl === 'style' && cv !== v.split(';').map((d) => d.trim()).filter((d) => d && d.includes(':')).join(';')) rm.attributes.push(k0);
    attrs.push([k, cv]);
  }
  const kids: XNode[] = [];
  for (const c of el.kids) {
    if (isEl(c)) { const x = cleanEl(c, rm); if (x) kids.push(x); }
    else if (TEXTY.has(name) && c.text) kids.push({ text: name === 'style' ? cleanCss(c.text) : c.text });
  }
  // a link keeps what it holds as a group; a use that pointed outside the file has nothing to draw
  if (name === 'use' && !attrs.some(([k]) => k === 'href')) { rm.elements.push(el.name); return null; }
  return { name: name === 'a' ? 'g' : name, attrs, kids };
}

const esc = (s: string, attr: boolean) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(attr ? /"/g : /$^/, '&quot;');
export function serialize(el: El, top = true): string {
  const attrs = el.attrs.filter(([k]) => !(top && k === 'xmlns'));
  const head = `<${el.name}${top ? ' xmlns="http://www.w3.org/2000/svg"' : ''}${attrs.map(([k, v]) => ` ${k}="${esc(v, true)}"`).join('')}`;
  if (!el.kids.length) return head + '/>';
  return head + '>' + el.kids.map((k) => (isEl(k) ? serialize(k, false) : esc(k.text, false))).join('') + `</${el.name}>`;
}

/** Clean an SVG file (spec 8.10): what is stored, and what was taken out. Throws if it is not an SVG. */
export function cleanSvg(src: string): { svg: string; removed: Removed } {
  const rm: Removed = { elements: [], attributes: [] };
  const root = cleanEl(parseXml(src), rm);
  if (!root) throw new Error('no svg element');
  return { svg: serialize(root), removed: rm };
}

// ---------------------------------------------------------------------------------------------------------------
// matrices, numbers, colours

export type M6 = [number, number, number, number, number, number];
export const I6: M6 = [1, 0, 0, 1, 0, 0];
/** A x B: B applied first. */
export const mul = (A: M6, B: M6): M6 => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
export const applyM = (m: M6, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const nums = (s: string | undefined): number[] => (s ? (s.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []).map(Number) : []);
const num = (s: string | undefined, d = 0): number => { const v = nums(s)[0]; return v === undefined || !Number.isFinite(v) ? d : v; };
/** A length that may be a share (`50%`) of `of`. */
const len = (s: string | undefined, d: number, of = 1): number => (s && s.trim().endsWith('%') ? (num(s, 0) / 100) * of : num(s, d));

export function parseTransform(s: string | undefined): M6 {
  let m: M6 = I6;
  if (!s) return m;
  for (const [, fn, args] of s.matchAll(/([a-zA-Z]+)\s*\(([^)]*)\)/g)) {
    const a = nums(args), r = (deg: number) => (deg * Math.PI) / 180;
    let t: M6 = I6;
    switch (fn) {
      case 'matrix': if (a.length >= 6) t = [a[0], a[1], a[2], a[3], a[4], a[5]]; break;
      case 'translate': t = [1, 0, 0, 1, a[0] ?? 0, a[1] ?? 0]; break;
      case 'scale': t = [a[0] ?? 1, 0, 0, a[1] ?? a[0] ?? 1, 0, 0]; break;
      case 'rotate': {
        const c = Math.cos(r(a[0] ?? 0)), sn = Math.sin(r(a[0] ?? 0)), cx = a[1] ?? 0, cy = a[2] ?? 0;
        t = mul(mul([1, 0, 0, 1, cx, cy], [c, sn, -sn, c, 0, 0]), [1, 0, 0, 1, -cx, -cy]);
        break;
      }
      case 'skewX': t = [1, 0, Math.tan(r(a[0] ?? 0)), 1, 0, 0]; break;
      case 'skewY': t = [1, Math.tan(r(a[0] ?? 0)), 0, 1, 0, 0]; break;
    }
    m = mul(m, t);
  }
  return m;
}

/** A colour as `[#RRGGBB, alpha]`, `null` for no paint, `undefined` for what is not a colour. */
export function parseColour(v: string, current = SVG_DEFAULT_FILL): [string, number] | null | undefined {
  const s = v.trim().toLowerCase();
  if (!s || s === 'none') return null;
  if (s === SVG_TRANSPARENT) return null;
  if (s === SVG_CURRENT) return parseColour(current) ?? null;
  const named = SVG_NAMED.get(s);
  if (named) return [named.toUpperCase(), 1];
  if (s[0] === '#') {
    let h = s.slice(1);
    if (!/^[0-9a-f]+$/.test(h)) return undefined;
    if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) return undefined;
    const a = h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1;
    return [toHex([parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]), a];
  }
  const fn = /^([a-z]+)\s*\(([^)]*)\)$/.exec(s);
  if (!fn) return undefined;
  const parts = fn[2].split(/[\s,/]+/).filter(Boolean), val = (p: string, max: number) => (p.endsWith('%') ? (parseFloat(p) / 100) * max : parseFloat(p));
  const alpha = parts[3] !== undefined ? Math.max(0, Math.min(1, val(parts[3], 1))) : 1;
  if (fn[1] === 'rgb' || fn[1] === 'rgba') {
    const c = parts.slice(0, 3).map((p) => val(p, 255));
    if (c.length < 3 || c.some((x) => !Number.isFinite(x))) return undefined;
    return [toHex(c as [number, number, number]), alpha];
  }
  if (fn[1] === 'hsl' || fn[1] === 'hsla') {
    const h = (((parseFloat(parts[0]) % 360) + 360) % 360) / 360, sat = val(parts[1] ?? '0', 1), l = val(parts[2] ?? '0', 1);
    if (![h, sat, l].every(Number.isFinite)) return undefined;
    const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat, p = 2 * l - q;
    const f = (t: number) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return [toHex([f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255]), alpha];
  }
  return undefined;
}

// ---------------------------------------------------------------------------------------------------------------
// paths: shapes as path data, and a path's points for its bounds

function shapeD(name: string, a: Record<string, string>, vb: [number, number, number, number]): string | null {
  const W = vb[2], H = vb[3], D = Math.hypot(W, H) / Math.SQRT2;
  switch (name) {
    case 'path': return a.d && a.d.trim() ? a.d : null;
    case 'rect': {
      const x = len(a.x, 0, W), y = len(a.y, 0, H), w = len(a.width, 0, W), h = len(a.height, 0, H);
      if (!(w > 0 && h > 0)) return null;
      let rx = a.rx !== undefined ? len(a.rx, 0, W) : a.ry !== undefined ? len(a.ry, 0, H) : 0;
      let ry = a.ry !== undefined ? len(a.ry, 0, H) : rx;
      rx = Math.min(Math.max(0, rx), w / 2); ry = Math.min(Math.max(0, ry), h / 2);
      if (!rx || !ry) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
      return `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`;
    }
    case 'circle': case 'ellipse': {
      const cx = len(a.cx, 0, W), cy = len(a.cy, 0, H);
      const rx = name === 'circle' ? len(a.r, 0, D) : len(a.rx, 0, W), ry = name === 'circle' ? rx : len(a.ry, 0, H);
      if (!(rx > 0 && ry > 0)) return null;
      return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
    }
    case 'line': return `M${len(a.x1, 0, W)} ${len(a.y1, 0, H)}L${len(a.x2, 0, W)} ${len(a.y2, 0, H)}`;
    case 'polyline': case 'polygon': {
      const p = nums(a.points);
      if (p.length < 4) return null;
      let d = `M${p[0]} ${p[1]}`;
      for (let i = 2; i + 1 < p.length; i += 2) d += `L${p[i]} ${p[i + 1]}`;
      return name === 'polygon' ? d + 'Z' : d;
    }
  }
  return null;
}

/** Every end and control point of a path (an arc adds its radii round its ends): their bounds hold the path. */
export function pathPoints(d: string): [number, number][] {
  const out: [number, number][] = [];
  const toks = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0;
  const isNum = (t: string | undefined) => t !== undefined && !/^[a-zA-Z]$/.test(t);
  const take = () => Number(toks[i++]);
  while (i < toks.length) {
    if (!isNum(toks[i])) cmd = toks[i++];
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
    if (C === 'Z') { x = sx; y = sy; if (!isNum(toks[i])) continue; }
    const need: Record<string, number> = { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7 };
    const n = need[C];
    if (!n) { i++; continue; }
    if (i + n > toks.length || !toks.slice(i, i + n).every(isNum)) break;
    const v = Array.from({ length: n }, take);
    const pt = (px: number, py: number): [number, number] => (rel ? [x + px, y + py] : [px, py]);
    if (C === 'H') { x = rel ? x + v[0] : v[0]; out.push([x, y]); }
    else if (C === 'V') { y = rel ? y + v[0] : v[0]; out.push([x, y]); }
    else if (C === 'A') {
      const [ex, ey] = pt(v[5], v[6]), rx = Math.abs(v[0]), ry = Math.abs(v[1]);
      for (const [px, py] of [[x, y], [ex, ey]]) out.push([px - rx, py - ry], [px + rx, py + ry]);
      x = ex; y = ey; out.push([x, y]);
    } else {
      for (let k = 0; k < n; k += 2) out.push(pt(v[k], v[k + 1]));
      [x, y] = out[out.length - 1];
    }
    if (C === 'M') { sx = x; sy = y; cmd = rel ? 'l' : 'L'; }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// the drawable model

export interface Stop { at: number; hex: string; a: number; }
export type SvgPaint =
  | { kind: 'flat'; hex: string; a: number }
  | { kind: 'linear' | 'radial'; bbox: boolean; c: number[]; stops: Stop[]; m: M6; spread: string };
export interface Clip { d: string; m: M6; rule: 'nonzero' | 'evenodd'; }
export interface SvgShape {
  d: string; m: M6; fill: SvgPaint | null; stroke: SvgPaint | null; sw: number; op: number; fo: number; so: number;
  rule: 'nonzero' | 'evenodd'; cap: string; join: string; miter: number; dash: number[]; clips: Clip[];
  /** The path's bounds in its own space (for a gradient in bounding-box units). */
  box: [number, number, number, number];
}
export interface SvgModel {
  /** The view box the logo is drawn from: its aspect is the logo's. */
  vb: [number, number, number, number];
  shapes: SvgShape[];
  /** The flat colours of fills and strokes, in the order first drawn (spec 8.10: By colour maps these). */
  colours: string[];
  /** Every colour it can show, gradient stops included (the contrast rule reads these). */
  all: string[];
  /** It draws a gradient or a pattern: By colour is not offered (spec 8.10). */
  gradient: boolean;
  /** What the file holds that is not drawn: `text`, `mask`, `filter`, `marker`, `pattern` (drawn in one grey), in that order (review R31 S3). */
  undrawn: string[];
}

type Css = { sel: string[]; decls: [string, string][] }[];
function readCss(text: string): Css {
  const out: Css = [];
  for (const m of text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
    out.push({ sel: m[1].split(',').map((s) => s.trim()).filter(Boolean), decls: declsOf(m[2]) });
  }
  return out;
}
const declsOf = (s: string): [string, string][] => s.split(';').map((d) => d.split(':')).filter((p) => p.length >= 2).map((p) => [p[0].trim().toLowerCase(), p.slice(1).join(':').replace(/!important/i, '').trim()]);
/** A simple selector: a tag, `#id` and `.class`es, all optional; anything else does not match. */
function matches(sel: string, el: El, a: Record<string, string>): boolean {
  const m = /^([a-zA-Z][\w-]*|\*)?((?:[#.][\w-]+)*)$/.exec(sel);
  if (!m) return false;
  if (m[1] && m[1] !== '*' && m[1] !== el.name) return false;
  const cls = (a.class ?? '').split(/\s+/);
  for (const [, k, v] of (m[2] ?? '').matchAll(/([#.])([\w-]+)/g)) {
    if (k === '#' && a.id !== v) return false;
    if (k === '.' && !cls.includes(v)) return false;
  }
  return !!(m[1] || m[2]);
}

const INHERIT = ['fill', 'stroke', 'stroke-width', 'fill-opacity', 'stroke-opacity', 'fill-rule', 'clip-rule', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'visibility', 'color'];
const PROPS = new Set([...INHERIT, 'opacity', 'display', 'clip-path', 'stop-color', 'stop-opacity', 'transform', 'mask', 'filter', 'marker', 'marker-start', 'marker-mid', 'marker-end']);
interface Ctx0 { ids: Map<string, El>; css: Css; vb: [number, number, number, number]; colours: string[]; all: string[]; gradient: boolean; depth: number; undrawn: Set<string>; }

/** An element's own properties: presentation attributes, then the style element, then its style attribute. */
function propsOf(el: El, c: Ctx0): Record<string, string> {
  const a = Object.fromEntries(el.attrs) as Record<string, string>, out: Record<string, string> = {};
  for (const [k, v] of el.attrs) if (PROPS.has(k)) out[k] = v;
  for (const r of c.css) if (r.sel.some((s) => matches(s, el, a))) for (const [k, v] of r.decls) if (PROPS.has(k)) out[k] = v;
  for (const [k, v] of declsOf(a.style ?? '')) if (PROPS.has(k)) out[k] = v;
  return out;
}

function gradientOf(el: El, c: Ctx0, seen = 0): SvgPaint | null {
  // attributes and stops may come from the gradient it names (href), and so on
  const chain: El[] = [];
  for (let e: El | undefined = el; e && chain.length < 8; ) {
    chain.push(e);
    const h: string | undefined = e.attrs.find(([k]) => k === 'href')?.[1];
    const nx: El | undefined = h ? c.ids.get(h.slice(1)) : undefined;
    e = nx && !chain.includes(nx) ? nx : undefined;
  }
  const attr = (k: string) => chain.map((e) => e.attrs.find(([n]) => n === k)?.[1]).find((v) => v !== undefined);
  const stopsEl = chain.find((e) => e.kids.some((k) => isEl(k) && k.name === 'stop'));
  const stops: Stop[] = [];
  let last = 0;
  for (const s of (stopsEl?.kids ?? []).filter((k): k is El => isEl(k) && k.name === 'stop')) {
    const p = propsOf(s, c), off = s.attrs.find(([k]) => k === 'offset')?.[1];
    const at = Math.max(last, Math.min(1, off?.trim().endsWith('%') ? num(off) / 100 : num(off, 0)));
    last = at;
    const col = parseColour(p['stop-color'] ?? '', p.color) ?? [SVG_DEFAULT_FILL, 0];
    if (col === undefined) continue;
    stops.push({ at, hex: col[0], a: col[1] * Math.max(0, Math.min(1, num(p['stop-opacity'], 1))) });
  }
  if (!stops.length || seen > 4) return null;
  const bbox = attr('gradientUnits') !== 'userSpaceOnUse', m = parseTransform(attr('gradientTransform')), spread = attr('spreadMethod') ?? 'pad';
  const W = bbox ? 1 : c.vb[2], H = bbox ? 1 : c.vb[3], D = bbox ? 1 : Math.hypot(c.vb[2], c.vb[3]) / Math.SQRT2;
  const L = (k: string, d: string, of: number) => len(attr(k) ?? d, 0, of);
  const kind = el.name === 'radialGradient' ? 'radial' : 'linear';
  const co = kind === 'linear'
    ? [L('x1', '0%', W), L('y1', '0%', H), L('x2', '100%', W), L('y2', '0%', H)]
    : (() => { const cx = L('cx', '50%', W), cy = L('cy', '50%', H), r = L('r', '50%', D); return [cx, cy, r, attr('fx') !== undefined ? L('fx', '50%', W) : cx, attr('fy') !== undefined ? L('fy', '50%', H) : cy]; })();
  for (const s of stops) c.all.push(s.hex);
  return { kind, bbox, c: co, stops, m, spread };
}

function paintOf(v: string | undefined, colour: string | undefined, c: Ctx0): SvgPaint | null {
  if (v === undefined) return null;
  const u = /^url\(\s*['"]?#([^)'"]+)['"]?\s*\)/.exec(v.trim());
  if (u) {
    const t = c.ids.get(u[1]);
    if (t && (t.name === 'linearGradient' || t.name === 'radialGradient')) { const g = gradientOf(t, c); if (g) { c.gradient = true; return g; } }
    if (t && t.name === 'pattern') { c.gradient = true; c.undrawn.add('pattern'); c.all.push(SVG_PATTERN_FILL); return { kind: 'flat', hex: SVG_PATTERN_FILL, a: 1 }; }
    // a missing reference falls back to what follows it, or none
    const rest = v.trim().slice(u[0].length).trim();
    return rest ? paintOf(rest, colour, c) : null;
  }
  const col = parseColour(v, colour ? parseColour(colour)?.[0] ?? SVG_DEFAULT_FILL : SVG_DEFAULT_FILL);
  if (!col || col[1] <= 0) return null;
  return { kind: 'flat', hex: col[0], a: col[1] };
}

function clipsOf(v: string | undefined, m: M6, c: Ctx0): Clip[] | null {
  const u = v && /^url\(\s*['"]?#([^)'"]+)['"]?\s*\)/.exec(v.trim());
  if (!u) return null;
  const t = c.ids.get(u[1]);
  if (!t || t.name !== 'clipPath') return null;
  const out: Clip[] = [];
  const m0 = mul(m, parseTransform(t.attrs.find(([k]) => k === 'transform')?.[1]));
  // a use may name its own group (a loop): the depth guard of walk below holds here too (review R31 S4)
  const walk = (el: El, mm: M6, depth: number) => {
    if (depth > 8 || out.length > SVG_MAX_SHAPES) return;
    for (const k of el.kids) {
      if (!isEl(k)) continue;
      const a = Object.fromEntries(k.attrs) as Record<string, string>, p = propsOf(k, c), m2 = mul(mm, parseTransform(p.transform ?? a.transform));
      if (k.name === 'use') { const r = c.ids.get((a.href ?? '').slice(1)); if (r) walk({ ...k, kids: [r] }, mul(m2, [1, 0, 0, 1, num(a.x), num(a.y)]), depth + 1); continue; }
      const d = shapeD(k.name, a, c.vb);
      if (d) out.push({ d, m: m2, rule: (p['clip-rule'] ?? 'nonzero') === 'evenodd' ? 'evenodd' : 'nonzero' });
      else if (k.name === 'g') walk(k, m2, depth + 1);
    }
  };
  walk(t, m0, 0);
  return out;
}

const SKIP = new Set(['defs', 'clipPath', 'linearGradient', 'radialGradient', 'pattern', 'symbol', 'style', 'title', 'desc', 'text', 'tspan', 'stop', 'mask']);

/**
 * The map from a viewport's view box onto its viewport (x, y, w, h in the parent's units): a nested svg, or a symbol
 * drawn by a use (review R31 M3). `xMidYMid meet` unless preserveAspectRatio says `none`. No view box: a move to x, y.
 */
function viewportM(vbAttr: string | undefined, par: string | undefined, x: number, y: number, w: number, h: number): M6 {
  const v = nums(vbAttr);
  if (v.length !== 4 || !(v[2] > 0 && v[3] > 0) || !(w > 0 && h > 0)) return [1, 0, 0, 1, x, y];
  if ((par ?? '').trim().startsWith('none')) return [w / v[2], 0, 0, h / v[3], x - (v[0] * w) / v[2], y - (v[1] * h) / v[3]];
  const k = Math.min(w / v[2], h / v[3]);
  return [k, 0, 0, k, x + (w - v[2] * k) / 2 - v[0] * k, y + (h - v[3] * k) / 2 - v[1] * k];
}

/** What the engine does not draw, by the name the Logo page uses (review R31 S3). */
function noteUndrawn(k: El, a: Record<string, string>, own: Record<string, string>, c: Ctx0) {
  if (k.name === 'text' || k.name === 'tspan') {
    const words = (e: El): boolean => e.kids.some((x) => (isEl(x) ? words(x) : !!x.text.trim()));
    if (words(k)) c.undrawn.add('text');
  }
  if (k.name === 'mask' || a.mask || own.mask) c.undrawn.add('mask');
  if (a.filter || own.filter) c.undrawn.add('filter');
  if (a['marker-start'] || a['marker-mid'] || a['marker-end'] || a.marker || own['marker-start'] || own['marker-mid'] || own['marker-end'] || own.marker) c.undrawn.add('marker');
}

function walk(el: El, inh: Record<string, string>, m: M6, op: number, clips: Clip[], c: Ctx0, out: SvgShape[]) {
  if (c.depth > 24) return;
  for (const k of el.kids) {
    if (!isEl(k)) continue;
    if (out.length > SVG_MAX_SHAPES) throw new LogoRefused('large');
    const a = Object.fromEntries(k.attrs) as Record<string, string>, own = propsOf(k, c);
    noteUndrawn(k, a, own, c);
    if (SKIP.has(k.name)) continue;
    if (own.display === 'none') continue;
    const p: Record<string, string> = { ...inh };
    for (const n of INHERIT) if (own[n] !== undefined && own[n] !== 'inherit') p[n] = own[n];
    let mm = mul(m, parseTransform(own.transform));
    const o = op * Math.max(0, Math.min(1, num(own.opacity, 1)));
    const cl = clipsOf(own['clip-path'], mm, c);
    const cc = cl ? [...clips, ...cl] : clips;
    if (k.name === 'g' || k.name === 'svg') {
      // a nested svg: its view box onto its own x, y, width and height (default 100% of the root's view box)
      if (k.name === 'svg') mm = mul(mm, viewportM(a.viewBox, a.preserveAspectRatio, len(a.x, 0, c.vb[2]), len(a.y, 0, c.vb[3]), len(a.width ?? '100%', 0, c.vb[2]), len(a.height ?? '100%', 0, c.vb[3])));
      c.depth++; walk(k, p, mm, o, cc, c, out); c.depth--;
      continue;
    }
    if (k.name === 'use') {
      const r = c.ids.get((a.href ?? '').slice(1));
      if (!r || c.depth > 8) continue;
      const host: El = { name: 'g', attrs: [], kids: [r.name === 'symbol' ? { ...r, name: 'g' } : r] };
      // a symbol with a view box is fitted into the use's width and height (default 100%); anything else is moved to x, y
      const ra = Object.fromEntries(r.attrs) as Record<string, string>;
      const um = r.name === 'symbol' && ra.viewBox
        ? viewportM(ra.viewBox, ra.preserveAspectRatio, len(a.x, 0, c.vb[2]), len(a.y, 0, c.vb[3]), len(a.width ?? ra.width ?? '100%', 0, c.vb[2]), len(a.height ?? ra.height ?? '100%', 0, c.vb[3]))
        : [1, 0, 0, 1, num(a.x), num(a.y)] as M6;
      c.depth++; walk(host, p, mul(mm, um), o, cc, c, out); c.depth--;
      continue;
    }
    const d = shapeD(k.name, a, c.vb);
    if (!d || p.visibility === 'hidden') continue;
    const fill = k.name === 'line' ? null : paintOf(p.fill ?? SVG_DEFAULT_FILL, p.color, c);
    const stroke = paintOf(p.stroke, p.color, c);
    const sw = p['stroke-width'] !== undefined ? len(p['stroke-width'], 1, Math.hypot(c.vb[2], c.vb[3]) / Math.SQRT2) : 1;
    const fo = Math.max(0, Math.min(1, num(p['fill-opacity'], 1))), so = Math.max(0, Math.min(1, num(p['stroke-opacity'], 1)));
    if ((!fill || fo <= 0) && (!stroke || so <= 0 || sw <= 0)) continue;
    for (const [pt, on] of [[fill, fo > 0], [stroke, so > 0 && sw > 0]] as const) {
      if (on && pt && pt.kind === 'flat') { if (!c.colours.includes(pt.hex)) c.colours.push(pt.hex); c.all.push(pt.hex); }
    }
    // bounds by a loop, not by spreading every point into Math.min (a path of 200000 points overflows the stack: review R31 S4)
    const pts = pathPoints(d);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [px, py] of pts) { if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
    const box: [number, number, number, number] = pts.length ? [x0, y0, x1 - x0, y1 - y0] : [0, 0, 0, 0];
    out.push({
      d, m: mm, fill: fo > 0 ? fill : null, stroke: so > 0 && sw > 0 ? stroke : null, sw, op: o, fo, so,
      rule: p['fill-rule'] === 'evenodd' ? 'evenodd' : 'nonzero', cap: p['stroke-linecap'] ?? 'butt', join: p['stroke-linejoin'] ?? 'miter',
      miter: num(p['stroke-miterlimit'], 4), dash: p['stroke-dasharray'] && p['stroke-dasharray'] !== 'none' ? nums(p['stroke-dasharray']).filter((x) => x >= 0) : [], clips: cc, box,
    });
  }
}

/** The view box of the root: its viewBox, else its width and height, else the bounds of what it draws. */
function viewBoxOf(root: El): [number, number, number, number] | null {
  const a = Object.fromEntries(root.attrs) as Record<string, string>, v = nums(a.viewBox);
  if (v.length === 4 && v[2] > 0 && v[3] > 0) return [v[0], v[1], v[2], v[3]];
  const w = num(a.width, 0), h = num(a.height, 0);
  if (w > 0 && h > 0 && !(a.width ?? '').includes('%') && !(a.height ?? '').includes('%')) return [0, 0, w, h];
  return null;
}

/** An SVG (cleaned or not) as the shapes the engine draws, its view box, its colours. Throws if it draws nothing. */
export function svgModel(src: string): SvgModel {
  const root = parseXml(src);
  const ids = new Map<string, El>(), styles: string[] = [];
  const index = (el: El) => {
    const id = el.attrs.find(([k]) => k === 'id')?.[1];
    if (id && !ids.has(id)) ids.set(id, el);
    if (local(el.name) === 'style') styles.push(el.kids.map((k) => ('text' in k ? k.text : '')).join(''));
    for (const k of el.kids) if (isEl(k)) index(k);
  };
  // names without their svg: prefix, so a file written with prefixes reads as one without
  const strip = (el: El): El => ({ name: local(el.name), attrs: el.attrs.map(([k, v]) => [k === 'xlink:href' ? 'href' : k, v] as [string, string]), kids: el.kids.map((k) => (isEl(k) ? strip(k) : k)) });
  const r = strip(root);
  index(r);
  let vb = viewBoxOf(r);
  const c: Ctx0 = { ids, css: readCss(styles.join('\n')), vb: vb ?? [0, 0, 100, 100], colours: [], all: [], gradient: false, depth: 0, undrawn: new Set() };
  const shapes: SvgShape[] = [];
  // a root with display none draws nothing, as in a browser (review R31 M3)
  if (propsOf(r, c).display !== 'none') walk(r, {}, I6, 1, [], c, shapes);
  if (!shapes.length) throw new Error('the SVG draws nothing');
  if (shapes.length > SVG_MAX_SHAPES) throw new LogoRefused('large');
  if (!vb) {
    // no view box: the bounds of every shape as drawn, by a loop (review R31 S4: 100000 shapes overflow a spread)
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of shapes) {
      const [x, y, w, h] = s.box;
      for (const [px, py] of [applyM(s.m, x, y), applyM(s.m, x + w, y), applyM(s.m, x, y + h), applyM(s.m, x + w, y + h)]) {
        if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
      }
    }
    vb = [x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)];
  }
  const undrawn = ['text', 'mask', 'filter', 'marker', 'pattern'].filter((x) => c.undrawn.has(x));
  return { vb, shapes, colours: c.colours, all: [...new Set(c.all)], gradient: c.gradient, undrawn };
}

/** True if a file's start reads as SVG text (an `<svg` element before anything that is not a prolog). */
export function looksSvg(head: string): boolean {
  return /<svg[\s>:]/i.test(head.replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>[]*(\[[\s\S]*?\])?>/gi, '').trimStart().slice(0, 4096));
}
