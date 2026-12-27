// Build the app, serve it, and open it on a phone or a desk with time held still (still.js). For the tests alone.
// After apcanario/rdr tests/front/app.mjs. rstr has a build, so each app that is looked at is built in a folder of its own.
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';

export const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../..');
const STILL = readFileSync(join(HERE, 'still.js'), 'utf8');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const phone = (width, height) => ({ viewport: { width, height }, isMobile: true, hasTouch: true });
// low: two rows in the panel, not four (TALL in App.tsx)
// desk: a mouse and keys on the page as a phone has it, 20 px under the desktop layout (DT-1), which has its own proof, desk.mjs
export const SCREENS = { p390: phone(390, 844), low: phone(360, 640), desk: { viewport: { width: 880, height: 800 } } };

/** from: a folder, or 'git:<commit>'. plant: { file: text => text }, a change of the app that is only in its own build. */
export async function serve(from = ROOT, plant = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'rstr-front-')), app = join(dir, 'app'), out = join(dir, 'dist'), parts = ['index.html', 'src', 'public', 'package.json', 'tsconfig.json', 'vite.config.ts']; mkdirSync(app);
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }), commit = from.slice(4);
  if (from.startsWith('git:')) try { git('cat-file', '-e', `${commit}^{tree}`); } catch { git('fetch', '--depth', '1', 'origin', commit); } // a clone with no history
  if (from.startsWith('git:')) execFileSync('tar', ['-x', '-C', app], { input: git('archive', commit, ...parts) });
  else for (const p of parts) cpSync(resolve(from, p), join(app, p), { recursive: true, filter: f => !f.endsWith(join('fonts', 'gf')) });
  for (const [file, change] of Object.entries(plant)) { const text = readFileSync(join(app, file), 'utf8'), next = change(text); if (next === text) throw new Error(`the plant in ${file} changes nothing`); writeFileSync(join(app, file), next); }
  symlinkSync(join(ROOT, 'node_modules'), join(app, 'node_modules'));
  execFileSync(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--logLevel', 'error', '--outDir', out, '--emptyOutDir'], { cwd: app, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, NODE_ENV: 'production' } }); // as it is deployed: vitest says `test`, and that build starts no worker
  // the bundle of the fonts (tools/fetch_fonts.py) is not in git: it is served from this folder, so a design draws with its real fonts and no network
  const gf = join(ROOT, 'public/fonts/gf'); if (!existsSync(join(gf, 'manifest.json'))) throw new Error('no font bundle: python3 tools/fetch_fonts.py --from npm');
  const kept = new Map(), read = path => { if (!kept.has(path)) { const [root, p] = path.startsWith('fonts/gf/') ? [gf, path.slice(9)] : [out, path], f = resolve(root, p); if (!f.startsWith(root + sep)) throw new Error('outside'); kept.set(path, readFileSync(f)); } return kept.get(path); };
  const server = createServer((req, res) => { const path = decodeURIComponent(new URL(req.url, 'http://x').pathname), file = path.startsWith('/rstr/') ? path.slice(6) || 'index.html' : ''; // the site is not at the root of its host
    try { const body = read(file); res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }); res.end(body); } catch { res.writeHead(path === '/favicon.ico' ? 204 : 404); res.end(); } });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}/rstr/`, close: () => { server.close(); rmSync(dir, { recursive: true, force: true }); } };
}

// The browser is the one of the Python playwright (requirements.txt) that the smoke run starts too: one version, no package more.
const { chromium } = await import(pathToFileURL(join(execFileSync('python3', ['-c', 'import os, playwright; print(os.path.dirname(playwright.__file__))']).toString().trim(), 'driver/package/index.mjs')).href);
// One raster thread and no partial tiles: without these a picture of the same page differs by some edge pixels.
const ARGS = ['--disable-partial-raster', '--num-raster-threads=1', '--disable-gpu', '--disable-lcd-text', '--disable-skia-runtime-opts', '--font-render-hinting=none'];
// In the cloud container this starts the browser that the GitHub runners have too, and not the container's own newer one (docs/RUN.md, 1)
const ENV = { ...process.env, CHROMIUM_HEADLESS_SHELL: 'playwright' };
// A test waits for a state. This limit ends a page that hangs, and says nothing about its speed: the machine that deploys was two times slower one night
// and three deploys were red from limits of 15 to 30 s. Each page has it, for a tap, a file, a wait; no test sets a shorter one. ms
export const HANG = 300000;
const patient = b => { const make = b.newContext.bind(b); b.newContext = async o => { const c = await make(o); c.setDefaultTimeout(HANG); c.setDefaultNavigationTimeout(HANG); return c; }; return b; };
/** A frame of the page and what it leads to is done. */
export const frame = p => p.evaluate(() => new Promise(ok => requestAnimationFrame(() => setTimeout(ok, 0))));
/** Time in the page itself: a timer that the app set before with less time has fired when this ends, on a slow machine too. */
export const later = (p, ms) => p.evaluate(n => new Promise(ok => setTimeout(ok, n)), ms);
export const browser = () => start().then(patient);
const start = () => chromium.launch({ args: ARGS, env: ENV }).catch(e => { // the nightly's job for the unit tests has no browser: there alone it is fetched
  if (!/Executable doesn't exist/.test(e.message) || process.env.GITHUB_ACTIONS !== 'true') throw e;
  execFileSync('python3', ['-m', 'playwright', 'install', '--only-shell', 'chromium'], { stdio: 'inherit' }); return chromium.launch({ args: ARGS, env: ENV }); });

// ---- files that a person brings: a photo and a logo, made here ----
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function png(w, h, at) { const raw = Buffer.alloc(h * (w * 4 + 1)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(at(x / w, y / h), y * (w * 4 + 1) + 1 + x * 4);
  const chunk = (type, body) => { const b = Buffer.concat([Buffer.from(type), body]), out = Buffer.alloc(b.length + 8); out.writeUInt32BE(body.length); b.copy(out, 4); out.writeUInt32BE((b.reduce((c, v) => CRC[(c ^ v) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0, b.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6], 8); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]); }
const hill = tint => (x, y) => { const sky = y < 0.55 + 0.12 * Math.sin(x * 9), sun = Math.hypot(x - 0.7, (y - 0.25) * 0.75) < 0.11; return sun ? [255, 240, 200, 255] : sky ? [tint, 90 + y * 160, 200 - y * 80, 255] : [60 + x * 60, 70 + (x * 40 % 1) * 40, 50, 255]; };
export const FILES = { photo: { name: 'hill.png', mimeType: 'image/png', buffer: png(900, 1200, hill(40)) }, wide: { name: 'wide.png', mimeType: 'image/png', buffer: png(1200, 700, hill(180)) },
  bad: { name: 'bad.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('this is not a picture') },
  logo: { name: 'logo.png', mimeType: 'image/png', buffer: png(340, 100, (x, y) => (Math.hypot((x - 0.15) * 3.4, y - 0.5) < 0.42 ? [228, 0, 43, 255] : x > 0.36 && x < 0.95 && y > 0.2 && y < 0.8 ? [31, 63, 191, 255] : [0, 0, 0, 0])) },
  svg: { name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 50"><circle cx="25" cy="25" r="21" fill="#e4002b"/><path d="M60 10h100v30H60z" fill="#1f3fbf"/></svg>') } };

// The app on one screen, ready, at time 1 s. saved: what the storage holds. broken, share: still.js. query: of the address. offline: the font bundle and the network are not there. media: wishes of the person.
export async function open(b, url, screen, { saved, broken = '', share, query = '', offline, media, names = {} } = {}) {
  const context = await b.newContext({ ...SCREENS[screen], serviceWorkers: 'block', ...media }), page = await context.newPage(), cdp = await context.newCDPSession(page), touch = !!SCREENS[screen].hasTouch, at = { x: 0, y: 0 }, extra = [];
  await cdp.send('Animation.enable'); await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 }); await cdp.send('Accessibility.enable');
  await page.addInitScript(`window.__names = ${JSON.stringify(names)}; window.__broken = '${broken}'; ${share ? `window.__share = '${share}';` : ''}`);
  if (saved) await page.addInitScript(`if (!localStorage.getItem('rstr.app.v1')) localStorage.setItem('rstr.app.v1', ${JSON.stringify(typeof saved === 'string' ? saved : JSON.stringify({ v: 1, ...saved }))});`);
  await page.addInitScript(STILL);
  await page.route(u => u.hostname !== '127.0.0.1' && u.protocol.startsWith('http'), r => { extra.push(['asks', r.request().url().slice(0, 120)]); return r.abort(); });
  if (offline) await page.route('**/fonts/gf/**', r => r.fulfill({ status: 404 }));
  page.on('pageerror', e => extra.push(['error', e.message])); page.on('console', m => { if (!offline && !/^Service Worker registration blocked/.test(m.text())) extra.push([m.type() === 'error' ? 'error' : 'says', m.text()]); });
  page.on('response', r => { if (r.status() >= 400 && !offline) extra.push(['error', `${r.status()} ${new URL(r.url()).pathname}`]); });
  const run = ms => page.evaluate(n => window.__still.run(n), ms), arrived = async () => { await page.evaluate(() => window.__still.frames()); await run(0); };
  const finger = (type, on = true) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: on ? [{ x: at.x, y: at.y }] : [] });
  // where: a selector, or [x, y]; part: the share of the width and the height. What lies over the place gets the tap, as with a finger
  const go = async (where, part = [0.5, 0.5]) => { if (Array.isArray(where)) [at.x, at.y] = where; else [at.x, at.y] = await page.evaluate(([s, p]) => { const el = document.querySelector(s); if (!el) throw new Error(`nothing is ${s}`); const r = el.getBoundingClientRect(); return [r.x + r.width * p[0], r.y + r.height * p[1]]; }, [where, part]); };
  const app = { page, cdp, run,
    down: async (where, part) => { await go(where, part); if (touch) await finger('touchStart'); else { await page.mouse.move(at.x, at.y); await page.mouse.down(); } await arrived(); },
    move: async (where, part) => { await go(where, part); if (touch) await finger('touchMove'); else await page.mouse.move(at.x, at.y); await arrived(); },
    up: async () => { if (touch) await finger('touchEnd', false); else await page.mouse.up(); await arrived(); },
    press: async where => { await go(where); await page.mouse.move(at.x, at.y); await page.mouse.down(); await arrived(); },
    tap: async (where, part) => { await app.down(where, part); await app.up(); }, key: async k => { await page.keyboard.press(k); await arrived(); },
    // the fingers as a list of places from the middle of the preview, at each step
    fingers: async (steps, end = true) => { const [x, y] = await page.evaluate(() => { const r = document.querySelector('[data-testid=preview-box]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      for (const [i, s] of steps.entries()) { await cdp.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: s.map(([a, c], id) => ({ x: x + a, y: y + c, id })) }); await page.evaluate(() => window.__still.frames()); }
      if (end) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await arrived(); } },
    file: async (input, f) => { await page.setInputFiles(`[data-testid=${input}]`, FILES[f] ?? f); await arrived(); },
    load: async spec => { await page.evaluate(s => window.__rstr.app.load(s), spec); await run(1000); },
    // the tree for a screen reader, a line for each thing that it stops at: the role, the name, the state; `text` is what holds it
    tree: async () => { const { nodes } = await cdp.send('Accessibility.getFullAXTree'), of = new Map(nodes.map(n => [n.nodeId, n])), out = [];
      const walk = (n, up, deep) => { const role = n.role?.value, props = (n.properties ?? []).filter(p => ['pressed', 'checked', 'selected', 'disabled', 'modal', 'hasPopup', 'live', 'valuetext'].includes(p.name) && p.value.value !== undefined && !(p.name === 'disabled' && !p.value.value)).map(p => `${p.name} ${p.value.value}`), line = `${role} "${n.name?.value ?? ''}"${n.value ? ` is ${n.value.value}` : ''}${props.length ? ` ${props.join(', ')}` : ''}`;
        const told = !n.ignored && !['InlineTextBox', 'StaticText', 'none'].includes(role) && !(role === 'generic' && !n.name?.value); if (told) out.push({ line, up, deep }); for (const k of n.childIds ?? []) if (of.has(k)) walk(of.get(k), told ? line : up, told ? deep + 1 : deep); };
      walk(nodes[0], '', 0); return out; },
    look: async () => { const got = await page.evaluate(() => window.__still.look()), count = new Map(), any = Object.values(got.out)[0].style;
      for (const { line, up } of await app.tree()) { const n = (count.get(line) ?? 0) + 1; count.set(line, n); got.out[`tree: ${line}${n > 1 ? ` (${n})` : ''}`] = { tag: 'tree', style: any, box: '', text: up }; } return got; },
    ranges: async () => ({}), state: () => page.evaluate(() => window.__still.state()), log: async () => [...await page.evaluate(() => window.__still.log()), ...extra.splice(0)],
    picture: async () => { await page.evaluate(() => window.__still.frames()); return page.screenshot(); }, close: () => context.close() };
  const ready = async () => { await run(1000); app.loaded = (await app.log()).filter(l => l[0] !== 'motion' && l[0] !== 'stored'); };
  app.reload = async () => { await page.reload({ waitUntil: 'load' }); await ready(); };
  await page.goto(url + query, { waitUntil: 'load' }); await ready();
  return app;
}
export async function pool(jobs, n, work) { // n at a time; the order of the results is that of the jobs
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const k = i++; out[k] = await work(jobs[k]); } }));
  return out;
}
