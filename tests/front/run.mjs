// The files that the app gives away, from fixed designs, through the sheet as a person does it: name, type, length and sha256 of each. record/run.txt.gz is the answer of the app.
import { open, pool } from './app.mjs';
import { D, design, logo, photo, T } from './states.mjs';

const one = (style, format, more = {}, how = {}) => ({ name: `${style} ${format} ${how.kind ?? 'jpeg'} ${how.size ?? '1x'}${how.bleed ? ' bleed' : ''}${more.finish ? ` ${more.finish}` : ''}${how.what ? ` ${how.what}` : ''}`, spec: design(more.n ?? 3, { style, format, ...more, n: undefined }), ...how });
const word = (v, level = 'headline', id = 'a') => ({ id, level, v, on: true, pos: null });
export const RUNS = [
  ...['swiss', 'brutal', 'pomo', 'vapor', 'tiles', 'bauhaus'].flatMap((s, i) => ['1:1', '3:4', '9:16', 'A'].map((f, k) => one(s, f, { n: 10 * i + k, mode: (i + k) % 2 ? 'dark' : 'light', marks: ['off', 'light', 'full'][k % 3] }))),
  ...['grain', 'grunge', 'vhs', 'glitch'].map((finish, i) => one(['swiss', 'brutal', 'pomo', 'vapor'][i], '3:4', { finish })),
  one('swiss', '3:4', {}, { kind: 'png' }), one('brutal', '1:1', {}, { kind: 'webp' }), one('vapor', '3:4', {}, { size: '2x' }), one('bauhaus', '3:4', {}, { kind: 'png', size: '2x' }), one('pomo', '9:16', { finish: 'grain' }, { size: '3x' }),
  one('swiss', 'A', {}, { size: 'print' }), one('tiles', 'A', { marks: 'full' }, { size: 'print', bleed: true, kind: 'png' }),
  one('swiss', '3:4', {}, { what: 'with a photo', go: photo() }), one('tiles', '3:4', {}, { what: 'with a photo and a logo', go: async a => { await photo('wide')(a); await logo()(a); } }), one('brutal', '3:4', {}, { what: 'with a PNG logo', size: '2x', go: logo('logo') }),
  one('swiss', '9:16', { text: [word('静かな水の夜'), word('Lisboa', 'subhead', 'b')] }, { what: 'in Japanese' }),
  { ...one('pomo', '1:1', {}, { what: 'four formats' }), all: true },
];
async function play(b, url, { name, spec, kind, size, bleed, go, all }) {
  const a = await open(b, url, 'p390', { saved: { spec } });
  try {
    if (go) await go(a); const design = (await a.state()).design; await a.log();
    await a.tap(T('export')); await a.run(300);
    if (all) for (const f of ['3:4', '9:16', 'A']) await a.tap(D('fmt', f));
    if (kind) await a.tap(D('kind', kind)); if (size) await a.tap(D('size', size)); if (bleed) await a.tap(D('bleed', '3mm'));
    const says = (await a.state())['sheet says']; await a.tap(T('save')); await a.run(9000); const log = await a.log(), files = log.filter(l => l[0] === 'file').map(l => `    ${l[1]}`);
    if (!files.length) throw new Error(`no file: ${(await a.state())['sheet says']}`);
    return [`## file: ${name}`, `    ${design}`, `    ${says}`, ...files, ...log.filter(l => l[0] === 'error').map(l => `    error ${l[1]}`)].join('\n');
  } catch (e) { throw new Error(`file "${name}": ${e.message}`); } finally { await a.close(); }
}
/** The exported files as text. only: the runs whose name begins with one of these. */
export async function runs(b, url, workers, only) { return (await pool(RUNS.filter(x => !only || only.some(n => `file: ${x.name}`.startsWith(n))), Math.min(workers, 5), x => play(b, url, x))).join('\n\n') + '\n'; }
