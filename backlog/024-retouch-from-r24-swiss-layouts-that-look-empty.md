---
id: 024-retouch-from-r24-swiss-layouts-that-look-empty
type: code
size: S
state: waiting
blocked_by: []
touches:
needs_pedro: In Swiss, do the layouts bands, corner, centre and diagonal look too empty?
place: phone
model:
done_when: Pedro's answer is written in this item, or it is a row of its own
claim:
---

# Retouch (from R24): Swiss layouts that look empty

**Retouch (from R24).** 1 Dec 2026, found by the R24 fixer (after the review fixes); `python3 tools/tune.py swiss 300` on the final build flags 55 of 300 (empty 50, small graphic 16, tiny title 2; was 65 before the fixes), by layout: bands 15 of 23, corner 11 of 19, centre 9 of 29, diagonal 5 of 25, column 4 of 28, split 4 of 33, vertical 3 of 28, centred-low 2 of 20, full-bleed 1 of 21, graphic-above 1 of 22, graphic-below 0 of 27, type-only 0 of 25. Pedro to say from the phone whether they matter; fix with his Notes. (1) `bands` (15 of 23) and `corner` (11 of 19) are still above the review's target of about one in seven. (2) `centre` on tilted and quarter-turned pages and on 4-column grids still leaves a small construction (the title-readability rule keeps a 2/3-wide block at 0.62 of the height there). (3) `diagonal` with a long title gets a tall block and a small graphic side. (4) Steps or gradgrid in `diagonal` do not fill the graphic side edge to edge (`shots/variety-swiss.jpg` row 3 cell 6). Review R24 S1 to S3.

Section: Carried

## For Pedro
Device: phone
App: Chrome
Button: Open https://apcanario.github.io/rstr/ . Tap Advanced. Tab Style: Swiss. Tab Layout: choose bands, corner, centre, diagonal; tap Shuffle 5 times in each.
Paste: Too empty: bands <y/n>, corner <y/n>, centre <y/n>, diagonal <y/n> (send it in a chat on apcanario/rstr)
You see: The name of the layout on the Layout tab.
Minutes: 6
