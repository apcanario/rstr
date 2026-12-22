// The media kit's harness (copied into .media/app by shots.sh; never shipped). ?scene= names what the app shows before
// the shot: every pairing's faces from the bundle, then one fixed design, then for `photo` the sample photo through the
// app's own file input. body[data-ready] says it is drawn.
const scene = new URLSearchParams(location.search).get('scene');
const DESIGNS = {
  simple: { style: 'swiss', dialect: 'zurich', seeds: [23, 24, 25, 26] },
  look: { style: 'swiss', dialect: 'now', seeds: [23, 24, 25, 26] },
  photo: { style: 'swiss', dialect: 'zurich', seeds: [15, 16, 17, 18] },
};

const until = async (what, test) => {
  for (let i = 0; i < 600; i++) {
    if (test()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`media harness: no ${what} after 60 s`);
};

async function run() {
  const d = DESIGNS[scene];
  if (!d) throw new Error(`media harness: unknown scene ${scene}`);
  await until('app', () => window.__rstr);
  const rstr = window.__rstr;
  await rstr.ready;
  for (const style of ['swiss', 'pomo', 'brutal', 'vapor', 'tiles', 'bauhaus']) {
    for (const id of rstr.fonts.pairings(style)) {
      if (!(await rstr.fonts.ensure(id, 30000))) throw new Error(`media harness: ${id} did not load`);
      await rstr.fonts.ensureWeights(id, 30000);
    }
  }
  const x = rstr.spec();
  const [layout, colour, graphic, type] = d.seeds;
  Object.assign(x, { style: d.style, format: '3:4', mode: 'light', finish: 'clean', marks: 'off', params: {}, photo: null });
  x.seeds = { layout, colour, graphic, type };
  x.pick = { palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: d.dialect, elements: null, mood: null, energy: null };
  rstr.app.load(x);
  await rstr.idle();
  if (scene === 'photo') {
    const blob = await (await fetch('./coffee.png')).blob();
    const files = new DataTransfer();
    files.items.add(new File([blob], 'coffee.png', { type: 'image/png' }));
    const input = document.querySelector('[data-testid="photo-input"]');
    input.files = files.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await until('photo', () => rstr.spec().photo);
    await rstr.idle();
    await new Promise((r) => setTimeout(r, 800));
    await rstr.idle();
  }
  document.body.dataset.ready = '1';
}

run();
