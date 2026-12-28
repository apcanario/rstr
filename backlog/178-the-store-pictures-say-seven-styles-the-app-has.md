---
id: 178-the-store-pictures-say-seven-styles-the-app-has
type: code
size: S
state: ready
blocked_by: []
touches: docs/play/shots.py, docs/play/listing.md, docs/play/phone/, docs/play/tablet-10/
needs_pedro:
place: C-cloud
model:
done_when: the caption of the two pictures and the heading in docs/play/listing.md say the number of the styles in STYLE_IDS, and tests/icon.test.ts passes
claim:
---

# The store pictures say Seven styles, the app has ten (from R37)

Found by the reader of R37 (M9). `docs/play/listing.md` has the heading SEVEN STYLES over a list of ten. The caption "Seven styles" is drawn into two pictures of the store kit (`docs/play/shots.py`), and `tests/icon.test.ts` holds the caption to a word of the listing, so the heading and the pictures change together: `python3 docs/play/shots.py` after a build makes the whole kit again. Best done once, when the kit is made for the store, for the pictures show the style tiles too.

Section: Carried
