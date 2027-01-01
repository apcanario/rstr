---
id: 163-retouch-from-rs-16-a-photo-under-vaporwave-s-wat
type: code
size: M
state: done
blocked_by: []
touches:
needs_pedro:
place:
model:
done_when: the smoke part e5 passes at the full counts with no limit changed, the sun and the skyline of the scene stay, and Pedro has called the look good on pictures with a real photo
claim:
closed: 2027-01-01
---

# Retouch (from RS-16): a photo under Vaporwave's water shows less than 35%, and the nightly check e5 is red for it

**An agent may build it and make the pictures; it is not merged before Pedro has looked at them.**

**The nightly check stays red until this is done:** e5, 'photo shows layers vapor 9:16 ground', layout seed 3959981714, by day and by night: 0.24 of the photo's box shows on pixels, the Scene says 0.39, the floor is 0.35.

**Cause** (27 Dec 2026, RS-16): `water` paints its whole box (54% of that page), and `photoShare` (`src/engine/photo.ts`) counts each graphic with no plate as half open. The water came with 705ec92. A photo in the ground so passes the floor that it does not reach.

**Numbers:** over 540 designs with a photo (seeds 0 to 179, three formats, text layers) nine have their photo hidden by the water: four show 17 to 33% of it, five 35 to 39%. What each graphic hides was read on pixels: water 1.00, sun 0.78 of the square round its disc, city 0.45, deck 0.26 to 0.63 by kind (0.69 at the most), bodies 0.08 to 0.31, stars, blinds and the horizon's glow 0. With no water four designs of 480 also show less than the Scene says (void and idol 1:1, screen 9:16, a disc in idol 9:16: 0.28 to 0.34), because of the lit deck; none is on a nightly seed.

**Tried and taken out:** the photo over the water, behind the creature. All nine then showed 67 to 78%, but the photo hid the sun, the skyline and the light of the blind, and a new look of Vaporwave is Pedro's alone (the conductor, 27 Dec; Pedro called the first picture of the style good on 25 Dec, spec 8.4 and item 158). A lower count for the bodies in every place moved photos that stood well in a box: do not do that. The code is commit a99fe62 (pull request 46, its history), with its pictures in `docs/plans/rs-16/photo.jpg` there.

**Direction to try:** on these designs alone the photo in a box, a disc or a band, with the sun and the skyline kept; judged with a real photo and by Pedro's eye. A change needs a key of its own (`vapor.photo` in that commit), so no kept design changes.

**Built** (27 Dec 2026, RS-16, second part; the item stays open until Pedro has said yes to the pictures, `docs/plans/rs-16/photo-water.jpg` and `photo-water-auto.jpg`): where the water hides a photo in the ground, the photo is a band in the water, over it and under every body and its reflection. The sky, the sun and the skyline are as in the design with no photo. The key is `vapor.photo`, with a new layout seed; a kept design does not change. Tool: `docs/plans/rs-16/tools/photo.mjs`. The photo in the pictures is `tools/media/coffee.png`, from scikit-image's sample data, CC0.

- The nightly design shows 82% of its photo now (24% before). The nine designs show 62 to 99% (17 to 39% before). Smoke `e5` at the full counts passed in the container.
- Still open, and not of this item's nine: the few designs with no water that show less than the Scene says ("With no water" above).
- **After the merge:** the next nightly run must have `e5` green. If it is not, this item is not done.
- **Pedro looks at:** is a photo in the water right for this style?

**Closed** (1 Jan 2027): merged on 27 Dec 2026 as pull request 50 (566fde7) on Pedro's yes to the pictures. `e5` is green at the full counts on GitHub: run 52116703838 on that commit, and each night since (the last one read: 52956074925, 31 Dec).
