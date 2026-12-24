# cellsel round 3 (2026-10-09): REAL input (CDP Input.dispatchMouseEvent / dispatchKeyEvent), which the
# synthetic events in driver.js cannot prove: a real press focuses the cell, a real ArrowDown then moves
# it (and scrolls nothing), Shift+arrows select, a real drag selects, and with no cell focused ArrowDown
# scrolls the page as ever. Runs on the NEWEST %TEMP%\pnb_cs_* stage: run run.py --keep (any scenario) first.
#   py -3 real_input.py      -> prints a JSON of booleans (all must be true)
import json, os, glob, subprocess, socket, sys, time, urllib.request, websocket
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # the test page's web server (_lib\README.md)
stage = sorted(glob.glob(os.path.join(os.environ['TEMP'], 'pnb_cs_*')), key=os.path.getmtime)[-1]
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
def fp():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
hp, dp = fp(), fp()
srv = pnbserve.start(hp, stage, os.path.join(stage, 'p3'))
edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + os.path.join(stage, 'p3'), '--window-size=1400,800',
    '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4',
    '--remote-debugging-port=%d' % dp, '--remote-allow-origins=*', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def jget(p, m='GET'): return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d%s' % (dp, p), method=m), timeout=15).read().decode())
for _ in range(100):
    try: jget('/json/version'); break
    except Exception: time.sleep(0.2)
