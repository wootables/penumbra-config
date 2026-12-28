# (2026-12-26, addfiles) "Add files" on the journal's Files tab: files put on the report, or on a row of it, straight from the tab. The WHOLE
# js/penumbra_journal.js in index.php's own #journalLightbox, as client_panel.py has it, but with main.js's own journal code beside it instead of stubs - the
# note field and its people, the upload bar, journalSend, dropping and pasting, the types and dates of a file, Private - and its own row finder
# (rows_lift.py: Penumbra.journalRows), over the fake server of client_panel_base.js, in headless Edge.
#   client_addrows_tests.js   the row finder: what a word finds, a file named after a row, what a row is sent with, when none can be picked
#   client_add_tests.js       the form: the tab, picking and dropping files, the row, the note and its people, what goes for all, closing and opening
#   client_addsend_tests.js   the sending: what goes out, one after another, what stops it, what is said at the end
#   client_addsafe_tests.js   what must never go wrong: a private file out for everyone, a type or day nobody picked; large files, words in sight, pasting
#   client_addlost_tests.js   a file whose post got no answer: not there twice, not taken for another, not called missing
#   client_addwalk_tests.js   a reader who does anything in any order, with books kept of every file (a red one names its seed: window.SEED = <n> replays it)
# (client_add_base.js: what the last five share, the fake server's answer to 'add' too; client_addsafe_base.js: what safe and lost share.)
#   py -3 client_add.py [--app <app dir>] [--tests <one of the six>] [--keep] [--page <file>: only writes the page]      (no --app: live)
import concurrent.futures as cf, html, os, re, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve; sys.path.append(os.path.dirname(os.path.abspath(__file__))); import days_lift, rows_lift   # pnbserve: ends the browser and deletes its folder (_lib\README.md)
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception: pass
HERE = os.path.dirname(os.path.abspath(__file__))
EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
ST = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
def rd(p): return open(p, 'rb').read().replace(b'\x00', b'').decode('utf-8', 'replace').replace('\r\n', '\n')
def cut(s, a, b, after=''):
    i = s.find(a, max(0, s.find(after))) if s.find(after) >= 0 else -1; j = s.find(b, i) if i >= 0 else -1
    if j < 0: print('RESULT: RED (no "%s" ... "%s" in the app)' % (a.strip()[:70], b.strip()[:70])); sys.exit(1)
    return s[i:j]
