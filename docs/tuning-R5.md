# Tuning pass, row R5 (Swiss)

What the tuning pass of R5 tightened and why. The run: `python3 tools/tune.py swiss 300` after a build. It makes 300 Swiss shuffles (seeds `shuffleSeeds(1000 + i)`, formats 1:1, 3:4, 9:16 in turn, light and dark in turn) in headless Chrome and lists the ones `clumsyOf` (`src/engine/proof.ts`) flags, each with its spec, plus `shots/tune-swiss.jpg` of the first 24. The rules find candidates only; whether a design is clumsy is a person's call (spec 9.5). Fonts: this workspace cannot reach Google Fonts, so pairings outside the bundled core set were drawn as the Swiss default; the counts below are for that run, not for every real pairing.

## The rules

As corrected in the fix row (review R5 S2); `clumsyOf` and `coverOf` in `src/engine/proof.ts`, tested on hand-built Scenes in `tests/tune.test.ts` (review R5 S5).

- `tiny title`: title under 6% of the canvas width (px) with three words or fewer.
- `empty`: more than 55% of the canvas (in 9:16, of the band between the story zones) is bare; 60% for type only, which is ground and type by definition. Covered is what text sits on (plus one grid cell round it) and what a graphic sits on, weighted by how much of its box the graphic reads as covering (`coverOf`, 0 to 1). A field or panel of colour is bare where nothing sits on it.
- `coverOf`: a plate (a cut-in, a reversed graphic) covers its box; disc, numeral and blocks cover their own drawn area, generously (disc 2 x its area, numeral 1.5 x its ink rect, blocks their filled cells plus disc); a field of marks covers four times its ink share (lines, bars, rings by weight and progression; waves by weight; rules by thickness over pitch and stagger; lattice by filled share plus line ink; dots by falloff; topo by levels and weight); crosshairs by their marks' squares. A rough estimate from parameters, not a pixel measurement.
- `small graphic`: the first graphic (the lead one where cut-ins are drawn behind it) covers under 10% of the canvas, weighted the same way.
- `fallback`: no candidate passed.

The build's version of `empty` (fields count as cover, every graphic box counts as full, type only exempt) is in rounds 5 to final of the first table; the corrected rule's counts are in the second.

## Rounds (build, the build's rule)

| Round | Flagged of 300 | By rule |
|---|---|---|
| 1 | 84 | empty 83, fallback 1 |
| 2 | 25 | empty 25 |
| 3 | 25 | empty 25 |
| 4 | 23 | empty 23 |
| 5 (rule changed, see below; loosened, review R5 S2) | 4 | empty 4 |
| 6 | 2 | empty 2 |
| final, after the by-eye fixes | 2 | empty 2 |

## What was tightened

Before the tool (from the sheets, by eye, and from failing tests):
- Small title class: start size 0.55 to 0.65 of normal. At 0.55 a 9:16 split left a tiny title and half the page bare.
- No `small` title on a tilted or turned page (review R13 item 2); type only always takes `oversize` (it is carried by the title alone).
- The transform is drawn from the layout stream once, not per candidate: a per-candidate transform let the type seed move graphics (9.3 failed on the stub).
- On a tilted or turned page the graphic gives up room (share of the text area 0.36, square 0.30, instead of 0.52 / 0.47) and the axis is at most column 1, so the title stays within 25% of its upright size (tested). Graphics pay for the tilt (spec 8.1).
- Centred-low at 1:1: graphic share 0.44 to 0.36. Two 1:1 specs with the 8-word title and the layout picked fell back in smoke.
- A cut-in's plate is never the colour the first graphic sits on: a plate of that colour only erased part of a sparse graphic (a crosshair ring cut flat).
- Crosshairs arm length minimum 0.06 to 0.15 of the short side: at the low end the marks were specks.

Round 1 to 2:
- On a tilted or turned page an inset graphic box bleeds instead (graphic above, below, vertical, centred-low): inset boxes floated as a small tilted card in a field of ground.
- Column layout takes two columns, not three, on a turned page.
- Vertical title layout: graphic share 0.46 to 0.62.
- The `empty` rule exempts type only (it is ground and type by definition).

