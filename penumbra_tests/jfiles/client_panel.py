# jfiles panel checks (2026-12-23, fsweep): the WHOLE js/penumbra_journal.js in index.php's own #journalLightbox, with main.css,
# penumbra_journal.css and main.js's file chip and failure words, over a fake server (client_panel_base.js), driven through its own buttons by
# client_panel_tests.js in headless Edge: what client.py's lifted part cannot show (the list's own requests, closing the panel, the focus,
# the layout). client.py runs it at its end when the app folder has index.php and the styles.
# (2026-12-24, frows) ...and client_rows_tests.js after it: the rows, their menus, the views, with js/penumbra_a11y.js, the app's own keys for every menu.
# (2026-12-27, ftidy) ...and client_tidy_tests.js: the tabs and the toolbar pinned as the tab is scrolled, the list on paper, a download on its way and its Cancel.
# client_walk_tests.js, only when it is named: a reader who does anything in any order, and what must hold after every step.
#   py -3 client_panel.py [--app <app dir>] [--tests <one of the .js here>] [--keep]      (no --app: live)
import html, os, re, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve; sys.path.append(os.path.dirname(os.path.abspath(__file__))); import days_lift   # ends the browser and deletes its folder (_lib\README.md)
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # (fsweep) whatever it writes to
except Exception: pass
HERE = os.path.dirname(os.path.abspath(__file__))
EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
ST = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
def rd(p): return open(p, 'rb').read().replace(b'\x00', b'').decode('utf-8', 'replace').replace('\r\n', '\n')
idx, mj = rd(ST + '/index.php'), rd(ST + '/js/main.js')
def cut(s, a, b):
    i = s.index(a); return s[i:s.index(b, i)]
panel = re.sub(r'<\?php.*?\?>', '', cut(idx, '<div id="journalLightbox"', '<!-- ================== VERSION HISTORY (report editors)'), flags=re.S)
chip = cut(mj, '        // ---- Shared note-attachment chip + image hover preview ----', '        // Compact age for the one-line ledger rows ("8d")')
words = cut(mj, '        function journalFailText(xhr, fallback) {', '        // (2026-11-18) ...and the refusal')
zoom = cut(mj, '    window.pnbZoomOf = function (el) {', '    // jQuery UI sortable writes its drag helper')
tip = cut(mj, '    var _pnbTipKeyAt = 0;', "    // The function names' hover help (2026-10-22, fnpop)")   # (frows) the app's tooltip: on from tipsOn()
esc = lambda s: s.replace('</script', '<\\/script')
tests = lambda n: open(os.path.join(HERE, n), encoding='utf-8').read()
page = lambda name: ('<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>' + rd(ST + '/css/jquery-ui.css') + '</style><style>' + rd(ST + '/css/main.css') + '</style><style>'
        + rd(ST + '/css/density.css') + '</style><style>' + rd(ST + '/css/penumbra_journal.css') + '</style></head><body>' + panel + '<pre id="out" style="position:static;white-space:pre-wrap">running</pre>'
        + '<script>' + esc(rd(ST + '/js/jquery-3.7.1.min.js')) + '</script><script>' + esc(rd(ST + '/js/moment.min.js')) + '</script><script>' + esc(rd(ST + '/js/jquery-ui.min.js')) + '</script>'
        + '<script>window._pnbSingleKeyTip = function (el, t) { return t; }; window.tipsOn = function () {\n' + esc(tip) + '\n};\n' + esc(zoom) + '</script><script>' + esc(tests('client_panel_base.js')) + '</script><script>' + esc(days_lift.script(ST)) + '</script>'
        + '<script>\n(function () {\nvar escapeHtml = window.escHtml, _pnbUiShown = function (el) { return !!(el && el.getClientRects().length); };\n' + esc(words) + '\n' + esc(chip) + '\n})();\n</script>'
        + '<script>' + esc(rd(ST + '/js/penumbra_a11y.js')) + '</script><script>' + esc(rd(ST + '/js/penumbra_journal.js')) + '</script><script>' + esc(tests(name)) + '</script></body></html>')
WHICH = [os.path.basename(sys.argv[sys.argv.index('--tests') + 1])] if '--tests' in sys.argv else ['client_panel_tests.js', 'client_rows_tests.js', 'client_days_tests.js', 'client_tidy_tests.js', 'client_nofiles_tests.js']
if '--page' in sys.argv:   # only write the page (mutants_fsweep_filestab.py runs several in one browser)
    open(sys.argv[sys.argv.index('--page') + 1], 'w', encoding='utf-8').write(page(WHICH[0])); sys.exit(0)
def run(name):
    d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbfp_'))   # %TEMP%, removed below unless --keep
    try:
        p = os.path.join(d, 'p.html')
        open(p, 'w', encoding='utf-8').write(page(name))
        r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + os.path.join(d, 'prof'), '--window-size=1364,900',
                            '--virtual-time-budget=240000', '--dump-dom', 'file:///' + p.replace('\\', '/')], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1500)
        o = r.stdout; i = o.find('<pre id="out"'); i = o.find('>', i) + 1 if i >= 0 else -1; j = o.find('</pre>', i)
        res = html.unescape(o[i:j]) if i > 0 and j > i else 'NO OUTPUT\n' + o[-800:] + '\n' + r.stderr[:500]
    finally:
        pnbserve.end(d, keep='--keep' in sys.argv)
    return res
OUT = [run(n) for n in WHICH]
n = [re.search(r'TOTAL pass=(\d+) fail=(\d+)', x) for x in OUT]   # one total for both, red too when one gave none
print(re.sub(r'(?m)^TOTAL .*\n?', '', '\n'.join(OUT)).strip())
print('TOTAL pass=%d fail=%d' % tuple(sum(int(x.group(k)) for x in n) for k in (1, 2)) if all(n) else 'NO TOTAL of one of the pages')
good = all(n) and not any(int(x.group(2)) for x in n)
print('RESULT: ' + ('GREEN' if good else 'RED'))
sys.exit(0 if good else 1)
