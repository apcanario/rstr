# Bundle 14 viewer check: Japanese text (R32)

Viewer: a fresh Opus 5.5 agent (claude-opus-5-5). HEAD d794e94 (R32 close; code as at fixer 3c73ec8). Read: `CLAUDE.md`, spec 6, 8.11, 9.2 to 9.5, 10.1, 10.3 (Layout row), row R32 (`git show 1c3d598:docs/BACKLOG.md`), `docs/reviews/R32.md`, the R32 changelog entry, `README.md`. I changed no source file.

## Scripts (on d794e94, 17 Dec 2026, one at a time from one detached chain, `/tmp/v14/all.sh`)

- `npm run check`: **passed**, run as its parts: `tsc --noEmit` exit 0; each of the 38 test files alone with `npx vitest run <file>`, every one exit 0: **861 passed, 1 skipped**, 0 failed (vitest durations summed 7982 s; `tests/japanese.test.ts` 46 passed); `vite build` exit 0. The figures match the changelog.
- `npm run smoke`: run part by part with `RSTR_SMOKE_PARTS`. **13 of 14 parts exit 0** (japanese, e1, e2, e3, e4, e5, library, moods, logo, tiles, export, fonts, bench), 0 FAIL lines. One WARN, e4: `export 9:16 grunge brutal heavy: 2.26 x the R7 build` (Carried R20 from R23). `fonts`: 1 online check SKIPPED (Carried R3, H3). Bench A3 print JPEG 8278 ms, renderer peak 1067 MB; highest renderer peak of the bench 1335 MB (A3 + bleed PNG). **Part `app` was still running when the main chat asked me to finish; it has no exit line. The whole smoke is not proved on d794e94 by this check.** The server process stopped once during the chain; the detached chain was not killed.
- `npm run sheet`: **not run by me** (the chain had not reached it). I looked at the sheets in `shots/` written by the fixer's sheet run on 3c73ec8 (05:57 to 06:08 today). d794e94 changes only `docs/` and `README.md` after 3c73ec8, so the code that drew them is the code under review.
- My own probes (built app, real fonts, headless Chrome; scripts in `/tmp/v14/probe/`, not committed): the Layout tab with an all-Japanese title at 360 x 640 and 412 x 915 in Swiss and Brutalist; renders of Swiss `vertical` layout with `layout.vertical` unset, true and false; a count over 200 seeds per style and format of all-Japanese titles drawn on their side.

Japanese part, real fonts, N = 200 per run: across, Swiss 38 to 39 vertical (unpinned), Brutalist 34 to 35 vertical and 5 inert, Postmodern 1:1 2 fallbacks (ceiling 2), every other run 0 fallbacks; pinned vertical: Swiss 187, 193, 189, 193; Brutalist 177, 182, 182, 182 plus 18 inert each (floors 185, 191, 187, 191 and 193, 198, 198, 198 hold). Every run: 0 failing 9.2, 0 not in full, 0 bad breaks. No Japanese: 30 designs, 0 Japanese files requested, 0 faces registered; a Japanese design: 8 files, drawn with its voice loaded. Voice files blocked: drawn with the pairing asked for, note "Japanese font offline". All match the changelog.

## Done-when, line by line, on d794e94

