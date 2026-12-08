# Viewer check: bundle 10 (R26, R27), Brutalist as a prime style

Viewer: a fresh Opus 5.5 agent that had not seen the work. HEAD `f479a29` on `main` (R26 and R27 closed, reviews `docs/reviews/R26.md` and `R27.md` read only to avoid repeating closed findings). Read against `CLAUDE.md`, `docs/SPEC.md` 5, 8.0, 8.3, 8.6, 9, 10.3, `docs/design/swiss-brutalist.md` section 2, row R26 as it stood before closing (`git show 82e4474^:docs/BACKLOG.md`) and row R27 (`git show bb9a5ea:docs/BACKLOG.md`). The clone was shallow at 8 commits; I deepened it (`git fetch --deepen=60`) to reach R26's row. I changed no source file. Counts below come from a scratch script bundled outside the repo (`/tmp/v10/cnt/count.ts`, rolldown, reading `STYLES`, `PALETTES`, `PAIRINGS`); palette contrasts from a scratch Python reading `src/data/palettes/brutal.ts`. The session server stopped twice during this check; the detached driver (`/tmp/v10/drive.sh`, one `.done` file per step) survived both and nothing was repeated.

## Scripts (this run, 8 Dec 2026, HEAD f479a29)

All run one at a time by the driver, in this order.

- `npm run sheet`: **exit 0** (10:35 to 10:40 UTC). Opened: `sheet-brutal-heavy.jpg`, `-raw.jpg`, `-neo.jpg`, `variety-brutal.jpg`, `palettes-brutal.jpg`, `text-brutal.jpg`, `layers-brutal.jpg`, `photo-brutal.jpg`, `docs/design/refs/ui-4-brutal.jpg`, `screen-360x640-adv-brutal-layout-1..4.png`, `-type-1.png`, `-style-1.png`, `-style-2.png`, `screen-360x640-style-brutal.png`, `screen-360x640-look-1..4.png`, and crops of single cells.
- `npm run check`: **exit 0** (10:40 to 12:23). tsc clean; vitest 29 files, **590 passed, 1 skipped (591)**, 6129 s; build clean. The 9.3 photo line for Brutalist reads 4 of 256 (column 4), unchanged in kind from before.
- `npm run smoke`, in parts after one `vite build` (`RSTR_SMOKE_PARTS`):
  - `e1`: exit 0. 9.2 Brutalist unpinned 2800 per format, picked 18000 per format, each palette 700 per format: 0 fallbacks, 0 failing. Layers per dialect (flagged of 900, 1:1 / 3:4 / 9:16 / A): Heavy 64/48/55/49, Raw 41/24/24/22, Neo 28/21/19/18, all under 12% (108). Neo title lines: 270 titled designs per format, **0 on four lines** in every format.
  - `e2`: exit 0. Cropped title: 232 cropped designs per format, sides as R26's review, 4848 glyphs, 0 under 60%, 0 failing. Outlined lines: 98 lines in 75 designs (20 with a photo), lowest 10th percentile 3.05:1, 0 of 8631740 covered pixels under 3:1, 0 px outside a box.
  - `e3`: exit 0. "Glitch drew the R26 baseline's pixels on all 24 Brutalist cases"; the R7 pixels on all 50 Postmodern and Vaporwave cases.
  - `e4`: exit 0. Two WARN lines: `export 9:16 grunge swiss zurich: 2.01 x` and `export 9:16 grunge brutal heavy: 2.06 x` the R7 build (Carried R20, as before). Raw and Neo export at 53 and 30 ms Clean. Variety: every format 0 repeats in 60, nothing missing in 300; Brutalist top layout 10 to 11%. Per dialect: Heavy top 11 to 12%; Raw `frames` 36 to 40% (A: `clash` 36%); Neo `cards` 39 to 41%, `billboard` 29 to 41%, **`window` 20 to 22% in 3:4, 9:16 and A** (M2).
  - `e5`, `export`, `fonts`, `bench`: exit 0 (`fonts`: 1 online check SKIPPED, Carried R3).
  - `app`: **first run exit 1**, the known flake: four FAIL lines, `app 412x915: swiss: eight long headlines on 1:1 flagged nothing` and `swiss, eight long headlines: flags [] but the rows marked are []`, twice each. Rerun alone: **exit 0**, "smoke: passed (parts app only)", 0 FAIL lines. Not Brutalist code. The Brutalist Dialect block (`tools/appcheck.py:786`) prints nothing when it passes (M1).
- Every script passed on f479a29 (app on its second run).

## Done-when, line by line

### R26

