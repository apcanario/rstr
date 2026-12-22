---
id: 051-h3-run-the-online-type-checks
type: code
size: S
state: done
blocked_by: []
touches:
needs_pedro: Run two font checks on your computer: they need Google's own servers, which the cloud does not reach. Do both say 0 problems?
place: laptop
model:
done_when: the output is in Carried item R3 (the two font checks), and that item is worked
claim:
closed: 2026-12-22
---

# H3. Run the online type checks

**H3. Run the online type checks.** (Once R21 has landed, only the two Google-only checks of Carried R3 are left for this.) Where Google Fonts is reachable (your computer): `npm ci`, `npm run smoke`, `python3 tools/fetch_fonts.py --check`, `npm run sheet`; report the output or send it as `Notes:`. Detail in Carried R3. Open until done.

Closed 22 Dec 2026 by step P12, with the output. `python3 tools/fetch_fonts.py --check` against the css2 API: exit 0, "114 families, 322 faces, 0 problems" (`Big Shoulders Display` ok). css2 gives Archivo at `font-stretch: 125%`. The smoke part `fonts` on GitHub Actions (check `gate` of pull request 2, run 51087385950), where Google's servers are reachable: "fonts (Google Fonts): sw-inter used once, then the font hosts cut: drawn with its own fonts from the service worker cache"; passed, nothing skipped. `npm run sheet` was not run.

Section: By hand (Pedro)

The commands below run the one smoke part that holds the online check (`fonts`), not the whole smoke of the text above: the whole takes hours (step B4).

## For Pedro
Device: laptop
App: Terminal (Git Bash on Windows), in the rstr folder
Button: Paste, then Enter
Paste:
```
npm ci
pip install -r requirements.txt
python3 -m playwright install chromium
python3 tools/fetch_fonts.py --check
python3 tools/fetch_fonts.py --from npm
GATE_TIER=small RSTR_SMOKE_PARTS=fonts npm run smoke
```
You see: "0 problems" from the font check, and no line "online checks SKIPPED". Send the last 20 lines in a chat on apcanario/rstr.
Minutes: 15
