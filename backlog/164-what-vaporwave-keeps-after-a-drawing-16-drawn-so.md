---
id: 164-what-vaporwave-keeps-after-a-drawing-16-drawn-so
type: code
size: S
state: ready
blocked_by: []
touches: src/engine/graphics/solid/raster.ts, src/engine/graphics/bodies.ts
needs_pedro:
place: C-cloud
model:
done_when: the page holds less after 40 Vaporwave designs than the numbers in this item, the pictures are the same pixel for pixel, and a design drawn again under VHS is not slower
claim:
---

# What Vaporwave keeps after a drawing: 16 drawn solids and 24 meshes (from RS-17)

Neither is a leak: each has a ceiling. Measured on 27 Dec 2026 after 40 designs, one after the other, in the page at 390 px (`node docs/plans/rs-17/tools/solids.mjs kept . 40`, Chromium 153). An Export worker keeps its own set of both beside the page's; its count was not read, only its heap, which grows as the page's does.

| What | Where | Keeps | Holds |
|---|---|---|---|
| Drawn solids | `PICS`, `raster.ts` | 16 | 41.5 MB of canvas, the largest 4.9 MB; not in the JavaScript heap |
| Meshes | `once`, `bodies.ts` | 23 of 24 at the most | 26.4 MB if each number takes 8 bytes: a count, not a measurement. Chromium keeps small whole numbers (`idx`, `mat`: near half of the values) in 4, and each list has spare room. The heap of the page grew by 26 MB in the same 40 designs, all things in it together |
| Font files | `src/fonts.ts` | 54 files | 0.9 MB as files; what the browser makes of them was not measured. Nothing to win |

How far back a drawn solid was asked for again, in 40 designs: never in Simple; 3 back at the most with the Style tab open; 7 back under VHS, which paints a design more than once.

**Why RS-17 left them.** Fewer drawn solids than one design has bodies makes each pass of an effect draw them all again, and the most bodies that a design can have was not counted. A mesh is made of plain numbers of 64 bits; numbers of 32 bits would halve the places and normals, but they round, and the pictures would have to be proved again.

**To try, in this order:** count the most bodies in one design over many seeds, then keep that many drawn solids; the paints (`mat`) of a mesh as `Uint8Array`, which rounds nothing; the corners (`idx`) as `Int32Array` win only the spare room. Most of the bytes are in the places, the normals and `q`, which cannot be made smaller without rounding.

Section: Carried
