// The files that are made while the Export sheet is open (src/ahead.ts), in real time: the same bytes as the page makes itself, there before
// the tap, never of another design, and made by the page where there is no worker.
//   node tests/front/ahead.mjs [a folder, or git:<commit>]
import { browser, FILES, pool, ROOT, serve } from './app.mjs';
import { D, design, T } from './states.mjs';

const b = await browser(), s = await serve(process.argv[2] ?? ROOT), said = [], wait = ms => new Promise(ok => setTimeout(ok, ms));
const is = (what, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); said.push(`${ok ? 'ok' : 'WRONG'}: ${what}: ${JSON.stringify(got)}${ok ? '' : `, not ${JSON.stringify(want)}`}`); };
// how: 'none' (no worker in the browser), 'broken' (it does not start). window.made: what came from the worker; window.shared: names and hashes
async function start(spec, how = '', more) { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), p = await c.newPage(); p.wrong = []; p.on('pageerror', e => p.wrong.push(e.message));
  await p.addInitScript(x => { if (!localStorage.getItem('rstr.app.v1')) localStorage.setItem('rstr.app.v1', x); }, JSON.stringify({ v: 1, spec, advanced: true }));
  await p.addInitScript(kind => { window.shared = []; window.made = 0; const W = Worker; if (kind === 'none') delete window.Worker; else window.Worker = class extends W { constructor(u, o) { super(kind === 'broken' ? `${u}.not-there` : u, o); this.addEventListener('message', e => { if (e.data.blob) window.made++; }); } };
    navigator.canShare = () => true; navigator.share = async ({ files }) => { window.shared.push(await Promise.all(files.map(async f => `${f.name} ${[...new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()))].slice(0, 6).map(x => x.toString(16)).join('')}`))); }; }, how);
  await p.goto(s.url); await p.waitForFunction(() => window.__rstr?.app?.stage());
  if (more) { await p.tap(D('tab', 'photo')); await p.setInputFiles('[data-testid=photo-input]', FILES.photo); await p.waitForSelector('[data-testid=photo-remove]:not(:disabled)'); await p.setInputFiles('[data-testid=logo-input]', FILES.svg); await wait(600); await p.evaluate(() => window.__rstr.idle()); }
  return p; }
const sheet = async (p, ...taps) => { await p.tap(T('export')); for (const t of taps) await p.tap(t); }, all = [D('fmt', '1:1'), D('fmt', '9:16'), D('fmt', 'A')], done = (p, n) => p.waitForFunction(k => window.made >= k, n, { timeout: 60000 });
const share = async p => { const n = await p.evaluate(() => shared.length), t = Date.now(); await p.tap(T('share')); await p.waitForFunction(k => shared.length > k, n, { timeout: 60000 }); return { files: await p.evaluate(() => shared.at(-1)), ms: Date.now() - t }; };
const word = (id, level, v) => ({ id, level, v, on: true, pos: null });
const DESIGNS = [['clean', design(5)], ['grain', design(6, { style: 'pomo', finish: 'grain' })], ['a photo and a logo', design(5, { style: 'tiles' }), true], ['Japanese', design(7, { text: [word('a', 'headline', '静かな水の夜'), word('b', 'subhead', 'Lisboa')] })]];
await pool([
  ...DESIGNS.map(([name, spec, more]) => async () => { const [ahead, here] = await Promise.all(['', 'none'].map(h => start(spec, h, more))); await sheet(ahead, ...all); await sheet(here, ...all); await done(ahead, 4); const x = await share(ahead), y = await share(here);
    is(`${name}: four files of the worker are those of the page`, x.files, y.files); is(`${name}: none was made two times`, await ahead.evaluate(() => made), 4); if (x.ms > 700) is(`${name}: they were there at the tap`, `${x.ms} ms`, 'under 700 ms'); is(`${name}: no fault`, [...ahead.wrong, ...here.wrong], []); await ahead.context().close(); await here.context().close(); }),
  async () => { const p = await start(design(5)); await sheet(p); await done(p, 1); const old = (await share(p)).files; await p.tap(T('close')); await p.tap(T('shuffle')); await p.evaluate(() => window.__rstr.idle()); await sheet(p); const now = (await share(p)).files; is('another design, another file', old[0] === now[0], false); await p.tap(T('close')); await p.tap(T('back')); await p.evaluate(() => window.__rstr.idle()); await sheet(p); is('back to the first, the first file', (await share(p)).files, old);
    await p.tap(D('kind', 'png')); await p.tap(D('size', '2x')); is('a tap right after two choices', (await share(p)).files.map(f => f.split(' ')[0].slice(-12)), ['3x4-2160.png']); is('no fault', p.wrong, []); await p.context().close(); },
  async () => { const p = await start(design(5), 'broken'); await sheet(p); await wait(500); is('a worker that does not start: the page makes the file', (await share(p)).files.length, 1); is('and again', (await share(p)).files.length, 1); await p.context().close(); },
], 3, f => f().catch(e => said.push(`WRONG: it stops: ${e.message.split('\n')[0]}`)));
console.log(said.join('\n')); const bad = said.filter(l => l.startsWith('WRONG')).length; console.log(`${bad ? 'DIFFERENT' : 'EQUAL'}: ${said.length} lines, ${bad} wrong`); process.exitCode = bad ? 1 : 0; await b.close(); s.close();
