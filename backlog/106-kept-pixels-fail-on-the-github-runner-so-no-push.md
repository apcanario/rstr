---
id: 106-kept-pixels-fail-on-the-github-runner-so-no-push
type: code
size: M
state: done
blocked_by: []
touches: tools/keptpixels.py, tools/smoke.py, tests/fixtures/, .agent/gate.toml
needs_pedro:
place: C-cloud
model:
done_when: part library passes on GitHub Actions and in the cloud container with no count lowered and no check removed, a planted pixel change still fails it, and a Pages run on main is green
claim:
closed: 2026-12-22
---

# Kept pixels fail on the GitHub runner, so no push deploys (from P12)

22 Dec 2026, found by step P12 (engineering; older than P12). The first Pages run with the row gate of B4 (run 51084664838, 22e05bc on `main`) failed in one part: `library`. "kept pixels: 0 of 52 Kept fixture designs draw the same pixels as before R29", "own palette pixels: 0 of 13". The other parts of that run passed, the unit tests too. The same part on the same files passes in the cloud container: 52 of 52 and 13 of 13. So the hashes in `tests/fixtures/kept-pixels.json` and `own-palette-pixels.json` hold only for the kind of machine that recorded them. Before B4 the Pages run had no smoke, so nobody saw it. The cause (browser build, or the machine) is not proved: the runner uses Chrome Headless Shell 153.0.8010.12, the container reports 159.0.8154.112.

What it blocks: `pages.yml` compares with the last commit that deployed (bd14c8e), so each push to `main` runs `library` again and stops before the deploy. The live page stays at bd14c8e; `dist` has not changed since, so nothing is missing there yet. The nightly will be red in `library` for the same reason. Not checked: the other fixture of hashes, `finish-r7.json` in part `e3`.

Ways to do it, not decided: draw the designs on a build of a base commit and on the new build in the same browser, and compare the two; or record one set of hashes for each kind of machine. Never leave the check out.

Closed 22 Dec 2026 by step P12. **Two causes, each proved.**

1. Letters: the cloud container starts its browser with `--font-render-hinting=none`; headless Chromium's own default, on the runner, is full hinting. Repair: `tools/common.py` starts every browser with `none`. The Kept designs that match on the runner went from 0 to 541 of 672.
2. Edges inside turned clips: the container's browser is not Playwright's download but a build of its own, compiled from source (159.0.8154.112 against 153.0.8010.12). With `CHROMIUM_HEADLESS_SHELL=playwright` the container starts Playwright's and draws exactly as the runners: the same 131 Kept designs, 28 own palettes and 15 Glitch cases differ from the fixtures. Scenes and font files are the same in both places. Tried and found not to be the cause: system fonts, LCD smoothing, the graphics processor, glibc, the processor (13 runners with six kinds of processor, Intel and AMD, gave one identical set).

**Repair of 2:** `tests/fixtures/renderers.json` holds, for each browser build, the hashes that differ from the fixtures; `tools/renderers.py` tells the builds apart by a fixed test canvas that no code of the app touches. Each design is still compared with one exact hash. The second set was recorded from the R20 build (48acc64), which draws all 858 cases as today's head does. The build before R29 (3c41712) draws 646 of the 672 and 60 of the 88 alike in both browsers; the other 26 and 28 are the same cases in both, the ones R20 changed on purpose. An unknown browser is a failure with the command to run. The recorded fixtures are untouched, no count was lowered, there is no tolerance.

**Proof:** in the container `library` passes with both browsers, and a rectangle moved by a quarter pixel fails it in both (5 of 52 left). On the runner (ubuntu-latest) at the full count: 672 of 672 and 88 of 88; the planted fault fails there too.
