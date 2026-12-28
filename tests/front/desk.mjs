// The proof of the desktop layout (row DT-1, spec 10.1), in the browser, with a mouse and with the keys: node tests/front/desk.mjs
//   node tests/front/desk.mjs plant    faults put in the app: each one must be found
//   --shots <dir>  pictures of each window    --only <name>  the cases whose name begins so    --wait <ms>  a shorter limit, for a person who looks for a fault
// What the page is under 900 px, front.mjs holds: its desk is 880 px wide.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { availableParallelism } from 'node:os';
import { browser, FILES, later, pool, ROOT, serve } from './app.mjs';
import { design, T } from './states.mjs';

const args = process.argv.slice(2), opt = k => args.includes(k) && args[args.indexOf(k) + 1], shots = opt('--shots'), only = opt('--only'), wait = Number(opt('--wait')), b = await browser();
if (shots) mkdirSync(shots, { recursive: true });
const WINDOWS = [[1024, 768], [1440, 900], [1920, 1080], [1024, 600]], tabOf = t => `[data-tab=${t}]`;

/** What is wrong with the page as it stands: each line is a fault. */
const faults = p => p.evaluate(() => {
  const out = [], seen = new Set(), say = t => { if (!seen.has(t)) { seen.add(t); out.push(t); } }, dialog = document.querySelector('dialog[open]'), root = dialog ?? document.querySelector('.app');
  const name = e => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')} "${(e.dataset.fit ?? e.getAttribute('aria-label') ?? e.textContent).slice(0, 30)}"`, box = e => e.getBoundingClientRect(), there = e => e.checkVisibility() && box(e).width > 0;
  const inside = (e, o, what) => { const r = box(e), q = box(o); if (r.left < q.left - 0.5 || r.right > q.right + 0.5 || r.top < q.top - 0.5 || r.bottom > q.bottom + 0.5) say(`${name(e)} comes out of ${what}`); };
  for (const e of root.querySelectorAll('*')) {
    if (!there(e)) continue;
    const says = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || e.matches('input:not([type=range], [type=color], [type=file]), textarea');
    if (says && parseFloat(getComputedStyle(e).fontSize) < 14) say(`${name(e)}: text of ${getComputedStyle(e).fontSize}`);
    // a name of a design or a file can be longer than any key; a word of the app is there whole
    if (e.dataset.fit && e.scrollHeight > e.clientHeight + 3) say(`${name(e)}: ${e.scrollHeight} px of text in ${e.clientHeight} px`);
    if (e.dataset.fit && e.textContent.endsWith('…') && !e.dataset.fit.endsWith('…') && !e.matches('.val, .value, .hint, .offer .name')) say(`${name(e)}: cut to "${e.textContent}"`);
  }
  const keys = [...root.querySelectorAll('button, .field, .focuspad, a')].filter(there);
  for (const e of keys) {
    const r = box(e), panel = e.closest('.panel'); if (r.width < 48 || r.height < 47.5) say(`${name(e)}: ${Math.round(r.width)} x ${Math.round(r.height)} px`);
    inside(e, panel ?? root, panel ? 'the panel' : 'the page');
  }
  for (const e of root.querySelectorAll('.tile .words, .lock > *, .offer .name, .seg button .fit, .swatch .name')) if (there(e)) inside(e, e.closest('button, .swatch'), 'its key');
  keys.forEach((e, i) => { const r = box(e); for (const f of keys.slice(i + 1)) { const q = box(f); if (!e.contains(f) && r.left < q.right - 0.5 && q.left < r.right - 0.5 && r.top < q.bottom - 0.5 && q.top < r.bottom - 0.5) say(`${name(e)} lies on ${name(f)}`); } });
  const d = document.documentElement; if (d.scrollWidth > innerWidth || d.scrollHeight > innerHeight) say('the page scrolls');
  // the poster: as large as the stage lets it, on the left, and nothing over it but the button that opens it
  const st = box(document.querySelector('.stage')), c = document.querySelector('.stage canvas'), r = box(c), M = 12, near = (a, z) => Math.abs(a - z) < 0.6;
  if (!near(st.left, M) || !near(st.top, M) || !near(innerHeight - st.bottom, M)) say('the stage does not have its 12 px at the left, above and below');
  if (!near(r.height, st.height - 24) && !near(r.width, st.width - 24) && r.height < c.height) say(`the poster is ${Math.round(r.width)} x ${Math.round(r.height)} in a stage of ${Math.round(st.width)} x ${Math.round(st.height)}`);
  const parts = [...document.querySelectorAll('.app > header, .app > .seg, .locks, .tabs, .panel, .actions')], col = parts.map(box);
  if (parts.map(e => e.localName === 'header' ? 'header' : e.classList[0]).join() !== 'header,seg,locks,tabs,panel,actions' || col.some((q, i) => !near(q.left, st.right + M) || !near(innerWidth - q.right, M) || (i && q.top < col[i - 1].bottom))) say('the controls are not one column of one width, in their order');
  if (dialog && !dialog.classList.contains('preview') && (box(dialog).left < st.right || !near(innerWidth - box(dialog).right, M))) say('the sheet is not in the column');
  return out;
});

