# Signature look: rstr mockups

`SIGNATURE-UI.md` (one level up) is the single source of Pedro's signature UI, copied from its home in apcanario/groovebox on 7 Dec 2026 and never edited here.

- `rstr-style-signature.jpg`: Simple, Style tab, in the signature look, dark. The four style tiles are black and the selected one takes the paper fill, no tick box (Pedro, 6 Dec 2026: "The style pick tiles in rstr shouldn't be colored. Black"). Shuffle is the only hue.
- `rstr-colour-signature.jpg`: Advanced, Colour tab.
- `gen.py`: the source. It is grv's `docs/design/signature/gen.py` cut to the two rstr screens and pointed at bundled font files; it reads the posters in `portfolio/shots/`. Run it with `ROOT` holding `@material-symbols/svg-400`, `@fontsource/newsreader` and `@fontsource/anton` in `node_modules/`, and `REPOS/rstr` this repo.

Both mockups were redrawn on 7 Dec 2026 from that source, because the copies Pedro saw on 6 Dec stayed in that chat's workspace. They are one-to-one with the screens of that day; where they and spec 10 disagree, R40 decides. Known: the Type lock's value "Hanken Grotesk" overflows its tile at 360 px in the style mockup; the build shrinks it to fit (source section 3, rule 6).
