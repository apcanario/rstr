/**
 * The worker's side of the files that are made ahead (./ahead): the same engine, fonts, photos and logo as the page has, on a
 * thread of its own. It makes one file for each question. Where it does not have all that the page drew with, it says no,
 * and the page makes the file itself.
 */
import { available, ensure, loadCoreFonts, setFontBase } from './fonts';
import { choosePairing } from './engine';
import { makeExport } from './engine/export';
import { releasePhotos } from './engine/photo';
import { releaseLogos } from './engine/logodraw';
import { defaultPairing } from './data/pairings';
import { fontFiles } from './data/own';
import { ensureLogo } from './logos';
import { ensurePhoto } from './photos';
import { syncOwnFonts } from './ownfonts';
import type { Ask, Answer } from './ahead';

export function makeFilesHere(): void {
  const say = (a: Answer) => (postMessage as (a: Answer) => void)(a);
  let core: Promise<void> | null = null;
  addEventListener('message', async (e: MessageEvent<Ask>) => {
    const m = e.data;
    setFontBase(m.base);
    core ??= loadCoreFonts();
    if ('start' in m) { await core; say({ id: m.id, ready: true }); return; }
    const ids = Object.keys(m.photos);
    try {
      await Promise.all([core, syncOwnFonts()]);
      if (fontFiles(m.use.pairing) !== m.font) throw new Error('another version of the font');
      const want = choosePairing(m.spec), pairing = want.id === m.use.pairing ? want : defaultPairing(m.spec.style);
      if (pairing.id !== m.use.pairing || !(available(pairing) || (await ensure(pairing)))) throw new Error('another font');
      const has = await Promise.all([...ids.map((id) => ensurePhoto(id)), ensureLogo(m.spec.logo?.id)]);
      if ([...ids.map((id) => m.photos[id]), m.logo].some((x, i) => x !== has[i])) throw new Error('another picture');
      const made = await makeExport(m.spec, m.use, m.size, m.bleed, m.kind, m.limits, undefined, (i, n) => say({ id: m.id, at: [i, n] }));
      say({ id: m.id, blob: made.blob });
    } catch { say({ id: m.id, blob: null }); }
    releasePhotos(ids);
    releaseLogos([m.spec.logo?.id]);
  });
}