1. Mixed and all-Japanese titles fit their boxes over 200 seeds in every format and style (tested): **true** (unit test and smoke `japanese`, 0 failing 9.2, 0 not in full in 28 runs).
2. No line breaks against 8.11 over those seeds (tested): **true** (0 bad breaks, tile rows included).
3. A design with no Japanese requests no Japanese font file (tested in the smoke): **true**.
4. A vertical title passes 9.2 in Swiss and Brutalist over 200 seeds (tested): **true** for every title drawn vertically; a pinned Vertical is set across in 7 to 13 Swiss and 0 Brutalist designs of 200 (no room), a reading the R32 review accepted and the changelog lists.
5. Size on disk of the four families in the changelog: **true**. Re-measured from `public/fonts/gf/`: Noto Sans JP 8,764,892 bytes (360 files), Dela Gothic One 1,500,480 (120 files; 118 voice slices 1,477,568), Shippori Mincho 7,480,272 (240), M PLUS Rounded 1c 3,156,052 (236). All match the changelog and spec 8.11.
6. `shots/japanese.jpg` exists: **true** (fixer's run on the same code; not rewritten by me). It now shows every style each voice serves.

Every Done-when line of R32 is true.

## Other checks asked for

- **Vertical control at 360 x 640:** Layout tab, row "Setting" (Auto, Vertical, Across), each button 69 x 48 px at 360 x 640 and 86 x 52 at 412 x 915; every label one line (no wrap, `scrollWidth` = `clientWidth`); no page scrolls, no layout problem from `appcheck.LAYOUT_JS` on any page of the Layout tab (Swiss 4 pages, Brutalist 3 at 360 x 640). Passes. Its icons do not (S2).
- **README:** "What it does today" describes Japanese text (voices, per-character fallback, slices fetched only when needed, the line rule, vertical columns); Status row 14 is current. One wording slip (M3).
- **Changelog R32 entry against the code:** sizes, file counts, test counts (861 passed, 1 skipped; japanese 46), ceilings (`FALLBACKS = {('pomo', '1:1', False): 2}`) and floors (`VERTICAL_FLOOR`, measured less 2) are true against `tools/jpcheck.py:19` and `:24` and my runs.
- `Math.random()`: only `src/engine/spec.ts:122` (`newSeed`).

## Findings

### Errors

None.

### Should-fix

**S1. An all-Japanese title set across under a quarter turn still lies on its side in Swiss and Brutalist.** Review R32 S1 stopped vertical columns being turned; it did not cover the other case: the title set across (Auto choosing Across, about one design in two) in a layout that turns the title a quarter. Swiss `vertical` (`src/engine/parts/layout/swiss.ts:347`, `titleUp = true`), Brutalist's title up the edge (`src/engine/parts/layout/brutal.ts:253`) and a rolled quarter turn (`uprightFor`, `src/engine/parts/shared/vertical.ts:41`, acts only when `verticalOf` is true) draw the kanji turned 90 degrees, reading bottom to top. Seen: the app opened at 360 x 640 with "東京の夜" in Swiss (Layout lock "Vertical", Setting Auto) draws it sideways; Swiss `vertical` layout with "雨の日の午後": Setting Vertical gives upright columns, Across gives the characters on their side (`/tmp/v14/probe/upcmp.jpg`). Count with real fonts, unpinned, 200 seeds per format: Swiss 25 of 200, Brutalist 14 of 200 all-Japanese titles drawn on their side. These are exactly the layouts where a column is the natural setting. Fix: in `withVertical` (`shared/vertical.ts:51`), where the title is all Japanese, `layout.vertical` is not pinned to false and the plan turns the title a quarter (`plan.titleUp` or `plan.transform === 'quarter'` from the stream), set it vertically (`plan.vertical = true`, `titleUp` off, transform none); a pinned Across keeps the turn. Add a test: unpinned, no all-Japanese Swiss or Brutalist title item at a quarter angle (from its quad).

**S2. Vertical and Across share the generic `tune` icon.** `src/app/optionIcon.ts:42`: `layout.vertical` values `true` and `false` match no rule, so both options show the same `tune` glyph (screen at 360 x 640). Spec 10.1: "every other segmented row gives each option an icon of its own (review R30 S4; tested)". The test (`tests/icons.test.ts:23`) walks `specs(...)` with Latin titles only, so the Setting row is never shown to it. Fix: icons of their own for `layout.vertical` true and false (Material Symbols, e.g. `text_rotate_vertical` and `text_rotation_none`, recorded in `icons.tsx` and `public/LICENSES.txt`), and one all-Japanese title in the icons test's walk for Swiss and Brutalist.

**S3. Postmodern Photocopy cuts a Japanese subtitle and splits words into two-character units.** `src/engine/parts/type/pomo-copy.ts:185-188` makes strips of two "words" each, shows four and ends the fourth with "…"; `wordsOf` makes each Japanese character a word, so any Japanese subtitle over 8 characters is cut. On the sheet "小さな展示会のお知らせ" (11 characters, the sheet's subtitle) is drawn "小さ / な展 / 示会 / のお …" in three Photocopy designs (`japanese.jpg`: heavy row 6, rounded rows 1 and 3). The title (`unitsOf`, `:85-90`) pairs characters past five units, so "新しい季節が始まる" becomes 新し / い季 / 節が / 始ま / る and "KYOTO（京都）の朝" parts 京 from 都. Legal (only the title is checked "in full"), but the Latin rule (8 words) becomes 8 characters for Japanese, and the strips cut across words. Spec 8.11: "Text is measured and fitted as Latin is." Fix: for a Japanese run, make strips and title units from the `wrap` break units grouped up to about four characters, preferring the soft breaks of review R32 M1 (a script change, hiragana to kanji); cut the subtitle only where Latin would (by length, not by unit count); extend the "not in full" check to the Photocopy subtitle.

### Minor

**M1. "RSTR ポ / スター展" is still drawn.** Review R32 M1 was applied in `wrap` (`src/engine/text.ts:18-30`), but the sheet shows the break inside ポスター twice (`gothic mixed: swiss sw-inter`, `mincho mixed: pomo pm-eczar-gentium` tile title). The softer break gives three lines at that size, and the fitter keeps the larger size with the hard break. Fix: in the title fit, try the softer break one size step down before accepting a break inside a Japanese word; Pedro's eyes decide whether it matters.

**M2. Postmodern and Vaporwave turn all-Japanese titles on their side.** Count over 200 seeds, unpinned: Postmodern 18 to 32, Vaporwave 13 per format (quarter turns, tile titles turned up the edge; sheet: `heavy all: pomo pm-rubikmono-cormorant`). These styles have no vertical setting (spec 8.11), so this is legal. Record for Pedro (H15): keep, or roll no quarter turn for an all-Japanese title in these styles.

**M3. README names the control wrongly.** `README.md:7` ends "(Layout tab, Vertical)". The row is "Setting" with Auto, Vertical, Across (spec 10.3). Fix: "(Layout tab, Setting: Vertical or Across)". Also, the Swiss layout named "Vertical" (the Layout lock shows "Vertical") and the Setting option "Vertical" are two different things on one tab; Pedro's call whether one is renamed.

**M4. A two by two Swiss column block still reads as rows.** Review R32 M2 was applied to Brutalist only (changelog Choice 4). On the sheet, `vertical: swiss sw-inter-tight` sets 東京の夜 as two columns whose gap is small against the character pitch; it can read の東 / 夜京. Fix: apply the one-column rule for four characters or fewer to Swiss too, or Pedro's call at H15.

## Verdict

**fix.** 0 errors, 3 should-fix, 4 minor. Every Done-when line of R32 is true; check passed and 13 of 14 smoke parts passed on d794e94; `app` had not finished and `sheet` was not run by me (the main chat asked me to finish first). S1 and S3 are Japanese titles and subtitles that read badly by rule, not by taste; S2 breaks spec 10.1 and is untested.
