// Every screen, sheet and state of the app that a move of its controls to the library can touch. Each one begins on a fresh page, on fixed seeds and a fixed clock.
export const T = id => `[data-testid=${id}]`, D = (k, v) => `[data-${k}="${v}"]`;
export const SEEDS = { layout: 11, colour: 22, graphic: 33, type: 44 };
/** A design: seeds from one number, and what it is given. */
export const design = (n, more = {}) => ({ v: 4, style: 'swiss', format: '3:4', mode: 'light', finish: 'clean', marks: 'off', seeds: Object.fromEntries(Object.entries(SEEDS).map(([k, v]) => [k, v * 1000 + n])), pick: {}, photo: null, params: {},
  text: [{ id: 'a', level: 'headline', v: 'Slow water', on: true, pos: null }, { id: 'b', level: 'subhead', v: 'Four nights of sound', on: true, pos: null }, { id: 'c', level: 'data', v: [{ k: 'Where', v: 'Lisboa' }, { k: 'When', v: '23 Nov' }], on: true, pos: null }], ...more });
const STYLES = ['swiss', 'brutal', 'pomo', 'vapor', 'tiles', 'bauhaus'], FORMATS = ['1:1', '3:4', '9:16', 'A'];
export const KEPT = n => Array.from({ length: n }, (_, i) => design(i + 1, { style: STYLES[i % 6], format: FORMATS[i % 4], mode: i % 2 ? 'dark' : 'light' }));
export const tab = t => a => a.tap(D('tab', t)), on = (...steps) => async a => { for (const s of steps) await (typeof s === 'function' ? s(a) : a.tap(s)); await a.run(1000); };
export const advanced = t => on(T('advanced'), tab(t));
export const page = n => async a => { for (let i = 0; i < n; i++) await a.tap('.chips .step, .chips [aria-pressed=false]'); };
/** The last page of a tab, however many there are: a new style begins one more on the Style tab. */
export const lastPage = async a => { for (let i = 0; i < 9 && await a.page.evaluate(() => { const [n, all] = (document.querySelector('.chips .step')?.textContent ?? '1/1').split('/'); return n !== all; }); i++) await a.tap('.chips .step'); };
export const photo = (f = 'photo') => async a => { await a.file('photo-input', f); await a.run(1000); }, logo = (f = 'svg') => async a => { await a.file('logo-input', f); await a.run(1000); };
const keptSheet = { saved: { spec: design(5), kept: KEPT(8) } }, adv = (spec = design(5)) => ({ saved: { spec, advanced: true } });
export const pinch = async a => { await a.fingers([[[-40, 0], [40, 0]], [[-60, 0], [60, 0]], [[-100, 0], [100, 0]]]); await a.run(1000); };
const simple = { home: a => a.run(1000), text: on(tab('text')), 'text-edit': on(tab('text'), '[data-more]'), photo: on(tab('photo')), 'photo-in': on(tab('photo'), photo()), colour: on(tab('colour')), look: on(tab('look')) };
const ADV = ['style', 'layout', 'graphic', 'type', 'colour', 'text', 'photo'], advTabs = Object.fromEntries(ADV.map(t => [`adv-${t}`, { ...adv(), go: on(tab(t)) }]));
const sheets = { 'kept-empty': on(T('kept')), kept: { ...keptSheet, go: on(T('kept')) }, export: on(T('export')), 'export-print': { saved: { spec: design(5, { format: 'A' }) }, go: on(T('export'), D('size', 'print'), D('bleed', '3mm')) }, preview: on(T('expand')) };
export const STATES = {
  p390: { ...simple, ...advTabs, ...sheets,
    'kept-page-2': { ...keptSheet, go: on(T('kept'), T('kept-next')) },
    'export-two': on(T('export'), D('fmt', '1:1'), D('kind', 'webp'), D('size', '2x')), 'export-share': { share: 'ok', go: on(T('export')) }, 'export-photo-logo': { ...adv(), go: on(tab('photo'), photo(), T('to-logo'), logo('logo'), T('export'), D('size', '3x')) },
    'export-cannot': { query: '?maxpx=4000000', go: on(T('export')) }, 'export-failed': { query: '?failenc=3000000', go: on(T('export'), D('size', '2x'), T('save'), a => a.run(500)) },
    'preview-zoom': on(T('expand'), pinch), 'locks-on': on(D('lock', 'layout'), D('lock', 'type')), shuffled: on(T('shuffle'), T('shuffle')), kept1: on(T('keep'), a => a.run(1300)), 'kept-flash': async a => { await a.tap(T('keep')); await a.run(100); }, copied: async a => { await a.tap(T('seed')); await a.run(100); },
    ...Object.fromEntries(STYLES.map((s, i) => [`style-${s}`, { saved: { spec: design(7, { style: s, format: FORMATS[i % 4], mode: i % 2 ? 'dark' : 'light' }) }, go: a => a.run(1000) }])),
    ...Object.fromEntries(['grain', 'grunge', 'vhs', 'glitch'].map(f => [`finish-${f}`, { saved: { spec: design(9, { finish: f, marks: 'full' }) }, go: on(tab('look')) }])),
    'adv-style-2': { ...adv(), go: on(page(1)) }, 'adv-style-3': { ...adv(), go: on(lastPage) }, 'adv-graphic-3': { ...adv(), go: on(tab('graphic'), page(2)) }, 'adv-colour-2': { ...adv(), go: on(tab('colour'), page(1)) }, 'adv-text-edit': { ...adv(), go: on(tab('text'), '[data-more]') },
    'adv-photo-in': { ...adv(), go: on(tab('photo'), photo()) }, 'adv-logo': { ...adv(), go: on(tab('photo'), T('to-logo')) }, 'adv-logo-in': { ...adv(), go: on(tab('photo'), T('to-logo'), logo(), D('logo-colour', 'map')) },
    'tiles-photo': { ...adv(design(5, { style: 'tiles' })), go: on(tab('photo'), photo()) }, 'tiles-layout': { ...adv(design(5, { style: 'tiles' })), go: on(tab('layout')) },
    'storage-full': { broken: 'full', go: a => a.run(1000) }, 'steps-full': { broken: 'full of steps', go: on(T('shuffle')) }, 'font-offline': { offline: true, saved: { spec: design(5, { pick: { pairing: null }, style: 'vapor' }) }, go: a => a.run(5000) },
    'flagged': { saved: { spec: design(5, { style: 'brutal', format: '1:1', text: Array.from({ length: 8 }, (_, i) => ({ id: `t${i}`, level: 'headline', v: 'A very long headline that goes on and on', on: true, pos: null })) }) }, go: on(tab('text')) },
    'photo-gone': { saved: { spec: design(5, { photo: { id: 'pgone', treatment: null, place: null } }) }, go: on(tab('photo')) }, 'photo-bad': on(tab('photo'), photo('bad')),
    'focus-shuffle': async a => { await a.page.focus(T('shuffle')); await a.run(100); }, 'focus-field': on(tab('text'), '[data-field]'), 'press-shuffle': async a => { await a.press(T('shuffle')); },
    dark: { media: { colorScheme: 'light', contrast: 'more' }, go: a => a.run(1000) }, 'forced-colours': { media: { forcedColors: 'active' }, go: on(T('export')) } },
  low: { ...simple, 'adv-style': advTabs['adv-style'], 'adv-colour': advTabs['adv-colour'], 'mood-energy': on(page(1)), kept: sheets.kept, export: sheets.export, 'export-print': sheets['export-print'], preview: sheets.preview },
  desk: { ...simple, ...advTabs, ...sheets, 'hover-tab': async a => { await a.move(D('tab', 'text')); await a.run(200); } },
};
// the pictures of the gate: the rest are looked at in a full run
export const PICTURES = [...['home', 'text', 'photo-in', 'colour', 'look', 'kept-empty', 'kept', 'export', 'export-print', 'export-failed', 'preview', 'preview-zoom', 'adv-style', 'adv-colour', 'adv-logo-in', 'locks-on'].map(s => `p390 ${s}`), 'low home', 'low kept', 'low export-print', 'desk home', 'desk kept', 'desk export', 'desk preview'];
