---
id: 162-give-the-icon-test-its-lines-in-the-gate-list-fr
type: code
size: S
state: ready
blocked_by: []
touches: .agent/gate.toml
needs_pedro:
place: C-cloud
model:
done_when: with only public/icon.svg changed, python3 .agent/gate.py plan names tests/icon.test.ts
claim:
---

# Give the icon test its lines in the gate list (from ICON)

`tests/icon.test.ts` reads files by their path. The gate runs it when the test itself changes; the nightly runs it always. A change of an icon file alone does not start it in the gate. The lines, for a session that may change `.agent/`, in `[unit.map]`:

    "public/icon.svg" = ["tests/icon.test.ts", "tests/android.test.ts"]
    "android/**" = ["tests/android.test.ts"]
    "capacitor.config.json" = ["tests/android.test.ts"]
    "src/native.ts" = ["tests/android.test.ts"]
    "src/app/app.css" = ["tests/android.test.ts"]
    "tests/front/native.mjs" = ["tests/native.test.ts"]
    "public/*.png" = ["tests/icon.test.ts"]
    "public/privacy.html" = ["tests/icon.test.ts", "tests/privacy.test.ts"]
    "public/sw.js" = ["tests/privacy.test.ts"]
    "tests/front/privacy.mjs" = ["tests/privacy.test.ts"]

and `"tests/icon.test.ts"` beside `"tests/literals.test.ts"` in the line of `index.html`. The files of `docs/play/` are docs for the gate and start nothing. The lines of `tests/privacy.test.ts` are from PL-8, those of `tests/android.test.ts` from PL-20: without them a change of `android/` runs the whole unit suite, which costs time and misses nothing; a change of `public/icon.svg` alone does not start the test that compares the launcher icons.

Section: Carried
