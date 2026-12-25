---
id: 043-retouch-from-bundle-14-japanese-titles-that-are
type: code
size: S
state: done
blocked_by: []
touches:
needs_pedro: Two calls: must a Japanese title get smaller so that no word is cut; may Postmodern and Vaporwave turn a Japanese title on its side?
place: phone
model:
done_when: Pedro's answer is written in this item, or it is a row of its own
claim:
closed: 2026-12-25
---

# Retouch (from bundle 14): Japanese titles that are cut in a word or lie on the side

**Retouch (from bundle 14).** 17 Dec 2026, found by the bundle 14 viewer and its fixer (Pedro's calls; legal, the look was not changed, except where stated). (1) Review bundle 14 M1, in part: `fit` and Postmodern's tile title now go up to 15% smaller to avoid a break inside a Japanese word, but `shots/japanese.jpg` still shows "RSTR ポ / スター展" (Swiss `sw-inter`; the Postmodern mincho tile title); a bigger shrink is Pedro's call. (2) Review bundle 14 M2: Postmodern (18 to 32 of 200) and Vaporwave (13 per form) still roll a quarter turn for an all-Japanese title, so it lies on its side; Pedro to say at H15 whether to keep that or never roll a quarter turn for Japanese in those two styles. (3) Spec drift, for a design chat or the next row that touches the layout parts: after bundle 14 S1, the layout part's `verticalOf` means "may be set vertically" (all-Japanese and not pinned Across), so the app fetches the vertical forms for every such title, not only those drawn in columns; spec 8.11 "As built" and its "about one in two" Auto share need a note (unpinned vertical is now Swiss 44 to 45 and Brutalist 41 to 42 of 200, plus 5 inert). (4) Postmodern Photocopy now splits Japanese by phrase, so お or ご followed by a kanji no longer counts as a soft break and `wrap` changes with it. Pedro to say from `shots/japanese.jpg` and the phone whether they matter; fix with his Notes.

Section: Carried

**Closed** (25 Dec 2026, by the restructure run, RSTR-9): decided by the run, easy to undo, not Pedro's words: in new designs a Japanese title gets smaller so that no word is cut, down to the least size of its level, and Postmodern and Vaporwave do not turn an all-Japanese title on its side. Where even the least size has no room the word is still cut.

## For Pedro
Device: phone
App: Claude
Button: New session on apcanario/rstr. Paste, then send. Answer in the same chat.
Paste: Run npm run sheet. Send me japanese.jpg as pictures. Then ask me the question of backlog item 43.
You see: The pictures in the chat, then the question.
Minutes: 4
