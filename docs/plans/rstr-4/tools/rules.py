# After quick.mjs: each case of behaviour that differs from the record becomes one rule of tests/front/known.json, cut to the lines that differ.
# The reasons are written by hand: W, by a word in the name of the case; a case with no reason stops it. python3 docs/plans/rstr-4/tools/rules.py
import json, re
W = {'More of': 'item 149 (3): the first control of the row that opened has the focus',
     'Logo, Photo': 'item 149 (3): the first control of the page that came has the focus',
     'New colours on': 'item 149 (3): the button stays under the Enter key, so the second Enter makes new colours too'}
blocks = lambda t: {c.split('\n')[0]: c.rstrip('\n') for c in re.split(r'\n(?=## )', t.strip('\n'))}
was, now, rules = blocks(open('tests/front/record/behaviour.txt').read()), blocks(open('/tmp/now.txt').read()), []
for k in was:
    a, b = was[k].split('\n'), now[k].split('\n')
    if a == b: continue
    i = next(i for i in range(len(a)) if a[i] != b[i]); j = 0
    while a[-1 - j] == b[-1 - j] and j < min(len(a), len(b)) - i - 1: j += 1
    i, j = max(0, i - 1), max(0, j - 1); x, y = '\n'.join(a[i:len(a) - j]), '\n'.join(b[i:len(b) - j])
    assert was[k].count(x) == 1, k
    rules.append({'case': k[3:], 'was': x, 'now': y, 'why': next(v for n, v in W.items() if n in k)})
open('tests/front/known.json', 'w').write('{ "names": {},\n  "looks": [],\n  "words": [\n    ' + ',\n    '.join(json.dumps(r, ensure_ascii=False) for r in rules) + '\n  ] }\n')
print(len(rules), 'rules')
