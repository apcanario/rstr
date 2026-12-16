# Bundle 13 viewer check: Tiles (R38, R39)

Viewer: a fresh Opus 5.5 agent (claude-opus-5-5) that had not seen the build. Bundle base 2a92ca5, HEAD 14fd3c3 (R39 close). Read: `CLAUDE.md`, `docs/RUN.md`, spec 2, 3, 5, 6, 8.0, 8.6, 8.7, 8.9, 8.12, 9, 10.3, 10.4, `docs/design/tiles.md`, rows R38 and R39 (still in the queue of `docs/BACKLOG.md`, S1), `docs/reviews/R38.md`, `docs/reviews/R39.md`, the changelog entries of R38 and R39, `git log 2a92ca5..HEAD`. `docs/design/refs/tiles-sketch.html` read as source (no browser here to shuffle it). I changed no source file.

## Scripts (on 14fd3c3, 15 and 16 Dec 2026, one at a time, detached, each log ending in `exit N`)

- `npm run check`: **exit 0**. 37 test files, 809 passed, 1 skipped (810); vitest 5573 s. The server process restarted once while it ran; the check was not killed and finished.
- `npm run smoke`: the whole run was **killed by an environment restart** inside the `export` part, after the engine checks (5718 s), `logo` and `tiles` had run, with **0 FAIL lines** and no exit line (`/tmp` log kept). I reran what had not finished as `RSTR_SMOKE_PARTS=export,fonts,bench,app,library,logo,moods`: **exit 0**, `smoke: passed (parts ... only), 1 online checks SKIPPED (not verified)`, 0 FAIL. Every part passed on 14fd3c3, in two runs; the whole smoke did not pass as one run here. One WARN, not Tiles: `export 9:16 clean swiss zurich: 2.26 x the R7 build` (Carried R20 (from R23)).
- `npm run sheet`: **exit 0**, no PROBLEM or WARN line. Every Tiles sheet and screen (`sheet-tiles-*`, `palettes-tiles`, `modules-tiles`, `text-tiles`, `photos-tiles`, `graphics-{network,loop,nest,plot}`, `mood-geometric`, `mood-quirky`, the `*tiles*` screens at both sizes) is byte-identical to the copy left in `shots/` by the run before mine, which I looked at. Of 469 files, the ones that differ are none of Tiles: `layers-swiss.jpg` and app screens with timing or live state (preview, export sheet after a failure, the Colour library screens).

Smoke figures for Tiles (first run): per format 2800 designs, 392 per test photo, 400 with four photos (1600 photos), 40 per hand-picked treatment, 1120 picked, 320 per palette, 2800 per pairing with real fonts, 100 each with marks light and full, 100 each with an SVG and a PNG logo: 0 fallbacks, 0 failing. Eight layers: 0, 0, 2, 0 of 1200 flagged (ceiling 2%), smallest text 24.8 px. Photo on pixels: 50 designs (98 photos) per format, 0 outside the tile, same spec same pixels. Variety: 0 repeats in 60, nothing missing in 300, top layout 24% (1:1 head-side), 14%, 15%, 16%. 9.3: 400 designs, 0 failing. Kept pixels 672 of 672. Library: Tiles drew 11 House, 7 Wada and 44 Chromotome palettes, 0 failing. Moods: Geometric and Quirky 600 designs each, 0 failing, Tiles 48 of 600. Tiles app: 118 Advanced screens; the four-photo flow at both sizes, stepper `[0, 1, 2, 3, 4, None, 0]`; Kept page of six four-photo designs: renderer peak 492 MB from 396 MB; Kept prune 24 of 24 kept, 4 of 4 removed. Unit check: R38 S1 248 figures, **104 set as a list**; R38 S2 320 logo designs, 310 in a colour tile. **A3 print, Tiles with four photos: 3716 ms, renderer peak 1612 MB (from 571 MB at reset)**, higher than the builder's 1281, the reviewer's 1396 and the fixer's 1295 MB, and the highest line of this bench (next: 1335 MB).

## Done-when, line by line, on 14fd3c3

### R38

