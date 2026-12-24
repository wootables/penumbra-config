# "Run anyway" on the Health page (2026-12-23, fsweep): the Maintenance card's rows as health.php draws them (client_anyway_card.php) and the page's
# own script for its buttons, in headless Edge, driven by client_anyway_tests.js against a fake fetch: the button asks once more, sends once, takes its
# question back when the reader goes elsewhere, works where a pressed button loses the focus (Safari), and says a refusal.
#   py -3 client_anyway.py [--app <app dir>] [--css <main.css>] [--keep] [--shot <file.png> [theme]]     (no --app: live)
import html, json, os, re, shutil, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # the rows have an arrow
except Exception: pass
HERE = os.path.dirname(os.path.abspath(__file__))
EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
PHP = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/php.exe'
APP = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
CSS = sys.argv[sys.argv.index('--css') + 1] if '--css' in sys.argv else os.path.join(APP, 'css', 'main.css')
SHOT = sys.argv[sys.argv.index('--shot') + 1] if '--shot' in sys.argv else ''
THEME = (sys.argv[sys.argv.index('--shot') + 2] if '--shot' in sys.argv and len(sys.argv) > sys.argv.index('--shot') + 2 and not sys.argv[sys.argv.index('--shot') + 2].startswith('--') else '')
print('app: ' + APP)
def red(why): print('FAIL E-setup  ' + why); print('RESULT: RED'); sys.exit(1)
r = subprocess.run([PHP, '-n', os.path.join(HERE, 'client_anyway_card.php'), APP], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120)
try: card = json.loads(r.stdout)
except ValueError: red('client_anyway_card.php: ' + r.stdout[:400] + r.stderr[:400])
hp = open(os.path.join(APP, 'health.php'), encoding='utf-8').read().replace('\r\n', '\n')
def part(a, b):
    i = hp.find(a); j = hp.find(b, i + 1)
    if i < 0 or j < 0: red('not in health.php: ' + a)
    return hp[i:j]
script = part('/* CARD ACTIONS (2026-09-12)', '/* FOLDS, JUMPS AND SHOW-MORE')
tests = open(os.path.join(HERE, 'client_anyway_tests.js'), encoding='utf-8').read()
safe = lambda s: s.replace('</script', '<\\/script')
d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbany_'))   # %TEMP%, removed below (with the Edge profile) unless --keep
try:
    shutil.copyfile(CSS, os.path.join(d, 'main.css'))
    page = ('<!DOCTYPE html><html><head><meta charset="utf-8"><link rel="stylesheet" href="main.css"></head><body class="pnb-adm ' + THEME + '" style="padding:20px;width:1180px">'
            '<div class="pnb-hub-col" id="pnbHubLeft"><div class="pnb-adm-card" id="pnbCardMaint"><h2>Maintenance</h2><div id="rows">' + card['card'] + '</div></div></div><button type="button" id="other">elsewhere</button><p id="plain">text</p>'
            + ('' if SHOT else '<pre id="out">running</pre><script>\nvar SAID = [], WAITS = ' + safe(json.dumps(card['waits'])) + ', CARD = ' + safe(json.dumps(card['card'])) + ';\nfunction pnbSay(t) { SAID.push(t); }\n</script><script>\n' + safe(script)
               + '\n</script><script>\n' + safe(tests) + '\n</script>') + '</body></html>')
    p = os.path.join(d, 'any.html'); open(p, 'w', encoding='utf-8').write(page)
    cmd = [EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + os.path.join(d, 'prof'), '--window-size=1260,620']
    rr = subprocess.run(cmd + (['--hide-scrollbars', '--screenshot=' + os.path.abspath(SHOT)] if SHOT else ['--virtual-time-budget=60000', '--dump-dom']) + ['file:///' + p.replace('\\', '/')],
                        capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1500)
    if SHOT: print('picture: ' + SHOT if os.path.isfile(SHOT) else 'no picture: ' + rr.stderr[-300:]); sys.exit(0)
    o = rr.stdout; a, b = o.find('<pre id="out">'), o.find('</pre>', o.find('<pre id="out">'))
    res = html.unescape(o[a + 14:b]) if a >= 0 and b > a else ('NO OUTPUT\n' + o[-800:] + '\n' + rr.stderr[:500])
    print(res)
finally:
    pnbserve.end(d, keep='--keep' in sys.argv)
t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', res)
good = bool(t) and t.group(2) == '0' and int(t.group(1)) > 0
print('RESULT: ' + ('GREEN' if good else 'RED'))
sys.exit(0 if good else 1)
