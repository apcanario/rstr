# Bundle 15 viewer check: carried engineering (R20)

Viewer: a fresh Opus 5.5 agent (claude-opus-5-5). HEAD 3ba95e6 (R20 close; the code is the fixer's ec9ce83, written as 8577821 before the rebase). Read: `CLAUDE.md`, spec 7.1, 7.2, 8.3, 8.4, 9, 10.3, row R20 (`git show a0da6b1:docs/BACKLOG.md`, the row text; the queue now holds only the Done line), `docs/reviews/R20.md`, the R20 changelog entry, the PROCESS entry, `README.md`. I changed no source file.

Status of this file: final.

## Scripts

(each run detached, log ending in `exit N`, on 3ba95e6, 20 to 21 Dec 2026)

- `tsc --noEmit`: exit 0. `vite build`: exit 0.
- Smoke `track` (`RSTR_SMOKE_PARTS=track python3 tools/smoke.py`): exit 0, `smoke: passed (parts track only)`. 24 runs (3 styles x 2 ends x 4 formats), each 2800 designs (200 seed sets, every text variant, light and dark), every pairing drawn (Brutalist 27, Postmodern 8, Vaporwave 8), 0 fallbacks, 0 failing. Matches the changelog and the R20 review.
- Probe of the app (built `dist`, headless Chrome, 360 x 640, scale 2.625; script `/tmp/v15/scr/probe.py`, not kept): Brutalist Heavy, Postmodern ice cream and Vaporwave, 4 seed sets each, light and dark, Advanced, Type tab. Tracking is on the Type tab's page with Pairing; the slider is 108 x 48 px in a row 270 x 48; `appcheck.LAYOUT_JS` finds nothing on that page (no wrap, scroll, overlap or control under 48 px). Moving the slider to its max writes `type.track` 0.08 / 0.12 / 0.04 to the spec and the Scene's title carries the tracking (Heavy 16 px at its 200 px set size; ice cream 12.96 and 10.56; Vaporwave 4.84 to 7.24). On two ice cream seed sets the title is on letter tiles and the control is not shown, as spec 10.3 says. No page error.
- Smoke `e3`: exit 0, `smoke: passed (parts e3 only)`, engine checks 1317 s. Guard put back over the R19 seeds, Vaporwave: Grain 5/286 (1.7%), Grunge 9/286 (3.1%), VHS 0, Glitch 0 (R7 16 and 25); highest elsewhere Postmodern Grunge 18/587 (3.1%). Vaporwave Grain mean 13.08 (bar 9.80), Grunge 18.35 (bar 14). Chrome: 146 titles, 4992 cells read, 1576 under the target on Clean, 1430 raised, inner outline in 1548 cells, least fill kept 69% of a title and 60% of a cell, lowest cell as drawn 2.16:1. Glitch on the R26, R24 and R7 baselines. All match the changelog.
- Mutation (scratch copy `/tmp/v15/mut`, not the repo): the third round of marks taken out (`src/engine/marks.ts:422`, the `[false, 3, true]` round removed).
  - `npx vitest run tests/r20.test.ts -t marks`: exit 1. Only "marks full, heavy" fails (2 designs: 3:4 and A, `screen`, quarter turn, slashes + status). The three other marks tests of `r20.test.ts` (light unpinned, light Heavy, full unpinned) pass without the round.
  - `npx vitest run tests/brutal.test.ts tests/marks.test.ts`: exit 0, 41 passed: `brutal.test.ts:279` (light, 800 designs) passes without the round.
  - Real fonts, the mutant's build (script `/tmp/v15/scr/marksreal.py`, the free-marks count of smoke `e2`, 200 seed sets per format, light and dark): light Heavy A 1 design under three (`title-bottom`, quarter turn, slashes + status); full Heavy A 2; every other case 0. So smoke `e2` would fail at light and full without the round; on the stub only the full Heavy test would (finding M1).
- Smoke `e2`: exit 0, `smoke: passed (parts e2 only)`, engine checks 2075 s, 0 FAIL, 0 WARN. Brutalist free marks with real fonts: 0 of 200 designs under three in every format, light and full, unpinned and Heavy. Copier, cropped and outlined-line checks as in the R20 review.
- Test files run alone (`npx vitest run tests/<file>`), each exit 0: `r20.test.ts` 14 passed; `vapor.test.ts` 13; `pomo.test.ts` 27; `finish.test.ts` 33; `heavy.test.ts` 30; `brutal.test.ts` 19; `advanced.test.ts` 26 (994 s). 162 passed in all.
- Pages deploy of 3ba95e6 (run 50693363270, which holds the close commit 19222e8 too): success, build 57 m 57 s. So the CI timeout of Carried R20 (from R32) did not recur on this push (one run; not proof it cannot).
- **Not run by me:** the whole `npm run check` and the whole `npm run smoke`; test files other than the seven above (32 of 39); smoke parts `e1`, `e4` (so the export WARN limits, `EXPORT_WARN_X = 3` and `THROTTLE_WARN_X = 2`, were not timed by me), `e5`, `library`, `moods`, `logo`, `tiles`, `japanese`, `export`, `fonts`, `bench`, `app`; `npm run sheet`. For those the evidence is the fixer's runs on 8577821 (now ec9ce83; the code is the same at 3ba95e6, which changes only `CLAUDE.md` from d974787 and docs).
- Sheets and screens: not rewritten by me. I looked at the files in `shots/` (written 20 Dec 2026, 22:55 to 23:09, on the fixed code; the record does not say which run wrote them, see M6).

## Done-when, line by line, on 3ba95e6

1. **A tracking control for each of the three styles passes 9.2 over 200 seeds in every format with the real fonts of every pairing (tested): true.** Smoke `track` above (both ends, 4 formats, every pairing, 0 failing, 0 fallbacks). It would fail if the line were false: it fails on any 9.2 failure, any fallback and any pairing not drawn; that the value reaches the Scene is tested in `tests/r20.test.ts:34-60` (each end sets `tracking` to v x size, held past the range), which fails if a part ignores `type.track`.
2. **Every Brutalist design gets three marks or the test names why not (tested): true.** 0 of 800 per level and dialect with real fonts (smoke `e2`) and on the stub (`r20.test.ts`). The mutation shows smoke `e2` and the stub full Heavy test fail without the third round; the stub light tests do not (M1).
3. **Vaporwave under Grain and Grunge: guard under 5% over the R19 seeds (tested): true** (5 and 9 of 286); `GUARD_CEILING` is gone (grep over `src`, `tools`, `tests`, `docs/SPEC.md`, `README.md`: none); the 9.4 exception is replaced by "No exception" (`docs/SPEC.md:609`). The smoke check (`tools/smoke.py:523`) fails at 5% per style and finish; without the inner outline the R7 figures, 16 and 25 of 286 (5.6% and 8.7%), are over it.

Every Done-when line of R20 is true.

## Other checks asked for

- **Tracking reachable in the app:** yes for all three (probe above): Advanced, Type tab, slider 108 x 48 px at 360 x 640, one row with the title-lines segments in Heavy; it writes the spec and the stage draws it. Not offered on an ice cream title on letter tiles, nor on Raw, Neo or photocopy (`r20.test.ts:76-86`). `tools/appcheck.py` walks Brutalist unpinned, not Heavy, so the smoke `app` part does not itself look at the Heavy Tracking row (M2). The screens in `shots/` show Tracking for Vaporwave (`screen-360x640-adv-vapor-type-2.png`) and ice cream, not for Heavy (`screen-360x640-adv-brutal-type-1.png` is a Neo design, `cards`, with no Tracking row, as spec 10.3 says).
- **`shots/tracking.jpg`:** both ends and 0 for each style. Heavy: -0.04 and +0.08 change the letter spacing and so the line heights only slightly; nothing cut. Ice cream: +0.12 breaks "SIGNAL AND / NOISE" into three strips on the darker-playfair design, as expected. Vaporwave: Playfair at -0.06 (row 7, cells 3 and 4) runs the letters of "AND NOISE" together and nearly closes the word space, the same thing review R20 M6 found for Monoton (M3). Cormorant and Krona read at both ends.
- **`shots/finish-vapor-pairings.jpg`:** every pairing keeps its gradient under Grain, light and dark; Monoton keeps its inline stripes; the heavy faces show a darker rim in light mode where the cells needed the outline. Whether that still reads as chrome is Pedro's call (Retouch (from R20) 1). The sheet has no Grunge row (M4).
- **`shots/finish-grain.jpg`, `finish-grunge.jpg`:** the Vaporwave cells (row 4) keep the chrome gradient in all four formats, light and dark; none is the solid block review R20 E1 found. Other styles look as on the earlier sheets.
- **`shots/marks-light.jpg`, `marks-full.jpg`:** three or more free marks on every Brutalist cell; none on text. On Brutalist 1:1 full the top strip holds the counter, the barcode and the seed side by side, tight but clear.
- **`sheet-brutal-heavy.jpg`:** the even outline stroke (Retouch (from R26) 4) shows no thick side; nothing new looks off against the refs.
- **README:** "What it does today" names the tracking ranges, the third round of marks at Light and Full in every style, and the per-cell chrome outline; Status row 15 says R20 is done with viewer and fixer to follow. True now.
- **Records:** the changelog entry, the backlog Done line and the PROCESS entry agree with each other and with my runs (figures above). Every Carried item the row was given is either removed with a trace (the changelog's "Cleared Carried" list names R20 (from R8), (from R10), (from R19), (from R23), (from R24), (from R32)) or kept with its status (R20 (from R26) item 2; Retouch (from R26) item 4 marked fixed). Retouch (from R20) holds the open calls. Faults: M5, M6, M7.
- `Math.random()`: only `src/engine/spec.ts` (`newSeed`), as before.

## Findings

No errors.

### Should-fix

None.

### Minor

**M1. The stub light-marks tests do not guard the third round.** `tests/r20.test.ts:136-147` (light unpinned, light Heavy, full unpinned) and `tests/brutal.test.ts:279-295` pass with the third round removed; only "marks full, heavy" fails (2 designs). The real-font smoke `e2` does fail (light Heavy A, 1 design). So the line is tested, but a unit run alone would not catch a light regression. Fix: add the specs the mutation found as pinned cases in `tests/r20.test.ts`: full Heavy, `screen`, quarter turn, 3:4 and A, seeds `{layout: 1479392985, colour: 3433914015, graphic: 1222804819, type: 1236622662}`, expecting three free marks; and say in the test's comment that on the stub the seeds of the light runs no longer reach the defect.

**M2. `tools/appcheck.py:301` walks Brutalist unpinned, not Heavy.** The Heavy Tracking row is in the model-level test (`tests/advanced.test.ts:69`) but no smoke screen draws it at 360 x 640. My probe found it 48 px and clean. Fix: add `('brutal', {'dialect': 'heavy'})` to the Advanced designs at `tools/appcheck.py:301`, so `shots/` gets a Heavy Type screen with Tracking.

**M3. Vaporwave Playfair joins letters at -0.06 too.** `shots/tracking.jpg` row 7 (vapor -0.06, `vp-playfair`, 3:4 and 9:16): "ANDNOISE". Spec 10.3 (`docs/SPEC.md:712`) names only "a face whose letters already touch at 0: Monoton". Fix: say "Monoton and Playfair (and any face set tight)" there and in Retouch (from R20) item 2, for Pedro to look at; or raise `VAPOR_TRACK.min` to -0.04 (`src/engine/parts/shared/track.ts:34`) and rerun smoke `track`, if Pedro vetoes the low end.

**M4. `shots/finish-vapor-pairings.jpg` has no Grunge row.** `tools/sheet.py:241-253` draws Clean and Grain only; the row and Retouch (from R20) item 1 ask Pedro to judge Grain and Grunge. Fix: add `grunge` to the `fin` loop (six rows of eight).

**M5. Retouch (from R20) item 3 names the wrong finding.** `docs/BACKLOG.md:85`: "Vaporwave's Tracking control is offered on any titled design (M6)". In `docs/reviews/R20.md` that is M5; M6 is the Monoton join, which has no Carried line (only spec 10.3 says "kept for Pedro to veto"). Fix: "(M5)" in item 3, and add M6 (with M3 above) to item 2.

**M6. Old hashes and an unrecorded sheet run.** The R20 changelog entry (`docs/CHANGELOG.md:7`: builder 26c5c2d, a79c400, 9ad4f83; fixer 8577821) and `docs/reviews/R20.md:3` (HEAD 9ad4f83) name the hashes from before the rebase; only `docs/PROCESS.md` gives the mapping (279913e, f5a6f90, 48acc64, ec9ce83). Also `shots/` was written 20 Dec 2026 between 22:55 and 23:09, after the fixer's commit and before the close, while the PROCESS entry says the main chat ran no script; no record names that run. Fix: a dated correction note in the changelog entry and in the review header giving the new hashes; the PROCESS entry says which agent ran `npm run sheet` last and when, or that it is not known.

**M7. `docs/plan.html` session 15 still says "Next".** Fix at the bundle close, as the bundle 14 close did: session 15 Done, the next session Next.

## Verdict

**pass.** Every Done-when line of R20 is true on 3ba95e6 and each "(tested)" line has a test that fails when it is false. Seven minor findings, none in the drawing; M3 and the chrome look under Grain and Grunge are for Pedro's eye.

## Fixer (21 Dec 2026)

A fresh Opus 5.5 agent (claude-opus-5-5). Applied M1 to M6; M7 is the main chat's. 0 rejected.

- **M1: applied, with a change.** The review's seed set (21) guards full Heavy only. A stub search in scratch copies with the third round removed and then in (seed sets 0 to 1999 at light and full, unpinned and Heavy; 2000 to 7999 at light; every format, light and dark) found six designs that get two free marks without the round and three with it: light unpinned and light Heavy seed set 7000 3:4, full Heavy 21 at 3:4 and A, 588 at 1:1, 1799 at 1:1. They are pinned in `tests/r20.test.ts`; with the round removed all six fail. None was found for full unpinned. The same search found designs with two free marks even with the round in (50 of 64000 in 0 to 1999, 80 of 96000 at light in 2000 to 7999, all quarter turns): Done-when line 2 holds over the 200 seed sets the runs read, not over every seed. Recorded as Carried R20 (from bundle 15); README now says so. Not run with the real fonts.
- **M2: applied.** `('brutal', {'dialect': 'heavy'})` in `tools/appcheck.py`'s Advanced walk (smoke `app` passed, 452 screens at 360 x 640). The finding's reason is off in one point: the screens in `shots/` come from `tools/sheet.py`, not appcheck, so a Heavy design (`brutal-heavy`) was added there too; `screen-360x640-adv-brutal-heavy-type-2.png` shows the Tracking row.
- **M3: applied, range kept.** Spec 10.3 and Retouch (from R20) 2 name Playfair beside Monoton; `VAPOR_TRACK.min` stays at -0.06, as R20 kept Monoton for Pedro to veto.
- **M4: applied.** Grunge row in `finish-vapor-pairings.jpg` (six rows of eight).
- **M5: applied.** Retouch (from R20) 3 says M5, with a dated note.
- **M6: applied.** Dated correction notes in the R20 changelog row and `docs/reviews/R20.md`; the PROCESS entry names the R20 fixer's runner as the writer of `shots/` on 20 Dec.
