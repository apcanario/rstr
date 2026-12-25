import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, test } from 'vitest';

// named so that a change of the page runs this test (the gate follows imports); never called
export const page = () => import('../src/main');

test('two tabs of the app lose nothing that was kept, and no photo (tests/front/tabs.mjs)', () => {
  const r = spawnSync(process.execPath, [join(__dirname, 'front', 'tabs.mjs')], { encoding: 'utf8' });
  expect(r.status, r.stdout + r.stderr).toBe(0);
}, 1_200_000);
