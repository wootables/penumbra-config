# jfiles panel checks (2026-12-23, fsweep): the WHOLE js/penumbra_journal.js in index.php's own #journalLightbox, with main.css,
# penumbra_journal.css and main.js's file chip and failure words, over a fake server (client_panel_base.js), driven through its own buttons by
# client_panel_tests.js in headless Edge: what client.py's lifted part cannot show (the list's own requests, closing the panel, the focus,
# the layout). client.py runs it at its end when the app folder has index.php and the styles.
#   py -3 client_panel.py [--app <app dir>] [--keep]      (no --app: live)
import html, os, re, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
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
esc = lambda s: s.replace('</script', '<\\/script')
tests = lambda n: open(os.path.join(HERE, n), encoding='utf-8').read()
page = ('<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>' + rd(ST + '/css/main.css') + '</style><style>'
        + rd(ST + '/css/penumbra_journal.css') + '</style></head><body>' + panel + '<pre id="out" style="position:static;white-space:pre-wrap">running</pre>'
        + '<script>' + esc(rd(ST + '/js/jquery-3.7.1.min.js')) + '</script><script>' + esc(rd(ST + '/js/moment.min.js')) + '</script><script>' + esc(tests('client_panel_base.js')) + '</script>'
        + '<script>\n(function () {\nvar escapeHtml = window.escHtml, _pnbUiShown = function (el) { return !!(el && el.getClientRects().length); };\n' + esc(words) + '\n' + esc(chip) + '\n})();\n</script>'
        + '<script>' + esc(rd(ST + '/js/penumbra_journal.js')) + '</script><script>' + esc(tests('client_panel_tests.js')) + '</script></body></html>')
if '--page' in sys.argv:   # only write the page (mutants_fsweep_filestab.py runs several in one browser)
    open(sys.argv[sys.argv.index('--page') + 1], 'w', encoding='utf-8').write(page); sys.exit(0)
d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbfp_'))   # %TEMP%, removed below unless --keep
try:
    p = os.path.join(d, 'p.html')
    open(p, 'w', encoding='utf-8').write(page)
    r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + os.path.join(d, 'prof'), '--window-size=1364,900',
                        '--virtual-time-budget=240000', '--dump-dom', 'file:///' + p.replace('\\', '/')], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1500)
    o = r.stdout; i = o.find('<pre id="out"'); i = o.find('>', i) + 1 if i >= 0 else -1; j = o.find('</pre>', i)
    res = html.unescape(o[i:j]) if i > 0 and j > i else 'NO OUTPUT\n' + o[-800:] + '\n' + r.stderr[:500]
    print(res)
finally:
    pnbserve.end(d, keep='--keep' in sys.argv)
t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', res)
print('RESULT: ' + ('GREEN' if t and t.group(2) == '0' else 'RED'))
sys.exit(0 if t and t.group(2) == '0' else 1)
