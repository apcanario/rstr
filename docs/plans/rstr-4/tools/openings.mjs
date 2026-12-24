// the memory of the page's process over openings of the Export sheet. node openings.mjs <root|git:c> <openings> <finish> [change]
import { browser, serve } from '../../../../tests/front/app.mjs'; import { design, T, D } from '../../../../tests/front/states.mjs';
import { readFileSync, readdirSync } from 'node:fs';
const [from, n = '36', finish = 'clean', change = 'shuffle'] = process.argv.slice(2), b = await browser(), s = await serve(from), wait = ms => new Promise(r => setTimeout(r, ms));
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block' }), p = await c.newPage(), cdp = await c.newCDPSession(p);
await p.addInitScript(x => { if (!localStorage.getItem('rstr.app.v1')) localStorage.setItem('rstr.app.v1', x); }, JSON.stringify({ v: 1, spec: design(5, { finish }) }));
await p.addInitScript(() => { window.live = 0; window.made = 0; const W = Worker; window.Worker = class extends W { constructor(...a) { super(...a); window.live++; this.addEventListener('message', e => { if (e.data.blob) window.made++; }); } terminate() { window.live--; super.terminate(); } }; });
await p.goto(s.url); await p.waitForFunction(() => window.__rstr?.app?.stage()); await wait(4500);
const kids = root => { const up = {}; for (const pid of readdirSync('/proc').filter(x => /^\d+$/.test(x))) try { up[pid] = +/PPid:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))[1]; } catch { } const out = [root]; for (let k = 0; k < out.length; k++) for (const q in up) if (up[q] === +out[k]) out.push(+q); return out; };
const find = () => kids(process.pid).filter(q => { try { return readFileSync(`/proc/${q}/cmdline`, 'utf8').includes('--type=renderer'); } catch { return false; } });
const rss = () => ['Rss', 'Private_Dirty'].map(k => Math.round(find().reduce((a, q) => { try { return a + +new RegExp(`${k}:\\s+(\\d+)`).exec(readFileSync(`/proc/${q}/smaps_rollup`, 'utf8'))[1]; } catch { return a; } }, 0) / 1024)).join('/');
const heap = async () => Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6);
const say = async what => { const a = rss(), h = await heap(); await cdp.send('HeapProfiler.collectGarbage'); await wait(300); console.log(`${from.slice(0, 11)} ${finish} ${what}: ${a} MB, heap ${h}; cleaned ${rss()} MB, heap ${await heap()}; workers ${await p.evaluate(() => live)}, files made ${await p.evaluate(() => made)}`); };
await say('before');
for (let i = 1; i <= +n; i++) { await p.tap(T('export')); for (const f of change === 'sizes' ? [] : ['1:1', '9:16']) if (await p.getAttribute(D('fmt', f), 'aria-pressed') !== 'true') await p.tap(D('fmt', f)); if (change === 'sizes') { if (i % 3 === 1) await p.tap(D('size', i % 2 ? '3x' : '2x')); await wait([100, 700, 1500][i % 3]); } else await wait(+(process.env.OPEN ?? 900)); await p.tap(T('close')); if (change !== 'none') { await p.tap(T('shuffle')); await p.evaluate(() => window.__rstr.idle()); } await wait(150); if (i % 9 === 0) await say(`${i} openings`); }
await wait(5000); await say('5 s later'); await b.close(); s.close();
