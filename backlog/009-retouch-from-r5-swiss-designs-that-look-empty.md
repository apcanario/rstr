---
id: 009-retouch-from-r5-swiss-designs-that-look-empty
type: code
size: S
state: done
blocked_by: []
touches:
needs_pedro: Do some Swiss posters look too empty, and does it matter? Does the Yellow palette look wrong with heavy waves?
place: phone
model:
done_when: Pedro's answer is written in this item, or it is a row of its own
claim:
closed: 2026-12-25
---

# Retouch (from R5): Swiss designs that look empty

**Retouch (from R5).** 27 Nov 2026 (design chat): R24 adds layouts, graphics and grids to Swiss, so the counts below go stale; R24 runs `tools/tune.py swiss 300` again and writes the new counts here. (1) 19 of 300 Swiss designs are still flagged `empty` by the restored clumsiness rule (2 also `small graphic`): vertical, quarter-turned centred-low and lone-disc layouts look sparse; specs in `docs/tuning-R5.md`; `tools/tune.py` lists them. Review R5 S2. (2) The Yellow light palette has near-black accent and ink, so heavy waves draw as a solid black box (`shots/palettes-swiss.jpg`); the tuning rule counts it as covered. (3) Pedro to say from the phone whether the 19 and the Yellow waves matter. Fix with his Notes. 1 Dec 2026 (R24 rerun, after its build: 12 layouts, the 4 to 12 column grid, 27 graphics, 14 palettes): `python3 tools/tune.py swiss 300` flags 65 of 300 (empty 63, small graphic 18; none a fallback). By layout, flagged/drawn: bands 16/23, centre 16/29, corner 11/19, diagonal 7/25, column 4/28, split 4/33, vertical 3/28, centred-low 2/20, full-bleed 1/21, graphic-above 1/22, graphic-below 0/27, type-only 0/25: the four constructive layouts carry 50 of the 65. Specs in `docs/tuning-R5.md` (R24 section); `shots/tune-swiss.jpg` shows the first 24. After the review fixes (fb1ce66) the same run flags 55 of 300; the counts above are the build's (c117812), the final ones are in Retouch (from R24).

Section: Carried

**Closed** (25 Dec 2026, 21:35 to 21:42 UTC, on cards with pictures; as the conductor of the restructure run gives it): Swiss: "Keep, fix small faults". Done (RSTR-9), in new designs only: in the ticket no text stands on a line; the like was found in the orbit of Now (a hairline of one pair through the next) and in Programme's level grid lines, and is gone there; Zurich and Basel had none in 160 designs each. The airy pages stay as they are.

## For Pedro
Device: phone
App: Chrome
Button: Open https://apcanario.github.io/rstr/ . Tap Advanced. Tab Style: Swiss. Lock the style, tap Shuffle 20 times.
Paste: Swiss, too empty: <no, or how many of 20>. Yellow waves: <fine or wrong> (send it in a chat on apcanario/rstr)
You see: A new Swiss poster at each tap.
Minutes: 5
