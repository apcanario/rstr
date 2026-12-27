// The proof that a change of the page changes nothing that a person sees or does: npm run front.
// From apcanario/esc test/front/front.mjs, commit 070c8f4. Different here: the long runs are the exported files, byte for byte; and
// a case or a file that is not as in the record is made again with the app of the record on this machine, as a picture is.
//   node tests/front/front.mjs                 the check of the gate: looks and behaviour against the record
//   node tests/front/front.mjs plant           planted faults: each one must be found
//   node tests/front/front.mjs twice           two runs of the same app: 0 differences
//   node tests/front/front.mjs write <commit>  make the record again, from a commit of main (never to make a red check green)
//   node tests/front/front.mjs write-run <commit>  the same for the long runs alone (run.mjs: the exported files)
//   --only a,b  states or cases whose name begins with a or b    --screens p390,desk    --shots <dir>  keep every picture; those of the record in <dir>/record    --all  every difference, not the first ones
//   --part states | cases | files  one third of the check: a session runs them on their own while it works; the gate runs all
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync, inflateSync } from 'node:zlib';
import { browser, HERE, open, pool, ROOT, serve } from './app.mjs';
import { PICTURES, STATES } from './states.mjs';
import { behaviour } from './cases.mjs';
import { runs } from './run.mjs';
import { PLANTS } from './plants.mjs';

const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const all = args.includes('--all') && args.splice(args.indexOf('--all'), 1), part = opt('--part'), only = opt('--only')?.split(','), screens = opt('--screens')?.split(','), shots = opt('--shots'), [command = 'check', from] = args;
const LOOKS = join(HERE, 'record/looks.json.gz'), WORDS = join(HERE, 'record/behaviour.txt'), RUN = join(HERE, 'record/run.txt.gz'), WORKERS = 2 * availableParallelism();
const known = JSON.parse(readFileSync(join(HERE, 'known.json'), 'utf8')); // { names: { old: selector }, looks: [{ states, where, what, why }], words: [{ case, was, now, why }] }, those of looks each a whole regular expression
const RULES = known.looks.map(r => { if (Object.keys(r).sort().join() !== 'states,what,where,why' || Object.values(r).some(v => typeof v !== 'string' || !v)) throw new Error(`known.json: a rule needs states, where, what and why: ${JSON.stringify(r)}`);
  const [s, w, x] = [r.states, r.where, r.what].map(v => new RegExp(`^(?:${v})$`)); return (id, k, p) => s.test(id) && w.test(k) && x.test(p); });
// a rule of words: in one case of behaviour, a text of the record that reads otherwise now. A rule that changes nothing is an error
const reworded = text => (known.words ?? []).reduce((t, r) => { if (Object.keys(r).sort().join() !== 'case,now,was,why' || Object.values(r).some(v => typeof v !== 'string' || !v)) throw new Error(`known.json: a rule of words needs case, was, now and why: ${JSON.stringify(r)}`);
  return t.split(/\n(?=## )/).map(c => { if (c.split('\n')[0] !== `## ${r.case}`) return c; const n = c.replaceAll(r.was, r.now); if (n === c) throw new Error(`known.json: nothing in the case says ${r.was}`); return n; }).join('\n'); }, text);
const NEAR = 2; // of 255: other rounding when a layer is put together in another order. Nobody sees it
const sha = b => createHash('sha256').update(b).digest('hex').slice(0, 16), wanted = n => !only || only.some(o => n.startsWith(o));
// The pixels of a PNG of the browser (8 bits, RGB or RGBA), without the alpha: the same picture can come as the one or the other.
function pixels(png) {
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20), n = png[25] === 6 ? 4 : 3, row = w * n, parts = [], out = Buffer.alloc(w * h * 3);
  for (let i = 8; i < png.length; i += 12 + png.readUInt32BE(i)) if (png.toString('latin1', i + 4, i + 8) === 'IDAT') parts.push(png.subarray(i + 8, i + 8 + png.readUInt32BE(i)));
  const raw = inflateSync(Buffer.concat(parts)); let up = Buffer.alloc(row);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], line = raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1));
    for (let x = 0; x < row; x++) { const a = x < n ? 0 : line[x - n], b = up[x], c = x < n ? 0 : up[x - n], p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      line[x] += f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0; }
    for (let x = 0, o = y * w * 3; x < row; x += n) { out[o++] = line[x]; out[o++] = line[x + 1]; out[o++] = line[x + 2]; }
    up = line;
  }
  return out;
}
const JOBS = Object.entries(STATES).flatMap(([screen, states]) => Object.entries(states).map(([name, s]) => ({ screen, name, id: `${screen} ${name}`, ...(typeof s === 'function' ? { go: s } : s) })));

