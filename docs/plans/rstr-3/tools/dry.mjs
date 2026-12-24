import { PLANTS } from '../../../../tests/front/plants.mjs'; import { readFileSync } from 'node:fs'; let n = 0;
for (const p of PLANTS) for (const [f, c] of Object.entries(p.files)) { const t = readFileSync(new URL('../../../../' + f, import.meta.url), 'utf8'); if (c(t) === t) { n++; console.log('CHANGES NOTHING:', p.name); } } console.log(PLANTS.length, 'plants,', n, 'stale');
