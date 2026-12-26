---
id: 161-take-the-rule-for-the-page-head-out-of-the-front
type: code
size: S
state: ready
blocked_by: []
touches:
needs_pedro:
place: C-cloud
model:
done_when: the front record is made again from a commit with KS-NAME in it, the rule with where html is out of tests/front/known.json, and npm run front is green
claim:
---

# Take the rule for the page head out of the front proof (from KS-NAME)

The rule hides the line of title, language and metas from `npm run front` in each state, because the format of a rule holds no text. Until then the test of the name in `tests/literals.test.ts` pins that line. Do it when the record is made again for another reason; do not make it again for this alone.

Section: Carried
