# =============================================================================
# marksweep - the last sweep of the "hidden from viewers" markers, 2026-12-07: what no other suite covers
#   py -3 run.py [--stage DIR] [--control] [--mutants | --mutant NAME] [--scn S,S] [--show]
# (V) What View Options takes from a viewer (the restrict-* classes on the body) holds however the report is opened: the
#     classes came only after a run that returned rows, so a snapshot link, a run without rows, one that failed and one that
#     was stopped left the closed tools in the menus. Two kinds of viewer: 'reader' (cannot edit the report) and 'noadm' (an
#     editor's preview, &noadm=1); an editor never has a class.
# (T) The tooltips of the menus, with a REAL pointer and REAL keys (CDP Input.*): a dispatched mouseover is not :hover, so
#     it opens none. They wait for 150 ms of rest, come for the pointer and the keys but not for the focus alone, not over a
#     list that just opened, and go with their item. Everywhere else they are as they were.
# (P) How Quick actions shows a marked row: the dashes, the grey of one that cannot run, the letters that match what was typed
#     (in High Contrast too).
# (F) A chart's Full Screen view and the chart builder: the buttons the options close are marked for an editor (the note can
#     be read: it opens inside the header) and gone for a viewer.
# Headless Edge over CDP on the pages of mk_harness.py. Stages into %TEMP%\pnb_mks_*; writes nothing to the webroot.
# --stage DIR: the files under test (js\main.js ...), the rest from live. --control = the files BEFORE the sweep (give them
# with --stage once it is live): every NEW check must be red there and every other one green. --show prints what was seen.
# The menus themselves (which item is marked, its words) are in colmenu muhid / gguhid / mpgmark, pivmenu pmuhid, cmpmenu,
# cards, wsmenu U-*, palette and chartinv.
# =============================================================================
import base64, json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import websocket
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mk_harness

APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
stage_dir = opt('--stage')
one_mutant = opt('--mutant')
all_mutants = flag('--mutants')
control = flag('--control')
show = flag('--show')
scn_only = opt('--scn')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
src_root = stage_dir or APP
def pick(rel):
    p = os.path.join(src_root, rel)
    return p if os.path.exists(p) else os.path.join(APP, rel)
def read_t(rel): return open(pick(rel), 'rb').read().decode('utf-8', 'surrogateescape')
MAIN, CMENU, CSS, PCSS = os.path.join('js', 'main.js'), os.path.join('js', 'penumbra_colmenu.js'), os.path.join('css', 'main.css'), os.path.join('css', 'penumbra_palette.css')

# ---- V: the pages of the viewers ---------------------------------------------------------------------------------------
KINDS = ['Search', 'Snapshots', 'Grouping', 'Clipboard', 'Export', 'Pivot', 'Viz']
ALL7 = 'search snapshots grouping clipboard export pivot viz'
OFF = {'viewOptions': {'hide' + k: True for k in KINDS}}
CFG = {}      # page name -> what cfg.js says of it
def page(name, role, n=60, state=None, run='', body=''):
    CFG[name] = {'role': role, 'n': n, 'state': state or {}, 'ls': {}, 'body': body, 'run': run}
    return name
for who in ('reader', 'noadm', 'editor'):
    page('off-' + who, who, state=OFF)
    page('on-' + who, who)
    page('off0-' + who, who, n=0, state=OFF)
    page('offerr-' + who, who, state=OFF, run='error')
    page('offhang-' + who, who, state=OFF, run='hang')
    page('two-' + who, who, state={'viewOptions': {'hideClipboard': True, 'hidePivot': True}})
# a page that still has another report's classes: they go as this one opens
page('stale-reader', 'reader', body=' '.join('restrict-' + c for c in ALL7.split()))
page('stale-off', 'reader', state={'viewOptions': {'hideViz': True}}, body='restrict-search restrict-pivot')
page('ed', 'editor')

class Out:
    def __init__(self): self.rows = []
    def add(self, name, ok, new, seen=''):
        self.rows.append((name, bool(ok), new, '' if ok else (seen if isinstance(seen, str) else json.dumps(seen))[:900]))

SCN, ORDER = {}, []
def scn(name):
    def put_(f): SCN[name] = f; ORDER.append(name); return f
    return put_

