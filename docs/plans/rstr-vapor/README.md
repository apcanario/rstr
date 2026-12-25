# RSTR-VAPOR: Vaporwave drawn again

2026-12-25. Branch `restructure/RSTR-VAPOR`, from `main` at `18f7f05`. Pedro called `first.jpg` good; the look changed after it, and he has not seen `sheet.jpg` (item 158).

His words on the style as it was (25 Dec 2026, after twelve posters): "To be honest looks shitty. It's a good start but lacks the tron meets miami vice meets weird 3d elements (dolphins, palm trees, etc) edge".

## What was weak
1. Not one object in it: only discs, dots and stripes.
2. No depth: everything flat, and halos cut round the type like stickers.
3. The light half was washed-out pastel on white: no night, no neon.
4. The title small and always the same lockup, no script, no glow; the windows looked like form fields.
5. Nothing out of place or out of scale, so nothing strange: a tidy poster with a sun.

## The grammar
| From | What it brings | How it is drawn |
|---|---|---|
| Tron | Black space, thin lines that glow, a floor (and a ceiling) of light that runs to the horizon, light trails that turn at right angles, a city of lit edges, a tunnel, a car of black glass | `deck`, `trails`, `city`, `tunnel`, `neon`, `car`, the look "glass" |
| Miami Vice | Turquoise, magenta and peach at full strength; a huge sun in slits; the light through a blind with a palm's shadow in it; water; brush script across wide capitals | the eight palettes, `sun`, `blinds`, `water`, `palm`, the lockup |
| The odd 3D of vaporwave | A dolphin, a stone head (whole, or cut in slices that slid apart), columns, the first desk computers, chrome balls, checkers, windows of an old system, all out of place and out of scale | `dolphin`, `bust`, `column`, `computer`, `solid`, `cascade`, the picture window |

**The rules**
- **One creature carries the page.** Each design has a dolphin or a head at 0.35 of the page's width or more (tested). A car, a computer or a ball never stands alone: three blind reviews gave those the lowest marks.
- **Three depths:** a sky (sun, city, neon), a middle (the creature), a floor (lit deck or water). The creature leaves its frame: over the sun, out of the window, behind the city, out of the sea.
- **Wrong scale on purpose:** a head as large as the sun, a computer in the sea, a dolphin larger than the car.
- **At most two things beside it,** each seen for three quarters at the least. What stands has a shadow; what stands in water has a waterline and a broken reflection. Copies trail behind, never in front.
- **Two halves:** dark is black space with a hot horizon; light is a day in full colour over the same black floor of lit lines, never white paper.
- **The lockup:** wide capitals as chrome, neon, block or slats, with the second line in a brush script over their foot. Small text sits in a window or on a strip.
- **Nothing copied:** each body and each figure is code of this repo; no photos, no files of others, no film pictures, letters, signs or names. The one new thing from outside is three open fonts (OFL).

## The eight layouts
| Name | Scene |
|---|---|
| `leap` | A dolphin jumps over the sun; the title on the floor or on the sea |
| `idol` | A head stands huge between columns; the title across its chest |
| `desk` | A dolphin comes out past a computer on the grid; the title above |
| `drive` | A car goes for the city; a head as large as the sun behind it, or a dolphin over it |
| `screen` | The creature breaks out of an old window that holds the title |
| `shore` | It rises from the water between palms; the title in the sky |
| `warp` | A tunnel that ends in the sun; the creature comes out of it |
| `void` | Floor and ceiling of light, a figure in neon, the creature in it |

## Kept designs
As De Stijl does it (spec 8.14): `vapor.layout`, `vapor.colour` and `vapor.type` in the params say which seed draws the second way. Each is written with a new seed or when a design becomes Vaporwave. A design with none is drawn as before, equal to the byte (the snapshot `cabbe2a2` holds).

## Nine blind readers
Each was a fresh agent that got his sentence and 24 posters straight from the seeds, never the same 24 in rounds 5 to 9, and nothing about the build. The question told it to be strict: "a poster that is only competent is HALF".

| Round | EDGE | HALF | NOT | What it cost most, and what changed after it |
|---|---|---|---|---|
| 1 | 7 | 12 | 5 | Beige computers and the car as heroes, white windows, text over heroes |
| 2 | 9 | 12 | 3 | No creature: so each page got a dolphin or a head; the car was made again |
| 3 | 10 | 11 | 3 | The tunnel, trails in front of the beak, tail flukes seen edge-on, shadows on water |
| 4 | 8 | 14 | 2 | Not each world on each page: so palm, sun, lines and creature became a rule |
| 5 | 10 | 13 | 1 | Matte dolphins, clipped palms, flat yellow titles |
| 6 | 9 | 13 | 2 | The head in one piece, text on faces |
| 7 | 12 | 11 | 1 | Heads behind the skyline, a ball under the text |
| 8 | 9 | 10 | 5 | Pale days, `desk`, `screen`: so the floor is black by day too |
| 9 | 9 | 13 | 2 | Safe staging, collisions at the edges |

**The bar of 18 of 24 is not reached. It stops at 9 to 12.** The readers differ more from each other than the rounds do: the same scene is EDGE for one and HALF for the next. After round 9 three small things changed (the tail, the width of the cuts, where copies are drawn); no reader has seen those.
**For scale:** the same question about twelve posters of the style as it was gave 0 EDGE, 6 HALF, 6 NOT.

**What they still name:** a dolphin's fins are smoother than its chrome body and look set on; the text window sometimes touches a head or a tail; a square page has less room for the creature; the scenes repeat their cast.

## Speed
Measured here in headless Chrome, a 1080 x 1440 page with its JPEG, 14 designs in a row: the first drawing takes 307 ms in the middle (213 to 732), the same design again 107 ms. The first draw took 64 ms on the same machine. A body's mesh is made once and kept: a dolphin takes about 0.1 s, a head about 0.4 s. Not measured on a phone.

## For a guard session (`.agent/gate.toml`, nothing is changed there)
```
# in [smoke.map]: these draw through the view of an export (view.ts)
"src/engine/graphics/neon.ts" = ["strips"]
"src/engine/graphics/bodies.ts" = ["strips"]
"src/engine/graphics/solid/**" = ["strips"]
"src/engine/own-palettes.ts" = ["moods"]
```

## New words in the app (proposals, not approved)
The scenes (Leap, Idol, Desk, Drive, Screen, Shore, Warp, Void), the bodies and graphics (Dolphin, Bust, Palm, Column, Computer, Car, Solid, Deck, City, Trails, Blinds, Water, Cascade, Neon, Scraps), and the control "Floor" with Deck and Water. The tile still says "Sun, grid, chrome".
