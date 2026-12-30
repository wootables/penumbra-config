# jfiles client checks (2026-12-23, fsweep): the journal panel's note box, its delete button and what becomes of an answer that comes late or
# not at all. The whole penumbra_journal.js of an app tree over index.php's own panel and the parts of main.js it uses (the
# upload bar, the note box's file row, the words for a refused file, "no answer", the delete button's reason and question),
# in headless Edge, driven by client_forms_tests.js against a fake $.ajax.
#   py -3 client_forms.py [--app <app dir>] [--keep]      (reads js/penumbra_journal.js, js/main.js, index.php, js/jquery-3.7.1.min.js)
import html, json, os, re, shutil, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve; sys.path.append(os.path.dirname(os.path.abspath(__file__))); import days_lift   # ends the browser and deletes its folder (_lib\README.md)
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # (fsweep) whatever it writes to
except Exception: pass
HERE = os.path.dirname(os.path.abspath(__file__))
EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
ST = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
print('app: ' + ST)
def red(why): print('FAIL E-setup  ' + why); print('RESULT: RED'); sys.exit(1)
def read(f): return open(os.path.join(ST, f), 'rb').read().replace(b'\x00', b'').decode('utf-8', 'replace').replace('\r\n', '\n')
js, mj, ix, jq = read('js/penumbra_journal.js'), read('js/main.js'), read('index.php'), read('js/jquery-3.7.1.min.js')
def between(s, a, b):
    try: i = s.index(a); return s[i:s.index(b, i)]
    except ValueError: red('not found: ' + a.strip()[:80])
def fn(name):
    m = re.search(r'\n        function ' + re.escape(name) + r'\(.*?\n        \}\n', mj, re.S) or re.search(r'\n        function ' + re.escape(name) + r'\([^\n]*\}\n', mj)
    if not m: red('main.js: ' + name + ' not found')
    return m.group(0)
def part(a, b): return between(mj, a, b)
panel = re.sub(r'<\?php.*?\?>', '', between(ix, '<div id="journalLightbox"', '<!-- ================== VERSION HISTORY'), flags=re.S)
mainpart = ('(function () {\nvar escapeHtml = window.Penumbra.escapeHtml, currentReportIsEncrypted = false, _jFilesKept = 30, JK_FOREVER = "9999-12-31";\nfunction sharedOn() { return !!T.shared; }\n'
    + 'function notesColBy() { return { key: "", shared: sharedOn() }; }\n'   # (2026-12-28, ncols) the one Notes column these notes stand in
    + ''.join(fn(n) for n in ('_journalFmtSize', 'journalFailText', 'noteRootId', 'noteIsPrivate', 'threadIsPrivate', 'meUid', 'journalKeepSpan', 'journalLaterDay', 'journalDayFrom', 'journalKeepDayName',
                              'journalKeepPrivText', 'journalDeleteFilesText', 'journalDeleteConfirmText', 'journalRepliesOf', 'journalAttachAllowed', 'journalAttachRefusal'))
    + 'window.Penumbra.journalFailText = journalFailText; window.Penumbra.journalPrivate = { isPrivate: noteIsPrivate, rootId: noteRootId, lock: "", unlock: "", ready: function () { return true; }, setReady: function () { }, join: function (a) { return a.join(", "); }, mentions: function () { return []; }, audience: function () { return []; }, words: function () { return []; }, question: function () { return "?"; }, pref: function () { return false; }, setPref: function () { } };\n'
    + part('        window.Penumbra.journalNoAnswer = function', '        // (2026-11-18) ...and the refusal')
    + (part('        window.Penumbra.journalFileRefused = function', '        // Shared by BOTH composers') if 'window.Penumbra.journalFileRefused = ' in mj else '')   # (2026-12-27, ftidy)
    + part('        // (2026-12-19, jfpanel) A file on its way up', '        var _$attPop = null, _attHideTimer = null')
    + part("        var JOURNAL_ATTACH_ACCEPT = '", '        // ---- Drop a file on a note = Attach (2026-10-02)')
    + part('        window.Penumbra.journalDeleteBar = ', "        $(document).on('click', '.journal-rownote-del'") + '\n})();\n')
