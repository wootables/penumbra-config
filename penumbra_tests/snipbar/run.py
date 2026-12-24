r"""snipbar suite (2026-12-18): the strip under the Custom Code box (Undo / Redo, Tag Generator, Apply as I type, Apply)
under the SQL Editor and Custom Code boxes (one strip, moved to the box showing). One headless-Edge page: the REAL js/penumbra_snipbar.js and CodeMirror, with the
strip's markup cut from index.php. Then the hooks in main.js, index.php and main.css, read as text.

  py -3 run.py                     the live app
  py -3 run.py --app <dir>         a stage (index.php, js\, css\; missing files come from the live app)
Exit code 1 when anything failed.
"""
import argparse, html, os, re, shutil, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
HERE = os.path.dirname(os.path.abspath(__file__))
EDGE = next(p for p in (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe') if os.path.exists(p))
ap = argparse.ArgumentParser(); ap.add_argument('--app', default=LIVE)
a = ap.parse_args()
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
w = pnbserve.watch(tempfile.mkdtemp(prefix='pnbsb_'))
def src(rel):
    p = os.path.join(a.app, rel)
    return p if os.path.exists(p) else os.path.join(LIVE, rel)
def text(rel): return open(src(rel), 'rb').read().decode('utf-8', 'replace')
for rel in ('js/jquery-3.7.1.min.js', 'js/codemirror.min.js'):
    shutil.copyfile(src(rel), os.path.join(w, os.path.basename(rel)))
has_mod = os.path.exists(src('js/penumbra_snipbar.js'))
open(os.path.join(w, 'penumbra_snipbar.js'), 'wb').write(open(src('js/penumbra_snipbar.js'), 'rb').read() if has_mod else b'')
ix = text('index.php')
m1 = re.search(r'<div id="snipBar".*?\n            </div>', ix, re.S)
page = open(os.path.join(HERE, 'snipbar.html'), encoding='utf-8').read().replace('/*STRIP*/', m1.group(0) if m1 else '')
open(os.path.join(w, 'snipbar.html'), 'w', encoding='utf-8').write(page)
out = os.path.join(w, 'out.txt')
with open(out, 'wb') as fh:
    p = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--allow-file-access-from-files', '--user-data-dir=' + os.path.join(w, 'p'),
                          '--virtual-time-budget=20000', '--window-size=1200,800', '--dump-dom', 'file:///' + w.replace('\\', '/') + '/snipbar.html'], stdout=fh, stderr=subprocess.DEVNULL)
    try: p.wait(60)
    except subprocess.TimeoutExpired: pnbserve.end(os.path.join(w, 'p'))
