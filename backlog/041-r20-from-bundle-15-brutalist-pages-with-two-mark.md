---
id: 041-r20-from-bundle-15-brutalist-pages-with-two-mark
type: code
size: M
state: ready
blocked_by: []
touches: src/engine/marks.ts, tests/r20.test.ts
needs_pedro:
place: C-cloud
model:
done_when: on the seed sets named in this item each Brutalist design gets three marks, or tests/r20.test.ts names why not; npm run gate passes
claim:
---

# R20 (from bundle 15): Brutalist pages with two marks in place of three

**R20 (from bundle 15).** 21 Dec 2026, found by the bundle 15 fixer while it applied review bundle 15 M1 (engineering; no open row holds it, so the next row that touches the marks takes it). The marks runs of `tests/r20.test.ts` read seed sets 0 to 199. On the stub, with the third round in, a search past them found Brutalist designs with two free marks: seed sets 0 to 1999 at light and full, unpinned and Heavy, every format, light and dark (64000 designs): 50 (light unpinned 6, light Heavy 18, full unpinned 8, full Heavy 18; seed sets 245, 819, 875, 962, 1317, 1372, 1487, 1596); light only, seed sets 2000 to 7999 (96000 designs): 80 (seed sets 2163, 2254, 2381, 2513, 2800, 3640, 3745, 5397, 6282, 6296, 6489, 7000 (A), 7105, 7647, 7805); a spot check also gave two at full on seed set 7000, 3:4, unpinned and Heavy. Every one is a quarter turn, mostly 3:4 and A. So R20's Done-when line 2 ("every Brutalist design gets three marks or the test names why not") holds over the 200 seed sets the tests and smoke `e2` read, not over every seed. With the real fonts these seeds were not run. Fix: find why a quarter-turned Brutalist page leaves no spot for a third kind (or let the test name why), then widen the runs or pin these seeds.

Section: Carried
