---
id: 151-the-unit-tests-in-one-piece-from-9-minutes-to-un
type: code
size: S
state: done
blocked_by: []
touches: src/engine/, tests/
needs_pedro:
place: C-cloud
model: any
done_when: no test is left out or weaker; the engine draws the same designs; the step unit on main is green in one piece
claim:
closed: 2026-12-24
---

# The unit tests in one piece: from 9 minutes to under 5 (from RSTR-3)

The Pages run of 7d2cdec was red: `tests/ahead.test.ts` had a limit of 25 s of real time and the file took 27.4 s. The step took 540 s, on one machine. What was done: docs/CHANGELOG.md, RSTR-4, second.
