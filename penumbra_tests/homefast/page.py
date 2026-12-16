# homefast, the browser half: the home page's real markup (test.php --page), js/landing.js, js/pinned_reports.js and css/main.css in
# headless Edge. Every request is answered by the driver below; nothing leaves the machine.
#   py -3 page.py --app DIR --page hf_page.json [--shots DIR] [--quiet]      DIR holds css/ and js/
import json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.request, base64
import websocket
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
def opt(n, d=None): return sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
APP = opt('--app'); PAGE = opt('--page'); SHOTS = opt('--shots')

STUB = r'''
window.__errs = []; window.onerror = function (m, s, l) { __errs.push(m + ' line ' + l); };
const penumbra_vars = { currentUserKey: 'tester', isAdmin: @@ADMIN@@ };
try { localStorage.clear(); sessionStorage.clear(); } catch (e) { }
const PINS = [['p1', 'Alpha'], ['long-pin', 'A very long title '.repeat(16)], ['long-pin-2', 'Another very long title '.repeat(16)]];
localStorage.setItem('penumbra:pinned:tester', JSON.stringify(PINS.map(function (p) { return { shortId: p[0], title: p[1] }; })));      // a viewer's hearts
localStorage.setItem('penumbra_favorite_server_reports', JSON.stringify(PINS.map(function (p) { return { id: p[0], title: p[1] }; })));      // an admin's
window.__reqs = [];   // the repository's searches, held until the test answers them
window.XMLHttpRequest = function () { this.readyState = 0; this.status = 0; this.responseText = ''; };
XMLHttpRequest.prototype = { open: function (m, u) { this._u = String(u); this.readyState = 1; }, setRequestHeader: function () { },
  abort: function () { if (this.readyState !== 4 && this.readyState !== 0) { this.aborted = true; this._end(0, ''); } },
  _end: function (st, tx) { this.readyState = 4; this.status = st; this.responseText = tx; if (this.onreadystatechange) this.onreadystatechange(); if (this.onload && st) this.onload(); },
  send: function () { if (/mode=quicksearch/.test(this._u)) { __reqs.push(this); return; } if (/mode=tags/.test(this._u)) this._end(200, JSON.stringify({ status: 'success', data: {} })); } };
window.fetch = function () { return new Promise(function () { }); };
function escapeHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
'''
HEAD = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>homefast</title><link rel="stylesheet" href="css/main.css"><link rel="stylesheet" href="css/density.css"><script>' + STUB + '</script></head><body class="pnl-landing-active @@THEME@@">\n'
FOOT = '\n<script src="js/pinned_reports.js"></script><script src="js/landing.js"></script></body></html>'

