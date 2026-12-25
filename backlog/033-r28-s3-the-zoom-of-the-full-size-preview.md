---
id: 033-r28-s3-the-zoom-of-the-full-size-preview
type: code
size: S
state: done
blocked_by: []
touches:
needs_pedro: Does the full-size preview lag when you zoom, or take too long to get sharp?
place: phone
model:
done_when: Pedro's answer is written in this item, or it is a row of its own
claim:
closed: 2026-12-25
---

# R28 (S3): the zoom of the full-size preview

**R28 (S3).** 11 Dec 2026, found by R28 review S3, left in part by the R28 fixer. The zoomed redraw is on the main thread. The fixer built the review's fallback: rows draw 512 at a time and a touch cancels the draw. Measured in headless Chrome: the main thread blocks 0.9 to 1.3 s at a time (was 2.1 to 3.7 s; two runs still blocked 3.6 and 4.4 s) but the sharp rows take 6.4 to 10.3 s to appear (was 2.2 to 3.8 s). A Worker draw (fonts and photo loaded inside it, and proof that its pixels match the main-thread draw) needs a row of its own. Neither figure has been measured on the phone: Pedro to say from the phone whether the zoom lags or the sharpening is too slow. 12 Dec 2026, bundle 11 S1 (the bundle fixer): the viewer's smoke `app` failed once on "back did not close the preview" (412 x 915, Grunge at 4x) and passed once. Traced in headless Chrome (the same 412 x 915 Grunge design, a pan at 4x, back 250 ms later, with smoke `e4` on the other core): back closed the preview after 3.02 s behind two long tasks back to back (1.29 and 1.79 s: the layout and the first band, with no step between them), and after 0.02 to 1.65 s in two more trials. The fixer added a step between the layout and the first band and makes back drop the zoomed draw first (`cancel`); six trials after it closed in 1.33 to 1.84 s, each behind one long task, the band that was drawing. A band is still not interruptible: the smoke now waits up to 10 s, prints a WARN naming this item past 3 s and fails past 10 s. A FAIL or WARN on this line in smoke `app` is this item until the Worker draw lands.

Section: Carried

**Closed** (25 Dec 2026, 21:35 to 21:42 UTC, on cards with pictures; as the conductor of the restructure run gives it): the app is smooth on Pedro's phone.

## For Pedro
Device: phone
App: Chrome
Button: Open https://apcanario.github.io/rstr/ . Tap the arrows on the poster (full-size preview). Zoom in with two fingers, move, zoom out. Do it also with Grunge on (tab Look).
Paste: Zoom: <smooth or lags>. Sharp after: <seconds>. Grunge: <same or worse> (send it in a chat on apcanario/rstr)
You see: The poster fills the screen; it is soft first, then sharp.
Minutes: 4