def viewer_scn(who):
    viewer = who != 'editor'
    want = ALL7 if viewer else ''
    def run(out):
        def one(check, cfg, how, new, want_, qs=''):
            t = Tab(); p = 'V-%s-%s' % (who, check)
            try:
                t.go('page', cfg, qs); ok = t.js('MS.opened(%s)' % json.dumps(how))
                if how == 'hang':
                    # while the run is under way already (a menu can be opened behind it), then stopped
                    c0 = t.js('MS.classes()'); t.js('MS.stop()')
                    out.add(p + '-waiting', ok and c0 == want_, new, [ok, c0, t.js('MS.said()')])
                c, s = t.js('MS.classes()'), t.js('MS.said()')
                if show: print('   ', p, c, s)
                # the page is what the case says it is (no rows; an error's card; the Stop button's strip)
                real = {'rows': s['rows'] > 0, 'snap': s['rows'] > 0, 'norows': s['rows'] == 0 and not s['busy'], 'error': 'ORA-00942' in s['box'], 'hang': 'You stopped the run' in s['box']}[how]
                out.add(p, ok and real and c == want_, new, [ok, real, c, s])
                e = t.js('MS.errors()'); out.add(p + '-noErrors', not e, False, e)
            except Exception as e: out.add(p + '-ran', False, None, str(e))
            finally: t.close()
        one('rows', 'off-' + who, 'rows', False, want)
        one('on', 'on-' + who, 'rows', False, '')
        one('two', 'two-' + who, 'rows', False, 'clipboard pivot' if viewer else '')
        one('snap', 'off-' + who, 'snap', who == 'reader', want, '&snap=7')
        one('norows', 'off0-' + who, 'norows', viewer, want)
        one('error', 'offerr-' + who, 'error', viewer, want)
        one('stopped', 'offhang-' + who, 'hang', viewer, want)
        # a run that went well, then one that does not
        for how in ('error', 'norows'):
            t = Tab(); p = 'V-%s-then-%s' % (who, how)
            try:
                t.go('page', 'off-' + who, ''); ok = t.js('MS.opened("rows")') and t.js('MS.again(%s)' % json.dumps(how))
                c, s = t.js('MS.classes()'), t.js('MS.said()'); out.add(p, ok and s['rows'] == 0 and c == want, viewer, [ok, c, s])
            except Exception as e: out.add(p + '-ran', False, None, str(e))
            finally: t.close()
    return run
for _who in ('reader', 'noadm', 'editor'): scn('V-' + _who)(viewer_scn(_who))

@scn('V-stale')
def v_stale(out):
    for cfg, want, new in (('stale-reader', '', True), ('stale-off', 'viz', True)):
        t = Tab()
        try:
            t.go('page', cfg, ''); ok = t.js('MS.opened("rows")'); c = t.js('MS.classes()')
            out.add('V-%s' % cfg, ok and c == want, new, [ok, c])
        except Exception as e: out.add('V-%s-ran' % cfg, False, None, str(e))
        finally: t.close()

# ---- T: the menus' tooltips ---------------------------------------------------------------------------------------------
TH, ITEM = '#tableHeader th[data-colname="V_NAME"]', '.pnb-hm-item[data-act="%s"]'
NOTE = 'EDITORS ONLY'
def notes(tips): return [t for t in tips if t['seen'] and NOTE in t['text']]
def seen(t, secs, stop_at_first=False):      # (first ms, last ms, the tip) of the tooltips someone could read
    t0 = time.time(); a = b = tip = None
    while time.time() - t0 < secs:
        s = [x for x in t.js('MS.tips()') if x['seen']]; now = int((time.time() - t0) * 1000)
        if s:
            if a is None: a, tip = now, s[0]
            b = now
            if stop_at_first: break
        time.sleep(0.03)
    return a, b, tip
def open_mouse(t):
    r = t.js('MS.at(%s)' % json.dumps(TH)); t.rclick(r['x'], r['y']); t.wait('MS.menus() > 0', 5); time.sleep(0.25)
def open_keys(t):
    t.move(5, 5); t.js('MS.focusOn(%s)' % json.dumps(TH)); t.key('F10', 121, 8); t.wait('MS.menus() > 0', 5); time.sleep(0.2)
def hover(t, sel, dx=0):
    r = t.js('MS.at(%s)' % json.dumps(sel))
    if not r:
        if show: t.shot('fail.png')
        raise RuntimeError('not there: ' + sel)
    t.move(r['x'] + dx, r['y']); time.sleep(0.02); t.move(r['x'] + dx + 6, r['y']); return r
def walk_to(t, act):
    for _ in range(45):
        if t.js('MS.focus()') == act: return True
        t.key('ArrowDown', 40)
    return False
def shut(t):
    t.move(5, 5)
    for _ in range(5):
        if not t.js('MS.menus()'): break
        t.key('Escape', 27); time.sleep(0.06)
    time.sleep(0.35)

def ready(boxes='viewOptionColumns', cfg='ed'):
    for last in (False, True):   # (a busy machine: once more)
        t = Tab(); t.go('page', cfg, '')
        if t.js('MS.opened("rows")'): break
        t.close()
        if last: raise RuntimeError('the page did not open')
    t.js('MS.clear()')
    if boxes: t.js('MS.off(%s)' % json.dumps(boxes))
    t.js('MS.built()')
    return t

@scn('T-open')
def t_open(out):
    t = ready()
    try:
        open_mouse(t); hover(t, ITEM % 'hide'); a, b, tip = seen(t, 1.6)
        out.add('T-restPointer', tip and NOTE in tip['text'] and tip['top'] and a < 1400, False, [a, b, tip]); shut(t)
        open_keys(t); time.sleep(1.1); ok = walk_to(t, 'hide'); a, b, tip = seen(t, 1.6)   # (a pause: the menu's own keys must count, not the Shift+F10 that opened it)
        out.add('T-restKeys', ok and tip and NOTE in tip['text'] and a < 1400, False, [ok, a, b, tip]); shut(t)
        # an item that only has the focus, no key pressed and the pointer elsewhere (a list that opens gives it to its first item: penumbra_a11y.js)
        open_mouse(t); time.sleep(1.1); ok = t.js('MS.focusOn(%s)' % json.dumps(ITEM % 'hide')); a, b, tip = seen(t, 1.4)
        out.add('T-focusAlone', ok and tip is None, True, [ok, a, b, tip]); shut(t)
        # a marked item that opens a list: nothing over the list, and the list's own item says it
        open_mouse(t); hover(t, ITEM % 'move'); a, b, tip = seen(t, 1.3); its = t.js('MS.listed()')
        out.add('T-overList', len(its) > 2 and tip is None, True, [a, b, tip, len(its)])
        i = [x for x in its if x['marked'] and x['act'] != 'move-swap'][0]; t.move(i['x'], i['y']); time.sleep(0.02); t.move(i['x'] + 5, i['y']); a, b, tip = seen(t, 1.4)
        out.add('T-inList', tip and NOTE in tip['text'], False, [i, a, b, tip]); shut(t)
        e = t.js('MS.errors()'); out.add('T-open-noErrors', not e, False, e)
    finally: t.close()

