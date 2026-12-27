// RS-18, backlog/165: the edges of the photo in Vaporwave's water, read on pixels. node docs/plans/rs-18/tools/swell.mjs <what> <root|git:commit> ...
//   read <a> <b> [first] [n]  n seeds (100, from 0), three formats, text layers: each design whose photo the water hides, in both builds: the share of the photo that
//                             shows (`photo.shows`, as in rs-16 and e5), its pixels on the page, the sun, the skyline and the page over the
//                             water against the same design with no photo; and how many other designs have another Scene
//   same <a> <b> [first] [n]  kept designs (no mark, the marks before RS-16, those of RS-16), new ones with no photo, other styles: both builds, every pixel
// The pictures: docs/plans/rs-16/tools/photo.mjs sheet. The test photo is the app's own. That neither edge runs straight: tests/vapor-now.test.ts.
import { browser, pool, serve } from '../../../../tests/front/app.mjs';
const [what, A, B, first = 0, count = 100] = process.argv.slice(2), b = await browser(), PHOTO = { id: 'test-portrait', treatment: null, place: null }, FMT = ['1:1', '3:4', '9:16'];
async function app(from) {
  const s = await serve(from), ps = await Promise.all([0, 1].map(async () => { const p = await (await b.newContext({ viewport: { width: 800, height: 900 }, serviceWorkers: 'block' })).newPage(); await p.goto(s.url); await p.waitForFunction(() => window.__rstr?.app?.stage()); await p.evaluate(() => window.__rstr.photo.test('test-portrait', 3000, 4000, 7)); return p; })), free = [...ps];
  return { run: (jobs, f) => pool(jobs, 2, async j => { const p = free.pop(); try { return await p.evaluate(f, j); } finally { free.push(p); } }), close: async () => { await Promise.all(ps.map(p => p.context().close())); s.close(); } };
}
const spec = `const R = window.__rstr, s = R.specs({ styles: [j.style ?? 'vapor'], formats: [j.format], modes: [j.mode], n: 1, start: j.i, variants: 'cycle', layers: true, first: !!j.first, photo: j.photo })[0]; for (const k of j.drop ?? []) delete s.params[k];`;
const scene = new Function('j', `return (async () => { ${spec} await R.fonts.ensureSpec(s); const sc = R.scene(s), g = sc.items.filter(i => i.kind === 'graphic'), at = g.findIndex(i => i.name === 'photo'); return { band: at > 0 && g[at - 1].name === 'water' && g[at].params.role === 'band' && g[at].layer === 'back', sig: JSON.stringify(sc) }; })()`);
const pixels = new Function('j', `return (async () => { ${spec} await R.fonts.ensureSpec(s); return R.pixels(s); })()`);
const read = new Function('j', `return (async () => { ${spec} await R.fonts.ensureSpec(s); const shot = s => { const c = document.createElement('canvas'); R.render(c, s); return c.getContext('2d').getImageData(0, 0, c.width, c.height); };
  const g = R.scene(s).items.filter(i => i.kind === 'graphic' && i.layer !== 'mark'), of = n => g.find(i => i.name === n), sea = of('water').box, sun = of('sun'), city = of('city') ?? of('mountains'), r = R.photo.shows(s), a = shot(s), z = shot({ ...s, photo: null }), W = a.width;
  const kept = f => { let n = 0, same = 0; for (let y = 0; y < a.height; y++) for (let x = 0; x < W; x++) { if (!f(x, y)) continue; n++; const k = (y * W + x) * 4; if (Math.abs(a.data[k] - z.data[k]) + Math.abs(a.data[k + 1] - z.data[k + 1]) + Math.abs(a.data[k + 2] - z.data[k + 2]) < 24) same++; } return n ? same / n : null; }, at = (b, x, y) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
  return { share: r.share, px: Math.round(r.share * r.box), role: r.role, sun: sun ? kept((x, y) => at(sun.box, x, y) && Math.hypot(x - sun.params.x, y - sun.params.y) < sun.params.r) : null, city: city ? kept((x, y) => at(city.box, x, y)) : null, sky: kept((x, y) => y < sea.y - 1), rules: R.check(s).length }; })()`);
