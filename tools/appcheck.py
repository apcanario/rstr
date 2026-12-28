"""The app frame and Simple mode in headless Chrome (spec 10.1, 10.2; row R4), at 360 x 640 and 412 x 915.

Each Done-when line of R4 that says "(tested)" is checked here through taps, as Pedro would use the app:
nothing scrolls, every control at least 48 px, no text on a control wraps or overflows (with the longest
palette, pairing and style names), a locked facet survives 50 shuffles, Back restores the previous design
exactly, export gives files of the right pixels for all three sizes, reload brings back the design, Back
steps and Kept.
"""
import json, os, time, urllib.parse
from PIL import Image
from common import HANG, SAVED_JS, SMALL, comes, few, few_of, few_step, first_draw, idle, later, mine, open_app

SIZES = {'1:1': (1080, 1080), '3:4': (1080, 1440), '9:16': (1080, 1920), 'A': (1080, 1527)}
STYLES = ['swiss', 'pomo', 'brutal', 'vapor']
# Simple's five tabs (spec 10.2, R30)
TABS = ['mood', 'text', 'photo', 'colour', 'look']
# Advanced's tabs (spec 10.3, R10; Photo with R14)
ADV_TABS = ['style', 'layout', 'graphic', 'type', 'colour', 'text', 'photo']
FACETS = ['layout', 'colour', 'graphic', 'type']
PICK_OF = {'layout': 'layout', 'colour': 'palette', 'graphic': 'motif', 'type': 'pairing'}

# Every problem with the screen as it stands: scrolling, anything outside the viewport, anything outside the
# frame part or sheet that holds it, frame parts that overlap, controls under 48 px, text on a control that
# wraps or overflows or is shortened to almost nothing.
LAYOUT_JS = r'''() => {
  const out = [];
  const name = (el) => (el.dataset && (el.dataset.testid || el.dataset.fit || el.dataset.style || el.dataset.tab || el.dataset.lock || el.dataset.format || el.dataset.chip || el.dataset.reroll || el.dataset.dialect || el.dataset.ctl || el.dataset.ctlNext || el.dataset.colour)) || el.getAttribute('aria-label') || el.className || el.tagName;
  const de = document.documentElement;
  if (de.scrollHeight > de.clientHeight || de.scrollWidth > de.clientWidth) out.push(`page scrolls ${de.scrollWidth}x${de.scrollHeight} in ${de.clientWidth}x${de.clientHeight}`);
  if (document.body.scrollHeight > document.body.clientHeight + 1) out.push('body scrolls');
  const all = [...document.querySelectorAll('.app *')];
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  for (const el of all) {
    const s = getComputedStyle(el);
    if (/(auto|scroll)/.test(s.overflowY + s.overflowX) && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) out.push('scrolls inside: ' + name(el));
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5 || r.top < -0.5 || r.left < -0.5) out.push(`outside the screen: ${name(el)} ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`);
  }
  // the panel, locks, action row, header and sheets hold their contents: a fixed-height box spilling into its
  // neighbour is neither scrolling nor off screen (review R4 S7)
  for (const box of document.querySelectorAll('.app > .panel, .app > .locks, .app > .actions, .app > header, .app > .sheet')) {
    if (!shown(box)) continue;
    const b = box.getBoundingClientRect();
    for (const el of box.querySelectorAll('*')) {
      if (!shown(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.left < b.left - 0.5 || r.right > b.right + 0.5 || r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5) out.push(`spills out of ${box.className || box.tagName}: ${name(el)}`);
    }
  }
  // the seven parts of the frame (spec 10.1) do not overlap one another
  const parts = [['header', '.app > header'], ['stage', '.app > .stage'], ['format', '.app > .seg'], ['locks', '.app > .locks'], ['panel', '.app > .panel'], ['actions', '.app > .actions'], ['tabs', '.app > .tabs']]
    .map(([n, q]) => [n, document.querySelector(q)]);
  for (const [n, el] of parts) if (!el || !shown(el)) out.push('frame part missing: ' + n);
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    const [na, a] = parts[i], [nb, c] = parts[j];
    if (!a || !c) continue;
    const p = a.getBoundingClientRect(), q = c.getBoundingClientRect();
    if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 0.5 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 0.5) out.push(`frame parts overlap: ${na} and ${nb}`);
  }
  for (const el of document.querySelectorAll('.app button, .app input, .app textarea')) {
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 47.5 || r.height < 47.5) out.push(`control under 48 px: ${name(el)} ${r.width.toFixed(1)}x${r.height.toFixed(1)}`);
    if (el.tagName === 'BUTTON' && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) out.push('button content overflows: ' + name(el));
  }
  // every shown button can be tapped at its centre and lies inside the row that holds it (review R6 E2): a control
  // covered by a sibling or cut by its row is inside the panel's outer box, so the checks above miss it
  for (const el of document.querySelectorAll('.app button')) {
    const sh = document.querySelector('.app > .sheet');
    if (!shown(el) || (sh && shown(sh) && !sh.contains(el))) continue;
    const r = el.getBoundingClientRect(), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    const hit = document.elementFromPoint(cx, cy);
    if (!hit || !(hit === el || el.contains(hit))) out.push(`control covered at its centre: ${name(el)} under ${hit ? name(hit) : 'nothing'}`);
    const row = el.parentElement && el.parentElement.closest('.seg, .rows > *, .slot, .captioned, .swatches, .chips, .tiles, .locks, .actions, .tabs, header');
    if (row && row !== el) {
      const q = row.getBoundingClientRect();
      if (r.left < q.left - 0.5 || r.right > q.right + 0.5 || r.top < q.top - 0.5 || r.bottom > q.bottom + 0.5) out.push(`control cut by its row: ${name(el)} in ${row.className || row.tagName}`);
    }
  }
  for (const el of document.querySelectorAll('.app [data-fit]')) {
    if (!shown(el)) continue;
    const t = el.textContent;
    if (!t.trim() && el.dataset.fit.trim()) out.push('label empty: ' + el.dataset.fit);
    if (el.scrollWidth > el.clientWidth + 0.5) out.push(`text overflows: "${t}" ${el.scrollWidth} > ${el.clientWidth}`);
    const rg = document.createRange(); rg.selectNodeContents(el);
    const tops = new Set([...rg.getClientRects()].map((q) => Math.round(q.top)));
    if (tops.size > 1) out.push(`text wraps: "${t}"`);
    const lr = rg.getBoundingClientRect(), er = el.getBoundingClientRect();
    if (lr.width && (lr.left < er.left - 0.5 || lr.right > er.right + 0.5)) out.push(`text leaves its label: "${t}"`);
    const host = el.closest('button, .sheet, .panel, header');
    if (host) { const h = host.getBoundingClientRect(); if (lr.width && (lr.left < h.left - 0.5 || lr.right > h.right + 0.5 || lr.top < h.top - 0.5 || lr.bottom > h.bottom + 0.5)) out.push(`text leaves its control: "${t}"`); }
    if (t !== el.dataset.fit && !t.endsWith('…')) out.push(`label text is not its own: "${t}" for "${el.dataset.fit}"`);
    if (t !== el.dataset.fit && t.slice(0, -1).trimEnd().length < Math.min(4, el.dataset.fit.length)) out.push(`label shortened to almost nothing: "${t}" for "${el.dataset.fit}"`);
  }
  return out;
}'''

# The two phone sizes every screen check runs at. In the row gate (GATE_TIER=small) each run takes one of them, the small
# phone for the frame, the library and the logo, the tall one for the preview, the moods and Bauhaus; the nightly both.
PHONES = [(360, 640), (412, 915)]


def settled(pg, js):
    """What the page answers when two answers half a second of its own time apart are equal: the clean-up works on after its timer."""
    was = pg.evaluate(js)
    for _ in range(40):
        later(pg, 500)
        now = pg.evaluate(js)
        if now == was:
            return now
        was = now
    return was


def spec(pg):
    return pg.evaluate('() => window.__rstr.spec()')


def tap(pg, sel, expect_change=True):
    """Tap a control; when the design should change, wait until the app holds the new design and has drawn it."""
    before = pg.evaluate('() => JSON.stringify(window.__rstr.spec())')
    pg.click(sel)
    if expect_change:
        # 300 frames of the page (5 s at 60 a second, longer on a slow machine): some taps change nothing, and that is told
        pg.evaluate('() => { window.__frames = 0; }')
        said = pg.wait_for_function('(p) => (JSON.stringify(window.__rstr.spec()) !== p ? "yes" : ++window.__frames > 300 ? "no" : false)', arg=before).json_value()
        if said == 'no':
            idle(pg)
            return False
    idle(pg)
    return True


def npages(pg):
    """How many pages the panel's tab has: two chips, or a stepper that says how many (review R6 E2)."""
    chips = len(pg.query_selector_all('[data-chip]'))
    if chips:
        return chips
    st = pg.query_selector('[data-step]')
    return int(st.get_attribute('data-pages')) if st else 1


def goto(pg, i):
    """Show page i of the panel: tap its chip, or the stepper until it is shown."""
    if pg.query_selector(f'[data-chip="{i}"]'):
        pg.click(f'[data-chip="{i}"]')
        return
    for _ in range(8):
        st = pg.query_selector('[data-step]')
        if not st or int(st.get_attribute('data-step')) == i:
            return
        pg.click('[data-step]')


def home(pg):
    """The first tab of the mode shown: Mood in Simple, Style in Advanced (R30)."""
    pg.click('[data-tab="mood"], [data-tab="style"]')


def to_mode(pg, adv):
    """Simple (False) or Advanced (True), whichever is asked."""
    if (pg.get_attribute('[data-testid="advanced"]', 'aria-pressed') == 'true') != adv:
        pg.click('[data-testid="advanced"]')
        idle(pg)


def tap_style(pg, style):
    """A style tile tapped: they are on Advanced's Style tab since R30 (spec 10.2); back to the mode it was in."""
    was = pg.get_attribute('[data-testid="advanced"]', 'aria-pressed') == 'true'
    to_mode(pg, True)
    # the page that holds the tile (R38: Tiles is on the Style tab's second page)
    find(pg, 'style', f'button[data-style="{style}"]')
    ok = tap(pg, f'button[data-style="{style}"]') if spec(pg)['style'] != style else True
    to_mode(pg, was)
    return ok


def views(pg, tabs=None):
    """Every tab and page, then every sheet: yields a label for each screen as it is shown."""
    for t in tabs or TABS:
        pg.click(f'[data-tab="{t}"]')
        for i in range(npages(pg)):
            goto(pg, i)
            yield f'{t} page {i + 1}'
        goto(pg, 0)
    home(pg)
    for name in ['export', 'kept']:
        pg.click(f'[data-testid="{name}"]')
        pg.wait_for_selector(f'[data-testid="{name}-sheet"]')
        yield f'{name} sheet'
        pg.click('[data-testid="close"]')


def check_layout(pg, where, fail, tabs=None):
    n = 0
    for v in views(pg, tabs):
        pg.evaluate('() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
        for p in pg.evaluate(LAYOUT_JS)[:6]:
            fail(f'{where}, {v}: {p}')
        n += 1
    return n


# What the Type lock shows of a pairing: its display family (review R4 M6).
def shown_pairing(name):
    return name.split(' / ')[0]


# Rendered width of a lock value in DM Sans 11 px (the lock's own font), not character count (review R4 M1).
WIDTH_JS = '''(ts) => { const c = document.createElement('canvas').getContext('2d'); c.font = '11px "DM Sans"'; return ts.map((t) => c.measureText(t).width); }'''


def longest(pg, style):
    """The palette and pairing of a style whose names on the locks are the widest."""
    names = pg.evaluate('(s) => window.__rstr.names(s)', style)
    pw = pg.evaluate(WIDTH_JS, [p['name'] for p in names['palettes']])
    rw = pg.evaluate(WIDTH_JS, [shown_pairing(p['name']) for p in names['pairings']])
    pal = names['palettes'][pw.index(max(pw))]
    par = names['pairings'][rw.index(max(rw))]
    return pal, par


FRAME_JS = '() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'


def shown_ids(pg, tab, tunes=1):
    """Every control id drawn on an Advanced tab, over all its pages (on the Graphic tab, for each graphic Tune steps to)."""
    pg.click(f'[data-tab="{tab}"]')
    ids = set()
    for _ in range(max(1, tunes)):
        for i in range(npages(pg)):
            goto(pg, i)
            ids |= set(pg.evaluate('() => [...document.querySelectorAll("[data-ctl], [data-ctl-next], [data-row]")].map((e) => e.dataset.ctl || e.dataset.ctlNext || e.dataset.row)'))
        goto(pg, 0)
        if tunes > 1 and find(pg, tab, '[data-tune-next]'):
            pg.click('[data-tune-next]')
            goto(pg, 0)
    return ids


def set_range(pg, cid, v):
    """Move a range control as a thumb would: its value, then an input event."""
    pg.evaluate('([id, v]) => { const el = document.querySelector(`input[data-ctl="${id}"]`); el.value = String(v); el.dispatchEvent(new Event("input", { bubbles: true })); }', [cid, v])
    idle(pg)


def find(pg, tab, sel):
    """Show the page of a tab that holds sel; False if no page does."""
    pg.click(f'[data-tab="{tab}"]')
    for i in range(npages(pg)):
        goto(pg, i)
        if pg.query_selector(sel):
            return True
    goto(pg, 0)
    return False


def run_elements(pg, at, fail):
    """The Elements filter (spec 8.0, 10.3; R24). Since R30 Simple has no Elements tiles and no Dialect row (spec 10.2):
    none on any page of any Simple tab. In Advanced every graphic of the style is a switch; switching one off writes the
    filter; Shuffle and New graphic keep it, the design draws only from it; a style change clears it."""
    to_mode(pg, False)
    for t in TABS:
        if find(pg, t, 'button[data-family], button[data-dialect], button[data-style]'):
            fail(f'{at}: Simple\'s {t} tab shows Elements, Dialect or style tiles')
    goto(pg, 0)
    pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, style: "swiss", pick: { ...x.pick, elements: null, motif: null, layout: null, mood: null } }); }')
    idle(pg)
    to_mode(pg, True)
    pg.click('[data-tab="graphic"]')
    seen = set()
    for j in range(npages(pg)):
        goto(pg, j)
        seen |= set(pg.evaluate('() => [...document.querySelectorAll("button[data-ctl^=\'el.\']")].map((b) => b.dataset.ctl.slice(3))'))
    want = set(pg.evaluate('() => window.__rstr.elements("swiss")'))
    if seen != want:
        fail(f'{at}: the Advanced Graphic tab lists {len(seen)} of the {len(want)} Swiss graphics: missing {sorted(want - seen)[:5]}')
    for j in range(npages(pg)):
        goto(pg, j)
        if pg.query_selector('button[data-ctl="el.topo"]'):
            tap(pg, 'button[data-ctl="el.topo"]')
            break
    got = spec(pg)['pick'].get('elements')
    if not got or 'topo' in got or len(got) != len(want) - 1:
        fail(f'{at}: switching Topo off on the Graphic tab wrote {got}')
    for k in range(3):
        tap(pg, '[data-testid="shuffle"]')
        if spec(pg)['pick'].get('elements') != got:
            fail(f'{at}: Shuffle changed the filter')
        sc = pg.evaluate('(x) => window.__rstr.scene(x)', spec(pg))
        off = [g for g in sc['graphics'] if g not in got and g not in ('glyph', 'form', 'rulings')]
        if off:
            fail(f'{at}: the filter without topo drew {off}')
    if find(pg, 'graphic', 'button[data-reroll="graphic"]'):
        tap(pg, 'button[data-reroll="graphic"]')
        if spec(pg)['pick'].get('elements') != got:
            fail(f'{at}: New graphic changed the filter')
    tap_style(pg, 'brutal')
    if spec(pg)['pick'].get('elements') is not None:
        fail(f'{at}: a style change kept the filter')
    pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, style: "swiss", pick: { ...x.pick, elements: null } }); }')
    idle(pg)
    to_mode(pg, False)
    goto(pg, 0)
    home(pg)
    print(f'{at}: no Elements, Dialect or style tiles in Simple; {len(want)} Elements switches in Advanced; the filter kept by Shuffle and New graphic, cleared by a style change')


def run_advanced(pg, at, fail):
    """Advanced (spec 10.3, row R10): six tabs; every control the parts list for the design is drawn; nothing scrolls,
    wraps or is under 48 px on any page of any tab, in every style and both modes; each kind of control writes its value
    to the spec and the stage draws it; the colour edit survives Shuffle with Colour locked and goes without."""
    home(pg)
    pg.click('[data-testid="advanced"]')
    s0 = spec(pg)
    n = 0
    designs = [('swiss', {}), ('pomo', {'dialect': 'icecream'}), ('pomo', {'dialect': 'photocopy'}), ('brutal', {}), ('brutal', {'dialect': 'heavy'}), ('vapor', {'layout': 'title-sky'}), ('vapor', {'layout': 'windows'})]
    for k, (style, pk) in enumerate(designs):
        if not mine(f'{at} Advanced {k}'):
            continue
        pal, par = longest(pg, style)
        for mode in few_of(['light', 'dark'], k):
            pg.evaluate('([st, md, pk, pa, pr]) => { const x = window.__rstr.spec(); x.style = st; x.mode = md; x.marks = "light"; x.finish = "grain"; x.pick = { ...x.pick, palette: pa, pairing: pr, motif: null, layout: null, dialect: null, colours: null, ...pk }; window.__rstr.app.load(x); }', [style, mode, pk, pal['id'], par['id']])
            idle(pg)
            where = f'{at} Advanced {style} {pk} {mode}'
            n += check_layout(pg, where, fail, ADV_TABS)
            # every generated control is on its tab (the Graphic tab's parameters through Tune), and nothing else
            adv = pg.evaluate('(x) => window.__rstr.advanced(x)', spec(pg))
            gnames = len({c['id'].split('.')[1] for c in adv['tabs']['graphic'] if c['id'].startswith('g.') and c['kind'] == 'range'})
            for tab in ADV_TABS:
                ids = shown_ids(pg, tab, gnames if tab == 'graphic' else 1)
                missing = {c['id'] for c in adv['tabs'][tab]} - ids
                if missing:
                    fail(f'{where}: the {tab} tab does not draw {sorted(missing)}')
            # each Tune step's pages are checked too
            for _ in range(gnames):
                if find(pg, 'graphic', '[data-tune-next]'):
                    pg.click('[data-tune-next]')
                for i in range(npages(pg)):
                    goto(pg, i)
                    pg.evaluate(FRAME_JS)
                    for p in pg.evaluate(LAYOUT_JS)[:4]:
                        fail(f'{where}, graphic tune page {i + 1}: {p}')
                goto(pg, 0)
            if len(adv['colours']) < 2 or len(adv['colours']) > 5:
                fail(f'{where}: the Colour tab lists {len(adv["colours"])} colours')
    print(f'{at}: Advanced: {n} screens of seven tabs checked in every style and both modes (no scroll, no wrap, controls at least 48 px); every generated control is drawn')

    if not mine(f'{at} Advanced controls'):
        # as the controls leave it: what comes next begins on the design that was here before
        pg.evaluate('(x) => window.__rstr.app.load(x)', s0)
        idle(pg)
        home(pg)
        pg.click('[data-testid="advanced"]')
        return n
    # each kind of control, tapped as a thumb would: it reaches the spec, and the stage draws it
    pg.evaluate('(x) => window.__rstr.app.load({ ...x, style: "swiss", mode: "light", marks: "light", finish: "grain", params: {}, pick: { ...x.pick, layout: "graphic-above", colours: null, motif: null } })', s0)
    idle(pg)

    def stage():
        return pg.evaluate('() => window.__rstr.app.stage()')

    def tapped(what, sel, test, change=True):
        px, before = stage(), spec(pg)
        tap(pg, sel)
        if not test(spec(pg)):
            fail(f'{at}: Advanced {what} did not reach the spec: {spec(pg)["params"]} {spec(pg)["pick"]}')
        elif change and stage() == px:
            # the design before the tap, so a seed that shows the control but draws the same can be opened (R14)
            fail(f'{at}: Advanced {what} drew the same stage', before)
    if find(pg, 'layout', 'button[data-ctl="layout.size"][data-v="small"]'):
        # the design may already draw its title Small (review R14 E1: a Shuffle that picked small drew the same stage):
        # Over and Small each reach the spec and draw different stages, as for title position Top and Low
        tap(pg, 'button[data-ctl="layout.size"][data-v="oversize"]')
        if spec(pg)['params'].get('layout.size') != 'oversize':
            fail(f'{at}: Advanced title size Over did not reach the spec: {spec(pg)["params"]}')
        px = stage()
        tapped('title size Small', 'button[data-ctl="layout.size"][data-v="small"]', lambda x: x['params'].get('layout.size') == 'small', change=False)
        if stage() == px:
            fail(f'{at}: Advanced title sizes Over and Small drew the same stage', spec(pg))
    else:
        fail(f'{at}: no title size control on the Layout tab')
    if find(pg, 'layout', '[data-ctl-next="pick.layout"]'):
        tapped('layout stepper', '[data-ctl-next="pick.layout"]', lambda x: x['pick']['layout'] not in (None, 'graphic-above'))
    # review R21 M6: the Weight stepper on a Swiss design reaches the spec, and the stage's title is drawn at it
    # (under a finish a light weight steps up to the next one its family offers, spec 7.1)
    if find(pg, 'type', '[data-ctl-next="type.weight"]'):
        # where the stepper shows its family's last weight, Next steps round to Auto and the spec does not change: step
        # back instead (bundle 7 fixer: the shown weight hangs on the face the stage drew, 700, 800 or 900 over runs)
        wc = [c for c in pg.evaluate('(x) => window.__rstr.advanced(x)', spec(pg))['tabs']['type'] if c['id'] == 'type.weight']
        shown_w = pg.evaluate('() => { const e = document.querySelector(\'[data-row="type.weight"] .value\'); return e ? e.dataset.fit : null; }')
        last = wc and wc[0]['options'] and str(wc[0]['options'][-1]['label']) == shown_w
        tapped('title weight stepper', '[data-ctl-prev="type.weight"]' if last else '[data-ctl-next="type.weight"]', lambda x: isinstance(x['params'].get('type.weight'), (int, float)))
        x = spec(pg)
        w = x['params'].get('type.weight')
        got = pg.evaluate('(x) => window.__rstr.scene(x).items.find((i) => i.kind === "text" && i.slot === "title").font.weight', x)
        offered = [o['v'] for c in pg.evaluate('(x) => window.__rstr.advanced(x)', x)['tabs']['type'] if c['id'] == 'type.weight' for o in c['options'] if o['v'] is not None]
        want = w if x['finish'] == 'clean' or w >= 400 else min([o for o in offered if o > w], default=w)
        drawn = pg.evaluate('() => window.__rstr.drawn()')
        if got != want:
            fail(f'{at}: Advanced title weight {w} drew the title at {got}, {want} expected', x)
        elif drawn and drawn.get('pairing') != drawn.get('wanted'):
            fail(f'{at}: Advanced title weight {w}: the stage drew {drawn.get("pairing")}, not {drawn.get("wanted")} (its face not loaded)', x)
        else:
            print(f'{at}: Advanced title weight stepper: type.weight {w}, the title drawn at {got}')
    else:
        fail(f'{at}: no title weight stepper on the Type tab of a Swiss design')
    if find(pg, 'type', 'input[data-ctl="type.cap"]'):
        px = stage()
        set_range(pg, 'type.cap', 0.6)
        if spec(pg)['params'].get('type.cap') != 0.6:
            fail(f'{at}: the Size cap range did not reach the spec')
        elif stage() == px:
            fail(f'{at}: the Size cap range drew the same stage')
        tap(pg, '[data-ctl-auto="type.cap"]')
        if 'type.cap' in spec(pg)['params']:
            fail(f'{at}: Auto did not clear the Size cap')
    else:
        fail(f'{at}: no Size cap range on the Type tab')
    if find(pg, 'style', 'input[data-ctl="finish.grain.strength"]'):
        set_range(pg, 'finish.grain.strength', 1.5)
        if spec(pg)['params'].get('finish.grain.strength') != 1.5:
            fail(f'{at}: the finish strength dial did not reach the spec')
    else:
        fail(f'{at}: no finish strength dial on the Style tab')
    if find(pg, 'graphic', 'input[data-ctl^="g."]'):
        cid = pg.get_attribute('input[data-ctl^="g."]', 'data-ctl')
        mx = float(pg.get_attribute(f'input[data-ctl="{cid}"]', 'max'))
        set_range(pg, cid, mx)
        if spec(pg)['params'].get(cid) is None:
            fail(f'{at}: the graphic parameter {cid} did not reach the spec')
    else:
        fail(f'{at}: no graphic parameter range on the Graphic tab')
    if find(pg, 'text', 'button[data-ctl="pos.title"][data-v="low"]'):
        # the seed may already draw the title low: Top and Low each reach the spec and draw different stages
        tap(pg, 'button[data-ctl="pos.title"][data-v="top"]')
        px = stage()
        tapped('title position Low', 'button[data-ctl="pos.title"][data-v="low"]', lambda x: layer(x, 't1')['pos'] == 'low', change=False)
        if stage() == px:
            fail(f'{at}: Advanced title positions Top and Low drew the same stage')
    else:
        fail(f'{at}: no title position on the Text tab')

    # the colour edit (spec 5): in the spec, drawn, kept with Colour locked, cleared by Shuffle without, reset
    if not find(pg, 'colour', 'input[data-colour="0"]'):
        fail(f'{at}: no colour swatch on the Colour tab')
    else:
        px = stage()
        pg.evaluate('() => { const el = document.querySelector(`input[data-colour="0"]`); el.value = "#3a5f8c"; el.dispatchEvent(new Event("input", { bubbles: true })); }')
        idle(pg)
        cs = spec(pg)['pick'].get('colours') or {}
        if '#3a5f8c' not in (cs.get('light') or {}).values():
            fail(f'{at}: the colour edit did not reach the spec: {cs}')
        elif stage() == px:
            fail(f'{at}: the colour edit drew the same stage')
        palettes = pg.evaluate('() => window.__rstr.names("swiss").palettes')
        # review bundle 4 M6: on the phone the edit is saved under pick.colours only, in the one localStorage key
        comes(pg, SAVED_JS)
        st = pg.evaluate('''() => { const keys = Object.keys(localStorage), raw = localStorage.getItem("rstr.app.v1");
            if (!raw) return { keys, raw: null };
            const x = JSON.parse(raw); for (const t of [x.spec, ...(x.back || []), ...(x.kept || [])]) if (t && t.pick) delete t.pick.colours;
            return { keys, raw, rest: JSON.stringify(x).toLowerCase().includes("#3a5f8c") }; }''')
        if [k for k in st['keys'] if k != 'rstr.app.v1']:
            fail(f'{at}: localStorage keys besides the saved state: {st["keys"]}')
        if not st['raw'] or '#3a5f8c' not in st['raw'].lower():
            fail(f'{at}: the colour edit was not saved')
        elif st['rest']:
            fail(f'{at}: the colour edit is saved outside pick.colours')
        pg.click('button[data-lock="colour"]')
        tap(pg, '[data-testid="shuffle"]')
        if spec(pg)['pick'].get('colours') != cs:
            fail(f'{at}: with Colour locked, Shuffle dropped the colour edit')
        pg.click('button[data-lock="colour"]')
        find(pg, 'colour', '[data-testid="colour-reset"]')
        tap(pg, '[data-testid="colour-reset"]')
        if spec(pg)['pick'].get('colours'):
            fail(f'{at}: Reset did not clear the colour edit')
        find(pg, 'colour', 'input[data-colour="0"]')
        pg.evaluate('() => { const el = document.querySelector(`input[data-colour="0"]`); el.value = "#3a5f8c"; el.dispatchEvent(new Event("input", { bubbles: true })); }')
        idle(pg)
        tap(pg, '[data-testid="shuffle"]')
        if spec(pg)['pick'].get('colours'):
            fail(f'{at}: Shuffle with Colour unlocked kept the colour edit')
        if pg.evaluate('() => window.__rstr.names("swiss").palettes') != palettes:
            fail(f'{at}: a colour edit changed a palette list')
    goto(pg, 0)
    print(f'{at}: Advanced controls tapped: a segment, a stepper, ranges and Auto, a position, a colour edit (kept with Colour locked, cleared by Shuffle and Reset)')
    pg.evaluate('(x) => window.__rstr.app.load(x)', s0)
    idle(pg)
    home(pg)
    pg.click('[data-testid="advanced"]')
    return n


