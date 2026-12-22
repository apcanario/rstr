---
id: 108-lean-unused-export-isjpfamily-src-data-pairings
type: code
size: S
state: ready
blocked_by: []
touches: src/data/pairings.ts
needs_pedro:
place: C-cloud
model:
done_when: the name is no longer exported from src/data/pairings.ts (its declaration deleted if nothing in the file uses it), or the row's close says what reads it; npm run gate passes
claim:
---

# Lean: unused export isJpFamily (src/data/pairings.ts:82)

Found by the lean report of 22 Dec 2026 (docs/lean-report.md), priority 20. Unused is a claim to check, not a proof.
