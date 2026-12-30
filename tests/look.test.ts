// One app with more than one theme (src/look.ts). The theme of rstr is empty, so the page is as before: npm run front holds that. Here: the empty
// theme, the names in the storage, what the build refuses, and a second theme in the browser.
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { STORE_KEY } from '../src/app/state';
import own from '../src/front/theme';
import { LOOK, NAME, stored } from '../src/look';
// @ts-ignore a tool in plain JavaScript
import { refuse } from '../tools/outdir.mjs';

// named so that a change of the page runs this file (the gate follows imports); never called
export const page = () => import('../src/main');
const ROOT = join(__dirname, '..'), THEME = join(__dirname, 'fixtures/theme');

test('the theme of rstr is empty, and every name in the storage is the one that people have', () => {
  expect(own).toEqual({});
  expect([STORE_KEY, NAME, stored('rstr-photos')]).toEqual(['rstr.app.v1', 'rstr', 'rstr-photos']);
  for (const w of ['phone', 'desk'] as const) expect([...LOOK.frame[w]].sort()).toEqual(['bar', 'foot', 'format', 'locks', 'panel', 'stage', 'tabs']);
});

test('no name of the app stands in the source outside of stored(): a second theme would write into what rstr saved', () => {
  const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(d, e.name)) : /\.tsx?$/.test(e.name) ? [join(d, e.name)] : []));
  const hits = files(join(ROOT, 'src')).flatMap((f) => readFileSync(f, 'utf8').split('\n').flatMap((l, i) => {
    const code = l.replace(/stored\((['"`])rstr[^)]*\)/g, '');
    return /['"`]rstr[-. ][a-z]/.test(code) && !/^\s*(\*|\/\/|\/\*)/.test(l) ? [`${f.slice(ROOT.length + 1)}:${i + 1}: ${l.trim().slice(0, 100)}`] : [];
  }));
  // names inside the page, of a font face, and the default of the key itself
  expect(hits.filter((h) => !/jpAlias|CSS = 'rstr-own '|'rstr-try'|LOOK\.key \?\? 'rstr\.app\.v1'/.test(h))).toEqual([]);
});

test('the build says what is wrong with a theme, and never empties a folder with the app or the theme in it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rstr-look-')), theme = join(dir, 'theme'), js = join(theme, 'front/theme.js');
  const go = (...a: string[]) => { const r = spawnSync(process.execPath, [join(ROOT, 'tools/build.mjs'), ...a], { cwd: dir, encoding: 'utf8' }); return `${r.status} ${r.stderr}`; };
  try {
    cpSync(THEME, theme, { recursive: true });
    expect(go('--theme', 'theme')).toMatch(/^1 build: --theme <folder> and --out <folder>/);
    // only asked, never built: a build empties the folder
    for (const out of ['/', join(ROOT, '..'), ROOT, theme, dir]) expect(refuse(out, [ROOT, theme])).toMatch(/ in it$/);
    for (const out of ['src', 'public', 'tests']) expect(refuse(join(ROOT, out), [ROOT, theme])).toMatch(/is not empty, and no earlier build$/);
    expect(refuse(join(theme, 'front'), [ROOT, theme])).toMatch(/is not empty, and no earlier build$/);
    expect(refuse(join(dir, 'out'), [ROOT, theme])).toBe('');
    // and the build asks it: a folder of this test alone, with one file that stays
    mkdirSync(join(dir, 'other')); writeFileSync(join(dir, 'other/letter.txt'), 'x');
    expect(go('--theme', 'theme', '--out', 'other')).toMatch(/^1 build: --out .* is not empty, and no earlier build/);
    expect(existsSync(join(dir, 'other/letter.txt'))).toBe(true);
    writeFileSync(js, "const wide = matchMedia('(min-width: 900px)');\nexport default { key: 'x', start() { wide; } };\n");
    expect(go('--theme', 'theme', '--out', 'out')).toMatch(/^1 build: front\/theme\.js cannot load without a page \(matchMedia is not defined\)/);
    rmSync(join(theme, 'style.css')); rmSync(js);
    expect(go('--theme', 'theme', '--out', 'out')).toMatch(/^1 build: the theme has no style\.css, front\/theme\.js/);
    expect(existsSync(join(dir, 'out'))).toBe(false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a second theme in the browser: each place it can move, and what rstr saved stays (node tests/front/theme.mjs)', async () => {
  const said = await new Promise<string>((ok) => {
    const p = spawn(process.execPath, [join(__dirname, 'front', 'theme.mjs')], { env: process.env });
    let out = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (b) => { out += b; });
    p.on('close', (code) => ok(`${out}\nexit ${code}`));
  });
  expect(said, said).toMatch(/^ALL RIGHT; [\s\S]*\nexit 0$/m);
}, 1_200_000);
