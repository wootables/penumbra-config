# One page in a real headless Edge or Firefox, driven with real mouse and key input.   b = open_browser('edge' | 'firefox', url, width, height)
import base64, copy, json, os, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import bidi_ws
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'; FF = r'C:\Program Files\Mozilla Firefox\firefox.exe'
KEYS = {'Tab': ('\ue004', 9), 'Enter': ('\ue007', 13), 'Escape': ('\ue00c', 27), ' ': (' ', 32), 'ArrowDown': ('\ue015', 40), 'ArrowUp': ('\ue013', 38), 'ArrowLeft': ('\ue012', 37), 'ArrowRight': ('\ue014', 39),
        'PageUp': ('\ue00e', 33), 'PageDown': ('\ue00f', 34), 'Home': ('\ue011', 36), 'End': ('\ue010', 35), 'Backspace': ('\ue003', 8), 'Delete': ('\ue017', 46)}
PUNCT = {'/': (191, 'Slash'), '-': (189, 'Minus'), ',': (188, 'Comma'), '.': (190, 'Period')}   # '/' is not ord('/'): that is the Help key
def free():   # a port nobody has: many suites run at the same time here
    with socket.socket() as s: s.bind(('127.0.0.1', 0)); return s.getsockname()[1]
SYSTEM = False   # True: Firefox lets chrome() look at the browser's own panels
class Edge:
    def __init__(self, url, w, h, extra=(), motion=None):
        self.port = free(); self.prof = tempfile.mkdtemp(prefix='pnbkeys_')
        self.p = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--window-size=%d,%d' % (w, h), '--user-data-dir=' + self.prof,
                                   '--remote-debugging-port=%d' % self.port, '--remote-allow-origins=*'] + list(extra) + ['about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        ws = None
        for _ in range(150):
            try:
                t = [x for x in json.load(urllib.request.urlopen('http://127.0.0.1:%d/json' % self.port, timeout=2)) if x.get('type') == 'page']
                if t: ws = t[0]['webSocketDebuggerUrl']; break
            except Exception: pass
            time.sleep(0.2)
        assert ws, 'no page'
        self.target = ws; self.ws = bidi_ws.WS(port=self.port, path='/' + ws.split('/', 3)[3]); self.n = 0
        self.call('Page.enable'); self.call('Emulation.setFocusEmulationEnabled', {'enabled': True}); 
        if motion is not None: self.call('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-reduced-motion', 'value': 'no-preference' if motion else 'reduce'}]})
        self.call('Emulation.setDeviceMetricsOverride', {'width': w, 'height': h, 'deviceScaleFactor': 1, 'mobile': False}); self.call('Page.navigate', {'url': url})
    def second(self, w=1100, h=760):
        """The window the page has opened: a target of its own in the same browser. It is closed with that."""
        for _ in range(100):
            t = [x['webSocketDebuggerUrl'] for x in json.load(urllib.request.urlopen('http://127.0.0.1:%d/json' % self.port, timeout=5)) if x.get('type') == 'page' and x.get('webSocketDebuggerUrl') not in (None, self.target)]
            if t: break
            time.sleep(0.1)
        assert t, 'no second window'
        q = copy.copy(self); q.target, q.n, q.ws = t[0], 0, bidi_ws.WS(port=self.port, path='/' + t[0].split('/', 3)[3])
        q.call('Page.enable'); q.call('Emulation.setFocusEmulationEnabled', {'enabled': True}); q.call('Emulation.setDeviceMetricsOverride', {'width': w, 'height': h, 'deviceScaleFactor': 1, 'mobile': False}); return q
    def call(self, m, p=None):
        self.n += 1; self.ws.send(json.dumps({'id': self.n, 'method': m, 'params': p or {}}))
        while True:
            r = json.loads(self.ws.recv())
            if r.get('id') == self.n:
                if 'error' in r: raise RuntimeError(m + ': ' + str(r['error']))
                return r.get('result', {})
    def ev(self, js):
        r = self.call('Runtime.evaluate', {'expression': js, 'returnByValue': True, 'awaitPromise': True})
        if 'exceptionDetails' in r: return 'EXCEPTION ' + json.dumps(r['exceptionDetails'])[:400]
        return r.get('result', {}).get('value')
    def click(self, x, y):
        for t in ('mouseMoved', 'mousePressed', 'mouseReleased'): self.call('Input.dispatchMouseEvent', {'type': t, 'x': x, 'y': y, 'button': 'none' if t == 'mouseMoved' else 'left', 'clickCount': 0 if t == 'mouseMoved' else 1})
    def button(self, x, y, down): self.held = down; self.call('Input.dispatchMouseEvent', {'type': 'mousePressed' if down else 'mouseReleased', 'x': x, 'y': y, 'button': 'left', 'clickCount': 1})
    def press(self, x, y, ms=100): self.button(x, y, True); time.sleep(ms / 1000.0); self.button(x, y, False)   # held as long as a hand does
    def right(self, x, y):
        for t in ('mouseMoved', 'mousePressed', 'mouseReleased'): self.call('Input.dispatchMouseEvent', {'type': t, 'x': x, 'y': y, 'button': 'none' if t == 'mouseMoved' else 'right', 'clickCount': 0 if t == 'mouseMoved' else 1})
    held = False
    def move(self, x, y): self.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y, 'button': 'left' if self.held else 'none', 'buttons': 1 if self.held else 0})
    def wheel(self, x, y, dy): self.call('Input.dispatchMouseEvent', {'type': 'mouseWheel', 'x': x, 'y': y, 'deltaX': 0, 'deltaY': dy})
    def type(self, t):
        for c in t: self.key(c)
    def key(self, k, shift=False, alt=False, ctrl=False):
        vk = KEYS[k][1] if k in KEYS else PUNCT[k][0] if k in PUNCT else ord(k.upper()); mod = (8 if shift else 0) | (1 if alt else 0) | (2 if ctrl else 0)
        d = {'key': k, 'windowsVirtualKeyCode': vk, 'code': 'Space' if k == ' ' else k if k in KEYS else PUNCT[k][1] if k in PUNCT else 'Digit' + k if k.isdigit() else 'Key' + k.upper(), 'modifiers': mod}
        txt = None if alt or ctrl else '\r' if k == 'Enter' else k if len(k) == 1 else None
        self.call('Input.dispatchKeyEvent', dict(d, type='keyDown' if txt else 'rawKeyDown', **({'text': txt} if txt else {}))); self.call('Input.dispatchKeyEvent', dict(d, type='keyUp'))
    def shot(self, p): open(p, 'wb').write(base64.b64decode(self.call('Page.captureScreenshot')['data']))
    def close(self):
        try: self.call('Browser.close')
        except Exception: pass
        time.sleep(0.5); subprocess.run(['taskkill', '/F', '/T', '/PID', str(self.p.pid)], capture_output=True); gone(self.prof)
