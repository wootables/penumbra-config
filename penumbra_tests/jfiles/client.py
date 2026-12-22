# jfiles client checks (2026-12-19, jfpanel): the journal Files tab's page code (penumbra_journal.js, from the
# "Files tab (2026-12-19, jfdel)" banner to switchJournalTab) and main.js's upload bar (window.Penumbra.fileUploadProgress),
# lifted from an app tree and driven in headless Edge by client_tests.js over stubbed panel helpers and a fake fetch.
#   py -3 client.py [--app <app dir>] [--keep]      (no --app: live; reads js/penumbra_journal.js, js/main.js, js/jquery-3.7.1.min.js)
import json, os, re, shutil, subprocess, sys, tempfile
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
mj = open(os.path.join(ST, 'js/main.js'), 'rb').read().replace(b'\x00', b'').decode('utf-8', 'replace').replace('\r\n', '\n')
i = mj.index('        // (2026-12-19, jfpanel) A file on its way up')
j = mj.index('        var _$attPop = null, _attHideTimer = null, _attShowTimer = null;')
upbar = mj[i:j]
k = mj.index('function _journalFmtSize(')
m = re.search(r'function _journalFmtSize\(.*?\n        \}\n', mj[k - 8:], re.S)
fmt = m.group(0) if m else None
if not fmt: sys.exit('_journalFmtSize not found')
fmt += ''.join(re.findall(r'\n(        var JOURNAL_ATTACH_(?:BIG_)?MAX_BYTES = [^;\n]+;)', mj))   # (jfbig)
jq = open(os.path.join(ST, 'js/jquery-3.7.1.min.js'), encoding='utf-8').read()
tests = open(os.path.join(HERE, 'client_tests.js'), encoding='utf-8').read()
stubs = r'''
var P = window.Penumbra = { journalAttachmentChipHtml: function (id, name) { return '<a class="journal-attach-chip" href="#" data-id="' + esc(id) + '">' + esc(name) + '</a>'; },
    journalPrivate: { lock: '<i class="lock"></i>', isPrivate: function (n) { return +n.IS_PRIVATE === 1; } },
    handleSessionExpiredError: function () { T.expired++; } };
var esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); };
var API = 'manage_journal.php', notesCache = [], installedState = null;
function fmtDate(s) { return s ? String(s) : ''; }
function renderRowRef(n) { return '<span class="journal-rowref">Row: ' + esc(n.ROW_LABEL || '?') + '</span>'; }
function currentUser() { return 'me'; }
function isGlobalAdmin() { return true; }
function pVars() { return {}; }
function reportId() { return 'rpt1'; }
function status(m, k) { T.statuses.push([k, m]); }
function failText(xhr, fb) { return fb; }
function switchJournalTab(w) { T.tabs.push(w); }
function setNoteFilter(v) { T.filters.push(v); $('#journalNotesList .journal-note').removeClass('journal-note-hidden'); }
function loadNotes() { T.loads++; }
function rowNotesChanged() { }
'''
page = ('<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'
        '<div id="journalFilesBody"></div><div id="journalNotesList"></div><input id="journalSearch">'
        '<div id="upHost"><span>status</span><div id="upFoot">foot</div></div><pre id="out">running</pre>'
        '<script>' + jq.replace('</script', '<\\/script') + '</script>'
        '<script>\n' + stubs + '\n' + helpers + '\n' + files_block + '\n'
        'window.Penumbra = window.Penumbra || {};\n(function () {\n' + fmt + '\n' + upbar + '\n})();\n'
        + tests + '\n</script></body></html>')
d = tempfile.mkdtemp(prefix='pnbfl_')   # %TEMP%, removed below (with the Edge profile) unless --keep
try:
    p = os.path.join(d, 'fl.html')
    open(p, 'w', encoding='utf-8').write(page)
    r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + os.path.join(d, 'prof'),
                        '--virtual-time-budget=900000', '--dump-dom', 'file:///' + p.replace('\\', '/')], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300)
    o = r.stdout; i, j = o.find('<pre id="out">'), o.find('</pre>', o.find('<pre id="out">'))
    res = o[i + 14:j] if i >= 0 and j > i else ('NO OUTPUT\n' + o[-800:] + '\n' + r.stderr[:500])
    import html
    res = html.unescape(res)
    print(res)
finally:
    if '--keep' not in sys.argv: shutil.rmtree(d, ignore_errors=True)
t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', res)
print('RESULT: ' + ('GREEN' if t and t.group(2) == '0' else 'RED'))
sys.exit(0 if t and t.group(2) == '0' else 1)
