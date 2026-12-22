# jfbig client checks (2026-12-21): main.js's journalSend - a file over 25 MB sent in pieces of 4 MB (upload_start,
# upload_piece each in turn, each sent again up to 3 times when it fails, then the note's own request naming the upload),
# with the upload bar it drives - and the chip's download in parts (_journalFetchParts: Range, If-Range, each part asked
# for again when it fails, put together and checked against its SHA-256), lifted from an app tree and driven in headless
# Edge by client_big_tests.js against a fake $.ajax (the server's upload actions) and a fake fetch (the attachment action).
#   py -3 client_big.py [--app <app dir>] [--keep] [--tests <file>]      (no --app: live; reads js/main.js, js/jquery-3.7.1.min.js)
import os, re, shutil, subprocess, sys, tempfile, html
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
say = block('        function _journalChipSay(', '        // (2026-12-21, jfbig) A file over 25 MB downloads in parts', '_journalChipSay')
chip = block("        $(document).on('click', '.journal-attach-chip', function (e) {", '\n        });\n', 'the chip click') + '\n        });\n'
fail = block('        function journalFailText(xhr, fallback) {', '        window.Penumbra.journalFailText = journalFailText;', 'journalFailText')
k = mj.index('function _journalFmtSize(')
m = re.search(r'function _journalFmtSize\(.*?\n        \}\n', mj[k - 8:], re.S)
if not m: red('_journalFmtSize not found')
fmt = m.group(0)
caps = re.findall(r'\n(        var JOURNAL_ATTACH_(?:BIG_)?MAX_BYTES = [^;\n]+;)', mj)
if len(caps) != 2: red('the two file caps are not in main.js: ' + repr(caps))
jq = open(os.path.join(ST, 'js/jquery-3.7.1.min.js'), encoding='utf-8').read()
# Read in place (no page): every picker's and sender's cap is the 100 MB one - journalSend alone looks at 25 MB, to send a
# larger file in pieces - and every word of the cap on the page says 100 MB; penumbra_journal.js's composer and version
# form read main.js's cap and send through sendWithFile, as main.js's row card and Shared note box send through journalSend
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
sok('S-caps-senders', cmps.count('JOURNAL_ATTACH_BIG_MAX_BYTES') == 5 and len(small) == 1 and '!(+file.size > JOURNAL_ATTACH_MAX_BYTES)' in small[0], repr(cmps))
words = re.findall(r'(?:max|over) (\d+) MB', mjc)
sok('S-caps-words', len(words) >= 6 and all(w == '100' for w in words), repr(words))
sok('S-pj-caps', pjc.count('+P.journalAttachMaxBytes || 25 * 1048576') == 2, str(pjc.count('P.journalAttachMaxBytes')))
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
        + '\n'.join(caps) + '\n' + fmt + '\n' + fail + '\n' + upbar + '\n' + say + '\n' + parts + '\n' + chip
        + '\nwindow._T = { fmt: _journalFmtSize, parts: _journalFetchParts, MAX: JOURNAL_ATTACH_MAX_BYTES, BIG: JOURNAL_ATTACH_BIG_MAX_BYTES };\n})();\n'
        + tests + '\n</script></body></html>')
d = tempfile.mkdtemp(prefix='pnbbig_')   # %TEMP%, removed below (with the Edge profile) unless --keep
try:
    p = os.path.join(d, 'big.html')
    open(p, 'w', encoding='utf-8').write(page)
    r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + os.path.join(d, 'prof'),
                        '--virtual-time-budget=3600000', '--dump-dom', 'file:///' + p.replace('\\', '/')], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600)
    o = r.stdout; i, j = o.find('<pre id="out">'), o.find('</pre>', o.find('<pre id="out">'))
    res = o[i + 14:j] if i >= 0 and j > i else ('NO OUTPUT\n' + o[-800:] + '\n' + r.stderr[:500])
    res = html.unescape(res)
    print(re.sub(r'\nTOTAL pass=\d+ fail=\d+\s*$', '', res))   # the total is said below, with the checks read in place
finally:
    if '--keep' not in sys.argv: shutil.rmtree(d, ignore_errors=True)
t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', res)
print('\n'.join(SOUT))
if t: print('TOTAL pass=%d fail=%d' % (int(t.group(1)) + SN[0], int(t.group(2)) + SN[1]))   # with the page's
good = bool(t) and t.group(2) == '0' and int(t.group(1)) > 0 and SN[1] == 0
print('RESULT: ' + ('GREEN' if good else 'RED'))
sys.exit(0 if good else 1)
