# The controls of rstr: a map for the next session

2026-12-24, row RSTR-1. A map only: what it names is not moved, but for the first table. File and line are of the commit that brings this file. "Library" is `ui/lib/` of `apcanario/toolkit` at `10a9068`; `A:` is `src/app/App.tsx`, `P:` is `src/app/Preview.tsx`. The proof is `npm run front`.

## Moved in RSTR-1
| Control | Where | Now |
|---|---|---|
| Export and Kept, the two sheets | `src/app/Sheet.tsx`, `A:1178`, `A:1222` | `sheet`, drawn by the app |
| The tab bar, five and seven tabs | `A:1169`, the panel `A:185` | `tabs` |
| Format, light and dark, finish, marks, energy, bleed, file | `A:596` (one function) | `choice`, one of many |
| A choice of Advanced with four options or fewer | `A:729` | `choice` |
| Size of an export | `A:1125` | `choice`; a size that cannot be made is off, and the arrow keys pass over it |
| Logo: colour, target, place, size | `A:974` | `choice` |

What the app writes for a choice is one function, `src/app/part.ts`. The listeners start in `src/main.tsx`.

## What is left
Size: S is less than an hour, M is half a session, L is a session. "Finger" and "reader": would a finger, or a person with a screen reader, feel a difference?

| # | Control | Where | The library has | rstr's own | Finger | Reader | Verdict | Size |
|---|---|---|---|---|---|---|---|---|
| 1 | Moods, six live tiles | `A:677` | `choice` | the thumbnail; the draw of a mood | no | yes: "2 of 6", one stop | **take it** with `oneOf` | S |
| 2 | Colour offers, five palettes | `A:697` | `choice` | the bands of colour | no | yes | **take it** | S |
| 3 | Style tiles, six on two pages | `A:606` | `choice` | a tap on the chosen style clears what was set by hand, so it is a change; the library says nothing of a tap on the chosen one | yes, if it is taken with no care | yes, but it counts only the tiles of the page | **take it** last of the choices, with a click listener for the chosen one | S |
| 4 | Treatments, two or three rows | `A:892` | `choice`, one part round many rows | the mark of the treatment that Auto drew (`.drawn`); rows go to different pages on a short screen | no | yes, only for the rows of the page | **take it** when the rows have one parent; `paged()` (`A:655`) must keep them together | M |
| 5 | Photo slots of Tiles | `A:925` | `choice` | Add stands in the same row and is not a choice | no | yes | **take it**, Add outside the radio group | S |
| 6 | Formats of Export, many of many | `A:1185` | `choice` with `data-many` | the last one cannot be put off | no | the arrow keys move, no more | **take it** with the next touch of the sheet | S |
| 7 | Locks | `A:1154` | `choice` with `data-many`, or `button` | the value under each word; what a lock means | no | arrow keys only | **leave it**: `aria-pressed` is right today | - |
| 8 | Switches: a layer on, Any style, one of Advanced | `A:631`, `A:819`, `A:771` | `switch` | the look | no | no: role and state are right | **leave it** | - |
| 9 | Rows of marks and elements, on or off | `A:778` | `button`, `choice` with `data-many` | - | no | no | **leave it** | - |
| 10 | Ranges with Auto | `A:753` | `slider`; no part has an Auto | log space; one drag is one step back; a value that is not set | no | yes: the reader hears the place on the log range, 0 to 1000, and not the value | **repair it here**: `aria-valuetext` is one line. Then the library: a slider that can give its value back (rstr has it, a second app must ask) | S |
| 11 | Steppers: a choice of five or more, the shelf, the graphic to tune | `A:746`, `A:823`, `A:797` | `pager`, with no end when it has no `data-count` | goes round; a value that is not set steps from what is drawn | no | yes: today nothing says the new value after a tap | **change the library** first: a pager that goes round and says its value (`aria-live`). Then one row for all three | M |
| 12 | Pages of the panel: two chips, or one step | `A:188` | `choice` for two, `pager` for three | shows only when the rows do not fit | no | a little | **leave it** until 11 is done | S |
| 13 | Pages of Kept | `A:1242` | `pager` | - | no | yes: at the end the button goes off and the focus is lost | **take it**: `aria-disabled` keeps the focus. The look of an off button must follow it | S |
| 14 | Kept designs: a tap opens, a hold of 0.6 s deletes | `A:1231` | nothing; "long press" is in the list of helpers of the components plan | the hold; the thumbnail | yes: each other length of the hold | yes: a reader and a keyboard cannot delete at all | **give it to the library** as a helper with groovebox and ram, the time as an argument. A way to delete with keys is a new control: a yes of Pedro | M |
| 15 | Thumbnails (moods, styles, Kept) | `A:270`, effects at `A:502` | nothing | the engine draws them, one in a frame, after a wait of 0.15 s | yes: the wait keeps Shuffle fast | no | **stays** | - |
| 16 | Text layers: field, level, More, Up, Down, Remove, Add | `A:621`, `A:160`, `A:646` | `field`, `button` | the level goes round six words; typed words are one step back | yes | the level says what the next tap does | **stays**. A fault to repair here: after Add the focus is on More of the new row (no key on the rows) | S |
| 17 | Swatches, the system's colour picker | `A:808` | nothing | five to a row; the edge of an edited one | - | no | **leave it** native | - |
| 18 | Focus point of a photo in Tiles | `A:910` | `instruments/touch-pad.js`: two ranges and a surface | `focusAt`: the photo does not fill the pad | yes: the pad takes a drag, here it is a tap | yes: today no key can set it | **take it** only with a yes of Pedro: the arrow keys and the drag are new | M |
| 19 | The preview: pinch, pan, swipe, rows drawn sharp | `P:41`, `src/app/gesture.ts` | `sheet` for the dialog; nothing for the gestures | the whole gesture, pure functions with tests; the bands of the zoom | yes | yes: Escape and the focus are today's faults | **the dialog on `sheet`, the gestures stay.** It has a step in the history for the way back: keep it, `closedby="none"` | M |
| 20 | The poster: a tap opens the preview | `A:1142` | nothing | 10 px between a tap and a drag | yes | the canvas has no word; the expand button does the same | **stays** | - |
| 21 | Shuffle, Back, Keep, Export, Kept, Expand, Close | `A:1163`, `A:1144` | `button`: a contract, no behaviour for a plain button | shuffle and its rules (`src/app/state.ts`) | no | no | **stays** | - |
| 22 | The seed: a tap copies it, the word is Copied for 1.2 s | `A:378` | `toast` is another look; "copy box" is in the components plan | - | no | yes: "Copied" is not said | **leave it**; a live region is one line | S |
| 23 | The notes under the poster | `A:1146` | `toast` | they stay as long as they are true | - | no | **stays** | - |
| 24 | Words that shrink to fit | `src/app/fit.ts` | nothing; four apps have one | 0.72, then an ellipsis | no | no | **give it to the library** when a second app asks; the other apps' rules are different | M |
| 25 | Save and Share | `A:414`, `A:434` | the engine `file-out`: written in groovebox (branch `restructure/GRV-1`, `2b5c490`), not in the toolkit yet | names, 0.15 s between files, `Making…` | no | no | **take it** when it is in the toolkit, with no change of it: `canShare([file])`, `share(files)`, `save(file, 4000)`. Tried in a throwaway copy: 11 states, 16 cases and 43 files equal | S |

