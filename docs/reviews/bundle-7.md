# Bundle 7 viewer check (R19, R21)

Viewer: a fresh Opus 5.5 agent that had not seen the build. Final build: HEAD 2b76690 (R21 close). Read `CLAUDE.md`, spec 6, 7.1, 9.2 to 9.4 and 10.3, and R19 and R21 as written at 09c82bb (`git show 09c82bb:docs/BACKLOG.md`, Bundle 7).

## What ran (this agent, on 2b76690, 28 Nov 2026)

- Setup as README 'How it is built' says: `npm ci`, then `rm -rf public/fonts/gf` and `python3 tools/fetch_fonts.py --from npm` from empty: `95 families, 290 faces, 0 problems`, 577 files plus manifest and LICENSES.txt, exit 0. fontTools and brotli were already installed. `git status` clean after.
- `npm run check`: exit 0. 23 files, 389 passed, 1 skipped (`snapshot.test.ts` print-all, skipped unless `RSTR_SNAPSHOT_ALL`), vitest 1948 s. Type-seed photo moves: Brutalist 12 of 256, the other three 0.
- `npm run smoke`: first run killed at line 38 by a container restart (log kept as `smoke-killed-1`, not a failure of the app); rerun from the start: `smoke: passed, 1 online checks SKIPPED (not verified)`, exit 0, 0 FAIL lines. The one skip is the check against Google's own servers.
- `npm run sheet`: exit 0, no `pairings NOT LOADED`, no WARN, 282 files in `shots/`. Every sheet I looked at is pixel-identical to the fixer's sheets of 1cb6a9c (compared before the rerun).

## Done-when, line by line

### R19

