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
import './app/app.css';
import { loadCoreFonts } from './fonts';
import { sayOpen } from './app/tabs';
import { makeFilesHere } from './makework';
import { loadOwnFonts } from './ownfonts';

// this file is the page, and the worker that makes files for the Export sheet (./ahead): one bundle, there offline too
if (typeof document === 'undefined') makeFilesHere(); else {
  // spec 6: the service worker caches every font file fetched, so a pairing used once works offline
  if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);

  sayOpen();
  // the parts of the library in the page: their listeners are on the document, once
  listen(document);
  // and the list of the fonts a person brought (spec 6.1), so the first design drawn can name one
  const ready = Promise.all([loadCoreFonts(), loadOwnFonts()]).then(() => undefined);
  mount(<App ready={ready} />, document.getElementById('app')!);
}
