# jfiles client checks (2026-12-19, jfpanel): the journal Files tab's page code (penumbra_journal.js, from the
# "Files tab (2026-12-19, jfdel)" banner to switchJournalTab) and main.js's upload bar (window.Penumbra.fileUploadProgress),
# lifted from an app tree and driven in headless Edge by client_tests.js over stubbed panel helpers and a fake fetch.
# Then the panel whole, as client_panel.py runs it.
#   py -3 client.py [--app <app dir>] [--keep] [--fsweep: only the FS- checks]      (no --app: live; reads js/penumbra_journal.js, js/main.js, js/jquery-3.7.1.min.js)
import json, os, re, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
HERE = os.path.dirname(os.path.abspath(__file__))
EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
ST = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
print('app: ' + ST)
js = open(os.path.join(ST, 'js/penumbra_journal.js'), encoding='utf-8').read()
a = js.index('    // ---------------------------------------------------------------\n    // Files tab (2026-12-19, jfdel)')
b = js.index('    function switchJournalTab(which) {')
files_block = js[a:b]
def fn(src, name):
    m = re.search(r'\n    function ' + re.escape(name) + r'\(.*?\n    \}\n', src, re.S)
    if not m: sys.exit(name + ' not found')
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
i = mj.index('        // (2026-12-19, jfpanel) A file on its way up')
j = mj.index('        var _$attPop = null, _attHideTimer = null, _attShowTimer = null;')
upbar = mj[i:j]
k = mj.index('function _journalFmtSize(')
m = re.search(r'function _journalFmtSize\(.*?\n        \}\n', mj[k - 8:], re.S)
fmt = m.group(0) if m else None
if not fmt: sys.exit('_journalFmtSize not found')
fmt += ''.join(re.findall(r'\n(        var JOURNAL_ATTACH_(?:BIG_)?MAX_BYTES = [^;\n]+;)', mj))   # (jfbig)
# (2026-12-23, fsweep) journalSend asks why a file cannot be attached before it sends it: the kinds, their words, journalAttachRefusal
def between(a, b): i = mj.index(a); return mj[i:mj.index(b, i)]
fmt += '\n' + between('        var JOURNAL_ATTACH_ACCEPT = ', '        var JOURNAL_ATTACH_MAX_BYTES') + between('        // (2026-12-23, fsweep) The kinds a note takes', '        // Shared by BOTH composers')
fmt += between('        function journalAttachAllowed(', '        function journalAttachDropped(')
jq = open(os.path.join(ST, 'js/jquery-3.7.1.min.js'), encoding='utf-8').read()
tests = open(os.path.join(HERE, 'client_tests.js'), encoding='utf-8').read()
stubs = r'''
var P = window.Penumbra = { journalAttachmentChipHtml: function (id, name) { return '<a class="journal-attach-chip" href="#" data-id="' + esc(id) + '">' + esc(name) + '</a>'; },
    journalPrivate: { lock: '<i class="lock"></i>', isPrivate: function (n) { return +n.IS_PRIVATE === 1; } },
    handleSessionExpiredError: function () { T.expired++; } };
var esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); };
var API = 'manage_journal.php', notesCache = [], installedState = null, _lostPost = null, editTarget = null;
function fmtDate(s) { return s ? String(s) : ''; }
function renderRowRef(n) { return '<span class="journal-rowref">Row: ' + esc(n.ROW_LABEL || '?') + '</span>'; }
function currentUser() { return 'me'; }
function isGlobalAdmin() { return true; }
function pVars() { return {}; }
function reportId() { return 'rpt1'; }
Object.defineProperty(window, '_listRid', { get: function () { return String(reportId()); }, set: function () { } });   // (2026-12-26, addfiles) the list here is always the open report's
function status(m, k) { T.statuses.push([k, m]); }
function failText(xhr, fb) { return fb; }
function switchJournalTab(w) { T.tabs.push(w); }
// (2026-12-26, jmore) a note the filter leaves out has no card: Show note looks it up in the threads, and clearing the filter draws it
var _ln = { threads: [], lead: '' };
function noteThreads() { return notesCache.map(function (n) { return { id: String(n.ID), notes: [n] }; }); }
function paintNotes() { }
function setNoteFilter(v) { T.filters.push(v); $('#journalNotesList').append(T.leftOut || ''); T.leftOut = ''; }
function loadNotes() { T.loads++; }
function rowNotesChanged() { }
'''
page = ('<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'
        '<div id="journalLightbox"><div id="journalFilesBody"></div></div><div id="journalNotesList"></div><input id="journalSearch">'
        '<div id="upHost"><span>status</span><div id="upFoot">foot</div></div><pre id="out">running</pre>'
        '<script>' + jq.replace('</script', '<\\/script') + '</script>'
        '<script>\n' + ('window.FS_ONLY = true;\n' if '--fsweep' in sys.argv else '') + stubs + '\n' + helpers + '\n' + files_block + '\n'
        'window.Penumbra = window.Penumbra || {};\n(function () {\n' + fmt + '\n' + upbar + '\n})();\n'
        + tests + '\n</script></body></html>')
if '--page' in sys.argv:   # only write the page (mutants_fsweep_filestab.py runs several in one browser)
    open(sys.argv[sys.argv.index('--page') + 1], 'w', encoding='utf-8').write(page); sys.exit(0)
d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbfl_'))   # %TEMP%, removed below (with the Edge profile) unless --keep
try:
    p = os.path.join(d, 'fl.html')
    open(p, 'w', encoding='utf-8').write(page)
    r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + os.path.join(d, 'prof'),
                        '--virtual-time-budget=' + ('60000' if '--fsweep' in sys.argv else '900000'), '--dump-dom', 'file:///' + p.replace('\\', '/')], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1500)
    o = r.stdout; i, j = o.find('<pre id="out">'), o.find('</pre>', o.find('<pre id="out">'))
    res = o[i + 14:j] if i >= 0 and j > i else ('NO OUTPUT\n' + o[-800:] + '\n' + r.stderr[:500])
    import html
    res = html.unescape(res)
finally:
    pnbserve.end(d, keep='--keep' in sys.argv)
# (2026-12-23, fsweep) ...and the whole panel (client_panel.py), when the app folder has its page and styles (the mutants' copies have not):
# one total for both, red too when it gave none
if os.path.isfile(os.path.join(ST, 'index.php')) and os.path.isfile(os.path.join(ST, 'css/main.css')):
    q = subprocess.run([sys.executable, '-I', '-X', 'utf8', os.path.join(HERE, 'client_panel.py'), '--app', ST], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1600).stdout
    n = [re.search(r'TOTAL pass=(\d+) fail=(\d+)', x) for x in (res, q)]
    res = re.sub(r'(?m)^(TOTAL|RESULT|app:).*\n?', '', res + '\n' + q).strip() + ('\nTOTAL pass=%d fail=%d' % tuple(int(n[0].group(k)) + int(n[1].group(k)) for k in (1, 2)) if all(n) else '\nNO TOTAL of one of the two pages')
if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # signs the console's own code page has not
print(res)
t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', res)
print('RESULT: ' + ('GREEN' if t and t.group(2) == '0' else 'RED'))
sys.exit(0 if t and t.group(2) == '0' else 1)
