import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { expect, test } from 'vitest';

// as tests/front.test.ts: named here so a change of the page runs the proof; never called
export const page = () => import('../src/main');

test("a person's own fonts, in the browser (node tests/front/own.mjs; spec 6.1)", async () => {
  const said = await new Promise<string>((ok) => {
    const p = spawn(process.execPath, [join(__dirname, 'front', 'own.mjs')], { env: process.env });
    let out = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (b) => { out += b; });
    p.on('close', (code) => ok(`${out}\nexit ${code}`));
  });
  expect(said, said).toMatch(/^ALL RIGHT; [\s\S]*\nexit 0$/m);
}, 1_200_000);
