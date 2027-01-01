---
id: 169-small-text-under-a-hand-edited-ink-can-fall-unde
type: code
size: S
state: done
blocked_by: []
touches: src/engine/recolour.ts, tests/
needs_pedro:
place: C-cloud
model:
done_when: an ink set by hand to a middle colour leaves no text under its ratio with no plate and no warning, in any style; kept designs draw as they did
claim:
closed: 2027-01-01
---

# Small text under a hand-edited ink can fall under 4.5 to 1: Constructivist, Swiss, Bauhaus (from R35)

Found by the reader of R35 (M5), on the stub. The ink of the palette Agit, light, set by hand to `#D22B1E`: small text stands at 4.12 to 1 where spec 5 asks for 4.5. It was so in 48 of 48 Constructivist designs, 31 of 48 Swiss, 25 of 48 Bauhaus and none of De Stijl, so it is older than R35. Look first if the design warns (`colourWarn`, spec 5: "If nothing passes, the text keeps its plate and the control shows a small warning"): the reader did not say. If it warns, close this item.

Section: Carried

**Closed** (1 Jan 2027): it warns, so the item closes by its own rule. `applyColourEdits` (`src/engine/recolour.ts`) puts each text that is still under its ratio after the repair into `colourWarn`, and the Colour tab shows it (`src/app/App.tsx`). Read in the code, not run.
