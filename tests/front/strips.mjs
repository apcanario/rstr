// An export in strips, in real time (the held clock of still.js cannot run it: the stream of the PNG waits for the timer between two strips).
// The photo is removed while the file is made: the file must be, byte for byte, the one that is made when nobody touches the page.
//   node tests/front/strips.mjs [a folder, or git:<commit>]
import { createHash } from 'node:crypto';
import { browser, FILES, ROOT, serve } from './app.mjs';
import { D, design, T } from './states.mjs';

const b = await browser(), s = await serve(process.argv[2] ?? ROOT);
async function file(touch) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), p = await c.newPage();
  await p.addInitScript(x => localStorage.setItem('rstr.app.v1', x), JSON.stringify({ v: 1, spec: design(5, { format: '9:16' }) }));
  await p.addInitScript(() => { const make = URL.createObjectURL; URL.createObjectURL = o => { if (o instanceof File) window.__file = o; return make.call(URL, o); }; });
  await p.goto(`${s.url}?maxpx=16777216`); await p.waitForFunction(() => window.__rstr?.app?.stage()); await p.tap(D('tab', 'photo')); await p.setInputFiles('[data-testid=photo-input]', FILES.photo);
  await p.waitForSelector('[data-testid=photo-remove]:not(:disabled)'); await p.evaluate(() => window.__rstr.idle());
  await p.tap(T('export')); await p.tap(D('kind', 'png')); await p.tap(D('size', '3x')); await p.tap(T('save'));
  // the first strips are made; a person closes the sheet and removes the photo
  if (touch) { await p.waitForFunction(() => /Making… [1-4] of/i.test(document.querySelector('[data-testid=save] [data-fit]').dataset.fit), null, { polling: 5 }); await p.evaluate(() => { document.querySelector('[data-testid=close]').click(); }); await p.evaluate(() => document.querySelector('[data-testid=photo-remove]').click()); }
  await p.waitForFunction(() => window.__file, null, { timeout: 90000 });
  const bytes = Buffer.from(await p.evaluate(async () => { const a = new Uint8Array(await window.__file.arrayBuffer()); let t = ''; for (let i = 0; i < a.length; i += 32768) t += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(t); }), 'base64');
  const photo = await p.evaluate(() => !!window.__rstr.app.state().spec.photo); await c.close();
  if (photo === touch) throw new Error(`the photo is ${photo ? 'still there' : 'not there'}`);
  return `${bytes.length} bytes ${createHash('sha256').update(bytes).digest('hex').slice(0, 16)}`;
}
try { const [still, touched] = await Promise.all([file(false), file(true)]); console.log(`${still === touched ? 'EQUAL' : 'DIFFERENT'}: nobody touches the page ${still}; the photo is removed meanwhile ${touched}`); process.exitCode = still === touched ? 0 : 1; }
finally { await b.close(); s.close(); }
