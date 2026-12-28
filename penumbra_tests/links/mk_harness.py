# links: harness.html = the pagerview harness (the REAL main.js on the saveconf fixture, shown V_ID V_NAME V_AMOUNT V_DATE V_LINK
# V_STATUS, hidden H_*; stubbed endpoints, a snapshot's load included) PLUS what a link needs:
#   a page is opened as /CASE/harness.html?<the link's own parameters>: the case is in the PATH, so the address holds nothing but the
#     link. The server (run.py) puts penumbraLinkHead()'s answer for that address first in the head, as index.php does.
#     A tab's first page starts with an empty browser; what a later one finds is what the pages before it left. /CASE~N/ = a setup of its own
#   LIFTED from the index.php under test: the answers bar, the "no rows match" box, the row limit button; #errorBox stands in the page
#   the real theme registry (themes.js, printed by themes_config.php), search_builder.js, penumbra_presets.js, penumbra_keys.js, the cards
#   window.__queries: every run the page sent, with its data. cfg.answer: what query.php says ({error: ...}, {data: []}), or a list, one a run
#   window.__files: every file the page handed to the browser (nothing reaches the disk)
#     { status: 404, json: {error: ...} }: the call fails with that answer
#   cfg.miss: 'not_found' | 'denied', the ID names no report; cfg.instead: what index.php offers then
#   cfg.range: { min, max } for a date prompt's autofill=. cfg.noCalc: the app's own switch for calculated columns is off
#   cfg.snaps: { id: { js: 'return R.slice(0, 5)' (the fixture's rows), name, at, by, notes, pin, prompts, search, report, cols, fail: 500, raw: its data as text } };
#     cfg.json: what index.php?json=1 says; cfg.live: the rows of a run, by what it sent; cfg.slow: ms a run takes, or a list, one a run; cfg.vars: more penumbra_vars;
#     cfg.old: the state of an earlier version (asof=). A file's bytes: window.__files[i].blob
#   cfg.box: HTML that stands in the page from the start (the password box). cfg.early: JavaScript run while the page still opens. cfg.jbtn: the journal's button is on the page. cfg.pal: so is Quick actions. window.__tick: the most sizes one turn of a timer read
import importlib.util, json, os, re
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
        + lift(index_src, r'<button id="toggleLimitBtn" class="[^"]*\btoolbar-icon is-active" title[^\n]*?</button>', 'the row limit button') + '\n')   # (2026-12-19) snipbar added a class before toolbar-icon
    rep('<div id="resultsHeader">\n', '<div id="errorBox" role="alert" aria-live="assertive"></div>\n<div id="resultsHeader">\n')
    rep('<div id="pivot-output-container" style="display:none"></div></div>',
        '<div id="pivot-output-container" style="display:none"></div>' + lift(index_src, r'<div id="pnbNoSearchMatches"[^>]*>.*?</div>', 'the "no rows match" box') + '</div>')
    # the registry, after the harness's own two themes
    rep("  window.PENUMBRA_LANDING_DEFAULT_THEME = 'theme-default';\n", "  window.PENUMBRA_LANDING_DEFAULT_THEME = 'theme-default';\n</script>\n<script src=\"themes.js\"></script>\n<script>\n")
    # what the page sends, and what it is answered
    rep('<script src="penumbra_userseg.js"></script>\n', """<script>
  (function () {
    var was = jQuery.ajax, all = window.__queryResponse;
    window.__queries = []; window.__files = []; window.__snapLoads = 0; window.__lookups = [];
    if (window.__PV.box) document.addEventListener('DOMContentLoaded', function () { document.body.insertAdjacentHTML('beforeend', window.__PV.box); });
    // cfg.early: what somebody does while the page is still opening
    if (window.__PV.early) document.addEventListener('DOMContentLoaded', function () { (new Function('return (async () => {' + window.__PV.early + '})()'))(); });
    // how many elements a timer asks for their size in one turn (:visible does): on a big report each answer takes the browser up to half a millisecond
    window.__tick = { most: 0, what: '' };
    var ow = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth'), reads = 0, every = window.setInterval;
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, enumerable: true, get: function () { reads++; return ow.get.call(this); } });
    // (2026-12-27, faultfix3) ...or whether they show: since uifast the app's :visible asks checkVisibility first, and this count stood still
    var cv = Element.prototype.checkVisibility;
    if (cv) Element.prototype.checkVisibility = function () { reads++; return cv.apply(this, arguments); };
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
        if (ans && ans.status) {   // the call itself failed: 403, the sign-in ran out; with json, what it says about it
          var no = jQuery.Deferred(), xhr = { status: ans.status, statusText: 'error', responseText: ans.json ? JSON.stringify(ans.json) : '', responseJSON: ans.json, getResponseHeader: function () { return null; } };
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
      // a list from the database, searched as get_autofill_values.php does: every word of the term somewhere in what is shown, accents ignored.
      // cfg.list: texts, or { label, value }. cfg.listFails: the lookup fails ('late': after jQuery's own time for it). cfg.listMs: how long it takes. window.__lookups: what was asked
      if (/get_autofill_values\\.php/.test(url) && C.list) {
        var lq = jQuery.Deferred(), ld = o.data || {}, byV = !!ld.valueColumn && String(ld.column).indexOf('CONCAT(' + ld.valueColumn + ',') === 0;
        var up = function (x) { return String(x).normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toUpperCase(); };
        var lw = String(ld.term || '').split(/[\\s,]+/).filter(Boolean).slice(0, 10).map(up);
        var lr = C.list.map(function (r) { return (typeof r === 'string') ? r : { label: byV ? r.value + ' ' + r.label : r.label, value: r.value }; })
          .filter(function (r) { var t = up(typeof r === 'string' ? r : r.label); return lw.every(function (w) { return t.indexOf(w) >= 0; }); }).slice(0, 10000);
        window.__lookups.push((byV ? 'value: ' : '') + (ld.term || ''));
        setTimeout(function () {
          if (C.listFails === 'late') {   // what jQuery makes of a request that takes too long: status 0, and the page's net hears of it, unless the request says no
            var lx = { status: 0, statusText: 'timeout', responseText: '', getResponseHeader: function () { return null; } };
            if (o.error) o.error(lx, 'timeout', 'timeout'); if (o.global !== false) jQuery.event.trigger('ajaxError', [lx, o, 'timeout']); lq.reject(lx, 'timeout', 'timeout'); return;
          }
          if (C.listFails) { var x = { status: 500, statusText: 'error', responseText: '{"error":"A database error occurred."}', responseJSON: { error: 'A database error occurred.' } }; if (o.error) o.error(x, 'error', ''); if (o.complete) o.complete(x, 'error'); lq.reject(x, 'error', ''); return; }
          if (o.success) o.success(lr); if (o.complete) o.complete({ status: 200 }, 'success'); lq.resolve(lr);
        }, C.listMs || 5);
        return lq.promise();
      }
      // a snapshot of another report: the server says whose it is
      if (/manage_snapshots\\.php/.test(url) && /action=load/.test(url) && C.snapOf && o.success) {
        window.__snapLoads++;
        var ok = o.success;
        o = jQuery.extend({}, o, { success: function (r) { if (r && r.data) { r.data.REPORT_SHORT_ID = C.snapOf; r.data.REPORT_TITLE = 'Another report'; } return ok.apply(this, arguments); } });
        return was.call(this, o);
      }
      var slow = Array.isArray(C.slow) ? C.slow[Math.min(window.__queries.length, C.slow.length) - 1] : C.slow;
      if (slow && /query\\.php/.test(url)) {   // a run takes cfg.slow ms (a list: one a run). Stopped or overtaken, it ends as jQuery ends it
        var self = this, args = arguments, kept = window.__queryResponse, w = jQuery.Deferred(), gone = false;
        var later = setTimeout(function () { gone = true; window.__queryResponse = kept; was.apply(self, args).then(function () { w.resolve.apply(w, arguments); }, function () { w.reject.apply(w, arguments); }); }, slow);
        var wp = w.promise();
        wp.abort = function () {
          if (gone) return;
          gone = true; clearTimeout(later);
          var ax = { status: 0, statusText: 'abort', responseText: '', getResponseHeader: function () { return null; } };
          if (o.error) o.error(ax, 'abort', 'abort'); if (o.complete) o.complete(ax, 'abort'); w.reject(ax, 'abort', 'abort');
        };
        return wp;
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
      f.blob = b; if (b) { f.size = b.size; b.text().then(function (t) { f.text = t; }); }
    };
  })();
</script>
<script src="penumbra_userseg.js"></script>
""")
    rep('<script src="main.js"></script>\n', '<script src="penumbra_presets.js"></script>\n<script src="penumbra_keys.js"></script>\n<script src="main.js"></script>\n<script src="search_builder.js"></script>\n')
    rep('<script src="penumbra_palette.js"></script>\n<script src="page.js"></script>\n',
        '<link rel="stylesheet" href="penumbra_cards.css">\n<script src="penumbra_cards.js"></script>\n'
        '<script>if (window.__PV.pal) document.write(\'<script src="penumbra_palette_boot.js" data-js="penumbra_palette.js" data-css="penumbra_palette.css"></scr\' + \'ipt>\');</script>\n<script src="page.js"></script>\n')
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
        '    if (window.__PV.grant) penumbra_vars.isAdmin = true;\n'
        # the ID names no report: index.php sends a placeholder for its state, and says so (cfg.miss) with what it offers instead (cfg.instead)
        '    penumbra_vars.reportMiss = window.__PV.miss || null; penumbra_vars.reportInstead = window.__PV.instead || null;\n'
        '    if (window.__PV.miss) { penumbra_vars.reportVersion = null; penumbra_vars.preloadedState = window.__PV.miss === "denied"\n'
        '      ? { query: "SELECT \'Access Denied\' AS Error FROM DUAL", reportTitle: "Access Denied" }\n'
        '      : { query: "SELECT \'Report Not Found (ID: x)\' AS Error FROM DUAL", reportTitle: "Report Not Found" }; }\n')
    # ---- snapshots: their list and their rows, the JSON API, an earlier version, the status bar's chips (cfg.snaps json vars old live slow)
    def cut(a, b, what):
        i = index_src.find(a); j = index_src.find(b, i + 1)
        if i < 0 or j < 0: raise SystemExit('cut: %s not found' % what)
        return re.sub(r'<\?(?:php|=).*?\?>', '', index_src[i:j], flags=re.S)
    if 'id="pnbCardsHost"' not in src:
        m = re.search(r'<div id="pivot-output-container" style="display:none"></div>', src)
        src = src[:m.end()] + '<div id="pnbCardsHost" class="pnb-cards-host" role="region" aria-label="Report rows as cards" hidden></div>' + src[m.end():]
    lead = cut('<div class="sb-seg sb-lead">', '<div class="sb-seg sb-click" id="sbDataSeg"', 'lead segment')
    chips = cut('<span class="sb-chip" id="sbAsOf"', '<span class="sb-chip" id="sbTableHidden"', 'as-of and snapshot chips')
    rep('<div id="pnbStatusBar">\n', '<div id="pnbStatusBar">\n' + lead)
    rep('    <span class="sb-chip" id="sbCustomCols" style="display:none;">custom layout</span>\n', chips + '    <span class="sb-chip" id="sbCustomCols" style="display:none;">custom layout</span>\n')
    rep('<div id="manageSnapshotsLightbox" style="display:none"><input type="checkbox" id="snapIncludeToggles"></div>\n',
        cut('<div id="manageSnapshotsLightbox" class="help-lightbox">', '<div id="saveStateLightbox"', 'the snapshot dialog').split('<!--ENDSNAP-->')[0]
        .replace('<div id="manageSnapshotsLightbox" class="help-lightbox">', '<div id="manageSnapshotsLightbox" class="help-lightbox" style="display:none">') + '\n')
    rep('<div id="resultsHeader">\n', '<p id="dataLoadedTimestamp"></p><div id="snapshotCautionIcon" style="display:none;"></div>'
        '<svg class="export-icon" id="snapshotBtn" role="button" tabindex="0" title="Manage Data Snapshots"></svg><svg class="export-icon" id="downloadBtn" role="button" tabindex="0" title="Download Report Data"></svg>\n<div id="resultsHeader">\n')
    rep('    if (window.__PV.grant) penumbra_vars.isAdmin = true;\n',
        '    if (window.__PV.grant) penumbra_vars.isAdmin = true;\n    Object.assign(penumbra_vars, window.__PV.vars || {});\n    if (window.__PV.old && /[?&]asof=/.test(location.search)) { penumbra_vars.asOf = { auditId: 11538, action: "UPDATE", when: "01-OCT-2026 10:00:00 AM", who: "jdoe" }; Object.assign(penumbra_vars.preloadedState, window.__PV.old); }\n')
    rep('      // a snapshot of another report: the server says whose it is\n', """      // cfg.snaps = { id: { js: 'return R.slice(0, 5)', name, at, by, notes, pin, prompts, search, report, cols } }
      if (C.snaps && /manage_snapshots\\.php/.test(url) && /action=(list|load)/.test(url)) {
        window.__snapLoads++;
        var sd = jQuery.Deferred(), q = new URLSearchParams(url.split('?')[1] || ''), bad = null, good = null;
        var rowsOf = function (s) { var R = JSON.parse(JSON.stringify(window.__rowsFixture)); return s.js ? (new Function('R', s.js))(R) : R; };
        var meta = function (id) {
          var s = C.snaps[id], rr = rowsOf(s);
          return { ID: id, REPORT_ID: 1, SNAP_NAME: s.name || ('Snap ' + id), ROW_COUNT: String(rr.length), COLUMN_COUNT: String(Object.keys(rr[0] || window.__rowsFixture[0]).length), TABLES_USED: s.tables || 'LR_FIXTURE',
            SEARCH_TERM: s.search || null, DATA_SIGNATURE: 'x' + id, CREATED_BY: s.by || 'harness', NOTES: s.notes || null, COLUMN_NAMES: (s.cols || Object.keys(rr[0] || window.__rowsFixture[0]).join(',')),
            PINNED_BY: s.pin || null, PINNED_AT: s.pin ? s.at : null, CREATED_AT_ISO: String(s.at || '2026-10-01 10:00:00').replace(' ', 'T') + '-04:00', CREATED_AT: s.at || '2026-10-01 10:00:00', IS_ENCRYPTED: 0, BY_EDITOR: 1, PROMPTS: s.prompts || [] };
        };
        if (/action=list/.test(url)) good = { status: 'success', data: Object.keys(C.snaps).sort(function (a, b) { return String(C.snaps[b].at || '').localeCompare(String(C.snaps[a].at || '')); }).map(meta) };
        else {
          var sid = String(parseInt(q.get('snap_id'), 10) || 0);
          if (sid === '0') bad = { status: 400, responseText: JSON.stringify({ status: 'error', message: 'snap_id is required.' }) };
          else if (!C.snaps[sid]) bad = { status: 404, responseText: JSON.stringify({ status: 'error', message: 'Snapshot not found.' }) };
          else if (C.snaps[sid].fail) bad = { status: C.snaps[sid].fail, responseText: '' };
          else if (C.snaps[sid].refuse) good = { status: 'error', message: C.snaps[sid].refuse };
          else { var mm = meta(sid); mm.SNAP_DATA = C.snaps[sid].raw || JSON.stringify(rowsOf(C.snaps[sid]).map(function (r) { return { rowData: r }; })); mm.REPORT_SHORT_ID = C.snaps[sid].report || 'lrfix'; mm.REPORT_TITLE = C.snaps[sid].title || 'Lazy rows fixture'; good = { status: 'success', data: mm }; }
        }
        setTimeout(function () {
          if (good) { try { if (o.success) o.success(good, 'success', { status: 200 }); } catch (e) { window.__errors.push('snap success threw: ' + String(e)); } if (o.complete) o.complete({ status: 200 }, 'success'); sd.resolve(good, 'success', { status: 200 }); }
          else { if (o.error) o.error(bad, 'error', ''); if (o.complete) o.complete(bad, 'error'); sd.reject(bad, 'error', ''); }
        }, C.snapMs || 30);   // cfg.snapMs: what the server takes for it
        var sp2 = sd.promise(); sp2.abort = function () { }; return sp2;
      }
      // cfg.json = 'return {...}' over (R = the fixture's rows, U = the URLSearchParams of the call): what index.php?json=1 says
      if (C.json && /index\\.php\\?/.test(url) && /[?&]json=1/.test(url)) {
        window.__jsonCalls = (window.__jsonCalls || []).concat(url);
        var jd = jQuery.Deferred(), ja = (new Function('R', 'U', C.json))(JSON.parse(JSON.stringify(window.__rowsFixture)), new URLSearchParams(url.split('?')[1] || ''));
        setTimeout(function () { try { if (o.success) o.success(ja, 'success', { status: 200 }); } catch (e) { window.__errors.push('json success threw: ' + String(e)); } jd.resolve(ja, 'success', { status: 200 }); }, 30);
        var jp2 = jd.promise(); jp2.abort = function () { }; return jp2;
      }
      // a snapshot of another report: the server says whose it is
""")
    # cfg.live = 'return rows' over (R, D = what the run sent, N = which run): the rows query.php answers
    rep("        window.__queryResponse = (ans === undefined || ans === null) ? all : ans;\n",
        "        window.__queryResponse = (ans === undefined || ans === null) ? all : ans;\n"
        "        if (C.live) window.__queryResponse = { data: (new Function('R', 'D', 'N', C.live))(JSON.parse(JSON.stringify(window.__rowsFixture)), d || {}, window.__queries.length) };\n")
    # (2026-12-08, linkfix3 #17) the toolbar with the journal's button, on the pages of a case that asks for it: shown and hidden by the app as in index.php
    btn = lift(index_src, r'<span id="journalBtnWrap"[^\n]*</span>', 'the journal button')
    rep('<div id="resultsHeader">\n', '<div id="resultsHeader">\n<script>if (window.__PV.jbtn) document.write(%s);</script>\n'
        % json.dumps('<div class="export-container"><div>' + btn + '</div></div>').replace('</', '<\\/'))
    return src
