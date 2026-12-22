---
id: 056-h8-add-the-font-bundle-step-to-claude-md
type: code
size:
state: done
blocked_by: []
touches:
needs_pedro:
place:
model:
done_when:
claim:
---

# H8. Add the font-bundle step to CLAUDE.md

**H8. Add the font-bundle step to `CLAUDE.md`.** (R21; agents may not edit `CLAUDE.md`.) Under Stack and Commands: the tools need `pip install fonttools brotli`, and `python3 tools/fetch_fonts.py --from npm` must have run once (it fills `public/fonts/gf/`; `check` fails and `smoke` and `sheet` stop with a banner without it). README "How it is built" and RUN.md section 1 already say it. The line was added to `CLAUDE.md` (Commands) by B4, 22 Dec 2026; Pedro closes this. Checked and closed 22 Dec 2026 by step D5: `AGENTS.md`, Commands, has the install line and the fetch line.

Section: Done
