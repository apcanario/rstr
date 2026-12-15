"""Tiles in the app (spec 8.12, 10.3, row R38), for npm run smoke (part `tiles`): the Modules steppers, the layout
picker and Focus are at least 48 px and write `pick.modules`, `pick.layout` and `photo.focus`; the count line shows how
many modules the design has, on the page of the Colour stepper; Shuffle keeps `pick.modules` and a style change clears it; every screen of a Tiles design
in Advanced has no scroll, nothing cut, every control at least 48 px (appcheck's LAYOUT_JS), at both phone sizes."""
import tempfile
from common import idle, open_app
import appcheck
from appcheck import LAYOUT_JS, find, spec, tap, to_mode

SIZE_JS = '(sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return [r.width, r.height]; }'


def big(pg, sel, what, at, fail):
    wh = pg.evaluate(SIZE_JS, sel)
    if wh is None:
        fail(f'{at}: {what} is not drawn ({sel})')
        return False
    if wh[0] < 47.5 or wh[1] < 47.5:
        fail(f'{at}: {what} is {wh[0]:.1f} x {wh[1]:.1f} px, under 48')
    return True


def slots(pg):
    find(pg, 'photo', '[data-row="photo-slots"]')
    return pg.evaluate('() => { const e = document.querySelector("[data-row=photo-slots]"); return e ? Number(e.dataset.slots) : null; }')


