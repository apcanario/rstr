import sys,json
sys.path.insert(0,'tools')
from common import *; import fontcheck,keptpixels as K
from collections import Counter
want=json.load(open(K.HASHES))['hashes']; kept=[f['spec'] for f in json.load(open(K.FIXTURE))]
OFF='0,1,2,3,4,5,6,21,22,23,24,25,26,27,42,43,44,45,46,47,48,63,64,65,66,67,68,69,84,85,86,87,88,89,90,105,106,107,108,109,110,111,126,127,128,129,130,131,132,147,148,149,150,151,152,153,182,183,184,185'
OFF=[int(x) for x in OFF.split(',')]
args=sys.argv[1:]
with served('dist') as u, sync_playwright() as p:
    b=p.chromium.launch(args=BROWSER_ARGS+args); pg,_=open_app(b,u); fontcheck.preload(pg,lambda m:None)
    got=K.hashes(pg); off=[i for i,h in got if h!=want[i]]
    print('RESULT',args,'differ',len(off),'first 60 the same as the runner\'s:',off[:60]==OFF, off[:8], {i:h for i,h in got if i in (0,182)},flush=True); b.close()