def layer(x, lid):
    return next((l for l in x['text'] if l['id'] == lid), {'on': None, 'v': None, 'pos': None})


EIGHT = [
    {'id': 't1', 'level': 'headline', 'v': 'Eight plain words make a long poster title', 'on': True, 'pos': None},
    {'id': 't2', 'level': 'subhead', 'v': 'A modular identity system', 'on': True, 'pos': None},
    {'id': 't3', 'level': 'body', 'v': 'Pick a style, shuffle until something lands, type the words and export.', 'on': True, 'pos': None},
    {'id': 't4', 'level': 'label', 'v': 'Free entry', 'on': True, 'pos': None},
    {'id': 't5', 'level': 'data', 'v': [{'k': 'Where', 'v': 'Lisboa'}, {'k': 'When', 'v': '23 Nov 2026'}], 'on': True, 'pos': None},
    {'id': 't6', 'level': 'caption', 'v': 'Vol. 01 — generated, not drawn', 'on': True, 'pos': None},
    {'id': 't7', 'level': 'headline', 'v': 'Second headline', 'on': True, 'pos': None},
    {'id': 't8', 'level': 'body', 'v': 'One user, one phone.', 'on': False, 'pos': None},
]


def load_with_faces(pg, x, at, fail):
    """Load a design once the faces of the pairing it asks for are loaded (bundle 12 S1), so the scene read after it is
    the one drawn with those faces and not with the bundled default a slow font load leaves in their place."""
    want = pg.evaluate('(x) => window.__rstr.fonts.wanted(x)', x)
    if want and not pg.evaluate('(id) => window.__rstr.fonts.ensure(id, 300000)', want):
        fail(f'{at}: the faces of {want} did not load')
    pg.evaluate('(x) => window.__rstr.app.load(x)', x)
    idle(pg)


CROWD_SEEDS = {'layout': 1001, 'colour': 2001, 'graphic': 3001, 'type': 4001}
CROWD = [{'id': f't{i + 1}', 'level': 'headline', 'v': 'Eight plain words make a long poster title and six more words of it', 'on': True, 'pos': None} for i in range(8)]


def run_layers(pg, at, fail):
    """Text layers (spec 8.6, 10.2, 10.3, row R17): at 8 layers the Text tab fits without scrolling (page chips), in Simple
    and Advanced, every style; Add is off at 8; add, remove, level and move up reach the spec; a flagged layer's row is marked."""
    s0 = spec(pg)
    n = nflag = 0
    for adv in [False, True]:
        if (pg.get_attribute('[data-testid="advanced"]', 'aria-pressed') == 'true') != adv:
            home(pg)
            pg.click('[data-testid="advanced"]')
            idle(pg)
        for style in few_step(STYLES[1 if adv and SMALL else 0:], 2):
            load_with_faces(pg, {**s0, 'style': style, 'text': EIGHT}, at, fail)
            pg.click('[data-tab="text"]')
            pages = npages(pg)
            if pages < 2:
                fail(f'{at}: 8 layers on one page of the Text tab: no page chips')
            rows = set()
            for i in range(pages):
                goto(pg, i)
                pg.evaluate(FRAME_JS)
                for prob in pg.evaluate(LAYOUT_JS)[:6]:
                    fail(f'{at}, 8 layers, {"Advanced" if adv else "Simple"} {style}, text page {i + 1}: {prob}')
                rows |= set(pg.evaluate('() => [...document.querySelectorAll("[data-layer]")].map((e) => e.dataset.layer)'))
                n += 1
            if rows != {l['id'] for l in EIGHT}:
                fail(f'{at}: the Text tab pages show layers {sorted(rows)}, not all eight')
            if not find(pg, 'text', '[data-add]') or pg.is_enabled('[data-add]'):
                fail(f'{at}: Add is not off at 8 layers')
            # a flagged layer is marked on its row
            flagged = pg.evaluate('(x) => window.__rstr.scene(x).flagged || []', spec(pg))
            marked = set()
            for i in range(npages(pg)):
                goto(pg, i)
                marked |= set(pg.evaluate('() => [...document.querySelectorAll("[data-layer][data-flagged]")].map((e) => e.dataset.layer)'))
            if marked != set(flagged):
                fail(f'{at}: {style} flags {flagged} but the rows marked are {sorted(marked)}')
            # a list that always flags (review R17 S7): eight long headlines on 1:1; at least one row is marked and its
            # level button says so (its dot)
            # review R30 E2: the check is about the Text tab's marks, not a dialect: the design left by the checks before
            # (Dialect, Elements, a picked layout, a mood) does not ride along; Swiss in Zurich, the others as drawn
            # bundle 12 S1: the real cause of the random FAIL here. On a slow run the pairing's faces were not loaded
            # when the scene was read, so the engine drew the bundled default (Swiss: Inter Tight), at whose measure
            # the eight headlines fit at 40 px and nothing is flagged (probe: 6 of 200 seeds read before the faces
            # load). Even with the faces loaded, 2 of 200 random seeds (sw-rethink, sw-inter-alegreya) fit all eight at
            # 41 to 43 px, a legal design with nothing to flag; the seeds came from the shuffles before, so the check
            # failed at random. The faces are now loaded before the design is, the seeds and picks are pinned to a crowd
            # that flags in every style (probe 13 Dec 2026: 3 to 7 rows flagged), and a FAIL names the pairing and seeds
            crowd = {**s0, 'style': style, 'format': '1:1', 'text': CROWD, 'seeds': CROWD_SEEDS, 'pick': {**s0['pick'], 'palette': None, 'colours': None, 'pairing': None, 'motif': None, 'dialect': 'zurich' if style == 'swiss' else None, 'elements': None, 'mood': None, 'energy': None, 'layout': None}}
            load_with_faces(pg, crowd, at, fail)
            sc = pg.evaluate('(x) => window.__rstr.scene(x)', spec(pg))
            flagged = sc.get('flagged') or []
            if not flagged:
                fail(f'{at}: {style}: eight long headlines on 1:1 flagged nothing (pairing {sc.get("pairing")}, seeds {spec(pg)["seeds"]})')
            marked, bangs = set(), set()
            for i in range(npages(pg)):
                goto(pg, i)
                marked |= set(pg.evaluate('() => [...document.querySelectorAll("[data-layer][data-flagged]")].map((e) => e.dataset.layer)'))
                # review bundle 6 M7: marked by the button's fill and dot (data-warn), its level word unchanged (no " !"
                # added to shrink it)
                bangs |= set(pg.evaluate('() => [...document.querySelectorAll("[data-layer][data-flagged] [data-level-of][data-warn]")].filter((b) => !b.textContent.includes("!") && getComputedStyle(b, "::after").content !== "none").map((b) => b.dataset.levelOf)'))
            if not marked or marked != set(flagged):
                fail(f'{at}: {style}, eight long headlines: flags {flagged} but the rows marked are {sorted(marked)}')
            if bangs != marked:
                fail(f'{at}: {style}, eight long headlines: marked rows {sorted(marked)} but level buttons marked (dot, no "!") {sorted(bangs)}')
            nflag += len(marked)
        # the row's controls reach the spec
        pg.evaluate('(x) => window.__rstr.app.load({ ...x, style: "swiss", text: x.text.slice(0, 4) })', s0)
        idle(pg)
        find(pg, 'text', '[data-add]')
        for _ in range(6):
            if pg.get_attribute('[data-add]', 'data-add') == 'label':
                break
            pg.click('[data-add-level]')
            idle(pg)
        tap(pg, '[data-add]')
        if [l['level'] for l in spec(pg)['text']][-1:] != ['label'] or len(spec(pg)['text']) != 5:
            fail(f'{at}: Add label did not add a label layer')
        new = spec(pg)['text'][-1]['id']
        find(pg, 'text', f'[data-level-of="{new}"]')
        tap(pg, f'[data-level-of="{new}"]')
        if layer(spec(pg), new).get('level') != 'caption':
            fail(f'{at}: the level button did not step label to caption')
        pg.fill(f'[data-field="{new}"]', 'Added words')
        idle(pg)
        if layer(spec(pg), new)['v'] != 'Added words':
            fail(f'{at}: typing in an added layer did not reach the design')
        # RS-4: it did not come back in the app of 20 Dec nor in this one, with the row's page not looked for; still not proved.
        # bundle 12 S1: the other flake of this check (Carried R20 (from R26) item 2) was a 30 s click timeout here on
        # `[data-more="t5"]`, the row not on the page shown; not reproduced in 40 probe runs alone, so the cause is
        # not proved. The row's page is now found before the tap, and a row on no page is a FAIL that says what is shown
        if not find(pg, 'text', f'[data-more="{new}"]'):
            shown = pg.evaluate('() => [...document.querySelectorAll("[data-layer]")].map((e) => e.dataset.layer + (e.classList.contains("editing") ? " (editing)" : ""))')
            fail(f'{at}: the added layer {new} has no More on any page of the Text tab; rows shown {shown}, layers {[l["id"] for l in spec(pg)["text"]]}')
            return
        pg.click(f'[data-more="{new}"]')
        idle(pg)
        pg.evaluate(FRAME_JS)
        for prob in pg.evaluate(LAYOUT_JS)[:6]:
            fail(f'{at}, {"Advanced" if adv else "Simple"}, a row\'s edit controls: {prob}')
        if adv:
            tap(pg, f'[data-up="{new}"]')
            if spec(pg)['text'][3]['id'] != new:
                fail(f'{at}: Move up did not move the layer')
            find(pg, 'text', f'[data-down="{new}"]')
            tap(pg, f'[data-down="{new}"]')
            if spec(pg)['text'][4]['id'] != new:
                fail(f'{at}: Move down did not move the layer')
        elif pg.query_selector('[data-up]'):
            fail(f'{at}: Simple shows Move up (reorder is Advanced, spec 10.3)')
        if not find(pg, 'text', f'[data-remove="{new}"]'):
            fail(f'{at}: the edit controls closed after a move')
            find(pg, 'text', f'[data-more="{new}"]')
            pg.click(f'[data-more="{new}"]')
        tap(pg, f'[data-remove="{new}"]')
        if any(l['id'] == new for l in spec(pg)['text']):
            fail(f'{at}: Remove did not remove the layer')
    print(f'{at}: Text tab at 8 layers checked on {n} pages (Simple and Advanced, every style): no scroll, controls at least 48 px, nothing wraps; Add off at 8; add, level, type, move up and down, remove reach the spec; flagged rows marked ({nflag} rows of eight long headlines marked with the dot)')
    pg.evaluate('(x) => window.__rstr.app.load(x)', s0)
    idle(pg)
    pg.click('[data-tab="text"]')
    goto(pg, 0)
    if pg.get_attribute('[data-testid="advanced"]', 'aria-pressed') == 'true':
        home(pg)
        pg.click('[data-testid="advanced"]')
        idle(pg)
    home(pg)


