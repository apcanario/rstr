---
id: 008-r3-the-two-font-checks-that-need-google-s-own-se
type: code
size: S
state: done
blocked_by: [051-h3-run-the-online-type-checks]
touches: src/data/pairings.json
needs_pedro:
place: any computer that reaches fonts.googleapis.com
model:
done_when: tools/fetch_fonts.py --check reports 0 problems against the css2 API and the online check of smoke part fonts has run once
claim:
closed: 2026-12-22
---

# R3: the two font checks that need Google's own servers

**R3.** 28 Nov 2026 (R21 close). What is left of the old items needs Google's own servers; everything else was proved at R21 with the real font files from npm (items (1), (3), (4), (5) of the old text: every pairing passes 9.2 and 9.3 with its real fonts, no `pairings NOT LOADED` line, the vapor picked-fallback ceiling is 0 over 8,400 designs per format, every kept Brutalist face fills every line at full width with no fallback, the one-word-per-line share is in the R21 changelog entry). Left: (1) the `online checks SKIPPED` line of smoke is now one check, the used-pairing-offline check against Google itself; it must run once where fonts.googleapis.com and fonts.gstatic.com are reachable. (2) `python3 tools/fetch_fonts.py --check` must report 0 problems against the css2 API; if `Big Shoulders Display` or any other family fails, swap it for the family that replaced it as a `sources` alias in `src/data/pairings.json` (as `Archivo Expanded` is) and record the swap in the changelog; also confirm Archivo's wdth axis reaches 125 on css2 (R21 proved it only on the npm variable file). Open until H3 is done.

Closed 22 Dec 2026 by step P12, with the output. `python3 tools/fetch_fonts.py --check` against the css2 API: exit 0, "114 families, 322 faces, 0 problems" (`Big Shoulders Display` ok). css2 gives Archivo at `font-stretch: 125%`. The smoke part `fonts` on GitHub Actions (check `gate` of pull request 2, run 51087385950), where Google's servers are reachable: "fonts (Google Fonts): sw-inter used once, then the font hosts cut: drawn with its own fonts from the service worker cache"; passed, nothing skipped. `npm run sheet` was not run.

Section: Carried