@scn('T-pass')
def t_pass(out):
    # passing over items, 40 ms each, builds no tooltip (each one makes the browser work out the style of every cell again); up to
    # 2 of 8 for a busy machine, where a step can last the 150 ms of rest
    t = ready()
    try:
        open_keys(t); ok = walk_to(t, 'show'); t.key('ArrowRight', 39); t.wait('MS.listed().length > 9', 5); time.sleep(1.0); t.js('MS.built()')
        n0 = len(t.js('MS.listed()'))
        for _ in range(8): t.key('ArrowDown', 40); time.sleep(0.04)
        n = t.js('MS.built()'); out.add('T-passKeys', ok and n0 > 9 and n <= 2, True, [ok, n0, n])
        a, b, tip = seen(t, 1.4); out.add('T-passThenRest', tip and NOTE in tip['text'], False, [a, b, tip])
        its = t.js('MS.listed()'); t.move(its[0]['x'], its[0]['y']); time.sleep(1.0); t.js('MS.built()')
        for x in its[1:9]: t.move(x['x'], x['y']); time.sleep(0.04)
        n = t.js('MS.built()'); out.add('T-passPointer', n <= 2, True, [n]); shut(t)
        e = t.js('MS.errors()'); out.add('T-pass-noErrors', not e, False, e)
    finally: t.close()

@scn('T-gone')
def t_gone(out):
    # the item goes, its tooltip goes with it: it stayed for 5 or 15 seconds
    for how in ('click', 'esc', 'keys'):
        t = ready()
        try:
            if how == 'keys': open_keys(t); walk_to(t, 'hide')
            else: open_mouse(t); r = hover(t, ITEM % 'hide')
            a, b, tip = seen(t, 1.6, True)
            if how == 'click': t.click(r['x'] + 6, r['y'])
            else: t.key('Escape', 27)
            gone = t.wait('MS.menus() === 0', 3); a2, b2, tip2 = seen(t, 1.5); left = len(t.js('MS.tips()'))
            out.add('T-gone-' + how, tip and gone and (b2 is None or b2 < 500) and not left, how != 'keys', [a, gone, a2, b2, left, tip2])
            e = t.js('MS.errors()'); out.add('T-gone-%s-noErrors' % how, not e, False, e)
        finally: t.close()

@scn('T-else')
def t_else(out):
    # an ordinary control elsewhere: by the pointer and by the focus alone, at once, as before; and gone with its element
    t = ready(None)
    try:
        t.js('''MS.add('<button id="zzPlain" type="button" title="An ordinary tooltip" style="position:fixed;left:300px;top:8px;z-index:99999">Plain</button>')''')
        hover(t, '#zzPlain'); a, b, tip = seen(t, 1.6); out.add('T-plainPointer', tip and tip['text'] == 'An ordinary tooltip', False, [a, b, tip])
        t.move(5, 5); time.sleep(0.6)
        t.js('MS.focusOn("#zzPlain")'); a, b, tip = seen(t, 1.4); out.add('T-plainFocus', tip and tip['text'] == 'An ordinary tooltip', False, [a, b, tip])
        # ...the page takes it away under the pointer (a list drawn again)
        t.js('(document.activeElement.blur(), 1)'); t.move(5, 5); time.sleep(0.5); hover(t, '#zzPlain'); time.sleep(1.1); up = len([x for x in t.js('MS.tips()') if x['seen']])
        t.js('MS.drop("#zzPlain")'); a, b, tip = seen(t, 1.4); out.add('T-plainGone', up and (b is None or b < 500) and not t.js('MS.tips().length'), True, [up, a, b, tip])
        e = t.js('MS.errors()'); out.add('T-else-noErrors', not e, False, e)
    finally: t.close()

@scn('T-card')
def t_card(out):
    # a status-bar card hides every tooltip while it is open, but not the note of a marked button on it
    t = ready(None, 'frozen')
    try:
        chip = t.js('MS.at("#sbFrozen")')
        t.wait('!!document.querySelector(".sb-frz-n")', 6)
        t.js('''document.querySelector('.sb-frz-n').setAttribute('title', 'An ordinary tooltip')''')
        t.js('MS.off("viewOptionColumns")'); t.click(chip['x'], chip['y']); ok = t.wait('document.getElementById("sbFrozenPop").getClientRects().length > 0', 4)
        hover(t, '.sb-frz-n'); a, b, tip = seen(t, 1.3); out.add('T-cardPlain', ok and tip is None, False, [ok, a, b, tip])
        hover(t, '#sbFrozenSettings'); a, b, tip = seen(t, 1.5); out.add('T-cardMarked', ok and tip and NOTE in tip['text'] and tip['top'], True, [ok, a, b, tip, t.js('document.body.classList.contains("sb-tips-suppressed")')])
        e = t.js('MS.errors()'); out.add('T-card-noErrors', not e, False, e)
    finally: t.close()
