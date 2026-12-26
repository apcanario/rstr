"""The store pictures, from the built app: `npm run build`, then `python3 docs/play/shots.py [name ...]`. Look at each one before it goes in.
`python3 docs/play/shots.py icons` makes only the icon files, from the one source `public/icon.svg`, and the feature graphic; it needs no build.
Needs the font bundle (`tools/fetch_fonts.py`), playwright for Python, and a Chromium (VERIFY_CHROMIUM, or playwright's own).
A state is a stored design: style, four seeds and words that name no real place or person. It says so when the app asks another host for anything."""
import base64, functools, http.server, json, os, re, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SIZES = {"phone": (432, 768, 2.5), "tablet-7": (648, 1152, 2), "tablet-10": (1280, 720, 2)}  # CSS size and scale: 9:16 or 16:9


def spec(style, seeds, title, sub, fmt="3:4", mode="light", finish="clean", photo=None, mood=None, **pick):
    say = lambda i, level, v: {"id": f"t{i}", "level": level, "v": v, "on": True, "pos": None}
    data = [{"k": "Where", "v": "Room 2"}, {"k": "When", "v": "14 March"}, {"k": "Doors", "v": "19:30"}]
    picks = {k: None for k in ("palette", "colours", "pairing", "motif", "layout", "dialect", "elements", "mood", "energy")} | {"mood": mood} | pick
    return {"v": 4, "style": style, "format": fmt, "mode": mode, "finish": finish, "marks": "off", "seeds": dict(zip(("layout", "colour", "graphic", "type"), seeds)),
            "pick": picks, "photo": photo, "params": {}, "text": [say(1, "headline", title), say(2, "subhead", sub), say(3, "data", data), say(4, "caption", "Free entry")]}


SWISS = spec("swiss", (5, 2, 9, 1), "Night garden", "Six short films")
BRUTAL = spec("brutal", (1116, 575, 130, 42), "Second wind", "A run before breakfast")
POSTMODERN = spec("pomo", (2079, 786, 183, 55), "Second wind", "A run before breakfast")
VAPOR = spec("vapor", (3074, 1084, 253, 75), "Night garden", "Six short films")
TILES = spec("tiles", (4000, 1202, 289, 81), "Second wind", "A run before breakfast")
STIJL = spec("destijl", (6037, 1893, 446, 128), "Paper moon", "A small book fair")
KEPT = [SWISS, BRUTAL, POSTMODERN, VAPOR, TILES, STIJL]
# name, size, design, Advanced or not, what to tap after the start (the words on the buttons)
SHOTS = [
    ("1-swiss", "phone", SWISS, False, []), ("2-brutalist", "phone", BRUTAL, False, ["Colour"]), ("3-postmodern", "phone", POSTMODERN, False, ["Look"]),
    ("4-text", "phone", VAPOR, False, ["Text"]), ("5-advanced", "phone", TILES, True, []), ("6-kept", "phone", STIJL, False, ["Kept"]), ("7-export", "phone", STIJL, False, ["Export"]),
    ("1-postmodern", "tablet-7", POSTMODERN, False, []), ("2-tiles", "tablet-7", TILES, False, ["Colour"]),
    ("1-brutalist", "tablet-10", BRUTAL, False, []), ("2-swiss", "tablet-10", SWISS, True, []),
]

ICON = ROOT / "public/icon.svg"  # the one source: never change a PNG by hand
ICONS = [("public/favicon-48.png", 48), ("public/apple-touch-icon.png", 180), ("docs/play/icon-512.png", 512)]  # the square form: the phone and Play cut the corners themselves
FEATURE = [("tablet-7/2-tiles.png", 1250, -110, -76), ("tablet-7/1-postmodern.png", 1250, -112, -110), ("phone/1-swiss.png", 2100, -362, -262)]  # picture, height, and where it is cut


def main(want):
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    handler = functools.partial(Quiet, directory=str(ROOT / "dist"))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    home, bad = f"http://127.0.0.1:{server.server_port}/", []
    with sync_playwright() as p:
        browser = p.chromium.launch(**({"executable_path": os.environ["VERIFY_CHROMIUM"]} if os.environ.get("VERIFY_CHROMIUM") else {}))
        for name, size, design, advanced, taps in SHOTS:
            if want and not any(w in f"{size}/{name}" for w in want):
                continue
            w, h, k = SIZES[size]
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
            page.screenshot(path=HERE / size / f"{name}.png")
            print(f"{size}/{name}.png")
            ctx.close()
        if not want or "icons" in want:
            icons(browser)
        if not want or "icons" in want or "feature" in want:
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
        page.screenshot(path=ROOT / name)
        page.close()
        print(name)


def feature(browser):
    """The icon, and three of the posters, cut from the pictures above. No words of ours but the one in the icon: Play shows the name beside it."""
    uri = lambda f: "data:image/png;base64," + base64.b64encode((HERE / f).read_bytes()).decode()
    part = lambda f, high, x, y: f'<i style="background:url({uri(f)}) {x}px {y}px/auto {high}px no-repeat"></i>'
    svg = ICON.read_text()
    ground = re.search(r'<rect [^>]*fill="([^"]+)"', svg)[1]  # the strip is higher than the icon: the icon's own ground above and below it
    page = browser.new_page(viewport={"width": 1024, "height": 500})
    page.set_content("<style>*{margin:0}body{display:flex;width:1024px;height:500px;background:" + ground + "}i,svg{display:block;width:256px;height:500px;flex:none}</style>"
                     + svg + part(*FEATURE[0]) + part(*FEATURE[1]) + part(*FEATURE[2]))
    page.wait_for_timeout(500)
    page.screenshot(path=HERE / "feature-graphic-1024x500.png")
    print("docs/play/feature-graphic-1024x500.png")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
