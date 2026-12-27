---
id: 160-the-full-nightly-run-is-red-in-five-checks-from
type: code
size: M
state: done
blocked_by: []
touches:
needs_pedro:
place: C-cloud
model:
done_when: a full nightly run passes these checks, and no count, limit or baseline was lowered or made again only to turn it green
claim:
closed: 2026-12-27
---

# The full nightly run is red in five checks (from RS-3)

The nightly run of 26 Dec 2026 (Actions run 51934784566, commit a5e1b6d) is the first with R34, RSTR-8, RSTR-9 and RSTR-VAPOR in it; the one of 25 Dec (c8692a9) passed. These checks read their share only at the full counts, so the gate of a pull request did not see them. The messages are from the logs; where a line says "read in the code", the cause was not run again.

- **De Stijl, `gradgrid.cols` = 4** (`tests/graphics.test.ts`): 104 of 112 designs have the value. Read in the code: `coarse` (`src/engine/parts/graphics/destijl.ts`) raises `cols` to a whole row also where a hand set it, against its own line "A value set by hand stays". A repair changes a kept design with that value, so it needs the key `destijl.graphic`, or one more.
- **Vaporwave's spread without the guard** (`tests/graphics.test.ts`): 13.1 repeats in 60 on average at 1:1, the test allows fewer than 2.2. Its second draw has eight scenes.
- **Glitch, two baselines** (smoke `e3`): **repaired 26 Dec 2026, in the pull request of RS-4.** Ten cases were red (11, 79, 90 to 97). The baselines are of designs from before; `r7_cases` (`tools/finishcases.py`) made them as new designs, with the keys of RSTR-9 (`draw.layout`, `draw.paper`; from ddfdbd5 on) and of RSTR-VAPOR (705ec92). Without the keys all 98 cases draw the old pixels, so no kept design changed and no baseline was made again.
- **Vaporwave with a photo in the ground, 9:16** (smoke `e5`): the photo shows on 0.24 of its box, the Scene says 0.39 (layout seed 3959981714). Cause not looked for.

The `app` part passed in this run; that it is red by chance was item 030.

Section: Carried

**Closed** (27 Dec 2026, RS-16, one chat): the three checks that were left are green at the full counts in a container; no limit changed. Causes: `gradgrid.cols` and the photo were faults of the engine, the spread was a check that read the first draw's facets (the scenes came with 705ec92). `docs/CHANGELOG.md`, RS-16; pictures in `docs/plans/rs-16/`. The first nightly run after the merge is the last proof.
