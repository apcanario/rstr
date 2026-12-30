## How work runs here (router, from the vault system/pipeline/router.md)
1. Read `.agent/profile.toml`, then `docs/NEXT.md`. Pedro's `Notes:` line and carried items come first.
2. Before you start, say in one line where the task should run (`system/pipeline/places.md` in the vault). If it can run cheaper with the same quality, say so and give the line to paste there.
3. Class the request: type `code`, `text` or `data` (default: the profile's `type`); size `trivial`, `row`, `bundle` or `product`.
4. Say in one line which stages will run. The list is in the vault's `system/pipeline/manifest.toml`: the type's stages, less the ones its size drops.
5. Open a stage file (`system/pipeline/stages/<stage>.md` in the vault) only when that stage starts. Do not read them all.
6. Ask one question only when the type is unclear. Otherwise decide and write one `Ruling:` line.
7. No "done" without fresh output of the profile's commands. Agents never run `commands.full`.
8. End each session: write `docs/NEXT.md` in the hand-off shape of `stages/record.md`. Every hand-off names the next step, its place and its model.
9. All text for Pedro follows the Minto Pyramid Principle: the main point first, then at most three points that do not overlap, then the proof under each.

The process is defined in `apcanario/personal-assistant-vault`, `system/pipeline/`. This repo holds only what is special to it.

# RSTR

A phone poster generator: pick a style, shuffle, type, export. A web app on GitHub Pages, later wrapped in an APK. Made by one user, for everybody to use, and released free (Pedro's rule for every app of his, 20 Dec 2026). Rules and seeded randomness, not AI image generation.

## Read first
- `docs/SPEC.md` is what the app is. Decisions there are settled; do not reopen them.
- `docs/RUN.md` is how a chat works a row. Follow it.
- `backlog/` is the queue, one file per item; `docs/BACKLOG.md` is made from it (`python3 .agent/board.py view`), never edited. `docs/CHANGELOG.md` is the record.
- `docs/design/refs/` holds the looks Pedro approved or was shown. `docs/archive/spike/` is the 23 Nov 2026 spike those came from: a reference to port from, not code to ship.

## Stack
TypeScript, Vite, Preact, Canvas 2D. Vitest for unit tests, Python + Playwright for the tools. No other runtime dependency without a changelog line saying why.

## Commands
- `npm ci` installs. The tools also need `pip install -r requirements.txt` (fonttools, brotli, playwright, pillow, psutil), then `python3 tools/fetch_fonts.py --from npm` once (the font bundle, git-ignored).
- `npm run gate` is what a chat runs: from the files changed since `origin/main` it runs the type check, the unit tests and the smoke parts they can break, at the small seed counts (`GATE_TIER=small`). `python3 .agent/gate.py plan --base origin/main` prints the plan and runs nothing. It must pass before any commit and any push.
- `sh scripts/guard/verify.sh` is what the check `gate` runs on a pull request: changelog, guard files, board, secrets, workflows, the row gate. There `tools/ready.py` fetches the font bundle and Chromium when they are missing.
- The board: `python3 .agent/board.py next --agent` (the next item that needs no answer from Pedro), `next` (what waits for Pedro), `add "<title>"`, `claim <id>`, `done <id>`, `check`. After `add`, `claim`, `done` or an edit in `backlog/`: `view`.
- `npm run check` (types, every unit test, build) and `npm run smoke` (headless Chrome, the invariants of spec 9 over many seeds) are the full run, hours long. The nightly runs them (`.github/workflows/full-nightly.yml`); nobody in a chat does.
- `npm run front` is the proof of the page, about 2 minutes: 96 states, 138 cases of what a hand does and 43 exported files, on fixed seeds and a held clock, against `tests/front/record/` (it names the commit and the browser that it was made with; in another Chromium the tool makes it again from that commit). `tests/front.test.ts` runs it in the gate. `npm run front -- plant` puts faults in the app and looks if each is found; `--only`, `--screens`, `--shots <dir>`: the head of `tests/front/front.mjs`. A meant difference is a rule with its reason in `tests/front/known.json`; the record is never made again to turn a red check green.
- `npm run sheet` builds and writes contact sheets to `shots/`. A person or a reviewer looks at them.
- `npm run dev` serves locally.

## Rules
- Work on a branch and open a pull request: the checks `gate` and `guard` run there. Pedro merges. A merge to `main` deploys to GitHub Pages, except when it changes only docs, the board or the guard.
- Never push with the gate failing.
- Never edit a file that `.agent/guard.lock` names (`scripts/guard/`, `.agent/gate.py`, `.agent/board.py`, `gate.yml`, `guard.yml`): the change belongs in `apcanario/toolkit`.
- A test or smoke check that loops over seeds or cases takes its count from `tests/tier.ts` or `few` in `tools/common.py`: a small count for the gate, the full one for the nightly. A share over many seeds is asserted at the full tier only. Never lower a full count. A new source file, tool or smoke part gets its line in `.agent/gate.toml`.
- Every push that changes the app also updates `backlog/` (then `view`) and `docs/CHANGELOG.md` in the same commit. Backlog: done rows leave the queue (`done <id>`), nothing is worked that is not a row, every known fix is an item (a Carried item: its title says the row that found it, as `Retouch (from R33)`). Changelog: one line per row, newest first, no essays.
- `README.md` says what the app is and does. A row that changes what the app does updates its "What it does today" and "Status" in the same commit.
- The scripts prove a design is legal (nothing overflows, overlaps or fails contrast). They cannot judge whether it looks good. Only Pedro's eyes do that, so never claim a design is good.
- All drawing sits in `src/engine/`. UI code never touches a canvas context except to hand one to the engine.
- Every random choice comes from the seeded generators, never `Math.random()` (the one exception: making a new seed).
- Styles, palettes, pairings and motifs are data plus small pure functions. Pickers list whatever exists.
- Phone first: portrait, one thumb, controls at least 48 px, no hover states, nothing scrolls.
- Free fonts only (Google Fonts). The web app fetches them on demand and caches them, with a small core set bundled; the APK bundles all of them. Licences of bundled fonts go in `public/LICENSES.txt`.
- No Shōmen branding anywhere. Its visual elements (`docs/design/elements.md`) are reused; its name, logo, colours and content are not.
- Plug and play: no screen for managing fonts, palettes or libraries. The only thing the user brings is text, one photo, one logo (spec 8.10) and fonts of their own (spec 6.1: rows on Advanced's Type tab, no more); in Tiles, up to four photos (spec 8.12).
- Every style is five parts (ground, layout, type, graphics, palette) behind one interface; a part never reads another part's internals.
- One app, more than one theme (`src/look.ts`, spec 10.1): a new control of the panel gets a name (`named`), a new name in the storage goes through `stored()`, and what a page needs to work stands in `src/app/base.css`, not in `app.css`. Proof: `node tests/front/theme.mjs`, 25 s.
- The record is part of the product. `docs/CHANGELOG.md`, `backlog/`, `docs/PROCESS.md` and `docs/reviews/` are kept complete and honest in every chat: what actually ran, every failure, nothing estimated, nothing tidied out later. They will be analysed.
- Tone: direct. No flattery, no filler.

## Replaced on 22 Dec 2026 by the shared pipeline
Kept as a record; these do not apply.

- Work on `main`. A push to `main` deploys to GitHub Pages.
- `docs/BACKLOG.md` is the queue.
- Every push that changes the app also updates `docs/BACKLOG.md` and `docs/CHANGELOG.md` in the same commit. Backlog: done rows leave the queue, nothing is worked that is not a row, Carried holds every known fix.