def run(b, url, fail):
    for (w, h) in few_of(PHONES, 0):
        at = f'app {w}x{h}'
        pg, errors = open_app(b, url, w, h)
        downloads = []
        pg.on('download', lambda d: downloads.append(d))

        # nothing scrolls, controls at least 48 px, no text wraps or overflows: every tab, page and sheet,
        # first with the design as it opens, then for each style with its longest palette and pairing names
        # picked, in both modes, with a few kept designs so the Kept sheet has thumbnails
        pg.click('[data-testid="keep"]')
        tap(pg, '[data-testid="shuffle"]')
        pg.click('[data-testid="keep"]')
        n = check_layout(pg, at, fail)
        for style in STYLES:
            pal, par = longest(pg, style)
            for mode in few_of(['light', 'dark'], STYLES.index(style)):
                pg.evaluate('([st, pa, pr, md]) => { const x = window.__rstr.spec(); x.style = st; x.mode = md; x.pick.palette = pa; x.pick.pairing = pr; window.__rstr.app.load(x); }', [style, pal['id'], par['id'], mode])
                idle(pg)
                shown = pg.evaluate('() => [...document.querySelectorAll(".lock .val")].map((e) => e.dataset.fit)')
                if pal['name'] not in shown or shown_pairing(par['name']) not in shown:
                    fail(f'{at}: the locks do not show {pal["name"]!r} and {shown_pairing(par["name"])!r}: {shown}')
                n += check_layout(pg, f'{at} {style} {mode} ({pal["name"]}, {par["name"]})', fail)
        print(f'{at}: {n} screens checked: no scroll, nothing spills out of its part, no parts overlap, controls at least 48 px, no text wraps or overflows (widest palette, pairing and style names)')

        # spec 10.1: page chips only when a tab does not fit; four rows fit on a tall screen (review R4 S5)
        if h >= 760:
            # R30: Simple's Mood, Colour and Look tabs fit one page on a tall screen
            for t in ['mood', 'colour', 'look']:
                pg.click(f'[data-tab="{t}"]')
                if npages(pg) != 1:
                    fail(f'{at}: the {t.title()} tab has {npages(pg)} pages on a tall screen, not one')
        # the Text tab (R17): one row per layer and the Add row, four to a page on a tall screen, two on a short one
        pg.click('[data-tab="text"]')
        want = -(-(len(spec(pg)['text']) + 1) // (4 if h >= 760 else 2))
        if npages(pg) != want:
            fail(f'{at}: the Text tab has {npages(pg)} pages for {len(spec(pg)["text"])} layers and the Add row, not {want}')
            home(pg)

        # Style tiles (on Advanced's Style tab since R30), format, Light/Dark on the Colour tab (R30), finish, marks,
        # rerolls, text switches
        to_mode(pg, True)
        pg.click('[data-tab="style"]')
        for style in STYLES:
            if spec(pg)['style'] != style:
                tap(pg, f'button[data-style="{style}"]')
            s = spec(pg)
            if s['style'] != style or pg.get_attribute(f'button[data-style="{style}"]', 'aria-checked') != 'true':
                fail(f'{at}: the {style} tile did not apply')
            blank = pg.evaluate('() => [...document.querySelectorAll(".tile canvas")].filter((c) => c.width < 8).length')
            if blank:
                fail(f'{at}: {blank} style tiles have no live render')
            for fmt in ['1:1', '3:4', '9:16', 'A']:
                if spec(pg)['format'] != fmt:
                    tap(pg, f'button[data-format="{fmt}"]')
                cw, ch = pg.evaluate('() => { const c = document.querySelector("[data-testid=stage]"); return [c.width, c.height]; }')
                if (cw, ch) != SIZES[fmt] or spec(pg)['format'] != fmt:
                    fail(f'{at}: format {fmt} not applied, stage {cw}x{ch}')
                f = pg.evaluate('(s) => window.__rstr.check(s)', spec(pg))
                if f:
                    fail(f'{at} {style} {fmt}: {f[:3]}', )
        to_mode(pg, False)
        find(pg, 'colour', 'button[data-mode]')
        for mode in (['light', 'dark'] if spec(pg)['mode'] == 'dark' else ['dark', 'light']):
            before = spec(pg)
            tap(pg, f'button[data-mode="{mode}"]')
            after = spec(pg)
            if after['mode'] != mode or {**after, 'mode': 0} != {**before, 'mode': 0}:
                fail(f'{at}: Light/Dark on the Colour tab did not change only the mode')
        if pg.query_selector('header [data-mode], header [data-testid="mode"]'):
            fail(f'{at}: a Light/Dark control is still in the header')
        # Finish and Marks (spec 7, row R7): every button is enabled; each changes only the finish or the marks
        # level, and the stage draws it (its pixels change)
        def find_page(sel):
            for i in range(npages(pg)):
                goto(pg, i)
                if pg.query_selector(sel):
                    return i
            return -1
        pg.click('[data-tab="look"]')
        for attr, key, values in [('finish', 'finish', ['grain', 'grunge', 'vhs', 'glitch', 'clean']), ('marks', 'marks', ['light', 'full', 'off'])]:
            for v in values:
                if find_page(f'button[data-{attr}="{v}"]') < 0:
                    fail(f'{at}: no {attr} button {v}')
                    continue
                if pg.get_attribute(f'button[data-{attr}="{v}"]', 'disabled') is not None:
                    fail(f'{at}: the {attr} button {v} is disabled')
                before, stage0 = spec(pg), pg.evaluate('() => window.__rstr.app.stage()')
                tap(pg, f'button[data-{attr}="{v}"]')
                idle(pg)
                after, stage1 = spec(pg), pg.evaluate('() => window.__rstr.app.stage()')
                if after[key] != v or {**after, key: 0} != {**before, key: 0}:
                    fail(f'{at}: the {attr} button {v} did not change only {key}')
                if before[key] != v and stage0 == stage1:
                    fail(f'{at}: {attr} {v} drew the same stage as {before[key]}')
            goto(pg, 0)
        for f in FACETS:
            # New colours is New palettes on the Colour tab (spec 10.2, R30)
            find(pg, 'colour' if f == 'colour' else 'look', f'button[data-reroll="{f}"]')
            before = spec(pg)
            tap(pg, f'button[data-reroll="{f}"]')
            after = spec(pg)
            if after['seeds'][f] == before['seeds'][f] or any(after['seeds'][g] != before['seeds'][g] for g in FACETS if g != f):
                fail(f'{at}: New {f} did not change only the {f} seed')
        goto(pg, 0)
        run_elements(pg, at, fail)
        # The Dialect control (spec 8.1 to 8.3, 10.3). Since R30 it is in Advanced only, on the Layout tab, the first row
        # (Simple shows none: run_elements). For Swiss, Brutalist and Postmodern: the row is there (Vaporwave shows
        # none); each dialect set draws its own layouts; Shuffle keeps it; a style change clears it
        s0 = spec(pg)
        nd = [0]
        def dfail(msg, sp=None):
            nd[0] += 1
            fail(msg, sp)
        frames = {'basel': ['letter', 'contrast', 'counter'], 'programme': ['matrix', 'strip', 'modules'], 'now': ['edge', 'orbit', 'ticket'],
                  'raw': ['document', 'frames', 'clash'], 'neo': ['cards', 'window', 'billboard']}
        def drew(d, frame):
            return (frame in frames[d]) if d in frames else (frame.startswith('copy-') if d == 'photocopy' else not frame.startswith('copy-') if d == 'icecream' else True)
        to_mode(pg, True)
        for st, ds in [('vapor', []), ('swiss', ['basel', 'programme', 'now', 'zurich']), ('brutal', ['raw', 'neo', 'heavy']), ('pomo', ['photocopy', 'icecream'])]:
            pg.evaluate('([x, st]) => window.__rstr.app.load({ ...x, style: st, pick: { ...x.pick, dialect: null, layout: null, motif: null, mood: null } })', [s0, st])
            idle(pg)
            has = find(pg, 'layout', '[data-row="pick.dialect"]')
            if has != bool(ds):
                dfail(f'{at}: the Advanced Layout tab {"shows no" if ds else "shows a"} Dialect control for {st}')
            if has:
                n += check_layout(pg, f'{at} {st} Dialect row (Advanced)', dfail, ['layout'])
            for d in ds:
                if st == 'brutal' or st == 'pomo':
                    # four options or fewer: a row of segments, each with its value
                    find(pg, 'layout', f'button[data-ctl="pick.dialect"][data-v="{d}"]')
                    tap(pg, f'button[data-ctl="pick.dialect"][data-v="{d}"]')
                else:
                    pg.evaluate('([x, d]) => window.__rstr.app.load({ ...x, pick: { ...x.pick, dialect: d, layout: null } })', [spec(pg), d])
                    idle(pg)
                if spec(pg)['pick'].get('dialect') != d:
                    dfail(f'{at}: {st} Dialect {d} set pick.dialect {spec(pg)["pick"].get("dialect")}')
                for k in range(2):
                    frame = pg.evaluate('(x) => window.__rstr.scene(x).frame', spec(pg))
                    if not drew(d, frame):
                        dfail(f'{at}: {st} Dialect {d} drew {frame}', spec(pg))
                    tap(pg, '[data-testid="shuffle"]')
                    if spec(pg)['pick'].get('dialect') != d:
                        dfail(f'{at}: Shuffle dropped the {st} dialect {d}')
            if ds:
                other = 'brutal' if st != 'brutal' else 'swiss'
                tap_style(pg, other)
                tap_style(pg, st)
                if spec(pg)['pick'].get('dialect') is not None:
                    dfail(f'{at}: a style change kept the {st} dialect {spec(pg)["pick"].get("dialect")}')
        if not nd[0]:
            print(f'{at}: Dialect in Advanced only: Swiss, Brutalist and Postmodern each draw their own layouts per dialect; Shuffle keeps it; a style change clears it; none for Vaporwave')
        # the Paper edge switch: on the Advanced Type tab (spec 10.3, Carried R10 from R6), for a photocopy design
        pg.evaluate('(x) => window.__rstr.app.load({ ...x, style: "pomo", pick: { ...x.pick, dialect: "photocopy", layout: null, mood: null } })', s0)
        idle(pg)
        to_mode(pg, False)
        if pg.query_selector('[data-testid="paper-edge"]'):
            fail(f'{at}: the Paper edge switch shows in Simple')
        to_mode(pg, True)
        if not find(pg, 'type', '[data-testid="paper-edge"]'):
            fail(f'{at}: no Paper edge switch on the Advanced Type tab')
        else:
            n += check_layout(pg, f'{at} pomo Paper edge row', fail, ADV_TABS)
            find(pg, 'type', '[data-testid="paper-edge"]')
            tap(pg, '[data-testid="paper-edge"]')
            if spec(pg)['params'].get('pomo.paperEdge') is not False:
                fail(f'{at}: Paper edge off did not reach the spec')
            if not find(pg, 'type', '[data-testid="paper-edge"]'):
                fail(f'{at}: the Paper edge switch went away once off')
            else:
                tap(pg, '[data-testid="paper-edge"]')
            if 'pomo.paperEdge' in spec(pg)['params']:
                fail(f'{at}: Paper edge on did not clear the value')
            goto(pg, 0)
        to_mode(pg, False)
        home(pg)
        goto(pg, 0)
        pg.evaluate('(x) => window.__rstr.app.load(x)', s0)
        idle(pg)
        pg.click('[data-tab="text"]')
        before = spec(pg)
        # the switch is under the row's More (review R17 M2: the field keeps its width)
        tap(pg, '[data-more="t1"]')
        tap(pg, 'button[data-layer-on="t1"]')
        if layer(spec(pg), 't1')['on'] == layer(before, 't1')['on']:
            fail(f'{at}: the headline switch did nothing')
        tap(pg, 'button[data-layer-on="t1"]')
        tap(pg, '[data-done="t1"]')
        pg.fill('[data-field="t1"]', 'Typed title')
        idle(pg)
        if layer(spec(pg), 't1')['v'] != 'Typed title':
            fail(f'{at}: typing the headline did not reach the design')
        home(pg)

        # Back restores the previous design exactly: the spec and the stage's pixels, step by step
        steps = [
            # R30: a mood tile in place of a style tile; Light/Dark and New palettes on the Colour tab
            ('[data-testid="shuffle"]', None), ('[data-tab="mood"]', 'button[data-mood="quirky"]'), ('button[data-format="3:4"]', None),
            ('[data-tab="colour"]', 'mode'), (None, 'mode'),
            ('[data-tab="text"]', 'type'), ('[data-more="t2"]', 'button[data-layer-on="t2"]'), ('[data-tab="mood"]', 'button[data-mood="dreamy"]'),
            (None, '[data-testid="shuffle"]'), (None, 'button[data-format="1:1"]'), ('[data-tab="colour"]', 'button[data-reroll-page]'),
            ('[data-tab="mood"]', '[data-testid="shuffle"]'),
            # Advanced (review R10 S4): a range dragged (three input events, one Back step, spec 10.1) and a colour
            # edited (two input events, one step)
            (None, 'adv-range'), (None, 'adv-colour'),
        ]
        hist = []
        for pre, act in steps:
            if pre and act:
                pg.click(pre)
            sel = act or pre
            hist.append((json.dumps(spec(pg), sort_keys=True), pg.evaluate('() => window.__rstr.app.stage()')))
            if sel == 'mode':
                find(pg, 'colour', 'button[data-mode]')
                sel = f'button[data-mode="{"light" if spec(pg)["mode"] == "dark" else "dark"}"]'
            if sel == 'type':
                find(pg, 'text', '[data-field="t2"]')
                pg.click('[data-field="t2"]')
                pg.keyboard.press('End')
                pg.keyboard.type(' xyz')
                idle(pg)
            elif sel == 'adv-range':
                if pg.get_attribute('[data-testid="advanced"]', 'aria-pressed') != 'true':
                    pg.click('[data-testid="advanced"]')
                    idle(pg)
                cid = None
                for tab in ['type', 'layout', 'graphic', 'style']:
                    if find(pg, tab, 'input[type="range"][data-ctl]'):
                        cid = pg.get_attribute('input[type="range"][data-ctl]', 'data-ctl')
                        break
                if not cid:
                    fail(f'{at}: Back test: no range control in Advanced')
                else:
                    lo, hi = (float(pg.get_attribute(f'input[data-ctl="{cid}"]', k)) for k in ('min', 'max'))
                    for t in (0.2, 0.35, 0.1):
                        set_range(pg, cid, lo + (hi - lo) * t)
            elif sel == 'adv-colour':
                if not find(pg, 'colour', 'input[data-colour="0"]'):
                    fail(f'{at}: Back test: no colour swatch on the Colour tab')
                for col in ('#3a5f8c', '#5c2a7e'):
                    pg.evaluate('(c) => { const el = document.querySelector(`input[data-colour="0"]`); el.value = c; el.dispatchEvent(new Event("input", { bubbles: true })); }', col)
                    idle(pg)
            elif sel == 'button[data-reroll-page]':
                for i in range(npages(pg)):
                    goto(pg, i)
                    if pg.query_selector('button[data-reroll="colour"]'):
                        break
                tap(pg, 'button[data-reroll="colour"]')
                goto(pg, 0)
            else:
                tap(pg, sel)
            if json.dumps(spec(pg), sort_keys=True) == hist[-1][0]:
                fail(f'{at}: Back test step {sel} did not change the design')
        home(pg)
        nb = len(pg.evaluate('() => window.__rstr.app.state().back'))
        for i in range(len(steps)):
            pg.click('[data-testid="back"]')
            idle(pg)
            want_spec, want_px = hist.pop()
            got = json.dumps(spec(pg), sort_keys=True)
            if got != want_spec:
                fail(f'{at}: Back {i + 1} did not restore the design: got {got}, want {want_spec}')
                break
            px = pg.evaluate('() => window.__rstr.app.stage()')
            if px != want_px:
                fail(f'{at}: Back {i + 1} restored the spec but the stage drew different pixels')
                break
        if len(pg.evaluate('() => window.__rstr.app.state().back')) != nb - len(steps):
            fail(f'{at}: Back did not take exactly one step per tap')
        if pg.get_attribute('[data-testid="advanced"]', 'aria-pressed') == 'true':
            pg.click('[data-testid="advanced"]')
            idle(pg)
        print(f'{at}: Back restored {len(steps)} designs exactly (spec and stage pixels), typing in a field is one step, so is a range drag and a colour edit')

        # export (spec 10.1, R16): all four formats at 1x in JPEG, PNG and WebP; 2x and 3x; Print with its bleed; files of
        # exactly their pixels, named rstr-<seed>-<format>-<width>
        def save_files(want_n, label):
            downloads.clear()
            pg.click('[data-testid="save"]')
            t0 = time.time()
            while len(downloads) < want_n and time.time() - t0 < HANG / 1000:
                later(pg, 100)
            if len(downloads) != want_n:
                fail(f'{at}: {label} gave {len(downloads)} files, not {want_n}')
            got = {}
            for d in downloads:
                im = Image.open(d.path())
                got[d.suggested_filename] = (im.format, im.size)
            return got
        pg.click('[data-testid="export"]')
        pg.wait_for_selector('[data-testid="export-sheet"]')
        for f in SIZES:
            if pg.get_attribute(f'button[data-fmt="{f}"]', 'aria-pressed') != 'true':
                pg.click(f'button[data-fmt="{f}"]')
        pg.click('button[data-size="1x"]')
        label = pg.inner_text('[data-testid="save"]').strip().lower()
        if '4 files' not in label:
            fail(f'{at}: the Save button says {label!r} with four formats chosen')
        cur = spec(pg)
        for kind, fmt_name in [('jpeg', 'JPEG'), ('png', 'PNG'), ('webp', 'WEBP')]:
            pg.click(f'button[data-kind="{kind}"]')
            got = save_files(4, f'Save {kind}')
            for f, px in SIZES.items():
                name = pg.evaluate('([s, f, k]) => window.__rstr.app.fileName(s, f, "1x", false, k)', [cur, f, kind])
                if not name.startswith('rstr-') or not name.endswith(f'-{px[0]}.' + {'jpeg': 'jpg', 'png': 'png', 'webp': 'webp'}[kind]) or got.get(name) != (fmt_name, px):
                    fail(f'{at}: export {kind} {f}: want {name} {fmt_name} {px}, got {got}')
        # 2x and 3x of one format
        for f in ['1:1', '9:16', 'A']:
            pg.click(f'button[data-fmt="{f}"]')
        pg.click('button[data-kind="jpeg"]')
        for z, k in [('2x', 2), ('3x', 3)]:
            pg.click(f'button[data-size="{z}"]')
            got = save_files(1, f'Save 3:4 {z}')
            want = (1080 * k, 1440 * k)
            if list(got.values()) != [('JPEG', want)] or not list(got)[0].endswith(f'-3x4-{want[0]}.jpg'):
                fail(f'{at}: export 3:4 {z}: got {got}, want a JPEG of {want}')
        # Print is A3: it takes the A format alone; the bleed row, the sRGB line; 3579 x 5032 with the bleed
        pg.click('button[data-fmt="A"]')
        if pg.query_selector('button[data-size="print"]') is None:
            fail(f'{at}: no Print size with A ticked')
        else:
            pg.click('button[data-size="print"]')
            on = [f for f in SIZES if pg.get_attribute(f'button[data-fmt="{f}"]', 'aria-pressed') == 'true']
            if on != ['A']:
                fail(f'{at}: Print left formats {on} ticked, want A alone')
            info = pg.inner_text('[data-testid="export-info"]')
            if 'sRGB' not in info or '3508' not in info:
                fail(f'{at}: the Print sheet says {info!r}: no sRGB line or no A3 pixels')
            pg.click('button[data-bleed="3mm"]')
            pg.click('button[data-kind="png"]')
            pg.evaluate('() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
            for p_ in pg.evaluate(LAYOUT_JS)[:6]:
                fail(f'{at}, export sheet with Print and bleed: {p_}')
            got = save_files(1, 'Save Print with bleed')
            if list(got.values()) != [('PNG', (3579, 5032))] or not list(got)[0].endswith('-A-3579.png'):
                fail(f'{at}: Print with bleed: got {got}, want a PNG of 3579 x 5032')
            pg.click('button[data-bleed="off"]')
            pg.click('button[data-size="1x"]')
        pg.click('button[data-fmt="3:4"]')
        pg.click('button[data-fmt="A"]')
        share = pg.query_selector('[data-testid="share"]')
        can = pg.evaluate('() => typeof navigator.canShare === "function" && (() => { try { return navigator.canShare({files: [new File([new Blob(["x"])], "x.jpg", {type: "image/jpeg"})]}); } catch (e) { return false; } })()')
        if bool(share) != bool(can):
            fail(f'{at}: Share shown {bool(share)} but the browser can share files {can}')
        pg.click('[data-testid="close"]')
        print(f'{at}: export gave the four formats at 1x in JPEG, PNG and WebP, 3:4 at 2x and 3x, and A3 Print with its bleed (3579 x 5032), each of exactly its pixels')

        # reload brings back the design, Back steps, Kept, locks and the Simple/Advanced switch
        tap(pg, '[data-testid="shuffle"]')
        pg.click('[data-testid="keep"]')
        tap(pg, '[data-testid="shuffle"]')
        pg.click('button[data-lock="graphic"]')
        pg.click('[data-testid="advanced"]')
        idle(pg)
        st = pg.evaluate('() => window.__rstr.app.state()')
        if len(st['kept']) < 3 or len(st['back']) < 3:
            fail(f'{at}: before reload, {len(st["kept"])} kept and {len(st["back"])} Back steps; the test needs more')
        if pg.get_attribute('[data-testid="advanced"]', 'aria-pressed') != 'true':
            fail(f'{at}: before reload, Advanced is not on')
        # wait for the autosave effect to have written this state, or the reload races it (review bundle 2 S1)
        try:
            pg.wait_for_function('''() => {
                const s = JSON.parse(localStorage.getItem('rstr.app.v1') || '{}');
                const want = window.__rstr.app.state(), k = (x) => JSON.stringify(x);
                return s.advanced === true && k(s.spec) === k(want.spec) && k(s.kept) === k(want.kept)
                    && k(s.locks) === k(want.locks) && k(s.back) === k(want.back);
            }''')
        except Exception:
            fail(f'{at}: before reload, the autosave did not write the design, Kept, locks and Advanced ')
        pg.reload()
        pg.wait_for_function('window.__rstr !== undefined')
        pg.evaluate('() => window.__rstr.ready')
        idle(pg)
        st2 = pg.evaluate('() => window.__rstr.app.state()')
        for k in ['spec', 'back', 'kept', 'locks']:
            if json.dumps(st2[k], sort_keys=True) != json.dumps(st[k], sort_keys=True):
                fail(f'{at}: reload did not bring back {k}')
        if pg.get_attribute('[data-testid="advanced"]', 'aria-pressed') != 'true':
            fail(f'{at}: reload did not bring back Advanced')
        if [t.get_attribute('data-tab') for t in pg.query_selector_all('[data-tab]')] != ADV_TABS:
            fail(f'{at}: Advanced should show its seven tabs {ADV_TABS} (spec 10.3, R10, R14)')
        if pg.evaluate('() => window.__rstr.app.stage()') == '':
            fail(f'{at}: after reload the stage is empty')
        pg.click('[data-testid="back"]')
        idle(pg)
        if json.dumps(spec(pg), sort_keys=True) != json.dumps(st['back'][-1], sort_keys=True):
            fail(f'{at}: after reload, Back did not restore the step before')
        pg.click('[data-testid="advanced"]')
        pg.click('button[data-lock="graphic"]')
        print(f'{at}: reload brought back the design, {len(st["back"])} Back steps, {len(st["kept"])} kept, the locks and Advanced')

        # a ?s= link over a saved design: the link opens, the saved design is one Back step away; a broken link
        # changes nothing (review R4 S2)
        st = pg.evaluate('() => window.__rstr.app.state()')
        link = {**st['spec'], 'style': 'brutal' if st['spec']['style'] != 'brutal' else 'swiss', 'seeds': {**st['spec']['seeds'], 'layout': 4242}}
        pg.goto(url + '?s=' + urllib.parse.quote(json.dumps(link)))
        pg.wait_for_function('window.__rstr !== undefined')
        pg.evaluate('() => window.__rstr.ready')
        idle(pg)
        now = spec(pg)
        if now['style'] != link['style'] or now['seeds']['layout'] != 4242:
            fail(f'{at}: a ?s= link did not open its design')
        pg.click('[data-testid="back"]')
        idle(pg)
        if json.dumps(spec(pg), sort_keys=True) != json.dumps(st['spec'], sort_keys=True):
            fail(f'{at}: after opening a ?s= link, Back did not bring back the saved design')
        before = pg.evaluate('() => window.__rstr.app.state()')
        pg.goto(url + '?s=garbage')
        pg.wait_for_function('window.__rstr !== undefined')
        pg.evaluate('() => window.__rstr.ready')
        idle(pg)
        if json.dumps(pg.evaluate('() => window.__rstr.app.state()'), sort_keys=True) != json.dumps(before, sort_keys=True):
            fail(f'{at}: a broken ?s= link changed the saved state')
        print(f'{at}: a ?s= link opened over a saved design with that design one Back step away; a broken link changed nothing')

        # storage full: a note says what was not saved; it goes when saving works again (review R4 S3)
        pg.evaluate('''() => { const o = Storage.prototype.setItem; window.__setItem = o;
          Storage.prototype.setItem = function (k, v) { if (JSON.parse(v).back.length) throw new DOMException('full', 'QuotaExceededError'); return o.call(this, k, v); }; }''')
        tap(pg, '[data-testid="shuffle"]')
        t1 = pg.inner_text('[data-testid="save-note"]') if pg.query_selector('[data-testid="save-note"]') else ''
        pg.evaluate('''() => { Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }; }''')
        tap(pg, '[data-testid="shuffle"]')
        t2 = pg.inner_text('[data-testid="save-note"]') if pg.query_selector('[data-testid="save-note"]') else ''
        if 'Back steps not saved' not in t1:
            fail(f'{at}: with Back too big to save, the note says {t1!r}')
        if not t2.startswith('Not saved on this phone'):
            fail(f'{at}: with storage full, the note says {t2!r}')
        for p in pg.evaluate(LAYOUT_JS)[:6]:
            fail(f'{at}, storage note shown: {p}')
        pg.evaluate('() => { Storage.prototype.setItem = window.__setItem; }')
        tap(pg, '[data-testid="shuffle"]')
        if pg.query_selector('[data-testid="save-note"]'):
            fail(f'{at}: the storage note stayed after saving worked again')
        print(f'{at}: storage full showed a note (Back steps dropped first), and it went once saving worked')

        # Kept: tap opens a design, hold deletes it
        kept = pg.evaluate('() => window.__rstr.app.state().kept')
        pg.click('[data-testid="kept"]')
        pg.wait_for_selector('[data-testid="kept-sheet"]')
        cells = pg.query_selector_all('[data-kept]')
        if len(cells) != min(6, len(kept)):
            fail(f'{at}: Kept shows {len(cells)} of {len(kept)}')
        if not comes(pg, '() => [...document.querySelectorAll("[data-kept] canvas")].every((c) => c.width >= 8)'):
            fail(f'{at}: a Kept thumbnail is blank')
        pg.click('[data-kept="1"]')
        idle(pg)
        if json.dumps(spec(pg), sort_keys=True) != json.dumps(kept[1], sort_keys=True) or pg.query_selector('[data-testid="kept-sheet"]'):
            fail(f'{at}: tapping a kept design did not open it')
        pg.click('[data-testid="kept"]')
        box = pg.query_selector('[data-kept="0"]').bounding_box()
        pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
        pg.mouse.down()
        # the hold is the page's own timer: the finger stays until it has fired
        comes(pg, '(n) => window.__rstr.app.state().kept.length < n', len(kept))
        pg.mouse.up()
        later(pg, 100)
        k2 = pg.evaluate('() => window.__rstr.app.state().kept')
        if len(k2) != len(kept) - 1 or json.dumps(k2, sort_keys=True) != json.dumps(kept[1:], sort_keys=True):
            fail(f'{at}: holding a kept design did not delete it ({len(kept)} -> {len(k2)})')
        if pg.query_selector('[data-testid="kept-sheet"]') is None:
            fail(f'{at}: holding a kept design opened it')
        pg.click('[data-testid="close"]')
        print(f'{at}: Kept: tap opened a design, hold deleted one')

        if errors:
            fail(f'{at}: page errors {errors[:3]}')
        pg.close()


def run_apart(b, url, fail):
    """The locks, Advanced and the text layers: what of `run` begins from any design, each on a page that nothing else has touched."""
    for (w, h) in few_of(PHONES, 0):
        at = f'app {w}x{h}'
        pg, errors = open_app(b, url, w, h)
        # a locked facet survives 50 shuffles: its seed, its pick and what it draws; the other facets change
        for f in [f for f in FACETS if mine(f'{at} lock {f}')]:
            s = spec(pg)
            names = pg.evaluate('(st) => window.__rstr.names(st)', s['style'])
            if f == 'colour':
                s['pick']['palette'] = names['palettes'][-1]['id']
            if f == 'type':
                s['pick']['pairing'] = names['pairings'][0]['id']
            pg.evaluate('(x) => window.__rstr.app.load(x)', s)
            idle(pg)
            pg.click(f'button[data-lock="{f}"]')
            if pg.get_attribute(f'button[data-lock="{f}"]', 'aria-pressed') != 'true':
                fail(f'{at}: the {f} lock does not show as locked')
            first = spec(pg)
            sc0 = pg.evaluate('(x) => window.__rstr.scene(x)', first)
            moved = set()
            for i in range(few(50, 10)):
                prev = spec(pg)
                tap(pg, '[data-testid="shuffle"]')
                now = spec(pg)
                if now['seeds'][f] != first['seeds'][f] or now['pick'][PICK_OF[f]] != first['pick'][PICK_OF[f]]:
                    fail(f'{at}: {f} locked, shuffle {i + 1} changed it', now)
                    break
                sc = pg.evaluate('(x) => window.__rstr.scene(x)', now)
                if f == 'colour' and sc['palette'] != sc0['palette']:
                    fail(f'{at}: colour locked, shuffle {i + 1} drew palette {sc["palette"]} not {sc0["palette"]}', now)
                    break
                if f == 'type' and pg.evaluate('(x) => window.__rstr.fonts.wanted(x)', now) != pg.evaluate('(x) => window.__rstr.fonts.wanted(x)', first):
                    fail(f'{at}: type locked, shuffle {i + 1} asked for another pairing', now)
                    break
                moved |= {g for g in FACETS if now['seeds'][g] != prev['seeds'][g]}
            if moved != set(FACETS) - {f}:
                fail(f'{at}: with {f} locked, {few(50, 10)} shuffles changed only {sorted(moved)}')
            pg.click(f'button[data-lock="{f}"]')
            print(f'{at}: {f} locked survived {few(50, 10)} shuffles')
        run_advanced(pg, at, fail)
        if mine(f'{at} layers'):
            run_layers(pg, at, fail)
        if errors:
            fail(f'{at}: page errors {errors[:3]}')
        pg.close()


def test_jpegs(tmp):
    """Two photos as a phone gives them: a landscape picture stored sideways with EXIF orientation 6 (the camera was
    held upright, so the app must show it 1200 x 1600), and a plain landscape one."""
    import os
    from PIL import Image as I, ImageDraw
    out = []
    for name, (w, h), orient in [('upright.jpg', (1600, 1200), 6), ('wide.jpg', (2400, 1500), 1)]:
        im = I.new('RGB', (w, h), (30, 60, 110))
        d = ImageDraw.Draw(im)
        for i in range(0, w, 40):
            d.rectangle([i, h // 2, i + 20, h], fill=(220, 200, 150))
        d.ellipse([w // 3, h // 8, w // 3 + h // 4, h // 8 + h // 4], fill=(255, 240, 200))
        ex = I.Exif()
        ex[0x0112] = orient
        p = os.path.join(tmp, name)
        im.save(p, quality=90, exif=ex.tobytes())
        out.append(p)
    return out


def test_many(tmp, n):
    """n small photos, each a different colour, for the memory check (review R14 S4)."""
    import os
    from PIL import Image as I
    out = []
    for i in range(n):
        p = os.path.join(tmp, f'many{i}.jpg')
        I.new('RGB', (600 + 10 * i, 800), (20 * i, 255 - 20 * i, 90)).save(p, quality=85)
        out.append(p)
    return out


def run_photo(b, url, fail):
    """Row R14 in the app (spec 8.9, 10.2, 10.3): Add a photo from the phone through the Photo tab, its orientation
    corrected; the stage draws it; it survives reload; New crop and Remove; Shuffle with Layout locked holds where it
    sits; export with it; prune keeps what Back or Kept holds and deletes the rest; decoded photos are released; and no
    network request carries image data (every request, the service worker's too, is a GET with no body, no URL over
    2 KB, no query to this host, none to a host but this one and the font hosts; no websocket)."""
    import tempfile
    from urllib.parse import urlparse
    at = 'photo 412x915'
    pg, errors = open_app(b, url, 412, 915)
    host = urlparse(url).netloc
    reqs, sockets, reg, peak = [], [], [], 0
    # on the context, so requests the app's service worker makes itself are seen too (review R14 S3)
    pg.context.on('request', lambda r: reqs.append((r.method, r.url, r.post_data_buffer)))
    pg.on('websocket', lambda w: sockets.append(w.url))
    with tempfile.TemporaryDirectory() as tmp:
        upright, wide = test_jpegs(tmp)
        pg.click('[data-tab="photo"]')
        for p in pg.evaluate(LAYOUT_JS)[:6]:
            fail(f'{at}, Photo tab without a photo: {p}')
        if not pg.query_selector('[data-testid="photo-add"]') or pg.get_attribute('[data-testid="photo-remove"]', 'disabled') is None:
            fail(f'{at}: the Photo tab has no Add, or Remove is live with no photo')
        before = spec(pg)
        pg.set_input_files('[data-testid="photo-input"]', upright)
        try:
            pg.wait_for_function('() => !!window.__rstr.spec().photo')
        except Exception:
            fail(f'{at}: choosing a photo did not put it on the design')
            pg.close()
            return
        idle(pg)
        s = spec(pg)
        pid = s['photo']['id']
        info = pg.evaluate('(id) => window.__rstr.photo.info(id)', pid)
        if not info or (info['w'], info['h']) != (1200, 1600):
            fail(f'{at}: a 1600 x 1200 photo with EXIF orientation 6 was kept as {info} (want 1200 x 1600, orientation corrected)')
        if {k: v for k, v in s.items() if k != 'photo'} != {k: v for k, v in before.items() if k != 'photo'}:
            fail(f'{at}: adding a photo changed more than the photo')
        sc = pg.evaluate('(s) => window.__rstr.scene(s)', s)
        if not any(i['kind'] == 'graphic' and i['name'] == 'photo' for i in sc['items']):
            fail(f'{at}: the design with a photo draws none')
        for p in pg.evaluate(LAYOUT_JS)[:6]:
            fail(f'{at}, Photo tab with a photo: {p}')
        # New crop moves the crop alone
        tap(pg, '[data-testid="photo-crop"]')
        s2 = spec(pg)
        if not (s2['photo'] and s2['photo']['place'] and 'crop' in s2['photo']['place']) or s2['seeds'] != s['seeds']:
            fail(f'{at}: New crop did not set a crop alone: {s2["photo"]}')
        # Layout locked: Shuffle holds the photo's role and crop
        pg.click('button[data-lock="layout"]')
        g0 = [i for i in pg.evaluate('(s) => window.__rstr.scene(s)', spec(pg))['items'] if i['kind'] == 'graphic' and i['name'] == 'photo']
        tap(pg, '[data-testid="shuffle"]')
        g1 = [i for i in pg.evaluate('(s) => window.__rstr.scene(s)', spec(pg))['items'] if i['kind'] == 'graphic' and i['name'] == 'photo']
        s1 = spec(pg)
        if not g0 or not g1 or (g0[0]['params']['role'], g0[0]['params']['scale']) != (g1[0]['params']['role'], g1[0]['params']['scale']):
            fail(f'{at}: with Layout locked, Shuffle moved the photo')
        # Carried R12 (from R17): the lock holds the role by pinning the one drawn, and the crop seed with it
        elif not s1['photo'] or (s1['photo']['place'] or {}).get('role') != g0[0]['params']['role'] or (s1['photo']['place'] or {}).get('crop') != s2['photo']['place'].get('crop'):
            fail(f'{at}: with Layout locked, Shuffle did not pin the photo\'s role and crop: {s1["photo"]}')
        pg.click('button[data-lock="layout"]')
        # row R15: the Treatment tiles (spec 10.2) pick a treatment by hand, which the design draws; Auto gives it back
        for i in range(npages(pg)):
            goto(pg, i)
            if pg.query_selector('button[data-treat="threshold"]'):
                break
        if not pg.query_selector('button[data-treat="threshold"]'):
            fail(f'{at}: the Photo tab has no Treatment tiles')
        else:
            px0 = pg.evaluate('() => window.__rstr.pixels(window.__rstr.spec())')
            t0 = [i for i in pg.evaluate('(s) => window.__rstr.scene(s)', spec(pg))['items'] if i['kind'] == 'graphic' and i['name'] == 'photo'][0]['params'].get('treat')
            tap(pg, 'button[data-treat="threshold"]')
            s4 = spec(pg)
            g4 = [i for i in pg.evaluate('(s) => window.__rstr.scene(s)', s4)['items'] if i['kind'] == 'graphic' and i['name'] == 'photo']
            if s4['photo']['treatment'] != 'threshold' or not g4 or g4[0]['params'].get('treat') != 'threshold':
                fail(f'{at}: the Threshold tile did not put the treatment on the design ({s4["photo"]})')
            elif t0 != 'threshold' and pg.evaluate('() => window.__rstr.pixels(window.__rstr.spec())') == px0:
                fail(f'{at}: the Threshold tile drew the same pixels')
            if pg.get_attribute('button[data-treat="threshold"]', 'aria-checked') != 'true':
                fail(f'{at}: the Threshold tile is not shown as on')
            # review R15 M7: with Threshold on, no tile is marked as drawn by Auto
            if pg.evaluate('() => document.querySelectorAll("button[data-drawn]").length'):
                fail(f'{at}: a tile is marked as drawn by Auto while Threshold is picked by hand')
            tap(pg, 'button[data-treat="auto"]')
            if spec(pg)['photo']['treatment'] is not None:
                fail(f'{at}: Auto did not give the treatment back to the graphic stream')
            # review R15 M7: while Auto is on, the tile of the treatment drawn is marked, and only it
            t5 = [i for i in pg.evaluate('(s) => window.__rstr.scene(s)', spec(pg))['items'] if i['kind'] == 'graphic' and i['name'] == 'photo'][0]['params'].get('treat')
            marked = pg.evaluate('() => [...document.querySelectorAll("button[data-drawn]")].map((b) => b.dataset.treat)')
            if marked != [t5]:
                fail(f'{at}: with Auto on, the tiles marked as drawn are {marked}, the design draws {t5}')
            # review R15 S5: each row of Treatment tiles sets its labels at one size
            sizes = pg.evaluate('() => [...document.querySelectorAll("[data-fit-row]")].map((r) => [...new Set([...r.querySelectorAll("[data-fit]")].map((l) => getComputedStyle(l).fontSize))])')
            for k, z in enumerate(sizes):
                if len(z) > 1:
                    fail(f'{at}: Treatment tile row {k} sets its labels at {len(z)} sizes {z}')
            goto(pg, 0)
        # Advanced: the Photo tab carries role, scale and offset, the treatment tiles and its parameters
        pg.click('[data-testid="advanced"]')
        pg.click('[data-tab="photo"]')
        ids = set()
        for i in range(npages(pg)):
            goto(pg, i)
            ids |= set(pg.evaluate('() => [...document.querySelectorAll("[data-row]")].map((e) => e.dataset.row)'))
            for p in pg.evaluate(LAYOUT_JS)[:6]:
                fail(f'{at}, Advanced Photo tab page {i + 1}: {p}')
        goto(pg, 0)
        want = {'photo-file', 'photo-crop', 'photo-treat-0', 'photo-treat-1', 'photo.role', 'photo.scale', 'photo.x', 'photo.y'}
        if not want <= ids:
            fail(f'{at}: the Advanced Photo tab lacks {sorted(want - ids)}')
        pg.click('[data-testid="advanced"]')
        # reload: the design and its photo come back from the phone
        st = spec(pg)
        comes(pg, SAVED_JS)
        pg.reload()
        pg.wait_for_function('window.__rstr !== undefined')
        pg.evaluate('() => window.__rstr.ready')
        idle(pg)
        s3 = spec(pg)
        info = pg.evaluate('(id) => window.__rstr.photo.info(id)', pid)
        if not s3.get('photo') or s3['photo']['id'] != pid or not info or not info['img']:
            fail(f'{at}: after reload the photo did not come back ({s3.get("photo")}, {info})')
        elif not any(i['kind'] == 'graphic' and i['name'] == 'photo' for i in pg.evaluate('(s) => window.__rstr.scene(s)', s3)['items']):
            fail(f'{at}: after reload the design draws no photo')
        if json.dumps(s3, sort_keys=True) != json.dumps(st, sort_keys=True):
            fail(f'{at}: reload did not bring back the design with its photo')
        # Change: a second photo replaces the first; Remove takes it off the design
        # export with the photo on the design: the other path its pixels take (review R14 S3)
        pg.click('[data-testid="export"]')
        pg.wait_for_selector('[data-testid="export-sheet"]')
        pg.click('button[data-kind="jpeg"]')
        downloads = []
        pg.on('download', lambda d: downloads.append(d))
        pg.click('[data-testid="save"]')
        t0 = time.time()
        while not downloads and time.time() - t0 < HANG / 1000:
            later(pg, 100)
        if not downloads:
            fail(f'{at}: export with a photo gave no file')
        pg.click('[data-testid="close"]')
        pg.click('[data-tab="photo"]')
        pg.set_input_files('[data-testid="photo-input"]', wide)
        try:
            pg.wait_for_function('(id) => { const p = window.__rstr.spec().photo; return p && p.id !== id; }', arg=pid)
        except Exception:
            fail(f'{at}: Change did not replace the photo')
        idle(pg)
        tap(pg, '[data-testid="photo-remove"]')
        if spec(pg).get('photo') is not None:
            fail(f'{at}: Remove left a photo on the design')
        pid2 = [x for x in pg.evaluate('() => window.__rstr.photo.stored()') if x != pid]
        # review R14 S5: prune, tested. After a reload no photo is fresh: a photo Back still holds stays past the
        # 3 s wait; one held only by Kept stays; one nothing holds any more leaves the phone
        def reload_and_wait():
            comes(pg, SAVED_JS)
            pg.reload()
            pg.wait_for_function('window.__rstr !== undefined')
            pg.evaluate('() => window.__rstr.ready')
            idle(pg)
            later(pg, 3600)
            return settled(pg, '() => window.__rstr.photo.stored()')
        stored = reload_and_wait()
        if pid not in stored or not pid2 or pid2[0] not in stored:
            fail(f'{at}: after reload a photo Back holds left the phone ({pid}, {pid2} not all in {stored})')
        # Back once: the design with the second photo, which Kept then holds; Remove; then 32 shuffles push every
        # design with a photo out of Back's 30 steps
        tap(pg, '[data-testid="back"]')
        if not (spec(pg).get('photo') or {}).get('id') in pid2:
            fail(f'{at}: Back did not bring back the design with the second photo: {spec(pg).get("photo")}')
        pg.click('[data-testid="keep"]')
        idle(pg)
        pg.click('[data-tab="photo"]')
        tap(pg, '[data-testid="photo-remove"]')
        for _ in range(32):
            tap(pg, '[data-testid="shuffle"]')
        stored = reload_and_wait()
        back = pg.evaluate('() => JSON.parse(localStorage.getItem("rstr.app.v1")).back.map((s) => s.photo && s.photo.id)')
        if any(back):
            fail(f'{at}: Back still holds a photo after 32 shuffles: {back}')
        if pid in stored:
            fail(f'{at}: a photo no design holds any more was not deleted from the phone ({pid} in {stored})')
        if pid2 and pid2[0] not in stored:
            fail(f'{at}: a photo only Kept holds left the phone ({pid2[0]} not in {stored})')
        # review R14 S4: decoded photos are released; with ten different photos in Back, after stepping back through
        # them only the current design's stays decoded
        many = test_many(tmp, 10)
        pg.click('[data-tab="photo"]')
        for f in many:
            before = (spec(pg).get('photo') or {}).get('id')
            pg.set_input_files('[data-testid="photo-input"]', f)
            try:
                pg.wait_for_function('(id) => { const p = window.__rstr.spec().photo; return p && p.id !== id; }', arg=before)
            except Exception:
                fail(f'{at}: adding photo {f} did not put it on the design')
            idle(pg)
        peak = len(pg.evaluate('() => window.__rstr.photo.registered()'))
        # Back x 9: through every one of the ten, to the first, whose photo alone stays decoded
        for _ in range(9):
            tap(pg, '[data-testid="back"]')
        reg = pg.evaluate('() => window.__rstr.photo.registered()')
        cur = (spec(pg).get('photo') or {}).get('id')
        if not cur or reg != [cur]:
            fail(f'{at}: after ten photos and Back x 9, {len(reg)} photos stay decoded ({reg}; current {cur})')
    bad = [(m, u[:120]) for (m, u, body) in reqs if m != 'GET' or body or u.startswith('data:') or (urlparse(u).netloc not in (host, 'fonts.googleapis.com', 'fonts.gstatic.com') and not u.startswith('blob:'))]
    # a GET may carry data in its URL: none over 2 KB, and no query string to this host (review R14 S3)
    bad += [('GET long', u[:120]) for (m, u, body) in reqs if len(u) > 2048 and not u.startswith('blob:')]
    bad += [('GET query', u[:120]) for (m, u, body) in reqs if urlparse(u).netloc == host and urlparse(u).query]
    bad += [('websocket', u[:120]) for u in sockets]
    if bad:
        fail(f'{at}: requests that could carry the photo: {bad[:4]}')
    if errors:
        fail(f'{at}: page errors {errors[:3]}')
    print(f'{at}: a photo added through the Photo tab (orientation corrected), drawn, New crop, Layout lock holds it, a Treatment tile and Auto, Advanced role/scale/offset, back after reload, exported, Change and Remove; prune keeps what Back or Kept holds and deletes the rest; ten photos then Back x 9 leave {len(reg)} decoded, the current design (after the ten adds: {peak}); {len(reqs)} requests (service worker included), none with a body, a long URL, a query to this host or to another host; {len(sockets)} websockets')
    pg.close()


def run_limits(b, url, fail):
    """Row R16 (spec 10.1, the honest failure): on a phone that makes no canvas over 6 M pixels (?maxpx), the export
    sheet greys the sizes it cannot make as JPEG, says so, and a PNG can still be made at 3x (in strips)."""
    at = 'app 412x915 maxpx 6M'
    pg, errors = open_app(b, url, 412, 915, query='?maxpx=6000000')
    downloads = []
    pg.on('download', lambda d: downloads.append(d))
    pg.click('[data-testid="export"]')
    pg.wait_for_selector('[data-testid="export-sheet"]')
    # 9:16 alone (ticked first: the last format ticked cannot be unticked)
    for f in ['9:16'] + [x for x in SIZES if x != '9:16']:
        on = pg.get_attribute(f'button[data-fmt="{f}"]', 'aria-pressed') == 'true'
        if on != (f == '9:16'):
            pg.click(f'button[data-fmt="{f}"]')
    pg.click('button[data-kind="jpeg"]')
    later(pg, 200)
    dis = {z: pg.get_attribute(f'button[data-size="{z}"]', 'disabled') is not None for z in ['1x', '2x', '3x']}
    info = pg.inner_text('[data-testid="export-info"]')
    if dis != {'1x': False, '2x': True, '3x': True} or 'cannot make' not in info:
        fail(f'{at}: JPEG sizes disabled {dis}, the sheet says {info!r}')
    pg.click('button[data-kind="png"]')
    later(pg, 200)
    if pg.get_attribute('button[data-size="3x"]', 'disabled') is not None:
        fail(f'{at}: a 3x PNG is greyed, but it can be written in strips')
    pg.click('button[data-size="3x"]')
    pg.click('[data-testid="save"]')
    t0 = time.time()
    while not downloads and time.time() - t0 < HANG / 1000:
        later(pg, 200)
    if not downloads:
        fail(f'{at}: the 3x PNG gave no file')
    else:
        im = Image.open(downloads[0].path())
        if (im.format, im.size) != ('PNG', (3240, 5760)):
            fail(f'{at}: the 3x PNG in strips is {im.format} {im.size}')
    if errors:
        fail(f'{at}: page errors ' + '; '.join(errors[:3]))
    print(f'{at}: JPEG at 2x and 3x greyed and said so ({info.splitlines()[0] if info else ""}); a 3x PNG made in strips, 3240 x 5760')
    pg.close()


def run_fullest(b, url, fail, shots=None):
    """Review R16 S2, S3, S4, M3, M9 at 360 x 640, on a phone whose encoder fails over 10 M pixels (?failenc): the
    stage draws the pixels of the 1x PNG; a 3x JPEG of A fails, the sheet offers 2x and greys 3x, the button counts
    the strips as they are drawn; then the sheet at its fullest (the failure's line, Print with bleed, sRGB and a photo
    short of what Print wants) holds its layout with every line at 11 px or more. `shots`: write the two screens there."""
    at = 'app 360x640 failenc 10M'
    pg, errors = open_app(b, url, 360, 640, query='?failenc=10000000')
    pg.evaluate('() => window.__rstr.photo.full("full-portrait", 3000, 4000, 7)')
    base = spec(pg)
    # review R16 M3: the stage and the 1x file draw the same pixels (a plain design, a finished one with marks and
    # the copier pass, a treated photo)
    looks = [{}, {'style': 'pomo', 'finish': 'grunge', 'marks': 'full', 'pick': {**base['pick'], 'dialect': 'photocopy'}},
             {'style': 'swiss', 'finish': 'grain', 'marks': 'light', 'photo': {'id': 'full-portrait', 'treatment': 'halftone', 'place': None}}]
    for k, d in enumerate(looks):
        s = {**base, **d}
        pg.evaluate('(s) => window.__rstr.app.load(s)', s)
        idle(pg)
        st = pg.evaluate('() => window.__rstr.app.stage()')
        one = pg.evaluate('(s) => window.__rstr.export.hash(s, "1x", "png")', spec(pg))
        if st != one:
            fail(f'{at}: look {k}: the stage hashes {st}, its 1x PNG {one}', spec(pg))
    s = {**base, 'format': 'A', 'photo': {'id': 'full-portrait', 'treatment': None, 'place': {'role': 'ground', 'scale': 2.5, 'x': 0.5, 'y': 0.5}}}
    pg.evaluate('(s) => window.__rstr.app.load(s)', s)
    idle(pg)
    pg.click('[data-testid="export"]')
    pg.wait_for_selector('[data-testid="export-sheet"]')
    pg.click('button[data-kind="jpeg"]')
    pg.click('button[data-size="3x"]')
    pg.click('[data-testid="save"]')
    t0, labels = time.time(), set()
    while time.time() - t0 < HANG / 1000:
        labels.add(pg.inner_text('[data-testid="save"]').strip())
        if 'Largest that works' in pg.inner_text('[data-testid="export-info"]'):
            break
        pg.wait_for_timeout(150)
    info = pg.inner_text('[data-testid="export-info"]')
    counted = sorted(l for l in labels if ' of ' in l.lower())
    if not counted:
        fail(f'{at}: the Save button never counted strips while making 3x in strips (it said {sorted(labels)})')
    dis3 = pg.get_attribute('button[data-size="3x"]', 'disabled') is not None
    on = pg.get_attribute('button[data-size="2x"]', 'aria-checked') == 'true'
    if 'Largest that works: 2x' not in info or not dis3 or not on:
        fail(f'{at}: after a failed 3x JPEG the sheet says {info!r}, 3x greyed {dis3}, 2x chosen {on}')
    pg.evaluate('() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
    for p in pg.evaluate(LAYOUT_JS)[:6]:
        fail(f'{at}, export sheet after a failure: {p}')
    if shots:
        pg.screenshot(path=f'{shots}/screen-360x640-sheet-export-failed.png')
    first = info
    pg.click('button[data-size="print"]')
    pg.click('button[data-bleed="3mm"]')
    pg.evaluate('() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
    info = pg.inner_text('[data-testid="export-info"]')
    lines = [l for l in info.splitlines() if l.strip()]
    need = ['cannot make 3x', '300 dpi', '3579', 'sRGB', 'drawn anyway']
    if len(lines) > 4 or any(n not in info for n in need):
        fail(f'{at}: the fullest sheet says {lines}; want at most four lines with {need}')
    for p in pg.evaluate(LAYOUT_JS)[:6]:
        fail(f'{at}, export sheet at its fullest: {p}')
    small = pg.evaluate('() => [...document.querySelectorAll(".expinfo [data-fit]")].map((e) => [e.textContent, parseFloat(getComputedStyle(e).fontSize)]).filter(([, z]) => z < 10.99)')
    if small:
        fail(f'{at}: export sheet lines under 11 px: {small}')
    shortened = pg.evaluate('() => [...document.querySelectorAll(".expinfo [data-fit]")].filter((e) => e.textContent !== e.dataset.fit).map((e) => e.dataset.fit)')
    if shortened:
        fail(f'{at}: export sheet lines shortened at 360 wide: {shortened}')
    if shots:
        pg.screenshot(path=f'{shots}/screen-360x640-sheet-export-fullest.png')
    if errors:
        fail(f'{at}: page errors ' + '; '.join(errors[:3]))
    print(f'{at}: stage = 1x PNG for {len(looks)} looks; a failed 3x JPEG counted its strips ({counted[-1] if counted else "none"}) and said {first.splitlines()}; the fullest sheet: {lines}')
    pg.close()


def _swipe(pg, dx, dy=0):
    """One finger (the mouse) across the preview from its centre."""
    r = pg.evaluate('() => { const b = document.querySelector("[data-testid=preview-box]").getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }')
    pg.mouse.move(r[0], r[1])
    pg.mouse.down()
    pg.mouse.move(r[0] + dx / 2, r[1] + dy / 2, steps=4)
    pg.mouse.move(r[0] + dx, r[1] + dy, steps=4)
    pg.mouse.up()


def _pinch(pg, cdp, d0, d1, steps=8, hold=0):
    """Two fingers about the preview's centre, from d0 to d1 px apart (touch events through the DevTools protocol).
    `hold`: ms the second finger stays down, at rest, after the first lifts (review R28 E1)."""
    cx, cy = pg.evaluate('() => { const b = document.querySelector("[data-testid=preview-box]").getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }')
    pts = lambda d: [{'x': cx - d / 2, 'y': cy, 'id': 1}, {'x': cx + d / 2, 'y': cy, 'id': 2}]
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pts(d0)})
    for k in range(1, steps + 1):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pts(d0 + (d1 - d0) * k / steps)})
    if hold:
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': pts(d1)[1:]})
        later(pg, hold)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})


def _drag_rest(pg, dx, dy, rest):
    """One finger (the mouse) drags from the preview's centre, rests `rest` ms, then lifts (review R28 E1)."""
    r = pg.evaluate('() => { const b = document.querySelector("[data-testid=preview-box]").getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }')
    pg.mouse.move(r[0], r[1])
    pg.mouse.down()
    pg.mouse.move(r[0] + dx, r[1] + dy, steps=8)
    later(pg, rest)
    pg.mouse.up()


# the zoomed draw covers the rows on screen (as gesture.visibleRows computes them), at the zoom shown
COVERED_JS = r'''() => {
  const s = window.__rstr.app.preview.state();
  if (!s || s.zoom <= 1 || !s.sharp || !s.sharp.shown) return false;
  const H = s.sharp.H, k = H / (s.fit.h * s.zoom);
  const from = Math.max(0, Math.floor(-s.ty * k)), to = Math.min(H, Math.ceil((s.box.h - s.ty) * k));
  return s.sharp.y0 <= from && s.sharp.y1 >= to;
}'''


def _covered(pg, fail, what):
    """Wait for the zoomed rows to be drawn over what is on screen; fail with the state if they never are."""
    try:
        pg.wait_for_function(COVERED_JS)
        return True
    except Exception:
        fail(f'{what}: the rows on screen were not drawn at the zoomed size; state {pg.evaluate("() => window.__rstr.app.preview.state()")}')
        return False


PREVIEW_JS = r'''() => {
  const out = [], de = document.documentElement, pv = document.querySelector('[data-testid=preview]');
  if (!pv) return ['no preview'];
  if (de.scrollHeight > de.clientHeight || de.scrollWidth > de.clientWidth) out.push('page scrolls');
  const r = pv.getBoundingClientRect();
  if (Math.abs(r.left) > 0.5 || Math.abs(r.top) > 0.5 || Math.abs(r.right - innerWidth) > 0.5 || Math.abs(r.bottom - innerHeight) > 0.5) out.push(`preview does not cover the screen: ${r.left},${r.top},${r.right},${r.bottom}`);
  if (getComputedStyle(pv).backgroundColor !== 'rgb(0, 0, 0)') out.push('preview ground is not black: ' + getComputedStyle(pv).backgroundColor);
  for (const el of pv.querySelectorAll('button')) {
    const b = el.getBoundingClientRect();
    if (b.width < 47.5 || b.height < 47.5) out.push(`control under 48 px: ${el.dataset.testid} ${b.width}x${b.height}`);
    const hit = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
    if (!hit || !(hit === el || el.contains(hit))) out.push('control covered: ' + el.dataset.testid);
  }
  const c = pv.querySelector('[data-testid=preview-close]').getBoundingClientRect(), z = pv.querySelector('[data-testid=preview-zoom]').getBoundingClientRect();
  if (!(c.left > innerWidth / 2 && c.top < 120)) out.push('Close is not top right');
  if (!(z.right < innerWidth / 2 && z.top < 120)) out.push('the zoom level is not top left');
  for (const el of pv.querySelectorAll('.pvzoom, .pvhint')) if (el.scrollWidth > el.clientWidth + 0.5) out.push('text cut: ' + el.textContent);
  // at 1x the controls sit on black, clear of the design (review R28 S2; refs/ui-p2-3-preview.jpg)
  const d = pv.querySelector('[data-testid=preview-base]').getBoundingClientRect();
  for (const el of pv.querySelectorAll('.pvzoom, .pvclose, .pvhint')) {
    const q = el.getBoundingClientRect();
    if (q.left < d.right && q.right > d.left && q.top < d.bottom && q.bottom > d.top) out.push('at 1x a control lies on the design: ' + (el.dataset.testid || el.className));
  }
  return out;
}'''


def run_preview(b, url, fail, shots=None):
    """Row R28 (spec 10.1): the full-size preview at 360 x 640 and 412 x 915. Opened by the expand button and by a
    tap on the design; at 1x its pixels are the 1x export's; a pinch zooms, and at 4x the title's rows are the same
    rows of the design exported whole at 4x, its edges as sharp, not the 1x scaled up; not zoomed a swipe left is
    Shuffle (unlocked facets only) and right is Back; Android's back (history back) closes it and stays in the app;
    after it the frame still does not scroll. `shots`: write the preview's screens there."""
    for (w, h) in few_of(PHONES, 1):
        at = f'preview {w}x{h}'
        pg, errors = open_app(b, url, w, h)
        cdp = pg.context.new_cdp_session(pg)
        pg.evaluate('() => { window.__stay = 1; }')
        home_url = pg.url
        # a Swiss 3:4 design with a title, then one with Grain (the finish's pixel pass on the zoomed rows)
        base = spec(pg)
        # review R28 M1: Vaporwave under Grunge (its chrome title is the one the guard puts back, spec 9.4) and VHS at
        # a zoom that is not a whole number
        looks = [('clean', {'style': 'swiss', 'format': '3:4', 'finish': 'clean'}, 4), ('grain', {'style': 'brutal', 'format': '9:16', 'finish': 'grain', 'marks': 'light'}, 4),
                 ('grunge', {'style': 'vapor', 'format': '9:16', 'finish': 'grunge'}, 4), ('vhs', {'style': 'pomo', 'format': '3:4', 'finish': 'vhs'}, 2.3)]
        if pg.query_selector('[data-testid=expand]') is None:
            fail(f'{at}: no expand button on the stage')
            pg.close()
            continue
        eb = pg.evaluate('() => { const e = document.querySelector("[data-testid=expand]").getBoundingClientRect(), s = document.querySelector(".app > .stage").getBoundingClientRect(); return [e.width, e.height, s.right - e.right, s.bottom - e.bottom]; }')
        if eb[0] < 47.5 or eb[1] < 47.5 or eb[2] > 16 or eb[3] > 16:
            fail(f'{at}: the expand button is {eb[0]}x{eb[1]}, {eb[2]} px from the stage\'s right and {eb[3]} from its bottom')
        for advanced in [False, True]:
            if advanced:
                pg.click('[data-testid="advanced"]')
            if pg.query_selector('[data-testid=expand]') is None:
                fail(f'{at}: no expand button in {"Advanced" if advanced else "Simple"}')
        pg.click('[data-testid="advanced"]')
        for k, (name, d, zz) in [(k, looks[k]) for k in (2, 3, 1, 0)]:   # the longest first
            if not mine(f'{at} {name}'):
                continue
            pg.evaluate('(s) => window.__rstr.app.load(s)', {**base, **d, 'pick': {**base['pick'], 'palette': None, 'pairing': None, 'motif': None, 'layout': None, 'dialect': None}})
            idle(pg)
            # the expand button opens it the first time, a tap on the design the second
            pg.click('[data-testid=expand]' if k == 0 else '[data-testid=stage]')
            try:
                pg.wait_for_selector('[data-testid=preview]')
            except Exception:
                fail(f'{at} {name}: the {"expand button" if k == 0 else "tap on the design"} did not open the preview')
                continue
            later(pg, 100)
            for p in pg.evaluate(PREVIEW_JS):
                fail(f'{at} {name}: {p}')
            lab = pg.inner_text('[data-testid=preview-zoom]').strip()
            if lab != '1x':
                fail(f'{at} {name}: the zoom level reads {lab!r}, not 1x')
            s = spec(pg)
            one = pg.evaluate('(s) => window.__rstr.export.hash(s, "1x", "png")', s)
            got = pg.evaluate('() => window.__rstr.app.preview.base()')
            if got != one:
                fail(f'{at} {name}: the preview at 1x hashes {got}, the 1x PNG {one}', s)
            if shots and k == 0:
                pg.screenshot(path=f'{shots}/screen-{w}x{h}-preview-1x.png')
            # a real pinch (two touch points) zooms; its second finger rests 400 ms before it lifts, and once the
            # gesture rests the rows on screen are drawn at the zoomed size (review R28 E1, S1)
            _pinch(pg, cdp, 80, 240, hold=400)
            later(pg, 400)
            st = pg.evaluate('() => window.__rstr.app.preview.state()')
            if not st or st['zoom'] < 2.5:
                fail(f'{at} {name}: a pinch from 80 to 240 px apart left the zoom at {st and st["zoom"]}')
            elif _covered(pg, fail, f'{at} {name}, after a real pinch that rested'):
                # a pan that rests 400 ms before the finger lifts: the newly shown rows are drawn too
                st = pg.evaluate('() => window.__rstr.app.preview.state()')
                _drag_rest(pg, 0, -200 if st['ty'] > st['box']['h'] - st['fit']['h'] * st['zoom'] + 200 else 200, 400)
                st2 = pg.evaluate('() => window.__rstr.app.preview.state()')
                if st2['ty'] == st['ty']:
                    fail(f'{at} {name}: a drag at {st["zoom"]}x did not pan')
                _covered(pg, fail, f'{at} {name}, after a pan that rested before the finger lifted')
            # 4x on the title: the zoomed rows against the whole 4x export, and the title's edges
            sc = pg.evaluate('(s) => window.__rstr.scene(s)', s)
            t = next((i for i in sc['items'] if i['kind'] == 'text' and i['slot'] == 'title'), None)
            if not t:
                fail(f'{at} {name}: the design has no title', s)
                continue
            xs, ys = [q[0] for q in t['quad']], [q[1] for q in t['quad']]
            fx, fy = (min(xs) + max(xs)) / 2 / sc['w'], (min(ys) + max(ys)) / 2 / sc['h']
            pg.evaluate('([z, fx, fy]) => window.__rstr.app.preview.zoomTo(z, fx, fy)', [zz, fx, fy])
            st = pg.evaluate('() => window.__rstr.app.preview.state()')
            lab = pg.inner_text('[data-testid=preview-zoom]').strip()
            zl = f'{zz:g}x'
            if st['zoom'] != zz or lab != zl or not st['sharp'] or not st['sharp']['shown'] or st['sharp']['z'] != zz:
                fail(f'{at} {name}: at {zl} the preview reads {lab!r} and its zoomed draw is {st["sharp"]}')
                continue
            r = pg.evaluate('([s, z, y0]) => window.__rstr.export.zoom(s, z, y0)', [s, zz, st['sharp']['y0']])
            if r['diff'] != 0:
                fail(f'{at} {name}: the {zl} preview rows differ from the whole {zl} export in {r["diff"]} channel values (max {r["max"]})', s)
            if not r['edges'] or r['edgeGot'] > r['edgeRef'] + 0.25 or r['edgeScaled'] < r['edgeGot'] + (zz - 1) / 3:
                fail(f'{at} {name}: title edges {r["edgeGot"]:.2f} px wide in the preview, {r["edgeRef"]:.2f} in the {zl} render, {r["edgeScaled"]:.2f} in the 1x scaled up ({r["edges"]} edges)', s)
            print(f'{at} {name}: {zl} rows {st["sharp"]["y0"]}-{st["sharp"]["y1"]} of {st["sharp"]["H"]} = the whole {zl} export ({r["diff"]} differ); title edges {r["edgeGot"]:.2f} px ({zl} render {r["edgeRef"]:.2f}, 1x scaled up {r["edgeScaled"]:.2f}, {r["edges"]} edges)')
            if shots and k == 0:
                pg.screenshot(path=f'{shots}/screen-{w}x{h}-preview-4x.png')
            # zoomed, a stroke pans: the design does not change
            before = spec(pg)
            ty0 = st['ty']
            _swipe(pg, -150, -120)
            later(pg, 250)
            st2 = pg.evaluate('() => window.__rstr.app.preview.state()')
            if spec(pg) != before or (st2['tx'], st2['ty']) == (st['tx'], ty0):
                fail(f'{at} {name}: a drag at 4x changed the design or did not pan')
            # Android's back gesture: the preview closes and the app stays (no reload, same page)
            # bundle 11 S1: back drops the zoomed draw at once, but a band already drawing holds the main thread until it
            # ends (Carried R28 (S3): the band in a Worker). Past 3 s it is reported
            t0 = time.time()
            pg.go_back()
            try:
                pg.wait_for_selector('[data-testid=preview]', state='detached')
                dt = time.time() - t0
                if dt > 3:
                    print(f'WARN {at} {name}: back closed the preview after {dt:.1f} s: a zoomed band held the main thread (Carried R28 (S3))')
            except Exception:
                fail(f'{at} {name}: back did not close the preview (a zoomed band held the main thread, or back is not handled)')
            stay = pg.evaluate('() => window.__stay === 1 && !!window.__rstr')
            if not stay or pg.url != home_url or spec(pg) != before:
                fail(f'{at} {name}: back left the app or changed the design ({pg.url})')
        if not mine(f'{at} swipes'):
            if errors:
                fail(f'{at}: page errors ' + '; '.join(errors[:3]))
            pg.close()
            continue
        # on the last look, whichever this copy had before
        pg.evaluate('(s) => window.__rstr.app.load(s)', {**base, **looks[3][1], 'pick': {**base['pick'], 'palette': None, 'pairing': None, 'motif': None, 'layout': None, 'dialect': None}})
        idle(pg)
        # swipes, not zoomed: left is Shuffle with the locks as set, right is Back
        for f in ['colour', 'type']:
            if pg.get_attribute(f'[data-lock="{f}"]', 'aria-pressed') != 'true':
                pg.click(f'[data-lock="{f}"]')
        pg.click('[data-testid=expand]')
        pg.wait_for_selector('[data-testid=preview]')
        for n in range(3):
            before = spec(pg)
            _swipe(pg, -160, 8)
            try:
                pg.wait_for_function('(p) => JSON.stringify(window.__rstr.spec()) !== p', arg=json.dumps(before, separators=(',', ':')))
            except Exception:
                pass
            idle(pg)
            after = spec(pg)
            moved = [f for f in FACETS if after['seeds'][f] != before['seeds'][f]]
            if moved != ['layout', 'graphic']:
                fail(f'{at}: swipe left {n + 1} moved the seeds of {moved}; with Colour and Type locked it should move layout and graphic only')
            st = pg.evaluate('() => window.__rstr.app.state()')
            one = pg.evaluate('(s) => window.__rstr.export.hash(s, "1x", "png")', after)
            if not comes(pg, '(h) => window.__rstr.app.preview.base() === h', one):
                fail(f'{at}: after swipe left {n + 1} the preview does not show the new design\'s 1x pixels', after)
            _swipe(pg, 160, -8)
            try:
                pg.wait_for_function('(p) => JSON.stringify(window.__rstr.spec()) !== p', arg=json.dumps(after, separators=(',', ':')))
            except Exception:
                pass
            idle(pg)
            if spec(pg) != before:
                fail(f'{at}: swipe right {n + 1} did not return the design before the swipe left')
            if not pg.evaluate('() => window.__rstr.app.preview.open()'):
                fail(f'{at}: a swipe closed the preview')
        if shots:
            pg.screenshot(path=f'{shots}/screen-{w}x{h}-preview-swiped.png')
        # Close leaves it; the frame then holds as before: nothing scrolls or pans
        pg.click('[data-testid=preview-close]')
        try:
            pg.wait_for_selector('[data-testid=preview]', state='detached')
        except Exception:
            fail(f'{at}: Close did not close the preview')
        if pg.url != home_url or not pg.evaluate('() => window.__stay === 1'):
            fail(f'{at}: Close left the page ({pg.url})')
        pg.evaluate('() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
        for p in pg.evaluate(LAYOUT_JS)[:6]:
            fail(f'{at}, after the preview: {p}')
        # a drag on the stage outside the preview moves nothing: no scroll, no pan
        before = spec(pg)
        r = pg.evaluate('() => { const b = document.querySelector(".app > .stage").getBoundingClientRect(); return [b.left + 20, b.top + 20]; }')
        pg.mouse.move(r[0], r[1]); pg.mouse.down(); pg.mouse.move(r[0] + 120, r[1] + 80, steps=6); pg.mouse.up()
        later(pg, 100)
        sc = pg.evaluate('() => [scrollX, scrollY, document.querySelector(".app").scrollTop, document.querySelector(".app > .stage").scrollLeft]')
        if any(sc):
            fail(f'{at}: a drag on the stage scrolled something: {sc}')
        if pg.evaluate('() => window.__rstr.app.preview.open()'):
            # only a tap opens it (review R28 M4)
            fail(f'{at}: a drag on the stage opened the preview')
            pg.go_back()
            pg.wait_for_selector('[data-testid=preview]', state='detached')
        if errors:
            fail(f'{at}: page errors ' + '; '.join(errors[:3]))
        print(f'{at}: opened by the expand button and by a tap, 1x = the 1x PNG, pinch zooms, swipes are Shuffle (locks kept) and Back, back and Close leave it in the app')
        pg.close()


def run_fresh_measure(b, url, fail):
    """Bundle 11 E1 (spec 9.3, 9.2 rule 1): the sheet's sequence, which measured Michroma before it had loaded (the
    Vaporwave subtitle of seed #0844-7F75 ran off the page and check() saw nothing), then the same spec in a fresh page:
    the two pages give the same Scene, and check() passes it."""
    from refs import ref_specs
    at = 'app 412x915 fonts that load later'
    q = '?s=' + urllib.parse.quote(json.dumps(ref_specs()[1][1]))
    pg, errors = open_app(b, url, 412, 915, query=q)
    cur = pg.evaluate('() => JSON.stringify(window.__rstr.spec())')
    home(pg)
    pg.click('[data-testid="advanced"]')
    idle(pg)
    for st, pk in [('swiss', {}), ('brutal', {}), ('pomo', {'dialect': 'photocopy'}), ('vapor', {'layout': 'title-sky'})]:
        pg.evaluate('([s, st, pk]) => { const x = JSON.parse(s); x.style = st; x.marks = "light"; x.finish = "grain"; x.params = {}; x.pick = { palette: null, pairing: null, motif: null, layout: null, dialect: null, colours: null, ...pk }; for (const k of Object.keys(x.text)) x.text[k].pos = null; window.__rstr.app.load(x); }', [cur, st, pk])
        idle(pg)
    pg.click('[data-tab="colour"]')
    later(pg, 300)
    idle(pg)
    sp = pg.evaluate('() => window.__rstr.spec()')
    used = pg.evaluate('(s) => JSON.stringify(window.__rstr.scene(s).items)', sp)
    bad = pg.evaluate('(s) => window.__rstr.check(s)', sp)
    pg.close()
    fresh, errors2 = open_app(b, url, 412, 915, query='?s=' + urllib.parse.quote(json.dumps(sp)))
    idle(fresh)
    new = fresh.evaluate('(s) => JSON.stringify(window.__rstr.scene(s).items)', sp)
    fresh.close()
    if bad:
        fail(f'{at}: check() fails the design after the sequence: {json.dumps(bad)[:300]}', sp)
    if used != new:
        fail(f'{at}: the page that ran the sequence and a fresh page give different Scenes for one spec', sp)
    if errors or errors2:
        fail(f'{at}: page errors {errors + errors2}')
    print(f'{at}: {sp["style"]} {sp["format"]}, the Scene after the sequence = a fresh page\'s ({"same" if used == new else "different"}), check() {len(bad)} failures')


def run_late_fonts(b, url, fail):
    """Item 030 (spec 6): fonts that come after the app's 4 s. The files are held until the first drawing, with the default, is there,
    and then let go: the poster is drawn again as the design asks, and the note goes. Another pairing; only a weight of the default
    pairing, whose name is the same before and after (until RS-4 that one was never drawn again); and that weight again, come after
    the 4 s but while the design's photo is still read, so before the first drawing."""
    at = 'app 412x915 late fonts'
    n = 0
    for what, pairing, weight, photo in [('another pairing', 'sw-inter', None, False), ('a weight of the default pairing', 'sw-inter-tight', 900, False), ('a weight that comes while the photo is read', 'sw-inter-tight', 900, True)]:
        ctx = b.new_context(service_workers='block', viewport={'width': 412, 'height': 915}, device_scale_factor=1)
        # the photo case opens with its fonts there: a late font of the opening design would draw this one again too, and hide the fault
        held, free = [], [True] if photo else []
        ctx.route('**/fonts/gf/*.woff2', lambda r: r.continue_() if free else held.append(r))
        x = {'style': 'swiss', 'format': '3:4', 'finish': 'clean', 'marks': 'off', 'params': {'type.weight': weight} if weight else {}, 'seeds': {'layout': 1, 'colour': 2, 'graphic': 3, 'type': 4}}
        if photo:
            # the phone's store answers only when `openGate` is called; the design's photo is not on it, so nothing of it is drawn
            x['photo'] = {'id': 'not-here', 'treatment': None, 'place': None}
            ctx.add_init_script('''window.gate = null; const d = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, "oncomplete");
              Object.defineProperty(IDBTransaction.prototype, "oncomplete", { configurable: true, get() { return d.get.call(this); },
                set(f) { const g = window.gate; d.set.call(this, g && f ? (e) => g.then(() => f.call(this, e)) : f); } });''')
        pg = ctx.new_page()
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto(url)
        pg.wait_for_function('window.__rstr !== undefined')
        first_draw(pg)
        if photo:
            idle(pg)
            free.clear()
            pg.evaluate('() => { window.gate = new Promise((ok) => { window.openGate = ok; }); }')
        pg.evaluate('([x, p]) => { const s = window.__rstr.spec(); window.__rstr.app.load({ ...s, ...x, pick: { ...Object.fromEntries(Object.keys(s.pick).map((k) => [k, null])), pairing: p } }); }', [x, pairing])
        if photo:
            # the app's timer of 4 s was set before this one and has ended; then the fonts come, then the photo's answer
            later(pg, 5000)
            free.append(True)
            for r in held:
                r.continue_()
            came = pg.evaluate('(ms) => window.__rstr.fonts.ensureSpec(window.__rstr.spec(), ms)', HANG)
            pg.evaluate('() => window.openGate()')
            first_draw(pg)
            now, got, want = pg.evaluate('() => [window.__rstr.drawn(), window.__rstr.app.stage(), window.__rstr.pixels(window.__rstr.spec())]')
            if not held or not came or now.get('late') or got != want or not comes(pg, '() => !document.querySelector("[data-testid=font-note]")'):
                fail(f'{at}, {what}: held {len(held)} files, came {came}, and the poster is not drawn as asked: {now}, stage {got}, asked {want}')
            else:
                n += 1
            if errors:
                fail(f'{at}, {what}: page errors {errors[:3]}')
            ctx.close()
            continue
        first_draw(pg)
        early, before = pg.evaluate('() => window.__rstr.drawn()'), pg.evaluate('() => window.__rstr.app.stage()')
        if not held or not early.get('late') or not comes(pg, '() => !!document.querySelector("[data-testid=font-note]")'):
            fail(f'{at}, {what}: held {len(held)} files, and the first drawing does not say that its fonts are late: {early}')
        free.append(True)
        for r in held:
            r.continue_()
        idle(pg)
        now = pg.evaluate('() => window.__rstr.drawn()')
        got, want = pg.evaluate('() => window.__rstr.app.stage()'), pg.evaluate('() => window.__rstr.pixels(window.__rstr.spec())')
        if now.get('late') or got != want or got == before:
            fail(f'{at}, {what}: the fonts came and the poster is not drawn as asked: {now}, stage {got}, asked {want}, before {before}')
        elif not comes(pg, '() => !document.querySelector("[data-testid=font-note]")'):
            fail(f'{at}, {what}: the note stays after the fonts came')
        else:
            n += 1
        if errors:
            fail(f'{at}, {what}: page errors {errors[:3]}')
        ctx.close()
    print(f'{at}: {n} of 3 posters drawn with their own fonts when these came, the note gone')


def run_library(b, url, fail, shots=None):
    """Row R29 (spec 10.3 Colour, 5.1): the Any style switch and the shelf filter of the palette picker, at both phone
    sizes. Off, the picker steps through the style's own palettes; on, a shelf can be chosen and its palettes picked
    and drawn; a pick on another shelf is named on the picker; Shuffle draws from the style's own list again; nothing
    on the Colour tab is cut, under 48 px or off its page (LAYOUT_JS)."""
    for w, h in few_of(PHONES, 0):
        at = f'app {w}x{h} palette library'
        pg, errors = open_app(b, url, w, h)
        pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, style: "brutal", mode: "light", pick: { ...x.pick, palette: null, colours: null, layout: null, motif: null, dialect: null, elements: null } }); }')
        idle(pg)
        if pg.get_attribute('[data-testid="advanced"]', 'aria-pressed') != 'true':
            home(pg)
            pg.click('[data-testid="advanced"]')
            idle(pg)
        own = pg.evaluate('() => window.__rstr.palettes("brutal")')
        if not find(pg, 'colour', '[data-testid="any-style"]'):
            fail(f'{at}: no Any style switch on the Colour tab')
            pg.close()
            continue
        if pg.get_attribute('[data-testid="any-style"]', 'aria-checked') != 'false':
            fail(f'{at}: Any style is on before it is tapped')
        # off: the shelf filter holds All and House only, and the picker steps through the style's own palettes
        shelves = []
        for _ in range(4):
            find(pg, 'colour', '[data-shelf-next]')
            shelves.append(pg.inner_text('[data-row="shelf"] .value'))
            pg.click('[data-shelf-next]')
        if sorted(set(shelves)) != ['All', 'House']:
            fail(f'{at}: with Any style off the shelf filter shows {shelves}')
        find(pg, 'colour', '[data-ctl-next="pick.palette"]')
        tap(pg, '[data-ctl-next="pick.palette"]')
        # from the last palette drawn, Next skips Auto (unset already) and picks the first (review R31 M11: it set
        # nothing before, so this read failed whenever the design's seed drew the style's last palette)
        if spec(pg)['pick']['palette'] not in own:
            fail(f'{at}: with Any style off the picker set {spec(pg)["pick"]["palette"]}, not one of Brutalist\'s')
        # on: step the shelf to Wada and pick its first palette
        find(pg, 'colour', '[data-testid="any-style"]')
        pg.click('[data-testid="any-style"]')
        later(pg, 100)
        if pg.get_attribute('[data-testid="any-style"]', 'aria-checked') != 'true':
            fail(f'{at}: the Any style switch did not turn on')
        seen = []
        for _ in range(8):
            find(pg, 'colour', '[data-shelf-next]')
            t = pg.inner_text('[data-row="shelf"] .value')
            seen.append(t)
            if t == 'Wada':
                break
            pg.click('[data-shelf-next]')
        if seen[-1] != 'Wada':
            fail(f'{at}: with Any style on the shelf filter never showed Wada: {seen}')
        px = pg.evaluate('() => window.__rstr.app.stage()')
        find(pg, 'colour', '[data-ctl-next="pick.palette"]')
        tap(pg, '[data-ctl-next="pick.palette"]')
        pid = spec(pg)['pick']['palette']
        if not (pid or '').startswith('wada-'):
            fail(f'{at}: on the Wada shelf the picker set {pid}')
        else:
            drawn = pg.evaluate('(s) => window.__rstr.scene(s).palette', spec(pg))
            if drawn != pid:
                fail(f'{at}: picked {pid}, the design drew {drawn}')
            if pg.evaluate('() => window.__rstr.app.stage()') == px:
                fail(f'{at}: the Wada palette drew the same stage')
            fails = pg.evaluate('(s) => window.__rstr.check(s)', spec(pg))
            if fails:
                fail(f'{at}: {pid} on Brutalist fails 9.2: {fails[:2]}', spec(pg))
        pg.click('[data-tab="colour"]')
        for j in range(npages(pg)):
            goto(pg, j)
            pg.evaluate(FRAME_JS)
            for p in pg.evaluate(LAYOUT_JS)[:6]:
                fail(f'{at}, Colour tab page {j + 1} with Any style on: {p}')
        if shots:
            goto(pg, 0)
            pg.screenshot(path=os.path.join(shots, f'screen-{w}x{h}-colour-library.png'))
        # off again: the pick stays and the picker names it
        find(pg, 'colour', '[data-testid="any-style"]')
        pg.click('[data-testid="any-style"]')
        later(pg, 100)
        find(pg, 'colour', '[data-row="pick.palette"]')
        name = pg.inner_text('[data-row="pick.palette"] .value')
        want = next((p['name'] for p in pg.evaluate('() => window.__rstr.library.shelf("wada")') if p['id'] == pid), None)
        if pid and name != want:
            fail(f'{at}: with Any style off again the picker shows {name!r} for the pick {pid} ({want!r})')
        pg.click('[data-tab="colour"]')
        for j in range(npages(pg)):
            goto(pg, j)
            pg.evaluate(FRAME_JS)
            for p in pg.evaluate(LAYOUT_JS)[:6]:
                fail(f'{at}, Colour tab page {j + 1} with Any style off: {p}')
        # Shuffle clears the pick (Colour unlocked) and the colour seed draws from Brutalist's own list
        tap(pg, '[data-testid="shuffle"]')
        s = spec(pg)
        if s['pick']['palette'] is not None or pg.evaluate('(s) => window.__rstr.scene(s).palette', s) not in own:
            fail(f'{at}: after Shuffle the pick is {s["pick"]["palette"]} and the design draws a palette outside Brutalist\'s list')
        if errors:
            fail(f'{at}: page errors ' + '; '.join(errors[:3]))
        print(f'{at}: Any style switch, shelf filter (off: {sorted(set(shelves))}), a Wada palette picked and drawn ({pid}), named with the switch off, Shuffle back to the own list')
        pg.close()


