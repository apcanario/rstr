---
id: 029-retouch-from-r26-the-plain-palette-cropped-title
type: code
size: S
state: done
blocked_by: []
touches:
needs_pedro: Three calls: does the Brutalist palette Plain stay, get a stronger accent or go; may a crop cut half of the last title line; are the tilted cells too busy?
place: phone
model:
done_when: Pedro's answer is written in this item, or it is a row of its own
claim:
closed: 2026-12-25
---

# Retouch (from R26): the Plain palette, cropped titles, busy cells

**Retouch (from R26).** 7 Dec 2026, found by the R26 reviewer and fixer (Pedro's calls; legal, the look was not changed). (1) Review R26 M1: Plain's accent barely reads (`src/data/palettes/brutal.ts`, light `#BDBDBD` on `#F4F4F2` about 1.6:1, dark `#5C5C5C` on `#121212` about 2.7:1; the faintest of the 28 forms on `shots/palettes-brutal.jpg`); its ground and ink are off pure white and black so that Grain's 7-level floor (9.4) holds on a wall of type. Pedro to say whether Plain stays as it is, gets a stronger accent or is dropped. (2) Review R26 M2: a top or bottom crop under spec 8.3's waiver (15% of the block's height) can take about half of the end line when the title has three lines (`cropped`, 1:1, top, outline; the first or last line shows only its lower or upper half). Pedro or a Fable chat to say whether the 15% is per block or per line. (3) Look, for Pedro's eye (review R26): `wall` on a tilt runs its mono strip near the canvas corner (`variety-brutal.jpg` row 3 cell 2; `sheet-brutal-*` row 1 cell 1); `cells` on a tilt is busy (`variety-brutal.jpg` row 2 cell 4); outline and split fills, the wall and the exposed grid have no ref image. (4) Fixed 20 Dec 2026 by R20: the outside stroke is held to 0.08 of the line height in both directions (tested in `tests/heavy.test.ts`).

Section: Carried

**Closed** (25 Dec 2026, 21:35 to 21:42 UTC, on cards with pictures; as the conductor of the restructure run gives it): Pedro keeps Brutalist as it is, all three variants. No work.

## For Pedro
Device: phone
App: Claude
Button: New session on apcanario/rstr. Paste, then send. Answer in the same chat.
Paste: Run npm run sheet. Send me palettes-brutal.jpg and variety-brutal.jpg as pictures. Then ask me the question of backlog item 29.
You see: The pictures in the chat, then the question.
Minutes: 5
