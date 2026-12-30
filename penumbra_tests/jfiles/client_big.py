# jfbig client checks (2026-12-21): main.js's journalSend - a file over 25 MB sent in pieces of 4 MB (upload_start,
# upload_piece each in turn, each sent again up to 3 times when it fails, then the note's own request naming the upload),
# with the upload bar it drives - and the chip's download in parts (_journalFetchParts: Range, If-Range, each part asked
# for again when it fails, put together and checked against its SHA-256), lifted from an app tree and driven in headless
# Edge by client_big_tests.js against a fake $.ajax (the server's upload actions) and a fake fetch (the attachment action).
# (2026-12-23, fsweep) A second page, client_send_tests.js: what journalSend refuses and says, Cancel and leaving the page, the chip
# and its preview, picking, dropping and pasting a file, the sign-in dialog, and the helpers other files call (journalNoAnswer,
# journalFindSaved, journalDatesWrong, journalDeleteBar, journalDocTypesSet), with the whole stretch of main.js from the chips to
# the drop, and main.css.
#   py -3 client_big.py [--app <app dir>] [--keep] [--tests <file>] [--page big|send] [--part name]      (no --app: live; reads js/main.js,
#   js/jquery-3.7.1.min.js, css/main.css; --part: one part of the second page - sending, chips, preview, picking, signIn, helpers)
import html, json, os, re, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve; sys.path.append(os.path.dirname(os.path.abspath(__file__))); import days_lift   # ends the browser and deletes its folder (_lib\README.md)
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # (fsweep) whatever it writes to
except Exception: pass
HERE = os.path.dirname(os.path.abspath(__file__))
EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
ST = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
print('app: ' + ST)
def red(m): print(m); print('RESULT: RED'); sys.exit(1)
mj = open(os.path.join(ST, 'js/main.js'), 'rb').read().replace(b'\x00', b'').decode('utf-8', 'replace').replace('\r\n', '\n')
def block(a, b, what):
    try:
        i = mj.index(a); j = mj.index(b, i)
    except ValueError: red(what + ' is not in main.js')
    return mj[i:j]
upbar = block('        // (2026-12-19, jfpanel) A file on its way up', '        var _$attPop = null, _attHideTimer = null, _attShowTimer = null;', 'the upload bar')
if 'window.Penumbra.journalSend = function' not in upbar: red('journalSend is not in the upload bar block')
parts = block('        function _journalFetchParts(', "        $(document).on('click', '.journal-attach-chip', function (e) {", '_journalFetchParts')
say = block('        function _journalChipSay(', '        // (2026-12-21, jfbig) A file over 8 MB downloads in parts', '_journalChipSay')
chip = block("        $(document).on('click', '.journal-attach-chip', function (e) {", '\n        });\n', 'the chip click') + '\n        });\n'
fail = block('        function journalFailText(xhr, fallback) {', '        window.Penumbra.journalFailText = journalFailText;', 'journalFailText')
k = mj.index('function _journalFmtSize(')
m = re.search(r'function _journalFmtSize\(.*?\n        \}\n', mj[k - 8:], re.S)
if not m: red('_journalFmtSize not found')
fmt = m.group(0)
caps = re.findall(r'\n(        var JOURNAL_ATTACH_(?:BIG_)?MAX_BYTES = [^;\n]+;)', mj)
if len(caps) != 2: red('the two file caps are not in main.js: ' + repr(caps))
kinds = (block('        var JOURNAL_ATTACH_ACCEPT = ', '        var JOURNAL_ATTACH_MAX_BYTES', 'the accept list') + block('        // (2026-12-23, fsweep) The kinds a note takes', '        // Shared by BOTH composers', "the kinds' words")
    + block('        function journalAttachAllowed(', '        function journalAttachDropped(', 'journalAttachRefusal'))
jq = open(os.path.join(ST, 'js/jquery-3.7.1.min.js'), encoding='utf-8').read()
# Read in place (no page): every picker's and sender's cap is the 100 MB one - journalSend alone looks at 25 MB, to send a
# larger file in pieces - and every word of the cap on the page says 100 MB; penumbra_journal.js's composer and version
# form read main.js's cap and send through sendWithFile, as main.js's row card and Shared note box send through journalSend.
# (2026-12-23, fsweep) The picker, the drop and journalSend ask one function (journalAttachRefusal) instead of comparing by themselves.
pj = open(os.path.join(ST, 'js/penumbra_journal.js'), encoding='utf-8').read()
def codeOf(src):   # comment lines and trailing comments dropped
    return '\n'.join(re.sub(r'\s//\s.*$', '', l) for l in src.split('\n') if not l.lstrip().startswith('//'))