class Tab:
    def __init__(self, base, port):
        t = json.load(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d/json/new?about:blank' % port, method='PUT'), timeout=30))
        self.ws = websocket.create_connection(t['webSocketDebuggerUrl'], timeout=60, suppress_origin=True); self.n = 0; self.base = base
        self.call('Page.enable'); self.call('Runtime.enable'); self.call('Emulation.setFocusEmulationEnabled', {'enabled': True})   # without it focus() fires no event
    def call(self, m, p=None):
        self.n += 1; self.ws.send(json.dumps({'id': self.n, 'method': m, 'params': p or {}}))
        while True:
            r = json.loads(self.ws.recv())
            if r.get('id') == self.n:
                if 'error' in r: raise Exception(m + ': ' + json.dumps(r['error']))
                return r['result']
    def js(self, e):
        r = self.call('Runtime.evaluate', {'expression': e, 'awaitPromise': True, 'returnByValue': True, 'replMode': True})
        if 'exceptionDetails' in r: raise Exception(json.dumps(r['exceptionDetails'])[:900])
        return r['result'].get('value')
    def size(self, w, h, mobile=False): self.call('Emulation.setDeviceMetricsOverride', {'width': w, 'height': h, 'deviceScaleFactor': 1, 'mobile': mobile})
    def open(self, page):
        self.call('Page.navigate', {'url': self.base + page})
        for _ in range(200):
            time.sleep(0.05)
            try:
                if self.js("document.readyState === 'complete' && location.href.indexOf(%s) !== -1 && !!window.pnlApplyFilter" % json.dumps(page)): return
            except Exception: pass
        raise Exception('the page did not load: ' + page)
    def key(self, key, code, vk, mod=0):
        for t in ('keyDown', 'keyUp'): self.call('Input.dispatchKeyEvent', {'type': t, 'key': key, 'code': code, 'windowsVirtualKeyCode': vk, 'modifiers': mod})
    def mouse(self, what, x, y): self.call('Input.dispatchMouseEvent', {'type': what, 'x': x, 'y': y, 'button': 'left', 'clickCount': 1})
    def shot(self, path, clip=None):
        p = {'format': 'png'}
        if clip: p['clip'] = dict(clip, scale=1)
        open(path, 'wb').write(base64.b64decode(self.call('Page.captureScreenshot', p)['data']))

ROWS = [
    {'SHORT_ID': 'epa-perm ', 'TITLE': 'EPA <b>Permits</b> by County', 'MATCHED': [['title'], ['ID'], ['SQL', 'WHERE DEPARTMENT IN (1']]},
    {'SHORT_ID': 'long-pin', 'TITLE': 'Awards & Proposals <2025>', 'MATCHED': [['owner', 'Nepali, Anna'], ['reviewer', 'Pepa <i>Jones</i>'], ['access list', 'epalmer']]},
    {'SHORT_ID': 'r3', 'TITLE': 'Department Spending', 'MATCHED': [['title'], ['email recipients', 'epa@example.edu, prepay@example.edu']]},
    {'SHORT_ID': 'r4', 'TITLE': 'No reasons given', 'MATCHED': []},
    {'SHORT_ID': 'r5', 'TITLE': 'An older answer without them'},
    {'SHORT_ID': 'r6', 'TITLE': 'T' * 300, 'MATCHED': [['title'], ['custom code', 'x epa y'], ['SQL', 'EPA']]},
]
JSLIB = r'''
window.T = {
  wait: function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); },
  type: function (v) { var b = document.getElementById('pnlFilter'); b.value = v; b.dispatchEvent(new Event('input', { bubbles: true })); },
  ans: function (i, rows, more) { __reqs[i]._end(200, JSON.stringify({ status: 'success', data: rows, has_more: !!more })); },
  vis: function (id) { var e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none' && e.offsetParent !== null; },
  txt: function (id) { var e = document.getElementById(id); return e ? e.textContent : null; },
  rows: function () { return [].slice.call(document.querySelectorAll('#pnlRepoList .pnl-row')); },
  live: function () { return __reqs.filter(function (r) { return !r.aborted && r.readyState !== 4; }).length; }
};
'''
R = []
def ck(name, ok, note=''): R.append((name, bool(ok), note)); print(('  ok   ' if ok else '  FAIL ') + name + ('' if ok else ' | ' + str(note)[:700]))

def behaviour(t):
    t.size(1500, 900); t.open('admin.html'); t.js(JSLIB)
    ck('J0 the page starts with no request and no error', t.js("__reqs.length === 0 && __errs.length === 0"), t.js("[__reqs.length, __errs]"))
    t.js("T.type('ep'); await T.wait(400)"); ck('J1 two letters ask nothing', t.js('__reqs.length') == 0)
    t.js("T.type('epa'); await T.wait(60)"); ck('J2a the third letter waits for a pause', t.js('__reqs.length') == 0)
    t.js('await T.wait(330)'); u = t.js('__reqs.map(function (r) { return r._u; })')
    ck('J2b one request, asking for the reasons', u == ['get_server_reports.php?mode=quicksearch&limit=8&why=1&search=epa'], u)
    ck('J9a no "no matches" while the answer is awaited', not t.js("T.vis('pnlEmptyMsg')"))
    t.js("document.getElementById('pnlFilterLive').textContent = ''; await T.wait(700)"); ck('J10a nothing is announced before the answer', t.js("T.txt('pnlFilterLive')") == '', t.js("T.txt('pnlFilterLive')"))
    t.js('T.ans(0, %s, true); await T.wait(700)' % json.dumps(ROWS))
    why = t.js("T.rows().map(function (r) { var w = r.querySelector('.pnl-row-why'); return w ? w.textContent : null; })")
    ck('J3a what matched, beside the title', why == ['matched by title, ID, SQL (WHERE DEPARTMENT IN (1)', 'matched by owner (Nepali, Anna), reviewer (Pepa <i>Jones</i>), access list (epalmer)',
        'matched by title, email recipients (epa@example.edu, prepay@example.edu)', None, None, 'matched by title, custom code (x epa y), SQL (EPA)'], why)
    b = t.js("T.rows().map(function (r) { return [].slice.call(r.querySelectorAll('.pnl-row-why b')).map(function (b) { return b.textContent; }).join('|'); })")
    ck('J3b the typed letters stand out inside a longer value, as they are written', b == ['EPA', 'epa|epa|epa', 'epa|epa', '', '', 'epa'], b)
    ck('J3c nothing in a value becomes markup', t.js("document.querySelectorAll('#pnlRepoList i').length") == 0)
    tip = t.js("T.rows().map(function (r) { var w = r.querySelector('.pnl-row-why'); return w ? w.title : null; })")
    ck('J3d the whole line in its tooltip', tip[0] == 'Matched by title, ID, SQL (WHERE DEPARTMENT IN (1)' and tip[1].startswith('Matched by owner (Nepali, Anna)'), tip)
    ck('J3e it sits inside the link, after the title', t.js("T.rows()[0].querySelector('.pnl-row-link > .pnl-row-title + .pnl-row-why') !== null"))
    ti = t.js("T.rows().slice(0, 2).map(function (r) { return [r.querySelector('.pnl-row-title').textContent, r.getAttribute('data-short-id'), r.querySelector('a.pnl-row-link').getAttribute('href')]; })")
    ck('J12 a title without its markup, an ID without its padding', ti == [['EPA Permits by County', 'epa-perm', '?id=epa-perm'], ['Awards & Proposals <2025>', 'long-pin', '?id=long-pin']], ti)
    ck('J3f the heading says there are more', t.js("T.txt('pnlRepoHead')").startswith('From the repository (first 6 - more match'))
    ck('J10b the count is announced after it', t.js("T.txt('pnlFilterLive')") == '6 results for "epa"', t.js("T.txt('pnlFilterLive')"))
    ck('J3g a pinned report has its heart filled', t.js("T.rows()[1].querySelector('.pin-toggle').classList.contains('is-pinned')"))
    t.js("document.getElementById('pnlFilter').focus()"); t.key('ArrowDown', 'ArrowDown', 40)
    ck('J10c the highlighted row says what matched', t.js("T.txt('pnlFilterLive')") == 'EPA Permits by County, matched by title, ID, SQL (WHERE DEPARTMENT IN (1), press Enter to open', t.js("T.txt('pnlFilterLive')"))
    # one request per term
    t.js("window.__row = T.rows()[2]; window.__h = __row.querySelector('.pin-toggle'); __h.focus(); __h.click(); await T.wait(500)")
    ck('J4a a heart clicked in the card: no new request, the same rows, the focus where it was', t.js("__reqs.length === 1 && T.rows()[2] === __row && document.activeElement === __h && __h.classList.contains('is-pinned')"),
       t.js("[__reqs.length, T.rows()[2] === __row, document.activeElement === __h, __h.className]"))
    t.js("document.dispatchEvent(new CustomEvent('penumbra:favorites-changed', { detail: { source: 'console' } })); pnlApplyFilter(); pnlApplyFilter(); await T.wait(500)")
    ck('J4b every other redraw: none either', t.js('__reqs.length') == 1, t.js('__reqs.length'))
    t.js("T.type('epac'); await T.wait(330); pnlApplyFilter(); await T.wait(400)"); ck('J4c a redraw while a term is on its way leaves it running', t.js('__reqs.length === 2 && T.live() === 1'), t.js('[__reqs.length, T.live()]'))
    t.js("T.type('epaco'); await T.wait(330)"); ck('J5a a longer term drops the request before it', t.js("__reqs.length === 3 && __reqs[1].aborted === true && T.live() === 1"), t.js('[__reqs.length, __reqs[1].aborted, T.live()]'))
    t.js("T.type('epa'); await T.wait(400)")
    ck('J6a back to a term still on screen: nothing asked, the rows stay, the request gone', t.js("__reqs.length === 3 && T.rows()[0].isConnected && T.rows().length === 6 && T.live() === 0"), t.js('[__reqs.length, T.rows().length, T.live()]'))
    t.js("T.type('zebra'); await T.wait(330); T.ans(3, [{ SHORT_ID: 'z1', TITLE: 'Zebra' }]); T.type('epa')")
    ck('J6b back to a term answered before: shown at once, nothing asked', t.js("T.rows().length === 6 && __reqs.length === 4"), t.js('[T.rows().length, __reqs.length]'))
    t.js("window.__now = Date.now; Date.now = function () { return __now() + 121000; }; T.type('zebra'); await T.wait(330)")
    ck('J7 after two minutes it asks again', t.js('__reqs.length') == 5, t.js('__reqs.length')); t.js("Date.now = __now; T.ans(4, [])")
    ck('J9b nothing found: the card goes and the page says so', t.js("!T.vis('pnlRepoCard') && T.vis('pnlEmptyMsg')"), t.js("[T.vis('pnlRepoCard'), T.vis('pnlEmptyMsg')]"))
    # no answer is not "nothing found"
    for i, (name, how) in enumerate([('a server error', "_end(500, '{\"status\":\"error\"}')"), ('a sign-in page', "_end(200, '<html>Sign in</html>')"), ('no network', "_end(0, '')")]):
        n = t.js('__reqs.length'); t.js("T.type('fail%d'); await T.wait(330); __reqs[%d].%s; await T.wait(700)" % (i, n, how))
        s = t.js("[T.vis('pnlRepoCard'), T.vis('pnlRepoStatus'), T.txt('pnlRepoStatus'), T.vis('pnlEmptyMsg'), T.txt('pnlRepoHead'), T.rows().length, T.txt('pnlFilterLive')]")
        ck('J8%s %s: the card says the repository could not be searched' % ('abc'[i], name), s[0] and s[1] and 'could not be searched' in s[2] and not s[3] and s[4] == 'From the repository' and s[5] == 0 and 'could not be searched' in s[6], s)
    n = t.js('__reqs.length'); t.js("pnlApplyFilter(); await T.wait(330)"); ck('J8d a failure is not kept: it is asked again', t.js('__reqs.length') == n + 1)
    t.js("T.ans(%d, [{ SHORT_ID: 'ok', TITLE: 'Back again', MATCHED: [['title']] }])" % n); ck('J8e and the answer replaces the sentence', t.js("T.rows().length === 1 && !T.vis('pnlRepoStatus') && T.vis('pnlRepoCard')"))
    t.js("T.type('gone'); await T.wait(330); T.type(''); await T.wait(330)"); ck('J11 an empty box: no card, the request dropped, no late rows', t.js("!T.vis('pnlRepoCard') && T.live() === 0 && T.rows().length === 0 && !T.vis('pnlEmptyMsg')"))
    ck('J13a the long pins lose their ID tag, the short ones keep it', t.js("""(function () { var o = {}; document.querySelectorAll('#pnlPinnedList .pnl-row').forEach(function (r) { var s = r.querySelector('.pnl-row-sid'); if (s) o[r.getAttribute('data-short-id')] = s.classList.contains('pnl-row-sid-hidden'); }); return JSON.stringify(o); })()""").count('true') >= 2,
       t.js("document.querySelectorAll('#pnlPinnedList .pnl-row-sid-hidden').length"))
    order = t.js(r"""(function () { var seq = [], d = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollWidth'), add = DOMTokenList.prototype.add;
        Object.defineProperty(Element.prototype, 'scrollWidth', { configurable: true, get: function () { seq.push('r'); return d.get.call(this); } });
        DOMTokenList.prototype.add = function (c) { if (c === 'pnl-row-sid-hidden') seq.push('w'); return add.apply(this, arguments); };
        document.dispatchEvent(new CustomEvent('penumbra:favorites-changed', { detail: { source: 'console' } }));
        Object.defineProperty(Element.prototype, 'scrollWidth', d); DOMTokenList.prototype.add = add; return seq.join(''); })()""")
    ck('J13b every width is read before the first tag is hidden', re.fullmatch(r'r+w{2,}', order or '') is not None, order)
    ck('J15 no script error in the whole run', t.js('__errs.length') == 0, t.js('__errs'))
    t.open('viewer.html'); t.js(JSLIB); t.js("T.type('epa'); await T.wait(500)"); ck('J14 a viewer: the repository is never asked', t.js('__reqs.length === 0 && __errs.length === 0 && document.getElementById("pnlRepoCard") === null'))

# The page's two fixed parts, which landing.js finds by ID: main.js makes the header sticky (175 px in Ember), main.css places the status bar.
BARS = r'''(function () {
  var h = document.createElement('div'), f = document.createElement('div'), land = document.querySelector('.pnl-landing');
  h.id = 'reportHeaderContainer'; h.style.cssText = 'position:sticky;top:0;height:175px;z-index:1006;box-sizing:border-box;width:100%;background:#333'; land.parentNode.insertBefore(h, land);
  f.id = 'pnbStatusBar'; document.body.appendChild(f);
  T.clear = function (e) { var r = e.getBoundingClientRect(); return r.top >= h.getBoundingClientRect().bottom && r.bottom <= f.getBoundingClientRect().top; };
  T.at = function (e) { var r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), Math.round(h.getBoundingClientRect().bottom), Math.round(f.getBoundingClientRect().top)]; };
  T.who = function (e) { return (e.id || e.className || e.tagName).toString().slice(0, 30) + ' ' + T.at(e).join(','); };
})()'''
def bars(t):
    box = "document.getElementById('pnlFilter')"
    def page(w, h):
        t.size(w, h); t.open('admin.html'); t.js(JSLIB); t.js(BARS); t.js("T.type('epa'); await T.wait(330); T.ans(0, %s, true); await T.wait(100)" % json.dumps(ROWS))
    put = "document.activeElement.blur(); window.scrollTo(0, 1e6); window.scrollBy(0, %s.getBoundingClientRect().top - %d); await T.wait(60)"
    # the header keeps its place only while the body's box (one window high) reaches down to it: further down it slides off, and comes back on the way up
    for name, size, y in (('K1', (1500, 725), 70), ('K1b', (1200, 560), 60)):
        page(*size); t.js(put % (box, y)); was = t.js("[T.clear(%s), T.at(%s)]" % (box, box)); t.js("%s.focus(); %s.select(); await T.wait(120)" % (box, box))   # what main.js does for "/"
        ck(name + ' "/" with the box under the header%s: it comes out from under it' % (', itself half off the page' if name == 'K1b' else ''), was[0] is False and 0 <= was[1][0] < was[1][2] and (was[1][2] == 175) == (name == 'K1')
           and t.js("T.clear(%s) && document.activeElement === %s" % (box, box)), [was, t.js("T.at(%s)" % box)])
    page(1200, 400); t.js("%s.focus()" % box)
    n = t.js("(function () { var n = 0; document.querySelectorAll('.pnl-landing .pnl-row').forEach(function (r) { if (r.offsetParent && r.style.display !== 'none') n++; }); return n; })()"); bad = []; seen = set()
    for key, vk in (('ArrowDown', 40), ('ArrowUp', 38)):
        for _ in range(n + 1):
            t.key(key, key, vk); a = t.js("(function () { var r = document.querySelector('.pnl-row.pnl-active'); return r ? [T.clear(r), T.who(r), r.textContent.slice(0, 20)] : null; })()")
            if a: seen.add(a[2])
            if not a or not a[0]: bad.append([key, a])
    ck('K2 the arrow keys: every row they light stands clear of the header and the status bar', not bad and len(seen) == n and n >= 6, [n, len(seen), bad[:4]])
    page(1200, 560); bad = []; met = 0
    for mod in (0, 8):   # Tab, then Shift+Tab
        t.js("%s; await T.wait(30)" % ("window.scrollTo(0, 0); %s.focus()" % box if mod == 0 else '1'))
        for _ in range(30):
            t.key('Tab', 'Tab', 9, mod); a = t.js("(function () { var e = document.activeElement; return e && e.closest('.pnl-landing') ? [T.clear(e), T.who(e)] : null; })()")
            if a: met += 1
            if a and not a[0]: bad.append([mod, a[1]])
    ck('K3 Tab and Shift+Tab: whatever they reach can be seen', not bad and met > 30, [met, bad[:5]])
    page(1500, 725); t.js("window.__b = document.querySelector('.pnl-dock button, .pnl-dock a'); window.__hit = 0; __b.addEventListener('click', function (e) { e.preventDefault(); e.stopImmediatePropagation(); __hit++; }, true)")
    t.js("document.activeElement.blur(); window.scrollTo(0, 0); window.scrollBy(0, __b.getBoundingClientRect().top - 175 + __b.offsetHeight / 2); await T.wait(60)")
    a = t.js("(function () { var r = __b.getBoundingClientRect(); return [r.left + r.width / 2, r.bottom - 3, scrollY, T.clear(__b)]; })()")
    t.mouse('mousePressed', a[0], a[1]); y = t.js('scrollY'); on = t.js('document.activeElement === __b'); t.mouse('mouseReleased', a[0], a[1])
    ck('K4 a click on something half under the header: the page stands still and the click counts', a[3] is False and a[2] > 0 and y == a[2] and on and t.js('__hit') == 1, [a, y, on, t.js('__hit')])
    t.js(put % (box, 175 - 22)); a = t.js("(function () { var r = %s.getBoundingClientRect(); return [r.left + 60, r.bottom - 8, scrollY, T.clear(%s)]; })()" % (box, box))
    t.mouse('mousePressed', a[0], a[1]); y = t.js('scrollY'); on = t.js('document.activeElement === %s' % box); t.mouse('mouseReleased', a[0], a[1]); t.js('await T.wait(60)')
    ck('K4b a click in the half-covered box: the same, and the cursor is in it', a[3] is False and a[2] > 0 and y == a[2] and t.js('scrollY') == y and on, [a, y, on, t.js('scrollY')])
    t.js("document.activeElement.blur(); await T.wait(30); %s.focus(); await T.wait(60)" % box)
    ck('K4c the keyboard after a click: it comes out again', t.js("T.clear(%s)" % box), t.js("T.at(%s)" % box))
    t.js("document.getElementById('reportHeaderContainer').style.position = 'static'; " + put % (box, 40) + "; window.__y = scrollY; %s.focus(); await T.wait(60)" % box)
    ck('K5 a header that scrolls away with the page covers nothing: no scrolling', t.js('__y > 0 && scrollY === __y'), t.js('[__y, scrollY]'))
    t.js("document.activeElement.blur(); document.getElementById('reportHeaderContainer').style.position = 'sticky'; window.scrollTo(0, 0); await T.wait(60); %s.focus(); await T.wait(60)" % box)
    ck('K6 at the top of the page nothing moves either', t.js('scrollY') == 0 and t.js('__errs.length') == 0, t.js('[scrollY, T.at(%s), __errs]' % box))
    # a narrow screen or a short touch one, where main.js unpins the header: the room it stood in counts as free
    page(1200, 250); t.js("document.getElementById('reportHeaderContainer').style.position = 'static'; " + put % (box, 190)); was = t.js("[T.clear(%s), T.at(%s)]" % (box, box)); t.js("%s.focus(); await T.wait(60)" % box)
    ck('K7 a low window, the header not pinned, the box half under the status bar: it comes out', was[0] is False and was[1][1] > was[1][3] and t.js("T.clear(%s)" % box), [was, t.js("T.at(%s)" % box)])

LOOK = r'''(function () {
  var cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function rgba(c) { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); var d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; }
  function over(t, b) { var a = t[3]; return [0, 1, 2].map(function (i) { return t[i] * a + b[i] * (1 - a); }).concat([1]); }
  function bg(e) { var st = []; for (; e; e = e.parentElement) { var c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) { st.push(c); if (c[3] > 0.99) break; } } var b = [255, 255, 255, 1]; while (st.length) b = over(st.pop(), b); return b; }
  function lum(c) { return [0.2126, 0.7152, 0.0722].reduce(function (s, k, i) { var v = c[i] / 255; return s + k * (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); }, 0); }
  function ratio(e) { var b = bg(e), f = over(rgba(getComputedStyle(e).color), b), x = lum(f), y = lum(b); return Math.round((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) * 100) / 100; }
  var rows = T.rows(), w = rows[0].querySelector('.pnl-row-why'), plain = ratio(w); tm = rows[0].querySelector('.pnl-row-time'), ti = rows[0].querySelector('.pnl-row-title'), time = ratio(tm);
  rows[0].classList.add('pnl-active'); var lit = ratio(w), litTime = ratio(tm), litTitle = ratio(ti); rows[0].classList.remove('pnl-active');
  var box = function (e) { var r = e.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width) }; };
  return { plain: plain, lit: lit, time: time, litTime: litTime, litTitle: litTitle, size: parseFloat(getComputedStyle(w).fontSize), titleSize: parseFloat(getComputedStyle(ti).fontSize), over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    rows: rows.map(function (r) { var ti = r.querySelector('.pnl-row-title'), y = r.querySelector('.pnl-row-why'); return { h: Math.round(r.getBoundingClientRect().height), title: box(ti), cut: ti.scrollWidth > ti.clientWidth + 1, why: y ? box(y) : null, whyCut: y ? y.scrollWidth > y.clientWidth + 1 : null, id: box(r.querySelector('.pnl-row-time')) }; }) };
})()'''
def looks(t, themes, tmp):
    plainest = []; seen = set()
    t.size(1500, 900); t.open('admin.html'); t.js(JSLIB); t.js("T.type('epa'); await T.wait(330); T.ans(0, %s, true)" % json.dumps(ROWS))
    base = t.js('document.body.className')
    for th in themes:
        t.js('document.body.className = %s; await T.wait(260)' % json.dumps('pnl-landing-active ' + th)); o = t.js(LOOK); seen.add(t.js("getComputedStyle(document.body).getPropertyValue('--bg-surface') + getComputedStyle(document.body).getPropertyValue('--text-muted')"))
        plainest.append((min(o['plain'], o['lit'], o['litTime']), th, o['plain'], o['lit'], o['time'], o['litTime'], o['litTitle']))
        if SHOTS and th in ('theme-wolfpack', 'theme-solarized-dark', 'theme-default', 'theme-neon-pulse', 'theme-hello-kitty', 'theme-matrix'):
            t.shot(os.path.join(SHOTS, 'home_%s.png' % th), {'x': 0, 'y': 60, 'width': 1500, 'height': 560})
    if '--contrast' in sys.argv: print('\n'.join(str(x) for x in sorted(plainest)))
    ck('V0 the themes were really put on', len(seen) > 15, len(seen))
    low = [x for x in plainest if x[0] < 4.5]
    ck('V1 readable in all %d themes (4.5:1), on the highlighted row too' % len(themes), not low, low)
    t.js("document.body.className = 'pnl-landing-active theme-wolfpack'; await T.wait(260)")
    for cls, name in (('density-compact', 'compact'), ('', 'standard'), ('density-easy-read', 'easy read')):
        t.js("document.body.className = 'pnl-landing-active theme-wolfpack %s'; await T.wait(260)" % cls); o = t.js(LOOK)
        ck('V5 %s text: the reason is smaller than the title, and never under 9.5 px' % name, 9.5 <= o['size'] <= 0.9 * o['titleSize'], [o['size'], o['titleSize']])
    t.js("document.body.className = 'pnl-landing-active theme-wolfpack'; await T.wait(260)")
    for w in (1500, 1100, 800):
        t.size(w, 900); t.js('await T.wait(200)'); o = t.js(LOOK); r = o['rows']
        ck('V2 %d px: one line a row, the title whole, the reason beside it, nothing wider than the page' % w,
           o['over'] <= 0 and all(abs(x['h'] - r[3]['h']) <= 1 for x in r) and not any(x['cut'] for x in r[:5]) and all(x['why']['l'] >= x['title']['r'] and x['why']['w'] > 60 and x['why']['r'] <= x['id']['l'] for x in r[:3]), [o['over']] + r)
        ck('V3 %d px: a title too long for the row keeps its room, the reason gives way' % w, r[5]['cut'] and r[5]['why']['w'] <= 12, r[5])
    for w in (700, 390):
        t.size(w, 800, True); t.js('await T.wait(250)'); o = t.js(LOOK); r = o['rows']
        ck('V4 %d px: the reason has a line of its own under the title' % w, o['over'] <= 0 and all(x['why']['t'] >= x['title']['b'] - 2 and x['why']['w'] > 100 and abs(x['why']['l'] - x['title']['l']) <= 1 for x in (r[0], r[1], r[2], r[5])), [o['over']] + r)
        if SHOTS: t.shot(os.path.join(SHOTS, 'home_phone_%d.png' % w), {'x': 0, 'y': 0, 'width': w, 'height': 800})

def main():
    tmp = tempfile.mkdtemp(prefix='pnb_hf_'); srv = edge = None
    try:
        for d, fs in (('css', ['main.css', 'density.css']), ('js', ['landing.js', 'pinned_reports.js'])):
            os.makedirs(os.path.join(tmp, d)); [shutil.copyfile(os.path.join(APP, d, f), os.path.join(tmp, d, f)) for f in fs]
        pg = json.load(open(PAGE, encoding='utf-8'))
        for who in ('admin', 'viewer'):
            open(os.path.join(tmp, who + '.html'), 'w', encoding='utf-8').write(HEAD.replace('</head>', pg['css'] + '</head>').replace('@@ADMIN@@', 'true' if who == 'admin' else 'false').replace('@@THEME@@', 'theme-wolfpack') + pg[who] + FOOT)
        themes = pg['themes']
        ports = []
        for _ in range(2):
            s = socket.socket(); s.bind(('127.0.0.1', 0)); ports.append(s.getsockname()[1]); s.close()
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(ports[0]), '--bind', '127.0.0.1', '--directory', tmp], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=%d' % ports[1], '--user-data-dir=' + os.path.join(tmp, 'prof'), 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(100):
            try: urllib.request.urlopen('http://127.0.0.1:%d/json/version' % ports[1], timeout=2); break
            except Exception: time.sleep(0.2)
        t = Tab('http://127.0.0.1:%d/' % ports[0], ports[1])
        for half in (lambda: behaviour(t), lambda: bars(t), lambda: looks(t, themes, tmp)):
            try: half()
            except Exception as e: ck('X the run went through', False, repr(e))
    finally:
        for p in (edge, srv):
            if p: subprocess.run(['taskkill', '/F', '/T', '/PID', str(p.pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(0.5); shutil.rmtree(tmp, ignore_errors=True)
    bad = [n for n, ok, _ in R if not ok]
    print('pass %d fail %d%s' % (len(R) - len(bad), len(bad), ('   failed: ' + '; '.join(x.split(' ')[0] for x in bad)) if bad else '')); sys.exit(1 if bad else 0)
main()
