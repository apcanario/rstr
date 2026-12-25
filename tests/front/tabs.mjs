// Two real tabs of the app on one phone, in real time (item 143): nothing that was kept is lost, and no photo.
//   node tests/front/tabs.mjs [a folder, or git:<commit>]
//   node tests/front/tabs.mjs plant    planted faults of the clean-up (item 154): each one must be found
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { browser, FILES, later, pool, ROOT, serve } from './app.mjs';
import { D, design, T } from './states.mjs';

const planting = process.argv[2] === 'plant', wait = ms => new Promise(ok => setTimeout(ok, ms));
const [b, first] = await Promise.all([browser(), planting ? null : serve(process.argv[2] ?? ROOT)]); let s = first, said = [];
const is = (what, got, want) => said.push(`${JSON.stringify(got) === JSON.stringify(want) ? 'ok' : 'WRONG'}: ${what}: ${JSON.stringify(got)}${JSON.stringify(got) === JSON.stringify(want) ? '' : `, not ${JSON.stringify(want)}`}`);
const ready = p => p.waitForFunction(() => window.__rstr?.app?.stage()), again = async p => { await p.reload(); await ready(p); };
const kept = p => p.evaluate(() => window.__rstr.app.state().kept.length), names = p => p.evaluate(() => window.__rstr.app.state().kept.map(k => Object.values(k.seeds).join()).sort());
const stored = p => p.evaluate(() => { const x = JSON.parse(localStorage.getItem('rstr.app.v1')); return [Object.values(x.spec.seeds).join(), x.kept.length]; }), seeds = p => p.evaluate(() => Object.values(window.__rstr.app.state().spec.seeds).join());
const photos = p => p.evaluate(() => new Promise(ok => { const r = indexedDB.open('rstr-photos'); r.onsuccess = () => { const q = r.result.transaction('photos').objectStore('photos').count(); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; }));
// a state is waited for, not a time: a loaded machine needs longer
const until = (p, f, a) => p.waitForFunction(f, a, { polling: 20 }).catch(() => { said.push(`WRONG: this never came: ${String(f).slice(0, 160)} ${JSON.stringify(a ?? '')}`); }), keeps = (p, n) => until(p, k => window.__rstr.app.state().kept.length === k, n);
const hasKept = (p, s) => until(p, k => window.__rstr.app.state().kept.some(x => Object.values(x.seeds).join() === k), s);
const saves = p => until(p, () => JSON.parse(localStorage.getItem('rstr.app.v1')).spec.seeds.layout === window.__rstr.app.state().spec.seeds.layout), loses = (p, s) => until(p, k => !window.__rstr.app.state().kept.some(x => Object.values(x.seeds).join() === k), Object.values(s.seeds).join());
const shuffle = p => p.tap(T('shuffle')), keep = p => p.tap(T('keep'));
async function two(play, saved) { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), one = await c.newPage(); await one.goto(s.url); await ready(one);
  if (saved) { await one.evaluate(x => localStorage.setItem('rstr.app.v1', x), JSON.stringify({ v: 1, ...saved })); await again(one); }
  const other = await c.newPage(); await other.goto(s.url); await ready(other);
  try { await play(one, other); } catch (e) { said.push(`WRONG: it stops: ${e.message.split('\n')[0]}`); } finally { await c.close(); } }