out = {}
try:
    t = jget('/json/new?about:blank', 'PUT')
    ws = websocket.create_connection(t['webSocketDebuggerUrl'], timeout=120, suppress_origin=True)
    n = [0]
    def call(m, p=None):
        n[0] += 1; mid = n[0]; ws.send(json.dumps({'id': mid, 'method': m, 'params': p or {}}))
        while True:
            r = json.loads(ws.recv())
            if r.get('id') == mid: return r.get('result', {})
    def ev(x):
        r = call('Runtime.evaluate', {'expression': x, 'returnByValue': True, 'awaitPromise': True})
        return r.get('result', {}).get('value')
    call('Emulation.setFocusEmulationEnabled', {'enabled': True})
    call('Page.navigate', {'url': 'http://127.0.0.1:%d/harness.html?scn=boot' % hp})
    for _ in range(600):
        time.sleep(0.25)
        if ev('window.__HCDONE ? 1 : 0'): break
    helper = """
      window.__cell = function (r, n) { var rows = [].filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (t) { return t.style.display !== 'none' && !t.classList.contains('search-hidden'); });
        var id = document.querySelector('#tableHeader th[data-colname="' + n + '"]').getAttribute('data-column'); return rows[r].querySelector('td[data-column="' + id + '"]'); };
      window.__pt = function (r, n) { var c = __cell(r, n); c.scrollIntoView({block: 'center'}); var b = c.getBoundingClientRect(); return [b.left + 8, b.top + b.height / 2]; };
      1"""
    ev(helper)
    def mouse(kind, x, y, buttons=0):
        call('Input.dispatchMouseEvent', {'type': kind, 'x': x, 'y': y, 'button': 'left' if kind != 'mouseMoved' else ('left' if buttons else 'none'), 'buttons': buttons, 'clickCount': 1})
    def keyp(k, code, vk, mods=0):
        call('Input.dispatchKeyEvent', {'type': 'rawKeyDown', 'key': k, 'code': code, 'windowsVirtualKeyCode': vk, 'modifiers': mods})
        call('Input.dispatchKeyEvent', {'type': 'keyUp', 'key': k, 'code': code, 'windowsVirtualKeyCode': vk, 'modifiers': mods})
    # 1. nothing clicked: ArrowDown scrolls the page as ever
    ev('window.scrollTo(0, 0); 1'); time.sleep(0.2)
    y0 = ev('scrollY'); keyp('ArrowDown', 'ArrowDown', 40); time.sleep(0.4); y1 = ev('scrollY')
    out['unfocusedArrowScrolls'] = (y1 or 0) > (y0 or 0)
    # 2. a real click on a cell focuses it; ArrowDown moves the active cell
    x, y = ev('__pt(3, "V_NAME")')
    mouse('mousePressed', x, y, 1); mouse('mouseReleased', x, y, 0); time.sleep(0.2)
    out['clickFocusesCell'] = ev('document.activeElement === __cell(3, "V_NAME")')
    out['noRingAfterClick'] = ev('!document.body.classList.contains("pnb-csel-kb")')
    keyp('ArrowDown', 'ArrowDown', 40); time.sleep(0.2)
    out['arrowMovesCell'] = ev('document.activeElement === __cell(4, "V_NAME")')
    out['ringAfterKey'] = ev('getComputedStyle(document.activeElement).outlineStyle === "solid"')
    keyp('ArrowDown', 'ArrowDown', 40, 8); keyp('ArrowRight', 'ArrowRight', 39, 8); time.sleep(0.2)   # Shift (modifier 8)
    out['shiftArrowsSelect'] = ev('Penumbra.cellSel.count() === 4')
    out['readout'] = ev('(document.getElementById("pnbCellSelReadout") || {}).textContent || ""')
    # 3. a real drag
    ax, ay = ev('__pt(10, "V_AMOUNT")')
    bx, by = ev('(function(){ var c = __cell(12, "V_AMOUNT"); var b = c.getBoundingClientRect(); return [b.left + 8, b.top + b.height / 2]; })()')
    ax, ay = ev('(function(){ var c = __cell(10, "V_AMOUNT"); var b = c.getBoundingClientRect(); return [b.left + 8, b.top + b.height / 2]; })()')
    mouse('mousePressed', ax, ay, 1); mouse('mouseMoved', (ax + bx) / 2, (ay + by) / 2, 1); mouse('mouseMoved', bx, by, 1); mouse('mouseReleased', bx, by, 0); time.sleep(0.2)
    out['realDrag3'] = ev('Penumbra.cellSel.count() === 3')
    out['nativeSelEmpty'] = ev('String(getSelection()).trim() === ""')
    # 4. click outside the table: arrows scroll again
    mouse('mousePressed', 5, 5, 1); mouse('mouseReleased', 5, 5, 0); time.sleep(0.2)
    ev('window.scrollTo(0, 0); 1'); time.sleep(0.2)
    y0 = ev('scrollY'); keyp('ArrowDown', 'ArrowDown', 40); time.sleep(0.4); y1 = ev('scrollY')
    out['afterOutsideArrowScrolls'] = (y1 or 0) > (y0 or 0) and ev('Penumbra.cellSel.count() === 0')
    out['dbg'] = {'y0': y0, 'y1': y1, 'max': ev('document.documentElement.scrollHeight - innerHeight'), 'count': ev('Penumbra.cellSel.count()'),
                  'ae': ev('(document.activeElement.id || document.activeElement.tagName) + "." + document.activeElement.className'),
                  'at55': ev('(function(){var e=document.elementFromPoint(5,5); return e ? (e.id||e.tagName)+"."+e.className : null})()'),
                  'wrap': ev('(function(){var w=document.getElementById("results-wrapper"); return w ? [w.scrollTop, w.scrollHeight, w.clientHeight] : null})()')}
    # 5. (round 4) auto-scroll: hold a drag at the bottom edge of the results box - the BOX scrolls
    #    (the flat table scrolls inside #results-wrapper, not the page) and the block grows with it
    ev('Penumbra.cellSel.clear(); var w = document.getElementById("results-wrapper"); w.scrollTop = 0; window.scrollTo(0, 0); 1'); time.sleep(0.3)
    sx, sy = ev('(function(){ var c = __cell(1, "V_AMOUNT"); var b = c.getBoundingClientRect(); return [b.left + 8, b.top + b.height / 2]; })()')
    wb = ev('(function(){ var w = document.getElementById("results-wrapper").getBoundingClientRect(); var sb = document.getElementById("pnbStatusBar").getBoundingClientRect(); return Math.min(w.bottom, sb.top) - 6; })()')
    mouse('mousePressed', sx, sy, 1); mouse('mouseMoved', sx, sy + 40, 1)
    for _ in range(25):
        mouse('mouseMoved', sx, wb, 1); time.sleep(0.06)
    st1 = ev('document.getElementById("results-wrapper").scrollTop'); n1 = ev('Penumbra.cellSel.count()')
    mouse('mouseReleased', sx, wb, 0); time.sleep(0.2)
    out['autoScrollsBox'] = (st1 or 0) > 40 and (n1 or 0) > 12
    out['autoScrollInfo'] = {'scrollTop': st1, 'count': n1}
    # 6. (2026-12-16, hssweep) the headings: a press there marks no text, so nothing is picked up by the next drag from the same
    #    place, the table stays where it is, and the pointer may slip off them
    ev("""window.__hd = function (n) { return document.querySelector('#tableHeader th[data-colname="' + n + '"]'); };
      // where the heading's words are: a hand presses on them
      window.__hp = function (n, f) { var w = document.createTreeWalker(__hd(n), NodeFilter.SHOW_TEXT), t; while ((t = w.nextNode()) && !t.nodeValue.trim()) { } var r = document.createRange(); r.selectNodeContents(t); var b = r.getBoundingClientRect(); return [b.left + b.width * (f === undefined ? 0.4 : f), b.top + b.height / 2]; };
      window.__hot = function () { return [].map.call(document.querySelectorAll('#tableHeader th.pnb-csel-th'), function (t) { return t.getAttribute('data-colname'); }).join(); };
      window.__ids = function () { return [].slice.call(document.querySelectorAll('#resultsTable tbody tr'), 0, 8).map(function (t) { return t.cells[1].textContent; }).join(); };
      Penumbra.cellSel.clear(); document.getElementById('results-wrapper').scrollTop = 0; window.scrollTo(0, 0); getSelection().removeAllRanges(); 1"""); time.sleep(0.3)
    def hand(a, b, dy=0, steps=14, hold=0.0):
        mouse('mouseMoved', a[0], a[1]); time.sleep(0.03); mouse('mousePressed', a[0], a[1], 1); time.sleep(0.05)
        for i in range(1, steps + 1):
            mouse('mouseMoved', a[0] + (b[0] - a[0]) * i / steps, a[1] + (dy if i > 2 else 0), 1); time.sleep(0.012)
        if hold:
            for i in range(int(hold / 0.03)): mouse('mouseMoved', b[0] + i % 2, a[1] + dy, 1); time.sleep(0.03)
        mouse('mouseReleased', b[0], a[1] + dy, 0); time.sleep(0.12)
    def calm(): ev('Penumbra.cellSel.clear(); 1'); mouse('mousePressed', 5, 5, 1); mouse('mouseReleased', 5, 5, 0); time.sleep(0.1)
    got = []
    for f in (0.1, 0.5, 0.95):
        calm()
        for to in ('V_DATE', 'V_AMOUNT', 'V_DATE'):
            hand(ev('__hp("V_NAME", %s)' % f), ev('__hp("%s")' % to)); got.append(ev('__hot()'))
    out['headAgain'] = got == ['V_NAME,V_AMOUNT,V_DATE', 'V_NAME,V_AMOUNT', 'V_NAME,V_AMOUNT,V_DATE'] * 3
    if not out['headAgain']: out['headAgainInfo'] = got
    calm(); p = ev('__hp("V_NAME")'); mouse('mouseMoved', p[0], p[1])
    for c in (1, 2):
        for k, b in (('mousePressed', 1), ('mouseReleased', 0)): call('Input.dispatchMouseEvent', {'type': k, 'x': p[0], 'y': p[1], 'button': 'left', 'buttons': b, 'clickCount': c})
    time.sleep(1.2); out['doubleMarksNothing'] = ev('String(getSelection())') == ''
    hand(ev('__hp("V_NAME")'), ev('__hp("V_DATE")')); out['headAfterDouble'] = ev('__hot()') == 'V_NAME,V_AMOUNT,V_DATE'
    # ...slipped above them, rows scrolled under: the same columns, no row moved, nothing sorted
    calm(); ev('document.getElementById("results-wrapper").scrollTop = 1500; 1'); time.sleep(0.2); ids = ev('__ids()'); st = ev('document.getElementById("results-wrapper").scrollTop')
    hand(ev('__hp("V_NAME")'), ev('__hp("V_LINK")'), dy=-34, hold=0.6)
    out['headSlip'] = ev('__hot()') == 'V_NAME,V_AMOUNT,V_DATE,V_LINK' and ev('document.getElementById("results-wrapper").scrollTop') == st and ev('__ids()') == ids
    if not out['headSlip']: out['headSlipInfo'] = [ev('__hot()'), st, ev('document.getElementById("results-wrapper").scrollTop')]
    # ...from a frozen heading with the table scrolled sideways: it stays where it is
    calm(); ev('var w = document.getElementById("results-wrapper"); w.scrollTop = 0; w.style.width = w.style.maxWidth = "520px"; Penumbra.flatFreeze.set(2, null); 1'); time.sleep(0.4)   # (2: the "#" column and V_ID)
    ev('document.getElementById("results-wrapper").scrollLeft = 90; 1'); time.sleep(0.3); sl = ev('document.getElementById("results-wrapper").scrollLeft')
    hand(ev('__hp("V_ID", 0.3)'), ev('__hp("V_DATE", 0.5)'))
    fz = [sl, ev('document.getElementById("results-wrapper").scrollLeft'), ev('__hot()')]
    out['headFrozen'] = fz[0] == fz[1] and (fz[0] or 0) > 40 and fz[2] == 'V_ID,V_NAME,V_AMOUNT,V_DATE'
    if not out['headFrozen']: out['headFrozenInfo'] = fz
    calm(); ev('var w = document.getElementById("results-wrapper"); w.style.width = w.style.maxWidth = ""; Penumbra.flatFreeze.set(0, null); w.scrollLeft = 0; 1'); time.sleep(0.4)
    # ...a plain click sorts and the focus is the heading's, without a ring, after keys too
    x, y = ev('(function(){ var b = __cell(3, "V_NAME").getBoundingClientRect(); return [b.left + 8, b.top + b.height / 2]; })()')
    mouse('mousePressed', x, y, 1); mouse('mouseReleased', x, y, 0); keyp('ArrowDown', 'ArrowDown', 40); time.sleep(0.1); ids = ev('__ids()')
    p = ev('__hp("V_AMOUNT")'); mouse('mouseMoved', p[0], p[1]); mouse('mousePressed', p[0], p[1], 1); mouse('mouseReleased', p[0], p[1], 0); time.sleep(1.2)
    out['headClickSorts'] = ev('__ids()') != ids and ev('Penumbra.cellSel.count()') == 0
    fo = ev('(function () { var h = __hd("V_AMOUNT"), a = document.activeElement; return [a === h, h.matches(":focus-visible"), getComputedStyle(h).outlineStyle]; })()')
    out['headFocusNoRing'] = fo[0] is True and fo[1] is False and fo[2] in ('none', 'auto')
    if not out['headFocusNoRing']: out['headFocusInfo'] = fo
    # (2026-12-17) ...and with one from the first key pressed there: where the keyboard is has to show
    keyp('Shift', 'ShiftLeft', 16); time.sleep(0.15); out['headKeyRing'] = ev('__hd("V_AMOUNT").matches(":focus-visible")') is True
    out['errors'] = ev('JSON.stringify(window.__errors)')
finally:
    pnbserve.end(os.path.join(stage, 'p3'), srv)
print(json.dumps(out, indent=1))
