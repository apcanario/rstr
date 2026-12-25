---
id: 036-retouch-from-r31-how-the-logo-sits
type: code
size: S
state: done
blocked_by: []
touches:
needs_pedro: How does your logo look: does the plate read as a sticker, is it too near other things, do you want more colours for it than four?
place: phone
model:
done_when: Pedro's answer is written in this item, or it is a row of its own
claim:
closed: 2026-12-25
---

# Retouch (from R31): how the logo sits

**Retouch (from R31).** 13 Dec 2026, found by the R31 reviewer and left by its fixer (`docs/reviews/R31.md` M8 to M10; Pedro's calls). (1) M8: the As row offers four of the seven targets the spec allows (Ink, Accent, White, Black, as the reference; not ground, accent 2, accent 3); a stepper or a second page would add them. (2) M9, legal but clumsy on `shots/logo.jpg`: the plate is a hard square rect in white, black or a palette colour with the same padding in every style, so in Original it reads as a sticker (Swiss cells 0 and 1, Vaporwave 19 and 21); Neo cell 16 wedges the logo between two cards with a gap of 1.2% of the width; Swiss cell 2 sits it on the foot rule beside the caption. The reviewer's fix needs new spec rules (the plate as each style's own text plate, a gap); after the fixer's E1 change 92.6% of drawn test logos sit on a plate (was 85.6%; the test logo's two colours are the cause, not the rule). Pedro to say from the sheet and the phone. (3) M10: the Logo page takes two pages at 412 x 915 and three at 360 x 640 because Place and Size are two rows; the reference has one row, but six options of 48 px need about 303 px and the row holds about 263 px at 412 wide. (4) The type seed moves the logo in a few designs (bounded in `tests/logofix.test.ts` `LOGO_TYPE_MOVES`: Swiss 4, Postmodern 16, Brutalist 2, Vaporwave 12 of 288 each), because the logo keeps off the set text; recorded in spec 8.10 and 9.3. Pedro to say whether the waiver is acceptable. (5) The SVG reader does not draw text, masks or filters and draws pattern fills grey; the Logo page says what was not drawn.

Section: Carried

**Closed** (25 Dec 2026, 21:35 to 21:42 UTC, on cards with pictures; as the conductor of the restructure run gives it): Pedro on the logo: "Good enough for now". No work.

## For Pedro
Device: phone
App: Chrome
Button: Open https://apcanario.github.io/rstr/ . Tap Advanced. Tab Photo, then Logo: add your logo. Tap Shuffle 15 times in different styles.
Paste: Logo plate: <ok or sticker>. Too near: <no, or where>. More colours: <no or yes> (send it in a chat on apcanario/rstr)
You see: Your logo on each poster, often on a plate.
Minutes: 6
