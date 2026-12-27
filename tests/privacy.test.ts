import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { expect, test } from 'vitest';

// as tests/ownapp.test.ts: named here so a change of the page runs the proof; never called
export const page = () => import('../src/main');

test('a person finds the privacy page in the app, in the browser (node tests/front/privacy.mjs; spec 10.1)', async () => {
  const said = await new Promise<string>((ok) => {
    const p = spawn(process.execPath, [join(__dirname, 'front', 'privacy.mjs')], { env: process.env });
    let out = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (b) => { out += b; });
    p.on('close', (code) => ok(`${out}\nexit ${code}`));
  });
  expect(said, said).toMatch(/^ALL RIGHT; [\s\S]*\nexit 0$/m);
}, 1_200_000);
