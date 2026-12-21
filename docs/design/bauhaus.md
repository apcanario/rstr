# Bauhaus / New Typography

The design note for the Bauhaus style (spec 8.13, row R33). Written in the design chat of 21 Dec 2026 (Fable 5.2), which also wrote `destijl.md`, `constructivist.md`, `artdeco.md` and `punkzine.md`. The spec is the rule; this file is the reason.

How to read the sourcing (the same in all five files): a claim with a link was read on 21 Dec 2026 at that address through the chat's fetch tool, which returns a summary of the page and sometimes a stored copy of it; nothing here is a verbatim quotation. A claim marked *(general knowledge)* was not checked against a source in this chat. Where two sources disagree, both are given. No poster was looked at: the chat read descriptions, not images.

## 1. What it is

Two things under one name, close in time and people, different in manner.

**The Bauhaus workshop (Weimar, then Dessau).**
- The school ran from 1919 to 1933: Weimar 1919 to 1925, Dessau 1925 to 1932, Berlin 1932 to 1933. https://en.wikipedia.org/wiki/Bauhaus
- The printing and advertising workshop structured a layout by blocks, bars and lines, removed ornament and gave up the symmetrical page; it used primary colours and preferred black, red and white; its main face was the nineteenth-century grotesque, and later Paul Renner's Futura (1927). Herbert Bayer led the workshop; Joost Schmidt took it over when Bayer left in 1928. https://artsandculture.google.com/story/ewWxlffl23EoJA (Bauhaus Dessau Foundation)
- Bayer's universal alphabet is built from a few geometric parts (arcs, angles, vertical and horizontal lines), has lower-case letters only, and a variation of it was used for the school's print. https://collection.cooperhewitt.org/people/18059359/bio The same Bauhaus Dessau page says the alphabet suited titles and logos and not running text.
- Joost Schmidt's poster for the 1923 exhibition in Weimar is a cross of circles and squares set on a diagonal. https://bauhauskooperation.de/en/knowledge/the-bauhaus/works/graphic-printshop/poster-for-the-1923-bauhaus-exhibition-in-weimar
- Kandinsky's questionnaire of about 1923 paired the three basic forms with the three primaries: triangle yellow, square red, circle blue. https://artsandculture.google.com/story/OwURAJwcVUkTow (Centre Pompidou)

**The New Typography.**
- Moholy-Nagy used the term in the 1923 Bauhaus catalogue; Jan Tschichold, who saw that exhibition, became its advocate. His 1925 insert *elementare typographie* was printed in red and black and asked for sans-serif type, asymmetrical layouts, geometric shapes and the grid. https://collection.cooperhewitt.org/people/2318796125/bio
- *Die neue Typographie* (1928) accepted only sans-serif faces, preferred layouts that are not centred, asked for standard paper sizes, and showed how sizes and weights of type carry the order of a text. https://en.wikipedia.org/wiki/Jan_Tschichold
- In the book's own argument, asymmetry is the form of a functional layout, a centred axis has no basis in how a text is read, the order of a text is shown by size, weight and the placing of lines, photography and colour are means of the same kind, and ornament is rejected. https://openlab.citytech.cuny.edu/langecomd3504fa2019/files/2018/10/Tschichold_NewTypo.pdf
- He later gave the position up. The sources differ on when: from about 1932 (Wikipedia, above), in 1942 (Cooper Hewitt, above).

*(general knowledge, not sourced here)*: text turned a quarter turn up an edge; a heavy rule that bleeds off the page; a photograph cut to a circle with a red bar across it; orange with black in the Dessau print.

## 2. What RSTR can already use

- Swiss (spec 8.1) is this movement's descendant: its grid, flush-left setting and single grotesque family are the same ideas thirty years later. Bauhaus must not be a second Swiss. What separates them in the spec: Bauhaus has no column grid shown or implied, its structure is heavy bars and the three basic forms, its Dessau titles are lower case by rule, its accents are the three primaries together, and it sets text a quarter turn.
- From the shared library: `disc`, `rings`, `arcs`, `quarter`, `tri`, `squares`, `blocks`, `bars`, `rules`, `lines`, `steps`, `gradgrid`, `arrow`, `numeral`.
- The progression rule of 8.0 for the sizes of forms and the weights of bars.

## 3. What the style needs, and what the spec asks for