m = re.search(r'RESULT(?:&gt;|>){2}(.*?)(?:&lt;|<){2}FIN', open(out, encoding='utf-8', errors='replace').read(), re.S)
res = html.unescape(m.group(1)).split(' ;; ') if m else ['FAIL the page gave no result']
def chk(name, cond): res.append(('PASS ' if cond else 'FAIL ') + name)
mj = text('js/main.js'); cs = text('css/main.css')
chk('20 index.php loads the module before main.js', 0 < ix.find('js/penumbra_snipbar.js?v=') < ix.find('<script defer src="js/main.js?v='))
chk('20 main.js sets the strip up with both editors', 'window.PenumbraSnipBar.init({' in mj and 'sql: editor, code: snippetEditor' in mj)
chk('20 an edit with the switch cleared by hand schedules no redraw', re.search(r"wantsLive\(\) === false\) \{\s*clearTimeout\(snippetRenderTimeout\); snippetRenderTimeout = null;\s*snippetRenderDeferredByCompletion = false;\s*window\.PenumbraSnipBar\.held\(\);\s*return;", mj) is not None)
chk('20 a redraw tells the strip it began', 'if (_snipBar) _snipBar.renderStart();' in mj)
chk('20 ticked by hand lifts the limit at both checks', mj.count('if (isLiveEdit && !_snipUserLive && _snipEstMs > _PNB_SNIP_LIVE_BUDGET_MS) executionBlocked = true;') == 2)
chk('20 the estimate reaches the strip from both checks', mj.count('_snipBar.estimate(_snipEstMs, _snipEstMs > _PNB_SNIP_LIVE_BUDGET_MS)') == 2)
chk('20 the notice is no longer drawn into the editor', 'snippet-manual-apply-container' not in mj and "css('padding-bottom', '36px')" not in mj and mj.count('_snipBarNote();') == 2)
chk('20 a tab switch places the strip before the box is measured', 0 < mj.find('window.PenumbraSnipBar.place();') < mj.find('// Handle CodeMirror refresh', mj.find('window.PenumbraSnipBar.place();')) and '$promptIcon.appendTo' not in mj)
chk('20 the strip is at the top of the SQL panel in the page, with the icon inside it', re.search(r'<div id="sql-editor-tab">\s*<\?php.*?\?>\s*<div id="snipBar"', ix, re.S) is not None and ix.index('id="snipBar"') < ix.index('<textarea id="sqlQuery"></textarea>') and ix.count('id="promptGeneratorIcon"') == 1 and 'sqlHistoryBtns' not in ix)
chk('20 the styles have the strip and the icon at home in it', '.snip-bar {' in cs and '#snipBarTag #promptGeneratorIcon {' in cs and '.snip-bar input.snip-switch:checked' in cs and '.snip-bar.snip-bar-sql .snip-only-code { display: none !important; }' in cs and '.snippet-manual-apply-btn.is-waiting' in cs and '.snippet-manual-apply-container' not in cs.replace('(.snippet-manual-apply-container)', ''))
tb = re.search(r'<div id="editor-toolbar-icons">.*?</div>', ix, re.S)
chk('21 the toolbar above no longer holds Run, Format SQL or the row limit', tb is not None and not re.search(r'id="(executeQuery|formatQuery|toggleLimitBtn)"', tb.group(0)) and 'id="saveQuery"' in tb.group(0) and 'id="toggleAiPanel"' in tb.group(0))
chk('21 the strip hides them under Custom Code', '.snip-bar:not(.snip-bar-sql) .snip-only-sql { display: none !important; }' in cs)
chk('22 word wrap left the toolbar above for the strip', tb is not None and 'toggleWordWrapBtn' not in tb.group(0) and ix.count('id="toggleWordWrapBtn"') == 1)
chk('22 the gutter\'s own fold-all icon is hidden: the strip has it', '#sql-editor-tab .gutter-fold-all-btn, #report-options-tab .gutter-fold-all-btn { display: none !important; }' in cs)
chk('22 the strip is a slim sub-toolbar', re.search(r'\.snip-bar \{[^}]*min-height: 30px;', cs) is not None and re.search(r'#snipBar \.toolbar-icon, #snipBarTag #promptGeneratorIcon \{[^}]*width: 24px;', cs) is not None)
chk('21 the console is three lines taller by default', re.search(r'#editorTabs \{\s*min-height: 355px;', cs) is not None)
chk('23 Escape in the find row or its box closes only the find row (main.js runs first)', mj.find('window.PenumbraSnipBar.closeFind();') != -1 and mj.find('window.PenumbraSnipBar.closeFind();') < mj.find('A01. (2026-11-14, popesc)'))
chk('23 ...and in the popped-out console, whose own Escape listener replays the key without its target', mj.count('window.PenumbraSnipBar.closeFind();') == 2 and mj.find('(2026-12-18, snipbar4) The editor strip\'s find row, as in the main handler') > mj.find('(2026-12-14, notesweep2) The comment editor of a Version History entry'))
chk('24 the browser\'s own scrollbars are hidden in the two editor boxes (CodeMirror draws its own)', '#sql-editor-tab .CodeMirror-scroll, #report-options-tab .CodeMirror-scroll { scrollbar-width: none; }' in cs and '#sql-editor-tab .CodeMirror-scroll::-webkit-scrollbar, #report-options-tab .CodeMirror-scroll::-webkit-scrollbar { display: none; }' in cs)
f = [r for r in res if not r.startswith('PASS ')]
for r in f: print('   ' + r)
print('TOTAL %d pass, %d fail   (%s)' % (len(res) - len(f), len(f), a.app))
pnbserve.end(w)
sys.exit(1 if f else 0)