Round 2 to 4:
- A shape graphic (disc, numeral, blocks, crosshairs) beside a full-bleed panel sits on an accent plate: on bare ground a small shape left the page empty.
- Vertical title layout: graphic share 0.62 to 0.70 (0.64 at 1:1).

Round 4 to 5, a change to the rule, not to the designs: `empty` stopped counting the 9:16 story zones (sound: they are the app's) and started counting every non-plate rect over a tenth of the canvas as cover (not sound, review R5 S2: on centred-low and split the field is the whole page or half of it, so `empty` could never fire there, and graphic boxes counted as full whatever their ink). After that change 4 were flagged. The fix row reversed the second half; see "Fix row (review R5)" below.

Round 5 to 6:
- The shape beside a panel takes the free part of the graphic's full box, out to the canvas edge, not the part clipped to the tilted page: on a tilted page the plate floated.

By eye after round 6 (contact sheets and a 9:16 Cobalt and Pine sample; the counts did not move):
- In 9:16 a graphic whose box ends at the foot of the text area runs on into the bottom story zone, to a margin from the edge (review R1: dead ground under the 9:16 text and graphic). Small text in 9:16 is 12% larger.
- With info and caption both at the head, the title goes low: all four slots at the top left the foot bare.
- Crosshairs: in a box one module across the mark goes on the centre line, not the box edge; the ring stays whole inside the box.
- A column or band cut-in covers at most 60% of what shows of the first graphic: a full-width column hid a numeral.
- Disc radius minimum 0.2 to 0.3 of the short side.
- A shape (disc, numeral, crosshairs) is drawn in front of what is cut into it, and counted first (`lead`): a column cut-in hid a disc completely.

## Fix row (review R5)

Applied before the tightening: S1 (tilted pages give the title room in every layout, below), S3 (numeral kept inside its box), S6 (blocks and a disc cut-in), S7 (crosshairs never specks), M5 (blocks roll two-fill patterns). Then the corrected rule, `python3 tools/tune.py swiss 300` each round, the shot `shots/tune-swiss.jpg` looked at each round.

| Round | Flagged of 300 | By rule |
|---|---|---|
| A: corrected rule, after S1, S3, S6, S7, M5 | 106 | empty 102, small graphic 32 |
| B | 66 | empty 64, small graphic 18 |
| C | 52 | empty 50, small graphic 16 |
| D | 50 | empty 48, small graphic 16 |
| E | 35 | empty 34, small graphic 10 |
| F | 32 | empty 31, small graphic 10 |
| G | 28 | empty 27, small graphic 9 |
| H | 20 | empty 20, small graphic 2 |
| final (I) | 19 | empty 19, small graphic 2 |

Round A is not the build's designs: S1 and S7 had already moved them. With the build's rule the same designs would have counted lower; that was not measured.

S1, before round A (title on a tilted page within 25% of upright, now tested for every layout and format, 40 seeds each): full-bleed on a tilted or turned page takes the page's whole width for its panel and text and 0.62 of the height; centred-low drops its side indent on a tilted or turned page and its graphic takes 0.26 / 0.30 of the height when tilted; row split's text field 0.68 on a tilted or turned page; column split's text four and a half columns when tilted; column layout 1.5 columns when tilted; the vertical title strip two modules on a tilted or turned page; type only on a tilted or turned page uses part of the margin (0.6 of it).

A to B:
- Sparse graphics' lower ends raised: lines weight 0.04 to 0.2, waves 0.04 to 0.2, rings 0.05 to 0.2, bars 0.1 to 0.25, rules weight 0.002 to 0.008 and count 3 to 6, lattice weight 0.001 to 0.003 and filled 0 to 0.15, crosshairs size 0.15 to 0.3, numeral scale 0.55 to 0.8.
- Type only: the title starts at 1.75 times its class's start size and fits down until the width or the room binds (it stopped at its start size, about 62% of the width).

B to C:
- Graphic share of the text area upright 0.52 / 0.47 / 0.56 (9:16) to 0.58 / 0.54 / 0.60; centred-low 0.44 / 0.36 / 0.50 to 0.50 / 0.44 / 0.56.
- Column layout upright always three columns (was two in about half the rolls).
- Type only: no axis indent.
- Numeral weight max 0.32 to 0.22 (at the top the strokes merged into a blob).

C to D: type only's start size by class (small and normal differ again); a turned type only takes part of the side margins too (S1 test).

D to E:
- A quarter turn keeps the page's size, so its graphic keeps more room (0.40 / 0.44 of the text area, not the tilt's 0.30 / 0.36); column and centred-low give up room only when tilted.
- Numeral: a box much wider than one figure takes up to three figures in a row, much taller up to three in a column, counting on from the digit (one small figure was left in a wide band).

