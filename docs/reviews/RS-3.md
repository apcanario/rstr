# Viewer check RS-3: De Stijl, the last look (bundle 16)

Viewer: a fresh agent that did not build the style. Commit 2ab32d8, 26 Dec 2026. The look came first; `R34.md` and `RSTR-8.md` were read after it. Only De Stijl was looked at, not Bauhaus.

**Verdict:** one fault against a written rule, repaired. Whether it looks good is for Pedro's eyes only.

## What I looked at
`RS-3-destijl.jpg`: 36 designs on seeds that no sheet before it had, as a new design is drawn today; each one looked at 860 px high, the doubtful parts larger. `python3 tools/destijl_sheet.py fresh` makes it again. Design n (from 1) has the seeds layout 27000 + (n - 1) x 7919, colour 28000 + (n - 1) x 104729, graphic 29000 + (n - 1) x 1299709, type 30000 + (n - 1) x 15485863. All eight layouts, all eight palettes, both modes, four formats; 24 with the words of the first design, 6 with other titles, 6 with one to eight text layers. No photo, logo, marks, finish or Japanese text among them. The kept sheet shows the state after the repair.

The font bundle was fetched first (126 families, 342 faces, 0 problems). While the 36 were drawn, no request failed.

## What I saw
- No text overlaps, is cut or is hard to read. No colour that the palette does not have. No title smaller than its subhead.
- **F1. The edge of the box cuts the first bar of the graphic `bars`** (20, 24, 31). In 20 it is a sliver of 5 px beside bars of 24 and 25; in 31 the first of a row that gets thinner is the thinnest. Spec 8.0, which binds this style: "Progressions, not noise. Where a graphic repeats an element, its sizes, weights, gaps, counts and angles step by a named progression". The bars were laid along the diagonal of the box and cut by it, which is right for a slanted graphic and wrong for a level one.

## The repair
In a new design the bars stand whole, from edge to edge (`wholeBars`, `src/engine/graphics/bars.ts`). It is behind a key of its own, `destijl.graphic`, written with a new graphic seed or when a design becomes De Stijl, so a design kept until now draws as it did. Before and after: `RS-3-bars.jpg`. Of the 36, the five with `bars` changed (8, 15, 20, 24, 31); the other 31 are equal to the pixel. Two tests in `tests/destijl.test.ts`: the new draw, and the old one of a kept design.

## Matters of taste, nothing changed (`RS-3-taste.jpg`)
- **T1** (8, 10, 13, 29): the rows of `checker` and `grid` get narrower to one side, so they look a little like perspective. The builder drew them so on purpose (`curve`).
- **T2** (23): `partition` has no outline, so in a small field it reads as loose lines.
- **T3** (34): one grey field takes a third of the page. The limit of a fifth is for colour fields only.
- **T4** (21, 26): the hollow squares of `gradgrid` have ticks of a pixel at the corners, seen only when enlarged.

## What the builder had said
R34 and RSTR-8 name neither F1 nor T1 to T4. Their repairs (three accents that differ, `frame` not a mirror image, one scale in `open`, fewer pixel faces) hold in the 36.
