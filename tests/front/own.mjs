// The proof of a person's own fonts (spec 6.1), in the browser: each case does what a person does and says what is wrong.
//   node tests/front/own.mjs          the cases
//   node tests/front/own.mjs plant    planted faults: each one must be found by the case it names
//   --only a,b   cases whose name begins with a or b      --shots <dir>  the pictures of the cases that take one
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { browser, frame, open, pool, ROOT, serve } from './app.mjs';
import { D, design, T } from './states.mjs';

const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const only = opt('--only')?.split(','), shots = opt('--shots'), planting = args[0] === 'plant';
const DIR = join(ROOT, 'tests/fixtures/own'), bytes = n => readFileSync(join(DIR, n)), file = (name, buffer) => ({ name, mimeType: '', buffer });
const P = Object.fromEntries(['proof-regular.ttf', 'proof-bold.otf', 'proof-italic.woff', 'proof-extrabold.woff2', 'proof-variable.ttf', 'proof-variable.woff2', 'proof-same-name.ttf', 'proof-no-kerning.ttf'].map(n => [n.replace(/^proof-|\.\w+$/g, '') + (n === 'proof-variable.woff2' ? '2' : ''), file(n, bytes(n))]));
const FOUR = [P.regular, P.bold, P.italic, P.extrabold], OWN = 'own:Proof Sans';
const words = (title, more = {}) => design(5, { text: [{ id: 'a', level: 'headline', v: title, on: true, pos: null }], ...more });
const adv = (spec = words('Slow water'), more = {}) => ({ saved: { spec, advanced: true }, ...more });

/** What a case can do and read. */
function hand(a) {
  const page = a.page, say = [];
  const h = { a, page, say,
    is: (what, now, want) => { const [x, y] = [now, want].map(v => JSON.stringify(v)); if (x !== y) say.push(`${what}: ${x}, not ${y}`); }, ok: (what, now) => { if (!now) say.push(what); },
    row: async () => { await a.tap(D('tab', 'type')); await a.run(300); for (let i = 0; i < 9; i++) { if (await h.has('[data-row=font-add]')) return; await a.tap('.chips .step, .chips [aria-pressed=false]'); await a.run(100); } throw new Error('no row to add a font'); },
    has: s => page.evaluate(q => !!document.querySelector(q), s), text: s => page.evaluate(q => [...document.querySelectorAll(q)].map(e => e.dataset.fit ?? [...e.querySelectorAll('[data-fit]')].map(x => x.dataset.fit).join(' ')), s),
    // a family can be on the next page of the panel
    find: async s => { await h.row(); for (let i = 0; i < 5; i++) { if (await h.has(s)) return true; await a.tap('.chips .step, .chips [aria-pressed=false]'); await a.run(100); } return false; },
    add: async (files, ms = 1500) => { await h.row(); await page.setInputFiles('[data-testid=font-input]', files); for (let i = 0; i < 20; i++) { await a.run(100); if (!(await h.said()).includes('Reading')) break; } await a.run(ms); },
    said: async () => (await h.text('[data-row=font-add] .hint'))[0] ?? '', note: () => page.evaluate(() => document.querySelector('.note')?.textContent ?? ''),
    scene: () => page.evaluate(() => { const s = window.__rstr.scene(window.__rstr.spec()), t = s.items.find(i => i.kind === 'text' && i.slot === 'title'); return { pairing: s.pairing, title: t.font, bad: window.__rstr.check(window.__rstr.spec()).length }; }),
    stage: () => page.evaluate(() => window.__rstr.app.stage()), pick: () => page.evaluate(() => window.__rstr.spec().pick.pairing), css: () => page.evaluate(() => [...document.fonts].filter(f => /^"?rstr-own/.test(f.family)).map(f => `${f.weight} ${f.style} ${f.status}`).sort()),
    kept: () => page.evaluate(() => new Promise((ok, no) => { const r = indexedDB.open('rstr-fonts'); r.onerror = () => no(r.error); r.onsuccess = () => { const t = r.result.transaction(['faces', 'bytes']), x = t.objectStore('faces').getAllKeys(), y = t.objectStore('bytes').getAllKeys(); t.oncomplete = () => { r.result.close(); ok([x.result, y.result]); }; }; })),
    export: async () => { await a.tap(T('export')); await a.run(500); await a.tap(D('kind', 'png')); await a.tap(T('save')); await a.run(1500); const f = (await a.log()).filter(l => l[0] === 'file').map(l => l[1]); await a.tap(T('close')); await a.run(500); return f; },
    picture: async name => { if (shots) { mkdirSync(shots, { recursive: true }); writeFileSync(join(shots, `${name}.png`), await a.picture()); } } };
  return h;
}

const KEPT = () => new Promise(ok => { const r = indexedDB.open('rstr-fonts'); r.onsuccess = () => { const t = r.result.transaction(['faces', 'bytes']), x = t.objectStore('faces').getAllKeys(), y = t.objectStore('bytes').getAllKeys(); t.oncomplete = () => { r.result.close(); ok([x.result, y.result]); }; }; }), FACES = () => [...document.fonts].filter(f => /^"?rstr-own/.test(f.family)).length;
/** The app on the browser's own clock, in a context of its own. */
async function live(h, query, spec, work, init) {
  const c = await h.page.context().browser().newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), url = h.page.url().split('?')[0];
  await c.addInitScript(x => { if (!localStorage.getItem('rstr.app.v1')) localStorage.setItem('rstr.app.v1', x); }, JSON.stringify({ v: 1, spec: spec ?? words('Slow water'), advanced: true }));
  if (init) await c.addInitScript(init);
  const tab = async () => { const p = await c.newPage(); await p.goto(url + query); await p.evaluate(() => window.__rstr.ready.then(() => 0)); return p; };
  try { await work(await tab(), tab); } finally { await c.close(); }
}
// the files that the page gives away, and their sums
const CATCH = () => { window.__files = []; const m = URL.createObjectURL; URL.createObjectURL = o => { if (o instanceof File) window.__files.push(o); return m.call(URL, o); }; };
const SUMS = async () => Promise.all(window.__files.splice(0).map(async f => [f.name, [...new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()))].slice(0, 6).join()].join(' ')));
const toRow = async (p, s) => { await p.click(D('tab', 'type')); for (let i = 0; i < 12; i++) { if (await p.$(s)) return; await p.click('.chips .step, .chips [aria-pressed=false]'); await frame(p); } throw new Error(`no row ${s}`); };
/** Add files and wait until the row of the family lists these weights and the poster draws it. */
const give = async (p, files, weights) => { await toRow(p, '[data-row=font-add]'); await p.setInputFiles('[data-testid=font-input]', files); await p.waitForFunction(() => (window.__rstr.drawn()?.pairing ?? '').startsWith('own:')); await toRow(p, '[data-own]'); await p.waitForFunction(w => document.querySelector('[data-own] .weights')?.dataset.fit === w, weights); };

