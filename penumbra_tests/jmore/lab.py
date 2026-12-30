# What the parts of this suite share: the page (index.php's own journal window, the whole js/penumbra_journal.js, the styles, and
# main.js's own code for private threads, mentions, names, links, file chips and the delete rule, lifted by name) and Edge.
import functools, html, os, re, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = os.environ.get('PNB_TESTS') or os.path.dirname(HERE)
for d in ('_lib', 'jfiles'): sys.path.append(os.path.join(TESTS, d))
import pnbserve, pnblift, days_lift, notecols_lift
EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = os.path.join(os.environ.get('PNB_PHP') or r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra', 'php.exe')
@functools.lru_cache(maxsize=None)   # (mutants.py builds 60 pages of one app)
def rd(p): return open(p, 'rb').read().replace(b'\x00', b'').decode('utf-8', 'replace').replace('\r\n', '\n')
def cut(s, a, b):
    i = s.find(a); j = s.find(b, i) if i >= 0 else -1
    if j < 0: raise SystemExit('RESULT: RED (the app has no "%s" ... "%s" any more)' % (a.strip()[:70], b.strip()[:70]))
    return s[i:j]
esc = lambda s: s.replace('</script', '<\\/script')
def text(n): return open(os.path.join(HERE, n), encoding='utf-8').read()
days = functools.lru_cache(maxsize=None)(days_lift.script)
@functools.lru_cache(maxsize=4)
def lifted(mj):
    """main.js's own code that the window uses"""
    chip = cut(mj, '        // ---- Shared note-attachment chip + image hover preview ----', '        // Compact age for the one-line ledger rows ("8d")')
    words = cut(mj, '        function journalFailText(xhr, fallback) {', '        // (2026-11-18) ...and the refusal')
    zoom = cut(mj, '    window.pnbZoomOf = function (el) {', '    // jQuery UI sortable writes its drag helper')
    priv = cut(mj, '        var _jPrivateReady = false;', "        // (jfdel) the Journal panel's list says it too")
    real = '\n'.join(pnblift.find(mj, n, lang='js')['text'] + ';' for n in ('linkifyNoteHtml', 'resolveJournalNames', 'journalMentionPillHtml', 'hydrateMentionPills', 'journalDeleteBar'))
    return chip, words, zoom, priv, real
def page(app, tests, before='', themes=None, edits=None):
    """edits: {file: [(old, new)]}, faults put in for this page only"""
    def f(n):
        s = rd(app + '/' + n)
        for a, b in (edits or {}).get(n, []):
            if s.count(a) != 1: raise SystemExit('RESULT: RED (a planted fault does not fit %s: %d times: %s)' % (n, s.count(a), a.strip()[:90]))
            s = s.replace(a, b)
        return s
    idx, mj = f('index.php'), f('js/main.js')
    panel = re.sub(r'<\?php.*?\?>', '', cut(idx, '<div id="journalLightbox"', '<!-- ================== VERSION HISTORY (report editors)'), flags=re.S)
    chip, words, zoom, priv, real = lifted(mj)
    css = ''.join('<style>' + f(n) + '</style>' for n in ('css/jquery-ui.css', 'css/main.css', 'css/density.css', 'css/penumbra_journal.css'))
    js = lambda *a: ''.join('<script>' + esc(x) + '</script>' for x in a)
    base = open(os.path.join(TESTS, 'jfiles', 'client_panel_base.js'), encoding='utf-8').read()
    return ('<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">' + css + (themes or '') + '</head><body>' + panel
        + '<pre id="out" style="position:static;white-space:pre-wrap">running</pre>'
        + js(f('js/jquery-3.7.1.min.js'), f('js/moment.min.js'), f('js/jquery-ui.min.js'), zoom, before, base, days(app))
        + js('(function () {\nvar escapeHtml = window.escHtml, _pnbUiShown = function (el) { return !!(el && el.getClientRects().length); };\n'
             'function jReportId() { return window.Penumbra.journalReportId; }\nfunction sharedOn() { return window._penumbraJournalNotesMode === "shared"; }\n' + notecols_lift.js(mj)
             + words + '\n' + chip + '\nwindow.Penumbra.journalNameCache = {};\n' + priv + '\n' + real + '\nwindow.Penumbra.linkifyNoteHtml = linkifyNoteHtml;\n})();')
        + js(f('js/penumbra_a11y.js'), f('js/penumbra_journal.js'), tests) + '</body></html>')
def edge(src, size='1364,900', virtual=240000, wait=600):
    d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbjm_'))
    try:
        p = os.path.join(d, 'p.html'); open(p, 'w', encoding='utf-8').write(src)
        env = dict(os.environ); env.pop('__COMPAT_LAYER', None)   # (Edge starts and gives nothing with it)
        r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + os.path.join(d, 'prof'), '--window-size=' + size]
                           + (['--virtual-time-budget=%d' % virtual] if virtual else []) + ['--dump-dom', 'file:///' + p.replace('\\', '/')],
                           capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=wait, env=env)
        o = r.stdout; i = o.find('<pre id="out"'); i = o.find('>', i) + 1 if i >= 0 else -1; j = o.find('</pre>', i)
        return html.unescape(o[i:j]) if i > 0 and j > i else 'NO OUTPUT\n' + o[-800:] + '\n' + r.stderr[:500]
    finally: pnbserve.end(d)
