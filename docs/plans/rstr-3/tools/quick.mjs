// the cases once, against the record with the rules of known.json; prints each line that differs. node quick.mjs [workers] [names]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const R = new URL('../../../../tests/front/', import.meta.url).pathname;
const { browser, serve } = await import(R + 'app.mjs'), { behaviour } = await import(R + 'cases.mjs');
const O = (process.env.OUT ?? '/tmp') + '/', only = process.argv[3]?.split('|');
const b = await browser(), s = await serve(process.env.FROM ?? R + '../..');
const now = await behaviour(b, s.url, +(process.argv[2] ?? 8), {}, only); await b.close(); s.close();

const blocks = t => Object.fromEntries(t.replace(/^\n+|\n+$/g, "").split(/\n(?=## )/).map(c => [c.split("\n")[0], c.replace(/\n+$/, "")]));
const known = JSON.parse(readFileSync(R + 'known.json', 'utf8')).words, was = blocks(readFileSync(R + 'record/behaviour.txt', 'utf8')), got = blocks(now);
let n = 0;
for (const k of Object.keys(got)) { let w = was[k] ?? ''; for (const r of known.filter(r => `## ${r.case}` === k)) { const x = w.replaceAll(r.was, r.now); if (x === w) console.log('RULE THAT CHANGES NOTHING', k, r.was.slice(0, 80)); w = x; }
  if (w === got[k]) continue; n++; const a = w.split('\n'), c = got[k].split('\n');
  console.log(k); const gone = a.filter(l => !c.includes(l)), come = c.filter(l => !a.includes(l)); for (const l of gone) console.log('  -' + l); for (const l of come) console.log('  +' + l); if (!gone.length && !come.length) console.log('  another order'); }
console.log(`${n} of ${Object.keys(got).length} cases differ`);
const old = only && existsSync(O + 'now.txt') ? blocks(readFileSync(O + 'now.txt', 'utf8')) : {}; writeFileSync(O + 'now.txt', Object.values({ ...old, ...got }).join('\n\n') + '\n');