const KEPT = [1, 2, 3].map(n => design(n));
const all = () => [
  two(async (one, other) => { for (let i = 0; i < 2; i++) { await shuffle(one); await keep(one); } await keeps(one, 2); await keeps(other, 2); is('two are kept in tab 1, tab 2 has them at once', await kept(other), 2); const mine = await seeds(one); is('tab 2 did not write its design over that of tab 1', await stored(one), [mine, 2]); await shuffle(other); await saves(other); await again(one); is('Shuffle in tab 2, a new start of tab 1: kept', await kept(one), 2); }),
  two(async (one, other) => { await shuffle(one); await shuffle(other); await Promise.all([keep(one), keep(other)]); await keeps(one, 2); await keeps(other, 2); is('Keep in both tabs at one time', [await kept(one), await kept(other)], [2, 2]); await Promise.all([shuffle(one), shuffle(other)]); await wait(300); await again(one); await again(other); is('after a new start of both', [await kept(one), await kept(other)], [2, 2]); is('and they are the same two', await names(one), await names(other)); }),
  two(async (one, other) => { await one.tap(T('kept')); await one.waitForSelector(D('kept', 0)); const at = await one.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, D('kept', 1)), cdp = await one.context().newCDPSession(one);
    // while the finger holds, tab 2 keeps another one: the design under the finger goes, not the one that comes to its place
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at[0], y: at[1] }] }); await wait(250); await shuffle(other); await keep(other); await loses(one, KEPT[1]); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await keeps(one, 3); await keeps(other, 3);
    is('one of three is deleted by a hold while tab 2 keeps a fourth', [await kept(one), await kept(other)], [3, 3]); is('the one under the finger', (await names(one)).includes(Object.values(KEPT[1].seeds).join()), false); await shuffle(other); await saves(other); await again(one); await again(other); is('it does not come back', [await kept(one), await kept(other)], [3, 3]); }, { spec: design(5), kept: KEPT }),
  two(async (one, other) => { await other.tap(D('tab', 'photo')); await other.setInputFiles('[data-testid=photo-input]', FILES.photo); await other.waitForSelector('[data-testid=photo-remove]:not(:disabled)'); await until(other, () => !!JSON.parse(localStorage.getItem('rstr.app.v1')).spec.photo); await other.reload(); await ready(other); await one.reload(); await ready(one); for (let i = 0; i < 3; i++) await shuffle(one); await one.evaluate(() => { const x = JSON.parse(localStorage.getItem('rstr.app.v1')); localStorage.setItem('rstr.app.v1', JSON.stringify({ ...x, back: [] })); }); await again(one); await shuffle(one); await saves(one); await later(one, 4200); is('the photo that only tab 2 uses is on the phone after 4 s', await photos(one), 1); await keep(other); await keeps(one, 1); await again(one); is('and tab 2 keeps its design', await kept(one), 1); }),
  // a tab that starts again has its own design, its own steps and the Kept of both; a new tab has the design that was written last (item 149)
  two(async (one, other) => { const say = p => p.evaluate(() => { const x = window.__rstr.app.state(); return [Object.values(x.spec.seeds).join(), x.back.length, x.kept.length]; }); for (let i = 0; i < 2; i++) await shuffle(one); await shuffle(other); await keep(other); await keeps(one, 1); const was = [await say(one), await say(other)]; is('two tabs, two designs', was[0][0] === was[1][0], false);
    await again(one); is('tab 1 starts again', await say(one), was[0]); await again(other); is('tab 2 starts again', await say(other), was[1]); await until(one, async () => (await navigator.locks.query()).held.filter(l => l.name.startsWith('rstr-design')).length === 2); await one.tap(T('back')); await until(one, n => window.__rstr.app.state().back.length === n, was[0][1] - 1); is('a step back in tab 1', (await say(one))[1], was[0][1] - 1); const third = await one.context().newPage(); await third.goto(s.url); await ready(third); is('a new tab', (await say(third))[0], (await say(one))[0]); }),
  // the other tab is there and nobody touches this one: a start writes nothing over the newer design, and the tab that has it can be ended by the phone
  two(async (one, other) => { await shuffle(one); await saves(one); await shuffle(other); await saves(other); const mine = await seeds(one), newer = await seeds(other); await again(one); await later(one, 500); is('tab 1 starts again beside tab 2: each has its own, the storage the newer one', [await seeds(one) === mine, (await stored(one))[0] === newer], [true, true]);
    await shuffle(one); await saves(one); is('a change in tab 1 is written', (await stored(one))[0], await seeds(one)); }),
  // tab 2 makes a design with a photo and is closed; tab 1, older, starts again: the newer design comes, the old one is a step back, the photo stays
  two(async (one, other) => { await shuffle(one); await saves(one); const old = await seeds(one); await shuffle(other); await other.tap(D('tab', 'photo')); await other.setInputFiles('[data-testid=photo-input]', FILES.photo); await other.waitForSelector('[data-testid=photo-remove]:not(:disabled)'); await saves(other); const newer = await seeds(other); await other.close();
    await again(one); is('tab 1 has the design of the tab that was closed', await seeds(one), newer); await later(one, 4500); is('its photo is on the phone', await photos(one), 1); await one.tap(T('back')); await until(one, k => Object.values(window.__rstr.app.state().spec.seeds).join() === k, old); is('one step back is its own', await seeds(one), old); }),
  // three tabs: the last one that wrote is closed. A tab that starts again beside another one, whose design is older, has the closed one's
  two(async (one, other) => { const third = await one.context().newPage(); await third.goto(s.url); await ready(third); for (const p of [one, other, third]) { await shuffle(p); await saves(p); } const last = await seeds(third), mine = await seeds(one); await third.close(); await again(one); is('three tabs, the last is closed: tab 1 has its design', await seeds(one), last); await shuffle(one); await one.tap(T('back')); await one.tap(T('back')); await until(one, k => Object.values(window.__rstr.app.state().spec.seeds).join() === k, mine); is('and its own is a step back', await seeds(one), mine); }),
  // tab 2 closes after tab 1 has started beside it: what tab 1 then writes over is a step back
  two(async (one, other) => { for (const p of [one, other]) { await shuffle(p); await saves(p); } const newer = await seeds(other); await again(one); await other.close(); await shuffle(one); await until(one, k => window.__rstr.app.state().back.some(x => Object.values(x.seeds).join() === k), newer); is('the design of a tab that closed meanwhile is a step', await one.evaluate(k => window.__rstr.app.state().back.some(x => Object.values(x.seeds).join() === k), newer), true); }),
  // Keep, and the other tab's writing is heard before the next drawing
  two(async one => { await one.evaluate(() => { document.querySelector('[data-testid=shuffle]').click(); }); await saves(one); await one.evaluate(() => { const old = localStorage.getItem('rstr.app.v1'); document.querySelector('[data-testid=keep]').click(); dispatchEvent(new StorageEvent('storage', { key: 'rstr.app.v1', newValue: old })); }); await keeps(one, 1); await later(one, 300); await again(one); is('Keep while the other tab writes', await kept(one), 1); }),
  // tab 2 keeps, takes a photo and is closed: tab 1 clears nothing away that the storage still names
  two(async (one, other) => { await later(one, 4000); await keep(other); await other.tap(D('tab', 'photo')); await other.setInputFiles('[data-testid=photo-input]', FILES.photo); await other.waitForSelector('[data-testid=photo-remove]:not(:disabled)'); await until(other, () => !!JSON.parse(localStorage.getItem('rstr.app.v1')).spec.photo); await other.close(); await later(one, 4500); await again(one); is('the photo of a tab that was closed', await photos(one), 1); }),
  // the bin is on, a finger is down on a picture, and tab 2 keeps another one: the one under the finger goes
  two(async (one, other) => { await one.tap(T('kept')); await one.tap(T('kept-bin')); const at = await one.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, D('kept', 1)), cdp = await one.context().newCDPSession(one); await shuffle(other); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at[0], y: at[1] }] }); await keep(other); await hasKept(one, await seeds(other)); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await loses(one, KEPT[1]); const left = await names(one); is('the bin, while tab 2 keeps: the one under the finger went', [left.length, left.includes(Object.values(KEPT[1].seeds).join())], [3, false]); }, { spec: design(5), kept: KEPT }),
];
// a tab that the phone put away (item 154): its page is gone, its own storage is there, and another tab is used alone for longer than the clean-up waits
const away = p => p.goto('about:blank'), back = async p => { await p.goto(s.url); await ready(p); };
const logos = p => p.evaluate(() => new Promise(ok => { const r = indexedDB.open('rstr-photos'); r.onsuccess = () => { const q = r.result.transaction('logos').objectStore('logos').count(); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; }));
const takePhoto = async p => { await p.tap(D('tab', 'photo')); await p.setInputFiles('[data-testid=photo-input]', FILES.photo); await p.waitForSelector('[data-testid=photo-remove]:not(:disabled)'); await until(p, () => !!JSON.parse(localStorage.getItem('rstr.app.v1')).spec.photo); };
// the rows that say which tab needs which picture: read, or changed by `f`, the words of a function of the list
const rows = (p, f = 'l => l') => p.evaluate(f => new Promise(ok => { const r = indexedDB.open('rstr-tabs', 1); r.onupgradeneeded = () => r.result.createObjectStore('needs', { keyPath: 'name' }); r.onsuccess = () => { const t = r.result.transaction('needs', 'readwrite'), s = t.objectStore('needs'), q = s.getAll(); let next; q.onsuccess = () => { next = (0, eval)(f)(q.result); s.clear(); for (const x of next) s.put(x); }; t.oncomplete = () => { r.result.close(); ok(next); }; }; }), f);
const needs = async p => (await rows(p)).filter(x => x.name !== 'before').length;
// the clean-up works on after its timer: asked again each half second of the page, until they are gone or a minute is over
const cleared = async p => { let n; for (let i = 0; i < 120 && (!n || n.some(x => x)); i++) { await later(p, 500); n = [await photos(p), await logos(p), await needs(p)]; } return n; };
const alone = () => [
  // the row of before is there and empty, or it would keep them
  two(async (one, other) => { await rows(one, "l => [...l, { name: 'before', at: Date.now(), ids: [] }]"); await takePhoto(one);
    // a logo that only this tab's design names, put in the storage as the app does
    await one.evaluate(() => new Promise(ok => { const r = indexedDB.open('rstr-photos'); r.onsuccess = () => { const t = r.result.transaction('logos', 'readwrite'); t.objectStore('logos').put({ id: 'l1', kind: 'svg', text: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path d="M0 0h9v9H0z" fill="#e4002b"/></svg>', added: 1 }); t.oncomplete = () => { r.result.close(); ok(); }; }; }));
    await one.evaluate(() => { const x = window.__rstr.app.state().spec; window.__rstr.app.load({ ...x, logo: { id: 'l1' } }); }); await until(one, () => JSON.parse(localStorage.getItem('rstr.app.v1')).spec.logo?.id === 'l1'); const mine = await seeds(one);
    await away(one); await shuffle(other); await saves(other); await later(other, 4200); is('the photo and the logo of a tab that was put away, after 4 s of another one', [await photos(other), await logos(other)], [1, 1]);
    await back(one); is('it comes back with its design and its photo', await one.evaluate(() => { const x = window.__rstr.app.state().spec; return [Object.values(x.seeds).join(), !!x.photo]; }), [mine, true]);
    // 91 days later: a tab that was closed looks the same, and its pictures do not stay for ever
    await away(one); await rows(other, 'l => l.map(x => ({ ...x, at: x.at - 91 * 86400000 }))'); await shuffle(other); await saves(other); is('91 days after its last use', await cleared(other), [0, 0, 0]); }),
  // a copy of a tab has a copy of its storage: what the copy needs does not take the place of what the first one needs
  two(async (one, other) => { await other.close(); await takePhoto(one); await until(one, () => !!sessionStorage.getItem('rstr.tab.name')); const [copy] = await Promise.all([one.context().waitForEvent('page'), one.evaluate(u => { window.open(u); }, s.url)]); await ready(copy); await until(copy, () => !!window.__rstr.app.state().spec.photo); await later(copy, 1200); const n = p => p.evaluate(() => sessionStorage.getItem('rstr.tab.name')); is('a copy of a tab has a name of its own, and what it needs of its own', [await n(one) === await n(copy), await needs(one)], [false, 2]); }),
  // an app that comes for the first time with these names, over the storage of the one before: a photo that no design here names can be of a tab that was put away
  two(async (one, other) => { await takePhoto(one); await until(one, () => !!sessionStorage.getItem('rstr.tab.name')); await away(one); await rows(other, 'l => []'); await shuffle(other); await saves(other); await later(other, 4200); is('a photo from before the names', await photos(other), 1); }),
];
/** Where each fault is planted, and the words of the line that must find it. */
const swap = (from, to) => t => t.replace(from, to), PLANTS = [
  ['the clean-up does not ask what the other tabs need', { 'src/app/App.tsx': swap('prune(new Set([...photos, ...others]))', 'prune(photos)') }, 'was put away'],
  ['the clean-up of the logos does not ask', { 'src/app/App.tsx': swap('pruneLogos(new Set([...logos, ...others]))', 'pruneLogos(logos)') }, 'was put away'],
  ['a tab does not say what it needs', { 'src/app/needs.ts': swap('if (!name || !need) return;', 'return;') }, 'was put away'],
  ['what a closed tab needed stays for ever', { 'src/app/needs.ts': swap('now - row.at < KEEP', 'true') }, '91 days'],
  ['a copy of a tab has the same name', { 'src/app/needs.ts': swap('if (was && await take(was)) return was;', 'if (was) return was;') }, 'a copy of a tab'],
  ['the photos from before the names are not kept', { 'src/app/needs.ts': swap('ids: await loose()', 'ids: []') }, 'from before the names'],
];
if (planting && !process.argv[3]) { // each in a process of its own, some at a time
  let bad = 0; await pool(PLANTS.map((_, i) => i), Math.max(2, availableParallelism() - 1), i => new Promise(ok => execFile(process.execPath, [fileURLToPath(import.meta.url), 'plant', String(i)], (e, out, err) => { if (e) bad++; console.log((out + (e ? err : '')).trim()); ok(); })));
  console.log(bad ? `${bad} NOT FOUND` : 'ALL FOUND'); await b.close(); process.exit(bad ? 1 : 0);
}
if (planting) {
  const [name, files, by] = PLANTS[+process.argv[3]]; s = await serve(ROOT, files); await Promise.all(alone()); s.close(); const hit = said.find(l => l.startsWith('WRONG') && l.includes(by));
  console.log(hit ? `found: ${name}\n    ${hit}` : `NOT FOUND: ${name}`); await b.close(); process.exit(hit ? 0 : 1);
}
await Promise.all([...all(), ...alone()]);
console.log(said.join('\n')); const bad = said.filter(l => l.startsWith('WRONG')).length; console.log(`${bad ? 'DIFFERENT' : 'EQUAL'}: ${said.length} lines, ${bad} wrong`); process.exitCode = bad ? 1 : 0; await b.close(); s.close();
