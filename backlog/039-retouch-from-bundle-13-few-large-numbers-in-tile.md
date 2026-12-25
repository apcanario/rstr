---
id: 039-retouch-from-bundle-13-few-large-numbers-in-tile
type: code
size: S
state: done
blocked_by: []
touches:
needs_pedro: In Tiles, do you want large numbers more often, and does a print with four photos work on your phone?
place: phone
model:
done_when: Pedro's answer is written in this item, or it is a row of its own
claim:
closed: 2026-12-25
---

# Retouch (from bundle 13): few large numbers in Tiles; print with four photos

**Retouch (from bundle 13).** 16 Dec 2026, found by the bundle 13 viewer (`docs/reviews/bundle-13.md`); Pedro's calls, the look was not changed for these. (1) Review M6, for H13 (2): figure modules often become lists: in the unit run 104 of 248 figures were set as lists because their values do not fit at 120 px in the tile they got (spec 8.12 allows it, review R38 S1), so the pair of large numerals of `docs/design/tiles.md` 1 shows in fewer than six figure modules in ten. If Pedro wants more figures: give a figure module's need more weight in the tiling, or lower the figure floor. (2) Seen on the sheets: a tile with one short label or caption line ("New", "One user, one phone.", "Edition one of three") is often the largest text tile on the page (`text-tiles.jpg` 1:1 4 layers, A 3 layers); the largest tile goes only to the lead title, and with no headline to any module. Part of Retouch (from R38) (2) in kind. (3) Review M3, for H13 (3): the A3 print of Tiles with four full-size photos peaked at 1612 MB in the viewer's run (from 571 MB at reset), and 1665 and 1536 MB in the fixer's two runs on 7cf7ff3, against 1281, 1396 and 1295 MB in the three earlier runs of the same code; no limit fails (spec 9.4 asks for the figure). If the phone struggles with four full-size photos at A3, a strip render for Tiles with more than one photo is the lever; engineering, wanted only if H13 (3) shows it.

Section: Carried

**Closed** (25 Dec 2026, 21:35 to 21:42 UTC, on cards with pictures; as the conductor of the restructure run gives it): Tiles: "Yes, but bigger titles". Done (RSTR-9), in new designs only: the lead title fills its tile. The rest of these items stays as it is.

## For Pedro
Device: phone
App: Chrome
Button: Open https://apcanario.github.io/rstr/ . Tap Advanced. Tab Style: Tiles. Tap Shuffle 10 times. Then add four photos and export at Print size.
Paste: More large numbers: <no or yes>. Print with four photos: <works, slow or fails> (send it in a chat on apcanario/rstr)
You see: Large numbers in some tiles; a print file at the end.
Minutes: 8
