# How a chat runs

The general process (stages, hand-off shape) is in `apcanario/personal-assistant-vault`, `system/pipeline/`; the router is in `AGENTS.md`. This file holds what is special to RSTR. Close of a row: write `docs/NEXT.md`.

Every build chat starts from the same two lines, which also resume a chat that stopped:

```
Clone apcanario/rstr (shallow, push access).
RSTR, next bundle. Thin main chat on Sonnet 5.5; every agent a fresh Opus 5.5 agent. Read docs/RUN.md and work the next open bundle of the board in full, unattended.
```

The next open bundle is the first one in the table of `docs/BACKLOG.md` with a row that is not done; `python3 .agent/board.py next --agent` names its first row. One bundle is one branch (`bundle-<n>`) and one pull request.

Pedro may add a third line starting `Notes:` with what he saw on the phone.

## 1. The main chat is thin

- It runs on Sonnet 5.5 and records the model it actually ran as.
- It reads `AGENTS.md`, this file, and the rows of the bundle in `backlog/`. It does not read source files, the spec or review reports.
- One chat works one whole bundle, row by row, in order.
- It launches agents one at a time, each a fresh Agent on model `opus`, and reads only each agent's reply (six lines at most) and the output of the scripts.
- Scripts judge the result, not the chat: `npm run gate`, the row gate. It compares with `origin/main` and runs only what the changed files can break, at the small seed counts; a step that passed on the same files is skipped, so a run killed by a restart resumes. Nobody in a chat runs `npm run check` or `npm run smoke` in full: the nightly does (`.github/workflows/full-nightly.yml`). The gate cannot see which part of `tools/smoke.py` or `tools/common.py` changed and runs `e1` for them: a chat that changes the check of another part also runs that part, `GATE_TIER=small RSTR_SMOKE_PARTS=<part> npm run smoke`.
- The gate proves that a design is legal, not that it is good: `npm run sheet` and Pedro's eyes stay.
- A share over many seeds (the flagged layers, the variety coverage, the dialects' and moods' shares) is read by the nightly only. At the start of a chat look for an open GitHub issue `Full run failed`: what it names is worked before any row, like a Carried item. One step alone at the full counts: `python3 .agent/gate.py run --full --part <part>`, or `npx vitest run tests/<file>`.
- After cloning, before any script: `npm ci`, `pip install -r requirements.txt` and `python3 tools/fetch_fonts.py --from npm` (the font bundle is git-ignored; the gate fetches it when it is missing (`tools/ready.py`); `sheet` and a smoke part run by hand stop with a banner without it; `README.md`, How it is built).
- When the browser moves (a new `playwright` in `requirements.txt`, a new cloud container) the parts `library` and `e3` fail with "pixel hashes: Chromium ... draws the fixed test canvas as ...". Build the last commit where both were green in a second worktree (the font bundle copied into it), then run `python3 tools/renderers.py --reference <its dist> --name "<which browser>"` and commit the entry with a changelog line.
  It writes only when both builds draw every case alike in the new browser; when it says that the app changed, find that first. In the container `CHROMIUM_HEADLESS_SHELL=playwright` starts the browser that the GitHub runners use. Never add a tolerance or skip the check.
- If the session refuses to run the repo's scripts, stop, say so in one line and ask. Never work around it.
- Where a choice is open, take the most reasonable reading, record it under Choices in the changelog and carry on. Ask only if blocked. Pedro vetoes afterwards; he does not confirm beforehand.

## 2. Notes first

Before any row: Pedro's `Notes:` line if there is one, then the **Carried** items: the open items of `backlog/` whose title says the row that found them (`Retouch (from R33)`, `R20 (from bundle 15)`). One that waits for Pedro is worked only when his answer is in it or in the `Notes:` line; one that is `ready` goes to the first builder that touches its files. Give both to the first builder as fixes to make before the row's own work. A note that is a matter of taste (too busy, title too small, that colour is ugly) is a fix like any other. A note that contradicts `docs/SPEC.md` changes the spec: the builder edits the spec in the same commit and the changelog says so.

## 3. One row, three agents

**Builder.** Prompt: the row id; "read `AGENTS.md`, `docs/SPEC.md` and row <id> in `backlog/`, look at `docs/design/refs/`, then build the row in full"; the notes and carried items that apply; "run `npm run gate` until it passes and `npm run sheet`, look at the sheets yourself and fix what is plainly broken, commit on the branch without pushing, reply in six lines or fewer: what was built, what was left out and why".

**Reviewer.** A new agent that has not seen the build. Prompt: the row id and the commit before the builder started; "read `AGENTS.md`, `docs/SPEC.md` and the row, then review `git diff <base>..HEAD` against them; run `npm run gate` and `npm run sheet`; open the sheets and the screen shots and look at them; write `docs/reviews/<row>.md` listing every finding as error, should-fix or minor, each with file, line and the fix, and for a design that is legal but clumsy the spec that makes it; end with a verdict: pass, fix or rebuild; change no source file; reply in six lines or fewer with the verdict and the counts". The reviewer looks hardest at: any Done-when line that is not true, an invariant of spec 9.2 that the smoke run does not really check, a changed file with no line in `.agent/gate.toml`, a seed loop that is not on the tier, a style that has drifted from its refs, text that wraps or is cut on a control, controls under 48 px, `Math.random()` anywhere but seed creation, logic without tests.

