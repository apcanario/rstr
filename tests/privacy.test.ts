import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

// as tests/ownapp.test.ts: named here so a change of the page runs the proof; never called
export const page = () => import('../src/main');

// both pages as they are built: tests/front/privacy.mjs, below
test.each(['index.html', 'public/privacy.html'])('%s reserves the rights against text and data mining, in its head (PV-1)', (f) => {
  const head = readFileSync(join(__dirname, '..', f), 'utf8').split('</head>')[0];
  expect(head.match(/<meta name="tdm-reservation" content="1"/g)).toHaveLength(1);
});

/** Pedro approved these words on 27 Dec 2026, for everything that he publishes: they change only when he says so. */
test('the promise on data and AI and the reservation of rights stand word for word, each under its heading (PV-1)', () => {
  const html = readFileSync(join(__dirname, '../public/privacy.html'), 'utf8');
  const under = (h: string) => [...html.split(`<h2>${h}</h2>`)[1].split('<h2>')[0].matchAll(/<p>(.*?)<\/p>/g)].map((m) => m[1]);
  expect(under('What I collect')[1]).toBe('I will never gather your data. I will never use this app, or anything that you make with it, to train AI or large language models. This holds for everything that I publish.');
  expect(under('Changes')).toEqual(['That promise does not change. If another part of this page changes, the new text comes to this address with a new date.']);
  expect(under('Copyright')).toEqual(['All rights reserved. You may not use my work, or any part of it, to train, test or improve AI or machine learning models, and you may not mine it for text and data. This reserves my rights under Article 4(3) of Directive (EU) 2019/790. Parts that come with their own licence keep it.']);
});

test('a person finds the privacy page in the app, in the browser (node tests/front/privacy.mjs; spec 10.1)', async () => {
  const said = await new Promise<string>((ok) => {
    const p = spawn(process.execPath, [join(__dirname, 'front', 'privacy.mjs')], { env: process.env });
    let out = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', (b) => { out += b; });
    p.on('close', (code) => ok(`${out}\nexit ${code}`));
  });
  expect(said, said).toMatch(/^ALL RIGHT; [\s\S]*\nexit 0$/m);
}, 1_200_000);