1. 9.2 over 200 seeds, every format and mode, with and without a photo, 1, 3, 8 title words, every slot on and each alone: **true** (smoke, unit `tests/tiles.test.ts`).
2. Tiles cover the canvas exactly, none overlaps, each at least 2 by 2: **true** (`tileFailures`, smoke and unit).
3. Nothing a module draws lies outside its tile (Scene; photo on pixels): **true** (logo included since review R38 S2).
4. No two neighbours share a field; paper at most a third: **true**, library palettes included (smoke `library` runs Tiles, 0 failing).
5. One ink per field; contrast of 5: **true**.
6. Lead title's tile the largest; the title scaled the same both ways: **true**.
7. 60 shuffles with the layers and `pick.modules` held: **true**.
8. Colour or type seed moves no tile edge; layout seed changes neither palette nor pairing: **true** (9.3, 400 designs; the mood exception is recorded in 9.3 and 10.4, review R39 S3).
9. Counts over nine and under three; the control shows the counts drawn: **true**, with the reading of spec 10.3 (a photo module with no photo counts as a photo module, review R38 M2).
10. Eight layers under a ceiling written into the smoke run; nothing under 24 px: **true** (2%; 0.2% at most measured).
11. The variety tests of 8.12: **true**.
12. `tile` on pixels; focus inside the middle half: **true**.
13. The four new graphics inside their box at their extremes, no text: **true**. Inside the box, but some read badly at their extremes (M4).
14. Default pairing offline from the core fonts; every kept pairing passes 9.2 with real fonts: **true** (`fonts` part; one online check skipped, Carried R3).
15. Steppers, picker and Focus at least 48 px, write their keys; Shuffle keeps `pick.modules`, a style change clears it: **true** (smoke). The Focus button is 48 px; the photo drawn in it is not (M5).
16. The five sheets exist: **true**.

### R39

1. Four test photos: 9.2 and the Tiles lines of 9.4 over 200 seeds in every format and mode; same spec, same pixels: **true**.
2. Each photo in its own module with its own treatment and focus; none drawn twice while a module is empty: **true**.
3. Four photos to Swiss and back draws the same Tiles pixels; Swiss draws only the first: **true**.
4. No fifth photo; the stepper stops at 4: **true** (smoke, both sizes).
5. A3 print with four photos completes; time and peak in the changelog: **true** (three runs recorded; this run's 1612 MB is higher, M3).
6. Geometric and Quirky draw Tiles within 6 points of 20 over 600 shuffles; no style name in Simple's DOM: **true** (`tests/moods.test.ts`, smoke `moods`).
7. `shots/photos-tiles.jpg` exists: **true**. Pedro's phone check is H13 (3).

Every Done-when line of both rows is true now.

## Findings

### Errors

None.

### Should-fix

**S1. R38 and R39 are still in the queue.** `docs/BACKLOG.md:135-182`. Both rows have Done lines (`:261`, `:262`), but their full text under "## Bundle 13: Tiles" was never removed. `git diff 2a92ca5 HEAD -- docs/BACKLOG.md` changes nothing in that section. `CLAUDE.md`: "done rows leave the queue"; `docs/RUN.md` 4 step 2: "move the row to Done". Bundle 12's section kept only its header and reading line (`:127-129`). Fix: delete `### R38` to the end of `### R39` (lines 135-182), keeping the bundle header and its reading paragraph, as bundle 12 was closed.

**S2. R39 is dated 16 Dec 2026; it closed on 15 Dec.** `docs/CHANGELOG.md:7`, `docs/BACKLOG.md:19` and `:261`, `README.md:42`. The fixer's commit 826fff8 is 15 Dec 18:39 and the close 14fd3c3 is 15 Dec 21:00 (UTC, which is Lisbon time in December). The record must not carry a date that did not happen yet when it was written. Fix: 15 Dec 2026 in all four places.

**S3. `README.md` "What it does today" is stale after this bundle.** `README.md:7`, `:12`, `:17`, `:18`.
- Line 7 says the library is "369 palettes on five shelves, House (the 44 the styles list)". R39 put the 8 Tiles palettes in House: 52 and 377 (`src/data/palettes/library/index.ts:29`; smoke `library swiss house: ... 52 palettes`). The tag counts after it ("pastel 17, muted 94, vibrant 258 ...") are the R30 counts and no longer cover the library; recount them.
- Line 7 says "75 font pairings from Google Fonts (row R21: Swiss 32, Postmodern 8, Brutalist 27, Vaporwave 8 ...)". `src/data/pairings.json` has 85: Tiles adds 10 (R38). Line 17 ("75 today") likewise.
- Line 7's opening lists the styles of Advanced as "Swiss, Brutalist, Postmodern, Vaporwave"; Tiles is the fifth tile. Line 12 says "Four styles".
- Line 7's Tiles sentence says "the one photo is drawn into its tile", and the next sentence says up to four. Line 18 says "One photo". Write: one photo, up to four in Tiles (one per photo module).
- Not said anywhere: Simple offers the Tile treatment on a Tiles design (R39), and a Tiles design under a mood draws only palettes that serve Tiles (spec 10.4).
Fix: correct these lines in one pass.

### Minor

**M1. The R39 changelog points to the wrong H13 item.** `docs/CHANGELOG.md:7` ("Carried added: none (the three rulings go to H13 (4))"). The rulings are in H13 **(5)** (`docs/BACKLOG.md:95`), and there are four there (S3, M2, M8, S2), not three. Fix: "go to H13 (5)", "four".

**M2. The R38 changelog's "Smoke figures" mix two runs without naming them.** `docs/CHANGELOG.md:8`. "eight layers flagged 0, 0, 2, 0 of 1200" and "kept pixels 672 of 672" are in the reviewer's run on 6b31bb9 (`docs/reviews/R38.md`); "photo on pixels 50 per format" can only be the fixer's (the reviewer's run had 10 per format, M1 raised it); "tiles app 106 screens" is in neither review (the reviewer counted 110; this run 118). Fix: name the run each figure is from.

