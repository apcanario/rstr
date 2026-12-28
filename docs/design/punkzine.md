# Punk / Zine

The design note for the Punk / Zine style (spec 8.17, row R37). Written in the design chat of 21 Dec 2026 (Fable 5.2). The spec is the rule; this file is the reason. How to read the sourcing: `bauhaus.md`, second paragraph.

## 1. What it is

- **The fanzine.** The graphic language of the British punk fanzines of 1976 to 1979: letters cut out and pasted, photocopied and collaged pictures, text scrawled by hand and typed, ransom-note cut-outs, stencil letters, Letraset; A4, stapled, photocopied in black and white. Teal Triggs, "Scissors and Glue: Punk Fanzines and the Creation of a DIY Aesthetic", *Journal of Design History* 19.1 (2006). https://sites.psu.edu/comm251/files/2018/04/Triggs-Scissors_and_Glue_Zines-2my6i4o.pdf
- **Sniffin' Glue.** Mark Perry's fanzine, first issue 13 July 1976, last (the twelfth) in August 1977; headlines in felt tip. https://en.wikipedia.org/wiki/Sniffin%27_Glue The text typed on an old child's typewriter, with crossings-out left in; the cover a hand-written scrawl in capitals (Triggs, above).
- **The ransom note.** Letters cut from newspaper headlines. Jamie Reid made the manner at Suburban Press, the political magazine he started in 1970. https://en.wikipedia.org/wiki/Jamie_Reid Helen Wellington-Lloyd cut type from tabloids for the first Sex Pistols flyers, and who came first is disputed; Reid made it one consistent look, balanced in size and weight. Russ Bestley and Paul Burgess, "Fan Artefacts and Doing it Themselves". https://ualresearchonline.arts.ac.uk/id/eprint/13533/1/Bestley%20Burgess%20Fan%20Artefacts.pdf
- The ripped ransom-note lettering of the Sex Pistols logo first appeared on a flyer for the 100 Club, 31 August 1976; the poster of it is black and white. https://collections.vam.ac.uk/item/O1153675/jamie-reid-archive-banner-poster-reid-jamie/
- A 1977 flyer in the same archive is a black and white photocopy whose title the museum writes with its mixed capitals, "SeX PiSTOLS". https://collections.vam.ac.uk/item/O1154693
- **Colour.** The UK sleeve of *Never Mind the Bollocks* (1977) is Dayglo red and yellow with cut-out lettering; the US sleeve is pink with a green logo. https://en.wikipedia.org/wiki/Never_Mind_the_Bollocks,_Here%27s_the_Sex_Pistols The collage for the poster that came with the record has words cut from print on pink and on torn red, over black. https://collections.vam.ac.uk/item/O171337
- **Where it comes from.** Reid's cut-and-paste grew from radical politics and the Situationists (V&A, above); the fanzines reused pictures from the press in the Situationist way, and Reid drew on Dada (Triggs, above).
- **The copier.** Photocopying was used to change the size of a picture and to bring it down to one colour; some bootleg sleeves were stencilled and sprayed (Bestley and Burgess, above).

*(general knowledge, not sourced here)*: tape left showing; torn edges; flyers copied onto coloured paper; a thick marker line round a photo.

## 2. What RSTR can already use, and the overlap with Postmodern

Pedro, 28 Nov 2026 (recorded in spec 11): what he had in mind as postmodern is this cut-and-paste look. Postmodern's photocopy dialect (8.2) already has a copier pass and ten found graphics (`dots`, `slab`, `scribble`, `tape`, `xmarks`, `topo`, `lines`, `torn`, `register`, `redact`). Punk / Zine takes both, as the backlog outline says. The dialect stays in Postmodern until Pedro has seen Punk on the phone (H11). So for a time two styles share a surface. What separates them in the spec:

| | Postmodern photocopy (8.2) | Punk / Zine (8.17) |
|---|---|---|
| The title | Every word in its own face, words collide, one word sliced | Every letter on its own cut scrap (ransom), or one scrawled hand |
| Other text | Cut strips, a paper label | Typewriter text in columns or on strips |
| Colour | Paper, toner, one spot or none | The same, and the paper itself may be a fluorescent sheet |
| Model | Magazine work of the 1990s | Fanzines and flyers of 1976 to 1979 |

## 3. What the style needs, and what the spec asks for

| Need | Why | In the spec (8.17) |
|---|---|---|
| Letters cut from print | Reid; Wellington-Lloyd | The `ransom` lettering: one face, size, case and scrap per letter, from the pairing's `cut` faces |
| A hand | Sniffin' Glue's headlines | The `scrawl` lettering in the pairing's display face: a marker, a stencil or a sprayed face |
| Typed text | Perry's typewriter | Every other level in a typewriter face; crossings-out only as a graphic, never through the user's words |
| The photocopy | Every source | The copier pass is part of the style's ground; Grunge on top is a second copy (7.1) |
| One colour, or Dayglo | The 1976 flyers; the 1977 sleeves | Eight palettes: one black and white, five with one spot colour on white or newsprint, two on a fluorescent sheet |
| Collage | Triggs | A new graphic `scraps`; the photo as a taped scrap, thresholded |
| Stencil and spray | Bestley and Burgess | A new graphic `spray`; stencil and sprayed faces among the pairings |
| A page, not only a poster | The fanzines | The `page` layout: a scrawled head over two typed columns |

