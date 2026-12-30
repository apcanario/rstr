// Whether a build may write into a folder. Vite empties it first, so this only looks and answers; it changes nothing (tools/build.mjs, tests/look.test.ts).
import { existsSync, readdirSync } from 'node:fs';
import { join, relative, isAbsolute, resolve, sep } from 'node:path';

/** `a` is `b`, or has it in it. */
const holds = (a, b) => { const r = relative(resolve(a), resolve(b)); return r === '' || (!isAbsolute(r) && r !== '..' && !r.startsWith(`..${sep}`)); };
/** Why `out` may not be emptied, or ''. `keep`: folders that must stay. Else it is a folder that is not there, an empty one, or an earlier build. */
export function refuse(out, keep) {
  const kept = keep.find(d => holds(out, d));
  if (kept) return `--out ${out} has ${resolve(kept)} in it`;
  if (!existsSync(out) || !readdirSync(out).length) return '';
  return ['index.html', 'sw.js', 'assets'].every(f => existsSync(join(out, f))) && !existsSync(join(out, 'package.json')) ? '' : `--out ${out} is not empty, and no earlier build`;
}