**Fixer.** A new agent. "Read `docs/reviews/<row>.md` and apply every finding, minor ones included; where a finding is wrong, say why in the report instead; run `npm run gate` until it passes; commit; reply in six lines or fewer."

- Verdict **rebuild:** discard the builder's commits (`git reset --hard <base>`), run a new builder with the review report as extra input, then review again. One rebuild per row. A second rebuild verdict stops the chat with a report.
- Verdict **pass** with no findings: skip the fixer.

## 4. Close the row

1. The chat runs `npm run gate` and `npm run sheet` itself. The gate must pass.
2. Update the board: add one line at the end of the row's file (date closed, how many chats it took, link to its review file), then `python3 .agent/board.py done <id>`. Add anything found but not fixed as a **Carried** item: `board.py add "<Retouch or row> (from <row>): <what>"`, with the date, the row that found it and the row that should fix it; one that needs Pedro's eye has `needs_pedro` and the six action lines. Then `view`. A Carried item is closed only by the row that fixes it, and that row's changelog entry names it. Nothing leaves the backlog without a trace in the changelog.
3. Update `README.md` as `AGENTS.md` says.
   - A row that changes anything stated in portfolio/ updates it in the same commit; a decision worth telling goes into portfolio/notes.md.
4. Add the row to `docs/CHANGELOG.md`: date, row, the model each agent actually ran as, what changed (files and behaviour), the review (verdict, counts of error, should-fix and minor, how many applied, each one rejected and why, rebuilds), script results with test counts and anything flaky, choices taken, and which Carried items the row cleared or added, by id. Do not shorten an entry to save room; a thin entry is a defect.
5. Write `docs/NEXT.md`, commit and push the branch. After the first row open the pull request to `main`; the check `gate` runs on each push. Over 20 minutes it fails: then the rest of the bundle goes on a new branch, after the merge. Pedro merges, and the merge deploys. Check the Pages deploy if the session can see it; if it cannot, say it is unverified.
6. Start the next row. Each row is pushed before the next begins.

## 4b. Close the bundle

After the last row is pushed, one more fresh agent, the **viewer**, checks the bundle as a whole on the final build: "read `AGENTS.md`, the spec sections the bundle names and those rows; build; run `npm run sheet`, and `python3 .agent/gate.py run --base <the commit before the bundle>`; go through every Done-when line of every row again and say for each whether it is true now; look at every sheet and every screen shot for what a script cannot judge (clumsy designs, cut or wrapped text, a control under 48 px, a style off its refs); check that `README.md` describes what the app does now; write `docs/reviews/bundle-<n>.md`; change no source file; reply in six lines or fewer". Findings go to a fixer as in section 3; what cannot be fixed becomes a **Carried** item.

## 4c. Keeping quality across a long chat

- While an agent or a script runs, the main chat stays inside its turn and waits with a `sleep` loop of at most 590 s per Bash call; it does not end the turn to wait. In bundle 4 the container was recycled whenever the main turn ended and every background job died with it (seen at 01:57, 04:28, 10:36 to 11:22 on 25 Nov 2026; the cause is inferred from the timing, not confirmed). Long scripts run detached with a log that ends in `exit N`; the gate resumes from its ledger (`.gate/ledger.json`) after a restart.
- The main chat stays thin so a bundle of up to four rows fits.
- The reviewer checks that every Done-when line marked "(tested)" has a test that would fail if the line were false.
- If the chat is running out of room, it stops after closing the current row (never mid-row) and gives the reply. The same starter resumes at the next row.
- A row is never skipped. If a row cannot be finished, the chat stops there and says why.

## 4e. The plan page

`docs/plan.html` is the plan as one page, the same page Pedro reads as an artifact. When a bundle closes, the chat changes that session's state tag in section 07 of the page (`Queued` or `Next` to `Done`, with the date, and the next one to `Next`) and nothing else in the file. A design chat that changes the plan rebuilds the page and replaces the file.

## 4d. The process log

Before its last push, every chat adds its entry to `docs/PROCESS.md` in the format and under the rules given there: what actually ran, every agent in order, every verdict, every failure, Pedro's words verbatim, nothing estimated. A chat that stops early writes its entry before stopping. The first build chat after this section lands (bundle 2) also writes the entry for bundle 1 from what the changelog, the review files and `git log` show, and marks it as reconstructed.

## 5. The reply

One reply at the end of the chat, in this order:

1. **Built:** per row, three lines at most.
2. **Review:** verdict and counts per row, how many findings were applied, and the viewer's result.
3. **Choices:** each open choice taken, one line each, so Pedro can veto.
4. **Look at:** the contact sheets of the styles the bundle touched, sent as image files in the chat, and three to five specific things to try on the phone. This is the only test that matters.
5. **For Pedro by hand:** only what no agent can do. Name what `python3 .agent/board.py next` gives, and how many items wait for him; an item stays open until he says it is done.
6. **Next:** always last, never left out, also when the chat stopped early. One line naming the next open bundle and what it builds, then the starter in a code block with an empty third line `Notes:`.

## 6. When to leave this model

Building a row from the spec does not need Fable. Use a Fable chat only when the spec itself has to change shape: a new style, motion, photos, kits. That chat rewrites `docs/SPEC.md` and the rows in `backlog/`, and builds nothing.
