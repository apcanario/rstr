// RS-16, backlog/163: a photo in Vaporwave, read on pixels. node docs/plans/rs-16/tools/photo.mjs <what> <root|git:commit> ...
//   one <from>                the design of the nightly check (layout seed 3959981714, 9:16), by day and by night
//   why <from>                the same design with one graphic after the other taken out: what hides the photo
//   share <from> [n] [out]    n seeds (180; or a list i:format:mode,...) in three formats, text layers: one line of JSON for each design
//   diff <a> <b>              two outputs of `share`: what differs between them, and where the photo shows less than the Scene says
//   moved <from> [first] [n]  n seeds from `first`, four formats, text layers and none, the same build with the key of RS-16 and without: which Scenes differ, on pixels
//   same <from> [n] [out]     one hash of each picture: first draws, new designs with no photo, kept second draws with one, other styles
//   sheet <a> <b> <out.jpg> <photo.png> <i:format:mode>...   before over after, with a real photo
//                             (tools/media/coffee.png: the coffee cup of scikit-image's sample data, CC0)
// `share`: the share of the photo's box that shows (`photo.shows`, as the smoke part e5 reads it). `sun`, `city`: of the sun's
// disc over the horizon and of the skyline's box, the share of the pixels that are as in the same design with no photo
// (read only where there is water).
import { createHash } from 'node:crypto'; import { readFileSync, writeFileSync } from 'node:fs';
import { browser, pool, serve } from '../../../../tests/front/app.mjs';
const [what, ...arg] = process.argv.slice(2), FMT = ['1:1', '3:4', '9:16'], PHOTO = { id: 'test-portrait', treatment: null, place: null }, lines = f => readFileSync(f, 'utf8').trim().split('\n').map(l => JSON.parse(l));
if (what === 'diff') {
  const [a, b] = arg.map(lines), pc = x => x === null || x === undefined ? '-' : Math.round(x * 100) + '%', of = new Map(b.map(r => [r.at, r])); let n = 0;
  for (const x of a) { const y = of.get(x.at); if (!y || x.hash === y.hash) continue; n++; console.log(`${x.at.padEnd(14)} ${x.frame.padEnd(6)} ${x.role.padEnd(6)} -> ${y.role.padEnd(6)} photo ${pc(x.share)} -> ${pc(y.share)} (Scene ${pc(x.scene)} -> ${pc(y.scene)})  sun ${pc(x.sun)} -> ${pc(y.sun)}  skyline ${pc(x.city)} -> ${pc(y.city)}`); }
  const low = l => l.filter(r => r.scene >= 0.35 && r.share < 0.35).map(r => `${r.at} ${r.frame} ${r.role} ${pc(r.share)}`);
  console.log(`${a.length} designs, ${n} differ, ${a.filter(x => of.get(x.at)?.hash === x.hash).length} the same in every pixel\nunder 35% where the Scene says more: before ${low(a).length} (${low(a).join('; ')}), after ${low(b).length} (${low(b).join('; ')})`); process.exit();
}
const REAL = what === 'sheet' ? readFileSync(arg[3]).toString('base64') : '', b = await browser();
/** The app of a commit on four pages. A real photo comes in through the hook that makes the test photos. */
async function app(from, real) {
  const s = await serve(from, real ? { 'src/api.ts': t => t.replace('const [gw, gh] = gridSize(w, h);', "if (id === 'real') { const p = await decodePhoto(id, await (await fetch((window as unknown as { real: string }).real)).blob()); registerPhoto({ ...p, held: true }); return { id, w: p.w, h: p.h }; }\n        const [gw, gh] = gridSize(w, h);") } : {});
  const ps = await Promise.all([0, 1, 2, 3].map(async () => { const p = await (await b.newContext({ viewport: { width: 800, height: 900 }, serviceWorkers: 'block' })).newPage(); await p.goto(s.url); await p.waitForFunction(() => window.__rstr?.app?.stage());
    await p.evaluate(async real => { const R = window.__rstr; await R.photo.test('test-portrait', 3000, 4000, 7); if (real) { window.real = 'data:image/png;base64,' + real; await R.photo.test('real'); }
      window.specOf = async (i, format, mode, o = {}) => { const s = R.specs({ styles: ['vapor'], formats: [format], modes: [mode], n: 1, start: i, variants: 'cycle', layers: true, ...o })[0]; await R.fonts.ensureSpec(s); return s; };
      window.drawn = s => { const c = document.createElement('canvas'); R.render(c, s); return c.getContext('2d').getImageData(0, 0, c.width, c.height); };
      window.sig = s => { const items = R.scene(s).items, g = items.filter(i => i.kind === 'graphic' && i.layer !== 'mark'); return { items, ph: g.find(i => i.name === 'photo'), sun: g.find(i => i.name === 'sun'), city: g.find(i => i.name === 'city' || i.name === 'mountains') }; }; }, real); return p; })), free = [...ps];
  return { run: (jobs, f) => pool(jobs, 4, async j => { const p = free.pop(); try { return await p.evaluate(f, j); } finally { free.push(p); } }), close: async () => { await Promise.all(ps.map(p => p.context().close())); s.close(); } };
}
const jobsOf = l => l.map(x => { const m = x.match(/^(\d+):(.+):(light|dark)$/); return { i: +m[1], format: m[2], mode: m[3], photo: PHOTO }; });
const read = async ({ i, format, mode, photo }) => { const R = window.__rstr, s = await window.specOf(i, format, mode, { photo }), sc = R.scene(s), { items, ph, ...g } = window.sig(s), sea = items.some(x => x.name === 'water'), { sun, city } = sea ? g : {}, r = R.photo.shows(s) ?? {}, a = window.drawn(s), z = sea ? window.drawn({ ...s, photo: null }) : null, W = a.width;
  const kept = f => { let n = 0, same = 0; for (let y = 0; y < a.height; y++) for (let x = 0; x < W; x++) { if (!f(x, y)) continue; n++; const k = (y * W + x) * 4; if (Math.abs(a.data[k] - z.data[k]) + Math.abs(a.data[k + 1] - z.data[k + 1]) + Math.abs(a.data[k + 2] - z.data[k + 2]) < 24) same++; } return n ? same / n : null; };
  const at = (b, x, y) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
  return { at: `${i} ${format} ${mode}`, seed: s.seeds.layout, frame: sc.frame, role: String(ph?.params.role), box: ph && Object.values(ph.box).map(Math.round), share: r.share, scene: r.scene, sun: sun ? kept((x, y) => at(sun.box, x, y) && Math.hypot(x - sun.params.x, y - sun.params.y) < sun.params.r) : null, city: city ? kept((x, y) => at(city.box, x, y)) : null, hash: [...new Uint8Array(await crypto.subtle.digest('SHA-256', a.data))].slice(0, 6).map(x => x.toString(16).padStart(2, '0')).join('') }; };
