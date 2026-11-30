# Review bundle 8 (R22, R23): viewer

DRAFT, in progress. Viewer: Opus 5.5 agent, fresh. HEAD 12c2ddd. Scripts started 30 Nov 2026 (check, then smoke, then sheet, one detached chain, logs in `/tmp/b8/`).

## Findings so far

- **S1** `README.md` line 7: "a numeral is never drawn on a map unless picked by hand" is false. `src/engine/parts/graphics/swiss.ts` lines 100 to 110 and 251 refuse a hand-picked second graphic that would put the numeral on a topo-family graphic (review R23 M2; changelog R23: "a hand pick never puts the numeral on a map"). Fix: "a numeral is never drawn on a map, by Shuffle or by hand".
