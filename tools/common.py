"""Shared bits for the tools: serve dist/ and open it in headless Chrome."""
import functools, http.server, os, socketserver, threading, time
from contextlib import contextmanager
from playwright.sync_api import sync_playwright

# requests a service worker makes itself reach the context's 'request' event (review R14 S3)
os.environ.setdefault('PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS', '1')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')

# B4: the tier. The row gate (`npm run gate`, .agent/gate.py) runs every check with GATE_TIER=small, the nightly with
# GATE_TIER=full; unset, every count is the full one, as before B4.
SMALL = os.environ.get('GATE_TIER') == 'small'


def few(full, small):
    """How many seeds or cases a loop walks: `full`, or at most `small` in the row gate."""
    return min(full, small) if SMALL else full


def few_of(cases, k, small=1):
    """The cases a loop walks: all of them, or `small` of them in the row gate, another start for each `k` (a counter of
    the loop outside), so the row gate still meets every case across the run."""
    cases = list(cases)
    return [cases[(k + i) % len(cases)] for i in range(min(small, len(cases)))] if SMALL else cases


def few_step(cases, k):
    """A list of cases, or every k-th of it in the row gate."""
    return cases[::k] if SMALL else cases


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


@contextmanager
def served(dist=None):
    handler = functools.partial(Quiet, directory=dist or DIST)
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('127.0.0.1', 0), handler) as httpd:
        t = threading.Thread(target=httpd.serve_forever, daemon=True)
        t.start()
        try:
            yield f'http://127.0.0.1:{httpd.server_address[1]}/'
        finally:
            httpd.shutdown()


# Letters are drawn without hinting on every machine. Headless Chromium's own default is full hinting, and the cloud
# container's browser is started with none: the GitHub runner drew other letters, and none of the pixel hashes of
# tests/fixtures held there (item 106, 22 Dec 2026).
BROWSER_ARGS = ['--font-render-hinting=none']


# A check waits for a state. This limit ends a page that hangs and says nothing about its speed: every page of `browser()` has it,
# and no check sets a shorter one. The machine that deploys can be some times slower than the one a limit was tried on (RSTR-4). ms
HANG = 300_000


def patient(b):
    make = b.new_context, b.new_page

    def limited(f):
        def call(**o):
            x = f(**o)
            x.set_default_timeout(HANG)
            return x
        return call
    b.new_context, b.new_page = limited(make[0]), limited(make[1])
    return b


def later(pg, ms):
    """Wait in the time of the page: a timer that the app set before with less time has fired when this ends, on a slow machine too."""
    pg.evaluate('(ms) => new Promise((ok) => setTimeout(() => requestAnimationFrame(() => setTimeout(ok, 0)), ms))', ms)


def comes(pg, js, arg=None):
    """Whether a state comes: false only where it has not come when a hang is called one."""
    try:
        pg.wait_for_function(js, arg=arg)
        return True
    except Exception:
        return False


# the app has written the design it shows to the storage (a reload before that brings the one before)
SAVED_JS = '() => { const s = JSON.parse(localStorage.getItem("rstr.app.v1") || "{}"), w = window.__rstr.app.state(), k = (x) => JSON.stringify(x); return k(s.spec) === k(w.spec) && k(s.back) === k(w.back) && k(s.kept) === k(w.kept); }'


def slower():
    """How many times slower this machine is now than the one that the speed rules were set on (1 at least): the wall time of a
    fixed piece of work against its time there, 26 ms, the slowest of five."""
    def once():
        t, n = time.perf_counter(), 0
        for i in range(400_000):
            n = (n * 31 + i) & 0xffffffff
        return time.perf_counter() - t
    return max(1.0, max(once() for _ in range(5)) / 0.026)


def over(took, limit, again):
    """A speed rule: whether something takes longer than `limit`. A time over it is measured once more with `again()`, between two
    looks at how slow the machine is, and held to the limit times that. So a fault of the code fails and a busy machine does not."""
    if took <= limit:
        return False
    before = slower()
    took = again()
    return took > limit * max(before, slower())


@contextmanager
def browser():
    with sync_playwright() as p:
        try:
            b = p.chromium.launch(args=BROWSER_ARGS)
        except Exception:
            b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=BROWSER_ARGS)
        try:
            yield patient(b)
        finally:
            b.close()


def open_app(b, url, w=412, h=915, scale=2.625, query='', ctx=None, mood=False):
    """Open the app. A new design starts with mood Clean (spec 10.4, R30), under which Shuffle draws a new style; the
    checks written before R30 test a design's own style, so unless `mood` is asked for, the design opened takes no mood
    (as a v3 design opened in Simple, spec 10.4). Row R30's own checks open with `mood=True`."""
    pg = ctx.new_page() if ctx else b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=scale, accept_downloads=True)
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(url + query)
    pg.wait_for_function('window.__rstr !== undefined')
    pg.evaluate('() => window.__rstr.ready')
    idle(pg)
    if not mood and pg.evaluate('() => !!window.__rstr.spec().pick.mood'):
        pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, pick: { ...x.pick, mood: null, energy: null } }); }')
        idle(pg)
    return pg, errors


def idle(pg):
    """Wait until the stage has drawn the current spec (after any wait for fonts)."""
    return pg.evaluate('(ms) => window.__rstr.idle(ms)', HANG)
