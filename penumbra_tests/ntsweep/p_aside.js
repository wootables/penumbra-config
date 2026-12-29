//FIXTURE-BEGIN
    // what the sweep had set aside (2026-12-25, setaside): bands whose names look like numbers, groups with a limit
    // (rows: 36; SIZE in STATUS, a person in TITLE, an amount)
    if (S === 'textx') {
      var SZ = ['5-10', '7', '12', '1,000-2,000', '1', '2026-01-15', '1,6', '6', '14', '$5-$10', '500-CoE', '-7'];
      rows.forEach(function (r, i) { r['STATUS'] = SZ[i % 12]; });
      st.groupBy = 'STATUS'; st.visibleColumns = [0, 1, 2, 3, 4, 5]; st.columnOrder = [0, 1, 2, 3, 4, 5];
    }
    if (S === 'texttop') {
      // by name: Adams Baker Clark Dunn Evans; by rows: Evans 12, Dunn 9, Clark 7, Baker 5, Adams 3; by amount: Adams 900, Clark 700, Baker 50, Dunn 9, Evans 1
      var N = [['Evans', 12, 1], ['Dunn', 9, 9], ['Clark', 7, 700], ['Baker', 5, 50], ['Adams', 3, 900]], at = 0;
      N.forEach(function (p) { for (var j = 0; j < p[1]; j++) { var r = rows[at++]; r['TITLE'] = p[0]; r['AMOUNT'] = '$' + (j ? 0 : p[2]).toFixed(2); r['STATUS'] = j % 2 ? 'Open' : 'Closed'; } });
      st.groupBy = 'TITLE'; st.visibleColumns = [0, 1, 2, 3, 4, 5]; st.columnOrder = [0, 1, 2, 3, 4, 5];
    }
    // groups named by numbers (2026-12-26, grpnum): four rows each, two of eight; in STATUS names with numbers in them, four rows each
    if (S === 'textnum') {
      var NG = ['100', '$1,000', '9', '200', '', '10', '5', '$1,000', '200'], NN = ['Unit 10', '10-20', '16', '1,6', '5-10', 'Unit 2', '15B', '11+', '15'];
      rows.forEach(function (r, i) { r['TITLE'] = NG[i % 9]; r['STATUS'] = NN[i % 9]; r['AMOUNT'] = '$1.00'; });
      st.groupBy = 'TITLE'; st.visibleColumns = [0, 1, 2, 3, 4, 5]; st.columnOrder = [0, 1, 2, 3, 4, 5];
    }
    // a column with N/A among its values, sorted by a custom order (t_apiorder.php has the same rows and answers)
    if (/^textna/.test(S)) {
      var NAV = ['9', '10', 'N/A', '', 'Call', 'apple', 'Zeta', 'n/a', '-', '$1,000', '$200', '[x]'];
      rows.forEach(function (r, i) { r['TITLE'] = i < NAV.length ? NAV[i] : 'Zeta'; });   // (the rows past the list: its first value)
      st.customSortOrders = { TITLE: { values: S === 'textna' ? ['Zeta', 'N/A', 'apple'] : ['Zeta', 'apple'] } };
      st.sortCriteria = [{ colIdentifier: 'TITLE', direction: 'asc' }]; st.visibleColumns = [0, 1, 2, 3]; st.columnOrder = [0, 1, 2, 3, 4, 5];
      if (S === 'textnagrp') { st.groupBy = 'TITLE'; st.customSortOrders.TITLE.values = ['Zeta', 'N/A', 'apple']; }
    }
    // names of several lines: text, HTML with <br>, blocks with and without white space between them
    if (/^textlines/.test(S)) {
      var LN = ['First line\nSecond line', '@@HTML<b>Dept</b><br>Room 5', '@@HTML<div>Unit A</div><div>Unit B</div>', '@@HTML<div>Unit C</div>\n  <div>Unit D</div>', 'One line', 'Two  spaces', '@@HTML<a href="x">A-1</a>', 'Tail\r\n'];
      rows.forEach(function (r, i) { r['TITLE'] = LN[i % 8]; });
      st.groupBy = S === 'textlinesdeep' ? 'PROTOCOL TYPE,TITLE' : 'TITLE'; st.visibleColumns = [0, 1, 2, 3, 4, 5]; st.columnOrder = [0, 1, 2, 3, 4, 5];
    }
    // rewrite(): columns whose names have more in them than letters, digits, spaces and underscores
    if (/^textrw/.test(S)) {
      rows.forEach(function (r, i) { r['R&D'] = '$' + (i + 5) + '.00'; r["DEAN'S PICK"] = i % 2 ? 'no' : 'yes'; r['% EFFORT'] = i % 3 ? String(i) : null; r['AWARD #'] = '@@HTML<a href="x">A-' + i + '</a>'; });
      st.visibleColumns = [0, 1, 2, 3, 4, 5]; st.columnOrder = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
      st.reportSnippet = "rewrite(TITLE, '{val}: {PROTOCOL NO.}/{r&d}/{% EFFORT}/{AWARD #}/{STATUS}')\nrewrite(STATUS, \"{Dean's pick}|{NO SUCH}|{no such: column}|{Next step}\")\nrewrite(APPROVAL DATE, '<style>.k{color: red}</style><b class=\"k\">{PROTOCOL NO.}</b> {\"a\": 1}')";
      if (S === 'textrwgroup') st.groupBy = 'PROTOCOL TYPE';
      if (S === 'textrwpivot') {
        st.pivot = { rows: ['PROTOCOL TYPE', 'STATUS', 'PROTOCOL NO.'], cols: [], vals: 'AMOUNT', agg: ['count'], aggFilters: [''] };
        st.reportSnippet = "rewrite(STATUS, 'zz {val} {PROTOCOL NO.}/{PROTOCOL TYPE}/{R&D}/{a: b}')";
      }
    }
    // Custom Code whose calls hold a name with an apostrophe
    if (S === 'textquote') {
      rows.forEach(function (r, i) { r["DEAN'S PICK"] = i % 3 ? 'no' : 'yes'; r['TITLE'] = i % 4 ? 'Smith' : 'O&#039;Brien'; });
      st.visibleColumns = [0, 1, 2, 3]; st.columnOrder = [0, 1, 2, 3, 4, 5, 6];
      st.reportSnippet = "<p id=\"qa\">web(<b>count({Dean's pick} = yes, all)</b>) one</p><p id=\"qb\">noweb(count(TITLE = O'Brien, all)) two</p><p id=\"qc\">web(The dean's count()) three</p>"
        + "<div id=\"qd\">slide(<p>Dean's list: count({Dean's pick} = yes, all)</p>, true) four</div><div id=\"qe\">slide(<p>O'Brien (all): count(TITLE = O'Brien, all), and more</p>) five</div>"
        + "format(cell, TITLE, TITLE = O'Brien, color: rgb(1, 2, 3))rewrite(STATUS, {val} at the dean's (office))<p id=\"qf\">count() six</p>";
    }
    // ...and texts in single quotes with an attribute in single quotes, as many reports have them: such a quote stands after a letter
    if (S === 'textattr') {
      rows.forEach(function (r, i) { r['TITLE'] = i % 4 ? 'Smith' : 'O&#039;Brien'; });
      st.visibleColumns = [0, 1, 2, 3]; st.columnOrder = [0, 1, 2, 3, 4, 5, 6];
      st.reportSnippet = "<p id=\"ra\">action(infobox, Things to Know, 'raw|<b>See</b> <span style='color:red;font-weight:bold'>the list (of count()), all</span> ') one</p>"
        + "<p id=\"rb\">action(infobox, More, 'raw|<i title='x y'>The dean's list (a), can't wait</i> ') two</p>"
        + "<p id=\"rc\">web(<b title='x y'>count()</b>, or (more)) three</p><p id=\"rd\">noweb(<i title='x y'>count()</i>) four</p>"
        + "<div id=\"re\">slide(<p title='x y'>count() (all), the dean's</p>, true) five</div>"
        + "<p id=\"rg\">web(<b title='the dean's 1) list'>count()</b>) seven noweb(<i title='the dean's 1) list'>count()</i>) eight</p><div id=\"rh\">slide(<p title='the dean's 1) list, b'>count()</p>, true) nine</div>"
        + "<p id=\"ri\">case(1 = 1, 'The dean's 1) list', 0) and case(1 = 2, '<b title='red'>1) x</b>', 'none') ten</p>"
        // (a rule's text with an attribute in its own kind of quotes keeps its outer quotes, before and after: the check asks where the rule ends)
        + "format(cell, TITLE, TITLE = 'Smith', 'color: rgb(1, 2, 3)')rewrite(STATUS, '<b style='color:rgb(4,5,6)'>{val}, the dean's (office)</b>')<p id=\"rf\">count() six</p>";
      // the subtitle: another engine, which takes the table's rules out by a scan of its own
      st.reportSubtitle = "case(1 = 1, 'The dean's <i title='x y'>count()</i> (all), here', 0) rewrite(STATUS, 'It's (a)')and format(cell, TITLE, TITLE = 'a b' and STATUS = '(c', 'color:red')count(TITLE = O'Brien, all) more, case(1 = 1, 'The dean's 1) list', 0) and case(1 = 2, '<b title='red'>1) x</b>', 'none')";
    }
    // (2026-12-26, callscan) an odd quote mark in plain parentheses, (FY '24) or (6" pipe): it stopped the whole Custom Code
    if (S === 'textodd') {
      rows.forEach(function (r, i) { r['TITLE'] = i % 4 ? 'Smith' : 'O&#039;Brien'; r["COST (FY '24)"] = '2'; });
      st.visibleColumns = [0, 1, 2, 3]; st.columnOrder = [0, 1, 2, 3, 4, 5, 6];
      st.reportSnippet = "<p id=\"oa\">(FY '24) count() one (6\" pipe)</p><p id=\"ob\">case(1 = 1, Awards (FY '24), no) two</p><p id=\"oc\">web(<b title=\"x y\">(the '24 list) count(TITLE = O'Brien, all)</b>) three</p>"
        + "<p id=\"od\">case(count() > 0, case(1 = 1, Awards (FY '24), no), none) case(count() > 0, case(1 = 1, <b>Awards</b> (6\" pipe), no), none) four</p><p id=\"oe\">date_format(01-JAN-24, MMM ('YY)) five</p><p id=\"of\">case(1 = 1, (TYPE = 'a, b') and (6\" pipe), no) six</p>"
        + "<p id=\"og\">action(trigger, Awards (FY '24), 'sort|TITLE') seven</p><div id=\"oh\">slide(<p>(6\" pipe) count()</p>, true) eight</div>"
        + "<p id=\"oi\">string(length, (FY '24)) vis(bar, STATUS, none, none, count, 10, Awards (FY '24), true, false, 400, 200) vis(line, TITLE, none, none, count, 5, 'Second', true, false, 400, 200) nine</p><p id=\"oj\">sum({COST (FY '24)}) me(The club (FY '24)) ten</p>"
        + "format(cell, TITLE, TITLE = O'Brien, color: rgb(1, 2, 3))rewrite(STATUS, {val} (FY '24))";
    }
    if (S === 'textoddpivot') {
      st.visibleColumns = [0, 1, 2, 3, 4, 5]; st.columnOrder = [0, 1, 2, 3, 4, 5, 6];
      st.pivot = { rows: ['PROTOCOL TYPE', 'STATUS'], cols: [], vals: 'AMOUNT', agg: ['count'], aggFilters: [''] };
      st.reportSnippet = "(FY '24) rewrite(STATUS, zz {val} (6\" pipe))";
    }
    // (2026-12-26, quotefix) a ) that closes nothing; \' in web(), noweb(), slide() and the table's rules; a comment behind an odd quote mark, with a rule in
    // it; and such marks in the calls of a subtitle and an info box, which are read by another engine
    if (S === 'textlone') {
      rows.forEach(function (r, i) { r['TITLE'] = i % 4 ? 'Smith' : 'O&#039;Brien'; });
      st.visibleColumns = [0, 1, 2, 3]; st.columnOrder = [0, 1, 2, 3, 4, 5, 6];
      st.reportSnippet = "<p id=\"la\">1) first count() don't\n// it's format(cell, STATUS, STATUS != '', color: rgb(9, 9, 9)) a note\n</p><p id=\"lb\">a smile :) case(1 = 1, Awards (FY '24), no) Don't worry\n// it's format(cell, STATUS, STATUS != '', color: rgb(9, 9, 9)) a note\n</p>"
        + "<p id=\"lc\">web(<b>case(1 = 1, 'it\\'s many', 'few')</b>) one</p><p id=\"ld\">noweb(<i>case(1 = 1, 'it\\'s (x', 'few')</i>) two</p><div id=\"le\">slide(<p>case(1 = 1, 'it\\'s many', 'few')</p>, true) three</div>"
        + "<p id=\"lg\">action(infobox, Tubes (6\" wide), 'raw|<p>Don\\'t worry\n// it\\'s a note\ncase(1 = 1, Awards (FY \\'24), no) and count(), 1) here, me(The club (6\" wide))</p>') five</p>"
        + "<p id=\"lh\">action(infobox, web(Boxed), \"raw|web(case(1 = 1, 'it\\'s many', 'few')) noweb('it\\'s') and web(hello) end\") chain(Both, 'sort|TITLE', \"subtitle|web('it\\'s')\") <a href=\"https://x.y/?q=web(1)\" title=\"web('it\\'s')\">six</a></p>"
        + "format(cell, TITLE, TITLE = 'O\\'Brien', color: rgb(1, 2, 3))rewrite(STATUS, TITLE = 'O\\'Brien', it's {val})<p id=\"lf\">count() four</p>";
      st.reportSubtitle = "web(<b>case(1 = 1, Tubes (6\" wide), 0)</b>) and case(1 = 1, \"a) b\", count()) of case(1 = 1, case(1 = 1, Tubes (7\" wide), 0), no) panel_switch('A', (FY '24) count() rows, 'B', two) https://x.y/z 1) format(cell, TITLE, TITLE = 'O\\'Brien', color: rgb(1, 2, 3))string(length, (FY '24)) now(YYYY, ('YY)) the end";
    }
    // a prompt answered O'Brien or 5" pipe, in the words of a call and where a call reads it
    if (S === 'textanswer') {
      var A1 = "[PROMPT;type=text;name=x;forcedefault=O'Brien]", A2 = '[PROMPT;type=text;name=y;forcedefault=5" pipe]';
      rows.forEach(function (r, i) { r['TITLE'] = i % 4 ? 'Smith' : 'O&#039;Brien'; });
      st.visibleColumns = [0, 1, 2, 3]; st.columnOrder = [0, 1, 2, 3, 4, 5, 6];
      st.reportSnippet = "<p id=\"pa\">case(1 = 1, the " + A1 + " list, no) one</p><p id=\"pb\">string(uppercase, (the " + A2 + " list)) two</p><p id=\"pc\">web(Dear " + A1 + ", <i title=" + A2 + ">x</i>) web(" + A1 + ") three</p>"
        + "<p id=\"pd\">action(trigger, Awards of " + A1 + ", 'sort|TITLE') four</p><p id=\"pe\">case(1 = 1, " + A1 + ", no) case(1 = 1, 'the " + A2 + "', no) case(" + A1 + " = 'O\\'Brien', yes, no) five</p>"
        + "<p id=\"pf\">vis(bar, STATUS, none, none, count, 5, Awards of " + A1 + ", true, false, 400, 200)</p><div id=\"pg\">panel_switch(" + A1 + ", count(), 'Two', the " + A1 + " list)</div>"
        + "<p id=\"ph\">web(<b>for [PROMPT;type=multi-select;name=m;options=O'Brien,5\" pipe,Smith;forcedefault=O'Brien,5\" pipe]</b>) six</p><p id=\"ps\">action(search, Find " + A1 + ", N > 0 and " + A1 + ") seven</p><p id=\"pt\">chain(Step, search|N > 0 and " + A1 + ") eight</p>"
        + "format(cell, TITLE, TITLE = " + A1 + ", color: rgb(1, 2, 3))rewrite(STATUS, TITLE = " + A1 + ", for " + A1 + ": {val})<p id=\"pz\">count() end</p>";
    }
    // (2026-12-27, condquote) a prompt answered with a name that has quote marks in it, in conditions
    if (S === 'textask' || S === 'textrules') {
      var AV = ["O'Brien", '5" pipe', "5\" of O'Brien", "Dogs' bowl"], AP = AV.map(function (v, i) { return '[PROMPT;type=text;name=ask' + i + ';forcedefault=' + v + ']'; });
      rows.forEach(function (r, i) { r['TITLE'] = i % 6 < 4 ? AV[i % 6].replace(/'/g, '&#039;').replace(/"/g, '&quot;') : i % 6 === 4 ? 'Smith' : 'Dean&#039;s Office'; r['STATUS'] = i % 2 ? 'Open' : 'Closed'; r['AMOUNT'] = String(i); r['TOWN'] = i % 3 ? 'New York' : 'Rome'; r['SHARE \'24'] = String(i % 6); });
      st.visibleColumns = [0, 1, 2, 3, 4, 5]; st.columnOrder = [0, 1, 2, 3, 4, 5, 6, 7];
      st.reportSnippet = AP.map(function (p, i) {
        return '<p id="a' + i + '">count(TITLE = ' + p + ") count(TITLE = '" + p + "') count(TITLE = \"" + p + '")</p><p id="b' + i + '">count(TITLE != ' + p + ") count(TITLE contains '" + p + "')</p>"
          + '<p id="c' + i + '">sum(AMOUNT, TITLE = ' + p + ") avg(AMOUNT, TITLE = '" + p + "') lookup(STATUS, TITLE = " + p + ") rank(1, AMOUNT, TITLE = '" + p + "') percentile(50, AMOUNT, TITLE = " + p + ')</p>'
          + (i < 3 ? '<p id="d' + i + '">count("TITLE = \'' + p + "'\") sum(AMOUNT, \"TITLE = '" + p + "'\")" + (i ? '' : " sum(AMOUNT, 'TITLE = " + p + "') count('TITLE = " + p + "')") + '</p>' : '');
      }).join('') + ["Farmers' Market and NE Growers", "Girls' health and BMI > 30", "FY '24 and '25"].map(function (v, i) { var p = '[PROMPT;type=text;name=long' + i + ';forcedefault=' + v + ']'; return '<p id="e' + i + '">count(TITLE != ' + p + ") count(TITLE != '" + p + "') sum(AMOUNT, TITLE != " + p + ')</p>'; }).join('')
        + '<p id="s0">action(search, Find, TITLE = ' + AP[0] + ')</p><p id="s1">action(search, Find, "TITLE = \'' + AP[0] + "' and AMOUNT > 0\")</p><p id=\"s2\">action(search, Find, TITLE = '" + AP[3] + "')</p><p id=\"s3\">action(search, Find, TITLE = " + AP[1] + ')</p><p id="s4">action(search, Find, TITLE = ' + AP[2] + ')</p><p id="s5">action(search, Find, "TITLE = \\"Smith\\" or TITLE contains \'24")</p>'
        + 'format(cell, TITLE, TITLE = ' + AP[2] + ", color: rgb(1, 2, 3))format(cell, TITLE, TITLE = '" + AP[0] + "', color: rgb(1, 2, 3))"
        + ['TITLE = ' + AP[0], "TITLE = '" + AP[0] + "'", "\"TITLE = '" + AP[0] + "'\"", 'TITLE = ' + AP[2], "''"].map(function (f, i) { return '<p>vis(bar, STATUS, none, none, count, 5, T' + i + ", true, false, 400, 200, top, end, false, false, false, top, value, desc, default, false, '', '', '', false, false, false, false, '', '', '', none, false, true, " + f + ')</p>'; }).join('')
        + '<p id="n0">sum(AMOUNT, \'# < 4\') sum(AMOUNT, "TITLE != \\"Smith\\"")</p>'
        + "<p id=\"az\">case(count(TITLE = '" + AP[3] + "') = 6, yes, no) calc(count(TITLE = " + AP[2] + ") * 2) case('" + AP[2] + "' = '" + AP[2] + "' and 1 = 1, yes, no) end</p>";
    }
//FIXTURE-END

  var G = function (n) { return JR.get(n); }, J1 = function (v) { return JSON.stringify(v); };
  function kids(el) { return Array.prototype.filter.call(el ? el.children : [], function (c) { return c.classList.contains('group-wrapper'); }); }
  function labelOf(w) { return w.hasAttribute('data-group-other') ? '(Other)' : w.getAttribute('data-group-key') || (w.querySelector('.group-name') || {}).textContent; }
  function top0() { return kids(document.getElementById('groupedResultsContainer')); }
  function names() { return top0().map(labelOf); }
  function shown() { return top0().filter(function (w) { return w.getClientRects().length > 0; }).map(labelOf); }
  function band(n) { return top0().filter(function (w) { return labelOf(w) === n; })[0]; }
  function isOpen(n) { var w = band(n); return !!w && w.classList.contains('open'); }
  // one grouping applied through the dialog's own form and button
  async function group(levels, agg, sort, limit) {
    window.__SPEC = { v: 1, levels: levels, agg: agg || null, sort: sort || 'label|asc', limit: limit || null, startDepth: 0 };
    G('_groupApplySnapshotToDialog(window.__SPEC)');
    G("currentGroupSort = { key: window.__SPEC.sort.split('|')[0], dir: window.__SPEC.sort.split('|')[1] }");
    var done = G('_pnbRgvDone');
    $('#confirmGroupingBtn').click();
    await until(function () { return G('_pnbRgvDone') !== done; }, 8000);
    await sleep(250);
    return names();
  }
  async function box(q) { $('#tableSearch').val(q); JR.runTableSearch(); await sleep(450); return shown(); }

  // ---- 9: a band's X hides that band and no other
  S.textx = async function () {
    await until(function () { return names().length > 5; }, 8000); await sleep(300);
    var all = names();
    async function x(n) { await box(''); var w = band(n), b = w && w.querySelector('.group-hide'); if (!b) return { n: n, q: 'no X' }; clickEl(b); await sleep(600); var s = shown(), q = $('#tableSearch').val(); return { q: q, gone: all.filter(function (y) { return s.indexOf(y) < 0; }) }; }
    var c = [['5-10', 'whole'], ['1,000-2,000', 'whole'], ['1,6', 'whole'], ['$5-$10', 'whole'], ['2026-01-15', 'quotes'], ['7', 'quotes'], ['-7', 'quotes'], ['500-CoE', 'quotes']];
    for (var i = 0; i < c.length; i++) {
      var n = c[i][0], r = await x(n), want = 'STATUS != ' + (c[i][1] === 'whole' ? '//' + n + '//' : "'" + n + "'");
      rec('BX ' + n, r.q === want && J1(r.gone) === J1([n]), r.q + ' hides ' + J1(r.gone));
    }
    // two in a row, and the first one's condition is still read whole
    await box(''); clickEl(band('5-10').querySelector('.group-hide')); await sleep(600); clickEl(band('7').querySelector('.group-hide')); await sleep(600);
    var s2 = shown();
    rec('BX-two', $('#tableSearch').val() === "STATUS != //5-10// and STATUS != '7'" && s2.length === all.length - 2 && s2.indexOf('6') >= 0, $('#tableSearch').val() + ' shows ' + J1(s2));
    await box('');
  };

  // ---- 10: "only the top 2" are the first two of the order picked, from the status bar and from a band's menu
  S.texttop = async function () {
    await until(function () { return names().length > 3; }, 8000); await sleep(300);
    var GM = window.Penumbra.groupMenu, AGG = { column: 'AMOUNT', type: 'sum' }, L2 = { n: 2, dir: 'top', other: true };
    async function chip(key, dir) {
      document.getElementById('sbGroup').click(); await sleep(150);
      var b = document.querySelector('#sbGrpSorts .sb-grp-sort[data-sort="' + key + '"][data-dir="' + dir + '"]'); if (!b) return null;
      clickEl(b); await sleep(400); var on = b.classList.contains('sb-grp-sort-on'); document.getElementById('sbGroup').click(); await sleep(100);
      return on ? names() : 'the sort is not marked';
    }
    var t = await group(['TITLE'], AGG, 'summary|desc', L2);
    rec('TOP-start', J1(t) === J1(['Adams', 'Clark', '(Other)']), J1(t));
    clickEl(band('Clark').querySelector('.group-header')); await sleep(500);
    t = await chip('count', 'desc');
    rec('TOP-count', J1(t) === J1(['Evans', 'Dunn', '(Other)']), J1(t));
    t = await chip('label', 'asc');
    rec('TOP-name', J1(t) === J1(['Adams', 'Baker', '(Other)']), J1(t));
    GM.sort('label', 'desc'); await sleep(400); t = names();
    rec('TOP-menu', J1(t) === J1(['Evans', 'Dunn', '(Other)']), J1(t));
    GM.sort('summary', 'asc'); await sleep(400); t = names();
    rec('TOP-sum', J1(t) === J1(['Evans', 'Dunn', '(Other)']), J1(t));
    // the group that was open stays open where it is still there; the rest of the report as one group
    await group(['TITLE'], AGG, 'summary|desc', L2);
    clickEl(band('Clark').querySelector('.group-header')); await sleep(500);
    var o0 = isOpen('Clark'); GM.sort('count', 'desc'); await sleep(300); GM.sort('summary', 'desc'); await sleep(400);
    var pill = (band('(Other)').querySelector('.group-count') || {}).textContent;
    rec('TOP-other', J1(names()) === J1(['Adams', 'Clark', '(Other)']) && /26/.test(pill), J1(names()) + ' the rest: ' + pill);
    GM.sort('count', 'desc'); await sleep(300); var ev = band('Evans'); if (ev) clickEl(ev.querySelector('.group-header')); await sleep(500);
    GM.sort('label', 'desc'); await sleep(400);
    rec('TOP-open', o0 && isOpen('Evans') && !isOpen('Dunn'), 'Clark opened ' + o0 + ', Evans stays open ' + isOpen('Evans'));
    // the last two, and the rows' own sort and the search as they were
    t = await group(['TITLE'], AGG, 'summary|desc', { n: 2, dir: 'bottom', other: false }); GM.sort('label', 'asc'); await sleep(400);
    rec('TOP-bottom', J1(t) === J1(['Dunn', 'Evans']) && J1(names()) === J1(['Dunn', 'Evans']) , J1(t) + ' then ' + J1(names()));
    GM.sort('count', 'desc'); await sleep(400);
    rec('TOP-bottom-count', J1(names()) === J1(['Baker', 'Adams']), J1(names()));
    await group(['TITLE'], AGG, 'count|desc', L2); var f0 = await box('STATUS = Open'); GM.sort('label', 'asc'); await sleep(700);
    var vis = Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .group-content > table > tbody > tr[data-row-index]'), function (r) { return !r.classList.contains('search-hidden'); });
    rec('TOP-search', J1(shown()) === J1(['Adams', 'Baker', '(Other)']) && vis.length === 16 && vis.every(function (r) { return / Open /.test(' ' + Array.prototype.map.call(r.cells, function (c) { return c.textContent.trim(); }).join(' ') + ' '); }), J1(f0) + ' then ' + J1(shown()) + ', ' + vis.length + ' rows');
    await box('');
    // without a limit, and with one on the rows only, the bands on screen are moved as before, not drawn again
    await group(['TITLE'], AGG, 'label|asc'); var w0 = band('Adams'); GM.sort('count', 'desc'); await sleep(200);
    rec('TOP-none', J1(names()) === J1(['Evans', 'Dunn', 'Clark', 'Baker', 'Adams']) && band('Adams') === w0, J1(names()));
    await group(['TITLE'], AGG, 'label|asc', { minRows: 4, n: 0, dir: 'top', other: true }); w0 = band('Baker'); GM.sort('count', 'desc'); await sleep(200);
    rec('TOP-minrows', J1(names()) === J1(['Evans', 'Dunn', 'Clark', 'Baker', '(Other)']) && band('Baker') === w0, J1(names()));
  };

  // ---- 15: a name of several lines reads as one line, and its X and Show only this group find its rows
  S.textlines = async function () {
    await until(function () { return names().length > 4; }, 8000); await sleep(300);
    var all = names(), GM = window.Penumbra.groupMenu, o = [];
    rec('LN-names', J1(all) === J1(['A-1', 'Dept Room 5', 'First line Second line', 'One line', 'Tail', 'Two  spaces', 'Unit A Unit B', 'Unit C Unit D']), J1(all));
    for (var i = 0; i < all.length; i++) {
      await box(''); var n = all[i], b = band(n).querySelector('.group-hide'); clickEl(b); await sleep(600); var q = $('#tableSearch').val(), s = shown();
      await box(''); GM.showOnly(band(n)); await sleep(600); var q2 = $('#tableSearch').val(), s2 = shown();
      o.push({ n: n, x: q, gone: all.filter(function (y) { return s.indexOf(y) < 0; }), only: q2, left: s2 });
    }
    rec('LN-x: the X hides its band and no other', o.length === 8 && o.every(function (c) { return J1(c.gone) === J1([c.n]); }), J1(o.map(function (c) { return [c.n, c.x, c.gone]; })));
    rec('LN-only: Show only this group', o.length === 8 && o.every(function (c) { return J1(c.left) === J1([c.n]); }), J1(o.map(function (c) { return [c.n, c.only, c.left]; })));
    rec('LN-plain: a name of one line is written as before', o.filter(function (c) { return c.x === "TITLE != '" + c.n + "'"; }).map(function (c) { return c.n; }).join('|') === 'A-1|One line|Tail|Two  spaces', J1(o.map(function (c) { return c.x; })));
    // two of them, one after the other: the first one's condition is still read
    await box(''); clickEl(band('First line Second line').querySelector('.group-hide')); await sleep(600); clickEl(band('Dept Room 5').querySelector('.group-hide')); await sleep(600);
    rec('LN-two', J1(all.filter(function (y) { return shown().indexOf(y) < 0; })) === J1(['Dept Room 5', 'First line Second line']), $('#tableSearch').val() + ' shows ' + J1(shown()));
    await box('');
  };
  // the same names at the second level, and rows whose values differ in their line breaks alone in one group
  S.textlinesdeep = async function () {
    await until(function () { return names().length > 1; }, 8000); await sleep(300);
    var inner = top0().map(function (w) { return kids(w.querySelector(':scope > .group-content')).map(labelOf); });
    rec('LN-deep', inner.length > 1 && inner.every(function (l) { return l.length && l.every(function (n) { return !/[\r\n]/.test(n) && !/lineSecond|DeptRoom|AUnit|CUnit/.test(n); }); }) && [].concat.apply([], inner).indexOf('First line Second line') >= 0 && [].concat.apply([], inner).indexOf('Unit A Unit B') >= 0, J1(inner));
    var cnt = 0, full = 0; document.querySelectorAll('#groupedResultsContainer .group-leaf').forEach(function (w) { cnt += w.querySelectorAll('tbody tr[data-row-index]').length; });
    rec('LN-deep-rows: every row once', cnt === FX.length, cnt + ' of ' + FX.length);
  };

  // ---- 14: rewrite() fills in any column's name in braces, and leaves braces that name none
  async function rw(id) {
    var ths = {}, tb = id === 'RW-flat' ? '#resultsTable' : '#groupedResultsContainer';
    function td(i, name) { var h = document.querySelector('#tableHeader th[data-colname="' + name + '"]'), c = h && h.getAttribute('data-column'), t = Array.prototype.filter.call(document.querySelectorAll(tb + ' tbody tr'), function (r) { return id === 'RW-flat' ? r.cells[0].textContent.trim() === String(i + 1) : r.getAttribute('data-row-index') === String(i); })[0]; return t ? t.querySelector('td[data-column="' + c + '"]') : null; }
    var o = [], bad = [];
    function is(what, el, want, html) { var g = el ? (html ? el.innerHTML : el.textContent.trim()) : null; o.push(g); if (g !== want) bad.push(what + ' ' + J1(g) + ' wanted ' + J1(want)); }
    [0, 1, 4].forEach(function (i) {
      is('title ' + i, td(i, 'TITLE'), FX[i].TITLE + ': ' + FX[i]['PROTOCOL NO.'] + '/$' + (i + 5) + '.00/' + (i % 3 ? i : '') + '/A-' + i + '/' + FX[i].STATUS);
      is('status ' + i, td(i, 'STATUS'), (i % 2 ? 'no' : 'yes') + '||{no such: column}|');
    });
    is('status 2', td(2, 'STATUS'), 'yes||{no such: column}|Call the PI');
    var d = td(1, 'APPROVAL DATE'), b = d && d.querySelector('b.k');
    if (!b || b.textContent !== String(FX[1]['PROTOCOL NO.']) || d.textContent.indexOf('{"a": 1}') < 0) bad.push('a style and other braces: ' + (d && d.innerHTML));
    if (td(1, 'TITLE') && !td(1, 'TITLE').querySelector('a[href]')) bad.push('no link: ' + td(1, 'TITLE').innerHTML);
    rec(id, !bad.length, bad.length ? bad.join(' ## ') : J1(o));
  }
  S.textrw = async function () { await sleep(600); await rw('RW-flat'); };
  S.textrwgroup = async function () { await until(function () { return names().length > 1; }, 8000); await sleep(500); await rw('RW-group'); };
  S.textrwpivot = async function () {
    await until(function () { return document.querySelectorAll('#pivot-output-container table tbody tr').length > 3; }, 8000); await sleep(400);
    var c = Array.prototype.filter.call(document.querySelectorAll('#pivot-output-container td, #pivot-output-container th'), function (x) { return /^zz /.test(x.textContent.trim()); }).map(function (x) { return x.textContent.trim(); });
    var bad = c.filter(function (t) { return !/^zz \w[\w ]* 25\d+\/.+\/\/\{a: b\}$/.test(t); });
    rec('RW-pivot', c.length > 3 && !bad.length, c.length + ' cells, ' + J1((bad.length ? bad : c).slice(0, 4)));
  };

  // ---- 16: a custom order that lists N/A, and the values an order does not list (t_apiorder.php reads CMPV and CMPR: the API and a scheduled send
  // give the same answers; a row of CMPR = a value against each one after it, 0 before it, 1 after it, 2 alike)
  var CMPV = ["", "N/A", "n/a", "-", "[Blank]", "$200", "$1,000", "($50)", "-5", "5%", "1,234.5", "007", "7", "Item 9", "Item 10", "item 10", "Zeta", "alpha", "Alpha", "Éclair", "Eclair", "Oakley", "O'Brien", "O&Brien", "R&D", "R D", "_x", "(none)", "*star", "#1", "@home", "{b}", "a_b", "a-b", "a b", "ab", "a.b", "a/b", "10 kg", "9 kg", "9", "10", "2024-01-05", "1/15/2026", "12/5/2025", "A-1", "A-10", "A-2", "<b", ">c", "=d", "+e", "~f", "|g", "^h", "`i", "$", "$x", "%x", "!x", "?x", ";x", ":x", ",x", ".x", "\"x\"", "\\x", "Ångström", "Øre", "ñandú", "nz", "São", "Sao", "Straße", "Strasse", "é", "z", "zz", "Item  9", "FY2024", "FY24", "FY2024 Q1", "FY2024 Q10", "FY2024 Q2", "1.5", "1.50", ".5", "1e5", "+5", "--5", "(5", "5)", "$-5", "1 000"];
  var CMPR = ["000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000", "22000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000", "2000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000", "00110000000000000000011000000000000000000000000000000011111110000000000000000000010011000", "0111011000000000000011111100000000110000001111111110111111111000000000000000001110111110", "111011000000000000011111100000000110000001111111110111111111000000000000000001110111110", "00000000000000000010000000000000000000000000000000011111110000000000000000000000010000", "0000000000000000010000000000000000000000000000000000000000000000000000000000000010020", "000000000000000011111100000000000100001111111111111111111000000000000000001111212211", "11000000000000011111100000000110000001111111111111111111000000000000000001110111111", "2000000000000011111100000000000100001111111111111111111000000000000000001111111111", "000000000000011111100000000000100001111111111111111111000000000000000001111111111", "00011110000011111111111111111111111111111111111111111100000001001111111111111111", "2011110000011111111111111111111111111111111111111111100000001001111111111111111", "011110000011111111111111111111111111111111111111111100000001001111111111111111", "11111111111111111111111111111111111111111111111111111111111101111111111111111", "2000000011111111111111111111111111111111111111111000000000000000001111111111", "000000011111111111111111111111111111111111111111000000000000000001111111111", "20000011111111111111111111111111111111111111111100000001000000001111111111", "0000011111111111111111111111111111111111111111100000001000000001111111111", "110011111111111111111111111111111111111111111101100001001111111111111111", "00011111111111111111111111111111111111111111101100001001111111111111111", "0011111111111111111111111111111111111111111101100001001111111111111111", "111111111111111111111111111111111111111111111100001001111111111111111", "11111111111111111111111111111111111111111111100001001111111111111111", "0000000000000000000000000000000000000000000000000000000000000000000", "000000000000000000000000000000011111110000000000000000000010011000", "01100000000000000000000000000011111110000000000000000000010011000", "1100000000000000000000000000011111111000000000000000000010011000", "100000000000000000000000000011111110000000000000000000010011000", "00000000000000000000000000011111110000000000000000000010011000", "0100011111110001111111111111111111000000000000000001111111111", "100011111111111111111111111111111000000000000000001111111111", "00011111110001111111111111111111000000000000000001111111111", "1111111111111111111111111111111000000000000000001111111111", "011111111111111111111111111111000000000000000001111111111", "11111111111111111111111111111000000000000000001111111111", "1110100001111111111111111111000000000000000001111111111", "100100001111111111111111111000000000000000001111111111", "00100001111111111111111111000000000000000001111111111", "0100001111111111111111111000000000000000001111111111", "110001111111111111111111000000000000000001111111111", "00001111111111111111111000000000000000001110111011", "0001111111111111111111000000000000000001111111111", "001111111111111111111000000000000000001111111111", "11111111111111111111000000000000000001111111111", "1111111111111111111000000000000000001111111111", "001001100111111111000000000000000000010111000", "11001100111111111000000000000000000010111000", "1001100111111111000000000000000000010111000", "001100111111111000000000000000000010111000", "11100111111111000000000000000000010111000", "1100111111111000000000000000000010111000", "100111111111000000000000000000010011000", "00111111111000000000000000000010011000", "0111111111000000000000000000010111000", "111111111000000000000000000010111010", "11111111000000000000000000010011000", "0111000000000000000000000000010000", "111000000000000000000000000010000", "01000000000000000000000000010000", "1000000000000000000000000010000", "000000000000000000000000010000", "00000000000000000000010010000", "0000000000000000000010010000", "000000000000000000010011000", "00000000000000001111111111", "1100001001111111111111111", "000001001111111111111111", "00001001111111111111111", "2001001111111111111111", "001001111111111111111", "21001111111111111111", "1001111111111111111", "000000001111111111", "01111111111111111", "1111111111111111", "111111111111111", "10001111111111", "0001111111111", "001111111111", "11111111111", "1111111111", "210010011", "10010011", "0010010", "111011", "12210", "0000", "210", "11", "0", ""];
  // ---- 7: a call's text with a name like O'Brien in it: Custom Code was drawn no more, all of it (the scans of web(), noweb(), slide(), format() and rewrite())
  S.textquote = async function () {
    var T = function (id) { var e = document.getElementById(id); return e ? e.textContent.replace(/\s+/g, ' ').trim() : 'none'; }, slides = function (id) { var e = document.getElementById(id); return Array.prototype.map.call(e ? e.querySelectorAll('.penumbra-slide-frame') : [], function (f) { return f.getAttribute('data-slide-inline') + ':' + f.textContent.replace(/\s+/g, ' ').trim(); }).join('|'); };
    await until(function () { return document.getElementById('qf'); }, 6000); await sleep(200);
    rec('QA-web', T('qa') === '12 one' && T('qc') === "The dean's 36 three" && !!document.querySelector('#qa .penumbra-web-only b'), T('qa') + ' / ' + T('qc'));
    rec('QA-noweb', T('qb') === '9 two' && !!document.querySelector('#qb .penumbra-export-only'), T('qb'));
    rec('QA-slide', slides('qd') === "true:Dean's list: 12" && slides('qe') === "false:O'Brien (all): 9, and more" && / four$/.test(T('qd')) && / five$/.test(T('qe')), slides('qd') + ' / ' + slides('qe') + ' / ' + T('qd') + ' / ' + T('qe'));
    var td = function (i, name) { var h = document.querySelector('#tableHeader th[data-colname="' + name + '"]'), k = h ? Array.prototype.indexOf.call(h.parentNode.children, h) : -1; return (document.querySelectorAll('#resultsTable tbody tr')[i] || { cells: [] }).cells[k]; }, a = td(0, 'TITLE'), st = td(1, 'STATUS');
    rec('QA-rules', T('qf') === '36 six' && !!a && getComputedStyle(a).color === 'rgb(1, 2, 3)' && getComputedStyle(td(1, 'TITLE')).color !== 'rgb(1, 2, 3)' && !!st && / at the dean's \(office\)$/.test(st.textContent.trim()), T('qf') + ' / ' + (a && getComputedStyle(a).color) + ' / ' + (st && st.textContent.trim()));
  };
  S.textattr = async function () {
    var one = function (e) { return e ? e.textContent.replace(/\s+/g, ' ').trim() : 'none'; }, T = function (id) { return one(document.getElementById(id)); };
    async function box(id) {
      var a = document.querySelector('#' + id + ' .snippet-action'); if (!a) return ['no link', T(id)];
      clickEl(a); await until(function () { return document.querySelector('.infobox-overlay .infobox-body'); }, 4000); await sleep(250);
      var b = document.querySelector('.infobox-overlay .infobox-body'), sp = b && b.querySelector('span,i'), o = [a.textContent, one(b), sp ? getComputedStyle(sp).color + '|' + (sp.getAttribute('title') || '') : 'no element'];
      var x = document.querySelector('.infobox-overlay .close-lightbox'); if (x) clickEl(x); await until(function () { return !document.querySelector('.infobox-overlay'); }, 3000); return o;
    }
    await until(function () { return document.getElementById('rf'); }, 6000); await sleep(200);
    var a = await box('ra'); rec('QB-box: an info box whose text has an attribute in single quotes', J1(a) === J1(['Things to Know', 'See the list (of 36), all', 'rgb(255, 0, 0)|']) && / one$/.test(T('ra')), J1(a) + ' / ' + T('ra'));
    var b = await box('rb'); rec('QB-box-words: ...and words with an apostrophe', J1(b.slice(0, 2)) === J1(['More', "The dean's list (a), can't wait"]) && /\|x y$/.test(b[2] || '') && / two$/.test(T('rb')), J1(b) + ' / ' + T('rb'));
    rec('QB-web', T('rc') === '36, or (more) three' && !!document.querySelector('#rc .penumbra-web-only b[title="x y"]') && T('rd') === '36 four' && !!document.querySelector('#rd .penumbra-export-only i[title="x y"]'), T('rc') + ' / ' + T('rd'));
    var su = document.getElementById('mainReportSubtitle'); rec('QB-subtitle', one(su) === "The dean's 36 (all), here and 9 more, The dean's 1) list and none" && !!su.querySelector('i[title="x y"]'), one(su));
    var f1 = document.querySelector('#rh .penumbra-slide-frame'); rec('QB-odd: a parenthesis of its own in such a text', T('rg') === '36 seven 36 eight' && !!document.querySelector('#rg .penumbra-web-only b') && !!document.querySelector('#rg .penumbra-export-only i') && !!f1 && f1.getAttribute('data-slide-inline') === 'true' && T('rh') === '36 nine' && T('ri') === "The dean's 1) list and none ten", T('rg') + ' / ' + (f1 && f1.getAttribute('data-slide-inline')) + ':' + T('rh') + ' / ' + T('ri'));
    var f = document.querySelector('#re .penumbra-slide-frame'); rec('QB-slide', !!f && f.getAttribute('data-slide-inline') === 'true' && one(f) === "36 (all), the dean's" && / five$/.test(T('re')), (f && f.getAttribute('data-slide-inline')) + ':' + one(f) + ' / ' + T('re'));
    var td = function (i, name) { var h = document.querySelector('#tableHeader th[data-colname="' + name + '"]'), k = h ? Array.prototype.indexOf.call(h.parentNode.children, h) : -1; return (document.querySelectorAll('#resultsTable tbody tr')[i] || { cells: [] }).cells[k]; }, t = td(1, 'TITLE'), st = td(1, 'STATUS'), bb = st && st.querySelector('b');
    rec('QB-rules', T('rf') === '36 six' && !!t && getComputedStyle(t).color === 'rgb(1, 2, 3)' && getComputedStyle(td(0, 'TITLE')).color !== 'rgb(1, 2, 3)' && !!bb && getComputedStyle(bb).color === 'rgb(4, 5, 6)' && /, the dean's \(office\)'?$/.test(one(st)), T('rf') + ' / ' + (t && getComputedStyle(t).color) + ' / ' + (bb && getComputedStyle(bb).color) + ' / ' + one(st));
  };
  // ---- (2026-12-26, callscan) an odd quote mark in plain parentheses is a character. Before, the page printed none of this Custom Code
  S.textodd = async function () {
    var T = function (id) { var e = document.getElementById(id); return e ? e.textContent.replace(/\s+/g, ' ').trim() : 'none'; }, is = function (id, got, want) { rec(id, J1(got) === J1(want), J1(got) + (J1(got) === J1(want) ? '' : ' wanted ' + J1(want))); };
    await until(function () { return document.getElementById('oi'); }, 6000); await sleep(300);
    is('QO-words: (FY \'24) and (6" pipe) print as typed', T('oa'), "(FY '24) 36 one (6\" pipe)");
    is('QO-call: inside a call', [T('ob'), T('of'), T('oc'), T('oh').replace(/^.*?\(6/, '(6')], ["Awards (FY '24) two", "(TYPE = 'a, b') and (6\" pipe) six", "(the '24 list) 9 three", '(6" pipe) 36 eight']);
    is('QO-nested: in the answer another call works with', T('od'), 'Awards (FY \'24) Awards (6" pipe) four');
    is('QO-date: a date\'s picture drops its quote marks, as in a subtitle', T('oe'), 'Jan (24) five');
    var a = document.querySelector('#og .snippet-action'); is('QO-link', [T('og'), a && a.getAttribute('data-action-value')], ["Awards (FY '24) seven", 'sort|title']);
    var td = function (i, name) { var h = document.querySelector('#tableHeader th[data-colname="' + name + '"]'), k = h ? Array.prototype.indexOf.call(h.parentNode.children, h) : -1; return (document.querySelectorAll('#resultsTable tbody tr')[i] || { cells: [] }).cells[k]; }, t = td(0, 'TITLE'), s = td(1, 'STATUS');
    is('QO-rules: format() and rewrite()', [t && getComputedStyle(t).color, getComputedStyle(td(1, 'TITLE')).color === 'rgb(1, 2, 3)', s && s.textContent.trim()], ['rgb(1, 2, 3)', false, String(FX[1].STATUS) + " (FY '24)"]);
    is('QO-read: what a call works with has the mark, once', T('oi').split(' ')[0], '8');
    is('QO-column: a column by such a name', T('oj'), "72 The club (FY '24) ten");
    // (this page has no chart library: two canvases with what the drawn ones hold)
    var ed = G('snippetEditor'), cv = [['bar', 'STATUS', 10, "Awards (FY '24)"], ['line', 'TITLE', 5, 'Second']].map(function (c) { return $('<canvas>').data('vizConfig', { type: c[0], xAxis: c[1], yAxis: '', groupBy: '', agg: 'count', limit: c[2], title: c[3] }).appendTo('#oi')[0]; });
    is('QO-chart: Update chart writes over its own call', cv.map(function (c) { var e = G('_snippetVisEntryForCanvas')(c, G('enumerateVisCallsInEditor')()); return e && ed.getRange(e.from, e.to).slice(0, 15); }), ['vis(bar, STATUS', 'vis(line, TITLE']);
    ed.setValue("(FY '24) count() live"); await until(function () { return /live$/.test($('#reportSnippetOutput').text().trim()); }, 6000);
    is('QO-typed: typed into the editor, it is drawn at once', $('#reportSnippetOutput').text().trim(), "(FY '24) 36 live");
  };
  S.textoddpivot = async function () {
    await until(function () { return document.querySelectorAll('#pivot-output-container table tbody tr').length > 3; }, 8000); await sleep(400);
    var c = Array.prototype.map.call(document.querySelectorAll('#pivot-output-container td, #pivot-output-container th'), function (x) { return x.textContent.trim(); }).filter(function (x) { return /^zz /.test(x); });
    rec('QO-pivot: a rule on a pivot', c.length > 3 && c.every(function (x) { return / \(6" pipe\)$/.test(x); }), c.length + ' cells, ' + J1(c.slice(0, 3)));
    var r = G('_pnbPivotRulesFirst')(null); rec('QO-pivot-first: ...which the pivot has before it is drawn the first time', !!r && r.rw.length === 1 && r.rw[0].newTemplate === 'zz {val} (6" pipe)', J1(r && r.rw));
  };
  // ---- (2026-12-26, quotefix) Before, the page printed none of this Custom Code: 1) and :) were taken for code that is not finished
  S.textlone = async function () {
    var T = function (id) { var e = document.getElementById(id); return e ? e.textContent.replace(/\s+/g, ' ').trim() : 'none'; }, is = function (id, got, want) { rec(id, J1(got) === J1(want), J1(got) + (J1(got) === J1(want) ? '' : ' wanted ' + J1(want))); };
    var has = function (q) { return !!document.querySelector(q); }, td = function (i, name) { var h = document.querySelector('#tableHeader th[data-colname="' + name + '"]'), k = h ? Array.prototype.indexOf.call(h.parentNode.children, h) : -1; return (document.querySelectorAll('#resultsTable tbody tr')[i] || { cells: [] }).cells[k]; };
    await until(function () { return document.getElementById('lf'); }, 6000); await sleep(300);
    is('LO-words: 1) first and a smile :) print as typed', [T('la'), T('lf')], ["1) first 36 don't", '36 four']);
    var o = document.getElementById('reportSnippetOutput').cloneNode(true); $(o).find('p, div').remove(); is('LO-rest: and nothing is left of the calls', o.textContent.trim(), '');
    is('LO-comment: one behind an odd quote mark is not printed', T('lb'), "a smile :) Awards (FY '24) Don't worry");
    is("LO-web: \\' in web() and noweb()", [T('lc'), has('#lc .penumbra-web-only b'), T('ld'), has('#ld .penumbra-export-only i')], ["it's many one", true, "it's (x two", true]);
    var f = document.querySelector('#le .penumbra-slide-frame'); is('LO-slide', [f && f.getAttribute('data-slide-inline'), f && f.textContent.trim(), / three$/.test(T('le'))], ['true', "it's many", true]);
    var c = function (i, n) { var e = td(i, n); return e ? [getComputedStyle(e).color === 'rgb(1, 2, 3)', getComputedStyle(e).color === 'rgb(9, 9, 9)', e.textContent.trim().replace(/^(it's )?.*$/, '$1')] : 'no cell'; };
    is("LO-rules: format() and rewrite() with \\' in a name", [c(0, 'TITLE'), c(1, 'TITLE'), c(0, 'STATUS')[2], c(1, 'STATUS')[2]], [[true, false, ''], [false, false, ''], "it's ", '']);
    is('LO-comment-rule: a rule in that comment is none', [c(0, 'STATUS')[1], c(1, 'STATUS')[1]], [false, false]);
    var su = document.getElementById('mainReportSubtitle'); is('LO-subtitle: another engine', su ? su.textContent.replace(/\s+/g, ' ').trim() : 'none', "Tubes (6\" wide) and a) b of Tubes (7\" wide) A (FY '24) 36 rows B two https://x.y/z 1) 8 " + new Date().getFullYear() + ', (' + String(new Date().getFullYear()).slice(2) + ') the end');
    var a = document.querySelector('#lg .snippet-action'); if (a) clickEl(a); await until(function () { return document.querySelector('.infobox-overlay .infobox-body'); }, 4000); await sleep(250);
    var b = document.querySelector('.infobox-overlay .infobox-body'); is('LO-box: ...and in an info box', [a && a.textContent, b && b.textContent.replace(/\s+/g, ' ').trim()], ['Tubes (6" wide)', "Don't worry Awards (FY '24) and 36, 1) here, The club (6\" wide)"]);
    var x = document.querySelector('.infobox-overlay .close-lightbox'); if (x) clickEl(x); await until(function () { return !document.querySelector('.infobox-overlay'); }, 3000);
    // a web() that is no output: what a link does, an address, a title. The page keeps those as they are typed; it printed __WEB_START_0__ there, or broke the tag
    var K = document.querySelectorAll('#lh .snippet-action'), ad = document.querySelector('#lh a[href^="https"]'), ch = K[1] && G('_chainRegistry')[K[1].getAttribute('data-action-value')];
    is("LO-kept: web() in an address, a title and a chain's step", [K[0] && K[0].innerHTML, ad && ad.getAttribute('href'), ad && ad.title, ch], ['<span class="penumbra-web-only">Boxed</span>', 'https://x.y/?q=web(1)', "web('it\\'s')", ['sort|TITLE', "subtitle|web('it\\'s')"]]);
    if (K[0]) clickEl(K[0]); await until(function () { return document.querySelector('.infobox-overlay .infobox-body'); }, 4000); await sleep(250);
    b = document.querySelector('.infobox-overlay .infobox-body'); is('LO-kept-box: ...and in the text of an info box', [b && b.textContent.replace(/\s+/g, ' ').trim(), b && b.querySelectorAll('.penumbra-web-only').length, b && b.querySelectorAll('.penumbra-export-only').length], ["it's many it's and hello end", 2, 1]);
    x = document.querySelector('.infobox-overlay .close-lightbox'); if (x) clickEl(x); await until(function () { return !document.querySelector('.infobox-overlay'); }, 3000);
    var r = G('_pnbPivotRulesFirst')(null); is('LO-pivot-first: the rules a pivot has before it is drawn the first time', r && [r.cf.length, r.rw.length], [1, 1]);
    var ed = G('snippetEditor'); async function typed(id, text, want) { ed.setValue(text); await until(function () { return /live$/.test($('#reportSnippetOutput').text().trim()); }, 6000); is(id, $('#reportSnippetOutput').text().replace(/\s+/g, ' ').trim(), want); $('#reportSnippetOutput').empty(); }
    await typed('LO-typed: typed into the editor, it is drawn at once', '1) second count() live', '1) second 36 live');
    await typed('LO-typed-comment: ...with a ( in a comment behind an odd quote mark', "Don't\n// it's (a note\ncount() live", "Don't 36 live");
  };
  // ---- a prompt answered O'Brien: the call's words had it as code has it, the 'O\'Brien' list
  S.textanswer = async function () {
    var T = function (id) { var e = document.getElementById(id); return e ? e.textContent.replace(/\s+/g, ' ').trim() : 'none'; }, is = function (id, got, want) { rec(id, J1(got) === J1(want), J1(got) + (J1(got) === J1(want) ? '' : ' wanted ' + J1(want))); };
    var td = function (i, name) { var h = document.querySelector('#tableHeader th[data-colname="' + name + '"]'), k = h ? Array.prototype.indexOf.call(h.parentNode.children, h) : -1; return (document.querySelectorAll('#resultsTable tbody tr')[i] || { cells: [] }).cells[k]; };
    await until(function () { return document.getElementById('pz'); }, 6000); await sleep(300);
    is("AN-words: in a call's words", [T('pa'), T('pb')], ["the O'Brien list one", '(THE 5" PIPE LIST) two']);
    var i = document.querySelector('#pc i'); is('AN-web: in web(), and as an attribute', [T('pc'), i && i.title], ["Dear O'Brien, x O'Brien three", '5" pipe']);
    is("AN-link: a link's label", T('pd'), "Awards of O'Brien four");
    is('AN-call: where the call reads it, as before', T('pe'), "O'Brien the 5\" pipe yes five");
    is("AN-panel: a panel's label, and its words", [Array.prototype.map.call(document.querySelectorAll('#pg .pnb-ps-opt'), function (b) { return b.textContent.trim(); }), /the O'Brien list/.test(T('pg'))], [["O'Brien", 'Two'], true]);
    var l = document.querySelector('#ps [data-action-name=search]'); is('AN-search: the label of a search link, and its text', [T('ps'), l && l.getAttribute('data-action-value')], ["Find O'Brien seven", 'N > 0 and "O\'Brien"']);
    // (2026-12-28, faultfix4) a step's text too: action(search, ...) mends its own since condquote, a chain's step does not (qf-ans-search)
    l = document.querySelector('#pt .snippet-action'); is('AN-search-step: ...and the text of a search as a step', [T('pt'), l && G('_chainRegistry')[l.getAttribute('data-action-value')]], ['Step eight', ['search|N > 0 and "O\'Brien"']]);
    is('AN-many: more than one picked', T('ph'), "for O'Brien, 5\" pipe six");
    var a = td(0, 'TITLE'), s = td(0, 'STATUS'); is('AN-rules: format() and rewrite()', [T('pz'), a && getComputedStyle(a).color, getComputedStyle(td(1, 'TITLE')).color === 'rgb(1, 2, 3)', s && s.textContent.trim().slice(0, 13), /^for/.test(td(1, 'STATUS').textContent.trim())], ['36 end', 'rgb(1, 2, 3)', false, "for O'Brien: ", false]);
    // (this page has no chart library: the list of its charts is what is looked at)
    G("loadScript = penumbraLoadChartModule = function () { return Promise.resolve(); }"); G("_pnbChartMinOrdinals = function (t) { window.__TASKS = t.map(function (x) { return [x.config.title, x.config.titleRaw]; }); return new Map(); }");
    await G('renderReportSnippet')(); await until(function () { return window.__TASKS; }, 6000);
    is('AN-chart: its title, and the name its minimized state is kept by, which stays', window.__TASKS || 'none', [["Awards of O'Brien", "Awards of 'O\\'Brien'"]]);
  };
  // ---- texts one by one, as Custom Code (a) and as a subtitle (b) print them: what an outside review and random texts found on 2026-12-26 (quotefix). %n: the
  // number of rows; {..} only the web shows, [..] only an export; one alone names those behind it. The mail (c) is held to the same list: t_mailsum.php
  var QTL = [
    ["a quoted text in a quoted text"],
    ["case(1 = 1, 'x', 'web(<b style=\\'color:red\\'>x</b>) y') end", "x end"],
    ["case(1 = 2, 'x', 'noweb(<b style=\\'color:red\\'>y</b>) z') end", {"ab": "[y] z end", "c": "y z end"}],
    ["case(count() > 2, 'count(X = \\'Smith\\') of count()', 'few') end", "0 of %n end"],
    ["case(1 = 1, 'Awards (FY '24)', no) end", "Awards (FY '24) end"],
    ["string(uppercase, 'awards (fy '24)') end", "AWARDS (FY '24) end"],
    ["case(1 = 1, \"Pipes (6\" wide)\", no) end", "Pipes (6\" wide) end"],
    ["case(1 = 1, 'a (b' c) d', no) end", "a (b' c) d end"],
    ["a quoted text in a quoted text in a call: one backslash more for each"],
    ["case(1 = 1, 'case(1 = 1, \\'it\\\\'s\\', no)', no) end", "it's end"],
    ["case(1 = 2, 'few', 'string(uppercase, \\'O\\\\'Brien\\')') and case(1 = 1, 'x', no) end", "O'BRIEN and x end"],
    ["case(1 = 1, 'see case(1 = 1, \\'the dogs\\\\' bowl (a), b\\', no) (all)', no) end", "see the dogs' bowl (a), b (all) end"],
    ["case(1 = 1, 'case(1 = 1, \\'case(1 = 1, \\\\'a, b\\\\', no)\\', no)', no) end", "a, b end"],
    ["noweb(<b>case(1 = 1, 'case(1 = 1, \\'(a) it\\\\'s\\', no)', no)</b>) end", {"ab": "[(a) it's] end", "c": "(a) it's end"}],
    ["web(case('it\\'s' = 'x', no, 'it\\'s case(1 = 1, case(1 = 1, \\'1) a\\', no), no)')) end", {"ab": "{it's 1) a} end", "c": "end"}],
    ["case(1 = 1, 'case(\\'it\\\\'s\\' = \\'x\\', no, case(1 = 1, \\'it\\\\'s\\', no))', no) end", "it's end"],
    ["case(1 = 1, 'case(1 = 2, \\'it\\\\'s\\', case(1 = 1, \"(FY \\'24)\", no))', no) end", "(FY '24) end"],
    ["web(case('it\\'s' = 'x', no, 'case(1 = 1, \\'(FY \\\\'24)\\', no)')) end", {"ab": "{(FY '24)} end", "c": "end"}],
    ["a mark two quoted texts deep, in a text in the other quote marks and beside other texts"],
    ["case(1 = 1, 'it\\'s case(1 = 1, \\'(FY \\\\'24)\\', no)', no) end", "it's (FY '24) end"],
    ["case(1 = 1, 'case(1 = 1, \\'case(1 = 1, \"the dogs\\\\' bowl\", no)\\', no)', no) end", "the dogs' bowl end"],
    ["case(1 = 1, 'case(1 = 1, \\'case(1 = 1, \"it\\\\'s count()\", no) and more\\', no) and more', no) end", "it's %n and more and more end"],
    ["string(uppercase, 'case(1 = 1, \\'case(1 = 1, \"the dogs\\\\' bowl\", no) (all)\\', no) (all)') end", {"bc": "THE DOGS' BOWL (ALL) (ALL) end"}],
    ["case(1 = 2, 'x', 'case(1 = 2, no, \\'case(1 = 1, \\\\'see count()\\\\', no)\\')') end", "see %n end"],
    ["case(1 = 1, case(1 = 1, 'string(uppercase, \\'(FY \\\\'24)\\') and more', no) and case(1 = 1, '<i>case(\\'it\\\\'s\\' = \\'x\\', no, \\':) x\\')</i>', no), no) end", "(FY '24) and more and :) x end"],
    ["case(1 = 1, string(uppercase, 'the dogs\\' bowl'), no) and case(1 = 1, 'see string(uppercase, \\'it\\\\'s\\')', no) end", "THE DOGS' BOWL and see IT'S end"],
    ["case(1 = 1, 'say \\'C:\\\\', no) and case(1 = 1, 'x', no) end", {"bc": "say \\'C:\\\\ and x end"}],
    ["case(1 = 1, case(1 = 1, case(1 = 1, 'case(1 = 2, \\'no (x\\', case(1 = 1, \\'the dogs\\\\' bowl\\', no)) and more', no) and case(1 = 1, case('it\\'s' = 'x', no, 'the PIs\\' list (all)'), no), no), no) end", "the dogs' bowl and more and the PIs' list (all) end"],
    ["a call in a quoted text beside another call: it waits for the call round that text, and its quote marks are none of the text's"],
    ["case(1 = 1, 'see string(uppercase, \\'x y\\')', count()) end", "see X Y end"],
    ["case(1 = 1, 'see string(uppercase, \\'fixed(5, 2) and more\\')', string(uppercase, 'x')) end", {"ac": "see 5.00 AND MORE end", "b": "see 5 AND MORE end"}],
    ["case(1 = 1, 'see case(1 = 1, \\'a, b\\', no)', string(uppercase, 'x')) end", "see a, b end"],
    ["case(count() > 2, 'x string(uppercase, \\'many\\')', 'few') and case(count() > 200, no, 'x string(uppercase, \\'few\\')') end", "x MANY and x FEW end"],
    ["case(count(ITEM = 'x') > 200, no, 'of case(count(ITEM = \\'x\\') > 200, \\'a, b\\', \\'c, d\\')') end", "of c, d end"],
    ["case(1 = 1, 'see (string(uppercase, \\'x (y\\'))', count()) end", "see (X (Y) end"],
    ["case(1 = 1, 'see string(uppercase, \\'x y\\')', count((a (b)))) end", {"ab": "case(1 = 1, 'see \\'X Y\\'', count((a (b)))) end", "c": "case(1 = 1, 'see string(uppercase, \\'x y\\')', count((a (b)))) end"}],
    ["case(1 = 2, 'few', case(1 = 2, 'few', 'see case(1 = 2, \\'x\\', the PIs\\' list)')) end", "see the PIs' list end"],
    ["me(count() 'x string(uppercase, \\'y\\')') end", {"ab": "%n 'x \\'Y\\'' end", "c": "%n 'x \\'Y\\' end"}],
    ["a number in an answer that goes on into another call"],
    ["case(1 = 1, case(1 = 1, 'see string(uppercase, fixed(5, 2))', no), no) end", "see 5.00 end"],
    ["case(1 = 1, case(1 = 1, 'it\\'s fixed(5, 2)', no), string(uppercase, string(uppercase, 'x'))) end", "it's 5.00 end"],
    ["case(1 = 1, case(1 = 1, 'string(uppercase, round(1234.5, 0))', no), no) end", "1,235 end"],
    ["case(1 = 1, case(1 = 1, 'see case(1 = 1, string(uppercase, \\'round(1234.5, 0)\\'), no)', no), no) end", {"c": "see 1,235 end"}],
    ["case(1 = 1, case(1 = 1, 'it is fixed(5, 2)', no), no) end", "it is 5.00 end"],
    ["case(1 = 1, case(1 = 1, 'it\\'s calc(1000 + 234)', no), no) end", {"a": "it's 1,234 end", "bc": "it's 1234 end"}],
    ["case(1 = 1, case(1 = 1, 'in date_format(\\'2026-05-04\\', \\'YYYY\\'), all', no), no) end", {"bc": "in 2026, all end"}],
    ["case(1 = 1, case(1 = 1, 'case(1 = 1, \\'it\\\\'s fixed(5, 2)\\', no)', no), no) end", "it's 5.00 end"],
    ["parentheses parted between an answer and the text"],
    ["case(1 = 2, no, '(many') rows) and (the dogs') bowl end", "(many rows) and (the dogs') bowl end"],
    ["the case(1 = 1, '(many', no) rows) and case(1 = 1, The dogs' bowl, no) end", "the (many rows) and The dogs' bowl end"],
    ["case(1 = 1, '(many', no) rows) (of case(1 = 1, 'five)', no) end", {"bc": "(many rows) (of five) end"}],
    ["noweb(Fall '24 case(1 = 1, '(many', no) and case(1 = 1, 'all of 5)', no)) end", {"ab": "[Fall '24 (many and all of 5)] end", "c": "Fall '24 (many and all of 5) end"}],
    ["such parentheses in web(): the subtitle reads the answers first"],
    ["web(case(count() > 2, ':(', 'few')) b) next case(1 = 1, web(O'Brien case(1 = 1, \"(many\", no) 1,250) string(lowercase, ':(')), no) end", {"b": "{:(} b) next {O'Brien (many 1,250) :(} end"}],
    ["web(noweb((1,250 case(1 = 1, 'a, b)', no))) case(1 = 1, web(case(count() > 2, 'b) next', 'few')), no) end", {"b": "{[(1,250 a, b)]} {b) next} end"}],
    ["web(case(1 = 2, no, '(the dogs\\' bowl') 1,250) case(1 = 1, \"(Fall '24\", no)) end", {"b": "{(the dogs' bowl 1,250) (Fall '24} end"}],
    ["web((O'Brien case(1 = 1, case(1 = 1, 'Fall \\'24)', no), no) case(count() > 2, \"(all of 5\", 'few') (Fall '24 case(1 = 1, case(1 = 1, 'the rows)', no), no)) end", {"b": "{(O'Brien Fall '24) (all of 5 (Fall '24 the rows)} end"}],
    ["web(noweb(case(count() > 2, '(all of 5', 'few'))) web(<b>case(1 = 1, \"(O'Brien\", no) it's)</b>) end", {"b": "{[(all of 5]} {(O'Brien it's)} end"}],
    ["web(case('it\\'s' = 'x', no, 'see case(1 = 1, The dogs\\' bowl, \\'a (b) c\\')')) case(1 = 1, 'x', no) end", {"ab": "{see The dogs' bowl} x end", "c": "x end"}],
    ["web(string(uppercase, '\\'90s') case(count() = 0, none, x)) Fall '24 a smile :) end", {"ab": "{'90S x} Fall '24 a smile :) end", "c": "Fall '24 a smile :) end"}],
    ["web(<b>(1,250 case(1 = 1, 'FY 24)', no) string(lowercase, '(1,250') (50% case(1 = 1, case(1 = 1, 'the dogs\\' bowl)', no), no)</b>) end", {"b": "{(1,250 FY 24) (1,250 (50% the dogs' bowl)} end"}],
    ["case(1 = 1, web(case(1 = 1, '(it\\'s', no) case(1 = 1, 'the dogs\\' bowl', no) case(count() > 2, '(Fall \\'24', 'few') 1,250)), no) 1) first see 2) too end", {"b": "{(it's the dogs' bowl (Fall '24 1,250)} 1) first see 2) too end"}],
    ["noweb(case(1 = 1, 'FY 24', no) string(lowercase, '(5\" pipe') the dogs' bowl)) noweb((5\" pipe case(count() > 2, 'it\\'s)', 'few')) end", {"b": "[FY 24 (5\" pipe the dogs' bowl)] [(5\" pipe it's)] end"}],
    ["web(noweb((all of 5 case(1 = 2, no, 'the dogs\\' bowl)') the dogs' bowl)) noweb(case(1 = 1, case(1 = 1, '(5\" pipe', no), no) FY 24) case(count() > 2, '(FY 24', 'few')) end", {"b": "{[(all of 5 the dogs' bowl) the dogs' bowl]} [(5\" pipe FY 24] (FY 24) end"}],
    ["web(Total case(count() > 2, '(many', '(few') rows)) end", {"b": "{Total (many rows)} end"}],
    ["web(Total (of case(count() > 2, 'many)', 'few)')) end", {"b": "{Total (of many)} end"}],
    ["web(case(1 = 1, '(many', no) rows) (of case(1 = 1, 'five)', no)) end", {"b": "{(many rows) (of five)} end"}],
    ["web(case(1 = 1, '1) one', no) (see case(1 = 1, 'b) two', no)) end", {"b": "{1) one (see b) two} end"}],
    ["web(noweb(case(1 = 1, '1) first', no)) (see case(1 = 1, 'b) two', no)) end", {"b": "{[1) first] (see b) two} end"}],
    ["web(case(1 = 1, '(x', no) case(1 = 1, case(1 = 1, 'y)', no), no)) more) end", {"b": "{(x y)} more) end"}],
    ["case(1 = 1, web(case(1 = 1, ':(', no)), no) end", {"ab": "{:(} end", "c": "end"}],
    ["web(case(1 = 1, case(1 = 1, '(Fall \\'24', no), no) 5\" pipe) 5\" pipe case(count() > 2, '50%', 'few')) end", {"ab": "{(Fall '24 5\" pipe) 5\" pipe 50%} end", "c": "end"}],
    ["web(case(1 = 1, '(Fall \\'24', no)) string(lowercase, \"see 2) too\") (O'Brien case(1 = 1, case(1 = 1, 'the dogs\\' bowl)', no), no)) end", {"b": "{(Fall '24) see 2) too (O'Brien the dogs' bowl)} end"}],
    ["web((Fall '24 case(1 = 2, no, 'O\\'Brien)') (1,250 case(1 = 1, 'FY 24', no) a, b)) web(many) end", {"ab": "{(Fall '24 O'Brien) (1,250 FY 24 a, b)} {many} end", "c": "end"}],
    ["web(<b>case(1 = 1, case(1 = 1, \"(Fall '24\", no), no) Fall '24) case(1 = 2, no, \"(the dogs' bowl\"))</b>) it's end", {"b": "{(Fall '24 Fall '24) (the dogs' bowl)} it's end", "c": "(the dogs' bowl)) it's end"}],
    ["case(1 = 1, web(case(1 = 1, '(1,250', no) the rows) case(1 = 1, '(O\\'Brien', no)), no) (50% 50%) end", {"b": "{(1,250 the rows) (O'Brien} (50% 50%) end"}],
    ["web(case(1 = 1, '(all of 5', no) a, b) case(1 = 1, ':(', no) case(1 = 2, no, 'so :)')) x end", {"b": "{(all of 5 a, b) :( so :)} x end"}],
    ["web(case(1 = 1, case(1 = 1, case(1 = 1, '(x', no), no), no)) 1) first end", {"ab": "{(x} 1) first end", "c": "1) first end"}],
    ["web(noweb(case(1 = 1, '50%', no) case(1 = 1, case(1 = 1, '(a, b', no), no))) see 2) too end", {"ab": "{[50% (a, b]} see 2) too end", "c": "see 2) too end"}],
    ["web(case(1 = 1, '1) a', no)) end", {"ab": "{1) a} end", "c": "end"}],
    ["web(case(1 = 1, 'a smile :(', no)) and more) end", {"ab": "{a smile :(} and more) end", "c": "and more) end"}],
    ["web(the dogs' bowl (5\" pipe) case(1 = 1, '(Fall \\'24', no) x)) y", {"b": "{the dogs' bowl (5\" pipe) (Fall '24 x)} y"}],
    ["web(case(1 = 1, '(FY 24', no)) and case(1 = 1, 'a)', no)) end", {"b": "{(FY 24) and a)} end"}],
    ["a call in a text that goes on into another call"],
    ["case(1 = 1, case(1 = 1, 'see string(uppercase, \\'a, b\\')', no), no) end", {"bc": "see A, B end"}],
    ["case(1 = 1, case(1 = 1, 'see case(string(uppercase, \\'a, b\\') = \\'A, B\\', yes, no)', no), no) end", "see yes end"],
    ["case(1 = 1, case(1 = 1, '(FY \\'24)', no), no) and case(1 = 1, case(1 = 2, no, 'it\\'s string(uppercase, \\'a, b\\')'), no) end", "(FY '24) and it's A, B end"],
    ["case(1 = 1, case(1 = 1, 'round(1234.5, 0) awards (a)', no), no) end", "1,235 awards (a) end"],
    ["web(string(uppercase, 'the dogs\\' bowl') case(count() = 0, none, x)) a smile :) Fall '24 1) end", {"ab": "{THE DOGS' BOWL x} a smile :) Fall '24 1) end", "c": "a smile :) Fall '24 1) end"}],
    ["an odd mark in one argument, and one with a backslash in a quoted text behind it"],
    ["case(1 = 1, The dogs' bowl, 'it\\'s') end", "The dogs' bowl end"],
    ["case(1 = 2, 5\" pipe, \"6\\\" pipe\") end", "6\\\" pipe end"],
    ["case(1 = 2, Fall '24, 'it\\'s') end", "it's end"],
    ["case(1 = 2, The dogs' bowl, 'a \\'b (c)\\'') end", "a 'b (c)' end"],
    ["case(1 = 1, 'a b', case(1 = 1, The dogs' bowl, 'the dogs\\' bowl')) end", "a b end"],
    ["string(uppercase, 'see case(1 = 1, The dogs\\' bowl, \\'it\\\\'s\\')') end", {"bc": "SEE THE DOGS' BOWL end"}],
    ["case(1 = 1, Awards, string(uppercase, 'see case(1 = 1, The dogs\\' bowl, no) and case(1 = 1, \\':) x\\', no)')) end", "Awards end"],
    ["string(uppercase, 'see case(1 = 1, Fall \\'24, no) and case(1 = 1, \\'it\\\\'s\\', no)') end", {"bc": "SEE FALL '24 AND IT'S end"}],
    ["case(1 = 1, The dogs' bowl, '1) a') end", "The dogs' bowl end"],
    ["web(case(1 = 1, The dogs' bowl, '1) a')) it's end", {"ab": "{The dogs' bowl} it's end", "c": "it's end"}],
    ["string(concat, The PIs' list, ': 1) first') end", "The PIs' list: 1) first end"],
    ["a quotation in a quoted text"],
    ["case(1 = 1, \"see (a) the list (under \"Hidden Columns\") and (b)\", no) end", {"ac": "\"see (a) the list (under \"Hidden Columns\") and (b)\" end", "b": "see (a) the list (under \"Hidden Columns\") and (b) end"}],
    ["case(1 = 1, \"1) see \"Search\", 2) go\", no) end", {"ac": "\"1) see \"Search\", 2) go\" end", "b": "1) see \"Search\", 2) go end"}],
    ["case(1 = 1, 'x', no) case(count() > 2, \"<b style=\"color:red\">1) Many (x)</b>\", few) end", {"ac": "x \"1) Many (x)\" end", "b": "x 1) Many (x) end"}],
    ["string(uppercase, 'see 'Find' (or 'Search')') end", "'SEE 'FIND' (OR 'SEARCH')' end"],
    ["case(count() = 0, none, \"a (b) \"c\" d\") and case(1 = 1, The dogs' bowl, no) or case(1 = 1, 'x', no)", {"ac": "\"a (b) \"c\" d\" and The dogs' bowl or x", "b": "a (b) \"c\" d and The dogs' bowl or x"}],
    ["action(infobox, 'Things to Know', raw|\"To subset (for example: by year): <li>1) Click on \"Search\" (or press \"/\" twice)</li> <li>2) Select (under \"Hidden Columns\")</li>\") end", {"ab": "Things to Know end"}],
    ["an odd mark right in a call"],
    ["case(1 = 1, case(1 = 1, a ('net), 0), no) and case(1 = 1, case(1 = 1, y, 0), 'x')", "a ('net) and y"],
    ["case(1 = 1, case(1 = 1, <b>a</b> ('b), 0), no) case(1 = 1, case(1 = 1, <b>c</b> ('d), 0), no) case(1 = 1, case(1 = 1, <b>e</b> ('f), 0), no) end", "a ('b) c ('d) e ('f) end"],
    ["case(1 = 1, see 'the list, no) and count() end", {"bc": "see 'the list and %n end"}],
    ["case(1 = 1, \"the list (a) b, no) and count() end", {"bc": "\"the list (a) b and %n end"}],
    ["case(1 = 1, The dogs' bowl, no) and case(1 = 1, 'x', no) end", "The dogs' bowl and x end"],
    ["case(1 = 1, FY '24, no) and case(1 = 1, 'x', no) end", "FY '24 and x end"],
    ["case(1 = 1, 5\" pipe, no) and case(1 = 1, \"x\", no) end", "5\" pipe and x end"],
    ["case(1 = 1, 'The dogs' bowl', no) end", "The dogs' bowl end"],
    ["case(1 = 1, 'C:\\', no) end", {"bc": "C:\\ end"}],
    ["case(count() = 0, No awards, The sponsors' awards, by year) end", "The sponsors' awards, by year end"],
    ["string(uppercase, the dogs' bowl, big and small) end", "THE DOGS' BOWL, BIG AND SMALL end"],
    ["case(1 = 2, no 'x', string(uppercase, The sponsors' awards, by year)) end", "THE SPONSORS' AWARDS, BY YEAR end"],
    ["case(count() = 0, none, The sponsors' awards, by year) 1) first web(case(1 = 1, '(x', no)) end", {"ab": "The sponsors' awards, by year 1) first {(x} end", "c": "The sponsors' awards, by year 1) first end"}],
    ["case(1 = 1, The PIs' list, 'no') end", "The PIs' list end"],
    ["string(concat, The PIs' list, ': ', count()) end", "The PIs' list: %n end"],
    ["case(1 = 1, The dogs' bowl, no)\ncase(1 = 1, The cats' dish, no)\nend", "The dogs' bowl The cats' dish end"],
    ["case(1 = 1, The dogs' bowl, no) Awards (FY '24) end", "The dogs' bowl Awards (FY '24) end"],
    ["case(1 = 1, The dogs' and cats' bowls, no) end", "The dogs' and cats' bowls end"],
    ["string(uppercase, the PIs' (and sponsors') list) end", "THE PIS' (AND SPONSORS') LIST end"],
    ["case(1 = 1, The dogs' and cats' and 'x, no) end", "The dogs' and cats' and 'x end"],
    ["case(1 = 1, The PIs' (the \"best), no) end", "The PIs' (the \"best) end"],
    ["case(1 = 1, The PIs' '24 awards': new, no) end", "The PIs' '24 awards': new end"],
    ["string(concat, count(), ' ', The PIs' list) end", "%n The PIs' list end"],
    ["case(1 = 1, The dogs', 'it\\'s x', no) end", "The dogs', 'it\\'s x' end"],
    ["case(1 = 1, '24 a) (gross', no) end", "24 a) (gross end"],
    ["case(1 = 2, 'Yes', 1 = 1, case(1 = 1, Yes, FY '24), the PIs' list) end", "Yes end"],
    ["case(1 = 1, The PIs' list from '24, 'til now) end", "The PIs' list from '24 end"],
    ["case(1 = 1, work 'til 5, 'a, b') end", "work 'til 5 end"],
    ["case(1 = 1, see 'the list, no) end", {"bc": "see 'the list end"}],
    ["case(1 = 1, FY '24 and '25, 'round the clock) end", "FY '24 and '25 end"],
    ["case(1 = 2, the dogs' list, 1 = 1, The PIs' bowl for FY '23, Totals (FY '24) too) end", "The PIs' bowl for FY '23 end"],
    ["case(1 = 1, The PIs' list, all ', no) end", "The PIs' list, all ' end"],
    ["string(concat, 'award', 's', in FY '24) end", "awardsin FY '24 end"],
    ["case(1 = 1, FY '24, no) and case(1 = 1, The PIs' list, no) end", "FY '24 and The PIs' list end"],
    ["case(1 = 1, FY '24, no) the PIs' list end", "FY '24 the PIs' list end"],
    ["case(1 = 1, see '24 awards) net' x, no) case(1 = 1, '24: a) net, b) (gross', no) end", "see '24 awards) net' x 24: a) net, b) (gross end"],
    ["case(count() = 0, No data, FY '24 awards: action(search, 'Open', 'STATUS = Open', count() > 1)) end", {"ab": "FY '24 awards: Open end", "c": "FY '24 awards: end"}],
    ["action(search, The PIs' list, 'STATUS = Open') end", {"ab": "The PIs' list end", "c": "end"}],
    ["a // and a lone ) in a quoted text in noweb() and slide()"],
    ["noweb('1) Fall // Spring') count()", {"a": "['1) Fall // Spring'] %n", "b": "[1) Fall // Spring] %n", "c": "'1) Fall // Spring' %n"}],
    ["noweb('1) Fall // Spring' and more) count()", {"ab": "['1) Fall // Spring' and more] %n", "c": "'1) Fall // Spring' and more %n"}],
    ["noweb('1) one\n// two') count()", {"a": "['1) one // two'] %n", "b": "[1) one // two] %n", "c": "'1) one // two' %n"}],
    ["noweb('24 awards // a note\nfor the PIs' list) end", {"a": "['24 awards for the PIs' list] end", "c": "'24 awards for the PIs' list end"}],
    ["slide('<p>1) one // two</p>', true) count()", {"a": "{'1) one // two'} %n", "b": "slide('1) one // two', true) %n", "c": "%n"}],
    ["Don't paste an http(s):// address (FY '24)", "Don't paste an http(s):// address (FY '24)"],
    ["web and noweb"],
    ["web(the PIs' list) Awards (FY '24) end", {"ab": "{the PIs' list} Awards (FY '24) end", "c": "Awards (FY '24) end"}],
    ["action(trigger, fullscreen, web(View Dashboard), 'Annual Report') end", {"a": "{View Dashboard} end", "c": "end"}],
    ["action(infobox, Box, raw|web(Awards (FY 24))) end", {"ab": "Box end", "c": "end"}],
    ["chain(Go, search|web(a (b))) end", {"ab": "Go end", "c": "end"}],
    ["web(<b>case(1 = 1, Awards (FY '24), no)</b>) end", {"ab": "{Awards (FY '24)} end", "c": "end"}],
    ["noweb(<b>case(1 = 1, 'it\\'s (many', no)</b>) end", {"ab": "[it's (many] end", "c": "it's (many end"}],
    ["web(<b>case(1 = 1, '(x', no)</b>) end", {"ab": "{(x} end", "c": "end"}],
    ["web(<a title='C:\\temp\\'>x</a>) and web(<a title='C:\\temp\\'>y</a>) count()", {"c": "and %n"}],
    ["web(<p>The dogs' 1,250 bowls</p>) end", {"ab": "{The dogs' 1,250 bowls} end", "c": "end"}],
    ["noweb(5\" pipes, 1,250 in all) end", {"ab": "[5\" pipes, 1,250 in all] end", "c": "5\" pipes, 1,250 in all end"}],
    ["noweb(Totals (FY '24): 1,250 of 3,000) end", {"ab": "[Totals (FY '24): 1,250 of 3,000] end", "c": "Totals (FY '24): 1,250 of 3,000 end"}],
    ["a mark written \\\""],
    ["string(uppercase, \"5\\\" pipes\") and string(uppercase, \"5\\\" pipes\") end", {"ab": "5\\\" PIPES and 5\\\" PIPES end"}],
    ["web(case(1 = 1, \"5\\\" pipes\", \"few\")) and web(case(1 = 1, \"5\\\" pipes\", \"few\")) end", {"ab": "{5\\\" pipes} and {5\\\" pipes} end"}],
    ["case(1 = 2, no 'x', case(1 = 2, no 'x', case(1 = 2, no, \"noweb(<b class=\\\"c\\\">x</b>) y\"))) end", {"ab": "[x] y end"}],
    ["three odd marks and more in one call"],
    ["case(count() > 2, FY '23 and FY '24, the sponsors' list) end", "FY '23 and FY '24 end"],
    ["case(count() = 0, No awards for the PIs' list in FY '24, The PIs' awards) (count())", "The PIs' awards (%n)"],
    ["string(concat, The PIs' awards of FY '24, for the sponsors' list) end", "The PIs' awards of FY '24for the sponsors' list end"],
    ["web(FY '24 and '25 (the PIs' list) here) count()", {"ab": "{FY '24 and '25 (the PIs' list) here} %n", "c": "%n"}],
    ["case(count() > 2, The PIs' list FY '23-'24, none) end", "The PIs' list FY '23-'24 end"],
    ["case(count() > 2, the colleges' awards, // see (this\n'a, b') (count())", {"ac": "the colleges' awards (%n)"}],
    ["the 's behind another character than a letter"],
    ["case(count() > 2, Acme Inc.'s awards, 'none') end", "Acme Inc.'s awards end"],
    ["case(count() > 2, NC State (NCSU)'s awards, 'none') end", "NC State (NCSU)'s awards end"],
    ["case(count() > 2, <b>Smith</b>'s awards, 'none') end", "Smith's awards end"],
    ["case(1 = 1, {PI}'s awards, 'none') end", "{PI}'s awards end"],
    ["case(1 = 1, <b>'s'</b>, 'no') end", "'s' end"],
    ["an odd mark as it is typed in a quoted text"],
    ["case(count() > 2, 'Awards FY '24', 'No awards') end", "Awards FY '24 end"],
    ["case(count() = 0, 'No awards', 'The PIs' list (all)') end", "The PIs' list (all) end"],
    ["case(count() > 2, 'the dogs' and cats' dish', 'The PIs' list (all)') end", "the dogs' and cats' dish end"],
    ["case(count() > 100, 'Many', count() > 2, case(count() > 2, 'Awards', 'Awards FY '24'), 'None') end", "Awards end"],
    ["case(count() > 2, 'Many', case(count() > 1, 'The PIs' list isn\\'t long', 'none')) end", "Many end"],
    ["case(1 = 1, the list isn\\'t long, no) end", "the list isn\\'t long end"],
    ["a call's name in a quoted text"],
    ["case(1 = 1, 'Type web( and close it', 'no') end", "Type web( and close it end"],
    ["case(1 = 1, 'see format(', 'no') count() rows (all)", "see format( %n rows (all)"],
    ["an odd mark beside parentheses two deep: as typed"],
    ["case(1 = 2, case(1 = 1, NC State (NCSU)'s totals (NC State (NCSU)'s totals of FY '23) too, 'The PIs' list'), 'the dogs' and cats' dish') end", {"ab": "the dogs' and cats' dish end"}],
    ["FY '24 case(1 = 2, '(many', NC State (NCSU)'s rows (NC State (NCSU)'s rows)) end", "FY '24 NC State (NCSU)'s rows (NC State (NCSU)'s rows) end"],
    ["a quoted text that is only a parenthesis, beside an odd mark"],
    ["string(concat, the PIs' list, ' (', count(), ')') end", "the PIs' list (%n) end"],
    ["(FY '24) string(concat, 'list', ' (', count(), ')') end", "(FY '24) list (%n) end"],
    ["string(concat, FY '24, ' - ', the dogs' bowl, ' (', count(), ' rows)') end", "FY '24 - the dogs' bowl (%n rows) end"],
    ["string(concat, 5\" pipe, \" (\", count(), \") and more\") end", "5\" pipe (%n) and more end"],
    ["case(1 = 2, 'x (', 1 = 1, FY '24 (all), 'y)') end", "FY '24 (all) end"],
    ["a call that is never read (parentheses two deep) keeps its words as they are typed"],
    ["case(1 = 1, (see (x)), 'Awards (FY '24)') end", "case(1 = 1, (see (x)), 'Awards (FY '24)') end"],
    ["calc((1 + (2)), 'Awards (FY '24)') end", "calc((1 + (2)), 'Awards (FY '24)') end"],
    ["case(1 = 1, (see (x)), FY '24, 'Awards (FY '24)') end", "case(1 = 1, (see (x)), FY '24, 'Awards (FY '24)') end"],
    ["an answer that goes on into another call, between two odd marks in plain parentheses"],
    ["(FY '24) string(uppercase, case(1 = 1, 'a, b', no)) (FY '24) end", "(FY '24) A, B (FY '24) end"],
    ["(5\" pipe) case(1 = 2, x, string(concat, \"a, b\", ' c')) (6\" pipe) end", "(5\" pipe) a, b c (6\" pipe) end"],
    ["(FY '24) case(1 = 1, x, string(concat, FY '23 and FY '24, '24')) (FY '24) end", "(FY '24) x (FY '24) end"],
    ["case(1 = 1, string(concat, '(FY \\'24) string(uppercase, string(lowercase, \"a, b\"))', ' x'), no) end", {"bc": "(FY '24) A, B x end"}],
    ["// is no comment"],
    ["It's here: sftp://files.ncsu.edu/a count()", "It's here: sftp://files.ncsu.edu/a %n"],
    ["Fall '24 // Spring '25 count() awards", "Fall '24 // Spring '25 %n awards"],
    ["('24 // '25) count()", "('24 // '25) %n"],
    ["FY '24: case(count() > 2, open // closed, none) and FY '25: count()", "FY '24: open // closed and FY '25: %n"],
    ["Pipes: 5\" // 6\" count()", "Pipes: 5\" // 6\" %n"],
    ["FY'24 // FY'25 count()", "FY'24 // FY'25 %n"],
    ["https://x.y/z ('24 // '25) count()", "https://x.y/z ('24 // '25) %n"],
    ["It says \"x\n// a note\ny\" of count()", "It says \"x // a note y\" of %n"],
    ["<!-- it's // open --> count()", {"a": "%n", "b": "%n", "c": "%n"}],
    ["'a\n// b\nc' count() end", {"ac": "'a // b c' %n end"}],
    ["1) case(1 = 1, (a ' b), no) (c // d' e), x) end", "1) (a ' b), no) (c // d' e) end"],
    ["case(1 = 1, (a ' b\\'s\nx // c'\n d' e), no) (FY '24) end", "(a ' b\\'s x // c' d' e) (FY '24) end"],
    ["case(1 = 1, 'see 'Find'\n// (or dogs' x, no) end", "'see 'Find' // (or dogs' x end"],
    ["// is a comment"],
    ["'24\n// '25\ncount() end", "'24 %n end"],
    ["FY '24 awards\n// see the dogs' count()\nend", "FY '24 awards end"],
    ["case(1 = 1, see (the \"best), no)\n// a \"note) x) (FY '24)\nend", "see (the \"best) end"],
    ["case(1 = 1, see (the \"best), no)\n// a \"note) x) (b\nend", "see (the \"best) end"],
    ["1) case(1 = 1, see (the \"best), no)\n// a \"note) x)\nend", "1) see (the \"best) end"],
    ["note://hidden count()", {"ac": "note:"}],
    ["total://all rows count()", {"ac": "total:"}],
    ["case(1 = 1, The dogs' bowl, no)\n//format(row, PI = 'Smith', 'color:red')\ncount() end", "The dogs' bowl %n end"],
    ["case(1 = 1, Awards (FY '24), no)\n// 1) note\ncase(1 = 1, Awards (FY '24), no)\n// 1) note\nend", "Awards (FY '24) Awards (FY '24) end"],
    ["Don't worry\n// it's a note\ncount()", "Don't worry %n"],
    ["Fall '24 // Spring '25 // Don't\ncount()", {"ac": "Fall '24 // Spring '25 %n"}],
    ["the '90s it's fine // the dogs' bowl\ncount()", {"ac": "the '90s it's fine %n"}],
    ["the dogs' bowl\n// FY '24)\ncount()", "the dogs' bowl %n"],
    ["string(uppercase, the dogs' bowl, big and small) end\n// FY '24\ncount()", "THE DOGS' BOWL, BIG AND SMALL end %n"],
    ["an odd mark in a call where the text itself stays unfinished: a ( in the prose, or one that an answer closes"],
    ["web((the dogs' bowl case(1 = 1, 'FY 24)', no)) end", {"b": "{(the dogs' bowl FY 24)} end", "c": "end"}],
    ["web((Fall '24 case(1 = 1, 'the rows)', no)) end", {"b": "{(Fall '24 the rows)} end", "c": "end"}],
    ["('24 case(1 = 1, the dogs' bowl and noweb(work 'til 5), no) end", {"b": "('24 the dogs' bowl and [work 'til 5] end", "c": "('24 the dogs' bowl and work 'til 5 end"}],
    [":( string(uppercase, Spring '25 and FY '24 work 'til 5) (FY '24) end", {"b": ":( SPRING '25 AND FY '24 WORK 'TIL 5 (FY '24) end"}],
    [":( string(uppercase, 'til now) (FY '24) end", {"b": ":( 'TIL NOW (FY '24) end"}],
    ["web((')') or string(uppercase, 'round) end", {"b": "{(')'} or 'ROUND end", "c": "or 'ROUND end"}],
    ["web((see case(1 = 1, FY '24 (all), no)) c) end", {"ab": "{(see FY '24 (all)) c} end", "c": "end"}],
    ["web('x\\')' or case(1 = 1, 'x\\')', no) b) end", {"ab": "{'x\\')' or x') b} end", "c": "end"}],
    ["(the PIs' web((a case(1 = 1, 'x)', no) for FY '24) end", {"b": "(the PIs' {(a x) for FY '24} end"}],
    ["rewrite(PI, '<b title=\"The PIs' list\">{val}</b>') count() end", {"bc": "%n end"}],
    ["(FY '24) string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, string(lowercase, X))))))))))))))))))))))))))))))))))))))))))))))))) end", {"ac": "(FY '24) x end"}],
    ["a call in a quoted text that waits for the calls around it"],
    ["case(1 = 1, 'see string(lowercase, string(uppercase, \\'X Y\\'))', count()) end", "see x y end"],
    ["web(count(), 'string(lowercase, string(concat, \\'A, b\\', string(uppercase, x)))') end", {"b": "{%n, a, bx} end", "c": "end"}],
    ["string(uppercase, count() 'see string(lowercase, \\'A B\\')') end", {"ab": "%n 'SEE \\'A B\\'' end"}],
    ["noweb(('see web(the PIs\\' list)')) end", {"ab": "[('see {the PIs\\' list}')] end", "c": "('see ') end"}],
    ["a subtitle"],
    ["case(1 = 2, ('best' ones), Awards (see (FY '24))) end", {"ab": "Awards (see (FY '24)) end"}],
    ["case(1 = 2, \"a 'b\", Awards (NC State (NCSU)'s bowl)) end", {"ab": "Awards (NC State (NCSU)'s bowl) end"}],
    ["string(concat, \"FY '24, \", Awards (NC State (NCSU)'s bowl)) end", {"ab": "FY '24, Awards (NC State (NCSU)'s bowl) end"}],
    ["web(count() of 1,250) end", {"ab": "{%n of 1,250} end"}],
    ["format(cell, PI, PI = Dogs', color:red) 12", "12"],
    ["format(cell, PI, PI = 5\" pipe, color:red) rewrite(PI, PI = 'Smith', The PIs' {val}) 12", "12"],
    ["<pre>a\n// b\nc</pre> end", {"b": "a // b c end"}]];
  S.textboth = async function () {
    var ed = G('snippetEditor'), cols = Object.keys(FX[0]), out = $('#reportSnippetOutput'), head = '', n = 0;
    var say = function (html) {
      var d = $('<div>').html(html); d.find('.penumbra-web-only').each(function () { $(this).prepend('{').append('}'); }); d.find('.penumbra-export-only').each(function () { $(this).prepend('[').append(']'); });
      return d.text().replace(/\s+/g, ' ').trim();
    };
    var read = { a: async function (t) { ed.setValue(t); out.empty(); await G('renderReportSnippet')(null, true); return say(out.html()); }, b: async function (t) { return say(G('resolveInfoboxSnippet')(t, FX, cols).html); } };
    await sleep(700);   // (what the page draws by itself is done)
    for (var x of QTL) {
      if (x.length === 1) { head = x[0]; continue; }
      for (var e of ['a', 'b']) {
        var k = typeof x[1] === 'string' ? '' : Object.keys(x[1]).filter(function (k) { return k.indexOf(e) !== -1; })[0]; if (k === undefined) continue;
        var want = (k ? x[1][k] : x[1]).replace(/%n/g, '36'), got; try { got = await read[e](x[0]); } catch (err) { got = 'ERROR ' + err.message; } n++; rec('TB-' + e + ' ' + head + ': ' + x[0].replace(/\n/g, ' / '), got === want, J1(got) + (got === want ? '' : ' wanted ' + J1(want)));
      }
    }
    var deep = await read.b("(FY '25) " + Array(32).join('case(1 = 1, ') + "Awards (FY '24)" + Array(32).join(', no)')); rec('TB-b deep: 31 calls in one another, a subtitle works out 30 of them', /^\(FY '25\) .*Awards \(FY '24\)/.test(deep) && !/[\x02-\x04]/.test(deep), J1(deep));
    var link = "action(search, count() rows, 'ITEM = case(1 = 1, \\'a, b\\', no)')", kept = function (h) { return $('<div>').html(h).find('.snippet-action').attr('data-action-value'); };
    await read.a(link); var got = [kept(out.html()), kept(G('resolveInfoboxSnippet')(link, FX, cols).html)]; rec('TB-link: the value a link keeps, with a quoted answer in it', J1(got) === J1(["ITEM = 'a, b'", "ITEM = 'a, b'"]), J1(got));
    var does = function (t) { var r = G('resolveInfoboxSnippet')(t, FX, cols), v = kept(r.html); return v ? G('_chainRegistry')[v] || (G('_infoboxContentRegistry')[v] || {}).snippet : r.vizTasks.map(function (x) { return x.config.titleRaw || x.config.title; }); };
    got = ["web(chain('Go', case(1 = 1, 'search|the PIs\\' list', 'x')))", "web(action(infobox, Box, case(1 = 1, 'raw|the PIs\\' list', 'x')))", "web(vis(bar, STATUS, none, none, count, 10, case(1 = 1, 'the PIs\\' list', no), true))"].map(does);
    rec("TB-does: what a link in web() does, and a chart's title there, from another call", J1(got) === J1([["search|the PIs' list"], "the PIs' list", ["the PIs' list"]]), J1(got));
    ed.setValue(''); rec('TB-all', n > 75, n + ' prints');
  };
  // ---- (2026-12-27, condquote) a condition with \' in it: count(PI = 'O\'Brien') was 0 in Custom Code (a), in a subtitle or an info box (b) and in a mail (c), which
  // t_mailsum.php holds to this list. The seven rows are the list's own
  var CQ = {"rows": [
    {"WHO": "O&#039;Brien", "ITEM": "5&quot; pipe", "QTY": "1", "ST": "Open", "DEAN'S SHARE": "1", "FY": "&#039;24"},
    {"WHO": "Smith", "ITEM": "5&quot; of O&#039;Brien", "QTY": "2", "ST": "Closed", "DEAN'S SHARE": "2", "FY": "FY &#039;24"},
    {"WHO": "O&#039;Brien", "ITEM": "Dogs&#039; bowl", "QTY": "3", "ST": "Closed", "DEAN'S SHARE": "3", "FY": "&#039;25"},
    {"WHO": "Lee", "ITEM": "rock &#039;n&#039; roll", "QTY": "4", "ST": "Open", "DEAN'S SHARE": "4", "FY": "&#039;24"},
    {"WHO": "Smith", "ITEM": "Smith, Ann", "QTY": "6", "ST": "Open", "DEAN'S SHARE": "6", "FY": "Dogs&#039;"},
    {"WHO": "O&#039;Brien", "ITEM": "&quot;Best&quot; co", "QTY": "5", "ST": "Open", "DEAN'S SHARE": "5", "FY": "&#039;25"},
    {"WHO": "Lee", "ITEM": "PO # 7", "QTY": "7", "ST": "Closed", "DEAN'S SHARE": "7", "FY": "5&quot;"}],
  "texts": [
    ["a name with an apostrophe"],
    ["count(WHO = 'O\\'Brien')", "3"],
    ["count(WHO != 'O\\'Brien')", "4"],
    ["count(WHO contains 'o\\'b')", "3"],
    ["count(WHO <> 'O\\'Brien')", "4"],
    ["count({WHO} = 'O\\'Brien' and ST = 'Open')", "2"],
    ["count((WHO = 'O\\'Brien' or WHO = Lee) and QTY > 3)", "3"],
    ["count('O\\'Brien' and ST = Open)", "2"],
    ["sum(QTY, WHO = 'O\\'Brien')", "9"],
    ["avg(QTY, WHO = 'O\\'Brien')", "3"],
    ["min(QTY, WHO = 'O\\'Brien')", "1"],
    ["max(QTY, WHO = 'O\\'Brien')", "5"],
    ["distinct(ST, WHO = 'O\\'Brien')", "2"],
    ["median(QTY, WHO = 'O\\'Brien')", "3"],
    ["mode(ST, WHO = 'O\\'Brien')", "Open"],
    ["stddev(QTY, WHO = 'O\\'Brien')", "2"],
    ["rank(1, QTY, WHO = 'O\\'Brien')", "5"],
    ["percentile(50, QTY, WHO = 'O\\'Brien')", "3"],
    ["lookup(QTY, WHO = 'O\\'Brien')", "1"],
    ["lookup(ST, WHO != 'O\\'Brien')", "Closed"],
    ["right before, and still"],
    ["count(WHO = \"O'Brien\")", "3"],
    ["count(WHO = O'Brien)", "3"],
    ["count('WHO = O\\'Brien')", "3"],
    ["lookup(QTY, 'WHO = O\\'Brien')", "1"],
    ["rank(1, QTY, 'WHO = O\\'Brien')", "5"],
    ["count(WHO = 'Smith' and ST = \"Open\")", "1"],
    ["count(ITEM = '5\" pipe')", "1"],
    ["count(ITEM = \"Dogs' bowl\")", "1"],
    ["as an answered prompt leaves it in a quoted condition"],
    ["count(WHO = 'O'Brien')", "3"],
    ["count(\"WHO = 'O'Brien'\")", "3"],
    ["count(\"WHO = 'O\\'Brien'\")", "3"],
    ["sum(QTY, \"WHO = 'O'Brien'\")", "9"],
    ["lookup(QTY, \"WHO = 'O'Brien'\")", "1"],
    ["other marks in a value"],
    ["count(ITEM = 'Dogs\\' bowl')", "1"],
    ["sum(QTY, ITEM = 'rock \\'n\\' roll')", "4"],
    ["count(ITEM = \"5\\\" pipe\")", "1"],
    ["count(ITEM != \"\\\"Best\\\" co\")", "6"],
    ["both kinds in one value"],
    ["count(ITEM = '5\" of O\\'Brien')", "1"],
    ["count(ITEM != '5\" of O\\'Brien')", "6"],
    ["sum(QTY, ITEM = \"5\\\" of O'Brien\")", "2"],
    ["lookup(WHO, ITEM contains '\\\" of O\\'B' or ITEM = '5\" of O\\'Brien')", "Smith"],
    ["rank(1, QTY, ITEM != '5\" of O\\'Brien' and WHO = 'Smith')", "6"],
    ["a \\ that is no escape"],
    ["count(WHO = 'Smith\\')", {"bc": "2"}],
    ["count(WHO != 'x\\' and WHO = 'Smith')", {"bc": "2"}],
    ["sum(QTY, WHO = 'x\\' or WHO = 'Smith')", {"bc": "8"}],
    ["count(WHO = 'Smith'and ST = 'Open')", {"bc": "1"}],
    ["count(WHO = 'C:\\' or WHO = 'O\\'Brien')", "3"],
    ["count(WHO != 'C:\\' and ITEM contains Dogs')", "1"],
    ["count(ITEM != \"Dogs\\' bowl\")", "7"],
    ["count(ITEM contains '5\\\" pipe')", "0"],
    ["and / or typed against a closing mark"],
    ["count(ST='Closed'and ITEM=//Dogs' bowl//)", "1"],
    ["count(WHO='Smith'or ITEM contains Dogs')", "3"],
    ["sum(QTY, WHO='Smith'or ITEM=/s' b/)", "11"],
    ["count(WHO=\"O'Brien\"or ITEM=\"Dogs' bowl\")", "3"],
    ["count(ST = 'Open'and WHO = 'O\\'Brien')", "2"],
    ["count(ITEM = \"5\\\" pipe\"or WHO = 'x')", "1"],
    ["count(WHO = 'O\\'Brien'and ST = 'Open')", {"bc": "2"}],
    ["a no-break space"],
    ["count(WHO = 'Smith'\u00a0or ITEM contains Dogs')", {"ab": "3"}],
    ["count(WHO\u00a0= 'O\\'Brien')", {"ab": "3"}],
    ["a whole condition in quotes"],
    ["sum(QTY, 'WHO = O\\'Brien')", "9"],
    ["sum(QTY, 'WHO = Smith')", "8"],
    ["avg(QTY, \"WHO = Smith\")", "4"],
    ["max(QTY, 'QTY < 6 and ST = Open')", "5"],
    ["sum(QTY, 'ITEM contains pipe')", "1"],
    ["sum(QTY, 'WHO != \\'O\\\\'Brien\\'')", "19"],
    ["distinct(ST, '(WHO = Lee or WHO = Smith)')", "2"],
    ["sum(QTY, '# < 3')", {"c": "3"}],
    ["sum(QTY, \"WHO != \\\"Smith\\\"\")", "20"],
    ["count(\"WHO != \\\"O'Brien\\\"\")", "4"],
    ["count(\"ITEM contains \\\"rock\\\"\")", "1"],
    ["count('WHO = \\'O\\\\\\'Brien\\'')", "3"],
    ["sum(QTY, 'WHO != \\'O\\\\\\'Brien\\'')", "19"],
    ["sum(QTY, \"ITEM = '5\\\" pipe'\")", "1"],
    ["sum(QTY, \"ITEM != '5\\\" pipe'\")", "27"],
    ["sum(QTY, \"ITEM contains 5\\\"\")", "3"],
    ["sum(QTY, \"ITEM contains 5\\\" and ST = 'Closed'\")", "2"],
    ["max(QTY, \"ITEM contains 5\\\"\")", "2"],
    ["sum(QTY, \"WHO contains Smith\\\"\")", "0"],
    ["sum(QTY, \"ITEM contains \\\"\")", "8"],
    ["sum(QTY, \"ITEM contains 5\\\" or WHO = \\\"Smith\\\"\")", "9"],
    ["sum(QTY, \"ITEM = \\\"Smith, Ann\\\"\")", "6"],
    ["sum(QTY, \"WHO = O'Brien\\\"\")", "9"],
    ["sum(QTY, \"ITEM contains 1/5\\\"\")", "0"],
    ["...with a \\ at the marks of both kinds"],
    ["sum(QTY, \"WHO != \\\"O\\'Brien\\\"\")", "19"],
    ["sum(QTY, 'FY contains \\\"FY \\'24\\\"')", "2"],
    ["count('WHO != \\\"Smith\\\"')", "5"],
    ["sum(QTY, 'WHO != \\\"Smith\\\"')", "20"],
    ["sum(QTY, \"WHO != \\'Smith\\' and ITEM != \\\"Dogs' bowl\\\"\")", "17"],
    ["sum(QTY, 'WHO != \\\"Smith\\\" and FY != \\'24')", "15"],
    ["count(WHO = 'x\\' and ST = 'y\\' or WHO = 'O\\'Brien')", "3"],
    ["sum(QTY, WHO = 'x\\' or ST = 'y\\' or WHO = 'O\\'Brien')", "9"],
    ["count(WHO='Smith'ST='Open')", {"bc": "1"}],
    ["count((FY contains \\'24) and WHO = 'O\\'Brien')", "1"],
    ["count(FY contains \\'5\\\")", "0"],
    ["a column with an apostrophe in its name"],
    ["sum(DEAN'S SHARE, \"WHO = Smith and ITEM contains 5\\\"\")", "2"],
    ["sum(DEAN'S SHARE, WHO = 'O\\'Brien')", "9"],
    ["count(DEAN'S SHARE > 3 and WHO = 'O\\'Brien')", "1"],
    ["sum(DEAN'S SHARE, 'WHO = Smith')", "8"],
    ["sum(DEAN'S SHARE, \"ITEM != '5\\\" pipe'\")", "27"],
    ["a mark with no \\ is read as ever: a mail drops one at the end of a bare value"],
    ["count(ITEM contains 5\")", "2"],
    ["count(ITEM contains Smith\")", {"ab": "0", "c": "1"}],
    ["count(WHO contains Smith')", {"ab": "0", "c": "2"}],
    ["count('WHO contains Smith\\'')", {"ab": "0", "c": "2"}],
    ["count(WHO != Smith')", {"ab": "7", "c": "5"}],
    ["sum(QTY, WHO contains Smith')", {"ab": "0", "c": "8"}],
    ["lookup(QTY, WHO contains Smith')", {"ab": "N/A", "c": "2"}],
    ["count(ITEM contains 'Dogs\\'')", "1"],
    ["count(WHO contains 'Smith\\'')", "0"],
    ["...and words in quotes, which are looked for as they stand"],
    ["sum(QTY, 'Smith, Ann')", "6"],
    ["sum(QTY, 'Smith')", "8"],
    ["sum(QTY, 'O\\'Brien')", "11"],
    ["sum(QTY, 'rock and roll')", {"ab": "0", "c": "4"}],
    ["sum(QTY, 'WHO Smith')", {"ab": "0", "c": "8"}],
    ["sum(QTY, 'a = b')", "0"],
    ["sum(QTY, 'PO # 7')", {"ab": "7"}],
    ["sum(QTY, \"5\\\" pipe\")", {"ab": "1"}],
    ["sum(QTY, ITEM = 'Smith, Ann')", "6"],
    ["a value with a mark at one end beside a text in quotes: found when the mark has its \\, else as ever"],
    ["count(FY != '24 and ST = 'Open')", {"ab": "0", "c": "4"}],
    ["count(FY = '24 or WHO = 'O\\'Brien')", "4"],
    ["count(FY contains '24 and ST = 'Closed')", "0"],
    ["count((FY contains '24) and WHO = 'O\\'Brien')", "1"],
    ["count(\"FY = \\'24 or WHO = \\'Lee\\'\")", "3"],
    ["count('FY = \\'24 or WHO = \\'Lee\\'')", "0"],
    ["count(\"FY = \\'24 or WHO = 'O\\'Brien'\")", "4"],
    ["sum(QTY, 'FY = \\'24 or WHO = \"O\\'Brien\"')", "13"],
    ["sum(QTY, FY != \\'24 and WHO = 'O\\'Brien')", "8"],
    ["lookup(QTY, FY contains '24 and WHO = 'Smith')", "N/A"],
    ["count(\"FY = \\'24 or FY = Dogs\\'\")", "3"],
    ["count('FY = \\'25 and ITEM = \"Dogs\\' bowl\"')", "0"],
    ["count(ITEM contains Dogs\\' and WHO = 'O\\'Brien')", "1"],
    ["count(ITEM contains 5\\\" and WHO = 'O\\'Brien')", "1"],
    ["count(\"ITEM contains 5\\\" and ST = \\\"Open\\\"\")", "1"],
    ["count(FY contains 'FY '24')", {"ab": "0", "c": "1"}],
    ["count(ITEM contains 5\" or ITEM='Dogs\\' bowl')", "3"],
    ["count(ITEM contains 5\" or ITEM=\"Smith, Ann\")", "2"],
    ["count(ITEM contains 5'' or ITEM='Smith, Ann')", "0"],
    ["count(\"FY = \\\"5\\\"\\\" or WHO = \\\"Lee\\\"\")", "2"],
    ["...and with a mark that has no \\, where another one has"],
    ["count(FY = '24 or ITEM = 5\" or ITEM = \"5\\\" pipe\")", "2"],
    ["count(FY = '24 and WHO = 'O\\'Brien' or ST = 'Open')", "4"],
    ["count(ITEM = \"Best and ITEM = \"5\\\" pipe\" or ST = \"Open\")", "4"],
    ["lookup(QTY, 'ITEM = 'Nobody\\'s' or WHO = Smith')", "2"],
    ["count(FY = '24 and WHO = 'O\\'Neil' or ITEM = \"Dogs' bowl\")", "1"],
    ["count(ITEM = \"Best and WHO = 'O\\'Brien' or ST = \"Open\")", {"bc": "4"}],
    ["count(FY = ''24' or WHO = 'O\\'Brien')", "4"],
    ["count(FY contains 'FY '24' or WHO = 'O\\'Brien')", "4"],
    ["count(FY contains '24 and WHO contains 'O\\'Brien')", "1"],
    ["count(FY != '24 and WHO = 'O\\'Brien')", "2"],
    ["count(WHO = 'O\\'Brien' and FY != '24)", "2"],
    ["count(FY ne '24 and WHO eq 'O\\'Brien')", "2"],
    ["count(FY eq '24 or WHO eq 'O\\'Brien' or QTY gt 6)", "5"],
    ["sum(QTY, FY = '24 and WHO = 'O\\'Brien' or ST = 'Closed')", "13"],
    ["lookup(ST, FY = '24 and WHO = 'O\\'Brien' or QTY = '7')", "Open"],
    ["count(FY = '24 and WHO != '' and WHO = 'O\\'Brien')", "1"],
    ["count(FY contains '24 and ITEM != '' or WHO = 'O\\'Brien')", "5"],
    ["count(FY = '24 and ITEM = '\"Best\" co' or WHO = 'O\\'Brien')", "3"],
    ["count(ITEM contains ',' and WHO != 'O\\'Brien')", "1"],
    ["count(ITEM != 'rock and roll,' and WHO = 'O\\'Brien')", "3"],
    ["count((ITEM != 'a and b = ') and WHO = 'O\\'Brien')", "3"],
    ["count(FY = \"24 and WHO != \"\" and ITEM = \"5\\\" pipe\")", "1"],
    ["count(ITEM != \"5\\\" pipe\" and WHO != \"\")", "6"],
    ["an and / or with a sign behind it in a value"],
    ["count(WHO != 'Farmers\\' Market and NE Growers')", "7"],
    ["count(ITEM = 'Dogs\\' bowl' or ITEM = 'Girls\\' health and BMI > 30')", "1"],
    ["sum(QTY, WHO = 'O\\'Brien' and ITEM != 'Dogs\\' and NE Cats')", "9"],
    ["count(WHO != \"5\\\" pipe or LT care\")", "7"],
    ["lookup(QTY, ITEM != 'Cote d\\'Or and N > 5' and WHO = 'Smith')", "2"],
    ["count(\"WHO != 'Dogs\\' and NE Cats'\")", "7"],
    ["sum(QTY, 'WHO != \\'R and N = 5\\'')", "28"],
    ["sum(QTY, 'FY = \\'24 or WHO = \\'Lee\\'')", "12"],
    ["sum(QTY, \"ITEM = '5\\\" pipe or LT care' or WHO = \\\"Lee\\\"\")", "11"],
    ["a whole condition in quotes with others of their kind in it"],
    ["sum(QTY, 'WHO = 'O\\'Brien'')", "9"],
    ["count('WHO != 'N\\' Sync'')", "7"],
    ["lookup(QTY, 'WHO = 'O\\'Brien'')", "1"],
    ["sum(QTY, \"ITEM != \"5\\\" pipe\" or ST = 'Closed'\")", "27"],
    ["count('WHO = 'O\\'Brien' or FY = '\\'24'')", "4"],
    ["a name right behind a text, a text right behind a name in braces, a path in quotes"],
    ["count(WHO=\"Smith\"ST=\"Open\")", "1"],
    ["count({ITEM}'Smith, Ann')", "1"],
    ["count({ITEM}'Dogs\\' bowl')", "1"],
    ["count(WHO != 'C:\\temp\\' and WHO = 'O\\'Brien')", "3"],
    ["count(WHO = '\\\\srv\\dogs\\' or WHO = 'O\\'Brien')", "3"],
    ["count(WHO = \"C:\\\" or ITEM = \"5\\\" pipe\")", "1"],
    ["a number with its unit"],
    ["count(QTY > 5\")", {"ab": "0", "c": "2"}],
    ["count(QTY <= 3')", {"ab": "0", "c": "3"}],
    ["count(QTY > 5\" and ITEM != 'Dogs\\' bowl')", {"ab": "0", "c": "2"}],
    ["count(QTY > 5\" or WHO = 'O\\'Brien')", {"ab": "3", "c": "5"}],
    ["count(QTY <= 3' and WHO != 'C:\\')", {"ab": "0", "c": "3"}],
    ["count(QTY gt 5\" and WHO != 'O\\'Neil')", {"ab": "0", "c": "2"}],
    ["count(QTY < 5' and WHO != O\\'Neil)", {"ab": "0", "c": "4"}],
    ["count(QTY >= 5\" and WHO != 'C:\\')", {"ab": "0", "c": "3"}],
    ["a year, an inch or foot mark"],
    ["count(FY = 'FY \\'24' and WHO = 'Smith')", "1"],
    ["count(FY contains \\'24)", "3"],
    ["sum(QTY, 'FY = \\'24 or FY = \\'25')", "13"],
    ["sum(QTY, '24 and O\\'Brien)", "3"],
    ["count(\"ITEM = \\\"\\\\\\\"Best\\\\\\\" co\\\"\")", "1"],
    ["count(FY = '24 or WHO =  'O\\'Brien')", "4"],
    ["count(FY = '24 or WHO =\n  'O\\'Brien')", "4"],
    ["count(ITEM contains \"x\\\" or FY = 5\")", "1"],
    ["count(FY !=  5\" and WHO != 'O\\'Brien')", "3"],
    ["count(FY = '24 or ('WHO' = 'O\\'Brien'))", "4"],
    ["count('24 and WHO = O'Brien or ITEM contains '\\x\\')", {"bc": "0"}],
    ["count(FY contains Dogs\\')", "1"],
    ["count(FY contains 5\\\")", "1"],
    ["sum(QTY, \"ITEM contains \\\"5\\\"\\\"\")", "3"],
    ["sum(QTY, \"FY = \\\"5\\\"\\\"\")", "7"],
    ["sum(QTY, 'FY = \\\"Dogs\\'\\\"')", "6"],
    ["count(WHO = 'O\\'Brien' or FY = '24)", "4"],
    ["count(WHO = 'O\\'Brien' and FY contains '24)", "1"],
    ["a bare word loses its mark in a mail, as it always has: the inner one of such a value finds it there"],
    ["count(ITEM contains \"5\" pipe\")", {"ab": "0", "c": "1"}],
    ["count(ITEM contains 'Dogs' bowl')", {"ab": "0", "c": "1"}],
    ["count(Smith')", {"ab": "0", "c": "2"}],
    ["count(5 != 5\")", {"ab": "7", "c": "0"}],
    ["count(''Smith'')", "0"],
    ["...and so does a stray one in front of a pattern or a column"],
    ["count(WHO = '/smi/)", {"b": "0", "c": "2"}],
    ["count(QTY = '{QTY})", {"c": "7"}],
    ["count(WHO = '/smi/')", "2"],
    ["case()"],
    ["case(count(WHO = 'O\\'Brien') = 3, 'it\\'s three', no)", "it's three"],
    ["case('O\\'Brien' = 'O\\'Brien' and 1 = 1, yes, no)", "yes"],
    ["case(1 = 2 or 'x' != 'O\\'Brien', yes, no)", "yes"],
    ["case('O\\'Brien' = 'Smith' or 1 = 2, yes, no)", "no"],
    ["case('5\" of O\\'Brien' = '5\" of O\\'Brien' and 1 = 1, yes, no)", "yes"],
    ["case('O'Brien' = 'O'Brien' and 1 = 1, yes, no)", "no"],
    ["case(WHO = 'O\\'Brien' and 1 = 1, yes, no)", "no"],
    ["case('O\\'Brien' = 'O\\'Brien', yes, no)", "yes"],
    ["case(\"5\\\" pipe\" = '5\" pipe', yes, no)", "no"],
    ["case(count() != \\'7\\', yes, no)", {"bc": "yes"}],
    ["case('O\\'Brien' != 'O\\'Brien' and 1 = 1, yes, no)", "no"],
    ["case('Smith' != 'Smith' and 'O\\'Brien' = 'O\\'Brien', yes, no)", "no"],
    ["case('O\\'Brien' = 'O\\'Brien' or 1 = 1 and 1 = 2, yes, no)", "yes"],
    ["case(count() = '7' and 'O\\'Brien' = 'O\\'Brien', yes, no)", "yes"],
    ["case('07' = 7 and 'O\\'Brien' = 'O\\'Brien', yes, no)", "no"],
    ["case('$1,250' != '1250' and 'O\\'Brien' = 'O\\'Brien', yes, no)", "no"],
    ["case('O\\'Brien' != empty and 1 = 1, yes, no)", "yes"],
    ["case('O\\'Brien' = /^o/ and 1 = 1, yes, no)", "yes"],
    ["case('Smith' < empty and 'O\\'Brien' = 'O\\'Brien', yes, no)", "no"],
    ["case(WHO != 'O\\'Brien' and 1 = 1, yes, no)", "yes"],
    ["case(ITEM != \"5\\\"\" and ST != 'Closed', yes, no)", "yes"],
    ["case(ST != Open' and 1 = 1, yes, no)", {"ab": "yes", "c": "no"}],
    ["case(WHO = 'Smith' and 'a\\'b' = 'a\\'b' and 1 = 1, yes, no)", "no"],
    ["in another call, or its words"],
    ["case(1 = 1, \"count(WHO != 'O\\'Brien')\", no)", "4"],
    ["case(1 = 1, 'count(WHO != \\'O\\'Brien\\')', no)", "4"],
    ["calc(sum(QTY, WHO = 'O\\'Brien') * 2)", "18"],
    ["string(uppercase, \"It's count(WHO = 'O\\'Brien') of \") count()", {"bc": "IT'S 3 OF 7"}],
    ["(FY '24) count(WHO = 'O\\'Brien') and it's", "(FY '24) 3 and it's"]]};
  S.textcond = async function () {
    var ed = G('snippetEditor'), out = $('#reportSnippetOutput'), cols = Object.keys(CQ.rows[0]), head = '', n = 0, maps = CQ.rows.map(function (r) { var m = new Map(); cols.forEach(function (c) { m.set(c, r[c]); }); return m; });
    var say = function (html) { return $('<div>').html(html).text().replace(/\s+/g, ' ').trim(); };
    var read = { a: async function (t) { ed.setValue(t); out.empty(); await G('renderReportSnippet')(maps, true); return say(out.html()); }, b: async function (t) { return say(G('resolveInfoboxSnippet')(t, maps, cols).html); } };
    await sleep(700);
    for (var x of CQ.texts) {
      if (x.length === 1) { head = x[0]; continue; }
      for (var e of ['a', 'b']) {
        var k = typeof x[1] === 'string' ? '' : Object.keys(x[1]).filter(function (k) { return k.indexOf(e) !== -1; })[0]; if (k === undefined) continue;
        var want = k ? x[1][k] : x[1], got = await read[e](x[0]); n++; rec('CQ-' + e + ' ' + head + ': ' + x[0], got === want, J1(got) + (got === want ? '' : ' wanted ' + J1(want)));
      }
    }
    ed.setValue(''); rec('CQ-all', n > 170, n + ' prints');
  };
  // ---- ...and a prompt answered with such a name, wherever a condition takes the answer: the counts, a rule of the table, a chart's rows, a search link and what it finds
  S.textask = async function () {
    var T = function (id) { var e = document.getElementById(id); return e ? e.textContent.replace(/\s+/g, ' ').trim() : 'none'; }, is = function (id, got, want) { rec(id, J1(got) === J1(want), J1(got) + (J1(got) === J1(want) ? '' : ' wanted ' + J1(want))); };
    var td = function (i, name) { var h = document.querySelector('#tableHeader th[data-colname="' + name + '"]'), k = h ? Array.prototype.indexOf.call(h.parentNode.children, h) : -1; return (document.querySelectorAll('#resultsTable tbody tr')[i] || { cells: [] }).cells[k]; };
    await until(function () { return document.getElementById('az'); }, 6000); await sleep(300);
    is("AK-count: count(), bare, in ' and in \"", ['a0', 'a1', 'a2', 'a3'].map(T), ['6 6 6', '6 6 6', '6 6 6', '6 6 6']);
    is('AK-long: an answer with an and and a sign in it', ['e0', 'e1', 'e2'].map(T), ['36 36 630', '36 36 630', '36 36 630']);
    is('AK-not: != and contains', ['b0', 'b1', 'b2', 'b3'].map(T), ['30 12', '30 6', '30 6', '30 6']);
    is('AK-sum: sum(), avg(), lookup(), rank(), percentile()', ['c0', 'c1', 'c2', 'c3'].map(T), ['90 15 Closed 30 15', '96 16 Open 31 16', '102 17 Closed 32 17', '108 18 Open 33 18']);
    is('AK-quoted: in a condition that stands in quotes', ['d0', 'd1', 'd2'].map(T), ['6 90 90 6', '6 96', '6 102']);
    is('AK-number: ...by the row number, and with its own marks escaped', T('n0'), '3 516');
    is('AK-case: in a call within another', T('az'), 'yes 12 yes end');
    var on = function (i) { var c = td(i, 'TITLE'); return !!c && getComputedStyle(c).color === 'rgb(1, 2, 3)'; }; is('AK-rule: format() with a value that has both kinds, and one with the first', [on(0), on(1), on(2), on(3)], [true, false, true, false]);
    var links = [0, 1, 2, 3].map(function (i) { return (document.querySelector('#s' + i + ' [data-action-name=search]') || document.body).getAttribute('data-action-value'); });
    is('AK-link: the text of a search link; the search box knows no \\\'', links, ['TITLE = "O\'Brien"', 'TITLE = "O\'Brien" and AMOUNT > 0', 'TITLE = "Dogs\' bowl"', "TITLE = '5\" pipe'"]);
    is('AK-link-year: ...a year', (document.querySelector('#s5 [data-action-name=search]') || document.body).getAttribute('data-action-value'), 'TITLE = "Smith" or TITLE contains "\'24"');
    is('AK-link-both: ...with both kinds', (document.querySelector('#s4 [data-action-name=search]') || document.body).getAttribute('data-action-value'), 'TITLE = //5" of O\'Brien//');
    var l = document.querySelector('#s0 [data-action-name=search]'); if (l) clickEl(l); await sleep(900);
    is('AK-link-click: ...and the rows it finds', [document.querySelectorAll('#resultsTable tbody tr:not(.search-hidden)').length, on(0)], [6, true]);
    l = document.querySelector('#s4 [data-action-name=search]'); if (l) clickEl(l); await sleep(900); var hh = document.querySelector('#tableHeader th[data-colname="TITLE"]'), kk = Array.prototype.indexOf.call(hh.parentNode.children, hh), found = {};
    document.querySelectorAll('#resultsTable tbody tr:not(.search-hidden)').forEach(function (r) { var t = ((r.cells[kk] || {}).textContent || '').trim(); found[t] = (found[t] || 0) + 1; }); is('AK-link-both-click: ...and the rows it finds', found, { '5" of O\'Brien': 6 });
    $('#tableSearch').val(''); JR.runTableSearch(); await sleep(500);
    var b = $('<div>').html(G('resolveInfoboxSnippet')("action(search, Find, TITLE = 'O\\'Brien') and action(search, Find, 'TITLE = //Smith//')", [], ['TITLE']).html).find('[data-action-name=search]').map(function () { return this.getAttribute('data-action-value'); }).get(); is('AK-link-box: a link in an info box', b, ['TITLE = "O\'Brien"', 'TITLE = //Smith//']);
    // (this page has no chart library: what is looked at is the rows each chart is given)
    G("loadScript = penumbraLoadChartModule = function () { return Promise.resolve(); }"); G("_pnbChartMinOrdinals = function (t) { window.__TASKS = t.map(function (x) { return x.data.length; }); return new Map(); }");
    await G('renderReportSnippet')(); await until(function () { return window.__TASKS; }, 6000);
    is('AK-chart: the rows a chart with a filter is drawn from', window.__TASKS || 'none', [6, 6, 6, 6, 36]);
    is('AK-chart-box: ...in an info box', G('resolveInfoboxSnippet')(["TITLE = 'O\\'Brien'", "TITLE != '5\" of O\\'Brien'", "''", 'TITLE = "5\\" pipe"', '"TITLE != \\"Smith\\""', "'TITLE != \"Smith\" and TITLE contains 5\\\"'", "\"TITLE != '5\\\" pipe'\""].map(function (f) { return "vis(bar, STATUS, none, none, count, 5, T, true, false, 400, 200, top, end, false, false, false, top, value, desc, default, false, '', '', '', false, false, false, false, '', '', '', none, false, true, " + f + ')'; }).join(' '), G('masterRowData'), Array.from(G('masterRowData')[0].keys())).vizTasks.map(function (t) { return t.data.length; }), [6, 30, 36, 6, 30, 12, 30]);
    is('AK-chart-table: what its "View in table" hands to the search box', ["TITLE = 'O\\'Brien'", "TITLE = 'O'Brien'", "TITLE = 'Smith'", 'TITLE = "O\'Brien"', "TITLE = '5\" of O\\'Brien'"].map(function (t) { return G('_pnbLentText')(t); }), ['TITLE = "O\'Brien"', 'TITLE = "O\'Brien"', "TITLE = 'Smith'", 'TITLE = "O\'Brien"', 'TITLE = //5" of O\'Brien//']);
  };
  // ---- ...and a call in the condition of a table rule, which both sides work out apart from the text's calls. t_mailsum.php holds the mail to this list, over the same rows.
  // page: holds here and in no mail, as it did
  var RQ = {"yes": ["count(TITLE = 'O\\'Brien') = 6", "count(TITLE = 'O'Brien') = 6", "count(\"TITLE = 'O\\'Brien'\") = 6", "count(\"TITLE = 'O'Brien'\") = 6", "count('TITLE != O\\'Brien') = 30", "count(TITLE = O'Brien) = 6", "count(TITLE = 'Smith') = 6", "count() = 36", "count(TITLE != '5\" of O\\'Brien') = 30", "count(TITLE = \"5\\\" pipe\") = 6", "count(TITLE = 'Dogs\\' bowl' and STATUS = 'Open') = 6", "sum(AMOUNT, TITLE = 'O\\'Brien') = 90", "sum(AMOUNT, 'TITLE = O\\'Brien') = 90", "sum(AMOUNT, 'TITLE = Smith') = 114", "avg(AMOUNT, \"TITLE = 'Dogs\\' bowl'\") = 18", "count('TITLE = Smith', all) = 6", "count(\"TITLE = 'O\\'Brien'\", all) = 6", "count(TOWN = 'New York') = 24", "sum(AMOUNT, TOWN != 'New York') = 198", "count(STATUS = 'Open' and TOWN = 'New York') = 12", "count('Smith' and STATUS = 'Closed') = 6", "sum('AMOUNT', TITLE = 'Smith') = 114", "sum(\"AMOUNT, TITLE = Smith\") = 114", "sum('AMOUNT') = 630", "count(\"'York New'\") = 0", "count(\"'New York'\", all) = 24", "count(\"'Smith or Rome'\") = 0", "count(\"TITLE = 'Smith' or TOWN = 'Rome'\") = 18", "count(\"TITLE = 'Smith' or TOWN = 'Rome'\", all) = 18", "count('TITLE = 'Smith'') = 6", "count('TITLE = 'Smith' and STATUS = 'Closed'') = 6", "count('TOWN = 'New York'') = 24", "count(\"TITLE = \"Smith\"\") = 6", "count('TITLE = 'Smith'', all) = 6", "sum('AMOUNT, STATUS = 'Open'') = 324", "sum(AMOUNT, 'TITLE = 'Smith'') = 114", "count('TITLE' = 'Smith') = 6", "sum(AMOUNT, 'TITLE' = 'Smith') = 114", "count('TITLE = \"Dean's Office\"') = 6", "count('TITLE = \"Dean's Office\" and STATUS = Open') = 6", "count('TITLE != \"Dean's Office\"') = 30", "sum(AMOUNT, 'TITLE = \"Dean's Office\"') = 120", "count(\"TITLE = \\\"Smith\\\" and STATUS = \\\"Closed\\\"\") = 6", "count('TITLE = \\'Smith\\' and STATUS = \\'Closed\\'') = 6", "count(\"TITLE = '5\\\" pipe'\") = 6", "count('TITLE = \"Dean's Office\"') = count(TITLE = 'O\\'Brien')", "count(\"TITLE = 'Dean\\'s Office'\") = 6", "sum(AMOUNT, \"TITLE contains 5\\\"\") = 198", "sum(AMOUNT, \"TITLE != '5\\\" pipe'\") = 534", "count('TITLE' = 'O\\'Brien') = 6", "count('Smith' or 'O\\'Brien') = 18", "count(\"TITLE contains '5\" of O'Brien' or TITLE = '5\" pipe'\") = 12", "count(\"TITLE contains 5\\\"\") = 12", "count(\"TITLE contains Smith\\\"\") = 0", "sum(AMOUNT, \"TITLE contains Smith\\\"\") = 0", "count(\"York New\", all) = 0", "count('Office Dean\\'s', all) = 0", "sum(AMOUNT, 'Office Dean\\'s') = 0", "sum(AMOUNT, \"York New\") = 0", "sum(AMOUNT, 'York New', all) = 0", "count('York New') = 24", "sum(AMOUNT, \"TITLE\" contains 5\") = 198", "count('TITLE' contains Dogs', all) = 6", "count('TITLE' contains Dogs') = 6", "sum(AMOUNT, \"'New York'\") = 432", "sum(AMOUNT, '\"New York\"') = 432", "count(\"\\\"Smith\\\"\") = 6", "count('\\'New York\\'', all) = 24", "sum(AMOUNT, \"\\\"Smith\\\"\") = 114", "count('TITLE = \\'24 or TITLE = \"O\\'Brien\"') = 6", "count(TITLE != \\'24 and STATUS = 'Open') = 18", "TITLE = '24 or TITLE = 'Dogs\\' bowl'", "count(\"TITLE = \\\"5\\\"\\\" or STATUS = \\\"Open\\\"\") = 18", "sum(AMOUNT, 'TITLE = \\'24 or TOWN = \"Rome\"') = 198", "TITLE = \\'24 or TITLE = 'Dogs\\' bowl'", "count('TITLE = \\'24 and STATUS = \"Dogs\\'\"') = 0", "count(TITLE contains 5\\\" or TITLE=\"Smith\") = 18", "count(\"TITLE contains 5\\\" or TITLE='Dogs\\' bowl'\", all) = 18", "count('TITLE != \\'R and N = 5\\'') = 36", "count('TITLE != \"R and N = 5\"') = 36", "count('TITLE != \"R and N = 5\"', all) = 36", "sum('AMOUNT, TITLE != \\'R and N = 5\\' and STATUS = Open') = 324", "count('TITLE = \\'24 or TOWN = Rome\\'') = 12", "count(\"TITLE != '5\\\" pipe or LT care' and STATUS = \\\"Open\\\"\") = 18", "count('TITLE contains 5\" or TITLE = \"Lab = A\"', all) = 12", "sum('AMOUNT, AMOUNT contains 5\"', all) = 0", "sum(\"AMOUNT, AMOUNT contains 5'\", all) = 0", "sum('SHARE \\'24') = 90", "sum('SHARE \\'24', TITLE = Smith) = 24", "sum(SHARE '24, TITLE = 'O\\'Brien' or TITLE = 'Dogs\\' bowl') = 18"], "no": ["count(TITLE != 'Smith') = 36", "count(TITLE = 'O\\'Brien') = 0", "sum(AMOUNT, 'TITLE = Smith') = 0"], "page": ["sum(AMOUNT, 'Smith and Closed') = 0", "sum(AMOUNT, 'Smith = Smith') = 0", "count('York New', all) = 0"]};
  S.textrules = async function () {
    var ed = G('snippetEditor'), h = document.querySelector('#tableHeader th[data-colname="TITLE"]'), k = Array.prototype.indexOf.call(h.parentNode.children, h), n = 0; await sleep(500);
    for (var w of ['yes', 'no', 'page']) for (var c of RQ[w]) {
      n++; ed.setValue('x format(cell, TITLE, ' + c + ', color: rgb(1, 2, ' + n + '))'); await G('renderReportSnippet')(null, false); G('applyConditionalFormatting')(true); await sleep(20);
      var on = getComputedStyle(document.querySelectorAll('#resultsTable tbody tr')[3].cells[k]).color === 'rgb(1, 2, ' + n + ')'; rec('RQ ' + (w !== 'no' ? 'holds: ' : 'does not hold: ') + c, on === (w !== 'no'), on ? 'coloured' : 'not coloured');
    }
    ed.setValue('');
  };
  // ---- a call that never closes, or with an odd quote mark in it, and quoted attributes behind it: the tab hung (21 of them: 36 s, each one more doubled
  // it). A few first, so that a build with the old pattern is told after a second or two, and only then many
  S.texthang = async function () {
    var at = function (n) { return Array(n + 1).join('<i style="x">z</i> '); }, ed = G('snippetEditor'), cols = Object.keys(FX[0]), out = $('#reportSnippetOutput');
    async function quick(id, make, read, want) {
      var why = '', took = [];
      for (var n of [12, 15, 17, 18, 40, 1000]) {
        var t = make(at(n)), t0 = performance.now(), got = await read(t), ms = performance.now() - t0; took.push(n + ': ' + Math.round(ms) + ' ms');
        if (ms > (n < 1000 ? 400 : 1500)) { why = 'too slow'; break; }
        if (!want.test(got)) { why = 'printed ' + J1(got.slice(0, 80)); break; }
      }
      rec(id, !why, took.join(', ') + (why ? ' ' + why : ''));
    }
    var box = async function (t) { return G('resolveInfoboxSnippet')(t, FX, cols).html; }, code = async function (t) { ed.setValue(t); out.empty(); await G('renderReportSnippet')(null, true); return out.html(); };
    await box('count()'); await code('count()');
    await quick('HG-box: a call in an info box that never closes', function (a) { return 'case(1 = 1, ' + a + 'count()'; }, box, /^case\(1 = 1, <i[\s\S]* 36$/);
    await quick('HG-box-quote: ...with an odd quote mark', function (a) { return 'case(1 = 1, 5" pipe, 2) ' + a + 'count()'; }, box, /^5" pipe, 2 <i[\s\S]* 36$|^5" pipe[\s\S]* 36$/);
    await quick('HG-box-deep: ...with two levels of parentheses', function (a) { return 'case(1 = 1, ' + a + '((5)), 2) count()'; }, box, /^case\(1 = 1, <i[\s\S]* \(\(5\)\), 2\) 36$/);
    await quick('HG-code: Custom Code, two levels of parentheses', function (a) { return 'case(1 = 1, ' + a + '((5)), 2) count()'; }, code, /^case\(1 = 1, <i[\s\S]* \(\(5\)\), 2\) 36$/);
    await quick('HG-code-odd: ...with an odd quote mark in them', function (a) { return 'case(1 = 1, ' + a + "((FY '24)), 2) count()"; }, code, /^case\(1 = 1, <i[\s\S]* \(\(FY '24\)\), 2\) 36$/);
  };
  // ---- grpnum (2026-12-26): the first level's groups by name. GNL: names in the page's order, awkward ones; t_apiorder.php and t_mailsum.php read it and hold
  // ?json=1 and a scheduled send to it
  var GNL = ["_x", "-", "(none)", "[Blank]", "[x]", "{b}", "@home", "*star", "#1", "#2", "#10", "<10K", ">5", "~3", "$5-$10", "$10-$20", "$500 - $999", "$1,000 - $4,999", "$10,000 - $24,999", "$1,000,000 and up", "-1,234,567", "-1234567", "($50)", "-5", "0", "0.5", "0.25 FTE", "0.5 FTE", "007", "01-JAN-2026", "010101", "02", "02 B", "021", "02A", "0401", "1", "1.25", "1.5", "1,6", "1.5 FTE", "1.7x", "1/15/2026", "1st", "2nd", "3M", "4-H", "5", "5.0", "5%", "5-10", "5–10", "7", "7\u00a0", "9", "9 kg", "9:30", "10", "10 kg", "10-20", "10.05 FTE", "10th", "11+", "12/5/2025", "15", "15B", "16", "100", "$200", "500-999", "$1,000", "1,000-1,999", "1,234.5", "2024", "2024-01-05", "2024-0685", "2024-10001", "110101", "1234567890123456788", "1234567890123456789", "A-1", "A-2", "A-10", "A2", "A10", "alpha", "Alpha", "Dean’s Office", "Deans Office", "Eclair", "éclair", "Éclair", "F011", "F031", "F03E", "F2A", "FY 9", "FY 10", "FY2026", "Item 010", "Item 9", "item 10", "Item 10", "n/a", "N/A", "New\u00a0York", "Newport", "O'Brien", "Oakley", "Pending", "Pending – PI", "Pending Approval", "R D", "R&D", "Straße", "Unit 02", "Unit 2", "Unit 10", "Żary", "Zeta"];
  S.textnum = async function () {
    var AGG = { column: 'AMOUNT', type: 'sum' }, NUM = ['[Blank]', '5', '9', '10', '100', '200', '$1,000'], EQ = ['200', '$1,000', '[Blank]', '5', '9', '10', '100'], back = function (a) { return a.slice().reverse(); };
    await until(function () { return names().length > 5; }, 8000); await sleep(300);
    async function chip(key, dir) {
      document.getElementById('sbGroup').click(); await sleep(150);
      var b = document.querySelector('#sbGrpSorts .sb-grp-sort[data-sort="' + key + '"][data-dir="' + dir + '"]'); clickEl(b); await sleep(400); document.getElementById('sbGroup').click(); await sleep(100); return names();
    }
    rec('GV-open: numbers by their value, as the report opens', J1(names()) === J1(NUM), J1(names()));
    var t = await group(['TITLE'], AGG, 'label|desc'); rec('GV-desc: turned round for Z to A', J1(t) === J1(back(NUM)), J1(t));
    t = await chip('label', 'asc'); rec('GV-chip: the status bar\'s sort has the same order', J1(t) === J1(NUM), J1(t));
    t = await chip('label', 'desc'); rec('GV-chip-desc', J1(t) === J1(back(NUM)), J1(t));
    t = await chip('count', 'asc'); rec('GV-chip-ties: groups with the same count go by value', J1(t) === J1(NUM), J1(t));
    t = await group(['TITLE'], AGG, 'count|desc'); rec('GV-ties: ...drawn so too, A to Z in both directions', J1(t) === J1(EQ), J1(t));
    t = await group(['TITLE'], AGG, 'summary|desc'); rec('GV-ties-sum: ...and with the same summary', J1(t) === J1(EQ), J1(t));
    t = await group(['TITLE'], AGG, 'label|asc', { n: 3, dir: 'top', other: true }); rec('GV-top: the first three', J1(t) === J1(NUM.slice(0, 3).concat('(Other)')), J1(t));
    t = await group(['STATUS'], AGG, 'label|asc'); var NAMES = ['1,6', '5-10', '10-20', '11+', '15', '15B', '16', 'Unit 2', 'Unit 10'];
    rec('GV-names: a number inside a name by its value, a list of codes beside its first', J1(t) === J1(NAMES), J1(t));
    t = await chip('label', 'desc'); var u = await chip('label', 'asc'); rec('GV-names-chip', J1(t) === J1(back(NAMES)) && J1(u) === J1(NAMES), J1(t) + ' ' + J1(u));
    var f = G('_pnbGroupNameCmp'), rd = G('_pnbGroupNameRead'), bad = [], c = function (a, b) { return f && rd ? f(rd(a), rd(b)) : a.localeCompare(b); };
    for (var i = 0; i < GNL.length; i++) for (var j = i + 1; j < GNL.length; j++) if (!(c(GNL[i], GNL[j]) < 0 && c(GNL[j], GNL[i]) > 0)) bad.push([GNL[i], GNL[j]]);
    rec('GV-list: ' + GNL.length + ' names by pairs, the order the other two are held to', GNL.length > 80 && !bad.length, bad.length + ' ' + J1(bad.slice(0, 12)));
  };
  S.textcmp = async function () {
    var bad = [];
    for (var i = 0; i < CMPV.length; i++) { for (var j = i + 1; j < CMPV.length; j++) { var c = G('compareValues')(CMPV[i], CMPV[j]), w = c < 0 ? '0' : c > 0 ? '1' : '2'; if (w !== CMPR[i].charAt(j - i - 1)) bad.push([CMPV[i], CMPV[j], w]); } }
    rec('CMP-page: the answers the other two are held to', !bad.length, J1(bad.slice(0, 20)));
  };
  async function naRows(id, up) {
    var col = null, o = function () { var t = document.querySelector('#tableHeader th[data-colname="TITLE"]').getAttribute('data-column'); return Array.prototype.map.call(document.querySelectorAll('#resultsTable tbody tr'), function (r) { var c = r.querySelector('td[data-column="' + t + '"]'); return c ? c.textContent.trim() : '?'; }).filter(function (v, i, a) { return v !== 'Zeta' || a[i - 1] !== v; }); };
    await sleep(500); rec(id + ': as the report is saved', J1(o()) === J1(up), J1(o()));
    clickEl(document.querySelector('#tableHeader th[data-colname="TITLE"]')); await sleep(500);
    // Z to A turns the classes round; two that count alike (N/A and n/a) stay as they stood
    var down = up.slice().reverse(), i = down.indexOf('n/a'); if (down[i + 1] === 'N/A') { down[i] = 'N/A'; down[i + 1] = 'n/a'; } if (down[i - 1] === '-') { i -= 1; down.splice(i, 3, 'N/A', 'n/a', '-'); }
    rec(id + '-desc: and turned round by a click on the heading', J1(o()) === J1(down), J1(o()) + ' wanted ' + J1(down));
  }
  S.textna = async function () { await naRows('NA-listed', ['Zeta', 'N/A', 'n/a', 'apple', '', '-', '[x]', '9', '10', '$200', '$1,000', 'Call']); };
  S.textna2 = async function () { await naRows('NA-unlisted', ['Zeta', 'apple', '', 'N/A', 'n/a', '-', '[x]', '9', '10', '$200', '$1,000', 'Call']); };
  S.textnagrp = async function () {
    await until(function () { return names().length > 5; }, 8000); await sleep(300);
    rec('NA-groups: the groups in the same order', J1(names()) === J1(['Zeta', 'N/A', 'n/a', 'apple', '-', '[Blank]', '[x]', '9', '10', '$200', '$1,000', 'Call']), J1(names()));
  };
