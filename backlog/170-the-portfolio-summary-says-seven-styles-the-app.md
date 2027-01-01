---
id: 170-the-portfolio-summary-says-seven-styles-the-app
type: code
size: S
state: ready
blocked_by: []
touches: portfolio/case.toml
needs_pedro:
place: C-cloud
model:
done_when: `summary` in portfolio/case.toml names the number of styles that STYLE_IDS has, and tools/check.py of apcanario/portfolio passes on the folder
claim:
---

# The portfolio summary says seven styles, the app has eight (from RS-9)

`portfolio/case.toml`, `summary`: "A seven-style poster app with photos, Japanese text and A3 export." The app has eight since R35 (`STYLE_IDS`, `src/engine/spec.ts`); the first stat and `case.md` say eight. No check finds it: the fact gate of the portfolio does not read "seven-style" as a number. R34 changed this word with the count (278b6f4, six to seven); R35 did not. RS-9 left it, for that row changes no text.

RS-7 (27 Dec 2026) wrote "nine-style", with the ninth style. The check of `apcanario/portfolio` was not run: that repo is out of its reach. Close this item when it passes.

RS-8 (28 Dec 2026): ten styles, with Punk; `summary` says "ten-style". The store listing says less: `docs/play/listing.md` has the heading SEVEN STYLES and does not name Punk, and the caption "Seven styles" is drawn into two pictures of the kit (`docs/play/shots.py`), which `tests/icon.test.ts` holds to the listing. The listing is a public text of Pedro, so RS-8 changed neither; the heading, the list and the pictures change together, when he says so.

Section: Carried

1 Jan 2027, half done: `summary` is right ("ten-style"). Left: the check of `apcanario/portfolio`, and the store listing with its two pictures, which still say seven; that text is Pedro's and comes after his answers on items 167, 173 and 176.
