# The window's page: index.php's own journal window, every style sheet in the order the app loads them, the whole js/penumbra_journal.js and main.js's
# journal code (lifted by its words), over a server that is not there (screens.js). Each screen is a frame; measure.js reads its buttons.
import html, json, os, re, shutil, subprocess, sys, tempfile, threading
HERE = os.path.dirname(os.path.abspath(__file__)); TESTS = os.path.dirname(HERE)
for d in ('_lib', 'jfiles'): sys.path.append(os.path.join(TESTS, d))
import pnbserve, days_lift, rows_lift, notecols_lift
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = os.path.join(os.environ.get('PNB_PHP') or r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra', 'php.exe')
EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
MOUSE = '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4'   # headless Edge says it has no mouse
SCREENS = '''notes&adm=1 | notes&adm=1&get=1 | pick&ed=1 | up&ed=1 | jreply&ed=1 | jedit&ed=1 | jsearch | jinstall&adm=1 | jment | jmore | jhist&ed=1 | jhist&me1=1&days=1
  files&adm=1 | files&ed=1&get=1 | tick&ed=1 | search&ed=1 | nomatch&ed=1 | menu&adm=1 | delmenu&adm=1 | deleted&adm=1 | hold&adm=1 | held&adm=1&rh=1 | holdform&adm=1 | set&adm=1 | setsum&ed=1
  det&ed=1 | nv&ed=1 | vers&ed=1 | hist&ed=1 | zip&ed=1 | longrow&ed=1 | add&ed=1 | addlist&ed=1 | addfull&ed=1 | addno&ed=1&w=1 | adderr&ed=1 | addrun&ed=1 | addlost&ed=1 | addtold&ed=1 | addunread&ed=1
  card | cardpick | cardreply | cardedit | sn | snedit | rec | popbad | recdisc | recdisc&compose=1 | recnotes | chartbtn'''
SCREENS = [s.strip() for s in re.split(r'[|\n]', SCREENS) if s.strip()]
LINES = ['notes&adm=1', 'card', 'files&adm=1', 'jhist&ed=1', 'jment', 'sn', 'vers&ed=1', 'hist&ed=1', 'recdisc', 'recnotes', 'jreply&ed=1', 'held&adm=1&rh=1', 'deleted&adm=1']

def rd(p): return open(p, 'rb').read().replace(b'\0', b'').decode('utf-8', 'replace').replace('\r\n', '\n')
def cut(s, a, b, more=0):
    i = s.find(a); j = s.find(b, i) if i >= 0 else -1
    if j < 0: raise SystemExit('RESULT: RED (the app has no "%s" ... "%s" any more)' % (a.strip()[:70], b.strip()[:70]))
    return s[i:j + (len(b) if more else 0)]
def sheets(ix):   # index.php's own order; the journal's sheet comes with the window, at the end of the head
    head = ix.index('</head>'); at = [(m.start(), m.group(1)) for m in re.finditer(r"""href="(?:<\?php echo ')?css/([\w.-]+\.css)""", ix)]; th = ix.index('penumbra_emit_theme_css(')
    one = list(dict.fromkeys(n for p, n in at if p < th)); two = [n for p, n in at if th < p < head]; body = list(dict.fromkeys(n for p, n in at if p > head and n not in one + two))
    if 'main.css' not in one or 'penumbra_cards.css' not in body or 'penumbra_fields.css' not in body: raise SystemExit('RESULT: RED (index.php loads its style sheets in another way now)')
    return one, two + ['penumbra_journal.css'], body
def themes(app):
    t = subprocess.run([PHP, '-n', '-r', 'require $argv[1]; penumbra_emit_theme_css(); echo "<script>"; penumbra_emit_themes_js(); echo "</script>";', os.path.join(app, 'themes_config.php')], capture_output=True, text=True, encoding='utf-8').stdout
    if 'penumbra-theme-vars' not in t or 'PENUMBRA_THEMES' not in t: raise SystemExit('RESULT: RED (themes_config.php gave no themes: %s)' % t[:200])
    return t
def plant(d, page, name, sheet, old, new):   # the page once more, with one of its style sheets changed: the old words must be there once
    n = os.path.basename(sheet); s = open(os.path.join(d, n), encoding='utf-8', newline='').read(); h = open(os.path.join(d, page), encoding='utf-8').read(); l = '<link rel="stylesheet" href="%s">'
    if s.count(old) != 1: raise SystemExit('RESULT: RED (the planted fault %s does not fit %s: its words are there %d times: %s)' % (name, sheet, s.count(old), old.strip()[:90]))
    if h.count(l % n) != 1: raise SystemExit('RESULT: RED (the page loads %s %d times)' % (n, h.count(l % n)))
    open(os.path.join(d, name + '~' + n), 'w', encoding='utf-8', newline='').write(s.replace(old, new)); open(os.path.join(d, name + '~' + page), 'w', encoding='utf-8').write(h.replace(l % n, l % (name + '~' + n))); return name + '~' + page
STUBS = r'''
const penumbra_vars = { currentUserKey: Q.get('me') || 'me', isGlobalAdmin: Q.get('adm') === '1', canEditReport: Q.get('ed') === '1' || Q.get('adm') === '1', isAdmin: Q.get('adm') === '1', journalAccess: true };
window.Penumbra = window.Penumbra || {}; window.Penumbra.journalReportId = 'jj'; window.show_text = function () { }; $.fx.off = true;
var escapeHtml = window.Penumbra.escapeHtml = function (s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;'); };
'''
PRE = r'''(function () {   // main.js's journal code asks these of the rest of the app
var show_text = window.show_text, KEY_DIRTY_TIP = '', KEY_SEP = '\u241F';
function jReportId() { return 'jj'; } function keyCols() { return ['ID']; } function keyDirty() { return false; } function keyOnlyPasted() { return false; }
function _pnbKeyText(s) { return s; } function scheduleApply() { } function schedulePivotPaint() { } function refreshJournalDerivedViews() { }
function refreshCardNotes() { } function rowNotesActive() { return true; } function journalFailText(x, f) { return (x && x.responseJSON && x.responseJSON.message) || f; }
function rowNotesOf(k) { return (window._penumbraRowNotes || {})[k] || []; } function handleSessionExpiredError() { }
function noteStoreName(kind) { return kind === 'pivot' ? '_penumbraPivotNotes' : (kind === 'chart' ? '_penumbraChartNotes' : '_penumbraRowNotes'); }
function toggleColumnsList() { return []; } function rowKeyBlank() { return false; } function cardMentionWarn() { } function journalOnForEnc() { }
function cardDraftOf() { return null; } function draftsCollect() { } function cardDraftTake() { return null; } function pvDraftKey(k, key) { return k + '|' + key; } function cardDocPut() { } function cardRestoreLost() { }
function panelThread() { return null; } function cardTextOf(el) { return el ? el.textContent : ''; } function cardEditOpen($p, note) { setCardEdit($p, note); }
'''
POST = '\nwindow.PMAIN = { body: rowNotePanelBodyHtml, shared: sharedPanelHtml, sharedOpen: sharedOpen, sharedAdd: sharedAddFiles, sharedView: sharedViewHtml, keptDays: function (n) { _jFilesKept = n; }, canHide: function () { _jPrivateReady = true; }, question: journalFileRemoveQuestion };\n})();\n'

class Window:
    def __init__(self, app):
        self.d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbjb_')); self.n = 0; self.lock = threading.Lock()
        ix, mj = rd(os.path.join(app, 'index.php')), rd(os.path.join(app, 'js', 'main.js'))
        dlg = re.sub(r'<\?php.*?\?>', '', cut(ix, '<div id="journalLightbox"', '<!-- ================== VERSION HISTORY (report editors)'), flags=re.S)
        sym = re.search(r'<symbol id="pnbi-journal".*?</symbol>', ix, re.S).group(0)
        block = cut(mj, '        // Wrap http(s) URLs in the ALREADY-ESCAPED note html.', '        window.Penumbra.journalInlineNotes = {') + cut(mj[mj.index('        window.Penumbra.journalInlineNotes = {'):], '        window.Penumbra.journalInlineNotes = {', '        window.Penumbra = window.Penumbra || {};')
        lost = mj[mj.index('        window.Penumbra.journalNoAnswer = function'):]; k = lost.index('\n        };\n', lost.index('        window.Penumbra.journalFindSaved = function')) + len('\n        };\n')
        block = cut(mj, '    window.pnbZoomOf = function (el) {', '\n    };\n', 1) + 'window.Penumbra = window.Penumbra || {};\n' + lost[:k] + block
        one, two, body = sheets(ix); th = themes(app)
        for n in one + two + body: shutil.copyfile(os.path.join(app, 'css', n), os.path.join(self.d, n))
        for n in ('jquery-3.7.1.min.js', 'moment.min.js', 'penumbra_people.js', 'penumbra_a11y.js', 'penumbra_journal.js'): shutil.copyfile(os.path.join(app, 'js', n), os.path.join(self.d, n))
        L = lambda xs: ''.join('<link rel="stylesheet" href="%s">\n' % x for x in xs); S = lambda x: '<script src="%s"></script>\n' % x; I = lambda s: '<script>\n' + s.replace('</script', '<\\/script') + '\n</script>\n'
        own = lambda n: open(os.path.join(HERE, n), encoding='utf-8').read()
        open(os.path.join(self.d, 'p.html'), 'w', encoding='utf-8').write('<!DOCTYPE html>\n<html lang="en" class="pnb-root"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">\n'
            + L(one) + th + L(two) + '<script>window.Q = new URLSearchParams(location.search); window.ERR = []; window.addEventListener("error", function (e) { ERR.push(e.message + " @" + e.lineno); });</script>\n' + S('jquery-3.7.1.min.js') + S('moment.min.js')
            + '</head>\n<body>\n' + L(body) + '<svg style="display:none">' + sym + '</svg>\n<div id="behind"></div>\n' + dlg + I(STUBS) + S('penumbra_people.js') + I(days_lift.script(app)) + I(own('measure.js')) + I(own('screens.js'))
            + I(PRE + notecols_lift.js(mj) + block + POST) + I(rows_lift.script(app)) + S('penumbra_a11y.js') + S('penumbra_journal.js') + '<script>window.RUN();</script>\n</body></html>')
    def ask(self, frames, tries=3):
        """frames: <page>?s=<screen>&m=<measure>...; gives {frame: {err, out}}"""
        for i in range(tries):   # an Edge that gives nothing at a busy moment: once more
            with self.lock: self.n += 1; k = self.n
            f, prof = os.path.join(self.d, 'f%d.html' % k), os.path.join(self.d, 'prof%d' % k)
            open(f, 'w', encoding='utf-8').write('<!DOCTYPE html><html><body>' + ''.join('<iframe src="%s&f=%d" style="width:1000px;height:760px;border:0"></iframe>' % (html.escape(q), j) for j, q in enumerate(frames))
                + '<pre id="out">[]</pre><script>var A = []; window.addEventListener("message", function (e) { A.push(e.data); document.getElementById("out").textContent = JSON.stringify(A); });</script></body></html>')
            env = dict(os.environ); env.pop('__COMPAT_LAYER', None)   # (Edge starts and gives nothing with it)
            try: o = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--allow-file-access-from-files', '--user-data-dir=' + prof, '--window-size=1100,900', MOUSE, '--virtual-time-budget=60000', '--dump-dom',
                                     'file:///' + f.replace('\\', '/')], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=240, env=env).stdout
            except subprocess.TimeoutExpired: o = ''
            shutil.rmtree(prof, ignore_errors=True)
            m = re.search(r'<pre id="out"[^>]*>(.*?)</pre>', o, re.S); a = json.loads(html.unescape(m.group(1))) if m else []
            got = {frames[int(x['f'])]: x for x in a if x.get('f') is not None}
            if len(got) == len(frames): break
        return got
    def plant(self, name, *fault): return plant(self.d, 'p.html', name, *fault)
    def end(self): pnbserve.end(self.d)
