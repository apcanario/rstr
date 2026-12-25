---
id: 011-retouch-from-r8-brutalist-designs-with-a-small-g
type: code
size: S
state: done
blocked_by: []
touches:
needs_pedro: Do some Brutalist posters look too empty, or is the graphic too small, and does it matter?
place: phone
model:
done_when: Pedro's answer is written in this item, or it is a row of its own
claim:
closed: 2026-12-25
---

# Retouch (from R8): Brutalist designs with a small graphic

**Retouch (from R8).** 24 Nov 2026, found by R8. (1) Moved to R20 (from R8) above. (2) Fixed 25 Nov 2026 by the bundle 4 viewer fixes (review bundle 4 S2: a numeral only where it is drawn at least a quarter of the width tall, first graphic or cut-in; tested). (3) (27 Nov 2026, design chat: R26 runs the tuning pass again after widening Heavy and writes the new count here.) `python3 tools/tune.py brutal 300` flags 102 of 300 (47 empty, 84 small graphic), mostly the thin band in the screen layout and tilted pages; small titles in condensed faces can join into one line, so a 9:16 title can look small. Pedro to say from the phone whether they matter; fix with his Notes. 7 Dec 2026 (R26 close): the rerun after widening Heavy (three layouts `wall`, `repeat` and `cells`, four graphics, line fills) flags **185 of 300** (empty 52, small graphic 157) on the final build 662971b; 188 on 8d9e35b and 187 on the base 3bea261, so the 102 above was already stale before R26 and R26 did not raise it. By layout, flagged/drawn: boxed 24/30, cells 17/21, repeat 4/24 (7 before the review fix), screen 20/26, slab 27/38, split 18/25, table-first 26/28, title-bottom 22/29, title-top 22/24, title-up 5/24, wall 0/31. The older layouts and the new `cells` carry the flags; `wall` and `repeat` are the lightest. Pedro to say from the phone whether they matter.

Section: Carried

**Closed** (25 Dec 2026, 21:35 to 21:42 UTC, on cards with pictures; as the conductor of the restructure run gives it): Pedro keeps Brutalist as it is, all three variants. No work.

## For Pedro
Device: phone
App: Chrome
Button: Open https://apcanario.github.io/rstr/ . Tap Advanced. Tab Style: Brutalist. Lock the style, tap Shuffle 20 times.
Paste: Brutalist, empty or small graphic: <no, or how many of 20> (send it in a chat on apcanario/rstr)
You see: A new Brutalist poster at each tap.
Minutes: 5