**M3. The four-photo A3 peak is higher than recorded.** This run: 1612 MB (from 571 MB at reset), against 1281, 1396 and 1295 MB in the changelog. Every other bench line stays at or under 1335 MB. Nothing fails (spec 9.4 asks for the figure, not a limit), but the spread is 330 MB between runs of the same code. Fix: add this figure to the bundle close entry; if Pedro's phone (H13 (3)) struggles with four full-size photos at A3, a strip render for Tiles with more than one photo is the lever.

**M4. Four graphics read badly at the ends of their ranges in a tile** (legal; spec 8.0 asks for extremes, spec 8.12 for a graphic "centred in its tile" that reads as a diagram; 9.5).
- `squares` with a high count in a wide tile fills to one plain square (`modules-tiles.jpg` shuffle 12, light and dark: `squares`, count 11, box 450 x 270, read from the Scene; also `text-tiles.jpg` 1:1 8 layers and `mood-geometric.jpg` soft tiles `chromotome-kaffeprat`). It reads as an empty plate, not a graphic. Fix: in Tiles cap the count so the step is at least twice the line weight, or draw outlines only.
- `loop` in a wide tile is drawn about one sixth of the tile's height (`modules-tiles.jpg` shuffle 4: `loop`, form 0, box 450 x 270). Fix: scale the loop to the box's short side.
- `crosshairs` in a tall tile draws three heavy crosshairs whose discs overlap into one dumbbell blob (`palettes-tiles.jpg`, every cell: `crosshairs`, count 8, size 0.48, box 270 x 630). Fix: keep the size so neighbours do not touch (size at most the pitch less the weight).
- `network` nodes still merge at the large end of node size (`graphics-network.jpg`: "node 0.05 (max); count 11" is one blob of overlapping discs; "arced 1 (max)" and "ring 0 (min)" have discs overlapping), although review R38 M6 was applied ("network nodes kept apart"). Fix: the spacing test must use the drawn radii at the size drawn; with no room left, draw fewer nodes rather than overlapping ones.
- A white disc with a small bump on its edge (`text-tiles.jpg` 3:4 5 layers; `mood-geometric.jpg` wild tiles `chromotome-one-dress`) reads as a mistake. Its graphic id was not read here. Fix: find it from the cell's seeds and keep the bump either clear of the disc or a clear part of it.

**M5. The Focus pad's photo is small.** `src/app/app.css:66`, `src/app/App.tsx:877-883`. The button is a full row, at least 48 px high, but the photo is drawn contained in it at the row's height, so a portrait photo is about 37 x 48 CSS px at 360 x 640 (`shots/screen-360x640-adv-tiles-photo-4.png`), and a tap picks the focus to within a quarter of the photo. Spec 10.3: "tap the point of the photo that must stay in view". Fix: give Focus two rows' height, or let the pad's whole width map to the photo.

