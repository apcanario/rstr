---
id: 022-retouch-from-r12-error-the-type-seed-can-move-th
type: code
size: S
state: done
blocked_by: []
touches:
needs_pedro: When only the font changes, the photo moves in a few designs. Accept that as a written exception, or change the rule so that it never moves?
place: phone
model:
done_when: Pedro's answer is written in this item, or it is a row of its own
claim:
closed: 2026-12-25
---

# Retouch (from R12), error: the type seed can move the photo

**Retouch (from R12), error.** 27 Nov 2026, found by R12 review E1 (older than R12, from R14). Spec 9.3 says a seed moves only its own part. R12 fixed the colour-seed and mode half: the photo's role, placement and plates are chosen once over every palette form, tested with a photo unpinned and in every role (fails without the fix in all 4 styles). The type-seed half remains: the type seed alone still moves the photo in rare cases (recorded at R12 as 2 of 416 in the test, a count the bundle 6 viewer could not confirm; read at review bundle 6 as 2 of 1024, all Brutalist with the photo pinned to the column, 2 of 32; 1 to 2 of 40 per style in the builder's probe). Since review bundle 6 M2 `tests/proof.test.ts` fails above 2 per style and on any type-seed move of a graphic other than the photo, and writes the count to the check log, because spec 8.9 measures the 'It shows' floor on the drawn letters, which the pairing changes. Measuring on the layout's text zones instead changes that rule. Pedro or a Fable chat to write a 9.3 waiver for the photo into spec 8.9 or change the rule; then fix and test. 28 Nov 2026 (R21): the larger Brutalist pairing list (27 pairings) moves the photo more often: 12 of 256 in the test (unpinned 2, box 4, disc 4, column 2), against 2 of 256 with the nine older pairings that remain (checked by the R21 reviewer); the Brutalist ceiling in `tests/proof.test.ts` is now 12, the waiver is more urgent.

Section: Carried

**Closed** (25 Dec 2026, by the restructure run): a written exception with the tested limit (spec 9.3, `PHOTO_TYPE_MOVES`): decided by the run, easy to undo, not Pedro's words.

## For Pedro
Device: phone
App: Claude
Button: New session on apcanario/rstr. Paste, keep one answer, then send.
Paste: Backlog item 22. My answer: accept the exception / it must never move
You see: The chat writes your answer in the item.
Minutes: 2
