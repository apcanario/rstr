---
id: 021-retouch-from-bundle-6-clumsy-text-layers
type: code
size: S
state: done
blocked_by: []
touches:
needs_pedro: Which of these matter: equal headlines that read as one title, a long second headline that reads as a caption, letters cut at the page edge, one word alone on a line?
place: phone
model:
done_when: Pedro's answer is written in this item, or it is a row of its own
claim:
closed: 2026-12-25
---

# Retouch (from bundle 6): clumsy text layers

**Retouch (from bundle 6).** 27 Nov 2026, found by the bundle 6 viewer (review bundle 6 M8). Legal but clumsy layer designs; seeds `layerMix(i)`, `{layout: 300+i, colour: 400+i, graphic: 500+i, type: 6}` as `tools/sheet.py` builds them. (1) Extra headlines stacked flush under the lead read as one title: `layers-swiss.jpg` cell 3 (i=5, 3:4 dark, "Signal and noise / Signal / Signal"), `layers-vapor.jpg` cell 7 (i=54, 9:16 light, "Signal / Signal / and noise"); spec 8.6 sets them alike and kept apart, and at the same size with no gap they merge. (2) A Brutalist second headline of eight words on one full-width line reads as a caption: `layers-brutal.jpg` cell 2 (i=3, A dark, top line) and cell 3 (i=5, 3:4 dark, foot line). (3) A Postmodern photocopy second headline loses whole letters at the page edge: `layers-pomo.jpg` cell 3 (i=5, 3:4 dark) reads "IGHT PLAIN / WORDS MAK"; it is the photocopy run-off rule (one side, at most 0.3 em) applied to extras, and the same cut shows on the 8-word photocopy cells of `text-pomo.jpg`. (4) `layers-swiss.jpg` cell 5 (i=50, 9:16 light, no headline): one small subhead at the top over a dot field, its last word "hand" alone on the second line. Pedro to say from the sheets or the phone whether they matter; fix with his Notes.

Section: Carried

**Closed** (25 Dec 2026, by the restructure run, RSTR-9): decided by the run, easy to undo, not Pedro's words: in new designs a further headline stands a clear gap from the first where there is room, a long one stands on two lines, and no word stands alone on the last line of a subtitle, a body text or a further headline where another setting fits.

## For Pedro
Device: phone
App: Claude
Button: New session on apcanario/rstr. Paste, then send. Answer in the same chat.
Paste: Run npm run sheet. Send me layers-swiss.jpg, layers-vapor.jpg, layers-brutal.jpg and layers-pomo.jpg as pictures. Then ask me the question of backlog item 21.
You see: The pictures in the chat, then the question.
Minutes: 6