| Need | Why | In the spec (8.13) |
|---|---|---|
| Two manners | The workshop's print and Tschichold's rules are different pages | Two dialects: Dessau and Neue |
| Bars as structure | "blocks, bars and lines" | Bars are the layout's own geometry, 14 to 64 px; the `bars` and `column` layouts; a new graphic `elbow` |
| The three forms | Schmidt's poster; Kandinsky's pairing | A new graphic `trio`; the colour of each form fixed by role; the `forms` layout |
| The diagonal | Schmidt's poster | The `diagonal` layout, the whole composition at 45 degrees |
| Lower case | Bayer's alphabet | Dessau titles are lower case by rule; `type.case` in Advanced |
| Asymmetry, no centre | Tschichold | No text is centred in either dialect (tested) |
| Order by size and weight | Tschichold | Neue: two sizes and two weights only; the `axis`, `rule` and `list` layouts |
| Photo as an equal | Tschichold; Bayer | The `typophoto` layout; mono as the favourite treatment |
| Red and black | The 1925 insert; the workshop's preference | Eight palettes, most of them paper, black and one red, with yellow and blue where the forms need them |

Kept out on purpose: Bayer's alphabet itself (no free face is it; the geometric sans serifs below stand in); Futura and Akzidenz (licensed, spec 2); a visible column grid (that is Swiss); any centred line; serif faces.

## 4. Fonts checked

Each family below was checked on 21 Dec 2026 against the `metadata.json` of its `@fontsource/<id>` npm package, taken with `npm pack`: `type` is `google` and the licence is OFL-1.1. No font file was rendered and no face was looked at; R33 measures each as R21 did and drops what does not fit.

| Family | Weights found | Why it is here |
|---|---|---|
| Jost | 100 to 900 | Its makers describe it as inspired by 1920s German sans serifs. https://github.com/indestructible-type/Jost |
| Staatliches | 400 | Made after Bayer's title lettering on the cover of the 1923 exhibition catalogue. https://github.com/googlefonts/staatliches Capitals only |
| Josefin Sans | 100 to 700 | Geometric sans *(the chat's reading)* |
| League Spartan, Outfit, Poppins, Kumbh Sans | 100 to 900 | Geometric sans *(the chat's reading)* |
| Comfortaa | 300 to 700 | Round, one-storey forms; the nearest free thing to a single-alphabet face *(the chat's reading)* |

Already in `src/data/pairings.json` and proved at R21: Archivo Black, Inter Tight, DM Mono (core), Libre Franklin, Work Sans. Checked and not used: Urbanist, Questrial, Red Hat Display, Didact Gothic, Varela Round, Quicksand (all `google`, OFL-1.1).

## 5. Palettes

Starting values for the light forms. They are the chat's own, written from the words of the sources (paper, black, red; the three primaries), not measured from any print: no source gives a colour value. In each, ink on ground is over 4.5:1 (computed in the chat). On most of the reds neither ink nor ground reaches 4.5:1, so small text on a red field needs the plate the spec gives it. R33 writes the dark forms by hand and may move any value, with a changelog line.

| Id | Name | ground | ink | accent | accent2 | accent3 |
|---|---|---|---|---|---|---|
| `bauhaus-dessau` | Dessau | `#F1ECE0` | `#141414` | `#D62B1F` | `#F2C417` | `#1F4E9E` |
| `bauhaus-press` | Press | `#F4F1EA` | `#111111` | `#D12A1E` | `#9A9892` | `#111111` |
| `bauhaus-kraft` | Kraft | `#D9C7A3` | `#1A1714` | `#B92A1A` | `#F0E9DA` | `#2B4C7E` |
| `bauhaus-yellow` | Yellow sheet | `#F0C419` | `#141414` | `#C9281C` | `#F5F1E6` | `#1D3F8A` |
| `bauhaus-blue` | Blue sheet | `#1F4E9E` | `#F4F0E4` | `#F2C417` | `#D62B1F` | `#F4F0E4` |
| `bauhaus-red` | Red sheet | `#B8241A` | `#F7F3E8` | `#141414` | `#F2C417` | `#F7F3E8` |
| `bauhaus-grey` | Grey | `#CFCDC6` | `#141414` | `#C9281C` | `#F2C417` | `#1F4E9E` |
| `bauhaus-orange` | Orange | `#F1ECE0` | `#141414` | `#E8641B` | `#141414` | `#8C8C88` |

## 6. Left open, for Pedro after the first sheets (H16)

- Whether two dialects are one too many, and which to keep if so.
- Whether Dessau's lower-case rule should hold when the words are a name.
- Whether Bauhaus sits too close to Swiss on the phone. If it does, the lever is the share of the `bars`, `forms` and `diagonal` layouts.
- The name on the Style tile: "Bauhaus".