# R30 (spec 10.1): a tab, an action button or a segmented option without an icon, on the screen as shown
NO_ICON_JS = r'''() => {
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const name = (el) => el.dataset.tab || el.dataset.testid || el.getAttribute('aria-label') || (el.querySelector('[data-fit]') || {}).dataset?.fit || el.className;
  return [...document.querySelectorAll('.app .tabs button, .app .actions button, .app .seg button, .sheet .seg button')].filter((b) => shown(b) && !b.querySelector('svg')).map(name);
}'''
# R30 (spec 10.2): every word Simple shows or names (text, labels, accessible names), for the hidden-names test
WORDS_JS = r'''() => {
  const out = [];
  for (const el of document.querySelectorAll('.app *')) {
    if (el.closest('.sheet')) continue;
    for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) out.push(n.textContent);
    for (const a of ['aria-label', 'title', 'data-fit', 'placeholder', 'alt']) if (el.getAttribute(a)) out.push(el.getAttribute(a));
  }
  return out;
}'''



def hidden_words(pg):
    """Every word Simple shows or names now that holds a style, dialect or movement name, with the names it holds (spec 10.2;
    review R33 S2: a font's own name, Bebas Neue, is the font's)."""
    return [(w, h) for w, h in pg.evaluate('() => { const ws = (' + WORDS_JS + ')(); const hs = window.__rstr.moods.hiddenIn(ws); return ws.map((w, i) => [w, hs[i]]); }') if h]


