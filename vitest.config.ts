import { basename } from 'node:path';
import { mergeConfig } from 'vite';
import { BaseSequencer, type TestSpecification } from 'vitest/node';
import app from './vite.config.ts';

/**
 * What each long test file costs: seconds on one core of the GitHub machine, read on 25 Dec 2026; a proof with a browser uses all four,
 * so it has its seconds times four, and the proof of the page some more: beside it other files wait. A file that is not here counts as `REST`. Vitest knows no times on a fresh machine: it cuts the shards
 * of the gate by the number of files, and one of three had 320 s of the 511; and it starts the largest file first, where the longest (the
 * proof of the page, 0.9 kB) has to begin. A number that is wrong costs time and loses no test: each file is in exactly one shard.
 */
const SECONDS: Record<string, number> = {
  front: 800, ownapp: 160, advanced: 155, proof: 140, ahead: 120, dialects: 78, moods: 78, rawneo: 61, strips: 60, marks: 58, treat: 54, graphics: 52, topo: 45,
  tabs: 40, native: 40, bauhaus: 37, desk: 25, destijl: 14, constructivist: 20, artdeco: 20, punk: 25, pomo: 33, photo: 28, japanese: 25, construct: 24, tiles: 23, heavy: 22, logofix: 21, layers: 20, zurich: 19, logo: 15, finish: 11, vapor: 11, brutal: 10, app: 10, parts: 10,
};
const REST = 5;
const cost = (f: TestSpecification): number => SECONDS[basename(f.moduleId, '.test.ts')] ?? REST;
/** The longest first; two that cost the same by their name, so that every machine has the same order. */
const longest = (files: TestSpecification[]): TestSpecification[] => [...files].sort((a, b) => cost(b) - cost(a) || (a.moduleId < b.moduleId ? -1 : a.moduleId > b.moduleId ? 1 : 0));

class ByTime extends BaseSequencer {
  /** The longest file that is left goes to the shard that has the least. */
  override async shard(files: TestSpecification[]): Promise<TestSpecification[]> {
    const { index, count } = this.ctx.config.shard!, shards = Array.from({ length: count }, () => ({ sum: 0, files: [] as TestSpecification[] }));
    for (const f of longest(files)) { const least = shards.reduce((a, b) => (b.sum < a.sum ? b : a)); least.sum += cost(f); least.files.push(f); }
    return shards[index - 1].files;
  }
  override async sort(files: TestSpecification[]): Promise<TestSpecification[]> { return longest(files); }
}

// what the tests are, and how the app is built: vite.config.ts
export default mergeConfig(app, { test: { sequence: { sequencer: ByTime } } });
