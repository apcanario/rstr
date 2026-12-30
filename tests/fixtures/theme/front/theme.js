// A theme for the tests alone (tests/front/theme.mjs): it says each thing that src/look.ts lets a theme say.
const seen = { start: 0, drawn: 0, turn: 0, fresh: 0, away: 0 };
export default {
  key: 'second.poster',
  slots: { 'bar-start': '<a class="link" href="../" aria-label="Back to all">‹</a>', 'bar-end': '<i data-end></i>', 'menu-end': '<p data-menu-end>the end of the menu</p>' },
  frame: { phone: ['bar', 'stage', 'locks', 'panel', 'tabs', 'foot'], desk: ['bar', 'tabs', 'stage', 'panel', 'locks', 'foot'] },
  bar: ['name', 'back', 'keep', 'kept', 'menu'], foot: ['export', 'shuffle'], menu: ['mode', 'kept', 'full', 'seed', 'fonts', 'privacy'],
  panel: { phone: 'names', desk: 'open' }, rowMax: 40, lanes: true, layer: 'door',
  icons: { close: 'done', more: 'more', 'unlock layout': '<svg viewBox="0 0 24 24"><path d="M4 3h16v18H4z"/></svg>' },
  words: { Shuffle: 'Another one' },
  // the old picture goes away to the left, over the new one
  turn(stage, paint, fresh) {
    seen.turn++;
    if (fresh) seen.fresh++;
    if (!fresh || stage.width < 2) return paint();
    const was = Object.assign(document.createElement('canvas'), { width: stage.width, height: stage.height, className: 'was' }), r = stage.getBoundingClientRect(), box = stage.parentElement.getBoundingClientRect();
    was.getContext('2d').drawImage(stage, 0, 0);
    Object.assign(was.style, { left: `${r.left - box.left}px`, top: `${r.top - box.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    paint();
    stage.after(was);
    const gone = () => was.remove();
    was.animate([{ transform: 'none' }, { transform: 'translateX(-120%)' }], 200).finished.then(gone, gone);
  },
  away() { seen.away++; },
  start(app) { seen.start++; window.__theme = { seen, app }; },
  drawn(now) { seen.drawn++; document.body.dataset.door = now.door ?? ''; },
};
