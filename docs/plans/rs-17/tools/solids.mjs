// RS-17: Vaporwave's bodies, measured. node docs/plans/rs-17/tools/solids.mjs <pixels|time|heap|kept> <root|git:commit> [n]
//   pixels  one hash for each picture: n designs at 1x (every format, light and dark), and big files, whole and in strips
//   time    one drawing on a new page, 30 in a row, a 3x file whole and in strips: ms
//   heap    n rounds of Shuffle and Export: what the page and its workers hold after a collection, MB
//   kept    n designs: the solids, meshes and fonts that the page and its workers keep, and how far back a drawn solid is asked for again
import { createHash } from 'node:crypto';
import { browser, pool, serve } from '../../../../tests/front/app.mjs'; import { D, design, T } from '../../../../tests/front/states.mjs';
const [what, from, count] = process.argv.slice(2), b = await browser(), s = await serve(from, what === 'kept' ? {
  'src/engine/graphics/solid/raster.ts': t => t.replace("const PICS = 16;", "const PICS = 16, K = ((globalThis as any).kept ??= { back: {}, made: 0 }); K.pics = pics;").replace("if (pic) { pics.delete(k);", "if (pic) { const at = [...pics.keys()].reverse().indexOf(k) + 1; K.back[at] = (K.back[at] ?? 0) + 1; pics.delete(k);").replace("const L = canvasOf(w, h);", "if (k) K.made++; const L = canvasOf(w, h);"),
  'src/engine/graphics/bodies.ts': t => t.replace("const made = new Map<string, Mesh>();", "const made = new Map<string, Mesh>(); ((globalThis as any).kept ??= { back: {}, made: 0 }).meshes = made;") } : {}), wait = ms => new Promise(r => setTimeout(r, ms));
