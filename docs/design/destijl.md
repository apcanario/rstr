# De Stijl

The design note for the De Stijl style (spec 8.14, row R34). Written in the design chat of 21 Dec 2026 (Fable 5.2). The spec is the rule; this file is the reason. How to read the sourcing: `bauhaus.md`, second paragraph.

## 1. What it is

- A Dutch movement founded in 1917 round the journal of the same name, active to 1931; Theo van Doesburg, Piet Mondrian, Gerrit Rietveld, J. J. P. Oud, Bart van der Leck, Vilmos Huszár. https://en.wikipedia.org/wiki/De_Stijl
- The rules: straight lines, horizontal and vertical only; rectangles; the three primaries (red, yellow, blue) with black, white and grey; no symmetry, balance by opposition. Same page.
- In many of the three-dimensional works the lines and planes lie in layers that do not cut one another, so each part stands alone (the Rietveld Schröder House, the Red and Blue Chair). Same page.
- An irregular grid, asymmetrical and balanced, with no figure against a ground: no part dominates. https://www.theartstory.org/movement/neo-plasticism/
- **Van der Leck's manner.** His abstract *Composition* of 1918 is separate rectangles in the primaries on white. He also made posters. Same page.
- **The diagonal.** About 1924 van Doesburg began his Counter-Compositions, with diagonals at 45 degrees, and called the theory Elementarism; Mondrian left the group over it. The Art Story (above) dates the break to 1925, Wikipedia to 1924. https://en.wikipedia.org/wiki/Theo_van_Doesburg notes that one historian gives another cause for the break.
- **Type.** Van Doesburg's alphabet of 1919 is built only from perpendicular strokes of one weight, each letter on a square cut into five by five; a similar alphabet of 1928 was made for the Aubette in Strasbourg. https://en.wikipedia.org/wiki/Architype_Van_Doesburg The first cover of the journal was by Huszár; van Doesburg used his alphabet for posters, covers and signs (The Art Story, above).

*(general knowledge, not sourced here)*: black lines that stop short of the edge of the canvas; colour fields that are few, small and pushed to the edges, with white as most of the picture; a grotesque for running text in the journal.

## 2. What RSTR can already use

- Tiles (spec 8.12) cuts the page into rectangles, and De Stijl must not be a second Tiles. What separates them in the spec: De Stijl has black bars between its fields and Tiles has none; most of a De Stijl page is white and a Tiles page has no white rule; De Stijl's lattice is cut at free positions and its bars may stop at a crossing, Tiles is whole cells and always covers; De Stijl has three colours and Tiles six to eight; a De Stijl field may hold nothing, and its text is laid out by level, not one module to a tile.
- From the shared library, held to right angles: `bars`, `blocks`, `rules`, `lines`, `steps`, `squares`, `grid`, `cells`, `gradgrid`, `checker`.
- The progression rule of 8.0 for the depths of bands and the weights of bars.

## 3. What the style needs, and what the spec asks for

| Need | Why | In the spec (8.14) |
|---|---|---|
| The lattice is the layout | The picture is its division | Bars and fields are the layout's own geometry; eight layouts, each a rule for the first bars |
| Right angles only | The first rule of the movement | No tilt, no curve, no round graphic; every graphic of the list held to 0 and 90 degrees (tested) |
| Three primaries, black, white, grey | The second rule | Roles: accent red, accent2 yellow, accent3 blue; grey mixed from ground and ink |
| No symmetry | "balance by opposition" | A lattice equal to its own mirror image is rejected (tested) |
| Mostly white | *(general knowledge)* | Colour covers at most 35% of the page, white at least 40% (tested) |
| Parts that do not cut one another | The planes of the Schröder House | No depth, no cut-in, no overlap: a field holds one thing |
| Van der Leck | The 1918 *Composition* | The `open` layout and a new graphic `planes`: separate rectangles on white, no lattice |
| The diagonal | The Counter-Compositions | The `counter` layout: the lattice at 45 degrees inside a level frame; the text stays level |
| A constructed alphabet | Van Doesburg, 1919 | Square-built display faces, upper case; a new graphic `partition` for a small lattice inside a field |

