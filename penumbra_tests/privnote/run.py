# =============================================================================
# PRIVATE NOTES SUITE "privnote" - BROWSER HALF (2026-11-13, PRIVATE_NOTES_SPEC.md section 6)
#
# Built on notescol's harness: the REAL main.js (and the build's js/penumbra_journal.js,
# js/penumbra_cellsel.js, css/main.css) through the real run path, with the fake server
# answering row_notes / list with private_ready and a set_private that flips a thread.
# ?pv=1 gives K3 lee's private thread (902, pat replied 904) and lee's public root 905.
#   PV-box / -lock / -aud / -flipbtn / -line-*   the note card: the Private box, the lock, the
#        audience line, the author's flip, the line saying who will see the note
#   PV-post / -reply* / -edit    a new note asks for privacy; a reply takes its thread's; an edit keeps it
#   PV-flip* / PV-unflip*        Make private / Make visible to everyone: the question (D2, D6), the
#        request, the card after
#   PV-out-* / -newest / -cell-copy / -tip / -search   copies, downloads, emails and a copied cell leave
#        private notes out; the page's own search still finds them; the cell's tooltip counts them
#   PV-shared-*  a Shared-note report: no box on a row, a private note is never the row's note
#   PV-panel-*   the Journal panel: the box, the lock, the audience line, the flips, the post
#   PV-noready   no flag in the table yet: no box, no flip;  PV-del-*  the delete question (D7)
#   PV-sticky-*  (privbox) the box remembers its last setting per report, in this browser; card and panel share it
#   DP-* DI-* DL-* DF-* DE-* DK-* DX-*  (2026-12-23, ntsweep) a kept note comes back as it was left, whatever closed its box, and a row
#                keeps every unsent note it has: written by hand from what the reader did, on requests the driver holds back
#   MW-*         (2026-12-23, ntsweep) who is emailed, in the card's words and the panel's
#
#   ES-* PA-*    (2026-12-23, ntsweep) an edit on its way, in the card and in the panel: what is typed after Save, Reply clicked over it, the
#                box closed; what the panel's edit had put aside.  FL-* the line under a reply whose thread changes audience.
#   EK-* PK-*    (2026-12-23, ntsweep) an edit half typed when its box closes, or another note or a reply takes the box: kept, and said
#   EF-* PL-*    (2026-12-23, ntsweep) an edit of a private note whose thread was made visible to everyone meanwhile: refused once
#   NY-* PC-*    (2026-12-23, ntsweep) Save as Copy: kept notes come along, an edit open in the panel becomes the copy's own note
#
#   py -3 run.py [--app DIR] [--scn a,b] [--mutant NAME | --mutants] [--keep]
# Headless Edge over CDP; stages into %TEMP%; writes nothing to the webroot.
# =============================================================================
import json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import websocket
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # the test page's web server (_lib\README.md)
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception: pass

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_userseg.js', 'penumbra_people.js', 'penumbra_daybox.js']
SCN = ['card', 'flip', 'output', 'cellcopy', 'search', 'shared', 'panel', 'noready', 'delete', 'sticky',
       'draftpriv', 'draftinline', 'draftpanel', 'draftfile', 'draftpost', 'draftfail', 'draftedit', 'mailwords',
       'draftflip', 'draftswitch', 'drafthidden']
SCN += ['editsince', 'editreply', 'editinline', 'flipline', 'notecopy', 'panelaside', 'panelsince', 'panelcopy',
        'editkept', 'editflip', 'panelkept', 'panelflip',   # (2026-12-23, ntsweep)
        'flipkeeps', 'flipinline', 'gonekept', 'copyedit', 'copyreply', 'panelreply', 'panelmine', 'panelagain',
        'newwords', 'twoedits', 'flipaside', 'filealone', 'landfirst', 'flipkept', 'copyaside',
        'wordswhole', 'wordsreply', 'replytold', 'backlater', 'savetypo', 'replylate', 'swapped', 'putright', 'lastwords',
        'samewords', 'sentback', 'sentpanel', 'backcard', 'backpanel']
