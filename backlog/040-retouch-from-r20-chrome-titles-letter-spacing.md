---
id: 040-retouch-from-r20-chrome-titles-letter-spacing
type: code
size: S
state: done
blocked_by: []
touches:
needs_pedro: Does the Vaporwave title still look like chrome under Grain and Grunge, and do the narrowest and widest letter spacings look right?
place: phone
model:
done_when: Pedro's answer is written in this item, or it is a row of its own
claim:
closed: 2026-12-25
---

# Retouch (from R20): chrome titles, letter spacing

**Retouch (from R20).** 20 Dec 2026, found by the R20 builder, reviewer and fixer (Pedro's calls; legal, spec text for M4 and M6 is a choice of the fixer, for Pedro to veto). (1) Vaporwave's chrome title under Grain and Grunge now takes an inner outline only in the cells that read under 3.5:1 on Clean (`chromeCells`, `src/engine/finish.ts`); the row asked for about 3.3:1 per cell and the fixer took 3.5 because 3.3 put Grunge back at 13 of 286 (4.5%), too near the 5% limit; guard now Grain 5 of 286 (1.7%), Grunge 9 of 286 (3.1%); the lowest cell as drawn is still 2.16:1, so a per-cell 3.3 is not met as written. Pedro to say from `shots/finish-vapor-pairings.jpg` (Clean, Grain and Grunge rows from the bundle 15 fixer, review bundle 15 M4) and the phone whether the title still looks chrome under Grain and Grunge. (2) Tracking: Heavy -0.04 to 0.08 em (-0.06 fell back with real fonts), Postmodern ice cream strips -0.08 to 0.12 (letter tiles and photocopy do not read it), Vaporwave -0.06 to 0.04 (+0.06 fell back); `shots/tracking.jpg` shows min, 0 and max. At -0.06 Monoton (review R20 M6) and Playfair (review bundle 15 M3) run the letters of a word together and nearly close the word space ("ANDNOISE", `tracking.jpg` row 7); legal under 9.2, kept in spec 10.3 for Pedro to veto, or `VAPOR_TRACK.min` goes to -0.04 (`src/engine/parts/shared/track.ts`) with smoke `track` rerun. Pedro to say whether the ranges look right. (3) The third round of marks runs for every style, not Brutalist only (spec 7.2, review M4), and Vaporwave's Tracking control is offered on any titled design (M5; was written M6, corrected 21 Dec 2026 by the bundle 15 fixer, review bundle 15 M5): for Pedro to veto. (4) `EXPORT_WARN_X = 3` for the 9:16 exports in `tools/smoke.py` can hide a slowdown of up to 50% against the R7 build; the 4x-throttle Grunge WARN stays at 2x. Engineering, no Pedro call: measure the exports on a quiet machine and lower it if they allow. (5) The reviewer did not rerun 31 of 39 test files and several smoke parts; the fixer ran every file and the full smoke once (below in the changelog).

Section: Carried

**Closed** (25 Dec 2026, by the restructure run, RSTR-9): decided by the run, easy to undo, not Pedro's words: the tightest letter spacing that Vaporwave offers is -0.04 em in place of -0.06; a design kept at -0.06 keeps it.

## For Pedro
Device: phone
App: Claude
Button: New session on apcanario/rstr. Paste, then send. Answer in the same chat.
Paste: Run npm run sheet. Send me finish-vapor-pairings.jpg and tracking.jpg as pictures. Then ask me the question of backlog item 40.
You see: The pictures in the chat, then the question.
Minutes: 4
