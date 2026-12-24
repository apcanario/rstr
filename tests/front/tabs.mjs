// Two real tabs of the app on one phone, in real time (item 143): nothing that was kept is lost, and no photo.
//   node tests/front/tabs.mjs [a folder, or git:<commit>]
import { browser, FILES, ROOT, serve } from './app.mjs';
import { D, design, T } from './states.mjs';

const b = await browser(), s = await serve(process.argv[2] ?? ROOT), wait = ms => new Promise(ok => setTimeout(ok, ms)), said = [];
const is = (what, got, want) => said.push(`${JSON.stringify(got) === JSON.stringify(want) ? 'ok' : 'WRONG'}: ${what}: ${JSON.stringify(got)}${JSON.stringify(got) === JSON.stringify(want) ? '' : `, not ${JSON.stringify(want)}`}`);
const ready = p => p.waitForFunction(() => window.__rstr?.app?.stage()), again = async p => { await p.reload(); await ready(p); };
const kept = p => p.evaluate(() => window.__rstr.app.state().kept.length), names = p => p.evaluate(() => window.__rstr.app.state().kept.map(k => Object.values(k.seeds).join()).sort());
const stored = p => p.evaluate(() => { const x = JSON.parse(localStorage.getItem('rstr.app.v1')); return [Object.values(x.spec.seeds).join(), x.kept.length]; }), seeds = p => p.evaluate(() => Object.values(window.__rstr.app.state().spec.seeds).join());
const photos = p => p.evaluate(() => new Promise(ok => { const r = indexedDB.open('rstr-photos'); r.onsuccess = () => { const q = r.result.transaction('photos').objectStore('photos').count(); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; }));
const shuffle = p => p.tap(T('shuffle')), keep = p => p.tap(T('keep'));
async function two(play, saved) { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), one = await c.newPage(); await one.goto(s.url); await ready(one);
  if (saved) { await one.evaluate(x => localStorage.setItem('rstr.app.v1', x), JSON.stringify({ v: 1, ...saved })); await again(one); }
  const other = await c.newPage(); await other.goto(s.url); await ready(other);
  try { await play(one, other); } catch (e) { said.push(`WRONG: it stops: ${e.message.split('\n')[0]}`); } finally { await c.close(); } }
const KEPT = [1, 2, 3].map(n => design(n));
await Promise.all([
  two(async (one, other) => { for (let i = 0; i < 2; i++) { await shuffle(one); await keep(one); } await wait(200); is('two are kept in tab 1, tab 2 has them at once', await kept(other), 2); const mine = await seeds(one); is('tab 2 did not write its design over that of tab 1', await stored(one), [mine, 2]); await shuffle(other); await wait(200); await again(one); is('Shuffle in tab 2, a new start of tab 1: kept', await kept(one), 2); }),
  two(async (one, other) => { await shuffle(one); await shuffle(other); await Promise.all([keep(one), keep(other)]); await wait(400); is('Keep in both tabs at one time', [await kept(one), await kept(other)], [2, 2]); await Promise.all([shuffle(one), shuffle(other)]); await wait(300); await again(one); await again(other); is('after a new start of both', [await kept(one), await kept(other)], [2, 2]); is('and they are the same two', await names(one), await names(other)); }),
  two(async (one, other) => { await one.tap(T('kept')); await one.waitForSelector(D('kept', 0)); const at = await one.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, D('kept', 1)), cdp = await one.context().newCDPSession(one);
    // while the finger holds, tab 2 keeps another one: the design under the finger goes, not the one that comes to its place
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at[0], y: at[1] }] }); await wait(250); await shuffle(other); await keep(other); await wait(700); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(200);
    is('one of three is deleted by a hold while tab 2 keeps a fourth', [await kept(one), await kept(other)], [3, 3]); is('the one under the finger', (await names(one)).includes(Object.values(KEPT[1].seeds).join()), false); await shuffle(other); await wait(200); await again(one); await again(other); is('it does not come back', [await kept(one), await kept(other)], [3, 3]); }, { spec: design(5), kept: KEPT }),
  two(async (one, other) => { await other.tap(D('tab', 'photo')); await other.setInputFiles('[data-testid=photo-input]', FILES.photo); await other.waitForSelector('[data-testid=photo-remove]:not(:disabled)'); await wait(300); await other.reload(); await ready(other); await one.reload(); await ready(one); await one.tap(D('tab', 'photo')); await one.tap(T('photo-remove')); for (let i = 0; i < 3; i++) await shuffle(one); await one.evaluate(() => { const x = JSON.parse(localStorage.getItem('rstr.app.v1')); localStorage.setItem('rstr.app.v1', JSON.stringify({ ...x, back: [] })); }); await again(one); await shuffle(one); await wait(4200); is('the photo that only tab 2 uses is on the phone after 4 s', await photos(one), 1); await keep(other); await wait(300); await again(one); is('and tab 2 keeps its design', await kept(one), 1); }),
]);
console.log(said.join('\n')); const bad = said.filter(l => l.startsWith('WRONG')).length; console.log(`${bad ? 'DIFFERENT' : 'EQUAL'}: ${said.length} lines, ${bad} wrong`); process.exitCode = bad ? 1 : 0; await b.close(); s.close();
