# RSTR-4: the memory of Export, the engine file-out, old faults

2026-12-24. Branch `restructure/RSTR-2`, begun from `main` at `cace7ea` (RSTR-3 merged; Pedro approved the mark of the focus and the words "tap deletes"). How to work here: `docs/plans/rstr-3/how.md`.

## The row, in this order
1. **The memory of the Export sheet**, measured again: 36 openings; 600 MB is too much for a phone. Find what is not let go.
2. **Item 142 with the engine `file-out`**, on `main` of apcanario/toolkit since 24 Dec, 19:08 UTC.
3. **The worst faults of item 149.**

One pull request; the conductor merges on green. A new word on the screen or a changed look goes to the conductor first, and Pedro decides. The line for `.agent/gate.toml` stays out: it needs Pedro's label and comes with the template. To the conductor only: done, blocked, or a decision, in 8 lines at most.

## State
- 21:13 UTC: begun. Nothing built.
- Before (1): item 150, a fault of RSTR-3 that was live (Save in Export waited for ever); a pull request of its own.
- Item 150 is on `main` (pull request 22).

## 1. The memory of Export
Measured in this container, Chromium 153, the whole process of the page with its workers (`tools/peak.mjs`, `tools/openings.mjs`); a poster at 9:16; MB.

| one file with Save | peak before | peak now | after it before | after it now |
|---|---|---|---|---|
| Grain 3x | 863 | 451 | 584 | 206 |
| VHS 3x | 743 | 505 | 251 | 210 |
| Grunge 2x | 675 (`3304ced`) | 357 | 363 (`3304ced`) | 257 |

At rest it is about 200. "Before" is `cace7ea`, but for Grunge, where that commit met the fault of item 150. The files are the same, byte for byte, and take the same time.

What was not let go:
- **The worker of a big file.** All that it took stayed with it for as long as it lived. It goes now with its 3x or Print file, and a new one starts for the next.
- **The layers and the reads of a finish.** At 3x each has up to 75 MB; a finish makes some twenty and left them to the browser. `letGo` (`src/engine/view.ts`) gives each back at once. For a read, only sending it to a closed port does that; `ArrayBuffer.transfer(0)` made it worse (`tools/bare.mjs`: 154 MB, 721 with nothing done, 937 with `transfer`).
- **The page's own big layers**, where the page makes the file: `dropBig`.

36 openings with a file stopped half way each time (Grain, 2x and 3x): 202 MB before, 249 after, JavaScript 11 MB. No leak.

Tried and left out: strips in the worker. The peak falls to 373, and the file takes three times as long (10.2 s, not 3.2).

Not measured: a phone, Safari, Firefox.

## 2. The engine `file-out`
Taken: `canShare` and `save(file, 4000)`. Not taken: its `share`. It gives `false` both for a sheet that a person closed and for a tap that came too late, and rstr must say "Files ready: tap Share again" for the second alone. A wish for the toolkit: `share` says which of the two it was.

Left of item 142: rows 4 and 11, with the reason in the item.

## 3. The old faults of item 149
1. **A person's own font that is removed right after Save.** From the tap until the last file is there, the list of the fonts stays as it is (`holdOwnFonts`, `src/ownfonts.ts`): a removal, an added file and the list of another tab wait for it. The row of the font goes at once. When the app is closed in those seconds, the font stays.
2. **A tab that starts again** has its own design, its own steps, locks and mode, from the storage of the tab (`rstr.tab.v1` in `sessionStorage`). Kept is of all tabs, as before. A new tab has the design that was written last, as before.
3. **The focus of the keyboard.** After each drawing, when a key took its own control away or put it off, the focus goes to the same control where it is there again, else to the first one in the nearest part of the panel that is left (`src/app/keepfocus.ts`). One rule for the panel, not a name for each button. It works only after a key, not after a tap.

No new word on the screen and no new look: 96 states are the same as on `main`, picture and words.

## Proof
- `npm run front`: the record is of `7d2cdec`, with three new cases; `known.json` has three rules, one for each of them.
- `node tests/front/own.mjs`: one new case; plants: two new. `node tests/front/tabs.mjs`: one new case; the case of the photo that only tab 2 uses is shorter, because tab 1 no longer takes that design.
- `tests/letgo.test.ts`, `tests/aheadlogic.test.ts`.
- Not proved by a plant: "the same control where it is there again". In each case that is known, the nearest first control is that same one.
