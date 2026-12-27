"""Tiles in the app (spec 8.12, 10.3, row R38), for npm run smoke (part `tiles`): the Modules steppers, the layout
picker and Focus are at least 48 px and write `pick.modules`, `pick.layout` and `photo.focus`; the count line shows how
many modules the design has, on the page of the Colour stepper; Shuffle keeps `pick.modules` and a style change clears it; every screen of a Tiles design
in Advanced has no scroll, nothing cut, every control at least 48 px (appcheck's LAYOUT_JS), at both phone sizes."""
import tempfile, time
from common import SAVED_JS, comes, few_of, idle, later, open_app
import appcheck
from appcheck import LAYOUT_JS, find, settled, spec, tap, to_mode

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


# the treatments of the page that is shown: for each choice its buttons, those that say they are on, and the stops of the Tab key
CHOICES_JS = """() => [...document.querySelectorAll('.panel [role="radiogroup"][aria-label="Treatment"]')].map((g) => {
  const l = [...g.querySelectorAll('[role="radio"][data-treat]')], of = (f) => l.filter(f).map((b) => b.dataset.treat);
  return { all: of(() => true), on: of((b) => b.getAttribute('aria-checked') === 'true'), stops: of((b) => b.tabIndex === 0) };
})"""


def treat_choice(pg, at, tall, fail):
    """RS-12: the nine treatments are one choice (src/lib/choice.js). Where a page has four rows their three stand on one
    page; a short page has two, so there the rows of each page are a choice of their own."""
    if not find(pg, 'photo', 'button[data-treat="auto"]'):
        fail(f'{at}: no Auto among the treatments')
        return
    tap(pg, 'button[data-treat="colour"]')
    tap(pg, 'button[data-treat="auto"]')
    seen = []
    for i in range(appcheck.npages(pg)):
        appcheck.goto(pg, i)
        got = pg.evaluate(CHOICES_JS)
        if len(got) > 1:
            fail(f'{at}: page {i + 1} has {len(got)} choices of treatments, want one')
        for g in got:
            seen.append(len(g['all']))
            if len(g['stops']) != 1 or g['on'] != (['auto'] if 'auto' in g['all'] else []):
                fail(f'{at}: page {i + 1}, the treatments: on {g["on"]}, stops of the Tab key {g["stops"]}')
    if sum(seen) != 9 or (tall and seen != [9]):
        fail(f'{at}: the treatments are choices of {seen}, want {[9] if tall else "nine in all"}')
    if tall:
        # the arrow keys go over the end of a row: Auto, Colour, Mono, then Duotone in the next row
        find(pg, 'photo', 'button[data-treat="auto"]')
        pg.focus('button[data-treat="auto"]')
        for _ in range(3):
            pg.keyboard.press('ArrowRight')
            idle(pg)
        got, focus = spec(pg)['photo'].get('treatment'), pg.evaluate('() => document.activeElement.dataset.treat')
        if got != 'duotone' or focus != 'duotone':
            fail(f'{at}: three arrow keys from Auto gave {got}, the focus is on {focus}, want duotone')
        tap(pg, 'button[data-treat="auto"]')
    print(f'{at}: the nine treatments are choices of {seen}')


def treatments(b, url, fail):
    """The section of treat_choice: both phones at each tier, for the two have other pages."""
    for (w, h) in appcheck.PHONES:
        at = f'tiles treatments {w}x{h}'
        pg, errors = open_app(b, url, w, h)
        to_mode(pg, True)
        find(pg, 'style', 'button[data-style="tiles"]')
        tap(pg, 'button[data-style="tiles"]')
        with tempfile.TemporaryDirectory() as tmp:
            pg.click('[data-tab="photo"]')
            pg.set_input_files('[data-testid="photo-input"]', appcheck.test_jpegs(tmp)[0])
            pg.wait_for_function('() => !!window.__rstr.spec().photo')
        idle(pg)
        treat_choice(pg, at, h >= 760, fail)
        if errors:
            fail(f'{at}: page errors {errors[:3]}')
        pg.close()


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
                pg.wait_for_function('(k) => ((window.__rstr.spec().photo || {}).more || []).length === k', arg=k)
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
        # review R39 M8: a treatment's parameters are the design's; with more than one photo the caption says so
        if find(pg, 'photo', '[data-row="photo.level"]'):
            cap = pg.evaluate('() => { const e = document.querySelector("[data-row=\'photo.level\'] .cap"); return e ? e.dataset.fit : null; }')
            if not cap or 'every threshold' not in cap:
                fail(f'{at}: the Level caption of slot 3 says {cap!r}, want it to say the value is every threshold photo\'s')
        else:
            fail(f'{at}: no Level control for slot 3 in threshold')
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