mjc, pjc = codeOf(mj), codeOf(pj)
SOUT, SN = [], [0, 0]
def sok(name, cond, detail=''):
    SN[0 if cond else 1] += 1
    SOUT.append(('PASS ' if cond else 'FAIL ') + name + ('' if cond or not detail else ' ' + detail))
cmps = re.findall(r'\.size > (JOURNAL_ATTACH_(?:BIG_)?MAX_BYTES)\b', mjc)
small = [l.strip() for l in mjc.split('\n') if re.search(r'\.size > JOURNAL_ATTACH_MAX_BYTES\b', l)]
sok('S-caps-senders', cmps.count('JOURNAL_ATTACH_BIG_MAX_BYTES') >= 1 and len(small) == 1 and 'big = +file.size > JOURNAL_ATTACH_MAX_BYTES' in small[0], repr(cmps))
asks = [codeOf(block(a, b, a)).count('journalAttachRefusal(') for a, b in (("$(document).on('change', '.journal-attach-input'", "$(document).on('click', '.journal-attach-clear'"),
    ('        function journalAttachDropped(', "        window.addEventListener('dragover'"), ('window.Penumbra.journalSend = function', '        var _$attPop = null'))]
sok('FS-one-refusal', asks == [1, 1, 1], 'the picker, the drop, journalSend: ' + repr(asks))
words = re.findall(r'(?:max|over) (\d+) MB', mjc)
sok('S-caps-words', all(w == '100' for w in words), repr(words))   # (fsweep) how many there are is not a rule: a refusal's words come from the cap itself
sok('S-pj-caps', pjc.count('+P.journalAttachMaxBytes || 25 * 1048576') == 2, str(pjc.count('P.journalAttachMaxBytes')))
sok('FS-cap-told', mjc.count('window.Penumbra.journalAttachMaxBytes = JOURNAL_ATTACH_BIG_MAX_BYTES;') == 1, 'main.js tells the panel the 100 MB cap')
sok('S-senders', len(re.findall(r'(?<!function )sendWithFile\(opts, file, up\)', pjc)) == 2 and mjc.count('window.Penumbra.journalSend(') == 2,
    str(len(re.findall(r'(?<!function )sendWithFile\(', pjc))) + ' ' + str(mjc.count('window.Penumbra.journalSend(')))
tests = open(os.path.join(HERE, sys.argv[sys.argv.index('--tests') + 1] if '--tests' in sys.argv else 'client_big_tests.js'), encoding='utf-8').read()
stubs = r'''
var T = { expired: 0, said: [], saves: [], clicks: [] };
function handleSessionExpiredError() { T.expired++; }
function escapeHtml(s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
window.show_text = function (h) { T.said.push(String(h).replace(/<[^>]*>/g, '')); };
URL.createObjectURL = function (b) { T.saves.push(b); return 'blob:saved-' + T.saves.length; };
URL.revokeObjectURL = function () { };
var _nativeClick = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function () { if (/^blob:saved-/.test(this.getAttribute('href') || '')) T.clicks.push(this.download); else _nativeClick.call(this); };
'''
page = ('<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'
        '<div id="upHost"><span>status</span></div><div id="chips"></div><pre id="out">running</pre>'
        '<script>' + jq.replace('</script', '<\\/script') + '</script>'
        '<script>\n' + stubs + '\nwindow.Penumbra = window.Penumbra || {};\n(function () {\n'
        + '\n'.join(caps) + '\n' + kinds + '\n' + fmt + '\n' + fail + '\n' + upbar + '\n' + say + '\n' + parts + '\n' + chip
        + '\nwindow._T = { fmt: _journalFmtSize, parts: _journalFetchParts, MAX: JOURNAL_ATTACH_MAX_BYTES, BIG: JOURNAL_ATTACH_BIG_MAX_BYTES };\n})();\n'
        + tests + '\n</script></body></html>')
