---
id: 144-the-level-of-a-text-layer-goes-round-and-cuts-it
type: code
size: S
state: done
blocked_by: []
touches: src/app/state.ts
needs_pedro:
place: C-cloud
model:
done_when: six taps on the level button give the words back as they were; a fourth pair typed in a Data field is kept or is not taken
claim:
closed: 2026-12-24
---

# The level of a text layer goes round and cuts its words (from RSTR-2)

RSTR-2, 24 Dec 2026, found by the fresh reader; it was so before that row too. A layer with more than three pairs loses the rest when the level passes Data, and the separators are written anew (parseInfo in state.ts keeps three). A fourth pair typed in a Data field is seen in the field and is not in the design. Back gives the words back.