def kept_memory(b, url, fail):
    """Review R39 S1 and M1. A Kept page of six Tiles designs with four photos each (24 photos from the phone, each
    2400 x 1800): the page draws, only the current design's photos stay decoded after it, and the renderer's peak memory
    while it draws is recorded. Then the Kept prune with the further photos: with no design but Kept naming them, after
    32 shuffles and a reload every one is still on the phone; a kept design deleted, its four leave the phone."""
    import os
    from PIL import Image as I, ImageDraw as D
    from exportcheck import hwm, renderers, reset_hwm
    at = 'tiles kept 412x915'
    pg, errors = open_app(b, url, 412, 915)
    to_mode(pg, True)
    find(pg, 'style', 'button[data-style="tiles"]')
    tap(pg, 'button[data-style="tiles"]')
    ids = []
    with tempfile.TemporaryDirectory() as tmp:
        pg.click('[data-tab="photo"]')
        appcheck.goto(pg, 0)
        for i in range(24):
            f = os.path.join(tmp, f'kept{i}.jpg')
            im = I.new('RGB', (2400, 1800), ((37 * i) % 256, (255 - 23 * i) % 256, (90 + 41 * i) % 256))
            D.Draw(im).rectangle([200 + 40 * i, 300, 1400 + 30 * i, 1500], fill=((140 + 50 * i) % 256, (60 * i) % 256, 200))
            im.save(f, quality=85)
            before = (spec(pg).get('photo') or {}).get('id')
            pg.set_input_files('[data-testid="photo-input"]', f)
            try:
                pg.wait_for_function('(id) => { const p = window.__rstr.spec().photo; return p && p.id !== id; }', arg=before)
            except Exception:
                fail(f'{at}: photo {i + 1} of 24 was not added')
                pg.close()
                return
            idle(pg)
            ids.append(spec(pg)['photo']['id'])
    for d in range(6):
        pg.evaluate('(q) => { const x = window.__rstr.spec(); x.style = "tiles"; x.photo = { id: q[0], treatment: null, place: null, more: q.slice(1).map((id) => ({ id, treatment: null })) }; x.pick.modules = { graphic: 1, photo: 4, colour: 0 }; window.__rstr.app.load(x); }', ids[4 * d:4 * d + 4])
        idle(pg)
        pg.click('[data-testid="keep"]')
        idle(pg)
    kept = pg.evaluate('() => window.__rstr.app.state().kept')
    if len(kept) != 6 or any(len((k.get('photo') or {}).get('more') or []) != 3 for k in kept):
        fail(f'{at}: Kept holds {len(kept)} designs, want six with four photos each')
    cur = [spec(pg)['photo']['id']] + [m['id'] for m in spec(pg)['photo']['more']]
    # the Kept page with the current design's four photos decoded beside it: peak memory while it draws
    procs = renderers()
    ok = all(reset_hwm(p) for p, _ in procs)
    base = max([hwm(p) or 0 for p, kk in procs if kk == 'renderer'] or [0])
    t = time.time()
    pg.click('[data-testid="kept"]')
    try:
        pg.wait_for_function('() => Number((document.querySelector("[data-testid=kept-sheet]") || {dataset: {}}).dataset.drawn || 0) >= 1')
    except Exception:
        fail(f'{at}: the Kept page was not drawn')
    wall = time.time() - t
    peak = max([hwm(p) or 0 for p, kk in procs if kk == 'renderer'] or [0])
    blank = pg.evaluate('() => [...document.querySelectorAll("[data-kept] canvas")].filter((c) => c.width < 8).length')
    reg = pg.evaluate('() => window.__rstr.photo.registered()')
    if blank:
        fail(f'{at}: {blank} Kept thumbnails blank')
    if not set(reg) <= set(cur):
        fail(f'{at}: after the Kept page, {len(reg)} photos stay decoded ({[x for x in reg if x not in cur][:6]} not the current design\'s)')
    print(f'{at}: a Kept page of six Tiles designs with four 2400 x 1800 photos each drew in {wall:.1f} s; renderer peak {peak:.0f} MB resident (from {base:.0f} MB at reset{"" if ok else ", peak NOT reset: since the process started"}); after it {len(reg)} photos decoded, all the current design\'s')
    pg.click('[data-testid="close"]')
    idle(pg)

    # review R39 M1: the further photos that only Kept names stay on the phone; a kept design deleted, its photos leave
    def reload_and_wait():
        comes(pg, SAVED_JS)
        pg.reload()
        pg.wait_for_function('window.__rstr !== undefined')
        pg.evaluate('() => window.__rstr.ready')
        idle(pg)
        later(pg, 3600)
        return settled(pg, '() => window.__rstr.photo.stored()')
    pg.evaluate('() => { const x = window.__rstr.spec(); x.photo = null; x.pick.modules = null; window.__rstr.app.load(x); }')
    idle(pg)
    for _ in range(32):
        tap(pg, '[data-testid="shuffle"]')
    stored = reload_and_wait()
    back = pg.evaluate('() => JSON.parse(localStorage.getItem("rstr.app.v1")).back.filter((s) => s.photo).length')
    if back or spec(pg).get('photo'):
        fail(f'{at}: Back or the current design still names a photo after 32 shuffles ({back} in Back)')
    gone = [i for i in range(24) if ids[i] not in stored]
    if gone:
        fail(f'{at}: photos only Kept names left the phone: {["photo %d of design %d" % (i % 4 + 1, i // 4 + 1) for i in gone][:6]}')
    k0 = pg.evaluate('() => window.__rstr.app.state().kept')
    first = [k0[0]['photo']['id']] + [m['id'] for m in k0[0]['photo'].get('more') or []]
    pg.click('[data-testid="kept"]')
    pg.wait_for_selector('[data-kept="0"]')
    box = pg.query_selector('[data-kept="0"]').bounding_box()
    pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
    pg.mouse.down()
    comes(pg, '(n) => window.__rstr.app.state().kept.length < n', len(k0))
    pg.mouse.up()
    later(pg, 100)
    k2 = pg.evaluate('() => window.__rstr.app.state().kept')
    if len(k2) != 5 or k2 != k0[1:]:
        fail(f'{at}: holding the first kept design did not delete it ({len(k2)} kept)')
    pg.click('[data-testid="close"]')
    stored = reload_and_wait()
    left = [x for x in first if x in stored]
    lost = [x for x in ids if x not in first and x not in stored]
    if len(first) != 4:
        fail(f'{at}: the first kept design holds {len(first)} photos, want 4')
    if left:
        fail(f'{at}: {len(left)} photos of the deleted kept design are still on the phone')
    if lost:
        fail(f'{at}: {len(lost)} photos of the kept designs left the phone with the deleted one')
    if errors:
        fail(f'{at}: page errors {errors[:3]}')
    print(f'{at}: Kept prune with the further photos: after 32 shuffles and a reload {24 - len(gone)} of the 24 photos that only Kept names are still stored; the first kept design deleted, {len(first) - len(left)} of its {len(first)} left the phone and {20 - len(lost)} of the other 20 stayed')
    pg.close()


