// The app with a second theme (src/look.ts, tools/build.mjs --theme), in the browser: each place that a theme can move, and that two themes on one
// site leave alone what the other one saved. The theme is a plain one for the tests, tests/fixtures/theme. That rstr itself stays as it is, front.mjs holds.
//   node tests/front/theme.mjs [--shots <dir>]
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { browser, FILES, later, pool, ROOT } from './app.mjs';
import { D, design, KEPT, T } from './states.mjs';

const args = process.argv.slice(2), shots = args.includes('--shots') && args[args.indexOf('--shots') + 1]; if (shots) mkdirSync(shots, { recursive: true });
const dir = mkdtempSync(join(tmpdir(), 'rstr-theme-')), said = [], is = (what, got, want) => { const [x, y] = [got, want].map(v => JSON.stringify(v)); said.push(`${x === y ? 'ok' : 'WRONG'}: ${what}${x === y ? '' : `: ${x}, not ${y}`}`); };
// both from the same source, on one site; the second one is built from a folder that is not the app's
execFileSync(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--logLevel', 'error', '--outDir', join(dir, 'rstr'), '--emptyOutDir'], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, NODE_ENV: 'production' } });
execFileSync(process.execPath, [join(ROOT, 'tools/build.mjs'), '--theme', join(ROOT, 'tests/fixtures/theme'), '--out', 'poster', '--name', 'second poster'], { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, NODE_ENV: 'production' } });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = createServer((req, res) => { let path = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (path.endsWith('/')) path += 'index.html'; const f = resolve(dir, `.${path}`);
  try { if (!f.startsWith(dir + sep)) throw new Error('outside'); const body = readFileSync(f); res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }); res.end(body); } catch { res.writeHead(path === '/favicon.ico' ? 204 : 404); res.end(); } });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const site = `http://127.0.0.1:${server.address().port}/`, b = await browser(), PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, DESK = { viewport: { width: 1440, height: 900 } };
const visit = async (screen, saved) => { const c = await b.newContext({ ...screen, serviceWorkers: 'block' }); await c.route(u => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), r => r.abort());
  if (saved) await c.addInitScript(v => { if (!localStorage.getItem('second.poster')) localStorage.setItem('second.poster', v); }, JSON.stringify({ v: 1, ...saved })); return c; };
const open = async (c, where = 'poster/') => { const p = await c.newPage(); p.wrong = []; p.on('pageerror', e => p.wrong.push(e.message)); await p.goto(site + where); await settled(p); return p; };
const settled = async p => { await p.waitForFunction(() => window.__rstr?.app?.stage() && document.querySelector('[data-testid=export]:enabled')); await p.evaluate(() => window.__rstr.idle(300000)); await p.waitForFunction(() => !document.querySelector('.was')); };
const state = p => p.evaluate(() => window.__rstr.app.state()), shot = async (p, n) => { if (shots) { await settled(p); await later(p, 700); await p.screenshot({ path: join(shots, `${n}.png`) }); } };
const count = (p, s) => p.locator(s).count(), texts = (p, s) => p.$$eval(s, l => l.map(e => e.dataset.fit ?? e.textContent));
const order = p => p.$$eval('.app > *', l => l.filter(e => !e.hidden).map(e => (e.matches('.lane') ? e.querySelector('.run > *') : e)).map(e => e.localName === 'header' ? 'bar' : e.classList[0]));

/** Each control of a tab: it has a name of its own, and what is under the name can be used. */
async function names(p, t) { const list = await p.$$eval('.panel [data-name]', l => l.map(e => e.dataset.name)), bad = [];
  if (list.includes('rest')) bad.push(`${t}: a control has no name`);
  for (const n of list) { await p.click(`.panel [data-name="${n}"]`); const got = await p.evaluate(() => { const l = document.querySelectorAll('.panel .line [data-control]'); return l.length === 1 && l[0].getBoundingClientRect().height > 0 && l[0].querySelector('button, input, textarea') ? l[0].dataset.control : `${l.length} controls`; }); if (got !== n) bad.push(`${t}, ${n}: ${got}`); }
  return bad; }

