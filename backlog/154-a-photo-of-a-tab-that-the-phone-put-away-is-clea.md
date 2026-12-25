---
id: 154-a-photo-of-a-tab-that-the-phone-put-away-is-clea
type: code
size: S
state: done
blocked_by: []
touches: src/app/App.tsx
needs_pedro:
place: C-cloud
model: any
done_when: a design that a put-away tab still has keeps its photo, or a line says why not
claim:
closed: 2026-12-25
---

# A photo of a tab that the phone put away is cleared by another tab (from RSTR-4)

The storage of a tab cannot be read by another one, so the clean-up does not know its photos (src/app/App.tsx, prune). Tab A has a photo that tab B does not know, the phone unloads A, B is used: 3 s later the photo is gone, and A comes back without it. A reload that takes longer than those 3 s is enough: the tab says that it is open only when the bundle runs (src/main.tsx, sayOpen).
