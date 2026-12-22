D5 and P12 (the rule files, the shared pipeline): DONE
Ran in: C-cloud, Opus
Did: AGENTS.md, profile, guard, template and board of toolkit v0.26.1; 105 items in backlog/; R3 and H3 closed (the font checks against Google passed); requirements.txt and tools/ready.py for the check `gate`. One pull request from restructure/P12.
Evidence: docs/CHANGELOG.md and docs/PROCESS.md, 22 Dec 2026.
Not verified: the changed pages.yml and the first nightly run on GitHub; the check `guard` (it reports after the merge and the ruleset script).
Rulings: in the changelog entries D5 and P12.
For Pedro: (1) merge the pull request; its Pages run will be red until item 106 is done, and the live page stays as it is. (2) On the laptop, once, from a clone of apcanario/toolkit: `sh guard/ruleset.sh --apply rstr`. (3) `python3 .agent/board.py next` gives the items that wait for you, one at a time (45 now).
NEXT: item 106, the kept pixels: part `library` fails on the GitHub runner, so no push to `main` deploys (Pages run 51084664838). Then R34, De Stijl, the second row of bundle 16.
Where: C-cloud | Model: Opus | Other place: none
Paste:
  Read AGENTS.md. Run `python3 .agent/board.py next --agent` and work that item, unattended.
Notes:
