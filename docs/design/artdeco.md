# Art Deco

The design note for the Art Deco style (spec 8.16, row R36). Written in the design chat of 21 Dec 2026 (Fable 5.2). The spec is the rule; this file is the reason. How to read the sourcing: `bauhaus.md`, second paragraph.

## 1. What it is

- The name comes from the Exposition internationale des arts décoratifs et industriels modernes, Paris, April to October 1925. The term was first printed in 1966, in the title of an exhibition, and spread with Bevis Hillier's book of 1968. https://en.wikipedia.org/wiki/Art_Deco
- **Motifs:** stepped forms, sunbursts, zigzags, chevrons, geometric simplification taken from Cubism, stylised flowers. Same page. The pavilions of 1925 used stylised floral elements, stepped forms, sunbursts and zigzags. https://metropolismag.com/projects/exhibition-started-international-style-art-deco/
- **Symmetry:** the fair's buildings are described by their symmetrical forms; walls were stepped symmetrically; the sunburst over the Galeries Lafayette pavilion is called a hallmark. https://www.dezeen.com/2025/03/31/1925-paris-exposition-roundup-art-deco-centenary/
- **Materials and colour:** bright colour early (after Fauvism and the Ballets Russes), ebony and ivory; later chrome, steel, aluminium and Bakelite. Streamline Moderne, the form of the 1930s, has curves and smooth surfaces (Wikipedia, above).
- **Posters:** travel posters of the 1920s with simple images on one flat colour; Cassandre's *Normandie* (1935) (Wikipedia, above). Cassandre's *Au Bucheron* (1923) frames its subject with stepped golden forms like rays; *Nord Express* (1927), *L'Atlantique* (1931). https://www.dezeen.com/2025/03/21/cassandre-art-deco-centenary/ *Bûcheron* took a first prize at the 1925 exhibition. https://en.wikipedia.org/wiki/Cassandre
- **Lettering:** Cassandre used capitals only and joined the lettering to the picture. https://artyfactory.com/graphic_design/graphic_designers/cassandre.htm
- **Faces:** Cassandre's Bifur, capitals only, each letter cut down to its telling part, with Acier Noir after it and Peignot in 1937. The dates differ by source: Bifur 1928 (Dezeen) or 1929 (Wikipedia, Artyfactory); Acier Noir 1935 or 1936. Morris Fuller Benton's Broadway (designed 1927, American Type Founders): heavy geometric letters with a strong contrast of thick and thin. https://en.wikipedia.org/wiki/Broadway_(typeface)

*(general knowledge, not sourced here)*: gold on black as the first thing the style brings to mind; fans and scallops; frames of two or three lines with stepped corners; small diamonds between lines of text; wide letterspacing; pastel colour in the streamlined buildings of the 1930s.

## 2. What RSTR does not have: a centred page

Every style so far sets text from a side: Swiss says "never centred" (8.1), Tschichold's rule. Vaporwave centres its title (8.4) but nothing else in it is held to an axis. Art Deco is the reverse case: the axis is the design. So the row builds a **centred layout family** (spec 8.16, "The centred family") as a shared piece, not as part of this one style: an axis, text centred on it line by line, and a way to make any library graphic symmetrical by drawing its left half and reflecting it. A later style or a Mix pair can use it.

What it can already use, from the shared library: `rays` (the sunburst), `tri` (chevrons), `steps`, `arcs`, `rings`, `disc`, `lines`, `quarter`, `squares`, `gradgrid`, `bars`.

## 3. What the style needs, and what the spec asks for

| Need | Why | In the spec (8.16) |
|---|---|---|
| Symmetry on a centre axis | The buildings of 1925 | The centred family: every text line centred on the axis, every graphic mirrored about it (both tested, the second on pixels) |
| Sunburst | A hallmark | `rays` as a fan, mirrored; the `sunrise` layout |
| Stepped forms | Every source | A new graphic `ziggurat`; the `tower` and `pylons` layouts; frames with stepped corners |
| Zigzag and chevron | Wikipedia, Metropolis | A new graphic `zigzag`; `tri` as stacked chevrons; the `chevrons` layout |
| Fans and scallops | *(general knowledge)* | A new graphic `scallop`; the `fan` layout |
| Capitals only | Cassandre | Titles upper case by rule, tracked 0.06 to 0.30 em |
| Lettering joined to the frame | Cassandre | The title may be tracked out to a fixed measure; frames, rules and small ornaments are the layout's own |
| Gold, black, chrome, lacquer | Wikipedia; *(general knowledge)* | Eight palettes; the accent is the metal |
| A picture in a shaped panel | The travel posters | The photo in an arch, a disc or an octagon on the axis |

