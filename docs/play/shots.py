"""The store pictures, from the built app: `npm run build`, then `python3 docs/play/shots.py [name ...]`. Look at each one before it goes in.
`python3 docs/play/shots.py icons` makes only the icon files and the feature graphic, from the one source `public/icon.svg`; it needs no build.
Needs the font bundle (`tools/fetch_fonts.py`), playwright for Python, and a Chromium (VERIFY_CHROMIUM, or playwright's own).
A state is a stored design: style, four seeds and words that name no real place or person. It says so when the app asks another host for anything."""
import base64, functools, http.server, io, json, os, re, sys, threading
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
# The frame is the same in all apps of the Kuro Suite, in units of a picture 1080 wide: the caption's baseline at 160, a circle at place 2 of 6, the screen of the app from 80 to 1000 and 320 to 1840
WIDE, HIGH, EDGE, TOP, ROUND = 1080, 1920, 80, 320, 24
SCREEN = (WIDE - 2 * EDGE, HIGH - TOP - EDGE)
# the width of the picture, and the scale of the phone: the app is shown in the shape of SCREEN, so nothing is cut or stretched
SIZES = {"phone": (1080, 2), "tablet-7": (1296, 2), "tablet-10": (1620, 2)}
FONT = ROOT / "public/fonts/gf/dm-sans-800-normal-latin.woff2"  # @fontsource/dm-sans, in the font bundle

# The keys of a new design (`drawsNow`, src/engine/proof.ts): without them the app draws it as one that somebody kept from before
NOW = ["draw.layout", "draw.paper"]
SECOND = {"destijl": ["destijl.layout", "destijl.colour", "destijl.type", "destijl.graphic", "destijl.count"], "vapor": ["vapor.layout", "vapor.colour", "vapor.type", "vapor.photo"]}


def spec(style, seeds, title, sub, fmt="3:4", mode="light", finish="clean", photo=None, mood=None, **pick):
    say = lambda i, level, v: {"id": f"t{i}", "level": level, "v": v, "on": True, "pos": None}
    data = [{"k": "Where", "v": "Room 2"}, {"k": "When", "v": "14 March"}, {"k": "Doors", "v": "19:30"}]
    picks = {k: None for k in ("palette", "colours", "pairing", "motif", "layout", "dialect", "elements", "mood", "energy")} | {"mood": mood} | pick
    return {"v": 4, "style": style, "format": fmt, "mode": mode, "finish": finish, "marks": "off", "seeds": dict(zip(("layout", "colour", "graphic", "type"), seeds)),
            "pick": picks, "photo": photo, "params": dict.fromkeys(NOW + SECOND.get(style, []), 2), "text": [say(1, "headline", title), say(2, "subhead", sub), say(3, "data", data), say(4, "caption", "Free entry")]}


SWISS = spec("swiss", (5, 2, 9, 1), "Night garden", "Six short films")
BRUTAL = spec("brutal", (1116, 575, 130, 42), "Second wind", "A run before breakfast")
POSTMODERN = spec("pomo", (2079, 786, 183, 55), "Second wind", "A run before breakfast")
VAPOR = spec("vapor", (3074, 1084, 253, 75), "Night garden", "Six short films")
TILES = spec("tiles", (4000, 1202, 289, 81), "Second wind", "A run before breakfast")
STIJL = spec("destijl", (6037, 1893, 446, 128), "Paper moon", "A small book fair")
KEPT = [SWISS, BRUTAL, POSTMODERN, VAPOR, TILES, STIJL]
# name, size, design, Advanced or not, what to tap after the start (the words on the buttons), the caption: words of listing.md or of the app
SHOTS = [
    ("1-swiss", "phone", SWISS, False, [], "Pick a mood"), ("2-brutalist", "phone", BRUTAL, False, ["Colour"], "New palettes"), ("3-postmodern", "phone", POSTMODERN, False, ["Look"], "Print finishes"),
    ("4-text", "phone", VAPOR, False, ["Text"], "Type your words"), ("5-advanced", "phone", TILES, True, [], "Seven styles"), ("6-kept", "phone", STIJL, False, ["Kept"], "Keep what you like"),
    ("7-export", "phone", STIJL, False, ["Export"], "Take it out"),
    ("1-postmodern", "tablet-7", POSTMODERN, False, [], "Pick a mood"), ("2-tiles", "tablet-7", TILES, False, ["Colour"], "New palettes"),
    ("1-brutalist", "tablet-10", BRUTAL, False, [], "Pick a mood"), ("2-swiss", "tablet-10", SWISS, True, [], "Seven styles"),
]

ICON = ROOT / "public/icon.svg"  # the one source: never change a PNG by hand
ICONS = [("public/favicon-48.png", 48), ("public/apple-touch-icon.png", 180), ("docs/play/icon-512.png", 512)]  # the square form: the phone and Play cut the corners themselves


