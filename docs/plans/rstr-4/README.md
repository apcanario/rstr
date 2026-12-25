# RSTR-4: the memory of Export, the engine file-out, old faults

2026-12-24. Branch `restructure/RSTR-2`, begun from `main` at `cace7ea` (RSTR-3 merged; Pedro approved the mark of the focus and the words "tap deletes"). How to work here: `docs/plans/rstr-3/how.md`.

## The row, in this order
1. **The memory of the Export sheet**, measured again: 36 openings; 600 MB is too much for a phone. Find what is not let go.
2. **Item 142 with the engine `file-out`**, on `main` of apcanario/toolkit since 24 Dec, 19:08 UTC.
3. **The worst faults of item 149.**

One pull request; the conductor merges on green. A new word on the screen or a changed look goes to the conductor first, and Pedro decides. The line for `.agent/gate.toml` stays out: it needs Pedro's label and comes with the template. To the conductor only: done, blocked, or a decision, in 8 lines at most.

## State
- 21:13 UTC: begun. Nothing built.
- Before (1): item 150, a fault of RSTR-3 that was on `main` (Save in Export waited for ever); its deploy was replaced by the next one before it was done, so it was never on the site; a pull request of its own.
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
2. **A tab that starts again** (`src/app/start.ts`, `src/app/tabs.ts`). Each open tab holds a lock with the name of its design. When another tab wrote last, the start asks if a tab still has the design of the storage open.
   - Yes: this tab goes on with its own design, steps, locks and mode (`rstr.tab.v1` in `sessionStorage`), and the start alone writes nothing over the other one. The first change does; where the other tab is gone by then, its design is put in as a step back.
   - No: it goes on with the design that was written last. Its own steps and its own design are the steps back from it; the locks and the mode are those of the storage.
   - Kept is of all tabs, as before. A new tab has what was written last, as before.
3. **The focus of the keyboard.** After each drawing, when a key took its own control away or put it off, the focus goes to the same control where it is there again, else to the first one in the nearest part of the panel that is left (`src/app/keepfocus.ts`). One rule for the panel, not a name for each button. It works only after a key, not after a tap, and never from a text field.

No new word on the screen and no new look: 96 states are the same as on `main`, picture and words.

## Proof
- `npm run front`: the record is of `7d2cdec`, with four new cases; `known.json` has three rules (`tools/rules.py` wrote them).
- `node tests/front/own.mjs`: three new cases; plants: three new. `node tests/front/tabs.mjs`: five new cases; the case of the photo that only tab 2 uses is shorter, because tab 1 no longer takes that design.
- `tests/letgo.test.ts`, `tests/aheadlogic.test.ts`.
- Planted faults of the page: 77 of 78 found; the last one added the ring round the focus, which the app has since RSTR-3, and is a thicker ring now: found. Of the own fonts all but one in a run beside other work, "a font goes while a print file is made"; alone it was found three times of three. That case needs the removal to come before the page is done, so a loaded machine can miss the fault; it cannot fail without one.
- Not proved by a plant: "the same control where it is there again". In each case that is known, the nearest first control is that same one.

## 4. The gate on `main`: 13 minutes, then over 27
From the logs of the Pages runs of `3304ced` (13 min 33 s) and `cace7ea` (stopped in the gate after 27 min, with 6 of 17 smoke parts still to do).

