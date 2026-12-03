# Review: bundle 9 (R24, R25), the bundle viewer

Viewer: a fresh Opus 5.5 agent that had not seen the build. Build `e9a829a` (R25 close). Read: `CLAUDE.md`, `docs/RUN.md` 4b and 4c, `docs/SPEC.md` 3, 5, 8.0, 8.1, 8.6, 9, 10, `docs/design/swiss-brutalist.md` section 1, rows R24 (`git show 5e2ccbf^:docs/BACKLOG.md`) and R25 (`git show e9a829a^:docs/BACKLOG.md`), `docs/reviews/R24.md`, `docs/reviews/R25.md`, the R24 and R25 changelog lines, `README.md`, Carried in `docs/BACKLOG.md`. I changed no source file. One scratch test (`tests/zz_b9.test.ts`, Zurich's top layout share in 300 shuffles per format) was created, run with `npx vitest run` and deleted; never committed. My WIP commits f42eee6 and a9d53ec add only this file, so every script below ran on the source of `e9a829a`.

## Scripts (2 Dec 2026, source e9a829a)

- `npm ci`: exit 0.
- `npm run check`: **exit 0**. tsc clean; vitest 27 files, 524 passed, 1 skipped (525), 4616.65 s (20:40 to 21:57); build ok. Photo type-seed moves: Swiss 0, Postmodern 0, Brutalist 12 of 256 (the Carried R12 ceiling), Vaporwave 0. The session server restarted once during the run (about 21:20); the detached run survived and was not restarted.
- `npm run smoke`, run in parts (`RSTR_SMOKE_PARTS`), one at a time, detached, each log ending in `exit N`. Every part **exit 0**:
  - `e1` "smoke: passed (parts e1 only)". Swiss 2800 designs per format and 20800 per format with every layout picked, 0 fallbacks, 0 failing. Layers flagged of 900 (real fonts), 1:1 / 3:4 / 9:16 / A: Zurich 70 / 56 / 65 / 50, Basel 15 / 14 / 16 / 15, Programme 0 / 0 / 1 / 0, Now 42 / 36 / 39 / 37 (highest 7.8%, under 9%); 0 failing.
  - `e2` passed.
  - `e3` passed. Swiss Grain 11.70, Grunge 17.47, VHS 21.70 (bars 9.62, 14.42, 16.30); guard put back Swiss 0 / 2 / 0 / 0 of 576; Vaporwave held at 16 and 20 of 286 (Carried R20 (from R19)).
  - `e4` passed, one WARN: `export 9:16 grunge brutal: 2.23 x the R7 build` (Carried R20 (from R23); Brutalist did not change in this bundle). Swiss Zurich clean 9:16 export 44 ms, 1.70x R7; Basel 38, Programme 100, Now 48 ms. Variety Swiss in all four formats: 0 repeats in 60, nothing missing in 300, top layout 9 to 11%; per dialect 0 repeats, nothing missing; Zurich top layout 10 to 11%.
  - `e5` passed.
  - `export` passed. `fonts` "passed (parts fonts only), 1 online checks SKIPPED (not verified)" (H3, Carried R3). `bench` passed (A3 print JPEG 7728 ms, renderer peak 1041 MB).
  - `app` passed: 360 x 640, 104 screens and 326 Advanced screens; 412 x 915, 77 and 188; controls at least 48 px, no wrap or overflow; Elements tiles at least 48 px inside their page in every style; the Dialect checks (`tools/appcheck.py:728-760`) raised nothing.
  - Every part passed on the same source, so smoke passes on e9a829a.
- `npm run sheet`: **exit 0**. Every file in `shots/` is byte-for-byte what the R25 close wrote, except `screen-360x640-sheet-export-failed.png` and `-fullest.png` (the export sheet's progress screens).
- Scratch measure: Zurich alone (`pick.dialect` zurich, stub measure, 300 shuffles): top layout 1:1 vertical 10.7%, 3:4 graphic-below 10.3%, 9:16 vertical 11.0%, A full-bleed 10.0%; 60-shuffle, coverage and share pass in all four.
- Failures on the way: none from the scripts. My first scratch run printed nothing (vitest hides the console output of a passing test) and was run again writing to a file.

Looked at: `sheet-swiss-zurich.jpg`, `-basel`, `-programme`, `-now`, `sheet-swiss-light.jpg`, `variety-swiss.jpg`, `palettes-swiss.jpg`, `refs-compare.jpg`, `screen-360x640-look-1.png` to `-4.png`, `screen-412x915-look-1.png` to `-3.png`, `screen-360x640-adv-swiss-layout-1.png`, `-graphic-1.png`.

## Done-when, line by line, on the final build

### R24

1. v2 loads as v3 with `zurich` / `heavy`, another style's dialect reads null (tested); the kept-fixture number in the changelog: **true** (`tests/zurich.test.ts:35`; R24 changelog: 0 of 168 Swiss, 504 of 504 others).
2. Filter: 200 shuffles per style, nothing outside it but layout-fixed (tested, four styles); Shuffle and New graphic keep it, a style change clears it (smoke); tiles at least 48 px inside their page at both sizes: **true** (`tests/zurich.test.ts:123`; smoke `app` lines at 360 x 640 and 412 x 915).
3. All four column counts in 300 shuffles; every text item's left edge on a column line within 1 px (tested): **true** (`tests/zurich.test.ts:177`, `:198` with layers beyond the slots).
4. `layout.margin` 0.5 and 1.5 pass 9.2 over 200 seeds, every format: **true** (`tests/zurich.test.ts:227`).
5. Each of the four layouts passes 9.2 in every format and mode with and without a photo; no text turned in `diagonal`: **true** (`tests/zurich.test.ts:241`, `:251`; smoke e1 picked run, 0 failing).
6. Zurich's 12 layouts none over 25% of 300; Swiss passes variety with 27 graphics and 14 palettes (tested): **true now, half untested.** Swiss variety is tested (`tests/zurich.test.ts:313`, smoke e4). Zurich's own share is 10.0 to 11.0% (scratch measure; smoke e4 log), but since R25 the test at `tests/zurich.test.ts:313` runs unpinned over 21 layouts of four dialects, and the per-dialect test (`tests/dialects.test.ts:71`) asserts no share. S5.
7. 14 palettes, contrast in both forms, `accent2` and `gradient`: **true** (`tests/zurich.test.ts:325`).
8. 15 to 25% lower case: **true** (`tests/zurich.test.ts:343`, Zurich pinned).
9. Sheets redrawn: **true**.

### R25

1. Each dialect's three layouts, 9.2, every format and mode, photo, 1/3/8 words: **true** (`tests/dialects.test.ts:57`; smoke e1 picked, 20800 per format, 0 failing).
2. Each dialect alone passes the 60-shuffle test; Swiss passes variety counting all four: **true** (`tests/dialects.test.ts:71`, A included; `tests/zurich.test.ts:313`; smoke e4).
3. Layout seed moves neither palette nor pairing; colour and type seeds move no box: **true** (`tests/dialects.test.ts:106`).
4. 600 unpinned shuffles within 6 points of 40, 25, 20, 15: **true** (`tests/dialects.test.ts:100`, literal odds since review R25 S9).
5. Basel glyph fixed under the type seed, accent on one item at most, no third graphic: **true** (`tests/dialects.test.ts:134`, `:154`).
6. Programme: one parameter per series following its progression; nothing turned; title never oversize, lower case: **true** (`tests/dialects.test.ts:203`, `:258`). Spec 8.1 asks all Programme type in lower case; the subtitle is not (S3), which this line does not cover.
7. Now: no ground blend, blends inside a shape or field, text over a blend passes on pixels, narrow and wide in the title: **true** (`tests/dialects.test.ts:356`, `:433`). The pixel part meets no text over a blend in the test's 300 designs (Carried Retouch (from R25) (4)): it holds because no text sits on a blend, and would fail if a low one appeared.
8. Zurich, Basel, Programme draw no blend in 300 each: **true** (`tests/dialects.test.ts:454`).
9. Eight layers of every level in each dialect, flagged under 9%: **true** (`tests/dialects.test.ts:513`; smoke e1, highest 7.8%).
10. Dialect control shows for Swiss, Shuffle keeps it, a style change clears it (smoke); default pairing per dialect draws offline: **true** (`tools/appcheck.py:728-760`; `tests/dialects.test.ts:524`). "Programme" is whole at 360 (`screen-360x640-look-3.png`) and the row is captioned "Dialect" (review R25 S11 holds).
11. The four sheets exist: **true**. Which dialects stay is Pedro's (H7).

## Findings

### Errors

**E1. A Carried item states the opposite of the code and the spec, and asks Pedro to settle what spec 8.1 already settles.**
- `docs/BACKLOG.md:65` ("Retouch (from R25), accent2"): "`accent2` is not read by the Swiss layout, type or graphics parts ... the dialects do not use it. Pedro to say whether the spec should call it Mix and Simple's palette only, or a dialect should paint it."
- The code paints it: `src/engine/parts/graphics/swiss-dialects.ts:210` (Programme `modules` flat tier in `accent2` where it differs from the ground), `:250-251` (Now: the gradient fallback and the second-accent plate under cut-ins). Spec 8.1 names both (Programme: "The flat tier of `modules` is in the second accent"; Now: "Cut-ins sit on a plate of the second accent"). It shows on the sheets: `sheet-swiss-programme.jpg` row 1 cells 3 and 6 and row 2 cells 3 and 6 (grey, blue and yellow tiers), `variety-swiss.jpg` row 3 cell 2 (Mono's grey `accent2`). Review R25 M7 asked the close to clear the old R25 (from R24) item by id; the close renamed it instead (commit e9a829a), and the R25 changelog line (`docs/CHANGELOG.md:7`) records neither the rename nor the new Retouch (from R25) item.
- Fix: remove the item at `docs/BACKLOG.md:65`; add to the R25 changelog line: "Carried: cleared R25 (from R24) (Programme's modules tier and Now's cut-in plates and gradient paint `accent2`; Zurich and Basel do not, spec 5: a dialect ignores roles it does not use); added Retouch (from R25) (seven items)". If Pedro wants `accent2` in Zurich too, that is a new note, not this item.

### Should-fix

**S1. README gives the dialect odds against the wrong names.**
- `README.md:7`: "a Dialect row on the Look tab: Any, Zurich, Basel, Programme, Now; unpinned they fall 40, 25, 20 and 15 in 100" reads as Basel 25, Programme 20, Now 15. Code (`src/engine/parts/layout/swiss.ts:38`) and spec 8.1: Zurich 40, Now 25, Basel 20, Programme 15.
- Fix: "unpinned, Zurich 40, Now 25, Basel 20 and Programme 15 in 100".

**S2. README does not say what the three dialects draw, and its Swiss figures and style order are stale.**
- `README.md:7`: the dialects are named only; nothing says Basel is one giant letter, a counter form or an oversize title, Programme a visible grid with a series of cells in lower case, Now blends in shapes, width contrast and labels with arrows. The same paragraph still opens "pick a style (Swiss, Postmodern, Brutalist, Vaporwave)" (the Style tab is Swiss, Brutalist, Postmodern, Vaporwave since R24) and "Swiss is finished as built (row R5): eight layouts ... twelve graphics" with nothing saying Swiss now has 21 layouts across four dialects and 27 graphics.
- Fix: one sentence per dialect after the Dialect row sentence (layouts by name, as spec 8.1 has them); the style order as on the tab; "as built at R5" kept as history with "now 21 layouts in four dialects, 27 graphics".

**S3. Programme sets the subtitle as typed; spec 8.1 says all lower case.**
- `src/engine/parts/type/swiss-dialects.ts:96` sets `caseK: 'lower'` (title) and `lower: true` (caption and labels, read at `src/engine/parts/type/swiss.ts:147-148`); subheads, body and extra layers keep their case.
- Seen: every cell of `sheet-swiss-programme.jpg` ("A modular identity system" under "signal and noise"), `variety-swiss.jpg` row 1 cell 3 and row 3 cells 2 and 3, `sheet-swiss-light.jpg` row 2 cells 3 and 4.
- Spec 8.1 Programme: "Type is small and even: no oversize class, all lower case".
- Fix: in Programme set every text layer in lower case (subhead, body, label, extra headlines), not only the title, labels and caption; extend `tests/dialects.test.ts:258` to assert every text item of a Programme Scene is lower case.

**S4. Now `edge` can still leave the gradient a thin band with empty ground round it.**
- `src/engine/parts/layout/swiss-dialects.ts:449-471` gives the graphic the whole box between the title and the labels; the `shade` drawn in it can be a band much shallower than that box.
- Seen: `sheet-swiss-now.jpg` row 1 cell 1 (1:1, yellow: a dark blend band about an eighth of the page tall under the subtitle, then empty yellow down to the labels), row 2 cell 1 (9:16: a short orange band, the title well below it).
- Spec 8.1 Now `edge`: "a shaped gradient or graded grid filling the rest", and the fixer's own addition "the gradient takes the whole band". `tests/dialects.test.ts:388` checks that the graphic inks most of its own box, not that its box is the rest.
- Fix: in `edge` draw `shade` with a shape that fills the box handed over (band or square at full size); test that the blend item's area is at least 0.8 of the plan's graphic box.

**S5. R24's "Zurich's 12 layouts: none takes more than 25%" is no longer tested.**
- `tests/zurich.test.ts:313` runs `runVariety` unpinned, so since R25 it reads 21 layouts of four dialects; `tests/dialects.test.ts:71-78` runs Zurich alone but asserts only the 60-shuffle and coverage parts.
- True today: 10.0 to 11.0% (scratch measure above; smoke e4 log line, which does not fail on it).
- Fix: in `tests/dialects.test.ts:76` add `if (d === 'zurich') expect(v.top.share).toBeLessThanOrEqual(0.25)` (RUN 4c: a "(tested)" line needs a test that fails when it is false).

### Minor

**M1. An italic serif subtitle appears in every Swiss dialect.** Pairings with a `serif` role (`src/data/pairings.json:860-963`, for example sw-archivo-instrument, "The serif sets the subtitle only") set the subtitle in Instrument Serif italic: `sheet-swiss-basel.jpg` row 2 cell 3, `sheet-swiss-programme.jpg` row 2 cell 3, `sheet-swiss-now.jpg` row 2 cell 3, `sheet-swiss-zurich.jpg` row 2 cell 3. Spec 8.1, every dialect: "One grotesque family". Older than this bundle (R21). Fix: Pedro or a Fable chat to say whether the serif subtitle stays in Swiss; if not, drop the `serif` role from Swiss pairings or let Basel, Programme and Now ignore it.

**M2. Now `orbit`'s hairlines stop short of their labels.** `src/engine/parts/layout/swiss-dialects.ts:501-505` starts each line 8 px off the labels' block, whose top is snapped up to the rhythm unit, so on `sheet-swiss-now.jpg` row 1 cell 2 the dotted lines end in the ground a line or more above WHERE / WHEN / EDITION. Spec 8.1: labels "tied to it by hairlines". Fix: start each line at its label's ink box (from the type part's placed label), and test that every orbit hairline end lies within a gutter of a label's ink.

**M3. The Simple Look tab's Elements page has no caption.** `src/app/App.tsx:540` (`data-row elements-k`): page 4 of 4 at 360 x 640 (`screen-360x640-look-4.png`) and page 3 of 3 at 412 x 915 show family tiles with no "Elements" caption, where the Dialect and Marks rows have theirs. Fix: caption the first row "Elements", as review R24 M2 did for Advanced.

**M4. The light form of Black still reads as a dark poster** (`sheet-swiss-light.jpg` row 2 cell 1; `palettes-swiss.jpg`). Accepted at R24 (M3, spec 5's "black ground with one colour"); recorded here because the light sheet shows it again. Pedro's call; no fix asked.

## Look (legal; Pedro's call)

- Programme: hairline graphics in small cells are near invisible (`sheet-swiss-programme.jpg` row 2 cell 1, rays matrix on black); ridges cells read as solid black parallelograms (row 1 cell 6); a shade strip of six slivers on an empty page (row 2 cell 5). The flat `modules` tier is often the loudest thing on the page (row 1 cells 3 and 6, row 2 cells 3 and 6; `variety-swiss.jpg` row 3 cell 2, a grey block). All in Carried Retouch (from R25) (5) except the flat tier.
- Now: `ticket` with a faint graded grid and a small title in a large field (`sheet-swiss-now.jpg` row 1 cell 3); the white half-disc fragment in `orbit` (row 2 cell 2, Carried); `variety-swiss.jpg` row 1 cell 1 (orbit: shade, ridges and hairlines over a teal page read as unrelated pieces).
- Zurich: `sheet-swiss-light.jpg` row 2 cell 6 (A, red Signal): only faint dotted arcs behind the type; the graphic barely shows (seen at R24, unchanged).
- Basel `contrast`: a whole page of one colour with the oversize title and small type in the far corner (`variety-swiss.jpg` row 2 cell 1); it is what spec 8.1 asks; whether it reads as a poster is Pedro's.
- Swiss refs: `refs-compare.jpg` rows 1 to 3, the seven Swiss ref specs draw as the refs (sentence case, title placement, grid); Zurich has not drifted off `docs/design/refs/v2-swiss-*.jpg` and `swiss-*.jpg`.
- Whether any of this is better Swiss, and which dialects stay, is Pedro's call (H7).

## Carried added or changed by R24 and R25

- Retouch (from R24): figures match the R24 changelog and `docs/tuning-R5.md`; honest.
- Retouch (from R25), accent2: false (E1).
- Retouch (from R25), items (1) to (7): consistent with the R25 review and the sheets; (5) shows on the sheets as described; (6) is true (`tools/tune.py` was not rerun on the dialects); honest.
- R20 (from R24): the type part's `plan.inert` write is still in the code; honest.
- Retouch (from R5) and Retouch (from R23) updates: match the R24 changelog.

## README

Describes the bundle's features and status (both rows closed, the viewer check open), but gives the dialect odds against the wrong names (S1) and does not say what the dialects draw (S2).

## Verdict

**Fix.** Every Done-when line of R24 and R25 is true on the final build, and check, smoke (all nine parts) and sheet pass on e9a829a. One Carried item misstates the code and puts a settled question to Pedro (E1); the README misnames the dialect odds and does not describe the dialects (S1, S2); Programme's subtitle is not lower case as spec 8.1 asks (S3); Now `edge` can leave the gradient a thin band (S4); one R24 Done-when line lost its test when the dialects arrived (S5). Nothing calls for a rebuild.

Counts: 1 error, 5 should-fix, 4 minor.

## Fixes applied (3 Dec 2026, fixer: a fresh Opus 5.5 agent)

Commits a56caf3, cdd8058, 8be78b5, 6cb2538 (source and tests), then the record commit. Not pushed.

- **E1 applied.** The code check holds: `src/engine/parts/graphics/swiss-dialects.ts:210` (Programme's flat `modules` tier in `accent2`) and `:250-251` (Now's gradient fallback and cut-in plates). The Carried item Retouch (from R25), accent2 is removed; the R25 changelog line now records that the close renamed R25 (from R24) instead of clearing it, and that it added Retouch (from R25) (seven items).
- **S1 applied.** README: unpinned, Zurich 40, Now 25, Basel 20 and Programme 15 in 100 (`src/engine/parts/layout/swiss.ts:38`, spec 8.1).
- **S2 applied.** README: one sentence for each dialect with its layouts by name, the Style tab's order (Swiss, Brutalist, Postmodern, Vaporwave), and "Swiss as built at row R5 (it has grown since: now 21 layouts in four dialects and 27 graphics)".
- **S3 applied.** Programme sets every text item in lower case: the four slots are lower-cased before the setter (`lowerText` in `src/engine/parts/type/swiss-dialects.ts`), which also covers a further layer of a slot's level; the layers beyond the slots read a new `lower` flag on `LevelSet`, set on every Programme level (`src/engine/parts/type/swiss-levels.ts`, `src/engine/parts/shared/layers.ts`). New test `tests/dialects.test.ts` "every text item is lower case": 160 designs, half with `layerMix` lists of one to eight layers.
- **S4 applied, with a different fix from the review's, and only in part.** The review's suggested test (the blend item's area at least 0.8 of the plan's graphic box) already passed before the fix: a probe over the test's 600 Now shuffles found every edge graphic's box equal to the plan's box (`whole` was already set by the R25 fixer). The cause was the labels' box: snapped up to the rhythm unit (lh 292 to 312 px at 1080 for about 110 px of text), with info and caption placed at either end of it, so up to 247 px of bare ground lay between the gradient and the labels. Fix (`src/engine/parts/layout/swiss-dialects.ts`, edge): info and caption sit at the page's edge (their position rows inert there), and the gradient runs to a gutter and a half off the labels' height estimated from the words (one value line where every value fits its field at the least size, about 0.62 em a letter; a step larger in 9:16). On the stub, 600 shuffles, 210 edge: the gap is now 78 to 98 px (was up to 247). Test: the gap is at most a tenth of the width and positive. Where the design has text layers beyond the slots (`c.keep` > 0) the box and gradient stay as before: the first version took that room and the crowded-list run of `tests/dialects.test.ts` failed (Now: 4 of 11 crowded lists freed by turning lower layers off, ceiling 2; run on 8be78b5). Left: ground between the title and the gradient where the title, set in narrow and wide faces, fits fewer lines than its box was sized for from the words (median 58 px, 90th percentile 137, largest 403 on the stub); closing it needs the face, which the layout may not read (9.3). In Carried Retouch (from bundle 9) (3). Spec 8.1 edge gained a note on the labels' place.
- **S5 applied.** `tests/dialects.test.ts`: in the per-dialect variety test, Zurich's top layout share is at most 0.25 in every format.
- **M1 not a code fix (Pedro's or a Fable chat's call, as the review says).** In Carried Retouch (from bundle 9) (1).
- **M2 applied.** Now `orbit`: the info pairs sit at the side of their block that faces the construction, the caption at the other (position rows inert there); each hairline starts 8 px over its label (on the construction's side by about 0.55 em a letter of the label, short of its ink) or 2 px under the info's rule at the value's first letter. The review's fix (start at the type part's placed label) was not used: the layout part may not read the type part's items, and a line moved by the face would move with the type seed (9.3). Test: every orbit hairline starts within a gutter of its pair's ink (stub, 438 hairlines: 8 px over a label, at most 22 under a value; the code before the fix was not measured). Spec 8.1 orbit gained a note.
- **M3 applied.** The Elements tiles' first row is captioned "Elements", the rows after it keep the caption column empty, as Dialect's second row does (`src/app/App.tsx`); `tools/appcheck.py` fails where the caption is missing or not drawn whole.
- **M4 not a code fix (no fix asked; Pedro's call).** In Carried Retouch (from bundle 9) (2). The Look note on Programme's flat `modules` tier is added to Carried Retouch (from R25) (5).

Swiss snapshot hash 42fe1942 to 48d623c3 (on purpose: S3, S4, M2; reason in the test header). Postmodern, Brutalist and Vaporwave hashes held.

Scripts on 6cb2538 (the record commit changes only docs): tsc clean; vitest per file, 27 files, 525 passed, 1 skipped; `vite build` exit 0; smoke parts e1, e2, e3, e4, e5, export, fonts (1 online check SKIPPED, not verified), bench, app each exit 0, no WARN; `npm run sheet` exit 0. Now flagged layers with real fonts 43/36/39/38 of 900 (review run 42/36/39/37). Failures on the way: `npm run check` on cdd8058 stopped by a server restart, no result; `tests/dialects.test.ts` on 8be78b5 failed the Now crowded-list run (4 of 11, ceiling 2), fixed in 6cb2538. Looked at `sheet-swiss-programme.jpg` (every text in lower case), `sheet-swiss-now.jpg` (edge cells: the gradient now runs close to the labels; ground remains between the title and the gradient in row 2 cell 1) and `screen-360x640-look-4.png` (the Elements caption). Legal only; whether it looks good is Pedro's.