/** One state of the app: { looks: { place: { tag, box, text, style: { property: value } } }, picture } */
async function shoot(b, url, job, small = false, dir = shots, was = null) {
  const a = await open(b, url, job.screen, { ...job, names: known.names });
  try {
    await job.go(a); await a.run(0);
    const bad = [...a.loaded, ...await a.log()].filter(l => l[0] === 'error'); if (bad.length) throw new Error(`${job.id}: ${bad.map(l => l[1])}`);
    const { list, values, styles, out, head } = await a.look(), rows = styles.map(s => Object.fromEntries(s.split(',').map((v, i) => [list[i], values[v]])));
    for (const o of Object.values(out)) o.style = rows[o.style];
    for (const [k, v] of Object.entries(await a.ranges())) out[k] = { tag: 'part', box: '', text: '', style: Object.fromEntries(v.map(p => [p.name, p.value])) };
    out.html.text = head;
    if (small && !PICTURES.includes(job.id)) return { looks: out };
    const png = await a.picture(); // time stands, so nothing moves in it
    if (dir) { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, `${job.screen}-${job.name}.png`), png); }
    const px = pixels(png), picture = sha(px);
    return { looks: out, picture, ...was && was[job.id]?.picture !== picture && { px } }; // the pixels stay for a picture that is not the one of the record
  } finally { await a.close(); }
}
// The record was made with a desk of 1280 px. From 900 px the page has another layout since DT-1, so the desk is 880 px wide now, and its
// states are looked at here again with the app of the record: what is compared is the app of before and that of now, on the same screen.
async function deskOf(was, app, jobs, b) { const js = jobs.filter(j => j.screen === 'desk'); if (!js.length) return was; const o = await serve(`git:${app}`), old = await looks(o.url, js, b, false, null, null); o.close();
  return { ...was, ...Object.fromEntries(Object.entries(old).map(([id, { looks: l, picture }]) => [id, { looks: l, picture }])) }; }
async function looks(url, jobs, b, small, dir, was) { const got = await pool(jobs, WORKERS, j => shoot(b, url, j, small, dir, was)); return Object.fromEntries(jobs.map((j, i) => [j.id, got[i]])); }

// ---- the record: values, properties and styles are numbered one time; the same style in 300 states is one row ----
function pack(all, chromium, app) {
  const values = new Map(), styles = new Map(), props = new Map(), at = (m, v) => { if (!m.has(v)) m.set(v, m.size); return m.get(v); }, states = {};
  for (const [id, { looks: l, picture }] of Object.entries(all)) states[id] = { picture, l: Object.entries(l).map(([k, o]) => [at(values, k), at(values, o.tag), at(values, o.box), at(values, o.text),
    at(styles, JSON.stringify([at(props, Object.keys(o.style).join()), ...Object.values(o.style).map(v => at(values, v))]))]) };
  return gzipSync(JSON.stringify({ chromium, app, props: [...props.keys()], values: [...values.keys()], styles: [...styles.keys()].map(s => JSON.parse(s)), states }), { level: 9 });
}
function unpack(gz) {
  const { app, chromium, props, values, styles, states } = JSON.parse(gunzipSync(gz)), names = props.map(p => p.split(','));
  const rows = styles.map(([p, ...v]) => Object.fromEntries(v.map((x, i) => [names[p][i], values[x]])));
  return { app, chromium, was: Object.fromEntries(Object.entries(states).map(([id, { picture, l }]) => [id, { picture, looks: Object.fromEntries(l.map(([k, t, b, x, s]) => [values[k], { tag: values[t], box: values[b], text: values[x], style: rows[s] }])) }])) };
}

