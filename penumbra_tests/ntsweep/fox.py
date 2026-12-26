# Runs one of ntsweep's page parts in the installed Firefox:  py -3 fox.py <pagerun*.py> <its arguments>   (full paths). It did for
# mutants_page.py, and for privnote's and sharednote's run.py (--app DIR --scn a,b [--mutant NAME]), as well.
# The part talks to Edge over the DevTools protocol; this stands between them: Edge is not started, a headless Firefox is, and each DevTools call is put in
# WebDriver BiDi's words. Nothing of the part is changed.
import base64, io, json, os, runpy, socket, subprocess, sys, tempfile, threading, time, urllib.request
import websocket
EXE = r'C:\Program Files\Mozilla Firefox\firefox.exe'
PREFS = {'network.proxy.type': 1, 'network.proxy.http': '127.0.0.1', 'network.proxy.http_port': 9, 'network.proxy.ssl': '127.0.0.1', 'network.proxy.ssl_port': 9, 'network.proxy.no_proxies_on': 'localhost, 127.0.0.1',
         'network.proxy.allow_hijacking_localhost': False, 'app.update.auto': False, 'app.update.enabled': False, 'app.update.disabledForTesting': True, 'browser.shell.checkDefaultBrowser': False,
         'datareporting.policy.dataSubmissionEnabled': False, 'toolkit.telemetry.enabled': False, 'toolkit.telemetry.server': 'data:,', 'network.captive-portal-service.enabled': False, 'network.connectivity-service.enabled': False,
         'browser.safebrowsing.malware.enabled': False, 'browser.safebrowsing.phishing.enabled': False, 'browser.safebrowsing.downloads.enabled': False, 'services.settings.server': 'data:,#remote-settings-dummy/v1',
         'extensions.update.enabled': False, 'extensions.getAddons.cache.enabled': False, 'browser.startup.homepage': 'about:blank', 'browser.startup.page': 0, 'startup.homepage_welcome_url': 'about:blank',
         'browser.aboutwelcome.enabled': False, 'browser.newtabpage.enabled': False, 'network.dns.disablePrefetch': True, 'network.prefetch-next': False, 'signon.rememberSignons': False, 'remote.prefs.recommended': True,
         'focusmanager.testmode': True, 'ui.prefersReducedMotion': 0, 'intl.accept_languages': 'en-US', 'browser.cache.disk.enable': False, 'browser.cache.memory.enable': False, 'browser.sessionhistory.max_total_viewers': 0,
         'dom.disable_beforeunload': True, 'dom.min_background_timeout_value': 4, 'dom.timeout.enable_budget_timer_throttling': False}
KEYS = {'Tab': '\uE004', 'Enter': '\uE007', 'Escape': '\uE00C', 'ArrowDown': '\uE015', 'ArrowUp': '\uE013', 'ArrowRight': '\uE014', 'ArrowLeft': '\uE012', 'Backspace': '\uE003', 'Delete': '\uE017', 'Home': '\uE011', 'End': '\uE010',
        'PageDown': '\uE00F', 'PageUp': '\uE00E', 'Shift': '\uE008', 'Control': '\uE009', 'Alt': '\uE00A', ' ': ' '}