def run_moods(b, url, fail):
    """Row R30 (spec 10.1, 10.2, 10.4) at both phone sizes: a new design opens on the Mood tab with mood Clean and energy
    Bold; six mood tiles with live renders; a tile writes its mood's draw and changes neither finish, marks, format, mode
    nor photo; the energy row; the Colour tab's five proposed palettes (a chip sets pick.palette, New palettes a new
    colour seed and nothing else, Back the earlier offers); no style, dialect or movement name anywhere in Simple; an
    icon on every tab, action button and segmented option in both modes; LAYOUT_JS on every Simple screen."""
    for w, h in few_of(PHONES, 1):
        at = f'app {w}x{h} moods'
        pg, errors = open_app(b, url, w, h, mood=True)
        s = spec(pg)
        if [s['pick'].get('mood'), s['pick'].get('energy')] != ['clean', 'bold']:
            fail(f'{at}: a new design opens with mood {s["pick"].get("mood")} and energy {s["pick"].get("energy")}, not Clean and Bold')
        if [t.get_attribute('data-tab') for t in pg.query_selector_all('[data-tab]')] != TABS:
            fail(f'{at}: Simple shows the tabs {[t.get_attribute("data-tab") for t in pg.query_selector_all("[data-tab]")]}, not {TABS}')
        if pg.get_attribute('[data-tab="mood"]', 'aria-selected') != 'true':
            fail(f'{at}: Simple does not open on the Mood tab')
        recipes = [r['id'] for r in pg.evaluate('() => window.__rstr.moods.recipes()')]
        # the tiles: six, each a live render
        home(pg)
        goto(pg, 0)
        comes(pg, '() => { const l = [...document.querySelectorAll("button[data-mood] canvas")]; return l.length && l.every((c) => c.width >= 8); }')
        tiles = pg.evaluate('() => [...document.querySelectorAll("button[data-mood]")].map((b) => [b.dataset.mood, b.querySelector("canvas").width])')
        if [t[0] for t in tiles] != recipes:
            fail(f'{at}: the mood tiles are {[t[0] for t in tiles]}, not {recipes}')
        if any(t[1] < 8 for t in tiles):
            fail(f'{at}: mood tiles without a live render: {[t[0] for t in tiles if t[1] < 8]}')
        # review R30 M1: a mood's name is all Simple says of it: never shortened, and the six at one size
        names = pg.evaluate('() => [...document.querySelectorAll("button[data-mood] .name")].map((n) => [n.dataset.fit, n.textContent, getComputedStyle(n).fontSize])')
        if any(n[0] != n[1] for n in names) or len({n[2] for n in names}) != 1:
            fail(f'{at}: mood names shortened or not at one size: {names}')
        pg.evaluate('([i, w, h, s]) => window.__rstr.photo.test(i, w, h, s)', ['test-portrait', 3000, 4000, 7])
        pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, finish: "grain", marks: "light", format: "9:16", mode: "dark", photo: { id: "test-portrait", treatment: "duotone", place: null } }); }')
        idle(pg)
        keep = lambda x: json.dumps([x['finish'], x['marks'], x['format'], x['mode'], x['photo'], x.get('logo')], sort_keys=True)
        words_bad, screens = set(), 0
        for m in recipes[::-1]:
            before = spec(pg)
            want = pg.evaluate('([x, m]) => window.__rstr.moods.layout({ ...x, pick: { ...x.pick, mood: m, energy: x.pick.energy || "bold" } })', [before, m])
            find(pg, 'mood', f'button[data-mood="{m}"]')
            tap(pg, f'button[data-mood="{m}"]', expect_change=before['pick'].get('mood') != m)
            now = spec(pg)
            if [now['style'], now['pick']['dialect'], now['pick']['elements'], now['pick']['mood']] != [want['style'], want['pick']['dialect'], want['pick']['elements'], m]:
                fail(f'{at}: the {m} tile drew {now["style"]} {now["pick"]["dialect"]}, its draw is {want["style"]} {want["pick"]["dialect"]}')
            if keep(now) != keep(before):
                fail(f'{at}: the {m} tile changed finish, marks, format, mode or photo')
            for e in ['wild', 'soft', 'bold']:
                b4 = spec(pg)
                find(pg, 'mood', f'button[data-energy="{e}"]')
                tap(pg, f'button[data-energy="{e}"]', expect_change=b4['pick'].get('energy') != e)
                x = spec(pg)
                if x['pick'].get('energy') != e or keep(x) != keep(b4) or x['style'] != b4['style'] or x['seeds'] != b4['seeds']:
                    fail(f'{at}: the {e} energy changed more than the energy and the palette')
            # every Simple screen of this design: the hidden names, the icons, the layout rules
            for v in views(pg):
                if 'sheet' in v:
                    continue
                screens += 1
                for wd, hits in hidden_words(pg):
                    for hit in hits:
                        words_bad.add(f'{hit!r} in {wd[:40]!r} ({m}, {v})')
                for x in pg.evaluate(NO_ICON_JS):
                    fail(f'{at} {m}, {v}: no icon on {x}')
                pg.evaluate('() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))')
                for p_ in pg.evaluate(LAYOUT_JS)[:4]:
                    fail(f'{at} {m}, {v}: {p_}')
        for x in sorted(words_bad)[:8]:
            fail(f'{at}: a style, dialect or movement name in Simple: {x}')
        # shuffles under a mood: Simple still names no style
        for i in range(6):
            tap(pg, '[data-testid="shuffle"]')
            for t in TABS:
                pg.click(f'[data-tab="{t}"]')
                for wd, hits in hidden_words(pg):
                    for hit in hits:
                        fail(f'{at}: after Shuffle {i + 1}, {hit!r} in {wd[:40]!r} on the {t} tab ({spec(pg)["style"]})')
        # R39: Tiles joins Geometric and Quirky (spec 10.4): a design whose mood draws Tiles, every Simple screen, and
        # Simple still names no style; then the design before, for the checks after
        was = spec(pg)
        for m in ['geometric', 'quirky']:
            t = pg.evaluate('(m) => { const x = window.__rstr.spec(); for (let k = 1; k < 400; k++) { const y = window.__rstr.moods.layout({ ...x, seeds: { ...x.seeds, layout: 5000 + k * 7919 }, pick: { ...x.pick, mood: m, energy: "bold" } }); if (y.style === "tiles") return y; } return null; }', m)
            if not t:
                fail(f'{at}: no layout seed of 400 draws Tiles under {m}')
                continue
            pg.evaluate('(x) => window.__rstr.app.load(x)', t)
            idle(pg)
            if spec(pg)['style'] != 'tiles':
                fail(f'{at}: the {m} design that draws Tiles opened as {spec(pg)["style"]}')
            for v in views(pg):
                if 'sheet' in v:
                    continue
                screens += 1
                for wd, hits in hidden_words(pg):
                    for hit in hits:
                        fail(f'{at}: {hit!r} in {wd[:40]!r} on a Tiles design under {m} ({v})')
                for p_ in pg.evaluate(LAYOUT_JS)[:4]:
                    fail(f'{at} Tiles under {m}, {v}: {p_}')
        pg.evaluate('(x) => window.__rstr.app.load(x)', was)
        idle(pg)
        # the Colour tab: five chips, the drawn palette first; a chip sets pick.palette; New palettes; Back
        find(pg, 'colour', 'button[data-offer]')
        offers = [o['id'] for o in pg.evaluate('(x) => window.__rstr.moods.offers(x)', spec(pg))]
        shown = pg.evaluate('() => [...document.querySelectorAll("button[data-offer]")].map((b) => b.dataset.offer)')
        if shown != offers or len(shown) != 5:
            fail(f'{at}: the Colour tab shows {shown}, the offers are {offers}')
        sc = pg.evaluate('(x) => window.__rstr.scene(x)', spec(pg))
        if not shown or sc['palette'] != shown[0] or pg.get_attribute(f'button[data-offer="{shown[0]}"]', 'aria-checked') != 'true':
            fail(f'{at}: the design draws {sc["palette"]}, not the first offer {shown[:1]} marked on')
        tap(pg, f'button[data-offer="{shown[3]}"]')
        if spec(pg)['pick'].get('palette') != shown[3] or pg.evaluate('(x) => window.__rstr.scene(x).palette', spec(pg)) != shown[3]:
            fail(f'{at}: the fourth chip did not set and draw pick.palette {shown[3]}')
        before, box0 = spec(pg), pg.evaluate('(x) => window.__rstr.scene(x).items.filter((i) => !(i.kind === "rect" && i.repair)).map((i) => JSON.stringify([i.kind, i.quad.map((p) => p.map(Math.round))])).join()', spec(pg))
        find(pg, 'colour', 'button[data-reroll="colour"]')
        tap(pg, 'button[data-reroll="colour"]')
        after = spec(pg)
        box1 = pg.evaluate('(x) => window.__rstr.scene(x).items.filter((i) => !(i.kind === "rect" && i.repair)).map((i) => JSON.stringify([i.kind, i.quad.map((p) => p.map(Math.round))])).join()', after)
        if after['seeds']['colour'] == before['seeds']['colour'] or any(after['seeds'][f] != before['seeds'][f] for f in FACETS if f != 'colour') or after['pick'].get('palette') is not None or after['style'] != before['style']:
            fail(f'{at}: New palettes changed more than the colour seed and the palette pick')
        if box1 != box0:
            fail(f'{at}: New palettes moved a box', after)
        find(pg, 'colour', 'button[data-offer]')
        if pg.evaluate('() => [...document.querySelectorAll("button[data-offer]")].map((b) => b.dataset.offer)') == shown:
            fail(f'{at}: New palettes left the same five offers')
        pg.click('[data-testid="back"]')
        idle(pg)
        find(pg, 'colour', 'button[data-offer]')
        if pg.evaluate('() => [...document.querySelectorAll("button[data-offer]")].map((b) => b.dataset.offer)') != shown or spec(pg)['pick'].get('palette') != shown[3]:
            fail(f'{at}: Back did not return the earlier offers and the chip picked')
        # bundle 12 M2: a palette picked in Advanced that the offers lack is the first chip, pressed, then four offers
        lib = pg.evaluate('() => { const L = window.__rstr.library; return L.shelves().flatMap((s) => L.shelf(s).map((p) => p.id)); }')
        other = next((p for p in lib if p not in shown), None)
        if other:
            pg.evaluate('(id) => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, pick: { ...x.pick, palette: id, colours: null } }); }', other)
            idle(pg)
            find(pg, 'colour', 'button[data-offer]')
            chips = pg.evaluate('() => [...document.querySelectorAll("button[data-offer]")].map((b) => [b.dataset.offer, b.getAttribute("aria-checked")])')
            if [c[0] for c in chips] != [other] + shown[:4] or [c[1] for c in chips] != ['true'] + ['false'] * 4:
                fail(f'{at}: with {other} picked outside the offers the chips are {chips}, not it pressed then {shown[:4]}')
        else:
            fail(f'{at}: no library palette outside the offers to pick')
        # Advanced: an icon on every tab, action and segmented option, for a design of each style
        to_mode(pg, True)
        nadv = 0
        for st, pk in [('swiss', {}), ('brutal', {'dialect': 'neo'}), ('brutal', {'dialect': 'raw'}), ('pomo', {'dialect': 'photocopy'}), ('vapor', {})]:
            pg.evaluate('([st, pk]) => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, style: st, pick: { ...x.pick, palette: null, pairing: null, motif: null, layout: null, dialect: null, elements: null, mood: null, ...pk } }); }', [st, pk])
            idle(pg)
            for v in views(pg, ADV_TABS):
                nadv += 1
                for x in pg.evaluate(NO_ICON_JS):
                    fail(f'{at} Advanced {st} {pk}, {v}: no icon on {x}')
        # review R30 M4: the export sheet's rows (Formats, Size, Bleed, File) with Print chosen, so Bleed is shown
        pg.click('[data-testid="export"]')
        pg.wait_for_selector('[data-testid="export-sheet"]')
        if pg.get_attribute('[data-fmt="A"]', 'aria-pressed') != 'true':
            pg.click('[data-fmt="A"]')
        pg.click('[data-size="print"]')
        pg.wait_for_selector('[data-testid="export-sheet"] [data-row="bleed"]')
        nsheet = pg.evaluate('() => document.querySelectorAll(".sheet .seg button").length')
        if pg.evaluate('() => [...document.querySelectorAll(".sheet [data-row]")].map((r) => r.dataset.row)') != ['formats', 'size', 'bleed', 'file'] or nsheet < 12:
            fail(f'{at}: the export sheet with Print shows rows {pg.evaluate("() => [...document.querySelectorAll(\".sheet [data-row]\")].map((r) => r.dataset.row)")} and {nsheet} options')
        for x in pg.evaluate(NO_ICON_JS):
            fail(f'{at}, export sheet with Print: no icon on {x}')
        pg.click('[data-testid="close"]')
        to_mode(pg, False)
        if errors:
            fail(f'{at}: page errors {errors[:3]}')
        print(f'{at}: opens on Mood with Clean and Bold; six live mood tiles, each writes its draw and keeps finish, marks, format, mode and photo; three energies; {screens} Simple screens with no style, dialect or movement name, an icon on every tab, action and option, nothing cut or under 48 px; 6 shuffles name no style; five offers, a chip, New palettes moved no box, Back brought the offers back; {nadv} Advanced screens with an icon on every tab, action and option; the export sheet with Print: {nsheet} options, each with an icon')
        pg.close()


