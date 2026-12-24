---
id: 137-the-seven-faults-of-the-page-that-the-front-proo
type: code
size: S
state: done
blocked_by: []
touches: src/app/, tests/front/cases.mjs
needs_pedro:
place: C-cloud
model:
done_when: each fault is repaired, and its word in tests/front/cases.mjs is gone, or Pedro said that it stays
claim:
closed: 2026-12-24
---

# The seven faults of the page that the front proof names (from RSTR-1)

Each is a word `fault` in tests/front/cases.mjs. (1) No control shows that it has the focus: a new look, so Pedro says yes first. (2) The rows of choices have no name for a screen reader, though a caption stands beside them. (3) Kept, the seed and the poster do not say their value. (4) After Add layer the focus is on More of the new row. (5) Save, close and Shuffle in 0.03 s: the file is of the new design. (6) Escape does not close the preview, and the focus stays behind it. (7) The page behind the preview is still read. Beside them, found by the fresh reader and old: 3 or 4 very fast taps on Close of the preview can leave the app (closePreview calls history.back() again before popstate comes).
