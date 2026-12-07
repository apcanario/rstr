import re, random, base64, pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path('/home/claude/mock')
ICONS = ROOT / 'node_modules/@material-symbols/svg-400/sharp'
NR = ROOT / 'node_modules/@fontsource/newsreader/files'
REPOS = pathlib.Path('/home/claude/repos')
OUT = ROOT / 'out'
OUT.mkdir(exist_ok=True)


def ic(name, size=20):
    s = (ICONS / f'{name}.svg').read_text()
    d = re.search(r'<path d="([^"]+)"', s).group(1)
    return f'<svg class="ic" width="{size}" height="{size}" viewBox="0 -960 960 960"><path fill="currentColor" d="{d}"/></svg>'


def b64(p):
    return base64.b64encode(pathlib.Path(p).read_bytes()).decode()


def img(p):
    return f'data:image/jpeg;base64,{b64(p)}'


CSS = f"""
@font-face{{font-family:Anton;src:url(data:font/woff2;base64,{b64(ROOT/'node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2')})}}
@font-face{{font-family:Newsreader;font-weight:400;src:url(data:font/woff2;base64,{b64(NR/'newsreader-latin-400-normal.woff2')})}}
@font-face{{font-family:Newsreader;font-weight:500;src:url(data:font/woff2;base64,{b64(NR/'newsreader-latin-500-normal.woff2')})}}
:root{{--ink:#0b0b0b;--paper:#F1E9DA;--pist:#B6DB3F;--salm:#FF8F80;--viol:#A98BF0;--sky:#5AA7F2;--red:#F2503F;--must:#FFC233;--mint:#3FD0AC}}
*{{box-sizing:border-box;margin:0;padding:0;min-width:0;min-height:0}}
html,body{{width:360px;height:800px;overflow:hidden;background:var(--paper)}}
body{{font:400 14px/1.15 Newsreader,serif;color:var(--paper);display:flex;flex-direction:column;gap:2px}}
.r{{display:grid;gap:2px;background:var(--paper)}}
.c{{background:var(--ink);color:var(--paper);display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;overflow:hidden;position:relative}}
.h{{background:var(--c);color:var(--ink)}}
.on{{background:var(--paper);color:var(--ink)}}
.a{{font-family:Anton,sans-serif;text-transform:uppercase;line-height:.92;letter-spacing:.005em}}
.col{{flex-direction:column;align-items:flex-start;justify-content:center;gap:5px}}
.ic{{flex:none;display:block}}
.sub{{font-size:14px}}
.dim{{opacity:.55}}
.hatch{{background:repeating-linear-gradient(135deg,var(--c) 0 5px,var(--ink) 5px 11px);color:var(--paper)}}
.tabs .c{{flex-direction:column;gap:3px}}
.tabs .a{{font-size:13px;letter-spacing:.03em}}
.lane{{background:var(--ink);position:relative;overflow:hidden}}
.lane i{{position:absolute;background:var(--c);display:block}}
.lane .bar{{position:absolute;top:0;bottom:0;width:0;border-left:1px dashed var(--paper);opacity:.35}}
.lane .ph{{position:absolute;top:0;bottom:0;width:2px;background:var(--paper)}}
"""


def page(body):
    return f'<!doctype html><meta charset="utf-8"><style>{CSS}</style><body>{body}</body>'


# ---------- shared grv pieces ----------
def grv_header():
    return f"""<div class="r" style="grid-template-columns:1.25fr 1fr 1fr 1.25fr;height:50px">
<div class="c a" style="font-size:17px">{ic('add',18)}New jam</div>
<div class="c a" style="font-size:17px">Songs</div>
<div class="c a on" style="font-size:17px">Simple</div>
<div class="c a" style="font-size:17px">Advanced</div></div>"""


