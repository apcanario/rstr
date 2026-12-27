---
id: 165-retouch-from-rs-16-vaporwave-water-strokes-break
type: code
size: M
state: done
blocked_by: []
touches:
needs_pedro: Does the photo lie in the water now, or does it still look pasted in?
place: phone
model:
done_when: Pedro has said yes to docs/plans/rs-18/edges.jpg, or his changes are a row
claim:
closed: 2026-12-27
---

# Retouch (from RS-16): Vaporwave, water strokes break both edges of the photo in the water (RS-18)

**Built** (27 Dec 2026, RS-18; the item stays open until Pedro has said yes to the picture, `docs/plans/rs-18/edges.jpg`: ten designs, before over after). The photo that lies in the water (item 163) had a straight cut above and below. Now it goes over into flat strokes at both ends, and strokes of the water, in the design's own colours, come back into it, some with the sun's light in them. No blur, no fade. The sun, the skyline and the bodies are as they were.

- The key is `vapor.swell`, with a new layout seed. A kept design has its band as it was, those made since RS-16 too. The code: `src/engine/photoswell.ts`.
- Numbers and method: `docs/plans/rs-18/README.md`.
- **The weakest design:** seed 69 at 3:4, night. The band is larger there and shows more of the cup, but a full-width bar of text and two info windows still lie over it. This row cannot repair that: the text is placed before the photo. It would take a layout that keeps the caption bar and the info windows out of the water when the photo goes there, so text would move because of a photo; that is a rule of spec 8.9 and a row of its own.

**Closed** (27 Dec 2026, as the conductor of the run gives it): Pedro said "Yes" to pull request 51 with its picture, and it is merged. The weakest design, seed 69 at 3:4, is an item of its own: 166.

## For Pedro
Device: phone
App: GitHub
Button: Open the pull request "RS-18" and look at the picture: the upper row is before, the lower row is after.
Paste: Vaporwave, photo in the water: <yes, or what is wrong and in which picture> (send it in a chat on apcanario/rstr)
You see: Ten posters, each before and after, by day and by night.
Minutes: 3
