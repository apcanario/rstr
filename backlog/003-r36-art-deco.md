---
id: 003-r36-art-deco
type: code
size: M
state: done
blocked_by: [002-r35-constructivist]
touches: src/engine/, src/data/, tests/, tools/
needs_pedro:
place: C-cloud
model:
done_when: each "Done when" line of this row is true, npm run gate passes, docs/reviews/R36.md is written and its findings are applied
claim:
closed: 2026-12-27
---

# R36. Art Deco

**Scope**
- **The centred family** (8.16), as a shared piece: the axis; a setter that centres every line of a text block on it and balances its lines; the mirror, by which the painter draws the left half of a graphic's box and reflects it (`mirror` on the item); mirrored pairs of boxes; the centred setter for body and label layers. `src/engine/parts/shared/centred.ts`, with what `scene.ts`, `items.ts` and `paint.ts` need for `mirror`. No existing style uses it.
- The style `artdeco` as five parts (8.7, 8.16), one manner, every layout in the centred family. Ground: paper and the frame (`layout.frame`). Layout: the eight layouts; ornaments between layers as part of the text block; no transform. Type: upper case; tracking 0.06 to 0.30 em (`type.track`); the shapes `centred` and `measure` (`type.shape`); size classes; every level of 8.6. Graphics: the list of 14, every one mirrored, cut-ins on the axis. Palette.
- Three graphics in the shared library, `scallop`, `ziggurat` and `zigzag`, each with three parameters or more, in the Elements families 8.16 gives.
- At least 8 palettes in both forms, starting from `docs/design/artdeco.md` 5, as the style's own list and its Movement set; tags computed.
- At least 8 pairings from the 14 candidates of 8.16, measured from npm; a hairline face that does not hold as a title under a finish is dropped, with a changelog line.
- The style id (3); the Style tile after Constructivist; `layout.frame`, `type.track`, `type.shape`, `layout.size`; no transform control (10.3).
- The photo in a panel on the axis (duotone the favourite); the logo on the axis, `corner` as the head and `footer` as the foot; marks in mirrored pairs or on the axis; the mincho Japanese voice.
- Moods (10.4): Geometric at 10, the R39 lines scaled as the table says.
- `tools/tune.py` counts Art Deco. Sheets: 12 designs per mode, palettes, pairings, text, variety.

**Files** (expected): `src/engine/parts/shared/centred.ts`; `src/engine/scene.ts`, `items.ts`, `paint.ts` (the `mirror` flag); `src/engine/styles/artdeco.ts` and `index.ts`; `src/engine/parts/{ground,layout,type,graphics,palette}/artdeco.ts`; `src/engine/graphics/scallop.ts`, `ziggurat.ts`, `zigzag.ts`, `index.ts`; `src/engine/elements.ts`; `src/engine/marks.ts` (mirrored places); `src/engine/logo.ts` (the axis); `src/engine/spec.ts`; `src/data/palettes/artdeco.ts` and the Movement shelf; `src/data/pairings.json`; `docs/design/pairings.md`; `src/data/moods.ts`; `tests/centred.test.ts`, `tests/artdeco.test.ts`; the snapshot recorder and fixtures; `tools/smoke.py`, `tools/sheet.py`, `tools/tune.py`; `README.md`.

**Tests** (`tests/centred.test.ts` for the family, `tests/artdeco.test.ts` for the style, on the stub measure): the Done-when lines marked tested, each with a test that fails if the line is false; the palette data tests; the three graphics at the ends of every parameter.

**Smoke** (a part `artdeco`): 9.2 per format and mode; the pixel test of the centred family over 100 seeds per format; with the test photo in each panel and treatment; each palette; each pairing with its real fonts; marks light and full; a test logo; the streams of 9.3; variety over 300; the mood share; in `app`, the Style tile and the controls.

**Done when:**
- Art Deco passes 9.2 over 200 seeds in every format and mode, with and without a photo, with 1, 3 and 8 title words, every slot on and each alone (tested).
- The centre of the ink of every line of every text item lies within 2 px of the axis at 1080 (tested with the real fonts in smoke, and on the stub in check).
- Every graphic item is `mirror` with its box centred on the axis, or is one of a pair whose boxes are each other's reflection about the axis (tested on the Scene).
- A design drawn Clean with its text off, marks off and no photo or logo has a left half equal to its right half reflected in at least 99.5% of pixels within 8 levels, over 100 seeds per format (tested in smoke).
- No design carries a tilt or a quarter turn, on the page or on any item, with any energy (tested).
- Every title, subtitle, label and caption is upper case; the title's tracking is 0.06 to 0.30 em; in the shape `measure` every line's width is within 2% of the widest, or its tracking is 0.30 em (tested).
- A photo's panel, a logo and every mark are centred on the axis or one of a mirrored pair (tested).
- Changing only the colour seed moves no box; changing only the type seed moves no graphic and no frame (tested, 9.3). The photo's and the logo's place may move with the type seed only within `PHOTO_TYPE_MOVES` and `LOGO_TYPE_MOVES`, which the row measures for this style, writes into the tests and records in the changelog (spec 9.3).
- The variety tests in the form 8.16 gives: layout, frame, first graphic, second graphic and palette (tested).
- Each of `scallop`, `ziggurat` and `zigzag` draws inside its box at the ends of its parameters and holds no text item (tested).
- At least 8 palettes pass the rule of 5 in both forms; no text item is drawn in a colour under the contrast rule on its ground (the gold on a light ground is for shapes) (tested). At least 8 pairings pass 9.2 with their real fonts; the default draws offline from the core fonts (tested).
- With mood Geometric, Art Deco is drawn within 6 points of 10 in 100 over 600 shuffles (tested). No style or movement name is in Simple's DOM (tested).
- With no mood set, the styles built before this row draw the Scenes they drew before it: the `mirror` flag changes no pixel of a design that does not set it (snapshot hashes hold, tested; and one export per older style compared on pixels in smoke).
- `layout.frame`, `type.track`, `type.shape` and `layout.size` are at least 48 px and write their keys; the Layout tab shows no transform control for this style (tested in smoke).
- `shots/sheet-artdeco-light.jpg`, `sheet-artdeco-dark.jpg`, `palettes-artdeco.jpg`, `pairings-artdeco.jpg`, `text-artdeco.jpg` and `variety-artdeco.jpg` exist. Whether it reads as Art Deco, and whether the light form is worth having, is Pedro's call (H16).

**Prompt** (the same starter; it resumes at this row when R35 is Done):

```
Clone apcanario/rstr (shallow, push access).
RSTR, next bundle. Thin main chat on Sonnet 5.5; every agent a fresh Opus 5.5 agent. Read docs/RUN.md and work the next open bundle of docs/BACKLOG.md in full, unattended.
Notes:
```

Section: Bundle 17: Constructivist, Art Deco. What to read first: `backlog/README.md`, the same heading.

Closed on 27 Dec 2026 (row RS-7), one session, with one fresh reviewer (`docs/reviews/R36.md`). Each "Done when" line is true by its test or its smoke part; Pedro's call on the look is item 173.
