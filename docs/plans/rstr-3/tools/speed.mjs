// tap on Share with all four formats, CPU 6x slower, Chrome's own time of a tap. node speed.mjs <root|git:c> <seconds from the opening of the sheet to the tap> <sizes>
import { browser, serve, FILES, pool } from '../../../../tests/front/app.mjs';
import { design, T, D } from '../../../../tests/front/states.mjs';
const [from, waitS = '1', sizes = '1x,2x'] = process.argv.slice(2), b = await browser(), s = await serve(from), wait = ms => new Promise(r => setTimeout(r, ms));
const DES = [['swiss clean', { }], ['brutal clean', { style: 'brutal' }], ['pomo grain', { style: 'pomo', finish: 'grain' }], ['vapor vhs', { style: 'vapor', finish: 'vhs' }], ['swiss grunge', { finish: 'grunge' }], ['tiles + photo', { style: 'tiles' }, true]];
const jobs = sizes.split(',').flatMap(z => DES.map(d => [z, ...d]));
const out = await pool(jobs, 1, async ([z, name, more, photo]) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block' }), p = await c.newPage(); try {
  await p.addInitScript(x => localStorage.setItem('rstr.app.v1', x), JSON.stringify({ v: 1, spec: design(5, more) }));
  await p.addInitScript(() => { window.shared = []; window.long = []; navigator.canShare = () => true; navigator.share = async d => { const ok = navigator.userActivation.isActive; window.shared.push([performance.now(), ok, d.files.length]); if (!ok) throw new DOMException('late', 'NotAllowedError'); }; new PerformanceObserver(l => { for (const e of l.getEntries()) window.long.push([e.startTime, e.duration]); }).observe({ type: 'longtask' }); });
  await p.addInitScript(() => { const W = Worker; window.byWorker = [0, 0]; window.Worker = class extends W { constructor(u, o) {
    // slow by six inside the worker: each file, and the start of the worker with the first one
    const src = `import ${JSON.stringify(String(u))}; let t = 0, start = performance.now(); addEventListener('message', () => { t = performance.now(); }); const p = self.postMessage.bind(self); self.postMessage = m => { if (m.at) return p(m); const d = (performance.now() - t + start) * 5; start = 0; setTimeout(() => p(m), d); };`;
    super(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), o); this.addEventListener('message', e => { if (!e.data.at) window.byWorker[e.data.blob ? 0 : 1]++; }); this.addEventListener('error', () => { window.byWorker[1] = 'error'; }); } }; });
  await p.goto(s.url); await p.waitForFunction(() => window.__rstr?.app?.stage()); if (photo) { await p.tap(D('tab', 'photo')); await p.setInputFiles('[data-testid=photo-input]', FILES.photo); await wait(1500); }
  await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await wait(process.env.FRESH ? 0 : 7000); // a person makes a poster first; FRESH: the sheet opens at once
  await p.tap(T('export')); await p.waitForSelector(T('share')); await p.evaluate(() => { window.opened = performance.now(); });
  for (const f of ['1:1', '9:16', 'A']) await p.evaluate(q => document.querySelector(q).click(), D('fmt', f)); if (z !== '1x') await p.evaluate(q => document.querySelector(q).click(), D('size', z));
  await wait(1000 * waitS); await p.evaluate(() => addEventListener('pointerdown', () => { window.tapped = performance.now(); }, { capture: true, once: true })); await p.tap(T('share')); await p.waitForFunction(() => window.shared.length, null, { timeout: 100000 });
  const r = await p.evaluate(() => ({ t: Math.round(shared[0][0] - tapped), ok: shared[0][1], w: String(window.byWorker), block: Math.round(Math.max(0, ...long.filter(l => l[0] > opened && l[0] < tapped).map(l => l[1]))) }));
  console.log(z, name, r.t, r.ok ? 'shared' : 'TOO LATE', 'block', r.block, 'worker', r.w); return `${z} ${name}: ${r.t} ms, ${r.ok ? 'shared' : 'TOO LATE'}; longest block before the tap ${r.block} ms`; } catch (e) { return `${z} ${name}: ${e.message.split('\n')[0]}`; } finally { await c.close(); } });
console.log(`${out.filter(o => /TOO LATE/.test(o)).length} of ${out.length} too late, tap ${waitS} s after the opening`); await b.close(); s.close();
