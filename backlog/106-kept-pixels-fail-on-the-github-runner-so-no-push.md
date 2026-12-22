---
id: 106-kept-pixels-fail-on-the-github-runner-so-no-push
type: code
size: M
state: ready
blocked_by: []
touches: tools/keptpixels.py, tools/smoke.py, tests/fixtures/, .agent/gate.toml
needs_pedro:
place: C-cloud
model:
done_when: part library passes on GitHub Actions and in the cloud container with no count lowered and no check removed, a planted pixel change still fails it, and a Pages run on main is green
claim:
---

# Kept pixels fail on the GitHub runner, so no push deploys (from P12)

22 Dec 2026, found by step P12 (engineering; older than P12). The first Pages run with the row gate of B4 (run 51084664838, 22e05bc on `main`) failed in one part: `library`. "kept pixels: 0 of 52 Kept fixture designs draw the same pixels as before R29", "own palette pixels: 0 of 13". The other parts of that run passed, the unit tests too. The same part on the same files passes in the cloud container: 52 of 52 and 13 of 13. So the hashes in `tests/fixtures/kept-pixels.json` and `own-palette-pixels.json` hold only for the kind of machine that recorded them. Before B4 the Pages run had no smoke, so nobody saw it. The cause (browser build, or the machine) is not proved: the runner uses Chrome Headless Shell 153.0.8010.12, the container reports 159.0.8154.112.

What it blocks: `pages.yml` compares with the last commit that deployed (bd14c8e), so each push to `main` runs `library` again and stops before the deploy. The live page stays at bd14c8e; `dist` has not changed since, so nothing is missing there yet. The nightly will be red in `library` for the same reason. Not checked: the other fixture of hashes, `finish-r7.json` in part `e3`.

Ways to do it, not decided: draw the designs on a build of a base commit and on the new build in the same browser, and compare the two; or record one set of hashes for each kind of machine. Never leave the check out.
