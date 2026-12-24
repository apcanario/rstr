# known.json from now.txt (a run of all cases): each hunk of a case that differs is a rule, with the reason of its kind. An unknown kind stops it.
import json, difflib, re, sys
import os
O=os.environ.get('OUT','/tmp')+'/'; R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../../tests/front/')
b=lambda t:{c.split('\n')[0][3:]:c.rstrip('\n') for c in re.split(r'\n(?=## )', t.strip('\n'))}
was=b(open(R+'record/behaviour.txt').read().strip('\n')); now=b(open(O+'now.txt').read())
W=dict(
 back='item 146: the last step back puts Back off, and the focus goes to Shuffle beside it and not to the page',
 text='item 146: after Done, Remove, Up and Down the focus stays beside the button that went. The page of the panel goes with the row that moves',
 calm='item 145: a second tap at the same place, half a second after Close, a kept picture, Up or Down, is not for what came there. The same arrow, when it stays under the finger, is heard',
 words='item 144: the words that Data cuts come back when the level goes on',
 pair='item 144: a letter of a fourth pair is not taken, for a poster draws three. The step of Back that it made is gone too',
 kept='item 139, Pedro 24 Dec 2026: a bin beside Close, with it a tap deletes. A stop of the Tab key more; a double tap is one deletion; the next picture has the focus. A deletion is written down for another tab (item 143)',
 pad='item 140, Pedro 24 Dec 2026: the focus point by a tap, a drag (one step back) and the arrow keys, on the touch pad of the library',
 mark='item 141, proposal 3, decided by the conductor of the restructure run, Pedro can turn it round: a light line round the control that the keys are on, never after a tap',
 held='item 146: a held Enter is one tap',
 prnt='item 147: the formats chosen before Print come back with another size',
 hist='item 147: the step of the preview in the history goes at a new start, so the first way back works',
 names='item 147: a screen reader hears "Data" and the words of a kept design',
 photo='item 146: after Remove the focus goes to Add photo')
def why(case, old, new):
    t='\n'.join(old+new)
    if case.startswith('keys: the mark') or case=='names: the page': return 'mark'
    if 'kept-bin' in t: return 'kept'
    if case.startswith('kept:') or case=='names: Kept' or case.startswith('sheet: Tab in Kept'): return 'kept'
    if case.startswith('sheet: two taps') or case.startswith('text: Up two'): return 'calm'
    if case.startswith('text: the level goes'): return 'words'
    if case.startswith(('text: a fourth','text: four pairs')): return 'pair'
    if case.startswith('kept: two taps'): return 'calm'
    if case.startswith('text: two fields'): return 'back' if 'shuffle' in t else 'pair'
    if case.startswith('focus:') or 'photo-focus' in t: return 'pad'
    if case.startswith('keys: Enter held on Sh'): return 'back' if 'focus: back' in t else 'held'
    if case.startswith('export: Print'): return 'prnt'
    if case.startswith('start: a new start while'): return 'hist'
    if case.startswith('names:'): return 'names'
    if case.startswith('photo:'): return 'pad' if 'focus point' in t or 'Tiles' in case else 'photo'
    if case.startswith('text:') and '-> shuffle' not in t: return 'text'
    if '-> shuffle' in t or 'shuffle ->' in t: return 'back'
    if 'more=' in t: return 'text'
    sys.exit(f'no reason for {case}: {t[:300]}')
rules=[]
for k in was:
    if k not in now: sys.exit('no case now: '+k)
    a,c=was[k].split('\n'),now[k].split('\n')
    if a==c: continue
    name=k; hunks=[]
    for tag,i1,i2,j1,j2 in difflib.SequenceMatcher(None,a,c,autojunk=False).get_opcodes():
        if tag!='equal': hunks.append([i1,i2,j1,j2])
    # one rule for each hunk, with as much of what stands before it as makes it the only place; hunks that then touch are one
    def text(i1,i2): return '\n'.join(a[i1:i2])+'\n' if i2<len(a) else '\n'.join(a[i1:i2])
    def grow(h):
        i1,i2,j1,j2=h
        while i1==i2 or j1==j2 or was[k].count('\n'.join(a[i1:i2]))!=1:
            if i1==0: i2+=1; j2+=1
            else: i1-=1; j1-=1
        return [i1,i2,j1,j2]
    out=[]
    for h in map(grow,hunks):
        while out and h[0]<out[-1][1]+1:
            p=out.pop(); h=grow([min(p[0],h[0]),max(p[1],h[1]),min(p[2],h[2]),max(p[3],h[3])])
        out.append(h)
    def holds(hs):
        t=was[k]
        for i1,i2,j1,j2 in hs:
            w='\n'.join(a[i1:i2])
            if t.count(w)!=1: return False
            t=t.replace(w,'\n'.join(c[j1:j2]))
        return t==now[k]
    if not holds(out): out=[[out[0][0],out[-1][1],out[0][2],out[-1][3]]]; print('one rule for the whole of:',k)
    for i1,i2,j1,j2 in out:
        w,n='\n'.join(a[i1:i2]),'\n'.join(c[j1:j2])
        o=[l for l in a[i1:i2] if l not in c[j1:j2]]; m=[l for l in c[j1:j2] if l not in a[i1:i2]]
        rules.append(dict(case=name,was=w,now=n,why=W[why(k,o,m)]))
# they must give the record as it is now, one after the other, and each must change something
for k in was:
    t=was[k]
    for r in [r for r in rules if r['case']==k]: assert t.count(r['was'])==1,('two places',k,r['was'][:200])
    for r in rules:
        if r['case']==k: assert t.count(r['was'])==1; x=t.replace(r['was'],r['now']); assert x!=t,('no change',k,r); t=x
    assert t==now[k],('not the same',k)
S='(?:p390|low|desk)'
def L(states,where,what,why): return dict(states=states,where=where,what=what,why=why)
looks=[
 L(S+' kept.*','kept-bin.*|tree: button "Delete".*','place',W['kept']),
 L(S+' kept.*','-','picture',W['kept']+'. Nothing else of the picture is new (looked at)'),
 L('.*','kept=[0-9]+ says|tree: button "Kept design .*','text|place',W['names']),
 L('.*','(?:field|levelOf|more|addLevel|add|remove|layerOn)=.* says|tree: (?:button|textbox|switch) ".*Data.*','text|place',W['names']),
 L('p390 focus-shuffle','shuffle|shuffle says','outline-(?:color|offset|style|width)',W['mark']),
 L('p390 focus-shuffle','-','picture',W['mark']),
]
open(R+'known.json','w').write('{ "names": {},\n  "looks": [\n    '+',\n    '.join(json.dumps(r,ensure_ascii=False) for r in looks)+'],\n  "words": [\n    '+',\n    '.join(json.dumps(r,ensure_ascii=False) for r in rules)+'] }\n')
print(len(rules),'rules of words in',len({r['case'] for r in rules}),'cases;',len(looks),'of looks')
