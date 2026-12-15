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
        # a style change clears pick.modules; back in Tiles there is no tile treatment elsewhere
        find(pg, 'style', 'button[data-style="swiss"]')
        tap(pg, 'button[data-style="swiss"]')
        if spec(pg)['pick'].get('modules'):
            fail(f'{at}: a style change kept pick.modules {spec(pg)["pick"].get("modules")}')
        if find(pg, 'photo', 'button[data-treat="tile"]'):
            fail(f'{at}: the Tile treatment is offered in Swiss')
        if errors:
            fail(f'{at}: page errors {errors[:3]}')
        pg.close()
    print(f'tiles app: {n} Advanced screens of a Tiles design checked (no scroll, nothing cut, controls at least 48 px); Modules, the layout picker and Focus write pick.modules, pick.layout and photo.focus; Shuffle keeps pick.modules and the focus; a style change clears pick.modules')
