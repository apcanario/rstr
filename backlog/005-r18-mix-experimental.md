---
id: 005-r18-mix-experimental
type: code
size: M
state: ready
blocked_by: [004-r37-punk-zine]
touches: src/engine/, src/data/, tests/, tools/
needs_pedro:
place: C-cloud
model:
done_when: each "Done when" line of this row is true, npm run gate passes, docs/reviews/R18.md is written and its findings are applied
claim:
---

# R18. Mix (experimental)

- Crosses of two styles by part, in Advanced only, labelled Experimental; the per-part parent switches; the fallback to parent A's part; the pair table.
- A parent with dialects gives its parts in one dialect: `pick.dialect` for parent A, `mix.dialect` for parent B (spec 8.8, added 27 Nov 2026).
- A tuning pass per pair (six pairs), with sheets, each parent's dialect left to the layout stream; pairs, or one dialect inside a pair, that only make mud are switched off, each with a reason in the changelog.

**Done when:** every allowed pair passes 9.2 over 200 seeds in every format (tested); a failed part falls back and the design still draws (tested); Mix is unreachable in Simple (tested); a sheet per pair exists. Which crosses are worth keeping is Pedro's call.

**Prompt** (the bundle starter):

```
Clone apcanario/rstr (shallow, push access).
RSTR, next bundle. Thin main chat on Sonnet 5.5; every agent a fresh Opus 5.5 agent. Read docs/RUN.md and work the next open bundle of docs/BACKLOG.md in full, unattended.
Notes:
```

Section: Bundle 19: mix. What to read first: `backlog/README.md`, the same heading.
