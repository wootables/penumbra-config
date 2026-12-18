# colmenu: harness.html = the colopt harness (the calccol one + js/penumbra_colfmt.js +
# the Settings panel lifted from the index.php under test; the REAL main.js on the
# saveconf fixture, 300 rows; shown V_ID V_NAME V_AMOUNT V_DATE V_LINK V_STATUS,
# hidden H_*; scenarios named g* open GROUPED by H_GROUP) PLUS the header menu:
# css/penumbra_colmenu.css and js/penumbra_colmenu.js (EMPTY files in --control).
import importlib.util, json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
# colopt's builder, by its path (its module name is this one's)
_spec = importlib.util.spec_from_file_location('colopt_mk_harness', os.path.join(HERE, '..', 'colopt', 'mk_harness.py'))
colopt_harness = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(colopt_harness)


def build(index_src):
    src = colopt_harness.build(index_src)

    def rep(old, new):
        nonlocal src
        if src.count(old) != 1:
            raise SystemExit('anchor x%d: %r' % (src.count(old), old[:80]))
        src = src.replace(old, new)

    rep('<title>colopt</title>', '<title>colmenu</title>')
    # (2026-12-17, undoclean) mundol opens the report again: what the browser kept is put back, and the report has the columns
    # its author gave it since. step 2 and 3: V_DATE first, V_STATUS hidden; step 4: V_ID and V_AMOUNT alone
    # (2026-12-18, anchorfix) the put-back is a line of its own right after the harness's localStorage.clear() line, which is
    # left exactly as it is: cards, pagerview and pagebuild rewrite that line by its text (links, bigtab, uifast... through them)
    rep('  (function () { try { localStorage.clear(); } catch (e) {} })();\n',
        '  (function () { try { localStorage.clear(); } catch (e) {} })();\n'
        '  (function () { try { var zk = sessionStorage.getItem("zz_ls"); if (zk) { zk = JSON.parse(zk); Object.keys(zk).forEach(function (k) { localStorage.setItem(k, zk[k]); }); } } catch (e) {} })();\n')
    rep('    window.__STORED = st;\n',
        '    var zs = S === "mundol" ? sessionStorage.getItem("zz_step") : null;\n'
        '    if (zs === "2" || zs === "3") { st.columnOrder = [3, 0, 1, 2].concat(order.slice(4)); st.visibleColumns = ["#", 0, 1, 2, 3, 4]; }\n'
        '    if (zs === "4") { st.visibleColumns = ["#", 0, 2]; }\n'
        '    window.__STORED = st;\n')
    # (round 3) the Copy button: main.js binds the dialog's opening (column list, last
    # settings) to it, and Copy distinct values' Other... clicks it
    rep('<button id="executeQuery">Run</button>', '<button id="executeQuery">Run</button><button id="copyActionsBtn" type="button">Copy</button>')
    rep('<link rel="stylesheet" href="penumbra_colwidths.css">\n',
        '<link rel="stylesheet" href="penumbra_colwidths.css">\n<link rel="stylesheet" href="penumbra_colmenu.css">\n')
    # (round 6) the shared tile engine (filter_strip()'s search grammar, the header
    # filter's) before main.js, as index.php has it
    rep('<script src="main_hc.js"></script>\n', '<script src="penumbra_tiles.js"></script>\n<script src="main_hc.js"></script>\n')
    # index.php order: the menu loads after main.js and the column modules
    rep('<script src="driver.js"></script>\n', '<script src="penumbra_colmenu.js"></script>\n<script src="driver.js"></script>\n')
    # (perf, 2026-10-17) mperf: a big report - ?rows=N (default 20000), every column shown -
    # with penumbra_a11y.js (before main.js) and the grouping list / cell selection modules
    # (after it), as index.php loads them. Other scenarios unchanged.
    rep('    for (var i = 1; i <= 300; i++) {', '    for (var i = 1; i <= (/^mperf|^mrerun/.test(window.__SCN) ? (+P.get("rows") || 20000) : 300); i++) {')
    rep("      visibleColumns: ['#', 0, 1, 2, 3, 4, 5], columnOrder: order,", "      visibleColumns: (/^mperf|^mrerun/.test(window.__SCN) ? ['#'].concat(order) : ['#', 0, 1, 2, 3, 4, 5]), columnOrder: order,")
    rep('<script src="penumbra_tiles.js"></script>\n',
        '<script src="penumbra_tiles.js"></script>\n'
        '<script>if (/^mperf|^mrerun/.test(window.__SCN)) document.write(\'<script src="penumbra_a11y.js"></scr\' + \'ipt>\');</script>\n')
    # (2026-10-20, grpsweep 2) ggfmt: the report saves V_DATE shown as a year (one band holds many
    # days); mautostale: a report saved grouped as List by a column the query no longer has (it opens
    # flat, the List choice left behind)
    rep('    window.__STORED = st;\n',
        '    if (S === "ggfmt") st.columnFormats = { V_DATE: "date:YYYY" };\n'
        '    if (S === "mautostale") { st.groupBy = "NO_SUCH_COL"; st.groupLayout = "list"; }\n'
        '    window.__STORED = st;\n')
    # (2026-10-20, grpmenu) the group menu (gg*) and the layout's auto choice (mauto*) need
    # the List layout too
    rep('<script src="penumbra_colmenu.js"></script>\n',
        '<script>if (/^mperf|^mrerun|^gg|^mauto/.test(window.__SCN)) document.write(\'<link rel="stylesheet" href="penumbra_grouplist.css"><link rel="stylesheet" href="penumbra_cellsel.css">\' +\n'
        '  \'<script src="penumbra_grouplist.js"></scr\' + \'ipt><script src="penumbra_cellsel.js"></scr\' + \'ipt>\');</script>\n'
        # (2026-12-06, glkeep) ggkcap: the rows a group shows (penumbra_groupcap.js), a frame before the List layout as on the page
        '<script>if (/^ggkcap$/.test(window.__SCN)) document.write(\'<link rel="stylesheet" href="penumbra_groupcap.css"><script src="penumbra_groupcap.js"></scr\' + \'ipt>\');</script>\n'
        '<script src="penumbra_colmenu.js"></script>\n')
    # (2026-10-25, nestgb) mnestgb / ggnest / pnestgb (the palette's, on this harness): H_TEXT holds a nested table of its
    # own (NOTE_KIND, NOTE_DAYS), so a nested-table column's Group by list is shown to hold its OWN tables' columns - from
    # row 7 on (inside the ten rows group mode reads its nested columns from, past the five the dialog's picker reads the
    # column itself from); H_NULL's tables are all empty (no column to group by)
    rep('    window.__rowsFixture = rows;\n',
        '    if (/^(mnestgb|ggnest|pnestgb|gnnestbd|gchipnest)$/.test(window.__SCN)) rows.forEach(function (r, i) {\n'
        '      r.H_TEXT = i < 6 ? null : "@@JSON" + JSON.stringify([{ NOTE_KIND: (i % 2 ? "Memo" : "Call"), NOTE_DAYS: i % 5 }]);\n'
        '      r.H_NULL = "@@JSON[]";\n'
        '    });\n'
        '    window.__rowsFixture = rows;\n')
    # (2026-12-16, hssweep) mselna: two columns of nothing but blanks, for Hide Empty Columns, and 30 rows without an amount (a search keeps them alone)
    rep('    window.__rowsFixture = rows;\n',
        '    if (window.__SCN === "mselna") rows.forEach(function (r, i) { r.V_LINK = null; r.V_DATE = null; if (i % 10 === 4) { r.V_AMOUNT = null; r.V_NAME = "Quiet " + i; } });\n'
        '    window.__rowsFixture = rows;\n')
    # (2026-10-25, nestgb2) gnnestbd / gchipnest (the group band menu's lists, the status bar chip's): H_TEXT's and H_NULL's
    # tables as above, and H_ENT's - tables sharing SUB_NAME with H_JSON's beside a column of their own (one entry for a
    # name two tables share)
    rep('    window.__rowsFixture = rows;\n',
        '    if (/^(gnnestbd|gchipnest)$/.test(window.__SCN)) rows.forEach(function (r, i) {\n'
        '      r.H_ENT = "@@JSON" + JSON.stringify([{ ENT_KIND: (i % 3 ? "Lab" : "Field"), SUB_NAME: (i % 2 ? "Alpha" : "Bravo") }]);\n'
        '    });\n'
        '    window.__rowsFixture = rows;\n')
    # (2026-11-02, cfsplit 3) mfvsplit: V_NAME a semicolon list of "Last, First" names (colopt's fsplit fixture: one to three
    # a row, row 2 repeating one, row 3 with white space round its ;) - Filter by value's Split by ; tab opens first on it
    rep('    window.__rowsFixture = rows;\n',
        '    if (window.__SCN === "mfvsplit" || window.__SCN === "mitem") rows.forEach(function (r, i) {\n'
        '      var P = ["Palmtag, Scott", "Smith, Jo", "Nguyen, An", "Okafor, Ada", "Berg, Lena", "Diaz, Rosa", "Kim, Min", "Lund, Ola"], l = [];\n'
        '      for (var k = 0; k <= i % 3; k++) l.push(P[(i * 3 + k * 5) % P.length]);\n'
        '      r.V_NAME = i === 1 ? "Smith, Jo;Smith, Jo" : (i === 2 ? "Kim, Min ; Lund, Ola" : l.join(";"));\n'
        '    });\n'
        '    window.__rowsFixture = rows;\n')
    # (2026-12-12, dupclick) mdup: V_NAME repeats for the first 20 rows (ten pairs, with the characters a filter condition must
    # escape), then once each. mdupbig: 420 rows, V_NAME 210 pairs (past the 200 values the line lists), V_STATUS 100 long
    # pairs (past its 4,000 characters)
    rep('    window.__rowsFixture = rows;\n',
        '    if (/^(mdup|mcopies|mcopyload|gcopies)$/.test(window.__SCN)) rows.forEach(function (r, i) {\n'
        '      var D = ["O\'Neil (A|B)", "a/b.c*d", "Smith, Jo", "x+y?", "[z]", "50%", "c^d$", "e\\\\f", "one two", "say \\"hi\\""];\n'
        '      r.V_NAME = i < 20 ? D[i % 10] : "Solo " + i;\n'
        '    });\n'
        '    if (/^(mstat|gstat)$/.test(window.__SCN)) rows.forEach(function (r, i) {\n'
        '      r.V_NAME = i % 50 === 7 ? "" : (i === 107 ? "@@HTML<b> </b>" : (i < 20 ? "Pair " + (i % 10) : (i === 21 ? "SOLO 20" : "Solo " + i)));\n'
        '      r.V_AMOUNT = ({ 3: "(2,500.125)", 120: "-2500.125", 200: "($2,500.125)", 5: "$9,999,999.999", 150: "9999999.999", 9: "-2500.13" })[i] || "$" + (1000 + i) + ".50";\n'
        '      r.V_STATUS = i === 4 || i === 90 ? "-3.456%" : (i === 6 ? "112.5%" : (i % 90) + "%");\n'
        '      r.V_DATE = ({ 2: "2001-01-05", 140: "01/05/2001", 11: "2031-12-31" })[i] || "2024-03-" + ("0" + (1 + i % 28)).slice(-2);\n'
        '    });\n'
        '    if (window.__SCN === "mcopies") rows[21].V_NAME = "SOLO 20";\n'
        '    if (window.__SCN === "mdupbig") { while (rows.length < 420) rows.push(Object.assign({}, rows[rows.length - 300])); }\n'
        '    if (window.__SCN === "mdupbig") rows.forEach(function (r, i) {\n'
        '      r.V_NAME = "Pair " + (i % 210);\n'
        '      r.V_STATUS = i < 200 ? "A long status, sixty characters or so, to pass the cap, n. " + (i % 100) : "Solo " + i;\n'
        '    });\n'
        '    window.__rowsFixture = rows;\n')
    # (2026-12-06, glkeep) ggkjrn: the report journal on, as View Options saves it - a toggle column keyed by V_ID, the bands
    # ranked by its marks; the page is opened with &id= (run.py QS: the journal needs a saved report) and its server answers here:
    # the marks (window.__jrnMarks) once the driver lets them land (window.__jrnGo), no row notes, an empty summary
    rep('    window.__STORED = st;\n',
        '    if (S === "ggkjrn") {\n'
        '      st.viewOptions = { journalEnabled: true, journalKeyColumns: ["V_ID"], journalToggles: [{ key: "toggle1", label: "Reviewed" }] };\n'
        '      st.groupAgg = { column: "Reviewed", type: "sum" }; st.groupSort = { key: "summary", dir: "desc" };\n'
        '    }\n'
        '    window.__STORED = st;\n')
    rep('    window.__queryResponse = { data: rows };\n',
        '    if (S === "ggkjrn") { window.penumbra_vars.journal = { installed: true, enabled: true, total: 0, unseen: 0 }; window.penumbra_vars.journalAccess = true; }\n'
        '    window.__queryResponse = { data: rows };\n')
    rep('    var isQuery = /query\\.php/.test(url);\n',
        '    var isQuery = /query\\.php/.test(url);\n'
        '    if (window.__SCN === "ggkjrn" && /manage_journal\\.php/.test(url)) {\n'
        '      var jm = /[?&]action=([a-z_]+)/.exec(url), ja = jm ? jm[1] : null;\n'
        '      if (!ja && opts.data) { try { ja = JSON.parse(opts.data).action; } catch (e) { } }\n'
        '      var jgo = function () {\n'
        '        if (ja === "toggles" && !window.__jrnGo) { setTimeout(jgo, 50); return; }\n'
        '        var ans = ja === "toggles" ? { status: "success", installed: true, toggles: JSON.parse(JSON.stringify(window.__jrnMarks || { toggle1: {} })) }\n'
        '          : (ja === "row_notes" ? { status: "success", counts: {}, notes: {} } : (ja === "summary" ? { status: "success", installed: true, total: 0, unseen: 0 } : { status: "success" }));\n'
        '        try { if (opts.success) opts.success(ans, "success", { status: 200 }); } catch (e) { window.__errors.push("journal success threw: " + String(e)); }\n'
        '        try { if (opts.complete) opts.complete({ status: 200 }, "success"); } catch (e) { window.__errors.push("journal complete threw: " + String(e)); }\n'
        '        d.resolve(ans, "success", { status: 200 });\n'
        '      };\n'
        '      setTimeout(jgo, 0);\n'
        '      var jp = d.promise(); jp.abort = function () {}; return jp;\n'
        '    }\n')
    # (2026-12-06, glkeep) ggkcmp: the comparison's card, a template of the index.php under test (the driver adds it)
    if index_src is not None:
        k = index_src.find('<template id="snapshotAnalysisTemplate">')
        if k < 0:
            raise SystemExit('lift: the comparison card template not found in index.php')
        tpl = json.dumps(index_src[k:index_src.find('</template>', k) + 11]).replace('</', '<\\/').replace('<!--', '<\\!--')
        rep('<script src="driver.js"></script>\n', '<script>window.__SNAPTPL = ' + tpl + ';</script>\n<script src="driver.js"></script>\n')
    # ...gchipnest: the status bar's grouping chip and its card, lifted from the index.php under test (main.js _sbRenderGrpPop
    # draws its column list), written there alone (the page has not set __SCN yet): every other scenario keeps its bar
    if index_src is not None:
        m = re.search(r'\n([ \t]*)<span class="sb-chip" id="sbGroup"[^\n]*\n\1<div class="sb-pop sb-grp-pop" id="sbGroupPop">.*?\n\1</div>', index_src, re.S)
        if not m:
            raise SystemExit('lift: the grouping chip not found in index.php')
        chip = re.sub(r'<\?php\s*/\*(?:(?!\*/).)*\*/\s*\?>', '', m.group(0).strip(), flags=re.S)
        if '<?' in chip:
            raise SystemExit('lift: PHP left in the grouping chip')
        js = json.dumps(chip).replace('</', '<\\/').replace('<!--', '<\\!--')
        rep('    <span class="sb-chip" id="sbCustomCols" style="display:none;">custom layout</span>\n',
            '    <script>if (/[?&]scn=gchipnest(?:&|$)/.test(location.search)) document.write(' + js + ');</script>\n'
            '    <span class="sb-chip" id="sbCustomCols" style="display:none;">custom layout</span>\n')
    return src
