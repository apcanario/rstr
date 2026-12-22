---
id: 112-lean-unused-export-file-kinds-src-engine-export
type: code
size: S
state: done
blocked_by: []
touches: src/engine/export.ts
needs_pedro:
place: C-cloud
model:
done_when: the name is no longer exported from src/engine/export.ts (its declaration deleted if nothing in the file uses it), or the row's close says what reads it; npm run gate passes
claim:
closed: 2026-12-22
---

# Lean: unused export FILE_KINDS (src/engine/export.ts:31)

Found by the lean report of 22 Dec 2026 (docs/lean-report.md), priority 20. Unused is a claim to check, not a proof.