def grv_footer(active, bar, beat=1):
    secs = [('A', 'Intro'), ('B', 'Playing'), ('C', 'Break'), ('D', 'Outro')]
    s = ''.join(
        f'<div class="c col {"h" if k=="B" else ""}" style="--c:var(--pist);align-items:center;gap:2px"><span class="a" style="font-size:30px">{k}</span><span class="sub" style="font-size:13px">{v}</span></div>'
        for k, v in secs)
    beats = ''.join(f'<b style="width:11px;height:11px;display:block;{"background:var(--paper)" if i<=beat else "outline:1.5px solid var(--paper);outline-offset:-1.5px"}"></b>' for i in range(4))
    tabs = [('Play', 'grid_view'), ('Chords', 'piano'), ('Drums', 'album'), ('Bass', 'graphic_eq'),
            ('Synth', 'waves'), ('Layer 1', 'layers'), ('Layer 2', 'stacks'), ('Mix', 'tune')]
    t = ''.join(f'<div class="c {"on" if n==active else ""}">{ic(i,20)}<span class="a">{n}</span></div>' for n, i in tabs)
    return f"""<div class="r" style="grid-template-columns:repeat(4,1fr);height:62px">{s}</div>
<div class="r" style="grid-template-columns:62px 1fr 1fr 1.1fr 62px;height:56px">
<div class="c h" style="--c:var(--red)"><b style="width:20px;height:20px;background:var(--ink);display:block"></b></div>
<div class="c" style="gap:7px"><span class="a" style="font-size:28px">122</span><span class="sub" style="font-size:13px">bpm</span></div>
<div class="c" style="gap:7px"><span class="a" style="font-size:28px">{bar}</span><span class="sub" style="font-size:13px">bar</span></div>
<div class="c" style="gap:5px">{beats}</div>
<div class="c" style="color:var(--red)"><b style="width:22px;height:22px;border-radius:50%;border:2.5px solid var(--red);display:block"></b></div></div>
<div class="r tabs" style="grid-template-columns:repeat(4,1fr);grid-auto-rows:50px">{t}</div>"""


def lane(kind, var, ph=0.89):
    random.seed(kind)
    out = ''.join(f'<span class="bar" style="left:{p}%"></span>' for p in (25, 50, 75))
    st = lambda l, t, w, h, o=1: f'<i style="left:{l}%;top:{t}%;width:{w}%;height:{h}%;opacity:{o}"></i>'
    if kind == 'drums':
        for i in range(16):
            x = i * 6.25 + .6
            if i % 4 == 0: out += st(x, 68, 2.2, 22)
            if i % 8 == 4: out += st(x, 40, 2.2, 22)
            if i % 2 == 1 or i % 4 == 0: out += st(x, 12, 1.6, 20) if i not in (5, 9, 13) else ''
    elif kind == 'bass':
        for i in (2, 6, 10, 14):
            out += st(i * 6.25, 40, 9, 22)
    elif kind == 'synth':
        for i in (0, 3, 6, 11, 14):
            for r in range(5):
                out += st(i * 6.25 + .5, 12 + r * 16, 8, 9)
    elif kind == 'lead':
        for i, r in ((0, 4), (1, 3), (3, 4), (7, 3), (10, 1), (11, 3)):
            out += st(i * 6.25 + .5, 6 + r * 19, 5.5, 17)
    elif kind == 'pad':
        for r in range(4):
            out += st(0, 13 + r * 21, 100, 9)
    elif kind == 'hook':
        for i, r in ((2, 0), (0, 4), (6, 4), (12, 0), (17, 4), (19, 0)):
            out += st(i * 4.17 + .5, 8 + r * 19, 4.6, 20)
    out += f'<span class="ph" style="left:{ph*100}%"></span>'
    return f'<div class="lane" style="--c:var(--{var})">{out}</div>'


