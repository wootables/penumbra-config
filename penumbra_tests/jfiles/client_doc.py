# jfiles client checks, step 4 (2026-12-19, jfdoc): the Files tab's document types, expiry dates, versions and settings
# box (penumbra_journal.js, from the "Files tab (2026-12-19, jfdel)" banner to switchJournalTab) and main.js's note-box
# type row (the "A file's document type, date and expiry" block), lifted from an app tree and driven in headless Edge by
# client_doc_tests.js. The month count is checked against the app's own manage_journal.php journalAddMonths, run here.
#   py -3 client_doc.py [--app <app dir>] [--tests client_text_tests.js [--fsweep: only its FS- checks]] [--keep]      (no --app: live; reads js/penumbra_journal.js, js/main.js,
#   js/jquery-3.7.1.min.js and manage_journal.php)
import html, json, os, re, shutil, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve; sys.path.append(os.path.dirname(os.path.abspath(__file__))); import days_lift   # ends the browser and deletes its folder (_lib\README.md)
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # (fsweep) whatever it writes to
except Exception: pass
HERE = os.path.dirname(os.path.abspath(__file__))
EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
PHP = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/php.exe'
ST = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
print('app: ' + ST)
def red(why): print('FAIL E-setup  ' + why); print('RESULT: RED'); sys.exit(1)
js = open(os.path.join(ST, 'js/penumbra_journal.js'), encoding='utf-8').read()
try:
    a = js.index('    // ---------------------------------------------------------------\n    // Files tab (2026-12-19, jfdel)')
    b = js.index('    function switchJournalTab(which) {')
except ValueError: red('the Files tab block is not in penumbra_journal.js')
files_block = js[a:b]
def fn(src, name):
    m = re.search(r'\n    function ' + re.escape(name) + r'\(.*?\n    \}\n', src, re.S)
    if not m: red(name + ' not found')
    return m.group(0)
helpers = fn(js, 'noteRootOf') + fn(js, 'threadIsPrivate') + fn(js, 'failJson')
# (jfbig) the Files tab's new version goes through sendWithFile (main.js's journalSend), outside the block; and journalSend
# reads main.js's file caps, which sit after the upload bar. Both lifted when the app has them (a build before jfbig: not)
_sw = re.search(r'\n    function sendWithFile\(.*?\n    \}\n', js, re.S)
helpers += _sw.group(0) if _sw else ''
# (2026-12-23, fsweep) what became of a form, said where the reader is (a build before it: not)
for _f in ('keepLost', 'ifPanelGoes', 'sayLate', 'signedOut', 'noAnswer', 'failWhy'):
    _m = re.search(r'\n    function ' + _f + r'\(.*?(?:\n    \}\n|\}\n(?=    //|    function))', js, re.S)
    helpers += _m.group(0) if _m else ''
if 'function sayLate(' not in helpers: helpers += '\nfunction sayLate(m, k) { status(m, k); }\n'
mj = open(os.path.join(ST, 'js/main.js'), 'rb').read().replace(b'\x00', b'').decode('utf-8', 'replace').replace('\r\n', '\n')
try:
    i = mj.index('        // (2026-12-19, jfpanel) A file on its way up')
    j = mj.index('        var _$attPop = null, _attHideTimer = null, _attShowTimer = null;')
    upbar = mj[i:j]
    k = mj.index('function _journalFmtSize(')
    i = mj.index("        // ---- A file's document type, date and expiry (2026-12-19, jfdoc)")
    j = mj.index("        // ---- (jfdoc) end")
    docblock = mj[i:j]
except ValueError: red('a main.js block is missing (the upload bar, _journalFmtSize or the jfdoc block)')
m = re.search(r'function _journalFmtSize\(.*?\n        \}\n', mj[k - 8:], re.S)
if not m: red('_journalFmtSize not found')
fmt = m.group(0)
fmt += ''.join(re.findall(r'\n(        var JOURNAL_ATTACH_(?:BIG_)?MAX_BYTES = [^;\n]+;)', mj))   # (jfbig)
# (2026-12-23, fsweep) journalSend asks why a file cannot be attached before it sends it: the kinds' words and journalAttachRefusal
def between(a, b): i = mj.index(a); return mj[i:mj.index(b, i)]
try: fmt += '\n' + between('        // (2026-12-23, fsweep) The kinds a note takes', '        // Shared by BOTH composers') + between('        function journalAttachRefusal(', '        function journalAttachDropped(')
except ValueError: red('journalAttachRefusal or its words are not in main.js')
# ...and main.js's reading of a failed answer, and of none at all
for _r in (r'\n        function journalFailText\(.*?\n        \}\n', r'\n        window\.Penumbra\.journalNoAnswer = .*?\n        \};\n'):
    _m = re.search(_r, mj, re.S)
    fmt += _m.group(0) if _m else ''