E to F:
- Column split takes four and a half text columns only when tilted (on a quarter turn it left a one-and-a-half column strip of graphic).
- A disc cut into blocks goes into the largest cell, where the blocks' own disc was (S6's first version, blocks disc 0, left that cell bare).

F to G:
- Blocks roll only two-fill patterns in any box, not only over a third of the page (M5's threshold missed small boxes; a split with one black cell was 79% bare); blocks disc min 0 to 0.15; crosshairs size min 0.3 to 0.45.

G to H:
- Row split: the graphic fills the ground's field edge to edge (an inset graphic left a frame of bare ground); text field 0.46 / 0.42 to 0.42 / 0.38.
- Disc radius min 0.3 to 0.4.

H to I: the vertical layout's graphic always bleeds off the top and side; the numeral's figure count threshold lowered (a tall column gets two figures).

By eye at the reviewer's named designs (`/tmp` script, not committed): the type-only palette seeds (3:4 light `{4242, 1, 5151, 6}`) now draw a title the full width and are not flagged; centred-low tilt 9:16 light `{1084, 2012, 3012, 4012}` not flagged; the numeral seed 1:1 dark `{770938808, ...}` draws "234" whole inside its box (cut only at the canvas edge); the 1:1 light crosshairs seed `{53186664, ...}` now draws seven ringed crosses, not specks, and is still flagged (66%); the centred-low tilt 9:16 dark `{202128586, ...}` disc and split tilt `{1090580831, ...}` are still flagged (59%, 62%); the S6 seeds draw no eclipse; S6's 3:4 light `{24938, ...}` is flagged at 58% and the 3:4 dark blocks + dots `{1377348019, ...}` at 66%.

## Left on the list

19 of 300 (all `empty`, two also `small graphic`). The rule finds candidates; whether each is clumsy is Pedro's call (spec 9.5). By eye in `shots/tune-swiss.jpg`, the vertical, quarter-turned centred-low and lone-disc designs still read sparse; they were not tightened further in this row. Also seen, not fixed (not flagged: the rule counts it covered): Yellow light, where accent and ink are both near-black, draws heavy waves as a solid black box (`shots/palettes-swiss.jpg`, fourth cell).

- swiss, 1:1, dark, seeds `{layout: 2624278800, colour: 2556459933, graphic: 2717739066, type: 2943003935}`: split, none, rules, cobalt, empty 62%
- swiss, 9:16, light, seeds `{layout: 715601025, colour: 517947694, graphic: 2773369716, type: 1958108659}`: split, none, blocks, pine, empty 57%
- swiss, 3:4, dark, seeds `{layout: 3138756405, colour: 1279197346, graphic: 3336170042, type: 2541274285}`: vertical, none, blocks+lines, yellow, empty 60%
- swiss, 3:4, light, seeds `{layout: 3022570574, colour: 3894770077, graphic: 2979662529, type: 2495892998}`: split, none, lattice, pine, empty 57%
- swiss, 9:16, light, seeds `{layout: 3340262059, colour: 1654490122, graphic: 2930248967, type: 1906908860}`: vertical, none, rules, paper, empty 55%
- swiss, 3:4, light, seeds `{layout: 3331449766, colour: 3821452624, graphic: 2298727245, type: 1040769376}`: vertical, none, topo, magenta, empty 60%
- swiss, 1:1, dark, seeds `{layout: 1578667597, colour: 191066234, graphic: 1209728698, type: 1982333830}`: centred-low, none, disc, signal, empty 68%
- swiss, 3:4, dark, seeds `{layout: 1232484712, colour: 696207225, graphic: 1212799098, type: 3010507921}`: split, quarter, numeral+disc, orange, empty 63%
- swiss, 3:4, light, seeds `{layout: 778417957, colour: 110516011, graphic: 2424332958, type: 729081416}`: centred-low, quarter, lattice, orange, empty 67%
- swiss, 1:1, dark, seeds `{layout: 2043670118, colour: 1091420861, graphic: 2416787839, type: 1483566569}`: centred-low, tilt, disc+waves, pine, empty 61%
- swiss, 9:16, dark, seeds `{layout: 1848535603, colour: 2519894057, graphic: 3881584559, type: 730314157}`: centred-low, quarter, crosshairs+topo, paper, empty 59%
- swiss, 9:16, dark, seeds `{layout: 3492369512, colour: 2796044437, graphic: 2080114770, type: 1474650205}`: column, none, rules, yellow, empty 64%
- swiss, 1:1, light, seeds `{layout: 1678521257, colour: 218392082, graphic: 1653548609, type: 4009363761}`: split, none, blocks, yellow, empty 57%
- swiss, 3:4, dark, seeds `{layout: 3427110106, colour: 393234734, graphic: 148125024, type: 2043863879}`: split, tilt, disc+topo, yellow, empty 62%
- swiss, 3:4, dark, seeds `{layout: 1377348019, colour: 2913652576, graphic: 2126723483, type: 2221845038}`: vertical, none, blocks+dots, yellow, empty 66%
- swiss, 1:1, light, seeds `{layout: 1744954846, colour: 3427226721, graphic: 2573838795, type: 1729984805}`: graphic-above, quarter, disc, magenta, empty 67%; small graphic 7%
- swiss, 9:16, light, seeds `{layout: 3842681294, colour: 2216721378, graphic: 378136737, type: 940630404}`: graphic-below, quarter, numeral+disc, orange, empty 57%
- swiss, 1:1, dark, seeds `{layout: 3521524761, colour: 4279357044, graphic: 3158833487, type: 1406730815}`: graphic-above, tilt, disc, orange, empty 62%
- swiss, 3:4, light, seeds `{layout: 1111635201, colour: 931184226, graphic: 769784909, type: 3711582940}`: column, tilt, crosshairs+waves+disc, pine, empty 63%; small graphic 8%

## R24 rerun (1 Dec 2026)

After R24 (twelve Zurich layouts, the grid of 4 to 12 columns, 27 graphics, 14 palettes), the same run, `python3 tools/tune.py swiss 300`, with the real fonts from the npm bundle. Its output as printed:

```
tune swiss: 300 designs, 65 flagged; by rule {"empty": 63, "small graphic": 18}
  byGraphic: arcs 7/27, arrow 5/16, bars 4/14, blocks 7/18, crosshairs 3/10, disc 13/24, dots 0/14, flow 3/12, gradgrid 2/13, lattice 1/13, lines 5/25, moire 6/18, numeral 5/12, overprint 4/20, quarter 8/19, rays 7/27, relief 3/10, ridges 3/15, rings 7/19, rules 4/17, sections 4/9, shade 1/20, squares 5/26, steps 6/25, topo 4/33, tri 1/18, waves 6/16
  byFrame: bands 16/23, centre 16/29, centred-low 2/20, column 4/28, corner 11/19, diagonal 7/25, full-bleed 1/21, graphic-above 1/22, graphic-below 0/27, split 4/33, type-only 0/25, vertical 3/28
  3:4  dark  bands         none    topo+arrow+moire         orange   empty 56%
    spec: {"format": "3:4", "mode": "dark", "seeds": {"layout": 1199176159, "colour": 2428867303, "graphic": 2168496554, "type": 3201383997}}
  1:1  dark  diagonal      none    bars+arrow               magenta  empty 60%
    spec: {"format": "1:1", "mode": "dark", "seeds": {"layout": 1748668558, "colour": 1175920958, "graphic": 2292800880, "type": 1170648944}}
  9:16 light graphic-above none    blocks                   yellow   empty 61%
    spec: {"format": "9:16", "mode": "light", "seeds": {"layout": 4284630982, "colour": 3916500364, "graphic": 4131662178, "type": 1907682720}}
  1:1  dark  corner        tilt    quarter                  mono     empty 66%
    spec: {"format": "1:1", "mode": "dark", "seeds": {"layout": 2624278800, "colour": 2556459933, "graphic": 2717739066, "type": 2943003935}}
  3:4  light bands         quarter relief                   yellow   empty 76%; small graphic 7%
    spec: {"format": "3:4", "mode": "light", "seeds": {"layout": 4079988538, "colour": 1075839350, "graphic": 2015000268, "type": 1927319057}}
  1:1  light centre        quarter rays                     signal   empty 70%; small graphic 9%
    spec: {"format": "1:1", "mode": "light", "seeds": {"layout": 3958167826, "colour": 3478519224, "graphic": 3679332642, "type": 276361915}}
  3:4  dark  corner        none    quarter                  paper    empty 57%
    spec: {"format": "3:4", "mode": "dark", "seeds": {"layout": 58055572, "colour": 3230992239, "graphic": 198828230, "type": 333159457}}
  9:16 light centred-low   quarter disc+waves               night    empty 69%; small graphic 7%
    spec: {"format": "9:16", "mode": "light", "seeds": {"layout": 1220415624, "colour": 2381475867, "graphic": 1129968137, "type": 320603}}
  3:4  light column        quarter disc+gradgrid            riso     empty 76%; small graphic 7%
    spec: {"format": "3:4", "mode": "light", "seeds": {"layout": 3837201263, "colour": 28986169, "graphic": 3501164023, "type": 362004681}}
  9:16 dark  centre        quarter rings+quarter            magenta  empty 71%
    spec: {"format": "9:16", "mode": "dark", "seeds": {"layout": 1916753416, "colour": 1065047528, "graphic": 1343127918, "type": 1980521921}}
  3:4  dark  vertical      none    relief+sections          vermilion empty 58%
    spec: {"format": "3:4", "mode": "dark", "seeds": {"layout": 1404845019, "colour": 3090350447, "graphic": 2958420915, "type": 2097630679}}
  1:1  dark  centre        tilt    squares+moire            yellow   empty 60%
    spec: {"format": "1:1", "mode": "dark", "seeds": {"layout": 1096937898, "colour": 3648211965, "graphic": 2216078952, "type": 975812171}}
  3:4  dark  diagonal      none    blocks+waves             orange   empty 55%
    spec: {"format": "3:4", "mode": "dark", "seeds": {"layout": 3138756405, "colour": 1279197346, "graphic": 3336170042, "type": 2541274285}}
  3:4  light split         none    bars+topo+flow           signal   empty 57%
    spec: {"format": "3:4", "mode": "light", "seeds": {"layout": 638762485, "colour": 408607725, "graphic": 2626092802, "type": 3091541317}}
  9:16 dark  centre        none    rays+disc                cobalt   empty 66%
    spec: {"format": "9:16", "mode": "dark", "seeds": {"layout": 308426789, "colour": 342782247, "graphic": 1372497686, "type": 114223054}}
  1:1  light corner        none    quarter+arrow            paper    empty 65%
    spec: {"format": "1:1", "mode": "light", "seeds": {"layout": 2748979139, "colour": 4074875936, "graphic": 1259699353, "type": 3720601602}}
  9:16 light diagonal      none    lines                    paper    empty 57%
    spec: {"format": "9:16", "mode": "light", "seeds": {"layout": 3340262059, "colour": 1654490122, "graphic": 2930248967, "type": 1906908860}}
  1:1  dark  bands         none    topo+rules+steps         paper    empty 61%
    spec: {"format": "1:1", "mode": "dark", "seeds": {"layout": 2709253227, "colour": 920020203, "graphic": 1527975882, "type": 3548784035}}
  9:16 light centre        tilt    disc                     yellow   empty 60%
    spec: {"format": "9:16", "mode": "light", "seeds": {"layout": 2935557893, "colour": 251315792, "graphic": 3709761684, "type": 300700952}}
  1:1  dark  centre        none    disc+sections            magenta  empty 75%
    spec: {"format": "1:1", "mode": "dark", "seeds": {"layout": 44684452, "colour": 3228633572, "graphic": 2428688069, "type": 3740653679}}
  9:16 dark  column        none    arcs+squares+moire       night    empty 58%
    spec: {"format": "9:16", "mode": "dark", "seeds": {"layout": 2909846761, "colour": 3530386414, "graphic": 2511483318, "type": 502429695}}
  3:4  dark  diagonal      none    rules                    magenta  empty 64%
    spec: {"format": "3:4", "mode": "dark", "seeds": {"layout": 3146305861, "colour": 2393070757, "graphic": 1702855162, "type": 1210914251}}
  9:16 dark  centre        none    disc+crosshairs+ridges   cobalt   empty 68%
    spec: {"format": "9:16", "mode": "dark", "seeds": {"layout": 1387831265, "colour": 963101547, "graphic": 3618723341, "type": 232589112}}
  1:1  light bands         none    numeral                  paper    empty 59%
    spec: {"format": "1:1", "mode": "light", "seeds": {"layout": 1056639472, "colour": 3173054025, "graphic": 537896645, "type": 2412971026}}
  1:1  light corner        none    steps+disc               black    empty 59%
    spec: {"format": "1:1", "mode": "light", "seeds": {"layout": 564865073, "colour": 799647328, "graphic": 1498860946, "type": 2774186767}}
  3:4  light split         none    blocks                   teal     empty 62%
    spec: {"format": "3:4", "mode": "light", "seeds": {"layout": 3331449766, "colour": 3821452624, "graphic": 2298727245, "type": 1040769376}}
  9:16 dark  centre        quarter arcs                     cobalt   empty 83%; small graphic 3%
    spec: {"format": "9:16", "mode": "dark", "seeds": {"layout": 1443392462, "colour": 2094702582, "graphic": 3039136543, "type": 2022043090}}
  3:4  light centre        tilt    squares+arrow            black    empty 56%
    spec: {"format": "3:4", "mode": "light", "seeds": {"layout": 778417957, "colour": 110516011, "graphic": 2424332958, "type": 729081416}}
  9:16 dark  vertical      none    ridges                   yellow   empty 71%; small graphic 10%
    spec: {"format": "9:16", "mode": "dark", "seeds": {"layout": 3929265504, "colour": 2462300740, "graphic": 1118867214, "type": 2654210699}}
  1:1  light centre        none    rays+waves               paper    empty 61%
    spec: {"format": "1:1", "mode": "light", "seeds": {"layout": 1249612537, "colour": 2200767403, "graphic": 642479897, "type": 342195569}}
  1:1  light bands         none    lines+blocks             ultramarine empty 62%
    spec: {"format": "1:1", "mode": "light", "seeds": {"layout": 357876424, "colour": 3817269954, "graphic": 2727000411, "type": 1310028924}}
  3:4  dark  corner        quarter steps+rings              magenta  empty 80%; small graphic 6%
    spec: {"format": "3:4", "mode": "dark", "seeds": {"layout": 2129762421, "colour": 544783601, "graphic": 171556330, "type": 3405644989}}
  1:1  dark  centre        quarter rings                    vermilion empty 58%
    spec: {"format": "1:1", "mode": "dark", "seeds": {"layout": 2043670118, "colour": 1091420861, "graphic": 2416787839, "type": 1483566569}}
  9:16 dark  centre        none    rings+disc               magenta  empty 61%
    spec: {"format": "9:16", "mode": "dark", "seeds": {"layout": 2043335460, "colour": 2110803832, "graphic": 1547888778, "type": 1844425147}}
  1:1  light corner        tilt    steps+overprint+squares  orange   empty 63%
    spec: {"format": "1:1", "mode": "light", "seeds": {"layout": 367620950, "colour": 4119059613, "graphic": 2562987453, "type": 927013755}}
  9:16 light bands         quarter gradgrid                 ultramarine empty 62%; small graphic 8%
    spec: {"format": "9:16", "mode": "light", "seeds": {"layout": 3733315610, "colour": 3956941610, "graphic": 813663028, "type": 100331270}}
  1:1  dark  corner        tilt    rays+moire               orange   empty 63%
    spec: {"format": "1:1", "mode": "dark", "seeds": {"layout": 3441043119, "colour": 688951175, "graphic": 4242200003, "type": 3924130015}}
  9:16 dark  bands         tilt    steps+sections           magenta  empty 64%; small graphic 6%
    spec: {"format": "9:16", "mode": "dark", "seeds": {"layout": 397879086, "colour": 590637321, "graphic": 2765361707, "type": 3076648855}}
  3:4  light split         tilt    crosshairs+disc          mono     empty 65%; small graphic 4%
    spec: {"format": "3:4", "mode": "light", "seeds": {"layout": 3897908197, "colour": 587912324, "graphic": 2241071169, "type": 893010634}}
  1:1  light corner        none    quarter                  orange   empty 65%
    spec: {"format": "1:1", "mode": "light", "seeds": {"layout": 433196918, "colour": 1316518360, "graphic": 2777615070, "type": 3048258408}}
  3:4  dark  centred-low   none    rays+overprint+waves     cobalt   empty 56%
    spec: {"format": "3:4", "mode": "dark", "seeds": {"layout": 3019120753, "colour": 1148990899, "graphic": 1148608270, "type": 2787859391}}
  3:4  light full-bleed    none    flow+quarter             riso     empty 74%; small graphic 5%
    spec: {"format": "3:4", "mode": "light", "seeds": {"layout": 323275461, "colour": 3811517374, "graphic": 1397269052, "type": 3482870527}}
  9:16 dark  bands         tilt    blocks+bars+quarter      magenta  small graphic 7%
    spec: {"format": "9:16", "mode": "dark", "seeds": {"layout": 1468774220, "colour": 3437760430, "graphic": 2907549853, "type": 2655546954}}
  1:1  light corner        none    arcs                     orange   empty 63%
    spec: {"format": "1:1", "mode": "light", "seeds": {"layout": 1678521257, "colour": 218392082, "graphic": 1653548609, "type": 4009363761}}
  3:4  light bands         quarter numeral+bars+lines       mono     empty 59%; small graphic 9%
    spec: {"format": "3:4", "mode": "light", "seeds": {"layout": 226665683, "colour": 2234320562, "graphic": 3161436275, "type": 2815093384}}
  3:4  dark  bands         quarter waves+tri                orange   empty 70%; small graphic 8%
    spec: {"format": "3:4", "mode": "dark", "seeds": {"layout": 3427110106, "colour": 393234734, "graphic": 148125024, "type": 2043863879}}
  3:4  dark  corner        tilt    arcs                     vermilion empty 61%
    spec: {"format": "3:4", "mode": "dark", "seeds": {"layout": 4270811229, "colour": 2507523047, "graphic": 3658607063, "type": 506240165}}
  9:16 dark  bands         tilt    rays                     teal     empty 65%; small graphic 9%
    spec: {"format": "9:16", "mode": "dark", "seeds": {"layout": 1283560359, "colour": 1367786066, "graphic": 2028427421, "type": 2706537547}}
  9:16 light bands         tilt    flow+lines               orange   empty 66%; small graphic 4%
    spec: {"format": "9:16", "mode": "light", "seeds": {"layout": 2994410836, "colour": 336495646, "graphic": 1397949828, "type": 1923041539}}
  1:1  light centre        none    rays+disc+numeral        cobalt   empty 56%
    spec: {"format": "1:1", "mode": "light", "seeds": {"layout": 4282972288, "colour": 3624431835, "graphic": 1991614431, "type": 203476098}}
  1:1  dark  column        none    sections                 cobalt   empty 68%
    spec: {"format": "1:1", "mode": "dark", "seeds": {"layout": 190329322, "colour": 3102214033, "graphic": 2985881334, "type": 3996602262}}
  3:4  light split         tilt    rings+ridges             night    empty 57%
    spec: {"format": "3:4", "mode": "light", "seeds": {"layout": 1897841160, "colour": 4287564430, "graphic": 3193690866, "type": 244503204}}
  1:1  light centre        none    arcs                     night    empty 59%
    spec: {"format": "1:1", "mode": "light", "seeds": {"layout": 2783804798, "colour": 4104679701, "graphic": 1840613756, "type": 3207053995}}
  9:16 dark  bands         none    topo+rings+arcs          cobalt   empty 57%
    spec: {"format": "9:16", "mode": "dark", "seeds": {"layout": 1516889703, "colour": 3135433711, "graphic": 3306045656, "type": 1654037878}}
  9:16 light centre        none    disc+quarter             vermilion empty 66%
    spec: {"format": "9:16", "mode": "light", "seeds": {"layout": 593059573, "colour": 2460360577, "graphic": 3709425842, "type": 4202617972}}
  3:4  dark  diagonal      none    blocks+numeral           orange   empty 59%
    spec: {"format": "3:4", "mode": "dark", "seeds": {"layout": 1377348019, "colour": 2913652576, "graphic": 2126723483, "type": 2221845038}}
  3:4  light bands         quarter lines+rules              mono     small graphic 8%
    spec: {"format": "3:4", "mode": "light", "seeds": {"layout": 394885555, "colour": 3471129794, "graphic": 2038456068, "type": 3656116763}}
  3:4  dark  bands         none    moire+arrow+crosshairs   mono     empty 66%
    spec: {"format": "3:4", "mode": "dark", "seeds": {"layout": 4276882568, "colour": 3354595398, "graphic": 128021460, "type": 3087399907}}
  3:4  dark  diagonal      none    blocks+overprint         magenta  empty 67%
    spec: {"format": "3:4", "mode": "dark", "seeds": {"layout": 1884446976, "colour": 4009971845, "graphic": 1660689628, "type": 1641002960}}
  9:16 dark  column        none    moire                    pine     empty 61%
    spec: {"format": "9:16", "mode": "dark", "seeds": {"layout": 722238136, "colour": 414079436, "graphic": 3168609389, "type": 929648254}}
  1:1  light vertical      none    relief+squares+shade     riso     empty 64%; small graphic 5%
    spec: {"format": "1:1", "mode": "light", "seeds": {"layout": 1137950316, "colour": 3802554284, "graphic": 3034745970, "type": 630403911}}
  3:4  light diagonal      none    rules                    cobalt   empty 57%
    spec: {"format": "3:4", "mode": "light", "seeds": {"layout": 1928665243, "colour": 3295061174, "graphic": 1805409872, "type": 908960973}}
  1:1  dark  corner        quarter arcs+waves+overprint     magenta  empty 66%
    spec: {"format": "1:1", "mode": "dark", "seeds": {"layout": 4107009895, "colour": 1206823878, "graphic": 3861271016, "type": 3140564714}}
  1:1  dark  bands         none    numeral+steps+lattice    paper    empty 65%
    spec: {"format": "1:1", "mode": "dark", "seeds": {"layout": 2770000446, "colour": 1130400277, "graphic": 1414908976, "type": 1960366606}}
  3:4  light centre        tilt    rings+disc               paper    empty 61%
    spec: {"format": "3:4", "mode": "light", "seeds": {"layout": 2476821215, "colour": 2826957079, "graphic": 447773798, "type": 4253073493}}
wrote shots/tune-swiss.jpg
```