page('frozen', 'editor', state={'frozenCols': 2})

@scn('T-list')
def t_list(out):
    # Quick actions: the pointer rests on a marked row (the focus stays in its box, so the keys open none)
    t = ready()
    try:
        t.js('(async () => { window.PenumbraPalette.open("", null, ""); await MS.until(() => document.querySelector("#pnbPaletteInput"), 4000); return 1; })()')
        t.call('Input.insertText', {'text': 'hide'}); time.sleep(0.6)
        r = t.js('(function () { var e = document.querySelector("#pnbPalette .pnb-pal-it.pnb-user-hidden [title]"); if (!e) return null; var b = e.getBoundingClientRect(); return { x: b.left + 12, y: b.top + b.height / 2 }; })()')
        if not r: out.add('T-palRow', False, False, 'no marked row'); return
        t.js('MS.built()'); t.move(r['x'], r['y']); time.sleep(0.02); t.move(r['x'] + 5, r['y']); a, b, tip = seen(t, 1.6)
        out.add('T-palRow', tip and NOTE in tip['text'] and tip['top'], False, [a, b, tip])
        t.key('Escape', 27); a, b, tip = seen(t, 1.4); out.add('T-palGone', b is None or b < 500, True, [a, b, tip])
        e = t.js('MS.errors()'); out.add('T-list-noErrors', not e, False, e)
    finally: t.close()

# ---- P: how Quick actions shows a marked row ------------------------------------------------------------------------------
@scn('P-look')
def p_look(out):
    t = ready(None)
    try:
        row = lambda l, f: [x for x in l if f(x)]
        t.move(5, 5); t.js('MS.palette("group")'); a = t.js('MS.palRows()'); grey = {x['id']: x['color'] for x in row(a, lambda x: x['off'])}
        t.js('MS.off("viewOptionGrouping")'); t.js('MS.palette("group")'); b = t.js('MS.palRows()'); marked = row(b, lambda x: x['marked'])
        out.add('P-marked', len(marked) > 2 and not row(a, lambda x: x['marked']) and row(b, lambda x: x['marked'] and x['sel']) and row(b, lambda x: x['marked'] and x['off']), False, [a[:6], b[:6]])
        # every marked row has its dashes; a greyed one keeps the grey it has without the marker, the others are amber
        out.add('P-dashes', all(x['line'] == 'underline dashed' for x in marked), False, marked[:6])
        bad = [x for x in marked if x['off'] and x['color'] != grey.get(x['id'])]; out.add('P-greyStays', not bad, True, [bad[:4], grey])
        amber = [x for x in marked if not x['off'] and not x['sel'] and x['color'] in [y['color'] for y in a if y['id'] == x['id']]]; out.add('P-amber', not amber, False, amber[:4])
        # the selected row's matched letters: dashed too (their own solid line lay over the dashes)
        sel = row(marked, lambda x: x['sel'] and x['match']); out.add('P-selMatch', sel and all(x['match'] == 'underline dashed' for x in sel), True, sel)
        # ...and readable in every theme, the row selected or not
        low = {}
        for th, dark in (('default', 0), ('light-sepia', 0), ('wolfpack', 0), ('dark-blue', 1), ('graphite-brass', 1), ('wolfpack-dark', 1)):   # (main.css holds these; the others have files of their own)
            l = t.js('(document.body.className = document.body.className.replace(/theme-[a-z0-9-]+|is-dark/g, "").trim() + %s, MS.palRows())' % json.dumps(' theme-' + th + (' is-dark' if dark else '')))
            r_ = min([x['ratio'] for x in l if x['marked'] and not x['off'] and x['ratio'] is not None] or [0])
            if r_ < 4.5: low[th] = r_
            if show: print('   ', th, r_)
        t.js('(document.body.className = document.body.className.replace(/theme-[a-z0-9-]+|is-dark/g, "").trim() + " theme-default", 1)')
        out.add('P-matchReads', not low, False, low)
        # High Contrast: the letters that match, on every row there is
        for scheme in ('dark', 'light'):
            t.call('Emulation.setEmulatedMedia', {'media': '', 'features': [{'name': 'forced-colors', 'value': 'active'}, {'name': 'prefers-color-scheme', 'value': scheme}]}); time.sleep(0.3)
            seen_, low, l_all = 0, [], []
            for q in ('group', 'copy', 'sort'):
                t.js('MS.palette(%s)' % json.dumps(q)); l = [x for x in t.js('MS.palRows()') if x['ratio'] is not None]; seen_ += len(l); l_all += l; low += [x for x in l if x['ratio'] < (3 if x['off'] else 4.5)]
            out.add('P-highContrast-' + scheme, seen_ > 8 and not low, scheme == 'dark', [seen_, low[:3]])
            if show: print('    high contrast', scheme, [(x['id'], 'sel' if x['sel'] else '', 'off' if x['off'] else '', x['ratio']) for x in l_all][:9])
        e = t.js('MS.errors()'); out.add('P-look-noErrors', not e, False, e)
    finally: t.close()

