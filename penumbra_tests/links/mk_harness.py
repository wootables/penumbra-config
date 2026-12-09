# links: harness.html = the pagerview harness (the REAL main.js on the saveconf fixture, shown V_ID V_NAME V_AMOUNT V_DATE V_LINK
# V_STATUS, hidden H_*; stubbed endpoints, a snapshot's load included) PLUS what a link needs:
#   a page is opened as /CASE/harness.html?<the link's own parameters>: the case is in the PATH, so the address holds nothing but the
#     link. The server (run.py) puts penumbraLinkHead()'s answer for that address first in the head, as index.php does.
#     A tab's first page starts with an empty browser; what a later one finds is what the pages before it left. /CASE~N/ = a setup of its own
#   LIFTED from the index.php under test: the answers bar, the "no rows match" box, the row limit button; #errorBox stands in the page
#   the real theme registry (themes.js, printed by themes_config.php), search_builder.js, penumbra_presets.js, penumbra_keys.js, the cards
#   window.__queries: every run the page sent, with its data. cfg.answer: what query.php says ({error: ...}, {data: []}), or a list, one a run
#   window.__files: every file the page handed to the browser (nothing reaches the disk)
#   cfg.range: { min, max } for a date prompt's autofill=. cfg.noCalc: the app's own switch for calculated columns is off
#   cfg.box: HTML that stands in the page from the start (the password box). window.__tick: the most sizes one turn of a timer read
import importlib.util, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = os.path.dirname(HERE)
if not os.path.isdir(os.path.join(TESTS, 'pagerview')):   # run from a copy outside the tests folder
    TESTS = os.environ.get('PNB_TESTS') or r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests'
_spec = importlib.util.spec_from_file_location('pagerview_mk_harness_lk', os.path.join(TESTS, 'pagerview', 'mk_harness.py'))
pv_harness = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pv_harness)
lift = pv_harness.lift

NAME = 'decodeURIComponent(location.pathname.split("/")[1])'