// the next version of the drawing: each letter is wider
const next = Buffer.from(P.regular.buffer); for (let i = 0; i < next.readUInt16BE(4); i++) { const at = 12 + 16 * i; if (next.toString('latin1', at, at + 4) === 'hmtx') for (let k = next.readUInt32BE(at + 8), end = k + next.readUInt32BE(at + 12); k + 4 <= end; k += 4) next.writeUInt16BE(next.readUInt16BE(k) + 150, k); }
const WIDE = file('next.ttf', next);

const CASES = [
  { name: 'four files are one family with its weights', ...adv(), go: async h => {
    const before = await h.stage(); await h.picture('own-0-before'); await h.add(FOUR);
    h.is('the family and its weights', (await h.find('[data-own]'), await h.text('[data-own] .seg')), ['Proof Sans 400, 400 italic, 700, 800']);
    h.is('the design names it', await h.pick(), OWN); const s = await h.scene(); h.is('the poster', [s.pairing, s.title.weight, s.title.alt, s.bad], [OWN, 800, 'Inter Tight', 0]);
    h.ok('the poster did not change', before !== await h.stage()); h.is('the faces in the page', await h.css(), ['400 italic loaded', '400 normal loaded', '700 normal loaded', '800 normal loaded']); h.is('the note', await h.note(), ''); await h.picture('own-1-added');
    await h.a.tap('[data-own-use]'); await h.a.run(800); h.is('a second tap gives the choice back', await h.pick(), null); h.is('and the poster is as before', await h.stage(), before);
    await h.a.tap(D('tab', 'type')); await h.a.run(200); h.ok('the family is not in the row of pairings', await h.page.evaluate(() => { const p = window.__rstr.advanced(window.__rstr.spec()).tabs.type.find(c => c.id === 'pick.pairing'); return p.options.at(-1).label === 'Proof Sans' && p.options.length > 30; })); } },
  { name: 'each style draws it, and the weight of the title', ...adv(words('Slow water', { pick: { pairing: OWN } })), go: async h => {
    await h.add(FOUR); for (const style of ['swiss', 'brutal', 'pomo', 'vapor', 'tiles', 'bauhaus']) { await h.a.load(words('Slow water', { style, pick: { pairing: OWN } })); const s = await h.scene(); h.is(style, [s.pairing, s.bad, /^rstr-own Proof Sans /.test(s.title.family), (await h.note())], [OWN, 0, true, '']); }
    for (const w of [400, 700, 800]) { await h.a.load(words('Slow water', { pick: { pairing: OWN }, params: { 'type.weight': w } })); h.is('title weight', (await h.scene()).title.weight, w); } 
    await h.a.load(words('Slow water', { pick: { pairing: OWN } })); await h.a.tap(D('tab', 'style')); await h.a.run(500); await h.a.tap(D('style', 'pomo')); await h.a.run(800); h.is('a new style keeps the font', [await h.pick(), (await h.scene()).pairing], [OWN, OWN]); } },
  { name: 'a new start, with no network', ...adv(), go: async h => {
    await h.add(FOUR); const was = await h.stage(), f = await h.export(); await h.page.route('**/fonts/gf/**', r => r.abort()); await h.a.reload(); await h.a.run(1000);
    h.is('the poster', [await h.stage(), await h.note()], [was, '']); h.is('the exported file', await h.export(), f); await h.find('[data-own]'); h.is('the list', await h.text('[data-own] .seg'), ['Proof Sans 400, 400 italic, 700, 800']);
    await h.a.tap('[data-own-use]'); await h.a.run(800); const g = await h.export(); h.ok('the exported file does not use the font', f.length === 1 && g.length === 1 && f[0] !== g[0]); } },
  { name: 'taken away, and back again', ...adv(), go: async h => {
    await h.add(FOUR); const was = await h.stage(); await h.find('[data-own]'); await h.a.tap('[data-own-more]'); await h.a.run(200); h.is('it asks first', await h.text('[data-own-remove]'), ['Remove Proof Sans']); await h.picture('own-2-ask'); await h.a.tap('[data-own-done]'); await h.a.run(200); h.ok('Done took it away', await h.has('[data-own-use]'));
    await h.a.tap('[data-own-more]'); await h.a.run(100); await h.a.tap('[data-own-remove]'); await h.a.run(1500); await h.picture('own-3-gone');
    h.is('the note', await h.note(), 'Proof Sans is not on this phone: Hanken Grotesk in its place'); h.is('the list, the page and the storage', [await h.text('[data-own]'), await h.css(), await h.kept()], [[], [], [[], []]]); h.is('the design keeps the name', await h.pick(), OWN); h.ok('the poster is not another', was !== await h.stage());
    await h.a.reload(); await h.a.run(500); h.is('the note after a new start', await h.note(), 'Proof Sans is not on this phone: Hanken Grotesk in its place'); await h.add(FOUR); h.is('back: the poster and the note', [await h.stage(), await h.note()], [was, '']); } },
  { name: 'a file that is refused', ...adv(), go: async h => {
    const before = await h.stage(), says = async (what, files, want) => { await h.add(files, 100); h.is(what, await h.said(), want); };
    await says('a page', [file('letter.ttf', Buffer.from('<!doctype html><p>not a font, only its name says so</p>'))], 'Not a font rstr can read'); await says('an empty file', [file('empty.otf', Buffer.alloc(0))], 'Not a font rstr can read');
    for (const n of ['regular', 'bold', 'italic', 'extrabold']) for (const part of [0.3, 0.9]) await says(`${n}, ${part} of it`, [file(P[n].name, P[n].buffer.subarray(0, Math.floor(P[n].buffer.length * part)))], 'Damaged font file');
    const holes = Buffer.from(P.regular.buffer); for (let i = 300; i < holes.length; i += 3) holes[i] ^= 0x5a; await says('holes', [file('holes.ttf', holes)], 'Damaged font file');
    await says('a very large file', [file('large.ttf', Buffer.concat([P.regular.buffer, Buffer.alloc(25e6)]))], 'Too large for a font');
    h.is('nothing is kept, nothing changed', [await h.text('[data-own]'), await h.pick(), await h.stage()], [[], null, before]);
    await says('one good, one bad', [file('letter.ttf', Buffer.from('not a font at all, really')), P.regular], 'Not a font rstr can read: letter.ttf'); h.is('the good one is in', await h.pick(), OWN); } },
  { name: 'the name of a built-in family', ...adv(words('Slow water', { pick: { pairing: 'sw-inter-tight' }, params: { 'type.weight': 700 } })), go: async h => {
    const was = await h.stage(); await h.add([P['same-name']]); h.is('the design', [await h.pick(), (await h.scene()).title.weight], ['own:Inter Tight', 700]); h.ok('it draws the built-in one', was !== await h.stage());
    h.is('the choice says whose it is', await h.page.evaluate(() => window.__rstr.advanced(window.__rstr.spec()).tabs.type.find(c => c.id === 'pick.pairing').options.filter(o => /^Inter Tight/.test(o.label)).map(o => o.label)), ['Inter Tight', 'Inter Tight (yours) / Inter Tight']);
    await h.a.load(words('Slow water', { pick: { pairing: 'sw-inter-tight' }, params: { 'type.weight': 700 } })); h.is('the built-in one is as it was', await h.stage(), was); } },
  { name: 'letters that the font does not have', ...adv(words('Canção 25')), go: async h => {
    await h.add([P.regular]); h.is('the note', await h.note(), 'No ç ã 2 5 in Proof Sans: another font draws them'); h.is('legal', (await h.scene()).bad, 0); await h.picture('own-4-missing');
    const asked = await h.page.evaluate(() => { const p = OffscreenCanvasRenderingContext2D.prototype, d = Object.getOwnPropertyDescriptor(p, 'font'), out = new Set(); Object.defineProperty(p, 'font', { ...d, set(v) { out.add(v); d.set.call(this, v); } }); window.__rstr.render(document.createElement('canvas'), window.__rstr.spec()); Object.defineProperty(p, 'font', d); return [...out].filter(v => v.includes('rstr-own')); });
    h.is('the bundled family draws them', [asked.length > 0, asked.filter(v => !/^\d+ [\d.]+px "rstr-own Proof Sans \d+", "Inter Tight"$/.test(v))], [true, []]);
    await h.a.load(words('One é', { pick: { pairing: OWN } })); h.is('one letter', await h.note(), 'No é in Proof Sans: another font draws it'); await h.a.load(words('Zero 1234567890', { pick: { pairing: OWN } })); h.is('many letters', await h.note(), 'No 1 2 3 4 5 6 7 8 and 2 more in Proof Sans: another font draws them');
    await h.a.load(words('Canção 25')); await h.add([P['no-kerning']]); h.is('a font with these letters and no kerning', [await h.pick(), await h.note(), (await h.scene()).bad], ['own:Proof Plain', '', 0]); } },
  { name: 'a storage that never answers', ...adv(), go: async h => {
    await h.page.evaluate(() => { const t = IDBDatabase.prototype.transaction, o = IDBFactory.prototype.open; IDBDatabase.prototype.transaction = function (...a) { const x = t.apply(this, a); setTimeout(() => 0); Object.defineProperty(x, 'oncomplete', { set() {} }); return x; }; void o; });
    await h.row(); await h.page.setInputFiles('[data-testid=font-input]', [P.regular, P.bold]); await h.a.run(6000); h.is('it says so', [await h.said(), (await h.css()).length], ['No room: gone when you close rstr', 2]); } },
  { name: 'the phone does not let go of the files', ...adv(), go: async h => {
    await h.add([P.regular]); await h.page.evaluate(() => { const o = IDBDatabase.prototype.transaction; IDBDatabase.prototype.transaction = function (n, m) { if (m === 'readwrite') throw new DOMException('no', 'UnknownError'); return o.call(this, n, m); }; });
    await h.find('[data-own-more]'); await h.a.tap('[data-own-more]'); await h.a.run(100); await h.a.tap('[data-own-remove]'); await h.a.run(800); h.is('it says so', await h.said(), 'The phone did not remove Proof Sans'); h.ok('the row is gone', await h.find('[data-own]')); h.is('the poster', (await h.scene()).pairing, OWN); } },
  { name: 'the row that speaks is in sight', screen: 'low', ...adv(undefined, { broken: 'no database' }), go: async h => {
    const seen = async (files, want) => { await h.a.tap(D('tab', 'type')); await h.row(); await h.page.setInputFiles('[data-testid=font-input]', files); await h.a.run(2500); h.is('on the page shown', await h.text('[data-row=font-add] [role=status] .hint'), [want]); };
    await seen(FOUR, 'No room: gone when you close rstr'); await seen([file('one.ttf', Buffer.from('no font at all, no')), file('two\u202e.ttf', Buffer.from('no font at all, no')), P['no-kerning']], 'Not added: one.ttf, two.ttf');
    await h.find('[data-own="Proof Plain"]'); h.is('the row of the family says it too', await h.text('[data-own="Proof Plain"] .weights'), ['600, until you close rstr']); } },
  { name: 'the keys: the focus after the bin', screen: 'desk', ...adv(), go: async h => {
    const at = () => h.page.evaluate(() => Object.keys(document.activeElement.dataset).join() || document.activeElement.tagName); await h.add([P.regular]); await h.find('[data-own]'); await h.page.focus('[data-own-more]'); await h.a.key('Enter'); await h.a.run(200); h.is('after the bin', await at(), 'ownDone');
    await h.a.key('Enter'); await h.a.run(200); h.is('Enter two times takes nothing away', [await at(), await h.has('[data-own-use]')], ['ownMore', true]); await h.a.key('Enter'); await h.a.run(200); await h.a.key('Shift+Tab'); h.is('before Done', await at(), 'ownRemove'); await h.a.key('Enter'); await h.a.run(800); h.is('after Remove', await at(), 'testid'); } },
  // the two cases below run on the browser's own clock: a second tab, and an export in strips, are work that the held clock cannot step through
  { name: 'two tabs', ...adv(), go: h => live(h, '', undefined, async (one, open2) => {
    const two = await open2(), listed = () => two.evaluate(() => window.__rstr.advanced(window.__rstr.spec()).tabs.type.find(c => c.id === 'pick.pairing').options.filter(o => /^own:/.test(o.v ?? '')).length);
    await give(one, [P.regular], '400'); h.is('the second tab was open before', await listed(), 0); await two.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await two.waitForFunction(() => window.__rstr.advanced(window.__rstr.spec()).tabs.type.find(c => c.id === 'pick.pairing').options.some(o => /^own:/.test(o.v ?? '')));
    // the second tab does not know of the bold weight, and takes the family away
    await give(one, [P.bold], '400, 700'); await toRow(two, '[data-own-more]'); await two.click('[data-own-more]'); await two.click('[data-own-remove]'); await two.waitForSelector('[data-own]', { state: 'detached' }); h.is('the store', await two.evaluate(KEPT), [[], []]); }) },
  { name: 'taken away while a print file is made', ...adv(), go: h => live(h, '?maxpx=16777216', words('Slow water', { format: 'A' }), async one => {
    await give(one, FOUR, '400, 400 italic, 700, 800'); const make = async gone => { if (gone) { await toRow(one, '[data-own-more]'); await one.click('[data-own-more]'); } await one.click(T('export')); await one.click(D('kind', 'png')); await one.click(D('size', 'print')); const asked = one.waitForEvent('download'); // in the page itself: a click from here comes after the drawing
      const during = one.evaluate(async gone => { const q = s => document.querySelector(s), turn = () => new Promise(ok => setTimeout(ok, 1)), at = () => /([1-9]\d*) of (\d+)/.exec(q('[data-testid=save]')?.textContent);
        window.__strips.held = []; while (!at()) { window.__strips.go(); await turn(); } const [, k, n] = at(); q('[data-testid=close]').click(); let left = -1;
        // the drawing stands still between two strips until a removal that does not wait has ended: what is asked of the store after it comes after it
        if (gone) { while (!q('[data-own-remove]')) await turn(); q('[data-own-remove]').click(); while (q('[data-own]')) await turn();
          await new Promise((ok, no) => { const r = indexedDB.open('rstr-fonts'); r.onerror = no; r.onsuccess = () => { const t = r.result.transaction(['faces', 'bytes'], 'readwrite'); t.objectStore('faces').count(); t.oncomplete = () => { r.result.close(); ok(); }; t.onabort = no; }; });
          await turn(); left = [...document.fonts].filter(f => /^"?rstr-own/.test(f.family)).length; }
        const stood = window.__strips.held.length === 1 && +k < +n; window.__strips.go(); window.__strips.held = null; return [left, stood]; }, gone);
      await one.click(T('save')); const [left, stood] = await during, f = readFileSync(await (await asked).path()); h.is('strips were left to draw', stood, true); return [f.length, createHash('sha256').update(f).digest('hex').slice(0, 12), left]; };
    const was = await make(false), now = await make(true); h.is('the same file', now.slice(0, 2), was.slice(0, 2)); h.is('the faces while it is made', now[2], 4); await one.waitForFunction(() => ![...document.fonts].some(f => /^"?rstr-own/.test(f.family))); h.is('and after it', await one.evaluate(FACES), 0); }, () => { delete window.Worker; // the page makes the file, as on a phone with no such worker
    // between two strips the drawing gives the page a turn: setTimeout(<the end of a promise>, 0). While `held` is a list, those turns wait in it
    const s = window.__strips = { held: null, go: () => { for (const f of s.held.splice(0)) f(); } }, st = window.setTimeout; window.setTimeout = (f, ms, ...a) => (s.held && ms === 0 && /\[native code\]/.test(f) ? s.held.push(f) : st.call(window, f, ms, ...a)); }) },
  { name: 'taken away while a worker makes the file', ...adv(), go: h => live(h, '?maxpx=16777216', words('Slow water', { format: 'A' }), async one => {
    await give(one, FOUR, '400, 400 italic, 700, 800'); const make = async gone => { await one.reload(); await one.evaluate(() => window.__rstr.ready.then(() => 0)); await one.evaluate(() => window.__rstr.idle(300000)); if (gone) { await toRow(one, '[data-own-more]'); await one.click('[data-own-more]'); }
      await one.click(T('export')); await one.click(D('kind', 'png')); await one.click(D('size', 'print')); const asked = one.waitForEvent('download'); await one.click(T('save'));
      // at the first strip of the worker; right after the tap: the case below
      await one.waitForFunction(() => window.__strips > 0, null, { polling: 5 }); await one.evaluate(gone => { document.querySelector('[data-testid=close]').click(); if (gone) document.querySelector('[data-own-remove]').click(); }, gone); const f = readFileSync(await (await asked).path()); return [f.length, createHash('sha256').update(f).digest('hex').slice(0, 12)]; };
    const was = await make(false), now = await make(true); h.is('the same file', now, was); await one.waitForSelector('[data-own]', { state: 'detached' }); h.is('and the font is gone', await one.evaluate(() => !document.querySelector('[data-own]')), true); }, () => { window.__strips = 0; const W = Worker; window.Worker = class extends W { constructor(...a) { super(...a); this.addEventListener('message', e => { if (e.data.at) window.__strips++; }); } }; }) },
  { name: 'taken away right after Save, four files with an effect', ...adv(), go: h => live(h, '', words('Slow water', { finish: 'grain' }), async one => {
    await give(one, FOUR, '400, 400 italic, 700, 800'); await one.evaluate(() => { window.__files = []; const m = URL.createObjectURL; URL.createObjectURL = o => { if (o instanceof File) window.__files.push(o); return m.call(URL, o); }; });
    const make = async gone => { if (gone) { await toRow(one, '[data-own-more]'); await one.click('[data-own-more]'); } await one.click(T('export')); for (const f of ['1:1', '3:4', '9:16', 'A']) if (await one.getAttribute(D('fmt', f), 'aria-pressed') !== 'true' && await one.getAttribute(D('fmt', f), 'aria-checked') !== 'true') await one.click(D('fmt', f));
      if (gone) await one.click(D('kind', 'webp')); else await one.click(D('kind', 'png')); await one.click(D('kind', 'jpeg')); await one.click(T('save'));
      const rows = gone ? await one.evaluate(() => new Promise(ok => { document.querySelector('[data-testid=close]').click(); document.querySelector('[data-own-remove]').click(); setTimeout(() => ok([document.querySelectorAll('[data-own]').length, window.__files.length]), 60); })) : null;
      await one.waitForFunction(() => window.__files.length >= 4); const sums = await one.evaluate(async () => Promise.all(window.__files.splice(0).map(async f => [f.name, [...new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()))].slice(0, 6).join()].join(' ')))); if (!gone) await one.click(T('close')); return [sums, rows]; };
    const [was] = await make(false), [now, rows] = await make(true); h.is('the same four files', now, was); h.is('its row is gone at once, before the first file is there', rows, [0, 0]); await one.waitForFunction(() => !document.querySelector('[data-own]') && ![...document.fonts].some(f => /^"?rstr-own/.test(f.family))); h.is('and after them the font too', [await one.evaluate(FACES), await one.evaluate(KEPT)], [0, [[], []]]); }, () => { delete window.Worker; }) },
  { name: 'two families removed during one Save', ...adv(), go: h => live(h, '', words('Slow water', { finish: 'grain' }), async one => {
    await give(one, [P.regular, P['no-kerning']], '400'); await one.evaluate(CATCH); const rows = () => one.evaluate(() => [...document.querySelectorAll('[data-own]')].map(e => e.dataset.own)); const all = await rows(); h.is('two families', all.length, 2);
    await toRow(one, '[data-own-more]'); await one.click(T('export')); await one.click(D('size', '3x')); for (const f of ['1:1', '9:16', 'A']) await one.click(D('fmt', f)); await one.click(T('save')); await one.click(T('close')); const seen = [];
    for (let i = 0; i < 2; i++) { await one.click('[data-own-more]'); await one.click('[data-own-remove]'); await frame(one); seen.push((await rows()).length); }
    h.is('the rows after each, while files are still made', [seen, await one.evaluate(() => window.__files.length < 4)], [[1, 0], true]); await one.waitForFunction(() => window.__files.length === 4); await one.waitForFunction(() => ![...document.fonts].some(f => /^"?rstr-own/.test(f.family))); h.is('both are gone', [await rows(), await one.evaluate(KEPT)], [[], [[], []]]); }, () => { delete window.Worker; }) },
  { name: 'a file that is still read when Save is tapped', ...adv(), go: h => live(h, '', words('Slow water', { finish: 'grain' }), async one => {
    await one.route('**/brotli-words.bin', async r => { await new Promise(ok => setTimeout(ok, 1500)); await r.continue(); }); await give(one, [P.regular], '400'); await one.evaluate(CATCH);
    const save = async before => { await one.click(T('export')); await one.click(D('size', '3x')); for (const f of ['1:1', '9:16', 'A']) if (await one.getAttribute(D('fmt', f), 'aria-pressed') !== 'true') await one.click(D('fmt', f)); await before?.(); await one.click(T('save')); await one.waitForFunction(() => window.__files.length >= 4); const l = await one.evaluate(SUMS); await one.click(T('close')); return l; };
    const was = await save(), now = await save(() => one.setInputFiles('[data-testid=font-input]', [P.extrabold])); h.is('one Save, one set of fonts', now, was); await one.waitForFunction(() => document.querySelector('[data-own] .weights')?.dataset.fit === '400, 800'); }, () => { delete window.Worker; }) },
  { name: 'a font too wide for the words', ...adv(), go: async h => {
    const wide = Buffer.from(P.regular.buffer); for (let i = 0; i < wide.readUInt16BE(4); i++) { const at = 12 + 16 * i; if (wide.toString('latin1', at, at + 4) === 'hmtx') for (let k = wide.readUInt32BE(at + 8), end = k + wide.readUInt32BE(at + 12); k + 4 <= end; k += 4) wide.writeUInt16BE(wide.readUInt16BE(k) + 1300, k); }
    await h.add([file('wide.ttf', wide)]); const long = 'Architecture and other extraordinary misunderstandings', r = await h.page.evaluate(([one, id]) => { const out = { bad: 0, other: null }; for (const style of ['swiss', 'brutal', 'pomo', 'vapor', 'tiles', 'bauhaus']) for (let i = 0; i < 4; i++) { const s = { ...one, style, format: ['1:1', '3:4', '9:16', 'A'][i], seeds: { layout: i + 5, colour: i, graphic: i * 9, type: i } }; if (window.__rstr.check(s).length) out.bad++; if (window.__rstr.scene(s).pairing !== id) out.other ??= s; } return out; }, [words(long, { pick: { pairing: OWN } }), OWN]);
    h.is('posters that break a rule', r.bad, 0); h.ok('no poster took the other font', r.other); if (r.other) { await h.a.load(r.other); h.ok(`the note: ${await h.note()}`, /^Proof Sans does not fit here: .+ in its place$/.test(await h.note())); } } },
  { name: 'a phone that refuses the storage', ...adv(undefined, { broken: 'no database' }), go: async h => {
    await h.add(FOUR); h.is('it says so', await h.said(), 'No room: gone when you close rstr'); h.is('it draws for this visit', [(await h.scene()).pairing, (await h.css()).length], [OWN, 4]); await h.a.reload(); await h.a.run(500); h.is('after a new start', await h.note(), 'Proof Sans is not on this phone: Hanken Grotesk in its place'); } },
  { name: 'a link that names a font that is not here', query: `?s=${encodeURIComponent(JSON.stringify(words('Slow water', { pick: { pairing: 'own:Far <b>Away</b>' } })))}`, go: async h => {
    h.is('the note', await h.note(), 'Far <b>Away<-b> is not on this phone: Hanken Grotesk in its place'); h.is('the poster', [(await h.scene()).pairing, (await h.scene()).bad], ['sw-hanken', 0]); await h.a.tap(T('advanced')); await h.row(); h.ok('the page of the row', await h.has('[data-row=font-add]')); } },
  { name: 'shuffle and New type', ...adv(), go: async h => {
    const run = async n => { let k = 0; for (let i = 0; i < n; i++) { await h.a.tap(T('shuffle')); await h.a.run(20); if (await h.pick()) k++; } return k; }; h.is('with no font of theirs', await run(12), 0); await h.add([P.regular]); const k = await run(30); h.ok(`${k} of 30 shuffles took it`, k >= 3 && k <= 20);
    await h.a.load(words('Slow water', { pick: { pairing: OWN } })); await h.a.tap(D('lock', 'type')); h.is('Type locked', await run(6), 6); } },
  { name: 'a new version of a file', ...adv(), go: async h => {
    await h.add([P.regular]); const was = await h.stage(); await h.add([P.regular], 500); h.is('the same file again', [await h.stage(), await h.said()], [was, 'Yours, kept on this phone only']);
    await h.add([WIDE]); h.is('it says so', await h.said(), 'Proof Sans 400 replaced'); h.ok('the poster is as before', was !== await h.stage()); h.is('one file in the page', (await h.css()).length, 1); } },
  { name: 'a variable font has the weights of its axis', ...adv(), go: async h => {
    await h.add([P.variable]); await h.find('[data-own="Proof Flex"]'); h.is('its row', await h.text('[data-own="Proof Flex"] .seg'), ['Proof Flex 200 to 800 of a variable font']);
    h.is('one font in the page, for each weight', await h.css(), ['200 800 normal loaded']); const FLEX = 'own:Proof Flex';
    for (const style of ['swiss', 'brutal', 'pomo', 'vapor', 'tiles', 'bauhaus']) {
      const seen = new Set();
      for (const w of [200, 300, 400, 500, 600, 700, 800]) { await h.a.load(words('Slow water', { style, pick: { pairing: FLEX }, params: { 'type.weight': w, 'own.axes': true } })); const s = await h.scene(); h.is(`${style} ${w}`, [s.pairing, s.title.weight, s.bad, await h.note()], [FLEX, w, 0, '']); seen.add(await h.stage()); }
      h.is(`${style}: posters that differ`, seen.size, 7);
      // the control, as a hand uses it
      await h.a.load(words('Slow water', { style, pick: { pairing: FLEX }, params: { 'type.weight': 400, 'own.axes': true } })); await h.a.tap(D('tab', 'type')); await h.a.run(300);
      for (let i = 0; i < 5 && !(await h.has('[data-ctl-next="type.weight"]')); i++) { await h.a.tap('.chips .step, .chips [aria-pressed=false]'); await h.a.run(100); }
      await h.a.tap('[data-ctl-next="type.weight"]'); await h.a.run(800); h.is(`${style}: one step heavier`, [await h.page.evaluate(() => window.__rstr.spec().params['type.weight']), (await h.scene()).title.weight], [500, 500]); await h.picture(`own-weight-${style}`);
    }
    // the letters are as wide as the axis makes them, and no weight is faked
    h.is('the width of a word grows with each weight', await h.page.evaluate(() => { const f = [...document.fonts].find(x => /rstr-own/.test(x.family)).family, c = document.createElement('canvas').getContext('2d'), at = w => { c.font = `${w} 200px ${JSON.stringify(f.replace(/"/g, ''))}`; return c.measureText('Slow water').width; }, l = [200, 300, 400, 500, 600, 700, 800].map(at); return l.every((x, i) => !i || x > l[i - 1]) || l; }), true);
    const f = await h.export(), was = await h.stage(); await h.a.reload(); await h.a.run(1000); h.is('after a new start: the poster and the file', [await h.stage(), await h.export()], [was, f]); } },
  { name: 'a design from before the axes keeps its look', ...adv(), go: async h => {
    // the font with its default at 400, and the same design as a link or Kept has it from before, and as a new one
    const mid = Buffer.from(P.variable.buffer); for (let i = 0; i < mid.readUInt16BE(4); i++) { const at = 12 + 16 * i; if (mid.toString('latin1', at, at + 4) === 'fvar') { const f = mid.readUInt32BE(at + 8); mid.writeInt32BE(400 * 65536, f + mid.readUInt16BE(f + 4) + mid.readUInt16BE(f + 10) + 8); } }
    const FLEX = 'own:Proof Flex', faces = () => h.page.evaluate(() => [...new Set(window.__rstr.scene(window.__rstr.spec()).faces.filter(x => x.startsWith('rstr-own')).map(x => +x.split('|')[1]))].sort());
    const text = [{ id: 'a', level: 'headline', v: 'Slow water', on: true, pos: null }, { id: 'b', level: 'subhead', v: 'and the stones under it', on: true, pos: null }];
    await h.add([P.variable]); h.is('added now: the mark is in the design', await h.page.evaluate(() => window.__rstr.spec().params), { 'own.axes': true });
    await h.a.load(words('Slow water', { text, pick: { pairing: FLEX } })); await h.a.run(500); h.is('before: its default alone, not in the small text', await faces(), [800]); const was = await h.stage();
    await h.a.load(words('Slow water', { text, pick: { pairing: FLEX }, params: { 'own.axes': true } })); await h.a.run(500); h.is('new: the small text too', await faces(), [400, 800]); h.ok('the two do not differ', was !== await h.stage());
    await h.add([file('mid.ttf', mid)]); await h.find('[data-own]'); await h.a.tap('[data-own-more]'); await h.a.run(100); await h.a.tap('[data-own-remove]'); await h.a.run(1500); await h.add([file('mid.ttf', mid)]);
    for (const style of ['swiss', 'brutal', 'pomo', 'vapor', 'tiles', 'bauhaus']) { await h.a.load(words('Slow water', { style, pick: { pairing: FLEX } })); await h.a.run(300); h.is(`${style}, from before`, [(await h.scene()).title.weight, await h.note()], [400, '']); await h.a.load(words('Slow water', { style, pick: { pairing: FLEX }, params: { 'own.axes': true } })); await h.a.run(300); h.is(`${style}, new`, (await h.scene()).title.weight, 800); } } },
  { name: 'a variable font beside files of its family', ...adv(), go: async h => {
    // the same font under the name of the other files, and a 400 that is drawn wider than its own
    const flex = Buffer.from(P.variable.buffer), from = Buffer.from('Proof Flex', 'utf16le').swap16(), to = Buffer.from('Proof Sans', 'utf16le').swap16(); for (let i = flex.indexOf(from); i >= 0; i = flex.indexOf(from, i)) to.copy(flex, i);
    const at = async w => { await h.a.load(words('Slow water', { pick: { pairing: OWN }, params: { 'type.weight': w, 'own.axes': true } })); await h.a.run(500); return [(await h.scene()).title.weight, await h.stage()]; };
    await h.add([WIDE, P.bold, P.extrabold]); const alone = [await at(400), await at(700), await at(800)]; await h.add([file('flex.ttf', flex)]);
    await h.find('[data-own]'); h.is('its row', await h.text('[data-own] .seg'), ['Proof Sans 400, 700, 800, 200 to 800 of a variable font']); h.is('no weight is in two fonts', await h.css(), ['200 300 normal loaded', '400 normal loaded', '500 600 normal loaded', '700 normal loaded', '800 normal loaded']);
    h.is('a file of its own is still what draws its weight', [await at(400), await at(700), await at(800)], alone); h.is('the others are of the axis', [(await at(300))[0], (await at(600))[0]], [300, 600]); } },
  { name: 'a variable font that a version before kept', ...adv(), go: async h => {
    // that version wrote no axis
    const forget = () => h.page.evaluate(() => new Promise(ok => { const r = indexedDB.open('rstr-fonts'); r.onsuccess = () => { const t = r.result.transaction('faces', 'readwrite'), s = t.objectStore('faces'), q = s.getAll(); q.onsuccess = () => { for (const { axis, ...x } of q.result) s.put(x); }; t.oncomplete = () => { r.result.close(); ok(); }; }; }));
    const kept = () => h.page.evaluate(() => new Promise(ok => { const r = indexedDB.open('rstr-fonts'); r.onsuccess = () => { const q = r.result.transaction('faces').objectStore('faces').getAll(); q.onsuccess = () => { r.result.close(); ok(q.result.map(x => x.axis ?? null)); }; }; }));
    for (const f of [P.variable, P.variable2]) { await h.add([f]); await forget(); h.is('forgotten', await kept(), [null]); await h.a.reload(); await h.a.run(1500); h.is(`${f.name}: the axis is read again`, await kept(), [[200, 800]]); await h.find('[data-own]'); h.is('its row', await h.text('[data-own] .seg'), ['Proof Flex 200 to 800 of a variable font']); h.is('the poster', [(await h.scene()).title.weight, await h.css(), await h.note()], [800, ['200 800 normal loaded'], '']); } } },
  { name: 'Kept draws it after a new start', ...adv(), go: async h => {
    const read = async () => { await h.a.tap(T('kept')); await h.a.run(1500); const x = await h.page.evaluate(() => { const c = document.querySelector('[data-kept] canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let x = 0; for (const v of d) x = (x * 31 + v) >>> 0; return x; }); await h.a.tap(T('close')); await h.a.run(500); return x; };
    await h.add(FOUR); await h.a.tap(T('keep')); await h.a.run(1300); const own = await read(); await h.a.load(words('Other')); await h.a.reload(); h.is('the small picture', await read(), own);
    await h.find('[data-own]'); await h.a.tap('[data-own-more]'); await h.a.run(100); await h.a.tap('[data-own-remove]'); await h.a.run(800); h.ok('it is the same with no font', own !== await read()); } },
  { name: 'nothing leaves the phone', ...adv(), go: async h => {
    const asked = []; h.page.on('request', r => asked.push([r.method(), new URL(r.url()).hostname, new URL(r.url()).pathname.split('/').slice(2).join('/'), r.postDataBuffer()?.length ?? 0])); await h.page.evaluate(() => { window.__sent = []; for (const [o, k] of [[navigator, 'sendBeacon'], [WebSocket.prototype, 'send'], [XMLHttpRequest.prototype, 'send']]) o[k] = () => { window.__sent.push(k); }; });
    await h.add(FOUR); await h.export(); await h.a.tap(T('shuffle')); await h.a.run(500); h.is('what is asked', asked.filter(([m, host, path, n]) => m !== 'GET' || host !== '127.0.0.1' || n || !/^(fonts\/|assets\/index-[\w-]+\.js$)/.test(path)), []); h.ok('the word list was not asked for', asked.some(x => /brotli-words/.test(x[2]))); h.is('what is sent', await h.page.evaluate(() => window.__sent), []); } },
  ...['low', 'p390', 'desk'].map(screen => ({ name: `the controls on ${screen}`, screen, ...adv(), go: async h => {
    const named = (n, i) => { const b = Buffer.from(P.regular.buffer), from = Buffer.from('Proof Sans', 'utf16le').swap16(), to = Buffer.from(n, 'utf16le').swap16(); for (let k = b.indexOf(from); k >= 0; k = b.indexOf(from, k + 1)) to.copy(b, k); return file(`${i}.ttf`, b); };
    await h.add([...FOUR, named('Wwwwww Mmm', 1), named('Third Font', 2)]); await h.row(); const seen = new Set();
    for (let i = 0; i < 9; i++) { for (const l of await h.page.evaluate(() => { const p = document.querySelector('.panel').getBoundingClientRect(), out = []; for (const e of document.querySelectorAll('.panel button')) { const r = e.getBoundingClientRect(); if (r.width < 47.9 || r.height < 47.9) out.push(`${e.textContent} is ${r.width} x ${r.height}`); if (r.right > p.right + 0.5 || r.bottom > p.bottom + 0.5) out.push(`${e.textContent} is outside`); }
      for (const e of document.querySelectorAll('.panel .fit')) if (e.scrollWidth > e.clientWidth + 1) out.push(`${e.dataset.fit} is cut`); if (document.documentElement.scrollHeight > innerHeight) out.push('the page scrolls'); return out; })) h.say.push(l); for (const n of await h.page.evaluate(() => [...document.querySelectorAll('[data-own]')].map(e => e.dataset.own))) seen.add(n); await h.a.tap('.chips .step, .chips [aria-pressed=false]'); await h.a.run(100); }
    h.is('every family has a row', [...seen].sort(), ['Proof Sans', 'Third Font', 'Wwwwww Mmm']); } })),
];

/** A fault, where it is planted, and the case that must find it. */
const swap = (a, b) => t => t.replace(a, b);
const PLANTS = [
  ['the note of missing letters is lost', { 'src/own/missing.ts': swap('return [...out.values()]', 'return [...out.values()].slice(9)') }, 'letters'],
  ['missing letters go to a font of the phone', { 'src/engine/scene.ts': swap('f.alt ? ', 'false ? ') }, 'letters'],
  ['the browser knows it by the plain name', { 'src/data/own.ts': t => t.replace("CSS = 'rstr-own '", "CSS = ''").replace(/css: `\$\{CSS\}\$\{name\} .*?` \};/, 'css: name };').replace('css.startsWith(CSS)', 'list.some((f) => f.css === css)') }, 'the name of a built-in'],
  ['the file is not kept', { 'src/ownfonts.ts': swap('f.put(face); return y.put(buf, face.id);', 'return y.count();') }, 'a new start'],
  ['the bytes stay after Remove', { 'src/ownfonts.ts': swap('b.delete(x.id);', '') }, 'taken away'],
  ['the poster does not say what is gone', { 'src/app/App.tsx': swap('if (gone) notes.push(', 'if (false) notes.push(') }, 'a link'],
  ['a damaged file is taken', { 'src/own/fontfile.ts': swap("at + len > b.length ? damaged() : b.subarray", 'b.subarray'), 'src/ownfonts.ts': swap(".load().catch(() => { throw new FontRefused('damaged'); })", '') }, 'a file that is refused'],
  ['no limit of size', { 'src/own/fontfile.ts': swap('MAX_BYTES = 25e6', 'MAX_BYTES = 25e9') }, 'a file that is refused'],
  ['a phone that refuses the storage is not told', { 'src/app/App.tsx': swap(': !r.kept ?', ': false ?') }, 'a phone that'],
  ['shuffle never takes it', { 'src/app/state.ts': swap('OWN_SHARE = 1 / 3', 'OWN_SHARE = 0') }, 'shuffle'],
  ['the file is sent away', { 'src/ownfonts.ts': swap('put([...faces.filter((f) => f.id !== face.id), face]);', "put([...faces.filter((f) => f.id !== face.id), face]); void fetch('fonts/', { method: 'POST', body: buf }).catch(() => 0);") }, 'nothing leaves'],
  ['a new version is not another font', { 'src/ownfonts.ts': swap('return (h >>> 0).toString(36) + b.length.toString(36);', "return 'x';") }, 'a new version'],
  ['the italic mark is not read', { 'src/own/fontfile.ts': swap('italic: !!(select & 1 ||', 'italic: false && !!(select & 1 ||') }, 'four files'],
  ['names 16 and 17 are not read', { 'src/own/fontfile.ts': swap('id(16) || id(1)', 'id(1)') }, 'four files'],
  ['Kept draws before the font is there', { 'src/app/App.tsx': swap('...(own ? [ensure(choosePairing(s))] : [])', '') }, 'Kept'],
  ['a font that does not fit breaks the poster', { 'src/engine/layout.ts': swap('if (!ownName(r.scene.pairing)) return r;', 'if (r) return r;') }, 'a font too wide'],
  ['a font goes while a print file is made', { 'src/ownfonts.ts': swap('(making ?', '(false ?') }, 'taken away while a print'],
  ['a font comes into a Save that began while it was read', { 'src/ownfonts.ts': swap('await quiet(); // a Save can', '// a Save can') }, 'a file that is still read'],
  ['a font goes right after Save', { 'src/ownfonts.ts': swap('(making ?', '(false ?') }, 'taken away right after'],
  ['the focus is lost', { 'src/app/App.tsx': swap('{ el.focus(); return; } }', 'return; }') }, 'the keys'],
  ['a second tab does not read the list again', { 'src/ownfonts.ts': swap("q.result.filter(mine)", 'q.result.filter((f) => faces.some((x) => x.id === f.id))') }, 'two tabs'],
  ['the row that speaks is on another page', { 'src/app/App.tsx': swap("tab === 'type' && fontShow ?", 'false ?') }, 'the row that speaks'],
  ['the axis is not read', { 'src/own/fontfile.ts': swap('weight = def; axis =', 'weight = def; axis = [def, def]; [] =') }, 'a variable font has'],
  ['the browser gets one weight of the axis', { 'src/fonts.ts': swap('weight: lo === hi ?', 'weight: lo ?') }, 'a variable font has'],
  ['the weight works in Swiss alone', { 'src/engine/layout.ts': swap('titleWeight || (isOwnCss(p.display.family) && knowsAxes(spec)) ?', 'titleWeight ?') }, 'a variable font has'],
  ['the control is in Swiss alone', { 'src/engine/advanced.ts': swap('...(weight ? [weight] : []),', '') }, 'a variable font has'],
  ['a weight is in two fonts', { 'src/data/own.ts': swap('span: [row[a][0], row[b][0]]', 'span: f.axis ?? [weight, weight]') }, 'a variable font beside'],
  ['a design from before the axes gets the new weights', { 'src/data/own.ts': swap('s.params[AXES] === true', 's.params[AXES] !== 0') }, 'a design from before'],
  ['a font of a version before stays at its default', { 'src/ownfonts.ts': swap('void readAxes();', '') }, 'a variable font that'],
  ['a new style drops the font', { 'src/app/state.ts': swap('pairing: keepOwn(s.pick.pairing)', 'pairing: null') }, 'each style'],
];

const b = await browser(), wanted = n => !only || only.some(o => n.startsWith(o)), t0 = Date.now();
async function play(url, c) {
  const a = await open(b, url, c.screen ?? 'p390', c), h = hand(a);
  try { await c.go(h); const bad = [...a.loaded, ...await a.log()].filter(l => l[0] === 'error' && !/fonts\/gf|Failed to load resource/.test(l[1])); return [...h.say, ...bad.map(l => l.join(' '))]; } catch (e) { return [...h.say, `the case stops: ${e.message.split('\n')[0]}`]; } finally { await a.close(); }
}
let bad = 0; const WORKERS = Math.max(2, Math.min(4, availableParallelism()));
try {
  if (planting) {
    await pool(PLANTS.filter(p => wanted(p[0])), WORKERS, async ([name, files, of]) => {
      const cs = CASES.filter(c => c.name.startsWith(of)); if (!cs.length) throw new Error(`no case ${of}`);
      const s = await serve(ROOT, files), got = (await Promise.all(cs.map(c => play(s.url, c)))).flat(); s.close(); if (!got.length) bad++; console.log(got.length ? `found: ${name}\n    ${got[0].slice(0, 200)}` : `NOT FOUND: ${name}`); });
  } else {
    const s = await serve(), list = CASES.filter(c => wanted(c.name)); if (!list.length) throw new Error('no such case');
    await pool(list, WORKERS, async c => { const got = await play(s.url, c); if (got.length) bad++; console.log(`${got.length ? 'WRONG' : 'right'}: ${c.name}${got.map(l => `\n    ${l}`).join('')}`); }); s.close();
  }
} finally { await b.close(); }
console.log(`${bad ? `${bad} WRONG` : planting ? 'ALL FOUND' : 'ALL RIGHT'}; ${Math.round((Date.now() - t0) / 1000)} s`);
process.exitCode = bad ? 1 : 0;
