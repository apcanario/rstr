// Runs in the page before the app. It holds time and chance still, and writes down what the app gives to the phone.
// The app is not changed: what it calls (clock, chance, storage, clipboard, share, download) is replaced under it.
// Time moves only in __still.run(ms). Work that the browser does on its own time (a font, a photo, a file, the database) is
// waited for at each step of that time, so two runs are equal. After apcanario/esc test/front/still.js; there it holds the audio too.
(() => {
  const frame = window.requestAnimationFrame.bind(window), soon = window.setTimeout.bind(window), broken = window.__broken ?? '';
  let t = 0, ids = 0, seed = 1, work = 0;
  const epoch = Date.UTC(2026, 0, 1), queue = new Map(), log = [], Real = Date;
  const say = (kind, what) => log.push([kind, what]);
  const add = (fn, at, every, args) => { queue.set(++ids, { fn, at, every, args }); return ids; };
  const wait = ms => Math.max(1, Number(ms) || 0);
  window.setTimeout = (fn, ms, ...args) => add(fn, t + wait(ms), 0, args);
  window.setInterval = (fn, ms, ...args) => add(fn, t + wait(ms), wait(ms), args);
  window.requestAnimationFrame = fn => add(fn, (Math.floor(t / 16) + 1) * 16, 0);
  window.requestIdleCallback = fn => add(fn, t + 1, 0, [{ didTimeout: false, timeRemaining: () => 10 }]);
  window.clearTimeout = window.clearInterval = window.cancelAnimationFrame = window.cancelIdleCallback = id => { queue.delete(id); };
  window.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [epoch + t])); } static now() { return epoch + t; } };
  performance.now = () => t;
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  Crypto.prototype.getRandomValues = a => { for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 0x100000000); return a; };

  // ---- work on the browser's own time: counted from the call to the answer ----
  const done = () => soon(() => { work--; }, 0);
  const counted = (o, ...names) => { for (const k of names) { const was = o?.[k]; if (was) o[k] = function (...a) { work++; let p; try { p = was.apply(this, a); } catch (e) { done(); throw e; } Promise.resolve(p).then(done, done); return p; }; } };
  counted(window, 'fetch', 'createImageBitmap'); counted(Response.prototype, 'arrayBuffer', 'json', 'text', 'blob'); counted(Blob.prototype, 'arrayBuffer', 'text');
  counted(FontFace.prototype, 'load'); counted(OffscreenCanvas.prototype, 'convertToBlob'); counted(ReadableStreamDefaultReader.prototype, 'read'); counted(WritableStreamDefaultWriter.prototype, 'write', 'close');
  // a worker of the app has its own time: each question is waited for until its answer, which has the same `id`
  const ask = Worker.prototype.postMessage; Worker.prototype.postMessage = function (m, ...a) { if (m?.id === undefined) return ask.call(this, m, ...a); work++; const mine = e => { if (e.type === 'message' && (e.data?.id !== m.id || e.data.at)) return; for (const k of ['message', 'error']) this.removeEventListener(k, mine); this.__end = null; done(); }; this.__end = () => mine({ type: 'error' }); for (const k of ['message', 'error']) this.addEventListener(k, mine); return ask.call(this, m, ...a); };
  const stop = Worker.prototype.terminate; Worker.prototype.terminate = function () { this.__end?.(); return stop.call(this); };
  const toBlob = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = function (fn, ...a) { work++; return toBlob.call(this, b => { fn(b); done(); }, ...a); };
  const open = IDBFactory.prototype.open; IDBFactory.prototype.open = function (...a) { if (broken === 'no database') throw new Error('the database is blocked'); work++; const r = open.apply(this, a); for (const k of ['success', 'error', 'blocked']) r.addEventListener(k, done, { once: true }); return r; };
  const begin = IDBDatabase.prototype.transaction; IDBDatabase.prototype.transaction = function (...a) { work++; const x = begin.apply(this, a); let one = false; for (const k of ['complete', 'abort']) x.addEventListener(k, () => { if (!one) { one = true; done(); } }); return x; };

  // ---- the phone: storage, clipboard, share, download ----
  const put = Storage.prototype.setItem;
  if (broken === 'storage') Object.defineProperty(window, 'localStorage', { get() { throw new Error('the storage is blocked'); } });
  // The two keys that a new design has since RSTR-9 (src/engine/draws.ts) say which rules draw it. They are left out of the sums of
  // a design here, and of nothing else, so the record still says if anything else of a design is new; what the rules draw is in the
  // stage's sum and in the pictures. That the keys come and go as they must: tests/draws.test.ts.
  const plain = t => t.replace(/"draw\.(?:layout|paper)":2(,?)/g, '').replace(/,\}/g, '}');
  Storage.prototype.setItem = function (k, v) {
    if (broken === 'full' || (broken === 'full of steps' && !v.includes('"back":[]'))) throw new DOMException('the storage is full', 'QuotaExceededError');
    if (k === 'rstr.app.v1') say('stored', `${k} ${plain(v)}`); return put.call(this, k, v); };
  Object.defineProperty(Navigator.prototype, 'clipboard', { value: broken === 'no clipboard' ? undefined : { writeText: async s => { if (broken === 'clipboard') throw new Error('refused'); say('copied', s); } } });
  let late = 0; const share = window.__share; // undefined: a browser with no share. 'ok', 'cancel', 'late': the first one is refused, as Chrome does 5 s after the tap
  Object.defineProperty(Navigator.prototype, 'canShare', { value: share ? () => true : undefined }); Object.defineProperty(Navigator.prototype, 'share', { value: share ? async ({ files, ...more }) => { for (const f of files) await file(`shares ${f.name}, a File`, f); if (Object.keys(more).length) say('file', `shares more: ${Object.keys(more)}`); if (share === 'cancel') throw new DOMException('cancelled', 'AbortError'); if (share === 'late' && !late++) throw new DOMException('the tap is too long ago', 'NotAllowedError'); } : undefined });
  const digest = SubtleCrypto.prototype.digest, bytes = Blob.prototype.arrayBuffer, urls = new Map();
  async function file(what, blob) { work++; const at = log.push(['file', what]) - 1, line = log[at]; try { const b = await bytes.call(blob), h = new Uint8Array(await digest.call(crypto.subtle, 'SHA-256', b)); line[1] = `${what} ${blob.type} ${b.byteLength} bytes ${[...h.slice(0, 10)].map(x => x.toString(16).padStart(2, '0')).join('')}`; } finally { done(); } }
  const make = URL.createObjectURL, drop = URL.revokeObjectURL; URL.createObjectURL = b => { const u = make.call(URL, b); urls.set(u, b); return u; };
  URL.revokeObjectURL = u => { if (urls.delete(u)) say('freed', 'the address of a file'); return drop.call(URL, u); };
  const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (!this.download) return click.call(this); const b = urls.get(this.href); if (!b) return say('file', `a dead address for ${this.download}`); file(`saves ${this.download}`, b); };

  // ---- names: the id, the word that the app gives to its tools, or the place in the parent ----
  const over = window.__names ?? {}, by = new Map(), DATA = ['testid', 'row', 'tab', 'lock', 'format', 'mode', 'finish', 'marks', 'energy', 'mood', 'style', 'offer', 'chip', 'step', 'reroll', 'fmt', 'size', 'bleed', 'kind', 'kept', 'layer', 'field', 'more', 'ctlPrev', 'ctlNext', 'ctlAuto', 'colour', 'swatch', 'treat', 'slot', 'logoColour', 'logoTarget', 'logoPlace', 'logoSize', 'levelOf', 'addLevel', 'add', 'up', 'down', 'remove', 'done', 'layerOn'];
  function bind() { by.clear(); for (const [old, now] of Object.entries(over)) { const el = now && document.querySelector(now); if (el) by.set(el, old); } }
  function name(el) {
    if (by.has(el)) return by.get(el);
    if (el === document.documentElement || el === document.body) return el.localName;
    const d = el.dataset ?? {}; if (d.ctl) return `ctl=${d.ctl}${d.v === undefined ? '' : ` ${d.v}`}`;
    const k = DATA.find(x => d[x] !== undefined); if (k) return k === 'testid' ? d[k] : `${k}=${d[k]}`;
    if (el.id) return `#${el.id}`;
    return el.parentElement ? `${name(el.parentElement)}/${[...el.parentElement.children].indexOf(el)}` : el.localName;
  }

  // ---- motion: a transition stands at the time that run() gives it ----
  const seen = new Map();
  function adopt() { for (const a of document.getAnimations()) if (!seen.has(a)) { a.pause(); a.currentTime = 0; seen.set(a, 0); const e = a.effect, x = e.getTiming(); say('motion', `${name(e.target)}${e.pseudoElement ?? ''} ${a.transitionProperty ?? a.animationName ?? 'keyframes'} ${x.duration}ms${x.delay ? ` after ${x.delay}ms` : ''} ${x.easing}`); } }
  function move(ms) { for (const [a, at] of [...seen]) { const end = a.effect ? a.effect.getComputedTiming().endTime : 0;
    if (a.playState === 'idle' || a.playState === 'finished') seen.delete(a); else if (at + ms >= end) { seen.delete(a); a.finish(); } else { seen.set(a, at + ms); a.currentTime = at + ms; } } }
  // until the browser owes nothing: three turns of its own loop with no work
  async function quiet() { for (let still = 0, n = 0; still < 3; n++) { await new Promise(ok => soon(ok, still || n < 50 ? 0 : 4)); still = work > 0 ? 0 : still + 1; if (n > 80000) throw new Error(`${work} pieces of work do not end`); } }
  async function run(ms) {
    await quiet(); adopt();
    for (const end = t + ms; ;) { let id, next;
      for (const [k, v] of queue) if (v.at <= end && (!next || v.at < next.at)) { id = k; next = v; }
      const to = Math.min(end, next ? Math.max(t, next.at) : end); move(to - t); t = to;
      if (!next) break;
      if (next.every) next.at += next.every; else queue.delete(id);
      next.fn(...(next.args ?? [t])); await quiet(); adopt(); }
  }

  // ---- what a page looks like: every computed value of every element, its box, its words, its state for a screen reader, the pixels of a canvas ----
  const PSEUDO = ['::before', '::after', '::backdrop'], SKIP = /^(--.*|frame-sizing|margin-trim|position-visibility|text-decoration-inset|background-blend-mode)$/;
  let list; const hex = h => (h >>> 0).toString(16).padStart(8, '0');
  const pixels = c => { if (c.width < 2 || !c.height) return 'nothing drawn'; const g = c.getContext('2d'), d = new Uint32Array(g.getImageData(0, 0, c.width, c.height).data.buffer); let h = 0x811c9dc5; for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 0x01000193); return hex(h); };
  const words = el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.data.trim()).join('|') + (el.title ? ` (title: ${el.title})` : '') + (el.value === undefined || el.localName === 'button' ? '' : ` value ${el.value}`) + (el.placeholder ? ` (${el.placeholder})` : '');
  function look() {
    const values = new Map(), styles = new Map(), at = (map, v) => { if (!map.has(v)) map.set(v, map.size); return map.get(v); };
    const all = s => at(styles, list.map(p => at(values, s.getPropertyValue(p))).join());
    bind(); list ??= [...getComputedStyle(document.body)].filter(p => !SKIP.test(p)).sort();
    const out = {};
    for (const el of [document.documentElement, document.body, ...document.body.querySelectorAll('*:not(script)')]) {
      const s = getComputedStyle(el), r = el.getBoundingClientRect(); let key = name(el); for (let i = 2; key in out; i++) key = `${name(el)} (${i})`;
      const said = [...el.attributes].filter(a => /^(aria-|role$|tabindex$|disabled$|closedby$)/.test(a.name)).map(a => (a.value ? `${a.name}=${a.value}` : a.name)).sort().join(' ');
      out[key] = { tag: el.localName, style: all(s), box: [r.x, r.y, r.width, r.height, el.scrollTop, el.scrollHeight].map(v => +v.toFixed(3)).join(' '), text: words(el) };
      if (said) out[`${key} says`] = { tag: 'aria', style: all(s), box: '', text: said };
      for (const p of PSEUDO) { if (p === '::backdrop' && !el.matches(':modal, :popover-open')) continue; const q = getComputedStyle(el, p); if (p !== '::backdrop' && q.content === 'none') continue; out[key + p] = { tag: p, style: all(q), box: '', text: q.content }; }
      if (el.localName === 'canvas') out[`${key} drawing`] = { tag: 'drawing', style: all(s), box: `${el.width} ${el.height}`, text: pixels(el) };
    }
    const head = [`title ${document.title}`, `lang ${document.documentElement.lang}`, ...[...document.querySelectorAll('meta')].map(m => `${m.name || 'charset'} ${m.content}`)].join(' | ');
    return { list, values: [...values.keys()], styles: [...styles.keys()], out, head };
  }

  // ---- what the app is in, in the words of a person. Read from the look, from ARIA and from the app's own hook ----
  const on = el => ['aria-checked', 'aria-pressed', 'aria-selected'].some(a => el.getAttribute(a) === 'true'), few = l => l.join(' + ') || '-';
  const shown = el => !!el && el.checkVisibility({ visibilityProperty: true }), sum = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return hex(h); };
  const say2 = q => [...document.querySelectorAll(q)].filter(el => shown(el) && (el.dataset.fit !== undefined || el.matches('input:not([type=file]), textarea'))).map(el => el.value ?? el.textContent).join(' · ');
  function state() {
    bind(); const $ = s => document.querySelector(s), out = {}, a = document.activeElement, app = window.__rstr?.app, x = app?.state();
    if (x) { const s = x.spec, p = s.pick;
      out.design = `${s.style} ${s.format} ${s.mode} ${s.finish} marks ${s.marks}, ${p.mood ?? 'no mood'} ${p.energy ?? ''}, ${Object.values(s.seeds).map(v => v.toString(36)).join('.')}, ${sum(plain(JSON.stringify(s)))}`;
      out.stage = app.stage(); out['steps back'] = String(x.back.length); out['is kept'] = `${x.kept.length} ${sum(plain(JSON.stringify(x.kept)))}`; out.locked = few(Object.keys(x.locks).filter(k => x.locks[k]));
      const v = app.preview.open() && app.preview.state(); out.preview = v ? `${v.label} at ${v.tx.toFixed(1)} ${v.ty.toFixed(1)}, ${v.sharp ? `rows ${v.sharp.y0} to ${v.sharp.y1} of ${v.sharp.H}${v.sharp.shown ? '' : ', not shown'}` : 'not sharp'}` : 'closed'; }
    out.tab = few([...document.querySelectorAll('.tabs button')].filter(on).map(b => b.dataset.tab)); out.page = $('.page')?.dataset.page ?? '-'; out.sheet = few([...document.querySelectorAll('.sheet')].filter(shown).map(s => s.getAttribute('aria-label')));
    out.lit = few([...document.querySelectorAll('button')].filter(b => shown(b) && on(b)).map(name)); out.off = few([...document.querySelectorAll('button, input')].filter(b => shown(b) && (b.disabled || b.getAttribute('aria-disabled') === 'true')).map(name));
    for (const [k, q] of [['header', 'header *'], ['locks say', '.locks *'], ['panel says', '.panel *'], ['sheet says', '.sheet *'], ['a note', '.note *']]) out[k] = k === 'a note' ? [...document.querySelectorAll('.note span')].map(e => e.textContent).join(' · ') || '-' : say2(q) || '-';
    out.address = `${history.length} ${location.search}`; out.focus = a && a !== document.body ? name(a) : 'nothing';
    return out;
  }
  window.__still = { skip: SKIP.source, frames: () => new Promise(ok => frame(() => frame(ok))), run, look, state, name: el => (bind(), name(el)), log: () => log.splice(0) };
  addEventListener('error', e => say('error', e.message)); addEventListener('unhandledrejection', e => say('error', String(e.reason)));
})();