def four_photos(pg, at, fail):
    """R39 (spec 8.12, 10.3): one slot per photo module on the Photo tab, a photo added in a new slot, up to four; the
    Photo stepper and the slots in step; a fifth photo cannot be added and the Photo stepper stops at 4; each slot sets
    its own photo's treatment and focus."""
    pg.evaluate('() => { const x = window.__rstr.spec(); x.pick.modules = null; if (x.photo) delete x.photo.more; window.__rstr.app.load(x); }')
    idle(pg)
    if slots(pg) != 1:
        fail(f'{at}: one photo, {slots(pg)} photo slots')
    with tempfile.TemporaryDirectory() as tmp:
        files = appcheck.test_jpegs(tmp)
        for k in range(1, 4):
            if not find(pg, 'photo', '[data-testid="photo-slot-add"]'):
                fail(f'{at}: no add button with {k} photos')
                return
            with pg.expect_file_chooser() as fc:
                pg.click('[data-testid="photo-slot-add"]')
            fc.value.set_files(files[k % 2])
            try:
                pg.wait_for_function('(k) => ((window.__rstr.spec().photo || {}).more || []).length === k', arg=k, timeout=15000)
            except Exception:
                fail(f'{at}: photo {k + 1} was not added')
                return
            idle(pg)
            if slots(pg) != k + 1:
                fail(f'{at}: {k + 1} photos, {slots(pg)} photo slots')
    # every screen of the Photo tab with four slots, each slot shown: no scroll, nothing cut, controls at least 48 px
    for k in range(4):
        if find(pg, 'photo', f'[data-slot="{k}"]'):
            tap(pg, f'[data-slot="{k}"]', expect_change=False)
            appcheck.check_layout(pg, f'{at} four photos, slot {k + 1}', fail, ['photo'])
    # four slots: no add button, a fifth cannot be added
    slots(pg)
    if pg.query_selector('[data-testid="photo-slot-add"]'):
        fail(f'{at}: an add button with four photos')
    drawn = pg.evaluate('() => window.__rstr.scene(window.__rstr.spec())')
    ids = [i['params']['id'] for i in drawn['items'] if i['kind'] == 'graphic' and i['name'] == 'photo']
    p = spec(pg)['photo']
    if sorted(ids) != sorted([p['id']] + [m['id'] for m in p['more']]):
        fail(f'{at}: four photos held, {len(ids)} drawn')
    # slot 3: its own treatment and focus
    if find(pg, 'photo', '[data-slot="2"]'):
        tap(pg, '[data-slot="2"]', expect_change=False)
        if find(pg, 'photo', 'button[data-treat="threshold"]'):
            tap(pg, 'button[data-treat="threshold"]')
        m = spec(pg)['photo']['more']
        if m[1].get('treatment') != 'threshold' or spec(pg)['photo'].get('treatment') == 'threshold':
            fail(f'{at}: the treatment of slot 3 wrote {spec(pg)["photo"]}')
        if find(pg, 'photo', '[data-testid="photo-focus"]'):
            box = pg.evaluate('() => { const r = document.querySelector("[data-testid=photo-focus]").getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }')
            pg.mouse.click(box[0] + box[2] * 0.5, box[1] + box[3] * 0.5)
            idle(pg)
            f = spec(pg)['photo']['more'][1].get('focus')
            if not f or abs(f['x'] - 0.5) > 0.05:
                fail(f'{at}: Focus in slot 3 wrote {spec(pg)["photo"]}')
    else:
        fail(f'{at}: no slot 3')
    # the Photo stepper stops at 4: stepped through every option, never five
    seen = []
    if find(pg, 'layout', '[data-ctl-next="modules.photo"]'):
        for _ in range(7):
            tap(pg, '[data-ctl-next="modules.photo"]')
            seen.append((spec(pg)['pick'].get('modules') or {}).get('photo'))
        if max(x for x in seen if x is not None) != 4 or any(x is not None and x > 4 for x in seen):
            fail(f'{at}: the Photo stepper went through {seen}')
        # back in step: the stepper at 2, two slots; at 4, four
        for want in (2, 4):
            pg.evaluate('(n) => { const x = window.__rstr.spec(); x.pick.modules = { ...(x.pick.modules || {graphic: 1, colour: 0}), photo: n }; window.__rstr.app.load(x); }', want)
            idle(pg)
            if slots(pg) != want:
                fail(f'{at}: the Photo stepper at {want}, {slots(pg)} photo slots')
    else:
        fail(f'{at}: no Photo stepper')
    # the export sheet: a pixel line per photo (spec 8.9 Print, R39), at Print in A, every line whole on the sheet
    pg.evaluate('() => { const x = window.__rstr.spec(); x.format = "A"; window.__rstr.app.load(x); }')
    idle(pg)
    pg.click('[data-testid="export"]')
    idle(pg)
    if pg.query_selector('button[data-size="print"]'):
        pg.click('button[data-size="print"]')
        idle(pg)
    lines = pg.evaluate('() => [...document.querySelectorAll("[data-testid=export-info] .fit")].map((e) => e.dataset.fit)')
    if not all(f'Photo {k}' in ' '.join(lines) for k in (1, 2, 3, 4)) or len(lines) > 4:
        fail(f'{at}: the export sheet at Print says {lines}, want a pixel line for each of the four photos in at most four lines')
    for p_ in pg.evaluate(LAYOUT_JS)[:4]:
        fail(f'{at} export sheet with four photos: {p_}')
    print(f'{at} export sheet at Print with four photos: {lines}')
    pg.click('[data-testid="close"]')
    idle(pg)
    # a fifth photo in a spec is never kept
    n = pg.evaluate('() => { const x = window.__rstr.spec(); x.photo.more = [...x.photo.more, {id: "fifth", treatment: null}, {id: "sixth", treatment: null}]; window.__rstr.app.load(x); return (window.__rstr.spec().photo.more || []).length; }')
    if n != 3:
        fail(f'{at}: a design took {n + 1} photos')
    print(f'{at} four photos: slots 1 to 4 in step with the Photo stepper (it went {seen}); a photo added per slot, each with its own treatment and focus; no fifth')


