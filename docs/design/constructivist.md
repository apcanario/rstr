# Constructivist

The design note for the Constructivist style (spec 8.15, row R35). Written in the design chat of 21 Dec 2026 (Fable 5.2). The spec is the rule; this file is the reason. How to read the sourcing: `bauhaus.md`, second paragraph.

## 1. What it is

- A Russian movement, dated 1915 to 1934 and tied to Vladimir Tatlin and Alexander Rodchenko; it turned to "production" work after 1922 and gave way to Socialist Realism about 1934. Its book designs (Rodchenko, El Lissitzky and others) moved Western designers, Jan Tschichold among them, and it bore on both the Bauhaus and De Stijl. https://en.wikipedia.org/wiki/Constructivism_(art)
- **The visual language:** basic geometric forms, strong diagonals, and a palette held to red, black and white. https://smarthistory.org/?p=44236 (Smarthistory, "Constructivism, Part II")
- **Colour:** few colours, primary and bold; red first, often with black; yellow, blue and green alone or together; one or two inks was often all there was. https://royalacademy.org.uk/article/five-things-graphic-designers-owe-to-russia (Steven Heller, Royal Academy)
- **Type:** several faces and sizes mixed, even inside one word or sentence; serif and sans-serif poster faces together. Same page. A plain sans serif, with colour for emphasis, on Rodchenko's advertising posters (Smarthistory, above). Bold lettering meant to provoke (Wikipedia, above).
- **The wedge.** Lissitzky's *Beat the Whites with the Red Wedge* (1919): a red wedge driven into a white circle. https://en.wikipedia.org/wiki/Beat_the_Whites_with_the_Red_Wedge
- **Photomontage.** The Constructivists were early users of it; by the late 1920s photographs and photomontage led poster design. Gustav Klutsis's *We Will Repay the Coal Debt* (1930) crops a photograph close and sets it on a diagonal over flat red, with the text on the diagonal too (Wikipedia and Smarthistory, above).
- **The works most often shown:** Rodchenko's *Books* poster (1924), his Dobrolet poster (1923) and his Mosselprom beer poster (1925); Lissitzky's *For the Voice* (1923); the Stenberg brothers' film posters (1921 to 1929). Diagonal elements, angled and circular type, layered compositions. https://creativepro.com/?p=26942

*(general knowledge, not sourced here)*: the paper is cream, not white; type is condensed and in capitals; type is reversed out of bars; an arrow points at the product; a figure calls through a wedge of text.

## 2. What RSTR can already use

- The tilt of 8.0 turns a whole composition 9 to 14 degrees. That is not this: a Constructivist page is built on one fixed angle and its right angle, and level elements stay level beside it. Swiss Zurich's `diagonal` layout (8.1) already builds a graphic on an axis while the text stays level; here the title goes on the axis too.
- From the shared library: `disc`, `rings`, `arcs`, `rays`, `tri`, `bars`, `lines`, `blocks`, `steps`, `arrow`, `hazard`, `dots`.
- Duotone, halftone and threshold photos (8.9), and a photo cut into a disc or a band.
- Brutalist Heavy (8.3) also sets heavy capitals at full width. What separates them: Heavy is level, stretched and two colours with no shape; this is on an angle, in two clashing sizes, with the wedge and the circle.

## 3. What the style needs, and what the spec asks for

| Need | Why | In the spec (8.15) |
|---|---|---|
| One angle per design | "strong diagonals" | `layout.angle`: 15, 30, 45 or 60 degrees, either way; every slanted thing is on it or square to it (tested) |
| The title on the angle | Klutsis; the *Books* poster | Title lines set along the angle in five of the eight layouts; the other text stays level |
| Wedge and circle | Lissitzky | A new graphic `wedge`; the `wedge` and `fan` layouts |
| Bars with type in them | *(general knowledge)* | The `bars` layout: one title line reversed out of each bar |
| Sizes that clash | Heller | One word of the title at 1.6 times the others or more |
| Red, black, paper | Every source | Eight palettes: paper, black and a red in six of them; yellow, blue or green as the second accent in three |
| The photo cut and tinted | Photomontage | Duotone in ink and accent as the favourite; the photo in a disc, a band on the angle, or a box |
| A construction | Klutsis's kiosk designs (Smarthistory) | A new graphic `struts`; the `tower` layout |

Kept out on purpose: figures, faces, fists, flags and every other picture the posters drew (spec 2: no figurative illustration; the user's photo stands in); Cyrillic set for effect (as Vaporwave leaves out Japanese set for effect, 8.4); slogans or exclamation marks the user did not type; type on a circle (the engine sets straight lines); the family Stalinist One, which is on Google Fonts and was checked, because its name would show in the pairing picker.

## 4. Fonts checked

Checked on 21 Dec 2026 as in `bauhaus.md` 4: each is `type: google`, OFL-1.1. That they are heavy condensed capitals is the chat's reading from memory; none was rendered. R35 measures each.

| Family | Weights found |
|---|---|
| Staatliches | 400 (capitals only; see `bauhaus.md` 4) |
| Russo One | 400 |
| Roboto Condensed | 100 to 900 |
| Passion One | 400, 700, 900 |

Already in `src/data/pairings.json`: Anton (core), Oswald, Bebas Neue, League Gothic, Fjalla One, Big Shoulders Display, Archivo ExtraCondensed (Archivo at width 62), Inter Tight (core), Work Sans, Public Sans, Archivo, Golos Text. Jost is in `bauhaus.md` 4. Checked and not used: Pathway Gothic One, Yanone Kaffeesatz, Stalinist One.

## 5. Palettes

Starting values for the light forms; the chat's own, from the words of the sources. No source gives a value, and "cream paper" is general knowledge. Ink on ground is over 4.5:1 in each. R35 writes the dark forms by hand and may move any value, with a changelog line.

| Id | Name | ground | ink | accent | accent2 | accent3 |
|---|---|---|---|---|---|---|
| `constructivist-agit` | Agit | `#EFE6D2` | `#15120F` | `#D22B1E` | `#8D877B` | |
| `constructivist-tricolour` | Tricolour | `#F1E9D6` | `#131110` | `#D12C20` | `#E9B321` | |
| `constructivist-primary` | Primary | `#E9E2D0` | `#121212` | `#D4281C` | `#2A5CA6` | `#EDBA1E` |
| `constructivist-red-field` | Red field | `#B5231A` | `#F6EFDD` | `#14110E` | `#F6EFDD` | |
| `constructivist-grey` | Grey | `#CFC8B8` | `#141414` | `#C3281C` | `#F3EEDF` | |
| `constructivist-green` | Green | `#EEE6D3` | `#14130F` | `#D32B1E` | `#2F6B4A` | |
| `constructivist-orange` | Orange | `#EFE7D4` | `#15120F` | `#E3541C` | `#7A7468` | |
| `constructivist-newsprint` | Newsprint | `#DDD3BC` | `#1B1815` | `#B9281C` | `#F2ECDD` | |

The dark forms are R35's (27 Dec 2026): no light value was moved.

## 6. Left open, for Pedro after the first sheets (H16)

- Whether the style joins the Raw mood. The backlog outline left it to this chat; the chat said no: Raw is photocopy, tape and rough edges (10.4), and these posters are flat lithographs. It joins Geometric only.
- Whether a title on a 60 degree angle is still read on the phone.
- Whether the title's two sizes should follow the words (the longest word small) or the seed.
