# A report's page: the REAL main.js and its modules in index.php's order, on the saveconf suite's page (300 rows, stubbed endpoints), with the chart builder's and the
# Auditor tab's own markup out of index.php. What it asks of the server is written down in window.ASKED ([url, data]).
from lab import *
TYPES = {'.js': 'text/javascript; charset=utf-8'}
STUBS = r'''
(function () {
  var was = jQuery.ajax; window.ASKED = [];
  jQuery.ajax = function (a, b) {
    var o = typeof a === 'string' ? jQuery.extend({ url: a }, b || {}) : (a || {}); ASKED.push([String(o.url || ''), o.data && typeof o.data === 'object' ? jQuery.extend({}, o.data) : null]);
    var jr = window.JOURNAL && /manage_journal\.php/.test(String(o.url)) ? JOURNAL(String(o.url), o) : null;
    if (!jr && !/get_audit_log\.php/.test(String(o.url))) return was.apply(this, arguments);
    var d = jQuery.Deferred(), r = jr || { status: 'success', counts: { total: 2, change: 2 }, kpis: null, data: [1, 2].map(function (i) { return { ID: i, ACTION: 'VIEW', USER_ID: 'jdoe', ACTION_TIME: '2026-12-0' + i + ' 10:00:00', SOURCE_DATA: null }; }) };
    setTimeout(function () { if (o.success) o.success(r, 'success', { status: 200 }); if (o.complete) o.complete({ status: 200 }, 'success'); d.resolve(r); }, 5);
    var p = d.promise(); p.abort = function () { }; return p;
  };
})();
'''
def hook(src):
    a = '$(document).ready(function () {'; i = src.find(a)
    if i < 0 or i > 400: raise SystemExit('RESULT: RED (main.js: its opening line)')
    return src[:i + len(a)] + "\n;window.__HC = { bso: buildStateObject, ev: function (s) { return eval(s); } };\n" + src[i + len(a):]
def report_pages(site, name, state='', head='', console=False):
    """Puts name.html (and the scripts made for it) on the site. state: JavaScript that changes the stored report `st`. console: the Auditor's part stands in the console, as in index.php."""
    h = rd(os.path.join(TESTS, 'saveconf', 'harness.html')); idx = rd(os.path.join(site.app, 'index.php')); bare = lambda t: re.sub(r'<\?php.*?\?>', '', t, flags=re.S)
    viz = bare(cut(idx, '<div id="visualizationLightbox"', '<?php if ($canEditLoadedReport): ?>')); aud = bare(cut(idx, '<div id="auditor-tab">', '<span id="auditLogStatus"')) + '</div>'
    jrn = bare(cut(idx, '<div id="journalLightbox"', '<!-- ================== VERSION HISTORY (report editors)'))
    body = cut(h, '<body', '<script>'); scr = re.findall(r'<script>(.*?)</script>', h, re.S); fix, stub = scr[0], scr[1]
    assert '__rowsFixture' in fix and 'jQuery.ajax' in stub
    one = lambda t, a, b: t.replace(a, b) if t.count(a) == 1 else (_ for _ in ()).throw(SystemExit('RESULT: RED (the page: %s x%d)' % (a[:60], t.count(a))))
    fix = one(fix, '    window.__STORED = st;', '    ' + state + '\n    window.__STORED = st;')
    body = one(body, '<button id="executeQuery">', '<button id="visualizeBtn">Chart</button><button id="executeQuery">').replace('<div id="zzHarnessPlumbing" style="display:none">', '<div id="zzHarnessPlumbing" style="position:absolute;left:-9999px">')
    site.pages['stubs.js'] = stub + STUBS; site.pages['main_hc.js'] = hook(rd(os.path.join(site.app, 'js', 'main.js'))); site.pages['help_stub.js'] = 'window.__HELP_STUB = "<div id=searchHelpLightbox></div>";'
    body = one(body, '<div id="saveStateLightbox" class="help-lightbox" style="display:block">', '<div id="saveStateLightbox" class="help-lightbox" style="display:none">')
    aud = '<div id="audWrap" style="display:none;padding:20px">' + aud + '</div>'
    if console: body, aud = one(body, '<div id="admWrapper"></div>', '<div id="admWrapper">' + aud + '</div>'), ''
    css = ''.join('<link rel="stylesheet" href="css/%s">' % c for c in dict.fromkeys(re.findall(r'<link rel="stylesheet"[^>]*href="css/([\w.\-]+\.css)', idx)))
    skip = {'landing.js', 'pinned_reports.js', 'penumbra_palette_boot.js', 'penumbra_aiprofile.js', 'penumbra_snipbar.js', 'penumbra_versions.js'}
    js = [j for j in re.findall(r'<script defer src="js/([\w.\-]+\.js)', idx) if j not in skip]
    if 'main.js' not in js or 'penumbra_daybox.js' not in js: raise SystemExit('RESULT: RED (index.php does not load the scripts)')
    # jQuery is ready as soon as the page is read, though later scripts are still on their way; a stub answers at once, so a busy PC could draw the rows before
    # penumbra_calc.js was there. A server's answer takes longer than that: here main.js waits for the last script.
    jq = next(j for j in js if j.startswith('jquery-3')); site.pages['js/' + jq] = rd(os.path.join(site.app, 'js', jq)) + '\n;jQuery.holdReady(true); document.addEventListener("DOMContentLoaded", function () { jQuery.holdReady(false); });\n'
    tags = ''.join('<script defer src="%s"></script>' % ('main_hc.js' if j == 'main.js' else 'js/' + j) + ('<script defer src="js/penumbra_snippet_help.js"></script><script defer src="stubs.js"></script><script defer src="help_stub.js"></script>' if j == 'pako.min.js' else '') for j in js)
    site.pages[name] = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>report</title>' + ERRS + css + head + '</head>' + one(body, '<div id="pnbStatusBar">', viz + jrn + '<button id="journalBtn">Journal</button>' + aud + '<div id="action_overlay"></div><div id="pnbStatusBar">') + '<script>' + fix + '</script>' + tags + '</body></html>'
def open_report(site, which, name, w=1364, h=900):
    p = Page(which, site.url + name + '?id=zzconf', w, h, ready='window.__HC && window.__queryDone >= 1 && document.querySelectorAll("#resultsTable tbody tr").length > 50', wait=60)
    p.until('!$("#loadingOverlay").is(":visible")', 10, 'x'); time.sleep(0.3); return p
def shown_dates(p): return p.js("return $('#resultsTable tbody tr:not(.search-hidden)').filter(':visible').length;")
