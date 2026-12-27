---
id: 168-give-the-smoke-part-constructivist-its-lines-in
type: code
size: S
state: ready
blocked_by: []
touches: .agent/gate.toml
needs_pedro:
place: C-cloud
model:
done_when: with only src/engine/graphics/wedge.ts changed, python3 .agent/gate.py plan names the smoke part constructivist
claim:
---

# Give the smoke part constructivist its lines in the gate list (from R35)

The gate and the nightly do not know the smoke part `constructivist` of `tools/smoke.py`: they run `tests/constructivist.test.ts` and not the part, which was run by hand (docs/CHANGELOG.md, RS-6). `.agent/gate.toml` is a guarded file. The lines, for a session that may change it (the part `destijl` waits for the same, `docs/plans/rstr-7/README.md` 3):

    # in [smoke] parts, after "bauhaus"
    "constructivist"
    # in [smoke.map]
    "src/data/palettes/constructivist.ts" = ["constructivist"]
    "src/engine/styles/constructivist.ts" = ["constructivist"]
    "src/engine/parts/**/constructivist.ts" = ["constructivist"]
    "src/engine/graphics/wedge.ts" = ["constructivist"]
    "src/engine/graphics/struts.ts" = ["constructivist"]
    "tools/constructivist_sheet.py" = []
    # in [split.seconds], measured in a container at the small counts
    constructivist = 25

Section: Carried
