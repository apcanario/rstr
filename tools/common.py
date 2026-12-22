"""Shared bits for the tools: serve dist/ and open it in headless Chrome."""
import functools, http.server, os, socketserver, threading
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
# container's browser is started with none: the same build drew other letters on the GitHub runner, and none of the
# pixel hashes of tests/fixtures held there (item 106, 22 Dec 2026).
BROWSER_ARGS = ['--font-render-hinting=none']


@contextmanager
def browser():
    with sync_playwright() as p:
        try:
            b = p.chromium.launch(args=BROWSER_ARGS)
        except Exception:
            b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=BROWSER_ARGS)
        try:
            yield b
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
    pg.evaluate('() => window.__rstr.idle()')
    if not mood and pg.evaluate('() => !!window.__rstr.spec().pick.mood'):
        pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, pick: { ...x.pick, mood: null, energy: null } }); }')
        pg.evaluate('() => window.__rstr.idle()')
    return pg, errors


def idle(pg):
    """Wait until the stage has drawn the current spec (after any wait for fonts)."""
    return pg.evaluate('() => window.__rstr.idle()')
