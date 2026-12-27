// Save and Share in the Android app (row PL-20), on the real page with real files: node tests/front/native.mjs [a folder for pictures, at two times the size]
// The app is a stand-in for the plugin Out, as strict as OutPlugin.java and OutFiles.java. The files must be those that a browser saves.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { browser, SCREENS, serve } from './app.mjs';
import { D, design, T } from './states.mjs';

const s = await serve(), b = await browser(), bad = [], shots = process.argv[2];
const is = (what, now, want) => { const [x, y] = [now, want].map(v => JSON.stringify(v)); if (x !== y) bad.push(`${what}: ${x}, not ${y}`); };
const sum = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 16);

/** `how`: new, old (before Android 10), full (nothing can be written), other (an app that has no such plugin). */
const app = how => {
  const files = new Map(), log = window.log = []; window.pieces = 0;
  const told = async o => { const out = []; for (const f of o.files) { const t = files.get(f.name); if (t?.length !== f.bytes) throw new Error(`${f.name} is not whole`); out.push(`${f.name} ${f.type} ${[...new Uint8Array(await crypto.subtle.digest('SHA-256', Uint8Array.from(t, c => c.charCodeAt(0))))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16)}`); } return out; };
  window.Capacitor = { PluginHeaders: [{ name: how === 'other' ? 'SystemBars' : 'Out' }], nativePromise: async (plugin, method, o) => {
    if (plugin !== 'Out' || how === 'full' || how === 'other') throw new Error('no room');
    if (method === 'begin') return files.clear();
    if (method === 'write') { const was = files.get(o.name) ?? ''; if (was.length !== o.offset) throw new Error('not the next piece'); files.set(o.name, was + atob(o.data)); window.pieces++; return; }
    log.push([method, ...await told(o)]); if (method === 'save') return { saved: how !== 'old' };
  } };
};
/** The files that came as downloads, as the stand-in tells of its own. */
const downloads = async x => { const out = []; for (const d of x.loads) { const name = d.suggestedFilename(); out.push(`${name} ${{ jpg: 'image/jpeg', png: 'image/png' }[name.split('.').at(-1)]} ${sum(readFileSync(await d.path()))}`); } return out; };
/** The page with the sheet of Export open, three formats chosen, and in a web view: no canShare and no share. `how`: none is a browser. */
async function open(how, formats = ['1:1', '9:16'], spec = design(5)) {
  const c = await b.newContext({ ...SCREENS.p390, serviceWorkers: 'block', ...(shots ? { deviceScaleFactor: 2 } : {}) }), p = await c.newPage(), wrong = [], loads = [];
  p.on('pageerror', e => wrong.push(e.message)); p.on('download', d => loads.push(d));
  await p.addInitScript(x => { if (!localStorage.getItem('rstr.app.v1')) localStorage.setItem('rstr.app.v1', x); Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined }); Object.defineProperty(Navigator.prototype, 'share', { value: undefined }); }, JSON.stringify({ v: 1, spec, advanced: true }));
  if (how !== 'none') await p.addInitScript(app, how);
  await p.goto(s.url); await p.waitForFunction(() => window.__rstr?.app?.stage()); await p.tap(T('export')); for (const f of formats) await p.tap(D('fmt', f));
  const told = () => p.evaluate(q => [...document.querySelectorAll(`${q} > *`)].map(e => e.textContent), T('export-info'));
  return { p, loads, told, log: () => p.evaluate(() => window.log ?? []), 
    // until the app has the call of this name, or the sheet says that it did not work; then until Save is on again. That Save is off can be too short to see
    tap: async (t, call = t) => { const n = await p.evaluate(() => (window.log ?? []).length); await p.tap(T(t)); await p.waitForFunction(([q, k, c, no]) => (window.log ?? []).slice(k).some(l => l[0] === c) || document.querySelector(q).textContent.startsWith(no), [T('export-info'), n, call, t === 'save' ? 'Not saved' : 'Not shared']); await p.waitForSelector(`${T('save')}:enabled`); },
    /** n files came as downloads. */
    loaded: async n => { while (loads.length < n) await new Promise(ok => setTimeout(ok, 50)); await p.waitForSelector(`${T('save')}:enabled`); },
    shares: () => p.locator(T('share')).count(), end: async (at, n = 0) => { is(`${at}: faults`, wrong, []); is(`${at}: downloads`, loads.length, n); await c.close(); } };
}