const TESTS = {
  async 'the phone'() {
    const c = await visit(PHONE, { spec: design(5), kept: KEPT(3) }), p = await open(c);
    is('the places stand in the order of the theme', await order(p), ['bar', 'stage', 'locks', 'panel', 'tabs', 'actions']);
    is('the title and the name', [await p.title(), await p.textContent('.wm')], ['second poster', 'second poster']);
    is('the bar has its parts and what the theme puts at its ends', await p.$$eval('header > *', l => l.map(e => e.dataset.slot ?? e.dataset.testid ?? e.className)), ['bar-start', 'wm', 'back', 'keep', 'kept', 'menu', 'bar-end']);
    is('the foot has two', await p.$$eval('.actions > *', l => l.map(e => e.dataset.testid)), ['export', 'shuffle']);
    is('a word and two signs of the theme', [await texts(p, '.shuffle .fit'), await count(p, '.lock [data-sign=unlock]'), await count(p, '[data-lock=layout] [data-sign=unlock]')], [['Another one'], 1, 1]);
    is('no format is in sight', await count(p, '[data-format]'), 0);
    await shot(p, 'phone-mood');
    is('Mood: the moods, and the energy beside them', [await count(p, '.head [data-mood]'), await count(p, '.line [data-energy]')], [6, 3]);
    // a lane: a key where there is more, and the row moves
    const lane = p.locator('.lane:has([data-mood])').last(), ends = () => lane.evaluate(e => [e.hasAttribute('data-left'), e.hasAttribute('data-right')]);
    is('a row that is wider than the phone has a key at its end', await ends(), [false, true]);
    await lane.locator('.more[data-to=right]').click(); await p.waitForFunction(() => document.querySelector('.head .lane').hasAttribute('data-left')); is('a press on it moves the row', (await ends())[0], true);
    for (const t of ['photo', 'colour', 'look']) { await p.click(D('tab', t)); is(`${t}: each control has its name`, await names(p, t), []); await shot(p, `phone-${t}`); }
    // a layer of words behind a door
    await p.click(D('tab', 'text')); is('text: the names are the layers', [await texts(p, '.panel [data-name] .fit'), await count(p, '.names [data-add]')], [['Headline', 'Subhead', 'Data'], 1]);
    await p.click('.names [data-add]'); is('Add puts the first level that is not there, and shows it', [(await state(p)).spec.text.map(l => l.level), await p.getAttribute('.panel .field', 'data-level')], [['headline', 'subhead', 'data', 'body'], 'body']);
    const moved = () => p.evaluate(() => window.__theme.seen.fresh), n = await moved(); await p.fill('.panel .field', 'New words'); await settled(p); is('new words are no new design for the theme', await moved(), n); await shot(p, 'phone-text'); await p.click('[data-more]'); await p.waitForSelector(T('layer-sheet')); await shot(p, 'phone-layer');
    await p.click(D('level-to', 'caption')); await p.click(D('move', '-1')); await p.click(D('on', 'off')); is('its level, its place and whether it is on', (await state(p)).spec.text.map(l => `${l.level} ${l.on}`), ['headline true', 'subhead true', 'caption false', 'data true']);
    await p.click('[data-testid=layer-sheet] [data-remove]'); is('and away', [(await state(p)).spec.text.length, await count(p, 'dialog')], [3, 0]);
    // a new design: the theme moves the picture, and it is the design that stands there
    await later(p, 600); const before = await p.evaluate(() => window.__rstr.app.stage()); await p.click(T('shuffle')); await settled(p); is('Shuffle: another picture, the theme had both, and nothing of it is left', [before === await p.evaluate(() => window.__rstr.app.stage()), await count(p, '.was'), await moved()], [false, 0, n + 1]);
    // the menu
    await p.click(T('menu')); await shot(p, 'phone-menu'); is('the menu has what the theme puts there', [await texts(p, '[data-testid=menu-sheet] .cap'), await count(p, '[data-menu-end]')], [['Mode', 'Kept', 'Look at it in full', 'Seed', 'Your own fonts', 'Privacy policy'], 1]);
    await p.click('dialog [data-testid=kept]'); await p.waitForSelector(T('kept-sheet')); is('from the menu to Kept: one door', await count(p, 'dialog[open]'), 1); await shot(p, 'phone-kept'); await p.click(D('kept', '2')); await settled(p); is('Kept opens a design', (await state(p)).spec.seeds, KEPT(3)[2].seeds);
    await later(p, 600); await p.click(T('menu')); await p.click(T('full')); await p.waitForSelector(T('preview')); is('from the menu to the full-size view', await count(p, 'dialog[open]'), 1); await p.click(T('preview-close')); await p.waitForSelector(T('preview'), { state: 'detached' });
    await later(p, 600); await p.click(T('menu')); await p.click(T('to-fonts')); is("from the menu to a person's own fonts", [await count(p, 'dialog'), (await p.getAttribute('.panel .line [data-control]', 'data-control')), await count(p, T('font-add'))], [0, 'fonts', 1]);
    // Advanced, in each style
    for (const style of ['swiss', 'vapor', 'tiles', 'punk']) { await p.evaluate(s => window.__rstr.app.load(s), design(5, { style })); await settled(p); const bad = [];
      for (const t of ['layout', 'graphic', 'type', 'colour', 'text', 'photo']) { await p.click(D('tab', t)); bad.push(...await names(p, t)); } is(`Advanced, ${style}: each control has its name`, bad, []); }
    await p.click(D('tab', 'style')); is('Style: all ten in one row', await count(p, '.head [data-style]'), 10); await shot(p, 'phone-adv-style');
    await p.evaluate(s => window.__rstr.app.load(s), design(5)); await settled(p); await p.click(D('tab', 'type')); await p.click(D('name', 'pick.pairing')); is('a long choice is a row and no stepper, with a mark on what Auto draws', [await count(p, '.line .stepper'), await count(p, '.line [data-ctl="pick.pairing"]') > 5, await count(p, '.line .drawn')], [0, true, 1]); await shot(p, 'phone-adv-type');
    await p.click(T('menu')); await p.click(D('advanced', '0')); await p.click(T('close')); is('Simple again, by the menu', [(await texts(p, '.tabs .fit')).length, await p.evaluate(() => window.__theme.app.shown().advanced)], [5, false]);
    is('the theme was told of each door that closed', await p.evaluate(() => window.__theme.seen.away > 4 && window.__theme.seen.start === 1), true);
    is('no fault', p.wrong, []); await c.close();
  },
  async 'Export and its formats'() {
    const c = await visit(PHONE, { spec: design(5) }), p = await open(c), form = async () => (await state(p)).spec.format;
    // a theme opens a door as the key of the app does
    const o = await open(await visit(PHONE, { spec: design(5, { format: '9:16' }) })); await o.evaluate(() => window.__theme.app.open('export')); await o.waitForSelector(T('export-sheet'));
    is('Export opened by the theme has the format of the design', await o.$$eval('[data-fmt][aria-pressed=true]', l => l.map(e => e.dataset.fmt)), ['9:16']); await o.context().close();
    let hands = 0; p.on('worker', () => { hands++; });
    await later(p, 100); await p.click(T('export')); await p.click(D('fmt', '9:16')); await settled(p); is('a format that is put on is that of the design', await form(), '9:16'); await shot(p, 'phone-export');
    await p.click(D('fmt', '9:16')); is('put off: the design has one that is still on', await form(), '3:4');
    await p.click(D('fmt', 'A')); await p.click(D('size', 'print')); await settled(p); is('Print is A', [await form(), await count(p, '[data-fmt][aria-pressed=true]')], ['A', 1]); await p.click(D('size', '1x')); is('and back: both formats, the design as it is', [await form(), await count(p, '[data-fmt][aria-pressed=true]')], ['A', 2]);
    await p.click(D('fmt', 'A')); await settled(p); const [d] = await Promise.all([p.waitForEvent('download'), p.click(T('save'))]); is('the file has the name of the app', d.suggestedFilename().replace(/-[0-9A-F]{4}-[0-9A-F]{4}-/, '-#-'), 'second-poster-#-3x4-1080.jpg');
    const bytes = readFileSync(await d.path()), q = await (async () => { const o = await c.newPage(); await o.goto(`${site}rstr/`); await settled(o); await o.evaluate(s => window.__rstr.app.load(s), design(5)); await settled(o); await o.click(T('export')); const [e] = await Promise.all([o.waitForEvent('download'), o.click(T('save'))]); return readFileSync(await e.path()); })();
    is('the same bytes as in rstr', bytes.equals(q), true); is('a worker makes files, with the theme in it', hands > 0, true); is('no fault', p.wrong, []); await c.close();
  },
  async 'the desk'() {
    const c = await visit(DESK, { spec: design(5) }), p = await open(c); is('the places on the desktop layout', await order(p), ['bar', 'tabs', 'stage', 'panel', 'locks', 'actions']);
    const box = s => p.locator(s).first().evaluate(e => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }), [t, m, r] = [await box('.tabs'), await box('.stage'), await box('.panel')]; is('three columns', t[1] <= m[0] && m[1] <= r[0], true); await shot(p, 'desk-mood');
    is('all controls of a tab are open, with their names', [await count(p, '.control'), await texts(p, '.control > .named')], [1, ['Energy']]);
    await p.click(D('tab', 'look')); is('Look', await texts(p, '.control > .named'), ['Finish', 'Marks', 'New']);
    await p.click(T('menu')); await p.click(D('advanced', '1')); await p.click(T('close')); await p.click(D('tab', 'layout')); is('Advanced: no control without a name', [await count(p, '.control') > 4, await count(p, '[data-control=rest]')], [true, 0]); await shot(p, 'desk-adv-layout'); is('no fault', p.wrong, []); await c.close();
  },
  // Two themes on one site: what a person saved in rstr, a photo, a design and Kept, is as it was after a visit to the other one
  async 'what is saved'() {
    const c = await visit(PHONE), p = await open(c, 'rstr/'); await p.evaluate(s => window.__rstr.app.load(s), design(5)); await settled(p); await p.setInputFiles(T('photo-input'), FILES.photo); await p.waitForFunction(() => !!window.__rstr.app.state().spec.photo); await settled(p); await p.click(T('keep')); await later(p, 300);
    const all = q => q.evaluate(async () => { const out = {}; for (const { name } of await indexedDB.databases()) { const d = await new Promise(ok => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); }); for (const s of d.objectStoreNames) out[`${name}/${s}`] = await new Promise(ok => { const r = d.transaction(s).objectStore(s).getAllKeys(); r.onsuccess = () => ok(r.result.length); }); d.close(); } return out; });
    const stage = await p.evaluate(() => window.__rstr.app.stage()), was = await p.evaluate(() => localStorage.getItem('rstr.app.v1')), had = await all(p); is('rstr has its design and its photo', [!!was, had['rstr-photos/photos']], [true, 1]); await p.close();
    const q = await open(c); is('the other theme begins with a design of its own', [await q.evaluate(() => window.__rstr.app.state().kept.length), await q.evaluate(() => !!window.__rstr.app.state().spec.photo)], [0, false]);
    for (let i = 0; i < 3; i++) { await q.click(T('shuffle')); await settled(q); } await q.setInputFiles(T('photo-input'), FILES.wide); await q.waitForFunction(() => !!window.__rstr.app.state().spec.photo); await q.evaluate(s => window.__rstr.app.load(s), design(6)); await settled(q);
    // longer than the wait before the app clears photos that no design needs
    await later(q, 6000); const now = await all(q); is('the files for a visit with no network have names of their own', [...readFileSync(join(dir, 'poster/sw.js'), 'utf8').matchAll(/^const (?:FONTS|APP) = (['"])(.*?)\1/gm)].map(m => m[2]), ['second.poster rstr-fonts-v1', 'second.poster rstr-app-v1']);
    is('it has names of its own', Object.keys(now).filter(k => k.startsWith('second.poster ')).length > 1 && await q.evaluate(() => !!localStorage.getItem('second.poster')), true);
    is('what rstr saved is as it was', [await q.evaluate(() => localStorage.getItem('rstr.app.v1')) === was, Object.fromEntries(Object.entries(now).filter(([k]) => had[k] !== undefined))], [true, had]); await q.close();
    const o = await open(c, 'rstr/'); is('and opens as before', [await o.evaluate(() => window.__rstr.app.stage()) === stage, (await state(o)).kept.length], [true, 1]); await c.close();
  },
};
await pool(Object.entries(TESTS), 4, async ([name, f]) => { try { await f(); } catch (e) { said.push(`WRONG: ${name}: it stops: ${e.message.split('\n').slice(0, 3).join(' ')}`); } });
const bad = said.filter(l => l.startsWith('WRONG')); console.log([...said].join('\n')); console.log(`${bad.length ? 'DIFFERENT' : 'ALL RIGHT'}; ${said.length} lines, ${bad.length} wrong`);
process.exitCode = bad.length ? 1 : 0; await b.close(); server.close(); rmSync(dir, { recursive: true, force: true });