QS = {s: '&me=lee&pv=1' for s in SCN}
QS['output'] += '&nx=1'
QS['shared'] += '&shared=1'
QS['noready'] += '&pr=0'
EXPECT = {
    'card': ['PV-box', 'PV-lock', 'PV-aud', 'PV-flipbtn', 'PV-line-off', 'PV-line-me', 'PV-line-mention', 'PV-post', 'PV-post-keep',
             'PV-reply', 'PV-reply-post', 'PV-reply-after', 'PV-edit'],
    'flip': ['PV-flip-ask', 'PV-flip-post', 'PV-flip-after', 'PV-unflip-ask', 'PV-unflip-post', 'PV-unflip-after'],
    'output': ['PV-out-text', 'PV-out-cell', 'PV-newest', 'PV-preview-own', 'PV-tip'],
    'cellcopy': ['PV-cell-copy'],
    'search': ['PV-search'],
    'shared': ['PV-shared-of', 'PV-shared-nobox'],
    'panel': ['PV-panel-box', 'PV-panel-lock', 'PV-panel-aud', 'PV-panel-flips', 'PV-panel-line', 'PV-panel-post', 'PV-panel-keep'],
    'noready': ['PV-noready'],
    'delete': ['PV-del-private', 'PV-del-public'],
    'sticky': ['PV-sticky-off', 'PV-sticky-store', 'PV-sticky-open', 'PV-sticky-panel', 'PV-sticky-clear', 'PV-sticky-off-again',
               'PV-sticky-other', 'PV-sticky-nostorage'],   # (privbox) the box remembered per report
    # (2026-12-23, ntsweep) kept notes
    'draftpriv': ['DP-keep', 'DP-keep-post', 'DP-keep-next', 'DP-public', 'DP-public-post', 'DP-app', 'DP-app-post', 'DP-gone', 'DP-gone-shut',
                  'DP-open', 'DP-open-cancel', 'DP-add', 'DP-add-quick', 'DP-add-part'],
    'draftinline': ['DI-keep', 'DI-post', 'DI-public', 'DI-add', 'DI-cross', 'DI-hidden', 'DI-detached', 'DI-hidden-fail', 'DI-hidden-edit'],
    'draftpanel': ['DL-keep', 'DL-post', 'DL-public', 'DL-empty', 'DL-file', 'DL-open', 'DL-sent', 'DL-add', 'DL-add-part'],
    'draftfile': ['DF-doc', 'DF-doc-typed', 'DF-doc-post', 'DF-doc-gone'],
    'draftpost': ['DK-under', 'DK-second', 'DK-list', 'DK-panel', 'DK-priv', 'DK-filesince', 'DK-inline'],
    'draftfail': ['DX-priv', 'DX-both', 'DX-both-next', 'DX-back', 'DX-open', 'DX-open-next', 'DX-merge', 'DX-part', 'DX-reply', 'DX-ticked'],
    'draftedit': ['DE-back', 'DE-under', 'DE-refused', 'DE-refused-next', 'DE-gone', 'DE-open', 'DE-in-box'],
    'mailwords': ['MW-same', 'MW-card', 'MW-card-edit', 'MW-panel', 'MW-panel-edit', 'MW-peek', 'MW-peek-strip'],
    'draftflip': ['DV-ask', 'DV-said', 'DV-then', 'DV-kept', 'DV-once', 'DV-away', 'DV-cancel', 'DV-back', 'DV-plain', 'DV-inline', 'DV-drawn', 'DV-panel', 'DV-panel-said', 'DV-panel-then'],
    'draftswitch': ['DS-open', 'DS-private', 'DS-shut', 'DS-edit'],
    'drafthidden': ['DW-edit', 'DW-back', 'DW-under'],
}
EXPECT.update({
    'editsince': ['ES-land', 'ES-land-next', 'ES-same', 'ES-closed', 'ES-closed-next', 'ES-closed-fail', 'ES-put-back', 'ES-as-saved'],
    'editreply': ['ES-reply', 'ES-reply-fail', 'ES-reply-fail-next', 'ES-reply-gone', 'ES-reply-gone-next', 'ES-reply-since', 'ES-reply-since-next'],
    'editinline': ['ES-inline', 'ES-inline-next', 'ES-inline-reply', 'ES-inline-gone'],
    'flipline': ['FL-open', 'FL-typed', 'FL-close'],
    'notecopy': ['NY-kept', 'NY-edit'],
    'panelaside': ['PA-refused', 'PA-refused-post', 'PA-back', 'PA-edit-cancel', 'PA-closed-fail', 'PA-open-fail', 'PA-closed-land'],
    'panelsince': ['PA-since', 'PA-since-next', 'PA-since-closed', 'PA-reply-fail', 'PA-reply-fail-next', 'PA-reply-gone', 'PA-reply-since', 'PA-reply-since-next'],
    'panelcopy': ['PC-early', 'PC-edit', 'PC-post', 'PC-same', 'PC-list'],
    'editkept': ['EK-untouched', 'EK-back', 'EK-cancel', 'EK-saved', 'EK-same', 'EK-other', 'EK-reply', 'EK-now', 'EK-deleted', 'EK-inline', 'EK-inline-cancel', 'EK-inline-gone'],
    'editflip': ['EF-still', 'EF-public', 'EF-line', 'EF-said', 'EF-then', 'EF-away', 'EF-away-then'],
    'panelkept': ['PK-untouched', 'PK-back', 'PK-under', 'PK-same', 'PK-other', 'PK-reply', 'PK-now', 'PK-saved', 'PK-deleted'],
    'panelflip': ['PL-still', 'PL-said', 'PL-only', 'PL-then', 'PL-line'],
    'flipkeeps': ['FK-line', 'FK-edit', 'FK-back', 'FK-join', 'FK-refused', 'FK-said', 'FK-deleted', 'FK-gone'],
    'flipinline': ['FI-kept', 'FI-prefill', 'FI-card', 'FI-hidden', 'FI-word'],
    'gonekept': ['GK-card', 'GK-list', 'GK-inline'],
    'copyedit': ['NY-inline'],
    'copyreply': ['NY-early'],
    'panelreply': ['PR-line', 'PR-once', 'PR-file', 'PR-gone', 'PR-sent', 'PR-copy'],
    'panelmine': ['PM-reply', 'PM-edit'],
    'panelagain': ['PG-shut', 'PG-post', 'PG-edit', 'PG-flip', 'PG-delete'],
    'newwords': ['NW-inline', 'NW-said', 'NW-back', 'NW-idle', 'NW-card', 'NW-card-back', 'NW-panel', 'NW-panel-back'],
    'twoedits': ['TE-open', 'TE-shut', 'TE-boxes', 'TE-more', 'TE-reply', 'TE-folded'],
    'flipaside': ['FA-card', 'FA-panel'],
    'filealone': ['FH-card', 'FH-open', 'FH-panel'],
    'landfirst': ['LF-base', 'LF-said', 'LF-wait'],
    'flipkept': ['FP-panel', 'FP-typed', 'FP-card', 'FP-draft'],
    'copyaside': ['CA-panel'],
    'samewords': ['WW-same', 'WW-typo', 'WW-other', 'WW-few', 'WW-between', 'WW-marks', 'WW-some', 'WW-none', 'WW-holds'],
    'backcard': ['BC-cross', 'BC-gone', 'BC-out', 'BC-out-reply', 'BC-out-gone', 'BC-out-shut', 'BC-out-words', 'BC-out-again', 'BC-name', 'BC-left', 'BC-left-file', 'BC-next', 'BC-line', 'BC-line-file', 'BC-goes', 'BC-stop'],
    'backpanel': ['BP-cross', 'BP-gone', 'BP-own', 'BP-open', 'BP-again', 'BP-new', 'BP-next', 'BP-two', 'BP-copy', 'BP-file', 'BP-line-file', 'BP-line', 'BP-name', 'BP-flip', 'BP-stop', 'BP-toast'],
    'sentback': ['SB-emptied', 'SB-emptied-saved', 'SB-mark', 'SB-third', 'SB-behind', 'SB-flip', 'SB-only', 'SB-out', 'SB-out-open', 'SB-same', 'SB-stop', 'SB-stop-only', 'SB-begins'],
    'sentpanel': ['SP-emptied', 'SP-emptied-saved', 'SP-mark', 'SP-third', 'SP-third-words', 'SP-flip', 'SP-only', 'SP-only-out', 'SP-stop', 'SP-toast', 'SP-toast-box', 'SP-toast-out'],
    'wordswhole': ['WH-idle', 'WH-typed', 'WH-panel'],   # (2026-12-24) the last note reader's findings
    'wordsreply': ['WR-empty', 'WR-typed', 'WR-private'],
    'replytold': ['RT-card', 'RT-card-cancel', 'RT-card-post', 'RT-card-empty', 'RT-card-thread', 'RT-panel', 'RT-panel-post', 'RT-panel-empty'],
    'backlater': ['BL-wait', 'BL-back', 'BL-base', 'BL-open', 'BL-open-base'],
    'savetypo': ['SY-one', 'SY-idle', 'SY-later', 'SY-tick', 'SY-tick-cancel'],
    'replylate': ['RL-card', 'RL-card-thread', 'RL-card-saved', 'RL-join', 'RL-panel', 'RL-panel-edit', 'RL-panel-since', 'RL-panel-refused', 'RL-panel-gone'],
    'swapped': ['SW-card', 'SW-card-more', 'SW-card-saved', 'SW-card-file', 'SW-card-only', 'SW-card-nofile', 'SW-panel', 'SW-panel-private', 'SW-panel-file', 'SW-panel-only'],
    'putright': ['PR-card', 'PR-card-other', 'PR-card-out', 'PR-card-reply', 'PR-card-cancel', 'PR-card-unread', 'PR-panel', 'PR-panel-other', 'PR-panel-cancel',
                 'PR-card-words', 'PR-card-file', 'PR-card-gone', 'PR-card-blind', 'PR-panel-words', 'PR-panel-marks', 'PR-panel-out', 'PR-panel-file'],
    'lastwords': ['LW-card-two', 'LW-card-one', 'LW-card-taken', 'LW-card-again', 'LW-card-shut', 'LW-card-late', 'LW-card-toast', 'LW-panel-taken', 'LW-panel-again', 'LW-panel-two', 'LW-panel-gone', 'LW-panel-toast', 'LW-panel-toast-text'],
})
CONTROL_RED = None

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
app_dir = opt('--app', APP)
scn_arg = opt('--scn', None)
one_mutant = opt('--mutant', None)
all_mutants = flag('--mutants')
control = flag('--control')
keep = flag('--keep')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
# An edit with a third element "css" applies to main.css instead of main.js (2026-10-14).
MUTANTS = {k: ([tuple(e) for e in v['edits']], v['must'], v['scn']) for k, v in json.load(open(os.path.join(HERE, 'mutants_browser.json'), encoding='utf-8')).items()} \
    if os.path.exists(os.path.join(HERE, 'mutants_browser.json')) else {}

