---
id: 178-give-the-second-theme-its-lines-in-the-gate-list
type: code
size: S
state: ready
blocked_by: []
touches: .agent/gate.toml, vitest.config.ts
needs_pedro:
place: C-cloud
model:
done_when: with only tools/build.mjs or tests/fixtures/theme/style.css changed, python3 .agent/gate.py plan names tests/look.test.ts and no smoke part
claim:
---

# Give the second theme its lines in the gate list (from HK-57)

The gate does not know `tools/build.mjs`, so a change of it alone runs every unit test and the smoke part `e1`. It also does not know that `tests/look.test.ts` reads the fixture theme and starts `tests/front/theme.mjs`. `.agent/gate.toml` is a guarded file. The lines, for a session that may change it:

    # in [unit.map]
    "tests/fixtures/theme/**" = ["tests/look.test.ts"]
    "tools/build.mjs" = ["tests/look.test.ts"]
    "tools/outdir.mjs" = ["tests/look.test.ts"]
    # in the line of "tests/front/**", beside the two that are there
    "tests/look.test.ts"
    # in [smoke.map]
    "tools/build.mjs" = []
    "tools/outdir.mjs" = []

`vitest.config.ts` runs everything too when it changes, so its line comes with this item: `look: 60` in `SECONDS`.

Section: Carried
