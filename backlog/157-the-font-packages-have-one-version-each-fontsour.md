---
id: 157-the-font-packages-have-one-version-each-fontsour
type: code
size: S
state: done
blocked_by: []
touches: tools/fontsource.py, tests/fonts.test.ts
needs_pedro:
place: C-cloud
model: any
done_when: a fresh clone fetches the fonts and builds, the files are the ones of the last good run, and the check gate is green
claim:
closed: 2026-12-25
---

# The font packages have one version each (Fontsource 6.0.0 stopped each check and deploy)

Found on 25 Dec 2026: the deploy of pull request 32 failed on all eight test machines. The fetch took the newest version of each package, and Fontsource 6.0.0 has no metadata.json.

Done on 25 Dec 2026: each of the 120 packages has its version and the registry's sum in PINS (tools/fontsource.py), those of the last good run (5.3.1 and 5.3.2). A move to 6.x is a row of its own: another layout of the package.

Section: Carried
