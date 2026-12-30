import './prelude';
import { render as mount } from 'preact';
import { App } from './app/App';
import { mount as listen } from './lib/core.js';
import './lib/sheet.js';
import './lib/choice.js';
import './lib/pager.js';
import './lib/tabs.js';
import './lib/instruments/touch-pad.js';
import './lib/lib.css';
import './lib/instruments/touch-pad.css';
import './app/base.css';
import './app/app.css';
import { loadCoreFonts } from './fonts';
import { designOpen, sayOpen } from './app/tabs';
import { designId, othersDesign, TAB_KEY } from './app/start';
import { STORE_KEY } from './app/state';
import { makeFilesHere } from './makework';
import { loadOwnFonts } from './ownfonts';

// this file is the page, and the worker that makes files for the Export sheet (./ahead): one bundle, there offline too
if (typeof document === 'undefined') makeFilesHere(); else {
  // spec 6: the service worker caches every font file fetched, so a pairing used once works offline
  if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);

  // the parts of the library in the page: their listeners are on the document, once
  listen(document);
  // and the list of the fonts a person brought (spec 6.1), so the first design drawn can name one
  const ready = Promise.all([loadCoreFonts(), loadOwnFonts()]).then(() => undefined);
  const go = (open: boolean) => { sayOpen(); mount(<App ready={ready} open={open} />, document.getElementById('app')!); };
  // only a tab that starts again after another one wrote has to ask if that one still has its design open
  let theirs = null;
  try { theirs = othersDesign(localStorage.getItem(STORE_KEY), sessionStorage.getItem(TAB_KEY)); } catch { /* blocked: there is no other */ }
  if (theirs) void designOpen(designId(theirs), true).then(go); else go(false);
}