| Line | True now? | Evidence |
|---|---|---|
| Grain, Grunge, VHS meet 9.4 at strength 1 over 100 seeds per style; R7 baselines in the test file; raised thresholds in the changelog | Yes | smoke: Grain 12.04 / 12.14 / 10.95 / 13.01 against 9.62 / 9.23 / 9.08 / 9.80, lowest seed 7.32 (needs 7); Grunge 16.58 / 16.86 / 18.06 / 18.25 against 14.42 / 14 / 14 / 14; VHS outside text 21.20 to 23.97 against 16.30 to 19.73. Baselines in `tests/fixtures/finish-r7.json`, checked against `smoke.py`; raised figures in the R19 changelog entry and spec 9.4. |
| Grunge marks the inside: the two interior figures hold | Yes, on the mean | smoke: inside 13.8 to 17.3% of pixels past 24 levels against 18.4 to 24.1% outside (6% and half needed). Tested on the mean over seeds; 22 to 27 seeds per style fall short alone (R19 choice C2, recorded). |
| Each term of each kernel changes pixels alone | Yes | `tests/finish.test.ts` 'every term off changes nothing; each term alone changes pixels'. |
| Photocopy: steps 2, 4, 5 at half (on the kernel's inputs); still passes the guard | Yes | `grungeTerms` and `grungeArgs` tests; R7 seeds include photocopy designs under Grunge, smoke 'no text taken too low'. |
| Two-pass rule, 3:1 guard, VHS and Glitch leave text ink as Clean, all five finishes, R7's seeds; guard under 5% per finish | Yes, with a recorded exception | smoke: 490 designs, largest channel difference on the ink 0/255; on R7's seeds put back Grain 8/863, Grunge 13/862, VHS 0, Glitch 0. Per style, Vaporwave is over 5% (Grain 16/286, 5.6%; Grunge 20/286, 7.0%), the exception of spec 9.4 and Carried R20 (from R19); see S2 and S3. |
| Glitch draws R7's pixels on R7's seeds | Yes | smoke: 'all 98 of R7's test seeds, each with the pairing R7 drew'. |
| 3x differs only by scale: same counts at 1x and 3x | Yes | `finish.test.ts` 3x tests (plans and kernels). |
| Export time recorded, not over 2x R7 without a changelog line; one throttled 3:4 Grunge render recorded | Yes | This run: every retouched finish under 2x (highest Grunge Swiss 1.63x, Brutalist 1.56x; the builder's 2.29x is in the changelog as C1). Throttled Grunge render 811 ms (R7 build on this machine 638 ms; R7's record 1.24 s). |
| `shots/finish-*.jpg` show every style under every finish; reviewer compares Grunge with the refs | Yes | 16 cells per finish, four styles x four formats. Comparison in M1. |
| Whether they read as photocopy, grain, tape | Pedro's call | Not judged here. |

### R21

| Line | True now? | Evidence |
|---|---|---|
| `fetch_fonts.py --from npm` writes every face, 0 problems; a non-google fixture is refused (tested) | Yes | My cold run above; `fonts.test.ts` 'a package whose metadata does not say type google is refused'. |
| `pairings.json` holds 80 less the dropped by name; roles; every family resolves in the manifest (tested) | Yes | 75 (32/8/27/8); the five dropped ids absent from the data, listed in `pairings.md` and the changelog; `fonts.test.ts` roles and manifest tests; smoke 'real fonts: 290 bundled faces; 273 named, 0 missing'. |
| Smoke passes with every pairing's real fonts under 9.2 and 9.3, `SKIPPED` only for the Google check; sheet prints no `NOT LOADED` | Yes | smoke 9.2 'every pairing, real fonts' in every style and format, 0 failing, all pairings drawn; 9.3 real fonts 0 failing; one SKIP (Google); sheet clean. |
| Every kept Brutalist face holds every line at full width, no fallback, every format, 200 seeds; one-word share reported (tested) | Yes | smoke per face: 696 designs, 0 off, 0 fallbacks; 11,200 designs every variant, 0 fallbacks; shares 62% to 93%. |
| `type.weight` passes 9.2 over 200 seeds every format at every weight; not-fetched waits or falls back (tested) | Yes | smoke: weights 100 to 900, 11,200 designs each, all titles at the weight, 0 failing; fontcheck: fetched and drawn at 300; default after 4.2 s with the note, the spec keeps the weight. |
| No `@fontsource` import under `src/`; no dependency; defaults draw offline with no fetch (tested) | Yes | `fonts.test.ts`; smoke 'each style's default pairing drew offline with no font request'. |
| `shots/pairings-*.jpg` show all pairings in their real faces | Yes | 32, 27, 8, 8 cells, each labelled by id. Which stay is Pedro's call; see M3. |

## Findings

### Errors

None.

### Should-fix

- **S1. README Status row 7 is stale.** `README.md` line 35 says "R19 closed 28 Nov 2026; R21 built (real fonts from npm, 75 pairings, Swiss title weight), in review". R21 closed at 2b76690 and the bundle table of `docs/BACKLOG.md` line 13 says "Closed 28 Nov 2026 (R19 and R21)". CLAUDE.md: a row that changes what the app does updates Status in the same commit; the R21 close commit touched only the backlog and changelog. Fix: "Done: R19 (finishes retouched) and R21 (real fonts from npm, 75 pairings, Swiss title weight) closed; bundle viewer check (verdict). Closed 28 Nov 2026", as rows 1 to 6 read.
- **S2. Row R20 does not hold the Carried item that names it.** Carried `R20 (from R19)` (`docs/BACKLOG.md` line 53: Vaporwave's chrome title at 3.3:1 per cell under a finish, then lower the per-style ceilings in `tools/smoke.py` and spec 9.4) is targeted at R20, but the R20 row (lines 217 to 222) lists only tracking and the Brutalist marks, and its Done-when has nothing on it. R20 could close with the item open, and spec 9.4's exception says it lasts "until a Carried row deals with it". Fix: add a bullet and a Done-when line to R20 (Vaporwave under Grain and Grunge puts back under 5% of text items over the R19 seeds, tested; `GUARD_CEILING` removed; spec 9.4 exception removed); add it to the bundle 12 line of the table (`docs/BACKLOG.md` line 18) and README Status row 12 (line 40).
- **S3. The Vaporwave guard ceilings are loose and their figures stale.** `tools/smoke.py` line 35 `GUARD_CEILING = {('vapor', 'grain'): 21, ('vapor', 'grunge'): 32}`, Carried R20 (from R19) and spec 9.4 (line 456) record 21/286 and 32/286, measured at R19 when Vaporwave's pairings were not loaded. With the real fonts in place this run gives 16/286 (5.6%) and 20/286 (7.0%). The ceiling exists so that the share "cannot get worse unseen"; as set, Grunge can now get worse by 12 items unseen. Fix: set the ceilings to 16 and 20 (this run's figures), and write the new figures with their date into Carried R20 (from R19) and spec 9.4.

### Minor

- **M1. Grunge against `refs/v2-grunge-*.jpg`** (the reviewer's comparison the R19 Done-when asks for). The new Grunge marks the whole page (tone, mottled solids, feed streaks, specks, dust, edge shadow, nibbles); it is no longer only a border. Where it falls short of the refs, all already in Carried Retouch (from R19) except the last two: (1) pinholes on dark solids read as a starfield (`finish-grunge.jpg` swiss 1:1, pomo 3:4 dark, brutal 3:4 dark, vapor A dark); the refs' dark solids are dense and even. (2) The feed marks read as a few uneven streaks, mostly vertical; the refs carry fine horizontal lines at a regular pitch over the whole sheet (`v2-grunge-5`, `-6`). (3) The edge shadow is a narrow dark rim on one to three sides; the refs have a soft, deep burn on all four (`v2-grunge-5`, `-6`). (4) Light paper is cool white-grey (swiss 9:16, brutal 9:16, vapor 1:1); the refs' paper is warm beige with grain. (5) Saturated grounds stay saturated (brutal 1:1 orange, swiss A yellow); a copy of the refs' kind would dull them further. Fix: none here; Pedro's call with his notes (Carried Retouch (from R19)); add (4) and (5) to that item.
- **M2. A VHS dropout reads as a dash inside a text line.** `finish-vhs.jpg`, brutal 1:1 light: a white dropout lands in the word space of the plated subtitle and reads "A MODULAR IDENTITY—SYSTEM". Legal: it is outside the held ink and ring. Fix: keep dropouts off text items' boxes, not only their ink (`src/engine/finish.ts` lines 480 to 481, the dropout loop), or put it in Carried for Pedro.
- **M3. Light-looking display faces in Brutalist.** `pairings-brutal.jpg`: br-tinos, br-arimo, br-abril, br-stardos and br-doto set the title in a regular serif, a didone, a stencil serif and a thin dot matrix; on `variety-brutal.jpg` cell 1 (split tilt barcode, a pink regular serif) and cell 11 (title-top tilt, a blue regular serif) the title is anything but heavy, against spec 6 ("Brutalist: heavy display faces with a mono") and Pedro's "HEAVY TYPE". Also, the condensed faces stretched toward 1.9 (br-bebas, -big-shoulders, -oswald, -sofia-xc, -saira-xc, -barlow-c, -fjalla) read as one regular grotesque at sheet size. Legal. Fix: none here; name both in the closing reply's Look at, since which faces stay is Pedro's call (R21 Done-when).
- **M4. Advanced Type tab at 412 x 915, page 2.** `screen-412x915-adv-swiss-type-2.png`: with Weight added at R21 page 1 holds Pairing, Case, Weight and Size cap, page 2 only Tracking and New, stretched to fill the panel, so Tracking's Auto button is about twice the height of every other control and New is a tall empty box. Passes the 48 px and no-wrap checks. Fix: rows keep their height and the page leaves room at the foot, or the pages split three and three; or Carried for Pedro.
- **M5. `docs/plan.html` is behind.** Line 111 still tags Session 7 "Next" (RUN 4e: at the bundle close set it to Done, 28 Nov, and Session 8 to Next), and line 94 says "80 from session 7" where 75 are built. 4e lets the close chat change only the tag, so the 80 waits for the next design chat. Fix: the tags at this close; a Carried or design-chat note for the 80.
- **M6. Pre-existing, not from this bundle:** `pairings-vapor.jpg` cell 8 (vp-cormorant-proza): the title is set clearly smaller than the other seven in the same window, leaving the window half empty. Legal. Fix: Carried for Pedro with the Vaporwave retouch items.

Records checked and found consistent: `docs/CHANGELOG.md` R19 and R21 entries against the code and this run (75 pairings, five dropped by name, Carried cleared and added); `docs/BACKLOG.md` Done lines for R19 and R21; no `## Bundle 7` section left in the queue; Carried R21 (from R10) gone; Carried R3 rewritten to the two Google-only items; Carried R12 (from R12) annotated with 12 of 256, which this check run reproduces; By hand H8 present. README 'What it does today' describes the three retouched finishes, 75 pairings (32/8/27/8 and the five dropped), the Swiss title weight, the npm font bundle and its setup step. Apart from S1, S2 and S3 above, README, backlog and changelog agree with each other and with the code.

## Verdict

**fix**: 0 errors, 3 should-fix, 6 minor.