Kept out on purpose: any curve; a tilt of the page; text set on a diagonal; a fourth colour on the style's own palettes; van Doesburg's alphabet itself (the digital revival is a licensed face, spec 2).

## 4. Fonts checked

Checked on 21 Dec 2026 as in `bauhaus.md` 4: each is `type: google`, OFL-1.1. None is van Doesburg's alphabet. The pixel faces are the nearest in construction (a coarse square grid, no curve); the others are squared faces that keep rounded corners or diagonals. That judgement is the chat's, made from memory of the faces: none was rendered or looked at. R34 measures each and Pedro strikes out what reads wrong (H16).

| Family | Weights found | Kind |
|---|---|---|
| Tiny5 | 100 to 900 (variable) | Pixel, five units tall |
| Jersey 10 | 400 | Pixel |
| Tektur | 400 to 900 | Squared |
| Oxanium | 200 to 800 | Squared |
| Chakra Petch | 300 to 700 | Squared |
| Rajdhani | 300 to 700 | Squared, condensed |
| Teko | 300 to 700 | Squared, condensed |
| Squada One, Unica One | 400 | Squared, condensed |

Already in `src/data/pairings.json`: Silkscreen (core), Pixelify Sans, Big Shoulders Display, Inter Tight (core), Inter, Public Sans, Work Sans, Archivo. Checked and not used: Bungee, Wallpoet, Geo.

## 5. Palettes

Starting values for the light forms; the chat's own, from the words "red, yellow, blue, black, white, grey". No source gives a value. Ink on ground is over 4.5:1 in each. Three of the eight leave one primary out and put a grey in its role, so a page is not always all three. R34 writes the dark forms by hand and may move any value, with a changelog line.

| Id | Name | ground | ink | accent | accent2 | accent3 |
|---|---|---|---|---|---|---|
| `destijl-primary` | Primary | `#F4F2EC` | `#111111` | `#D5281E` | `#F4C80F` | `#1C3F94` |
| `destijl-studio` | Studio | `#EDE8DC` | `#1A1A18` | `#B9301F` | `#E3B62A` | `#27457E` |
| `destijl-bright` | Bright | `#FAFAF7` | `#0C0C0C` | `#E8291C` | `#FFD60A` | `#0E47B5` |
| `destijl-leck` | Leck | `#F6F3EA` | `#222222` | `#CE3A2B` | `#EBC636` | `#3156A3` |
| `destijl-grey` | Grey ground | `#D8D7D2` | `#111111` | `#D5281E` | `#F4C80F` | `#1C3F94` |
| `destijl-red-yellow` | Red and yellow | `#F4F2EC` | `#111111` | `#D5281E` | `#F4C80F` | `#8F9092` |
| `destijl-blue-yellow` | Blue and yellow | `#F4F2EC` | `#111111` | `#1C3F94` | `#F4C80F` | `#8F9092` |
| `destijl-red-blue` | Red and blue | `#F4F2EC` | `#111111` | `#D5281E` | `#8F9092` | `#1C3F94` |

The dark forms are R34's (`src/data/palettes/destijl.ts`): the paper becomes a near black, the ink the paper, so the bars are light; the blues are lifted, and the grey in a role is darker, so it keeps apart from the light ink. The light values are as above, none moved.

## 6. Left open, for Pedro after the first sheets (H16)

- Whether it reads as De Stijl or as Tiles with lines.
- Which display faces to keep: the pixel faces or the squared ones.
- Whether `counter` belongs (it is the manner Mondrian left the group over).
- Whether a library palette with no primaries (Any style on) should be offered here at all. The spec allows it, as it allows every other anachronism (5.1).
