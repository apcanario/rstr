---
id: 006-b4-the-first-nightly-run-and-the-limits-of-the-r
type: code
size: S
state: done
blocked_by: []
touches: .github/workflows/full-nightly.yml, .agent/gate.toml
needs_pedro:
place: C-cloud
model:
done_when: the first nightly run on main is read: seconds of each part against 300 minutes are in docs/PROCESS.md, and each red part is a row of its own
claim:
closed: 2026-12-25
---

# B4: the first nightly run and the limits of the row gate

**B4.** 22 Dec 2026, found by step B4 (engineering; the first chat that sees a nightly run takes it). (1) `full-nightly.yml` and the changed `pages.yml` have not run: a schedule starts only from `main`. After the merge look at the first nightly: every part's seconds against its limit (300 minutes a part, GitHub stops a job at 6 hours), and whether it is green. (2) What only the nightly sees: a fault that shows on a seed past the small counts, and every share. A row can therefore land with one; the next chat starts from the issue `Full run failed` (RUN 1). (3) A change of `package-lock.json`, `tsconfig.json` or the vite config runs all 17 parts at small, about 28 minutes of parts after 3 of unit tests on 4 cores: over ten minutes on purpose. (4) A change of `tools/smoke.py` or `tools/common.py` runs part `e1` only; the chat that changes the check of another part runs that part too (RUN 1). (5) The `app` part is the slowest at small (389 s) because it is one page tapped in order; splitting it in two parts would halve the check of a style change.

Section: Carried

23 Dec 2026: the first nightly ran on `main` (bb9ec0c) and every job passed, 70 minutes from the first to the last; `pages.yml` has deployed since. Still open: the seconds of each part against the limit in `docs/PROCESS.md`.
