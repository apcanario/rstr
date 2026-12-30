// One app, more than one theme (src/look.ts). Another home of the app builds it with its own theme, from any folder:
//   node tools/build.mjs --theme <folder> --out <folder> [--name <the name on the page>]
// The words and the folder are those of tools/build.mjs of apcanario/esc: tokens.css, front/parts.css and style.css take the place of src/app/app.css, in this
// order, and front/theme.js that of src/front/theme.ts. What the sheets load, as fonts, comes with them. A folder `public` in the theme is laid over that of the
// app: a picture for the tab, a page. `npm run build` makes rstr itself; nothing of it is touched here.
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, normalizePath } from 'vite';

const said = name => { const at = process.argv.indexOf(`--${name}`); return at < 0 ? '' : process.argv[at + 1] ?? ''; };
const root = fileURLToPath(new URL('..', import.meta.url)), fail = why => { console.error(`build: ${why}`); process.exit(1); };
if (!said('theme') || !said('out')) fail('--theme <folder> and --out <folder>; npm run build makes rstr itself');
const theme = resolve(said('theme')), out = resolve(said('out')), name = said('name');
const SHEETS = ['tokens.css', 'front/parts.css', 'style.css'], gone = [...SHEETS, 'front/theme.js'].filter(f => !existsSync(join(theme, f)));
if (gone.length) fail(`the theme has no ${gone.join(', ')}`);
// Vite empties the folder first: never one with the app or the theme in it
for (const d of [root, theme]) if (`${resolve(d)}/`.startsWith(`${out}/`)) fail(`--out ${out} has ${resolve(d)} in it`);

// The bundle of the page is the worker that makes files too, and there is no page there. Node has none either, so this is the test of it
const look = await import(pathToFileURL(join(theme, 'front/theme.js')).href).then(m => m.default, e => fail(`front/theme.js cannot load without a page (${e.message}), and the worker that makes files loads it: use the page only inside its functions`));
if (!look || typeof look !== 'object') fail('front/theme.js has no default export');

const at = f => normalizePath(join(root, f)), html = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
let laid = 0;
await build({
  root, configFile: join(root, 'vite.config.ts'), logLevel: 'warn', build: { chunkSizeWarningLimit: 4000, outDir: out, emptyOutDir: true },
  define: name ? { 'import.meta.env.VITE_NAME': JSON.stringify(name) } : {},
  plugins: [{
    name: 'theme', enforce: 'pre',
    resolveId(id, from) { if (id === './front/theme' && from === at('src/look.ts')) { laid++; return normalizePath(join(theme, 'front/theme.js')); } },
    load(id) { if (id === at('src/app/app.css')) { laid++; return SHEETS.map(f => `@import ${JSON.stringify(normalizePath(join(theme, f)))};`).join('\n'); } },
    // the title; not the name of the installed app, which is that of rstr
    transformIndexHtml: { order: 'pre', handler: page => (name ? page.replace(/<title>.*?<\/title>/, () => `<title>${html(name)}</title>`).replace(/ *<meta name="(?:application-name|apple-mobile-web-app-title)"[^>]*>\n/g, '') : page) },
  }],
});
if (laid !== 2) fail(`${laid} of 2 files of the app gave their place to the theme`);
if (existsSync(join(theme, 'public'))) cpSync(join(theme, 'public'), out, { recursive: true });
// two themes on one site do not clear what the other one keeps for a visit with no network
if (look.key) { const f = join(out, 'sw.js'), t = readFileSync(f, 'utf8'), next = t.replace(/'(rstr-(?:app|fonts)-v\d+)'/g, (_, k) => JSON.stringify(`${look.key} ${k}`)); if (next === t) fail('sw.js: no name of a cache found'); writeFileSync(f, next); }
console.log(`${said('out')} ready`);
