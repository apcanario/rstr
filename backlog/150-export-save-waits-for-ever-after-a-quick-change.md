---
id: 150-export-save-waits-for-ever-after-a-quick-change
type: code
size: S
state: done
blocked_by: []
touches: src/ahead.ts
needs_pedro:
place: C-cloud
model: any
done_when: any order of choices and taps ends (tests/aheadlogic.test.ts); npm run gate passes
claim:
closed: 2026-12-24
---

# Export: Save waits for ever after a quick change of the size (from RSTR-3)

RSTR-3 brought it in; it was on `main` from cace7ea. Open Export, choose another size at once, Save: the list of files in `src/ahead.ts` threw and Save had no end. Repaired with `tests/aheadlogic.test.ts` and a case in `tests/front/ahead.mjs`.
