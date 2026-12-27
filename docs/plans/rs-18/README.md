# RS-18: the edges of a photo in Vaporwave's water

`edges.jpg`: ten designs, before (the base, 566fde7) over after, each page whole, with the coffee cup of `tools/media/coffee.png` (scikit-image's sample data, CC0). It waits for Pedro's yes (item 165).

Made with `H=430 node docs/plans/rs-16/tools/photo.mjs sheet git:566fde7 . docs/plans/rs-18/edges.jpg tools/media/coffee.png 71:9:16:light 71:9:16:dark 1073:9:16:dark 20:3:4:light 69:3:4:dark 73:3:4:dark 71:3:4:light 69:1:1:dark 149:1:1:light 201:1:1:dark`

## Before and after, on pixels
`node docs/plans/rs-18/tools/swell.mjs read git:566fde7 .` with `0 180` and `1000 200`: 1140 designs with a photo, three formats, text layers. In 17 the photo lies in the water; each is read by day and by night, and the two agree to 0.1 point. The share is that of `photo.shows`, as in RS-16 and in the smoke part `e5`: of the photo's own shape, what nothing covers. The pixels are the photo's visible pixels on the page. The test photo is the app's own.

| Design | Share before | after | Pixels before | after |
|---|---|---|---|---|
| 69, 1:1 | 73.7% | 76.1% | 151939 | 171731 (13%) |
| 73, 1:1 | 73.6% | 81.7% | 136658 | 152060 (11%) |
| 149, 1:1 | 77.4% | 78.2% | 168870 | 169025 (0%) |
| 20, 3:4 | 98.5% | 99.8% | 342671 | 350450 (2%) |
| 69, 3:4 | 61.7% | 65.3% | 207920 | 241920 (16%) |
| 71, 3:4 | 74.5% | 90.5% | 413480 | 438899 (6%) |
| 73, 3:4 | 95.7% | 95.9% | 295519 | 298123 (1%) |
| 71, 9:16 | 82.4% | 93.3% | 612497 | 683093 (12%) |
| 141, 9:16 | 97.4% | 99.2% | 399843 | 404406 (1%) |
| 1012, 1:1 | 74.3% | 79.8% | 153969 | 144806 (-6%) |
| 1177, 1:1 | 98.1% | 98.6% | 185355 | 205843 (11%) |
| 1012, 3:4 | 71.1% | 74.6% | 240447 | 278832 (16%) |
| 1177, 3:4 | 98.3% | 98.9% | 307726 | 343468 (12%) |
| 1058, 9:16 | 91.7% | 94.7% | 440482 | 455010 (3%) |
| 1073, 9:16 | 40.6% | 70.0% | 272416 | 358107 (31%) |
| 1087, 9:16 | 81.0% | 83.8% | 398993 | 456154 (14%) |
| 1177, 9:16 | 97.7% | 99.1% | 409480 | 410922 (0%) |

The sun and the skyline are as in the same design with no photo: 100% before and after, in 71 at 3:4 99.6% before and after. The other 1123 designs have the same Scene as on the base.

**One design shows fewer pixels:** 1012 at 1:1, a bar of text at the upper edge and the page's foot at the lower one. The band has no water to grow into, so the strokes cost 6% of the pixels; the share is higher.

**Tried and left:** the first place of the band that passes the floor, as in RS-16: 1012 at 1:1 lost 4 points of share and 7% of the pixels. Long strokes at the photo's end: on 1073 at 9:16 a level piece of the upper edge stood beside the title and looked like a cut.

## The time
The Scene of a design with the photo in the water takes 40 to 65 ms and not 15 to 25 (this container, the median of 7), because 28 bands are tried and not 4. All other designs: no change. Not measured on a phone.