KEYS.update({'F%d' % i: chr(0xE030 + i) for i in range(1, 13)})
MODS = [(1, '\uE00A'), (2, '\uE009'), (8, '\uE008')]
P0, U0, W0 = subprocess.Popen, urllib.request.urlopen, websocket.create_connection
FOX = [None]
class Fox:
    pid = 0
    def __init__(self):
        self.prof = tempfile.mkdtemp(prefix='pnb_foxnt_'); open(os.path.join(self.prof, 'user.js'), 'w').write(''.join('user_pref(%s, %s);\n' % (json.dumps(k), json.dumps(v)) for k, v in PREFS.items()))
        s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close(); self.n = 0; self.lock = threading.RLock()
        self.p = P0([EXE, '--headless', '--no-remote', '--new-instance', '--profile', self.prof, '--remote-debugging-port', str(port), '--width', '1500', '--height', '900', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                    env=dict(os.environ, MOZ_CRASHREPORTER_DISABLE='1', MOZ_DISABLE_AUTO_SAFE_MODE='1'), creationflags=getattr(subprocess, 'BELOW_NORMAL_PRIORITY_CLASS', 0))
        self.pid = self.p.pid
        for _ in range(240):
            try: self.ws = W0('ws://127.0.0.1:%d/session' % port, timeout=120, suppress_origin=True); break
            except Exception: time.sleep(0.25)
        else: raise SystemExit('Firefox did not start')
        print('Firefox ' + self.call('session.new', {'capabilities': {'alwaysMatch': {'unhandledPromptBehavior': {'default': 'accept'}}}})['capabilities'].get('browserVersion', '?'), flush=True)
    def call(self, m, p):
        with self.lock:
            self.n += 1; i = self.n; self.ws.send(json.dumps({'id': i, 'method': m, 'params': p}))
            while True:
                r = json.loads(self.ws.recv())
                if r.get('id') == i:
                    if r.get('type') == 'error': raise RuntimeError(m + ': ' + r.get('error', '') + ' ' + r.get('message', '')[:300])
                    return r['result']
    def kill(self):
        import shutil
        try: self.call('session.end', {}); self.ws.close()
        except Exception: pass
        subprocess.run(['taskkill', '/F', '/T', '/PID', str(self.p.pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try: self.p.wait(15)
        except Exception: pass
        time.sleep(1); shutil.rmtree(self.prof, ignore_errors=True)
    terminate = kill
    def wait(self, t=None): return self.p.wait(t)
    def poll(self): return self.p.poll()
class Tab:   # what websocket.create_connection gives back for a tab: DevTools in, BiDi out
    def __init__(self, ctx): self.ctx = ctx; self.out = []; self.at = (0, 0)
    def send(self, t):
        q = json.loads(t); f, c, m, p = FOX[0], self.ctx, q['method'], q['params']; r = {}
        try:
            if m == 'Page.navigate': f.call('browsingContext.navigate', {'context': c, 'url': p['url'], 'wait': 'none'})
            elif m == 'Page.bringToFront': f.call('browsingContext.activate', {'context': c})
            elif m == 'Page.captureScreenshot': r = {'data': f.call('browsingContext.captureScreenshot', {'context': c})['data']}
            elif m == 'Emulation.setDeviceMetricsOverride': f.call('browsingContext.setViewport', {'context': c, 'viewport': {'width': p['width'], 'height': p['height']}, 'devicePixelRatio': 1})
            elif m == 'Runtime.evaluate':
                x = f.call('script.evaluate', {'expression': p['expression'], 'target': {'context': c}, 'awaitPromise': bool(p.get('awaitPromise'))})
                r = {'exceptionDetails': x.get('exceptionDetails')} if x.get('type') == 'exception' else {'result': {'value': x['result'].get('value')}}
            elif m == 'Input.insertText': f.call('input.performActions', {'context': c, 'actions': [{'type': 'key', 'id': 'k', 'actions': [a for ch in p['text'] for a in ({'type': 'keyDown', 'value': ch}, {'type': 'keyUp', 'value': ch})]}]})
            elif m == 'Input.dispatchKeyEvent':
                v = KEYS.get(p.get('key'), p.get('key') or p.get('text') or ''); mods = [k for bit, k in MODS if p.get('modifiers', 0) & bit]
                if v and p['type'] != 'char':
                    f.call('input.performActions', {'context': c, 'actions': [{'type': 'key', 'id': 'k', 'actions': [{'type': 'keyUp', 'value': v}] + [{'type': 'keyUp', 'value': k} for k in reversed(mods)] if p['type'] == 'keyUp' else [{'type': 'keyDown', 'value': k} for k in mods] + [{'type': 'keyDown', 'value': v}]}]})
            elif m == 'Input.dispatchMouseEvent':
                x, y = int(round(p['x'])), int(round(p['y']))
                if p['type'] == 'mouseWheel': f.call('input.performActions', {'context': c, 'actions': [{'type': 'wheel', 'id': 'w', 'actions': [{'type': 'scroll', 'x': x, 'y': y, 'deltaX': int(p.get('deltaX', 0)), 'deltaY': int(p.get('deltaY', 0))}]}]})
                else:
                    b = {'left': 0, 'middle': 1, 'right': 2}.get(p.get('button', 'left'), 0); acts = [{'type': 'pointerMove', 'x': x, 'y': y}] if p['type'] == 'mouseMoved' or self.at != (x, y) else []
                    self.at = (x, y)
                    if p['type'] != 'mouseMoved': acts.append({'type': 'pointerDown' if p['type'] == 'mousePressed' else 'pointerUp', 'button': b})
                    f.call('input.performActions', {'context': c, 'actions': [{'type': 'pointer', 'id': 'm', 'actions': acts}]})
            elif m == 'Input.dispatchTouchEvent':
                pts = p.get('touchPoints') or []; acts = []
                if pts: acts.append({'type': 'pointerMove', 'x': int(pts[0]['x']), 'y': int(pts[0]['y'])})
                if p['type'] in ('touchStart', 'touchEnd'): acts.append({'type': 'pointerDown' if p['type'] == 'touchStart' else 'pointerUp', 'button': 0})
                if acts: f.call('input.performActions', {'context': c, 'actions': [{'type': 'pointer', 'id': 't', 'parameters': {'pointerType': 'touch'}, 'actions': acts}]})
        except RuntimeError as e:
            print('   (fox: %s: %s)' % (m, str(e)[:200]), flush=True); r = {'exceptionDetails': {'text': str(e)}} if m == 'Runtime.evaluate' else {'errorText': str(e)[:200]} if m == 'Page.navigate' else {}
        self.out.append(json.dumps({'id': q['id'], 'result': r}))
    def recv(self): return self.out.pop(0)
    def close(self): pass
    def settimeout(self, t): pass
def popen(args, *a, **k):
    if isinstance(args, (list, tuple)) and str(args[0]).lower().endswith('msedge.exe'):
        FOX[0] = Fox(); return FOX[0]
    return P0(args, *a, **k)
def urlopen(u, *a, **k):
    s = u.full_url if hasattr(u, 'full_url') else str(u); i = s.find('/json/')
    if i < 0 or FOX[0] is None: return U0(u, *a, **k)
    p = s[i:]; r = {}
    if p.startswith('/json/new'):
        c = FOX[0].call('browsingContext.create', {'type': 'tab'})['context']; FOX[0].call('browsingContext.setViewport', {'context': c, 'viewport': {'width': 1500, 'height': 900}, 'devicePixelRatio': 1}); FOX[0].call('browsingContext.activate', {'context': c})
        r = {'id': c, 'webSocketDebuggerUrl': 'fox:' + c}
    elif p.startswith('/json/close/'):
        try: FOX[0].call('browsingContext.close', {'context': p[12:]})
        except RuntimeError: pass
    return io.BytesIO(json.dumps(r).encode())
def connect(u, *a, **k): return Tab(u[4:]) if str(u).startswith('fox:') else W0(u, *a, **k)
subprocess.Popen = popen; urllib.request.urlopen = urlopen; websocket.create_connection = connect
if __name__ == '__main__':
    sys.argv = sys.argv[1:]; sys.path.insert(0, os.path.dirname(os.path.abspath(sys.argv[0])))
    try: runpy.run_path(sys.argv[0], run_name='__main__')
    finally:
        if FOX[0] and FOX[0].p.poll() is None: FOX[0].kill()