async function proof(from = ROOT, plant = {}, quick = false) {
  const s = await serve(from, plant), bad = [], is = (what, now, want) => { const [x, y] = [now, want].map(v => JSON.stringify(v)); if (x !== y) bad.push(`${what}: ${x}, not ${y}`); };
  const settled = async p => { await p.waitForFunction(() => window.__rstr?.app?.stage() && document.querySelector('[data-testid=export]:enabled')); await p.evaluate(() => window.__rstr.app.idle?.()); };
  const open = async (w, h, spec = design(5), more = {}, hand = {}) => { const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', ...hand }), p = await c.newPage(); if (wait) p.setDefaultTimeout(wait); p.on('pageerror', e => bad.push(`error: ${e.message}`)); 
    await p.addInitScript(v => { if (!localStorage.getItem('rstr.app.v1')) localStorage.setItem('rstr.app.v1', v); }, JSON.stringify({ v: 1, spec, ...more })); await p.goto(s.url); await settled(p); return [c, p]; };
  // every page of every tab
  const tabs = async (p, mode, look) => { for (const t of await p.$$eval('.tabs [data-tab]', l => l.map(e => e.dataset.tab))) { await p.click(tabOf(t));
    for (let i = 0, n = 1; i < n; i++) { n = await p.evaluate(() => Number(document.querySelector('.chips .step')?.dataset.pages ?? (document.querySelectorAll('.chips .chip').length || 1)));
      if (i) await p.click(n === 2 ? '.chips [data-chip="1"]' : '.chips .step'); await look(`${mode}-${t}${i ? `-${i + 1}` : ''}`); } } };
  const photo = async p => { await p.setInputFiles(T('photo-input'), FILES.photo); await until(p, () => !!window.__rstr.spec().photo); await settled(p); };
  const state = p => p.evaluate(() => window.__rstr.app.state()), view = p => p.evaluate(() => window.__rstr.app.preview?.state()), until = (p, f, a) => p.waitForFunction(f, a);

  const looks = WINDOWS.map(([w, h]) => [`${w} x ${h}`, async at => {
    const [c, p] = await open(w, h), look = async what => { await later(p, 60); if (shots) { await later(p, 1500); await p.screenshot({ path: join(shots, `${w}x${h}-${what}.png`) }); } for (const f of await faults(p)) bad.push(`${at}, ${what}: ${f}`); };
    await tabs(p, 'simple', look); await p.click(T('keep')); await p.click(T('advanced')); await photo(p); await tabs(p, 'advanced', look);
    for (const f of ['1:1', '9:16', 'A']) { await p.click(`[data-format="${f}"]`); await settled(p); await look(`format-${f.replace(':', '')}`); }
    await p.click(T('export')); await look('export'); await p.click('[data-size=print]'); await look('export-print'); await p.click(T('close'));
    await p.click(T('kept')); await look('kept'); await p.click(T('close'));
    await c.close();
  }]);

  const CASES = { ...Object.fromEntries(quick ? [looks[0]] : looks),
    // the rows of Advanced are those of the style: each style, on the least window with a photo and in the largest without one
    ...(quick ? {} : Object.fromEntries(['brutal', 'pomo', 'vapor', 'tiles', 'bauhaus', 'destijl', 'constructivist', 'artdeco', 'punk'].map((style, i) => [`style ${style}`, async at => {
      const [w, h] = WINDOWS[i % 2 ? 0 : 3], [c, p] = await open(w, h, design(7 + i, { style }), { advanced: true }), look = async what => { await later(p, 40); for (const f of await faults(p)) bad.push(`${at}, ${what}: ${f}`); };
      await photo(p); await tabs(p, 'advanced', look); await c.close();
    }]))),
    // what a finger holds, drags, pinches and swipes, by the mouse
    'the mouse': async at => {
      const [c, p] = await open(1440, 900), mid = async (q, x = 0.5, y = 0.5) => { const r = await p.locator(q).boundingBox(); return [r.x + r.width * x, r.y + r.height * y]; };
      const drag = async (from, to) => { await p.mouse.move(...from); await p.mouse.down(); await p.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2); await p.mouse.move(...to); await p.mouse.up(); };
      await p.click(T('keep')); await until(p, () => window.__rstr.app.state().kept.length === 1); await p.click(T('kept'));
      await p.mouse.move(...await mid('[data-kept="0"]')); await p.mouse.down({ button: 'right' }); await later(p, 900); await p.mouse.up({ button: 'right' }); is(`${at}: the right button deletes nothing`, (await state(p)).kept.length, 1);
      await p.mouse.down(); await until(p, () => window.__rstr.app.state().kept.length === 0); await p.mouse.up();
      is(`${at}: a hold in Kept deletes the design`, (await state(p)).kept.length, 0); await p.click(T('close'));
      // a click on the poster opens it; the wheel zooms at the pointer, a drag moves it
      await p.click(T('stage')); await p.locator(T('preview')).waitFor(); const box = T('preview-box');
      is(`${at}: the hint`, await p.textContent(T('preview-hint')), 'Drag or arrow keys to shuffle · wheel or + to zoom');
      const spot = await mid(T('preview-base'), 0.25, 0.25), under = v => [(spot[0] - v.tx) / v.zoom, (spot[1] - v.ty) / v.zoom]; await p.mouse.move(...spot); const turn = async (n, to) => { await p.evaluate(() => { window.__turns = 0; window.__heard ??= addEventListener('wheel', e => { window.__turns -= e.deltaY / 100; }) ?? true; }); for (let i = 0; i < n; i++) await p.mouse.wheel(0, -100);
        await until(p, x => window.__turns >= x, n); await later(p, 50); if ((await view(p)).zoom === 1) throw new Error('the wheel zooms nothing'); await until(p, z => { const v = window.__rstr.app.preview.state(); return v.zoom > z && v.sharp?.shown; }, to); };
      // (while the picture is smaller than the window it stands in its middle, as with two fingers)
      await turn(5, 2.6); const v0 = await view(p); await turn(1, 3.1); const v1 = await view(p);
      is(`${at}: the wheel keeps the place under the pointer`, under(v1).map((x, i) => Math.abs(x - under(v0)[i]) < 2), [true, true]);
      const m = await mid(box); await drag(m, [m[0] - 120, m[1] - 90]); const v2 = await view(p); is(`${at}: a drag moves the picture`, [Math.round(v2.tx - v1.tx), Math.round(v2.ty - v1.ty)], [-120, -90]);
      for (let i = 0; i < 12; i++) await p.mouse.wheel(0, 100); await until(p, () => window.__rstr.app.preview.state().zoom === 1);
      const seeds = async () => JSON.stringify((await state(p)).spec.seeds), was = await seeds();
      await p.mouse.move(...m); await p.mouse.down({ button: 'right' }); await p.mouse.move(m[0] - 400, m[1]); await p.mouse.up({ button: 'right' }); await later(p, 100); is(`${at}: the right button is no swipe`, await seeds(), was);
      await drag(m, [m[0] - 400, m[1]]); await until(p, x => JSON.stringify(window.__rstr.spec().seeds) !== x, was); await drag(m, [m[0] + 400, m[1]]); await until(p, x => JSON.stringify(window.__rstr.spec().seeds) === x, was);
      await p.click(T('preview-close'));
      // the focus of a photo, a range, and a pointer over a key, which says nothing (no hover states)
      await later(p, 600); // Close stood over Advanced, and the app does not take a second tap at the place of the first for half a second
      await p.click(T('advanced')); await p.click('[data-style=tiles]'); await settled(p); await photo(p); await p.click(tabOf('photo'));
      const pad = T('photo-focus'); for (let i = 0; i < 6 && !await p.locator(pad).count(); i++) await p.click('.chips button:last-child');
      const focus = async () => JSON.stringify((await state(p)).spec.photo?.focus ?? null), f0 = await focus(); await drag(await mid(pad), await mid(pad, 0.55, 0.3)); is(`${at}: a drag on Focus sets the point`, await focus() !== f0, true);
      const bg = q => p.locator(q).evaluate(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor, s.boxShadow]; }), k0 = await bg(tabOf('style')); await p.hover(tabOf('style')); is(`${at}: a pointer over a tab changes nothing`, await bg(tabOf('style')), k0);
      await p.click(tabOf('style')); await p.click('[data-style=swiss]'); await settled(p); await p.click(tabOf('type')); const range = '.ranged .range >> nth=0', r = await mid(range, 0.5), old = JSON.stringify(await p.evaluate(() => window.__rstr.spec())); await drag(r, await mid(range, 0.2)); is(`${at}: a drag on a range sets it`, JSON.stringify(await p.evaluate(() => window.__rstr.spec())) !== old, true);
      await c.close();
    },
    // the keys: Tab goes as the eye does, and the preview hears the arrows, + - 0 and Escape
    'the keys': async at => {
      const [c, p] = await open(1440, 900), on = () => p.evaluate(() => { const e = document.activeElement, d = e.dataset; return d.testid ?? (d.tab && `tab ${d.tab}`) ?? (d.lock && `lock ${d.lock}`) ?? (d.format && `format ${d.format}`) ?? (d.mood && `mood ${d.mood}`) ?? (d.energy && `energy ${d.energy}`) ?? e.tagName; }), path = [];
      await p.focus(T('seed')); for (let i = 0; i < 16; i++) { path.push(await on()); await p.keyboard.press('Tab'); }
      is(`${at}: the way of Tab`, path, ['seed', 'kept', 'advanced', 'expand', 'format 3:4', 'lock layout', 'lock colour', 'lock graphic', 'lock type', 'tab mood', 'mood clean', 'energy soft', 'shuffle', 'keep', 'export', path[15]]);
      await p.focus(tabOf('mood')); await p.keyboard.press('ArrowRight'); is(`${at}: the arrow on the tabs`, [await on(), await p.locator('.panel .field').count()], ['tab text', 3]);
      await p.focus(T('expand')); await p.keyboard.press('Enter'); await p.locator(T('preview')).waitFor();
      const seeds = () => p.evaluate(() => JSON.stringify(window.__rstr.spec().seeds)), s0 = await seeds(); await p.keyboard.press('ArrowRight'); await until(p, x => JSON.stringify(window.__rstr.spec().seeds) !== x, s0); await p.keyboard.press('ArrowLeft'); is(`${at}: the left arrow is Back`, await seeds(), s0);
      const zoom = () => p.textContent(T('preview-zoom')); await p.keyboard.press('+'); await p.keyboard.press('+'); is(`${at}: +`, await zoom(), '2x'); const y = (await view(p)).ty; await p.keyboard.press('ArrowDown'); is(`${at}: the arrow moves the view`, (await view(p)).ty < y, true); is(`${at}: and not the design`, await seeds(), s0);
      await p.keyboard.press('-'); is(`${at}: -`, await zoom(), '1.5x'); await p.keyboard.press('0'); is(`${at}: 0`, await zoom(), '1x');
      await p.keyboard.press('Escape'); await p.locator(T('preview')).waitFor({ state: 'detached' }); is(`${at}: the focus after Escape`, await on(), 'expand');
      const back = () => p.evaluate(() => window.__rstr.app.state().back.length), n0 = await back(); await p.focus(T('shuffle')); for (let i = 0; i < 5; i++) await p.keyboard.down('Enter'); await p.keyboard.up('Enter'); await later(p, 100); is(`${at}: a held Enter is one Shuffle`, await back() - n0, 1);
      await p.focus(T('kept')); await p.keyboard.press('Enter'); await p.locator(T('kept-sheet')).waitFor(); await p.keyboard.press('Escape'); await p.locator(T('kept-sheet')).waitFor({ state: 'detached' }); is(`${at}: the focus after Kept`, await on(), 'kept'); await c.close();
    },
    // a tablet has the layout and the words of fingers
    'a tablet': async at => { const [c, p] = await open(1180, 820, design(5), {}, { isMobile: true, hasTouch: true }); await p.tap(T('expand')); is(`${at}: the hint`, await p.textContent(T('preview-hint')), 'Swipe to shuffle · pinch to zoom'); await p.tap(T('preview-close')); for (const f of await faults(p)) bad.push(`${at}: ${f}`); await c.close(); },
    // the edge: 899 px, and a phone on its side, have the page of the phone; the window can go over the edge and back
    'the edge': async at => {
      const [c, p] = await open(899, 800), order = () => p.evaluate(() => [...document.querySelectorAll('.stage, .panel, .actions, .tabs')].map(e => e.classList[0]).join()), phone = 'stage,panel,actions,tabs';
      is(`${at}: 899`, await order(), phone); await p.setViewportSize({ width: 956, height: 440 }); await later(p, 100); is(`${at}: a phone on its side`, await order(), phone);
      await p.setViewportSize({ width: 900, height: 800 }); await until(p, () => document.querySelector('.tabs').getBoundingClientRect().bottom < document.querySelector('.panel').getBoundingClientRect().top); for (const f of await faults(p)) bad.push(`${at}, 900: ${f}`);
      // a larger window has larger pictures on the tiles, with no other touch
      const wide = () => p.evaluate(() => document.querySelector('[data-mood=clean] canvas').width); await until(p, () => [...document.querySelectorAll('[data-mood] canvas')].every(e => e.width !== 300)); const small = await wide(); await p.setViewportSize({ width: 1920, height: 1080 }); await until(p, x => document.querySelector('[data-mood=clean] canvas').width > x * 1.2, small);
      await p.setViewportSize({ width: 899, height: 800 }); await later(p, 100); is(`${at}: 899 again`, await order(), phone); await c.close();
    },
  };
  await pool(Object.entries(CASES).filter(([name]) => !only || name.startsWith(only)), availableParallelism(), ([name, go]) => go(name).catch(e => bad.push(`${name}: ${e.message.split('\n')[0]} ${e.stack.match(/desk\.mjs:\d+:\d+/g)?.join(' ') ?? ''}`)));
  s.close(); return { bad, n: Object.keys(CASES).length };
}

