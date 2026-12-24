r"""dashfix suite (2026-12-17): the 20 dashboard fixes, one headless-Edge page load per scenario of dashfix3.html.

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
SCEN = ['addr', 'nodata', 'agg', 'cols', 'ctl', 'apply', 'apply2', 'pills']
ap = argparse.ArgumentParser(); ap.add_argument('--app', default=LIVE); ap.add_argument('--only', default='')
a = ap.parse_args()
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
w = pnbserve.watch(tempfile.mkdtemp(prefix='pnbd3_'))
def src(rel):
    p = os.path.join(a.app, rel)
    return p if os.path.exists(p) else os.path.join(LIVE, rel)
for rel, to in (('js/penumbra_dashboard.js', 'dash.js'), ('js/penumbra_tiles.js', 'penumbra_tiles.js'), ('js/penumbra_people.js', 'penumbra_people.js'),
                ('js/jquery-3.7.1.min.js', 'jquery-3.7.1.min.js'), ('js/chart-4.5.1.min.js', 'chart-4.5.1.min.js'), ('js/purify.min.js', 'purify.min.js'),
                ('css/penumbra_tiles.css', 'penumbra_tiles.css'), ('css/penumbra_dashboard.css', 'penumbra_dashboard.css')):
    shutil.copyfile(src(rel), os.path.join(w, to))
shutil.copyfile(os.path.join(HERE, 'dashfix3.html'), os.path.join(w, 'dashfix3.html'))
def one(sc):
    prof = os.path.join(w, 'p_' + sc)
    url = 'file:///' + w.replace('\\', '/') + '/dashfix3.html?sc=' + sc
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
    m = text('manage_dashboard.php'); d = text('dashboard.php'); j = text(os.path.join('js', 'penumbra_dashboard.js'))
    gate = m.find("'reason' => 'no_report_grant'"); twin = m.find("if ($dashCaseTwin !== '') {")
    chk('6 the create gate is asked before the letter-case twin', gate > 0 and twin > gate)
    chk('6 ...and the twin answer is still given', m.count("'case_twin' => $dashCaseTwin") == 1)
    copy = m.find("$dashDelRow = logPenumbraAudit(null, 'DASH_DELETE'"); stop = m.find("Not deleted: a copy of the dashboard could not be written"); tags = m.find('[Dashboard deleted]')
    chk('5 a delete writes its tag rows after its copy is safe', 0 < copy < stop < tags)
    chk('5 ...and before the row itself goes', tags < m.find('DELETE FROM PENUMBRA_DASHBOARDS', copy) or m.find('DELETE FROM PENUMBRA_DASHBOARDS', copy) == -1)
    chk('4 the kiosk-hop lookup escapes _ and %', "LIKE :kd ESCAPE '\\\\'" in m and "addcslashes(json_encode((string)$row['SHORT_ID']), '\\\\%_')" in m)
    hexf = 'JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT); ?>'
    chk('10 shortId is written with the HEX flags', 'shortId: <?php echo json_encode($short_id, ' + hexf in d)
    chk('10 ...and so are the three beside it', all(('json_encode($' + n + ', ' + hexf) in d for n in ('currentUserKey', 'grantPatterns', 'heldTags')))
    chk('3 a data tile drops an answer from before a kiosk hop', "owns the tile now." in j and re.search(r"owns the tile now\.[^\n]*\n\s*if \(_rGen !== _dashGen \|\| _tileRenderTok\[tile\.id\] !== _tok\) \{ return; \}", j) is not None)
    f = [r for r in srv if not r.startswith('PASS ')]
    good += len(srv) - len(f); bad += len(f)
    print('%-10s %d pass, %d fail' % ('server', len(srv) - len(f), len(f)))
    for r in f: print('   ' + r)
print('TOTAL %d pass, %d fail   (%s)' % (good, bad, a.app))
pnbserve.end(w)
sys.exit(1 if bad else 0)
