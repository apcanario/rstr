---
id: 142-the-controls-of-the-page-on-the-library-session
type: code
size: M
state: waiting
blocked_by: []
touches: src/app/
needs_pedro:
place: C-cloud
model:
done_when: row 11 of docs/plans/rstr-1/map.md stands on the library (rows 4 and 25 do); npm run front is EQUAL but for rules with a reason
claim:
waits_for: toolkit: a pager in ui/lib that says its new value, and whose contract has going round
---

# The controls of the page on the library: session 3 (from RSTR-2)

**Row 25 stands** (RSTR-4, looked at again in RS-12): `canShare` and `save` of `src/engines/file-out.js`, not `share`, which cannot tell a closed sheet from a tap that came too late.

**Row 4 stands** (RS-12): the treatments are one `choice`. `paged()` keeps the rows of one choice on one page. On a screen under 760 px high a page has two rows and Tiles has three rows of treatments, so there the rows of each page are a choice of their own, as the style tiles are.

**Row 11 does not stand yet: it waits for apcanario/toolkit.** The rows are the steppers of `src/app/App.tsx`: a choice of Advanced with five options or more (`data-ctl-prev`, `data-ctl-next`), the graphic to tune (`data-tune-prev`), the shelf (`data-shelf-prev`). `ui/lib/pager.js` stops at its ends when it draws itself: on toolkit `main` at 62efb09, by the word of the conductor, 27 December 2026, and in the copy here (`src/lib/pager.js` of 8a11e9a, read). With `data-controlled`, as rstr uses each part, the copy puts no button off and sends the step past the end: from 5 of 5 it says 6, from 1 it says 0 (the reader of RS-12 tried it in Chromium). So the app could go round today, but no line of `pager.json` or its guide promises that, and nothing says the value. A copy of the pager with changes is not made here. The toolkit must give, in `ui/lib/pager.js`:

1. **A screen reader hears the new value.** This is the real gap. An element for the value, a polite live region, in which the app writes a word ("Bauhaus") and not only `{at}` of `{count}`. It speaks after a step of this pager only: a Shuffle changes the values of many steppers at once, and those must stay silent.
2. **Going round as part of the contract**, when the part asks for it (an attribute): with `data-count` n, one step on from n is 1 and one step back from 1 is n, and no button is off. Also when the library draws it.
3. **The direction (-1 or 1) in `partchange`, as part of the contract.** Today it is `at` less `data-at`, which going round would hide. The app needs it: a value that is not set steps from the one that is drawn and passes over the one that is chosen already, and a value that is not in the list (a palette of another shelf) has no place. `stepChoice` in `src/engine/controls.ts` works out the new value from the direction.
4. **The button that was tapped keeps the focus**, as with the pager of today.

Then here: one function for the three rows, `src/lib/` fetched again, and rules for the roles in `tests/front/known.json`. Nothing should change for the eye. Row 12, the pages of the panel, comes after it.