# R31: the logo's record as kept on the phone (IndexedDB, beside the photos): its kind and its text, for an SVG
LOGO_REC_JS = r'''(id) => new Promise((ok) => { const r = indexedDB.open('rstr-photos', 2); r.onsuccess = () => { const t = r.result.transaction('logos', 'readonly').objectStore('logos').get(id); t.onsuccess = () => ok(t.result ? { kind: t.result.kind, text: t.result.text || null } : null); t.onerror = () => ok(null); }; r.onerror = () => ok(null); })'''


def logo_png(path):
    """A flat red and blue PNG logo on transparency (the test logo's colours, spec 9.4), 680 x 200."""
    from PIL import ImageDraw
    im = Image.new('RGBA', (680, 200), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((10, 10, 190, 190), fill=(0xE4, 0x00, 0x2B, 255))
    d.rectangle((240, 40, 660, 160), fill=(0x1F, 0x3F, 0xBF, 255))
    im.save(path)


V1_DB_JS = r"""() => new Promise((ok, no) => {
  // the database as the v1 build (before R31) made it: version 1, one store, photos; one photo kept in it
  const c = document.createElement('canvas'); c.width = 600; c.height = 800;
  const x = c.getContext('2d'); x.fillStyle = '#3366aa'; x.fillRect(0, 0, 600, 800); x.fillStyle = '#ffcc00'; x.fillRect(100, 100, 300, 500);
  c.toBlob((blob) => {
    const r = indexedDB.open('rstr-photos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
    r.onsuccess = () => {
      const t = r.result.transaction('photos', 'readwrite');
      t.objectStore('photos').put({ id: 'pv1photo', blob, w: 600, h: 800, added: Date.now() });
      t.oncomplete = () => { window.__v1 = r.result; ok(r.result.version); };
      t.onerror = () => no(String(t.error));
    };
    r.onerror = () => no(String(r.error));
  }, 'image/jpeg', 0.9);
})"""
DB_STATE_JS = r"""() => new Promise((ok) => { const r = indexedDB.open('rstr-photos'); r.onsuccess = () => { const d = r.result, names = [...d.objectStoreNames].sort(); const t = d.transaction('photos', 'readonly').objectStore('photos').get('pv1photo'); t.onsuccess = () => { const out = { version: d.version, stores: names, photo: !!(t.result && t.result.blob) }; d.close(); ok(out); }; t.onerror = () => { d.close(); ok({ version: d.version, stores: names, photo: false }); }; }; r.onerror = () => ok(null); })"""


def logo_pngs(tmp, n):
    """n small flat PNG logos on transparency, each its own colour, for the release check (review R31 S6)."""
    from PIL import ImageDraw
    out = []
    for i in range(n):
        p = os.path.join(tmp, f'logo{i}.png')
        im = Image.new('RGBA', (300 + 10 * i, 120), (0, 0, 0, 0))
        ImageDraw.Draw(im).rectangle((10, 10, 200 + 10 * i, 110), fill=(20 * i, 200 - 15 * i, 90, 255))
        im.save(p)
        out.append(p)
    return out


def run_logo_store(b, url, fail):
    """Review R31 S1, S2, S3, S4, S6, M5 in the app: the database's step from version 1 keeps a kept photo and adds the
    logos store; an older tab holding version 1 open does not stop a design from drawing; logo prune keeps what Back or
    Kept holds and deletes the rest; ten logos then Back x 9 leave only the current one decoded; an SVG whose text is
    not drawn says so, and a file too large for a logo says that, at both sizes with the layout rules."""
    import tempfile
    origin = url.rstrip('/') + '/LICENSES.txt' if not url.endswith('.html') else url.rsplit('/', 1)[0] + '/LICENSES.txt'
    at = 'logo store 412x915'
    # S2: the step to version 2, from a database the v1 build made, holding a photo
    ctx = b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2.625)
    old = ctx.new_page()
    old.goto(origin)
    v = old.evaluate(V1_DB_JS)
    old.evaluate('() => window.__v1.close()')
    pg, errors = open_app(b, url, ctx=ctx)
    pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, photo: { id: "pv1photo", treatment: null, place: null } }); }')
    drew = idle(pg)
    reg = pg.evaluate('() => window.__rstr.photo.registered()')
    pg.close()
    st = old.evaluate(DB_STATE_JS)
    if v != 1 or not st or st['version'] != 2 or st['stores'] != ['logos', 'photos'] or not st['photo'] or not drew or 'pv1photo' not in reg:
        fail(f'{at}: the step from version 1 (made at {v}): after the new build opened it {st}; drawn {drew}; decoded {reg}')
    else:
        print(f'{at}: a version 1 database holding a photo, opened by this build: version 2, stores {st["stores"]}, the photo kept and drawn')
    # M5: a tab of the old build holding version 1 open: the new build's draw completes (the photo reads as not on this phone)
    ctx.close()
    ctx = b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2.625)
    old = ctx.new_page()
    old.goto(origin)
    old.evaluate(V1_DB_JS)
    pg, errors2 = open_app(b, url, ctx=ctx)
    pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, photo: { id: "pv1photo", treatment: null, place: null } }); }')
    t0 = time.time()
    # raced against a hang: with the open blocked and no onblocked, the draw (and so idle) waited for ever
    drew = pg.evaluate('() => Promise.race([window.__rstr.idle(300000), new Promise((r) => setTimeout(() => r(false), 300000))])')
    if not drew:
        fail(f'{at}: with an older tab holding the database open the design did not draw in {time.time() - t0:.0f} s')
    else:
        print(f'{at}: an older tab holding version 1 open: the design drew in {time.time() - t0:.1f} s, its photo read as not on this phone')
    errors += errors2
    pg.close()
    ctx.close()
    # S1, S6: prune and release, a fresh phone
    pg, errors3 = open_app(b, url, 412, 915)
    errors += errors3
    with tempfile.TemporaryDirectory() as tmp:
        files = logo_pngs(tmp, 10)
        to_mode(pg, True)
        find(pg, 'photo', '[data-testid="to-logo"]')
        pg.click('[data-testid="to-logo"]')
        def add(f):
            before = (spec(pg).get('logo') or {}).get('id')
            pg.set_input_files('[data-testid="logo-input"]', f)
            try:
                pg.wait_for_function('(id) => { const l = window.__rstr.spec().logo; return l && l.id !== id; }', arg=before)
            except Exception:
                fail(f'{at}: adding logo {f} did not put it on the design')
            idle(pg)
            return spec(pg)['logo']['id']
        def reload_and_wait():
            comes(pg, SAVED_JS)
            pg.reload()
            pg.wait_for_function('window.__rstr !== undefined')
            pg.evaluate('() => window.__rstr.ready')
            idle(pg)
            later(pg, 3600)
            return settled(pg, '() => window.__rstr.logo.stored()')
        a = add(files[0])
        bb = add(files[1])
        stored = reload_and_wait()
        if a not in stored or bb not in stored:
            fail(f'{at}: after reload a logo Back holds left the phone ({a}, {bb} not both in {stored})')
        # Back once: the design with the first logo, which Kept then holds; Remove; 32 shuffles push every design with a
        # logo out of Back's 30 steps: the first stays (Kept), the second (nothing holds it) leaves the phone
        tap(pg, '[data-testid="back"]')
        if (spec(pg).get('logo') or {}).get('id') != a:
            fail(f'{at}: Back did not bring back the design with the first logo: {spec(pg).get("logo")}')
        pg.click('[data-testid="keep"]')
        idle(pg)
        to_mode(pg, True)
        find(pg, 'photo', '[data-testid="to-logo"]')
        pg.click('[data-testid="to-logo"]')
        find(pg, 'photo', '[data-testid="logo-remove"]')
        tap(pg, '[data-testid="logo-remove"]')
        for _ in range(32):
            tap(pg, '[data-testid="shuffle"]')
        before_prune = pg.evaluate('() => window.__rstr.logo.stored()')
        stored = reload_and_wait()
        back = pg.evaluate('() => JSON.parse(localStorage.getItem("rstr.app.v1")).back.map((s) => s.logo && s.logo.id)')
        if any(back):
            fail(f'{at}: Back still holds a logo after 32 shuffles: {back}')
        if bb in stored or bb not in before_prune:
            fail(f'{at}: a logo no design holds was not deleted from the phone by the prune ({bb}: before {before_prune}, after {stored})')
        if a not in stored:
            fail(f'{at}: a logo only Kept holds left the phone ({a} not in {stored})')
        print(f'{at}: prune: two logos kept past a reload while Back held them; then the one Kept holds stays, the one nothing holds is deleted ({len(before_prune)} stored before, {len(stored)} after)')
        # S6: ten logos, then Back x 9: only the current design's stays decoded
        to_mode(pg, True)
        find(pg, 'photo', '[data-testid="to-logo"]')
        pg.click('[data-testid="to-logo"]')
        for f in files:
            add(f)
        peak = len(pg.evaluate('() => window.__rstr.logo.registered()'))
        for _ in range(9):
            tap(pg, '[data-testid="back"]')
        reg = pg.evaluate('() => window.__rstr.logo.registered()')
        cur = (spec(pg).get('logo') or {}).get('id')
        if not cur or reg != [cur]:
            fail(f'{at}: after ten logos and Back x 9, {len(reg)} logos stay decoded ({reg}; current {cur})')
        print(f'{at}: ten logos then Back x 9 leave {len(reg)} decoded, the current design\'s (after the ten adds: {peak})')
        pg.close()
        # S3, S4: what the Logo page says, at both sizes, with the layout rules
        texty = os.path.join(tmp, 'texty.svg')
        open(texty, 'w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><rect width="90" height="90" fill="#E4002B"/><text x="110" y="70" font-size="60" fill="#1F3FBF">ACME</text></svg>')
        big = os.path.join(tmp, 'big.svg')
        with open(big, 'w') as fh:
            fh.write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/><desc>' + 'x' * (6 * 1024 * 1024) + '</desc></svg>')
        for w, h in few_of(PHONES, 1):
            at2 = f'logo hints {w}x{h}'
            pg, e4 = open_app(b, url, w, h)
            errors += e4
            to_mode(pg, True)
            find(pg, 'photo', '[data-testid="to-logo"]')
            pg.click('[data-testid="to-logo"]')
            pg.set_input_files('[data-testid="logo-input"]', texty)
            try:
                pg.wait_for_function('() => !!window.__rstr.spec().logo')
            except Exception:
                fail(f'{at2}: an SVG with text did not put a logo on the design')
            idle(pg)
            hint = '[data-row="logo-size"] .hint'
            find(pg, 'photo', hint)
            pg.evaluate(FRAME_JS)
            said = pg.get_attribute(hint, 'data-fit')
            if said != 'Text in this SVG is not drawn: outline it first':
                fail(f'{at2}: an SVG with text not drawn: the Logo page says "{said}"')
            for p_ in pg.evaluate(LAYOUT_JS)[:4]:
                fail(f'{at2}, text hint: {p_}')
            keep_id = spec(pg)['logo']['id']
            pg.set_input_files('[data-testid="logo-input"]', big)
            try:
                pg.wait_for_function('(sel) => { const e = document.querySelector(sel); return e && e.dataset.fit === "Too large for a logo"; }', arg=hint)
            except Exception:
                fail(f'{at2}: a 6 MB SVG: the Logo page says "{pg.get_attribute(hint, "data-fit") if pg.query_selector(hint) else None}"')
            if spec(pg)['logo']['id'] != keep_id:
                fail(f'{at2}: a file too large replaced the logo')
            for p_ in pg.evaluate(LAYOUT_JS)[:4]:
                fail(f'{at2}, too large hint: {p_}')
            print(f'{at2}: an SVG with text says "{said}"; a 6 MB SVG says "Too large for a logo" and keeps the logo; layout rules hold')
            pg.close()
    if errors:
        fail(f'{at}: page errors {errors[:3]}')


