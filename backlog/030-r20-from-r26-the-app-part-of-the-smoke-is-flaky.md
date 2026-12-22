---
id: 030-r20-from-r26-the-app-part-of-the-smoke-is-flaky
type: code
size: S
state: inbox
blocked_by: []
touches: tools/appcheck.py
needs_pedro:
place: C-cloud
model:
done_when: the cause of the next timeout on [data-more="t5"] is found and fixed
claim:
---

# R20 (from R26): the app part of the smoke is flaky

**R20 (from R26).** 7 Dec 2026, found by R26 (reviewer M5, M6); re-targeted 20 Dec 2026 by the R20 close, which did not address it (the fixer's S4 left `tools/appcheck.py` alone). Item (1), the Grunge 9:16 export WARN, is cleared by R20 (see Done). (2) The smoke `app` part is flaky, not attributed to R26: the reviewer's first run timed out at `tools/appcheck.py:586` (`Page.click` on `[data-more="t5"]`, 30 s) and passed alone; the fixer's run failed once with 4 FAIL lines on a Swiss check (`swiss: eight long headlines on 1:1 flagged nothing`, twice each way) and passed alone. The first `app` run failed in both the reviewer's and the fixer's work and each passed rerun alone; the builder's run passed. A look at the layers check is due. Bundle 12 fixer (14 Dec 2026): the `eight long headlines` flake had two causes, now fixed in `tools/appcheck.py` (the scene was read before the pairing's faces loaded; the crowd seeds are now pinned); the `[data-more="t5"]` timeout is not proved fixed: 40 probe runs did not reproduce it, and the check now reports a FAIL with what is shown, so the next one gives a cause. Not seen again in R20's runs (smoke `app` passed in the builder's and the fixer's full runs).

Section: Carried

Inbox, 22 Dec 2026 (step P12): the timeout did not come back in 40 probe runs, so there is nothing to work on now. The next FAIL of the part `app` prints what was shown: then set `state: ready`.