- **Cause.** Pull request 21 changed two lines of `vite.config.ts` (the bundle runs as a worker too). `.agent/gate.toml` says that such a file can break anything (`force`): all 47 test files and all 17 smoke parts, 2138 s of work by the numbers of `gate.py`. The pull request had six machines for it (8 min); `pages.yml` has one. RSTR-2 ran 8 test files and 2 parts.
- **It stays so until one run deploys.** The base is the last commit that was deployed. The run of 21 was replaced, so the run of 22 has the same work again.
- **It would not have deployed.** `tests/ahead.test.ts` had failed in it: 26.3 s for a file that my test wanted in 25, on a machine with other tests beside it. A fault of the test. The two times of the clock in `tests/front/ahead.mjs` are gone: one asks now if the page drew a file, the other is a test on a held clock (`tests/aheadlogic.test.ts`: a tap waits 3 s for a worker that hangs, 45 s and 150 s for one that goes silent).
- **The way back to about 13 minutes with no test left out:** `pages.diff` here. `pages.yml` shares the steps out over machines as the check `gate` does (`scripts/guard/run.sh split` and `cell`). By `gate.py`: 394 s for the longest machine, not 2138 s, plus the start of three jobs one after the other. This row itself changes nothing under `.github/`. Tried here: the plan for three bases, and one machine with one step. Not tried: the workflow on GitHub.
- With no change of `pages.yml`, this row has 7 smoke parts and 1617 s of work on one machine.
- **What came after** (pull requests 22 to 25, before this row): the engine fits a text once for each design, and the long tests start first. Unit in one piece on GitHub: 539 s, then 876 on a slow machine, then 472 with the faster engine. The first green deploy was `4f0ec5d`, 33 minutes. Every limit of time in a test with a browser is gone (pull request 25). So the diff is still what makes the deploy short. Pedro said yes to it on 25 Dec 2026, and it is in `pages.yml` (pull request 26). Its first run was red: `pages.diff` has two faults (`plan.txt` in the checkout; a machine with no steps). The repair is the sixth entry in `docs/CHANGELOG.md`; do not use `pages.diff` as it stands.

## Reader (one fresh agent, 41 minutes, on 51b4cd0): what was done
1. **New, the worst.** Tab A is open and old; tab B makes a design with a photo and closes; A starts again: it writes its old design over B's at once, and B's photo is cleared 5 s later. A `?s=` address in A does the same. A start alone must write nothing over a newer design **Repaired** (`src/app/start.ts`; two cases in `tabs.mjs`, `tests/start.test.ts`).
2. **New.** `keepFocus` after typing: when the screen gets lower the field goes, the focus lands on a button, and the next space presses it (the Headline became `body`). **Repaired** (a case of behaviour).
3. **Old.** A font that is still being read when Save is tapped comes into that Save: `quiet()` is asked before the file is read, not again before it is written and listed. **Repaired** (a case in `own.mjs`). `removeFont` has the same gap for some ms, and keeps it.
4. **New, small.** Two fonts removed in one Save: the row of the first comes back until the files are there **Repaired** (a case in `own.mjs`).
5. **New, only with a simulated error.** The storage of the tab cannot be written: the older text in it comes back at the next start. A damaged text drops the steps, though the storage has them. **Repaired** (`tests/start.test.ts`).
6. **Old, small.** After Save and a closed sheet two workers stay **Repaired** (`tests/aheadlogic.test.ts`).
7. **Old.** A photo of a tab that was put away is cleared by the other tab: item 154.
8. **In a model only.** Workers that go silent with big files cost 150 s each, one after the other (438 s at worst). **Repaired:** after the first the page makes the rest (`tests/aheadlogic.test.ts`).

Held: 1500 random orders of the worker list and 8 random runs of the real app with no wrong file; 90 new designs byte for byte and pixel for pixel as `cace7ea`; own fonts with two tabs; blocked storage; Enter on 182 controls; three posters by touch. Not tried: a phone, Safari, Firefox, a tab that the browser brings back, a full storage.

### The repairs, read by a second fresh agent (8 minutes, on ba57fc1)
Its question was right and mine was wrong: "is a tab open" and not "is the tab open that has this design".
1. Three tabs, the last one that wrote is closed, an older one starts beside the third: the closed one's design was in no tab, no storage and no step. **Repaired.**
2. A full storage: the second start went back to an older design. **Repaired.**
3. A tab that started alone kept its design and lost its steps. **Repaired.**
4. A reload of 5 s is enough to lose a photo of item 154. Old; the item says it now.
5. to 7. With planted faults: a browser that never answers about its locks gave a blank page (1 s now); a tab storage that takes nothing; a damaged text in the storage of the phone. **Repaired.**
8. A close and a start in the same moment: the closed tab counted as open (4 of 12). **Repaired** by the question at the first change.

Its scripts were run again on the repairs: 1 to 3 and 5 to 7 as wanted, a duplicated tab and a link too. Left as it is: a tab that is open while another one changes something is written over in the storage, and has its design only for as long as the browser keeps the tab. It was always so.