# ---- F: a chart's Full Screen view, and the chart builder's two buttons ---------------------------------------------------
BTN2 = 'copyChartImage downloadChart'
def full(qs):
    t = Tab(); t.go('full', None, qs)
    if not t.wait('window.__READY === true && typeof window.openChartCarousel === "function"', 30): raise RuntimeError('the chart page did not open: ' + json.dumps(t.js('MS.errors()'))[:600])
    fs_open(t)
    return t
def fs_open(t):
    t.js('window.__openNoGesture()')
    if not t.wait('!!document.querySelector("#chartCarouselOverlay .cc-canvas") && !!Chart.getChart(document.querySelector("#chartCarouselOverlay .cc-canvas"))', 15): raise RuntimeError('Full Screen did not open: ' + json.dumps(t.js('MS.errors()'))[:600])
    # two pages are a slideshow: its header shows the buttons while it is paused
    t.js('(function () { var o = document.getElementById("chartCarouselOverlay"); if (!/cc-single|cc-paused/.test(o.className)) o.querySelector(".cc-playpause").click(); return 1; })()')
    time.sleep(0.5)
def fs_want(copy='', export='', viz=''):
    return {'copy': 'shown' + copy, 'download': 'shown' + export, 'csv': 'shown' + export, 'config': 'shown' + viz, 'copylink': 'shown', 'copytext': 'hidden'}

@scn('F-editor')
def f_editor(out):
    t = full('&charts=2')
    try:
        b = t.js('MS.fsButtons()'); out.add('F-plain', b == fs_want(), False, b)
        t.js('document.querySelector("#chartCarouselOverlay .cc-close").click()'); time.sleep(0.5)
        M = ' marked'
        for check, ids, want, want2 in (('clipboard', 'viewOptionClipboard', fs_want(copy=M), {'copyChartImage': 'shown marked', 'downloadChart': 'shown'}),
                                        ('export', 'viewOptionExport', fs_want(export=M), {'copyChartImage': 'shown', 'downloadChart': 'shown marked'}),
                                        ('viz', 'viewOptionViz', fs_want(viz=M), {'copyChartImage': 'shown', 'downloadChart': 'shown'})):
            t.js('(jQuery("#zzBoxes input").prop("checked", true).trigger("change"), 1)'); t.js('MS.off(%s)' % json.dumps(ids)); fs_open(t)
            b = t.js('MS.fsButtons()'); out.add('F-mark-' + check, b == want, True, b)
            b2 = t.js('MS.buttons(%s)' % json.dumps(BTN2)); out.add('F-builder-' + check, b2 == want2, check != 'viz', b2)
            if check == 'viz':
                # the note can be read: inside the overlay's header, in front of everything. A page further the buttons are still marked
                r = t.js('MS.at("#chartCarouselOverlay .cc-action-btn[data-act=config]")'); t.move(r['x'], r['y'] + 40); t.move(r['x'], r['y']); time.sleep(0.05); t.move(r['x'] + 3, r['y'])
                a, b_, tip = seen(t, 1.8); out.add('F-noteSeen', tip and NOTE in tip['text'] and tip['top'] and tip['host'] == 'cc-header', True, [a, b_, tip])
                was = t.js('MS.counter()'); t.js('document.querySelector("#chartCarouselOverlay .cc-next").click()'); time.sleep(0.8); now = t.js('MS.counter()')
                b = t.js('MS.fsButtons()'); out.add('F-nextPage', was != now and b == want, True, [was, now, b])
            t.js('document.querySelector("#chartCarouselOverlay .cc-close").click()'); time.sleep(0.4)
        e = t.js('MS.errors()'); out.add('F-editor-noErrors', not e, False, e)
    finally: t.close()

@scn('F-viewer')
def f_viewer(out):
    gone = lambda *a: {k: ('hidden' if k in a else v) for k, v in fs_want().items()}
    two = lambda *a: {k: ('hidden' if k in a else 'shown') for k in BTN2.split()}
    for check, cls, want, want2, new in (('none', '', gone(), two(), False), ('clipboard', 'restrict-clipboard', gone('copy'), two('copyChartImage'), True),
                                         ('export', 'restrict-export', gone('download', 'csv'), two('downloadChart'), True), ('viz', 'restrict-viz', gone('config'), two(), True),
                                         ('all', 'restrict-clipboard,restrict-export,restrict-viz', gone('copy', 'download', 'csv', 'config'), two(*BTN2.split()), True)):
        t = full('&who=viewer&cls=' + cls)
        try:
            b = t.js('MS.fsButtons()'); out.add('F-viewer-' + check, b == want, new, b)
            b2 = t.js('MS.buttons(%s)' % json.dumps(BTN2)); out.add('F-viewerBuilder-' + check, b2 == want2, new and check != 'viz', b2)
            if check == 'none':   # a viewer's buttons explain themselves too
                r = t.js('MS.at("#chartCarouselOverlay .cc-action-btn[data-act=copy]")'); t.move(r['x'], r['y'] + 40); t.move(r['x'], r['y']); time.sleep(0.05); t.move(r['x'] + 3, r['y'])
                a, b_, tip = seen(t, 1.8); out.add('F-viewerTip', tip and tip['text'].startswith('Copy the current chart') and NOTE not in tip['text'] and tip['top'], True, [a, b_, tip])
            e = t.js('MS.errors()'); out.add('F-viewer-%s-noErrors' % check, not e, False, e)
        finally: t.close()

