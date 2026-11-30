# Review bundle 8 (R22, R23): viewer

DRAFT, scripts still running. Viewer: one fresh Opus 5.5 agent. Build reviewed: HEAD 12c2ddd (R23 close). Read: `CLAUDE.md`, `docs/RUN.md` 4b, spec 5, 8.0 (Construction, Topography), 8.1, 8.3, rows R22 and R23 as at 7975941, `docs/reviews/R22.md`, `docs/reviews/R23.md`, the R22 and R23 changelog entries, `README.md`, `docs/BACKLOG.md`.

## Scripts

Run on 12c2ddd plus this review file only, one detached chain (check, then smoke, then sheet), logs in `/tmp/b8/`.

- check: (pending)
- smoke: (pending)
- sheet: (pending)

## Findings

### Errors

- **E1. Swiss Yellow light: arcs, rays, steps and tri with `inkEvery` 1, and quarter with every cell on an ink tile, paint nothing.** `src/engine/graphics/construct.ts` line 233 (`prepare`: where `ink` equals `a`, `ink` becomes the ground; review R22 S4) meets `coloursOnHex` in `src/engine/parts/graphics/swiss.ts` lines 72 to 75: on Yellow light the accent is the ink, so on the ground or on an ink plate the item's `ink` falls back to `a`, `prepare` turns it into the ground, and a graphic whose every element is `ink` draws in the ground colour. Probe (a scratch vitest outside the repo: `solve` on the stub measure, each item drawn on `tests/raster.ts`, pixels off the item's ground counted): `pick.palette` Yellow, `pick.motif` each of eight Swiss constructed graphics, 40 seed sets each, light mode: 0 pixels in 16 of 135 items (arcs 6 of 27, rays 4, tri 3, steps 2, quarter 1); dark mode 0 of 135; Brutalist (no palette pinned) 0 of 528. Examples, seeds layout/colour/graphic/type: rays 164783875/161307399/1120371979/489373553; arcs 2787909791/3747495560/70134951/4210692397; tri 2488038957/3054641730/3762735246/864734687; steps 2616554800/4060653008/3910327204/2700580799 (on an ink plate); quarter 200307653/2140707041/2468813677/1357369991. `inkEvery` runs 0 to 6, so unpinned about one roll in seven of these graphics on Yellow light is an empty box. Same class as review R23 E1 (an approved palette emptied), which `keepInk` fixed for the topo family only. It shows on the sheets: `shots/graphics-rays.jpg` cell 5 ("module 11.25 (min); kind 1, count 47") and `shots/graphics-tri.jpg` cell 5 ("series arith (min); form row, count 13") are empty white cells (the sheet's fifth palette has accent = ink, and both cells roll `inkEvery` 1). No test catches it: `tests/construct.test.ts` "an accent equal to ink (review R22 S4)" checks its own colour inputs, not that a placed item paints anything. Fix: in `prepare`, move `ink` to the ground only where the graphic also paints `a` with these parameters (`shows` plus the prims' keys), otherwise keep the ink; test every constructed graphic in Swiss and Brutalist, on every palette and form whose accent equals its ink, on the ground and on each plate, that each item paints pixels off its ground.

### Should-fix

- **S1. `README.md` line 7: "a numeral is never drawn on a map unless picked by hand" is false.** `src/engine/parts/graphics/swiss.ts` lines 100 to 110 and 251 refuse a hand-picked second graphic that would put the numeral on a topo-family graphic, and the second picker does not offer it (review R23 M2; changelog R23: "a hand pick never puts the numeral on a map"; `tests/topo.test.ts` "M2"). Fix: "a numeral is never drawn on a map, by Shuffle or by hand".
- **S2. The Swiss topo refs no longer match their comparison cells.** `shots/refs-compare.jpg` rows 1 and 3: `ref-swiss-topo-1x1` (organic hairline contours, one accent line) is now drawn as hachure ticks, `-3x4` and `-9x16` as dashed concentric rings, and `ref-swiss-notext-1x1` (organic orange and white contours) as a close crop of a few dashed rings over an almost empty page. R23 gave topo its own render, landform and crop stream, so the designs that recreate the approved refs draw whatever that stream rolls. Spec 8.1 keeps the `v2-swiss-*` and `swiss-*` refs as Zurich's target, and the comparison sheet no longer shows that the target look is still drawn. Fix: in the refs comparison of `tools/sheet.py` pin the topo field to what each ref shows (hairline or index render, summit or twin, crop 0, an interval near the ref's) so the cells compare like with like; Pedro judges from the phone whether hachure, dashed and close crops belong in Zurich (add to Retouch (from R23)).

### Minor

- **M1. Advanced shows bare indices for R22 parameters.** `shots/screen-360x640-adv-swiss-graphic-4.png` to `-6.png` (overprint): "Shape 0", "Module 2", "Dir 0". R23 M1 named topo's, relief's, flow's and ridges' values in `VALUE_NAMES` (`src/engine/controls.ts` lines 186 to 191); overprint's shape, every constructed graphic's module (11.25 to 45 degrees) and series, gradgrid's prim, grade and what, tri's and steps' form still read as numbers. Fix: add them to `VALUE_NAMES` (the names are in `tools/graphicsheet.py`'s `NAMES`, `SERIES`, `MODULES`).
- **M2. Sheet labels with an empty key list end in ";" or ";,".** `tools/graphicsheet.py` line 77 and the topography label at line 108: `graphics-arcs.jpg` "count 4 (min);", `graphics-ridges.jpg` "rows 12 (min);, summit". Fix: join the parts only when they are not empty.
- **M3. Spec 8.0's "3 in 28" goes stale at R24.** `docs/SPEC.md` line 254: it matches the 26 graphics built now (26 + 2 = 28) and `TOPO_WEIGHT` 3, but 8.1 lists 27 (`arrow` joins at R24), and then topo is 3 in 29. Fix: write it as "topo three times, every other graphic once", or R24 updates the figure.