def run_logo(b, url, fail):
    """Row R31 in the app (spec 8.10, 10.3) at both phone sizes: the Logo page of Advanced's Photo tab, reached by its
    Logo button; an SVG chosen from the phone holding a script, a foreignObject, event attributes and outside references
    is kept with none of them and drawn; Colour (Original, One colour, By colour with its source swatch), the colour
    tiles, Place and Size write the spec; a gradient SVG offers no By colour; a PNG is kept and named on the export sheet;
    nothing cut or under 48 px, an icon on every option; reload brings the logo back from the phone; Simple has no logo
    control and draws it; Remove takes it off."""
    import tempfile
    for w, h in few_of(PHONES, 0):
        at = f'logo {w}x{h}'
        pg, errors = open_app(b, url, w, h)
        files = pg.evaluate('() => window.__rstr.logo.files()')
        with tempfile.TemporaryDirectory() as tmp:
            paths = {}
            for k in ['dirty', 'gradient']:
                paths[k] = os.path.join(tmp, f'{k}.svg')
                open(paths[k], 'w').write(files[k])
            paths['png'] = os.path.join(tmp, 'logo.png')
            logo_png(paths['png'])
            to_mode(pg, True)
            if not find(pg, 'photo', '[data-testid="to-logo"]'):
                fail(f'{at}: no Logo button on Advanced\'s Photo tab')
                pg.close()
                continue
            pg.click('[data-testid="to-logo"]')
            if not pg.query_selector('[data-row="logo-file"]'):
                fail(f'{at}: the Logo button did not show the Logo page')
            pages = 0
            # every page of the Logo page, no logo yet: the layout rules, an icon on every option, all but Add disabled
            def walk(label):
                n = 0
                find(pg, 'photo', '[data-testid="to-logo"]')
                pg.click('[data-testid="to-logo"]')
                start = int(pg.get_attribute('[data-page]', 'data-page'))
                for i in range(start, npages(pg)):
                    goto(pg, i)
                    pg.evaluate(FRAME_JS)
                    for p_ in pg.evaluate(LAYOUT_JS)[:4]:
                        fail(f'{at}, {label}, page {i + 1}: {p_}')
                    for x in pg.evaluate(NO_ICON_JS):
                        fail(f'{at}, {label}, page {i + 1}: no icon on {x}')
                    n += 1
                return n
            pages += walk('Logo page, no logo')
            find(pg, 'photo', '[data-testid="logo-add"]')
            live = pg.evaluate('() => [...document.querySelectorAll("[data-logo-colour], [data-logo-target], [data-logo-place], [data-logo-size], [data-testid=logo-remove]")].filter((b) => !b.disabled).length')
            if live:
                fail(f'{at}: {live} Logo controls live with no logo')
            before = spec(pg)
            pg.set_input_files('[data-testid="logo-input"]', paths['dirty'])
            try:
                pg.wait_for_function('() => !!window.__rstr.spec().logo')
            except Exception:
                fail(f'{at}: choosing an SVG did not put a logo on the design')
                pg.close()
                continue
            idle(pg)
            s = spec(pg)
            lid = s['logo']['id']
            if {k: v for k, v in s.items() if k != 'logo'} != {k: v for k, v in before.items() if k != 'logo'} or s['logo'] != {'id': lid, 'colour': None, 'place': None, 'size': 'm'}:
                fail(f'{at}: adding a logo changed more than the logo, or set {s["logo"]}')
            rec = pg.evaluate(LOGO_REC_JS, lid)
            kept_kind = rec and rec['kind']
            bad = [x for x in ['<script', 'foreignObject', 'onload', 'onclick', 'onmouseover', 'https:', 'javascript:', '<image', 'alert'] if not rec or not rec['text'] or x in rec['text']]
            if bad:
                fail(f'{at}: the SVG kept on the phone still holds {bad}')
            info = pg.evaluate('(id) => window.__rstr.logo.info(id)', lid)
            if not info or info['kind'] != 'svg' or not info['map'] or len(info['colours']) != 2:
                fail(f'{at}: the cleaned SVG reads as {info}, not a two-colour SVG that offers By colour')
            sc = pg.evaluate('(s) => window.__rstr.scene(s)', s)
            if not sc.get('logo', {}).get('drawn') or not any(i['kind'] == 'graphic' and i['name'] == 'logo' for i in sc['items']):
                fail(f'{at}: the design with the cleaned SVG draws no logo')
            px = pg.evaluate('(s) => window.__rstr.logo.pixels(s)', s)
            if px['opaque'] < 500:
                fail(f'{at}: the cleaned SVG draws {px["opaque"]} opaque pixels')
            # the controls write the spec
            def press(sel, want, what):
                find(pg, 'photo', sel)
                tap(pg, sel, expect_change=True)
                got = spec(pg)['logo']
                if not want(got):
                    fail(f'{at}: {what} set {got}')
            press('[data-logo-colour="one"]', lambda x: x['colour'] == {'one': 'ink'}, 'One colour')
            press('[data-logo-target="white"]', lambda x: x['colour'] == {'one': 'white'}, 'White')
            press('[data-logo-colour="map"]', lambda x: isinstance(x['colour'], dict) and set(x['colour'].get('map', {}).values()) == {'ink', 'accent'}, 'By colour')
            find(pg, 'photo', '[data-testid="logo-from"]')
            src0 = pg.get_attribute('[data-testid="logo-from"]', 'aria-label')
            pg.click('[data-testid="logo-from"]')
            if pg.get_attribute('[data-testid="logo-from"]', 'aria-label') == src0:
                fail(f'{at}: the By colour swatch did not step to the next logo colour')
            press('[data-logo-target="black"]', lambda x: 'black' in x['colour']['map'].values() and 'ink' in x['colour']['map'].values(), 'By colour, second colour to Black')
            press('[data-logo-place="corner"]', lambda x: x['place'] == 'corner', 'Corner')
            press('[data-logo-place="footer"]', lambda x: x['place'] == 'footer', 'Footer')
            press('[data-logo-size="l"]', lambda x: x['size'] == 'l', 'Size L')
            press('[data-logo-colour="original"]', lambda x: x['colour'] is None, 'Original')
            sc = pg.evaluate('(s) => window.__rstr.scene(s)', spec(pg))
            if sc.get('logo', {}).get('drawn') and sc['logo']['at'] != 'footer' and not sc['logo'].get('note'):
                fail(f'{at}: Footer drew the logo at {sc["logo"]["at"]} and said nothing')
            pages += walk('Logo page, SVG logo')
            # Shuffle keeps the logo and its settings
            keep_logo = spec(pg)['logo']
            tap(pg, '[data-testid="shuffle"]')
            if spec(pg)['logo'] != keep_logo:
                fail(f'{at}: Shuffle changed the logo: {spec(pg)["logo"]}')
            # a gradient SVG: no By colour
            find(pg, 'photo', '[data-testid="logo-replace"]')
            pg.set_input_files('[data-testid="logo-input"]', paths['gradient'])
            pg.wait_for_function('(id) => window.__rstr.spec().logo && window.__rstr.spec().logo.id !== id', arg=lid)
            idle(pg)
            find(pg, 'photo', '[data-logo-colour="map"]')
            if pg.get_attribute('[data-logo-colour="map"]', 'disabled') is None:
                fail(f'{at}: a gradient SVG offers By colour')
            if spec(pg)['logo']['size'] != 'l':
                fail(f'{at}: Replace did not keep the size')
            # a PNG: kept as a PNG, By colour offered, the export sheet names its pixels
            pg.set_input_files('[data-testid="logo-input"]', paths['png'])
            pg.wait_for_function('() => { const l = window.__rstr.spec().logo; return l && window.__rstr.logo.info(l.id) && window.__rstr.logo.info(l.id).kind === "png"; }')
            idle(pg)
            pid = spec(pg)['logo']['id']
            rec = pg.evaluate(LOGO_REC_JS, pid)
            info = pg.evaluate('(id) => window.__rstr.logo.info(id)', pid)
            if not rec or rec['kind'] != 'png' or not info or (info['w'], info['h']) != (680, 200) or not info['map']:
                fail(f'{at}: the PNG logo was kept as {rec and rec["kind"]} {info}')
            pg.click('[data-testid="export"]')
            pg.wait_for_selector('[data-testid="export-sheet"]')
            lines = pg.evaluate('() => [...document.querySelectorAll("[data-testid=export-info] [data-fit]")].map((e) => e.dataset.fit)')
            if not any(l.startswith('Logo 680×200, wants ') for l in lines):
                fail(f'{at}: the export sheet does not name the PNG logo\'s pixels: {lines}')
            pg.click('[data-testid="close"]')
            # reload: the logo comes back from the phone and is drawn
            stage0 = pg.evaluate('() => window.__rstr.app.stage()')
            pg.reload()
            pg.wait_for_function('window.__rstr !== undefined')
            pg.evaluate('() => window.__rstr.ready')
            idle(pg)
            if spec(pg).get('logo', {}).get('id') != pid or pg.evaluate('() => window.__rstr.app.stage()') != stage0:
                fail(f'{at}: after a reload the logo is not drawn as before')
            # Simple: no logo control, and the logo drawn
            to_mode(pg, False)
            for t in TABS:
                pg.click(f'[data-tab="{t}"]')
                for i in range(npages(pg)):
                    goto(pg, i)
                    if pg.query_selector('button[data-testid^="logo"], [data-logo-colour], [data-testid="to-logo"]'):
                        fail(f'{at}: Simple shows a logo control on the {t} tab')
                goto(pg, 0)
            with_logo = pg.evaluate('() => window.__rstr.app.stage()')
            pg.evaluate('() => { const x = window.__rstr.spec(); delete x.logo; window.__rstr.app.load(x); }')
            idle(pg)
            without = pg.evaluate('() => window.__rstr.app.stage()')
            if with_logo == without:
                fail(f'{at}: Simple drew the design with a logo as without one')
            pg.click('[data-testid="back"]')
            idle(pg)
            # Remove
            to_mode(pg, True)
            find(pg, 'photo', '[data-testid="logo-remove"]')
            tap(pg, '[data-testid="logo-remove"]')
            if 'logo' in spec(pg):
                fail(f'{at}: Remove left {spec(pg).get("logo")}')
        if errors:
            fail(f'{at}: page errors {errors[:3]}')
        print(f'{at}: Logo page from the Photo tab, {pages} pages checked (layout and icons); a dirty SVG kept clean (as {kept_kind}) and drawn; Colour, colour tiles, By colour swatch, Place and Size write the spec; Shuffle keeps it; gradient SVG offers no By colour; PNG kept and named on the export sheet; reload brings it back; Simple has no logo control and draws it; Remove')
        pg.close()
    run_logo_store(b, url, fail)


