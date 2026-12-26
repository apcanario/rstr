---
id: 030-r20-from-r26-the-app-part-of-the-smoke-is-flaky
type: code
size: S
state: done
blocked_by: []
touches: src/app/App.tsx, tools/common.py, tools/fontcheck.py, tools/appcheck.py, tools/smoke.py
needs_pedro:
place: C-cloud
model:
done_when: the cause of a red by chance is shown on purpose, and the same way gives no red in 20 runs after the repair
claim:
closed: 2026-12-26
---

# R20 (from R26): the app part of the smoke is flaky

**R20 (from R26).** 7 Dec 2026, found by R26 (reviewer M5, M6); re-targeted 20 Dec 2026 by the R20 close, which did not address it (the fixer's S4 left `tools/appcheck.py` alone). Item (1), the Grunge 9:16 export WARN, is cleared by R20 (see Done). (2) The smoke `app` part is flaky, not attributed to R26: the reviewer's first run timed out at `tools/appcheck.py:586` (`Page.click` on `[data-more="t5"]`, 30 s) and passed alone; the fixer's run failed once with 4 FAIL lines on a Swiss check (`swiss: eight long headlines on 1:1 flagged nothing`, twice each way) and passed alone. The first `app` run failed in both the reviewer's and the fixer's work and each passed rerun alone; the builder's run passed. A look at the layers check is due. Bundle 12 fixer (14 Dec 2026): the `eight long headlines` flake had two causes, now fixed in `tools/appcheck.py` (the scene was read before the pairing's faces loaded; the crowd seeds are now pinned); the `[data-more="t5"]` timeout is not proved fixed: 40 probe runs did not reproduce it, and the check now reports a FAIL with what is shown, so the next one gives a cause. Not seen again in R20's runs (smoke `app` passed in the builder's and the fixer's full runs).

Section: Carried

Inbox, 22 Dec 2026 (step P12): the timeout did not come back in 40 probe runs, so there is nothing to work on now. The next FAIL of the part `app` prints what was shown: then set `state: ready`.

RS-4, 26 Dec 2026, one chat. **The cause: fonts that come after the app's 4 s.** The app then draws with the default pairing and draws again when they come (spec 6). `idle` (`tools/common.py`) came back after the first drawing, so a check read the substitute, or compared it with the second drawing. Shown with a server that holds each font file 5 s: section `Advanced controls` red in 8 of 12 runs, `run` in 1 of 1; after the repair 0 of 50 and 0 of 2. **Behind it a fault of the app** (`src/app/App.tsx`, `onFontsChange`): it drew again only when the two pairings had other names. With a late weight of the default pairing (Inter Tight 900) the names are the same, and the poster kept the wrong weight and the note: 10 of 10 posters, 0 of 21 after. The section `late fonts` of the part `app` holds both. **Not proved:** the old timeout on `[data-more="t5"]`. It did not come in 105 tries on the app of 20 Dec and 115 on this one, nor with slow fonts and a slow processor (26 tries); the text of the check from before 13 Dec is not in the history. The check says what was shown if it comes again; that is then a new item. The `done_when` above was written again by RS-4, as its order says it; until then it was "the cause of the next timeout on [data-more="t5"] is found and fixed", and that is not met.
