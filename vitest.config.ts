import { mergeConfig } from 'vite';
import { BaseSequencer, type TestSpecification } from 'vitest/node';
import app from './vite.config.ts';

/**
 * The files that take longest start first. Vitest knows no times on a fresh machine and goes by the size of the file, so the proof of
 * the page (0.9 kB, the longest of all) began when the others were done, and three cores of four stood still for it. The order alone:
 * the shards of the gate are cut before it, and no test is left out.
 */
const LONG = ['front', 'proof', 'advanced', 'ahead', 'ownapp', 'graphics', 'moods', 'treat', 'dialects', 'rawneo', 'marks', 'strips', 'tabs'];
class LongFirst extends BaseSequencer {
  override async sort(files: TestSpecification[]): Promise<TestSpecification[]> {
    const at = (f: TestSpecification) => { const i = LONG.findIndex((n) => f.moduleId.endsWith(`/${n}.test.ts`)); return i < 0 ? LONG.length : i; };
    return (await super.sort(files)).sort((a, b) => at(a) - at(b));
  }
}

// what the tests are, and how the app is built: vite.config.ts
export default mergeConfig(app, { test: { sequence: { sequencer: LongFirst } } });
