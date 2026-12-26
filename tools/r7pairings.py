"""tools/r7pairings.py: the pairing each R7 Glitch case drew, written to tests/fixtures/finish-r7.json (review R21 S7).

R21's longer pairing lists send the type seed of some of R7's Glitch cases (finishcases.r7_cases) to another pairing,
so the smoke run's comparison with the R7 build pins each case's pick.pairing to the pairing that build drew. This
reads it from a build of commit 336ad3e (the last before R21, whose Glitch pixels matched R7's on all cases), in a page
with the core fonts only, as the smoke run's Glitch comparison draws:

  git worktree add /tmp/wt336 336ad3e && ln -s $PWD/node_modules /tmp/wt336/node_modules
  (cd /tmp/wt336 && npx vite build)
  python3 tools/r7pairings.py /tmp/wt336/dist
"""
import json, os, sys
from common import ROOT, browser, open_app, served
from finishcases import r7_cases
import fontcheck

FIX = os.path.join(ROOT, 'tests', 'fixtures', 'finish-r7.json')

with served(sys.argv[1]) as url, browser() as b:
    ctx = b.new_context(viewport={'width': 412, 'height': 915})
    fontcheck.hide_bundle(ctx)
    for h in (fontcheck.CSS_HOST, fontcheck.FILE_HOST):
        ctx.route(h + '/**', lambda r: r.abort())
    pg, _ = open_app(b, url, ctx=ctx)
    pairs = [pg.evaluate('(s) => window.__rstr.solve(s).pairing', spec) for spec in r7_cases(pg, ['glitch'], kept=True)]
d = json.load(open(FIX, encoding='utf8'))
d['glitchPairings'] = pairs
d['glitchPairingsSource'] = 'tools/r7pairings.py on a build of 336ad3e, core fonts only (review R21 S7), 28 Nov 2026'
json.dump(d, open(FIX, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
print(f'{len(pairs)} cases: {sorted(set(pairs))}')
