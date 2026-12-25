---
id: 155-a-planted-fault-of-the-fonts-proof-is-not-always
type: code
size: S
state: done
blocked_by: []
touches: tests/front/own.mjs
needs_pedro:
place: C-cloud
model: any
done_when: node tests/front/own.mjs plant --only 'a font goes while' finds the fault in 20 runs of 20
claim:
closed: 2026-12-25
---

# A planted fault of the fonts proof is not always found: a font goes while a print file is made (from RSTR-6)

Found on 25 Dec 2026, older than RSTR-6. The case takes a font away while a print file is made. With the planted fault it was not found in 1 run of the whole list on the branch and in 1 of 3 runs on main (c8692a9); alone on the branch it was found in 3 of 3. The case runs on the real clock, so the file can be ready before the font goes. The case without the fault is right each time.

Closed on 25 Dec 2026 (RSTR-7), one chat. The cause: the fault takes the font away as soon as the store has let it go, some turns of the page after the tap; the drawing went on in these turns, and on a quick run its last strip was drawn before. The case now holds the drawing between two strips until a removal that does not wait has ended, then counts the fonts and lets the drawing go on. Found in 20 of 20 runs, four at a time; the case without the fault right in 12 of 12.
