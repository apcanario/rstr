---
id: 026-retouch-from-bundle-9-serif-subtitle-in-swiss-th
type: code
size: S
state: done
blocked_by: []
touches:
needs_pedro: Three calls: may Swiss use a serif italic subtitle; may the light form of Black look dark; does the bare gap between title and gradient in Now matter?
place: phone
model:
done_when: Pedro's answer is written in this item, or it is a row of its own
claim:
closed: 2026-12-25
---

# Retouch (from bundle 9): serif subtitle in Swiss, the Black palette, the gap in Now

**Retouch (from bundle 9).** 3 Dec 2026, found by the bundle 9 viewer and its fixer. (1) Review bundle 9 M1: pairings with a `serif` role (`src/data/pairings.json`, for example sw-archivo-instrument) set the subtitle in Instrument Serif italic in every Swiss dialect (`sheet-swiss-*.jpg` row 2 cell 3), where spec 8.1 says one grotesque family; older than R25 (R21). Pedro or a Fable chat to say whether the serif subtitle stays in Swiss; if not, drop the `serif` role from Swiss pairings or let Basel, Programme and Now ignore it. (2) Review bundle 9 M4: the light form of Black still reads as a dark poster (`sheet-swiss-light.jpg` row 2 cell 1; `palettes-swiss.jpg`); accepted at R24 (M3, spec 5's black ground with one colour). Pedro's call. (3) Now `edge`, after the bundle 9 fix (S4), which closed the bare band between the gradient and the labels (now 78 to 98 px at 1080 on the stub, from up to 247): the title's box is sized from the words at about 0.62 em a letter in three lines, and a title set in the pairing's narrow and wide faces often fits fewer lines, so ground can still lie between the title and the gradient (on the stub, 600 Now shuffles, 210 edge: median 58 px, 90th percentile 137, largest 403). Closing it needs the face, which the layout may not read (9.3); Pedro to say from the sheets whether it matters; fix with his Notes.

Section: Carried

**Closed** (25 Dec 2026, 21:35 to 21:42 UTC, on cards with pictures; as the conductor of the restructure run gives it): Pedro keeps the italic serif subtitle in Swiss. No work.

## For Pedro
Device: phone
App: Claude
Button: New session on apcanario/rstr. Paste, then send. Answer in the same chat.
Paste: Run npm run sheet. Send me sheet-swiss-light.jpg, palettes-swiss.jpg and sheet-swiss-now.jpg as pictures. Then ask me the question of backlog item 26.
You see: The pictures in the chat, then the question.
Minutes: 5