def run(b, url, fail):
    n = 0
    for (w, h) in few_of(appcheck.PHONES, 0):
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
            pg.wait_for_function('() => !!window.__rstr.spec().photo')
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
            # review bundle 13 M5: the pad is two rows tall, so the photo in it is not a 48 px stamp
            if box[3] < 96:
                fail(f'{at}: the Focus pad is {box[3]:.0f} px tall, want two rows (96 px or more)')
            else:
                print(f'{at}: Focus pad {box[2]:.0f} x {box[3]:.0f} px')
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
        # review R39 M3: the nine treatment tiles go three to a row, so none is alone on a row
        rows_ = []
        for j in range(4):
            if find(pg, 'photo', f'[data-row="photo-treat-{j}"]'):
                rows_.append(pg.evaluate('(j) => document.querySelectorAll(`[data-row="photo-treat-${j}"] button`).length', j))
        if rows_ != [3, 3, 3]:
            fail(f'{at}: the treatment tiles of a Tiles design sit in rows of {rows_}, want [3, 3, 3]')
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
        # review R39 M2: in a style that shows one photo, the hint says the design holds more (Remove brings the next)
        if find(pg, 'photo', '[data-row="photo-crop"]'):
            hint = pg.evaluate('() => { const e = document.querySelector("[data-row=photo-crop] .hint"); return e ? e.dataset.fit : null; }')
            if not hint or '1 of 4' not in hint:
                fail(f'{at}: in Swiss with four photos the photo hint says {hint!r}, want "1 of 4"')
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
