---
id: 153-the-check-of-a-pull-request-in-5-minutes-where-t
type: code
size: M
state: ready
blocked_by: []
touches: tests/, tools/, .agent/gate.toml
needs_pedro:
place: C-cloud
model: any
done_when: the check gate of a pull request that starts every test ends in 5 minutes
claim:
---

# The check of a pull request in 5 minutes: where the time goes (Pedro, 25 Dec 2026)

The limit is Pedro's, as the conductor gives it on 25 Dec 2026, for every app; the work starts after the toolkit's TRAIN-4. What is known:

- **A check that starts every test takes 9 min 30 s** (pull request 24, six machines): the slowest machine 540 s, of which 27 s install (86 s on another one). Seconds of steps on each: 504 (unit-2-of-3, logo, tiles, bauhaus), 403 (app), 327, 282, 278, 224.
- **`app` is one step of 350 to 400 s** and cannot be shared out as it is. It walks the whole page in one browser, one check after the other (at the small tier most of it at 360 x 640, some at 412 x 915). It has to become two or three parts, or run its checks side by side.
- **`front.test.ts` decides the second one.** Alone on four cores 160 s, beside other tests 250 to 320 s; it opens the app some 270 times, about 0.75 s each, most of it the start of the app and not the check. The shards are cut by the number of files and not by their time, so one shard has it and other long ones.
- **All unit files in one piece on GitHub:** 472 s (1845 s of file time on four cores): `front` 321, `advanced` 243, `proof` 206, `graphics` 110, `moods` 94, `treat` 84, `ahead` 83, `ownapp` 77.
- **The smoke parts**, one after the other on one machine: app 348, export 163, e2 127, e3 113, strips 103, logo 66, bench 64, tiles 57, e4 57, e5 49, e1 48, moods 47, fonts 46, japanese 20, library 19, bauhaus 18, track 18.
- **The machines differ**: the same steps took 1.9 times as long on the night of 25 Dec.
- Without a new machine: by the sum, 2138 s of work on six machines is 356 s each, over the limit before anything is installed. So more machines, or less work: `app` and `front` first.
- Tried in RSTR-4 and no gain: a cache of Scenes in `advanced.test.ts` (one in ten is asked for again), a larger young heap, one page that is loaded again in place of a new one (650 ms, not 730).
- **The first green deploy on several machines** (run 51707401862, 25 Dec, 2e69023, five test machines): 14 min 5 s from start to site; the one before it on one machine took 33. The longest machine took 11 min 47 s, and most of that was not tests: `playwright install --with-deps chromium` 343 s (16 to 33 s on the other four), the fonts 89 s (50 to 70 s on the others), its steps 257 s. The longest steps: 432 s (unit-2-of-3, e3, typecheck). So the installs count for the 5 minutes too: Chromium and the fonts from a cache.
- **RSTR-5** (pull request 28, 25 Dec): 7 min 1 s for every test on six machines, from 9 min 36 s. What is left are lines in guarded files: new `[split.seconds]` give eight machines and about 4 min 47 s by the times of that run. The exact lines and what is not tried: `docs/plans/rstr-5/README.md`, last part.

The new `[split.seconds]` are in `.agent/gate.toml` since 25 December 2026, on Pedro's yes. The two other guarded points of `docs/plans/rstr-5/README.md` (three lines of `[unit.map]`, `--with-deps` in `pages.yml`) are not in it. A change of that file alone starts no test, so the minutes on GitHub are not measured yet: read them in the next pull request that changes the app.

- **RSTR-6** (pull request 30, run 51771701180, f295252, 25 Dec 2026, 10:37 UTC), the first check after the new `[split.seconds]`: **4 min 39 s from start to end, green.** It ran every unit test, but only 4 of the 17 smoke parts, because the change reaches no others. So the item stays open: a check that starts every test is still not measured.

| machine | from start to end (s) | of it, installation (s) | of it, the tests (s) |
|---|---|---|---|
| 2: unit-2-of-3 | 236 | 35 | 191 |
| 5: e4, fonts, e1, typecheck | 225 | 29 | 190 |
| 1: unit-1-of-3 | 179 | 27 | 144 |
| 4: app | 177 | 27 | 144 |
| 3: unit-3-of-3 | 139 | 23 | 109 |
| the plan, before them | 5 | | |
| the job `gate`, after them | 18 | | |

The rest of the 279 s is GitHub's waiting between the jobs. The check measured: `unit = 441, app = 122, e4 = 61, fonts = 49, e1 = 48, typecheck = 2`. For a check of every test, unit-2-of-3 is on a machine of its own as here, so 21 s are left to the limit if no other machine is slower than it. To close the item: read the next pull request that starts every test (a change of `package-lock.json`, `tsconfig.json` or a vite config does).

- **RSTR-6, the last head** (pull request 30, run 51774376386, cdaf077, 25 Dec 2026, 11:00 UTC): **11 min 44 s, green, most of it waiting for machines of GitHub.** The gate's own count is 684 s, 431 s of it waiting. The longest machine ran 250 s.

| machine | waited for a machine (s) | from start to end (s) |
|---|---|---|
| the plan | 14 | 6 |
| 5: e4, e1, library | 51 | 194 |
| 6: e3, fonts, typecheck | 152 | 170 |
| 3: unit-3-of-3 | 201 | 205 |
| 2: unit-2-of-3 | 214 | 218 |
| 4: app | 323 | 178 |
| 1: unit-1-of-3 (the proof of the page alone) | 328 | 250 |
| the job `gate` | 91 | 14 |

The machines came one after the other, not together: that looks like a queue at GitHub. Its cause is not read. With no waiting the same run takes about 6 + 250 + 14 = 270 s. The check measured: `e4 = 63, e1 = 48, library = 18, e3 = 60, fonts = 37, typecheck = 1, unit = 566, app = 124`.

**No line of `.agent/gate.toml` takes the waiting away.** The proposal for its seconds, with the exact lines and what they give: `docs/plans/rstr-7/README.md`.

- **RSTR-7** (pull request 31, run 51780832418, 0872055, 25 Dec 2026, 11:53 UTC): **4 min 45 s from start to end, green.** Tests and docs changed, no app code: every unit test in three shards, no smoke part. No machine waited more than 6 s.

| machine | waited for a machine (s) | from start to end (s) |
|---|---|---|
| the plan | 5 | 4 |
| 1: unit-1-of-3 (the proof of the page alone) | 6 | 249 |
| 2: unit-2-of-3 | 5 | 185 |
| 3: unit-3-of-3 | 6 | 166 |
| the job `gate` | 6 | 14 |

  The check measured `unit = 492`. The proof of the page takes 249 s with its machine, so 15 s are left to the limit whatever else the check runs.

1 Jan 2027: still not measured. Three styles came since (R35 to R37), and their smoke parts are not in the list of the gate (items 168, 174, 177): measure after they are in.