def read_b(p): return open(p, 'rb').read().decode('utf-8', 'surrogateescape')
def lift_panel(index_text):
    a = index_text.find('<div id="journalRowConfig"')
    if a < 0: raise SystemExit('index.php: no #journalRowConfig')
    depth, i = 0, a
    while True:
        o = index_text.find('<div', i); c = index_text.find('</div>', i)
        if c < 0: raise SystemExit('index.php: #journalRowConfig never closes')
        if o != -1 and o < c: depth += 1; i = o + 4
        else:
            depth -= 1; i = c + 6
            if depth == 0: break
    block = index_text[a:i]
    if '<?' in block: raise SystemExit('index.php: PHP inside #journalRowConfig - the lift needs updating')
    return block
def lift_div(index_text, marker):
    a = index_text.find('<div id="%s"' % marker)
    if a < 0: raise SystemExit('index.php: no #' + marker)
    depth, i = 0, a
    while True:
        o = index_text.find('<div', i); c = index_text.find('</div>', i)
        if c < 0: raise SystemExit('index.php: #%s never closes' % marker)
        if o != -1 and o < c: depth += 1; i = o + 4
        else:
            depth -= 1; i = c + 6
            if depth == 0: break
    return index_text[a:i]

def hook(src):
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    names = ['getExportData', 'buildStateObject', 'generateWysiwygHtml', 'penumbraNotesColSkipped', 'runTableSearch', 'createXlsxWorkbook']
    h = ('\r\n;try { window.__JR = {}; } catch (e) { window.__JR_ERR = String(e); }\r\n'
         'try { [' + ','.join('"%s"' % n for n in names) + '].forEach(function (k) { try { window.__JR[k] = eval(k); } catch (e) { (window.__JR_MISSING = window.__JR_MISSING || []).push(k); } }); } catch (e) { window.__JR_ERR2 = String(e); }\r\n')
    out = src[:i] + ';(function () {' + h + src[i + len(anchor):]
    j = out.rfind('});')
    out = out[:j] + '})();' + out[j + 3:]
    hl = '    function hideLoading() {\r\n'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    return out.replace(hl, hl + '        window.__JR_HIDES = (window.__JR_HIDES || 0) + 1;\r\n')
