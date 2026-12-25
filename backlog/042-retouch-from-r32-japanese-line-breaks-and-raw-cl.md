---
id: 042-retouch-from-r32-japanese-line-breaks-and-raw-cl
type: code
size: S
state: done
blocked_by: []
touches:
needs_pedro: Do these matter: a Japanese title that breaks after two letters, Raw clash that ignores the Vertical control?
place: phone
model:
done_when: Pedro's answer is written in this item, or it is a row of its own
claim:
closed: 2026-12-25
---

# Retouch (from R32): Japanese line breaks and Raw clash

**Retouch (from R32).** 17 Dec 2026, found by the R32 builder, reviewer and fixer (Pedro's calls; legal, the look was not changed). (1) Brutalist Raw `clash` always sets its title across, so the Layout tab's Vertical control does nothing there; and a layout with no room for columns in its first 10 candidates sets the title across too (177 to 193 of 200 designs are vertical in the vertical runs). (2) Postmodern `pm-rubikmono-cormorant` breaks "新し/い季/節が/始ま/る": legal under 8.11, clumsy; the `chunksOf` steps are not covered by the softer breaks of review R32 M1. (3) Swiss vertical 2 x 2 columns and Swiss small kana are unchanged by review R32 M2 and M9 (they apply to Brutalist columns only); `sw-inter-tight` "の東/夜京" on `shots/japanese.jpg`. (4) The four Japanese families' css2 names are not checked against Google's servers: part of Carried R3 and H3 (the smoke `fonts` part reports 1 online check SKIPPED). Pedro to say from `shots/japanese.jpg` and the phone whether they matter; fix with his Notes.

Point (4) is done, 22 Dec 2026 (step P12): the css2 check covers the Japanese families, 0 problems.

Section: Carried

**Closed** (25 Dec 2026, by the restructure run, RSTR-9): decided by the run, easy to undo, not Pedro's words: in new designs a Japanese title leaves no line of one or two letters where another break fits; the Raw poster with one huge word shows no Vertical control.

## For Pedro
Device: phone
App: Claude
Button: New session on apcanario/rstr. Paste, then send. Answer in the same chat.
Paste: Run npm run sheet. Send me japanese.jpg as pictures. Then ask me the question of backlog item 42.
You see: The pictures in the chat, then the question.
Minutes: 4