const pc = x => x === null ? '-' : (100 * x).toFixed(1) + '%';
try {
  const [a, z] = await Promise.all([app(A), app(B)]), n = +count, from = +first;
  if (what === 'read') {
    const jobs = FMT.flatMap(format => Array.from({ length: n }, (_, i) => ({ i: from + i, format, mode: (from + i) % 2 ? 'dark' : 'light', photo: PHOTO }))), [x, y] = await Promise.all([a, z].map(q => q.run(jobs, scene))), hit = jobs.filter((_, i) => x[i].band || y[i].band), both = hit.flatMap(j => ['light', 'dark'].map(mode => ({ ...j, mode })));
    const strip = s => s.sig.replaceAll('"vapor.swell":2', '').replaceAll(',}', '}'), moved = jobs.filter((_, i) => !(x[i].band || y[i].band) && strip(x[i]) !== strip(y[i]));
    const [u, v] = await Promise.all([a, z].map(q => q.run(both, read))); let less = 0, fewer = 0;
    both.forEach((j, i) => { const p = u[i], q = v[i]; less += q.share < p.share - 5e-4; fewer += q.px < p.px; console.log(`${`${j.i} ${j.format} ${j.mode}`.padEnd(15)} share ${pc(p.share)} -> ${pc(q.share)}  pixels ${p.px} -> ${q.px} (${(100 * (q.px / p.px - 1)).toFixed(0)}%)  sun ${pc(p.sun)} -> ${pc(q.sun)}  skyline ${pc(p.city)} -> ${pc(q.city)}  over the water ${pc(p.sky)} -> ${pc(q.sky)}${q.rules ? '  9.2 BROKEN' : ''}`); });
    console.log(`${jobs.length} designs, ${hit.length} with the photo in the water, each by day and by night; the photo's share is less in ${less} of ${both.length}, its pixels in ${fewer}; other designs whose Scene differs: ${moved.length} ${moved.slice(0, 5).map(j => `${j.i} ${j.format}`)}`);
  }
  if (what === 'same') {
    const jobs = Array.from({ length: n }, (_, k) => { const c = { i: from + k, format: [...FMT, 'A'][k % 4], mode: k % 8 < 4 ? 'light' : 'dark' };
      return [{ ...c, id: 'first draw, photo', first: true, photo: PHOTO }, { ...c, id: 'before RS-16, photo', drop: ['vapor.photo', 'vapor.swell'], photo: PHOTO }, { ...c, id: 'RS-16, photo', drop: ['vapor.swell'], photo: PHOTO }, { ...c, id: 'new, no photo', photo: null }, { ...c, id: 'another style, photo', style: ['swiss', 'brutal', 'pomo', 'tiles', 'bauhaus', 'destijl'][k % 6], photo: PHOTO }]; }).flat();
    // the designs of the band, as somebody kept them since RS-16
    for (const [i, format] of [[71, '9:16'], [141, '9:16'], [20, '3:4'], [69, '3:4'], [71, '3:4'], [73, '3:4'], [69, '1:1'], [73, '1:1'], [149, '1:1']]) for (const mode of ['light', 'dark']) jobs.push({ i, format, mode, id: 'RS-16, photo in the water', drop: ['vapor.swell'], photo: PHOTO });
    const [x, y] = await Promise.all([a, z].map(q => q.run(jobs, pixels))), by = {}; jobs.forEach((j, i) => { const t = by[j.id] ??= [0, 0]; t[0]++; if (x[i] !== y[i]) { t[1]++; console.log('DIFFERS', j.id, j.i, j.format, j.mode); } });
    console.log(Object.entries(by).map(([k, [n, d]]) => `${k}: ${n} pictures, ${d} differ`).join('\n'));
  }
  await Promise.all([a.close(), z.close()]);
} finally { await b.close(); }
