import { spawnSync } from 'node:child_process';
import { expect, test } from 'vitest';
// named here so that a change of a taken file or of a lock runs this test (the gate follows imports)
import engines from '../src/engines/lock.json';
import '../src/engines/random.js';

test('the files taken from apcanario/toolkit are as they came (ui/take.py; a change goes there, not here)', () => {
  expect(Object.keys(engines.files)).toContain('random.js');
  const r = spawnSync(process.execPath, ['tests/taken.mjs', 'src/engines'], { encoding: 'utf8' });
  expect(r.status, r.stdout + r.stderr).toBe(0);
});