# ---------- grv Play ----------
def grv_play():
    tracks = [('Drums', 'Shuffle', 'album', 'salm', 'drums'), ('Bass', 'Offbeat', 'graphic_eq', 'mint', 'bass'),
              ('Synth', 'Stabs', 'waves', 'sky', 'synth'), ('Layer 1', 'Lead', 'layers', 'viol', 'lead'),
              ('Layer 2', 'Pad', 'stacks', 'must', 'pad')]
    rows = ''.join(f"""<div class="r" style="grid-template-columns:132px 1fr;flex:1">
<div class="c h col" style="--c:var(--{v});padding:0 12px"><span style="display:flex;gap:7px;align-items:center">{ic(i,22)}<span class="a" style="font-size:27px">{n}</span></span><span class="sub">{s}</span></div>{lane(k,v)}</div>"""
                   for n, s, i, v, k in tracks)
    bars = ''.join('<b style="width:9px;height:26px;background:var(--ink);display:block"></b>' for _ in range(4))
    body = grv_header() + f"""
<div class="r" style="grid-template-columns:50px 50px 1fr 50px;height:62px">
<div class="c">{ic('casino',24)}</div><div class="c">{ic('chevron_left',26)}</div>
<div class="c h a" style="--c:var(--red);font-size:36px;justify-content:flex-start;padding-left:14px">Deep house</div>
<div class="c">{ic('chevron_right',26)}</div></div>
<div style="flex:1;display:flex;flex-direction:column;gap:2px">{rows}</div>
<div class="r" style="grid-template-columns:1fr 108px;height:60px">
<div class="c h" style="--c:var(--must);justify-content:space-between;padding:0 14px">{ic('keyboard_double_arrow_down',26)}<span class="a" style="font-size:40px;letter-spacing:.16em">Drop</span><span style="display:flex;gap:4px">{bars}</span></div>
<div class="c col" style="padding:0 12px"><span style="display:flex;gap:6px;align-items:center">{ic('all_inclusive',18)}<span class="a" style="font-size:19px">Morph</span></span><span class="sub">Off</span></div></div>
""" + grv_footer('Play', '3.4', 3)
    return page(body)


# ---------- grv Layer 1 ----------
def knob(val, label, var):
    import math
    a0, sweep, r = 135, 270, 34
    def pt(a):
        return 50 + r * math.cos(math.radians(a)), 50 + r * math.sin(math.radians(a))
    def arc(a1, a2):
        x1, y1 = pt(a1); x2, y2 = pt(a2)
        return f'M{x1:.2f} {y1:.2f}A{r} {r} 0 {1 if a2-a1>180 else 0} 1 {x2:.2f} {y2:.2f}'
    av = a0 + sweep * val / 100
    return f"""<div class="c col" style="align-items:center;gap:0">
<svg width="96" height="84" viewBox="0 4 100 88"><path d="{arc(a0,a0+sweep)}" fill="none" stroke="var(--paper)" stroke-width="2"/>
<path d="{arc(a0,av)}" fill="none" stroke="var(--{var})" stroke-width="11"/>
<text x="50" y="60" text-anchor="middle" font-family="Anton" font-size="26" fill="var(--paper)">{val}</text></svg>
<span class="a" style="font-size:15px;letter-spacing:.04em;margin-top:-4px">{label}</span></div>"""


def grv_layer():
    r1 = ''.join(f'<div class="c a {cls}" style="--c:var(--viol);font-size:17px">{n}</div>' for n, cls in
                 (('Lead', 'h'), ('Arp', ''), ('Pad', ''), ('Drone', ''), ('On', 'h')))
    r2 = ''.join(f'<div class="c {cls}" style="--c:var(--viol);font-size:15.5px">{n}</div>' for n, cls in
                 (('Hook', 'h'), ('Phrase', ''), ('Roll', ''), ('Drift', ''), ('Pulse', '')))
    dots = 'radial-gradient(var(--paper) 1px,transparent 1.4px) 0 0/30px 22px'
    body = grv_header() + f"""
<div class="r" style="grid-template-columns:repeat(5,1fr);height:48px">{r1}</div>
<div class="r" style="grid-template-columns:repeat(5,1fr);height:44px">{r2}</div>
<div style="height:62px;display:flex">{lane('hook','viol',.54).replace('class="lane"','class="lane" style="flex:1;--c:var(--viol)"',1)}</div>
<div class="r" style="grid-template-columns:1fr 1fr;grid-auto-rows:1fr;flex:1">
{knob(36,'Busy','viol')}{knob(25,'Evolve','must')}{knob(81,'Bright','salm')}{knob(83,'Space','mint')}</div>
<div class="r" style="grid-template-columns:.8fr 1.1fr .9fr 1fr;height:46px">
<div class="c" style="font-size:15.5px"><span class="dim" style="display:flex;gap:6px;align-items:center">{ic('undo',17)}Back</span></div>
<div class="c h" style="--c:var(--viol);font-size:15.5px">{ic('casino',17)}New idea</div>
<div class="c h" style="--c:var(--viol);font-size:15.5px">{ic('repeat',17)}Echo</div>
<div class="c" style="font-size:15.5px">{ic('cyclone',17)}Phaser</div></div>
<div class="c" style="height:84px;background:{dots},var(--ink)">
<span class="a" style="position:absolute;left:12px;top:10px;font-size:14px;letter-spacing:.04em">Edge</span>
<span class="a" style="position:absolute;left:12px;bottom:10px;font-size:14px;letter-spacing:.04em">Tone</span>
<span class="a" style="position:absolute;right:12px;top:10px;font-size:15px;color:var(--salm)">80 · 20</span>
<span style="position:absolute;left:0;right:0;top:50px;height:2px;background:var(--salm)"></span>
<span style="position:absolute;top:0;bottom:0;left:254px;width:2px;background:var(--salm)"></span>
<span style="position:absolute;left:233px;top:29px;width:44px;height:44px;background:var(--salm)"></span></div>
""" + grv_footer('Layer 1', '5.3', 2)
    return page(body)


