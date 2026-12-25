# Review RSTR-8: De Stijl, the second draw

Reviewer: a fresh agent that did not build this. Base 7b3057c, against the working tree of 25 Dec 2026 (not committed). I changed no source file and no test. All probes ran in copies.

`src/engine/parts/shared/destijl.ts` changed while I worked (the title's ink now counts against grey fields, `DS_INK`). I copied the new file and ran the main probes again. Numbers below are of the new file unless a line says "first state".

**Verdict: fix.** 1 error, 4 should-fix, 7 minor. The error is one line and has a tested repair. The two changes that were asked (typeface, colours) hold.

## What ran

- `tests/destijl.test.ts`: 34 passed at the full counts. `tests/snapshot.test.ts`, full counts, first state: passed.
- `moods`, `advanced`, `app`, `layers` and `fonts` at the small counts, first state: passed, but for the one test that needs the font bundle, which my copy did not have then.
- The smoke part `destijl`, small counts, real fonts, on a build of this tree: passed.
- The type check (first state): no error outside my own probe files.
- Old against new: 700 designs of my own seeds (100 for each of the seven styles; formats, modes, marks, layers, long and Japanese titles, photo, logo, moods, energies).
- 9.2, marks and `fieldFailures`: 1600 designs of the new draw.
- The shortcut in `titleDepth` against the slow way: 450000 random texts.
- N5 to N7 and what they cost: 240 designs for each of eight kinds of title, old and new draw on the same seeds.
- Colour held: 12000 shuffles and new layouts under Geometric.
- 18 faults planted in the source (first state).
- The app's paths in `src/app` were read. The two sheets were looked at.

Not run: `npm run gate`, `npm run front`, the full check, the full smoke, the other smoke parts, a phone. I did not click a mood tile or the undo button in a browser: those are by reading. My own Japanese probes used the stub measure, not the real face.

"Seed n" means `seedSet(n)` of `src/engine/proof.ts`. Formats go 1:1, 3:4, 9:16, A by n mod 4.

## Error

**E1. The shortcut in `titleDepth` changes a result, also for kept designs.** (`src/engine/parts/shared/destijl.ts`, `titleDepth`)
- It measures the title with every space that was typed. `wrap` makes one space of many. So a title with extra spaces is called too long when it fits.
- Counterexample: "SIGNAL", 30 spaces, "NOISE" at 74 px in 400 px: the shortcut says no, the slow way says yes. Random texts with double spaces, tabs or wide Japanese spaces: 308 of 150000 differ; Japanese with single wide spaces: 11 of 150000. With single plain spaces: 0 of 150000.
- Kept designs move (first state, no key in the params, 40 seeds for each title): "S  I  G  N  A  L     A  N  D     N  O  I  S  E" 8 of 40; twelve short words with three spaces between them 15 of 40; two words with 30 spaces between 20 of 40.
- See: seed 40007, A, the spaced "S I G N A L" title: 89 px at 7b3057c, 146 px now, in another lattice. This breaks "equal to the byte" of spec 8.14.
- Fix: measure `s.replace(/\s+/g, ' ')` in the shortcut. I tried it: 0 of 450000 differ. Add one title with extra spaces to the test of kept designs.

## Should-fix

**S1. Energy does nothing in De Stijl any more, but it can throw away a palette.** In Simple the buttons Soft, Bold and Wild stay on the screen.
- 60 of 60 new designs under Geometric are the same after each tap. The style has no turn, and the eight palettes are the same at each energy.
- The tap still clears `pick.palette`. Seed 80000 with Grey picked: after Soft or Wild it is Blue and yellow. So the only thing it can do is undo a choice.
- The changelog says that the energies share the eight palettes. It does not say that the button is dead.
- Fix: in `withEnergy`, keep a picked palette of the style's own eight where the design draws the second way. If Energy should do more here (an order of the eight for each energy, for example) is the owner's call. Say it in item 156.

**S2. The empty paper moves to another field.** N6 is better under the title, but the test and the changelog read the title's field alone.
- Designs of 240 with over a fifth of the page empty under the title's text, then in another ground or grey field, old to new:

| Title | Under the title | In another field | In any |
|---|---|---|---|
| Signal and Noise | 25 to 7 | 18 to 19 | 43 to 26 |
| Noise | 95 to 10 | 27 to 45 | 116 to 55 |
| An exhibition | 81 to 9 | 28 to 50 | 103 to 58 |
| Donaudampfschifffahrtsgesellschaft | 28 to 0 | 128 to 149 | 154 to 149 |
| Thirty words | 7 to 0 | 55 to 90 | 62 to 90 |

- So it is a gain for usual titles, none for a very long word, and a loss for thirty words. See the owner's sheet, number 3, poster: the title went to the yellow corner and the hole is now under the caption.
- Fix: weigh the largest empty paper of any ground or grey field in the second draw, not the lead's alone. Let the test read all fields. At the least, say in the changelog what was measured.

**S3. A Japanese title makes the layouts uneven and the solve slower.** The two new weights are seldom zero there, so the other seven layouts are tried and the best wins.
- 240 designs, a Japanese title with a year ("東京デザイン展覧会二〇二六"), old to new: `frame` 32 to 3, `column` 34 to 13, `corner` 28 to 17; `cross` 31 to 56, `lattice` 33 to 62.
- Time for one solve: the slow tenth (p90) 7 to 48 ms, the slowest 18 to 118 ms on this machine beside other work. The title does get larger (median 52 to 67 px).
- Thirty words: `band` 17 to 3, `counter` 29 to 9, `corner` 69 to 87. A word of 34 letters: `counter` 16 to 1, `band` 15 to 0, `column` 110 to 140. There the shares were uneven before.
- Usual titles: no change of the shares.
- Fix: these two weights choose among the attempts of the layout that was drawn, but do not send the design to another layout. Only a real miss does that.

**S4. The tests miss the marks where they matter.** Of 18 planted faults 12 went red. These stayed green in the three files `destijl`, `moods` and `app` at the small counts:
- **`markDraws` forgets the marks a design has** (`|| secondDraw(was, f)` taken out). New graphic would then change the face, the colours and the lattice of a new design. This is the worst gap.
- `withMood` does not mark at all, and: the first mood gives no colour mark.
- The rule "not at the title's cost" is gone.
- Two more were read in `destijl` and `snapshot` only: the shortcut without its slack, and the shortcut gone. The test is named "a title of thirty words is solved at once" and measures no time and no count.
- Fix: New graphic, New type and New palettes on a design with all three marks keep all three. `withMood` on a Swiss design whose layout seed draws De Stijl gives all three; on an unmarked De Stijl design with no mood it gives the colour mark. The shortcut gets a direct test against the slow way.

## Minor

- **M1. A subhead still stands one word to a line with very long titles:** 3 of 240 with the word of 34 letters (14 before), 4 of 240 with thirty words (7 before). See seed 50071, A, `open`, 31 px. With usual titles 0. The claim "0 of 400" is true for the usual title only.
- **M2. Thirty words: the title is not larger than the subhead** in 2 of 240 (1 before).
- **M3. Kept design, Energy tapped:** it takes a palette of the library (the first draw), while New palettes takes one of the eight. It follows the rule "a new seed draws the new way", but it may surprise. One line in the spec is enough.
- **M4. Offline only, by reading:** a tap on the De Stijl tile of a kept De Stijl design can give it a new type seed after the marks were set (`preferAvailable` in `App.tsx`). It then draws by the old weights, with no mark. Fix: `preferAvailable` ends with `markDraws(s, next)`.
- **M5. The old draw is guarded by two hashes only.** All proof runs now make marked designs. That is right for new ones. Both hashes use texts with single spaces, so E1 went by.
- **M6. `src/data/pairings.ts`:** `byShare` stands between `defaultPairing` and its comment.
- **M7. A single small run can miss a pixel face** (2.5 in 100 each). At 60 designs the smoke run lists one or two as missing and passes, as it should. At 300, the count of the nightly, my run on the stub measure had all faces and layouts in all four formats.

## The sheets

I made the first state's and the last state's fields for the twelve seeds (3:4 and 9:16): equal, so the later change of `destijl.ts` left the lattices of `RSTR-8-destijl.jpg` as they are. Clumsy in my eyes, by number:
- **3, poster, NEW** (both sheets): the title is small, in a corner at the foot, and the largest field is mostly empty under the caption. The old one had the larger title. On the phone screen the empty rack at the top and the red lines at the foot are heavy beside the text.
- **6 and 10, NEW:** Unica One is thin beside the heavy bars. It has a share of 14 in 100, so this is seen often.
- **2, poster, NEW:** the subhead now takes three lines in a low field, where it took two.
- **7 and 11, NEW:** the subhead beside the planes, or in the narrow field, still reads almost as a list (two words, then one, then one).
- **8, poster:** the empty black band between two rows of fields is still there.
- **4 and 7:** many grey planes; in 4 three of the larger pieces are grey, so red and yellow are little.
- **12, NEW, in Simple:** blue and grey only. Three of the eight palettes have a grey in place of a primary, and a page can show one primary. It is legal by 8.14. If Simple should always show two primaries is a question for the owner.
- **10, poster:** a large empty field under the subhead, old and new.
- 1, 5 and 9: nothing to name.

Whether it looks right is the owner's call.

## What holds

- **The typeface.** 4000 type seeds: a pixel face in 412 (10.3 in 100). Big Shoulders 817, Teko 658, Squada One 547, Unica One 536, Rajdhani 459. No font came or went.
- **The colours.** 4000 colour seeds under a mood: always one of the eight, each 473 to 537 times.
- **Kept designs and other styles.** 700 of 700 equal to 7b3057c: the Scene, the palettes offered, Advanced's controls, the palette at each energy, the Scene after New graphic, and what each reroll, three kinds of Shuffle, three moods and all seven style tiles make of the design (the marks left out where it is De Stijl). Only E1 breaks this, and only with extra spaces.
- **A held palette.** Colour locked (one and two shuffles) and New layout, new and unmarked designs: 12000 cases, 1210 went to De Stijl and 1086 left it. 0 lost the palette, and the palette is always among the chips.
- **The marks, by reading.** `shuffle`, `reroll`, `withMood` and `withStyle` are the only ways in the app to a new seed or a new style, M4 apart. Undo, Kept and links carry the params as they are. A mood tile and a style tile are made by the same function as the tap (offline, a style tap can also change the type seed, as before).
- **The rules of the page.** 1600 designs with long words, thirty words, Japanese, a letter, signs, eight layers of a level, photo, logo and marks, four formats: 0 failures, 0 fallbacks, 0 logos missing. 22 of 8200 layers were flagged.
- **Streams.** 720 cases on the stub measure and 168 with real fonts: 0 failures. The type seed moved no photo and no logo.
- **N5** (first state). Thirty words, 160 designs, two runs each: median 281 and 250 ms before, 50 and 54 now; the slowest 557 before, 124 now.
- **N6.** 400 usual designs: 42 to 12 under the title; over 30%: 2 to 0. In any field: 77 to 51.
- **N7.** 400 usual designs: 9 to 0.
- **Title size.** Not worse: the median is equal or larger for each of the eight kinds of title I tried (thirty words: the upper quarter 47 to 45 px).
- **Variety,** 300 draws in each format: no repeat in 60, nothing missing, the largest layout has 16 in 100.

# What was applied (the builder, 25 Dec 2026)

No second read; these lines are the builder's own.

- **E1:** repaired. The spaces are joined before the ink is read. 1050 kept designs with odd titles (rows of spaces, no-break spaces, Japanese spaces) are equal to 7b3057c. A test compares the shortcut with the slow way on 60000 random texts.
- **S1:** a tap on Energy keeps a picked palette and the colour edits. That Energy changes nothing in this style under a mood stands; it is a question for the owner.
- **S2, S3:** repaired. The weights of the second draw choose between lattices of one layout and never the layout, and they read every ground field. Of 240 designs with over a fifth of the page empty in any field, by the builder's own count, first draw and now: usual title 44 and 14, "Noise" 115 and 33, thirty words 85 and 67, Japanese 136 and 55. A usual title gets the same layouts as in the first draw. The median Japanese title is 82 px, 61 before.
- **S4:** a test for each of the plants but one: no test measures the time, so the shortcut could go and stay unseen.
- **M4, M6:** done. **M1:** 2 of 240 with thirty words. **M2, M3, M5, M7:** as they are.
- **The sheets,** drawn again: Unica One has a share of 8 now, 14 before; it still stands on 6 and 10 by their seeds. 10 and 11 have another lattice. 3, 4, 8 and 12 are as the reader saw them.