def run_bauhaus(b, url, fail):
    """Row R33 (spec 8.13, 10.2, 10.3) at both phone sizes: the Bauhaus Style tile writes `style`; the Dialect control
    (Any, Dessau, Neue) is first on the Advanced Layout tab and writes `pick.dialect`, each dialect drawing its own layouts;
    `layout.bar`, `layout.margin` and `type.case` are at least 48 px tall and write their `params` keys; LAYOUT_JS on every
    Advanced screen of a Bauhaus design; and no style, dialect or movement name anywhere in Simple with a Bauhaus design."""
    for w, h in few_of(PHONES, 1):
        at = f'app {w}x{h} bauhaus'
        pg, errors = open_app(b, url, w, h)
        n = 0
        to_mode(pg, True)
        find(pg, 'style', 'button[data-style="bauhaus"]')
        box = pg.evaluate('() => { const r = document.querySelector(\'button[data-style="bauhaus"]\').getBoundingClientRect(); return [r.width, r.height]; }')
        if min(box) < 48:
            fail(f'{at}: the Bauhaus tile is {box[0]:.0f} x {box[1]:.0f} px')
        tap(pg, 'button[data-style="bauhaus"]')
        if spec(pg)['style'] != 'bauhaus':
            fail(f'{at}: the Bauhaus tile did not write style')
        n += check_layout(pg, at, fail, ADV_TABS)
        # the Dialect control, first on the Layout tab
        pg.click('[data-tab="layout"]')
        goto(pg, 0)
        first = pg.evaluate('() => { const r = document.querySelector("[data-row]"); return r ? r.dataset.row : null; }')
        if first != 'pick.dialect':
            fail(f'{at}: the first row of the Layout tab is {first}, not the Dialect control')
        frames = {'dessau': ['bars', 'forms', 'diagonal', 'column'], 'neue': ['axis', 'rule', 'list', 'typophoto']}
        for d in ['dessau', 'neue']:
            sel = f'button[data-ctl="pick.dialect"][data-v="{d}"]'
            if not find(pg, 'layout', sel):
                fail(f'{at}: no Dialect option {d}')
                continue
            r = pg.evaluate('(s) => document.querySelector(s).getBoundingClientRect().height', sel)
            if r < 48:
                fail(f'{at}: Dialect {d} is {r:.0f} px tall')
            tap(pg, sel)
            if spec(pg)['pick'].get('dialect') != d:
                fail(f'{at}: Dialect {d} wrote {spec(pg)["pick"].get("dialect")}')
            for _ in range(3):
                fr = pg.evaluate('(x) => window.__rstr.scene(x).frame', spec(pg))
                if fr not in frames[d]:
                    fail(f'{at}: Dialect {d} drew {fr}', spec(pg))
                tap(pg, '[data-testid="shuffle"]')
                if spec(pg)['pick'].get('dialect') != d:
                    fail(f'{at}: Shuffle dropped the dialect {d}')
            n += check_layout(pg, f'{at} {d}', fail, ['layout', 'type'])
        # the three new controls: at least 48 px, each writes its key
        for tab, cid, kind in [('layout', 'layout.bar', 'range'), ('layout', 'layout.margin', 'range'), ('type', 'type.case', 'choice')]:
            sel = f'input[data-ctl="{cid}"]' if kind == 'range' else f'button[data-ctl="{cid}"][data-v="upper"]'
            if not find(pg, tab, sel):
                fail(f'{at}: no {cid} control on the {tab} tab')
                continue
            row = pg.evaluate('(s) => { const e = document.querySelector(s); const r = (e.closest("[data-row]") || e).getBoundingClientRect(); return Math.max(r.height, e.getBoundingClientRect().height); }', sel)
            if row < 48:
                fail(f'{at}: {cid} is {row:.0f} px tall')
            if kind == 'range':
                v = 40 if cid == 'layout.bar' else 1.4
                set_range(pg, cid, v)
                got = spec(pg)['params'].get(cid)
                if got is None or abs(float(got) - v) > 0.06:
                    fail(f'{at}: {cid} wrote {got}, not {v}')
            else:
                tap(pg, sel)
                if spec(pg)['params'].get(cid) != 'upper':
                    fail(f'{at}: {cid} wrote {spec(pg)["params"].get(cid)}')
            f = pg.evaluate('(s) => window.__rstr.check(s)', spec(pg))
            if f:
                fail(f'{at}: {cid} set: {f[:3]}', spec(pg))
        # Simple shows no style, dialect or movement name with a Bauhaus design (spec 10.2)
        to_mode(pg, False)
        bad = set()
        for d in ['dessau', 'neue']:
            pg.evaluate('(d) => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, style: "bauhaus", pick: { ...x.pick, dialect: d, layout: null, mood: null } }); }', d)
            idle(pg)
            for v in views(pg, TABS):
                for wd, hits in hidden_words(pg):
                    for hit in hits:
                        bad.add(f'{hit!r} in {wd[:40]!r} ({d}, {v})')
        for x in sorted(bad)[:8]:
            fail(f'{at}: Simple shows {x}')
        if errors:
            fail(f'{at}: page errors {errors[:2]}')
        print(f'{at}: {n} screens checked; the tile, the Dialect control, layout.bar, layout.margin and type.case at 48 px or more write their keys; {len(bad)} hidden names in Simple')
        pg.close()


def run_destijl(b, url, fail):
    """Row R34 (spec 8.14, 10.2, 10.3): the De Stijl Style tile writes `style`; `layout.bar` and `layout.colours` are at least
    48 px tall and write their keys, and the design they give is legal; the Layout tab has no turn, margin, columns, size or
    cut-in control; LAYOUT_JS on every Advanced screen; and no name of the style in Simple with a De Stijl design."""
    for w, h in few_of(PHONES, 1):
        at = f'app {w}x{h} destijl'
        pg, errors = open_app(b, url, w, h)
        to_mode(pg, True)
        find(pg, 'style', 'button[data-style="destijl"]')
        box = pg.evaluate('() => { const r = document.querySelector(\'button[data-style="destijl"]\').getBoundingClientRect(); return [r.width, r.height]; }')
        if min(box) < 48:
            fail(f'{at}: the De Stijl tile is {box[0]:.0f} x {box[1]:.0f} px')
        tap(pg, 'button[data-style="destijl"]')
        if spec(pg)['style'] != 'destijl':
            fail(f'{at}: the De Stijl tile did not write style')
        n = check_layout(pg, at, fail, ADV_TABS)
        # a layout with bars, so that both controls are there
        pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, pick: { ...x.pick, layout: "cross" } }); }')
        idle(pg)
        for cid, sel, v in [('layout.bar', 'input[data-ctl="layout.bar"]', 26), ('layout.colours', '[data-ctl-prev="layout.colours"]', 1)]:
            if not find(pg, 'layout', sel):
                fail(f'{at}: no {cid} control on the Layout tab')
                continue
            row = pg.evaluate('(s) => { const e = document.querySelector(s); const r = (e.closest("[data-row]") || e).getBoundingClientRect(); return Math.max(r.height, e.getBoundingClientRect().height); }', sel)
            if row < 48:
                fail(f'{at}: {cid} is {row:.0f} px tall')
            if cid == 'layout.bar':
                set_range(pg, cid, v)
            else:
                # a stepper that starts at the number drawn: back to 4 through Auto where it has to, then down to 1
                for want in (4, 3, 2, 1):
                    for _ in range(6):
                        tap(pg, sel if want < 4 else sel.replace('prev', 'next'))
                        if spec(pg)['params'].get(cid) == want:
                            break
                    if spec(pg)['params'].get(cid) != want:
                        fail(f'{at}: {cid} does not step to {want}')
            got = spec(pg)['params'].get(cid)
            if got is None or abs(float(got) - v) > 0.06:
                fail(f'{at}: {cid} wrote {got}, not {v}')
            f = pg.evaluate('(s) => window.__rstr.check(s)', spec(pg))
            if f:
                fail(f'{at}: {cid} set: {f[:3]}', spec(pg))
        sc = pg.evaluate('(s) => { const c = window.__rstr.scene(s); return [c.fields.filter((f) => f.kind === "colour").length, c.items.filter((i) => i.part === "bar").map((i) => Math.min(i.r.w, i.r.h))]; }', spec(pg))
        if sc[0] != 1 or set(sc[1]) != {26}:
            fail(f'{at}: Bar 26 and Colours 1 drew {sc}')
        for cid in ['layout.transform', 'layout.margin', 'layout.columns', 'layout.size', 'graphics.cut']:
            if find(pg, 'layout', f'[data-ctl="{cid}"]'):
                fail(f'{at}: the Layout tab shows {cid}')
        to_mode(pg, False)
        bad = set()
        pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, style: "destijl", pick: { ...x.pick, layout: null, mood: null } }); }')
        idle(pg)
        for v in views(pg, TABS):
            for wd, hits in hidden_words(pg):
                bad |= {f'{hit!r} in {wd[:40]!r} ({v})' for hit in hits}
        for x in sorted(bad)[:8]:
            fail(f'{at}: Simple shows {x}')
        if errors:
            fail(f'{at}: page errors {errors[:2]}')
        print(f'{at}: {n} screens checked; the tile, layout.bar and layout.colours at 48 px or more write their keys; {len(bad)} hidden names in Simple')
        pg.close()


def run_constructivist(b, url, fail):
    """Row R35 (spec 8.15, 10.2, 10.3): the Constructivist Style tile writes `style`; `layout.angle`, `layout.split` and
    `layout.size` are at least 48 px tall and write their keys, and the design they give is legal and at that angle; the Layout
    tab has no turn, margin or columns; LAYOUT_JS on every Advanced screen; and no name of the style in Simple."""
    for w, h in few_of(PHONES, 1):
        at = f'app {w}x{h} constructivist'
        pg, errors = open_app(b, url, w, h)
        to_mode(pg, True)
        find(pg, 'style', 'button[data-style="constructivist"]')
        box = pg.evaluate('() => { const r = document.querySelector(\'button[data-style="constructivist"]\').getBoundingClientRect(); return [r.width, r.height]; }')
        if min(box) < 48:
            fail(f'{at}: the Constructivist tile is {box[0]:.0f} x {box[1]:.0f} px')
        tap(pg, 'button[data-style="constructivist"]')
        if spec(pg)['style'] != 'constructivist':
            fail(f'{at}: the Constructivist tile did not write style')
        n = check_layout(pg, at, fail, ADV_TABS)
        # a title of three words and a layout that both sizes change
        pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, pick: { ...x.pick, layout: "diagonal" }, text: x.text.map((l) => l.level === "headline" ? { ...l, v: "Signal and noise", on: true } : l) }); }')
        idle(pg)
        for cid, sel in [('layout.angle', '[data-ctl-next="layout.angle"]'), ('layout.split', '[data-ctl="layout.split"]'), ('layout.size', '[data-ctl="layout.size"]')]:
            if not find(pg, 'layout', sel):
                fail(f'{at}: no {cid} control on the Layout tab')
                continue
            row = pg.evaluate('(s) => { const e = document.querySelector(s); return e.getBoundingClientRect().height; }', sel)
            if row < 48:
                fail(f'{at}: {cid} is {row:.0f} px tall')
            # a stepper by its arrow; a row of segments by its last one
            tap(pg, sel if 'next' in sel else pg.evaluate('(s) => { const e = document.querySelector(s), all = [...(e.matches("button") ? e.parentElement : e).querySelectorAll("button")]; all[all.length - 1].setAttribute("data-last", s); return `[data-last=\'${s}\']`; }', sel))
            got = spec(pg)['params'].get(cid)
            if got is None:
                fail(f'{at}: {cid} wrote nothing')
            f = pg.evaluate('(s) => window.__rstr.check(s)', spec(pg))
            if f:
                fail(f'{at}: {cid} set: {f[:3]}', spec(pg))
            if cid == 'layout.angle' and pg.evaluate('(s) => window.__rstr.scene(s).angle', spec(pg)) != got:
                fail(f'{at}: the angle asked for, {got}, is not the one drawn')
        for cid in ['layout.transform', 'layout.margin', 'layout.columns']:
            if find(pg, 'layout', f'[data-ctl="{cid}"]'):
                fail(f'{at}: the Layout tab shows {cid}')
        to_mode(pg, False)
        bad = set()
        pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, style: "constructivist", pick: { ...x.pick, layout: null, mood: null } }); }')
        idle(pg)
        for v in views(pg, TABS):
            for wd, hits in hidden_words(pg):
                bad |= {f'{hit!r} in {wd[:40]!r} ({v})' for hit in hits}
        for x in sorted(bad)[:8]:
            fail(f'{at}: Simple shows {x}')
        if errors:
            fail(f'{at}: page errors {errors[:2]}')
        print(f'{at}: {n} screens checked; the tile, layout.angle, layout.split and layout.size at 48 px or more write their keys; {len(bad)} hidden names in Simple')
        pg.close()


def run_artdeco(b, url, fail):
    """Row R36 (spec 8.16, 10.2, 10.3): the Art Deco Style tile writes `style`; `layout.frame`, `layout.size`,
    `type.track` and `type.shape` are at least 48 px tall and write their keys, and the design they give is legal and in that frame; the Layout
    tab has no turn, margin or columns; LAYOUT_JS on every Advanced screen; and no name of the style in Simple."""
    for w, h in few_of(PHONES, 1):
        at = f'app {w}x{h} artdeco'
        pg, errors = open_app(b, url, w, h)
        to_mode(pg, True)
        find(pg, 'style', 'button[data-style="artdeco"]')
        box = pg.evaluate('() => { const r = document.querySelector(\'button[data-style="artdeco"]\').getBoundingClientRect(); return [r.width, r.height]; }')
        if min(box) < 48:
            fail(f'{at}: the Art Deco tile is {box[0]:.0f} x {box[1]:.0f} px')
        tap(pg, 'button[data-style="artdeco"]')
        if spec(pg)['style'] != 'artdeco':
            fail(f'{at}: the Art Deco tile did not write style')
        n = check_layout(pg, at, fail, ADV_TABS)
        # a title of three words, a layout that both sizes change, and fixed seeds: one start in some 200 sets the same title in both, and shows no control for it
        pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, format: "3:4", seeds: { layout: 31337, colour: 5, graphic: 77, type: 8 }, pick: { ...x.pick, layout: "marquee" }, text: x.text.map((l) => l.level === "headline" ? { ...l, v: "Signal and noise", on: true } : l) }); }')
        idle(pg)
        for tab, cid in [('layout', 'layout.frame'), ('layout', 'layout.size'), ('type', 'type.track'), ('type', 'type.shape')]:
            # a stepper has an arrow, a row of segments has none
            sel = next((q for q in [f'[data-ctl-next="{cid}"]', f'[data-ctl="{cid}"]'] if find(pg, tab, q)), None)
            if not sel:
                fail(f'{at}: no {cid} control on the {tab} tab')
                continue
            row = pg.evaluate('(s) => { const e = document.querySelector(s); return e.getBoundingClientRect().height; }', sel)
            if row < 48:
                fail(f'{at}: {cid} is {row:.0f} px tall')
            # a stepper by its arrow; a row of segments by its last one
            tap(pg, sel if 'next' in sel else pg.evaluate('(s) => { const e = document.querySelector(s), all = [...(e.matches("button") ? e.parentElement : e).querySelectorAll("button")]; all[all.length - 1].setAttribute("data-last", s); return `[data-last=\'${s}\']`; }', sel))
            got = spec(pg)['params'].get(cid)
            if got is None:
                fail(f'{at}: {cid} wrote nothing')
            f = pg.evaluate('(s) => window.__rstr.check(s)', spec(pg))
            if f:
                fail(f'{at}: {cid} set: {f[:3]}', spec(pg))
            if cid == 'layout.frame' and pg.evaluate('(s) => window.__rstr.scene(s).slant', spec(pg)) != got:
                fail(f'{at}: the frame asked for, {got}, is not the one drawn')
        for cid in ['layout.transform', 'layout.margin', 'layout.columns']:
            if find(pg, 'layout', f'[data-ctl="{cid}"]'):
                fail(f'{at}: the Layout tab shows {cid}')
        to_mode(pg, False)
        bad = set()
        pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, style: "artdeco", pick: { ...x.pick, layout: null, mood: null } }); }')
        idle(pg)
        for v in views(pg, TABS):
            for wd, hits in hidden_words(pg):
                bad |= {f'{hit!r} in {wd[:40]!r} ({v})' for hit in hits}
        for x in sorted(bad)[:8]:
            fail(f'{at}: Simple shows {x}')
        if errors:
            fail(f'{at}: page errors {errors[:2]}')
        print(f'{at}: {n} screens checked; the tile, layout.frame, layout.size, type.track and type.shape at 48 px or more write their keys; {len(bad)} hidden names in Simple')
        pg.close()


def run_punk(b, url, fail):
    """Row R37 (spec 8.17, 10.2, 10.3): the Punk Style tile writes `style`; `type.lettering`, `type.flip`, `layout.transform` and `layout.size`
    are at least 48 px tall and write their keys, and the design they give is legal; the Layout tab has no margin or columns; LAYOUT_JS on every
    Advanced screen; and no name of the style in Simple."""
    for w, h in few_of(PHONES, 1):
        at = f'app {w}x{h} punk'
        pg, errors = open_app(b, url, w, h)
        to_mode(pg, True)
        find(pg, 'style', 'button[data-style="punk"]')
        box = pg.evaluate('() => { const r = document.querySelector(\'button[data-style="punk"]\').getBoundingClientRect(); return [r.width, r.height]; }')
        if min(box) < 48:
            fail(f'{at}: the Punk tile is {box[0]:.0f} x {box[1]:.0f} px')
        tap(pg, 'button[data-style="punk"]')
        if spec(pg)['style'] != 'punk':
            fail(f'{at}: the Punk tile did not write style')
        n = check_layout(pg, at, fail, ADV_TABS)
        # a title of three words, a layout that both sizes change, and fixed seeds: one start in some 200 sets the same title in both, and shows no control for it
        pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, format: "3:4", params: {}, seeds: { layout: 31337, colour: 5, graphic: 77, type: 11 }, pick: { ...x.pick, layout: "flyer" }, text: x.text.map((l) => l.level === "headline" ? { ...l, v: "Signal and noise", on: true } : l) }); }')
        idle(pg)
        for tab, cid in [('layout', 'layout.transform'), ('layout', 'layout.size'), ('type', 'type.flip'), ('type', 'type.lettering')]:
            # a stepper has an arrow, a row of segments has none
            sel = next((q for q in [f'[data-ctl-next="{cid}"]', f'[data-ctl="{cid}"]'] if find(pg, tab, q)), None)
            if not sel:
                fail(f'{at}: no {cid} control on the {tab} tab')
                continue
            row = pg.evaluate('(s) => { const e = document.querySelector(s); return e.getBoundingClientRect().height; }', sel)
            if row < 48:
                fail(f'{at}: {cid} is {row:.0f} px tall')
            # a stepper by its arrow; a row of segments by its last one
            tap(pg, sel if 'next' in sel else pg.evaluate('(s) => { const e = document.querySelector(s), all = [...(e.matches("button") ? e.parentElement : e).querySelectorAll("button")]; all[all.length - 1].setAttribute("data-last", s); return `[data-last=\'${s}\']`; }', sel))
            got = spec(pg)['params'].get(cid)
            if got is None:
                fail(f'{at}: {cid} wrote nothing')
            f = pg.evaluate('(s) => window.__rstr.check(s)', spec(pg))
            if f:
                fail(f'{at}: {cid} set: {f[:3]}', spec(pg))
            if cid == 'layout.transform' and pg.evaluate('(s) => window.__rstr.scene(s).transform', spec(pg)) != got:
                fail(f'{at}: the turn asked for, {got}, is not the one drawn')
        for cid in ['layout.margin', 'layout.columns']:
            if find(pg, 'layout', f'[data-ctl="{cid}"]'):
                fail(f'{at}: the Layout tab shows {cid}')
        to_mode(pg, False)
        bad = set()
        pg.evaluate('() => { const x = window.__rstr.spec(); window.__rstr.app.load({ ...x, style: "punk", pick: { ...x.pick, layout: null, mood: null } }); }')
        idle(pg)
        for v in views(pg, TABS):
            for wd, hits in hidden_words(pg):
                bad |= {f'{hit!r} in {wd[:40]!r} ({v})' for hit in hits}
        for x in sorted(bad)[:8]:
            fail(f'{at}: Simple shows {x}')
        if errors:
            fail(f'{at}: page errors {errors[:2]}')
        print(f'{at}: {n} screens checked; the tile, layout.transform, layout.size, type.flip and type.lettering at 48 px or more write their keys; {len(bad)} hidden names in Simple')
        pg.close()
