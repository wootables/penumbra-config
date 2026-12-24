r"""dashplus suite (2026-12-18): stat comparison, target and trend line, a Controls tile's questions, the open dashboards list, one headless-Edge page load per scenario of dashplus.html.

  py -3 run.py                     the live app
  py -3 run.py --app <dir>         a stage with js\, css\ (missing files come from the live app)
  py -3 run.py --only sort,gone    some scenarios
Positive control: the pre-fix files (git show 4f23707:js/penumbra_dashboard.js etc.) must go red in every scenario.
Exit code 1 when anything failed. The second half (dashboard.php's two failed reads) is php_check() below.
"""
import re
import argparse, html, os, re, shutil, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
from concurrent.futures import ThreadPoolExecutor
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
HERE = os.path.dirname(os.path.abspath(__file__))
EDGE = next(p for p in (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe') if os.path.exists(p))
SCEN = ['cmp', 'cmped', 'ask', 'asked']
ap = argparse.ArgumentParser(); ap.add_argument('--app', default=LIVE); ap.add_argument('--only', default='')
a = ap.parse_args()
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
w = pnbserve.watch(tempfile.mkdtemp(prefix='pnbdp_'))
def src(rel):
    p = os.path.join(a.app, rel)
    return p if os.path.exists(p) else os.path.join(LIVE, rel)
for rel, to in (('js/penumbra_dashboard.js', 'dash.js'), ('js/penumbra_tiles.js', 'penumbra_tiles.js'), ('js/penumbra_people.js', 'penumbra_people.js'),
                ('js/jquery-3.7.1.min.js', 'jquery-3.7.1.min.js'), ('js/chart-4.5.1.min.js', 'chart-4.5.1.min.js'), ('js/purify.min.js', 'purify.min.js'),
                ('css/penumbra_tiles.css', 'penumbra_tiles.css'), ('css/penumbra_dashboard.css', 'penumbra_dashboard.css')):
    shutil.copyfile(src(rel), os.path.join(w, to))
shutil.copyfile(os.path.join(HERE, 'dashplus.html'), os.path.join(w, 'dashplus.html'))
def one(sc):
    prof = os.path.join(w, 'p_' + sc)
    url = 'file:///' + w.replace('\\', '/') + '/dashplus.html?sc=' + sc
    out = os.path.join(w, sc + '.txt')
    with open(out, 'wb') as fh:
        p = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--allow-file-access-from-files', '--user-data-dir=' + prof,
                              '--virtual-time-budget=60000', '--window-size=1400,1000', '--dump-dom', url], stdout=fh, stderr=subprocess.DEVNULL)
        try: p.wait(90)
        except subprocess.TimeoutExpired: pnbserve.end(prof)
    m = re.search(r'RESULT(?:&gt;|>){2}(.*?)(?:&lt;|<){2}FIN', open(out, encoding='utf-8', errors='replace').read(), re.S)
    return sc, (html.unescape(m.group(1)).split(' ;; ') if m else ['FAIL ' + sc + ' gave no result'])
todo = [s for s in SCEN if not a.only or s in a.only.split(',')]
good = bad = 0
with ThreadPoolExecutor(4) as ex:
    for sc, res in ex.map(one, todo):
        f = [r for r in res if not r.startswith('PASS ')]
        good += len(res) - len(f); bad += len(f)
        print('%-10s %d pass, %d fail' % (sc, len(res) - len(f), len(f)))
        for r in f: print('   ' + r)
# ---- the server files, read as text: what is asked in which order
def text(rel):
    return open(os.path.join(a.app, rel), encoding='utf-8', errors='replace').read()
srv = []
def chk(name, cond): srv.append(('PASS ' if cond else 'FAIL ') + name)
if not a.only or 'server' in a.only.split(','):
    g = text('penumbra_discovery.php'); ra = text('report_auth.php'); d = text('dashboard.php'); m = text('manage_dashboard.php')
    body = re.search(r"function penumbraDashboardDiscoveryAllowed\(\$isAdmin\) \{\s*(.*?)\s*\}", g, re.S)
    chk('11 the dashboards list is open to everyone who can open a dashboard', body is not None and body.group(1).strip() == 'return true;')
    rb = re.search(r"function penumbraReportDiscoveryAllowed\(\$isAdmin\) \{\s*(.*?)\s*\}", g, re.S)
    chk('11 ...and the reports list is not', rb is not None and rb.group(1).strip() == 'return (bool)$isAdmin;')
    can = m.find("if (!dashCanView($row, $currentUserKey, $isAdmin, $user_ouc, $userGrants)) { continue; }"); vis = m.find("if (!dashListVisible($row, $isAdmin, $currentUserKey, $opened)) { continue; }")
    chk('11 the list still leaves out what the caller cannot open', 0 < can < vis)
    chk('12 a question\'s list, choices and kind go to the page', all(x in ra for x in ("array('af' => $p['autofill'])", "array('o' => $p['options'])", "array('t' => strtolower($p['type']))")))
    acc = ra.find("&& !checkAuthorization((string)$r['AUTHORIZED'], $userKey, $ouc)) continue;"); af = ra.find("array('af' => $p['autofill'])")
    chk('12 ...only of a report the caller can open', 0 < acc < af)
    chk('12 the page knows the questions when a Controls tile asks one', "($dashAsksOne || array_diff_key(array_change_key_case($_GET, CASE_LOWER), penumbraLinkOwnNames()))" in d and "$dashT->type === 'controls' && !empty($dashT->asks)" in d)
    f = [r for r in srv if not r.startswith('PASS ')]
    good += len(srv) - len(f); bad += len(f)
    print('%-10s %d pass, %d fail' % ('server', len(srv) - len(f), len(f)))
    for r in f: print('   ' + r)
print('TOTAL %d pass, %d fail   (%s)' % (good, bad, a.app))
pnbserve.end(w)
sys.exit(1 if bad else 0)