def main(want):
    known = ["icons"] + [f"{s[1]}/{s[0]}" for s in SHOTS]
    if lost := [w for w in want if not any(w in k for k in known)]:
        raise SystemExit(f"no picture has the name {', '.join(lost)}; there are: {', '.join(known)}")
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    handler = functools.partial(Quiet, directory=str(ROOT / "dist"))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    home, bad = f"http://127.0.0.1:{server.server_port}/", []
    with sync_playwright() as p:
        browser = p.chromium.launch(**({"executable_path": os.environ["VERIFY_CHROMIUM"]} if os.environ.get("VERIFY_CHROMIUM") else {}))
        for name, size, design, advanced, taps, words in SHOTS:
            if want and not any(w in f"{size}/{name}" for w in want):
                continue
            width, k = SIZES[size]
            w, h = (round(n * width / WIDE / k) for n in SCREEN)
            ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=k, has_touch=True, service_workers="block")
            page = ctx.new_page()
            page.on("pageerror", lambda e: bad.append(str(e)))
            page.on("request", lambda r: None if r.url.startswith((home, "blob:", "data:")) else bad.append(r.url))
            state = {"v": 1, "spec": design, "back": [], "kept": KEPT, "locks": dict.fromkeys(("layout", "colour", "graphic", "type"), False), "advanced": advanced}
            page.add_init_script(f"if(!localStorage.getItem('rstr.app.v1'))localStorage.setItem('rstr.app.v1',{json.dumps(json.dumps(state))})")
            page.goto(home)
            page.wait_for_timeout(4000)
            for t in taps:
                page.get_by_role("button", name=t).or_(page.get_by_role("tab", name=t)).last.tap()
                page.wait_for_timeout(1500)
            (HERE / size).mkdir(exist_ok=True)
            frame(browser, page.screenshot(), words, width, HERE / size / f"{name}.png")
            print(f"{size}/{name}.png")
            ctx.close()
        if not want or "icons" in want:
            icons(browser)
            feature(browser)
        browser.close()
    server.shutdown()
    for b in bad:
        print("LOOK:", b)
    return 1 if bad else 0


def icons(browser):
    for name, size in ICONS:
        page = browser.new_page(viewport={"width": size, "height": size})
        page.set_content(f"<style>*{{margin:0}}svg{{display:block;width:{size}px;height:{size}px}}</style>{ICON.read_text()}")
        shot = page.screenshot()
        if size == 512:  # Play asks for 32 bits: with an alpha that hides nothing
            Image.open(io.BytesIO(shot)).convert("RGBA").save(ROOT / name, optimize=True)
        else:
            (ROOT / name).write_bytes(shot)
        page.close()
        print(name)


def drawing():
    """The parts of the icon: its ground, its word and the colour of its circle."""
    svg = ICON.read_text()
    return re.search(r'<rect [^>]*fill="([^"]+)"', svg)[1], re.search(r"<path [^>]*/>", svg)[0], re.search(r'<circle [^>]*fill="([^"]+)"', svg)[1]


def draw(browser, width, height, inside, path):
    page = browser.new_page(viewport={"width": width, "height": height})
    page.set_content(f'<style>*{{margin:0}}svg{{display:block}}</style>{inside}')
    page.evaluate("Promise.all([document.fonts.ready, ...[...document.querySelectorAll('image')].map(i => i.decode())])")
    wide = page.evaluate("(() => { const t = document.querySelector('text'); return t ? t.getComputedTextLength() : 0; })()")
    if wide > SCREEN[0]:
        raise SystemExit(f"{path}: the caption is {wide:.0f} wide, {SCREEN[0]} fit")
    page.screenshot(path=path)
    page.close()


def frame(browser, shot, words, width, path):
    ground, _, circle = drawing()
    uri = lambda kind, b: f"data:{kind};base64," + base64.b64encode(b).decode()
    height, (w, h) = width * HIGH // WIDE, SCREEN
    draw(browser, width, height, f"""<style>@font-face{{font-family:Caption;font-weight:800;src:url({uri('font/woff2', FONT.read_bytes())})}}</style>
<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {WIDE} {HIGH}"><rect width="{WIDE}" height="{HIGH}" fill="{ground}"/>
<text x="{EDGE}" y="160" fill="#fff" style="font:800 76px Caption">{words}</text><circle cx="284.4" cy="240" r="34" fill="{circle}"/>
<clipPath id="c"><rect x="{EDGE}" y="{TOP}" width="{w}" height="{h}" rx="{ROUND}"/></clipPath><image href="{uri('image/png', shot)}" x="{EDGE}" y="{TOP}" width="{w}" height="{h}" clip-path="url(#c)"/></svg>""", path)


def feature(browser):
    """The word and the circle of the icon, on its ground."""
    ground, word, circle = drawing()
    draw(browser, 1024, 500, f'<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500"><rect width="1024" height="500" fill="{ground}"/>'
         f'<g transform="translate(72 285) scale(6.3889) translate(-10 -58)">{word}</g><circle cx="268.4" cy="400" r="34" fill="{circle}"/></svg>', HERE / "feature-graphic-1024x500.png")
    print("docs/play/feature-graphic-1024x500.png")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
