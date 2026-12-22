---
id: 107-lean-unused-dependency-pillow-requirements-txt
type: code
size: S
state: done
blocked_by: []
touches: requirements.txt
needs_pedro:
place: C-cloud
model:
done_when: pillow stays, with the reason in the row's close: the tools import it as PIL (tools/appcheck.py, tools/exportcheck.py), so deptry's finding is probably false; or it is removed and npm run gate and the sheet still run
claim:
closed: 2026-12-22
---

# Lean: unused dependency pillow (requirements.txt)

Found by the lean report of 22 Dec 2026, priority 35. Probably a false positive: deptry matches package names to module names, and `pillow` imports as `PIL`.

Closed 22 Dec 2026 (H3): false positive, `pillow` stays; it is imported as `PIL`.
