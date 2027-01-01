---
id: 179-the-nightly-run-is-red-since-art-deco-and-punk-n
type: code
size: M
state: inbox
blocked_by: []
touches:
needs_pedro:
place:
model:
done_when:
claim:
---

# The nightly run is red since Art Deco and Punk: nine unit tests

Read on 1 Jan 2027 in the runs 52291602365 (28 Dec), 52510915030, 52736750894 and 52956074925 (31 Dec), the first ones with Art Deco and Punk. All smoke parts are green. The same nine unit tests of 1356 fail at the full counts, in four files:

- Art Deco: controls shown for a design that they do not change; values that drop the design to the fallback; `tests/marks.test.ts`, light and full: 66 and 71 of 800 designs with fewer than two marks (the limit is 5 in 100).
- Punk: `tests/marks.test.ts`, light and full: text #FF3B5C on #FFE600, seed A4DD-FF57 at 1:1; `tests/photo.test.ts`: the count of roles.
- Tiles, `tests/moods.test.ts`: 13.5 of 100 under Geometric (20, give or take 6, is asked); 150 designs where 180 are expected.

The open issue is 38, "Full run failed". The cause was not looked for. A limit is not made wider to get it green.

Section: Carried
