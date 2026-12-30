# RSTR spec

Settled on 23 Nov 2026, revised the same evening (plug and play, variety, photo, print, text layers, mix). Revised 27 Nov 2026 by a design chat: the finishes retouched (7.1), Swiss and Brutalist as the prime styles, each with dialects (8, 8.0, 8.1, 8.3), 80 pairings with roles (6), palettes that serve every dialect (5), the Elements filter (8.0), the cropped-title waiver (8.3). Revised 29 Nov 2026 by a design chat (phase 2): the full-size preview and icons (10.1), Simple rebuilt on moods and energy (10.2, 10.4), the palette library (5.1), a logo (8.10), Japanese text (8.11), five more styles in outline (11). Revised 7 Dec 2026 by a design chat: the Tiles style (8.12, rows R38 and R39), its module counts (3, `pick.modules`), palettes with `fields` (5), the `tile` treatment and up to four photos in Tiles only (2, 8.9). Revised 21 Dec 2026 by a design chat: the five phase 2 styles, Bauhaus / New Typography, De Stijl, Constructivist, Art Deco and Punk / Zine (8, 8.13 to 8.17, rows R33 to R37), with the centred layout family (8.16), eleven graphics for the shared library, their style and dialect ids (3), palette roles and Movement sets (5, 5.1), pairing roles (6), Grunge and marks on them (7.1, 7.2), Mix parents (8.8), their proof lines (9.4), their controls (10.3) and their moods (10.4); section 11 brought up to date. A builder follows this; a reviewer checks against it. Where it is silent, take the most reasonable reading and record the choice in the changelog.

## 1. What it is

A poster generator for a phone. Pick a style, tap Shuffle until something lands, type the words, export. The app composes type, colour and geometry inside a style's rules; a seed makes each result reproducible.

- **User:** Pedro only. Android phone, Chrome, portrait.
- **Who Simple is drawn for** (Pedro, 28 Nov 2026): someone who wants a caption on a photo of their cat on a good design instead of sending the plain picture, and a small business owner who knows no graphic design and shuffles until a poster fits. Simple and Advanced are two doors to the same designs, not a path from one to the other (10.2). The app is still installed for one person: no accounts, no sharing of anything but the exported file.
- **Form:** a web app on GitHub Pages, later the same code in a Capacitor APK.
- **This spec: stills**, including one uploaded photo, from R31 one uploaded logo (8.10), and print-size export. Motion comes after (section 11, outline only).
- **Plug and play.** Fonts, palettes, graphics and styles are fixed lists inside the app. Pedro never manages a library; he picks, shuffles, tweaks the design in front of him and exports.

## 2. What it is not

- **No AI image generation.** Nothing calls a model. No server, no key, no cost per image.
- **No figurative illustration.** Graphics are procedural: geometry, pattern, line, gradient, texture. The only picture is one photo Pedro uploads (8.9); in Tiles, from R39, up to four (8.12).
- **No free-form editor.** Nothing is dragged. Pedro chooses and tunes rules; the engine places things.
- **No licensed fonts.** Helvetica, Akzidenz and the like are never bundled.
- **No libraries to manage.** No font upload, no saved palettes, no brand kits, no import or export of designs as data. A logo (8.10) travels with one design as the photo does; it is not a kit and there is no list of logos.
- **No accounts, no sync.** Everything lives on the phone.

## 3. The design is data

A design is one JSON document, the **spec**. The image is never stored; it is drawn from the spec at any size.

```
{ "v": 1,
  "style": "swiss",              // swiss | pomo | brutal | vapor
  "mix": null,                   // null, or { "b": "vapor", "parts": { ... } } (8.8, experimental)
  "format": "3:4",               // 1:1 | 3:4 | 9:16 | A
  "mode": "light",               // light | dark
  "finish": "clean",             // clean | grain | grunge | vhs | glitch
  "marks": "off",                // off | light | full
  "seeds": { "layout": 1, "colour": 2, "graphic": 3, "type": 4 },
  "pick": { "palette": null, "colours": null, "pairing": null, "motif": null, "layout": null, "dialect": null },   // null = the seed decides; colours: { "light": { "ink": "#rrggbb", ... } } (5)
  "photo": null,                 // null, or { "id": "...", "treatment": null, "place": null } (8.9)
  "params": { },                 // Advanced values, per style; absent = the seed decides
  "text": { "title":    { "on": true, "v": "Signal and noise", "pos": null },
            "subtitle": { "on": true, "v": "...", "pos": null },
            "info":     { "on": true, "v": [ { "k": "Where", "v": "Lisboa" } ], "pos": null },
            "caption":  { "on": true, "v": "...", "pos": null } } }
```