def mutate(src, name, which='js'):
    for e in MUTANTS[name][0]:
        old, new = e[0], e[1]
        if (e[2] if len(e) > 2 else 'js') != which: continue
        # (2026-11-12) only a CRLF file takes CRLF anchors: main.css went LF in e65935d (main.js is still CRLF)
        if '\r\n' in src: old = old.replace('\n', '\r\n'); new = new.replace('\n', '\r\n')
        if src.count(old) != 1: raise SystemExit("mutant '%s': anchor found %d times: %r" % (name, src.count(old), old[:90]))
        src = src.replace(old, new)
    return src

stage = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_pvb_'))
if not re.search(r'pnb_pvb_[^\\/]+$', stage): raise SystemExit('bad stage dir')
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
# round 4: ExcelJS where createXlsxWorkbook() loads it (js/...), and the cell-selection module of the build
os.makedirs(os.path.join(stage, 'js'), exist_ok=True)
shutil.copyfile(os.path.join(APP, 'js', 'exceljs-4.4.0.min.js'), os.path.join(stage, 'js', 'exceljs-4.4.0.min.js'))
_csel = os.path.join(app_dir, 'js', 'penumbra_cellsel.js')
# round 7: the journal panel's module and stylesheet of the build
for _jf, _jdst in (('js/penumbra_journal.js', 'penumbra_journal_nc.js'), ('css/penumbra_journal.css', 'penumbra_journal.css')):
    _jsrc = os.path.join(app_dir, *_jf.split('/'))
    shutil.copyfile(_jsrc if os.path.exists(_jsrc) else os.path.join(APP, *_jf.split('/')), os.path.join(stage, _jdst))