stubs = r'''
var T = { rid: 'rpt1', ajax: [], reply: null, toasts: [], asked: [], shared: false };
const penumbra_vars = window.__pv = { currentUserKey: 'me', isGlobalAdmin: false, isAdmin: false, canEditReport: false };
var esc = function (s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); };
window.Penumbra = { journalReportId: 'rpt1', escapeHtml: esc, journalAttachmentChipHtml: function (id, name) { return '<a class="journal-attach-chip">' + esc(name) + '</a>'; },
    journalRowNotesChanged: function () { T.rows = (T.rows || 0) + 1; },
    mentionField: function (el, o) {
        el.addEventListener('input', function () { if (o.onChange) o.onChange(); });
        return { getText: function () { return el.textContent; }, setText: function (t) { el.textContent = t; }, clear: function () { el.textContent = ''; }, focus: function () { el.focus(); }, isEmpty: function () { return !el.textContent; } };
    } };
window.confirm = function (q) { T.asked.push(q); return true; };
window.show_text = function (h) { var x = document.createElement('div'); x.innerHTML = h; T.toasts.push(x.textContent); };
$.ajax = function (o) {
    var rec = { url: o.url || '', method: o.method || o.type || 'GET', data: o.data, o: o }, b = null, d = $.Deferred(), p;
    try { b = o.data instanceof FormData ? {} : JSON.parse(o.data); } catch (e) { b = {}; }
    if (o.data instanceof FormData) o.data.forEach(function (v, k) { b[k] = v; });
    rec.body = b || {}; rec.action = rec.body.action || (/action=(\w+)/.exec(rec.url) || [, ''])[1];
    T.ajax.push(rec);
    setTimeout(function () {
        var r = T.reply(rec);
        if (r.fail !== undefined) d.reject({ status: r.fail, responseJSON: r.json || null, responseText: r.json ? JSON.stringify(r.json) : '', getResponseHeader: function (h) { return (r.hdr || {})[h] || null; } }, 'error');
        else d.resolve(r.ok, 'success');
    }, T.delay || 5);
    p = d.promise(); p.abort = function () { };
    return p;
};
window.addEventListener('error', function (e) { ok('E-page-error', false, e.message + ' @' + e.lineno); });
'''
tests = open(os.path.join(HERE, 'client_forms_tests.js'), encoding='utf-8').read()
safe = lambda s: s.replace('</script', '<\\/script')
page = ('<!DOCTYPE html><html><head><meta charset="utf-8"><style>.sr-only{position:absolute;width:1px;height:1px;overflow:hidden}.help-lightbox{display:none}</style></head><body>' + panel + '<pre id="out">running</pre>'
        '<script>' + safe(jq) + '</script><script>\n' + stubs + '</script><script>\n' + safe(days_lift.script(ST)) + '</script><script>\n' + safe(mainpart) + '</script><script>\n' + safe(js) + '</script><script>\n' + safe(tests) + '\n</script></body></html>')
d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbfo_'))   # %TEMP%, removed below (with the Edge profile) unless --keep
try:
    p = os.path.join(d, 'fo.html')
    open(p, 'w', encoding='utf-8').write(page)
    if '--page' in sys.argv: shutil.copyfile(p, sys.argv[sys.argv.index('--page') + 1]); sys.exit(0)   # only written: mutants_fsweep_fileforms.py opens several in one browser
    r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + os.path.join(d, 'prof'),
                        '--virtual-time-budget=900000', '--dump-dom', 'file:///' + p.replace('\\', '/')], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1500)
    o = r.stdout; i, j = o.find('<pre id="out">'), o.find('</pre>', o.find('<pre id="out">'))
    res = html.unescape(o[i + 14:j] if i >= 0 and j > i else ('NO OUTPUT\n' + o[-800:] + '\n' + r.stderr[:500]))
    print(res)
finally:
    pnbserve.end(d, keep='--keep' in sys.argv)
t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', res)
print('RESULT: ' + ('GREEN' if t and t.group(2) == '0' else 'RED'))
sys.exit(0 if t and t.group(2) == '0' else 1)
