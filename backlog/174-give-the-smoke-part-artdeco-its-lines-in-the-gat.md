---
id: 174-give-the-smoke-part-artdeco-its-lines-in-the-gat
type: code
size: S
state: ready
blocked_by: []
touches: .agent/gate.toml
needs_pedro:
place: C-cloud
model:
done_when: with only src/engine/graphics/ziggurat.ts changed, python3 .agent/gate.py plan names the smoke part artdeco
claim:
---

# Give the smoke part artdeco its lines in the gate list (from R36)

The gate and the nightly do not know the smoke part `artdeco` of `tools/smoke.py`: they run `tests/artdeco.test.ts` and `tests/centred.test.ts` and not the part, which was run by hand (docs/CHANGELOG.md, RS-7). `.agent/gate.toml` is a guarded file. The lines, for a session that may change it (`constructivist` waits for the same, item 168):

    # in [smoke] parts, after "bauhaus"
    "artdeco"
    # in [smoke.map]
    "src/data/palettes/artdeco.ts" = ["artdeco"]
    "src/engine/styles/artdeco.ts" = ["artdeco"]
    "src/engine/parts/**/artdeco.ts" = ["artdeco"]
    "src/engine/parts/shared/centred.ts" = ["artdeco"]
    "src/engine/cuts.ts" = ["artdeco"]
    "src/engine/graphics/scallop.ts" = ["artdeco"]
    "src/engine/graphics/ziggurat.ts" = ["artdeco"]
    "src/engine/graphics/zigzag.ts" = ["artdeco"]
    "tools/artdeco_sheet.py" = []
    # in [split.seconds], measured in a container at the small counts
    artdeco = 15

Section: Carried