1. `cropped` never in 600 shuffles, offered in the Advanced Layout picker: **true**. `tests/heavy.test.ts:117`.
2. The crop's limits over 200 seeds, every format, real fonts: **true**. `tests/heavy.test.ts:134`, `:146`; smoke `e2` (0 failing, 0 glyphs under 60%).
3. `wall`, `repeat`, `cells` pass 9.2 over 200 seeds, every format and mode, with and without a photo; repeats part of the title, covering no other text; wall at 80% of the page: **true**. `tests/heavy.test.ts:198`, `:215`, `:237`, `:382` (the split case closed by R26 E1).
4. Outlined line at 3:1 on pixels; split parts in register; no two non-solid fills: **true**. Smoke `e2` (0 covered pixels under 3:1); `tests/heavy.test.ts:287`, `:339`, `:360`.
5. No blend, blur or soft shadow in 300 shuffles: **true**. `tests/heavy.test.ts:475`, `:483`. Neo's hard shadows pass it, as 8.3 allows.
6. `layout.margin` at 0.5 and 1.5 passes 9.2 over 200 seeds, every format: **true**. `tests/heavy.test.ts:269`.
7. The four graphics pass R22's tests; variety with 24 graphics and 14 palettes; 14 palettes pass contrast with `accent2`, `accent3`: **true**. `tests/heavy.test.ts:69`, `:80`, `:98`, `:107`; counts confirmed: Brutalist 24 graphics, 14 palettes.
8. Sheets redrawn: **true**, by this run. Heavier is Pedro's call (Look).

### R27

1. Each dialect's three layouts pass 9.2 over 200 seeds, every format and mode, with and without a photo, 1, 3 and 8 words: **true**. `tests/rawneo.test.ts:47`; smoke `e1` picked (0 fallbacks, 0 failing).
2. Each dialect alone passes the 60-shuffle test; Brutalist the variety tests with all three: **true**. `tests/rawneo.test.ts:60`, `:71`; smoke `e4`.
3. Unpinned, the layout seed changes neither palette nor pairing; colour and type seeds move no box: **true**. `tests/rawneo.test.ts:103`.
4. 600 unpinned shuffles within 6 points of 50, 25, 25: **true**. `tests/rawneo.test.ts:89`.
5. Raw: plain face, not stretched; nothing else above a quarter of the title; every cell bordered; accent on two items at most: **true**. `tests/rawneo.test.ts:136`, `:152`, `:167`.
6. Neo: outline and shadow on every card; one offset, flat ink; no card turned alone; only the pill rounded; no text under a card: **true as tested on the Scene**. `tests/rawneo.test.ts:208`, `:252`. On the page the ink outline and shadow are not visible where the ink is close to the fill or field they sit on (S2).
7. Heavy and Raw in ground, ink and one accent: **true**. `tests/rawneo.test.ts:303`.
8. Eight layers of every level in each dialect under 12% flagged: **true**. Stub `tests/rawneo.test.ts:318`; smoke `e1` per dialect, above (highest 64 of 900, 7.1%).
9. Dialect control shows for Brutalist, Shuffle keeps it, a style change clears it (smoke); default pairings offline from core fonts: **true**. `tools/appcheck.py:786` to `:830` ran in the app part at both sizes with no FAIL line; `tests/rawneo.test.ts:329`.
10. `shots/sheet-brutal-heavy.jpg`, `-raw`, `-neo` exist: **true**, 12 designs each, redrawn by this run. Which dialects stay is Pedro's call (H7).

## Findings

### Errors

None.

### Should-fix