# ---- mutants: one part of the sweep undone; the checks named must turn red ------------------------------------------------
# name: ([(file, text, instead)], [checks that must be red], scenarios to run)
N = '\r\n'
CLEAR = "        $(document.body).removeClass('restrict-search restrict-pivot restrict-grouping restrict-viz restrict-snapshots restrict-clipboard restrict-export');" + N
ATLOAD = '                if (!penumbra_vars.isAdmin || isNoAdmView) {' + N + '                    applyUserViewRestrictions(decodedState.viewOptions);'
ATRUN = '                            applyUserViewRestrictions(optionsToApply);   // (marksweep) none too: it clears first' + N
RUNSTART = "        $('#paginationControls').show();" + N + N
MUTANTS = {
    # V
    'load-preview': ([(MAIN, ATLOAD, ATLOAD.replace('!penumbra_vars.isAdmin || isNoAdmView', 'isNoAdmView'))],
                     ['V-reader-snap', 'V-reader-norows', 'V-reader-error', 'V-reader-stopped', 'V-reader-stopped-waiting']),
    'load-everyone': ([(MAIN, ATLOAD, ATLOAD.replace('!penumbra_vars.isAdmin || isNoAdmView', 'true'))], ['V-editor-rows', 'V-editor-snap']),
    'run-clears': ([(MAIN, RUNSTART, RUNSTART + CLEAR)], ['V-noadm-norows', 'V-noadm-error', 'V-noadm-stopped', 'V-reader-norows', 'V-reader-then-error', 'V-reader-then-norows']),
    'never-clears': ([(MAIN, CLEAR, '')], ['V-stale-reader', 'V-stale-off']),
    'search-stays': ([(MAIN, CLEAR, CLEAR.replace('restrict-search ', ''))], ['V-stale-reader', 'V-stale-off']),
    # T
    'tip-atonce': ([(MAIN, '            if (!tip || !el.closest(\'[role="menu"], [role="listbox"]\')) return tip;', '            return tip;')], ['T-focusAlone', 'T-passKeys', 'T-passPointer']),
    'tip-nowait': ([(MAIN, 'respond(tip); }, 150);', 'respond(tip); }, 0);')], ['T-passKeys', 'T-passPointer']),
    'tip-everywhere': ([(MAIN, '            if (!tip || !el.closest(\'[role="menu"], [role="listbox"]\')) return tip;', '            if (!tip) return tip;')], ['T-plainFocus']),
    'tip-focus': ([(MAIN, '            if (el.ownerDocument === document && !hovered() && Date.now() - _pnbTipKeyAt > 1000) return \'\';', '            if (false) return \'\';')], ['T-focusAlone']),
    'tip-nokeys': ([(MAIN, "    window.addEventListener('keydown', function () { _pnbTipKeyAt = Date.now(); }, true);", "    document.addEventListener('keydown', function () { _pnbTipKeyAt = Date.now(); });")], ['T-restKeys', 'T-passThenRest']),
    'tip-stays': ([(MAIN, '                    if (gone) tips._removeTooltip(ui.tooltip);', '                    if (false) tips._removeTooltip(ui.tooltip);')], ['T-gone-click', 'T-gone-esc', 'T-plainGone']),
    'tip-list': ([(CMENU, 'else if (it.title || !(it.sub && it.items)) {', 'else {')], ['T-overList']),
    'tip-card': ([(MAIN, "ui.tooltip.addClass('pnb-tip-oncard');", '{}')], ['T-cardMarked']),
    'tip-cardall': ([(CSS, 'body.sb-tips-suppressed .ui-tooltip:not(.pnb-tip-oncard) { display: none !important; }', '')], ['T-cardPlain']),
    # P
    'pal-grey': ([(PCSS, '.pnb-pal-it.is-off.pnb-user-hidden .pnb-pal-uh { color: inherit; }\n', '')], ['P-greyStays']),
    'pal-sel': ([(PCSS, '.pnb-pal-it.is-sel .pnb-pal-uh mark { text-decoration-style: dashed; }', '')], ['P-selMatch']),
    'pal-tint': ([(PCSS, '.pnb-pal-uh mark { background: color-mix(in srgb, var(--brand-primary, #336699) 14%, transparent); }', '.pnb-pal-uh mark { background: color-mix(in srgb, var(--brand-primary, #336699) 45%, transparent); }')], ['P-matchReads']),
    'pal-hc': ([(PCSS, '    .pnb-pal-lab mark { forced-color-adjust: none; background: transparent; color: CanvasText; }\n', '')], ['P-highContrast-dark']),
    # F
    'fs-front': ([(MAIN, '<div class="cc-header ui-front">', '<div class="cc-header">')], ['F-noteSeen', 'F-viewerTip']),
    'fs-copy': ([(MAIN, "            penumbraMarkUserHiddenFor('viewOptionClipboard', $overlay.find('.cc-action-btn[data-act=\"copy\"]'));" + N, '')], ['F-mark-clipboard']),
    'fs-csv': ([(MAIN, "[data-act=\"download\"], .cc-action-btn[data-act=\"csv\"]'));", "[data-act=\"download\"]'));")], ['F-mark-export']),
    'fs-config': ([(MAIN, "            penumbraMarkUserHiddenFor('viewOptionViz', $overlay.find('.cc-action-btn[data-act=\"config\"]'));" + N, '')], ['F-mark-viz', 'F-noteSeen', 'F-nextPage']),
    'fs-ring': ([(CSS, '#chartCarouselOverlay .cc-action-btn.pnb-user-hidden,\n', '')], ['F-mark-clipboard', 'F-mark-export', 'F-mark-viz']),
    'fs-vcopy': ([(CSS, 'body.restrict-clipboard #chartCarouselOverlay .cc-action-btn[data-act="copy"],\n', '')], ['F-viewer-clipboard', 'F-viewer-all']),
    'fs-vpng': ([(CSS, 'body.restrict-export #chartCarouselOverlay .cc-action-btn[data-act="download"],\n', '')], ['F-viewer-export', 'F-viewer-all']),
    'fs-vcsv': ([(CSS, 'body.restrict-export #chartCarouselOverlay .cc-action-btn[data-act="csv"],\n', '')], ['F-viewer-export', 'F-viewer-all']),
    'fs-vconfig': ([(CSS, 'body.restrict-viz #chartCarouselOverlay .cc-action-btn[data-act="config"],\n', '')], ['F-viewer-viz', 'F-viewer-all']),
    'bld-vcopy': ([(CSS, 'body.restrict-clipboard #copyChartImage,\n', '')], ['F-viewerBuilder-clipboard', 'F-viewerBuilder-all']),
    'bld-vpng': ([(CSS, ',\nbody.restrict-export #downloadChart {', ' {')], ['F-viewerBuilder-export', 'F-viewerBuilder-all']),
    'bld-mark': ([(MAIN, "viewOptionClipboard:  '#copyActionsBtn, #copyChartImage',", "viewOptionClipboard:  '#copyActionsBtn',")], ['F-builder-clipboard']),
    'bld-mark2': ([(MAIN, "viewOptionExport:     '#downloadBtn, #downloadChart',", "viewOptionExport:     '#downloadBtn',")], ['F-builder-export']),
}
SCN_OF = [('V-stale', 'V-stale'), ('V-reader', 'V-reader'), ('V-noadm', 'V-noadm'), ('V-editor', 'V-editor'), ('T-gone', 'T-gone'), ('T-pass', 'T-pass'), ('T-plain', 'T-else'), ('T-card', 'T-card'), ('T-pal', 'T-list'), ('P-', 'P-look'),
          ('T-', 'T-open'), ('F-viewer', 'F-viewer'), ('F-', 'F-editor')]
