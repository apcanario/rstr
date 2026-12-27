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

Section: Carried