// ---- the comparison: [state, place, what, was, now] ----
function differ(was, now) {
  const out = [];
  for (const id of Object.keys(now)) {
    if (!was[id]) { out.push([id, '-', 'state', 'not in the record', '']); continue; }
    const a = was[id].looks, b = now[id].looks;
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!a[k] || !b[k]) { out.push([id, k, 'place', a[k] ? 'there' : 'none', b[k] ? 'there' : 'none']); continue; }
      for (const f of ['tag', 'box', 'text']) if (a[k][f] !== b[k][f]) out.push([id, k, f, a[k][f], b[k][f]]);
      if (a[k].style !== b[k].style) for (const p of new Set([...Object.keys(a[k].style), ...Object.keys(b[k].style)])) if (a[k].style[p] !== b[k].style[p]) out.push([id, k, p, a[k].style[p] ?? 'none', b[k].style[p] ?? 'none']);
    }
  }
  return out.filter(([id, k, p]) => !RULES.some(r => r(id, k, p)));
}
const cut = v => (String(v).length > 60 ? String(v).slice(0, 57) + '...' : v);
const tell = (d, n = all ? Infinity : 25) => { const by = new Map(); for (const [id, k, w, a, b] of d) { const key = `${k} ${w}: ${cut(a)} -> ${cut(b)}`; by.set(key, [...(by.get(key) ?? []), id]); }
  return [...by].slice(0, n).map(([k, ids]) => `  ${k}   (${ids.length} states: ${ids.slice(0, 3).join(', ')}${ids.length > 3 ? ', ...' : ''})`).join('\n') + (by.size > n ? `\n  and ${by.size - n} more` : ''); };
