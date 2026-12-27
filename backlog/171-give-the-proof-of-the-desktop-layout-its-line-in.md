---
id: 171-give-the-proof-of-the-desktop-layout-its-line-in
type: code
size: S
state: ready
blocked_by: []
touches: .agent/gate.toml
needs_pedro:
place: C-cloud
model:
done_when: with only tests/front/desk.mjs changed, python3 .agent/gate.py plan names tests/desk.test.ts
claim:
---

# Give the proof of the desktop layout its line in the gate list (from DT-1)

A change of the app runs tests/desk.test.ts; a change of the proof alone, tests/front/desk.mjs, does not. .agent/gate.toml is a guarded file. The line, for a session that may change it, in [unit.map]: "tests/front/**" = ["tests/front.test.ts", "tests/ownapp.test.ts", "tests/desk.test.ts"]
