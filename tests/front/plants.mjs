// Planted faults: a change of the app that a person could see or meet. `npm run front -- plant` builds the app with each one, in a folder of its
// own, and looks if the record finds it. see: states to look at; feel: cases; hear: exported files.
const file = name => (from, to) => ({ [name]: t => t.replace(from, to) });
const app = file('src/app/App.tsx'), css = file('src/app/app.css'), state = file('src/app/state.ts'), preview = file('src/app/Preview.tsx'), gesture = file('src/app/gesture.ts'), fit = file('src/app/fit.ts'), sheet = file('src/app/Sheet.tsx'), part = file('src/app/part.ts'), engine = n => file(`src/engine/${n}.ts`), rule = r => css('.scrim {', `${r}\n.scrim {`);
export const PLANTS = [
  // ---- the look ----
  { name: 'the row of the locks is 1 px lower', files: css('.lock { height: 48px', '.lock { height: 49px'), see: ['p390 home'] },
  { name: 'the scrim is one step lighter', files: css('background: #000000a0', 'background: #0000009f'), see: ['p390 export'] },
  { name: 'the words of a switch that is off are a little lighter', files: css('.hint { flex: 1; text-align: center; font-size: 12px; color: #f1efe980', '.hint { flex: 1; text-align: center; font-size: 12px; color: #f1efe981'), see: ['p390 kept'] },
  { name: 'a sheet has a corner of 17 px', files: css('border-radius: 18px 18px 0 0', 'border-radius: 17px 18px 0 0'), see: ['desk kept'] },
  { name: 'a label is shortened and does not shrink', files: fit('MIN_SCALE = 0.72', 'MIN_SCALE = 0.99'), see: ['p390 adv-style'] },
  { name: 'a hover rule for a mouse', files: rule('.tabs button:hover { color: #fff; }'), see: ['desk hover-tab'] },
  { name: 'a ring round the button that has the focus', files: rule('.shuffle:focus-visible { outline: 2px solid; }'), see: ['p390 focus-shuffle'] },
  { name: 'the wrong tab is said to be chosen', files: app('aria-selected={tab === t}', "aria-selected={t === 'text'}"), see: ['p390 home'] },
  { name: 'Close of a sheet has no name', files: app('data-el="close" aria-label="Close"', 'data-el="close"'), see: ['p390 export'] },
  { name: 'a picture of Kept is of its neighbour', files: app('s = kept[keptPage * KEPT_PAGE + i]', 's = kept[keptPage * KEPT_PAGE + (i ^ 1)]'), see: ['p390 kept'] },
  { name: 'the poster is drawn with the seed of its neighbour', files: file('src/engines/random.js')('let a = seed >>> 0;', 'let a = (seed + 1) >>> 0;'), see: ['p390 home'] },
  // ---- what a hand does ----
  { name: 'Shuffle does not look at the lock on Type', files: state('if (locks[f]) continue;', "if (locks[f] && f !== 'type') continue;"), feel: ['lock: each one'] },
  { name: 'Back keeps 29 steps', files: state('BACK_STEPS = 30', 'BACK_STEPS = 29'), feel: ['shuffle: 32'] },
  { name: 'a hold of 0.7 s deletes, not of 0.6 s', files: app('deleteKept(i); }, 600)', 'deleteKept(i); }, 700)'), feel: ['kept: a hold of'] },
  { name: 'a swipe to the left goes back', files: gesture("dx < 0 ? 'shuffle' : 'back'", "dx > 0 ? 'shuffle' : 'back'"), feel: ['preview: a swipe'] },
  { name: 'the zoom stops at 3.9x', files: engine('preview')(/ZOOM_MAX = 4\b/, 'ZOOM_MAX = 3.9'), feel: ['preview: the zoom'] },
  { name: 'a drag of 60 px on the poster opens the preview', files: gesture('Math.hypot(dx, dy) < 10', 'Math.hypot(dx, dy) < 60'), feel: ['preview: a drag of a mouse'] },
  { name: 'the way back leaves the preview open', files: app("addEventListener('popstate', f);", ''), feel: ['preview: the button'] },
  { name: 'each letter is a step back', files: app("setLayerText(s, id, v), 'text:' + id)", 'setLayerText(s, id, v))'), feel: ['text: typed'] },
  { name: 'a tap on the scrim does nothing', files: sheet('if (d.open === false) onClose();', ''), feel: ['sheet: a tap on the scrim'] },
  { name: 'the photo is not kept on the phone', files: file('src/photos.ts')("await tx('readwrite', (s) => s.put({ id, blob, w, h, added: Date.now() }));", ''), feel: ['photo: it is there'] },
  { name: 'the locks are not stored', files: state('locks[f] = r.locks?.[f] === true', 'locks[f] = false'), feel: ['start: a new start'] },
  { name: 'a full storage says nothing', files: app("setSaveNote('Not saved on this phone: storage full')", "setSaveNote('')"), feel: ['start: the storage is full'] },
  { name: 'the address of a file is not given back', files: app('setTimeout(() => URL.revokeObjectURL(a.href), 4000);', ''), feel: ['export: Save, two files'] },
  { name: 'a second tap on Save makes the files again', files: app('data-testid="save" disabled={busy}', 'data-testid="save"'), feel: ['export: Save, two files'] },
  // ---- the parts of the library ----
  { name: 'Escape leaves a sheet open', files: sheet("e.key === 'Escape'", "e.key === 'Esc'"), feel: ['sheet: Escape'] },
  { name: 'a sheet does not hold the focus', files: sheet('d.showModal()', 'd.show()'), feel: ['sheet: Tab in Export'] },
  { name: 'a sheet does not give the focus back', files: sheet('return () => d.close();', ''), feel: ['sheet: Enter on its button'] },
  { name: 'the way back of Android closes a sheet', files: sheet('data-controlled closedby="none"', 'data-controlled'), see: ['p390 export'] },
  { name: 'each choice is a stop of the Tab key', files: part('i === stop ? 0 : -1', '0'), feel: ['keys: Tab over'] },
  { name: 'a held key is many steps back', files: part('if (e.repeat', 'if (!e'), feel: ['keys: an arrow key'] },
  { name: 'a hold goes on when its sheet is closed', files: app('clearTimeout(hold.current.t); setSheet(null)', 'setSheet(null)'), feel: ['kept: Escape during'] },
  { name: 'the arrow keys choose nothing', files: file('src/main.tsx')("import './lib/choice.js';", ''), feel: ['keys: the arrow keys on a row'] },
  { name: 'a tap on the chosen size keeps the line of a failure', files: app('data-row="size" onClick={clearNote}', 'data-row="size"'), feel: ['export: a failure'] },
  // ---- the exported files ----
  { name: 'a JPEG at 0.91 and not 0.92', files: engine('export')('QUALITY = 0.92', 'QUALITY = 0.91'), hear: ['file: swiss 1:1'] },
  { name: 'the name of a file has another width', files: engine('export')('-${width}.', '-${width + 1}.'), hear: ['file: swiss 1:1'] },
  { name: 'Print has 299 dots for an inch', files: engine('formats')(/PRINT_DPI = 300/, 'PRINT_DPI = 299'), hear: ['file: swiss A jpeg print'] },
];
