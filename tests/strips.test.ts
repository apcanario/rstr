import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, test } from 'vitest';

// named so that a change of the page runs this test (the gate follows imports); never called
export const page = () => import('../src/main');

test('a file that is made in strips keeps its photo when the design changes meanwhile (tests/front/strips.mjs)', () => {
  const r = spawnSync(process.execPath, [join(__dirname, 'front', 'strips.mjs')], { encoding: 'utf8' });
  expect(r.status, r.stdout + r.stderr).toBe(0);
}, 1_200_000);