def build(index_src):
    src = pv_harness.build(index_src)

    def rep(old, new, n=1):
        nonlocal src
        if src.count(old) != n:
            raise SystemExit('anchor x%d: %r' % (src.count(old), old[:90]))
        src = src.replace(old, new)

    rep('<title>pagerview</title>', '<title>links</title>')
    rep('<html><head><meta charset="utf-8">', '<html><head><meta charset="utf-8"><!--LINKHEAD-->')
    # the case is in the path; the fixture reads ?scn= and ?pv= no more
    rep('window.__PVALL[new URLSearchParams(location.search).get("pv")]', 'window.__PVALL[%s]' % NAME)
    rep("if (!/[?&]pvkeep=1/.test(location.search)) localStorage.clear();", "if (!sessionStorage.getItem('lkBoots')) localStorage.clear();")
    # the page's parts
    bar = lift(index_src, r'<div id="promptInfoContainer">.*?<ul id="promptInfoList"></ul>\s*</div>', 'the answers bar')
    rep('<div id="reportSnippetOutput"></div>', bar + '<div id="reportSnippetOutput"></div>')
    rep('  <div id="errorBox"></div><div id="undo_text_container"></div>\n', '  <div id="undo_text_container"></div>\n  '
        + lift(index_src, r'<button id="toggleLimitBtn" class="toolbar-icon is-active" title[^\n]*?</button>', 'the row limit button') + '\n')
    rep('<div id="resultsHeader">\n', '<div id="errorBox" role="alert" aria-live="assertive"></div>\n<div id="resultsHeader">\n')
    rep('<div id="pivot-output-container" style="display:none"></div></div>',
        '<div id="pivot-output-container" style="display:none"></div>' + lift(index_src, r'<div id="pnbNoSearchMatches"[^>]*>.*?</div>', 'the "no rows match" box') + '</div>')
    # the registry, after the harness's own two themes
    rep("  window.PENUMBRA_LANDING_DEFAULT_THEME = 'theme-default';\n", "  window.PENUMBRA_LANDING_DEFAULT_THEME = 'theme-default';\n</script>\n<script src=\"themes.js\"></script>\n<script>\n")
    # what the page sends, and what it is answered
    rep('<script src="penumbra_userseg.js"></script>\n', """<script>
  (function () {
    var was = jQuery.ajax, all = window.__queryResponse;
    window.__queries = []; window.__files = []; window.__snapLoads = 0;
    if (window.__PV.box) document.addEventListener('DOMContentLoaded', function () { document.body.insertAdjacentHTML('beforeend', window.__PV.box); });
    // how many elements a timer asks for their size in one turn (:visible does): on a big report each answer takes the browser up to half a millisecond
    window.__tick = { most: 0, what: '' };
    var ow = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth'), reads = 0, every = window.setInterval;
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, enumerable: true, get: function () { reads++; return ow.get.call(this); } });
    window.setInterval = function (fn) {
      var a = Array.prototype.slice.call(arguments);
      if (typeof fn === 'function') a[0] = function () {
        var n = reads;
        try { return fn.apply(this, arguments); }
        finally { n = reads - n; if (n > window.__tick.most) window.__tick = { most: n, what: String(fn).replace(/\\s+/g, ' ').slice(0, 90) }; }
      };
      return every.apply(window, a);
    };
    jQuery.ajax = function (a, b) {
      var o = (typeof a === 'string') ? jQuery.extend({ url: a }, b || {}) : (a || {}), url = String(o.url || ''), C = window.__PV;
      if (/query\\.php/.test(url)) {
        var d = o.data;
        if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { var u = new URLSearchParams(d); d = {}; u.forEach(function (v, k) { d[k] = v; }); } }
        window.__queries.push({ url: url, data: d || {} });
        var ans = Array.isArray(C.answer) ? C.answer[Math.min(window.__queries.length, C.answer.length) - 1] : C.answer;
        if (ans && ans.status) {   // the call itself failed: 403, the sign-in ran out
          var no = jQuery.Deferred(), xhr = { status: ans.status, statusText: 'error', responseText: '', getResponseHeader: function () { return null; } };
          setTimeout(function () { if (o.error) o.error(xhr, 'error', ''); if (o.complete) o.complete(xhr, 'error'); no.reject(xhr, 'error', ''); }, 0);
          var np = no.promise(); np.abort = function () { }; return np;
        }
        window.__queryResponse = (ans === undefined || ans === null) ? all : ans;
      }
      // a date prompt's autofill=: the data's first and last dates
      if (/get_autofill_values\\.php/.test(url) && C.range) {
        var rg = jQuery.Deferred();
        setTimeout(function () { if (o.success) o.success(C.range); rg.resolve(C.range); }, 0);
        return rg.promise();
      }
      // a snapshot of another report: the server says whose it is
      if (/manage_snapshots\\.php/.test(url) && /action=load/.test(url) && C.snapOf && o.success) {
        window.__snapLoads++;
        var ok = o.success;
        o = jQuery.extend({}, o, { success: function (r) { if (r && r.data) { r.data.REPORT_SHORT_ID = C.snapOf; r.data.REPORT_TITLE = 'Another report'; } return ok.apply(this, arguments); } });
        return was.call(this, o);
      }
      return was.apply(this, arguments);
    };
    // a file: kept here, never saved
    var mk = URL.createObjectURL.bind(URL), blobs = {}, click = HTMLAnchorElement.prototype.click;
    URL.createObjectURL = function (b) { var u = mk(b); blobs[u] = b; return u; };
    HTMLAnchorElement.prototype.click = function () {
      if (!this.hasAttribute('download')) return click.call(this);
      var f = { name: this.getAttribute('download'), text: null, size: 0 }, b = blobs[this.href];
      window.__files.push(f);
      if (b) { f.size = b.size; b.text().then(function (t) { f.text = t; }); }
    };
  })();
</script>
<script src="penumbra_userseg.js"></script>
""")
    rep('<script src="main.js"></script>\n', '<script src="penumbra_presets.js"></script>\n<script src="penumbra_keys.js"></script>\n<script src="main.js"></script>\n<script src="search_builder.js"></script>\n')
    rep('<script src="penumbra_palette.js"></script>\n<script src="page.js"></script>\n',
        '<link rel="stylesheet" href="penumbra_cards.css">\n<script src="penumbra_cards.js"></script>\n<script src="page.js"></script>\n')
    # the download dialog with its link builder, and the Save dialog's list of changes, as the page has them (their PHP taken out)
    def block(start, end, what):
        a = index_src.find(start); b = index_src.find(end, a)
        if a < 0 or b < 0: raise SystemExit('lift: %s not found in index.php' % what)
        return re.sub(r'<\?(?:php|=).*?\?>', '', index_src[a:b], flags=re.S)
    rep('<div id="saveStateLightbox" class="help-lightbox" style="display:block">\n',
        block('<div id="downloadActionsLightbox"', '<div id="groupingLightbox"', 'the download dialog')
        + '<div id="saveStateLightbox" class="help-lightbox" style="display:block">\n'
        + '<div id="save-tab-server" class="save-tab-content">' + block('<div class="save-form-container" id="pnbSaveChg"', '<div id="serverSaveStatus"', 'the list of changes') + '</div>')
    # index.php leaves the calculated columns out for calc=off; a ?state= link's page has no report of its own (cfg.noState)
    rep('<script src="penumbra_calc.js"></script>\n',
        '<script>if (new URLSearchParams(location.search).getAll("calc").pop() !== "off" && !window.__PV.noCalc) document.write(\'<script src="penumbra_calc.js"></scr\' + \'ipt>\');</script>\n')
    rep('    if (penumbra_vars.reportVersion) penumbra_vars.reportVersion.id = "lrfix";\n',
        '    if (penumbra_vars.reportVersion) penumbra_vars.reportVersion.id = "lrfix";\n'
        '    if (window.__PV.noState) { penumbra_vars.preloadedState = null; penumbra_vars.reportVersion = null; }\n'
        # someone whose grant lets them edit the report, looking at it as a viewer: index.php says isAdmin AND noadm
        '    if (window.__PV.grant) penumbra_vars.isAdmin = true;\n')
    return src
