# fhealth page check (2026-12-21): the File storage card's charts on the Health page - the card drawn by the app's own
# pnb_fh_card from a made-up component (client_fh_card.php), styled by the app's main.css, driven in headless Edge by the
# ONE delegated script health.php carries for them (client_fh_tests.js): hover, the nearest point, the tip kept inside its
# chart, the keys, Escape, the columns' own bar, a card swapped in by a refresh (no script run), the colours, no motion.
#   py -3 client_fh.py [--app <app dir: health.php, penumbra_files_health.php>] [--css <main.css>] [--keep]   (no --app: live;
#   no --css: the app's css/main.css)
import json, os, re, shutil, subprocess, sys, tempfile, html
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # (fsweep) whatever it writes to
except Exception: pass
HERE = os.path.dirname(os.path.abspath(__file__))
EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
PHP = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/php.exe'
APP = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
CSS = sys.argv[sys.argv.index('--css') + 1] if '--css' in sys.argv else os.path.join(APP, 'css', 'main.css')
print('app: ' + APP)
def red(m): print(m); print('RESULT: RED'); sys.exit(1)
r = subprocess.run([PHP, '-n', os.path.join(HERE, 'client_fh_card.php'), APP], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120)
try: cards = json.loads(r.stdout)
except ValueError: red('client_fh_card.php: ' + r.stdout[:400] + r.stderr[:400])
hp = open(os.path.join(APP, 'health.php'), encoding='utf-8').read().replace('\r\n', '\n')
i = hp.find('/* FILE STORAGE CHARTS'); j = hp.find('/* WINDOW PICKER', i)
if i < 0 or j < 0: red('the chart script is not in health.php')
script = hp[i:j]
tests = open(os.path.join(HERE, 'client_fh_tests.js'), encoding='utf-8').read()
theme = (':root { --brand-primary: #cc0000; --brand-text: #990000; --bg-surface: #ffffff; --bg-surface-alt: #f4f4f4; --text-main: #222222;'
         ' --text-muted: #666666; --border-color: #dddddd; --accent-warning: #8f6c00; --accent-success: #1a7f37; --accent-danger: #cc0000; }'
         ' body { margin: 0; padding: 20px; width: 1100px; background: var(--bg-surface); }')
d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbfh_'))   # %TEMP%, removed below (with the Edge profile) unless --keep
try:
    shutil.copyfile(CSS, os.path.join(d, 'main.css'))
    page = ('<!DOCTYPE html><html><head><meta charset="utf-8"><link rel="stylesheet" href="main.css"><style>' + theme + '</style></head>'
            '<body class="pnb-adm"><div class="pnb-hub-grid" id="fhGrid" style="grid-template-columns: 504px"><div class="pnb-hub-col" id="pnbHubLeft">' + cards['card'] + '</div></div>'
            '<pre id="out">running</pre>'
            '<script>\n' + script.replace('</script', '<\\/script') + '\n</script>'
            '<script>\nvar THEMES = ' + json.dumps(sorted(set(re.findall(r'body\.(theme-[a-z0-9-]+)', open(CSS, encoding='utf-8').read())))) + ';\nvar CARD2 = ' + json.dumps(cards['card2']).replace('</', '<\\/') + ', N1 = ' + str(cards['n1']) + ', N2 = ' + str(cards['n2']) + ';\n'
            + tests + '\n</script></body></html>')
    p = os.path.join(d, 'fh.html')
    open(p, 'w', encoding='utf-8').write(page)
    rr = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + os.path.join(d, 'prof'),
                         '--window-size=1200,1400', '--virtual-time-budget=20000', '--dump-dom', 'file:///' + p.replace('\\', '/')],
                        capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1500)
    o = rr.stdout; a, b = o.find('<pre id="out">'), o.find('</pre>', o.find('<pre id="out">'))
    res = html.unescape(o[a + 14:b]) if a >= 0 and b > a else ('NO OUTPUT\n' + o[-800:] + '\n' + rr.stderr[:500])
    print(res)
finally:
    pnbserve.end(d, keep='--keep' in sys.argv)
t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', res)
good = bool(t) and t.group(2) == '0' and int(t.group(1)) > 0
print('RESULT: ' + ('GREEN' if good else 'RED'))
sys.exit(0 if good else 1)