const css = (a, z) => ({ 'src/app/app.css': t => t.replace(a, z) });
/** The fault, and what the proof must say of it: another fault that it finds is no answer. */
const PLANTS = [
  ['a caption of 13 px', /text of 13px/, css('.captioned .logofrom .cap { font-size: 14px', '.captioned .logofrom .cap { font-size: 13px')],
  ['a label that shrinks under 14 px', /val "[^]*text of \d+(\.\d+)?px/, { 'src/app/fit.ts': t => t.replace('onDesk() ? DESK_TEXT : 0', '0') }],
  ['a label of three lines in a key of two', /px of text in/, { 'src/app/fit.ts': t => t.replace('el.scrollHeight > high ||', '') }],
  ['the tabs under the panel', /not one column of one width, in their order/, { 'src/app/App.tsx': t => t.replace('{desk && tabBar}', '').replace('{!desk && tabBar}', '{tabBar}') }],
  ['more on the right than on the left', /not one column of one width/, css('calc(12px + env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) calc', 'calc(20px + env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) calc')],
  ['the wheel does nothing', /^the mouse: the wheel zooms nothing/, { 'src/app/Preview.tsx': t => t.replace(' onWheel={onWheel}', '') }],
  ['a hover rule for a mouse', /a pointer over a tab changes nothing/, css('/* The desktop layout (DT-1)', '.tabs button:hover { color: #fff !important; }\n/* The desktop layout (DT-1)')],
  ['a phone on its side has it too', /a phone on its side:/, { 'src/app/desk.ts': t => t.replace(' and (min-height: 600px)', '') }],
];
let code = 0;
if (args[0] === 'plant') { const got = await pool(PLANTS, 2, async ([name, see, files]) => [name, (await proof(ROOT, files, true)).bad.filter(l => see.test(l))]); for (const [name, bad] of got) { console.log(bad.length ? `found: ${name}: ${bad[0]}` : `NOT FOUND: ${name}`); if (!bad.length) code = 1; } }
else { const { bad, n } = await proof(); console.log(bad.length ? bad.join('\n') : `ALL RIGHT; ${n} cases`); code = bad.length ? 1 : 0; }
await b.close(); process.exit(code);
