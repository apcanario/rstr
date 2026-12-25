# RSTR-5: a photo of a tab that was put away, and the check of a pull request in 5 minutes

2026-12-25. Branch `restructure/RSTR-5`, begun from `main` at `2e69023`. Items 154 and 153, in this order.

## 1. The photo (item 154)
- **Cause.** A tab's design and steps are in its own `sessionStorage`. No other tab can read that, and a tab that the phone put away holds no lock. So the clean-up of another tab did not know its photos.
- **Repair.** `src/app/needs.ts`: a small database (`rstr-tabs`) with one row for each tab: its name, when it was last used, and the ids of the photos and logos of its design and steps. The clean-up leaves those alone. The row is there before a reload begins, so a slow reload loses nothing either.
- **A closed tab looks the same as one that was put away.** Its row goes 90 days after its last use, and then its pictures go. Ruling: 90 days; before, they went after 3 s.
- **The first start of this version.** Photos that no design names can be of a tab that was put away under the version before. They are kept for the same 90 days, once.
- **A copy of a tab** has a copy of its storage, so also of its name. A lock tells, and the copy takes a new name.
- **Not in `localStorage`.** That has one key, and two checks hold it so (review bundle 4 M6). The first build broke that rule; the part `app` found it.
- **The name is not from the app's random numbers.** The first build took one there, and the cases of behaviour of the front proof were red: a name had moved the seeds.

Proof: `node tests/front/tabs.mjs` (27 lines before, 32 now), `node tests/front/tabs.mjs plant` (six faults, all found). The first form of one case did not find its fault: the row of "before" kept the photo for it.

## 2. The check of a pull request (item 153)
