# pagerview: harness.html = the viewlink harness (colmenu's: the REAL main.js on the saveconf fixture, shown V_ID V_NAME
# V_AMOUNT V_DATE V_LINK V_STATUS, hidden H_*; stubbed endpoints, a snapshot's load included) PLUS what this suite needs:
#   cfg.js first (run.py writes it: window.__PVALL, one entry per page; ?pv=NAME picks it = window.__PV)
#     role    'editor' | 'reader' (someone who only views it) | 'noadm' (an editor's preview of that page, &noadm)
#     n       how many rows the report has
#     state   what the stored report says over the fixture's own (rowsPerPage, viewOptions, groupBy, pivot ...)
#     ls      what this browser keeps before the page opens (localStorage key -> value)
#     body    classes index.php puts on the body (a dashboard tile: embed-view, embed-only-header)
#   the pager and the pivot's buttons, LIFTED from the index.php under test; the View Options' Pagination Controls and Snapshots
#   boxes, lifted too, on an editor's page only (index.php renders View Options for editors alone)
#   the stored report is the one the page opened (reportVersion.id = lrfix): Save to Server writes over it
#   js/penumbra_groupcap.js (the grouped view's Rows per group list) and js/penumbra_palette.js (Quick actions)
# main.js is served as it is (no hook): it does its work at ready, after every module, as on the real page.
import importlib.util, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = os.path.dirname(HERE)
if not os.path.isdir(os.path.join(TESTS, 'viewlink')):   # run from a copy outside the tests folder
    TESTS = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests'
_spec = importlib.util.spec_from_file_location('viewlink_mk_harness_pv', os.path.join(TESTS, 'viewlink', 'mk_harness.py'))
viewlink_harness = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(viewlink_harness)


def lift(index_src, pattern, what):
    m = re.search(pattern, index_src, re.S)
    if not m or '<?' in m.group(0):
        raise SystemExit('lift: %s not found in index.php (or it holds PHP now)' % what)
    return m.group(0)


def build(index_src):
    src = viewlink_harness.build(index_src)

    def rep(old, new):
        nonlocal src
        if src.count(old) != 1:
            raise SystemExit('anchor x%d: %r' % (src.count(old), old[:90]))
        src = src.replace(old, new)

    rep('<title>viewlink</title>', '<title>pagerview</title>')
    rep('<body class="theme-default">\n',
        '<body class="theme-default">\n<script src="cfg.js"></script>\n'
        '<script>window.__PV = window.__PVALL[new URLSearchParams(location.search).get("pv")];\n'
        '(window.__PV.body || "").split(" ").forEach(function (c) { if (c) document.body.classList.add(c); });</script>\n')
    # the pager, as index.php has it: in #paginatorContainer, which main.js shows with the first rows
    pager = lift(index_src, r'<div id="paginationControls">.*?</select>\s*</div>', 'the pager')
    src, k = re.subn(r'  <div id="paginationControls">.*?</div>\n', lambda m: '  <div id="paginatorContainer" style="visibility: hidden;">' + pager + '</div>\n', src, count=1, flags=re.S)
    if k != 1:
        raise SystemExit('the harness pager was not found')
    rep('    <a href="#" class="themed-link-button" id="removeGroupingLink">Remove Grouping</a>\n  </div>\n',
        '    <a href="#" class="themed-link-button" id="removeGroupingLink">Remove Grouping</a>\n  </div>\n  '
        + lift(index_src, r'<button id="modifyPivotBtn"[^\n]*?</button>', 'Modify Pivot') + '\n  '
        + lift(index_src, r'<button id="exitPivotModeBtn"[^\n]*?</button>', 'Restore Transaction List') + '\n')
    # View Options: an editor's page has the box, a viewer's has none at all
    box = ''.join(lift(index_src, r'<div class="view-option-item"><label><input type="checkbox" id="%s"[^\n]*?</label></div>' % i, 'the %s box' % i)
                  for i in ('viewOptionPagination', 'viewOptionSnapshots'))
    box = '<div class="view-options-grid">' + box + '</div>'   # main.js listens to the boxes in here
    rep('<input type="checkbox" id="viewOptionExport" checked></div>\n',
        '<input type="checkbox" id="viewOptionExport" checked>' + box + '</div>\n'
        '<script>if (window.__PV.role !== "editor") { var zv = document.getElementById("zzViewOptions"); zv.parentNode.removeChild(zv); }</script>\n')
    # a page opened with &pvkeep=1 finds what the page before it left in this browser (a second visit)
    rep('(function () { try { localStorage.clear(); } catch (e) {} })();',
        '(function () { try { if (!/[?&]pvkeep=1/.test(location.search)) localStorage.clear(); } catch (e) {} })();')
    rep('(/^mperf|^mrerun/.test(window.__SCN) ? (+P.get("rows") || 20000) : 300)', '(window.__PV.n || 60)')
    rep('    window.__STORED = st;\n', '    Object.assign(st, window.__PV.state || {});\n    window.__STORED = st;\n')
    rep('    window.__queryResponse = { data: rows };\n',
        '    if (window.__PV.role !== "editor") { penumbra_vars.isAdmin = false; penumbra_vars.isGlobalAdmin = false; penumbra_vars.canEditReport = false; }\n'
        '    penumbra_vars.noadm = window.__PV.role === "noadm";\n'
        '    if (penumbra_vars.reportVersion) penumbra_vars.reportVersion.id = "lrfix";\n'
        '    window.__queryResponse = { data: rows };\n')
    rep('<script src="main_hc.js"></script>\n', '<script src="main.js"></script>\n')
    rep('<script src="driver.js"></script>\n',
        '<link rel="stylesheet" href="penumbra_groupcap.css">\n<script src="penumbra_groupcap.js"></script>\n'
        '<script src="penumbra_palette.js"></script>\n<script src="page.js"></script>\n')
    return src
