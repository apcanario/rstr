# How this page is changed: for the next session

What RSTR-1 to RSTR-3 learned, and what no other file says. 2026-12-24.

## The way of work
1. New cases first, in `tests/front/cases.mjs`: they hold what the app does today, faults too. Then `npm run front -- write <commit of main>` (100 s). It writes nothing when a case stops: read its last line.
2. Change the app. `node docs/plans/rstr-3/tools/quick.mjs 8` runs the cases one time (70 s) and prints each line that differs; with a second word (`'kept:|text: Up'`) only those cases (5 s). `npm run front -- --part states --all` (45 s) prints each difference of the looks, `--part files` (30 s) the exported files.
3. Read every difference. Then `python3 docs/plans/rstr-3/tools/rules.py` writes `tests/front/known.json` from the last run: each hunk a rule. The reasons (`W`) and the kinds (`why`) are written by hand for each row; an unknown kind stops it. The rules in it are those of RSTR-3.
4. A planted fault for each repair (`tests/front/plants.mjs`). `tools/dry.mjs` names the plants that a change of the source made stale, in a second. All 77 take 2 minutes in two halves.
5. Then a fresh reader, and only then the gate.

When a row is merged, the next one starts the record again from that merge, with an empty `known.json`.

## Traps
- **A held clock** cannot run an export in strips, and the browser gives a range's number and not its `aria-valuetext`. Such things are asked for in the case (`r.ask`) or tested in real time (`tests/front/strips.mjs`, `tabs.mjs`, `ahead.mjs`).
- **The worker is the page's own bundle.** A module that uses `document`, `window` or `matchMedia` when it loads stops it. `src/prelude.ts` is the first import and gives what a module of the library asks for.
- **In Chrome a worker waits for the page's thread at the first draw on each new canvas.** So the page does not draw while the workers do. `willReadFrequently` and a warm-up change nothing (tried on a bare page).
- **`Emulation.setCPUThrottlingRate` slows the page and not a worker.** `tools/speed.mjs` holds the answers of the worker back inside the worker. Held back in the page, the times are wrong.
- **An own font** has a version (`sum`): a file that is made elsewhere needs the same one (`fontFiles`).
- **`localStorage` read while another tab writes can be old.** Join, never write over, and answer when the other tab is quiet.
- **State that two events change before a drawing** goes through a ref (`changeKept`): a `setState` with a ready list throws away the one that waits.
- **A control that goes off with `disabled` loses the focus.** `nextFocus` names who gets it, or it is off with `aria-disabled`.
- **`npx vitest` without `GATE_TIER=small`** runs the full counts, which only the nightly does.
- **vitest sets `NODE_ENV=test`**, and a build that it starts is then not a production build: the app started no worker there. `serve()` of `tests/front/app.mjs` sets it back.
- A change of `vite.config.ts`, `tsconfig.json` or `package-lock.json` makes the gate run all 17 smoke parts.

## Open, and why
- The mark of the focus (proposal A) is built and waits for Pedro's eye: `docs/plans/rstr-2/focus.png` has the three that were proposed, `new.png` here the one that is built.
- Item 148, a phone on its side: a new layout, a question for Pedro. Item 149: old faults. Item 142: the rest of the map; row 25 waits for `file-out` in `main` of the toolkit.
- The diff for a guard session in `.agent/gate.toml`: `"tests/front/**"` also runs `tests/strips.test.ts`, `tests/tabs.test.ts` and `tests/ahead.test.ts`.
