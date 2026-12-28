---
id: 175-the-proof-of-the-page-a-state-for-the-page-of-th
type: code
size: S
state: ready
blocked_by: []
touches: tests/front/states.mjs, tests/front/record/
needs_pedro:
place: C-cloud
model:
done_when: STATES in tests/front/states.mjs has a state for each page of the Style tab, and npm run front is equal
claim:
---

# The proof of the page: a state for the page of the Style tab that holds Art Deco (from R36)

Found by the reader of R36 (M5). The ninth tile stands alone on page 3 of 4 on a phone. `adv-style-3` was the page of Light, Dark, finish and marks; it goes to the last page now, so that the proof still looks at it, and page 3 has no state: the record knows no such page. Its tile is read by `run_artdeco` in `tools/appcheck.py` and by the case "advanced: a tap on the choice that is chosen, in each tab". A state more needs a record that is made again, from a commit of main with Art Deco in it.

RS-8 (28 Dec 2026): the tenth tile, Punk, stands on that page too (`run_punk` in `tools/appcheck.py`).

Section: Carried