def scn_of(check): return [s for p, s in SCN_OF if check.startswith(p)][0]

# ---- the stage, its server and the browser --------------------------------------------------------------------------------
stage = tempfile.mkdtemp(prefix='pnb_mks_')
def put(name, s): open(os.path.join(stage, name), 'wb').write(s.encode('utf-8', 'surrogateescape') if isinstance(s, str) else s)
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
def fill_stage():
    index = read_t('index.php')
    a, b = mk_harness.build_page(index), mk_harness.build_full(index)
    b = b.replace('</body></html>', '<script src="page.js"></script>\n</body></html>')
    put('page.html', a); put('full.html', b)
    put('help_stub.js', 'window.__HELP_STUB = "";\n')
    put('cfg.js', 'window.__PVALL = %s;\n' % json.dumps(CFG))
    shutil.copyfile(os.path.join(HERE, 'page.js'), os.path.join(stage, 'page.js'))
    shutil.copyfile(mk_harness.of('pagerview', 'seed.js'), os.path.join(stage, 'seed.js'))
    for f in sorted(set(re.findall(r'(?:src|href)="([\w.\-]+\.(?:js|css))"', a + b))):
        if not os.path.exists(os.path.join(stage, f)):
            shutil.copyfile(pick(os.path.join('css' if f.endswith('.css') else 'js', f)), os.path.join(stage, f))

hp, dp = free_port(), free_port()
srv = edge = None
def start():
    global srv, edge
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(hp), '--bind', '127.0.0.1', '--directory', stage], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-extensions',
                             '--user-data-dir=' + os.path.join(stage, 'p'), '--window-size=1500,900', '--remote-debugging-port=%d' % dp, '--remote-allow-origins=*', 'about:blank'],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(150):
        try: jget('version'); return
        except Exception: time.sleep(0.2)
    raise SystemExit('Edge did not answer')
def jget(p, m='GET'):
    return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d/json/%s' % (dp, p), method=m), timeout=10).read() or b'null')

