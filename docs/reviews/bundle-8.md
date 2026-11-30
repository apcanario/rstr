# Review bundle 8 (R22, R23): viewer

DRAFT, in progress. Viewer: Opus 5.5 agent, fresh. HEAD 12c2ddd. Scripts started 30 Nov 2026 (check, then smoke, then sheet, one detached chain, logs in `/tmp/b8/`).

## Findings so far

- **S1** `README.md` line 7: "a numeral is never drawn on a map unless picked by hand" is false. `src/engine/parts/graphics/swiss.ts` lines 100 to 110 and 251 refuse a hand-picked second graphic that would put the numeral on a topo-family graphic (review R23 M2; changelog R23: "a hand pick never puts the numeral on a map"). Fix: "a numeral is never drawn on a map, by Shuffle or by hand".
- **E1** (draft) Swiss Yellow light: arcs, rays, steps and tri with `inkEvery` 1, and quarter with every cell on an ink tile, paint nothing (0 pixels). `src/engine/graphics/construct.ts` `prepare` (the R22 S4 rule: ink equal to `a` becomes the ground) with `coloursOnHex` in `src/engine/parts/graphics/swiss.ts` line 72 (on Yellow light the accent is the ink, so the item's `ink` falls back to `a`). Probe: 16 of 135 pinned designs blank. Same class as review R23 E1, which fixed only the topo family. Also on the sheets: `graphics-rays.jpg` and `graphics-tri.jpg` cell 5 (white palette, accent = ink, `inkEvery` 1) are empty.