# ---------- rstr ----------
def rstr_header(adv):
    return f"""<div class="r" style="grid-template-columns:70px 1fr 62px 96px;height:50px">
<div class="c a" style="font-size:24px;text-transform:lowercase;letter-spacing:.04em">rstr</div>
<div class="c" style="font-size:15px;letter-spacing:.04em">#0000-000C</div>
<div class="c" style="font-size:15px">{ic('bookmarks',18)}0</div>
<div class="c a {'on' if adv else ''}" style="font-size:16px">Advanced</div></div>"""


def rstr_stage(poster, h):
    return f"""<div class="c" style="height:{h}px"><img src="{img(poster)}" style="height:{h-22}px;aspect-ratio:3/4;display:block;outline:2px solid var(--paper)">
<span style="position:absolute;right:8px;bottom:8px;display:flex">{ic('open_in_full',18)}</span></div>
<div class="r" style="grid-template-columns:repeat(4,1fr);height:42px">
<div class="c a" style="font-size:17px">1:1</div><div class="c a on" style="font-size:17px">3:4</div><div class="c a" style="font-size:17px">9:16</div><div class="c a" style="font-size:17px">A</div></div>"""


def rstr_locks(vals):
    return '<div class="r" style="grid-template-columns:repeat(4,1fr);height:52px">' + ''.join(
        f'<div class="c col" style="padding:0 8px;gap:4px"><span style="display:flex;gap:5px;align-items:center">{ic("lock_open",14)}<span class="a" style="font-size:15px;letter-spacing:.03em">{k}</span></span><span style="font-size:{11 if len(v)>10 else 12.5}px">{v}</span></div>'
        for k, v in vals) + '</div>'


def rstr_actions():
    return f"""<div class="r" style="grid-template-columns:58px 1fr 58px 58px;height:58px">
<div class="c">{ic('undo',24)}</div>
<div class="c h" style="--c:var(--red);gap:10px">{ic('shuffle',26)}<span class="a" style="font-size:32px;letter-spacing:.12em">Shuffle</span></div>
<div class="c">{ic('bookmark_add',24)}</div><div class="c">{ic('download',24)}</div></div>"""


def rstr_tabs(tabs, active):
    t = ''.join(f'<div class="c {"on" if n==active else ""}">{ic(i,20)}<span class="a" style="font-size:{12 if len(tabs)>4 else 13}px">{n}</span></div>' for n, i in tabs)
    return f'<div class="r tabs" style="grid-template-columns:repeat({len(tabs)},1fr);height:54px">{t}</div>'