try {
  if (what === 'one') { const A = await app(arg[0]); for (const r of await A.run(['light', 'dark'].map(mode => ({ i: 71, format: '9:16', mode, photo: PHOTO })), read)) console.log(JSON.stringify(r)); await A.close(); }
  if (what === 'why') { const A = await app(arg[0]);
    console.log((await A.run([0], async () => { const R = window.__rstr, photo = { id: 'test-portrait', treatment: null, place: null }, out = [], s = await window.specOf(71, '9:16', 'light', { photo }), { items, ph } = window.sig(s), names = [...new Set(items.slice(items.findIndex(i => i.name === 'photo') + 1).filter(i => i.kind === 'graphic' && i.layer !== 'mark').map(i => i.name))], all = R.elements('vapor');
      const w = items.find(i => i.name === 'water'); out.push(`all in: ${JSON.stringify(R.photo.shows(s))}; the water has ${(100 * w.box.h / ph.box.h).toFixed(0)}% of the page`);
      for (const n of names) { const x = { ...s, pick: { ...s.pick, elements: all.filter(e => e !== n) } }; const r = R.photo.shows(x), l = window.sig(x).items; out.push(`no ${n}: ${JSON.stringify(r)}; in it now: ${[...new Set(l.filter(i => i.kind === 'graphic').map(i => i.name))].join(' ')}`); }
      return out.join('\n'); }))[0]); await A.close(); }
  if (what === 'share') { const A = await app(arg[0]), some = arg[1]?.includes(':'), n = +(arg[1] ?? 180), l = await A.run(some ? jobsOf(arg[1].split(',')) : FMT.flatMap(format => Array.from({ length: n }, (_, i) => ({ i, format, mode: i % 2 ? 'dark' : 'light', photo: PHOTO }))), read); await A.close(); const t = l.map(r => JSON.stringify(r)).join('\n') + '\n'; arg[2] ? writeFileSync(arg[2], t) : process.stdout.write(t); }
  if (what === 'moved') {
    const A = await app(arg[0]), first = +(arg[1] ?? 200), n = +(arg[2] ?? 100), jobs = [...FMT, 'A'].flatMap(format => [true, false].flatMap(layers => Array.from({ length: Math.ceil(n / 5) }, (_, k) => ({ i: first + k * 5, n: Math.min(5, n - k * 5), format, layers, photo: PHOTO }))));
    const got = (await A.run(jobs, async j => { const R = window.__rstr, out = [], shot = s => { const r = R.photo.shows(s); return `${r.role} ${Math.round(r.share * 100)}% (Scene ${Math.round(r.scene * 100)}%)`; };
      for (let i = j.i; i < j.i + j.n; i++) { const s = await window.specOf(i, j.format, i % 2 ? 'dark' : 'light', { photo: j.photo, layers: j.layers }), { 'vapor.photo': _, ...params } = s.params, was = { ...s, params }, x = R.scene(was), y = R.scene(s);
        out.push(JSON.stringify(x) === JSON.stringify(y) ? '' : `${i} ${j.format} ${j.layers ? 'layers' : 'slots'} ${y.frame}: ${shot(was)} -> ${shot(s)}; 9.2 ${R.check(s).length ? 'BROKEN' : 'holds'}`); } return out; })).flat(); await A.close();
    console.log(got.filter(Boolean).join('\n') + `\n${got.length} designs, ${got.filter(Boolean).length} move`); }
  if (what === 'same') {
    const OLD = { 'vapor.layout': 2, 'vapor.colour': 2, 'vapor.type': 2, 'draw.layout': 2, 'draw.paper': 2 }, n = +(arg[1] ?? 60), A = await app(arg[0]), jobs = [];
    for (let i = 0; i < n; i++) { const c = { i: 1000 + i, format: [...FMT, 'A'][i % 4], mode: i % 8 < 4 ? 'light' : 'dark' };
      jobs.push({ ...c, id: 'first draw, photo', o: { first: true, photo: PHOTO } }, { ...c, id: 'second draw, no photo', o: {} }, { ...c, id: 'kept second draw, photo', o: { photo: PHOTO }, params: OLD }, { ...c, id: 'another style, photo', o: { photo: PHOTO, styles: [['swiss', 'brutal', 'pomo', 'tiles', 'bauhaus', 'destijl'][i % 6]] } }); }
    // the designs that the fault hits, as somebody kept them
    for (const [i, format] of [[71, '9:16'], ...(process.env.HIT ?? '').split(',').filter(Boolean).map(x => { const [a, ...f] = x.split(':'); return [+a, f.join(':')]; })]) for (const mode of ['light', 'dark']) jobs.push({ i, format, mode, id: 'kept, hit by the fault', o: { photo: PHOTO }, params: OLD });
    const got = await A.run(jobs, async j => { const s = await window.specOf(j.i, j.format, j.mode, j.o); return window.__rstr.pixels(j.params ? { ...s, params: j.params } : s); }); await A.close();
    const t = jobs.map((j, k) => `${j.id} ${j.i} ${j.format} ${j.mode}: ${got[k]}`).join('\n') + '\n'; if (arg[2]) writeFileSync(arg[2], t); console.log(`${jobs.length} pictures: ${createHash('sha256').update(t).digest('hex').slice(0, 16)}`);
  }
  if (what === 'sheet') {
    const jobs = jobsOf(arg.slice(4)).map(j => ({ ...j, photo: { ...PHOTO, id: 'real', treatment: process.env.TREAT ?? null } })), rows = [];
    for (const from of arg.slice(0, 2)) { const A = await app(from, REAL); rows.push(await A.run(jobs, async j => { const R = window.__rstr, s = await window.specOf(j.i, j.format, j.mode, { photo: j.photo }), r = R.photo.shows(s), c = document.createElement('canvas'); R.render(c, s); return { url: c.toDataURL('image/jpeg', 0.92), w: c.width / c.height, t: `${r.role}, ${Math.round(r.share * 100)}% shows` }; })); await A.close(); }
    const p = await (await b.newContext({ viewport: { width: 400, height: 300 }, deviceScaleFactor: 2 })).newPage(), H = +(process.env.H ?? 420);
    await p.setContent(`<body style="margin:0;background:#0a0a0c;color:#eee;font:13px sans-serif;width:max-content">${rows.map((r, k) => `<div style="display:flex;gap:12px;padding:10px">${r.map((x, i) => `<div style="width:${Math.max(280, Math.round(H * x.w))}px"><div style="padding:4px 0;color:#f4a261">${k ? 'after' : 'before'} · seed ${jobs[i].i}, ${jobs[i].format}, ${jobs[i].mode === 'dark' ? 'night' : 'day'} · ${x.t}</div><img src="${x.url}" style="display:block;height:${H}px;width:${Math.round(H * x.w)}px"></div>`).join('')}</div>`).join('')}`);
    await p.waitForFunction(() => [...document.images].every(i => i.complete && i.naturalWidth)); await (await p.$('body')).screenshot({ path: arg[2], type: 'jpeg', quality: 86 });
  }
} finally { await b.close(); }
