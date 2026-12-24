import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { expect, test } from 'vitest';

// The gate finds the tests of a changed file by what they import. This one names the page, so a change of the page or of
// anything it draws with runs the proof. It is never called: the proof builds the app itself and opens it in the browser.
export const page = () => import('../src/main');

test('the page looks and acts as the record says, and gives the same files (npm run front)', async () => {
  const said = await new Promise<string>((ok) => {
    const p = spawn(process.execPath, [join(__dirname, 'front', 'front.mjs')], { env: process.env });
    let out = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (b) => { out += b; });
    p.on('close', (code) => ok(`${out}\nexit ${code}`));
  });
  console.log(said);
  expect(said, said).toMatch(/^EQUAL: [\s\S]*\nexit 0$/m);
}, 1_200_000);
