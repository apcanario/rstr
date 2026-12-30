# HK-57: rstr takes a second theme

**One app, two themes: a theme is a folder, and `node tools/build.mjs --theme <folder> --out <folder> --name <name>` lays it over the app.** rstr itself has an empty theme and is as it was. What a theme can say stands in one place, `src/look.ts`, and each thing has the answer of rstr.

## What is the same as in esc
The words of the build, the four files of a theme (`tokens.css`, `front/parts.css`, `style.css`, `front/theme.js`), and `LOOK`, `key`, `slots`, `bar-start`, `bar-end`, `start(app)`, `drawn(...)`. `tools/apps.mjs` of hikite calls the build as it does for esc. `package.json` has `files`, so a repo that takes rstr gets the app and not its record.

## Where each place of the drawing is
| The drawing of poster (hikite, `design/tries/apps/README.md`) | In `src/look.ts` |
|---|---|
| The order of the rows, three columns | `frame`: the places in order, on a phone and on a desktop; the sheet of the theme sets the columns |
| Undo, Keep and Kept in the bar; Shuffle and Export at the foot | `bar`, `foot` |
| The menu, a door | `menu`: Simple or Advanced, Kept, the full view, the seed, own fonts, privacy |
| `tiles` and `line`: the names of the controls in a row, the chosen one over it; on a desktop all open | `panel`: `names`, `open` |
| A row that scrolls, with a square and an arrow | `lanes`; `rowMax` makes a long choice a row and no stepper |
| Formats only in Export | leave `format` out of `frame`: the design then takes the format that is put on |
| "more" of a layer opens the rest | `layer: 'door'` |
| Signs, a word in the place of a sign, a lock with the sign of its part | `icons`, `words` |
| A new sheet slides over the old one | `turn(stage, paint, fresh)` |
| A door that goes away | `away(door)` |

## What was hard, for video, fonts and chords
1. **The storage has more than one name.** rstr has photos, fonts and tabs in databases of their own, beside its settings. With only `key` for the settings, one theme can clear the photos of the other on the same site. Every name goes through `stored()`, and a test finds one that does not.
2. **A theme is loaded where there is no page.** The bundle of rstr is also the worker that makes files. A theme that asks `matchMedia` while it loads (as that of escape does) stops that worker, and nothing says so: the files only come later. So the build loads the theme once without a page and says what is wrong.
3. **The panel had no names.** Its rows were cut into pages, and a finish or a photo row had no word. Each row now has a name beside it (`named`), and rstr shows it nowhere. A test opens each name in four styles and finds a control without one.
4. **A theme takes the place of the whole sheet, so what a page needs to work must not stand in it.** Those rules are apart now, `src/app/base.css`: how a label is measured, the preview under a finger, the colour picker over its swatch.
5. **The app draws the page again and again (Preact).** A theme must not move or fill what the app draws, as escape does with a page that stands still. So places are data, and a part that a theme adds stays in its own slot.

## For the row in hikite (HK-42.1)
- In `theme.ts`, `matchMedia` and `document` stand only inside functions.
- `key` is needed. hikite and rstr are two sites, so poster begins empty there; nothing comes over from rstr.
- `privacy.html`, `icon.svg`, `favicon-48.png` and `apple-touch-icon.png` are those of rstr until the theme has its own in a folder `public`. The page about privacy names rstr.
- The fonts of a poster come from Google when the build has no bundle of them, as on the site of rstr. The bundle is not in git.
- `theme-color` in the head is that of rstr, dark: the theme sets it in `drawn`, as escape does.
- The names of the drawing that differ from the app ("Look" for Finish) go into `words`.
- Not drawn there and not here: a tap on Shuffle while a door is open closes the door first, for a door is a modal dialog.