// what a browser saves: the files that the app must get too
const plain = await open('none'); await plain.p.tap(T('save')); await plain.loaded(3);
const FILES = await downloads(plain);
is('a browser: three files, all of them different', new Set(FILES).size, 3); is('a browser without canShare has no Share', await plain.shares(), 0); is('a browser: the sheet says nothing of Downloads', (await plain.told()).join().includes('Downloads'), false); await plain.end('a browser', 3);

const CASES = {
  'Save, three files': async at => { const x = await open('new'); await x.tap('save'); is(at, await x.log(), [['save', ...FILES]]); is(`${at}: the sheet says so`, (await x.told())[0], '3 files saved to Downloads'); if (shots) await x.p.screenshot({ path: join(shots, 'saved.png') });
    await x.p.tap(D('kind', 'png')); is(`${at}: a new choice takes the line away`, (await x.told())[0].includes('Downloads'), false); await x.end(at); },
  'Save, one file': async at => { const x = await open('new', []); await x.tap('save'); is(at, (await x.log()).map(l => [l[0], l.length]), [['save', 2]]); is(`${at}: the sheet says so`, (await x.told())[0], 'Saved to Downloads'); await x.end(at); },
  'Save before Android 10': async at => { const x = await open('old'); await x.tap('save', 'share'); is(at, await x.log(), [['save', ...FILES], ['share', ...FILES]]); is(`${at}: nobody says that it is saved`, (await x.told()).join().includes('Downloads'), false); await x.end(at); },
  'Share, three files': async at => { const x = await open('new'); is(`${at}: Share is there with no canShare`, await x.shares(), 1); await x.tap('share'); is(at, await x.log(), [['share', ...FILES]]); await x.tap('share'); is(`${at}, again`, (await x.log()).length, 2); await x.end(at); },
  'a full phone': async at => { const x = await open('full'); await x.tap('save'); is(`${at}: Save`, (await x.told())[0], 'Not saved. Is the phone full?'); if (shots) await x.p.screenshot({ path: join(shots, 'full.png') }); await x.tap('share'); is(`${at}: Share`, (await x.told())[0], 'Not shared. Is the phone full?'); is(at, await x.log(), []); await x.end(at); },
  'a file of many pieces': async at => { const grain = design(6, { style: 'pomo', finish: 'grain' }), [x, y] = [await open('new', [], grain), await open('none', [], grain)]; for (const z of [x, y]) { await z.p.tap(D('kind', 'png')); await z.p.tap(D('size', '2x')); }
    await x.tap('save'); await y.p.tap(T('save')); await y.loaded(1); is(at, await x.log(), [['save', ...await downloads(y)]]); is(`${at}: more than one`, await x.p.evaluate(() => window.pieces > 3), true); await x.end(at); await y.end(at, 1); },
  // Android 15 and later draws the page under its bars, and the web view says how high they are
  'the bars of Android': async at => { const x = await open('new', []), cdp = await x.p.context().newCDPSession(x.p), at0 = () => x.p.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(); return [r('header').top, innerHeight - r('.tabs button').bottom]; });
    await x.p.tap(T('close')); is(`${at}: none, as in a browser`, await at0(), [6, 0]); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 40, bottom: 24 } }); is(at, await at0(), [46, 24]); if (shots) await x.p.screenshot({ path: join(shots, 'bars.png') }); await x.end(at); },
  'an app that lacks the plugin is a browser': async at => { const x = await open('other', []); is(`${at}: Share`, await x.shares(), 0); await x.p.tap(T('save')); await x.loaded(1); is(at, await x.log(), []); await x.end(at, 1); },
};
await Promise.all(Object.entries(CASES).map(([name, go]) => go(name).catch(e => bad.push(`${name}: ${e.message}`))));
await b.close(); s.close();
console.log(bad.length ? bad.join('\n') : `ALL RIGHT; ${Object.keys(CASES).length} cases`); process.exit(bad.length ? 1 : 0);