// the second draw: with no such mark a design is a kept one, and has no body in it
const NOW = { 'vapor.layout': 2, 'vapor.colour': 2, 'vapor.type': 2 }, F = ['3:4', '9:16', '1:1', 'A'], of = (n, more = {}) => design(n, { style: 'vapor', params: NOW, format: F[n % 4], mode: n % 8 < 4 ? 'dark' : 'light', ...more });
async function page(saved) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block' }), p = await c.newPage();
  await p.addInitScript(x => { if (!localStorage.getItem('rstr.app.v1')) localStorage.setItem('rstr.app.v1', x); }, JSON.stringify({ v: 1, spec: design(5), ...saved }));
  await p.addInitScript(() => { window.files = 0; const W = Worker; window.Worker = class extends W { constructor(...a) { super(...a); this.addEventListener('message', e => { if (e.data.blob) window.files++; }); } }; });
  await p.goto(s.url); await p.waitForFunction(() => window.__rstr?.app?.stage()); await p.evaluate(() => window.__rstr.idle(60000)); return p;
}
const mid = l => [...l].sort((a, b) => a - b)[l.length >> 1], r1 = x => Math.round(x * 10) / 10, draw = (p, d) => p.evaluate(d => { const c = document.createElement('canvas'), t = performance.now(); window.__rstr.render(c, d); c.getContext('2d').getImageData(0, 0, 1, 1); return performance.now() - t; }, d);
const file = (p, d, size, force) => p.evaluate(async ([d, size, force]) => { const m = await window.__rstr.export.bench(d, size, false, 'png', force); return m.ms; }, [d, size, force]);
try {
  if (what === 'pixels') {
    const jobs = [...Array.from({ length: +(count ?? 240) }, (_, n) => ({ id: `1x ${n}`, d: of(n) })), ...[0, 1, 2, 3, 6, 9].flatMap(n => [undefined, 'strips-png'].map(force => ({ id: `2x ${n} ${force ?? 'whole'}`, d: of(n), force })))], ps = await Promise.all([0, 1, 2, 3].map(() => page())), free = [...ps];
    const got = await pool(jobs, 4, async j => { const p = free.pop(); try { return await p.evaluate(async ([d, big, force]) => { if (!big) return window.__rstr.pixels(d);
      const u = await window.__rstr.export.make(d, '2x', false, 'png', {}, force); return `${u.bytes} ${u.how} ` + (force ? '' : await window.__rstr.export.hash(d, '2x')); }, [j.d, j.id.startsWith('2x'), j.force]); } finally { free.push(p); } });
    const bodies = await ps[0].evaluate(ds => ds.filter(d => window.__rstr.scene(d).items.some(i => ['dolphin', 'bust', 'palm', 'column', 'computer', 'car', 'solid'].includes(i.name))).length, jobs.map(j => j.d));
    for (const [i, j] of jobs.entries()) console.log(`${j.id}: ${got[i]}`);
    console.log(`all ${jobs.length} (${bodies} with a body): ${createHash('sha256').update(got.join()).digest('hex').slice(0, 16)}`);
  }
  if (what === 'time') {
    const first = []; for (let i = 0; i < 5; i++) { const p = await page(); first.push(await draw(p, of(2))); await p.context().close(); }
    const p = await page(), row = async () => { let t = 0; for (let n = 0; n < 30; n++) t += await draw(p, of(100 + n)); return t; }; await row();
    const rows = [await row(), await row()], big = {};
    for (const n of [1]) for (const force of [undefined, 'strips-png']) { const l = []; for (let k = 0; k < 3; k++) l.push(await file(p, of(n), '3x', force)); big[`3x ${of(n).format} ${force ?? 'whole'}`] = l.map(Math.round); }
    console.log(JSON.stringify({ from, first: first.map(r1), firstMid: r1(mid(first)), row30: rows.map(Math.round), each: r1(Math.min(...rows) / 30), big }));
  }
  if (what === 'kept') {
    const READ = `(() => { const K = globalThis.kept, mb = x => Math.round(x / 1e5) / 10, px = [...K.pics.values()].map(p => p.c.width * p.c.height * 4), m = [...K.meshes.values()].map(m => Object.values(m).reduce((a, x) => a + (x.byteLength ?? (Array.isArray(x) ? x.length * 8 : 0)), 0)), f = performance.getEntriesByType('resource').filter(e => /woff2|otf|ttf/.test(e.name)), sum = l => l.reduce((a, x) => a + x, 0);
      return JSON.stringify({ solids: px.length, solidsMB: mb(sum(px)), largestMB: mb(Math.max(0, ...px)), drawn: K.made, askedAgainAt: K.back, meshes: m.length, meshesMB: mb(sum(m)), fontFiles: f.length, fontFilesMB: mb(sum(f.map(e => e.decodedBodySize))) }); })()`;
    for (const [how, more, advanced] of [['simple', {}, false], ['advanced, the tiles of Style', {}, true], ['VHS', { finish: 'vhs' }, false]]) {
      const p = await page({ spec: of(0, more), advanced }); if (advanced) await p.tap(D('tab', 'style'));
      for (let k = 1; k <= +(count ?? 40); k++) { await p.evaluate(d => window.__rstr.app.load(d), of(k, more)); await p.evaluate(() => window.__rstr.idle(60000)); }
      console.log(`${how}, page: ${await p.evaluate(READ)}`);
      await p.context().close();
    }
  }
  if (what === 'heap') {
    const p = await page({ spec: of(0) }), cdp = await p.context().newCDPSession(p), workers = new Map(), waits = new Map(); let id = 0;
    cdp.on('Target.attachedToTarget', e => { if (e.targetInfo.type === 'worker') workers.set(e.sessionId, 1); }); cdp.on('Target.detachedFromTarget', e => workers.delete(e.sessionId));
    cdp.on('Target.receivedMessageFromTarget', e => { const m = JSON.parse(e.message); waits.get(m.id)?.(m.result); });
    await cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: false });
    const ask = (sessionId, method, params = {}) => new Promise(ok => { waits.set(++id, ok); cdp.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) }); });
    const mb = u => `${r1((u.usedSize + (u.backingStorageSize ?? 0)) / 1e6)} (arrays ${r1((u.backingStorageSize ?? 0) / 1e6)})`;
    const say = async k => { await cdp.send('HeapProfiler.collectGarbage'); const w = []; for (const x of workers.keys()) { await ask(x, 'HeapProfiler.collectGarbage'); w.push(mb(await ask(x, 'Runtime.getHeapUsage'))); } console.log(`${from.slice(0, 11)} round ${k}: page ${mb(await cdp.send('Runtime.getHeapUsage'))}; workers ${w.join(', ') || 'none'}; files made ${await p.evaluate(() => window.files)}`); };
    await say(0);
    for (let k = 1; k <= +(count ?? 40); k++) {
      await p.evaluate(d => window.__rstr.app.load(d), of(k)); await p.evaluate(() => window.__rstr.idle(60000));
      const had = await p.evaluate(() => window.files); await p.tap(T('export')); await p.waitForFunction(n => window.files > n, had, { timeout: 60000 }); await p.tap(T('close')); await wait(100);
      if (k === 1 || k % 10 === 0) await say(k);
    }
  }
} finally { await b.close(); s.close(); }
