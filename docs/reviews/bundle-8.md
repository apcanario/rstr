# Review bundle 8 (R22, R23): viewer

Viewer, 30 Nov 2026: one fresh Opus 5.5 agent. Build reviewed: HEAD 12c2ddd (R23 close). Read: `CLAUDE.md`, `docs/RUN.md` 4b, spec 5, 8.0 (Construction, Topography), 8.1, 8.3, rows R22 and R23 as at 7975941, `docs/reviews/R22.md`, `docs/reviews/R23.md`, the R22 and R23 changelog entries, `README.md`, `docs/BACKLOG.md`.

## Scripts

Run on 12c2ddd plus this review file only, one detached chain (check, then smoke, then sheet), logs in `/tmp/b8/`.

- check: exit 0, 25 files, 456 passed, 1 skipped, vitest 2010.8 s (13:02:56 to 13:36:29 UTC); photo type-seed moves Swiss 0, Postmodern 0, Brutalist 12 of 256, Vaporwave 0, as the changelog records.
- smoke: exit 0, passed, 0 FAIL, 1 online check SKIPPED (Google Fonts, Carried R3), 778 graphic parameter ends and 6224 pixel checks passed, 13:36:29 to 14:54:40 UTC (78 min). Two WARN: clean Swiss 9:16 export 2.13 x the R7 build (55 ms, JPEG 42; Carried R20 (from R23)), and **grunge Brutalist 9:16 export 2.30 x the R7 build** (434 ms against 189; effect 288, paint 18, JPEG 60), which no earlier run recorded (S3).
- sheet: exit 0, 14:54:40 to 14:58:34 UTC, 59 `wrote` lines, 298 files in `shots/`, no WARN, no `pairings NOT LOADED`. The sheets and screens read below are this run's (the graphics sheets and `refs-compare.jpg` came out byte for byte the size of the main chat's 12:51 run).
- Probe: a scratch vitest outside the repo (`/tmp/b8/probe`, config rooted at the repo, no file of the repo changed) for E1.
- Not re-run: the 1080 timings of R22 and R23 (the changelog's figures are the builder's, reviewers' and fixers'; this review did not time).

Looked at: all 14 graphics sheets, `topo-variety.jpg`, `palettes-swiss.jpg`, `palettes-brutal.jpg`, `variety-swiss.jpg`, `variety-brutal.jpg`, `sheet-swiss-light.jpg`, `sheet-swiss-dark.jpg`, `text-swiss.jpg`, `photo-swiss.jpg`, `layers-swiss.jpg`, `refs-compare.jpg`, every Graphic-tab screen at 360 and 412 (Swiss 6 + 3, Brutalist 1 + 1, read full size) and every other 360 x 640 screen (130, in montages of 24). No control under 48 px, no cut or wrapped label, no text cut on the posters seen. Outside E1, S2 and M1 nothing in the screens changed from bundle 7.

## Done-when, each line now

