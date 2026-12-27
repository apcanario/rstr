// The launcher icons of the Android project, as forms from public/icon.svg: `node tools/launcher.mjs`. The same as in apcanario/vdo.
// The square form is the drawing as it is. The round form, for launchers that cut a shape, is the drawing at 80 %, with its middle in the middle.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const at = (f) => fileURLToPath(new URL(`../${f}`, import.meta.url));
/** How much of its size the round form keeps, and the middle of the drawing (docs/play/README.md, point 4). */
const ROUND = 0.8, X = 48, Y = 57;
/** Only the middle circle of 66 of 108 dp is safe in every launcher of Android, so there the 96 units of the round form take 88 dp. The same in all apps of the family. */
const DP = 88;

/** The parts of the drawing. A source with other parts stops here, so nothing is left out in silence. */
export function parts(svg) {
  const m = /^<svg [^>]*viewBox="0 0 96 96"><rect width="96" height="96" fill="([^"]+)"\/><path fill="([^"]+)" d="([^"]+)"\/><circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="([^"]+)"\/><\/svg>$/.exec(svg.trim());
  if (!m) throw new Error('public/icon.svg is not a ground, one path and one circle: change tools/launcher.mjs too');
  const [ground, ink, letters, cx, cy, r, dot] = m.slice(1);
  return { ground, ink, letters, dot, circle: `M${cx - r} ${cy}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0z` };
}

/** Each file of the Android project that holds the icon, by its path. */
export function android(svg) {
  const p = parts(svg), res = 'android/app/src/main/res/', note = '<!-- Made from public/icon.svg by `node tools/launcher.mjs`. Do not edit. -->';
  const file = (body) => `<?xml version="1.0" encoding="utf-8"?>\n${note}\n${body}`;
  const shape = (d, colour, left) => `${left}<path android:pathData="${d}" android:fillColor="${colour}" />\n`;
  const marks = (ink, dot, left) => shape(p.letters, ink, left) + shape(p.circle, dot, left);
  const vector = (dp, view, body) => file(`<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="${dp}dp" android:height="${dp}dp" android:viewportWidth="${view}" android:viewportHeight="${view}">\n${body}</vector>\n`);
  const middle = (scale, view, ink, dot) => `    <group android:pivotX="${X}" android:pivotY="${Y}" android:scaleX="${scale}" android:scaleY="${scale}" android:translateX="${view / 2 - X}" android:translateY="${view / 2 - Y}">\n${marks(ink, dot, '        ')}    </group>\n`;
  const small = +(ROUND * DP / 96).toFixed(5);
  const adaptive = file('<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background" />\n    <foreground android:drawable="@drawable/ic_launcher_foreground" />\n    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />\n</adaptive-icon>\n');
  return {
    [`${res}drawable/ic_launcher_foreground.xml`]: vector(108, 108, middle(small, 108, p.ink, p.dot)),
    // one colour: Android 13 and later gives it the colours of the person
    [`${res}drawable/ic_launcher_monochrome.xml`]: vector(108, 108, middle(small, 108, '#fff', '#fff')),
    [`${res}mipmap-anydpi-v26/ic_launcher.xml`]: adaptive,
    [`${res}mipmap-anydpi-v26/ic_launcher_round.xml`]: adaptive,
    // for Android 7: later ones take the files in mipmap-anydpi-v26
    [`${res}mipmap-anydpi/ic_launcher.xml`]: vector(48, 96, shape('M0 0h96v96H0z', p.ground, '    ') + marks(p.ink, p.dot, '    ')),
    [`${res}mipmap-anydpi/ic_launcher_round.xml`]: vector(48, 96, shape('M0 48a48 48 0 1 1 96 0a48 48 0 1 1 -96 0z', p.ground, '    ') + middle(ROUND, 96, p.ink, p.dot)),
    [`${res}values/ic_launcher_background.xml`]: file(`<resources>\n    <color name="ic_launcher_background">${p.ground}</color>\n</resources>\n`),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [file, text] of Object.entries(android(readFileSync(at('public/icon.svg'), 'utf8')))) { mkdirSync(dirname(at(file)), { recursive: true }); writeFileSync(at(file), text); console.log(file); }
}
