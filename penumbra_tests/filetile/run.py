r"""filetile suite (2026-12-17): dashboard tiles that read an uploaded file, one headless-Edge page load per scenario of
filetile.html, then the server's rules (srv_check.php: manage_dashboard.php's pure functions with stand-ins).

  py -3 run.py                     the live app
  py -3 run.py --app <dir>         a stage with js\, css\, manage_dashboard.php, manage_imports.php (missing files come from the live app)
  py -3 run.py --only view,upload  some scenarios
Positive control: the files of b4e326d (before file tiles) must go red in every scenario.
Exit code 1 when anything failed.
"""
import argparse, html, os, re, shutil, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
from concurrent.futures import ThreadPoolExecutor
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
HERE = os.path.dirname(os.path.abspath(__file__))
EDGE = next(p for p in (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe') if os.path.exists(p))
SCEN = ['view', 'filter', 'editor', 'upload', 'replace', 'noperm']
ap = argparse.ArgumentParser(); ap.add_argument('--app', default=LIVE); ap.add_argument('--only', default='')
a = ap.parse_args()
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
w = pnbserve.watch(tempfile.mkdtemp(prefix='pnbft_'))
def src(rel):
    p = os.path.join(a.app, rel)
    return p if os.path.exists(p) else os.path.join(LIVE, rel)
for rel, to in (('js/penumbra_dashboard.js', 'dash.js'), ('js/penumbra_tiles.js', 'penumbra_tiles.js'), ('js/penumbra_people.js', 'penumbra_people.js'),
                ('js/jquery-3.7.1.min.js', 'jquery-3.7.1.min.js'), ('js/chart-4.5.1.min.js', 'chart-4.5.1.min.js'), ('js/purify.min.js', 'purify.min.js'),
                ('css/penumbra_tiles.css', 'penumbra_tiles.css'), ('css/penumbra_dashboard.css', 'penumbra_dashboard.css')):
    shutil.copyfile(src(rel), os.path.join(w, to))
shutil.copyfile(os.path.join(HERE, 'filetile.html'), os.path.join(w, 'filetile.html'))
def one(sc):
    prof = os.path.join(w, 'p_' + sc)
    url = 'file:///' + w.replace('\\', '/') + '/filetile.html?sc=' + sc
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
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
if not a.only:
    pr = subprocess.run([PHP, '-n', os.path.join(HERE, 'srv_check.php'), src('manage_dashboard.php'), src('penumbra_search.php'), src('manage_imports.php')], capture_output=True, text=True)
    lines = [l for l in pr.stderr.splitlines() if l.startswith(('PASS ', 'FAIL '))]
    f = [l for l in lines if l.startswith('FAIL ')] or ([] if lines else ['FAIL srv gave no result: ' + (pr.stdout + pr.stderr)[:300]])
    good += len(lines) - len([l for l in lines if l.startswith('FAIL ')]); bad += len(f)
    print('%-10s %d pass, %d fail' % ('server', len(lines) - len(f), len(f)))
    for r in f: print('   ' + r)
print('TOTAL %d pass, %d fail   (%s)' % (good, bad, a.app))
pnbserve.end(w)
sys.exit(1 if bad else 0)
