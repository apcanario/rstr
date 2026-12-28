# Font pairings

The starting list for row R3, extended on 27 Nov 2026 for row R21 (Swiss 16 to 32, Brutalist 10 to 32; 80 pairings in all; R21 dropped five Brutalist faces, so 75: Swiss 32, Brutalist 27). Every family here is meant to be on Google Fonts (free to use). The R3 builder checks each one resolves from Google Fonts, drops or swaps any that does not, and records the change. Weights are the ones the styles use; load nothing else.

Sources: Pedro's own picks (23 Nov 2026), Typewolf's "Five Fresh Headline & Body Text Pairings on Google Fonts" (https://www.typewolf.com/blog/google-fonts-combinations), the spike, and this plan's own additions. The Muzli article Pedro linked (https://medium.muz.li/15-google-font-pairings-every-designer-should-save-6468e3534a0e) could not be opened on 23 Nov 2026; add from it when someone can read it.

A pairing is display / text / mono. "Same" means one family does the job.

## Swiss

Single grotesque families first: that is the idiom. Serif contrasts last.

| Id | Display | Text | Mono or labels | From |
|---|---|---|---|---|
| sw-inter-tight | Inter Tight 800 | Inter Tight 400, 500 | same | Spike, approved look. Default |
| sw-inter | Inter 800 | Inter 400 | same | Pedro |
| sw-dm-sans | DM Sans 800 | DM Sans 400 | same | Pedro |
| sw-archivo | Archivo 800 | Archivo 400 | same | Pedro |
| sw-archivo-narrow | Archivo Narrow 700 | Archivo 400 | same | Pedro |
| sw-instrument | Instrument Sans 700 | Instrument Sans 400 | same | Plan |
| sw-geist | Geist 800 | Geist 400 | Geist Mono 400 | Plan |
| sw-hanken | Hanken Grotesk 800 | Hanken Grotesk 400 | same | Plan |
| sw-schibsted | Schibsted Grotesk 800 | Schibsted Grotesk 400 | same | Plan |
| sw-work | Work Sans 800 | Work Sans 400 | same | Plan |
| sw-plex | IBM Plex Sans 700 | IBM Plex Sans 400 | IBM Plex Mono 400 | Plan |
| sw-space | Space Grotesk 700 | Space Grotesk 400 | Space Mono 400 | Plan |
| sw-inter-alegreya | Inter 800 | Alegreya 400, 400 italic (subtitle) | Inter 500 | Pedro |
| sw-franklin-baskerville | Libre Franklin 800 | Libre Baskerville 400, 400 italic | Libre Franklin 500 | Typewolf |
| sw-work-taviraj | Work Sans 700 | Taviraj 400, 400 italic | Work Sans 500 | Typewolf |
| sw-archivo-instrument | Archivo 800 | Instrument Serif 400, 400 italic | Archivo 500 | Plan |

In a serif contrast the serif sets the subtitle only; title, info and caption stay in the grotesque.

### Added 27 Nov 2026 (row R21)

Swiss goes from 16 to 32 pairings. A Swiss pairing now has up to five roles, so that one pairing serves every dialect of spec 8.1 and the type seed never depends on the dialect (spec 6): **display**, **text**, **labels** (a mono, or "same"), **narrow** and **wide** (optional: a second width of the same design, for the width contrast of the Now dialect; where a pairing has none, Now contrasts weights instead), and **serif** (optional, the subtitle of a serif contrast, as before).

Roles the 16 pairings above did not have: labels is the mono already listed where there is one; `sw-inter-tight` takes DM Mono 400 (core, so the default pairing still needs no fetch); the rest use their grotesque at 500, tracked. `sw-archivo` takes narrow Archivo 800 at width 62 and wide at width 125.

Every family below was checked on 27 Nov 2026 against its `@fontsource` package metadata (type `google`, weights and axes as used): `swiss-brutalist.md` section 3.

| Id | Display | Text | Labels | Narrow / wide | Note |
|---|---|---|---|---|---|
| sw-chivo | Chivo 900 | Chivo 400 | Chivo Mono 400 | | A grotesque with a real black weight |
| sw-host | Host Grotesk 800 | Host Grotesk 400 | same | | |
| sw-public | Public Sans 800 | Public Sans 400 | same | | Franklin model |
| sw-albert | Albert Sans 800 | Albert Sans 400 | same | | |
| sw-onest | Onest 800 | Onest 400 | same | | |
| sw-golos | Golos Text 800 | Golos Text 400 | same | | |
| sw-radio-canada | Radio Canada Big 700 | Radio Canada Big 400 | same | | 700 is its heaviest |
| sw-be-vietnam | Be Vietnam Pro 800 | Be Vietnam Pro 400 | same | | |
| sw-rethink | Rethink Sans 800 | Rethink Sans 400 | same | | |
| sw-reddit | Reddit Sans 800 | Reddit Sans 400 | Reddit Mono 400 | | |
| sw-barlow | Barlow 800 | Barlow 400 | same | Barlow Condensed 700 | Two widths as two families |
| sw-sofia | Sofia Sans 800 | Sofia Sans 400 | same | Sofia Sans Extra Condensed 800 | |
| sw-mona | Mona Sans 800 | Mona Sans 400 | same | Mona Sans 800 at width 75 / at width 125 | One family, a width axis: the Univers idea with a free face |
| sw-hubot | Hubot Sans 800 | Hubot Sans 400 | same | Hubot Sans 800 at width 75 / at width 125 | |
| sw-archivo-widths | Archivo 800 | Archivo 400 | same | Archivo 800 at width 62 / at width 125 | |
| sw-arimo | Arimo 700 | Arimo 400 | Cousine 400 | | The free metric stand-in for Arial: the nearest thing to the default grotesque |

## Postmodern

Heavy display, an italic serif for the subtitle, a mono for info and caption. Heavy: the third face of the photocopy dialect's title words (spec 8.2: display, serif and heavy), a bundled core face so it is always there (R6).

| Id | Display | Subtitle | Mono | Heavy | From |
|---|---|---|---|---|---|
| pm-bricolage | Bricolage Grotesque 800 | Instrument Serif italic | DM Mono 400 | Anton 400 | Spike, approved look. Default |
| pm-rubik-trirong | Rubik 800 | Trirong 400 italic | Space Mono 400 | Archivo Black 400 | Typewolf |
| pm-syne-fraunces | Syne 800 | Fraunces 400 italic | DM Mono 400 | Anton 400 | Plan |
| pm-unbounded-young | Unbounded 700 | Young Serif 400 | JetBrains Mono 400 | Archivo Black 400 | Plan |
| pm-familjen-gloock | Familjen Grotesk 700 | Gloock 400 | IBM Plex Mono 400 | Anton 400 | Plan |
| pm-eczar-gentium | Eczar 800 | Gentium Book Plus 400 italic | Courier Prime 400 | Archivo Black 400 | Typewolf (two serifs; their Gentium Basic is now Gentium Book Plus) |
| pm-darker-playfair | Darker Grotesque 900 | Playfair Display 400 italic | Space Mono 400 | Anton 400 | Plan |
| pm-rubikmono-cormorant | Rubik Mono One 400 | Cormorant Garamond 500 italic | DM Mono 400 | Archivo Black 400 | Plan |

## Brutalist

Heavy only. The display face carries the poster; everything else is mono.

| Id | Display | Mono | From |
|---|---|---|---|
| br-anton | Anton 400 | DM Mono 400 | Spike, shown |
| br-archivo-black | Archivo Black 400 | DM Mono 400 | Spike, shown |
| br-bebas | Bebas Neue 400 | IBM Plex Mono 400 | Plan |
| br-big-shoulders | Big Shoulders Display 900 | JetBrains Mono 400 | Plan |
| br-oswald | Oswald 700 | IBM Plex Mono 400 | Plan |
| br-alfa | Alfa Slab One 400 | Courier Prime 400 | Plan |
| br-dela | Dela Gothic One 400 | Space Mono 400 | Plan |
| br-bowlby | Bowlby One 400 | Courier Prime 400 | Plan |
| br-archivo-wide | Archivo 900 at width 125 | Archivo Narrow 500 (in place of mono) | Pedro's Archivo + Archivo Narrow, pushed to the extremes |

### Added 27 Nov 2026 (row R21)

Brutalist was planned to go from 10 to 32 pairings; R21 kept 27 (five dropped by measurement, below), so 75 pairings in all. A Brutalist pairing now has three roles, so that one pairing serves every dialect of spec 8.3: **display** (Heavy and Neo titles), **mono**, and **plain** (the Raw dialect's face: a default-looking serif, sans or mono). Tinos, Arimo and Cousine are the free metric stand-ins for Times New Roman, Arial and Courier New.

Plain for the 10 pairings above: `br-anton` DM Mono 400 (core, so the default pairing still needs no fetch; R21 set it without its 500, which is not in the core set); `br-archivo-black` Instrument Serif 400 (core); `br-bebas`, `br-alfa` Tinos 400, 700 (and `br-league`, dropped by R21); `br-big-shoulders`, `br-oswald`, `br-archivo-wide` Arimo 400, 700; `br-dela`, `br-bowlby` Cousine 400, 700.

| Id | Display | Mono | Plain | Note |
|---|---|---|---|---|
| br-anybody | Anybody 900 | JetBrains Mono 400 | Arimo 400, 700 | Width axis (50 to 150): drawn at its normal width until a type part reads a width |
| br-climate | Climate Crisis 400 | Space Mono 400 | Tinos 400, 700 | Very heavy |
| br-rubik-mono | Rubik Mono One 400 | DM Mono 400 | Cousine 400, 700 | |
| br-sofia-xc | Sofia Sans Extra Condensed 900 | IBM Plex Mono 400 | Tinos 400, 700 | |
| br-saira-xc | Saira Extra Condensed 900 | Space Mono 400 | Arimo 400, 700 | |
| br-barlow-c | Barlow Condensed 900 | Courier Prime 400 | Tinos 400, 700 | |
| br-fjalla | Fjalla One 400 | IBM Plex Mono 400 | Arimo 400, 700 | |
| br-chivo | Chivo 900 | Chivo Mono 400 | Tinos 400, 700 | |
| br-unbounded | Unbounded 900 | DM Mono 400 | DM Mono 400 | Mono and plain are core (DM Mono 400 only; R21 fixes dropped its 500, which is not core); Unbounded 900 is fetched (the core set has Unbounded 800) |
| br-stencil | Big Shoulders Stencil 900 | JetBrains Mono 400 | Cousine 400, 700 | Stencil |
| br-saira-stencil | Saira Stencil One 400 | Space Mono 400 | Arimo 400, 700 | Stencil |
| br-stardos | Stardos Stencil 700 | Courier Prime 400 | Tinos 400, 700 | Stencil serif |
| br-ultra | Ultra 400 | Courier Prime 400 | Tinos 400, 700 | Heavy slab (Apache-2.0) |
| br-abril | Abril Fatface 400 | DM Mono 400 | Tinos 400, 700 | Heavy didone |
| br-space-mono | Space Mono 700 | Space Mono 400 | Cousine 400, 700 | A mono as the display |
| br-tinos | Tinos 700 | Cousine 400 | Tinos 400, 700 | The default serif, stretched |
| br-arimo | Arimo 700 | Cousine 400 | Arimo 400, 700 | The default sans, stretched |
| br-doto | Doto 900 | DM Mono 400 | Cousine 400, 700 | Dot matrix |

R21 measures every display face in the Heavy title (spec 8.3: every line at full width inside the 0.55 to 1.9 stretch, in every format) with its real font files. A face that cannot do it is dropped from this table with a changelog line; it is not kept with a fallback.

Dropped by R21 (28 Nov 2026), measured with their real files (spec 9.2 over 200 seed sets per format, every text variant, light and dark: 2,800 designs per format; every face kept: no fallback in any format):

| Id | Display | Why | Fallbacks in 1:1, 3:4, 9:16, A |
|---|---|---|---|
| br-six | Six Caps 400 | Ultra-condensed: a title of one to four words at full width is too tall for the title area even at the least stretch (0.55) | 18 of 72 designs in the first probe (20 seed sets per format) |
| br-league | League Gothic 400 (from R3) | Condensed: the same, less often | 40, 50, 24, 54 |
| br-antonio | Antonio 700 | Condensed: the same | 18, 26, 20, 34 |
| br-lexend | Lexend Zetta 900 | Ultra-wide: an eight-word title's lines at full width fall under the 40 px minimum (rule 5), and three-word titles do not fit | 14, 10, 2, 14 |
| br-martian | Martian Mono 800 | Wide mono: three-word titles do not fit | 0, 8, 2, 10 |

## Vaporwave

A wide or retro display, a clean tracked sans for the subtitle, a pixel face for the window.

| Id | Display | Subtitle | Pixel | From |
|---|---|---|---|---|
| vp-unbounded | Unbounded 800 | Inter Tight 500 | Silkscreen 400 | Spike, shown |
| vp-krona | Krona One 400 | Space Grotesk 500 | VT323 400 | Plan |
| vp-audiowide | Audiowide 400 | Michroma 400 | Pixelify Sans 500 | Plan |
| vp-syncopate | Syncopate 700 | Syncopate 400 | Press Start 2P 400 | Plan |
| vp-orbitron | Orbitron 900 | Space Mono 400 | VT323 400 | Plan |
| vp-monoton | Monoton 400 | Michroma 400 | Silkscreen 400 | Plan |
| vp-playfair | Playfair Display 900 italic | Cormorant Garamond 500 | DotGothic16 400 | Plan (the serif vapor look) |
| vp-cormorant-proza | Cormorant Garamond 700 italic | Proza Libre 400 | VT323 400 | Typewolf |

**The script** (25 Dec 2026, the second draw of spec 8.4): each pairing has a brush script for the second line. Mr Dafoe 400: vp-audiowide, vp-orbitron, vp-playfair. Kaushan Script 400: vp-krona, vp-cormorant-proza. Damion 400: vp-syncopate, vp-monoton. All three are on Google Fonts under the OFL, taken from `@fontsource` 5.3.1. vp-unbounded, the default, takes Instrument Serif 400 italic, a core face. Shares in 100, for new type seeds only: krona 16, audiowide 16, orbitron 16, syncopate 14, monoton 14, playfair 11, cormorant-proza 9, unbounded 4.

## Tiles (row R38)

Spec 8.12: a condensed heavy grotesque for the display (the title, upper case, scaled one way only, to fit its tile) with a text serif for the text (statements, lists, figures). Default Anton with Instrument Serif, both core, so the default draws offline. The candidates of 8.12 (from memory of Google Fonts) were each taken from npm as `@fontsource/<family>` (metadata type `google`, 14 Dec 2026) by `tools/fetch_fonts.py --from npm`: every one resolved, with the weights below. Archivo at its narrowest is the alias `Archivo ExtraCondensed` (width 62) the Swiss pairings already use. The mono is DM Mono 400 (core), a role every pairing has; Tiles sets nothing in it.

| Id | Display | Text | Mono or labels | From |
|---|---|---|---|---|
| ti-anton | Anton 400 | Instrument Serif 400 | DM Mono 400 | Spec 8.12 default |
| ti-league | League Gothic 400 | Newsreader 400 | DM Mono 400 | 8.12; the sketch's serif |
| ti-bebas | Bebas Neue 400 | Source Serif 4 400 | DM Mono 400 | 8.12 |
| ti-oswald | Oswald 700 | Lora 400 | DM Mono 400 | 8.12 |
| ti-antonio | Antonio 700 | Literata 400 | DM Mono 400 | 8.12 |
| ti-barlow | Barlow Condensed 800 | Fraunces 400 | DM Mono 400 | 8.12 |
| ti-sofia | Sofia Sans Extra Condensed 900 | EB Garamond 400 | DM Mono 400 | 8.12 |
| ti-fjalla | Fjalla One 400 | Libre Caslon Text 400 | DM Mono 400 | 8.12 |
| ti-shoulders | Big Shoulders Display 900 | Newsreader 400 | DM Mono 400 | 8.12 |
| ti-archivo | Archivo ExtraCondensed 900 | Source Serif 4 400 | DM Mono 400 | 8.12 (Archivo at its narrowest) |

R38 measures every pairing as R21 measured Brutalist's: 9.2 and Tiles' tile rules with its real files, every text variant, light and dark, in every format (the smoke run, part `tiles`, "each pairing, real fonts"). League Gothic and Antonio, dropped from Brutalist by R21 because they cannot fill a full-width line, are kept here: Tiles scales the title to fit its tile and never stretches it, so that failure cannot arise. None was dropped or swapped (the R38 changelog entry has the run's figures).

## Bauhaus (row R33)

Spec 8.13: sans serif only, one or two families; the title in the display face at its heaviest, every other item at 400; labels in the pairing's `labels` face where it has one. Default Archivo Black with Inter Tight, labels DM Mono, all core, so the default draws offline. The other ten are the candidates of 8.13, each taken from npm as `@fontsource/<family>` (metadata type `google`) by `tools/fetch_fonts.py --from npm` on 21 Dec 2026: every one resolved with the weights below (Josefin Sans tops at 700, Comfortaa at 700, Staatliches has 400 only). Libre Franklin and Work Sans were already in the bundle from R21. Every pairing takes the gothic Japanese voice. The mono is DM Mono 400 (core), a role every pairing has.

| Id | Display | Text | Labels | From |
|---|---|---|---|---|
| bh-archivo-black | Archivo Black 400 | Inter Tight 400 | DM Mono 400 | Spec 8.13 default |
| bh-jost | Jost 900 | Jost 400 | (text) | 8.13 |
| bh-josefin | Josefin Sans 700 | Josefin Sans 400 | (text) | 8.13 |
| bh-spartan | League Spartan 900 | League Spartan 400 | (text) | 8.13 |
| bh-outfit | Outfit 900 | Outfit 400 | (text) | 8.13 |
| bh-poppins | Poppins 900 | Poppins 400 | (text) | 8.13 |
| bh-kumbh | Kumbh Sans 900 | Kumbh Sans 400 | (text) | 8.13 |
| bh-franklin | Libre Franklin 900 | Libre Franklin 400 | (text) | 8.13 |
| bh-work | Work Sans 900 | Work Sans 400 | (text) | 8.13 |
| bh-comfortaa | Comfortaa 700 | Jost 400 | (text) | 8.13 |
| bh-staatliches | Staatliches 400 | Jost 400 | (text) | 8.13; capitals only, so a Dessau title shows capitals (accepted by 8.13) |

R33 measures every pairing as R21 measured Brutalist's: 9.2 with its real files, every text variant, light and dark, in every format (the smoke run, part `bauhaus`, "each pairing, real fonts"). None was dropped or swapped on the stub; the real-font figures are in the R33 changelog entry.

## De Stijl (row R34)

How often each is drawn: `share` in `pairings.json`, spec 8.14, "The second draw" (RSTR-8).

Spec 8.14: a square-built display face in capitals and a grotesque for the rest; subheads and the values of data in the bold of the text face. Default Silkscreen with Inter Tight, all core, so the default draws offline. All twelve candidates of 8.14 are kept: each is `type: google` and OFL-1.1 on npm (25 Dec 2026), and each passes 9.2 with its real files in every format, light and dark, with every text variant (the smoke run, part `destijl`, "each pairing, real fonts"). "Advance" is the mean width of a capital in ems, read from the files: the layout keeps room for the widest. None is van Doesburg's alphabet (`destijl.md` 4). Which ones read wrong is Pedro's call (H16).

| Id | Display | Text | Bold | Advance | From |
|---|---|---|---|---|---|
| ds-silkscreen | Silkscreen 400 | Inter Tight 400 | Inter Tight 700 | 0.65 | Spec 8.14 default |
| ds-tiny5 | Tiny5 400 | Work Sans 400 | Work Sans 700 | 0.50 | 8.14 |
| ds-jersey | Jersey 10 400 | Public Sans 400 | Public Sans 700 | 0.35 | 8.14 |
| ds-pixelify | Pixelify Sans 700 | Inter 400 | Inter 700 | 0.52 | 8.14 |
| ds-tektur | Tektur 900 | Tektur 400 | Tektur 700 | 0.55 | 8.14 |
| ds-oxanium | Oxanium 800 | Oxanium 400 | Oxanium 700 | 0.55 | 8.14 |
| ds-chakra | Chakra Petch 700 | Chakra Petch 400 | Chakra Petch 700 | 0.53 | 8.14 |
| ds-rajdhani | Rajdhani 700 | Rajdhani 400 | Rajdhani 700 | 0.44 | 8.14 |
| ds-teko | Teko 700 | Teko 400 | Teko 700 | 0.41 | 8.14 |
| ds-squada | Squada One 400 | Archivo 400 | Archivo 700 | 0.38 | 8.14 |
| ds-unica | Unica One 400 | Work Sans 400 | Work Sans 700 | 0.42 | 8.14 |
| ds-big-shoulders | Big Shoulders Display 900 | Archivo 400 | Archivo 700 | 0.40 | 8.14 |

## Constructivist (row R35)

Spec 8.15: a heavy condensed display face in capitals and a grotesque for the rest; subtitles and the values of data in the bold of the text face. Default Anton with Inter Tight, all core, so the default draws offline. All eleven candidates of 8.15 are kept: Russo One, Roboto Condensed and Passion One are new here, `type: google` and OFL-1.1 on npm (27 Dec 2026); each passes 9.2 with its real files in every format, light and dark (the smoke part `constructivist`).

| Id | Display | Text | Bold | From |
|---|---|---|---|---|
| cv-anton | Anton 400 | Inter Tight 400 | Inter Tight 700 | Spec 8.15 default |
| cv-oswald | Oswald 700 | Oswald 400 | Oswald 700 | 8.15 |
| cv-bebas | Bebas Neue 400 | Work Sans 400 | Work Sans 700 | 8.15 |
| cv-league | League Gothic 400 | Public Sans 400 | Public Sans 700 | 8.15 |
| cv-fjalla | Fjalla One 400 | Archivo 400 | Archivo 700 | 8.15 |
| cv-staatliches | Staatliches 400 | Jost 400 | Jost 700 | 8.15 |
| cv-russo | Russo One 400 | Golos Text 400 | Golos Text 700 | 8.15 |
| cv-roboto-c | Roboto Condensed 900 | Roboto Condensed 400 | Roboto Condensed 700 | 8.15 |
| cv-big-shoulders | Big Shoulders Display 900 | Archivo 400 | Archivo 700 | 8.15 |
| cv-archivo-xc | Archivo ExtraCondensed 900 | Archivo 400 | Archivo 700 | 8.15 |
| cv-passion | Passion One 900 | Work Sans 400 | Work Sans 700 | 8.15 |

## Art Deco (row R36)

Spec 8.16: a display face of the period, a classical one or tall capitals, with a light text face set wide. Default Anton with Instrument Serif, both core, so the default draws offline. Of the fourteen candidates of 8.16 eleven are kept; Limelight, Federo, Cinzel, Marcellus, Forum, Italiana, Bodoni Moda, Six Caps, Tenor Sans and Raleway are new here, `type: google` and OFL-1.1 on npm (27 Dec 2026). Each passes 9.2 with its real files in every format, light and dark (the smoke part `artdeco`).

Dropped, the three hairline faces that `artdeco.md` 4 doubted: the upright of the capital I, measured on the real files, is 0.033 em in Poiret One (`ad-poiret`), 0.041 em in Gruppo (`ad-gruppo`) and 0.048 em in Julius Sans One (`ad-julius`). The thinnest that is kept, Six Caps, has 0.063 em in a face that comes out twice as tall.

| Id | Display | Text | Bold | From |
|---|---|---|---|---|
| ad-anton | Anton 400 | Instrument Serif 400 | Instrument Serif 400 | Spec 8.16 default |
| ad-limelight | Limelight 400 | Josefin Sans 400 | Josefin Sans 700 | 8.16 |
| ad-federo | Federo 400 | Tenor Sans 400 | Tenor Sans 400 | 8.16 |
| ad-cinzel | Cinzel 700 | Raleway 400 | Raleway 700 | 8.16 |
| ad-marcellus | Marcellus 400 | Jost 400 | Jost 700 | 8.16 |
| ad-forum | Forum 400 | Tenor Sans 400 | Tenor Sans 400 | 8.16 |
| ad-italiana | Italiana 400 | Raleway 400 | Raleway 700 | 8.16 |
| ad-bodoni | Bodoni Moda 800 | Josefin Sans 400 | Josefin Sans 700 | 8.16 |
| ad-abril | Abril Fatface 400 | Raleway 400 | Raleway 700 | 8.16 |
| ad-monoton | Monoton 400 | Josefin Sans 400 | Josefin Sans 700 | 8.16 |
| ad-sixcaps | Six Caps 400 | Josefin Sans 400 | Josefin Sans 700 | 8.16 |

## Punk / Zine (row R37)

Spec 8.17: a hand for the scrawled title (a marker, a pen, a stencil or a sprayed face), a typewriter for everything else, and six faces that a ransom title is cut from: different in kind (a fat face, a slab, a heavy grotesque, a condensed face, a serif, a typewriter). The default uses core faces alone, the six too. All twelve candidates are kept. Permanent Marker, Rock Salt, Covered By Your Grace, Gochi Hand, Reenie Beanie, Sedgwick Ave Display, Allerta Stencil, Black Ops One, Rubik Spray Paint and Special Elite are new here, `type: google` on npm (28 Dec 2026); Permanent Marker, Rock Salt and Special Elite are Apache-2.0, the rest OFL-1.1. Each pairing passes 9.2 with its real files in every format, light and dark (the smoke part `punk`).

Changed from the candidates: Cutive Mono is not used. Its lines are hairlines, and typed at 23 px under the copier's grain it came out grey on the first sheets; `pk-rocksalt` types in Special Elite, `pk-reenie` in Courier Prime, `pk-blackops` in Space Mono.

| Id | Display (scrawl) | Text (typed) | Cut (ransom) | From |
|---|---|---|---|---|
| pk-core | Anton 400 | DM Mono 400 | Anton 400, Archivo Black 400, Instrument Serif 400, Bricolage Grotesque 800, Unbounded 800, DM Mono 400 | Spec 8.17 default |
| pk-marker | Permanent Marker 400 | Special Elite 400 | Anton 400, Alfa Slab One 400, Archivo Black 400, Playfair Display 900, Oswald 700, Courier Prime 700 | 8.17 |
| pk-rocksalt | Rock Salt 400 | Special Elite 400 | Bowlby One 400, Abril Fatface 400, League Gothic 400, Libre Baskerville 700, Rubik Mono One 400, Courier Prime 700 | 8.17 |
| pk-grace | Covered By Your Grace 400 | Courier Prime 400 | Ultra 400, Anton 400, Archivo Black 400, Tinos 700, Oswald 700, Space Mono 700 | 8.17 |
| pk-gochi | Gochi Hand 400 | Special Elite 400 | Alfa Slab One 400, Abril Fatface 400, League Gothic 400, Archivo Black 400, Tinos 700, Cousine 700 | 8.17 |
| pk-reenie | Reenie Beanie 400 | Courier Prime 400 | Bowlby One 400, Ultra 400, Oswald 700, Playfair Display 900, Anton 400, Courier Prime 700 | 8.17 |
| pk-sedgwick | Sedgwick Ave Display 400 | Space Mono 400 | Archivo Black 400, Abril Fatface 400, Anton 400, Rubik Mono One 400, Libre Baskerville 700, Space Mono 700 | 8.17 |
| pk-stardos | Stardos Stencil 700 | Courier Prime 400 | Ultra 400, League Gothic 400, Archivo Black 400, Playfair Display 900, Alfa Slab One 400, Cousine 700 | 8.17 |
| pk-allerta | Allerta Stencil 400 | Special Elite 400 | Anton 400, Bowlby One 400, Abril Fatface 400, Oswald 700, Tinos 700, Courier Prime 700 | 8.17 |
| pk-blackops | Black Ops One 400 | Space Mono 400 | Alfa Slab One 400, Archivo Black 400, League Gothic 400, Libre Baskerville 700, Bowlby One 400, Space Mono 700 | 8.17 |
| pk-saira | Saira Stencil One 400 | Cousine 400 | Ultra 400, Anton 400, Rubik Mono One 400, Playfair Display 900, Oswald 700, Cousine 700 | 8.17 |
| pk-spray | Rubik Spray Paint 400 | Courier Prime 400 | Archivo Black 400, Alfa Slab One 400, Abril Fatface 400, League Gothic 400, Tinos 700, Courier Prime 700 | 8.17 |

## Japanese voices (R32, spec 8.11)

Each pairing names one of four voices in `pairings.json` (`jp`); a design with Japanese sets its Japanese characters in it.

| Voice | Family | Weights | Pairings |
|---|---|---|---|
| gothic | Noto Sans JP | 400, 700, 900 | every Swiss pairing; every Bauhaus pairing; every De Stijl pairing; Postmodern pm-syne-fraunces, pm-familjen-gloock, pm-darker-playfair; Vaporwave vp-krona, vp-syncopate, vp-orbitron; Tiles ti-bebas, ti-oswald, ti-antonio |
| heavy | Dela Gothic One | 400 | every Brutalist pairing; every Constructivist pairing; every Punk pairing; pm-rubikmono-cormorant; vp-unbounded; ti-anton, ti-barlow, ti-sofia, ti-shoulders, ti-archivo |
| mincho | Shippori Mincho | 400, 800 | pm-eczar-gentium; vp-playfair, vp-cormorant-proza; ti-league, ti-fjalla; every Art Deco pairing |
| rounded | M PLUS Rounded 1c | 400, 800 | pm-bricolage, pm-rubik-trirong, pm-unbounded-young; vp-audiowide, vp-monoton |