def run(b, url, fail):
    n = 0
    for (w, h) in [(360, 640), (412, 915)]:
        at = f'tiles {w}x{h}'
        pg, errors = open_app(b, url, w, h)
        to_mode(pg, True)
        find(pg, 'style', 'button[data-style="tiles"]')
        if not big(pg, 'button[data-style="tiles"]', 'the Tiles style tile', at, fail):
            continue
        tap(pg, 'button[data-style="tiles"]')
        if spec(pg)['style'] != 'tiles':
            fail(f'{at}: the Tiles tile did not apply')
            continue
        # a photo from the phone, so Focus shows
        with tempfile.TemporaryDirectory() as tmp:
            pg.click('[data-tab="photo"]')
            appcheck.goto(pg, 0)
            pg.set_input_files('[data-testid="photo-input"]', appcheck.test_jpegs(tmp)[0])
            pg.wait_for_function('() => !!window.__rstr.spec().photo', timeout=15000)
            idle(pg)
        # every screen of every tab, light and dark: no scroll, nothing cut, controls at least 48 px
        for mode in ['light', 'dark']:
            pg.evaluate('(md) => { const x = window.__rstr.spec(); x.mode = md; window.__rstr.app.load(x); }', mode)
            idle(pg)
            n += appcheck.check_layout(pg, f'{at} Advanced tiles {mode}', fail, appcheck.ADV_TABS)
        # Modules: three steppers, each at least 48 px; a step writes pick.modules whole; the count line
        for k in ['graphic', 'photo', 'colour']:
            if not find(pg, 'layout', f'[data-ctl-next="modules.{k}"]'):
                fail(f'{at}: no Modules stepper for {k}')
                continue
            big(pg, f'[data-ctl-next="modules.{k}"]', f'the {k} stepper', at, fail)
            before = (spec(pg)['pick'].get('modules') or {}).get(k)
            tap(pg, f'[data-ctl-next="modules.{k}"]')
            m = spec(pg)['pick'].get('modules')
            if not m or set(m) != {'graphic', 'photo', 'colour'} or m[k] == before:
                fail(f'{at}: the {k} stepper wrote {m}')
            drawn = pg.evaluate('() => window.__rstr.scene(window.__rstr.spec()).modules')
            find(pg, 'layout', '[data-row="modules-count"]')
            line = pg.evaluate('() => { const e = document.querySelector("[data-row=modules-count] .hint"); return e ? e.dataset.fit : null; }')
            total = sum(drawn[x] for x in ['text', 'graphic', 'photo', 'colour'])
            if not line or not line.startswith(f'{total} of 9'):
                fail(f'{at}: the count line says {line!r}, the design has {total} modules')
        # review R38 S3: the count line is on the page of the Colour stepper (spec 10.3: the line under the steppers)
        if find(pg, 'layout', '[data-ctl-next="modules.colour"]') and not pg.query_selector('[data-row="modules-count"]'):
            fail(f'{at}: the count line is not on the page of the Colour stepper')
        # the layout picker writes pick.layout and the design draws it
        if find(pg, 'layout', '[data-ctl-next="pick.layout"]'):
            big(pg, '[data-ctl-next="pick.layout"]', 'the layout picker', at, fail)
            tap(pg, '[data-ctl-next="pick.layout"]')
            lay = spec(pg)['pick'].get('layout')
            if not lay:
                fail(f'{at}: the layout picker wrote nothing')
        else:
            fail(f'{at}: no layout picker')
        # Shuffle keeps pick.modules
        mods = spec(pg)['pick'].get('modules')
        tap(pg, '[data-testid="shuffle"]')
        if spec(pg)['pick'].get('modules') != mods:
            fail(f'{at}: Shuffle changed pick.modules {mods} to {spec(pg)["pick"].get("modules")}')
        # Focus: at least 48 px; a tap writes photo.focus where it was tapped
        if find(pg, 'photo', '[data-testid="photo-focus"]'):
            big(pg, '[data-testid="photo-focus"]', 'Focus', at, fail)
            box = pg.evaluate('() => { const r = document.querySelector("[data-testid=photo-focus]").getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }')
            pg.mouse.click(box[0] + box[2] * 0.5, box[1] + box[3] * 0.5)
            idle(pg)
            f = (spec(pg).get('photo') or {}).get('focus')
            if not f or abs(f['x'] - 0.5) > 0.05 or abs(f['y'] - 0.5) > 0.05:
                fail(f'{at}: a tap at the centre of Focus wrote {f}')
            pg.mouse.click(box[0] + box[2] * 0.5 + 2, box[1] + 2)
            idle(pg)
            f2 = (spec(pg).get('photo') or {}).get('focus')
            if not f2 or f2['y'] > 0.2:
                fail(f'{at}: a tap at the top of Focus wrote {f2}')
            # the focus is kept through Shuffle (it is the photo's, not the layout's)
            tap(pg, '[data-testid="shuffle"]')
            if (spec(pg).get('photo') or {}).get('focus') != f2:
                fail(f'{at}: Shuffle dropped photo.focus')
        else:
            fail(f'{at}: no Focus on the Photo tab')
        # the tile treatment is offered in Tiles
        if not find(pg, 'photo', 'button[data-treat="tile"]'):
            fail(f'{at}: no Tile treatment in Tiles')
        four_photos(pg, at, fail)
        # R39: a design with four photos switched to Swiss and back draws the same Tiles pixels (the picks a style change
        # clears are cleared first, so only the photos can differ); in Swiss it draws only the first
        pg.evaluate('() => { const x = window.__rstr.spec(); x.params = {}; x.pick = {...x.pick, palette: null, colours: null, pairing: null, motif: null, layout: null, dialect: null, elements: null, modules: null, mood: null}; x.photo.treatment = null; window.__rstr.app.load(x); }')
        idle(pg)
        px_before = pg.evaluate('() => window.__rstr.pixels(window.__rstr.spec(), true)')
        # a style change clears pick.modules; back in Tiles there is no tile treatment elsewhere
        find(pg, 'style', 'button[data-style="swiss"]')
        tap(pg, 'button[data-style="swiss"]')
        if spec(pg)['pick'].get('modules'):
            fail(f'{at}: a style change kept pick.modules {spec(pg)["pick"].get("modules")}')
        if find(pg, 'photo', 'button[data-treat="tile"]'):
            fail(f'{at}: the Tile treatment is offered in Swiss')
        # R39: the further photos are kept through a style change and come back in Tiles
        more = (spec(pg).get('photo') or {}).get('more') or []
        if len(more) != 3:
            fail(f'{at}: Swiss kept {len(more)} further photos, want 3')
        sw = [i['params']['id'] for i in pg.evaluate('() => window.__rstr.scene(window.__rstr.spec())')['items'] if i['kind'] == 'graphic' and i['name'] == 'photo']
        if sw != [spec(pg)['photo']['id']]:
            fail(f'{at}: in Swiss the design draws the photos {sw}, want only the first')
        find(pg, 'style', 'button[data-style="tiles"]')
        tap(pg, 'button[data-style="tiles"]')
        if pg.evaluate('() => window.__rstr.pixels(window.__rstr.spec(), true)') != px_before:
            fail(f'{at}: four photos, Swiss and back: the Tiles pixels differ')
        sc = pg.evaluate('() => window.__rstr.scene(window.__rstr.spec())')
        if len([i for i in sc['items'] if i['kind'] == 'graphic' and i['name'] == 'photo']) != 4:
            fail(f'{at}: back in Tiles the design draws {len([i for i in sc["items"] if i["kind"] == "graphic" and i["name"] == "photo"])} photos, want 4')
        if errors:
            fail(f'{at}: page errors {errors[:3]}')
        pg.close()
    print(f'tiles app: {n} Advanced screens of a Tiles design checked (no scroll, nothing cut, controls at least 48 px); Modules, the layout picker and Focus write pick.modules, pick.layout and photo.focus; Shuffle keeps pick.modules and the focus; a style change clears pick.modules')