journal_text = read_b(os.path.join(stage, 'penumbra_journal_nc.js'))   # (2026-10-29) a mutant may take the journal panel's file too ('journal')
shutil.copyfile(_csel if os.path.exists(_csel) else os.path.join(APP, 'js', 'penumbra_cellsel.js'), os.path.join(stage, 'penumbra_cellsel.js'))
css_text = read_b(os.path.join(app_dir, 'css', 'main.css'))
open(os.path.join(stage, 'main.css'), 'wb').write(css_text.encode('utf-8', 'surrogateescape'))
shutil.copyfile(os.path.join(HERE, 'driver.js'), os.path.join(stage, 'driver.js'))
harness = open(os.path.join(HERE, 'harness.html'), encoding='utf-8').read()
if harness.count('<!--JR_VIEW_OPTIONS-->') != 1: raise SystemExit('harness: splice marker missing')
open(os.path.join(stage, 'parity.json'), 'w').write('null')   # (notescol's parity fixture: not used here)

def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
hp, dp = free_port(), free_port()
srv = pnbserve.start(hp, stage)
edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync',
                         '--disable-extensions', '--user-data-dir=' + os.path.join(stage, 'profile'), '--window-size=1500,900',
                         '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4',
                         '--remote-debugging-port=%d' % dp, '--remote-allow-origins=*', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def jget(p, m='GET'):
    return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d%s' % (dp, p), method=m), timeout=15).read().decode())
for _ in range(900):
    try: jget('/json/version'); break
    except Exception: time.sleep(0.2)

def run_page(scn):
    t = jget('/json/new?about:blank', 'PUT')
    ws = websocket.create_connection(t['webSocketDebuggerUrl'], timeout=300, suppress_origin=True)
    n = [0]
    def call(m, p=None):
        n[0] += 1; mid = n[0]
        ws.send(json.dumps({'id': mid, 'method': m, 'params': p or {}}))
        while True:
            r = json.loads(ws.recv())
            if r.get('id') == mid: return r.get('result', {})
    try:
        call('Network.enable')
        call('Network.setCacheDisabled', {'cacheDisabled': True})
        call('Emulation.setFocusEmulationEnabled', {'enabled': True})
        pnbserve.open_page(call, 'http://127.0.0.1:%d/harness.html?id=jrfix&scn=%s%s' % (hp, scn, QS.get(scn, '')))
        t0 = time.time()
        while time.time() - t0 < 180:
            time.sleep(0.25)
            v = call('Runtime.evaluate', {'expression': 'window.__JRDONE ? JSON.stringify(window.__JRRESULT) : null', 'returnByValue': True}).get('result', {}).get('value')
            if v: return json.loads(v)
        return {'fatal': 'timeout (180 s)'}
    finally:
        try: ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (dp, t['id']), timeout=10).read()
        except Exception: pass

