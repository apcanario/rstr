"""Review R24 M5: record the pixel hashes of R7's Swiss Glitch cases on this build, as smoke.py's R19 check draws them
(the core fonts only, the lists as before R22, each case pinned to the pairing R7 drew), into
tests/fixtures/finish-r7.json as `glitchSwissR24`. R24 changed every Swiss Scene, so the R7 build's Swiss pixels cannot
be drawn again; the Glitch code (src/engine/finish.ts) is unchanged since R7, and from R24 on smoke.py compares the
Swiss cases with this baseline. Run once, on a build whose Swiss Scenes are settled:

    npm run build && python3 tools/glitchbase.py
"""
import json, os
from common import ROOT, browser, open_app, served
from finishcases import r7_cases
import fontcheck

FIX = os.path.join(ROOT, 'tests', 'fixtures', 'finish-r7.json')


def swiss_glitch_hashes(b, url, base7):
    """The Swiss Glitch cases of R7's finish tests as smoke.py draws them: (indices, hashes)."""
    gctx = b.new_context(viewport={'width': 412, 'height': 915})
    fontcheck.hide_bundle(gctx)
    for h in (fontcheck.CSS_HOST, fontcheck.FILE_HOST):
        gctx.route(h + '/**', lambda r: r.abort())
    gpg, _ = open_app(b, url, ctx=gctx)
    gpg.evaluate('() => window.__rstr.graphic.before22(true)')
    gcases = r7_cases(gpg, ['glitch'])
    for spec, pid in zip(gcases, base7.get('glitchPairings', [])):
        spec['pick']['pairing'] = pid
        # R25: the Swiss cases in Zurich (smoke.py draws them so)
        if spec['style'] == 'swiss':
            spec['pick']['dialect'] = 'zurich'
    idx = [i for i, spec in enumerate(gcases) if spec['style'] == 'swiss']
    hashes = [gpg.evaluate('(s) => window.__rstr.pixels(s)', gcases[i]) for i in idx]
    gctx.close()
    return idx, hashes


if __name__ == '__main__':
    base7 = json.load(open(FIX))
    with served() as url, browser() as b:
        idx, hashes = swiss_glitch_hashes(b, url, base7)
    base7['glitchSwissR24'] = {'cases': idx, 'hashes': hashes}
    # the fixture's own form: compact, no trailing newline, so only the new key shows in the diff
    open(FIX, 'w').write(json.dumps(base7, separators=(',', ':'), ensure_ascii=False))
    print(f'wrote glitchSwissR24: {len(hashes)} Swiss Glitch cases')
