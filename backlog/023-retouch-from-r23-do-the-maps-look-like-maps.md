---
id: 023-retouch-from-r23-do-the-maps-look-like-maps
type: code
size: S
state: done
blocked_by: []
touches:
needs_pedro: Do the topography graphics look like maps, the islands and the relief most of all?
place: phone
model:
done_when: Pedro's answer is written in this item, or it is a row of its own
claim:
closed: 2026-12-25
---

# Retouch (from R23): do the maps look like maps

**Retouch (from R23).** 30 Nov 2026, found by R23 (builder, reviewer, fixer). Pedro's eye: on `shots/topo-variety.jpg` the islands landform still reads as mostly sea and relief's islands cell is faint; relief and sections in small boxes were raised to floors (dots at least 6 px at 1080, strips at least 90 px) and are still the faintest of the new graphics. The four new graphics are not yet in `tools/tune.py`; R24 runs the tuning pass again (Retouch from R5) and counts them. 1 Dec 2026 (R24): `tools/tune.py` now counts every graphic and layout drawn (`byGraphic`, `byFrame`); in the 300 Swiss designs at the build (c117812), flagged/drawn: ridges 3/15, flow 3/12, relief 3/10, sections 4/9 (topo 4/33). Pedro to say from the phone whether the maps look like maps; fix with his Notes.

Section: Carried

**Closed** (25 Dec 2026, 21:35 to 21:42 UTC, on cards with pictures; as the conductor of the restructure run gives it): the maps are good patterns; they need not look like real maps. No work.

## For Pedro
Device: phone
App: Claude
Button: New session on apcanario/rstr. Paste, then send. Answer in the same chat.
Paste: Run npm run sheet. Send me topo-variety.jpg as pictures. Then ask me the question of backlog item 23.
You see: The pictures in the chat, then the question.
Minutes: 3
