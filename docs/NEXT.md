D5 and P12 (the rule files, the shared pipeline): DONE
Ran in: C-cloud, Opus
Did: AGENTS.md, profile, guard, template and board of toolkit v0.26.1; 105 items in backlog/; R3 and H3 closed (the font checks against Google passed); item 106 closed (the kept pixels hold on the GitHub runner); requirements.txt and tools/ready.py for the check `gate`. One pull request from restructure/P12.
Evidence: docs/CHANGELOG.md and docs/PROCESS.md, 22 Dec 2026.
Since verified on GitHub: the changed pages.yml deployed (22 Dec), the first nightly run passed (23 Dec, 70 minutes), and `guard` and `gate` are required checks on main.
Rulings: in the changelog entries D5 and P12.
For Pedro: the pull request is merged and the ruleset is active. `python3 .agent/board.py next` gives the items that wait for you, one at a time (45 now).
NEXT: R34, De Stijl, the second row of bundle 16; then the viewer closes the bundle.
Where: C-cloud | Model: Sonnet 5.5 main chat, each agent a fresh Opus 5.5 (docs/RUN.md) | Other place: none
Paste:
  RSTR, next bundle. Thin main chat on Sonnet 5.5; every agent a fresh Opus 5.5 agent. Read docs/RUN.md and work the next open bundle of the board in full, unattended.
Since (H2, F6, 22 Dec): lean report and media kit, merged; new shots in portfolio/proposed/shots/ wait for Pedro. 29 lean rows added to the backlog; H3 (22 Dec) closed them.
Since (23 Dec): guard v0.28.1; the check `gate` runs on several machines. NEXT is still R34.
Since (RSTR-1, 24 Dec, restructure run): `npm run front` is the proof of the page and runs in the gate; engine `random`, the two sheets, the tabs and the choices come from apcanario/toolkit (`src/engines/`, `src/lib/`). Never edit a file there. Items 136 (session 2) and 137 (seven faults of the page) are new; the map is `docs/plans/rstr-1/map.md`. A change of the look of the page makes `npm run front` red: write the rule with its reason in `tests/front/known.json`. NEXT is still R34; a new style changes some states of the proof only if it changes the pages, the seeds' order or the tiles.
Since (RSTR-FONTS, 24 Dec, restructure run): a person's own fonts, spec 6.1, `src/own/`, `src/ownfonts.ts`; proof `node tests/front/own.mjs`. NEXT is still R34. For a guard session: the new files need their lines in `.agent/gate.toml` (the pull request has them). On the phone: Advanced, Type, last page, Add font; add an OTF and a WOFF2 from Files, close the app, open it again.
Since (RSTR-2, 24 Dec, restructure run): moods, offers, style tiles, photo slots, the formats of Export, the pages of Kept and the dialog of the preview come from apcanario/toolkit; items 136 and 137 are closed, item 142 has the rest; item 143 (two tabs wipe each other's Kept) is the first of five old faults that a reader found. Three proposals wait for Pedro: items 139, 140, 141 (`docs/plans/rstr-2/README.md`). `npm run front` has `--part states|cases|files` and `--all`. NEXT is still R34.
Since (RSTR-3, 24 Dec, restructure run): the files of Export are made before the tap in a worker, which is the app's own bundle (`src/ahead.ts`, `src/makework.ts`): no module may use `document` or `window` when it loads, or the worker does not start (`tests/front/ahead.mjs` finds it). Kept has a bin, the focus point takes a drag and keys, a control with the focus has a mark, two tabs share Kept. Items 139 to 141 and 143 to 147 are closed; item 148 (a phone on its side) waits for Pedro. NEXT is still R34.
The look "Three strips" of apcanario/toolkit is for its showcase only: rstr keeps its own interface and does not take it (Pedro, as the conductor gives it on 24 Dec 2026: "Not great for the app UI because it's made up of the app's engine results").
On the phone (RSTR-3): Export with all four formats, a Vaporwave poster with VHS, Share after 1 s and after 5 s: does the sentence come? Kept: the bin, then a picture.
For the phone, after the merge: open Kept and Export, close each with Close and with a tap beside it; then type a text, open Kept and close it: does the keyboard come up again (iPhone)?
Notes:
