# marksweep: the two pages of this suite.
#   page.html  the pagerview harness (the REAL main.js, unhooked, on the viewlink / colmenu fixture; cfg.js picks the page: role, n, state,
#              body) PLUS
#                n: 0 is honoured (a report without rows)
#                run: 'error' the server answers with an error, 'hang' it never answers (the Stop button's abort is answered)
#                every toolbar box of View Options, LIFTED from the index.php under test (an editor's page only)
#                jquery-ui.css, penumbra_keys.js and penumbra_a11y.js, in index.php's order: the tooltips need all three;
#                penumbra_palette.css
#   full.html  fsexit's report.html (a report with a chart whose Full Screen view opens by a click or a script) PLUS
#                jquery-ui.css, the same boxes, the chart builder's Copy Image / Download PNG, LIFTED
#                ?who=viewer: not an editor; ?cls=restrict-x,restrict-y: what a viewer's page has on its body
import importlib.util, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
SHARE = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests'


def of(suite, name):   # a file of another suite: the one beside this folder, else (a copy that runs from somewhere else) the share's
    p = os.path.join(os.path.dirname(HERE), suite, name)
    return p if os.path.exists(p) else os.path.join(SHARE, suite, name)


_spec = importlib.util.spec_from_file_location('pagerview_mk_harness_ms', of('pagerview', 'mk_harness.py'))
pagerview_harness = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(pagerview_harness)

BOXES = ['viewOptionSnapshots', 'viewOptionEmail', 'viewOptionGrouping', 'viewOptionClipboard', 'viewOptionPivot', 'viewOptionViz', 'viewOptionColumns',
         'viewOptionColOptions', 'viewOptionCalcColumns', 'viewOptionAddRows']


def _rep(src, old, new):
    if src.count(old) != 1:
        raise SystemExit('anchor x%d: %r' % (src.count(old), old[:90]))
    return src.replace(old, new)


def box(index_src, id_):
    return pagerview_harness.lift(index_src, r'<div class="view-option-item"><label><input type="checkbox" id="%s"[^\n]*?</label></div>' % id_, id_)


def build_page(index_src):
    src = pagerview_harness.build(index_src)
    src = _rep(src, '<title>pagerview</title>', '<title>marksweep</title>')
    src = _rep(src, '(window.__PV.n || 60)', '(window.__PV.n === 0 ? 0 : window.__PV.n || 60)')
    src = _rep(src, '<link rel="stylesheet" href="main.css">', '<link rel="stylesheet" href="jquery-ui.css">\n<link rel="stylesheet" href="main.css">')
    src = _rep(src, '<input type="checkbox" id="viewOptionExport" checked>', '<input type="checkbox" id="viewOptionExport" checked>' + ''.join(box(index_src, b) for b in BOXES))
    src = _rep(src, '<div id="zzViewOptions" style="display:none">', '<div id="zzViewOptions" class="view-options-grid" style="display:none">')   # (main.js binds the boxes by that class)
    src = _rep(src, '<script src="penumbra_palette.js"></script>\n', '<link rel="stylesheet" href="penumbra_palette.css">\n<script src="penumbra_palette.js"></script>\n')
    src = _rep(src, '<script src="main.js"></script>\n', '<script src="penumbra_keys.js"></script>\n<script src="penumbra_a11y.js"></script>\n<script src="main.js"></script>\n')
    src = _rep(src, "    var resp = isQuery ? window.__queryResponse :",
               "    if (isQuery && window.__PV.run === 'hang') {\n"
               "      window.__hung = (window.__hung || 0) + 1;\n"
               "      var hp = d.promise();\n"
               "      hp.abort = function () {\n"
               "        var x = { status: 0, statusText: 'abort' };\n"
               "        if (opts.error) opts.error(x, 'abort', 'abort');\n"
               "        if (opts.complete) opts.complete(x, 'abort');\n"
               "        d.reject(x, 'abort', 'abort'); window.__queryDone++;\n"
               "      };\n"
               "      return hp;\n"
               "    }\n"
               "    if (isQuery && window.__PV.run === 'error') window.__queryResponse = { error: 'ORA-00942: table or view does not exist' };\n"
               "    var resp = isQuery ? window.__queryResponse :")
    return src


def build_full(index_src):
    src = open(of('fsexit', 'report.html'), encoding='utf-8').read()
    src = _rep(src, '<title>fsexit - a report page</title>', '<title>marksweep - a chart in Full Screen</title>')
    src = _rep(src, '<link rel="stylesheet" href="main.css">', '<link rel="stylesheet" href="jquery-ui.css">\n<link rel="stylesheet" href="main.css">')
    btns = [pagerview_harness.lift(index_src, r'<button id="%s"[^\n]*?</button>' % i, i) for i in ('copyChartImage', 'downloadChart')]
    boxes = ''.join('<input type="checkbox" id="%s" checked>' % b for b in ('viewOptionClipboard', 'viewOptionExport', 'viewOptionViz'))
    src = _rep(src, '<div id="errorBox"></div>\n',
               '<div id="errorBox"></div>\n<div id="zzBuilder" style="position:absolute;left:200px;top:10px">' + ''.join(btns) + '</div>\n'
               '<div id="zzBoxes" class="view-options-grid" style="display:none">' + boxes + '</div>\n'
               '<script>(new URLSearchParams(location.search).get("cls") || "").split(",").forEach(function (c) { if (c) document.body.classList.add(c); });\n'
               'if (/[?&]who=viewer/.test(location.search)) { var zb = document.getElementById("zzBoxes"); zb.parentNode.removeChild(zb); }</script>\n')
    src = _rep(src, '    isAdmin: true, isGlobalAdmin: true,', '    isAdmin: !/[?&]who=viewer/.test(location.search), isGlobalAdmin: !/[?&]who=viewer/.test(location.search),')
    src = _rep(src, '<script src="penumbra_a11y.js"></script>\n', '<script src="penumbra_keys.js"></script>\n<script src="penumbra_a11y.js"></script>\n')
    return src
