---
id: 008-r3-the-two-font-checks-that-need-google-s-own-se
type: code
size: S
state: ready
blocked_by: [051-h3-run-the-online-type-checks]
touches: src/data/pairings.json
needs_pedro:
place: any computer that reaches fonts.googleapis.com
model:
done_when: tools/fetch_fonts.py --check reports 0 problems against the css2 API and the online check of smoke part fonts has run once
claim:
---

# R3: the two font checks that need Google's own servers

**R3.** 28 Nov 2026 (R21 close). What is left of the old items needs Google's own servers; everything else was proved at R21 with the real font files from npm (items (1), (3), (4), (5) of the old text: every pairing passes 9.2 and 9.3 with its real fonts, no `pairings NOT LOADED` line, the vapor picked-fallback ceiling is 0 over 8,400 designs per format, every kept Brutalist face fills every line at full width with no fallback, the one-word-per-line share is in the R21 changelog entry). Left: (1) the `online checks SKIPPED` line of smoke is now one check, the used-pairing-offline check against Google itself; it must run once where fonts.googleapis.com and fonts.gstatic.com are reachable. (2) `python3 tools/fetch_fonts.py --check` must report 0 problems against the css2 API; if `Big Shoulders Display` or any other family fails, swap it for the family that replaced it as a `sources` alias in `src/data/pairings.json` (as `Archivo Expanded` is) and record the swap in the changelog; also confirm Archivo's wdth axis reaches 125 on css2 (R21 proved it only on the npm variable file). Open until H3 is done.

Section: Carried