const blocks = t => Object.fromEntries(t.split(/\n(?=## )/).map(c => [c.split('\n')[0], c.trimEnd()]));
/** The cases that differ, by name; then their lines, was and now, as far as they fit. */
function lines(was, now, room = all ? Infinity : 80) {
  const p = blocks(was), q = blocks(now), names = [...new Set([...Object.keys(p), ...Object.keys(q)])].filter(k => p[k] !== q[k]), out = [];
  for (const k of names) { const m = (p[k] ?? '').split('\n'), n = (q[k] ?? '').split('\n'), gone = m.filter(l => !n.includes(l)), come = n.filter(l => !m.includes(l));
    out.push(`  ${k}`, ...(gone.length + come.length ? [...gone.map(l => `  was ${l}`), ...come.map(l => `  now ${l}`)] : ['  the same lines in another order'])); }
  return out.length > room ? [`  ${names.length} cases: ${names.map(k => k.slice(3)).join(' | ')}`, ...out.slice(0, room), `  and ${out.length - room} lines more`] : out;
}

// ---- the commands ----
if (part && !['states', 'cases', 'files'].includes(part)) throw new Error(`no part ${part}`); if (part && command !== 'check') throw new Error('--part is for the check');
const has = p => !part || part === p, jobs = JOBS.filter(j => has('states') && wanted(j.name) && (!screens || screens.includes(j.screen))), t0 = Date.now(), secs = () => Math.round((Date.now() - t0) / 1000);
const again = async (was, now, make) => { const p = blocks(was.trim()), q = blocks(now.trim()), names = Object.keys({ ...p, ...q }).filter(k => k && p[k] !== q[k]).map(k => k.slice(3)); if (!names.length) return was; // the cases that differ, from the app of the record
  const o = await serve(`git:${app0}`), got = blocks((await make(o.url, names.map(n => n.replace(/ \((low|desk)\)$/, '')))).trim()); o.close(); console.log(`made again with the app of the record: ${names.length} (${names.slice(0, 6).join(' | ')})`); return Object.keys({ ...p, ...q }).map(k => (names.includes(k.slice(3)) ? got[k] : p[k])).filter(Boolean).join('\n\n'); };
let app0;
const cases = text => text.split(/^## /m).length - 1, ran = url => runs(b, url, WORKERS, only), notes = text => `${text.split(/^ +saves /m).length - 1} exported files in ${cases(text)} runs`, said = async url => behaviour(b, url, WORKERS, known.names, only);
const b = await browser();
let bad = 0;
const fail = text => { bad++; console.log(`DIFFERENT ${text}`); };
try {
  if (command === 'write') {
    if (!from || only || screens) throw new Error('write <commit>: the whole record, from a commit of main');
    const app = execFileSync('git', ['rev-parse', `${from}^{commit}`], { cwd: ROOT }).toString().trim(), s = await serve(`git:${app}`); mkdirSync(join(HERE, 'record'), { recursive: true });
    const got = await looks(s.url, jobs, b), t = secs(); const words = await said(s.url), stops = blocks(words); for (const [k, v] of Object.entries(stops)) if (/^THE CASE STOPS/m.test(v)) throw new Error(`${k}: ${v.split('\n').at(-1)}`); writeFileSync(LOOKS, pack(got, b.version(), app)); writeFileSync(WORDS, words); s.close();
    console.log(`the record: ${jobs.length} states in ${t} s, the behaviour in ${secs() - t} s, from ${app}`);
  } else if (command === 'write-run') {
    if (!from || only) throw new Error('write-run <commit>: all runs, from a commit of main');
    const app = execFileSync('git', ['rev-parse', `${from}^{commit}`], { cwd: ROOT }).toString().trim(), s = await serve(`git:${app}`), got = await ran(s.url), again = await ran(s.url); s.close();
    if (got !== again) throw new Error(`two runs differ\n${lines(got, again).join('\n')}`);
    writeFileSync(RUN, gzipSync(got, { level: 9 })); console.log(`the record of the runs: ${notes(got)}, equal two times, from ${app}; ${secs()} s`);
  } else if (command === 'twice') {
    const s = await serve(from), one = await looks(s.url, jobs, b), two = await looks(s.url, jobs, b), x = await said(s.url), y = await said(s.url); s.close();
    const d = differ(one, two), p = jobs.filter(j => one[j.id].picture !== two[j.id].picture); console.log(`${jobs.length} states and ${cases(x)} cases twice: ${d.length} differences of style, ${p.length} pictures; behaviour ${x === y ? 'equal' : 'DIFFERENT'}; ${secs()} s`);
    if (d.length) console.log(tell(d)); if (p.length) console.log(p.map(j => j.id).join(', ')); if (x !== y) console.log(lines(x, y).join('\n')); bad = d.length + p.length + (x === y ? 0 : 1);
  } else if (command === 'plant') {
    const { was: record, app } = unpack(readFileSync(LOOKS)), was = await deskOf(record, app, JOBS.filter(j => PLANTS.some(p => wanted(p.name) && p.see?.includes(j.id))), b), words = reworded(readFileSync(WORDS, 'utf8')); let n = 0; // what is meant is not what finds a plant
    for (const { name, files, see, feel, hear, breaks } of PLANTS.filter(p => wanted(p.name))) {
      const s = await serve(ROOT, files); let found;
      if (see) { const js = JOBS.filter(j => see.includes(j.id)); if (js.length !== see.length) throw new Error(`${name}: no such state`); const got = await looks(s.url, js, b); found = tell(differ(was, got), 1) || (js.some(j => was[j.id].picture !== got[j.id].picture) ? '  only the picture' : ''); }
      else if (hear) { const got = await runs(b, s.url, WORKERS, hear); if (!cases(got)) throw new Error(`${name}: no such run`); found = lines(pick(gunzipSync(readFileSync(RUN)).toString(), hear), got).slice(1, 3).join('\n'); }
      else { const got = await behaviour(b, s.url, WORKERS, known.names, feel).catch(e => { if (!breaks) throw e; return `## it does not start\n${e.message.split('\n')[0]}`; }); if (!cases(got)) throw new Error(`${name}: no such case`); found = lines(pick(words, feel), got).slice(1, 3).join('\n'); }
      s.close(); if (found) { n++; console.log(`found: ${name}\n${found.replace(/^(.{200}).*$/gm, '$1...')}`); } else fail(`NOT FOUND: ${name}`);
    }
    console.log(`${n} found, ${bad} not found; ${secs()} s`);
  } else if (command === 'check') {
    const s = await serve(from), { was: record, app, chromium } = unpack(readFileSync(LOOKS)); app0 = app; let was = record; const small = process.env.GATE_TIER === 'small', got = await looks(s.url, jobs, b, small, shots, was), other = chromium !== b.version();
    // Another version of the browser writes some values in other words and draws other pixels: then the whole record is made here, from its app.
    if (other) { const o = await serve(`git:${app}`); was = await looks(o.url, jobs, b, false, null, null); o.close(); console.log(`the record is of Chromium ${chromium}: its app is looked at here again`); }
    else was = await deskOf(was, app, jobs, b);
    const d = differ(was, got), t = secs();
    if (d.length) fail(`${new Set(d.map(x => x[0])).size} of ${jobs.length} states, ${d.length} values\n${tell(d)}`);
    const lost = Object.keys(was).filter(id => !JOBS.some(j => j.id === id)); if (lost.length) fail(`${lost.length} states of the record are not in states.mjs: ${lost.join(', ')}`);
    // Another machine can draw other edge pixels. Then the app of the record, from its commit, is drawn here too, and the two are compared.
    const drawn = jobs.filter(j => got[j.id].picture), p = drawn.filter(j => was[j.id]?.picture !== got[j.id].picture);
    if (p.length) { const o = await serve(`git:${app}`), old = await looks(o.url, p, b, false, shots && join(shots, 'record'), {}); o.close();
      const far = j => old[j.id].px.reduce((m, v, i) => Math.max(m, Math.abs(v - got[j.id].px[i])), 0), q = p.filter(j => old[j.id].picture !== got[j.id].picture && far(j) > NEAR && !RULES.some(r => r(j.id, '-', 'picture'))); if (q.length) fail(`${q.length} pictures: ${q.slice(0, 12).map(j => j.id).join(', ')}`); }
    let w = has('cases') ? reworded(pick(readFileSync(WORDS, 'utf8'), only)) : '', h = has('files') ? pick(gunzipSync(readFileSync(RUN)).toString(), only) : ''; const now = has('cases') ? await said(s.url) : '', t2 = secs(), heard = has('files') ? await ran(s.url) : ''; s.close();
    { w = await again(w, now, async (u, names) => reworded(await behaviour(b, u, WORKERS, known.names, names))); h = await again(h, heard, (u, names) => runs(b, u, WORKERS, names)); }
    if (w.trim() !== now.trim()) fail(`behaviour\n${lines(w, now).join('\n')}`);
    if (h.trim() !== heard.trim()) fail(`the exported files\n${lines(h, heard).join('\n')}`);
    if (!jobs.length && !cases(now) && !cases(heard)) fail('nothing was compared: no state and no case has this name');
    console.log(`${bad ? 'DIFFERENT' : 'EQUAL'}: ${jobs.length} states, ${drawn.length} pictures${p.length ? `, ${p.length} of them drawn again from ${app.slice(0, 7)}` : ' as in the record'}, ${cases(now)} cases of behaviour, ${notes(heard)}; states ${t} s, cases ${t2 - t} s, files ${secs() - t2} s, all ${secs()} s; Chromium ${b.version()}`);
  } else throw new Error(`no command ${command}`);
} finally { await b.close(); }
process.exitCode = bad ? 1 : 0;
function pick(text, names) { return names ? text.split(/\n(?=## )/).filter(c => names.some(n => c.startsWith(`## ${n}`))).join('\n') : text; }
