---
id: 155-a-planted-fault-of-the-fonts-proof-is-not-always
type: code
size: S
state: ready
blocked_by: []
touches: tests/front/own.mjs
needs_pedro:
place: C-cloud
model: any
done_when: node tests/front/own.mjs plant --only 'a font goes while' finds the fault in 20 runs of 20
claim:
---

# A planted fault of the fonts proof is not always found: a font goes while a print file is made (from RSTR-6)

Found on 25 Dec 2026, older than RSTR-6. The case takes a font away while a print file is made. With the planted fault it was not found in 1 run of the whole list on the branch and in 1 of 3 runs on main (c8692a9); alone on the branch it was found in 3 of 3. The case runs on the real clock, so the file can be ready before the font goes. The case without the fault is right each time.