**R22**
- Each of the ten draws inside its box, deterministic, two extremes of every parameter differ (tested): true (`tests/construct.test.ts`, passes). But see E1: on Swiss Yellow light five of them can draw nothing.
- Sizes, widths, gaps, angles of arcs, rays, steps, squares, gradgrid on the progression and module within 1 px or 0.1 degree (tested): true (passes).
- 300 shuffles: Swiss no blend, Brutalist no blend and no smooth gradient (tested on the Scene): true (304 each, and 304 with shade picked; passes).
- Overprint overlap = the two roles multiplied, before and after a colour edit (tested): true (passes); the overlap shows on `screen-412x915-adv-swiss-graphic-1.png`.
- Swiss with 22 and Brutalist with 20 pass the variety tests and 9.2 over 200 seeds, every format and mode, with and without a photo (tested): true as built on now (Swiss has 26, Brutalist 20); the variety tests run 300 shuffles per format (`tests/graphics.test.ts`), 9.2 runs every format and mode with and without a photo (`tests/proof.test.ts`, smoke); smoke passed.
- 1080 render of each graphic timed and recorded; none over the slowest R9-build graphic without a changelog line: true by the changelog line (moire ties copier within noise; the R9 build could not be timed, the bar is this build's copier). Not re-timed here.
- `shots/graphics-<id>.jpg` for the ten: true (this run). Whether they look right: Pedro's call; two cells are empty (E1).

**R23**
- 49 pairs draw, no two give the same pixels (tested): true (passes, also at crop 1, intervals 4 and 60).
- Topo and relief in one design put the summit in the same place (tested on the geometry): true (passes).
- 300 Swiss shuffles show every render and every landform (tested): true (passes; 20 more windows allow 2 to miss a render, as spec 8.0 and the changelog say).
- In ridges a nearer row hides the rows behind it (tested, two rows): true (passes).
- Each render at 1080 timed; none over twice the R5 topo without a changelog line: true by the changelog line (flow 2.67 x and relief 2.69 x R5 at 40 levels, under 2 x R5's worst; recorded). Not re-timed here.
- Swiss with 26 graphics passes the variety tests and 9.2 (tested): true (passes; smoke passed).
- `shots/topo-variety.jpg` and the four sheets exist: true. Whether the maps look like maps: Pedro's call (Retouch (from R23)).

## Record

- `README.md`: says what the app does now, with one false clause (S1). "Swiss is finished as built (row R5): ... twelve graphics" is the R5 history; the bundle 8 sentence that follows gives 26, so it reads, if slowly. Status row 8 ("In progress: R22 and R23 closed 30 Nov 2026; bundle viewer check next") is right for now; the close changes it.
- `docs/CHANGELOG.md` R22 and R23: the commit hashes all exist; review verdicts and counts match `docs/reviews/R22.md` (fix, 1/4/5) and `R23.md` (fix, 4/5/6); the snapshot hashes match `tests/snapshot.test.ts` (Swiss 9c504afb, Brutalist 1f2af508); the fixture marks match (112 of 168 Swiss entries `R23` at 31e5053, 56 of them `R23 review` now; 166 Brutalist `R22`); the check count and run time of this run (456 passed, 1 skipped, 2011 s) sit with the main chat's (456, 2145 s); the photo type-seed counts match. Restarts and timings cannot be checked from the repo; nothing contradicts them. The smoke WARN count does not hold on this run (S3).
- `docs/BACKLOG.md` Carried: R23's leftovers are carried (Retouch (from R23), R20 (from R23)); R22's review closed with nothing carried, which holds except for E1, a gap in its S4 fix, and S3. Both need a fix or a Carried line.
- Spec 8.0 matches the topo weight as built (3 in 28, `TOPO_WEIGHT` 3, 26 graphics); see M3 for R24.
- `docs/PROCESS.md` has no bundle 8 entry yet; RUN 4d puts it before the bundle's last push, so this is not a finding.

## Findings

### Errors

- **E1. Swiss Yellow light: arcs, rays, steps and tri with `inkEvery` 1, and quarter with every cell on an ink tile, paint nothing.** `src/engine/graphics/construct.ts` line 233 (`prepare`: where `ink` equals `a`, `ink` becomes the ground; review R22 S4) meets `coloursOnHex` in `src/engine/parts/graphics/swiss.ts` lines 72 to 75: on Yellow light the accent is the ink, so on the ground or on an ink plate the item's `ink` falls back to `a`, `prepare` turns it into the ground, and a graphic whose every element is `ink` draws in the ground colour. Probe (a scratch vitest outside the repo: `solve` on the stub measure, each item drawn on `tests/raster.ts`, pixels off the item's ground counted): `pick.palette` Yellow, `pick.motif` each of eight Swiss constructed graphics, 40 seed sets each, light mode: 0 pixels in 16 of 135 items (arcs 6 of 27, rays 4, tri 3, steps 2, quarter 1); dark mode 0 of 135; Brutalist (no palette pinned) 0 of 528. Examples, seeds layout/colour/graphic/type: rays 164783875/161307399/1120371979/489373553; arcs 2787909791/3747495560/70134951/4210692397; tri 2488038957/3054641730/3762735246/864734687; steps 2616554800/4060653008/3910327204/2700580799 (on an ink plate); quarter 200307653/2140707041/2468813677/1357369991. `inkEvery` runs 0 to 6, so unpinned about one roll in seven of these graphics on Yellow light is an empty box. Same class as review R23 E1 (an approved palette emptied), which `keepInk` fixed for the topo family only. It shows on the sheets: `shots/graphics-rays.jpg` cell 5 ("module 11.25 (min); kind 1, count 47") and `shots/graphics-tri.jpg` cell 5 ("series arith (min); form row, count 13") are empty white cells (the sheet's fifth palette has accent = ink, and both cells roll `inkEvery` 1). No test catches it: `tests/construct.test.ts` "an accent equal to ink (review R22 S4)" checks its own colour inputs, not that a placed item paints anything. Fix: in `prepare`, move `ink` to the ground only where the graphic also paints `a` with these parameters (`shows` plus the prims' keys), otherwise keep the ink; test every constructed graphic in Swiss and Brutalist, on every palette and form whose accent equals its ink, on the ground and on each plate, that each item paints pixels off its ground.

### Should-fix

- **S1. `README.md` line 7: "a numeral is never drawn on a map unless picked by hand" is false.** `src/engine/parts/graphics/swiss.ts` lines 100 to 110 and 251 refuse a hand-picked second graphic that would put the numeral on a topo-family graphic, and the second picker does not offer it (review R23 M2; changelog R23: "a hand pick never puts the numeral on a map"; `tests/topo.test.ts` "M2"). Fix: "a numeral is never drawn on a map, by Shuffle or by hand".
- **S2. The Swiss topo refs no longer match their comparison cells.** `shots/refs-compare.jpg` rows 1 and 3: `ref-swiss-topo-1x1` (organic hairline contours, one accent line) is now drawn as hachure ticks, `-3x4` and `-9x16` as dashed concentric rings, and `ref-swiss-notext-1x1` (organic orange and white contours) as a close crop of a few dashed rings over an almost empty page. R23 gave topo its own render, landform and crop stream, so the designs that recreate the approved refs draw whatever that stream rolls. Spec 8.1 keeps the `v2-swiss-*` and `swiss-*` refs as Zurich's target, and the comparison sheet no longer shows that the target look is still drawn. Fix: in the refs comparison of `tools/sheet.py` pin the topo field to what each ref shows (hairline or index render, summit or twin, crop 0, an interval near the ref's) so the cells compare like with like; Pedro judges from the phone whether hachure, dashed and close crops belong in Zurich (add to Retouch (from R23)).
- **S3. A second export WARN, grunge Brutalist 9:16 at 2.30 x the R7 build, is in no record.** This run's smoke log, line 231 (`WARN export 9:16 grunge brutal : 2.30 x the R7 build`). The R22 and R23 entries and every main-chat, builder, reviewer and fixer run they cite report one WARN (clean Swiss); the bundle 7 viewer and fixer runs report none. Brutalist's graphic list grew from 12 to 20 at R22, and this design's paint is 18 ms against 7 for clean Brutalist; the Grunge effect itself is 288 ms of the 434. One run cannot say whether it is the new graphics or the machine. Fix: time `bench` for that design five times on 12c2ddd and on 7975941 (before R22), then either fix or widen Carried R20 (from R23) to name it with its figures, and a changelog line (row R19's rule).

