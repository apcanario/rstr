---
id: 002-r35-constructivist
type: code
size: M
state: done
blocked_by: [001-r34-de-stijl]
touches: src/engine/, src/data/, tests/, tools/
needs_pedro:
place: C-cloud
model:
done_when: each "Done when" line of this row is true, npm run gate passes, docs/reviews/R35.md is written and its findings are applied
claim:
closed: 2026-12-27
---

# R35. Constructivist

**Scope**
- The style `constructivist` as five parts (8.7, 8.15), one manner. Ground: paper. Layout: one angle per design (15, 30, 45 or 60 degrees, either way; `layout.angle`), every slanted item on it or square to it; the eight layouts, five with the title along the angle and three level; bleed; size classes; the split of the title (`layout.split`). Type: upper case; the two sizes of a title; lines scaled whole to a measure or a bar; lines reversed out of bars; every level of 8.6. Graphics: the list of 14, each on the design's angle, cut-ins as 8.0. Palette.
- Two graphics in the shared library, `wedge` and `struts`, each with three parameters or more, in the Elements families 8.15 gives.
- At least 8 palettes in both forms, starting from `docs/design/constructivist.md` 5, as the style's own list and its Movement set; tags computed.
- At least 8 pairings from the 11 candidates of 8.15, measured from npm.
- The style id (3); the Style tile after De Stijl; `layout.angle`, `layout.split`, `layout.size` (10.3).
- The photo as duotone in ink and accent by favour, cut into a disc, a band on the angle or a box; the logo; the marks 8.15 names; the heavy Japanese voice.
- Moods (10.4): Geometric at 10, the R39 lines scaled as the table says. Not Raw.
- `tools/tune.py` counts Constructivist. Sheets: 12 designs per mode, palettes, pairings, text, variety.

**Files** (expected): `src/engine/styles/constructivist.ts` and `index.ts`; `src/engine/parts/{ground,layout,type,graphics,palette}/constructivist.ts`; `src/engine/graphics/wedge.ts`, `struts.ts`, `index.ts`; `src/engine/elements.ts`; `src/engine/spec.ts`; `src/data/palettes/constructivist.ts` and the Movement shelf; `src/data/pairings.json`; `docs/design/pairings.md`; `src/data/moods.ts`; `tests/constructivist.test.ts`; the snapshot recorder and fixtures; `tools/smoke.py`, `tools/sheet.py`, `tools/tune.py`; `README.md`.

**Tests** (`tests/constructivist.test.ts`, on the stub measure): the Done-when lines marked tested, each with a test that fails if the line is false; the palette data tests; the two graphics at the ends of every parameter.

**Smoke** (a part `constructivist`): 9.2 per format and mode, and at each of the four angles each way; with the test photo in each role and treatment; each palette; each pairing with its real fonts; marks light and full; a test logo; the streams of 9.3; variety over 300; the mood share; in `app`, the Style tile and the controls.

**Done when:**
- Constructivist passes 9.2 over 200 seeds in every format and mode, with and without a photo, with 1, 3 and 8 title words, every slot on and each alone, and at every value of `layout.angle` (tested).
- In every design each item's angle is 0, 90, the design's angle or that angle plus 90 degrees (tested). The angle drawn unpinned is 15, 30, 45 or 60 degrees, and each of the four appears in 300 shuffles (tested).
- No text item leaves the canvas at any angle, and in 9:16 none enters the story zones (tested).
- Every title is upper case; a title of two words or more is drawn at two sizes at least 1.6 apart and a one-word title at one (tested). No line is scaled unevenly: its width and height scales are equal (tested).
- At most one title line takes the accent as its colour, and every line reversed out of a bar meets the contrast rule of 5 (tested).
- In `wedge`, `diagonal`, `fan`, `bars` and `cross` the title's lines are on the angle; in `tower`, `poster` and `corner` they are level (tested).
- Changing only the colour seed moves no box; changing only the type seed moves no graphic and no bar (tested, 9.3). The photo's and the logo's place may move with the type seed only within `PHOTO_TYPE_MOVES` and `LOGO_TYPE_MOVES`, which the row measures for this style, writes into the tests and records in the changelog (spec 9.3).
- The variety tests of 8.0 pass, with the angle counted in the place of the transform (tested).
- Each of `wedge` and `struts` draws inside its box at the ends of its parameters and holds no text item; every member of `struts` is on the angular module (tested).
- At least 8 palettes pass the rule of 5 in both forms; at least 8 pairings pass 9.2 with their real fonts; the default draws offline from the core fonts (tested).
- With mood Geometric, Constructivist is drawn within 6 points of 10 in 100 over 600 shuffles; with mood Raw it is never drawn (tested). No style or movement name is in Simple's DOM (tested).
- With no mood set, the styles built before this row draw the Scenes they drew before it (snapshot hashes hold, tested).
- `layout.angle`, `layout.split` and `layout.size` are at least 48 px and write their keys (tested in smoke).
- `shots/sheet-constructivist-light.jpg`, `sheet-constructivist-dark.jpg`, `palettes-constructivist.jpg`, `pairings-constructivist.jpg`, `text-constructivist.jpg` and `variety-constructivist.jpg` exist. Whether a title on the angle still reads on a phone is Pedro's call (H16).

**Prompt** (the bundle starter; it works this row first):

```
Clone apcanario/rstr (shallow, push access).
RSTR, next bundle. Thin main chat on Sonnet 5.5; every agent a fresh Opus 5.5 agent. Read docs/RUN.md and work the next open bundle of docs/BACKLOG.md in full, unattended.
Notes:
```

Section: Bundle 17: Constructivist, Art Deco. What to read first: `backlog/README.md`, the same heading.

Closed on 27 Dec 2026 (row RS-6), one session, with one fresh reviewer (`docs/reviews/R35.md`). Each "Done when" line is true by its test or its smoke part; Pedro's call on the look is item 167.
