---
id: 152-no-test-has-a-limit-in-real-time-that-a-slow-mac
type: code
size: S
state: done
blocked_by: []
touches: tests/front/, tools/
needs_pedro:
place: C-cloud
model: any
done_when: every browser proof and smoke part is green on one core of four
claim:
closed: 2026-12-25
---

# No test has a limit in real time that a slow machine can pass (from RSTR-3)

Three Pages runs in a row were red from limits of 15 to 30 s in tests; the machine was two times slower that night. docs/CHANGELOG.md, RSTR-4, fourth.
