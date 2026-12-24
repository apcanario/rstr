import { render as mount } from 'preact';
import { App } from './app/App';
import { mount as listen } from './lib/core.js';
import './lib/sheet.js';
import './lib/choice.js';
import './lib/tabs.js';
import './lib/lib.css';
import './app/app.css';
import { loadCoreFonts } from './fonts';

// spec 6: the service worker caches every font file fetched, so a pairing used once works offline
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);

// the parts of the library in the page: their listeners are on the document, once
listen(document);
const ready = loadCoreFonts();
mount(<App ready={ready} />, document.getElementById('app')!);
