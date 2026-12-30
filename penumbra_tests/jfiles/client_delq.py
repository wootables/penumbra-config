# delwords client checks (2026-12-20): the delete question's words for a deleted note's files - kept in Deleted files for
# the days the store keeps them, or to the end of a keep period that is later (each note's ATTACH_KEEP), a private
# thread's kept by its keep period too - and the question before a file-only note is taken away from a row. main.js's
# delete block (the jfdel comment above journalDeleteFilesText .. window.Penumbra.journalDeleteQuestion) and its
# .pnb-sharednote-filedel handler, lifted from an app tree and driven in headless Edge by client_delq_tests.js; and its
# rowNotesSig, which must see a moved keep-until date (a card opened takes its row's notes only when they changed).
#   py -3 client_delq.py [--app <app dir>] [--keep]      (no --app: live; reads js/main.js and js/jquery-3.7.1.min.js)
import html, os, re, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '_lib')); import notecols_lift   # (2026-12-28, ncols) which Notes columns the report has
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # (fsweep) whatever it writes to
except Exception: pass
HERE = os.path.dirname(os.path.abspath(__file__))
EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
ST = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
print('app: ' + ST)
def red(why): print('FAIL E-setup  ' + why); print('RESULT: RED'); sys.exit(1)
mj = open(os.path.join(ST, 'js/main.js'), 'rb').read().replace(b'\x00', b'').decode('utf-8', 'replace').replace('\r\n', '\n')
def block(start, inner, end):
    i = mj.find(start)
    if i < 0: red('main.js: no ' + start.strip()[:70])
    j = mj.find(inner, i)
    if j < 0: red('main.js: no ' + inner.strip()[:70])
    k = mj.find(end, j)
    if k < 0: red('main.js: no end after ' + inner.strip()[:70])
    return mj[i:k + len(end)]
delq = block('        // (2026-12-19, jfdel) With the file store they are kept in Deleted files', '        window.Penumbra.journalDeleteQuestion = function (notes, noteId) {', '\n        };\n')
filedel = block('        // A file on the row taken away (a file-only note: sharedFilesHtml offers it)', "        $(document).on('click', '.pnb-sharednote-filedel', function (e) {", '\n        });\n')
def fn(name):
    m = re.search(r'\n        function ' + re.escape(name) + r'\([^)]*\) \{[^\n]*\}\n', mj)   # one line
    if not m: m = re.search(r'\n        function ' + re.escape(name) + r'\(.*?\n        \}\n', mj, re.S)
    if not m: red(name + ' not found')
    return m.group(0)
helpers = notecols_lift.js(mj) + fn('noteIsPrivate') + fn('threadIsPrivate') + fn('noteRootId') + fn('sharedFilePrivate')
# (2026-12-23, fsweep) ...what the x reads and says before it asks, and what it does with the row's note gone too (also_deleted)
helpers += fn('meUid') + fn('sharedOn') + fn('sharedStatus') + fn('sharedSay') + fn('sharedAlsoGone')
helpers += fn('rowNotesSig') + '        window.__rowNotesSig = rowNotesSig;   // (the S checks: a card\'s "did anything change")\n'
jq = open(os.path.join(ST, 'js/jquery-3.7.1.min.js'), encoding='utf-8').read()
tests = open(os.path.join(HERE, 'client_delq_tests.js'), encoding='utf-8').read()
stubs = r'''
var T = { rows: {}, ajax: [], confirms: [], answer: false, refreshed: [], alerts: [] };
window.Penumbra = {};
var _jFilesKept = 30;
var penumbra_vars = { currentUserKey: 'kim' };
function rowNotesOf(key) { return T.rows[key] || []; }
function sharedBox(el) { return el && el.closest ? el.closest('.pnb-sharednote') : null; }
function refreshCardNotes(key, kind) { T.refreshed.push([key, kind]); }
function journalFailText(xhr, fb) { return fb; }
var _snDrafts = {};   // (2026-12-23, fsweep)
function snDraftKey(key) { return 'row|' + key; }
window.confirm = function (q) { T.confirms.push(q); return T.answer; };
window.alert = function (m) { T.alerts.push(m); };
'''
d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbdq_'))   # %TEMP%, removed below (with the Edge profile) unless --keep
try:
    code = (helpers + '\n' + delq + '\n' + filedel).replace('</script', '<\\/script')
    page = ('<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'
            '<div class="pnb-sharednote" id="box" data-pvn-key="k1"><span class="pnb-sharednote-file" data-note-id="11">'
            '<span class="journal-attach-name">cert.pdf</span><button type="button" class="pnb-sharednote-filedel">x</button></span><div class="journal-rownote-status"></div></div>'
            '<pre id="out">running</pre>'
            '<script>' + jq.replace('</script', '<\\/script') + '</script>'
            '<script>\n' + stubs + '\n$.ajax = function (o) { T.ajax.push(o); var dd = $.Deferred(); if (T.fail) dd.reject(T.fail); else dd.resolve(T.resp || { status: "success" }); return dd.promise(); };\n'
            '(function () {\n' + code + '\n})();\n' + tests + '\n</script></body></html>')
    p = os.path.join(d, 'dq.html')
    open(p, 'w', encoding='utf-8').write(page)
    r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + os.path.join(d, 'prof'),
                        '--virtual-time-budget=60000', '--dump-dom', 'file:///' + p.replace('\\', '/')], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1500)
    o = r.stdout; i, j = o.find('<pre id="out">'), o.find('</pre>', o.find('<pre id="out">'))
    res = o[i + 14:j] if i >= 0 and j > i else ('NO OUTPUT\n' + o[-800:] + '\n' + r.stderr[:500])
    res = html.unescape(res)
    print(res)
finally:
    pnbserve.end(d, keep='--keep' in sys.argv)
t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', res)
print('RESULT: ' + ('GREEN' if t and t.group(2) == '0' else 'RED'))
sys.exit(0 if t and t.group(2) == '0' else 1)