Kept out on purpose: safety pins, the flag, the Queen and every other picture of the period (spec 2); words the user did not type (no "NO FUTURE" set for effect); a crossing-out or a redacted bar over any text item (rule 3 of 9.2); band names or logos.

## 4. Fonts checked

Checked on 21 Dec 2026 as in `bauhaus.md` 4: each is `type: google`. Special Elite, Permanent Marker and Rock Salt are Apache-2.0; the others OFL-1.1. `public/LICENSES.txt` must carry the Apache text when R37 bundles them. What each looks like is the chat's reading from memory; none was rendered.

| Family | Weights found | Use |
|---|---|---|
| Special Elite, Cutive Mono | 400 | Typewriter text |
| Permanent Marker, Rock Salt, Covered By Your Grace, Gochi Hand, Reenie Beanie | 400 | Scrawl (a marker or a pen) |
| Sedgwick Ave Display | 400 | Scrawl (a wide marker) |
| Allerta Stencil, Black Ops One | 400 | Scrawl (a stencil) |
| Rubik Spray Paint | 400 | Scrawl (sprayed) |

Already in `src/data/pairings.json`, and the pool the `cut` lists draw from: Anton, Archivo Black, Instrument Serif, Bricolage Grotesque, Unbounded, DM Mono (core); Abril Fatface, Alfa Slab One, Bowlby One, Ultra, Playfair Display, Libre Baskerville, League Gothic, Oswald, Rubik Mono One, Courier Prime, Tinos, Cousine, Space Mono, Stardos Stencil, Saira Stencil One.

A ransom title needs its six `cut` faces at once. That is the largest font request of any style; the 4 s rule of spec 6 holds, and the default pairing cuts only from the core set.

## 5. Palettes

Starting values for the light forms; the chat's own. The sources name the colours (Dayglo red and yellow, pink and green, black and white); none gives a value. Ink on ground is over 4.5:1 in each, the two fluorescent sheets included. R37 writes the dark forms by hand (black paper, the lettering reversed) and may move any value, with a changelog line.

| Id | Name | ground | ink | accent | accent2 |
|---|---|---|---|---|---|
| `punk-xerox` | Xerox | `#EDEBE6` | `#151515` | `#151515` | `#8A8A86` |
| `punk-dayglo` | Dayglo | `#FFE600` | `#111111` | `#FF3B5C` | `#111111` |
| `punk-pink` | Pink sheet | `#FF4FA3` | `#111111` | `#2BD67B` | `#111111` |
| `punk-newsprint` | Newsprint | `#DDD6C6` | `#1A1917` | `#E0261B` | `#F3EFE4` |
| `punk-fluoro-pink` | Fluoro pink | `#F2F0EA` | `#121212` | `#FF2E93` | `#121212` |
| `punk-fluoro-green` | Fluoro green | `#F0EFE9` | `#111111` | `#39E75F` | `#111111` |
| `punk-fluoro-orange` | Fluoro orange | `#F1EEE6` | `#131313` | `#FF5A1F` | `#131313` |
| `punk-red` | Red | `#EDE9E0` | `#141414` | `#E01E1E` | `#F7D417` |

As built (R37, 28 Dec 2026): a `paper` role was added to each palette, the light grounds went a step darker so that a scrap is seen on them, and the reds moved a little for small type on them. The dark forms are R37's. The values are in `src/data/palettes/punk.ts`.

## 6. Left open, for Pedro (H11, H16)

- Whether Postmodern keeps its photocopy dialect (H11, after bundle 18).
- Whether the Raw mood should then draw Punk in the dialect's place. The spec gives Punk 30 in 100 beside it for now.
- Whether a scrawled title is wanted at all, or only the ransom note.
- The name on the Style tile: "Punk". The files and the backlog say Punk / Zine.

## 7. What was read for the build (R37, 28 Dec 2026)

Read through a search, not opened: the hosts of the V&A, of the University of the Arts London and of Penn State are closed to the container that built it. No picture was seen.

- V&A on a flyer of December 1977: a black and white photocopy with "ransom note style text", its title written "NEVER MIND THE BANS / SeX PiSTOLS WILL PLAY". https://collections.vam.ac.uk/item/O1154693 So: capitals with a few small letters among them, and black on white as the ground of the style.
- The lettering first stood on a flyer for the 100 Club, 31 August 1976. https://collections.vam.ac.uk/item/O1153675
- Reid cut letters out because Letraset cost too much; one study finds that size and weight of his letters are set "to create harmony" (Bestley and Burgess, 1 above). So: a row of letters of one size within narrow limits, on one line, not a scatter.
- Mark Perry had "a felt-tip pen and a very old typewriter" when he began Sniffin' Glue; the essay of 2006 names capitals by hand, crossings-out, and photographs over two thirds of the cover of issue 5 (November 1976) (Triggs, 1 above). So: the scrawled head over typed columns, and one large picture.
