---
id: 004-r37-punk-zine
type: code
size: M
state: done
blocked_by: [003-r36-art-deco]
touches: src/engine/, src/data/, tests/, tools/
needs_pedro:
place: C-cloud
model:
done_when: each "Done when" line of this row is true, npm run gate passes, docs/reviews/R37.md is written and its findings are applied
claim:
closed: 2026-12-28
---

# R37. Punk / Zine

**Scope**
- The style `punk` as five parts (8.7, 8.17), one manner. Ground: paper and the copier pass of 8.2, shared with the photocopy dialect and not copied (`src/engine/graphics/copier.ts`); Grunge on it as a second, lighter copy (7.1). Layout: the eight layouts, each naming the letterings it allows; the tilt on about one roll in six except in `page` and `blackmail`; size classes. Type: the two letterings, `ransom` and `scrawl` (`type.lettering`, `type.flip`); the typed levels on their strips and plates; every level of 8.6. Graphics: four to six found graphics under everything, from the list of 12; nothing over a text item. Palette: paper, toner, the spot.
- **Ransom:** per letter a face from the pairing's `cut` list (no two neighbours alike), a size, a case, and a scrap of paper, ink or spot whose letter colour meets the rule of 5; the scraps and letters all part of the title item; the overlap limit; no letter off the canvas.
- The pairing role `cut` (6): six families, all fetched before a ransom design is laid out, with the 4 s rule; the default cuts from the core set.
- Two graphics in the shared library, `scraps` and `spray`, each with three parameters or more; under More in the Elements families.
- At least 8 palettes in both forms, starting from `docs/design/punkzine.md` 5, as the style's own list and its Movement set; tags computed.
- At least 8 pairings from the 12 candidates of 8.17, measured from npm; the Apache-2.0 licence text in `public/LICENSES.txt` for the faces that carry it.
- The style id (3); the Style tile last; `type.lettering`, `type.flip`, `layout.transform`, `layout.size` (10.3).
- The photo as a taped scrap or full-bleed under `strips`, threshold the favourite; the logo; every mark; the heavy Japanese voice.
- Moods (10.4): Raw at 30 beside the photocopy dialect, the R39 lines scaled as the table says.
- `tools/tune.py` counts Punk. Sheets: 12 designs per mode, one sheet per lettering, palettes, pairings, text, variety, and Grunge on it.

**Files** (expected): `src/engine/styles/punk.ts` and `index.ts`; `src/engine/parts/{ground,layout,type,graphics,palette}/punk.ts`; `src/engine/graphics/scraps.ts`, `spray.ts`, `index.ts` (and `found.ts`, `copier.ts` read, not changed in what Postmodern draws); `src/engine/elements.ts`; `src/engine/finish.ts` (Grunge's second copy on this style); `src/engine/spec.ts`; `src/data/pairings.ts` and `src/fonts.ts` (the `cut` role); `src/data/palettes/punk.ts` and the Movement shelf; `src/data/pairings.json`; `docs/design/pairings.md`; `src/data/moods.ts`; `public/LICENSES.txt`; `tests/punk.test.ts`; the snapshot recorder and fixtures; `tools/smoke.py`, `tools/sheet.py`, `tools/tune.py`, `tools/fetch_fonts.py` if the `cut` role needs it; `README.md`.

**Tests** (`tests/punk.test.ts`, on the stub measure): the Done-when lines marked tested, each with a test that fails if the line is false; the palette data tests; the two graphics at the ends of every parameter.

**Smoke** (a part `punk`): 9.2 per format, mode and lettering; with the test photo in each treatment; each palette; each pairing with its real fonts, the six `cut` faces loaded; marks light and full; a test logo; each finish, with the guard's share printed; the streams of 9.3; variety over 300; the mood share; a ransom design with its `cut` faces blocked for 4 s draws the default pairing with the note of spec 6; in `app`, the Style tile and the controls.

**Done when:**
- Punk passes 9.2 over 200 seeds in every format and mode, in each lettering, with and without a photo, with 1, 3 and 8 title words, every slot on and each alone (tested).
- In a ransom title no two neighbouring letters share a face, every letter's size is 0.8 to 1.25 of its row's, and every letter meets the contrast rule of 5 on its own scrap (tested).
- No scrap covers any part of another letter's ink; two neighbouring scraps overlap by at most 15% of the narrower one's width (tested).
- No letter and no other text item leaves the canvas (tested); the style has no waiver of rule 1.
- With `type.flip` unset, between 10 and 40% of ransom letters over 300 designs are drawn in the other case; at 0 none is (tested).
- Every layout draws only the letterings 8.17 gives it; `page` and `blackmail` are never tilted; no design is quarter-turned (tested).
- No found graphic, crossing-out or redacted bar lies over a text item (tested, rule 3 of 9.2).
- The copier pass takes no text item under 3:1, and under each finish the guard puts back fewer than 5% of text items over 100 seeds (tested, as 7.1 and 9.4).
- Changing only the colour seed moves no box; changing only the type seed moves no graphic (tested, 9.3). The photo's and the logo's place may move with the type seed only within `PHOTO_TYPE_MOVES` and `LOGO_TYPE_MOVES`, which the row measures for this style, writes into the tests and records in the changelog (spec 9.3).
- The variety tests of 8.0 pass (tested).
- Each of `scraps` and `spray` draws inside its box at the ends of its parameters and holds no text item (tested).
- At least 8 palettes pass the rule of 5 in both forms, the two fluorescent sheets included; at least 8 pairings pass 9.2 with their real fonts; the default draws a ransom title offline from the core fonts (tested).
- A design with no ransom lettering requests none of its pairing's `cut` faces (tested).
- With mood Raw, Punk is drawn within 6 points of 30 in 100 over 600 shuffles (tested). No style or movement name is in Simple's DOM (tested).
- With no mood set, the styles built before this row, Postmodern's photocopy dialect among them, draw the Scenes they drew before it (snapshot hashes hold, tested).
- `type.lettering`, `type.flip`, `layout.transform` and `layout.size` are at least 48 px and write their keys (tested in smoke).
- `shots/sheet-punk-light.jpg`, `sheet-punk-dark.jpg`, `sheet-punk-ransom.jpg`, `sheet-punk-scrawl.jpg`, `palettes-punk.jpg`, `pairings-punk.jpg`, `text-punk.jpg`, `variety-punk.jpg` and `finish-punk.jpg` exist. Whether this is the cut-and-paste look he meant, and what becomes of the photocopy dialect, is Pedro's call (H11, H16).

**Prompt** (the bundle starter):

```
Clone apcanario/rstr (shallow, push access).
RSTR, next bundle. Thin main chat on Sonnet 5.5; every agent a fresh Opus 5.5 agent. Read docs/RUN.md and work the next open bundle of docs/BACKLOG.md in full, unattended.
Notes:
```

Section: Bundle 18: Punk / Zine. What to read first: `backlog/README.md`, the same heading.