**M6. Figure modules often become lists.** Unit run (`tests/tiles.test.ts`, R38 S1 line): 104 of 248 figures were set as lists, because their values do not fit at 120 px in the tile they got. Spec 8.12 allows it (review R38 S1). It means the "pair of large numerals" of `tiles.md` 1 shows in fewer than six figure modules in ten. Fix, if Pedro wants more figures: give a figure module's need more weight in the tiling, or lower the figure floor. Pedro's call at H13 (2).

**M7. The Advanced Layout tab of Tiles leaves a short row alone on its last page.** `shots/screen-360x640-tiles-layout-4.png`: page 4 of 4 holds only "New Layout". Review bundle 5 M7: no page holds a short row alone. Fix: put New layout on the Title page, or Title beside Layout.

**M8. Reminders for the bundle close** (not findings against the rows): `docs/PROCESS.md` has no bundle 13 entry yet (RUN 4d: before the chat's last push); `docs/plan.html` section 07's tag for this session is still to change (RUN 4e).

### Seen on the sheets, already Carried (no new finding)

- Dark forms with olive and ochre fields, and a light yellow field in the dark forms of Civic, Riviera, Signal and Candy that often takes the lead title (`sheet-tiles-dark.jpg` 9:16 head candy, 1:1 head-side riviera; `modules-tiles.jpg` dark shuffle 6; `photos-tiles.jpg` dark shuffle 4): Carried Retouch (from R38) (1).
- The title of a `spine` tile, and the small class, leave most of the tile empty (`photos-tiles.jpg` shuffles 6 and 7; `modules-tiles.jpg` shuffle 9; `sheet-tiles-light.jpg` 3:4 head press): Carried Retouch (from R38) (2).
- A tile with one short label or caption line ("New", "One user, one phone.", "Edition one of three") is often the largest text tile on the page (`text-tiles.jpg` 1:1 4 layers, A 3 layers): the rule gives the largest tile only to the lead title; with no headline the largest goes to any module. Part of Retouch (2) in kind; Pedro's eye.

### Looked at, nothing to report

`sheet-tiles-light.jpg`, `sheet-tiles-dark.jpg`, `modules-tiles.jpg`, `text-tiles.jpg`, `palettes-tiles.jpg`, `photos-tiles.jpg` (captions now wrap, the test photos are numbered and tinted, each photo is drawn once and in its tile's colours), `mood-geometric.jpg`, `mood-quirky.jpg`, the Tiles screens at both sizes (Style tab: the Tiles tile spans the row; Layout tab: the count line shares the Colour stepper's page; Photo tab: slots, nine treatments in rows of three, Focus, the Logo page). No text cut or wrapped on a control (the Type lock's pairing name is shortened with an ellipsis, as 10.1 allows; the Logo page's "PNG or SVG, kept on this phone" is shortened at 360 x 640, as before this bundle), no control under 48 px, no hover state. No neighbouring tiles share a field on any sheet; every tile is one flat field with one ink; titles are condensed caps, left, at the top of their tile, as in the sketch. `Math.random()` only in `src/engine/spec.ts:122`. UI code touches a canvas context only in `src/api.ts` (unchanged lines from before the bundle) and to hand the Focus thumbnail to `photoThumb` in the engine. `CLAUDE.md` not edited by the bundle after 2a92ca5.

Changelog against the record: the hashes (6b31bb9, bf64289, ba10b2b, 07e422d; ee2bd0f, 5659c51, 826fff8, 14fd3c3), review counts and verdicts (R38: fix, 1, 5, 12; R39: fix, 0, 3, 8), the applied counts (14 of 18; 11 of 11), the models (Sonnet 5.5 main chat; Opus 5.5 agents) and the test counts (786, 793; 806, 809) match the review files and git log. The restarts cannot be checked from git; the gaps between commits are consistent with them. Exceptions: M1, M2, S2.

## Counts and verdict

0 errors, 3 should-fix, 8 minor.

**Verdict: fix.** Every Done-when line of R38 and R39 is true; the fixes are to the record (backlog, dates, README) and to four graphics' extremes in a tile.
