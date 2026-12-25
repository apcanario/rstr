---
id: 001-r34-de-stijl
type: code
size: M
state: done
blocked_by: []
touches: src/engine/, src/data/, tests/, tools/
needs_pedro:
place: C-cloud
model:
done_when: each "Done when" line of this row is true, npm run gate passes, docs/reviews/R34.md is written and its findings are applied
claim:
closed: 2026-12-25
---

# R34. De Stijl

**Scope**
- The style `destijl` as five parts (8.7, 8.14), one manner. Ground: paper; the lattice inset for marks. Layout: bars as `rect` items, the eight layouts, the rule for further bars, which fields are colour, grey and ground (the layout stream), a need per text layer from its words on the stub measure, the rejection of a mirror-symmetrical lattice, 9:16's text zone, `counter`'s panel. Type: the title in upper case in the display face, the quarter-turned title in a tall field, every level of 8.6. Graphics: none to three, each in a field of its own, every one held to right angles. Palette: three accents and the mixed grey; which accent a colour field takes is the colour stream's.
- Two graphics in the shared library, `partition` and `planes`, each with three parameters or more, both Shapes in the Elements families.
- At least 8 palettes in both forms, starting from `docs/design/destijl.md` 5, as the style's own list and its Movement set; tags computed.
- At least 8 pairings from the 12 candidates of 8.14, measured from npm; kept ones in `pairings.md` and `pairings.json`.
- The style id (3); the Style tile after Bauhaus (after Tiles if R33 has not landed); `layout.bar`, `layout.colours`; no transform, margin, columns or cut-in control (10.3).
- The photo in one field (mono the favourite); the logo inside one ground or grey field, never across a bar; the marks 8.14 names; the gothic Japanese voice.
- Moods (10.4): Geometric at 10, the R39 lines scaled as the table says.
- `tools/tune.py` counts De Stijl. Sheets: 12 designs per mode, palettes, pairings, text, variety.

**Files** (expected): `src/engine/styles/destijl.ts` and `index.ts`; `src/engine/parts/{ground,layout,type,graphics,palette}/destijl.ts`; `src/engine/graphics/partition.ts`, `planes.ts`, `index.ts`; `src/engine/elements.ts`; `src/engine/spec.ts`; `src/data/palettes/destijl.ts` and the Movement shelf; `src/data/pairings.json`; `docs/design/pairings.md`; `src/data/moods.ts`; `tests/destijl.test.ts`; the snapshot recorder and fixtures; `tools/smoke.py`, `tools/sheet.py`, `tools/tune.py`; `README.md`.

**Tests** (`tests/destijl.test.ts`, on the stub measure): the Done-when lines marked tested, each with a test that fails if the line is false; the palette data tests; the two graphics at the ends of every parameter.

**Smoke** (a part `destijl`): 9.2 per format and mode; with the test photo in each treatment; each palette; each pairing with its real fonts; marks light and full; a test logo; the streams of 9.3; variety over 300; the mood share; eight layers of every level with the flagged share printed; in `app`, the Style tile and the two controls.

**Done when:**
- De Stijl passes 9.2 over 200 seeds in every format and mode, with and without a photo, with 1, 3 and 8 title words, every slot on and each alone (tested).
- Every bar, field, graphic and text item is at 0 or 90 degrees, in every layout but inside `counter`'s panel, and no graphic outside the style's list is drawn (tested). In `counter` the panel's lattice is at 45 degrees and every text item is level (tested).
- No design's lattice is its own mirror image, left to right or top to bottom (tested over 300 seeds per format).
- A design has 1 to 4 colour fields, none over a fifth of the page; colour covers at most 35% of the page and ground at least 40%; at most two fields are grey; no two fields that share a bar have the same accent (tested).
- Nothing overlaps: no two fields, and no graphic, photo or text item leaves its field (tested on the Scene, and on pixels for a photo).
- Every text item sits in a ground or grey field, or is a title in a colour field that meets the contrast rule with no plate (tested).
- Changing only the colour seed moves no bar and no box: it changes only the palette and which accent a colour field takes. Changing only the type seed moves no bar and no graphic (tested, 9.3). The photo's and the logo's place may move with the type seed only within `PHOTO_TYPE_MOVES` and `LOGO_TYPE_MOVES`, which the row measures for this style, writes into the tests and records in the changelog (spec 9.3).
- Eight layers of every level draw with the flagged share under a ceiling the row measures and writes into the smoke run; no text is set under 22 px at 1080 (tested).
- The variety tests in the form 8.14 gives: 60 shuffles, 300 shuffles, no layout over 25% (tested).
- Each of `partition` and `planes` draws inside its box at the ends of its parameters; no two pieces of `planes` touch (tested).
- At least 8 palettes pass the rule of 5 in both forms; at least 8 pairings pass 9.2 with their real fonts; the default draws offline from the core fonts (tested).
- With mood Geometric, De Stijl is drawn within 6 points of 10 in 100 over 600 shuffles (tested). No style or movement name is in Simple's DOM (tested).
- With no mood set, the styles built before this row draw the Scenes they drew before it (snapshot hashes hold, tested).
- `layout.bar` and `layout.colours` are at least 48 px and write their keys; the Layout tab shows no transform, margin, columns or cut-in control for this style (tested in smoke).
- `shots/sheet-destijl-light.jpg`, `sheet-destijl-dark.jpg`, `palettes-destijl.jpg`, `pairings-destijl.jpg`, `text-destijl.jpg` and `variety-destijl.jpg` exist. Whether it reads as De Stijl, and not as Tiles with lines, is Pedro's call (H16).

**Prompt** (the same starter; it resumes at this row when R33 is Done):

```
Clone apcanario/rstr (shallow, push access).
RSTR, next bundle. Thin main chat on Sonnet 5.5; every agent a fresh Opus 5.5 agent. Read docs/RUN.md and work the next open bundle of docs/BACKLOG.md in full, unattended.
Notes:
```

Section: Bundle 16: Bauhaus / New Typography, De Stijl. What to read first: `backlog/README.md`, the same heading.

Closed on 25 Dec 2026 (RSTR-7, restructure run), one chat, with a fresh reviewer who read it twice (`docs/reviews/R34.md`). Each "Done when" line is true by its test or its smoke part; Pedro's call on the look is an item of its own.
