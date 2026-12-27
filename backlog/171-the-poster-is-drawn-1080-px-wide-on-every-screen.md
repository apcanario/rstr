---
id: 171-the-poster-is-drawn-1080-px-wide-on-every-screen
type: code
size: S
state: ready
blocked_by: []
touches: src/app/App.tsx, src/app/Preview.tsx
needs_pedro:
place: C-cloud
model:
done_when: on a window of 1440 x 900 at two device pixels to one the poster's edges are drawn at the screen's own pixels, and a square one on 2560 x 1440 fills the stage; the phone draws as before and no slower
claim:
---

# The poster is drawn 1080 px wide on every screen: a large or sharp desktop screen shows it soft (from DT-1)

The stage draws the 1x export, 1080 px wide, and the browser scales it. On the desktop layout the poster is 639 px wide in a 1440 x 900 window: at a scale of 2 that is 1278 device pixels, so it is stretched by a fifth. On 2560 x 1440 a square poster stops at 1080 px in a stage of 1416. The engine can draw the visible part larger, as the preview does for its zoom (src/engine/preview.ts).
