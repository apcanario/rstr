---
id: 051-h3-run-the-online-type-checks
type: code
size: S
state: waiting
blocked_by: []
touches:
needs_pedro: Run two font checks on your computer: they need Google's own servers, which the cloud does not reach. Do both say 0 problems?
place: laptop
model:
done_when: the output is in Carried item R3 (the two font checks), and that item is worked
claim:
---

# H3. Run the online type checks

**H3. Run the online type checks.** (Once R21 has landed, only the two Google-only checks of Carried R3 are left for this.) Where Google Fonts is reachable (your computer): `npm ci`, `npm run smoke`, `python3 tools/fetch_fonts.py --check`, `npm run sheet`; report the output or send it as `Notes:`. Detail in Carried R3. Open until done.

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