Kept out on purpose: the figures, liners and locomotives of the posters, and stylised flowers (spec 2: no figurative illustration); Bifur, Peignot and Broadway (licensed, spec 2; the free faces below stand in); airbrushed shading (a blend: 8.0 gives blends to Swiss Now and Vaporwave only; here `shade` runs in steps); any text set from a side.

## 4. Fonts checked

Checked on 21 Dec 2026 as in `bauhaus.md` 4: each is `type: google`, OFL-1.1. Which is a deco face and which a classical one is the chat's reading from memory; none was rendered. Three are hairline faces (Poiret One, Gruppo, Julius Sans One) and may read too thin as a title under a finish; R36 measures each and drops what does not hold.

| Family | Weights found | Kind *(the chat's reading)* |
|---|---|---|
| Limelight | 400 | Thick and thin, after the Broadway manner |
| Poiret One, Gruppo, Julius Sans One | 400 | Thin geometric capitals |
| Federo | 400 | Display sans of the period |
| Cinzel | 400 to 900 | Inscriptional capitals |
| Marcellus, Forum, Italiana | 400 | Classical display |
| Bodoni Moda | 400 to 900 | Didone |
| Six Caps | 400 | Very tall condensed capitals |
| Tenor Sans | 400 | Text sans |
| Raleway | 100 to 900 | Text sans |

Already in `src/data/pairings.json`: Anton and Instrument Serif (core), Abril Fatface, Monoton. Jost and Josefin Sans are in `bauhaus.md` 4. Checked and not used: Fascinate, Bungee Inline, Oranienbaum, Yeseva One.

## 5. Palettes

Starting values for the light forms; the chat's own. No source gives a value; "gold and black" is general knowledge and the pastel set (Coral) rests on nothing read in this chat. Ink on ground is over 4.5:1 in each. The gold reaches about 2.6:1 on the light grounds, so it is a colour for shapes and large type, never for small text. The dark forms carry the look most people expect (black or deep colour with gold); R36 writes them by hand and may move any value, with a changelog line.

| Id | Name | ground | ink | accent | accent2 |
|---|---|---|---|---|---|
| `artdeco-gilt` | Gilt | `#F3EBD8` | `#14110D` | `#B8892B` | `#6E6657` |
| `artdeco-jade` | Jade | `#EFE9DA` | `#10231E` | `#1F7A62` | `#B8892B` |
| `artdeco-lacquer` | Lacquer | `#F2E8D5` | `#17100E` | `#B3261E` | `#B8892B` |
| `artdeco-sapphire` | Sapphire | `#EEE9DC` | `#0F1C3A` | `#1F3F8F` | `#B8892B` |
| `artdeco-silver` | Silver | `#E9EAEA` | `#121416` | `#6F7B86` | `#B03A2E` |
| `artdeco-coral` | Coral | `#F6E3D3` | `#1E2A33` | `#E07A5F` | `#3D9A9B` |
| `artdeco-ebony` | Ebony | `#F5F0E1` | `#0E0D0C` | `#8A6A3B` | `#C9B88E` |
| `artdeco-plum` | Plum | `#F0E6E2` | `#24121F` | `#6B2D5C` | `#B8892B` |

The dark forms are R36's (27 Dec 2026): a black or a deep colour with one metal, or the red of Lacquer. No light value was moved.

## 6. Left open, for Pedro after the first sheets (H16)

- Whether a new design in this style should start in the dark form. The spec leaves the mode alone (3: Shuffle never changes it).
- Whether the hairline faces stay.
- Whether a second manner is wanted for the streamlined 1930s (level speed lines, rounded corners). Not specified.
- Whether marks belong on a symmetrical page at all. The spec places them in mirrored pairs.