class Firefox:
    def __init__(self, url, w, h, extra=()):
        self.port = free(); self.prof = tempfile.mkdtemp(prefix='pnbkeys_')
        open(os.path.join(self.prof, 'user.js'), 'w').write('\n'.join('user_pref("%s", %s);' % x for x in (('focusmanager.testmode', 'true'), ('browser.shell.checkDefaultBrowser', 'false'), ('datareporting.policy.dataSubmissionEnabled', 'false'),
            ('browser.startup.homepage_override.mstone', '"ignore"'), ('app.update.enabled', 'false'), ('browser.aboutwelcome.enabled', 'false'), ('network.captive-portal-service.enabled', 'false'), ('network.connectivity-service.enabled', 'false'), ('extensions.update.enabled', 'false')) + tuple(extra)))
        self.p = subprocess.Popen([FF, '--headless', '--no-remote', '--new-instance', '--profile', self.prof, '--remote-debugging-port', str(self.port), '--window-size', '%d,%d' % (w, h)] + (['--remote-allow-system-access'] if SYSTEM else []) + ['about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for i in range(150):
            try: self.b = bidi_ws.Bidi(self.port); break
            except Exception:
                time.sleep(0.2)
                if i == 149: self.close(); raise
        for i in range(8):   # headless Firefox never gives its first window the focus: no focus events, no click for Enter
            try: self.b.ctx = self.b.cmd('browsingContext.create', {'type': 'window'})['context']; break
            except RuntimeError:   # (2026-12-28, jbtn) still starting, it can drop the new window at once: again, and never leave a browser and its folder behind
                if i == 7: self.close(); raise
                time.sleep(0.5)
        time.sleep(0.5)
        self.b.cmd('browsingContext.setViewport', {'context': self.b.ctx, 'viewport': {'width': w, 'height': h}}); self.b.nav(url)
    def ev(self, js):
        r = self.b.ev('Promise.resolve((' + js + ')).then(function (x) { return JSON.stringify(x === undefined ? null : x); })')
        return json.loads(r) if isinstance(r, str) and not r.startswith('EXCEPTION') else r
    def second(self, w=1100, h=760):
        for _ in range(100):
            t = [c['context'] for c in self.b.cmd('browsingContext.getTree', {'maxDepth': 0})['contexts'] if c.get('originalOpener') == self.b.ctx]
            if t: break
            time.sleep(0.1)
        assert t, 'no second window'
        q = copy.copy(self); q.b = copy.copy(self.b); q.b.ctx = t[0]; q.b.cmd('browsingContext.setViewport', {'context': t[0], 'viewport': {'width': w, 'height': h}}); return q
    def chrome(self, js):   # in the browser's own window (SYSTEM)
        if not getattr(self, 'cctx', None):
            self.cctx = [c['context'] for c in self.b.cmd('browsingContext.getTree', {'moz:scope': 'chrome', 'maxDepth': 0})['contexts']]
        out = []
        for c in self.cctx:
            r = self.b.cmd('script.evaluate', {'expression': 'Promise.resolve((' + js + ')).then(function (x) { return JSON.stringify(x === undefined ? null : x); })', 'target': {'context': c}, 'awaitPromise': True})
            out.append(json.loads(r['result']['value']) if r.get('type') == 'success' else 'EXCEPTION ' + str(r.get('exceptionDetails', {}).get('text')))
        return out
    def act(self, src): self.b.cmd('input.performActions', {'context': self.b.ctx, 'actions': src})
    def click(self, x, y): self.act([{'type': 'pointer', 'id': 'mouse', 'parameters': {'pointerType': 'mouse'}, 'actions': [{'type': 'pointerMove', 'x': int(x), 'y': int(y)}, {'type': 'pointerDown', 'button': 0}, {'type': 'pointerUp', 'button': 0}]}])
    def button(self, x, y, down): self.act([{'type': 'pointer', 'id': 'mouse', 'parameters': {'pointerType': 'mouse'}, 'actions': [{'type': 'pointerMove', 'x': int(x), 'y': int(y)}, {'type': 'pointerDown' if down else 'pointerUp', 'button': 0}]}])
    def press(self, x, y, ms=100): self.act([{'type': 'pointer', 'id': 'mouse', 'parameters': {'pointerType': 'mouse'}, 'actions': [{'type': 'pointerMove', 'x': int(x), 'y': int(y)}, {'type': 'pointerDown', 'button': 0}, {'type': 'pause', 'duration': ms}, {'type': 'pointerUp', 'button': 0}]}])   # (timed in the browser: a page's own timers run on, however busy the computer is)
    def right(self, x, y): self.act([{'type': 'pointer', 'id': 'mouse', 'parameters': {'pointerType': 'mouse'}, 'actions': [{'type': 'pointerMove', 'x': int(x), 'y': int(y)}, {'type': 'pointerDown', 'button': 2}, {'type': 'pointerUp', 'button': 2}]}])
    def move(self, x, y): self.act([{'type': 'pointer', 'id': 'mouse', 'parameters': {'pointerType': 'mouse'}, 'actions': [{'type': 'pointerMove', 'x': int(x), 'y': int(y)}]}])
    def wheel(self, x, y, dy): self.act([{'type': 'wheel', 'id': 'wheel', 'actions': [{'type': 'scroll', 'x': int(x), 'y': int(y), 'deltaX': 0, 'deltaY': int(dy)}]}])
    def type(self, t):
        for c in t: self.key(c)
    def key(self, k, shift=False, alt=False, ctrl=False):
        v = KEYS[k][0] if k in KEYS else k; a = [{'type': 'keyDown', 'value': v}, {'type': 'keyUp', 'value': v}]
        if shift: a = [{'type': 'keyDown', 'value': '\ue008'}] + a + [{'type': 'keyUp', 'value': '\ue008'}]
        if alt: a = [{'type': 'keyDown', 'value': '\ue00a'}] + a + [{'type': 'keyUp', 'value': '\ue00a'}]
        if ctrl: a = [{'type': 'keyDown', 'value': '\ue009'}] + a + [{'type': 'keyUp', 'value': '\ue009'}]
        self.act([{'type': 'key', 'id': 'kb', 'actions': a}])
    def shot(self, p): self.b.shot(p)
    def close(self):
        if getattr(self, 'b', None): self.b.close()
        subprocess.run(['taskkill', '/F', '/T', '/PID', str(self.p.pid)], capture_output=True); time.sleep(0.5); gone(self.prof)
def gone(d):
    for _ in range(60):   # (2026-12-28, jbtn) on a busy PC a browser that ends holds its files longer than ten seconds
        shutil.rmtree(d, ignore_errors=True)
        if not os.path.exists(d): return
        time.sleep(0.5)
    print('  (left behind: %s)' % d, flush=True)
def open_browser(which, url, w=1364, h=860, motion=None):
    if which == 'firefox': return Firefox(url, w, h, () if motion is None else (('ui.prefersReducedMotion', '0' if motion else '1'),))
    return Edge(url, w, h, motion=motion)