# the server's month count, for the vectors the page must match
mp = open(os.path.join(ST, 'manage_journal.php'), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
m = re.search(r'\nfunction journalAddMonths\(.*?\n\}\n', mp, re.S)
if not m: red('journalAddMonths is not in manage_journal.php')
d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbdc_'))   # %TEMP%, removed below (with the Edge profile) unless --keep
try:
    vp = os.path.join(d, 'vec.php')
    open(vp, 'w', encoding='utf-8').write('<?php\n' + m.group(0) + r'''
$out = array();
foreach (array('2026-01-31','2024-01-31','2026-03-31','2026-12-15','2026-02-28','2028-02-29','1999-12-31','2100-12-31','2026-08-31','2027-11-30','1900-01-01') as $d)
  foreach (array(1,2,6,11,12,13,24,59,600) as $n) $out[] = array($d, $n, journalAddMonths($d, $n));
echo json_encode($out);
''')
    pr = subprocess.run([PHP, '-n', vp], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120)
    try: vec = json.loads(pr.stdout); assert len(vec) == 99
    except Exception: red('the server month count did not run: ' + (pr.stdout + pr.stderr)[:300])
    jq = open(os.path.join(ST, 'js/jquery-3.7.1.min.js'), encoding='utf-8').read()
    tests = open(os.path.join(HERE, sys.argv[sys.argv.index('--tests') + 1] if '--tests' in sys.argv else 'client_doc_tests.js'), encoding='utf-8').read()   # (jftext) --tests client_text_tests.js
    stubs = r'''
var P = window.Penumbra = { journalAttachmentChipHtml: function (id, name) { return '<a class="journal-attach-chip" href="#" data-id="' + esc(id) + '">' + esc(name) + '</a>'; },
    journalPrivate: { lock: '<i class="lock"></i>', isPrivate: function (n) { return +n.IS_PRIVATE === 1; } } };
var esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); };
var API = 'manage_journal.php', notesCache = [], installedState = null, _lostPost = null, editTarget = null;
window.show_text = function (h) { var x = document.createElement('div'); x.innerHTML = h; (T.toasts = T.toasts || []).push(x.textContent); };
function fmtDate(s) { return s ? String(s) : ''; }
function renderRowRef(n) { return '<span class="journal-rowref">Row: ' + esc(n.ROW_LABEL || '?') + '</span>'; }
function currentUser() { return T.me; }
function isGlobalAdmin() { return !!T.admin; }
function pVars() { return {}; }
function reportId() { return T.rid || 'rpt1'; }
Object.defineProperty(window, '_listRid', { get: function () { return String(reportId()); }, set: function () { } });   // (2026-12-26, addfiles) the list here is always the open report's
function status(m, k) { T.statuses.push([k, m]); }
function failText(xhr, fb) { var j = failJson(xhr); return (j && j.message) || fb; }
function switchJournalTab(w) { T.tabs.push(w); }
// (2026-12-26, jmore) a note the filter leaves out has no card: Show note looks it up in the threads, and clearing the filter draws it
var _ln = { threads: [], lead: '' };
function noteThreads() { return notesCache.map(function (n) { return { id: String(n.ID), notes: [n] }; }); }
function paintNotes() { }
function setNoteFilter(v) { }
function loadNotes() { T.loads++; }
function rowNotesChanged() { T.rowChanged++; }
function syncJournalTabsVisibility() { T.syncs++; }
'''
    page = ('<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'
            '<div id="journalLightbox"><div id="journalFilesBody"></div></div><div id="journalNotesList"></div><input id="journalSearch">'
            '<div id="composer" class="journal-composer"><span class="journal-attach-selected"></span></div><pre id="out">running</pre>'
            '<script>' + jq.replace('</script', '<\\/script') + '</script>'
            # journalSend reads one byte of a file before its request leaves: here at once, so that a check may look right after the click (the waiting: client_send_tests.js)
            '<script>(function () { var ab = Blob.prototype.arrayBuffer; Blob.prototype.arrayBuffer = function () { return this.size > 1 ? ab.call(this) : { then: function (f) { f(new ArrayBuffer(1)); } }; }; })();</script>'
            '<script>\n' + ('window.FS_ONLY = true;\n' if '--fsweep' in sys.argv else '') + 'var VEC = ' + json.dumps(vec) + ';\n' + stubs + '\n' + helpers + '\n' + files_block + '\n' + days_lift.script(ST) + '\n'
            'window.Penumbra = window.Penumbra || {};\n(function () {\n'
            'var escapeHtml = esc, JOURNAL_ATTACH_ACCEPT = ".pdf,.txt,application/pdf", JOURNAL_ATTACH_MAX_BYTES = 25 * 1024 * 1024;\n'
            'function journalAttachAllowed(f) { return /\\.(pdf|txt)$/i.test(String(f && f.name || "")); }\n'
            + fmt + '\n' + upbar + '\n' + docblock + '\nwindow.__docRowAdd = journalDocRowAdd;\n})();\n'
            + tests + '\n</script></body></html>')
    if '--page' in sys.argv:   # only write the page (mutants_fsweep_filestab.py runs several in one browser)
        open(sys.argv[sys.argv.index('--page') + 1], 'w', encoding='utf-8').write(page); sys.exit(0)
    p = os.path.join(d, 'dc.html')
    open(p, 'w', encoding='utf-8').write(page)
    if '--page' in sys.argv: shutil.copyfile(p, sys.argv[sys.argv.index('--page') + 1]); sys.exit(0)   # (2026-12-23, fsweep) only written: mutants_fsweep_fileforms.py opens several in one browser
    r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + os.path.join(d, 'prof'),
                        '--virtual-time-budget=' + ('60000' if '--fsweep' in sys.argv else '900000'), '--dump-dom', 'file:///' + p.replace('\\', '/')], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1500)
    o = r.stdout; i, j = o.find('<pre id="out">'), o.find('</pre>', o.find('<pre id="out">'))
    res = o[i + 14:j] if i >= 0 and j > i else ('NO OUTPUT\n' + o[-800:] + '\n' + r.stderr[:500])
    res = html.unescape(res)
    print(res)
finally:
    pnbserve.end(d, keep='--keep' in sys.argv)
t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', res)
print('RESULT: ' + ('GREEN' if t and t.group(2) == '0' else 'RED'))
sys.exit(0 if t and t.group(2) == '0' else 1)
