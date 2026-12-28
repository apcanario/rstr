---
id: 177-give-the-smoke-part-punk-its-lines-in-the-gate-l
type: code
size: S
state: ready
blocked_by: []
touches: .agent/gate.toml
needs_pedro:
place: C-cloud
model:
done_when: with only src/engine/graphics/cutouts.ts changed, python3 .agent/gate.py plan names the smoke part punk
claim:
---

# Give the smoke part punk its lines in the gate list (from R37)

The gate and the nightly do not know the smoke part `punk` of `tools/smoke.py`: they run `tests/punk.test.ts` and not the part, which was run by hand (docs/CHANGELOG.md, RS-8). `.agent/gate.toml` is a guarded file. The lines, for a session that may change it (`constructivist` and `artdeco` wait for the same, items 168 and 174):

    # in [smoke] parts, after "artdeco"
    "punk"
    # in [smoke.map]
    "src/data/palettes/punk.ts" = ["punk"]
    "src/engine/styles/punk.ts" = ["punk"]
    "src/engine/parts/**/punk.ts" = ["punk"]
    "src/engine/graphics/cutouts.ts" = ["punk"]
    "src/engine/graphics/spray.ts" = ["punk"]
    "src/engine/graphics/tear.ts" = ["punk"]
    "tools/punk_sheet.py" = []
    # in [split.seconds], measured in a container at the small counts
    punk = 60

Section: Carried
