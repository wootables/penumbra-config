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
