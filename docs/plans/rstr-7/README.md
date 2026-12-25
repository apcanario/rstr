# RSTR-7: a planted fault that is always found, and the minutes of the check

2026-12-25. Branch `restructure/RSTR-7`, begun from `main` at `d184f36`. Items 155 and 153 (the record only).

## 1. The planted fault (item 155)
- **The case:** a person makes a Print file, closes the sheet and removes the font while the file is made. The file must have the font, and the font must stay until the file is there. The planted fault lets the font go at once.
- **Why it was missed** (here 1 of 4 runs): the font goes only when the store of the phone has answered, some turns after the tap. The drawing went on in those turns. When its last strip was drawn first, the file was right although the fault was there. The case also counted the fonts too early: when the row had gone from the list, and the row goes at once by design.
- **The repair is in the test alone** (`tests/front/own.mjs`). After the first strip the drawing waits. The test taps Remove, then asks the same store for something: that answer comes after the one to a removal that does not wait. Then it counts the fonts and lets the drawing go on. No time is in it. The case says so if no strip was left to draw.
- **Proof:** the fault found in 20 of 20 runs, four at a time on four cores. The case without the fault: right in 12 of 12.

## 2. The minutes of the check (item 153)
The numbers of pull request 30 are in the item. The first run had no waiting and took 4 min 39 s; the last took 11 min 44 s, with 431 s of waiting for machines.

**Proposal for `.agent/gate.toml`, `[split.seconds]`** (guarded, so nothing is changed there). The larger of the two values that GitHub measured in pull request 30:

```
typecheck = 2
unit = 566
app = 124
e1 = 48
e3 = 60
e4 = 63
fonts = 49
library = 18
```

The other eleven lines stay. Tried in a copy, with a change that starts every test: eight machines, as now, and the steps lie better on them, because `e1` counted as 28 s and takes 48. The longest machine stays the same: it is the proof of the page, alone on one, 250 s. So these lines make the plan true; they do not make the check shorter, and they do nothing against the waiting.

## 3. R34, De Stijl: what waits for a yes
**The guarded file.** The gate does not know the new smoke part yet, so the check of the pull request runs `tests/destijl.test.ts` and not the part `destijl`; the part was run here, small and full. Lines for `.agent/gate.toml`:

```
# in [smoke] parts, after "bauhaus"
"destijl"
# in [smoke.map]
"src/data/palettes/destijl.ts" = ["destijl"]
"src/engine/styles/destijl.ts" = ["destijl"]
"src/engine/parts/**/destijl*.ts" = ["destijl"]
"src/engine/graphics/partition.ts" = ["destijl"]
"src/engine/graphics/planes.ts" = ["destijl"]
# in [split.seconds], measured here at the small counts (GitHub's own seconds come with its first run)
destijl = 20
```

The nightly walks the same list of parts, so it runs the part from then on. `tests/destijl.test.ts` takes 40 to 90 s at the full counts and has its seconds in `vitest.config.ts`.

**New words in the app** (proposals, not approved): the tile "De Stijl" with "Bars and right angles"; the control "Colours", 1 to 4. "Bar" is Bauhaus' word.

(Answered on 25 Dec 2026: from its own eight, RSTR-8.) **A question for Pedro.** Under a mood the palette comes from the whole library, so in Simple this style is seldom in red, yellow and blue: of 1000 colour seeds 0 (Soft), 23 (Bold) and 17 (Wild) gave one of its own palettes. The specification wants it so ("mix and match"). The other way is small: under a mood De Stijl draws from its own eight.

**The text on the portfolio.** The numbers follow (7 styles, 108 pairings). Pedro's own line "then four more: De Stijl, Constructivist, Art Deco and Punk / Zine" (`portfolio/case.toml`, `next`) is his and stands as it is; three are left.
