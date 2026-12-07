# Tiles

The design note for the Tiles style (spec 8.12, rows R38 and R39). Written in the design chat of 6 and 7 Dec 2026 (Fable 5.2). `refs/tiles-sketch.html` is the sketch Pedro approved.

## 1. Where it comes from

On 6 Dec 2026 Pedro sent five photos of posters shown on a screen (titles: Systems Theory, Systems Philosophie, Systems Thinking, "revolution of the systems theoretical perspective", French Revolution) and asked what the style is and how it fits RSTR. His words: "I love the juxtaposition of brutalist typography with block colors and monochrome photograph and illustration layered in. It's so modular and colorful and yet simple and somehow monotone."

The photos are not in the repo: they are someone else's posters, photographed off a screen, source unknown. The chat's guess, not checked, is that they are image-model output (one template, the same mock-up lighting in all five). What they show, in words:

- The page is cut into 6 to 10 rectangles that touch, with no gutter and no margin. Each rectangle is one flat colour.
- The title is two lines of a very condensed heavy grotesque, upper case, black, in the largest rectangle at the top.
- Every other rectangle holds one thing: a short statement in a text serif, a list, a pair of large numerals with a hairline between them, a line diagram, a black engraving, or nothing.
- Six or seven hues of about the same lightness, a cream, and black. Black is the only ink on top of a colour.
- One of the five is type only: four lines of the title, each on its own colour band, with one empty colour square.

## 2. What it is

It has no name in design history. It is a current hybrid; "pseudo-Swiss" is Pedro's word and a fair one, since only the grid is Swiss. Four borrowed parts:

| Part | Where it comes from | Source |
|---|---|---|
| Condensed heavy titles in bands | Paula Scher's posters for the Public Theater (1994 on), after 19th-century wood-type bills: several sizes of type in horizontal bands, flat loud colour, cut-out photographs | https://en.wikipedia.org/wiki/Paula_Scher ; https://www.cooperhewitt.org/2018/04/05/everyones-public-theater/ |
| A monochrome image on a flat colour | The J. R. Geigy studio, Basel, 1940s to 1960s: photographs, X-rays and flat colour blocks as one vocabulary | https://mail.neugraphic.com/geigy/texts.html (Graphis 65, 1956) ; https://eyemagazine.com/review/article/the-chemistry-that-created-a-winning-swiss-formula |
| Unequal tiles, one thing in each | The "bento grid" of interface design, named as a graphic design trend in 2024 | https://www.vistaprint.com/hub/graphic-design-trends-2024 ; https://venngage.com/blog/bento-grid-infographics/ |
| Many light, fresh hues side by side | Close to Otl Aicher's Munich 1972 palette, with the difference that Aicher kept violet and black out and these posters use both | https://www.itsnicethat.com/features/otl-aicher-design-type-thinking-graphic-design-270622 |

Not sourced, the chat's own reading: the text serif and the engravings are a habit of current editorial design, and the least Swiss thing on the page.

**Why it reads as one tone.** Every tile is one flat colour, the colours sit close in lightness, and one ink lies on top. No tints, no gradients, no colour inside any image.

## 3. What Pedro decided (6 Dec 2026)

- "Ignore the container overflow. I like the modules being self contained." In one of the references the title and the engravings cross tile edges; Tiles does not do that.
- "Something like this. That we can build to be modular, upload images for each module, assign text to each model, and define the number of modules and type of modules i want in the page, and the when i click shuffle, their order, size and color changes."
- On the first sketch (shuffle with fixed content): "This is precisely it! We just need to add the option to upload a photo and make it black and white with color blend to background".
- On the sketch with the photo: "PERFECT".
- 7 Dec 2026: "Let's push this to the rstr backlog! Check it, adapt and push".

## 4. How it maps onto RSTR

| His words | In the app |
|---|---|
| modules | The `modules` list of the spec (8.12): a count per kind. Text modules are the text layers of 8.6, one module per layer that is on |
| type of modules | Seven kinds: title, statement, list, figure, graphic, photo, colour |
| assign text to each module | Each text layer is one module; its level decides the kind |
| upload images for each module | R39: a photo per photo module, up to four |
| shuffle changes order, size and colour | Order and size are the layout stream (the tiling and which module takes which tile); colour is the colour stream |
| black and white with colour blend to background | The `tile` treatment: the photo in ink multiplied onto its tile's field |
| self-contained | An invariant: nothing a module draws crosses its tile's edge (tested) |

## 5. What was checked against the spec, and what had to give

- **Illustration.** The references' engravings are figurative illustration, which spec 2 keeps out. Tiles has line diagrams from the shared library and the user's photos instead. A photo with the `threshold` or `halftone` treatment is the nearest thing to an engraving the engine can draw.
- **One photo.** Spec 2, 8.9 and `CLAUDE.md` say one photo per design. Tiles takes up to four, one per photo module (R39). Every other style keeps one. `CLAUDE.md` is Pedro's to edit (H13).
- **8.0's transforms, depth and cut-ins.** Tilts, quarter turns, bleed and a second graphic cut into the first are what make the other styles vary. A tiling has none of them: its variety is the tiling itself. Spec 8.12 says which of 8.0's rules bind Tiles and which do not.
- **Roles.** A palette has at most five colour roles; Tiles needs six to eight flat colours. Tiles palettes carry a `fields` list, as Vaporwave palettes carry `gradient`.
- **The dark blue tile.** In the references black text sits on a deep blue and is hard to read. Spec 5's contrast rule holds here as everywhere: each field takes whichever of ink or paper passes on it.
- **The title is not stretched.** Brutalist stretches lines to the full width (8.3). The references' titles are a condensed face at its own proportions, so Tiles scales the title one way only: to fit.
- **Fonts.** The faces named in 8.12 are from memory of Google Fonts and were not checked in this chat (the workspace of a design chat has no font files). R38 measures them with `tools/fetch_fonts.py` as R21 did and drops what does not fit.
- **Programme's `modules` layout** (8.1) is not this: it is tiers of a grid in one accent with small even type. Tiles is its own style.

## 6. Left open, for Pedro after the first sheets (H13)

- Locks per module (hold this module's size or colour and shuffle the rest). The chat raised it; Pedro did not ask for it. Not in R38 or R39.
- Whether the title may sit anywhere but the top. The references keep it at the top; 8.12 has three layouts of eight that do not (`foot`, `band`, `spine`).
- Whether Tiles should have a second dialect with gutters and a margin.
- The name. "Tiles" is the chat's working name.
