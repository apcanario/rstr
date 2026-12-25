# RSTR-5: a photo of a tab that was put away, and the check of a pull request in 5 minutes

2026-12-25. Branch `restructure/RSTR-5`, begun from `main` at `2e69023`. Items 154 and 153, in this order.

## 1. The photo (item 154)
- **Cause.** A tab's design and steps are in its own `sessionStorage`. No other tab can read that, and a tab that the phone put away holds no lock. So the clean-up of another tab did not know its photos.
- **Repair.** `src/app/needs.ts`: a small database (`rstr-tabs`) with a row for each tab: when it was last used, and the ids of the photos and logos of its design and steps. The clean-up leaves those alone. The row is there before a reload begins, so a slow reload loses nothing either.
- **A closed tab looks the same as one that was put away.** Its row goes 90 days after its last use, and then its pictures go. Ruling: 90 days; before, they went after 3 s.
- **The first start of this version.** Every photo that is on the phone then can be of a tab that was put away under the version before. They are kept for the same 90 days, once.
- **A new name at each start.** A copy of a tab has a copy of its storage, and nothing tells the two apart. So no row is ever taken over: each start writes a row of its own, and only a page that said at its end, a moment before, that it goes, and is reloaded, removes the row of the start before. Two earlier forms, where a name could be used again, each lost a photo.
- **Not in `localStorage`.** That has one key, and two checks hold it so (review bundle 4 M6). The first build broke that rule; the part `app` found it.
- **The name is not from the app's random numbers.** The first build took one there, and the cases of behaviour of the front proof were red: a name had moved the seeds.

- **What it costs.** A photo that is dropped leaves the phone after 3 s, as before, also after a reload. After the app was closed and opened again, the row of the time before keeps it for 90 days. No limit on the number; nothing frees them when the storage is full.

Proof: `node tests/front/tabs.mjs` (27 lines before, 37 now), `node tests/front/tabs.mjs plant` (eleven faults, all found). The first form of one case did not find its fault: the row of "before" kept the photo for it. Not tried: a tab that a phone really put away (the test leaves the page), Safari, Firefox.

## 2. The check of a pull request (item 153)
The same tests, on the same kind of machine; nothing is left out and no count is smaller.

| step | GitHub, 25 Dec, run 51707401862 (s) | this container, now (s) | what changed |
|---|---|---|---|
| app | 349 | 112 | four copies of the part, each section once |
| export | 121 | 72 | the same |
| e3 | 106 | 50 | the same; its 70 finish cases one by one |
| strips | 103 | 57 | the same |
| e2 | 92 | 49 | the same |
| logo | 66 | 37 | the same |
| tiles | 57 | 37 | the same |
| e1 | 40 | 26 | the same |
| the longest of the three unit shards | 321 (of 321, 104, 86) | 149 (of 149, 108, 82), before the last cut | the shards are cut by time, not by the number of files |
| the font bundle, on each machine | 50 to 89 | 21 | eight packages at a time |

(logo and tiles on GitHub: item 153, another run. The two columns are two machines: the numbers of GitHub itself are below.)

- **One part on all cores** (`mine`, `copies`, `judge` in `tools/common.py`). A part starts up to four copies of itself. Each walks the same way and does the sections that it claims first. A copy that fails or dies, a name asked for twice, copies that do not walk the same way, a section that nobody did, a floor that all together miss: red. The judge has to find each of these on made-up runs before every run. Pages that a section begins on are new ones, or are put back.
- **Not cut:** `e4`, `bench` and `fonts` measure times or the memory; `e5` picks its cases by a running count; `moods` is one long section. The run of all parts at one time goes on one page, as before.
- **The shards** (`vitest.config.ts`). The proof of the page fills four cores, so it has a machine for itself.
- **The same lines before and now**, from the logs of GitHub and from here: `e2` 76 of 79, `export` 17 of 19, `strips` 15 of 17; the others are sums that each copy prints for itself, and they add up (854 ends, 40 knock-outs, 14 files, 7 strips). In `app` the numbers hang on a random design.
- **The same planted faults**, in the tools of `main` and in these: Print with no density (`export`: 1 red line and 1), a strip one row off (`strips`: 4 and 4), VHS over the text (`e3`: 19 and 19), a button of 40 px (`app`: 644 and 620, in the same places; the design is random and has more or fewer pages).
- **A hole that the reader found, older than this row:** run alone, `export` and `strips` had no test photo, so their photo cases drew pages without one. They have it now, and are green.

### On GitHub: the check of pull request 28 (run of 9b9f0e2, 25 Dec 2026, 04:24 UTC), every test, six machines
**7 min 1 s from start to end.** Pull request 24, the last one that ran every test, took 9 min 36 s, also on six.

| step | before (s) | now (s) | | step | before | now |
|---|---|---|---|---|---|---|
| app | 349 | 151 | | logo | 66 | 42 |
| export | 121 | 86 | | tiles | 57 | 35 |
| e3 | 106 | 53 | | e1 | 40 | 28 |
| strips | 103 | 61 | | the font bundle | 50 to 89 | 18 to 25 |
| e2 | 92 | 54 | | unit shards | 321, 104, 86 | 188, 162, 109 |

The machine with the page proof was the last, at 6 min 41 s: the plan still counts the old seconds and gave it `e4`, `e5` and `japanese` too.

### What is left for 5 minutes: lines in guarded files, not applied here
1. `.agent/gate.toml`, `[split.seconds]`, as the check printed them. Tried in a copy: the tool then plans eight machines, and the page proof is alone on one. By the times of this run the check ends after about 4 min 47 s. Not tried on GitHub.
   `app = 151, e2 = 54, e1 = 28, bench = 46, track = 13, export = 86, e3 = 53, moods = 48, typecheck = 1, unit = 532, strips = 61, fonts = 36, library = 16, logo = 42, tiles = 35, bauhaus = 15, e4 = 61, e5 = 50, japanese = 20`
2. `.agent/gate.toml`, `[unit.map]`: a change of one of these files alone does not start its own test today.
   `"tests/front/tabs.mjs" = ["tests/tabs.test.ts"]`, `"tests/front/strips.mjs" = ["tests/strips.test.ts"]`, `"tests/front/ahead.mjs" = ["tests/ahead.test.ts"]`
3. `.github/workflows/pages.yml`: in the deploy run 51707401862 the 343 s of "Chromium" on one machine were system fonts that `apt` fetched from a slow mirror for `--with-deps`. The line without it: `- run: python3 -m playwright install chromium`. Not tried: whether each library that the browser needs is on the runner, and whether a picture changes without those fonts.