The posters are drawings of the app and stay.

**Since RS-12 (27 December 2026):** row 4 stands on `choice` (`paged()` in `src/app/App.tsx` keeps the rows of one choice on one page; a short screen has room for two rows, so there the three rows of Tiles are one choice on each page, as the style tiles are). Row 25 stands since RSTR-4: `canShare` and `save` of `src/engines/file-out.js`, not `share`. Row 11 waits for the toolkit: `backlog/142` says what it must give.

## Where a finger would feel it
1. **Kept (14).** 600 ms, and the hold ends when the finger leaves the picture. A helper with another time deletes too soon, and that is a loss of data.
2. **The chosen style (3).** A tap on it today is "clear what I set". `choice` says nothing for it.
3. **The preview (19).** Its box takes each pointer (`touch-action: none`). A dialog round it must not take the first tap for the focus.
4. **Ranges (10).** One drag is one step back (`commit` with a key). A part that sends more than `input` breaks it.

## Order
1. Rows 1, 2, 5, 6 and 3 in this order: one session, `oneOf` is there, the proof has the states.
2. Row 19, the dialog alone. It repairs the last two large faults, Escape and the focus.
3. Row 13, row 10 (`aria-valuetext`), the focus after Add in row 16: small repairs with no library work.
4. In the toolkit: a pager that goes round (11), then the hold (14). Then here.
5. Row 4 when `paged()` can hold rows together (done, RS-12). Rows 18 and the keys for deleting wait for Pedro.

## What the next session must know
1. **The record is of a commit of this branch**, made after each difference from `main` had been read (below). When this is merged, begin with `npm run front`: it must say EQUAL.
2. **`oneOf` gives `value` to each button**: the place in the list, not the value. The library reads it back.
3. **A tap on the chosen one says nothing.** Where today it does something, listen for the click (`clearNote` in the Export sheet does).
4. **`partchange` goes up.** `onPart` hears only the part itself; the sheet holds five choices.
5. **A key that is held** on a choice is one step: `oncePress` in `part.ts` takes the repeats, or 30 of them push each older design out of Back. Do the same where a part changes the design.
6. **`display`, `width`, `height`, `border`, `color`, `overflow` of a dialog are the browser's** until `.sheet` in `app.css` takes them back.
7. **Seven faults of today are left**, each a word `fault` in `tests/front/cases.mjs`: no mark of the focus anywhere; rows with no name, though a caption stands beside them; the words of the seed, Kept and the poster; the focus after Add; a Save followed by a Shuffle in 0.03 s gives the new design; the preview and Escape; the page behind the preview is read.

## Not proved
Safari and a real iPhone; Android's back gesture on a phone; TalkBack. On iOS a tap gives a button no focus: with a text field that has the focus, a sheet that closes gives the focus back to the field, and the keyboard can come up again. Look at that first on a phone.

## Every difference from `main`, read before the record was made again
- **Pictures**: 96 states. Equal, but for the edge of some round corners in the sheets: at most 47 pixels of a picture of 390 by 844, at most 49 of 255. The dialog is in the browser's top layer, and there it rounds a quarter of a pixel in another way.
- **Styles**: the dialog itself (`position`, `outline-width`, `overlay`, `unicode-bidi`, an empty `::backdrop`), and `user-select` says `text` for `auto` in it. In forced colours the browser marks Close and not Export.
- **Roles**: `group` is `radiogroup`, `aria-pressed` is `aria-checked` in the rows above; one stop of the Tab key for each row; the panel is a `tabpanel`; with a sheet open the page behind it is not in the tree.
- **Cases**: only the focus, Escape, and the keys on a tab and a choice.
- **A very low window** (under 429 px, a phone on its side, after a tap on a text field moved the page): the sheet now stands on the lower edge of the screen. Before, it ended 6 to 69 px above it.
- **The round corner**: a tap in the 1 to 4 px that the corner of a sheet cuts off did close it; now it does nothing.
- **Kept**: Escape during a hold closes the sheet, and the design is not deleted.
- **Files**: 43 of 43 equal, byte for byte.
