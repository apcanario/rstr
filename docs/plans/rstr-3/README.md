# RSTR-3: files before the tap, a bin, a drag, a mark, two tabs

2026-12-24. Pedro's answers of 17:00 UTC to the three proposals of `docs/plans/rstr-2/README.md`, and items 143 to 147. The proof is `npm run front`, its record is of `main` at `3304ced`. In real time, each in the gate: `tests/front/tabs.mjs`, `ahead.mjs`, `strips.mjs`.

![Kept with its bin, the bin on, and the focus point with the mark of the focus round it](new.png)

## The share that comes too late
A browser opens the share sheet for about 5 s after a tap. The files are now made while the Export sheet is open (`src/ahead.ts`): in a worker, the smallest first, two at a time at 1x and 2x. They are byte for byte those of the page. A new choice stops what it does not need, a new design throws all away. The worker is the app's own script (`src/main.tsx`, `src/makework.ts`), so there is no second file, and it is there offline. A phone that cannot do it makes the files at the tap, as before.

**How long four formats take**, tap to share sheet, with the page and the worker six times slower than this container (6 posters: Swiss, Brutalist, Postmodern with Grain, Vaporwave with VHS, Swiss with Grunge, Tiles with a photo):

| Poster | 1x before, tap after 1 s | 1x now, after 1 s | after 3 s | after 6 s | 2x before, after 1 s | 2x now, after 3 s |
|---|---|---|---|---|---|---|
| Swiss | 0.7 s | 1.2 s | 0.1 s | 0.1 s | 4.4 s | 0.7 s |
| Brutalist | 0.8 s | 0.8 s | 0.1 s | 0.1 s | 4.6 s | 1.1 s |
| Postmodern, Grain | 4.5 s | 3.1 s | 1.2 s | 0.1 s | **35 s** | **12 s** |
| Vaporwave, VHS | **11.8 s** | **9.5 s** | **8.3 s** | 4.6 s | **71 s** | **30 s** |
| Swiss, Grunge | **6.8 s** | 4.8 s | 3.7 s | 0.8 s | **49 s** | **18 s** |
| Tiles, a photo | 1.3 s | 4.3 s | 1.3 s | 0.1 s | **7.9 s** | 4.4 s |
| **The sentence comes** | **2 of 6** | **1 of 6** | **1 of 6** | **0 of 6** | **4 of 6** | **3 of 6** |

Fat: too late, so the sentence comes, and the next tap shares the files that are ready. On a cold start (the sheet opened as soon as the app is there, tap after 1 s) it is 2 of 6. A tap after 1 s on a quick poster can take longer than before, because a worker that starts has a file already; it stays under the 5 s.

This is one container with a brake, not a phone.

**What Chrome does, measured here.** The first draw on each new canvas of a worker waits for the page's thread. So the page helps only with posters that have no effect; a page that draws for seconds would stop the workers. A worker that starts loads 15 fonts first; on a phone with 4 GB or more one starts quietly, 3 s after the app.

## Two tabs
Each write reads the storage again and joins Kept. A deletion is written down (`gone`, the newest 200), so the other tab does not bring the design back. The other tab shows the change at once. Photos and logos are cleared away only when no other tab is open. The design in hand, Back and the locks are still those of the tab that wrote last.

## What a fresh reader found
Posters by touch, 28 files of the worker and 64 fast saves: each file was the design at the tap. Eleven faults were new and are repaired, each with a test: Save without an end when the network hangs; a late share with no worker that was refused for ever; a file with another version of the person's own font; a photo cleared away after its tab was closed; a kept design lost in a burst of two tabs; four pasted pairs thrown away; the bin and a second tab; the order of a full Kept; a second Up that was not heard; the mark cut at the tab bar; Up at the top that turned back. The same bursts again after the repair: 0 kept designs lost in 15 rounds. The old ones are item 149.

The memory of the page is about 600 MB after 36 openings of the sheet, and was 330 MB before (the numbers of the reader, before one of the two workers was let go with the sheet).

## Rulings
- The bin stays on until it is tapped again or the sheet closes. A double tap deletes one design.
- One drag on the focus pad is one step of Back; arrow keys in a row are one step too.
- The page of the text panel goes with the row that moves up or down.
- A fourth pair in a Data field is not taken: a poster draws three.
- A second tap at the same place, for half a second after Close, a kept picture, Up or Down, does nothing. A tap at any other place counts at once, and so does the same arrow when it stays under the finger.
- At a tap a worker has 3 s to be ready, and 45 s to say a word (150 s for 3x and Print); then the page makes the file. So a network that hangs holds no file back.
- With Print and back to another size, the formats chosen before come back.
- A phone on its side (item 148) is a new layout, so it waits for Pedro. The treatments stay as they are (item 142, row 4).
