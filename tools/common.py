"""Shared bits for the tools: serve dist/ and open it in headless Chrome."""
import functools, hashlib, http.server, json, os, shutil, socketserver, subprocess, sys, tempfile, threading, time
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


class Server(socketserver.ThreadingTCPServer):
    """A thread for each connection: the browser can open one ahead and leave it empty, and with one thread for all, every
    other request waited behind it (two fonts did not come in 90 s on GitHub, 25 Dec 2026)."""
    allow_reuse_address = True
    daemon_threads = True
    block_on_close = False
    request_queue_size = 128


@contextmanager
def served(dist=None):
    handler = functools.partial(Quiet, directory=dist or DIST)
    with Server(('127.0.0.1', 0), handler) as httpd:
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


def first_draw(pg):
    """Wait until the stage has drawn the current spec, with whatever fonts the app had after its own wait (spec 6: 4 s, then the
    default pairing). Only a check of that rule wants this state: on a slow machine it is not the last one."""
    return pg.evaluate('(ms) => window.__rstr.idle(ms)', HANG)


# The stage has drawn the spec with the pairing that it asks for. Where that pairing came after the app's 4 s, the app draws a second
# time; where it cannot be had (offline, a blocked file), the drawing with the default is the last one.
LAST_DRAW_JS = '''async (ms) => {
    const a = window.__rstr, t0 = performance.now();
    for (;;) {
        const on = await a.idle(ms), d = a.drawn();
        if (!on || !d?.late) return on;
        if (!(await a.fonts.ensureSpec(a.spec(), ms))) return on;
        if (performance.now() - t0 > ms) return false;
        await new Promise((ok) => setTimeout(ok, 20));
    }
}'''


def idle(pg):
    """Wait until the stage has drawn the current spec with its own fonts. The first drawing is not enough (item 030): with fonts later
    than 4 s it is the default pairing, and a check that reads it is red, or compares it with the second drawing. For a font host that never answers use `first_draw`: this one waits until HANG."""
    return pg.evaluate(LAST_DRAW_JS, HANG)


# ---- one smoke part on all cores ----
# One smoke part on all cores. `copies` starts the part some times side by side, each copy with a browser of its own; every copy
# walks the same way through the part and does only the sections that it claims first (`mine`). So each section runs once, whichever
# copy is free takes the next one, and a section begins on a page that no other one has touched.
#
# What keeps it honest: a copy that fails or dies makes the part red; a name asked for twice in one copy is an error (the second
# section would never run); all copies have to ask for the same names, and each name has to be claimed. A floor over the whole part ("at
# least one design had ...") is `at_least`: the copies write their counts and the sum is held to the floor. Outside a copy, `mine` is
# always true and `at_least` looks at once, as a run on one page does.
CLAIMS = os.environ.get('RSTR_SMOKE_CLAIMS')
asked, floors, took = [], [], []   # took: [section, the clock when it began, its seconds]


def ends():
    if took and took[-1][2] is None:
        took[-1][2] = time.time() - took[-1][1]


def mine(name):
    """Whether this copy does the section `name`."""
    if name in asked:
        raise SystemExit(f'claims: the name {name!r} is asked for twice')
    asked.append(name)
    if not CLAIMS:
        return True
    ends()
    try:
        os.close(os.open(os.path.join(CLAIMS, 'claim-' + hashlib.sha1(name.encode()).hexdigest()), os.O_CREAT | os.O_EXCL))
        took.append([name, time.time(), None])
        return True
    except FileExistsError:
        return False


def at_least(name, n, least, message, fail):
    """A floor over the part: `n` of this copy, `least` of all copies together."""
    if CLAIMS:
        floors.append([name, n, least, message])
    elif n < least:
        fail(f'{message} ({n}, at least {least})')


def done():
    """The last thing that a copy does, after its last section."""
    if CLAIMS:
        ends()
        with open(os.path.join(CLAIMS, f'done-{os.getpid()}'), 'w') as f:
            json.dump({'asked': asked, 'floors': floors, 'took': took}, f)