**S1. A Neo billboard title's echo runs into the next line.** `src/engine/parts/type/brutal-dialects.ts:249` sets the lines at a leading of 0.92 of the size and gives every line an ink echo at the design's shadow offset (`n.dx`, `n.dy`, 10 to 28 px at 1080, independent of the title's size). Where the title is set small (a long title, a tilt, a narrow card), the gap under a line (about 0.2 of the size) is smaller than `n.dy`, so line i's echo lies under line i+1's letters and the block reads doubled. Seen: `layers-brutal.jpg` row 1 col 6 ("1:1 5 layers"; the eight-word title reads as two overprinted copies), `sheet-brutal-neo.jpg` cell 9 ("billboard tilt blackout"), less so `variety-brutal.jpg` row 3 col 6. Legal: the echo belongs to the title item, so rule 2 never compares it with the title's own lines. Fix: open the billboard leading by the echo, `lead = 0.92 * size + n.dy` (and fit with it), or scale the echo's offset with the title (for example `min(n.dy, 0.12 * size)`), keeping the cards' offset as it is; spec 8.3 says the echo is offset "as the cards are", so the first keeps the text. Test: in every billboard design, no line's echo box (offset run box) intersects the next line's glyph box.

**S2. Neo's outlines and shadows disappear where the ink is close to the accent.** Outlines and shadows are always `P.ink` (`src/engine/parts/type/brutal-dialects.ts:224`, `:251`); the title card's fill is the accent by default (`:220`) and the billboard's field is the accent. Ink against accent in the Brutalist palettes (`src/data/palettes/brutal.ts`): Link light 1.19:1 and dark 1.10:1, Blackout dark 1.00:1 (`#F2F2F0` on `#E8FF00`), Klein dark 1.00:1, Terminal dark 1.20:1, Acid dark 1.62:1. On those forms a billboard's card shadows and the title's echo are near-invisible and an accent card has no visible outline, so Neo's manner (8.3: "thick high-contrast outlines", "hard black shadows") is gone. Seen: `variety-brutal.jpg` row 3 col 6 ("billboard none barcode", Link dark: pale periwinkle shadows on lavender), `sheet-brutal-neo.jpg` cell 12 ("billboard none tri link"). The accent2 and accent3 fills have the same gap on other forms (Riot dark accent3 1.03:1, Concrete dark accent3 1.22:1, Pop dark accent3 1.32:1). Fix: in Neo, take as the outline and shadow colour the first of ink and ground that reaches a stated contrast (say 3:1) against the card's fill and the field under the shadow; or never give a card (or the billboard field) a fill within that contrast of the ink. Test: every Neo card's outline and every shadow reaches the stated contrast against what it is drawn on. Pedro may prefer to change the palettes; either way it is his look to confirm.

**S3. README "What it does today" does not describe Brutalist as it now is.** `README.md:7` still says "Eight palettes per style (Swiss 14, row R24)" (Brutalist has 14 since R26); "Brutalist eight (20, no moire or overprint)" (24 graphics since R26); "Brutalist is built (row R8): eight layouts ... twelve graphics" with no "it has grown since" as the Swiss sentence has (now 18 layouts in three dialects); and "Not built yet: the cropped title, margin outside Swiss, tracking and title case outside Swiss" (the cropped title and Brutalist's margin were built at R26, Raw's title case at R27). R26 and R27 are described only under "Where it is going" (`README.md:14`, `:15`), in the present tense. CLAUDE.md: a row that changes what the app does updates "What it does today". Fix: move the two bullets' content into "What it does today" (Heavy widened; Raw and Neo; the Dialect row, Any, Heavy 50, Raw 25, Neo 25), mark the R8 sentence "(it has grown since: 18 layouts in three dialects, 24 graphics, 14 palettes, rows R26 and R27)", say 14 palettes for Swiss and Brutalist, and strike the cropped title, Brutalist margin and Raw's case from "Not built yet". README quotes no test count; the Status row for bundle 10 matches the record (R27: 13 findings, 10 applied, 2 recorded, 1 left to Pedro); it needs "viewer check" added when this review closes.

### Minor

**M1. The Brutalist Dialect smoke check leaves no line in the log.** `tools/appcheck.py:786` to `:830` prints only on failure, so the record cannot show it ran (the Swiss block likewise). Fix: one summary line per size, for example `app 360x640: Brutalist Dialect row: 4 options at 48 px, each draws its own layouts, Shuffle keeps it (3 x 2), a style change clears it`.

**M2. Neo `window` is drawn about one design in five.** Smoke `e4`: 22, 21, 20% in 3:4, 9:16 and A (1:1 29%), against a third each from the plan (`src/engine/parts/layout/brutal-dialects.ts:38`); `cards` 39 to 41%. Under R27's 45% bar, so legal; the R27 fix brought billboards back but `window` now gives way. Fix: count which `window` candidates fall through and why (the repeat guard or the title fit), as R27 S6 did for billboards; or accept and record the share.

**M3. Sheets do not show what bundle 10 added to the controls and palettes.** No Simple Look screen for Brutalist is saved (`screen-360x640-look-*` are Swiss; the Dialect row of the Look tab is seen only on Advanced Layout, `screen-360x640-adv-brutal-layout-1.png`); no screen shows Raw's Case and Underline or `frames` columns, or Heavy's crop controls (as R26's review noted); `palettes-brutal.jpg` draws all 28 forms in Heavy only, so `accent2` and `accent3`, used only by Neo, are never shown per palette (S2 would have been visible there); `text-brutal.jpg` shows Heavy and Neo, no Raw. Fix: in `tools/sheet.py`, save the Simple Look page for Brutalist, an Advanced Type and Layout page of a Raw design and of a `cropped` design, a Neo row in the palette sheet, and one Raw strip in the text sheet.

**M4. Spec 8 counts six new dialects; five were built.** `docs/SPEC.md:212`: "The six new dialects have no reference image: the first sheets of rows R25 and R27". R25 built Basel, Programme, Now and R27 Raw, Neo. Fix: "five".

**M5. Portfolio figures are stale** (`portfolio/`, last `updated = 2026-11-29`). Real figures at f479a29: 590 tests passed, 1 skipped, 29 files; 4 styles; 9 dialects (Swiss Zurich, Basel, Programme, Now; Brutalist Heavy, Raw, Neo; Postmodern ice cream, photocopy); 58 layouts (Swiss 21, Postmodern 11, Brutalist 18, Vaporwave 8); 61 graphics in the library (Swiss lists 27, Postmodern 23, Brutalist 24, Vaporwave 13); 44 palettes in two forms (Swiss 14, Postmodern 8, Brutalist 14, Vaporwave 8); 75 pairings (32, 8, 27, 8); 24 rows closed (R1 to R10, R12 to R17, R19, R21 to R27), 15 queued (R18, R20, R28 to R40). Stale lines:
- `portfolio/case.md:26`: "42 curated font pairings" (75 built since R21).
- `portfolio/case.md:81`: "525 unit tests" (590).
- `portfolio/case.toml:19`: "Nine work packages done, 22 tasks closed. 14 queued, starting with Brutalist as a prime style" (ten bundles done, 24 rows closed, 15 queued, next the R40 design chat and bundle 11).
- `portfolio/case.toml:32` and `:34`: "525", "525 passed, 1 skipped, 27 files" (590, 1, 29).
- `portfolio/case.toml:37` to `:39` and `:114`, `:225`, `:226`: "346 findings in 28 reviews" (34 review files now; the count needs recomputing from their verdict lines).
- `portfolio/case.toml:106`: "22 closed, 14 queued".
- `portfolio/case.toml:115`: "525 tests".
- `portfolio/case.toml:122`: next = "Session 8: ten constructed graphics and topography ..." (sessions 8 to 10 are done).
- `portfolio/case.toml:193`: "75 font pairings and eight palettes per style" (Swiss and Brutalist 14).
- `portfolio/case.toml:10`: `updated = 2026-11-29` while `:34` cites 3 Dec.
Fix: a portfolio chat brings these up to the record; the narrative of what happened on each date stays.

## Look (for Pedro's eye; the scripts cannot judge it)

- **Heavy against its refs** (`refs/brutal-*.jpg`, `ui-4-brutal.jpg`): `sheet-brutal-heavy.jpg` keeps the manner (full-width stretched lines, accent bar, rules, mono strip, table). New manners with no ref: the wall (cell 2, a pixel face on an accent band, reads as one mass), outline repeat (cell 1), split (cell 4). Cell 6 ("title-top burst+disc pop") has a small outlined burst and a thin bar in a band that looks unfinished.
- **Raw** (`sheet-brutal-raw.jpg`): reads as an unstyled document. `clash` sets the rest of the title, subtitle, table and caption at text size butted under the huge word: it is the spec, but at 1:1 the small block is hard to read and the lower half is empty or one graphic (cells 3, 6; cell 6 is the closed R27 M5). `frames` with hazard and gradgrid (row 2 cell 2) is the busiest Raw design.
- **Neo** (`sheet-brutal-neo.jpg`): the card manner is clear in light forms (cells 1, 5, 8, 10). Billboards: the doubled echo (S1) and the vanishing shadows (S2); in 9:16 (cell 3) the title is not "huge" and the middle of the page is empty above the foot cards. Cell 7 (tilted cards small on a dark page) is still as R27 M5 left it. In `cards none arrow+arrow clash` (cell 10) the arrow cut-in is so large that only its shaft shows, as stripes.
- **Neo window with a long title** (`text-brutal.jpg`, 3:4, 9:16, A): the window is taller than its three lines, leaving the lower half of the pink window empty.
- **Palettes**: Plain's grey accent (R26 M1) still the faintest; Link dark and Blackout dark lose Neo's outlines (S2).
- **Screens** (360 x 640): the Dialect row (Any, Heavy, Raw, Neo) fits on one row with no cut label; the Any segment measures about 47.6 px tall in the 945 px capture (smoke reads it at 47.5 or more); Advanced Layout pages for Neo show Turn and Margin, Outline and Shadow sliders with Auto, all at 48 px. Style tiles cut their descriptions ("Heavy type, hard...", "Tilt, pattern, shad...") on Advanced's Style tab; not new in this bundle.

## Verdict

**fix.** 0 errors, 3 should-fix, 5 minor. Every script passes on f479a29 (app after the known Swiss flake) and every Done-when line of R26 and R27 holds as tested. The two Neo billboard defects (S1, S2) are contained in the Neo type part (or the palettes) and need no rebuild; S3 is a README correction.