- **Four seeds, four independent streams.** Layout, colour, graphic, type. Changing one never changes what the other three produce (tested, 9.3). This is what Lock and the per-facet rerolls rest on.
- **A pick overrides its seed.** `pick.palette` set means the colour seed is ignored for palette choice, and so on.
- **Format, mode, finish, marks, the dialect (`pick.dialect`: Postmodern, and from R24 and R26 Swiss and Brutalist), the Elements filter (`pick.elements`, 8.0) and the photo itself are not seeded choices of Shuffle.** Shuffle never changes them; the dialect and the filter are settings of the Look tab like Light/Dark (review R6 M1). A style change clears both. Where the photo sits and how it is cropped is seeded (layout stream); its treatment is seeded (graphic stream).
- **The same spec draws the same design** on the same device and build (tested).
- From row R17 the spec is `"v": 2` and `text` is the layer list of 8.6; the shape above is v1, which migrates on load.
- From row R24 the spec is `"v": 3`: `pick` gains `elements` (null, or a list of graphic ids), and `pick.dialect` takes a dialect of the design's own style (`icecream`, `photocopy`; `zurich`, `basel`, `programme`, `now`; `heavy`, `raw`, `neo`); an id of another style reads as null. A v2 design of Swiss or Brutalist migrates with `pick.dialect` set to `zurich` or `heavy`, the only manner those styles had, so a Kept design stays in its family. It is not promised the same pixels: new layouts, graphics, palettes and pairings join the rolls, as they did in every earlier row that re-recorded a style's snapshot. The row that lands v3 counts how many of the kept fixtures still draw the same Scene and records the number (settled 27 Nov 2026; Pedro may veto and ask for old designs to be frozen).
- From row R30 the spec is `"v": 4` (built 12 Dec 2026): `pick` gains `mood` (null, or `clean`, `geometric`, `textonly`, `quirky`, `raw`, `dreamy`) and `energy` (null, or `soft`, `bold`, `wild`), both settings like the dialect: Shuffle keeps them. With a mood set, Shuffle's new layout seed also draws `style`, `pick.dialect` and `pick.elements` from the mood's recipe (10.4) and writes them into the spec, so the document always names a real style and draws the same in Advanced. Locking Layout holds all three. `pick.elements` may be an empty list: no graphic is drawn. A v3 design migrates with both null and draws the same pixels, with one exception (review R30 E1): a v3 design with a library palette (Advanced's Any style switch, R29) and a photo, where R29 fell back. R30 picks the photo's place over the style's own forms only (5.1), so those designs draw a layout of their own: 13 of 60 such designs on the stub measure, every one of them a fallback at R29; the other 47 with a photo and all 60 without one draw R29's Scene (tested against Scenes recorded at R29's build).
- **A design from before keeps its look** (RSTR-9, 25 Dec 2026). A rule that changes what a style draws is read only where the design's `params` have its key (`src/engine/draws.ts`): `draw.layout`, written with a new layout seed, for the rules of the layout and the setting of the text; `draw.paper`, written with a new colour seed or when Grunge is chosen, for Grunge's paper. A new design has both. A new style alone brings neither, so a kept design that tries a style and comes back is as it was. The rules marked "new designs" below are these. De Stijl has five keys of its own (8.14), Vaporwave three (8.4).
- From row R31 the spec may carry `"logo": null | { "id": "...", "colour": null, "place": null, "size": "m" }` (8.10). It needs no version step: an older build ignores the field.
- From row R38 `style` may be `tiles` and `pick` may carry `modules` (null, or `{ "graphic": n, "photo": n, "colour": n }`, 8.12), a setting like the dialect: Shuffle keeps it, a style change clears it. From row R39 `photo` may carry `"more": [ { "id": "...", "treatment": null, "focus": null }, ... ]`, up to three further photos, read by Tiles only, and `"focus": { "x": 0.5, "y": 0.5 }`. Neither needs a version step: an older build ignores the fields, and reads a style it does not know as its default.
- From rows R33 to R37 `style` may be `bauhaus`, `destijl`, `constructivist`, `artdeco` or `punk` (8.13 to 8.17), each from the row that builds it, and `pick.dialect` may be `dessau` or `neue` (Bauhaus). New `params` keys are listed in 10.3. None needs a version step: an older build reads a style it does not know as its default and an unknown dialect as null.
- A spec with an unknown field or an older `v` is migrated or the unknown part ignored; it never crashes the app.

### Formats

| Format | Pixels | Notes |
|---|---|---|
| 1:1 | 1080 x 1080 | |
| 3:4 | 1080 x 1440 | Default |
| 9:16 | 1080 x 1920 | Text stays between y 260 and y 1600: the top 250 px and bottom 320 px belong to the story interface. Ground, graphics and marks may fill them. Same zones Pedro has used on his story posts. |
| A | 1080 x 1527 on screen | The paper ratio, 1 to root 2. Prints as A5, A4 or A3. Print export is section 10.1 |

One spec, every format: the same palette, pairing, motif and words, laid out again for the ratio. It should read as one design in four sizes, not four designs.

## 4. The engine

Three stages, each a pure function, all in `src/engine/`:

1. **layout(spec, measure) -> Scene.** Decides everything: boxes, font sizes, line breaks, colours, which graphics go where. A Scene is plain data: a list of items (`text`, `graphic`, `rect`, `ground`), each with its box, plus the safe area.
2. **paint(ctx, scene, t).** Draws a Scene. No decisions, no randomness beyond what the Scene carries.
3. **finish(ctx, spec).** The texture pass of section 7.

- `t` is time for motion. Phase 1 always passes `null` (still). Every graphic's draw function takes `t` from the first row on, so phase 2 adds motion without rewriting them.
- **Layout is a solver, not a single shot.** It draws candidates from the layout stream and returns the first that passes the invariants of 9.2. A candidate that would overflow, overlap or fail contrast is discarded, not painted. If none of 20 passes, it returns the style's fallback layout, which must always pass.
- **Text fits.** A text item gets the largest size at which it fits its box within the style's limits; it never overflows, clips or shrinks below the style's minimum (then the candidate fails).
- **Spacing by ink, not by font box.** Vertical gaps are measured from real glyph bounds, so a big title has no dead air above it.
- **Export draws at full size** on an offscreen canvas after fonts are loaded. It is never a scaled copy of the preview.
- The app exposes `window.__rstr = { scene(spec), render(canvas, spec), spec() }` for the tools.

## 5. Colour

A **palette** is roles, not colours in fixed places:

| Role | Use |
|---|---|
| `ground` | Background |
| `ink` | Text and line |
| `accent` | The loud colour |
| `accent2`, `accent3` | Optional; styles that use many colours need them |
| `gradient` | Optional list of stops; Vaporwave grounds |

- **Every palette has a light and a dark form**, both written by hand in the data file. Dark is not an automatic inversion. Mode picks the form. From R29 this binds the palettes a style lists itself (the House and Movement shelves, 5.1); an imported palette's two forms are two role assignments made by a tool (5.1).
- **Contrast:** any text against what is directly behind it reaches 4.5:1, or 3:1 for text of 60 px and up at 1080 wide (tested, 9.2). A style may put a plate behind text to get there.
- Each style lists its palettes in `src/data/palettes/<style>.ts`, at least 8 each by the end of phase 1. The spike's palettes are the starting set.
- The prime styles list at least 14 each (Swiss at R24, Brutalist at R26). Swiss gains among others a black and white with the accent equal to ink, a red ground, a black ground with one colour, and two ink pairs chosen to overprint well; Brutalist a plain black on white, a newsprint, a link blue on white, a terminal green on black, and three clashing sets for Neo.
- **A palette serves every dialect of its style**, so the colour seed never depends on the dialect (9.3). Every Swiss palette carries `accent2` and a `gradient` of two or three stops (used by the Now dialect only, 8.1); every Brutalist palette carries `accent2` and `accent3` (used by Neo only, 8.3). A dialect ignores the roles it does not use.
- **Fields (Tiles, R38).** A Tiles palette also carries `fields`, a list of five to eight flat colours in each form, as a Vaporwave palette carries `gradient`. `ground` is the paper and counts as one more field; `accent`, `accent2` and `accent3` are the first three of the list, so the per-design edit below and every other reader of roles work unchanged. Each field takes one text colour, `ink` where ink reaches 4.5:1 on it and `ground` where only that does; a colour on which neither passes is not listed (tested on the data). At most two fields of a form take `ground`. What the style does with them is 8.12.
- **The phase 2 styles (R33 to R37)** list at least 8 palettes each, their Movement sets (5.1). Roles they read: Bauhaus `accent`, `accent2`, `accent3` (Dessau: the square, the triangle and the circle; Neue uses `accent` alone, 8.13); De Stijl `accent`, `accent2`, `accent3` as its three primaries, and a grey mixed from ground and ink (8.14); Constructivist `accent` and, on one shape at most, `accent2` (8.15); Art Deco `accent` and `accent2` (8.16); Punk / Zine `accent` as the spot colour and `accent2` (8.17). A role a palette lacks is filled by the completion rule of 5.1.
- **Mixed and blended colour.** Where the `overprint` graphic overlaps two flat shapes, the overlap is the two roles multiplied, as two inks would print; a `shade` runs between two roles. Both are mixed again from edited roles, like every mixed colour (below). Text over a blend, an overprint or a graded grid is read on pixels as text over a photo is (8.9), or set on a plate.
- **Palettes are a fixed list.** Nothing is added, saved or deleted by the user. From R29 the list is the library of 5.1; what a style lists itself is its default.
- **Edit for this design (Advanced):** the three to five colours of the design on screen can be changed one by one. The edit is stored in that design's spec as `pick.colours` and nowhere else. Shuffle clears it unless Colour is locked. Kept designs keep theirs.
- An edited colour set must still pass contrast: the engine may swap a text item between ink and ground, or put a plate under it, to get there. If nothing passes, the text keeps its plate and the control shows a small warning; the edit is not refused.
- Built at R10: `pick.colours` holds the edits per mode (`{ "light": { "<role>": "#rrggbb" } }`), because each palette's light and dark forms are written by hand; Light/Dark shows the other form's own edits or none. The design's colours are the palette roles its Scene paints with before any edit (roles of one colour together), the five most used. The layout is solved with the palette's own colours, so an edit never moves a box; then every role colour is swapped for its edit. A repair uses only the design's own colours. Colours a style mixes from two roles (a faint pattern, photocopy contours and tape, the photocopy info label's plate and the caption's two faded copies) are mixed again from the edited roles (R12).

### 5.1 The palette library (row R29)

Pedro, 28 Nov 2026: "instead of having them choose colors, we propose color palettes", from reputable sources, "from pastels to vibrant". The library is every palette the app holds, in shelves. It is data, built by a tool; the user never manages it.

| Shelf | Source | In the source | Licence | Forms |
|---|---|---|---|---|
| House | The palettes each style lists (5) | 32 at R10; 14 each for Swiss and Brutalist after R24 and R26 | Own | By hand |
| Movement | Written by hand from a movement's posters, one set per style, plus a Flat set (flat design of 2010 to 2014: bright, fully saturated, no shading) | Grows with each style row: 8 Flat at R29; at least 8 more from each of R33 to R37 (Bauhaus, De Stijl, Constructivist, Art Deco, Punk / Zine) | Own | By hand |
| Wada | Sanzo Wada, *A Dictionary of Colour Combinations*, as the npm package `dictionary-of-colour-combinations` 1.0.2 | 348 combinations of 159 colours: 120 pairs, 120 threes, 108 fours (counted 28 Nov 2026) | Dataset MIT | By tool |
| Riso | Risograph inks, as the npm package `riso-colors` 1.0.1 (from stencil.wiki) | 78 inks with hex and Pantone match (counted 28 Nov 2026) | List MIT | By tool |
| Chromotome | Kjetil Golid's `chromotome` 1.21.4 on npm | About 170 palettes, most with a background and a stroke colour (172 names counted in one build file; R29 prints the exact count) | MIT | By tool |

- **Not shipped: Le Corbusier's Polychromie architecturale** (63 colours: 43 of 1931, 20 of 1959). Pedro approved it as a source on 28 Nov 2026. Les Couleurs Suisse AG holds the worldwide licensing rights to the colours under that name, so no palette, name or value is taken from it; it may be looked at when the Movement shelf is tuned by eye. Pedro may overrule this while the app has one user.
- **The tool.** `tools/palettes.py` takes the three packages from the npm registry (reachable from the build workspace, as for fonts, 6) and writes `src/data/palettes/library/<shelf>.ts`. Nothing from npm ships but the colour values and names; licence texts go to `public/LICENSES.txt`. The generated files are committed, so the app never depends on the tool having run.
- **Riso sets.** A riso palette is paper and one to three inks. The row writes 24 sets by hand from the 78 inks, at least 8 holding a fluorescent ink; paper is the Swiss House paper `#F2EFE8`. Overlaps of two inks are the two multiplied, as `overprint` already mixes (5).
- **Roles by tool.** For every imported palette the tool tries each colour as `ground`, then picks `ink` as the colour with the highest contrast against it and `accent` as the most chromatic colour left (the ink again where the palette has two colours). The light form takes the lightest ground that gives ink 4.5:1; the dark form the darkest. A palette with no passing assignment in either form is dropped, and the tool prints the count kept per shelf. No number of survivors is promised here.
- **Completing a palette for a style.** A style needs roles an imported palette may lack (5: Swiss `accent2` and a `gradient`, Brutalist `accent2` and `accent3`, Vaporwave a `gradient`). They are filled by one fixed rule, the same for every style: `accent2` is the next most chromatic colour, or the accent; `accent3` the next, or `accent2`; `gradient` runs from accent to `accent2`, or from accent to accent mixed half with ground where they are equal. So a palette is the same palette under every style and the colour seed never depends on the style (9.3).
- **Tags.** Every palette of every shelf carries tags computed from its light form in OKLCH, never written by hand. *pastel*: every colour but ink has L of 0.80 or more and C of 0.10 or less, and one of them has C of 0.03 or more (R30: a tint; a dark ink on white or grey paper alone is not pastel). *muted*: no colour has C of 0.15 or more, and not pastel (R30: was "no colour above 0.10", which left 43 palettes whose loudest colour lies between C 0.10 and 0.15 with no tag a mood could draw). *vibrant*: some colour has C of 0.15 or more, and not pastel (R30: a vivid ink on pastel paper, as `chromotome-dt01`, reads pastel). So every palette is exactly one of pastel, muted and vibrant, and every palette is in Soft's or Bold's pool (10.4); Wild's is the fluoro and clash ones (review R30 M3). *fluoro*: some colour has C of 0.22 or more with L of 0.65 or more, or is a riso ink named Fluorescent. *mono*: at most one colour besides ground and ink has C above 0.04. *clash*: two colours with C of 0.15 or more whose hues are 120 to 240 degrees apart. A palette may carry several. These figures come from no measurement: R29 prints the count per tag, and may move a threshold, with a changelog line, where a tag holds fewer than 12 palettes.
- **Text on a library palette** (R29, review R29 M6; written into the spec at R30). A style sets its text where its own palettes read; on a palette the style does not list, a text item under the contrast of 5 is repaired as an edited colour is (5, Advanced): another of the palette's own colours as its ink, ink and ground first, else a plate of one of them under it (`src/engine/recolour.ts`, `repairForm`), on every candidate and on the fallback. A repair plate is not a box of the layout: 9.3 compares boxes without it.
- **Both modes of a library palette** (R30, Carried R29 from review R29 M3). A candidate passes only if it passes for the drawn form, the same palette's other mode (both repaired as above) and every form of the style's own palettes, so Light/Dark on a library palette moves no box, as on a palette of the style's own.
- **Who draws from what.** In Advanced the colour seed draws from the style's own list (House and its Movement set) as before, and the palette picker can show every shelf (10.3). With a mood set (10.4) the colour seed draws from the whole library by the energy's tags. (De Stijl keeps to its own eight: 8.14, the second draw.) **Anachronism is allowed** (Pedro, 28 Nov 2026: "that's the whole beauty of this, is to mix and match"): any palette may sit on any style.
- **A set that joins the library later moves no kept design** (R34). Under a mood a design that names no palette draws it by its colour seed, so eight palettes more would give every kept design another one. The order of the draw stays as it was, and a palette of a later edition takes a place in it by a stream of its own, with its fair chance. Where that changes an offer, the new colour seed writes a mark (`library` in the params); a design with no mark draws from the library as it stood before R34. R35 to R37 give their sets the next edition (`EDITION_OF`, `src/data/palettes/library/index.ts`).
- **The Movement sets of the phase 2 styles** (21 Dec 2026). Each of the five lists its palettes in `src/data/palettes/<style>.ts`; that list is the style's own (what the colour seed draws from in Advanced) and is its set on the Movement shelf, so with a mood set every style may draw it by its tags. The starting values are in the five design files and are the design chat's own: the sources name colours and give no values. A fluorescent sheet of Punk / Zine is a palette whose ground is the loud colour; its tags are computed like any other's.
- **Pedro's eyes are the last filter.** R29 writes a contact sheet per shelf. Pedro strikes palettes out (H9); a struck palette is switched off in the data with a changelog line, as a dropped dialect is.
- **What the movements used, as sourced on 28 Nov 2026.** Swiss: black and white, or one or two colours added, red recurring, photographs mostly in black and white (Swiss National Library, "The International style 1950-1970"; International Poster Gallery). The 1950s brutalism carried no colour; neo-brutalism is bright flat colour, thick black outlines, hard offset shadows, no gradients (Envato Tuts+ and two other trade blogs: weaker sources than the first two). Flat design: Microsoft's Metro in 2010, iOS 7 in 2013 (Wikipedia, The Next Web). Vaporwave: pink and cyan pastels, pink-to-teal gradients (AIGA Eye on Design); it and flat design appeared in the same years and it takes its colour from 1980s interiors, Memphis and 1990s web pages, not from flat design, so the Flat set and Vaporwave's palettes are written separately. Exact values for Flat UI Colors and the 2014 Material palette were not read in a source; R29 reads them before using any.

## 6. Type

A **pairing** is `{ id, name, display, text, mono, notes }` naming font families and the weights used, plus the roles a style's dialects need (below). The list is `docs/design/pairings.md`: 42 pairings across the four styles at R3, with Swiss leaning on single grotesque families; 75 from row R21 (Swiss 32, Brutalist 27, Postmodern 8, Vaporwave 8): R21 planned 80 and dropped five Brutalist faces (br-six, br-league, br-antonio, br-lexend, br-martian) because, measured with their real files, they cannot hold every Heavy title line at full width in every format (`pairings.md`).

- **Free fonts only, a fixed list.** Families on Google Fonts, chosen in `pairings.md`. Nothing licensed is ever shipped or fetched. A person can bring fonts of their own (6.1); those stay on the device.
- **Web app: fonts are fetched online, on demand.** Picking or shuffling to a pairing loads its families and weights from Google Fonts, and only those. A service worker caches every font file fetched, so a pairing used once works offline afterwards.
- **A core set is bundled** with the web app so it always draws, online or not: the eight families of the spike (Inter Tight, Bricolage Grotesque, Instrument Serif, DM Mono, Anton, Archivo Black, Unbounded, Silkscreen). Each style's default pairing uses only core fonts.
- **APK: every font of every pairing is bundled.** `tools/fetch_fonts.py` downloads them at build time; licence texts go to `public/LICENSES.txt`.
- **Never lay out with the wrong font.** Layout waits for the pairing's fonts. If they have not arrived in 4 s (offline, never cached), the design is drawn with the style's default pairing, a small note says so, and the spec keeps the pairing that was asked for. Shuffle prefers pairings whose fonts are already available when offline.
- Export waits for fonts the same way.
- Each style lists the pairings it allows. Swiss: grotesques, alone or with a serif for the subtitle. Brutalist: heavy display faces with a mono.
- **A pairing serves every dialect of its style** (27 Nov 2026), so the type seed never depends on the dialect (9.3). A Swiss pairing may add `labels` (a mono, or the grotesque itself), `narrow` and `wide` (a second width of the same design, a companion family or a point on a width axis) and `serif`. A Brutalist pairing adds `plain`, the Raw dialect's face: Tinos, Arimo or Cousine (the free metric stand-ins for Times New Roman, Arial and Courier New), or a core face. A dialect uses the roles it needs; where a pairing lacks an optional role the dialect's rule says what stands in (8.1, 8.3). Only the faces the drawn dialect uses are fetched.
- **Weights on offer (R21).** `pairings.json` lists, per display family, every weight the family has. The title weight control (10.3, `type.weight`) offers them where the type part reads a weight (Swiss); a weight is fetched when picked, with the 4 s wait above.
- **Font files for the tools.** Google Fonts is not reachable from the build workspace; the npm registry is. From R21, `tools/fetch_fonts.py --from npm` takes the same faces from the `@fontsource/<family>` packages (the Google Fonts files, republished), accepting only packages whose metadata says `type: google`, and writes them where the app already looks (`public/fonts/gf/`, not committed). Check, smoke and sheet then run with every pairing's real fonts. The app itself still fetches from Google at run time, and the offline check against Google itself stays a by-hand item (H3). Nothing from npm ships in the web app; this is a tool, not a runtime dependency.
- **Roles for the phase 2 styles** (21 Dec 2026). A Bauhaus, De Stijl, Constructivist or Art Deco pairing is `display` and `text`, with `labels` where it has one. A Punk / Zine pairing adds `cut`, a list of six families the ransom lettering cuts its letters from (8.17); only a design drawn in that lettering fetches them, all six before it is laid out. The candidates are named in 8.13 to 8.17; each row writes the ones it keeps into `docs/design/pairings.md` and `src/data/pairings.json`.
- The type seed picks the pairing; `pick.pairing` overrides it.
- Pairing lists found on the web (Typewolf and the like) are reading for whoever curates the file. The app fetches font files, never pairing data.

### 6.1 A person's own fonts (row RSTR-FONTS, 24 Dec 2026)

Pedro, about the typeface app that he is making: "ideally we should be able to upload them to, and use them in, rstr". This changes "no font upload" of the first plan, and no more than that: there is no screen for managing fonts.

- **One place:** the end of Advanced's Type tab. A row adds one or more files; each family has one row: its name over its weights, and a bin. A tap on the name sets the design in the family, a second tap gives the choice back to the type seed. The bin asks one time. The Pairing stepper offers the families after the built-in pairings. Simple has no control for them, as for the logo; a design that has one draws it there too.
- **Files:** OTF, TTF, WOFF, WOFF2, at most 25 MB each. The app reads the family (name 16, then 1), the style (17, then 2), the weight and the italic mark (`OS/2`), and the characters (`cmap`). A weight of 400 with a style name that says another weight takes the word: drafts often leave 400 in every file. The widths of one family are families of their own ("Foo Condensed"). The same family, weight and slope again takes the place of the file before it, and the row says so; so two designs of one weight that share a family name (an outline beside a plain one) cannot both be kept.
- **Variable** (item 138, 25 Dec 2026): it has the weights of its axis: each hundred from the lowest to the highest, the two ends and the default. The row says "200 to 800 of a variable font". A weight that is a file of its own stays that file's; the axis has the others, so the file of its default weight does not take its place either. An axis other than the weight stays at its default, but an optical size follows the size of the text, as the browser does it. A variable font that was added before this is read again, once.
- **Title weight:** the control Weight (10.3, `type.weight`) is there in each style for a person's family with two weights or more, where the title draws with it, or would if the font fitted. All the title words in the family take the weight, also the second face of Photocopy and the bold of Raw. For the built-in pairings it stays with Swiss.
- **Refused, in words:** what is not one of the four kinds (a collection too), a damaged file (the browser has the last word: it must load it), a file over 25 MB, and a WOFF2 when the list of words that Brotli needs was never fetched and there is no network. A refused file stops none of the others.
- **As a pairing:** the style's default pairing with the family in the title (the weight nearest 800), and in the text and the labels where it has a weight for them (300 to 600; 400 to 800). A true mono, a pixel face and a serif beside the title stay the default's. No weight is ever faked: a face is asked for at the weight that its file has.
- **In the design:** `pick.pairing: "own:<family>"`, the name and nothing else. The type seed never draws from the list, so no design made before changes, on any phone. Shuffle and New type write one in, by the new type seed, in one design of three; a mood or a style change keeps it.
- **Not on this phone** (taken away, a link, another phone): the design keeps the name, the pairing of its type seed draws, and the note says "<family> is not on this phone: <pairing> in its place".
- **Letters that the font does not have** are drawn in Inter Tight, which is bundled, and the note names them.
- **A font too wide** for the words gives way to the style's default for that design, where it breaks a rule or loses words that the default holds, and the note says so.
- **Kept on the device alone:** IndexedDB, a database of its own (`rstr-fonts`). It works with no network and after a new start. A phone that refuses the storage, or does not answer, keeps the font until the app closes, and the row says so. Two tabs share the store: a tab reads the list again when it comes to the front, and before it adds. No file, name or letter leaves the device. A family with the name of a built-in one never changes a built-in design: the browser knows it by a name of its own.
- **A design from before keeps its look.** A design set in a person's font from 25 Dec 2026 on, or whose title weight is set, carries a mark (`own.axes` in its params). A design with no mark, in Kept, in a link or on the page, draws a variable font at its default alone and leaves its small text as it was. The mark comes with a tap on the font or on Weight, with Shuffle and with New type; a new style, a new layout and Shuffle with Type locked do not write it.
- **Not there:** the axes other than the weight. They need a control each, and the design must hold their values: a row of its own.

## 7. Finish and marks

### 7.1 Finish

A pass over the composed image. A finish is not a style: any style takes any finish.

| Finish | What it does |
|---|---|
| Clean | Nothing |
| Grain | Film grain that shows on the phone: a fine layer and a coarser clumped layer, strongest in the mid-tones, and a clear vignette |
| Grunge | A photocopy of the whole page: crushed tone, uneven toner, streaks and bands along the copier's feed, speckle and dropout, dust and hair, a dark shadow at the edges, ink spread on type. The nibbled edge is one small part of it |
| VHS | A worn tape: colour smeared and shifted sideways, heavy scanlines, streak grain, two or three tracking bands, a ghost, dropouts, lifted blacks, a tall head-switching band at the bottom |
| Glitch | Slice displacement with RGB split, scanlines, corruption bars, one pixel-sort smear |

- **Pedro's verdict on the finishes as R7 built them, 24 Nov 2026:** "The grunge only puts a black ragged border on the page, it's nothing like a photocopy. The grain could be stronger, the glitch is good, the vhs also could use more oomph." Grain, Grunge and VHS are specified again below (row R19). Glitch stays as R7 built it.
- The recipes are at strength 1 and 1080 px wide. Every length scales with the canvas width, so a 3x or A3 export looks like the stage; a finish is generated at the export size, never scaled up (10.1). Deterministic from the graphic seed. One exception, kept on purpose: noise of one value per pixel (Grain's fine noise, Grunge's grain in step 4, the raw noise of VHS's streak grain) stays one value per export pixel, so at 3x it is a third the size; the counts and every other length scale (review R19 M4). Drawing it on cells of the scale instead would make a 3x finish a 1x one scaled up, which the export-size check of Carried R16 fails. `docs/design/elements.md` keeps the older VHS and Glitch recipes; where they differ, this section wins.

**Grain.** R7 drew one layer of noise of up to 16 levels either way and a 16% vignette.
1. Fine noise: one value per pixel, up to 26 levels (of 255) either way, the same on the three channels.
2. Clumps: value noise on cells of 2.5 px, up to 14 levels either way.
3. Both are weighted by tone: full at mid-grey, falling to 0.6 at black and at white.
4. Vignette: the corners 24% darker, falling off with the fourth power of the distance from the centre.

**Grunge.** A copy, not a frame. In this order:
1. Tone: a contrast curve sends the lightest 12% of the range to paper and the darkest 14% to toner. Toner is not pure black (about 22 of 255) and paper is not pure white (about 240, leaning to the ground's hue; in new designs warm beige, 246 237 216, on a ground that is white, nearly so, or cream: Pedro, 25 Dec 2026, "Yes, but warmer paper"). Colour keeps its hue and loses about a fifth of its saturation.
2. Uneven toner: low-frequency value noise (cells of about 180 px) lightens dark areas by up to 14% and darkens light ones by up to 5%, so solids are mottled.
3. Feed marks: the seed picks the feed direction, down or across the page. Along it, 5 to 9 streaks the full length of the page, 1 to 6 px wide, 6 to 14% darker or lighter. Across it, 2 to 4 bands 30 to 120 px deep, 4 to 7% darker or lighter.
4. Speckle and dropout: dark specks on light areas (about 0.6% of pixels, in clumps of 1 to 3 px) and pinholes of paper in dark areas (about 1.2%, 1 to 4 px), both denser inside the bands; and grain of up to 18 levels either way.
5. Dust and hair: 20 to 40 specks of 2 to 6 px; 1 to 3 hairs, curved strokes 80 to 300 px long and 1 to 1.5 px thick.
6. The edge: a dark shadow along one to three sides, 24 to 60 px deep and uneven, as if the lid stood open; and R7's nibbles at half their depth, never past the free distance to the nearest text.
7. Type: R7's ink spread, then the title stamped again at a lower part strength than Grain uses, so speckle and pinholes show inside the letters and their edges still hold.

- **Where Grunge holds back on type (R19):** on and round every text item (its ink and the guard's ring, grown by 2 px) there is no uneven toner (step 2), and on and round text under the large-text size there is no speck, pinhole, dust or hair either (steps 4 and 5); everything else, and every step on large type, lands on the letters. Measured reason: without it the guard put back 8% of Swiss text items and 6.8% of Brutalist's, over the 5% of 9.4 (uneven toner lifted black type on a mid-dark plate under 3:1; blemishes broke small type). So step 7's speckle and pinholes inside the letters are on large type only.

- Grunge marks the inside of the page, not only its edge (tested, 9.4).
- **On the photocopy dialect**, which has its own copier pass (8.2), Grunge is the second generation of the copy: steps 1, 3 and 6 as written, steps 2, 4 and 5 at half. (R19 as first written said Grunge must not double the dialect's pass; settled 27 Nov 2026 as a second, lighter copy, since copying a copy is what the dialect is.) The same holds on Punk / Zine (8.17), whose ground carries the same copier pass.

**VHS.** R7's figures in brackets.
1. Colour: the colour of the picture, not its brightness, blurred 8 px sideways and shifted 4 px (red and blue moved 2 px apart, no blur).
2. Scanlines: every other row at 0.80 (0.90).
3. Streak grain: noise blurred 11 x 1 sideways, up to 45 levels either way (30).
4. Tracking: two or three bands 46 to 90 px deep, their rows jittered by up to 30 px, with 12% white noise (one band of 46 px, up to 14 px, 10%).
5. Ghost: a copy of the picture 10 to 14 px to the right at 12%.
6. Dropouts: 6 to 14 white dashes, 20 to 120 px long and 1 to 2 px tall; a dash that would touch a text item's box, or the held ring round it, is not drawn, so none reads as a dash in the text (review bundle 7 M2).
7. Tone: blacks lifted to about 18 of 255; saturation up by a tenth.
8. Head switching: the bottom 56 px skewed by up to 90 px, with noise (36 px, up to 60 px).

- **Two passes for VHS and Glitch:** ground and graphics, then the effect, then every text item on top. These effects never touch text.
- **Grain and Grunge cover everything**, then the title is stamped again at part strength so its edges hold. No colour ghost on type.
- The contrast rule of section 5 is checked before the finish, and a finish never takes a text item under 3:1 (tested). A finish is built to hold that by itself: at strength 1 the guard puts back fewer than 5% of text items (tested, 9.4), so a design is never clean type on a dirty page.
- When a finish other than Clean is on, text set in a light weight steps up one weight.
- Advanced has a strength dial per finish, 0 to 1.5; unset is 1, the recipes above.

### 7.2 Marks

A layer of small technical graphics over any style: brackets, tick rulers, a crosshair, slashes, a barcode strip, status cells, micro labels, and containers for text (chamfered card, highlight bar, underline bar). The library is `docs/design/elements.md`.

- `marks`: off, light (three or four marks in free corners and edges), full (also the containers: info goes in a chamfered card, the title gets an underline bar and a micro label). A title set on its own plate (a Vaporwave window or band) takes no bar: the plate is its container (review R9 M7).
- Placed by the layout stream after text and graphics, in free space only. A mark never sits on a text item.
- Built at R20: where the bare spots and then the least inked ones leave a design with fewer than three free marks, a third round also tries the spots flush beside every text item, plate, rule and mark, the barcode at its shortest strip (Brutalist Heavy's full-bleed accent bar had taken the edge strip of about one design in 600). Every Brutalist design gets three, at light and at full (tested on the stub and with the real fonts). The third round runs in every style, not only Brutalist, wherever the first two leave fewer than three; in it a mark may sit 19 px beside a text item in mid-page rather than in a free corner or edge, the one exception to the first bullet (review R20 M4).
- Micro labels carry only what the spec knows (seed, format, style, palette, date, counter). Nothing invented that reads as a fact.
- Colours come from the palette roles. Each style may restrict which marks suit it; Swiss takes rulers, crosshair, grid and brackets, Brutalist takes barcode, status cells and slashes, Vaporwave and Postmodern take all. The phase 2 styles: Bauhaus as Swiss; De Stijl status cells, micro labels and the underline bar; Constructivist slashes, brackets, rulers and micro labels; Art Deco brackets and a micro label, placed in mirrored pairs or on the axis (8.16), the one style where a mark's place is not free; Punk / Zine all.

## 8. Styles

A style is a rule set: its layouts, the graphics it allows, how it sets type, its grounds, its palettes and pairings. `docs/design/refs/` shows each.

**Swiss and Brutalist are the prime styles** (Pedro, 27 Nov 2026: "those should be the prime styles on the app. More fonts, more visual styles, more graphics, more emphasis on topographical element variety and styles, geometric compositions, geometric shaped gradients like the circle gradient grid"). They carry the most dialects, layouts, graphics, palettes and pairings, and come first on the Style tab: Swiss, Brutalist, Postmodern, Vaporwave; from R38 Tiles is the fifth tile (8.12). What each movement is, what was missing and where each rule below comes from: `docs/design/swiss-brutalist.md`. The five new dialects (Basel, Programme, Now at R25; Raw, Neo at R27) have no reference image: the first sheets of rows R25 and R27 are the first look, and Pedro judges them.

Approved by Pedro on 23 Nov 2026: Swiss and ice-cream Postmodern as first shown, then the variety pass on Swiss and the photocopy dialect of Postmodern (`refs/v2-*.jpg`, "this is it"). Those files are the target. Brutalist and Vaporwave refs are a first pass he has seen but not judged.

**The phase 2 styles** (rows R33 to R37, specified 21 Dec 2026 by a design chat): Bauhaus / New Typography (8.13), De Stijl (8.14), Constructivist (8.15), Art Deco (8.16), Punk / Zine (8.17). What each movement is and where each rule comes from: `docs/design/bauhaus.md`, `destijl.md`, `constructivist.md`, `artdeco.md`, `punkzine.md`. None has a reference image: the first sheets of each row are the first look, and Pedro judges them (H16). These rules bind all five; a section says where its style differs.

- **Ids and order.** `style` is `bauhaus`, `destijl`, `constructivist`, `artdeco` or `punk`. On the Style tab they follow Tiles in that order, each added by its row. None is a prime style.
- **Five parts** (8.7), every text level of 8.6, 9.2 in every format and mode with and without a photo, and Advanced controls through the parts' parameter lists (10.3).
- **8.0 binds them:** at least 8 layouts and at least 12 graphics from the shared library, every graphic with three parameters or more, the progression rule, the Elements filter, and the proof of variety. (The backlog outline of 29 Nov 2026 asked for 6 layouts and 8 graphics; every section here meets 8.0's higher figures.) Where a style has no transform, or no second graphic cut into the first, its section says what its variety test compares instead.
- **Palettes.** At least 8, each with a light and a dark form written by hand (5), in `src/data/palettes/<style>.ts`. That list is the style's own and is its set on the Movement shelf (5.1): these styles list no House palette. The light forms start from the values in the style's design file; a value may be moved, with a changelog line.
- **Text on a colour.** A text item on a field, bar or shape of an accent takes the first of ink and ground that meets the contrast rule of 5 at its size. Where neither does, the item gets a plate of ground or ink, or the layout does not set that text there. This is tested by rule 4 of 9.2 like every other text.
- **Pairings.** At least 8 (6). The default pairing uses only core fonts. Every other family is taken from npm and measured as R21 did; a face that does not fit is swapped or dropped with a changelog line. The candidates in each section were checked on npm on 21 Dec 2026 (`type: google`); none was rendered.
- **Minimum text size:** 22 px at 1080 (9.2, rule 5).
- **Photo, logo, Japanese, finish, marks.** Each section lists its photo treatments and its favourite (8.9). The logo (8.10), Japanese text (8.11: across only, since vertical setting is Swiss's and Brutalist's), finishes (7.1) and marks (7.2) apply as to every style.
- **9.3.** The colour seed moves no box and the type seed moves no graphic, as for every style. The two known exceptions of 9.3, the photo's "It shows" placement and the logo's spot, are bounded per style: each row measures its style's `PHOTO_TYPE_MOVES` and `LOGO_TYPE_MOVES`, writes them into the tests and records them in the changelog.
- **Mix.** None is a parent in Mix until pairs are chosen for it in phase 3 (8.8, 11).
- **Simple.** A style joins the moods its section names (10.4) in the row that builds it. Simple shows no name of a style, dialect or movement (10.2), these included (tested, 9.4).

### 8.0 Variety, every style, every level

The first spike drew one kind of composition per style. That is not enough. These rules bind the four first styles, and the phase 2 styles as the paragraph above says; Tiles as 8.12 says.

**Layout**
- At least 8 named layouts per style. A prime style has at least 18 across its dialects and at least 3 in each dialect (R24 to R27: Swiss 21, Brutalist 18 with `cropped`).
- **Transforms** on top of a layout: a tilt of the whole composition (9 to 14 degrees either way) and a quarter turn (the layout drawn sideways, read from the edge), each on roughly one roll in six where the style allows it. Brutalist and Postmodern also turn single text items.
- **Depth:** ground, back graphics, front graphics, text. Items overlap across layers and bleed off the canvas. A composition that sits politely inside its margins is one option among several, not the rule.
- **Title size classes:** small, normal, oversize, chosen by the layout stream; each style sets what those mean.

**Graphics**
- At least 12 graphics per style, drawn from one shared library; a style lists the ones it allows, and a dialect may narrow that list. A prime style lists at least 24.
- Every graphic has at least three parameters with wide ranges (scale, weight, density, angle, count). Ranges go to the extremes: dots from a fine screen to a few huge discs, contour lines from hairline to thick bands, lines from pinstripe to slab.
- **Combination:** about six rolls in ten cut a second graphic into the first, as a disc, a column, a band or inside a block, on a plate of ground, ink or accent. About one in ten adds a third. Topo with dots, lines with solid shapes, bars inside a disc.
- A graphic may be drawn in ink, accent, a second accent or ground, positive or reversed.
- A dialect may set its own share of cut-ins where its manner needs it; it says so (8.1 Basel and Programme).

**Construction (row R22)**
- **Progressions, not noise.** Where a graphic repeats an element, its sizes, weights, gaps, counts and angles step by a named progression: arithmetic, doubling (1, 2, 4, 8, 16), Fibonacci, or root two. Angles sit on a module: 11.25, 15, 22.5, 30 or 45 degrees. The graphic stream picks the progression and the module, and both are parameters of the graphic. Jitter is allowed only where a style asks for it (ice cream, photocopy). The model is Müller-Brockmann's Beethoven poster, built on a module of 11.25 degrees with arc widths that double.
- **Graded and blended.** *Graded* means a progression of size, weight or tint in flat steps; every style may use it. A *blend* is a smooth run of colour; only Swiss's Now dialect and Vaporwave may use it.
- Ten constructed graphics join the shared library:

| Graphic | What it draws | Ranges |
|---|---|---|
| `gradgrid` | A lattice of one primitive (disc, ring, square, triangle, cross, half disc, bar) whose size, weight or tint grades across the field: along an axis, from a corner, out from or in toward a focus, or in a wave. The circle gradient grid is this with discs | 4 to 40 columns; the smallest element may vanish, the largest may touch or merge with its neighbours |
| `shade` | A shaped gradient: one geometric shape (disc, ring, half disc, square, band, triangle, pill) whose fill runs from one role to another, straight at a module angle or radial. Five renders: steps, halftone (dots that grow), line screen (lines that thicken), dither (hard pixels in an ordered pattern), blend | Steps 3 to 9; screens from fine to a few huge dots or bars; a style lists the renders it allows |
| `arcs` | Concentric arcs about one centre, which may sit off the canvas; arc lengths counted in modules, widths by a progression | 4 to 16 arcs |
| `rays` | Lines or wedges from one point on an angular module, weights by a progression; a fan or a full turn | 6 to 64 |
| `quarter` | A grid of quarter and half discs, each cell turned by a rule: ordered, mirrored, by row, or by the seed | 2 to 12 cells across; one to three roles |
| `tri` | Triangles: one huge wedge, a row, a stack of chevrons or a tessellation, sizes by a progression | 1 to 80 |
| `steps` | Bars or blocks whose length, height or gap steps by a progression: stairs, a ramp, a skyline | 3 to 24 |
| `squares` | Squares nested or turning, each one a step from the last (inset by the progression, turned by the module) | 3 to 14 |
| `moire` | Two fields of lines or of rings laid over each other at a small angle (1 to 8 degrees) or with centres a little apart | Pitch from hairline to bar |
| `overprint` | Two or three large flat shapes (discs, squares, bands) that overlap; each overlap takes the mix of its two inks (5) | Overlap from a sliver to most of the shape |

**Topography (row R23)**
- Every graphic of the topo family reads one height field per design, made from the graphic seed, so a topo and a relief cut into it describe the same land.
- `topo` gains four parameters. **Render:** hairline; index (every fourth or fifth line heavier, as on a survey map); bands (alternate intervals filled); layers (each interval one step of a tint between two roles); dashed; dotted; hachure (short ticks down the slope). **Landform:** one summit, twin summits, a ridge, a basin, a saddle, a coast (one heavy shoreline and a flat sea), islands. **Interval:** 4 to 60 lines. **Crop:** from the whole massif to a close-up of three or four lines.
- Four graphics join the library: `ridges` (the field as stacked profile lines, each hiding the ones behind; 12 to 90 rows, height and weight to the extremes), `flow` (streamlines that follow the slope; count, length, weight), `relief` (the field as a dot screen, dot size by height or by slope: topo and dots as one graphic), `sections` (two to six cross-sections of the field as filled silhouettes on their baselines).
- No spot heights and no figures on a map: a number there would read as a fact (7.2).
- In Swiss the first graphic is drawn with topo counted three times in the list and every other graphic once (with 26 graphics, 3 in 28), for Pedro's "more emphasis on topographical element variety" (27 Nov 2026, above) and so that the seven renders show in 300 shuffles (review R23 S1). Cut-ins are not weighted.

**Elements (row R24)**
- `pick.elements` is null or a list of graphic ids from the style's list. With a list, the first, second and third graphic are drawn only from it. A list of one may cut the same graphic into itself with other parameters. A graphic that a layout fixes (a Vaporwave tunnel) stays.
- The control shows the style's graphics as families, each a tile that switches its members on or off: Lines (lines, rules, bars, steps, rays, moire), Dots (dots, gradgrid, relief), Topo (topo, ridges, flow, sections, waves), Circles (disc, rings, arcs, quarter), Shapes (blocks, squares, tri, shade, overprint, grid), Signs (numeral, arrow, crosshairs), and a family for whatever else the style lists. Advanced lists every graphic by name.
- It is a setting, not a pick: Shuffle and New graphic keep it and roll inside it (3). A motif picked by hand outside the list wins for that design. Pedro, 25 Nov 2026: choose which elements appear (only lines, only gradient polka dots, only topography, circles, arrows), then randomise and fine-tune inside that selection. Built for every style, since the control is generated from the style's own list.

**Proof of variety (tested)**
- In 60 consecutive shuffles of one style in one format, no two designs share layout, transform, first graphic, second graphic and palette. Drawn independently, these repeat about once or twice in any 60 for every style, so Shuffle holds the rule: a design whose five repeat one of the session's last 59 shuffles of that style and format is drawn again, up to 8 times. The test runs 20 windows of 60 from different seed bases, each format from its own (review R9 S1).
- In 300 shuffles, every layout, every graphic, every palette and every pairing of the style appears at least once.
- No single layout takes more than 25% of 300 shuffles.
- A style with dialects passes these counting every dialect, and each dialect alone passes the 60-shuffle test (as Postmodern has since R6). With an Elements filter on, Shuffle still redraws a repeat, but these tests are run with no filter.

### 8.1 Swiss

The grid is the design. A prime style. Four dialects in one style; the layout stream picks one (Zurich 40, Now 25, Basel 20, Programme 15 in 100) unless `pick.dialect` is set. The Look tab shows the Dialect control (Any, Zurich, Basel, Programme, Now). Until R24 Swiss was the Zurich dialect alone, on six columns, in flat colour; the three changes are settled here (27 Nov 2026).

**Every dialect**
- A grid of 4, 6, 8 or 12 columns, picked by the layout stream (6 about half the time; Advanced `layout.cols`), one margin (72 px at 1080; Advanced `layout.margin`, 0.5 to 1.5 of it), one rhythm unit between everything. Text and the edges of graphics sit on column lines.
- Flush left, ragged right. Never centred, never justified.
- One grotesque family. Ground, ink, accent, and at most a second accent.
- Graphics follow the progression rule of 8.0.
- Colour is flat. Graded grids, and `shade` in steps, halftone or line screen, are allowed everywhere; a blend only in Now.
- Graphics, 27: topo, blocks, bars, dots, disc, lines (weight progressions), rules, numeral (one huge figure used as a shape), crosshairs, grid, rings, waves, arrow, and from R22 and R23 gradgrid, shade, arcs, rays, quarter, tri, steps, squares, moire, overprint, ridges, flow, relief, sections. A dialect lists the ones it allows.
- Each dialect sets every text level of 8.6, passes 9.2 in every format with and without a photo, and gives Advanced its controls through its parts (10.3).

**Zurich.** After Müller-Brockmann. As built at R5, and wider.
- Sentence case as typed; about one roll in five the title is set all in lower case, as the Tonhalle posters are (the type stream decides; Advanced `type.case` overrides). Heavy for the title, regular for the rest. Tight tracking on the title.
- One accent, used boldly: a full field, a huge disc, a plate.
- Title and subtitle share an axis that sits on a column line (in the left half of the grid). Info is up to three label/value columns on the same axis, above a rule; caption under the rule, small, tracked, upper case.
- Layouts as built: graphic above, graphic below, full-bleed graphic with a ground-colour plate for text, graphic as a column band beside the text, type only, title vertical up the left edge, text block centred low on a full field, split field (two colours meeting on a column or row line).
- Four constructive layouts (R24). `diagonal`: the graphic is built on an axis of 30, 45 or 60 degrees across the whole page (bands, lines, steps or blocks running at that angle and bleeding off) while every text item stays level on the grid; this is not the tilt transform, which turns the text too. `centre`: one construction (arcs, rings, rays, squares, a disc) large on a grid crossing, bleeding off up to two edges, with the text small in one corner block. `bands`: the page divided into fields, across or down, whose depths step by a progression; one field carries the text, one or two a graphic. `corner`: the graphic grows out of one corner (arcs, rays, steps, quarter) and the text sits in the opposite corner block.
- All 27 graphics. Tilt and quarter turn as built.
- The variety pass in the spike (`docs/archive/spike/engine.js`: `swiss`, `swissCore`, `lines`, the combination block) is the reference for tilt, quarter turn, combination and ranges. Known weakness to fix: a tilted layout shrinks its text block; keep the title at a readable size by letting graphics, not text, pay for the tilt.

**Basel.** After Hofmann and Ruder: contrast is the method.
- Ground and ink, and the accent on one element at most. On a palette whose ground is the loud colour, the form is ink and the accent is not used.
- One element at giant size, everything else small; at least half the page is empty ground or one flat form.
- Title as typed, tight. No oversize class except where the layout says so.
- Layouts. `letter`: one glyph, the first letter or figure of the title, 0.9 to 1.6 times the page height, cropped by the canvas, as a form in ink or accent; the text block small beside it or on a plate over it. The glyph is a graphic, drawn in a bundled core face chosen by the graphic seed, so the type seed does not move it (9.3). `contrast`: the title oversize across the top or bottom third, every other layer at its smallest in the far corner, the rest empty; one small graphic at most. `counter`: one flat form (disc, half disc, wedge, block, quarter) takes 45 to 70% of the page in ink; the title is reversed out of it and the other layers sit on the ground. The form is the layout's geometry, not a library graphic (it is not in the list below): it rolls only how far it grows (1 to 1.15), and a hairline cut across it is Advanced only (review R25 S5).
- Graphics: disc, blocks, quarter, tri, lines, rings, squares, steps, numeral, and shade in halftone or line screen. It is the quiet dialect: a second graphic is cut in about three rolls in ten, never a third (an exception to 8.0).
- No tilt. A quarter turn about one roll in six.

**Programme.** After Gerstner: the rule is shown.
- The grid is visible: hairline column and row lines over the page, or ticks at the margins.
- **Series.** The picture is a permutation: a strip or matrix of 3 to 36 cells, each cell the same graphic with one parameter stepped by a progression (turn, scale, weight, count, cut). Each graphic names the parameters a series may step (`series` in its data), and only those: never a shape, a direction, a form or a position (review R25 S1). Any graphic of the Swiss list can be the subject. The graphics part builds the series from the library; it is not a new library graphic. A series takes the place of cut-ins (an exception to 8.0); the accent marks one cell, the exception in the row.
- Type is small and even: no oversize class, all lower case, labels in the pairing's `labels` face, tracked. A cell may carry its index (01, 02, ...) as a micro label, which is a fact of the design (7.2), set as label text in the `labels` face (review R25 S7). The flat tier of `modules` is in the second accent where the palette has one apart from the ground, else ink.
- Layouts. `matrix`: cells in rows and columns over 55 to 75% of the page, the text in a block of the same grid. `strip`: one row or column of 3 to 8 cells across the page, text above and below on the same columns. `modules`: the page in tiers divided into 1, 2, 3, 4 and 6 columns, as Gerstner's grid divides; a tier holds text, a graphic or flat colour.
- No tilt, no quarter turn: the grid stays level.

**Now.** Contemporary Swiss: the same grid, louder means. Less of this dialect rests on a source than the other three (`swiss-brutalist.md` 1.1); it is the one most likely to need Pedro's notes.
- Blends are allowed: `shade` in its blend render and the palette's `gradient` stops, always inside a geometric shape or a grid field, never as the whole ground.
- Width contrast: the pairing's `narrow` and `wide` against each other in one title (alternate lines, or one word wide); where the pairing has neither, the display weight against the text weight. Where Advanced sets the title weight (10.3), the display face at that weight leads, against one width (narrow, else wide, else the text face). Cut-ins sit on a plate of the second accent.
- Labels in the `labels` face, small, upper case, tracked, with arrows: each arrow half an em after its label's ink. A hairline frame one margin in from the edge on about half the designs.
- Title as typed or upper case (type stream), very tight.
- Layouts. `edge`: the title set to the full measure at the top or bottom edge, as large as fits, a shaped gradient or graded grid filling the rest, labels in a row at the other edge (the gradient takes the whole band; the graded grid is graded by tint in whole cells; the labels and caption sit at the page's edge and the gradient runs to a gutter and a half off their text, review bundle 9 S4). `orbit`: one large disc, ring or arc construction off centre, small labels on the grid around it tied to it by hairlines, the title at normal size (the info pairs sit at the side of their block that faces the construction, the caption at the other, and each hairline starts over its label or under its value, review bundle 9 M2). `ticket`: a framed grid of fields like a form: labels with arrows, one info layer per field, the title in the largest field, a graded grid in another.
- Graphics: gradgrid, shade, arcs, rings, disc, dots, relief, topo, ridges, flow, arrow, numeral, lines, quarter, overprint, moire.
- No tilt. A quarter turn about one roll in six: `edge` stays upright (turned, its title band is too short for its words), `orbit` and `ticket` turn one roll in four.
- **No text on a line** (new designs; Pedro, 25 Dec 2026: "Keep, fix small faults"). In `ticket` the row of the fields is as deep as its words, judged from the words and never a face, so each pair stands between its own field lines and under the line over them; the frame lies a gutter off the text area. In `orbit` no hairline runs through another pair. In Programme's visible grid a level line that would cut a text is not drawn, over the whole page; the lines down stay, broken round the words. A further layer (8.6) stands clear of Now's lines where it finds a place, and a ticket with further layers has a cell for them at its foot. Tested in `tests/draws.test.ts`.

### 8.2 Postmodern

Two dialects in one style. The layout stream picks one unless `pick.dialect` is set. Simple mode shows a Dialect control (Either, Ice cream, Photocopy) on the Look tab when the style is Postmodern.

**Ice cream.** Memphis and new-wave energy. Loud, tilted, layered, friendly.

- Ground with a faint pattern: dots, grid, confetti, and two more.
- Five to eight shapes on a jittered lattice, each rotated, each with a hard offset shadow in ink: striped block, half disc, triangle, squiggle, dot square, stairs, ring, checker, arc, zigzag band, pill, cross, wedge.
- Title in upper case, one tilted strip per line, each strip a different fill, strips stepping sideways, hard shadow. A second treatment: letters on separate tiles.
- Subtitle in serif italic on a highlight plate, tilted the other way. Info in mono inside a bordered box with a shadow. Caption in mono running up the left edge.
- Three accents plus ink and ground. Shapes may sit behind text plates; they never sit on top of text.

**Photocopy.** Nineties magazine grunge: cut, paste, copy, copy again. `refs/v2-grunge-*.jpg`, spike function `grunge`. From R37 Punk / Zine (8.17) is a style of its own that takes this dialect's copier pass and found graphics; the dialect stays here unchanged until Pedro rules (H11).

- Paper, ink and one spot colour (or none).
- **Every title word gets its own face, size and case** from the pairing's display, serif and heavy faces. Negative leading so words collide. One word is sliced and its halves offset, one sits in an ink box, one has a ghost copy in the spot colour. Words may run a little off the canvas.
- Found graphics underneath, four to six of: halftone disc, ink slab, scribble, tape strips, X marks, faint contours, line blocks, torn edge, registration marks, a redacted bar.
- Subtitle on cut-out paper strips, two words each, stepping across. Info on a paper label with a heavy top edge. Caption repeated three times, fading.
- **The copier pass is part of the dialect**, not a finish: grain, dust, streaks, dark edges, raised contrast, over everything including type. A finish may be added on top.
- **Readable by default:** title words carry a paper-coloured edge so they hold over ink. Advanced has a Paper edge switch; with it off, invariant 4 of 9.2 is waived for title words in this dialect only. That is the rougher, truer look, and Pedro's to choose.

### 8.3 Brutalist

HEAVY TYPE. The title is the graphic. A prime style. Three dialects in one style; the layout stream picks one (Heavy 50, Raw 25, Neo 25 in 100) unless `pick.dialect` is set. The Look tab shows the Dialect control (Any, Heavy, Raw, Neo). Until R26 Brutalist was the Heavy dialect alone.

**Every dialect**
- Type is the mass of the page. Clean edges: texture and distress are a finish (7.1) or Postmodern's photocopy dialect, never this style.
- No blend, no blur, no soft shadow, no rounded corner (Neo's pill excepted). Pedro asked for geometric gradients on 27 Nov 2026 and the movement rejects smooth ones; settled as: graded grids, and `shade` in steps, halftone, line screen or dither, never its blend render.
- Narrow margin (about 48 px at 1080; Advanced `layout.margin`, 0.5 to 1.5 of it).
- Graphics, 24: barcode, slab, asterisks, arrow, numeral, bars, lines, rules, dots, blocks, disc, lattice, and from R22 gradgrid, shade, arcs, rays, quarter, tri, steps, squares, and four of its own built at R26: `hazard` (stripes at 45 degrees, from pinstripe to slab, as a band, a block or a border), `cells` (an exposed grid: bordered cells or column lines across a box, borders 2 to 14 px, some cells filled), `placeholder` (a bordered box crossed corner to corner, the empty picture of a wireframe; one to six, any proportion), `burst` (a star badge of 8 to 32 points, solid or outlined). Shared graphics are drawn at their heaviest settings. A dialect lists the ones it allows.
- "Two colours and one accent. No decoration" binds Heavy and Raw. Neo takes three accents, outlines and hard shadows; that is its manner, settled here.
- Each dialect sets every text level of 8.6, passes 9.2 in every format with and without a photo, and gives Advanced its controls through its parts (10.3).

**Heavy.** As built at R8, and wider.
- Upper case. One word per line up to four words, otherwise three balanced lines. **Every line is scaled to fill the full width**, then the whole block is stretched vertically to fill the height it has (0.55 to 1.9 times). Stretched type is the point. Where those lines at full width cannot fit the height even at 0.55, words join onto fewer, balanced lines (each still full width) rather than any line shrinking off the width; a typed line break is kept as typed (R8, review R1 M4).
- Title size classes (R8): the title takes about half (small, stretched nearer 0.55), seven tenths (normal) or all (oversize) of its area, and the band of blunt graphics takes the rest. In every class the band takes only height the title's own lines (one word per line) do not need at 0.55: where that leaves no band, the band is thin or absent, never bought by joining words. Words join only where the area is too low for those lines in any case (the line above); a thin band may then still run, except at oversize (review R8 S2).
- One line sits on a full-bleed accent bar.
- Thick rules. Caption in mono in a strip between rules at the top with a small format tag at the right. Subtitle in mono inside a solid ink bar. Info as a table: one row per pair, label left in mono, value right in the heavy face, a rule between rows.
- Two colours and one accent. No decoration.
- Left-over space gets blunt graphics: barcode stripes, an accent slab with a disc, a row of asterisks, an arrow, a huge numeral, and the shared library drawn at its heaviest settings. The huge numeral is at least a quarter of the canvas width tall: where the band, or the box a cut-in would give it, cannot hold one that large, another blunt graphic is drawn instead (a numeral picked by hand is drawn as picked; review bundle 4 S2). A band taller than the title takes its first graphic alone, with no cut-in, unless Advanced sets the cut-ins or picks the second (review bundle 4 S4; the share of designs with a cut-in stays about six in ten, 8.0).
- Layouts beyond the first: title set at 90 degrees up the edge, title cropped by the canvas edge (Advanced only, off by default), boxed variant with a full border, title split across top and bottom with the table between, one word per screen-filling line with the rest tiny, table-first with the title as the last row. Built at R8: title-top, title-bottom, table-first, split, boxed, title-up, screen, slab (a big band of graphic bleeding off both sides, the title under it). The cropped title was not built at R8 or R10 for want of a waiver of rule 1; the waiver is below.
- With marks on (7.2), a strip at the canvas's top and bottom edges (the sides on a quarter turn) is kept free for them; otherwise the page fills to its margins.
- **The cropped title: waiver of rule 1 (9.2), written 27 Nov 2026** (Carried R10 from R8 asked for it). In the layout `cropped`, and nowhere else, the title's lines may leave the canvas: every line may lose up to 12% of its width at one side, the same side for all, or the block may lose up to 15% of its height at the top or at the bottom; never both, and in 9:16 only the side crop, since the top and bottom belong to the story interface. At least 60% of every glyph's width stays on the canvas, so no letter is lost whole. Rule 1 holds for every other text item; rules 2 to 5 hold for the title as drawn. `cropped` stays Advanced only and off by default: Shuffle never rolls it, the Layout picker offers it, and `layout.crop` sets the side and the amount. Built at R26.
- Three more layouts (R26). `wall`: no band and no margin, the title's lines fill the page edge to edge and top to bottom at oversize, every other layer in one thin strip of mono between two rules. `repeat`: the title, or its first line where the title is long, set once at full width and repeated down the page to fill it; the repeats belong to the title item, as Vaporwave's echoes do (8.4), and are drawn in outline, in the accent or in alternating fills; the rules read the first. `cells`: a full-page exposed grid, every text layer in its own bordered cell, the title's cells the largest, empty cells filled with the accent or a blunt graphic.
- Line fills (R26, the type stream decides; Advanced `type.fill`): solid, as built; outline (alternate lines stroked, not filled, the stroke 0.04 to 0.08 of the line's height, both ways: a line scaled unevenly takes a thinner stroke, so its thicker way stays at 0.08 or under, R20); split (a line cut level at a seeded height, its two parts in two colours, in register: an offset is photocopy's). One fill other than solid per design at most.
- Built at R26 (the builder's readings, for Pedro to veto). Palettes: the six new ones are Plain (black on white, a grey accent), Newsprint, Link, Terminal, and Pop and Clash; with Riot, whose new second and third accents make it one, they are the three clashing sets, so the list is 14 (spec 5). Every accent, `accent2` and `accent3` carries ink or ground at 4.5:1. The four graphics: `hazard` (form band, block or border; pitch from 0.03 to 0.5 of the box's short side; on a field of ink or bare), `cells` (bordered cells or column lines, 2 to 12 each way, borders 2 to 14 px at 1080, up to 0.6 of the cells in the accent), `placeholder` (one to six boxes of proportion 0.4 to 2.5, border 2 to 14 px, filled or bare), `burst` (8 to 32 points, depth 0.55 to 0.9, solid in the accent or outlined in ink); in the Elements families hazard is a line, cells and the placeholder are shapes, the burst a sign. Margin: `layout.margin` scales the 49 px margin (0.5 to 1.5); the wall has none and does not show the control. Fills: solid about six rolls in ten, outline and split two each, from a salted stream of the type seed; an outlined line is stroked outside its contours (a face built from overlapping contours draws no line inside its letters; review R26 S1), its joins mitred up to a right angle and bevelled past it (no spike past the stroke's width; review R26 E2), and set inside the box a solid line would take, so every line still spans the width with its stroke; an outline fill on a one-line title outlines that line, and in `repeat` it draws the repeats alternately outlined where they would all be solid (review R26 S2); the Fill control shows the fill the design draws; a split line is two text items with the same run, clipped at one height (0.35 to 0.65 of the line), the second colour the first of accent, ink and ground that reads against what is behind the line; where none does both parts take the line's ink, so it reads solid (the items are the same in every palette form: the colour seed moves no box, 9.3); no split is set over a photo (its plates would carry the other part). `wall`: the title's box runs to a hairline (0.4% of the width) from the page's edges, or to the margin with marks on (7.2 needs room); the strip holds one row of mono per slot (caption with the format tag, subtitle, the table's pairs joined with a slash); where the title's lines are lower than the box their gaps open to fill it (one line: centred). `repeat`: the title is set from the top with its rule's lines, then its first line is repeated down to the foot of the title's area, as many times as fill it nearest no stretch, at least once, its words joined onto fewer lines where one repeat does not fit; the repeats are drawn all in outline, all in the accent (where it reads at 1.5:1 on the ground, else in the ink), or alternating outline and solid, from the type stream; no line takes the accent bar; with a split fill the repeats are solid, in the accent or the ink, and the split's cut clips the first line only, never its repeats (review R26 E1). `cells`: the caption in a cell across the top, the title's cell across the page, under it a row of two empty cells where the title leaves a band, and at the foot the subtitle over the table in one column (0.62 of the width) beside an empty cell; borders are ink, half the rule's weight; the empty cells hold the band's graphic, and each other one the accent or a blunt graphic alone, half and half from the graphic stream. The three layouts give way to the title at the top where there is no title or the area cannot hold it. `cropped`: `layout.crop` (left, right, top, bottom) and `layout.cropBy` (0.25 to 1 of the limit) set the cut; unset, the layout stream draws the side (left and right two in six each, top and bottom one each; 9:16 maps top and bottom to a side) and 0.5 to 1 of the limit; it is never turned; a side crop runs each line from past the canvas's edge to the far margin and cuts each line by the crop's share or by 0.3 of its end glyph, whichever is less; a top or bottom crop moves the caption to the foot or the table to the top and sets the block that share past the edge.

**Raw.** An unstyled document at poster size: default faces, visible structure, nothing arranged to please.
- Title in the pairing's `plain` face, bold where it has one, as typed (Advanced `type.case`: as typed, upper, lower), flush left, set solid (leading 0.82 to 0.95), oversize or normal. Not stretched and not scaled line by line: the lines are ragged. An underline, 0.06 em thick, on about one roll in three.
- Sizes clash: nothing between the title's size and text size. Every other layer in the mono or the plain face at text size.
- Info as a table with every cell bordered (2 to 6 px) and tight (0.4 em inside); the caption a line of mono under a rule.
- Ground and ink; the accent on two things at most (an underline or a cell, and one graphic).
- Layouts. `document`: one column from the top left in reading order, full-width rules between the parts, the foot of the page empty or holding one graphic. `frames`: the page tiled by bordered boxes of unequal size on a grid of 2 to 4 columns; each layer in a box; the other boxes empty, filled, or holding a graphic or a placeholder. `clash`: the title's longest word alone at the largest size the width takes, the rest of the title and every other layer at text size butted against it with no gap.
- Graphics: cells, placeholder, rules, lines, barcode, bars, blocks, arrow, asterisks, numeral, hazard, gradgrid (squares and crosses), shade (dither).
- No tilt. A quarter turn about one roll in six.

**Neo.** Neo-brutalism: outlined cards, hard shadows, clashing flat colour.
- Every block is a card: a flat fill, an ink outline (6 to 12 px at 1080, one weight per design, and a thinner second weight for small things), square corners, and a hard shadow: the card again in ink, offset down and to one side by 10 to 28 px, no blur. One shadow direction and one offset per design.
- Three accents with ink and ground, flat and clashing; one accent dominates (the largest card or the ground).
- Title in the display face, upper case, not stretched: set to its card's width on one to three lines; four in the widest faces (Climate Crisis, Rubik Mono) where three cannot hold it at the least title size even with the card's pad tightened to a third (written at the R27 review from the builder's choice 1; the share is counted with the real fonts in smoke).
- Subtitle on its own card. Info in a window (a title bar with three squares, outline, shadow) or a table card. Caption in a pill, the one rounded form the style allows, or a tag.
- Cards sit square on the grid and may overlap by up to a third; text is never covered (9.2 rule 3). No card is turned, the ground carries no pattern, and there is no serif italic: those are ice cream's (8.2). The whole composition may take the tilt about one roll in six.
- Layouts. `cards`: three to six cards of unequal size stacked and overlapping down the page, the title's the largest. `window`: one window frame over most of the page with the title inside; smaller windows and a burst overlap its corners. `billboard`: the title huge on a full-bleed accent ground, outlined, with a hard shadow of its own (an echo of the title in ink, offset as the cards are, and part of the title item); the other layers on cards at the foot.
- Graphics: burst, cells, placeholder, arrow, asterisks, disc, blocks, quarter, tri, squares, steps, gradgrid, shade (steps or halftone), hazard, barcode; each drawn as a card, outlined and shadowed.
- Built at R27 (the builder's readings and the review's fixes, for Pedro to veto). The dialect: with the Dialect control at Any the layout seed draws it from a salted stream; a picked layout names its dialect; a first graphic picked by hand keeps the drawn dialect where that dialect lists it and draws Heavy where it does not (review R27 E1). Kept v3 Brutalist designs with the dialect at Any now draw Raw or Neo about half the time; v2 designs migrate to Heavy (3). Raw: text size 0.024 of the width, the title's floor 0.1 of it, so no other text passes a quarter of the title; Advanced `layout.size` (normal, oversize), `layout.transform` (none, quarter), `layout.cols` (`frames`: 2, 3, 4) and `type.underline` (on, off); the underline is drawn only under the last line and only where the title's box has room for it, and never in `clash`, where the roll is made and draws nothing (the accent then goes unused, which "at most" allows); in `clash` the caption sits under a full-width rule as elsewhere (review R27 M1), and the huge word is a group apart from the rest of the title, so rule 2 holds between them (review R27 S1). The accent count is of the design's own items: the plates 8.9 sets under text over a photo do not count. Neo: no quarter turn (only the tilt is named); Advanced `layout.transform` (none, tilt), `layout.outline` (6 to 12 px at 1080) and `layout.shadow` (10 to 28 px); the fills of the cards other than the title's (accent2, accent3, ground) are turned by the layout stream; the billboard's echo is part of the title item, offset as the cards' shadows; in `window` the big window takes its corner where the corner card would be smaller than a graphic card may be (review R27 S3); on the billboard, where the foot row holds no graphic card, a square graphic card stands on the side the caption leaves free, under the row's cards by up to a third of its height, and the title ends above it (review R27 S6: without it the billboards differed only in palette and transform, and Shuffle's repeat guard redrew them into `cards` about half the time). Every dialect: stepped tints and graded grids mixed from the ground, the ink and the accent count as those colours in Heavy and Raw (8.3: graded grids and stepped shades are allowed). A text layer beyond the slots (8.6) set by the dialect's own setter keeps its title lines in a group of its own, so rule 2 holds between it and the lead (review R27 S1).
- Written at the bundle 10 viewer check (the fixer's readings, for Pedro to veto). **Neo's line colour:** "ink outline" and "hard shadow in ink" read as the ink wherever the ink stands off what it is drawn on; a card's outline (and a window's bar) is the first of the ink and the ground that reaches 3:1 against both the card's fill and the field it stands on, else the first that reaches 3:1 against the fill; a shadow, and the billboard title's echo, the first of the two that reaches 3:1 against the field (the page's ground, or the billboard's accent field). So on the forms where the ink is within 3:1 of an accent (Link, Blackout, Klein, Terminal and Acid dark; the accent2 and accent3 fills of Riot, Concrete and Pop dark) the outline is the ground, and on the billboard of those forms the shadows and the echo are too; elsewhere nothing changes (review bundle 10 S2; Pedro may prefer to change the palettes instead). **The billboard's leading:** the title's lines are set 0.92 of the size plus the shadow's drop apart, the size fitted with it, so no line's echo lies under the next line's letters (review bundle 10 S1); the echo keeps the cards' offset. **The window's share:** unpinned, the plan draws each Neo layout one roll in three, but `window` is drawn about one design in five after Shuffle's repeat guard (smoke e4 20 to 22% in 3:4, 9:16 and A; the stub gives the same, 20 to 22% against 32 to 38% unguarded). The cause, counted on the stub: the window's corner card always holds the burst and the window has no second graphic, so its variety key (layout, transform, first two graphics, palette) takes only 2 x 14 values and the guard redraws most windows. Accepted and recorded, not changed: the burst at the corner is this spec's (above), and no layout is over R27's 45% (review bundle 10 M2).

### 8.4 Vaporwave

- Gradient sky, horizon between 56% and 64% of the height, a sun with slits that widen downward, a perspective grid floor with a glow, sparkle stars.
- Title in a wide heavy face, upper case, centred: gradient fill split at the middle like chrome, a light outline, two offset copies in accent colours.
- Subtitle in wide-tracked upper case. Info in a plain window with a title bar and three squares, pixel face inside. Caption centred at the bottom in mono.
- More: wire sphere, checker floor, floating window stack, gradient bars, horizon mountains as a polyline, layouts with no horizon at all (windows on a gradient field; a grid tunnel; the sun huge and cropped), the title in the sky, on the floor or inside a window.
- No statues, palms, logos of old software or Japanese text set for effect. A photo Pedro uploads may stand in. (Replaced for new designs by the second draw below, where palms, a stone head and windows of an old system are wanted; logos of old software and Japanese for effect stay out.)
- Light mode is a pastel sky with dark ink.
- Built at R20, changed by its review (E1): under Grain and Grunge the chrome title may take an inner outline, its outline run inside the contours over the fill (`stroke.inner`, at most 0.75 of the outline's width; its reach outside, and so every box, unchanged), because the light fill on a light sky read in cells at 3.0 to 3.4:1 on Clean and those finishes took them under 3:1 (Carried R20 (from R19)). Drawn over the whole title at R20, it covered thin and inline faces whole (Monoton solid navy in light, solid white in dark) and so drew another title under a finish. Now it is drawn per cell: each cell of the title is read on Clean as the finish guard reads it (7.1, at 1x); a cell under 3.5:1 takes the narrowest of four widths (a quarter to all of the 0.75) that brings it to 3.5:1 while leaving at least 60% of the cell's fill pixels as Clean drew them; where none does, the width that reads highest within that 60%, or none. Decided once per design at 1x, so every export size and strip draws the same cells. The fill gradient and an inline face's stripes stay (`shots/finish-vapor-pairings.jpg`). The row asked about 3.3:1 per cell; at 3.3 the guard put back 13 of 286 text items under Grunge on the R19 seeds (4.5%), at 3.5 it puts back 9, so 3.5 was taken. VHS and Glitch leave the text's pixels as Clean drew them (7.1) and draw the title as Clean. The title's tracking (`type.track`, 10.3) is read by the fit and drawn.
- Built at R9: eight layouts. With a horizon: title-sky (title and subtitle in the sky over the sun, the info window on the floor), title-floor, title-window (the title inside a window across the sky), title-band (the title on a band of window colour across the horizon). Without one: windows (a stack of windows on a gradient field, the title in the front one, the caption on a bar), tunnel, sun-huge (cropped by the top or bottom edge), orb (a wire sphere). A horizon stays level; the four layouts without one take a tilt or a quarter turn about one roll in six each.
- Sky title, legible on every palette (R9): in every form of every palette, ink or window ink holds 3:1 on the top 60% of the sky and 4.5:1 on the top 48%, so sky text stays above 47% of the horizon height and the sun is sized to sit under it, never behind it. The block sits at the foot of that box and the sun comes up close under it; the spare sky is above the title (review R9 S5). The sun is the one graphic that does not keep a halo off the type; layout keeps type off it. The outline stays the ink that carries the title (rule 4 reads it); the echoes are the title's own.
- Graphics: the first graphic with a horizon is the thing in the sky (the slit sun, a wire sphere, or rings, dots, gradient bars, a checker or waves cut into a disc), the second the floor (grid, checker, waves, dots, rings); without a horizon the layout's own (window stack, tunnel, huge sun, orb) and a second from its list. Stars, the horizon glow, mountains and gradient bars come on top (mountains only on a horizon, never as the second of a layout without one: review bundle 4 M4); gradient bars behind the sun run across, thinning toward the horizon. As 8.0 binds: about six rolls in ten cut a further graphic into the focus disc, and about one in ten a third, a smaller disc inside that one. Advanced keys `vapor.first`, `vapor.second`, `vapor.extras` (0: no mountains or bars) and `graphics.cut` (0, 1 or 2 cut-ins, as in Swiss and Brutalist) pin them; the refs use them. `vapor.first` applies with a horizon only (without one the layout fixes the first graphic); a picked motif (`pick.motif`) wins over `vapor.first` and `vapor.second`. All four belong to the Graphic facet: Shuffle and New graphic clear them unless Graphic is locked.

**The second draw** (RSTR-VAPOR, 25 Dec 2026; he called its first picture good; the look changed after it, item 158). His words on the style above: "lacks the tron meets miami vice meets weird 3d elements (dolphins, palm trees, etc) edge". The grammar is `docs/plans/rstr-vapor/README.md`.
- **Each design has something of each world** (tested, with no Elements filter): lines of light (`deck`, `trails`, `city`, `tunnel`, `neon`), a palm, a sun or water, and a creature (`dolphin` or `bust`) at 0.35 of the width or more. A machine or a plain solid never stands alone.
- **The floor is black in both modes,** lit by its lines (by day the sky alone is in full colour); in `warp` the tunnel is black at the viewer's feet.
- **Eight layouts:** `leap`, `idol`, `desk`, `drive`, `screen`, `shore`, `warp`, `void`. None turns. The layout stream draws `idol` and `shore` three times in 16, `leap`, `drive`, `warp` and `void` twice, `desk` and `screen` once. `layout.horizon` works where there is a horizon but in `void`.
- **Bodies in three dimensions** (`src/engine/graphics/bodies.ts`, `solid/`): `dolphin`, `bust` (whole, or cut in slices that slid apart), `palm`, `column`, `computer`, `car`, `solid`. Each is a mesh made by code, once, and painted per pixel as chrome, stone under two lamps, gloss or black glass, from the palette's roles only. A body is drawn on the canvas's own pixels, only the rows it holds, so a strip of an export equals the same rows of the whole (tested). What stands has a shadow; in water, a waterline and a broken reflection.
- **Flat graphics** (`src/engine/graphics/neon.ts`): `deck`, `city`, `trails`, `blinds`, `water`, `cascade`, `neon`, `scraps`. The first draw's other graphics are shown in small windows.
- **Its own eight palettes** (`src/data/palettes/vapor-now.ts`), the same names in stronger colours: dark is black space and a hot horizon, light a day in full colour under navy ink. With a mood set the colour seed draws from them too, as De Stijl does (8.14).
- **The lockup:** the capitals as chrome, neon, block or slats (by night; by day chrome), and the second line in the pairing's brush script (`script`: Mr Dafoe, Kaushan Script, Damion; the core pairing takes Instrument Serif italic, so it draws with nothing fetched), leaning 0.085 radians over their foot, in its own dark edge. A second line too long for a script of 60 px goes on a strip in the text face. The caption is on a strip across the page; in 9:16 on a short plate.
- Advanced: `vapor.first` (which body leads) and `vapor.second` (the floor: Deck or Water). `vapor.extras` and `graphics.cut` are the first draw's.
- **Its own spread** (RS-16; what 8.0's test compares here, read without Shuffle's guard). In 60 shuffles fewer than 2.2 on average repeat an earlier one in layout, the way the scene looks (left or right: no layout turns, so it takes the place of the transform), the set of graphics in the scene, and palette. The stars and the horizon's glow are not counted. The first draw keeps the five facets of 8.0, and so does Shuffle's guard for both: there no two of 60 share them (tested).
- **A kept design keeps its look.** `vapor.layout`, `vapor.colour` and `vapor.type` in the params say which seed draws the second way (`VP_SECOND`, `markDraws`), as in 8.14. The scene leads: with an old layout seed new colours and new faces are the first draw's too, and with a new layout seed a locked palette keeps its name in the form made for the scene. A design with none is drawn as before, equal to the byte (tested).

### 8.5 Text slots (until row R17)

Title, subtitle, info (up to three label/value pairs), caption. Each is on or off. An off slot gives its space back. With every slot off, the design is a background plate.

- Each style defines two or three positions per slot. The layout stream picks; `text.<slot>.pos` overrides (Advanced).
- A line break typed in the title is kept.

### 8.6 Text layers (row R17)

The four slots become a list Pedro edits.

```
"text": [ { "id": "t1", "level": "headline", "v": "Signal and noise", "on": true },
          { "id": "t2", "level": "subhead",  "v": "...", "on": true },
          { "id": "t3", "level": "data",     "v": [ { "k": "Where", "v": "Lisboa" } ], "on": true } ]
```

- **Levels:** headline, subhead, body, label, caption, data (label/value pairs). A layer has one level; changing it changes how the style sets it.
- Add, remove and reorder layers; up to 8. At least zero: no layers is a background plate.
- Each style maps every level to a treatment and to the places it may go. Two layers of the same level are set alike and kept apart.
- One headline is the anchor of the layout. With two, the first in the list leads.
- The solver and the invariants of 9.2 apply unchanged. If the layers cannot all fit legally, the lowest levels shrink first; nothing is dropped silently, and a layer that cannot fit is flagged on its row.
- A v1 spec migrates on load: title to headline, subtitle to subhead, info to data, caption to caption.
- Built at R17 (with the review R17 fixes). The spec is `"v": 2` with `text` the layer list (ids `t1` to `t4` for a migrated v1 design, `pos` kept on each layer). The lead layer of each slot's level (the first headline, subhead, data and caption that is on and has words) is set by the style's own slot rules of 8.1 to 8.5 exactly as before, so a v1 design draws the same Scene (tested against Scenes recorded before R17). A further layer of a slot's level (a second headline, subhead, data or caption) is set alike: by the same type part's own setter, with only that slot on, in a room of the text area, so it takes the lead's face, case, fill treatment and size class, at 0.8 to 1.25 of the lead's size (Brutalist instead: every line at the full width, 8.3); Brutalist sets a second headline as a second full-width block, ice cream as strips or tiles (a second caption up the other edge), photocopy as collided words, Vaporwave in chrome, Swiss on the axis. Body and label, which have no slot rules, are set by one shared placer from the treatment the style's type part gives their level (face, case, start size, minimum, lines, alignment) on a plate of the style's plate colour (Swiss, Brutalist and ice cream: ground; photocopy: paper; Vaporwave: window), never above a higher level placed before them. Every layer keeps off every text item and plate, and in Vaporwave off the sun (8.4); a place is looked for clear of the graphics down to the minimum size, and goes over a graphic only where the style sets text there itself (a slot setter whose every text sits on its own plate, photocopy words with their paper halo, Vaporwave's knocked-out graphics; for body and label: Swiss full-bleed, ice cream, photocopy, Vaporwave), else the layer is flagged. Before the style lays out, room at the foot of the text area (at the foot of a turned page too) is kept for those layers, estimated from their words and level sizes only (never a face, so the type seed moves no graphic); candidates try more and less of it and none, the fallback none; with layers beyond the slots Brutalist's oversize title class is normal unless Advanced asks for it. Highest levels are placed first; where a layer is flagged while the lead of a lower level is drawn, the lower leads are set after it instead, and the solver keeps the candidate whose flags weigh least (one flagged layer of a level outweighs any number below it), so the lowest give way first. A layer that is on and is not drawn, or is drawn shortened, is listed in the Scene's `flagged` and its row on the Text tab is marked. Data layers keep up to three pairs. Text tab: one row per layer (level button, which steps through the six levels; field; More, which turns the row to its edit controls: in Advanced Move up and Move down, then on/off, Remove and Done; in Simple the level, on/off, Remove and Done); a layer that is off shows its words dimmed; then one Add row (a level button stepping through the six levels and one Add button, off at eight). In Advanced the slots' positions follow the lead layer's row, and every other layer's row has its place (Auto, Head, Foot) where its level has more than one place in the style (Swiss and Postmodern; Brutalist and Vaporwave have one).
- **New designs (RSTR-9, 25 Dec 2026; decided by the run, not by Pedro).** A further headline stands 0.6 of the larger one's size from the others where a room so far off exists, else where it stood before. One of five words or more that its style sets on one line is set on two. A subtitle, a body text or a further headline of three words or more does not end on one word alone where a word can come down to it, or a size down to 0.75 allows it. Not everywhere: a further headline in strips (Postmodern) or chrome (Vaporwave) and the text of a tile or a De Stijl field, which fill their place by rules of their own, still can; and in Brutalist and Bauhaus, which Pedro keeps as they are, the first subtitle is as it was.

### 8.7 Parts

Every style is built as five parts behind one shared interface, from row R13 on:

| Part | What it decides |
|---|---|
| ground | What fills the canvas before anything else, and any pass that belongs to the surface (the copier pass, the sky) |
| layout | Where things go: boxes, transforms, depth |
| type | How each text level is set: face, case, size class, plates, tilt |
| graphics | Which graphics are drawn in the boxes layout gives them, with what parameters |
| palette | Roles and their light and dark forms |

- A style is a named set of five parts and nothing else. No part reads another part's internals; they meet only through the Scene.
- This is what the mix of 8.8 needs. It is required now because it is cheap while the styles are being finished and expensive afterwards.

### 8.8 Mix (experimental, Advanced only, row R18)

A cross of two styles: each part comes from one parent.

- `mix: { "b": "<style>", "parts": { "ground": "a"|"b"|null, ... } }`. A null part is decided by the layout stream, so each Shuffle is a different cross.
- Advanced, Style tab: Mix on or off, the second style, and a parent switch per part. Labelled Experimental. Not in Simple.
- The solver and invariants apply. A cross that cannot be drawn legally falls back to parent A's part for whichever part failed.
- A parent with dialects gives its parts in one dialect: parent A's is `pick.dialect`, parent B's is `mix.dialect` (null: the layout stream decides).
- Parents are the four first styles: Swiss, Postmodern, Brutalist, Vaporwave (six pairs). Tiles and the five phase 2 styles are not parents until pairs are chosen for them in phase 3 (11); the second-style picker does not list them.
- Each pair gets a tuning pass. A pair that only makes mud is switched off in a table in the data, with a line in the changelog saying why.

### 8.9 Photo (rows R14, R15)

One photo per design, chosen from the phone. It never leaves the phone. Tiles alone takes up to four from R39, one per photo module (8.12); everything below holds for each of them.

- Kept on the device (IndexedDB), scaled on import so its long edge is at most 5000 px, orientation corrected. The spec holds only its id.
- **Shuffle moves it.** The layout stream decides its role and crop: full-bleed ground; inside the graphic box; cut into a disc, column or band; tilted with the composition. Scale from fitting to 2.5 times, offset anywhere that keeps the box covered. Locking Layout holds role and crop.
- **Treatments,** picked by the graphic stream unless chosen: colour, monochrome, duotone (two palette roles), halftone, threshold, posterise (three to five palette colours), dither. Tiles adds an eighth, `tile` (8.12), offered in Tiles only. Each style lists the treatments it allows and its favourite. That list governs only the graphic stream's pick: a treatment picked by hand (the Treatment tiles, `photo.treatment`) may be any of the seven, except posterise on a palette of fewer than three colours, where it is not offered.
- Finishes and the copier pass apply to the photo like any graphic.
- **Text over a photo** sits on a plate or a scrim unless the measured contrast against the actual pixels behind it passes section 5.
- **It shows** (review R14 S1). Wherever it sits, at least 35% of the photo's box shows once text, plates and the graphics over it are drawn (read on the Scene: text, plates, fields and graphics on a plate cover it, an open graphic counts as half, the copier pass is a surface, not a cover; the smoke reads it on pixels). A placement that shows less tries the next placement of its role, then the next role from the layout stream; where none does (a role pinned in Advanced, or a page full of type) the placement that shows most is drawn. `ground` lies over every ground-layer item and every field or graphic that covers more than 80% of the canvas, and, as its second placement, over every field.
  - **A photo that Vaporwave's water hides lies in the water** (RS-16, 27 Dec 2026; waits for Pedro's eye). The water paints all of its box, so there it does not count as half open. Where a photo in the ground would pass the floor only by that half, read with what each graphic was measured to hide (`VP_HIDES`), it is a band across the page inside the water: over the water, under every body and its reflection, with water above and below it. The sky, the sun and the skyline are as in the design with no photo. The band has four places, tried in turn (`FIELD_BANDS`), then comes the next role, and the hidden ground last. Ground set by hand, or held by a locked Layout, stays the ground, also where it shows less than 35%; Band set by hand is this band where the search found it, and where a new graphic seed brings no water a held band is an ordinary one. Its key is `vapor.photo`, written with a new layout seed; a design made before has not got it, and its photo is where it was (tested).
  - **Neither edge of that photo is a cut** (RS-18, 27 Dec 2026; waits for Pedro's eye). The band goes over at both ends into rows of flat strokes, close together at the photo and loose further out; between them strokes are left out of the photo, so the water under it shows, and in some of these the water has the sun's light. No blur and no fade. The photo's share is read on this shape. The band has four places, each with its edges at seven heights (`SWELL_BANDS`, `SWELL_MOVES`); of those that show at least 0.925 of the most, the one whose photo is hidden least is taken. Its key is `vapor.swell`, written with a new layout seed; a design with `vapor.photo` alone has the straight band that it was made with (tested).
- Graphics still draw: a photo is one more graphic the combination rule of 8.0 can use, not a replacement for them.
- Print: a photo smaller than the export needs is drawn anyway; the export sheet says how many pixels it has against how many the size wants.

### 8.10 Logo (row R31)

Pedro, 28 Nov 2026: "in advanced mode we should add an option to upload logo if a brand wants to create a poster with a transparent logo", PNG and SVG, colours changeable after upload ("Lets say it's black or red and blue and I want it white").

- **One logo per design**, a transparent PNG or an SVG, chosen from the phone in Advanced (the Photo tab's Logo page, 10.3). Kept on the device beside the photo (IndexedDB); the spec holds its id. It never leaves the phone. A design that carries a logo draws it in Simple too; Simple has no logo control.
- **SVG is cleaned on import:** `script`, `foreignObject`, event attributes, `image` elements and every reference outside the file are removed; what is left is stored. It is drawn as vector at every size, so an A3 export is not a scaled bitmap. A PNG is drawn like a photo and the export sheet says how many pixels it has against what the size wants.
- **Colour, `logo.colour`:** `null` or `"original"` leaves it as uploaded. `{ "one": "<role>" }` paints every visible pixel in one colour, keeping its transparency: a palette role, or `white` or `black`. `{ "map": { "#rrggbb": "<role>" } }` maps each of the logo's own colours to a role, `white` or `black`. An SVG's colours are its fills and strokes; an SVG with a gradient or a pattern, and a PNG with more than four flat colours after its edges are set aside, offer Original and One colour only.
- **Place, `logo.place`:** `null` lets the layout stream place it in room the layout leaves; `corner` and `footer` pin it. **Size, `logo.size`:** `s`, `m`, `l`: its longer side 14%, 20% or 28% of the canvas width. These three figures are a first pick, moved on the sheet.
- **It is one more item in the Scene.** It stays inside the margins, overlaps no text box, and against what is behind it reaches 3:1 measured on pixels, or sits on a plate (9.2). Finishes and the copier pass apply to it. The layout is solved first; the logo takes room that is left and never moves a text box.
- Shuffle moves an unpinned logo with the layout seed and keeps the logo itself, as it keeps the photo (3).
- Recorded at review R31 (13 Dec 2026, the fixer's readings where the review asked for a line):
  - **The type seed may move the logo** (review R31 E1, the same exception as the photo's, review R12 E1). The logo keeps off the set text, whose quads the pairing changes, so a new type seed can block the spot it took or free an earlier one. The colour seed and the graphic seed never move it (a spot's preference reads fields and the photo, never a library graphic), so Layout locked holds it against New colours and New graphic but not always against New type. Bounded per style in `tests/logofix.test.ts` (`LOGO_TYPE_MOVES`: Swiss 4, Postmodern 16, Brutalist 2, Vaporwave 12 of 288 designs, Auto, Corner and Footer, measured on the stub at the fix); a test fails if a count grows past it.
  - **Smaller, then none** (review R31 S5). Where no spot has room at the size asked, 20%, 14%, 11% and 8% of the width are tried in turn (those under the size asked); 8% is the floor. Where none has room the logo is not drawn and the Logo page says "No room for the logo". Shuffle treats a draw whose logo finds no room as a repeat and draws again (at most the tries of 8.0's repeat rule), so only a design pinned by hand, or the rare draw whose every retry also has no room, loses it.
  - **The 3:1 rule, read on the Scene** (review R31 M4): where more than one colour lies behind the logo, a logo colour whose luminance lies between theirs counts as 1:1 (their blended edges pass through it), so the logo must be lighter or darker than everything behind it, as text over a photo must (8.9).
  - **Over the photo** (review R31 M7): the logo and its plate count as a cover in the photo's "It shows" share (8.9); a spot that takes the share under 35% of the photo's box, or under what it was without the logo where that was less, is not taken.
  - **What an SVG does not draw is said** (review R31 S3): text, masks, filters, markers, and a pattern (drawn in one grey). The Logo page names them: "Text in this SVG is not drawn: outline it first", else "Not drawn: …".
  - **In Tiles** (review R38 S2): the logo sits inside one tile, a colour tile at any size before any other tile; with the stream's counts a logo design always has a colour tile (8.12). `LOGO_TYPE_MOVES` for Tiles is 0 of 288 (14 Dec 2026, the stub).
  - **Limits** (review R31 S4): an SVG over 5 MB, nested deeper than 128 elements or drawing more than 50000 shapes, and any picture over 25 MB, is refused with "Too large for a logo" or "Nested too deep for a logo", not as a file it cannot read.

### 8.11 Japanese text (row R32)

Pedro, 28 Nov 2026: Latin type only, "and probably Japanese characters as well, because I also use that a lot". Other scripts are out.

- Any text layer may hold Japanese (kana, kanji, Japanese punctuation). A run of Japanese is set in a Japanese face paired with the design's own pairing; Latin runs keep the pairing's face.
- **Four voices**, each one free family on Google Fonts, taken for the tools from npm as in 6: a neutral gothic, a heavy display, a mincho, a rounded. Candidates, none measured or looked at: Noto Sans JP, Dela Gothic One, Shippori Mincho, M PLUS Rounded 1c. R32 checks each on npm (`type: google`), measures it, and may swap one with a changelog line. Each pairing names the voice it takes; a Swiss grotesque takes the gothic, a Brutalist display the heavy one.
- **Fetched only when needed.** A Japanese family is several megabytes. The web app fetches one only when a layer holds Japanese, with the 4 s rule of 6; none is in the core set. What the APK bundles is for the APK chat; R32 records each family's size on disk.
- **Line breaks** follow Japanese rules: no line starts with a closing bracket, a full stop, a comma, a long vowel mark or a small kana; none ends with an opening bracket. Text is measured and fitted as Latin is (9.2).
- **Vertical setting** is a layout option in Swiss and Brutalist for a title that is all Japanese: columns read top to bottom, right to left. Advanced, `layout.vertical`; the layout stream may pick it.
- **As built (R32, 16 Dec 2026).** The four candidates were kept: each is on npm as `@fontsource/<id>` with `type: google` (Noto Sans JP 5.3.2, Dela Gothic One 5.3.1, Shippori Mincho 5.3.1, M PLUS Rounded 1c 5.3.1). Weights set: gothic 400, 700, 900; heavy 400; mincho 400, 800; rounded 400, 800; a face takes its voice at the nearest weight. A voice is a fallback in the face's font list, so the browser sets each Japanese character in it and the rest in the pairing's face. A voice is served as about 120 slices by character; the app registers them all and loads only the slices that hold the design's characters (and the vertical forms of an all-Japanese title), with the 4 s wait. On disk (`tools/fetch_fonts.py --from npm`): Noto Sans JP 8,764,892 bytes, Dela Gothic One 1,500,480, Shippori Mincho 7,480,272, M PLUS Rounded 1c 3,156,052. The layout stream sets an all-Japanese title vertically about one design in two (a salted stream of the layout seed); a layout with no room for the columns in its first ten candidates sets it across, and Brutalist Raw's `clash` always does. Review fixes (17 Dec 2026): a vertical title is never under a quarter turn (a quarter turn the layout stream rolls gives way to none; one pinned in Advanced wins and the title is set across, `layout.vertical` inert); a line inside a run of Japanese ends at a typed space, a change of script, after Japanese punctuation or where hiragana gives way to kanji or katakana when one lies within its last three characters (`wrap`; Brutalist and Vaporwave weigh such breaks when they balance lines); a typed space does not free a NO_START or NO_END character; Brutalist sets a vertical title of four characters or fewer in one column where one fits, and its stretch keeps the gap between columns at least 1.5 times the gap down a column; small kana sit 0.1 em right and up of their cell in a column; the vertical forms are fetched only where the title is set vertically; Postmodern's tile title sets a Japanese run at the letter gap. When the Latin faces of a pairing have loaded and only its Japanese voice has not in 4 s (spec 6), the pairing asked for draws, its Japanese in whatever face the browser has, the note says "Japanese font offline", and the stage draws again when the voice arrives (the default pairing's voice would be missing as well, so swapping the pairing would not help).
- **New designs (RSTR-9, 25 Dec 2026; decided by the run, not by Pedro).** A title's units are whole words: a run up to a soft break, of any length, and `の` before `お` or `ご` ends one. The title takes the largest size, down to the least of its level, at which no line and no column cuts a unit; where that leaves a line of one or two letters, a size down to 0.85 of it that leaves none. A title whose columns would cut a word is set across, except where Vertical is picked by hand; in Swiss also where across is 1.4 times as large. Where the least size has no room, the word is cut as before. Postmodern and Vaporwave do not turn an all-Japanese title on its side (Postmodern's `title-side` gives way to `title-top`), except where Advanced picks it. Raw `clash` shows no Vertical control; with Japanese its huge word is the start of the title (its first words, three letters at least), so the title reads in its order.

### 8.12 Tiles (rows R38, R39)

The page is cut into flat-colour tiles and each tile holds one thing. Pedro, 6 Dec 2026, on five reference posters: "I love the juxtaposition of brutalist typography with block colors and monochrome photograph and illustration layered in. It's so modular and colorful and yet simple and somehow monotone." And: "something like this. That we can build to be modular, upload images for each module, assign text to each model, and define the number of modules and type of modules i want in the page, and the when i click shuffle, their order, size and color changes." What it is, where each part comes from and what was checked against this spec: `docs/design/tiles.md`. The target is `docs/design/refs/tiles-sketch.html`, the sketch he approved ("This is precisely it!", then "PERFECT" with the photo): open it and shuffle. It is a reference for behaviour, not code to port. There is no reference image; the first sheet of R38 is the first drawing (H13).

Not a prime style. One manner, no dialects. Five parts like every style (8.7).

**Modules.** A design is a list of modules, three to nine. A module is one of seven kinds:

| Kind | Holds | Comes from |
|---|---|---|
| `title` | A headline in the display face | Every headline layer that is on (8.6); the first is the lead |
| `statement` | Running text in the text serif | Every subhead, body, label and caption layer, at its level's size |
| `list` | Rows of key and value with a hairline between rows | A data layer of three pairs or more |
| `figure` | One or two values set very large, a hairline between two, the keys small beneath | A data layer of one or two pairs |
| `graphic` | One graphic of the style's list | `pick.modules.graphic` |
| `photo` | One photo (below) | `pick.modules.photo` |
| `colour` | Nothing: the tile's flat field | `pick.modules.colour` |

- **Text is assigned by the layers.** Each text layer that is on and has words is one module, so adding, removing and changing the level of a layer on the Text tab (8.6) is how a text module is added, removed or changed. Nothing else is needed to "assign text to a module".
- **`pick.modules`** counts the other three kinds: graphic 0 to 4, photo 0 to 4, colour 0 to 3. It is a setting (3): Shuffle keeps it. Where the text modules and these counts come to more than nine, colour modules are left out first, then graphic, then photo, and the control shows the counts drawn. Where they come to fewer than three, colour modules are added.
- **With `pick.modules` null** (Simple, and Advanced until a stepper is touched) the layout stream picks the counts so that the design has five to eight modules: one photo module if the design has a photo and none otherwise, one to three graphic modules, the rest colour. From R39, one photo module per photo the design holds (up to four), so a design with four photos switched to another style and back, which clears `pick.modules`, draws its four again.
- A photo module with no photo to draw is drawn as a graphic module.

**What Shuffle changes.** Order, size and colour, and nothing a module holds.
- The layout stream picks the tiling, which module sits in which tile, the title's size class and each photo's scale. Locking Layout holds all of it.
- The colour stream picks the palette and the field of each tile.
- The graphic stream picks the graphic of each graphic module with its parameters, and each photo's treatment where none is picked.
- The type stream picks the pairing.
- 9.3 holds: the colour seed and the type seed move no tile edge.

**Layout: the tiling.** The canvas is a grid of 6 columns by 6 rows (1:1), 8 (3:4 and A) or 10 (9:16). A tile is a rectangle of whole cells, at least 2 by 2. The tiles cover the canvas exactly: no gutter, no margin, no overlap (tested). With marks on, the whole tiling is drawn inside the strip the marks need (7.2). Eight layouts; each is a rule for the first cuts, and the rest of the page is then cut in two, again and again, along grid lines chosen by the layout stream, until there is a tile for every module:

| Layout | First cuts |
|---|---|
| `head` | The lead title across the full width at the top, 2 to 4 rows |
| `head-side` | The lead title over 4 columns at the top, a 2-column tile beside it, on either side |
| `foot` | As `head`, at the bottom |
| `band` | The lead title across the full width, with at least 2 rows above it and 2 below |
| `spine` | The lead title in a column of 2 or 3 columns (4 too in new designs) over the full height, set one word to a line |
| `columns` | `head`, then the rest in three columns of 2 cells, each cut across; two neighbours are merged into one of 4 where a module needs the width |
| `rows` | Full-width bands only, each whole or cut once into two |
| `mosaic` | No fixed cut: the page is cut freely and the lead title takes the largest tile |

- **The lead title's tile is at least as large as every other** (tested). Further titles take the next largest.
- **The lead title fills its tile** (new designs; Pedro, 25 Dec 2026: "Yes, but bigger titles"). The layout stream draws no small class; Advanced still has it. Of the tilings that give every text module its need, the first is taken whose lead title fills 0.4 of its tile or more on the stub measure (0.25 in a spine); where a layout has none, another layout is drawn, and where no layout has one, the tiling where it fills most. A layout picked by hand stays. So a spine is rare with a short title.
- **Each text module gets room for its words.** The layout reads the words, never the faces (9.3): a need in cells from the layer's level and its letter count on the stub measure. A tiling that cannot give every text module its need is rejected and the next is tried; where none can, the one that misses least is drawn and the layer that does not fit is flagged on its row (8.6). Text is never set below its minimum size and never drawn past its tile.
- **9:16:** text inside a tile keeps to the text zone of the format (3). Tiles that lie wholly in the story zones go to graphic, photo and colour modules where the design has them.
- **What 8.0 asks and Tiles does not do.** No tilt, no quarter turn, no bleed, no depth beyond field and content, no second graphic cut into the first, no oversize title: nothing crosses a tile's edge (Pedro, 6 Dec 2026: "Ignore the container overflow. I like the modules being self contained."). Its variety is the tiling. The floors of 8.0 that count things (layouts, graphics, palettes, pairings) bind it; the transform and combination rolls do not.

**Colour.**
- One field per tile from the palette's `fields` and its paper (5). **Two tiles that share an edge never share a field** (tested); tiles that meet only at a corner may. Paper takes at most a third of the tiles.
- **One ink.** Everything drawn on a field is in that field's text colour (5): type, rules, graphics, the dark end of a photo. No tint, no gradient, no second colour inside a tile.
- A photo module does not take a field whose text colour is `ground` in the light form, where another is free.
- At least 8 palettes, each with a light and a dark form written by hand. In the dark form the paper is the deep ground and ink is light. The first palette is the sketch's: yellow, pink, blue, orange, green, violet on cream with black. The fields of a palette sit close in lightness, the fields that take `ground` aside: that is what makes many hues read as one tone (`docs/design/tiles.md` 2); the data test is that the lightest and darkest of them differ by no more than 25 of 100 in L (OKLCH), a first figure, moved on the sheet.
- From R29 a palette of the library may serve Tiles (Any style on) when its completed roles give at least four fields that pass 5; otherwise it is not offered here. The paper counts as one of the four (5: it "counts as one more field"), so a library palette serves where its roles give three fields besides the paper in both forms (a choice recorded at review R38 M3).
- **Fields that both forms have** (review R38 E1). A library palette may complete four fields in one form and three in the other (33 of the 54 that serve Tiles, 14 Dec 2026); the tiles take only the fields both forms have, so a tile's field is a different colour from its neighbours' in either mode. Three fields and the paper always colour a tiling with the paper at most a third: the tiles that share an edge form a planar graph, four colours colour it, and the smallest of the four classes holds at most a quarter of the tiles. The search in the colour stream's order therefore always ends; it never gives two neighbours one field.

**Type.**
- A Tiles pairing is a condensed heavy grotesque for `display` and a text serif for `text`; `labels` if it has one is used for list keys. At least 8 pairings. Default: Anton with Instrument Serif, both in the core set (6). Candidates, from memory of Google Fonts and not checked: display League Gothic, Big Shoulders Display, Bebas Neue, Oswald, Antonio, Barlow Condensed, Sofia Sans Extra Condensed, Fjalla One, Archivo at its narrowest width; serif Newsreader, Source Serif 4, Fraunces, Literata, Libre Caslon Text, EB Garamond, Lora. R38 takes each from npm, measures it as R21 did and may swap or drop any with a changelog line.
- **The title** is upper case (`type.case` in Advanced: as typed, upper, lower), left, at the top of its tile, in one to four lines of one size, leading 0.88 to 0.95. It is scaled, not stretched: the largest size at which every line fits the tile inside its padding (size class normal), or 0.7 of that (small).
- **Padding** is a quarter of a cell's width on every side of every tile that holds text (45 px at 1080).
- **Statement** sizes at 1080: subhead 44 to 64 px, body 30 to 38, label and caption 24 to 28, left, at the top of the tile, a short rule under the first block where there are two. **List:** rows of key and value, 26 to 36 px. **Figure:** values 120 to 220 px. The minimum text size is 24 px at 1080 (9.2).
- **No text under its level's least size** (review R38 S1): a statement or a list whose words do not fit its tile at its least size is shortened there with an ellipsis and its layer flagged on its row (8.6); it is never set smaller. A figure whose values cannot be set at 120 px in its tile is set as a list. A figure's need in the layout is read with the type part's own geometry (columns, gaps, keys), so the layout gives a figure a tile it fits where one exists.
- Text never sits over a photo or a graphic: a tile holds one thing.

**Graphics.** One graphic per graphic module, centred in its tile with the padding above, drawn in the tile's text colour, line or flat. No plate, no cut-in, no word and no number in it: a label there would read as a fact (7.2).
- **Whole inside the padding** (review R38 S4, tested with no clip): no element is cut by the edge of the graphic's room. `quarter` takes a box of whole cells and `dots` one of whole screen steps (the step no larger than the room), each centred in the room; `rings` are centred and drawn out to the box's nearest side; `tri` is drawn as a row with no lean (its wedge, chevrons and tessellation run past their box); `crosshairs` end their arms at the box's sides. The parameters this fixes show no control.
- **Read at their extremes in a tile** (review bundle 13 M4, 16 Dec 2026): in a tile the accent and the ink are one colour, so `squares` fill only in the text colour and the field, and a count the stream drew is lowered until the narrowest inset is at least 2% of the box's short side; `loop` takes 0.85 to 1 of its room, and `disc` a satellite of 0.10 to 0.14 of the short side, so it reads as a part of the disc, not a bump; a `crosshairs` arm ends short of the next place a neighbouring mark can sit, so marks never touch; `network` leaves out a node it cannot place clear of the others (in every style), so nodes never merge. A value the stream drew is mapped into these ranges with the same draws; a value set by hand is clamped into them.
- Four graphics join the shared library, after the diagrams of the references: `network` (5 to 14 nodes of two or three sizes joined by straight or arced links, some dashed, inside a dotted ring or none), `loop` (a closed path with arrowheads: a circle, a figure of eight, or two discs joined by two arcs), `nest` (3 to 6 circles or squares one inside the other, touching at one side or concentric), `plot` (two axes and one curve: rising, a wave that climbs, a bell, steps).
- The style's list, 20: those four and `rings`, `arcs`, `rays`, `quarter`, `gradgrid`, `steps`, `squares`, `tri`, `moire`, `topo` (hairline, index and dashed renders only), `flow`, `lines`, `dots`, `disc`, `arrow`, `crosshairs`. The Elements filter of 8.0 applies. Two graphic modules of one design draw different graphics where the list allows.

**Photo.** Pedro, 6 Dec 2026: "upload a photo and make it black and white with color blend to background".
- A photo fills its tile edge to edge, cropped to cover it, and nothing is drawn over it, so the "It shows" rule of 8.9 always holds.
- **The `tile` treatment** is Tiles' favourite (six rolls in ten; the rest halftone, threshold and dither, each in the tile's text colour on its field; never colour unless picked by hand, 8.9). The photo is made grey with its contrast raised (a first figure: 1.35 about mid-grey), then its tones run between two colours: the darker of the tile's text colour and field at black, the lighter at white. On a light field that is ink multiplied onto the field, as in the sketch; on a deep field the picture stays a positive.
- **Focus.** `focus` is the point of the photo that must stay in view, 0 to 1 each way, the centre if unset. Whatever the tile's shape, the crop keeps the focus inside the middle half of the tile where the photo's size allows (tested). The layout stream picks a scale from covering to 1.6 times.
- **R38** draws the design's one photo (8.9) in the first photo module. **R39** adds up to three more (`photo.more`, 3), one per photo module in list order, each with its own treatment and focus, kept on the device as the first is. Other styles draw only the first and ignore the rest; they are kept when the style changes.
  - Built at R39 (the builder's readings): photo k goes in the k-th photo module in the plan's tile order; a module whose photo is not on this phone, or that has none, is drawn as a graphic module. Each further photo draws its treatment from a stream of its own off the graphic seed (the first draws as at R38); the treatment's parameters (`photo.screen`, `photo.level`, `photo.dot` …) are the design's and apply to every photo in that treatment; with more than one photo the control's caption says so ("Level · every threshold", review R39 M8; Pedro's call at H13). A style change clears the first photo's treatment (10.3) and keeps `more` whole, treatments and focus included; Shuffle with Graphic unlocked clears every photo's treatment. Removing the first photo moves the next into its place; in a style that shows one photo (and in Simple) the photo's hint says how many the design holds ("1 of 4"), so the next one is no surprise (review R39 M2; whether Remove there should clear the whole list instead is Pedro's call at H13). A repeated id in `more` and a fifth photo are dropped on load. The app decodes only the photos a design draws (every one in Tiles, the first elsewhere) and draws the Kept page one design at a time, releasing each one's photos once drawn (review R39 S1).

**Other layers.** Finishes and marks apply as to every style. A logo (8.10) sits inside one tile, a colour or paper tile where the design has one, and never across an edge. Japanese text (8.11) is set as elsewhere.
- **The logo's tile** (review R38 S2, tested). With a logo on this phone (8.10: one that is not draws as if there were none) and `pick.modules` null, the layout stream's counts always hold a colour module: where they hold none, one is added, and where that would make ten, a graphic module gives way. The logo tries every colour tile at every size (8.10: the size asked, then smaller) before any other tile; which tile is paper is the colour seed's, so paper is not preferred (9.3). Only where the design has no colour tile with room (counts picked with no colour module, nine modules taken by text and photos, a colour tile wholly in a 9:16 story zone) does the logo go in another tile, a text tile before a graphic or photo tile, keeping off its text; there the type seed may move it (9.3).

**Simple.** Tiles is one more style the moods may draw (10.4). Simple has no Modules control and shows one photo (the first; the others are kept). Until R39 Simple's Photo tab offered the seven treatments of 10.2, not Tile, on a Tiles design too (review R38 M10); from R39 it offers Tile there as well, as Advanced does.

**Proof of variety** (in place of 8.0's test on layout, transform and graphics, which a tiling does not have): in 60 consecutive shuffles of one module list in one format no two designs share the set of tile rectangles, the module in each tile and the palette; in 300, every layout, every graphic, every palette and every pairing appears, and no layout takes more than 25%.

**Left out, on purpose.** Engravings and any other figurative illustration (2). Content that crosses a tile edge. Locks per module, gutters and margins as a second manner: raised in the design chat, not asked for; Pedro rules after the first sheets (H13).

### 8.13 Bauhaus / New Typography (row R33)

Blocks, bars and the three basic forms; nothing centred. Two dialects in one style; the layout stream picks one (Dessau 55, Neue 45 in 100) unless `pick.dialect` is set (`dessau`, `neue`). The Look tab shows the Dialect control (Any, Dessau, Neue). Swiss (8.1) descends from this movement and Bauhaus must not read as a second Swiss: it has no column grid, its structure is heavy bars and forms, and it sets text a quarter turn.

**Every dialect**
- **Asymmetric.** No text line is centred, on the page or in its box (tested). Text is flush left; a label may be flush right against an axis (Neue `axis`).
- **Sans serif only.** A pairing is one or two sans-serif families.
- **Bars** are the layout's own geometry, not library graphics: `rect` items in ink or the accent, level or upright, 14 to 64 px thick at 1080 (Advanced `layout.bar`), one base weight per design and its double. A bar may bleed off one edge.
- One margin, 64 px at 1080 (Advanced `layout.margin`, 0.5 to 1.5 of it).
- Colour is flat: no blend, no `shade`. Graded grids are allowed (8.0).
- **Turned text.** On about one roll in four, one text item that is not the title (subtitle, caption or a label) is set a quarter turn, reading upward. There is no tilt and no quarter turn of the page (8.0): the diagonal is a layout (Dessau `diagonal`).
- Title size classes: Dessau normal and oversize, Neue small and normal.
- Graphics, 16: two new ones, `trio` and `elbow` (below), and `disc`, `rings`, `arcs`, `quarter`, `tri`, `squares`, `blocks`, `bars`, `rules`, `lines`, `steps`, `gradgrid`, `arrow`, `numeral`. A dialect lists the ones it allows. In the Elements families (8.0) `trio` is a shape and `elbow` a line.
- Photo: mono (the favourite), duotone in ink and accent, halftone, threshold. Japanese voice: gothic.
- Marks (7.2): rulers, crosshair, grid and brackets, as Swiss.

**Two graphics join the shared library**

| Graphic | What it draws | Ranges |
|---|---|---|
| `trio` | A circle, a square and a triangle together: in a row, stacked, overlapping or one inside the other; solid or in outline | The step between their sizes by a progression (8.0); the triangle's point up, down, left or right; overlap from none to half |
| `elbow` | Heavy bars meeting at right angles: an L, a T, a cross or a stair of two or three; a small square or disc may end an arm | Weight 0.03 to 0.2 of the box's short side; arm lengths by a progression; one or two roles |

**Dessau.** The workshop's print: bars, forms, lower case.
- **Lower case by rule:** every text item is set in lower case (Advanced `type.case`: lower, as typed, upper). A face with capitals only (Staatliches) shows capitals; that is accepted.
- Title in the display face at its heaviest, tracking tight (0 to -0.03 em), leading 0.9 to 1.0. Everything else at regular weight.
- **The forms take fixed colours:** the square is `accent`, the triangle `accent2`, the circle `accent3` (Kandinsky's pairing: red, yellow, blue on the style's first palette), in `trio` and wherever a layout draws one of the three alone. On a palette with fewer accents the completion rule of 5.1 fills them.
- Layouts. `bars`: two or three bars, at least one level and one upright, cross or meet off centre and divide the page into three to five unequal fields; the title stands on the main level bar or hangs under it, the other layers sit in the smallest field, and the largest free field takes a graphic or stays empty. `forms`: one `trio`, its box 60 to 95% of the page width, bleeding off up to two edges; the text block in the corner the forms leave free. `diagonal`: the whole composition, bars, forms and text, turned 45 degrees either way about the centre of the page; a bar on the diagonal carries the title along it, a form stands at one or both of its ends, the other layers run at text size along the same angle; every text item stays on the canvas (9.2, rule 1). `column`: one upright bar the full height of the page, 0.12 to 0.3 of the width in from the left or the right, with the title set a quarter turn along it, reading upward (the one layout that turns the title); the other layers level in the wide field, flush to the bar; a graphic at the head or foot of the wide field.
- Graphics: `trio`, `elbow`, `disc`, `rings`, `arcs`, `quarter`, `tri`, `squares`, `blocks`, `bars`, `steps`, `gradgrid`. Cut-ins as 8.0.

**Neue.** The New Typography: the order of the text is the design.
- Ground, ink and one accent; `accent2` and `accent3` are not used. The accent is on one thing: a rule, a bar, a disc or the title.
- **Two sizes and two weights:** the title's size and the text size (0.024 to 0.03 of the width); bold and regular. Title as typed, or upper case on about one roll in four (the type stream; Advanced `type.case`).
- **Bare ground** is at least 30% of the page (tested on the Scene; a photo counts as covered).
- Layouts. `axis`: one upright axis a third of the width in from either side; the title starts on it, flush left; the info labels and the caption sit on its other side, flush right against it; one accent rule or disc. `rule`: one heavy rule across at 0.3 to 0.7 of the height, bleeding off one edge and stopping short of the other; the title stands on it, the other layers hang under it at text size, and everything above the title is bare. `list`: the data layer leads: each pair a row, a heavy rule over the first and hairlines between, the label at the left and every value on one tab; the title small and bold at the head or large at the foot; with no data layer it gives way to `rule`. `typophoto`: a picture box, a disc or a rectangle 40 to 70% of the width and off centre, holding the photo, or a graphic where the design has no photo, with one accent bar or disc over its edge; the type beside and under it, flush to its edge; with no photo and an empty Elements list it gives way to `axis`.
- Graphics: `rules`, `bars`, `elbow`, `lines`, `disc`, `blocks`, `steps`, `squares`, `arrow`, `numeral`. The quiet dialect: a second graphic is cut in about three rolls in ten, never a third (an exception to 8.0).

**Type.** Pairings, 11 candidates: `bh-archivo-black` (Archivo Black with Inter Tight, labels DM Mono; the default, core only), `bh-jost`, `bh-josefin` (Josefin Sans), `bh-spartan` (League Spartan), `bh-outfit`, `bh-poppins`, `bh-kumbh` (Kumbh Sans), `bh-franklin` (Libre Franklin), `bh-work` (Work Sans), each one family at its heaviest and at 400; `bh-comfortaa` (Comfortaa 700 with Jost 400); `bh-staatliches` (Staatliches with Jost 400).

**Levels (8.6).** Headline: the title rule of the dialect. Subhead: the text face, regular, 1.4 to 2 times text size (Neue: text size, bold). Body and label: the shared placer, on a plate of ground. Caption: text size, tracked 0.08 em. Data: label and value pairs in a column, the label in the `labels` face where the pairing has one.

**Proof.** The tests of 8.0 count both dialects, and each dialect alone passes the 60-shuffle test. Moods (10.4): Dessau joins Geometric; Neue joins Clean and Text only.

### 8.14 De Stijl (row R34)

Black bars, horizontal and vertical, divide the page into rectangles; a few are red, yellow or blue, most are white. One manner, no dialects. The lattice is the layout, as the tiling is in Tiles (8.12), and De Stijl must not read as a second Tiles: it has bars between its fields, most of its page is white, a field may hold nothing, and its colours are three.

**The lattice.**
- **Bars** are the layout's own geometry: `rect` items in ink, one weight per design, 10 to 28 px at 1080 (Advanced `layout.bar`). A bar runs level or upright from one edge of the page to the other, or stops at a crossing with another bar. A design has 2 to 7 bars and 4 to 12 fields.
- **Right angles only.** Every bar, field, graphic and text item is level or upright: no tilt, no quarter turn of the page, no curve (tested on the Scene: every item's angle is 0 or 90 degrees, and no graphic of a round kind is drawn). The one exception is the lattice inside the `counter` layout.
- **No symmetry.** A lattice whose bars are their own mirror image, left to right or top to bottom, is rejected and drawn again (tested).
- **Fields.** Each field is ground, grey, or one of the three accents. Grey is ground mixed with ink (78 to 22) and is mixed again from edited roles (5). The layout stream decides which fields are colour fields, which are grey and which hold what; the colour stream decides only which accent each colour field takes, and the palette. So the colour seed moves no box (9.3).
- **Mostly white.** One to four colour fields; none larger than a fifth of the page; colour covers at most 35% of the page and ground at least 40%; at most two grey fields (tested). Two fields that share a bar never have the same accent (tested).
- With marks on, the lattice is drawn inside the strip the marks need (7.2), as the tiling of 8.12 is.

**Layouts.** Eight, each a rule for the first bars; the layout stream then adds bars along free positions until the design has a field for everything it holds.

| Layout | First bars |
|---|---|
| `lattice` | Two to four bars each way, some stopping at a crossing; the title in the largest ground field |
| `cross` | One bar across and one down, both full length, crossing off centre; one or two of the four fields cut again |
| `corner` | One ground field takes about two thirds of the page from a corner; short bars and colour fields crowd the two far edges |
| `column` | Two upright bars make a narrow column at the left or the right, cut across into colour and grey fields; the text in the wide field, which one or two level bars divide |
| `band` | Level bars make three to five bands whose depths step by a progression (8.0); one band is cut by short upright bars into colour fields; the title in the deepest band |
| `frame` | A bar near each of the four edges, each a different distance in, none meeting the next at a corner; colour fields in two of the corners; the text inside |
| `open` | No lattice: the page is ground, and two to four boxes clear of the text hold the `planes` graphic, separate rectangles that never touch (van der Leck's manner) |
| `counter` | A square panel, framed by bars, holds a lattice turned 45 degrees and cut by the panel's edges; every text layer stays level in the fields beside the panel |

- **Room for the words.** The layout reads the words, never the faces (9.3): a need per text layer from its level and its letter count on the stub measure, as Tiles does (8.12). A lattice that cannot give every layer a ground or grey field with room is rejected and the next is tried; where none can, the one that misses least is drawn and the layer is flagged on its row (8.6).
- **9:16:** text sits only in fields inside the text zone (3). Fields wholly in the story zones take colour, grey or a graphic.
- **What 8.0 asks and De Stijl does not do:** no tilt, no quarter turn, no depth, no bleed, no second graphic cut into the first. A field holds one thing, and nothing overlaps (the movement's planes do not cut one another, `destijl.md` 1).

**Type.**
- A pairing is a square-built display face and a grotesque for text. Title in the display face, **upper case by rule**, flush left at the top of its field, one to four lines, the largest size that fits inside the field's padding (1.5 bar weights, at least 24 px at 1080). In a field more than twice as tall as it is wide, the title may be set a quarter turn, reading upward.
- A title may take a colour field only where "Text on a colour" (8, the phase 2 rules) is met with no plate. Every other layer sits in a ground or grey field, in the text face, as typed, flush left at the top.
- Pairings, 12 candidates: `ds-silkscreen` (Silkscreen with Inter Tight; the default, core only), `ds-tiny5` (Tiny5 with Work Sans), `ds-jersey` (Jersey 10 with Public Sans), `ds-pixelify` (Pixelify Sans 700 with Inter), `ds-tektur`, `ds-oxanium`, `ds-chakra` (Chakra Petch), `ds-rajdhani`, `ds-teko` (each one family, heavy and regular), `ds-squada` (Squada One with Archivo), `ds-unica` (Unica One with Work Sans), `ds-big-shoulders` (Big Shoulders Display 900 with Archivo). None is van Doesburg's alphabet (`destijl.md` 4).
- **Levels (8.6).** Headline: the title rule. Subhead: 1.4 to 2 times text size, bold. Body, label and caption: text size (0.024 to 0.03 of the width), each in a field of its own or under the layer before it in the same field. Data: rows of label and value with a hairline in ink between rows.

**Graphics.** A graphic takes one whole ground or grey field, inside the padding, in ink and the accents. A design draws none to three, each in its own field: the second and third graphic of 8.0 are separate fields, not cut-ins.
- Two graphics join the shared library:

| Graphic | What it draws | Ranges |
|---|---|---|
| `partition` | A box cut by bars into rectangles, some filled: the lattice in small | 2 to 6 bars; bar weight 0.01 to 0.06 of the box; one to three fields filled, in one to three roles |
| `planes` | Separate rectangles and short bars, level and upright, that never touch; sizes by a progression (8.0) | 4 to 14 pieces; the gap between two at least a quarter of the smaller one's short side; ink and one to three roles |

- The style's list, 12: those two and `bars`, `blocks`, `rules`, `lines`, `steps`, `squares`, `grid`, `cells`, `gradgrid`, `checker`. Each is held to right angles: lines and steps at 0 or 90 degrees, squares nested and not turned, the graded grid in squares or bars. The parameters this fixes show no control. In the Elements families (8.0) `partition` and `planes` are shapes.
- Photo: it fills one field, cropped to cover it, with nothing over it; mono (the favourite), duotone, halftone, threshold. A photo field is left out of the shares above and counts as an accent for the neighbour rule. Logo (8.10): inside one ground or grey field, never across a bar. Japanese voice: gothic.
- Marks (7.2): status cells, micro labels and the underline bar; no slashes, crosshair or brackets.

**Colour.** `accent`, `accent2` and `accent3` are the three primaries on the style's own palettes; three of the eight leave one out and put a grey in its role (`destijl.md` 5). A library palette (Any style, 5.1) is completed by the rule of 5.1 and drawn as it comes.

**Advanced.** `layout.bar`; `layout.colours` (how many colour fields, 1 to 4); the layout picker; no transform, margin, columns or cut-in control.

**Proof of variety** (in place of 8.0's test on transform and cut-ins): in 60 consecutive shuffles in one format no two designs share the layout, the set of bars, the kind of every field and the palette; in 300, every layout, graphic, palette and pairing appears, and no layout takes more than 25%. Moods (10.4): Geometric.

**As built** (R34, 25 Dec 2026; readings of the rules above, for Pedro to veto).
- `open` has no bar, so `layout.bar` is not shown there. Its colour fields are one to four free rectangles on the page; they, the boxes of `planes` (two to four, one graphic in several places) and the text never touch. The rule on mirror images reads these boxes.
- **Three accents that differ.** A palette of the library can have fewer than three colours that are apart from each other, from the page and from the bars. The places left take greys mixed from ground and ink, as three of the style's own palettes have a grey in a role. A palette whose ink only just reads on its ground takes a lighter grey field.
- A grey accent counts as a grey field, and where the palette allows it one colour field at least is no grey.
- One photo has no equal, so the rule on neighbours asks nothing more of it.
- "Share a bar" is read strictly: two fields that lie along the same bar, on either side of it and at any distance.
- The shares are of the page without the photo's field. The bars count as neither colour nor ground. What a graphic colours is counted with the fields, on an estimate in the plan, and read on pixels in the smoke run: colour on 34% of a page at most, ground on 41% at least (160 designs, 25 Dec 2026).
- A graphic stands in a field of at most a fifth of the page, as a colour field does: a solid graphic in a larger one took the page over.
- `grid` and `checker` are drawn level in this style, with no perspective and no glow; `blocks` has no disc, `gradgrid` is of squares or bars, `squares` are nested.
- The accents of a graphic are the graphic stream's. Yellow is the first pick only where it shows on its field.
- Marks: the status cells and the micro labels stand in the strip round the lattice; the underline bar is the one mark inside it, under a level title. The card with cut corners is not drawn.
- **Titles.** The pitch of the lines follows the height of the face's capitals (1.24 to 1.3 of it), for they are 0.54 em in Jersey 10 and 0.8 in Big Shoulders. A long word that no field holds at 74 px goes to the field that holds it largest. The subhead stays under 0.7 of the title, so with a very long word it is smaller than 1.4 times the text.
- `frame`: of two opposite margins the larger is about 1.6 times the smaller or more. A lattice is its own mirror image where every bar has a twin within 4.5% of the page.
- `open`: the planes of one page have one scale and one grid, eight to about sixteen pieces in all, and stand off the page's edge. No rectangle is under 3% of the page's width on its short side; a piece with no room is left out.
- Strokes in a graphic (`lines`, `bars`, `rules`, `steps`) keep a fifth of their pitch free or more, and are not all in ink. `gradgrid` has three steps, the least half of the most, so no cell is lost. A grey accent comes last in a graphic.
- Light and Dark of a palette of the library can give a field another accent, where the two forms have other greys (6 of 385 palettes, review R34 N9). No box moves.
- `counter`: the panel's bars have the weight of the design's.
- With a logo in the design, one ground field is kept for it. The photo's crop is moved by hand (scale, across, down); it has no role.

**The second draw** (RSTR-8, 25 Dec 2026, after Pedro saw the first sheet).
- **Faces by weight.** The type seed draws a pairing by its `share` in `pairings.json`, in 100: Big Shoulders 22, Teko 18, Squada One 16, Rajdhani 12, Unica One 8 (it is thin beside the bars), Oxanium 6, Chakra Petch 4, Tektur 4, and 2.5 for each of the four pixel faces. So a pixel face is in one design of ten, and the condensed, straight-sided faces lead. No font came or went; the default, which draws where no font is loaded, is still Silkscreen.
- **Its own colours under a mood.** With a mood set, the colour seed draws from the style's own eight at every energy, and the five proposed palettes are five of the eight: Simple shows red, yellow and blue. It is the exception to 5.1 and 10.4. A palette picked, or held by Colour locked or New layout, stays (9.3), so a library palette can still come to this style. Energy has no other colours to bring here, so it takes no picked palette away. A kept design that gets a new energy still draws from the library.
- **The lattice** avoids empty paper under the title's text over 13% of the page where another cut has less, but not at the cost of the title's size. This chooses between lattices of the layout drawn, never another layout. A subhead of three words or more is set smaller, down to the text size, before it stands one word to a line.
- **Bars stand whole** (RS-3, 26 Dec 2026). The graphic `bars` fills its box from edge to edge, two bars or more, and no edge cuts one, so its widths keep the progression of 8.0 (tested). Its key is `destijl.graphic`; a design made before has not got it.
- **A count set by hand stays** (RS-16, 27 Dec 2026). The columns of the graded grid that a hand set are drawn as set. In a field too low for a whole row of them the cells are as high as the field, from its left edge (tested). Its key is `destijl.count`, written with a new graphic seed; a design made before has not got it.
- **A kept design keeps its look.** `destijl.layout`, `destijl.colour`, `destijl.type`, `destijl.graphic` and `destijl.count` in the params say which seed draws the second way (`DS_SECOND`, `markDraws`). Each is written with a new seed, or when a design becomes De Stijl. A design with none is drawn as on 25 Dec 2026, equal to the byte (tested).

### 8.15 Constructivist (row R35)

One fixed angle, the wedge and the circle, red and black on paper, capitals in two sizes. One manner, no dialects.

**The angle.**
- The layout stream picks one angle per design: 15, 30, 45 or 60 degrees (weights 20, 30, 30, 20), leaning either way (Advanced `layout.angle`). Every slanted bar, field, graphic and text line of the design is on that angle or square to it; everything else is level or upright (tested on the Scene).
- This is not the tilt of 8.0, which turns the whole page 9 to 14 degrees: here level things stay level beside slanted ones. The style has no tilt and no quarter turn of the page.
- Bars, wedges and fields bleed off the canvas. No text item does (9.2, rule 1).

**Type.**
- **Upper case by rule,** every level but body text.
- **Two sizes that clash.** A title of two words or more is split in two at a word break the layout stream picks; one part is set 1.6 to 2.4 times the size of the other. A one-word title is one size. Each line is scaled whole to its measure or its bar; nothing is stretched one way (that is Brutalist Heavy's, 8.3).
- A title line is ink on ground, or reversed out of a bar (ground on ink, or on the accent where "Text on a colour" is met). At most one line takes the accent as its own colour, and only where it meets the large-text rule of 5.
- Subtitle: the text face, bold, tracked 0.06 em, in a bar or under a heavy rule. Info: a level table at the foot, a heavy rule over each row, the label small and tracked, the value bold. Caption: small, tracked 0.1 em, level, or a quarter turn up an edge on about one roll in three.
- Pairings, 11 candidates, each a heavy condensed display face: `cv-anton` (Anton with Inter Tight; the default, core only), `cv-oswald`, `cv-bebas` (Bebas Neue with Work Sans), `cv-league` (League Gothic with Public Sans), `cv-fjalla` (Fjalla One with Archivo), `cv-staatliches` (Staatliches with Jost), `cv-russo` (Russo One with Golos Text), `cv-roboto-c` (Roboto Condensed 900 and 400), `cv-big-shoulders` (Big Shoulders Display 900 with Archivo), `cv-archivo-xc` (Archivo ExtraCondensed 900 with Archivo), `cv-passion` (Passion One 900 with Work Sans).
- **Levels (8.6).** Headline: the title rule; a second headline is a second block on the same angle. Subhead and data as above. Body and label: the shared placer, level, on a plate of ground. Japanese voice: heavy.

**Layouts.** Eight. In the first five the title runs along the angle; in the last three it is level.

| Layout | What it is |
|---|---|
| `wedge` | A huge wedge in the accent drives from one edge into a disc or ring; the title along the wedge's upper side; info level at the foot |
| `diagonal` | One cut on the angle splits the page into two fields, ground and ink or accent; the title along the cut, the other layers level in the lower field |
| `fan` | A disc at one side, holding the photo or a graphic, and a wedge-shaped field opening from it; the title's lines in the field, growing toward its wide end |
| `bars` | Three to five heavy bars on the angle, ink and accent in turn, bleeding off both sides; one title line reversed out of each; info level at the foot |
| `cross` | Two bars, one on the angle and one square to it, cross off centre; the title in one arm, the subtitle in the other, a disc at the crossing |
| `tower` | Level: a stack of blocks, bars and one disc piled up the page with `struts` between them; the title in the blocks |
| `poster` | Level: heavy rules at the head and the foot, the title between them in its two sizes, one disc with the photo or a graphic, an arrow |
| `corner` | Level text in one corner; `rays` or `struts` on the angle grow from the opposite corner |

- Title size classes: normal and oversize. Depth, bleed and cut-ins as 8.0.

**Graphics.**
- Two graphics join the shared library:

| Graphic | What it draws | Ranges |
|---|---|---|
| `wedge` | A wedge and a disc or ring: the point inside the circle, touching it or short of it | The point's angle 10 to 40 degrees; the wedge 0.5 to 3 times the disc's diameter long; its direction on the angular module (8.0); solid or ring |
| `struts` | Straight members joined at nodes into an open frame: a mast, a tripod or a truss, with cross-braces; a small disc or square may sit on a node | 3 to 9 members, one to three of them thick beams; every member on the module; weight from hairline to 0.06 of the box |

- The style's list, 14: those two and `disc`, `rings`, `arcs`, `rays`, `tri`, `bars`, `lines`, `blocks`, `steps`, `arrow`, `hazard`, `dots`. A graphic with an angle takes the design's angle. In the Elements families (8.0) `wedge` is a shape and `struts` a line.
- Photo: duotone in ink and accent (the favourite), mono, halftone, threshold; cut into a disc, a band on the angle or a box.
- Marks (7.2): slashes, brackets, rulers and micro labels.

**Colour.** Ground is the paper, ink the black, the accent the loud colour (a red on six of the eight palettes, `constructivist.md` 5); `accent2` on one shape at most.

**Advanced.** `layout.angle` (15, 30, 45, 60, each way), `layout.size`, `layout.split` (where the title is split), the layout picker, the graphic controls of 10.3.

**Proof.** The tests of 8.0, with the angle in the place of the transform. Moods (10.4): Geometric. Not Raw: these are flat lithographs, and Raw is the photocopy (`constructivist.md` 6).

**As built** (R35, row RS-6, 27 Dec 2026; readings of the rules above, for Pedro to veto).
- **The foot.** Subtitle and caption stand at the left of the foot, the table at the right, on one margin of 64 px all round. Where bars or fields run behind them they get a flat field of their own, in paper or ink, across the page; it cuts the composition off as a second sheet would. In 9:16 the composition goes on under a field that is seen as one; a field in the colour of the page runs to the end of the page, so no shape comes back under it as a loose piece.
- **The wedge stands on its upper side:** that side lies on the design's angle and the title stands on it, so only the lower side leaves the angle, by the wedge's own point (15 to 26 degrees). In `fan` the field opens square to the angle and the rows of the title lie on it.
- **The two sizes.** The large part is the one the seed picks; a part with twice the letters of the other is always the small one. Each part may stand on several lines of one size. Large and small are as large as the room lets them be, so their ratio is anywhere from 1.6 to 2.4.
- **A further headline** is a block at the foot, level, in the same face, case and two sizes, but small: beside a title of half the page there is no second place on the angle. Rule 8.6 (0.8 to 1.25 of the lead) does not bind it. Every other further layer stands at the foot too.
- **The caption** stands up the right edge of the foot on one design in three to four, where the layers beside it are deep enough to carry it on three lines.
- **The subtitle** is in a bar of its own in `bars`, and in the second arm in `cross` where that arm holds it; else at the foot.
- **Graphics.** The disc of five layouts is plain, a ring, or holds the library graphic or the photo. In a disc stand only strokes, rings, dots, triangles and struts: a block, a step, an arrow or a wedge cut by a circle is a broken shape, and one of them was a mouth. A second graphic is cut in where the first has a page of its own (`diagonal`, `bars`, `corner`) with room; a disc holds one. So fewer designs than 8.0's six in ten have a cut-in.
- **`accent2`** is on the disc of `cross` alone. The arrow is left out where the Elements filter has no arrow; a layout whose own forms the filter leaves out is not drawn.
- **The photo** fills the disc where the layout has one; else it is a box, a disc or a band in the design's frame. It has no role on the whole page and no level column.
- **Under a mood** the palette comes from the whole library, as for every style but De Stijl (10.4).
- The measured bounds of 9.3 over 288 designs: the photo 0, the logo 0 (`PHOTO_TYPE_MOVES`, `LOGO_TYPE_MOVES`): the logo keeps off the rooms that the text was given (`Scene.rooms`), which no face changes.
- No real poster could be opened in the session that built it (the picture hosts are closed there): the means are those of `constructivist.md`, with its sources.

### 8.16 Art Deco (row R36)

Symmetry on a centre axis: sunburst, stepped forms, chevrons, tall capitals set wide, a metal on a deep colour. One manner, no dialects. Every layout belongs to the centred family, which this row builds.

**The centred family.** New at R36, built as a shared piece (`src/engine/parts/shared/centred.ts`) so a later style or a Mix pair can use it. Until now every style set text from a side (8.1: "Never centred"); Vaporwave centres its title alone (8.4).
- **The axis** is the upright line at half the width of the page.
- **Text.** Every line of every text item is centred on the axis: the centre of the line's ink lies within 2 px of it at 1080 (tested). A block of lines breaks so that no line is under 0.45 of the longest (where the words allow).
- **Graphics are mirrored.** A library graphic is made symmetrical by the painter: it draws the part of the graphic's box left of the axis and then the same pixels reflected to the right (`mirror: true` on the item). So every graphic of the library can serve, whatever its seed draws. A graphic's box is centred on the axis, or the graphic is one of a pair whose boxes are each other's reflection (tested on the Scene).
- **On pixels:** a design drawn Clean with its text off, marks off, and no photo or logo has a left half equal to its right half reflected, in at least 99.5% of pixels within 8 levels of 255 (tested in smoke).
- **What is not mirrored:** the letters themselves, the inside of a photo and the inside of a logo. Their boxes are centred.
- **No transform:** no tilt and no quarter turn of the page or of any item. With energy Wild (10.4), twice nothing is nothing.
- A finish (7.1) lies over the page and is not mirrored.

**Frame and ornament.** The layout's own geometry, not library graphics.
- A frame one margin (56 px at 1080) in from the edges: none, one line, two lines (a hairline inside a heavier one), or two lines with stepped corners (Advanced `layout.frame`).
- Ornaments between text layers: a diamond, three chevrons, or a short rule with a dot, each centred, in ink or the accent. They belong to the text block and move with it.

**Type.**
- **Upper case by rule** for the title, the subtitle, the labels and the caption. Body text as typed.
- Title tracked 0.06 to 0.30 em (Advanced `type.track`), in one to four lines. Two shapes (the type stream; Advanced `type.shape`): `centred`, every line at the same tracking; `measure`, every line tracked out to the width of the widest, where that needs no more than 0.30 em, else that line stays at 0.30 em. Size classes: normal, and oversize, where the title spans the frame.
- Subtitle in the text face, tracked 0.2 em. Info: one line per pair, the label small and tracked, then the value, a small diamond between them. Caption small and tracked at the foot.
- Pairings, 14 candidates: `ad-anton` (Anton with Instrument Serif; the default, core only), `ad-limelight` (Limelight with Josefin Sans), `ad-poiret` (Poiret One with Josefin Sans), `ad-gruppo` (Gruppo with Raleway), `ad-julius` (Julius Sans One with Jost), `ad-federo` (Federo with Tenor Sans), `ad-cinzel` (Cinzel 700 with Raleway), `ad-marcellus` (Marcellus with Jost), `ad-forum` (Forum with Tenor Sans), `ad-italiana` (Italiana with Raleway), `ad-bodoni` (Bodoni Moda 800 with Josefin Sans), `ad-abril` (Abril Fatface with Raleway), `ad-monoton` (Monoton with Josefin Sans), `ad-sixcaps` (Six Caps with Josefin Sans). The three hairline faces may be dropped by measurement (`artdeco.md` 4).
- **Levels (8.6).** Headline: the title rule; a second headline is a second centred block. Subhead and data as above. Body and label: centred lines on a plate of ground, by the centred family's setter, not the shared placer (which sets from a side). Japanese voice: mincho.

**Layouts.** Eight, all in the centred family.

| Layout | What it is |
|---|---|
| `sunrise` | A sunburst, `rays` as a fan with its centre on the axis at 0.55 to 0.7 of the height, fills the page above it; the title on a band or plate across it or beneath it; info at the foot |
| `marquee` | Type first: a frame, the title in the middle third at oversize, rules and ornaments between the layers, one small graphic on the axis or none |
| `tower` | A `ziggurat` rises on the axis from the foot to 0.5 to 0.8 of the height; the title in a band across it or over it |
| `medallion` | A disc, ring or octagon on the axis in the upper half holds a graphic or the photo; the title beneath; a pair of fans in the lower corners |
| `arch` | A panel with a round or stepped head, on the axis, holds the photo or a graphic; the title beneath it; a pair of stepped bars at its sides |
| `chevrons` | Chevrons stacked on the axis fill the page from head to foot; the title on a framed plate over them |
| `fan` | A field of `scallop` in the lower half, the title in a band across the middle, a pair of quarter fans in the upper corners |
| `pylons` | Two stepped columns the height of the page, one at each side; between them the layers in one stack with ornaments between |

**Graphics.**
- Three graphics join the shared library:

| Graphic | What it draws | Ranges |
|---|---|---|
| `scallop` | Rows of overlapping half discs or of concentric arcs, each row set half a step across from the last: fish-scale | 3 to 14 across; one to five arcs in a scale; line weight from hairline to solid |
| `ziggurat` | A stepped form: setbacks rising to a top step, steps by a progression (8.0); solid, in outline, or with upright lines inside | 3 to 9 steps; the top step 0.08 to 0.4 of the base; rising or hanging |
| `zigzag` | Rows of zigzag line, or one row as a band | Pitch and height from fine to a few huge teeth; weight from hairline to slab; 1 to 20 rows |

- The style's list, 14: those three and `rays`, `tri`, `steps`, `arcs`, `rings`, `disc`, `lines`, `quarter`, `squares`, `gradgrid`, `bars`. Every one is drawn mirrored. Cut-ins as 8.0, each on the axis. `shade` is not listed: a metal is a flat colour here, not a blend. In the Elements families (8.0) `scallop` is a circle, `ziggurat` a shape and `zigzag` a line.
- Photo: in a panel on the axis (an arch, a disc, an octagon or a rectangle), cropped to cover it; duotone in ink and accent (the favourite), mono, posterise, colour.
- Logo (8.10): on the axis. `corner` reads as the head of the page and `footer` as the foot.
- Marks (7.2): in mirrored pairs or on the axis: brackets in the four corners, one micro label centred at the foot; at full, the title's underline bar centred.

**Colour.** Ground, ink, `accent` and `accent2`; on six of the eight palettes one of the two is a metal, gold or silver. The gold is under 3:1 on the light grounds, so in the light form it is for shapes, frames and ornaments, and for type only where "Text on a colour" is met (`artdeco.md` 5).

**Advanced.** `layout.frame`, `type.track`, `type.shape`, `layout.size`, the layout picker, the graphic controls of 10.3. No transform control.

**Proof of variety** (8.0, with the frame in the place of the transform): in 60 consecutive shuffles no two designs share layout, frame, first graphic, second graphic and palette. Moods (10.4): Geometric.

**As built** (R36, row RS-7, 27 Dec 2026; readings of the rules above, for Pedro to veto).
- **Words stand on clear ground.** No layout sets them over a graphic: under each lies the page, a flat band across the page, or the plate of `chevrons`, which hides what is behind it (tested). So `sunrise`, `tower`, `arch` and `fan` set the title beside the form; one in two of `sunrise`, `tower`, `medallion`, `arch` and `fan` sets it out of a band in ink or accent.
- **The grid.** The frame stands 56 px in on every side; art and words keep one distance from it. With a frame the art stays inside it; without one it runs off the page. `marquee` is drawn with a frame, but where Advanced says None.
- **The words are one block:** title, one ornament, subtitle, pairs, in the middle of their room, the caption at its foot. One kind of ornament a design, one place. The band, the ornament and the diamond of a pair move with the words; the frame and the graphics do not (9.3).
- **The title in the accent** on one design in two, where the accent has 3:1 on the page and the title is 60 px or more. A gold on a light ground has not.
- **A tracking that makes the words small gives way** to 0.06 em, where Advanced set none; the lines may then be more than four.
- **Pairs too long for one line** stand on two: the label, then the value.
- **Graphics.** Each place has its own list: `rays` lead in `sunrise`, `ziggurat` in `tower`, `tri` in `chevrons`, `scallop` in `fan`. A graphic picked by hand goes to any. Their ranges are held: few parts, even, centred. A second graphic is cut in as a disc on the axis, by the seed only in `medallion` and `arch` (about one in four of those), by hand in every layout but `pylons`; fewer than 8.0's six in ten, for few parts. Only round and even graphics go in that disc.
- **The corner fans** are quarter discs of rays or arcs. In `medallion` they are drawn where there is no further layer and not in 9:16.
- **The photo** fills a panel on the axis: a disc, an octagon, an arch, a stepped arch or a rectangle by the layout; in `chevrons` it takes the place of the chevrons. It has a crop and no role, as in De Stijl.
- **The logo** has a room of its own at the head or the foot of the words, and the words and the art give way to it. So no face moves it. Where a page has no room for all, the logo is set smaller first, then the art. A square page with a photo and a logo has no ornament and a smaller subtitle and title; the photo is at the least 0.17 of the page wide there.
- **Marks:** brackets in the four corners of the margin and one label on the axis under the frame; at full, the bar under the title too, and no card.
- **A further headline** is small, centred, at the foot of the words, as in 8.15; body and label go through the shared placer, which centres them for this style.
- **Pairings:** eleven. The three hairline faces are dropped by measurement (`design/pairings.md`).
- The measured bounds of 9.3: the photo 0, the logo 0.
- No real poster could be opened in the session that built it (the picture hosts are closed there): the means are those of `artdeco.md` and of the written descriptions that it names.

### 8.17 Punk / Zine (row R37)

Scissors, glue and a photocopier: a title cut letter by letter from print, or scrawled; everything else typed; one colour, or a fluorescent sheet. One manner, no dialects. It takes the copier pass and the found graphics of Postmodern's photocopy dialect (8.2). That dialect stays in Postmodern until Pedro rules (H11); what separates the two while both exist is in `punkzine.md` 2.

**Ground.** Paper, and the copier pass of 8.2 as part of the style, over everything including type: grain, dust, streaks, dark edges, raised contrast. The contrast rule of 5 is checked before the pass, and the pass never takes a text item under 3:1 (tested, as 7.1). On this style Grunge is a second, lighter copy (7.1).

**The title: two letterings.** The type stream picks one from those the layout allows (ransom six rolls in ten where both are allowed; Advanced `type.lettering`).
- **`ransom`.** Every letter is cut from print: its own face, from the pairing's `cut` list of six families, no two neighbours alike; its own size, 0.8 to 1.25 of the row's; its case as typed, or flipped on about one letter in four (Advanced `type.flip`, 0 to 0.5); its own scrap, a four-sided piece with its corners up to 6% out of square, turned up to 6 degrees either way, in paper, ink or the spot colour. The letter takes whichever of ink and paper meets the rule of 5 on its scrap, so a title is readable by construction. Rows: one to five, each scaled to fill 70 to 100% of the measure; a word space is at least 0.35 of the row's size.
- The scraps and letters of a title all belong to the title item, as Vaporwave's echoes do (8.4). Two neighbouring scraps may overlap by up to 15% of the narrower one's width; no scrap covers any part of another letter's ink (tested). No letter leaves the canvas: rule 1 of 9.2 has no waiver here, unlike photocopy's run-off.
- **`scrawl`.** The pairing's display face, a marker, a stencil or a sprayed face, upper case, the largest size that fits, each line turned up to 3 degrees either way; on about one roll in two a `scribble` stroke underlines the last line, clear of its ink.
- Jitter is asked for here (8.0 allows it only where a style asks).

**Other text.** The pairing's `text` face, a typewriter.
- Subtitle: typed, upper case, on a strip of paper with a `tape` at one end. Body and label: typed, as typed, in a column on paper. Info: one typed row per pair, the label, a row of dots, the value. Caption: typed, small, level, or a quarter turn up an edge on about one roll in three.
- Every text item sits on its own scrap, strip or plate of paper, ink or spot. So the graphics need not keep off the type, and the type seed moves none of them (9.3).
- **Levels (8.6).** Headline: the lettering; a second headline takes the other lettering where the layout allows both. The rest as above. Japanese voice: heavy.
- Pairings, 12 candidates. Each names a `display` face (for `scrawl`), a `text` face and six `cut` faces. `pk-core` (display Anton; text DM Mono; cut Anton, Archivo Black, Instrument Serif, Bricolage Grotesque, Unbounded, DM Mono; the default, core only); `pk-marker` (Permanent Marker; Special Elite); `pk-rocksalt` (Rock Salt; Cutive Mono); `pk-grace` (Covered By Your Grace; Courier Prime); `pk-gochi` (Gochi Hand; Special Elite); `pk-reenie` (Reenie Beanie; Cutive Mono); `pk-sedgwick` (Sedgwick Ave Display; Space Mono); `pk-stardos` (Stardos Stencil 700; Courier Prime); `pk-allerta` (Allerta Stencil; Special Elite); `pk-blackops` (Black Ops One; Cutive Mono); `pk-saira` (Saira Stencil One; Cousine); `pk-spray` (Rubik Spray Paint; Courier Prime). Each of the eleven takes its six `cut` faces from this pool, already in `pairings.json`, so that the six differ in kind (a fat face, a slab, a heavy grotesque, a condensed face, a serif, a typewriter): Anton, Archivo Black, Abril Fatface, Alfa Slab One, Bowlby One, Ultra, Playfair Display, Libre Baskerville, League Gothic, Oswald, Rubik Mono One, Courier Prime, Tinos, Cousine, Space Mono. A ransom title waits for all six (6: the 4 s rule).

**Layouts.** Eight. Each names the letterings it allows.

| Layout | Lettering | What it is |
|---|---|---|
| `flyer` | Either | The title in the top third; a picture box in the middle (the photo, or `scraps`), taped and turned up to 4 degrees; the info typed on a strip at the foot |
| `sleeve` | Ransom | One flat field over the whole page, the spot colour (or the sheet itself on a fluorescent palette); the title in two blocks, the first half of its words at the head and the rest at the foot; the other layers on one strip between |
| `page` | Scrawl | A fanzine page: the head scrawled across the top over a thick rule, two typed columns under it holding the other layers in reading order, a picture box with a thick border in one column |
| `torn` | Either | A `torn` edge splits the page at 0.35 to 0.65 of its height: one part ink, the other paper; the title on the ink, the rest typed on the paper |
| `strips` | Either | Each title word on its own torn strip, the strips stepping down the page, each turned 2 to 7 degrees, over a full-bleed picture or the found graphics; the other layers on a label at the foot |
| `blackmail` | Ransom | The title's letters fill the page in three to five rows, a 24 px margin; every other layer in one typed block on a plate in a corner |
| `collage` | Either | Three to five `scraps` and the picture, scattered and taped; the title over the largest clear area; the typed text on a strip |
| `banner` | Scrawl | One band of ink or spot across the page, up to 8 degrees off level, the title reversed out of it; found graphics above and below; the info typed at the foot |

- Transform: the tilt of 8.0 on about one roll in six, except in `page` and `blackmail`. No quarter turn.
- Title size classes: normal and oversize (`blackmail` is always oversize).

**Graphics.** Four to six found graphics under everything, as photocopy lays them (8.2); that takes the place of 8.0's cut-ins. The first and second drawn are the first and second graphic of the variety test.
- Two graphics join the shared library:

| Graphic | What it draws | Ranges |
|---|---|---|
| `scraps` | Pieces of cut or torn paper, overlapping, some with a `tape` at a corner; each a flat tint, ink, the spot, or a coarse halftone | 2 to 6 pieces; size 0.15 to 0.6 of the box; edges cut straight or torn |
| `spray` | One stencilled shape (disc, bar, cross, block or arrow) with overspray past its edge and up to three drips | Overspray 4 to 12% of the size; density from thin to solid; ink or spot |

- The style's list, 12: those two and the ten of photocopy's found set, `dots` (the halftone disc), `slab`, `scribble`, `tape`, `xmarks`, `topo` (faint contours), `lines`, `torn`, `register`, `redact`. No crossing-out, redacted bar or scribble is drawn over a text item (9.2, rule 3). In the Elements families (8.0) `scraps` and `spray` fall under More with the other found graphics.
- Photo: threshold (the favourite), halftone, dither, mono; as a taped scrap, or full-bleed under `strips`. Text over a photo is on its scrap or strip.
- Marks (7.2): all.

**Colour.** Ground is the paper, ink the toner, the accent the spot colour (on Xerox it equals ink: no spot), `accent2` a second spot or a grey. Two of the eight palettes are a fluorescent sheet with black on it (`punkzine.md` 5).

**Advanced.** `type.lettering` (ransom, scrawl), `type.flip`, `layout.transform` (none, tilt), `layout.size`, the layout picker, the Elements switches.

**Proof.** The tests of 8.0. Moods (10.4): Raw.

**As built** (R37, row RS-8, 28 Dec 2026; readings of the rules above, for Pedro to veto).
- **Apart from Postmodern.** The row asks that the two do not look like one style. So Punk is few, large, flat pieces on one margin, not many small ones scattered: one picture on a print of its own, one small thing beside it at the most. This takes the place of "four to six found graphics". Of the ten found graphics it keeps `dots`, `lines`, `torn`, `tape`, `scribble` and `redact`; `topo`, `xmarks`, `register` and `slab` stay Postmodern's, and `burst`, `arrow`, `hazard` and `disc` of the library take their places, so the list is twelve. No word has a halo, a ghost or a slice, no strips step across, nothing is turned a quarter, and the copier leaves no dark edge.
- **The sheet and the paper.** Each palette has a `paper` beside its ground: what is cut out is lighter than the sheet that it lies on. The light grounds are a step darker than in `punkzine.md` 5 for that, and the two reds were moved until small type is read on them. The dark form is a black sheet with pale scraps and one loud colour. A palette of the library has no paper: in its light form it is the ground, more than half way to white, in its dark form the ink.
- **Case.** A ransom title is set in capitals, one letter in four in lower case (the V&A writes the flyer of 1977 "SeX PiSTOLS"), not "as typed". `type.flip` is that share.
- **Scraps** take paper, toner and spot in turn, so that no two neighbours are alike (tested in every palette; where two of the three are one colour, as on Xerox, the others alone). On a black sheet the toner is the sheet's own colour, and such a letter stands on the sheet with no edge round it. On toner a letter is now and then in the spot. A capital I is cut from a face with serifs: without them it is a bare bar. A small mark is cut with the room of a letter round it. A word whose script joins its letters (Arabic, Hebrew, the scripts of India) is one cutting, and a title that is read from the right has its first word there (tested).
- **Rows.** A word is cut in two only where it is longer than 13 letters, or in `blackmail` where the page asks for more rows than there are words. A title may take up to nine rows where five would leave its letters under 60 px; with more typed line breaks than that the last are cut, and its row says so. `blackmail` has three rows or more, on a square page two.
- **The typed words are one block** on one left edge: the subtitle on strips, the data on one slip with a row of dots, the caption on a slip. The caption is always level. Tape holds the pictures, not the strips.
- **The scrawled title** lies straight on a flat sheet with nothing under it (tested), or on strips; it is not underlined by a scribble.
- **Tilt.** 4 to 7 degrees, less than 8.0's 9 to 14, to keep away from Postmodern's tilt and quarter turn. A page with a logo or with layers beyond the four slots is level, for both have a level room of their own.
- **The photo** takes the print of the picture; in `strips` and `blackmail` it fills the page. It has a crop and no role, as in De Stijl.
- **The logo** has a room of its own on the left margin at the head or the foot, and gives way in size before the page does.
- **A further headline** takes the lettering of the first, not the other one, so that a design with no ransom title fetches no cut face; it stands small at the foot, as in 8.15 and 8.16.
- **`scraps` is named `cutouts`:** Vaporwave's second draw has a graphic `scraps` already.
- **Pairings:** twelve; Cutive Mono is left out for its hairlines (`design/pairings.md`).
- The measured bounds of 9.3: the photo 0, the logo 0.
- No picture of a flyer or a fanzine could be opened in the session that built it, nor the essays themselves: the hosts are closed there. The means are those of `punkzine.md` and of what a search tells of its sources.

## 9. Proof

### 9.1 Scripts

- `npm run gate` (B4, 22 Dec 2026): what a chat runs on a change. From the changed files it picks the unit tests and the smoke parts they can break and runs them at small seed counts. Every count in this section is the full one, which the nightly runs; a share over many seeds is read there only.
- `npm run check`: types, unit tests (seeded generator, palette contrast maths, spec migration, stream independence on a stub measure), build.
- `npm run smoke`: headless Chrome on the built app. Walks every tab in both modes at 360 x 640 and 412 x 915, taps Shuffle, exports, and runs 9.2 and 9.3.
- `npm run sheet`: contact sheets to `shots/`: per style, 12 designs across the four formats, in light and dark, plus one sheet per finish. Also saves every screen of the app.

### 9.2 Invariants, checked on the Scene

For every style x format x mode, over 200 seed sets, with short, typical and long text (title of 1 word, 3 words, 8 words; every slot on, and each slot alone):

1. No text item leaves the canvas or, in 9:16, enters the story zones. One waiver: the title in Brutalist's `cropped` layout, within the limits of 8.3.
2. No two text items overlap.
3. No graphic is drawn over a text item (a plate under text is fine).
4. Every text item meets the contrast rule of section 5.
5. No text item is below its style's minimum size.
6. The export is a JPEG, PNG or WebP of exactly the format's pixels.

Any failure prints the spec that caused it, so it can be opened in the app.

### 9.3 Determinism

- The same spec drawn twice gives identical pixels.
- Changing only the colour seed leaves every box in the Scene where it was. The same for the type seed against graphics, and the graphic seed against text boxes.
- Known exceptions to the type seed against graphics, each bounded per style by a test that fails past its count: the photo's "It shows" placement (review R12 E1; accepted as an exception on 25 Dec 2026 by the restructure run, item 022, with the limit that `PHOTO_TYPE_MOVES` in `tests/proof.test.ts` holds: of the designs that test reads, 12 in Brutalist, 2 in Swiss, Postmodern and Vaporwave, 0 in Tiles, Bauhaus, De Stijl, Constructivist, Art Deco and Punk) and the logo's spot (recorded in 8.10 at review R31 E1, `LOGO_TYPE_MOVES`). In Tiles the logo's spot moves with the type seed only where the design has no colour tile with room for it (8.12, review R38 S2); with the stream's counts that bound is 0.
- Under a mood the layout seed changes no palette (10.4, R30). Known exception (review R39 S3, 10.4): with the colour seed's first palette one that does not serve Tiles, a layout seed that draws Tiles or leaves it changes the palette. It never happens to a held palette: a Shuffle with Colour locked and New layout pin the palette first, and a pinned palette that does not serve Tiles keeps the mood off Tiles (`runMoodIndependence` counts the unpinned cases as `tilesSwaps` and fails on any move of a pinned one). Pedro rules on this reading at H13.

### 9.4 Variety, photo, export

- The three variety tests of 8.0, per style.
- Photo: with a test photo, 9.2 passes in every role and treatment; text over the photo passes contrast measured on pixels (tested); the same spec and photo give identical pixels (tested).
- Finishes (R19), at strength 1 over 100 seeds per style, against Clean on the same design. Grain: the mean change in brightness is at least 9 levels of 255 over the seeds and at least 7 on every one. Grunge: at least 14; and in the middle 60% of the page (by width and by height) at least 6% of pixels change by more than 24 levels, and that share is at least half the share in the rest of the page. VHS: outside the held text, at least 1.8 times what the R7 build gives on the same seeds. Every finish: the guard puts back fewer than 5% of text items. The four thresholds were set on 27 Nov 2026 from R7's code (its Grain is noise of up to 16 levels, a mean of about 5), not from a measurement: the R19 builder measures the R7 build first, and where a figure here is under 1.5 times that measurement the figure is raised to 1.5 times and the change recorded. R19 measured the R7 build (commit e41f8ef, `tests/fixtures/finish-r7.json`) and raised five figures, so the bars are: Grain at least 9.62 on Swiss (R7 6.42), 9.23 on Postmodern (6.15), 9.08 on Brutalist (6.05) and 9.80 on Vaporwave (6.53), 7 on every seed unchanged; Grunge at least 14.43 on Swiss (9.62), 14 on the other three (R7 8.87, 9.05, 9.26, all under 14 / 1.5). VHS's bar is relative and was not raised. The guard's limit is per style and per finish. No exception: until R20 Vaporwave under Grain and Grunge was held to measured figures (16 and 20 of 286 text items, its chrome title's cells reading 3.00 to 3.40 on Clean); R20 runs the chrome outline inside the contours under those finishes, only in the cells that need it (8.4, review R20 E1), and with the real fonts the guard puts back 5 and 9 of the 286 (Grain and Grunge, measured 20 Dec 2026 on the fixed build; the whole-title outline of the first R20 build gave 5 and 2 but drew another title), so every style and finish is held to 5%. What is measured: per finish and per style, the text items the guard puts back over the 100 R19 seeds, against all the text items of those designs. Grain's and Grunge's mean change is measured against a Clean render of the same Scene, the chrome title's inner cells included (review R20 S6), so a redrawn title is not counted as texture. The chrome title keeps at least 60% of its fill under both finishes, per title and in every cell its inner outline is drawn in, over the R19 seeds and every Vaporwave pairing in light and dark (smoke part `e3`).
- Dialects: every dialect of every style passes 9.2 alone, and 9.3 holds with the dialect left to the layout stream (the colour seed and the type seed move no box and change neither palette nor pairing when the dialect changes).
- Export: every size and file type gives a file of exactly the stated pixels (tested); the A3 print size completes in headless Chrome and its time and peak memory are recorded.
- Preview (R28): the full-size preview at 1x gives the same pixels as the export of that size (tested); zoomed, the design is drawn again at the zoomed size, not scaled from a smaller canvas (tested on a title edge).
- Palette library (R29): every palette of every shelf passes the contrast rule of 5 in both forms with its roles completed (tested); every tag holds at least 12 palettes (tested).
- Moods (R30): the same seeds, mood and energy give the same design (tested); the colour seed and the type seed move no box and the layout seed changes no palette, with a mood set (tested, as 9.3); Text only draws no graphic over 300 seeds (tested); no style, dialect or movement name is in Simple's DOM (tested).
- Logo (R31): 9.2 passes with a test logo in every style over 300 seeds; an SVG with a script draws with the script gone (tested); a two-colour logo set to one colour has pixels of that colour only wherever it is fully opaque (tested).
- Tiles (R38, R39): the tiles of every design cover the canvas exactly and none overlaps another (tested); nothing a module draws lies outside its tile (tested on the Scene, and on pixels for a photo); no two tiles that share an edge share a field (tested); the lead title's tile is at least as large as every other (tested); with `pick.modules` and the text layers held, 60 shuffles give 60 designs with the same count of each kind (tested); the variety tests in the form 8.12 gives them.
- Phase 2 styles (R33 to R37), each in its own row: the style passes 9.2 over 200 seeds in every format and mode, with and without a photo; 9.3 holds; the variety tests in the form its section gives; every palette passes the rule of 5 in both forms and every kept pairing draws with its real fonts. And per style: Bauhaus, no text line is centred, every Dessau text item is lower case, Neue keeps 30% of the page bare (8.13). De Stijl, every item is at 0 or 90 degrees, no lattice is its own mirror image, the colour and ground shares hold, no two fields on one bar share an accent (8.14). Constructivist, every slanted item is on the design's angle or square to it, and a title of two words or more has two sizes at least 1.6 apart (8.15). Art Deco, every text line is centred on the axis within 2 px, every graphic is mirrored or one of a mirrored pair, and the pixel test of the centred family passes (8.16). Punk / Zine, no scrap covers another letter's ink, no letter leaves the canvas, every ransom letter meets the rule of 5 on its scrap, and the copier pass takes no text item under 3:1 (8.17).
- Japanese (R32): mixed Latin and Japanese titles fit their boxes over 200 seeds in every format (tested); the line-break rule holds (tested); no Japanese font is requested for a design with no Japanese (tested).

### 9.5 What the scripts cannot say

Whether it looks good. The reviewer looks at the sheets and lists seeds that are legal but clumsy (dead space, a cramped title, a graphic that fights the text). Pedro has the last word.

## 10. Screens

### 10.1 The frame

Same on every tab, both modes, nothing scrolls:

1. **Header:** the wordmark, set in lower case as `rstr` (Pedro, 26 Nov 2026; the browser tab title too), the seed as a chip (tap copies it), Kept, the Simple/Advanced switch.
2. **Stage:** the design, as large as fits. From R28 an expand button, 48 px, sits on its bottom right corner in both modes (below).
3. **Format** (1:1, 3:4, 9:16, A) and, once motion exists, Still/Motion.
4. **Locks:** Layout, Colour, Graphic, Type. A locked facet survives Shuffle.
5. **Panel:** the current tab's controls, fixed height, page chips when they do not fit; a short last page keeps a full page's row height, room left at its foot (review bundle 7 M4).
6. **Action row:** Back, Shuffle (the big one), Keep, Export.
7. **Tab bar.**

- **Shuffle** makes new seeds for every unlocked facet and clears that facet's picks, except `pick.dialect`, which Shuffle keeps (spec 3).
- **Back** returns to the design before the last change; 30 steps are kept.
- **Keep** saves the spec to Kept. Kept is a sheet of thumbnails; tap opens one, hold deletes. The bin beside Close (Pedro, 24 Dec 2026) makes a tap delete, until it is tapped again or the sheet closes. Two tabs of the app share Kept: nothing kept in one is lost by the other, and only a deletion takes a design away (RSTR-3). The link Privacy in the title row of the sheet opens the privacy page, `privacy.html`, in a window of its own (PL-8; Google Play asks for a way to it inside the app).
- The current design, Back steps and Kept are saved on the phone and return on reload. Kept is of all tabs of the app; the design, its steps and the locks are of the tab: a tab that starts again beside the other one has its own; one that starts alone, or is new, has those that were saved last, and its own is one step back (RSTR-4).
- Controls at least 48 px. Text on a tile or button never wraps and never overflows: it shrinks to fit, then shortens.
- Look of the app: dark and quiet so the poster is the only colour on screen. `docs/design/refs/ui-*.jpg` is the reference. DM Sans only, bundled. Material Symbols outlined as SVG for icons. From R30 (Pedro, 28 Nov 2026: "The interface itself is all text, can't we have more icons to guide? In the bottom bar, options, etc"): every tab, every button of the action row and every option of a segmented row carries an icon; a label is never the only cue. A light line round a control shows that the keys are on it; it never comes after a tap (RSTR-3; Pedro can turn it round). Back, Keep and Export may be an icon alone, with an accessible name. A row whose options are names, Advanced's layouts and dialects, gives every option its control's icon, and the name is the cue; every other segmented row gives each option an icon of its own (review R30 S4, 12 Dec 2026; tested).

**A second theme (row HK-57)**

Pedro, 29 Dec 2026: "I update the app and both the standalone and hikite get the ui updated".

- The app is one, with one engine and one markup; a theme says where a part stands and how it looks. All that it can say, with the answer of rstr for each: `src/look.ts`. The theme of rstr is empty, and this section describes that page.
- `node tools/build.mjs --theme <folder> --out <folder> --name <name>` builds the app with another theme. The folder has `tokens.css`, `front/parts.css` and `style.css`, which take the place of `app.css`, and `front/theme.js`; a folder `public` is laid over the app's.
- A theme with a `key` has names of its own for all that is saved, so it never writes into what rstr saved.
- Where a theme has no place for Format, the formats of Export change the format of the design.
- A new control of the panel gets a name (`named` in `App.tsx`), a new name in the storage goes through `stored()`, and a rule that the page needs to work goes into `src/app/base.css`.

**The desktop layout (row DT-1)**

Pedro, 27 Dec 2026: "add desktop layouts for each app to the plan"; "The ux is the same always, the ui adapts".

- From 900 px wide and 600 px high (`DESK`, `src/app/desk.ts`; the same query in `app.css`). Under that the page is the phone's, to the pixel. The height keeps a phone on its side as it is (item 148).
- The poster stands on the left over the full height, always in view. The controls are one column on the right, 440 to 640 px wide, in the phone's order; the tabs alone move, from under everything to right over the panel that they change, for the eye and for the Tab key. 12 px at each side, between the two and above and below.
- The panel holds 4, 6, 8 or 10 rows on a page, by the height of the window; a row is 64 px at the most and the rest is free at the foot. All eight styles stand on one page.
- No text under 14 px, also where a label shrinks to fit: at 14 px it is shortened, and an option of two words takes two lines.
- Export and Kept open over the column, so the poster stays in sight and is not dimmed. Kept has two pictures to a row, three rows.
- What two fingers do in the preview, a mouse and the keys do too: the wheel zooms at the pointer (a trackpad's pinch too), a drag moves the picture, a drag sideways at 1x is Shuffle or Back; `+`, `-` and `0` zoom, the arrows move the picture, and at 1x the right one is Shuffle and the left one Back. Only the hint of the preview has other words there, as nobody can pinch with a mouse; a tablet has the phone's.
- No hover states here either. Proof: `node tests/front/desk.mjs`, run by `tests/desk.test.ts`; `plant` puts faults in it.

**Full-size preview (row R28)**

Pedro, 28 Nov 2026: "we need an option to make the image full size for preview".

- The expand button, or a tap on the design, opens the preview: the design alone on black, as large as the screen allows, with a close button at the top right and the zoom level at the top left. Close, Escape, or Android's back gesture, leaves it.
- Pinch zooms to 4x and a drag pans. At each zoom level the engine draws the visible part at that size from the spec, so type and grain are sharp. This is the one place a finger moves the picture; nothing else in the app scrolls.
- Not zoomed, a swipe left is Shuffle and a swipe right is Back, with the locks as set.
- `docs/design/refs/ui-p2-3-preview.jpg` is the reference.

**Export sheet (row R16 completes it)**

| Choice | Options |
|---|---|
| Formats | Any of 1:1, 3:4, 9:16, A; the current one is ticked |
| Size | 1x (1080 wide), 2x (2160), 3x (3240). For A also Print: A3 at 300 dpi, 3508 x 4961 px, which prints A4 and A5 too |
| Bleed | Print only: off, or 3 mm each side (3579 x 5032 px). Ground and bleeding graphics extend into it; text does not move |
| File | JPEG (quality 0.92), PNG, WebP |

- Save (download) and Share (the system share sheet with the files, shown only where the browser supports sharing files). A browser opens the share sheet only for about 5 s after a tap, so the files are made while the sheet is open, off the page, the smallest first, and thrown away when the design changes (RSTR-3). When a tap still comes too early for them, the sheet says "Files ready: tap Share again", and that tap shares them at once (RSTR-2). Names: `rstr-<seed>-<format>-<width>.<ext>`. In the Android app a small plugin does both (PL-20): Save writes the files into Downloads and the sheet says so; before Android 10 it opens the share sheet.
- Every size is drawn at that size from the spec, never scaled up from a smaller canvas. Finishes are generated at the export size so grain stays fine.
- **Big renders:** if a canvas of the asked size cannot be made on the device, the engine draws it in horizontal strips and joins them. If that fails too, the sheet says which sizes this phone cannot make and offers the largest that works. Never a silent smaller file.
- Colour is sRGB. The sheet says so beside Print, with one line: saturated colours print duller than they look on screen.
- Before R16 the sheet had formats, JPEG or PNG, at 1x.
- Built at R16. Print is A3 and takes the A format alone: ticking another format moves the size to 3x. The A3 trim is the 1080 x 1527 Scene drawn at 3508 x 4961 (3.248 across, 3.249 down). The bleed's 71 px each way are 35 on the left and top and 36 on the right and bottom, filled with the trim's own edge mirrored outward, so ground, graphics and finish run past the trim and nothing on it moves. Every size is the Scene drawn through a transform at that size, so finishes, the copier pass and a photo's treatment run on the export's own pixels. From 2x up, vector drawing is done in bands of 512 rows, because Chrome cuts a path where its drawing area ends and the cut edge can land up to a pixel off. A strip render keeps one band and draws one more above and below. Its strips are joined into one canvas where one of the size can be made (any file type), or written straight into a PNG where none can. JPEG and WebP need a canvas of the whole size: where none can be made, the sheet greys those sizes and says PNG may. The sheet's photo line gives the photo's pixels against the size it is drawn at in the file.

### 10.2 Simple

**From row R30, Simple is the five tabs below.** Pedro, 28 Nov 2026: "even the simple mode is too advanced because it still has the styles in it. I think probably the styles, like the classical styles, should go in the advanced, and in the simple mode we could go with like in the Groovebox, more of a vibey approach". And: "simple never says where a result came from"; "you either go simple or advanced. It's not meant for you to go from simple to advanced. It's just two different doors".

| Tab | Controls |
|---|---|
| Mood | Six mood tiles, each a small live render with its name; the energy row: Soft, Bold, Wild (10.4) |
| Text | As before |
| Photo | As before |
| Colour | Five proposed palettes as chips; **New palettes**; Light/Dark |
| Look | Finish, Marks, three reroll buttons: New layout, New graphic, New type |

- No style tile, no Dialect, no Elements page, and no style, dialect or movement name anywhere in Simple (tested, 9.4). They are in Advanced.
- **Proposed palettes.** The five chips are the palette the colour seed drew and the next four from the same draw. A tap on a chip sets `pick.palette`. **New palettes** makes a new colour seed and clears `pick.palette`: five new offers, and nothing else in the design moves (Pedro, 28 Nov 2026: "We need to be able to re shuffle color palettes if the offers are not to our liking in simple mode"). It replaces Look's New colours. Back steps through earlier offers. A design with no mood (a v3 design opened in Simple) is offered the palette its colour seed draws from the style's own list and the next four of the same stream (R30).
- The switch in the header still opens Advanced on the design in hand, which shows its real style. Opening Advanced leaves `pick.mood` set; choosing a style there clears it.
- `docs/design/refs/ui-p2-1-simple-mood.jpg` and `ui-p2-2-simple-colour.jpg` are the reference for layout. Pedro called the version without icons "Perfect!" and then asked for icons; the files are the version with icons, which he has seen and not judged. They are mock screens: the posters in them are earlier reference renders and the new icons are placeholders.

**Until R30** Simple is as first built: for zero-thinking use, four tabs.

| Tab | Controls |
|---|---|
| Style | The four styles as tiles, each tile a small live render, in the order Swiss, Brutalist, Postmodern, Vaporwave (27 Nov 2026) |
| Text | Slot or layer rows: name, field, on/off (from R17: add, remove, level) |
| Look | Light/Dark, Finish, Marks, Dialect where the style has one (Swiss, Brutalist, Postmodern), four reroll buttons: New layout, New colours, New graphic, New type, and a page of Elements family tiles (8.0, from R24); page chips if it does not fit one page |
| Photo (R14) | Add or change, Remove, Treatment tiles, New crop |

### 10.3 Advanced

Everything Simple has, plus the parameters. Seven tabs: Style, Layout, Graphic, Type, Colour, Text, Photo.

| Tab | Controls |
|---|---|
| Style | Style tiles, Finish with a strength dial, Marks with a picker of which marks are allowed, Light/Dark; second page: Mix (R18) |
| Layout | Layout picker (the style's layouts by name, those of the dialect drawn), Dialect (Brutalist: Any, Heavy, Raw, Neo), transform (none, tilt, quarter turn), margin (Swiss, Brutalist), columns (Swiss, Brutalist Raw `frames`), crop (Brutalist `cropped`), outline and shadow (Brutalist Neo), graphic share, title size class, axis column or tilt or horizon (whatever the style has), Setting (Vertical, Across: Swiss and Brutalist, an all-Japanese title only; `layout.vertical`, 8.11) |
| Graphic | First and second graphic pickers, how the second is cut in, density, scale, line weight, angle, progression and module where the graphic has them, Elements (every graphic of the style, on or off), New graphic |
| Type | Pairing picker, a person's own fonts (6.1), title case (as typed, upper, lower: Swiss, and Brutalist's Raw dialect), title weight where the family has it (Swiss, R21; each style for a person's own font, 6.1), line fill (Brutalist Heavy), underline (Brutalist Raw), tracking, size cap |
| Colour | Palette picker (from R29: a shelf filter, and an Any style switch: off, the style's own palettes; on, the whole library); the design's three to five colours, each editable for this design only |
| Text | Each slot or layer: field, on/off, position, and from R17 level, add, remove, reorder |
| Photo | Role, scale, offset, treatment and its parameters (duotone roles, halftone screen, threshold level); from R31 a second page, Logo: add or replace, remove, Colour (Original, One colour, By colour), the role tiles, Place (Auto, Corner, Footer), Size (S, M, L) (8.10; reference `refs/ui-p2-4-advanced-logo.jpg`) |

- **Tiles (R38, R39).** The Layout tab shows the layout picker (the eight tilings), Modules (three steppers: Graphic, Photo, Colour, each with its count; the line under them says how many modules the design has with its text layers, of 9) and title size (small, normal). The steppers and the line come first, so the line shares a page with the Colour stepper at both phone sizes (review R38 S3). New layout sits at the end of the line's row, so no page holds it alone (review bundle 13 M7). A stepper shows the count of its kind after the rule on nine (8.12); a photo module with no photo to draw counts as a photo module there, though it is drawn as a graphic module, because it is the slot a photo goes in (review R38 M2, tested); no transform, margin, columns or graphic share. The Graphic tab has no second-graphic picker and no cut-in. The Type tab has the pairing and title case. From R39 the Photo tab shows one slot per photo module, up to four: add or replace, remove, treatment, and Focus (the point of the photo that must stay in view: a tap, a drag or the arrow keys, RSTR-3; the pad is two rows tall, so the photo in it is not a 48 px stamp, review bundle 13 M5). The nine treatments are one choice: their three rows stand on one page of the Photo tab, in Simple too; a screen under 760 px high has pages of two rows, so there they go over two pages (RS-12).
- **The phase 2 styles (R33 to R37).** The Style tab lists each once built, after Tiles. Controls come from the parts' parameter lists as for every style; the keys each row adds: Bauhaus `layout.bar` (14 to 64 px at 1080), `layout.margin`, `type.case` (lower, as typed, upper), and the Dialect control (Any, Dessau, Neue) on the Look tab and first on the Layout tab; De Stijl `layout.bar` (10 to 28 px), `layout.colours` (1 to 4), no transform, margin, columns or cut-in control; Constructivist `layout.angle` (15, 30, 45, 60 degrees, each way), `layout.split`; Art Deco `layout.frame` (none, line, double, stepped), `type.track` (0.06 to 0.30 em), `type.shape` (centred, measure), no transform control; Punk / Zine `type.lettering` (ransom, scrawl), `type.flip` (0 to 0.5), `layout.transform` (none, tilt). `layout.*` belongs to the Layout facet and `type.*` to Type, as in the list below.
- Every Advanced control writes a `pick` or a `params` value. A value set by hand survives Shuffle only if its facet is locked; otherwise Shuffle clears it.
- A style shows only the controls it has. Controls are generated from the parts' parameter lists, not written per style.
- Built at R10. Keys: `layout.transform`, `layout.size`, Swiss `layout.axis` and `layout.flag` (where the layout reads them), Swiss `layout.share` (the graphic's share in graphic-above and graphic-below, 0.6 to 1 of the style's own; Brutalist's band is set by its size class, 8.3), Vaporwave `layout.horizon` (with a horizon, 0.56 to 0.64 of the height), Postmodern's dialect; `pick.motif` (the first graphic), Vaporwave `vapor.first`, `vapor.second`, `vapor.extras`, `graphics.cut`, Swiss and Brutalist `graphics.second` and `graphics.cutShape` (the first cut-in's graphic and its shape; picking one cuts one in), and `g.<graphic>.<param>` for each graphic the design draws (a Tune stepper picks whose); `pick.pairing` by full name, `type.case` (Swiss), `type.track` (the title's tracking: Swiss -0.06 to 0.04 em; from R20 Brutalist Heavy -0.04 to 0.08, Postmodern ice cream strips -0.08 to 0.12 (not a title on letter tiles, not photocopy), Vaporwave's chrome -0.04 to 0.04 (-0.06 at the low end until RSTR-9, 25 Dec 2026, item 040; a design kept there is drawn there: it can join letters in a face whose letters already touch at 0 or are set tight: Monoton and Playfair at -0.06 run the letters of a word into one another and nearly close the word space, "ANDNOISE" on `shots/tracking.jpg`; legal, since 9.2 reads boxes per item, not letters; kept for Pedro to veto, review R20 M6, Playfair from review bundle 15 M3); each range passes 9.2 at both ends over 200 seeds in every format with every pairing's real fonts and drops no design to the fallback), `type.cap` (0.6 to 1, every style whose type reads the size cap: not Brutalist), the Paper edge (photocopy); `pick.palette` and `pick.colours`; `text.<slot>.pos` (Swiss, Postmodern); `finish.<name>.strength` and `marks.no.<kind>` (which marks are allowed); from R15 `photo.treatment` and the treatment's parameters `photo.duo` (the two roles), `photo.contrast` (mono), `photo.screen` and `photo.angle` (halftone), `photo.level` (threshold), `photo.levels` (posterise) and `photo.dot` (dither), each offered for the treatment drawn. Facets: `layout.*` and the positions are Layout's, `g.*`, `graphics.*`, `vapor.*`, `photo.treatment` and the `photo.*` treatment parameters Graphic's (the photo's role, scale and offset are Layout's), and a style change clears the treatment and its parameters, `type.*` and the Paper edge Type's, the colours Colour's. The finish strength and the marks allowed belong to no facet: Shuffle keeps them, as it keeps the finish and the marks (spec 3). A choice of up to four options is a row of segments with Auto first; a longer one is a stepper, which shows what the design draws while it is unset. A control is shown only on a design it changes: a part names the ones its design ignores, and the size class and size cap, whose effect hangs on how the text fits, are tried with the fonts in use. A transform a layout's rules refuse is not offered there. Open items of this table are in Carried (`docs/BACKLOG.md`).
- Built at R27. New keys: `layout.outline` (Brutalist Neo, the outline weight, 6 to 12 px at 1080) and `layout.shadow` (Neo, the shadow's offset, 10 to 28 px), `type.underline` (Brutalist Raw: on, off; not offered in `clash`); `layout.cols` is offered in Raw's `frames` (2, 3, 4) and `layout.size` in Raw (normal, oversize). Raw offers the transforms none and quarter turn, Neo none and tilt. `pick.dialect` is the Dialect control of the Look tab (8.3), shown first in Advanced's Layout tab for Brutalist too; it belongs to no facet (3).
- Settled 27 Nov 2026, from Carried R10 (from R10). **Margin:** Advanced may move the margin in Swiss and Brutalist, `layout.margin`, 0.5 to 1.5 of the style's own (36 to 108 px and 24 to 72 px at 1080), with its 9.2 test; Postmodern and Vaporwave have no single margin and get no control. **Title case:** (Postmodern and Vaporwave have `type.case` too since RSTR-9, 25 Dec 2026, item 013: unset, the case is the style's; in photocopy a picked case is every word's) the case belongs to the dialect. `type.case` is offered in Swiss (every dialect but Programme, which is lower case by rule) and in Brutalist's Raw dialect; Heavy and Neo are upper case by rule. Whether Postmodern and Vaporwave may be overridden stays open in Carried. **Title weight:** built at R21 for Swiss (6). New keys: `layout.margin`, `layout.cols` (Swiss: 4, 6, 8, 12), `layout.crop` (Brutalist `cropped`: the side; built at R26 with a second key, `layout.cropBy`, for the amount as a share of the limit), `type.fill` (Brutalist Heavy), `type.weight` (Swiss), `g.<graphic>.progression` and `g.<graphic>.module`. `pick.elements` and `pick.dialect` belong to no facet (3).

### 10.4 Moods and energy (row R30)

A mood is a recipe in data, `src/data/moods.ts`: weights over style and dialect, an Elements list, and weights over the layout transform. The layout stream draws from it (3). A recipe line may also name the layouts the layout stream draws from in its dialect; without a list, the dialect's own (review R30 S3). Adding a style later means adding it to recipes; no screen changes.

| Mood | Styles and dialects, weights | Elements | Draws |
|---|---|---|---|
| Clean | Swiss Zurich 50, Programme 30, Basel 20 | The style's own | Grid, air, one graphic or none |
| Geometric | Swiss Zurich 40, Now 20, Basel 20, Brutalist Heavy 20 | Lines, Dots, Circles, Shapes | Shapes carry the design |
| Text only | Brutalist Heavy 45 (layouts: title-top, title-bottom, table-first, split, boxed, title-up, slab, wall, repeat, cells), Swiss Zurich 40 (layouts: type-only, vertical, centred-low, centre, corner, bands, split), Brutalist Raw 15 | Empty: no graphic | Type and colour |
| Quirky | Postmodern ice cream 60, Brutalist Neo 40 | The style's own | Scattered shapes, odd colour |
| Raw | Postmodern photocopy 60, Brutalist Raw 25, Brutalist Heavy 15 | The style's own | Photocopy, tape, rough edges |
| Dreamy | Vaporwave 60, Swiss Now 40 | The style's own | Gradients, glow, a soft horizon |

| Energy | Palette tags the colour seed draws from (5.1) | Layout transform |
|---|---|---|
| Soft | pastel, muted | None |
| Bold | vibrant, mono | The style's own weights |
| Wild | fluoro, clash | Tilt and quarter turn at twice the style's own weights |

- The six names: Pedro named "simple, geometric, text only, quirky"; Clean stands for his "simple" (a mood called Simple inside a mode called Simple reads as a fault); Raw and Dreamy are the design chat's, so the photocopy and Vaporwave work has a door in Simple.
- **Text only draws no layout built round a graphic box** (review R30 S3, 12 Dec 2026): Zurich's `graphic-above`, `graphic-below`, `full-bleed`, `column` and `diagonal`, Programme's three and Heavy's `screen` are built round one; with no graphic its box stays empty (review R30: `full-bleed` and `graphic-above` left 60 to 70% of the page bare, `matrix` printed its cell numbers over an empty grid, `modules` kept a flat accent block). Its lines name their layouts (table); Programme left Text only, its 15 going to Zurich (25 to 40), since its manner is the cell series (tested on the Scene: no such layout in 300 designs).
- **Locks and Advanced under a mood** (review R30 M5, 12 Dec 2026). With a mood set and Layout unlocked, Shuffle and New layout draw the style, dialect and Elements again from the recipe (3), so a Dialect or Elements value set in Advanced lasts until the next Shuffle; Layout locked holds them. A Shuffle that draws a new style clears the pairing picked, as a style change does, even with Type locked: Type lock then holds the type seed only. This is the one exception to 10.1's "a locked facet survives Shuffle".
- **A mood and its energy never touch finish, marks, format, mode, the photo or the logo** (3): those stay the user's settings. Raw gets its photocopy from the styles it draws, not from a finish.
- The weights are a first pick; they are tuned on the sheets and are Pedro's call (H10). A style switched off, or not built yet, is left out and the rest are scaled up.
- A new design in Simple starts with mood Clean, energy Bold. A v3 design opened in Simple has no mood: the Mood tab shows none chosen and Shuffle keeps its style until one is tapped.
- Every mood works with a photo; Photo is a tab, not a mood.
- **Tiles joins two recipes at R39**, as the first paragraph of this section provides: Geometric at 20 and Quirky at 20, the other weights of those two moods scaled down in proportion. A first pick, Pedro's call on the phone (H13). Built: Geometric Zurich 32, Now 16, Basel 16, Heavy 16, Tiles 20; Quirky ice cream 48, Neo 32, Tiles 20. Tiles' own palettes joined the House shelf (5.1) at the same time.
- **A Tiles design under a mood** (R39, the builder's reading) draws only palettes that serve Tiles (8.12: three fields besides the paper in both forms; about one in eight of each pool), since a palette with fewer cannot keep two neighbouring tiles apart. De Stijl draws from its own eight (8.14, the second draw). Every other style draws from the whole pool as before. A library palette picked that does not serve Tiles reads as unpicked there.
- **The held palette under a mood** (review R39 S3, 15 Dec 2026; the fixer's safest reading, Pedro rules at H13). The colour seed's draw over the energy's pool is one order for every style; Tiles takes, in that order, the palettes that serve it (its five offers too), so where the first palette of the draw serves Tiles, Tiles draws it as the other styles do. Where it does not, a new layout seed that draws Tiles, or leaves it, changes the palette: that is the one exception to "the layout seed changes no palette" (9.3), and it happens only when the colour seed is not held. A Shuffle with Colour locked (and Layout unlocked) and New layout, under a mood whose recipe draws Tiles or on a Tiles design, first pin the palette the design draws in `pick.palette`, as Layout locked pins the photo's role (8.9); a pinned library palette is drawn by every style. Under a mood, a design whose picked palette does not serve Tiles never draws Tiles: a draw of Tiles is drawn again from the recipe's other lines by the next number of the same stream, so every other draw is unchanged. So a held palette never moves (tested in `runMoodIndependence` and `tests/moods.test.ts`: 0 moves), Tiles always has a palette that serves it (8.12, review R38 E1), and with Colour locked Tiles is drawn only where the held palette serves it (with Colour unlocked the 20 in 100 of Geometric and Quirky is unchanged). The other two readings the review offered, for Pedro: accept that a locked Shuffle into Tiles changes the palette (about one locked Shuffle in six under Geometric and Quirky at the build), or let Tiles draw a palette that does not serve it with the fields it has (needs a bound on R38 E1's fallback).
- **The phase 2 styles join the recipes** (21 Dec 2026), each in the row that builds it. Each holds the weight below; the lines a recipe had at R39 share the rest in the proportions they had then. Weights are relative and need not be whole numbers. They are a first pick, Pedro's call on the phone (H10, H16).

| Row | Mood | Line added | The R39 lines after it |
|---|---|---|---|
| R33 | Geometric | Bauhaus Dessau 10 | Times 0.9: Zurich 28.8, Now 14.4, Basel 14.4, Heavy 14.4, Tiles 18 |
| R33 | Clean | Bauhaus Neue 20 | Times 0.8: Zurich 40, Programme 24, Basel 16 |
| R33 | Text only | Bauhaus Neue 15 (layouts: axis, rule, list) | Times 0.85: Heavy 38.25, Zurich 34, Raw 12.75; their layout lists unchanged |
| R34 | Geometric | De Stijl 10 | Times 0.8: Zurich 25.6, Now 12.8, Basel 12.8, Heavy 12.8, Tiles 16 |
| R35 | Geometric | Constructivist 10 | Times 0.7: Zurich 22.4, Now 11.2, Basel 11.2, Heavy 11.2, Tiles 14 |
| R36 | Geometric | Art Deco 10 | Times 0.6: Zurich 19.2, Now 9.6, Basel 9.6, Heavy 9.6, Tiles 12 |
| R37 | Raw | Punk / Zine 30 | Times 0.7: photocopy 42, Brutalist Raw 17.5, Heavy 10.5 |

- Under Text only the bars and rules of Bauhaus Neue are still drawn: they are the layout's own geometry, not graphics (8.13), and `typophoto` is left out because it is built round a picture box (the rule of review R30 S3, above). Geometric's Elements list narrows each new style to its lines, dots, circles and shapes as it does the others; De Stijl lists no circle. Punk / Zine joins Raw beside the photocopy dialect, not in its place (H11).

## 11. Later, outline only

Each item still in outline needs a Fable chat to specify before it is built.

- **Motion:** a device test of MP4 export first (WebCodecs with an MP4 muxer; MediaRecorder as the fallback), then entrances and loops per style, 6 s default, 30 fps, silent. The motion vocabulary to start from is at the end of `docs/design/elements.md`.
- **The APK:** the Android project stands in `android/` since row PL-20 (27 Dec 2026), as `docs/play/README.md` says: the same page in a web view, all fonts inside. Open: the release, the first upload to Play, and a look on a phone.
- **More styles, phase 2** (Pedro, 28 Nov 2026: "everything looks good. We just need more"): Bauhaus and the New Typography, De Stijl, Constructivist, Art Deco, Punk / Zine. No longer an outline: their design chat ran on 21 Dec 2026 and wrote `docs/design/bauhaus.md`, `destijl.md`, `constructivist.md`, `artdeco.md` and `punkzine.md` with sources, sections 8.13 to 8.17, and rows R33 to R37 (bundles 16 to 18). The starting notes that stood here (29 Nov 2026, from general design history, not sourced) are replaced by those sections. Pedro: what he had in mind as postmodern is the cut-and-paste look, so Punk / Zine is its own style and takes the copier pass and the photocopy graphics; Postmodern keeps its photocopy dialect until he has seen Punk on the phone (H11). Left for a later design chat, raised in the five design files and not specified: a streamlined second manner for Art Deco; whether Bauhaus keeps two dialects.
- **Tiles** (8.12, rows R38 and R39) was added on 7 Dec 2026 ahead of these five. It is a current hybrid, not a movement (`docs/design/tiles.md`), and it is not a parent in Mix until Mix pairs are chosen for it in phase 3.
- **Neo-brutalism** needs no new style: it is Brutalist's Neo dialect (8.3, R27).
- **Styles, phase 3:** Dutch modernism, Y2K, acid graphics, corporate Memphis; Mix pairs for Tiles and the phase 2 styles (8.8), which may use the centred family of 8.16.
- **Illustration-led movements** (the Polish school, Push Pin, psychedelia): out, because the engine draws no figures (2). A shapes-only imitation may be tried in a later phase; psychedelia, through warped type and vibrating colour pairs, is the most reachable.
- **Scripts:** Latin and, from R32, Japanese. No other script and no other non-Western canon for now (Pedro, 28 Nov 2026).
