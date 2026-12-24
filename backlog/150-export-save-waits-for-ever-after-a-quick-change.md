---
id: 150-export-save-waits-for-ever-after-a-quick-change
type: code
size:
state: inbox
blocked_by: []
touches:
needs_pedro:
place:
model:
done_when:
claim:
---

# Export: Save waits for ever after a quick change of the size (from RSTR-3)

RSTR-3 brought it in; it was on `main` from cace7ea. Open Export, choose another size at once, Save: the list of files in `src/ahead.ts` threw and Save had no end. Repaired with `tests/aheadlogic.test.ts` and a case in `tests/front/ahead.mjs`.
