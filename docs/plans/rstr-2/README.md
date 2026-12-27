# The controls of rstr on the library: session 2

2026-12-24, row RSTR-2. The map of session 1 is `docs/plans/rstr-1/map.md`; the row numbers here are its numbers. The proof is `npm run front`: 96 states, 117 cases, 43 files. Each meant difference from `main` (`f5897bb`) is a rule with its reason in `tests/front/known.json`.

## Moved
| Row | Control | Part | What is different |
|---|---|---|---|
| 1, 2, 3 | Moods, colour offers, style tiles | `choice` | One stop of the Tab key, the arrow keys choose, a screen reader hears "1 of 6" |
| 5 | Photo slots of Tiles | `choice` | The same; Add stands in the same row and is not one of the choices |
| 6 | Formats of Export | `choice`, many of many | The arrow keys move from one to the next |
| 13 | Pages of Kept | `pager` | A button at an end is off and keeps the focus. With one page both are off as before |
| 19 | The full-size preview | `sheet`, the dialog alone | Escape closes it, the focus is on Close and goes back, the page behind it is not read. Its step in the history and its gestures are as before |
| 10 | Ranges | none, one line | A reader hears the value ("0.95", "26, auto") and not the place, 0 to 1000 |
| 16 | Add a text layer | none | The focus stays on Add. The panel shows the page of the new row; before, it went to the last page, which could hold only Add |

**The map was wrong in rows 1 and 2.** It says that a finger feels nothing there. A tap on the chosen mood writes its elements again, and a tap on the chosen offer pins it and takes own colours away: both are a step of Back, as on the chosen style. `oneOf(…, { again: true })` keeps that for all three, and only for a tap, Enter or Space, not for an arrow key.

**What a finger notices.** After Add the panel can turn to another page than before: the one with the new row. With a full page, Add is then on the next page. "Files ready: tap Share again" is the one new sentence.

## What a fresh reader found
Three posters by touch at 390 px were made, kept, exported and there after a reload. Seven findings are repaired: typing in a new layer lost all but the first letter; the new row was not on the page shown; an export in strips lost the lower part of its photo when the photo was removed meanwhile; and four that this row brought. The others are older and are items 143 to 147. The first of them matters most: **two tabs of the app overwrite each other's Kept**.

## Left
Since RS-12 (27 December 2026): rows 4 and 25 stand; what row 11 waits for is in item 142.

Row 4 (treatments: `paged()` puts their rows on different pages), row 11 (a pager that goes round and says its value: first in the toolkit), row 12 (after 11), row 14 (the hold: a helper in the toolkit), row 18 and the deletion with keys (below), row 25 (`file-out` is not in the toolkit at `ea899ad`).

## Three proposals, not built
Each one waits for a yes.

### 1. Delete a kept design with no hold
I think **a bin beside Close in Kept** would be a good option for you: a tap on it, then a tap on a picture deletes it; the bin again, or Close, ends it.
- One way for keys, a screen reader and a finger.
- The hold of 0.6 s stays as it is.
- One icon and no new sentence: the line below says "tap deletes".

The alternative: the Delete key on a picture. Nothing new on the screen, but it helps only a person with a keyboard.

### 2. The focus point of a photo with keys and a drag
I think **the touch pad of the library** (`ui/lib/instruments/touch-pad.js`) would be a good option for you: a tap sets the point as today, a drag moves it, an arrow key moves it by a hundredth.
- A finger can correct a point and does not have to hit it.
- It is ready, with its keys and its words for a reader.
- One drag is one step of Back, as with the ranges.

The photo does not fill the pad, so `focusAt` stays between the two. The alternative: arrow keys only, and the pad stays a tap.

### 3. A mark that shows which control has the focus
I think **A, a light line round the control**, would be a good option for you.
- It is seen on Shuffle too; B is not.
- It is not the mark of a chosen one, which is thin and inside.
- It comes with a key only, never after a tap.

On the tab bar it is inside, or the edge of the screen cuts it. The alternative is C: the browser draws it, and each browser in its own way.

![Three marks on four controls: a line round it, a dashed line in it, the line of the browser](focus.png)
