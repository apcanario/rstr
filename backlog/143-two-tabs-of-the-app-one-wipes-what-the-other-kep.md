---
id: 143-two-tabs-of-the-app-one-wipes-what-the-other-kep
type: code
size: M
state: done
blocked_by: []
touches: src/app/App.tsx, src/app/state.ts
needs_pedro:
place: C-cloud
model:
done_when: two tabs that are open at the same time lose no kept design and no photo; a test in the browser holds it
claim:
closed: 2026-12-24
---

# Two tabs of the app: one wipes what the other kept (from RSTR-2)

RSTR-2, 24 Dec 2026, found by the fresh reader; it was so before that row too. Keep two designs in tab 1, tap Shuffle in tab 2, reload tab 1: Kept goes from 2 to 0. Each tab writes its whole state (the autosave in App.tsx). From the code only, not tried: the prune of photos and logos deletes those of the other tab too.
