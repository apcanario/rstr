// Prints the palette library's count per shelf and per tag (spec 5.1), from the app's own data and tag rule.
// Run by tools/palettes.py after it writes the shelves; `node tools/palette_counts.mjs` runs it alone.
import { runnerImport } from 'vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { module: L } = await runnerImport(root + 'src/data/palettes/library/index.ts', { root, logLevel: 'silent' });
const shelves = L.SHELVES.map((s) => `${s} ${L.shelfOf(s).length}`).join(', ');
console.log(`library: ${L.LIBRARY.length} palettes (${shelves})`);
for (const t of L.TAGS) {
  const per = L.SHELVES.map((s) => L.shelfOf(s).filter((p) => p.tags.includes(t)).length);
  console.log(`tag ${t}: ${per.reduce((a, b) => a + b, 0)} (${L.SHELVES.map((s, i) => `${s} ${per[i]}`).join(', ')})`);
}
console.log(`untagged: ${L.LIBRARY.filter((p) => !p.tags.length).length}`);