def judge(dir_, codes):
    """What is wrong with a run of copies: a list of sentences, empty when each section ran and every floor holds."""
    names = os.listdir(dir_)
    said = [json.load(open(os.path.join(dir_, n))) for n in names if n.startswith('done-')]
    bad = [f'copy {i + 1} ended with {c}' for i, c in enumerate(codes) if c]
    if len(said) != len(codes):
        bad.append(f'{len(said)} of {len(codes)} copies came to their end')
    if any(s['asked'] != said[0]['asked'] for s in said):
        bad.append('the copies did not walk the same way: ' + ', '.join(sorted(set.union(*[set(s['asked']) for s in said]) - set.intersection(*[set(s['asked']) for s in said]))[:8]))
    claimed = {n[6:] for n in names if n.startswith('claim-')}
    left = [n for n in (said[0]['asked'] if said else []) if hashlib.sha1(n.encode()).hexdigest() not in claimed]
    if left or not claimed:
        bad.append(f'sections that nobody did: {left[:8] or "all"}')
    total = {}
    for s in said:
        for name, n, least, message in s['floors']:
            total[name] = (total.get(name, (0,))[0] + n, least, message)
    return bad + [f'{message} ({n}, at least {least})' for n, least, message in total.values() if n < least]


def prove_judge():
    """Planted faults, before each run: `judge` has to be content with a good run and to find each bad one."""
    good = [{'asked': ['a', 'b'], 'floors': [['f', 1, 2, 'few']]}, {'asked': ['a', 'b'], 'floors': [['f', 1, 2, 'few']]}]
    for name, said, claimed, codes in [
            ('good', good, 'ab', [0, 0]), ('a copy failed', good, 'ab', [0, 1]), ('a copy did not end', good[:1], 'ab', [0, 0]), ('a section nobody did', good, 'a', [0, 0]),
            ('another way through', [good[0], {**good[1], 'asked': ['a']}], 'ab', [0, 0]), ('under a floor', [good[0], {**good[1], 'floors': [['f', 0, 2, 'few']]}], 'ab', [0, 0]),
            ('nothing was done', [{'asked': [], 'floors': []}] * 2, '', [0, 0])]:
        dir_ = tempfile.mkdtemp(prefix='rstr-judge-')
        for i, s in enumerate(said):
            json.dump(s, open(os.path.join(dir_, f'done-{i}'), 'w'))
        for c in claimed:
            open(os.path.join(dir_, 'claim-' + hashlib.sha1(c.encode()).hexdigest()), 'w').close()
        found = judge(dir_, codes)
        shutil.rmtree(dir_)
        if bool(found) == (name == 'good'):
            raise SystemExit(f'the judge of the copies is wrong about "{name}": {found}')


def copies(n, args):
    """Run `args` n times side by side and print what each says. Returns what is wrong."""
    prove_judge()
    dir_, t0 = tempfile.mkdtemp(prefix='rstr-claims-'), time.time()
    try:
        outs = [open(os.path.join(dir_, f'out-{i}'), 'w+') for i in range(n)]
        ps = [subprocess.Popen([sys.executable, *args], env={**os.environ, 'RSTR_SMOKE_CLAIMS': dir_}, stdout=o, stderr=subprocess.STDOUT) for o in outs]
        codes = [p.wait() for p in ps]
        for i, o in enumerate(outs):
            o.seek(0)
            print(f'---- copy {i + 1} of {n}\n{o.read().rstrip()}')
            o.close()
        bad = judge(dir_, codes)
        long = sorted((t for x in os.listdir(dir_) if x.startswith('done-') for t in json.load(open(os.path.join(dir_, x)))['took']), key=lambda t: -t[2])
        print('---- the longest (s, begun at): ' + ', '.join(f'{name} {s:.0f} ({at - t0:.0f})' for name, at, s in long[:14]))
        print(f'---- {len([x for x in os.listdir(dir_) if x.startswith("claim-")])} sections in {n} copies, {time.time() - t0:.0f} s')
        return bad
    finally:
        shutil.rmtree(dir_, ignore_errors=True)
