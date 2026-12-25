# RSTR-9: Pedro's answers of 25 December 2026

Branch `restructure/RSTR-9`, begun from `main` at `bf0ba92`. Pedro answered the open questions of the backlog on cards with pictures, 21:35 to 21:42 UTC; the conductor of the restructure run gave the answers. The picture: `sheet.jpg` (six posters each, before above, after below), made by `python3 tools/look_sheet.py`.

## 1. A kept design keeps its look
Each new rule is read only where the design has a key in its params (`src/engine/draws.ts`): `draw.layout` comes with a new layout seed, `draw.paper` with a new colour seed or when Grunge is chosen. A new style alone brings none. To undo a rule: take its `drawsNew(...)` away.

## 2. What Pedro asked for
| | His words | What changed |
|---|---|---|
| Swiss (009, 024, 025, 034) | "Keep, fix small faults" | The ticket is laid out again: the pairs stand in a row as deep as their words, between their own lines. The like of it: a hairline of Now's orbit ran through the next pair on a turned page; level lines of Programme's grid ran up to and between the words. Zurich and Basel: none in 160 designs each |
| Grunge (027, 028) | "Yes, but warmer paper" | Beige paper on a white, near white or cream page. A page of a strong colour and a dark page stay |
| Tiles (038, 039, 049) | "Yes, but bigger titles" | No small title class from the stream; a tiling is taken only if the lead title fills enough of its tile. Median share of the tile: 0.34 before, 0.47 after; under a fifth of it: 62 of 240 designs before, 4 after. The price: the spine (a title in a narrow column down the page) is rare with a short title, 6 of 240 where it was 32 |

## 3. What the run decided (easy to undo; not Pedro's words)
Items 013, 017, 021, 040, 042, 043; each says in its file what was done. Closed without work, same source: 014, 018, 019, 020, 022 (a written exception, spec 9.3) and 047.

## 4. Limits that stay
- A Japanese word is still cut where even the least size has no room (Bauhaus `axis`, a narrow column).
- Where the page has no room for the gap, two headlines still stand close.
- A long word in columns can come out small; in Swiss the title then goes across.
- Swiss Now with further text layers: a layer still meets a line where the page has no other room (the review, S1).
- "No word alone" does not reach Tiles, De Stijl, the strips of a further Postmodern headline, nor the first subtitle of Brutalist and Bauhaus (Pedro keeps both as they are).

## 5. For a guard session
`.agent/gate.toml` could have one line in `[smoke.map]`: `"src/engine/draws.ts" = ["e1", "tiles", "japanese"]`. Without it a change of that file alone runs `e1`.