esc = lambda s: s.replace('</script', '<\\/script')
tests = lambda n: open(os.path.join(HERE, n), encoding='utf-8').read()
# what main.js's journal code asks of the rest of main.js
PRE = r'''(function () {
var show_text = window.show_text, KEY_DIRTY_TIP = '', KEY_SEP = '\u241F', escapeHtml = window.escHtml, _pnbUiShown = function (el) { return !!(el && el.getClientRects().length); };
function jReportId() { return window.Penumbra.journalReportId; } function keyCols() { return ['ID']; } function keyDirty() { return false; } function keyOnlyPasted() { return false; }
function _pnbKeyText(s) { return s; } function scheduleApply() { } function schedulePivotPaint() { } function refreshJournalDerivedViews() { }
function refreshCardNotes() { } function rowNotesActive() { return true; }
function rowNotesOf(k) { return (window._penumbraRowNotes || {})[k] || []; }
function noteStoreName(kind) { return kind === 'pivot' ? '_penumbraPivotNotes' : (kind === 'chart' ? '_penumbraChartNotes' : '_penumbraRowNotes'); }
function toggleColumnsList() { return []; } function rowKeyBlank() { return false; } function cardMentionWarn() { } function journalOnForEnc() { }
'''
def page(name):
    idx, mj = rd(ST + '/index.php'), rd(ST + '/js/main.js')
    panel = re.sub(r'<\?php.*?\?>', '', cut(idx, '<div id="journalLightbox"', '<!-- ================== VERSION HISTORY (report editors)'), flags=re.S)
    zoom = cut(mj, '    window.pnbZoomOf = function (el) {', '    // jQuery UI sortable writes its drag helper')
    words = cut(mj, '        function journalFailText(xhr, fallback) {', '        // (2026-11-18) ...and the refusal')
    i = mj.find('window.Penumbra.journalInlineNotes = {')
    block = mj[mj.index('        // Wrap http(s) URLs in the ALREADY-ESCAPED note html.'):mj.index('        window.Penumbra = window.Penumbra || {};', i)]
    css = ''.join('<style>' + rd(ST + '/css/' + c) + '</style>' for c in ('jquery-ui.css', 'main.css', 'penumbra_people.css', 'density.css', 'penumbra_journal.css'))
    js = lambda *fs: ''.join('<script>' + esc(rd(ST + '/js/' + f)) + '</script>' for f in fs)
    return ('<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">' + css + '</head><body>' + panel + '<pre id="out" style="position:static;white-space:pre-wrap">running</pre>'
        + js('jquery-3.7.1.min.js', 'moment.min.js', 'jquery-ui.min.js') + '<script>window._pnbSingleKeyTip = function (el, t) { return t; };\n' + esc(zoom) + '</script><script>' + esc(tests('client_panel_base.js')) + '</script><script>' + esc(days_lift.script(ST)) + '</script>'
        + '<script>\n' + esc(PRE + words + block) + '\n})();\n</script><script>' + esc(rows_lift.script(ST)) + '</script>' + js('penumbra_a11y.js', 'penumbra_journal.js') + '<script>' + esc(tests('client_add_base.js') + '\n' + (tests('client_addsafe_base.js') if name in ('client_addsafe_tests.js', 'client_addlost_tests.js') else '') + tests(name)) + '</script></body></html>')
WHICH = [os.path.basename(sys.argv[sys.argv.index('--tests') + 1])] if '--tests' in sys.argv else ['client_addwalk_tests.js', 'client_addlost_tests.js', 'client_addsafe_tests.js', 'client_addsend_tests.js', 'client_addrows_tests.js', 'client_add_tests.js']
def run(name):
    d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbfa_'))   # %TEMP%, removed below unless --keep
    try:
        p = os.path.join(d, 'p.html')
        open(p, 'w', encoding='utf-8').write(page(name))
        r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + os.path.join(d, 'prof'), '--window-size=1364,900',
                            '--virtual-time-budget=1500000', '--dump-dom', 'file:///' + p.replace('\\', '/')], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1500)
        o = r.stdout; i = o.find('<pre id="out"'); i = o.find('>', i) + 1 if i >= 0 else -1; j = o.find('</pre>', i)
        return html.unescape(o[i:j]) if i > 0 and j > i else 'NO OUTPUT\n' + o[-800:] + '\n' + r.stderr[:500]
    finally:
        pnbserve.end(d, keep='--keep' in sys.argv)
if __name__ == '__main__':
    if '--page' in sys.argv:   # (mutants_add.py runs several in one browser)
        open(sys.argv[sys.argv.index('--page') + 1], 'w', encoding='utf-8').write(page(WHICH[0])); sys.exit(0)
    print('app: ' + ST)
    with cf.ThreadPoolExecutor(3) as ex: OUT = list(ex.map(run, WHICH))
    n = [re.search(r'TOTAL pass=(\d+) fail=(\d+)', x) for x in OUT]   # one total for both, red too when one gave none
    print(re.sub(r'(?m)^TOTAL .*\n?', '', '\n'.join(OUT)).strip())
    print('TOTAL pass=%d fail=%d' % tuple(sum(int(x.group(k)) for x in n) for k in (1, 2)) if all(n) else 'NO TOTAL of one of the pages')
    good = all(n) and not any(int(x.group(2)) for x in n)
    print('RESULT: ' + ('GREEN' if good else 'RED'))
    sys.exit(0 if good else 1)