def run_build(text, index_text, scns):
    open(os.path.join(stage, 'main_jr.js'), 'wb').write(hook(text).encode('utf-8', 'surrogateescape'))
    _h = harness.replace('<!--JR_VIEW_OPTIONS-->', lift_panel(index_text))
    if '<!--NC_JOURNAL_LIGHTBOX-->' in _h: _h = _h.replace('<!--NC_JOURNAL_LIGHTBOX-->', lift_div(index_text, 'journalLightbox'))
    open(os.path.join(stage, 'harness.html'), 'w', encoding='utf-8').write(_h)
    return {s: run_page(s) for s in scns}

def evaluate(res, scns):
    out = []
    for s in scns:
        r = res.get(s, {})
        got = {a['id']: a for a in (r.get('asserts') or [])}
        for aid in EXPECT[s]:
            if aid in got: out.append((aid, got[aid]['ok'], got[aid]['detail']))
            else: out.append((aid, False, 'NOT RECORDED' + (' | fatal: ' + (r.get('fatal') or '')[:300] if r.get('fatal') else '')))
        for aid, a in got.items():
            if aid not in EXPECT[s]: out.append((aid, a['ok'], 'UNEXPECTED ID ' + a['detail']))
        out.append(('E-' + s, not r.get('errors') and not r.get('hookErr') and not r.get('missing') and not r.get('fatal'),
                    'errors %s hook %s missing %s fatal %s' % (r.get('errors'), r.get('hookErr'), r.get('missing'), (r.get('fatal') or '')[:200])))
    return out

try:
    cand_text = read_b(os.path.join(app_dir, 'js', 'main.js'))
    index_text = read_b(os.path.join(app_dir, 'index.php'))
    print('build: %s%s' % (app_dir, '   (CONTROL: the build before the change)' if control else ''))
    names = [s for s in SCN if not scn_arg or s in scn_arg.split(',')]
    if all_mutants or one_mutant:
        ok = bad = 0
        for m in (one_mutant.split(',') if one_mutant else list(MUTANTS)):
            edits, must, mscn = MUTANTS[m]
            sc = [s for s in (mscn or names) if s in names]
            open(os.path.join(stage, 'main.css'), 'wb').write(mutate(css_text, m, 'css').encode('utf-8', 'surrogateescape'))
            open(os.path.join(stage, 'penumbra_journal_nc.js'), 'wb').write(mutate(journal_text, m, 'journal').encode('utf-8', 'surrogateescape'))
            res = evaluate(run_build(mutate(cand_text, m), index_text, sc), sc)
            red = [a for a, p, _ in res if not p]
            if must is None:
                print('  EXPLORE mutant %-12s red: %s' % (m, ' '.join(red) or '(nothing)'))
                for a, p, d in res:
                    if not p: print('        %-16s %s' % (a, d[:300]))
                bad += 1; continue
            good = sorted(red) == sorted(must)
            ok += good; bad += (not good)
            print('  %s  mutant %-12s turns %s red   [red: %s]' % ('PASS' if good else 'FAIL', m, ' '.join(must) or '(nothing)', ' '.join(red)))
            if not good:
                for a, p, d in res:
                    if not p: print('        %-16s %s' % (a, d[:300]))
        print('SUMMARY mutants ok=%d bad=%d' % (ok, bad))
        print('RESULT: GREEN' if bad == 0 and ok > 0 else 'RESULT: RED')
    else:
        res = evaluate(run_build(cand_text, index_text, names), names)
        p = f = 0; failed = []
        for a, passed, d in res:
            print('  %s  %-16s %s' % ('PASS' if passed else 'FAIL', a, d[:420]))
            if passed: p += 1
            else: f += 1; failed.append(a)
        print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
        if control:
            if CONTROL_RED is None:
                print('CONTROL: not frozen yet - red set: %s' % ' '.join(failed)); print('RESULT: RED')
            else:
                want = [a for a in CONTROL_RED if any(a in EXPECT[s] or a == 'E-' + s for s in names)]
                print('CONTROL: %s' % ('as expected' if sorted(failed) == sorted(want) else 'NOT as expected (want red: %s)' % ' '.join(want)))
                print('RESULT: GREEN' if sorted(failed) == sorted(want) else 'RESULT: RED')
        else:
            print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
finally:
    pnbserve.end(stage, srv, keep=keep)
