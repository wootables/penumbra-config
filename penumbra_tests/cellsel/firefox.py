# cellsel in FIREFOX (2026-12-17, hssweep): the suite's own scenarios, headless, over a stdlib-like BiDi client, on the NEWEST
# %TEMP%\pnb_cs_* stage: run run.py --keep (any scenario) first. Firefox is what real_input.py and run.py (both Edge) cannot show.
#   py -3 firefox.py [scn,scn]   -> one line a scenario with its false checks; RESULT GREEN when only KNOWN ones are
# The stage is copied, its driver given a ClipboardEvent that carries the data (Firefox leaves a scripted one's out).
# KNOWN: a headless Firefox takes no focus (document.hasFocus() is false), so nothing that needs a focus event can be seen.
import glob, json, os, re, shutil, socket, subprocess, sys, tempfile, time, websocket
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # the test page's web server (_lib\README.md)
KNOWN = {'keys': {'tabInto'}, 'gkeys': {'gTabInto'}, 'pdrill': {'drillTabInto'}}
PROBES = {'gprobe', 'gnprobe', 'pprobe', 'pfprobe'}
SHIM = ("window.ClipboardEvent = function (type, o) { var e = new Event(type, { bubbles: !!(o && o.bubbles), cancelable: !!(o && o.cancelable) }); "
        "Object.defineProperty(e, 'clipboardData', { value: o && o.clipboardData }); return e; };\n")
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(HERE, 'run.py'), encoding='utf-8').read()
m = src[src.index('SCN = ['):]; pairs = re.findall(r"\('(\w+)', '([^']*)'\)", m[:m.index(']\n')]); EX = dict(pairs)
want = sys.argv[1].split(',') if len(sys.argv) > 1 else [a for a, b in pairs if a not in PROBES]
FF = r'C:\Program Files\Mozilla Firefox\firefox.exe'
if not os.path.exists(FF): raise SystemExit('no Firefox on this machine')
stage = sorted(glob.glob(os.path.join(os.environ['TEMP'], 'pnb_cs_*')), key=os.path.getmtime)[-1]
site = tempfile.mkdtemp(prefix='pnb_csff_'); prof = tempfile.mkdtemp(prefix='pnb_ff_')
for f in os.listdir(stage):
    p = os.path.join(stage, f)
    if os.path.isfile(p): shutil.copy(p, site)
open(os.path.join(site, 'driver.js'), 'w', encoding='utf-8', newline='').write(SHIM + open(os.path.join(HERE, 'driver.js'), encoding='utf-8', newline='').read())
open(os.path.join(prof, 'user.js'), 'w').write('user_pref("browser.shell.checkDefaultBrowser", false);\nuser_pref("datareporting.policy.dataSubmissionEnabled", false);\n'
    'user_pref("toolkit.telemetry.enabled", false);\nuser_pref("app.update.enabled", false);\nuser_pref("browser.cache.disk.enable", false);\n')
def fp():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
hp, dp = fp(), fp()
srv = pnbserve.start(hp, site)
ff = subprocess.Popen([FF, '--headless', '--no-remote', '--new-instance', '--profile', prof, '--remote-debugging-port', str(dp), '--width', '1500', '--height', '900', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
ws, n, good, bad = None, [0], 0, []
def call(method, p=None):
    n[0] += 1; mid = n[0]; ws.send(json.dumps({'id': mid, 'method': method, 'params': p or {}}))
    while True:
        r = json.loads(ws.recv())
        if r.get('id') == mid:
            if r.get('type') == 'error': raise RuntimeError('%s: %s %s' % (method, r.get('error'), (r.get('message') or '')[:300]))
            return r.get('result', {})
def ev(x):
    r = call('script.evaluate', {'expression': 'JSON.stringify(%s)' % x, 'target': {'context': ctx}, 'awaitPromise': True})
    if r.get('type') == 'exception': raise RuntimeError('page: ' + json.dumps(r.get('exceptionDetails'))[:400])
    v = r['result'].get('value'); return json.loads(v) if isinstance(v, str) else None
try:
    for _ in range(120):
        try: ws = websocket.create_connection('ws://127.0.0.1:%d/session' % dp, timeout=320, suppress_origin=True); break
        except Exception: time.sleep(0.5)
    if ws is None: raise SystemExit('Firefox did not answer')
    caps = call('session.new', {'capabilities': {}}); print('Firefox', caps.get('capabilities', {}).get('browserVersion'), 'on', stage, flush=True)
    ctx = call('browsingContext.getTree')['contexts'][0]['context']
    call('browsingContext.setViewport', {'context': ctx, 'viewport': {'width': 1500, 'height': 813}})
    for s in want:
        t0 = time.time(); r = None
        try:
            call('browsingContext.navigate', {'context': ctx, 'url': 'http://127.0.0.1:%d/harness.html?scn=%s%s' % (hp, s, EX.get(s, '')), 'wait': 'none'})
            while time.time() - t0 < 150:
                time.sleep(0.25)
                try:
                    if ev("!!window.__HCDONE && location.search.indexOf('scn=%s') > 0" % s): r = ev('window.__HCRESULT'); break
                except RuntimeError: pass
        except Exception as e: r = {'fatal': 'client: ' + str(e)[:200]}
        r = r or {'fatal': 'timeout'}; c = r.get('chk') or {}; off = [k for k, v in c.items() if not v]; new = [k for k in off if k not in KNOWN.get(s, ())]
        good += len(c) - len(off); bad += ['%s-%s' % (s, k) for k in new] + ([s + ' ' + r['fatal'][:120]] if r.get('fatal') else [])
        print('  %s  %-8s %3ds %2d checks%s%s' % ('FAIL' if new or r.get('fatal') else 'PASS', s, time.time() - t0, len(c), '  false: ' + ' '.join(off) if off else '', '  ' + r['fatal'][:120] if r.get('fatal') else ''),
              ('| ' + json.dumps(r.get('info'))[:260]) if new else '', flush=True)
finally:
    try: call('browser.close')
    except Exception: pass
    time.sleep(1)
    for p in (ff, srv):
        try: p.kill()
        except Exception: pass
    time.sleep(1); shutil.rmtree(prof, ignore_errors=True); shutil.rmtree(site, ignore_errors=True)
print('TOTAL pass=%d fail=%d  %s' % (good, len(bad), ' '.join(bad))); print('RESULT: ' + ('RED' if bad else 'GREEN'))