### Minor

- **M1. Advanced shows bare indices for R22 parameters.** `shots/screen-360x640-adv-swiss-graphic-4.png` to `-6.png` (overprint): "Shape 0", "Module 2", "Dir 0". R23 M1 named topo's, relief's, flow's and ridges' values in `VALUE_NAMES` (`src/engine/controls.ts` lines 186 to 191); overprint's shape, every constructed graphic's module (11.25 to 45 degrees) and series, gradgrid's prim, grade and what, tri's and steps' form still read as numbers. Fix: add them to `VALUE_NAMES` (the names are in `tools/graphicsheet.py`'s `NAMES`, `SERIES`, `MODULES`).
- **M2. Sheet labels with an empty key list end in ";" or ";,".** `tools/graphicsheet.py` line 77 and the topography label at line 109: `graphics-arcs.jpg` "count 4 (min);", `graphics-ridges.jpg` "rows 12 (min);, summit". Fix: join the parts only when they are not empty.
- **M3. Spec 8.0's "3 in 28" goes stale at R24.** `docs/SPEC.md` line 254: it matches the 26 graphics built now (26 + 2 = 28) and `TOPO_WEIGHT` 3, but 8.1 lists 27 (`arrow` joins at R24), and then topo is 3 in 29. Fix: write it as "topo three times, every other graphic once", or R24 updates the figure.

## Verdict

**Fix.** 1 error, 3 should-fix, 3 minor. E1 empties a graphic on an approved palette (Yellow light) in about one roll in seven of five constructed graphics and needs a code fix and a test that a placed graphic paints. S1 is one clause of the README; S2 is the refs comparison sheet; S3 is a record (time it, then fix or carry). M1 to M3 are small.