def rstr_style():
    S = REPOS / 'rstr/portfolio/shots'
    tiles = [('Swiss', 'Grid, one accent', 'poster-swiss.jpg', 'pist', True),
             ('Postmodern', 'Tilt, pattern, shadow', 'poster-icecream.jpg', 'salm', False),
             ('Brutalist', 'Heavy type, hard rules', 'poster-brutalist-grunge.jpg', 'must', False),
             ('Vaporwave', 'Sun, grid, chrome', 'poster-vaporwave.jpg', 'viol', False)]
    def tile(n, s, p, v, sel):
        box = ''
        return f"""<div class="c {'on' if sel else ''}" style="justify-content:flex-start;padding:0 9px;gap:9px">
<img src="{img(S/p)}" style="height:56px;aspect-ratio:3/4;outline:2px solid var(--{'ink' if sel else 'paper'});display:block">
<span style="display:flex;flex-direction:column;gap:4px"><span class="a" style="font-size:22px">{n}</span><span style="font-size:11.5px">{s}</span></span>{box}</div>"""
    body = rstr_header(False) + rstr_stage(S / 'poster-swiss.jpg', 300) + rstr_locks(
        [('Layout', 'Vertical'), ('Colour', 'Night'), ('Graphic', 'Topo'), ('Type', 'Hanken Grotesk')]) + f"""
<div class="r" style="grid-template-columns:1fr 1fr;grid-auto-rows:1fr;flex:1">{''.join(tile(*t) for t in tiles)}</div>
""" + rstr_actions() + rstr_tabs([('Style', 'dashboard'), ('Text', 'text_fields'), ('Look', 'contrast'), ('Photo', 'image')], 'Style')
    return page(body)


def rstr_colour():
    S = REPOS / 'rstr/portfolio/shots'
    sw = [('Ground', '#EFE9FF', 'ink'), ('Ink', '#1A0A4A', 'paper'), ('Accent', '#FF2E97', 'ink'),
          ('Window', '#FFFFFF', 'ink'), ('Window ink', '#1B0B36', 'paper')]
    sws = ''.join(f'<div class="c" style="background:{c};color:var(--{t});align-items:flex-end;justify-content:flex-start;padding:7px"><span class="a" style="font-size:{11 if len(n)>8 else 12.5}px;letter-spacing:.03em">{n}</span></div>' for n, c, t in sw)
    body = rstr_header(True) + rstr_stage(S / 'poster-vaporwave.jpg', 300) + rstr_locks(
        [('Layout', 'Tunnel'), ('Colour', 'Night'), ('Graphic', 'Stars'), ('Type', 'Audiowide')]) + f"""
<div class="r" style="grid-template-columns:92px 50px 1fr 50px;height:50px">
<div class="c a" style="font-size:15px;letter-spacing:.06em">Palette</div><div class="c">{ic('chevron_left',24)}</div>
<div class="c a" style="font-size:24px">Night</div><div class="c">{ic('chevron_right',24)}</div></div>
<div class="r" style="grid-template-columns:repeat(5,1fr);flex:1">{sws}</div>
<div class="r" style="grid-template-columns:76px 1fr 96px;height:48px">
<div class="c a" style="font-size:15px"><span class="dim">Reset</span></div>
<div class="c" style="font-size:14.5px">Tap a colour to change it</div>
<div class="c a" style="font-size:15px">{ic('refresh',17)}Colour</div></div>
""" + rstr_actions() + rstr_tabs([('Style', 'dashboard'), ('Layout', 'grid_view'), ('Graphic', 'category'), ('Type', 'title'),
                                   ('Colour', 'palette'), ('Text', 'text_fields'), ('Photo', 'image')], 'Colour')
    return page(body)


SCREENS = {'rstr-style-signature': rstr_style, 'rstr-colour-signature': rstr_colour}

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 360, 'height': 800}, device_scale_factor=2)
    for name, fn in SCREENS.items():
        html = fn()
        (OUT / f'{name}.html').write_text(html)
        pg.set_content(html)
        pg.evaluate('document.fonts.ready')
        pg.wait_for_timeout(200)
        over = pg.evaluate("[...document.querySelectorAll('.c')].filter(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1).map(e=>e.textContent.trim().slice(0,20))")
        print(name, 'overflow:', over)
        pg.screenshot(path=str(OUT / f'{name}.jpg'), type='jpeg', quality=93)
    b.close()
