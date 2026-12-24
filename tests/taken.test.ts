import { spawnSync } from 'node:child_process';
import { expect, test } from 'vitest';
// named here so that a change of a taken file or of a lock runs this test (the gate follows imports)
import engines from '../src/engines/lock.json';
import lib from '../src/lib/lock.json';
import '../src/engines/random.js';
import '../src/engines/file-out.js';
import '../src/lib/core.js';
import '../src/lib/sheet.js';
import '../src/lib/tabs.js';
import '../src/lib/choice.js';
import '../src/lib/pager.js';

// it asks for matchMedia when it loads, which is not there: named, never called
export const pad = () => import('../src/lib/instruments/touch-pad.js');

test('the files taken from apcanario/toolkit are as they came (ui/take.py; a change goes there, not here)', () => {
  expect(Object.keys(engines.files)).toEqual(expect.arrayContaining(['random.js', 'file-out.js']));
  expect(Object.keys(lib.files)).toContain('sheet.js');
  const r = spawnSync(process.execPath, ['tests/taken.mjs', 'src/engines', 'src/lib'], { encoding: 'utf8' });
  expect(r.status, r.stdout + r.stderr).toBe(0);
});