# (2026-12-23, fsweep) the second page: main.js from the chips to the drop, whole, with what it calls outside that stretch
stretch = block('        function _journalFmtSize(', '        // Compact age for the one-line ledger rows', 'the chips to the drop')
answers = block('        function journalFailText(xhr, fallback) {', "        // (2026-11-18) ...and the refusal's whole answer", 'journalFailText to journalFindSaved')
bar = block('        window.Penumbra.journalDeleteBar = function', '        window.Penumbra.journalDeleteQuestion', 'journalDeleteBar')
leave = block('        var _jPageLeaving = false', '        var _pendingFlips = {};', '_jPageLeaving')
sso = block('    function handleSessionExpiredError() {', '    // APP-WIDE safety net', 'handleSessionExpiredError')
stubs2 = stubs.replace('function handleSessionExpiredError() { T.expired++; }\n', '') + r'''
var penumbra_vars = {};
window._pnbAll = function (s) { return $(s); };
window._pnbModalHost = function () { return $(document.body); };
function hideLoading() { T.expired++; }
function _pnbSsoWireSuccessListeners() { }
function _pnbSsoOpenPopup() { }
function _pnbSsoCloseDialog() { $('#ssoRefreshLightbox').remove(); }
function sharedAddFiles(box, files) { T.shared = files; }
function sharedBox(el) { return el; }
function _resetImportDragOverlay() { T.overlayReset = (T.overlayReset || 0) + 1; }
function noteRootId(n) { return String(n.PARENT_ID == null || n.PARENT_ID === '' ? n.ID : n.PARENT_ID); }
function noteIsPrivate(n) { return !!n && +n.IS_PRIVATE === 1; }
function threadIsPrivate(ns, id) { return (ns || []).some(function (n) { return noteRootId(n) === String(id) && noteIsPrivate(n); }); }
function meUid() { return 'me'; }
function sharedOn() { return !!T.sharedOn; }
function notesColBy() { return { key: '', shared: sharedOn() }; }   // (2026-12-28, ncols) the one Notes column these notes stand in
'''
page2 = ('<!DOCTYPE html><html><head><meta charset="utf-8"><link rel="stylesheet" href="file:///' + os.path.abspath(os.path.join(ST, 'css/main.css')).replace('\\', '/') + '"></head><body class="theme-default">'
        '<div id="upHost"><span>status</span></div><div id="chips"></div><div id="room"></div><pre id="out">running</pre>'
        '<script>' + jq.replace('</script', '<\\/script') + '</script>'
        '<script>\n' + stubs2 + '\nwindow.Penumbra = window.Penumbra || {};\n' + sso + '\n' + days_lift.script(ST) + '\n(function () {\n'
        + answers + '\n' + stretch + '\n' + bar + '\n' + leave
        + '\nwindow._PART = ' + repr(sys.argv[sys.argv.index('--part') + 1] if '--part' in sys.argv else '') + ';'
        + '\nwindow._T = { paste: journalAttachPasted, leaving: function () { return _jPageLeaving; }, kinds: JOURNAL_ATTACH_KINDS, accept: ' + json.dumps(block('        var JOURNAL_ATTACH_ACCEPT = ', '        var JOURNAL_ATTACH_MAX_BYTES', 'the accept list')) + ' };\n})();\n'   # (jfkinds) accept: the lines themselves, to read as another browser would
        + open(os.path.join(HERE, 'client_send_tests.js'), encoding='utf-8').read() + '\n</script></body></html>')
def run(name, page):   # one page in a browser of its own: (passed, failed), or None when it gave no total
    d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbbig_'))   # %TEMP%, removed below (with the Edge profile) unless --keep
    try:
        p = os.path.join(d, name + '.html')
        open(p, 'w', encoding='utf-8').write(page)
        r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--allow-file-access-from-files', '--user-data-dir=' + os.path.join(d, 'prof'),
                            '--virtual-time-budget=36000000', '--dump-dom', 'file:///' + p.replace('\\', '/')], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1500)
        o = r.stdout; i, j = o.find('<pre id="out">'), o.find('</pre>', o.find('<pre id="out">'))
        res = o[i + 14:j] if i >= 0 and j > i else ('NO OUTPUT\n' + o[-800:] + '\n' + r.stderr[:500])
        res = html.unescape(res)
        print(re.sub(r'\nTOTAL pass=\d+ fail=\d+\s*$', '', res))   # the total is said below, with the checks read in place
        t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', res)
        return (int(t.group(1)), int(t.group(2))) if t else None
    finally:
        pnbserve.end(d, keep='--keep' in sys.argv)
only = sys.argv[sys.argv.index('--page') + 1] if '--page' in sys.argv else ''
tots = [run(n, pg) for n, pg in (('big', page), ('send', page2)) if only in ('', n)]
print('\n'.join(SOUT))
good = all(tots) and bool(tots)
if good: print('TOTAL pass=%d fail=%d' % (sum(t[0] for t in tots) + SN[0], sum(t[1] for t in tots) + SN[1]))   # with the pages'
good = good and all(t[1] == 0 and t[0] > 0 for t in tots) and SN[1] == 0
print('RESULT: ' + ('GREEN' if good else 'RED'))
sys.exit(0 if good else 1)
