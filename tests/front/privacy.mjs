// The proof of the way to the privacy page (row PL-8, spec 10.1), in the browser, on a phone: node tests/front/privacy.mjs
// The app is built and served in a folder of its own, under /rstr/ as on the site, with its service worker.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { browser, later, ROOT, SCREENS, serve } from './app.mjs';
import { T } from './states.mjs';

const TEXT = readFileSync(join(ROOT, 'public/privacy.html'), 'utf8'), LINK = `${T('kept-sheet')} a`;
const s = await serve(), b = await browser(), bad = [];
const is = (what, now, want) => { const [x, y] = [now, want].map(v => JSON.stringify(v)); if (x !== y) bad.push(`${what}: ${x}, not ${y}`); };
const design = p => p.evaluate(() => JSON.stringify(window.__rstr.spec()));
/** The app is there and has drawn: the page alone can be there with no script. */
const drawn = p => p.waitForFunction(() => window.__rstr?.app?.stage() && document.querySelector('[data-testid=export]:enabled'));
const phone = async (screen, more = {}) => { const c = await b.newContext({ ...SCREENS[screen], ...more }), p = await c.newPage(); await p.goto(s.url); await drawn(p); return [c, p]; };
const right = async (what, p) => { await p.waitForLoadState(); is(`${what}: the address`, p.url(), `${s.url}privacy.html`); is(`${what}: the page`, await p.evaluate(() => fetch(location.href).then(r => r.text())), TEXT); is(`${what}: its heading`, await p.textContent('h1'), 'rstr: privacy policy'); };

const CASES = {
  // the reservation of rights (Article 4(3) of Directive (EU) 2019/790) in the head of both pages, as they are built (PV-1)
  'the reservation': async at => {
    const c = await b.newContext({ serviceWorkers: 'block' }), p = await c.newPage();
    for (const page of ['', 'privacy.html']) { await p.goto(s.url + page); is(`${at}: /${page}`, await p.evaluate(() => [...document.head.querySelectorAll('meta[name="tdm-reservation"]')].map(m => m.content)), ['1']); }
    await c.close();
  },
  // a finger finds one link with the word Privacy, and the app stays open behind the page
  ...Object.fromEntries(['p390', 'low'].map(screen => [`web page, ${screen}`, async at => {
    const [c, p] = await phone(screen, { serviceWorkers: 'block' }), was = await design(p);
    await p.tap(T('kept'));
    is(`${at}: the links of the app`, await p.evaluate(() => [...document.querySelectorAll('a')].map(a => a.innerText)), ['Privacy']);
    const box = await p.locator(LINK).boundingBox(); is(`${at}: at least 48 px`, box.width >= 48 && box.height >= 48, true);
    is(`${at}: nothing lies on another control`, await p.evaluate(q => { const r = [...document.querySelectorAll(`${q} .sheethead > *`)].map(e => e.getBoundingClientRect()); return r.every((x, i) => x.left >= 0 && x.right <= innerWidth && (!i || r[i - 1].right <= x.left)); }, T('kept-sheet')), true);
    const [page] = await Promise.all([c.waitForEvent('page'), p.tap(LINK)]);
    await right(at, page); is(`${at}: the app is where it was`, [p.url(), await design(p)], [s.url, was]); await c.close();
  }])),
  // an installed app that has one window and no tabs: the page takes the place of the app, and the browser's back brings the app again (the Android project needs its own handler for Back: docs/play/README.md, point 1)
  'one window': async at => {
    const [c, p] = await phone('p390', { serviceWorkers: 'block' });
    await p.tap(T('shuffle')); await drawn(p); await p.tap(T('keep')); const was = await design(p);
    await p.waitForFunction(d => localStorage.getItem('rstr.app.v1')?.includes(d), was);
    await p.tap(T('kept')); await p.evaluate(q => document.querySelector(q).removeAttribute('target'), LINK);
    await Promise.all([p.waitForURL(/privacy/), p.tap(LINK)]); await right(at, p);
    await p.goBack(); await drawn(p); is(`${at}: back to the design`, await design(p), was); await c.close();
  },
  // with the keys: a held Enter opens the page one time, and Enter on Close gives the focus back to Kept
  'keys': async at => {
    const [c, p] = await phone('desk', { serviceWorkers: 'block' }), on = () => p.evaluate(() => { const e = document.activeElement; return e.dataset.testid ?? e.innerText; });
    await p.click(T('kept')); is(`${at}: Kept has the focus on`, await on(), 'close');
    for (let i = 0; i < 9 && await on() !== 'Privacy'; i++) await p.keyboard.press('Shift+Tab');
    is(`${at}: Shift and Tab come to`, await on(), 'Privacy');
    const [page] = await Promise.all([c.waitForEvent('page'), (async () => { for (let i = 0; i < 4; i++) await p.keyboard.down('Enter'); await p.keyboard.up('Enter'); })()]);
    await right(at, page); await later(p, 300); is(`${at}: windows`, c.pages().length, 2);
    await p.bringToFront(); await p.focus(T('close')); await p.keyboard.press('Enter'); is(`${at}: after Close the focus is on`, await on(), 'kept'); await c.close();
  },
  // the service worker keeps the files of the app when it stores another page
  'no network after it': async at => {
    const [c, p] = await phone('p390', { serviceWorkers: 'allow' });
    await p.waitForFunction(() => !!navigator.serviceWorker.controller); await p.reload(); await drawn(p);
    const files = () => p.evaluate(async () => (await (await caches.open('rstr-app-v1')).keys()).map(r => new URL(r.url).pathname).filter(x => x.includes('/assets/')).sort()), was = await files();
    is(`${at}: files of the app are stored`, was.length > 0, true);
    await p.tap(T('kept')); const [page] = await Promise.all([c.waitForEvent('page'), p.tap(LINK)]); await right(at, page);
    await p.waitForFunction(async () => !!await (await caches.open('rstr-app-v1')).match(new URL('privacy.html', location.href).href)); await later(p, 1000);
    is(`${at}: the stored files`, await files(), was);
    await c.setOffline(true); await page.reload(); is(`${at}: the page again`, await page.textContent('h1'), 'rstr: privacy policy');
    await p.reload(); is(`${at}: the app starts`, await p.evaluate(() => !!window.__rstr), true); await c.close();
  },
};
await Promise.all(Object.entries(CASES).map(([name, go]) => go(name).catch(e => bad.push(`${name}: ${e.message}`))));
await b.close(); s.close();
console.log(bad.length ? bad.join('\n') : `ALL RIGHT; ${Object.keys(CASES).length} cases`); process.exit(bad.length ? 1 : 0);