class Tab:
    def __init__(self):
        self.t = jget('new?about:blank', 'PUT'); self.n = 0; self.open = True
        self.ws = websocket.create_connection(self.t['webSocketDebuggerUrl'], timeout=180, suppress_origin=True)
        for m, p in (('Page.enable', {}), ('Runtime.enable', {}), ('Network.enable', {}), ('Network.setCacheDisabled', {'cacheDisabled': True}), ('Emulation.setFocusEmulationEnabled', {'enabled': True})): self.call(m, p)
    def call(self, m, p=None):
        self.n += 1; i = self.n
        self.ws.send(json.dumps({'id': i, 'method': m, 'params': p or {}}))
        while True:
            r = json.loads(self.ws.recv())
            if r.get('id') == i:
                if 'error' in r: raise RuntimeError(r['error'].get('message'))
                return r.get('result', {})
    def js(self, expr):
        r = self.call('Runtime.evaluate', {'expression': '(async () => { const r = await (%s); return JSON.stringify(r === undefined ? null : r); })()' % expr, 'awaitPromise': True, 'returnByValue': True})
        if r.get('exceptionDetails'): raise RuntimeError(json.dumps(r['exceptionDetails'].get('exception', {}).get('description') or r['exceptionDetails'].get('text'))[:600])
        v = r.get('result', {}).get('value')
        return json.loads(v) if v is not None else None
    def wait(self, expr, sec=60):
        t = time.time()
        while time.time() - t < sec:
            try:
                if self.js(expr): return True
            except Exception: pass
            time.sleep(0.05)
        return False
    def go(self, what, cfg, qs):
        self.call('Page.navigate', {'url': 'http://127.0.0.1:%d/%s.html?scn=x&pv=%s&id=lrfix%s' % (hp, what, cfg or 'none', qs)})
        if not self.wait('document.readyState === "complete" && !!window.MS && location.pathname.indexOf(%s) >= 0' % json.dumps(what + '.html')): raise RuntimeError('the page did not load')
    def mouse(self, typ, x, y, button='none', clicks=0): self.call('Input.dispatchMouseEvent', {'type': typ, 'x': x, 'y': y, 'button': button, 'clickCount': clicks})
    def move(self, x, y): self.mouse('mouseMoved', x, y)
    def click(self, x, y, button='left'): self.move(x, y); self.mouse('mousePressed', x, y, button, 1); self.mouse('mouseReleased', x, y, button, 1)
    def rclick(self, x, y): self.click(x, y, 'right')
    def key(self, key, vk, modifiers=0):
        base = {'key': key, 'code': key, 'windowsVirtualKeyCode': vk, 'nativeVirtualKeyCode': vk, 'modifiers': modifiers}
        self.call('Input.dispatchKeyEvent', dict(base, type='rawKeyDown')); self.call('Input.dispatchKeyEvent', dict(base, type='keyUp'))
    def shot(self, name):
        open(os.path.join(HERE, name), 'wb').write(base64.b64decode(self.call('Page.captureScreenshot', {'format': 'png'})['data']))
    def close(self):
        if not self.open: return
        self.open = False
        try: self.ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (dp, self.t['id']), timeout=10).read()
        except Exception: pass

def run_scn(name):
    out = Out()
    try: SCN[name](out)
    except Exception as e: out.add(name + '.ran', False, None, '%s: %s' % (type(e).__name__, e))   # the page itself broke: never counts as a check that caught something
    return out.rows

def apply_mutant(name):
    edits, must = MUTANTS[name]
    texts = {}
    for rel, old, new in edits:
        s = texts.get(rel) or read_t(rel)
        if s.count(old) != 1: raise SystemExit('mutant %s: its text is there x%d: %r' % (name, s.count(old), old[:90]))
        texts[rel] = s.replace(old, new)
    return texts, must

rc = 1
try:
    fill_stage(); start()
    print('under test: %s' % (src_root if not control else src_root + ' (control)'))
    if all_mutants or one_mutant:
        ok = bad = 0
        for m in (one_mutant.split(',') if one_mutant else list(MUTANTS)):
            texts, must = apply_mutant(m)
            for rel, s in texts.items(): put(os.path.basename(rel), s)
            res = [r for c in sorted({scn_of(x) for x in must}, key=ORDER.index) for r in run_scn(c)]
            for rel in texts: shutil.copyfile(pick(rel), os.path.join(stage, os.path.basename(rel)))
            red = [a for a, p, _, _ in res if not p]
            dead = [a for a in red if a.endswith('ran') or a.endswith('noErrors')]
            good = not dead and all(x in red for x in must)
            ok += good; bad += not good
            print('  %s  mutant %-14s red: %s%s' % ('PASS' if good else 'FAIL', m, ' '.join(red), '' if good else '   MISSED ' + ' '.join(x for x in must if x not in red)), flush=True)
            if dead: print('        ' + ' | '.join('%s %s' % (a, d) for a, p, _, d in res if a in dead)[:900])
        print('SUMMARY mutants caught=%d missed=%d' % (ok, bad))
        rc = 0 if not bad else 1
    else:
        res = []
        for name in (scn_only.split(',') if scn_only else ORDER):
            t0 = time.time(); r = run_scn(name); res += r
            for a, p, new, d in r:
                if not p or not a.endswith('noErrors'): print('  %s  %-32s %s' % ('PASS' if p else 'FAIL', a, d), flush=True)
            if show: print('   (%s %.1f s)' % (name, time.time() - t0))
        failed = [a for a, p, _, _ in res if not p]
        print('TOTAL pass=%d fail=%d   failed: %s' % (len(res) - len(failed), len(failed), ' '.join(failed)))
        if control:
            green = [a for a, p, new, _ in res if new and p]
            red = [a for a, p, new, _ in res if not new and not p]
            print('CONTROL: new checks green without the fix (unexpected): %s' % (' '.join(green) or 'none'))
            print('CONTROL: other checks red without the fix (unexpected): %s' % (' '.join(red) or 'none'))
            rc = 0 if not green and not red else 1
        else: rc = 0 if res and not failed else 1
    print('RESULT: %s' % ('GREEN' if rc == 0 else 'RED'))
finally:
    for p in (edge, srv):
        try: p.kill()
        except Exception: pass
    time.sleep(1)
    shutil.rmtree(stage, ignore_errors=True)
sys.exit(rc)
