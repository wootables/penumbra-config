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
    // (2026-12-28, lastquote) search| and filter| in a chain, a toggle, a layout or a strip's button, and a pivot's filters, with a prompt answered O'Brien, 5" pipe or 5" of O'Brien
    // [id, call, what is clicked, the search box then, rows, on / at / pressed, the same after a second click]
    if (/^text(?:pv)?cmds$/.test(S)) {
      var AV = ["O'Brien", '5" pipe', "5\" of O'Brien", "Dogs' bowl"], AP = AV.map(function (v, i) { return '[PROMPT;type=text;name=ask' + i + ';forcedefault=' + v + ']'; }), OB = "TITLE = '" + AP[0] + "'", BX = 'TITLE = "O\'Brien"', DB = 'TITLE = "Dogs\' bowl"', ST = 'STATUS = /^(?:Open|Closed)$/ and ';
      rows.forEach(function (r, i) { r['TITLE'] = i % 6 < 4 ? AV[i % 6].replace(/'/g, '&#039;').replace(/"/g, '&quot;') : i % 6 === 4 ? 'Smith' : 'Dean&#039;s Office'; r['STATUS'] = i % 2 ? 'Open' : 'Closed'; r['AMOUNT'] = String(i); r['TOWN'] = i % 3 ? 'New York' : 'Rome'; });
      st.visibleColumns = [0, 1, 2, 3, 4, 5]; st.columnOrder = [0, 1, 2, 3, 4, 5, 6];
      var chain = function (q, t) { return 'chain(Go, ' + q + t + q + ')'; };
      if (S === 'textcmds') window.__CMDS = [
        ['chain: in single quotes', chain('"', 'search|' + OB), 'a', BX, 6], ['chain: typed with a \\', chain('"', "search|TITLE = 'O\\'Brien'"), 'a', BX, 6], ['chain: ...in a step in single quotes', chain("'", "search|TITLE = \\'O\\\\\\'Brien\\'"), 'a', BX, 6],
        ['chain: both marks', chain('"', "search|TITLE = '" + AP[2] + "'"), 'a', 'TITLE = //5" of O\'Brien//', 6], ['chain: an inch mark, !=', chain('"', "search|TITLE != '" + AP[1] + "'"), 'a', "TITLE != '5\" pipe'", 30],
        ['chain: an inch mark, contains', chain('"', "search|TITLE contains '" + AP[1] + "'"), 'a', "TITLE contains '5\" pipe'", 6], ['chain: both marks, contains', chain('"', "search|TITLE contains '" + AP[2] + "'"), 'a', "TITLE contains /5\" of O'Brien/", 6],
        ['chain: a mark that ends a word', chain('"', "search|TITLE = '" + AP[3] + "'"), 'a', DB, 6], ['chain: ...in a step in single quotes', chain("'", "search|TITLE = \\'" + AP[3] + "\\'"), 'a', DB, 6],
        ['chain: an inch mark in double quotes', chain('"', 'search|TITLE != \\"' + AP[1] + '\\"'), 'a', "TITLE != '5\" pipe'", 30], ['chain: ...in a step in single quotes', chain("'", 'search|TITLE = "' + AP[1] + '"'), 'a', "TITLE = '5\" pipe'", 6],
        ['a search link', 'action(search, Go, "TITLE = \'' + AP[3] + '\'")', 'a', DB, 6], ['a search link, both marks', 'action(search, "Go, please", "TITLE contains \'' + AP[2] + '\' or TITLE = Smith")', 'a', "TITLE contains /5\" of O'Brien/ or TITLE = Smith", 12],
        // (a condition with a | in it before the prompt; a name in quotes behind an earlier command, which is no condition; several picks; a column and a text)
        ['chain: filter| with a | in it', 'chain(Go, "filter|' + ST + "TITLE = '" + AP[3] + '\'")', 'a', ST + DB, 6], ['toggle: ...', 'toggle_switch(Mine, "on|filter|' + ST + "TITLE = '" + AP[3] + '\'")', 't', ST + DB, 6, '1', '', 36, '0'],
        ['strip: ...', "filter_strip('Who|*', \"+Mine|" + ST + "TITLE = '" + AP[3] + "'\")", 's', ST + DB, 6, 'true', '', 36, 'false'], ['an answer behind a |', 'chain(Go, filter|' + ST + 'TITLE = lookup(TITLE, AMOUNT = 3))', 'a', ST + DB, 6],
        ['layout: a name behind an earlier position', "layout_switch(\"All|search|\", \"Rows of '" + AP[3] + "'|search|;search|TITLE = '" + AP[3] + "'\")", 'l', DB, 6, undefined, undefined, undefined, undefined, "Rows of 'Dogs' bowl'"],
        ['strip: a name behind an earlier button', "filter_strip('Who|*', \"+Smith|TITLE = Smith\", \"+Mine '" + AP[3] + "'|TITLE = '" + AP[3] + "'\")", 's', DB, 6, 'true', '', 36, 'false', "Mine 'Dogs' bowl'"],
        ['a search link, an apostrophe in its name', "action(search, Dean's list, \"TITLE = '" + AP[3] + "'\")", 'a', DB, 6, undefined, undefined, undefined, undefined, "Dean's list"],
        ['chain: two picks', 'chain(Go, "search|[PROMPT;type=multi-select;name=askm;options=Dogs\' bowl,Smith;template="TITLE = \':val\'";forcedefault=Dogs\' bowl,Smith]")', 'a', '(' + DB + " OR TITLE = 'Smith')", 12],
        ['chain: a column and a text, both marks', 'chain(Go, "search|TITLE \'' + AP[2] + '\'")', 'a', "TITLE /5\" of O'Brien/", 6],
        // (their last text is what the box has from before this change, out of a preset, a link or a kept view: the same command)
        ['toggle: a value in "..."', 'toggle_switch(Mine, "on|filter|TITLE = \\"Smith\\"")', 't', 'TITLE = "Smith"', 6, '1', '', 36, '0', undefined, 'TITLE = \\"Smith\\"'], ['toggle: ...with an inch mark', 'toggle_switch(Mine, "on|filter|TITLE = \'5\\" pipe\'")', 't', "TITLE = '5\" pipe'", 6, '1', '', 36, '0', undefined, "TITLE = '5\\\" pipe'"],
        ['toggle: ...with search|', 'toggle_switch(Mine, "on|search|TITLE = \\"Smith\\"", "off|search|")', 't', 'TITLE = "Smith"', 6, '1', '', 36, '0', undefined, 'TITLE = \\"Smith\\"'], ['strip: a value in "..."', 'filter_strip(\'Who|*\', "+Mine|TITLE = \\"Smith\\"")', 's', 'TITLE = "Smith"', 6, 'true', '', 36, 'false', undefined, 'TITLE = \\"Smith\\"'],
        ['stays: a word in quotes that is no condition of a command', 'chain(Go, "search|TITLE = Smith", "toast|\'' + AP[3] + '\'")', 'a', 'TITLE = Smith', 6],
        ['chain: two conditions', chain('"', 'search|' + OB + " or TITLE = '" + AP[2] + "' or TITLE = 'Smith'"), 'a', BX + " or TITLE = //5\" of O'Brien// or TITLE = 'Smith'", 18],
        ['chain: filter|, and one more', 'chain(Go, "filter|' + OB + '", "filter|STATUS = Closed")', 'a', BX + ' and STATUS = Closed', 6], ['chain: unfilter|', 'chain(Go, "filter|' + OB + '", "filter|STATUS = Closed", "unfilter|' + OB + '")', 'a', 'STATUS = Closed', 18],
        ['stays: without quotes', chain('"', 'search|TITLE = ' + AP[0]), 'a', "TITLE = O'Brien", 6], ['stays: a step in single quotes, without', chain("'", 'search|TITLE = ' + AP[0]), 'a', "TITLE = O'Brien", 6], ['stays: in double quotes', chain("'", 'search|TITLE = "' + AP[0] + '"'), 'a', BX, 6],
        ['stays: a word', chain('"', "search|O'Brien"), 'a', "O'Brien", 12], ['stays: Smith', chain('"', "search|TITLE = 'Smith' and STATUS != 'Open'"), 'a', "TITLE = 'Smith' and STATUS != 'Open'", 6], ['stays: a path that ends with a \\', chain("'", 'search|TITLE = "C:\\" or TITLE = "Smith"'), 'a', 'TITLE = "C:\\" or TITLE = "Smith"', 6],
        ['toggle: search|', 'toggle_switch(Mine, "on|search|' + OB + "\", 'off|search|')", 't', BX, 6, '1', '', 36, '0'], ['toggle: filter|, which undoes itself', 'toggle_switch(Mine, "on|filter|' + OB + '")', 't', BX, 6, '1', '', 36, '0'],
        ['toggle: filter| with an or', 'toggle_switch(Mine, "on|filter|' + OB + ' or TITLE = Smith")', 't', '(' + BX + ' or TITLE = Smith)', 12, '1', '', 36, '0'], ['toggle: two filters', 'toggle_switch(Mine, "on|filter|' + OB + '", "on|filter|STATUS = Closed")', 't', BX + ' and STATUS = Closed', 6, '1', '', 36, '0'],
        ['toggle: a mark that ends a word', 'toggle_switch(Mine, "on|filter|TITLE = \'' + AP[3] + '\'")', 't', DB, 6, '1', '', 36, '0'], ['strip: a mark that ends a word', "filter_strip('Who|*', '+Mine|TITLE = \\'" + AP[3] + "\\'')", 's', DB, 6, 'true', '', 36, 'false'],
        ['toggle: unfilter|, on at first', 'toggle_switch(Mine, "on|unfilter|' + OB + '", "off|filter|' + OB + '")', 't', BX, 6, '0', '', 36, '1'], ['toggle stays: Smith', "toggle_switch(Mine, \"on|filter|TITLE = 'Smith'\")", 't', "TITLE = 'Smith'", 6, '1', '', 36, '0'],
        ['layout: search|', "layout_switch('All|search|', \"Mine|search|" + OB + '")', 'l', BX, 6], ['layout: filter|, behind another step', "layout_switch('All|search|', \"Mine|search|;filter|" + OB + '")', 'l', BX, 6],
        ['strip: a button', "filter_strip('Who|*', \"+Mine|" + OB + '", \'+Smith|TITLE = "Smith"\')', 's', BX, 6, 'true', '', 36, 'false'], ['strip: ...with both marks', "filter_strip('Who|*', \"+Mine|TITLE = '" + AP[2] + "'\")", 's', 'TITLE = //5" of O\'Brien//', 6, 'true', '', 36, 'false'],
        // (what a lookup() finds, in a command and in the name on it)
        ['an answer: chain', 'chain(Go, search|TITLE = lookup(TITLE, AMOUNT = 0))', 'a', BX, 6], ['an answer: chain, both marks', 'chain(Go, search|TITLE = lookup(TITLE, AMOUNT = 2))', 'a', 'TITLE = //5" of O\'Brien//', 6],
        ['an answer: a search link, all of it', 'action(search, Mine lookup(TITLE, AMOUNT = 0), lookup(TITLE, AMOUNT = 0))', 'a', '"O\'Brien"', 12, undefined, undefined, undefined, undefined, "Mine O'Brien"],
        ['an answer: toggle', 'toggle_switch(Mine lookup(TITLE, AMOUNT = 0), on|filter|TITLE = lookup(TITLE, AMOUNT = 0))', 't', BX, 6, '1', '', 36, '0', "Mine O'Brien"], ['an answer: layout', 'layout_switch(All|search|, Mine lookup(TITLE, AMOUNT = 0)|search|TITLE = lookup(TITLE, AMOUNT = 0))', 'l', BX, 6, undefined, undefined, undefined, undefined, "Mine O'Brien"],
        ['an answer: strip', "filter_strip('Who|*', +Mine lookup(TITLE, AMOUNT = 0)|TITLE = lookup(TITLE, AMOUNT = 0))", 's', BX, 6, 'true', '', 36, 'false', "Mine O'Brien"],
        ['stays: an answer that is Smith, chain', 'chain(Go, search|TITLE = lookup(TITLE, AMOUNT = 4))', 'a', 'TITLE = Smith', 6], ['stays: ...toggle', 'toggle_switch(Mine, on|filter|TITLE = lookup(TITLE, AMOUNT = 4))', 't', 'TITLE = Smith', 6, '1', '', 36, '0'],
        ['stays: ...strip', "filter_strip('Who|*', +Mine lookup(TITLE, AMOUNT = 4)|TITLE = lookup(TITLE, AMOUNT = 4))", 's', 'TITLE = Smith', 6, 'true', '', 36, 'false', 'Mine Smith'],
        ['strip stays: a pattern of a column', "filter_strip('Title|TITLE', \"+Mine|/^O'B/\")", 's', "TITLE = /(?:^O'B)/", 6, 'true']
      ];
      else {
        document.body.insertAdjacentHTML('beforeend', '<div id="pivotLightbox" style="display:none"><div id="pivot-source-columns"></div><div id="pivot-rows"></div><div id="pivot-cols"></div><div id="pivot-vals"></div>'
          + '<select id="pivot-aggregation-selector"><option value="">-</option><option value="sum">sum</option></select><table id="pivot-agg-table"><tbody id="pivot-agg-table-body"></tbody></table>'
          + '<select id="pivot-rows-layout-select"><option value="nested">nested</option><option value="nested-static">nested-static</option><option value="flat">flat</option></select><select id="pivot-cols-layout-select"><option value="nested">nested</option><option value="flat">flat</option></select>'
          + '<select id="pivot-sort-order"><option value="asc">asc</option><option value="desc">desc</option></select><input id="pivot-sticky-cols" value="3"><input type="checkbox" id="pivot-row-total-override-toggle">'
          + '<div id="pivot-row-total-override-container" style="display:none"><div id="pivot-row-total-slots"></div><div id="pivot-row-total-tokens"></div></div><select id="pivot-rank-dir"><option value="none">none</option><option value="top">top</option></select>'
          + '<input id="pivot-rank-n" value="10"><select id="pivot-rank-agg"><option value="sum">sum</option><option value="count">count</option></select><select id="pivot-rank-scope"><option value="">Overall</option></select><input type="checkbox" id="pivot-rank-other" checked><label id="pivot-rank-other-label"></label>'
          + '<input type="checkbox" id="pivot-no-breakdown"><input type="checkbox" id="pivot-start-expanded"><button id="generatePivotBtn">Generate</button><button id="copyPivotSnippetBtn">Snippet</button></div><button id="exitPivotModeBtn" style="display:none">Exit</button>');
        var pv = function (agg, flt) { return 'pivot|TOWN|none|AMOUNT|' + agg + '|nested|nested|asc|3|none|none|none|none|none|none|' + flt; }, trig = function (q, t) { return 'action(trigger, Go, ' + q + t + q + ')'; };
        // [id, call, what is clicked, the pivot's filters then, its rows, at / on]   Rome has O'Brien and Dogs' bowl, New York the others: six rows each
        window.__CMDS = [
          ['a link: in single quotes', trig('"', pv('count', OB)), 'a', [BX], 'New York 0, Rome 6'], ['a link: typed with a \\', trig('"', pv('count', "TITLE = 'O\\'Brien'")), 'a', [BX], 'New York 0, Rome 6'], ['a link: ...in single quotes', trig("'", pv('count', "TITLE = \\'O\\\\\\'Brien\\'")), 'a', [BX], 'New York 0, Rome 6'],
          ['a chain, two filters', 'chain(Go, "' + pv('count,sum', OB + ";;TITLE != '" + AP[1] + "'") + '")', 'a', [BX, "TITLE != '5\" pipe'"], 'New York 0 336, Rome 6 198'], ['a chain, both marks', 'chain(Go, "' + pv('count', "TITLE = '" + AP[2] + "'") + '")', 'a', ['TITLE = //5" of O\'Brien//'], 'New York 6, Rome 0'],
          ['a link, a mark that ends a word', trig('"', pv('count,count', "TITLE = Smith;;TITLE = '" + AP[3] + "'")), 'a', ['TITLE = Smith', 'TITLE = "Dogs\' bowl"'], 'New York 6 0, Rome 0 6'],
          ['a toggle', 'toggle_switch(Mine, "on|' + pv('count', OB) + "\", 'off|exit_pivot')", 't', [BX], 'New York 0, Rome 6', '1'], ['a layout beside the same pivot of Smith', "layout_switch(\"Smith|" + pv('count', "TITLE = 'Smith'") + '", "Mine|' + pv('count', OB) + '")', 'l', [BX], 'New York 0, Rome 6', '1'],
          ['a layout, values in "..."', 'layout_switch("Open|' + pv('count', 'STATUS = \\"Open\\"') + '", "Mine|' + pv('count', 'STATUS = \\"Closed\\"') + '")', 'l', ['STATUS = "Closed"'], 'New York 12, Rome 6', '1'],
          ['stays: Smith', trig('"', pv('count', "TITLE = 'Smith'")), 'a', ["TITLE = 'Smith'"], 'New York 6, Rome 0'], ['stays: without quotes', trig('"', pv('count', 'TITLE = ' + AP[0])), 'a', ["TITLE = O'Brien"], 'New York 0, Rome 6'], ['stays: in double quotes', trig("'", pv('count', 'TITLE = "O\\\'Brien"')), 'a', [BX], 'New York 0, Rome 6']
        ];
        st.reportSubtitle = 'action(trigger, SubGo, "' + pv('count', "TITLE = 'O\\'Brien'") + '")';
      }
      st.reportSnippet = window.__CMDS.map(function (x, i) { return '<div id="c' + i + '">' + x[1] + '</div>'; }).join('') + (S === 'textcmds' ? '<div id="cbox">action(infobox, Box, \'raw|chain(InBox, "search|TITLE = \\\'O\\\\\\\'Brien\\\'")\')</div>' : '') + '<p id="az">end</p>';
      if (S === 'textcmds') st.reportSubtitle = "chain(SubGo, \"search|TITLE = 'O\\'Brien'\")";
    }
    // (2026-12-29, notelook) a condition on the journal's Notes: a report of its own with three Notes columns, two of them with an apostrophe in the name. The page's calls (notecall) and rules
    // (noterule..) and the mail's (t_mailsum.php, part notes) are held to this one list. A note: [row, text, Notes column, by, on, private (1: its own flag; 2: an answer without one in a
    // private thread), the note it answers]; the page of somebody who may not see the private ones gets none of them from the server. "rules": the rows (by AMT) a condition takes, in a rule and as a pivot's value filter; "tables": a count over the table as the condition of format() (rewrite() reads no such count); "highlights": the same for
    // the report's highlight rules, on the page and in the mail (one that names the notes is left out of it). "one": the same of a report with the one column Notes, "own": and with a data column NOTES, "nest": and with one in a table inside a cell
    // (2026-12-30, hidrow) "cut": rules on data columns that the layout hides ("hide"), beside the pick list Stage, whose words no count finds: noterulecut.., and t_mailsum.php, part whole. A rule of four: what format() takes, what rewrite() does, and why
    if (/^note/.test(S)) {
      window.__NQ = {
        "rows": [{"ID": "A-1", "PI": "O&#039;Brien", "AMT": "100", "DEPT": "Math", "DUE_ON": "2026-01-05"}, {"ID": "A-2", "PI": "Smith", "AMT": "200", "DEPT": "Math", "DUE_ON": "2026-02-05"}, {"ID": "A-3", "PI": "O&#039;Brien", "AMT": "300", "DEPT": "Physics", "DUE_ON": "2026-03-05"},
          {"ID": "A-4", "PI": "Lee", "AMT": "400", "DEPT": "Physics", "DUE_ON": "2026-04-05"}, {"ID": "A-5", "PI": "R&amp;D", "AMT": "500", "DEPT": "Math", "DUE_ON": "2026-05-05"}, {"ID": "A-6", "PI": "Zed", "AMT": "600", "DEPT": "Math", "DUE_ON": "2026-06-05"}],
        "toggles": [{"key": "chk", "label": "Reviewed"}], "marks": ["A-1", "A-4"],
        "fields": [{"key": "stage", "type": "pick", "label": "Stage", "oldLabels": ["Progress"], "options": [{"id": "o1", "label": "Open"}, {"id": "o2", "label": "Done", "oldLabels": ["Finished"]}]}], "stage": {"A-1": "o1", "A-3": "o2", "A-4": "o2"},
        "more": [{"key": "nfb1", "label": "Dean's notes", "mode": "shared", "oldLabels": ["Feedback"], "export": true}, {"key": "nin1", "label": "O'Brien's and Smith's", "mode": "discussion", "who": true}],
        "notes": [["A-1", "The budget is agreed", "", "jdoe", "2026-12-20 09:00:00"], ["A-1", "yes, agreed", "", "asmith", "2026-12-20 09:05:00"], ["A-4", "old plan", "", "jdoe", "2026-12-20 09:10:00"], ["A-6", "12", "", "jdoe", "2026-12-20 09:15:00"],
          ["A-1", "O'Hara asks", "nfb1", "bo", "2026-12-20 09:20:00"], ["A-2", "budget & x < y, about <5k here, typed &gt; too", "nfb1", "bo", "2026-12-20 09:25:00"], ["A-5", "say \"yes\" 5\" pipe", "nfb1", "bo", "2026-12-20 09:30:00"],
          ["A-3", "ask O'Hara", "nin1", "bo", "2026-12-20 09:35:00"], ["A-3", "second", "nin1", "cy", "2026-12-20 09:40:00"], ["A-4", "late", "nin1", "cy", "2026-12-20 09:45:00"],
          ["A-2", "secret budget", "", "jdoe", "2026-12-20 09:50:00", 1], ["A-5", "hushed root", "", "jdoe", "2026-12-20 09:55:00", 1], ["A-5", "quiet budget answer", "", "bo", "2026-12-20 10:00:00", 2, 12], ["A-6", "unseen", "nin1", "bo", "2026-12-20 10:05:00", 1]],
        "texts": [["lookup(), the first Notes column"],
          ["lookup(ID, Notes = budget)", "A-1"], ["lookup(PI, Notes > 0)", "O'Brien"], ["lookup(ID, Notes != budget)", "A-2"], ["lookup(ID, Notes contains agreed)", "A-1"], ["lookup(ID, Notes = \"yes, agreed\")", "A-1"], ["lookup(ID, Notes = 'old plan')", "A-4"], ["lookup(ID, Notes = asmith)", "A-1"],
          ["lookup(ID, Notes = /agr.ed/)", "A-1"], ["lookup(ID, Notes != /agreed/)", "A-2"], ["lookup(ID, Notes = 1)", "A-4"], ["lookup(ID, Notes = 0)", "A-2"], ["lookup(ID, Notes < 1)", "A-2"], ["lookup(ID, Notes = empty)", "A-2"], ["lookup(ID, Notes != empty and AMT > 100)", "A-4"],
          ["lookup(AMT, notes = plan)", "400"], ["lookup(ID, {__JOURNAL_NOTES} > 1)", "A-1"],
          ["...another one, with an apostrophe in its name"],
          ["lookup(ID, {Dean's notes} contains x)", "A-2"], ["lookup(ID, {Dean's notes} > 0)", "A-1"], ["lookup(ID, {Dean's notes} = empty)", "A-3"], ["lookup(ID, {Dean's notes} = O'Hara)", "A-1"], ["lookup(ID, {Dean's notes} = 'O\\'Hara')", "A-1"], ["lookup(ID, {Dean's notes} = \"O'Hara\")", "A-1"],
          ["lookup(ID, {Dean's notes} contains 'x < y')", "A-2"], ["lookup(ID, {Dean's notes} contains here)", "A-2"], ["lookup(ID, {Dean's notes} contains 'gt;')", "A-2"], ["lookup(ID, {Dean's notes} contains '5\" pipe')", "A-5"], ["lookup(ID, Dean's notes > 0 and AMT > 100)", "A-2"], ["lookup(ID, Feedback = budget)", "A-2"], ["lookup(ID, {O'Brien's and Smith's} > 1)", "A-3"],
          ["lookup(ID, {O'Brien's and Smith's} = second)", "A-3"], ["lookup(ID, {O'Brien's and Smith's} = late)", "A-4"], ["lookup(ID, {__JOURNAL_NOTES__nin1} = O'Hara)", "A-3"],
          ["...beside another condition"],
          ["lookup(ID, AMT > 100 and Notes > 0)", "A-4"], ["lookup(ID, (Notes = plan or Notes = budget) and AMT > 100)", "A-4"], ["lookup(ID, Notes = plan or AMT = 300)", "A-3"], ["lookup(ID, Notes = empty and {Dean's notes} = empty)", "A-3"], ["lookup(ID, PI = 'O\\'Brien' and {O'Brien's and Smith's} > 0)", "A-3"],
          ["lookup(ID, Reviewed = checked and Notes = plan)", "A-4"], ["lookup(ID, Progress = Finished and Notes = plan)", "A-4"], ["lookup(ID, Stage = empty and Notes > 0)", "A-6"], ["lookup(ID, DUE_ON:ym = 2026-04 and Notes > 0)", "A-4"], ["lookup(ID, # > 1 and Notes > 0)", "A-4"],
          ["...in another call"],
          ["count(PI = lookup(PI, Notes = budget))", "2"], ["sum(AMT, PI = lookup(PI, Notes = plan))", "400"], ["calc(lookup(AMT, Notes = plan) * 2)", "800"], ["string(uppercase, lookup(PI, Notes = plan))", "LEE"], ["lookup(DEPT, ID = lookup(ID, Notes = plan))", "Physics"], ["case(lookup(ID, Notes = budget) = A-1, yes, no)", "yes"],
          ["a number that another call hands on: so many notes, not a word in their text"], ["lookup(ID, Notes = round(1.2, 0))", "A-4"], ["count(Notes = round(1.2, 0))", "2"],
          ["a private note, an answer in a private thread"],
          ["lookup(ID, Notes = secret)", "N/A"], ["lookup(ID, Notes = hushed)", "N/A"], ["lookup(ID, Notes = quiet)", "N/A"], ["lookup(ID, Notes > 0 and AMT = 500)", "N/A"], ["lookup(ID, {O'Brien's and Smith's} = unseen)", "N/A"], ["count(Notes = budget)", "1"], ["count(Notes > 0)", "3"],
          ["the other calls, as ever"],
          ["sum(AMT, Notes > 0)", "1,100"], ["avg(AMT, Notes > 0)", "366.67"], ["min(AMT, Notes = plan)", "400"], ["max(AMT, {Dean's notes} > 0)", "500"], ["median(AMT, Notes > 0)", "400"], ["mode(PI, Notes = plan)", "Lee"], ["distinct(DEPT, Notes > 0)", "2"], ["rank(1, AMT, {Dean's notes} contains x)", "200"], ["percentile(50, AMT, Notes > 0)", "400"], ["stddev(AMT, Notes > 0)", "251.66"]],
        "rules": [["Notes > 0", "1,4,6"], ["Notes = 0", "2,3,5"], ["Notes = 1", "4,6"], ["Notes = budget", "1"], ["Notes != budget", "2,3,4,5,6"], ["Notes contains agreed", "1"], ["Notes = /agr.ed/", "1"], ["Notes = empty", "2,3,5"], ["Notes != empty", "1,4,6"], ["notes = plan", "4"], ["{__JOURNAL_NOTES__nin1} > 1", "3"],
          ["{Dean's notes} > 0", "1,2,5"], ["{Dean's notes} contains x", "2"], ["{Dean's notes} = empty", "3,4,6"], ["{Dean's notes} = \"O'Hara\"", "1"], ["{Dean's notes} contains 'x < y'", "2"], ["{Dean's notes} contains here", "2"], ["{Dean's notes} contains 'gt;'", "2"], ["Feedback = budget", "2"], ["{O'Brien's and Smith's} = second", "3"], ["Notes > 0 and AMT > 300", "4,6"], ["(Notes = plan or AMT = 300)", "3,4"],
          ["Reviewed = checked and Notes = plan", "4"], ["Progress = Finished and Notes > 0", "4"], ["DUE_ON:ym = 2026-04 and Notes > 0", "4"], ["DEPT:copies = 4 and Notes > 0", "1,6"], ["budget", "1,2"], ["budget and Notes > 0", "1"], ["Notes = secret", ""], ["Notes = quiet", ""], ["unseen", ""], ["AMT > 300", "4,5,6"]],
        "highlights": [["plan", "4", "4"], ["second", "3", "3"], ["unseen", "", ""], ["AMT > 300", "4,5,6", "4,5,6"], ["Notes > 0", "1,4,6", ""]],
        "tables": [["count(Notes > 0) > 2", "1,2,3,4,5,6", ""], ["count(Notes = budget) > 1", "", ""]],
        "one": {"old": ["PI feedback"], "more": [], "highlights": [], "tables": [["count(Notes != resume) > 4", "1,2,3,4,5,6", ""], ["count(Notes != {ID}) > 5", "1,2,3,4,5,6", ""], ["count(Notes = {ID}) > 0", "", ""], ["__JOURNAL_NOTES = same", "2,3", ""]],
          "rows": [{"ID": "B-1", "PI": "plan", "AMT": "100", "DEPT": "Math", "DUE_ON": "2026-01-05"}, {"ID": "B-2", "PI": "Smith", "AMT": "200", "DEPT": "Math", "DUE_ON": "2026-02-05"}, {"ID": "B-3", "PI": "Smith", "AMT": "300", "DEPT": "Physics", "DUE_ON": "2026-03-05"}, {"ID": "B-4", "PI": "Lee", "AMT": "400", "DEPT": "/home", "DUE_ON": "2026-04-05"}, {"ID": "B-5", "PI": "Kim", "AMT": "500", "DEPT": "Math", "DUE_ON": "2026-05-05"}, {"ID": "B-6", "PI": "Zed", "AMT": "600", "DEPT": "Math", "DUE_ON": "2026-06-05"}],
          "notes": [["B-1", "résumé sent, old plan", "", "jdoe", "2026-12-21 09:00:00"], ["B-2", "same text", "", "jdoe", "2026-12-21 09:00:00"], ["B-3", "same text", "", "jdoe", "2026-12-21 09:00:00"], ["B-6", "about 7 things in math", "", "jdoe", "2026-12-21 09:00:00"], ["B-5", "xa", "", "bo", "2026-12-21 09:00:00"], ["B-5", "xb", "", "bo", "2026-12-21 09:00:00"], ["B-5", "xc", "", "bo", "2026-12-21 09:00:00"], ["B-5", "xd", "", "bo", "2026-12-21 09:00:00"], ["B-5", "xe", "", "bo", "2026-12-21 09:00:00"], ["B-5", "xf", "", "bo", "2026-12-21 09:00:00"], ["B-5", "xg", "", "bo", "2026-12-21 09:00:00"]],
          "texts": [["what the text of the notes is compared with: accents, a cell of the row, a slash"], ["lookup(ID, Notes != resume)", "B-2"], ["count(Notes != resume)", "5"], ["count(Notes = 'RÉSUMÉ sent')", "1"], ["lookup(ID, Notes = {PI})", "B-1"], ["count(Notes != {PI})", "5"], ["count(Notes = '/x')", "0"], ["count(PI = '/x')", "0"], ["lookup(ID, DEPT contains '/h')", "B-4"], ["the page's own name of the one Notes column, and a name it had"], ["count({__JOURNAL_NOTES} > 0)", "5"], ["lookup(ID, {__JOURNAL_NOTES} = same)", "B-2"], ["count({__JOURNAL_NOTES} = empty)", "1"], ["lookup(ID, {PI feedback} = same)", "B-2"], ["count({PI feedback} != same)", "4"], ["as often as a text is there"], ["count(Notes:copies > 1)", "2"], ["lookup(ID, Notes:copies > 1)", "B-2"], ["count(Notes:copies = 1)", "3"], ["count({PI feedback}:copies > 1)", "0"], ["count(__JOURNAL_NOTES:copies > 1)", "2"], ["count({__JOURNAL_NOTES:copies} > 1)", "2"], ["lookup(ID, __JOURNAL_NOTES:copies > 1)", "B-2"], ["without its braces that name is nobody's"], ["count(__JOURNAL_NOTES = same)", "0"], ["lookup(ID, __JOURNAL_NOTES = same)", "N/A"], ["a number by itself: in a cell or a note, not how many notes there are"], ["count(7 and Notes > 0)", "1"], ["lookup(ID, 7 and Notes > 0)", "B-6"], ["count(!= 7 and Notes > 0)", "4"]],
          "rules": [["Notes != resume", "2,3,4,5,6"], ["Notes = resume", "1"], ["Notes = {DEPT}", "6"], ["Notes != {DEPT}", "1,2,3,4,5"], ["{__JOURNAL_NOTES} = empty", "4"], ["{PI feedback} > 1", "5"], ["Notes:copies > 1", "2,3"], ["Notes:copies = 1", "1,5,6"], ["__JOURNAL_NOTES:copies > 1", "2,3"], ["DEPT contains '/h'", "4"], ["PI = '/x'", ""], ["Notes != {ID}", "1,2,3,4,5,6"], ["Notes = {ID}", ""], ["ID = B-2 and Notes > 0", "2"], ["{ID} != B-2 and Notes = same", "3"], ["= same and Notes > 0", "2,3"], ["!= same and Notes > 0", "1,5,6"]]},
        "nest": {
          "rows": [{"ID": "A-1", "PI": "Lee", "AMT": "100", "DEPT": "Math", "ITEMS": "@@JSON[{\"KIND\":\"x\",\"NOTES\":\"late\"},{\"KIND\":\"y\",\"NOTES\":\"ok\"}]"}, {"ID": "A-2", "PI": "Kim", "AMT": "200", "DEPT": "Law", "ITEMS": "@@JSON[{\"KIND\":\"z\",\"NOTES\":\"fine\"}]"}, {"ID": "A-3", "PI": "Poe", "AMT": "300", "DEPT": "Math", "ITEMS": "@@JSON[{\"KIND\":\"x\",\"NOTES\":\"late\"}]"}, {"ID": "A-4", "PI": "Poe", "AMT": "400", "DEPT": "Law", "ITEMS": ""}, {"ID": "A-5", "PI": "Roe", "AMT": "500", "DEPT": "Math", "ITEMS": ""}, {"ID": "A-6", "PI": "Zed", "AMT": "600", "DEPT": "Law", "ITEMS": "@@JSON[{\"KIND\":\"y\",\"NOTES\":\"ok\"}]"}],
          "notes": [["A-2", "the budget", "", "jdoe", "2026-12-21 09:00:00"], ["A-4", "late", "", "jdoe", "2026-12-21 09:00:00"], ["A-6", "late too", "", "jdoe", "2026-12-21 09:00:00"]], "tables": [["count(NOTES = late) = 2", "1,2,3,4,5,6", ""]],
          "texts": [["a table in a cell has a column NOTES: the name is the journal's all the same"], ["count(NOTES = late)", "2"], ["count(NOTES != late)", "4"], ["count(NOTES = empty)", "3"], ["sum(AMT, NOTES = late)", "1,000"], ["lookup(ID, NOTES = late)", "A-4"], ["lookup(ID, KIND = z and Notes > 0)", "A-2"], ["lookup(ID, KIND = y and {__JOURNAL_NOTES} = late)", "A-6"], ["count(ITEMS.NOTES = late)", "2"], ["count(late)", "4"]],
          "rules": [["NOTES = late", "4,6"], ["NOTES != late", "1,2,3,5"], ["Notes = empty", "1,3,5"], ["{NOTES} > 0", "2,4,6"], ["ITEMS.NOTES = late", "1,3"], ["KIND = x and Notes = empty", "1,3"], ["KIND = y and {__JOURNAL_NOTES} = late", "6"], ["late", "1,3,4,6"]]},
        "own": {"column": ["x", "plan b", "3", "", "budget", "12"], "tables": [],
          "texts": [["the data has a column NOTES of its own: the journal's goes by the page's name for it"], ["count({__JOURNAL_NOTES} > 0)", "5"], ["lookup(ID, {__JOURNAL_NOTES} = same)", "B-2"], ["lookup(ID, {PI feedback} = same)", "B-2"], ["lookup(ID, Notes = budget)", "B-5"], ["lookup(ID, {NOTES_2} = same)", "N/A"], ["count({PI feedback} = same)", "2"]],
          "rules": [["{__JOURNAL_NOTES} = same", "2,3"], ["{__JOURNAL_NOTES} != resume", "2,3,4,5,6"], ["{PI feedback} = same", "2,3"], ["NOTES_2:copies > 1 and {__JOURNAL_NOTES} > 0", ""], ["Notes = budget", "5"], ["Notes = same", ""]]},
        "cut": {"hide": ["STATUS", "AWARD NOTES", "2025", "ITEMS"], "notes": [["A-2", "phoned", "", "jdoe", "2026-12-21 09:00:00"]],
          "rows": [{"ID": "A-1", "PI": "Lee", "AMT": "100", "DEPT": "Math", "STATUS": "Open", "AWARD NOTES": "late", "2025": "3", "ITEMS": "@@JSON[{\"SUB\":\"x\",\"QTY\":\"1\"},{\"SUB\":\"y\",\"QTY\":\"4\"}]"}, {"ID": "A-2", "PI": "Kim", "AMT": "200", "DEPT": "Math", "STATUS": "Shut", "AWARD NOTES": "call", "2025": "9", "ITEMS": "@@JSON[{\"SUB\":\"y\",\"QTY\":\"2\"}]"}, {"ID": "A-3", "PI": "Poe", "AMT": "300", "DEPT": "Law", "STATUS": "Open", "AWARD NOTES": "", "2025": "3", "ITEMS": "@@JSON[]"},
            {"ID": "A-4", "PI": "Zed", "AMT": "400", "DEPT": "Law", "STATUS": "R&amp;D", "AWARD NOTES": "late", "2025": "", "ITEMS": ""}, {"ID": "A-5", "PI": "Ann", "AMT": "500", "DEPT": "Open", "STATUS": "Open", "AWARD NOTES": "", "2025": "12", "ITEMS": "@@JSON[{\"SUB\":\"x\",\"QTY\":\"9\"}]"}, {"ID": "A-6", "PI": "Bea", "AMT": "600", "DEPT": "Math", "STATUS": "", "AWARD NOTES": "Open", "2025": "3", "ITEMS": ""}],
          "rules": [["STATUS = Open", "1,3,5"], ["STATUS != Open", "2,4,6"], ["STATUS = empty", "6"], ["STATUS = 'R&D'", "4"], ["{STATUS} = Open and AMT > 200", "3,5"], ["STATUS:copies > 1", "1,3,5"], ["DEPT = {STATUS}", "5"], ["AWARD NOTES = late", "1,4"], ["{2025} = 3", "1,3,6"], ["{2025} > 5", "2,5"], ["SUB = x", "1,5"], ["SUB = y and QTY > 3", "1"], ["AMT > 400", "5,6"], ["Stage = Done", "3,4"],
            ["Open", "5", "1,3,5,6", "a word by itself: rewrite() alone looks in hidden columns too"], ["!= Open", "1,2,3,4,6", "2,4", ""], ["late", "", "1,4", ""], ["STATUS != zz and Open", "5", "1,3,5,6", ""], ["count(AMT > 50) > 1 or STATUS = Open", "", "1,3,5", "a call that no rule reads"], ["lookup(AMT, STATUS = Open) = 1 or STATUS = Open", "1,3,5", "1,3,5", ""]],
          "tables": [["count(STATUS = Open) > 2", "1,2,3,4,5,6", ""], ["count(STATUS = Open) > 3", "", ""], ["sum(AMT, STATUS = Open) = 900", "1,2,3,4,5,6", ""], ["sum(2025, STATUS = Open) = 18", "1,2,3,4,5,6", ""], ["count(late) > 1", "1,2,3,4,5,6", ""], ["count(SUB = y) > 1", "1,2,3,4,5,6", ""], ["count(Done) = 0", "1,2,3,4,5,6", ""], ["count(Open) = 4", "1,2,3,4,5,6", ""]],
          "highlights": [["STATUS = Open", "1,3,5", "1,3,5"], ["STATUS != Open", "2,4,6", "2,4,6"], ["AWARD NOTES = late", "1,4", "1,4"], ["Open", "5", "5"]],
          "stage": {"A-1": "o1", "A-3": "o2", "A-4": "o2", "A-7": "o2"},
          "snapshot": [{"ID": "A-1", "PI": "Lee", "AMT": "100", "DEPT": "Math", "STATUS": "Open", "AWARD NOTES": "late", "2025": "3", "ITEMS": "@@JSON[{\"SUB\":\"x\",\"QTY\":\"1\"},{\"SUB\":\"y\",\"QTY\":\"4\"}]"}, {"ID": "A-2", "PI": "Kim", "AMT": "200", "DEPT": "Math", "STATUS": "Open", "AWARD NOTES": "late", "2025": "3", "ITEMS": "@@JSON[{\"SUB\":\"x\",\"QTY\":\"2\"}]"}, {"ID": "A-3", "PI": "Old", "AMT": "300", "DEPT": "Law", "STATUS": "Open", "AWARD NOTES": "", "2025": "3", "ITEMS": "@@JSON[]"},
            {"ID": "A-4", "PI": "Zed", "AMT": "400", "DEPT": "Law", "STATUS": "R&amp;D", "AWARD NOTES": "late", "2025": "", "ITEMS": ""}, {"ID": "A-5", "PI": "Ann", "AMT": "500", "DEPT": "Open", "STATUS": "Shut", "AWARD NOTES": "", "2025": "12", "ITEMS": "@@JSON[{\"SUB\":\"x\",\"QTY\":\"9\"}]"}, {"ID": "A-7", "PI": "Ray", "AMT": "700", "DEPT": "Open", "STATUS": "Open", "AWARD NOTES": "late", "2025": "8", "ITEMS": ""}, {"ID": "A-8", "PI": "Sue", "AMT": "800", "DEPT": "Law", "STATUS": "R&amp;D", "AWARD NOTES": "", "2025": "3", "ITEMS": ""}],
          "compared": [["STATUS = Open", "1,3,5,7"], ["STATUS != Open", "2,4,6,8"], ["STATUS = Shut", "2"], ["STATUS != Shut", "1,3,4,5,6,7,8"], ["STATUS = empty", "6"], ["STATUS != empty", "1,2,3,4,5,7,8"], ["STATUS = 'R&D'", "4,8"], ["{STATUS} = Open and AMT > 200", "3,5,7"], ["STATUS:copies > 1", "1,3,5,7"], ["(STATUS:copies > 1 or AMT = 200) and PI != Lee", "2,3,5,7"], ["DEPT = {STATUS}", "5,7"], ["STATUS = {Stage}", "1,6"], ["AWARD NOTES = late", "1,4,7"], ["{2025} = 3", "1,3,6,8"], ["{2025} > 5", "2,5,7"], ["AMT > 400", "5,6,7,8"], ["PI = Old", ""], ["Stage = Done", "3,4,7"], ["STATUS = Shut or Stage = Done", "2,3,4,7"], ["count(STATUS = Open) > 2", "1,2,3,4,5,6,7,8"],
            ["SUB = x", "1,5", "nested"], ["SUB = y and QTY > 3", "1", "nested"], ["ITEMS = 9", "5", "nested"], ["Open", "5,7", "word"], ["AMT > 600 and Open", "7", "word"]]},
        "bucket": {"hide": ["STATUS", "DUE", "2025", "ITEMS", "LIST", "MONEY"], "notes": [], "marks": [], "days": {"A-1": "2026-01-05", "A-2": "2026-02-05", "A-3": "2026-01-09"},
          "fields": [{"key": "stage", "type": "pick", "label": "Stage", "options": [{"id": "o1", "label": "Open"}, {"id": "o2", "label": "Done"}]}, {"key": "dl", "type": "date", "label": "Deadline"}],
          "rows": [{"ID": "A-1", "PI": "Lee", "AMT": "100", "DEPT": "Math", "STATUS": "Open", "DUE": "2026-01-05", "2025": "3", "ITEMS": "@@JSON[{\"SUB\":\"x\",\"QTY\":\"1\"},{\"SUB\":\"y\",\"QTY\":\"4\"}]", "LIST": "a; b", "MONEY": "5000"},
            {"ID": "A-2", "PI": "Kim", "AMT": "200", "DEPT": "Math", "STATUS": "Shut", "DUE": "2026-02-05", "2025": "9", "ITEMS": "@@JSON[{\"SUB\":\"y\",\"QTY\":\"2\"}]", "LIST": "b", "MONEY": "150000"},
            {"ID": "A-3", "PI": "Poe", "AMT": "300", "DEPT": "Law", "STATUS": "Open", "DUE": "2026-01-25", "2025": "3", "ITEMS": "@@JSON[]", "LIST": "c", "MONEY": "7000"},
            {"ID": "A-4", "PI": "Zed", "AMT": "400", "DEPT": "Law", "STATUS": "R&amp;D", "DUE": "2025-03-05", "2025": "", "ITEMS": "", "LIST": "", "MONEY": ""},
            {"ID": "A-5", "PI": "Ann", "AMT": "500", "DEPT": "Open", "STATUS": "Open", "DUE": "2026-05-05", "2025": "12", "ITEMS": "@@JSON[{\"SUB\":\"x\",\"QTY\":\"9\"}]", "LIST": "a", "MONEY": "900000"},
            {"ID": "A-6", "PI": "Bea", "AMT": "600", "DEPT": "Math", "STATUS": "", "DUE": "", "2025": "3", "ITEMS": "", "LIST": "d;a", "MONEY": "5000"}],
          "buckets": [["STATUS:copies > 1", "1,3,5"], ["STATUS:copies = 1", "2,4"], ["STATUS:copies = 0", "6"], ["STATUS:copies != 3", "2,4,6"], ["{STATUS:copies} > 1", "1,3,5"], ["'STATUS:copies' > 1", "1,3,5"], ["{2025:copies} > 1", "1,3,6"], ["MONEY:copies > 1", "1,6"], ["MONEY:bin100000 != empty", "1,2,3,5,6"], ["DUE:month = Jan", "1,3"], ["DUE:month != Jan", "2,4,5,6"], ["DUE:ym = 'Jan 2026'", "1,3"], ["DUE:fy = FY26", "1,2,3,5"], ["DUE:dow = Mon", "1"], ["DUE:year < 2026", "4"], ["LIST:dsemi = a", "1,5,6"], ["LIST:dsemi != a", "2,3,4"], ["SUB:copies > 1", "1,2,5"], ["QTY:copies = 1", "1,2,5"], ["ITEMS = 9", "5"], ["Deadline:month = Jan", "1,3"], ["DEPT:copies > 1", "1,2,3,4,6"], ["(STATUS:copies > 1 or AMT = 200) and PI != Lee", "2,3,5"], ["AMT > 100 and STATUS:copies > 1 and DUE:month = Jan", "3"], ["STATUS = Open", "1,3,5"]]}
      };
      var NQ = window.__NQ, nv = st.viewOptions, nn = 0; if (/one|own|nest|cut|bucket/.test(S)) Object.assign(NQ, NQ.one, /bucket/.test(S) ? NQ.bucket : /own/.test(S) ? NQ.own : /nest/.test(S) ? NQ.nest : /cut/.test(S) ? NQ.cut : {}); (NQ.column || []).forEach(function (v, i) { NQ.rows[i].NOTES = v; });
      rows.length = 0; NQ.rows.forEach(function (r) { rows.push(JSON.parse(JSON.stringify(r))); }); window.__keyOf = function (r) { return r ? String(r.ID) : ''; };
      window.__J.notes = {}; window.__J.counts = {}; window.__J.toggles = { chk: {} }; window.__J.fields = { stage: {} };
      NQ.marks.forEach(function (k) { window.__J.toggles.chk[k] = { by: 'lee', at: '2026-12-20 09:00:00' }; }); Object.keys(NQ.stage).forEach(function (k) { window.__J.fields.stage[k] = { v: NQ.stage[k], by: 'lee', at: '2026-12-20 09:00:00' }; });
      NQ.notes.forEach(function (x) {
        nn++; if (x[5]) return; var k = x[0] + (x[2] ? '\u2405' + x[2] : ''), o = { ID: nn, REPORT_ID: 7, SCOPE: 'row', ROW_KEY: x[0], NOTE_TEXT: x[1], CREATED_BY: x[3], CREATED_AT: x[4], PARENT_ID: null, IS_PRIVATE: null };
        if (x[2]) o.NOTE_COL = x[2]; (window.__J.notes[k] = window.__J.notes[k] || []).push(o); window.__J.counts[k] = (window.__J.counts[k] || 0) + 1;
      });
      nv.journalKeyColumns = ['ID']; nv.journalRowNotes = true; nv.journalNotesExport = true; nv.journalNotesMore = NQ.more; nv.journalNotesOld = NQ.old || []; nv.journalToggleWho = false; nv.journalFields = NQ.fields; nv.journalToggles = NQ.toggles;
      st.columnOrder = Object.keys(NQ.rows[0]).map(function (c, i) { return i; }); var ct = /cut/.test(S) || /bucket(open)?(group)?$/.test(S) ? Object.keys(NQ.rows[0]) : null;
      if (/bucket/.test(S)) {
        window.__J.fields.dl = {}; Object.keys(NQ.days).forEach(function (k) { window.__J.fields.dl[k] = { v: NQ.days[k], by: 'lee', at: '2026-12-20 09:00:00' }; });
        if (/open/.test(S)) st.reportSnippet = 'format(row, STATUS:copies > 1, background-color: rgb(4, 5, 6)) format(cell, PI, DUE:month = Jan, color: rgb(1, 2, 3))';
        if (/pages/.test(S)) for (var bk = 6; bk < 240; bk++) rows.push(Object.assign({}, rows[bk % 6], { ID: 'A-' + (bk + 1), STATUS: bk > 230 ? 'Late' : 'S' + bk }));
      }
      st.visibleColumns = ['#'].concat(ct ? st.columnOrder.filter(function (i) { return NQ.hide.indexOf(ct[i]) === -1; }) : /hide$/.test(S) ? st.columnOrder.slice(1) : st.columnOrder); if (/^noterule.*group$/.test(S)) st.groupBy = 'DEPT';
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
    ["case(1 = 1, 'see string(uppercase, \\'fixed(5, 2) and more\\')', string(uppercase, 'x')) end", "see 5.00 AND MORE end"],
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
  async function condTable(Q, tag) {
    var ed = G('snippetEditor'), out = $('#reportSnippetOutput'), cols = Object.keys(Q.rows[0]), head = '', n = 0, maps = Q.rows.map(function (r) { var m = new Map(); cols.forEach(function (c) { m.set(c, r[c]); }); return m; });
    var say = function (html) { return $('<div>').html(html).text().replace(/\s+/g, ' ').trim(); };
    var read = { a: async function (t) { ed.setValue(t); out.empty(); await G('renderReportSnippet')(maps, true); return say(out.html()); }, b: async function (t) { return say(G('resolveInfoboxSnippet')(t, maps, cols).html); } };
    await sleep(700);
    for (var x of Q.texts) {
      if (x.length === 1) { head = x[0]; continue; }
      for (var e of ['a', 'b']) {
        var k = typeof x[1] === 'string' ? '' : Object.keys(x[1]).filter(function (k) { return k.indexOf(e) !== -1; })[0]; if (k === undefined) continue;
        var want = k ? x[1][k] : x[1], got = await read[e](x[0]); n++; rec(tag + '-' + e + ' ' + head + ': ' + x[0], got === want, J1(got) + (got === want ? '' : ' wanted ' + J1(want)));
      }
    }
    ed.setValue(''); return n;
  }
  S.textcond = async function () { var n = await condTable(CQ, 'CQ'); rec('CQ-all', n > 170, n + ' prints'); };
  // ---- (2026-12-28, lastquote) a cell's value that another call takes, lookup()'s and mode()'s answer: count(PI = lookup(PI, N = 0)) was 0 for O'Brien, whose cell holds the page's code
  // for the mark. In Custom Code (a), in a subtitle or an info box (b) and in a mail (c), which t_mailsum.php holds to this list. The rows are the list's own
  var LQ = {"rows": [
    {"PI": "O&#039;Brien", "T": "R&amp;D", "ST": "Open", "N": "0", "DAY": "3/5/2026", "FY": "2025", "ZIP": "07030", "SZ": "6&quot;", "ICON": "On time", "PAD": "A   ", "PATH": "R&amp;D\\", "PATH2": "O\\&#039;Brien", "W": "O&#039;Brien, Ann", "NUM": "1,250", "YN": "true", "CNT": "&lt;5", "WAY": "Open Award", "TS": "15-MAR-26 10.15.00.000000 AM", "UZ": "3/5/2026 12:00 AM", "NAME": "Ann Smith", "RNG": "3 - 7", "URL": "/research/grants (old)", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=0\">O&#039;Brien</a>"},
    {"PI": "Smith", "T": "&lt;b&gt;x", "ST": "Closed", "N": "1", "DAY": "", "FY": "2026", "ZIP": "27695", "SZ": "12&quot;", "ICON": "@@HTML&#128308; Late", "PAD": "A   ", "PATH": "R&amp;D\\", "PATH2": "O\\&#039;Brien", "W": "x, y", "NUM": "1,250", "YN": "true", "CNT": "12", "WAY": "Open", "TS": "15-MAR-26 11.30.00.000000 AM  ", "UZ": "", "NAME": "x", "RNG": "5", "URL": "/research/grants", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=1\">Smith</a>"},
    {"PI": "O&#039;Brien", "T": "AT&amp;amp;T", "ST": "Closed", "N": "2", "DAY": "3/4/2026 10:15 AM", "FY": "2025", "ZIP": "07030", "SZ": "6&quot;", "ICON": "On time", "PAD": "A   ", "PATH": "R&amp;D\\", "PATH2": "O\\&#039;Brien", "W": "x, y", "NUM": "1,250", "YN": "true", "CNT": "&gt;90", "WAY": "Award", "TS": "16-MAR-26 09.00.00.000000 AM", "UZ": "", "NAME": "x", "RNG": "4", "URL": "/research", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=2\">O&#039;Brien</a>"},
    {"PI": "Smith", "T": "5&quot; of O&#039;Brien", "ST": "Open", "N": "3", "DAY": "3/6/2026", "FY": "2026", "ZIP": "27695", "SZ": "12&quot;", "ICON": "@@HTML&#128308; Late", "PAD": "A   ", "PATH": "R&amp;D\\", "PATH2": "O\\&#039;Brien", "W": "x, y", "NUM": "1,250", "YN": "true", "CNT": "&lt;5", "WAY": "Research and Development", "TS": "15-MAR-26 11.30.00.000000 AM", "UZ": "", "NAME": "x", "RNG": "x", "URL": "x", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=3\">Smith</a>"},
    {"PI": "Lee", "T": "Smith, Ann", "ST": "Open", "N": "4", "DAY": "3/6/2026", "FY": "2025", "ZIP": "07030", "SZ": "6&quot;", "ICON": "On time", "PAD": "A   ", "PATH": "R&amp;D\\", "PATH2": "O\\&#039;Brien", "W": "x, y", "NUM": "1,250", "YN": "true", "CNT": "7", "WAY": "Open Award", "TS": "17-MAR-26 01.00.00.000000 PM", "UZ": "", "NAME": "x", "RNG": "x", "URL": "x", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=4\">Lee</a>"},
    {"PI": "O&#039;Brien", "T": "a &lt; b", "ST": "Open", "N": "5", "DAY": "3/7/2026", "FY": "2026", "ZIP": "27695", "SZ": "12&quot;", "ICON": "@@HTML&#128308; Late", "PAD": "A   ", "PATH": "R&amp;D\\", "PATH2": "O\\&#039;Brien", "W": "x, y", "NUM": "1,250", "YN": "true", "CNT": "7", "WAY": "Smith or Lee", "TS": "17-MAR-26 01.00.00.000000 PM", "UZ": "", "NAME": "x", "RNG": "x", "URL": "x", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=5\">O&#039;Brien</a>"},
    {"PI": "5&quot; pipe", "T": "Dogs&#039; bowl", "ST": "Closed", "N": "6", "DAY": "3/8/2026", "FY": "2025", "ZIP": "07030", "SZ": "6&quot;", "ICON": "On time", "PAD": "A   ", "PATH": "R&amp;D\\", "PATH2": "O\\&#039;Brien", "W": "x, y", "NUM": "1,250", "YN": "true", "CNT": "7", "WAY": "Closed", "TS": "17-MAR-26 01.00.00.000000 PM", "UZ": "", "NAME": "x", "RNG": "x", "URL": "x", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=6\">5&quot; pipe</a>"},
    {"PI": "Lee", "T": "k = y", "ST": "Open", "N": "7", "DAY": "3/9/2026", "FY": "2026", "ZIP": "27695", "SZ": "12&quot;", "ICON": "@@HTML&#128308; Late", "PAD": "A   ", "PATH": "R&amp;D\\", "PATH2": "O\\&#039;Brien", "W": "x, y", "NUM": "1,250", "YN": "true", "CNT": "7", "WAY": "Closed", "TS": "17-MAR-26 01.00.00.000000 PM", "UZ": "", "NAME": "x", "RNG": "x", "URL": "x", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=7\">Lee</a>"},
    {"PI": "Kim", "T": "Art &amp; Design", "ST": "Closed", "N": "8", "DAY": "3/10/2026", "FY": "2027", "ZIP": "27695", "SZ": "6&quot;", "ICON": "On time", "PAD": "A   ", "PATH": "R&amp;D\\", "PATH2": "O\\&#039;Brien", "W": "x, y", "NUM": "1,250", "YN": "true", "CNT": "7", "WAY": "Closed", "TS": "17-MAR-26 01.00.00.000000 PM", "UZ": "", "NAME": "x", "RNG": "x", "URL": "x", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=8\">Kim</a>"},
    {"PI": "Kim", "T": "Phase 1 --&gt; 2", "ST": "Closed", "N": "9", "DAY": "3/11/2026", "FY": "2027", "ZIP": "27695", "SZ": "12&quot;", "ICON": "@@HTML&#x1F534; Late", "PAD": "A   ", "PATH": "R&amp;D\\", "PATH2": "O\\&#039;Brien", "W": "x, y", "NUM": "1,250", "YN": "true", "CNT": "7", "WAY": "Closed", "TS": "17-MAR-26 01.00.00.000000 PM", "UZ": "", "NAME": "x", "RNG": "x", "URL": "x", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=9\">Kim</a>"},
    {"PI": "Kim", "T": "&lt;/title&gt;z", "ST": "Closed", "N": "10", "DAY": "3/12/2026", "FY": "2027", "ZIP": "27695", "SZ": "6&quot;", "ICON": "On time", "PAD": "A   ", "PATH": "R&amp;D\\", "PATH2": "O\\&#039;Brien", "W": "x, y", "NUM": "1,250", "YN": "true", "CNT": "7", "WAY": "Closed", "TS": "17-MAR-26 01.00.00.000000 PM", "UZ": "", "NAME": "x", "RNG": "x", "URL": "x", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=10\">Kim</a>"}],
  "texts": [
    ["in the condition of a call"],
    ["count(PI = lookup(PI, N = 0))", "3"],
    ["count(PI = lookup(PI, N = 1))", "2"],
    ["count(PI != lookup(PI, N = 0))", "8"],
    ["count(PI contains lookup(PI, N = 0))", "3"],
    ["count(T contains lookup(PI, N = 0))", "1"],
    ["count({PI} = lookup(PI, N = 0) and ST = Open)", "2"],
    ["count(ST = Open and PI = lookup(PI, N = 0))", "2"],
    ["count(PI = lookup(PI, N = 0) or PI = lookup(PI, N = 4))", "5"],
    ["count((PI = lookup(PI, N = 0) or N = 1) and ST = Closed)", "2"],
    ["count(PI = //lookup(PI, N = 0)//)", "3"],
    ["count(PI = lookup(PI, N = 6))", "1"],
    ["count(PI = mode(PI))", "3"],
    ["count(PI != mode(PI))", "8"],
    ["count(T = lookup(T, N = 0))", "1"],
    ["count(T = lookup(T, N = 1))", "1"],
    ["count(T = lookup(T, N = 2))", "1"],
    ["count(T = lookup(T, N = 3))", "1"],
    ["count(T = lookup(T, N = 4))", "1"],
    ["count(T = lookup(T, N = 5))", "1"],
    ["count(T = lookup(T, N = 6))", "1"],
    ["count(T = lookup(T, N = 7))", "1"],
    ["count(T != lookup(T, N = 1))", "10"],
    ["count(T != lookup(T, N = 2))", "10"],
    ["count(T != lookup(T, N = 3))", "10"],
    ["count(T != lookup(T, N = 4))", "10"],
    ["count(T != lookup(T, N = 7))", "10"],
    ["count(T contains lookup(T, N = 1))", "1"],
    ["count(T contains lookup(T, N = 3))", "1"],
    ["count(LINK = lookup(LINK, N = 0))", "3"],
    ["sum(N, PI = lookup(PI, N = 0))", "7"],
    ["max(N, PI = lookup(PI, N = 0))", "5"],
    ["min(N, PI = lookup(PI, N = 0) and N > 0)", "2"],
    ["distinct(N, PI = lookup(PI, N = 0))", "3"],
    ["rank(1, N, PI = lookup(PI, N = 0))", "5"],
    ["percentile(50, N, PI = lookup(PI, N = 0))", "2"],
    ["mode(ST, PI = lookup(PI, N = 0))", "Open"],
    ["lookup(N, PI = lookup(PI, N = 0) and N > 0)", "2"],
    ["count(PI = case(1 = 1, lookup(PI, N = 0), no))", "3"],
    ["count(PI = string(trim, lookup(PI, N = 1)))", "2"],
    ["calc(sum(N, PI = lookup(PI, N = 0)) * 2)", "14"],
    ["several words without a code: only the first was compared"],
    ["count(WAY = lookup(WAY, N = 0))", "2"],
    ["count(WAY != lookup(WAY, N = 0))", "9"],
    ["count(WAY <> lookup(WAY, N = 0))", "9"],
    ["count(WAY = lookup(WAY, N = 3))", "1"],
    ["count(WAY = lookup(WAY, N = 5))", "1"],
    ["lookup(N, WAY = lookup(WAY, N = 4) and N > 0)", "4"],
    ["count(ST = Open and WAY = mode(WAY, N < 6))", "2"],
    ["as ever: a day with its time, words behind contains, a range, a path"],
    ["count(TS = lookup(TS, N = 3))", "2"],
    ["count(TS = lookup(TS, N = 1))", "2"],
    ["count(TS = mode(TS))", "7"],
    ["lookup(N, TS = lookup(TS, N = 3))", "1"],
    ["sum(N, TS = lookup(TS, N = 3))", "4"],
    ["count(DAY = lookup(UZ, N = 0))", "1"],
    ["count(T contains lookup(NAME, N = 0))", "1"],
    ["count(RNG contains lookup(RNG, N = 0))", "1"],
    ["count(URL = lookup(URL, N = 0))", "1"],
    ["in case()"],
    ["case(lookup(PI, N = 0) = \"O'Brien\", yes, no)", "yes"],
    ["case(lookup(PI, N = 0) = 'O\\'Brien', yes, no)", "yes"],
    ["case(lookup(PI, N = 0) = O'Brien, yes, no)", "yes"],
    ["case(lookup(PI, N = 0) != \"O'Brien\", yes, no)", "no"],
    ["case(lookup(PI, N = 0) = Smith, yes, no)", "no"],
    ["case(lookup(PI, N = 0) != Smith, yes, no)", "yes"],
    ["case(lookup(PI, N = 1) = Smith, yes, no)", "yes"],
    ["case(lookup(PI, N = 1) != Smith, yes, no)", {"ab": "no", "c": "yes"}],
    ["case(\"O'Brien\" = lookup(PI, N = 0), yes, no)", "yes"],
    ["case(lookup(PI, N = 0) = lookup(PI, N = 2), yes, no)", "yes"],
    ["case(lookup(PI, N = 0) = lookup(PI, N = 1), yes, no)", "no"],
    ["case(lookup(PI, N = 0) = \"O'Brien\" and lookup(PI, N = 1) = Smith, yes, no)", "yes"],
    ["case(lookup(PI, N = 0) = \"O'Brien\" and lookup(PI, N = 1) = Lee, yes, no)", "no"],
    ["case(lookup(PI, N = 1) = Lee or lookup(PI, N = 0) = \"O'Brien\", yes, no)", "yes"],
    ["case(lookup(PI, N = 0) = /^O'B/, yes, no)", "yes"],
    ["case(lookup(T, N = 0) = 'R&D', yes, no)", "yes"],
    ["case(lookup(T, N = 2) = 'AT&amp;T', yes, no)", "yes"],
    ["case(lookup(T, N = 2) = 'AT&T', yes, no)", "no"],
    ["case(lookup(T, N = 1) = '<b>x', yes, no)", "yes"],
    ["case(lookup(T, N = 3) = '5\" of O\\'Brien', yes, no)", "yes"],
    ["case(lookup(T, N = 4) = 'Smith, Ann', yes, no)", "yes"],
    ["case(lookup(T, N = 5) = 'a < b', yes, no)", "yes"],
    ["case(mode(PI) = \"O'Brien\", yes, no)", "yes"],
    ["case(lookup(PI, N = 0) = Smith, one, lookup(PI, N = 0) = \"O'Brien\", two, three)", "two"],
    ["case(lookup(PI, N = 0) = empty, yes, no)", "no"],
    ["case(lookup(DAY, N = 1) = empty, yes, no)", "yes"],
    ["case(lookup(PI, N = 0) = \"O'Brien\" and 1 = 1, yes, no)", "yes"],
    ["case(string(concat, '=', 'x') = '=x', yes, no)", "yes"],
    ["case(string(concat, '=', 'x') = string(concat, '=', 'x'), yes, no)", "yes"],
    ["case(string(concat, '=', 'x') = '=x' and 1 = 1, yes, no)", "yes"],
    ["case(lookup(PI, N = 1) = \"it's = x\" or lookup(PI, N = 1) = Smith, yes, no)", "yes"],
    ["a small count: beside a sign of order as ever, <5 comes before 10; beside = it is what a person sees"],
    ["case(lookup(CNT, N = 0) < 10, few, many)", "few"],
    ["case(10 > lookup(CNT, N = 0), few, many)", "few"],
    ["case(lookup(CNT, N = 0) >= 10, many, few)", "few"],
    ["case(lookup(CNT, N = 0) <= 10, few, many)", "few"],
    ["case(10 <= lookup(CNT, N = 0), many, few)", "few"],
    ["case(lookup(CNT, N = 0)>10, many, few)", "few"],
    ["case(lookup(CNT, N = 0) = '<5', yes, no)", "yes"],
    ["case(lookup(CNT, N = 0) <> '<5', other, five)", "five"],
    ["case('<5' <> lookup(CNT, N = 0), other, five)", "five"],
    ["case(lookup(CNT, N = 0) != '<5', other, five)", "five"],
    ["case(lookup(CNT, N = 2) > 50, many, few)", "many"],
    ["case(50 < lookup(CNT, N = 2), many, few)", "many"],
    ["case(lookup(PI, N = 0) >= \"O'Brien\", yes, no)", "yes"],
    ["count(CNT = lookup(CNT, N = 0))", "2"],
    ["all of a condition, as ever"],
    ["case(lookup(T, N = 5), yes, no)", {"ab": "no", "c": "yes"}],
    ["through a call, as the cell prints alone"],
    ["case(1 = 1, lookup(PI, N = 0), none)", "O'Brien"],
    ["case(1 = 1, lookup(T, N = 1), none)", "<b>x"],
    ["case(1 = 1, lookup(T, N = 2), none)", "AT&amp;T"],
    ["case(1 = 1, 'Lead: lookup(PI, N = 0)', none)", "Lead: O'Brien"],
    ["case(1 = 1, case(1 = 1, lookup(T, N = 1), no), none)", "<b>x"],
    ["case(1 = 1, 'Lead: lookup(T, N = 1)', none)", "Lead: <b>x"],
    ["case(1 = 1, Lead: lookup(T, N = 1), none)", "Lead: <b>x"],
    ["case(1 = 2, none, Lead: lookup(T, N = 2))", "Lead: AT&amp;T"],
    ["lookup(PI, N = 0) lookup(T, N = 1) lookup(T, N = 2) mode(PI)", "O'Brien <b>x AT&amp;T O'Brien"],
    ["<b>y</b> case(1 = 1, lookup(T, N = 1), none)", "y <b>x"],
    ["string() reads the cell as well (2026-12-29, strcode: more in SOC), and what it makes of it stands beside the cell"],
    ["string(length, lookup(PI, N = 0))", "7"],
    ["string(uppercase, lookup(PI, N = 0))", "O'BRIEN"],
    ["string(uppercase, lookup(T, N = 1))", "<B>X"],
    ["string(replace, lookup(PI, N = 0), '&#039;', '')", "OBrien"],
    ["string(split, lookup(T, N = 0), ';', 2)", ""],
    ["string(uppercase, mode(PI))", "O'BRIEN"],
    ["string(concat, '<b>', lookup(T, N = 1), '</b>')", "<b>x"],
    ["string(concat, 'By ', lookup(PI, N = 0))", "By O'Brien"],
    ["case(string(lowercase, lookup(PI, N = 0)) = lookup(PI, N = 0), yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 4)) != lookup(T, N = 4), yes, no)", "no"],
    ["case(string(lowercase, lookup(T, N = 3)) = lookup(T, N = 3), yes, no)", "yes"],
    ["case(string(titlecase, lookup(T, N = 8)) = lookup(T, N = 8), yes, no)", "yes"],
    ["case(string(uppercase, lookup(PI, N = 0)) = lookup(PI, N = 0) and 1 = 1, yes, no)", "yes"],
    ["case(string(lowercase, lookup(W, N = 0)) = lookup(W, N = 0), yes, no)", "yes"],
    ["count(W = string(trim, lookup(W, N = 0)))", "1"],
    ["case(string(lowercase, lookup(W, N = 0)) = 'o\\'brien, ann', yes, no)", "yes"],
    ["count(W = lookup(W, N = 0))", "1"],
    ["count(string(concat, 'ST = \"', lookup(ST, N = 0), '\"'))", "5"],
    ["count(string(concat, 'ST = ', lookup(ST, N = 0), ' and N > 3'))", "3"],
    ["as ever: a figure or a date, here and elsewhere in the text"],
    ["Year lookup(FY, N = 8): count(FY = max(FY)) in lookup(FY, N = 8)", "Year 2027: 3 in 2027"],
    ["case(lookup(FY, N = 8) = max(FY), now, then) lookup(FY, N = 8)", {"ab": "then 2027", "c": "now 2027"}],
    ["ZIP lookup(ZIP, N = 0): count(ZIP = string(trim, lookup(ZIP, N = 0)))", "ZIP 07030: 4"],
    ["mode(FY) is the busiest year, count(FY = min(FY)) in the first", "2025 is the busiest year, 4 in the first"],
    ["case(lookup(N, N = 6) > 5, yes, no)", "yes"],
    ["case(lookup(DAY, N = 0) = 3/5/2026, yes, no)", "yes"],
    ["as ever: a plain text"],
    ["case(lookup(PI, N = 1) == 'Smith', yes, no)", "yes"],
    ["case('Smith' == lookup(PI, N = 1), yes, no)", "yes"],
    ["case(lookup(PI, N = 1) = 'Smith' and 1 = 1, yes, no)", "yes"],
    ["case(lookup(PI, N = 1) != '= Smith', yes, no)", "yes"],
    ["case(lookup(PI, N = 1) = Smith and N = 0, yes, no)", {"ab": "no", "c": "yes"}],
    ["as ever: its code typed by hand, the way round the old fault"],
    ["case(lookup(T, N = 0) = 'R&amp;D', yes, no)", "yes"],
    ["case(lookup(PI, N = 0) = 'O&#039;Brien', yes, no)", "yes"],
    ["case(mode(PI) != \"O&#039;Brien\", yes, no)", "no"],
    ["case(lookup(PI, N = 0) != 'O&#039;Brien' and 1 = 1, yes, no)", {"ab": "no", "c": "yes"}],
    ["as ever: in the writer's own quotes beside another call"],
    ["case('lookup(PI, N = 0)' != '', lookup(PI, N = 0), none)", "O'Brien"],
    ["case(\"lookup(T, N = 3)\" != \"\", lookup(T, N = 3), none)", "5\" of O'Brien"],
    ["case('lookup(T, N = 5)' = '', none, lookup(T, N = 5))", "a < b"],
    ["case('Dr. lookup(PI, N = 0)' != '', lookup(PI, N = 0), none)", "O'Brien"],
    ["case('lookup(PI, N = 0)' = 'O\\'Brien', lookup(PI, N = 0), none)", {"ab": "O'Brien", "c": "none"}],
    ["an emoji by its code"],
    ["case(lookup(ICON, N = 1) = '🔴 Late', yes, no)", "yes"],
    ["count(ICON = lookup(ICON, N = 1))", "5"],
    ["lookup(ICON, N = 1)", "🔴 Late"],
    ["case(lookup(ICON, N = 1) != 🔴 Late, yes, no)", "no"],
    ["two in one condition, and one beside a figure, a column, an answer"],
    ["case(lookup(T, N = 0) = 'R&D' and lookup(T, N = 5) = 'a < b', yes, no)", "yes"],
    ["case(lookup(T, N = 0) = R&D and lookup(N, N = 6) > 5, yes, no)", "yes"],
    ["case(lookup(T, N = 0) = R&D and count() = 11, yes, no)", "yes"],
    ["case(count() = 11 and lookup(T, N = 0) != R&D, yes, no)", "no"],
    ["case(lookup(T, N = 0) = R&D and count() > 11, yes, no)", "no"],
    ["case(lookup(SZ, N = 1) = '12\"' and 1 = 1, yes, no)", "yes"],
    ["case(lookup(SZ, N = 1) != '12\"' and 1 = 1, yes, no)", "no"],
    ["case(lookup(SZ, N = 1) = '12\"', yes, no)", "yes"],
    ["case(lookup(T, N = 0) = 'R&D' and lookup(DAY, N = 0) = 3/5/2026, yes, no)", "yes"],
    ["case(lookup(T, N = 0) = 'R&D' and lookup(NUM, N = 0) = 1250, yes, no)", "yes"],
    ["case(lookup(T, N = 0) = 'R&D' and lookup(NUM, N = 0) = '1,250', yes, no)", "yes"],
    ["case(lookup(T, N = 0) = 'R&D' and lookup(YN, N = 0) = true, yes, no)", "yes"],
    ["case(lookup(T, N = 0) = 'R&D' and lookup(PAD, N = 0) = 'A', yes, no)", {"ab": "no", "c": "yes"}],
    ["case(lookup(PI, N = 1) = 'Smith' and lookup(PAD, N = 0) = 'A', yes, no)", {"ab": "no", "c": "yes"}],
    ["case(lookup(T, N = 0) = 'R&D' and lookup(T, N = 0) = /^R&D$/, yes, no)", "yes"],
    ["case(lookup(T, N = 1) = R&D or lookup(PI, N = 1) = Smith, yes, no)", "yes"],
    ["case(lookup(T, N = 0) = 'R&D' and lookup(PI, N = 0) = empty, yes, no)", "no"],
    ["case(lookup(T, N = 0) = 'R&D' and lookup(PI, N = 0) != empty, yes, no)", "yes"],
    ["case(lookup(T, N = 0) = true, yes, no)", {"ab": "no", "c": "yes"}],
    ["case(lookup(T, N = 0) != '= x', yes, no)", "yes"],
    ["case(lookup(T, N = 0) = '= x', yes, no)", "no"],
    ["case(lookup(T, N = 0) = 'R&D' and lookup(PI, N = 0) != '= x', yes, no)", "yes"],
    ["case(O'Brien = lookup(PI, N = 0), yes, no)", {"ab": "no", "c": "yes"}],
    ["case(lookup(ICON, N = 9) = '🔴 Late', yes, no)", "yes"],
    ["a backslash at a mark, as ever"],
    ["case(lookup(PATH2, N = 0) != 'x', yes, no)", "yes"],
    ["case(lookup(PATH2, N = 0) = 'x', yes, no)", "no"],
    ["case(lookup(PATH2, N = 0) != 'x' and 1 = 1, yes, no)", "yes"],
    ["case(lookup(PATH, N = 0) != 'x', yes, no)", {"ab": "no", "c": "yes"}],
    ["case(lookup(PATH, N = 0) != 'x' and 1 = 1, yes, no)", {"ab": "no", "c": "yes"}],
    ["a cell with a tag in it, as ever"],
    ["string(length, lookup(LINK, N = 0))", "53"],
    ["case(lookup(LINK, N = 0) contains Brien, yes, no)", "no"],
    ["case(lookup(LINK, N = 0) = \"O'Brien\", yes, no)", "no"],
    ["case(lookup(LINK, N = 0) = /Brien/, yes, no)", "yes"],
    ["case(lookup(LINK, N = 0) = /O'B/, yes, no)", "no"],
    ["what is typed stays as it was"],
    ["count(PI = \"O'Brien\")", "3"],
    ["count(PI = 'O\\'Brien')", "3"],
    ["count(T = 'R&D')", "1"],
    ["count(PI = 'lookup(PI, N = 1)')", "0"],
    ["count(\"PI = lookup(PI, N = 1)\")", "0"],
    ["case('lookup(PI, N = 1)' = 'Smith', yes, no)", "no"],
    ["count(PI = max(PI))", "0"],
    ["case('a' = 'a', 'R&D', no)", "R&D"]],
  "answers": ["<i>x", "O'Hara & Co", "Lee"], "asked": [
    ["beside an answer"],
    ["case(lookup(PI, N = 0) = \"O'Brien\", data(prompt1), no)", "<i>x"],
    ["string(concat, data(prompt1), lookup(PI, N = 1))", "<i>xSmith"],
    ["case(data(prompt3) = lookup(PI, N = 4) and lookup(PI, N = 0) = \"O'Brien\", yes, no)", "yes"],
    ["case(lookup(PI, N = 0) = \"O'Brien\", lookup(T, N = 1) data(prompt1), no)", "<b>x <i>x"],
    ["case(lookup(PI, N = 0) = data(prompt1), yes, no)", "no"],
    ["data(prompt1): count(FY = string(trim, lookup(FY, N = 2)))", "<i>x: 4"],
    ["count(PI = lookup(PI, N = 0)) data(prompt2)", "3 O'Hara & Co"]]};
  S.textanswers = async function () {
    var n = await condTable(LQ, 'LQ'); rec('LQ-all', n > 180, n + ' prints');
    G('allResolvedPrompts = ' + JSON.stringify(LQ.answers)); try { n = await condTable({ rows: LQ.rows, texts: LQ.asked }, 'LA'); } finally { G('allResolvedPrompts = []'); } rec('LA-all', n > 12, n + ' prints');
  };
  // ---- ...and what a link, a chain, a chart keep of it: as the reader of each takes it, a text as a text. What is markup there (an info box's text, a subtitle| step) stays as the cell has it
  S.textkeeps = async function () {
    var ed = G('snippetEditor'), out = $('#reportSnippetOutput'), cols = Object.keys(LQ.rows[0]), maps = LQ.rows.map(function (r) { var m = new Map(); cols.forEach(function (c) { m.set(c, r[c]); }); return m; }), reg = G('_chainRegistry'), ibx = G('_infoboxContentRegistry');
    await sleep(700); G("loadScript = penumbraLoadChartModule = function () { return Promise.resolve(); }"); G("_pnbChartMinOrdinals = function (t) { window.__TASKS = t; return new Map(); }");
    async function read(e, t) {   // [the text on it, what it does] and, of nothing on it, an element made of a cell
      if (/^action\(toast/.test(t)) { window.__TOAST = 'no toast'; ed.setValue(t); await G('renderReportSnippet')(maps, true); return window.__TOAST; }
      window.__TASKS = null; var html = '', charts = null; if (e === 'a') { ed.setValue(t); out.empty(); await G('renderReportSnippet')(maps, true); html = out.html(); } else { var r = G('resolveInfoboxSnippet')(t, maps, cols); html = r.html; charts = r.vizTasks; }
      var d = $('<div>').html(html), l = d.find('.snippet-action').first(), bad = d.find('b, img, script').length; if (/^vis/.test(t)) { if (e === 'a') await until(function () { return window.__TASKS; }, 3000); return (e === 'a' ? window.__TASKS || [] : charts || []).map(function (c) { c = c.config; return c.title + ' / ' + (c.titleRaw === undefined ? 'none' : c.titleRaw.replace(/\d+/, '#')); }).join(' ') + (bad ? ' ELEMENT' : ''); }
      var o = d.find('[data-ls-trigger]').last(); if (o.length) return o.text() + ' / ' + o.attr('data-ls-trigger').replace(/\x02/g, '') + (bad ? ' ELEMENT' : '');
      if (!l.length) return 'no link: ' + d.text().slice(0, 100); var v = l.attr('data-action-value') || '', k = l.attr('data-action-name'), f = l.attr('data-fs-title');
      return [l.text(), k === 'chain' ? reg[v].join(';') : k === 'infobox' ? ibx[v].snippet : f !== undefined ? f + ' ' + l.attr('data-fs-subtitle') : v].join(' / ').replace(/\x02/g, '') + (bad ? ' ELEMENT' : '');
    }
    window.__SHOW = G('show_text'); G('show_text = function (h) { window.__TOAST = h; }');
    for (var x of KEEP) for (var e of ['a', 'b']) { var w = typeof x[1] === 'string' ? x[1] : x[1][e]; if (w === undefined) continue; var g = await read(e, x[0]); rec('LK-' + e + ' ' + x[0], g === w, J1(g) + (g === w ? '' : ' wanted ' + J1(w))); }
    G('show_text = window.__SHOW'); ed.setValue('');
  };
  var KEEP = [
    ["action(search, lookup(PI, N = 0), PI = lookup(PI, N = 0))", "O'Brien / PI = \"O'Brien\""], ["action(search, lookup(PI, N = 1), PI = lookup(PI, N = 1))", "Smith / PI = Smith"], ["action(search, lookup(T, N = 1), T = lookup(T, N = 1))", "<b>x / T = 'x'"],
    ["action(search, Go, T = lookup(T, N = 3) or PI = lookup(PI, N = 0))", "Go / T = //5\" of O'Brien// or PI = \"O'Brien\""], ["chain(Go, filter|ST = /^(?:Open|Closed)$/ and T = lookup(T, N = 6))", "Go / filter|ST = /^(?:Open|Closed)$/ and T = 'Dogs\\' bowl'"], ["action(search, Go, lookup(PI, N = 0))", "Go / \"O'Brien\""], ["action(search, Go, lookup(T, N = 3))", "Go / /5\" of O'Brien/"], ["action(search, Go, '5\" of O\\'Brien')", "Go / 5\" of O'Brien"], ["action(search, Go, PI = Smith, lookup(PI, N = 0) = \"O'Brien\")", "Go / PI = Smith"],
    ["action(trigger, lookup(PI, N = 0), download_csv, lookup(PI, N = 0) = 'O\\'Brien')", "O'Brien / download_csv"], ["action(trigger, Go, copy_template|By lookup(PI, N = 0))", "Go / copy_template|By O&#039;Brien"], ["action(trigger, Go, addnote|lookup(PI, N = 6))", "Go / addnote|5&quot; pipe"], ["action(trigger, Go, sort|lookup(T, N = 1))", "Go / sort|&lt;b&gt;x"], ["action(trigger, Go, prompt|who|lookup(PI, N = 0))", "Go / prompt|who|O'Brien"], ["action(trigger, Go, prompt|who|lookup(T, N = 1))", "Go / prompt|who|<b>x"], ["chain(Go, flat; prompt|who|lookup(PI, N = 6))", "Go / flat; prompt|who|5\" pipe"],
    ["action(trigger, Go, prompt|who|lookup(T, N = 9))", "Go / prompt|who|Phase 1 --&gt; 2"], ["action(trigger, Go, prompt|who|lookup(T, N = 10))", "Go / prompt|who|&lt;/title&gt;z"], ["action(search, Go, T = lookup(T, N = 9))", "Go / T = Phase 1 --&gt; 2"], ["action(search, lookup(T, N = 9), PI = lookup(PI, N = 0))", "Phase 1 --> 2 / PI = \"O'Brien\""], ["action(search, lookup(ICON, N = 1), N = 1)", "🔴 Late / N = 1"], ["action(search, lookup(LINK, N = 0), N = 0)", {"a": " / N = 0", "b": "<a href=\"https://x.edu/?a=1&amp;b=0\">O&#039;Brien</a> / N = 0"}], ["action(feedback, lookup(LINK, N = 0), Go)", "<a href=\"https://x.edu/?a=1&amp;b=0\">O&#039;Brien</a> / Go"], ["layout_switch(All|flat, Mine|filter|T = lookup(T, N = 4);sort|N)", {"a": "Mine / filter|T = 'Smith, Ann';sort|N"}],
    ["layout_switch(All|flat, By lookup(PI, N = 0)|search|PI = Smith)", {"a": "By O'Brien / search|PI = Smith"}], ["layout_switch(All|flat, By lookup(T, N = 1)|search|PI = Smith)", {"a": "By <b>x / search|PI = Smith"}],
    ["action(trigger, Go, subtitle|By lookup(T, N = 1))", "Go / subtitle|By &lt;b&gt;x"], ["layout_switch(All|search|, + New|subtitle|By lookup(T, N = 1))", {"a": "+ New / subtitle|By &lt;b&gt;x"}], ["layout_switch(All|search|, + New|search|PI = lookup(PI, N = 0))", {"a": "+ New / search|PI = 'O\\'Brien'"}], ["action(trigger, fullscreen, lookup(PI, N = 0), lookup(T, N = 1), lookup(PI, N = 0))", {"a": "O'Brien / <b>x O'Brien"}], ["action(feedback, lookup(PI, N = 0), lookup(PI, N = 0))", "O'Brien / O'Brien"],
    ["action(search, Go, TS = lookup(TS, N = 3))", "Go / TS = 15-MAR-26 11.30.00.000000 AM"], ["chain(Go, filter|TS = lookup(TS, N = 3))", "Go / filter|TS = 15-MAR-26 11.30.00.000000 AM"], ["action(search, Go, WAY = lookup(WAY, N = 0))", "Go / WAY = 'Open Award'"], ["chain(Go, filter|WAY = lookup(WAY, N = 0))", "Go / filter|WAY = 'Open Award'"],
    ["action(infobox, Go, lookup(CNT, N = 0) < 10, raw|few)", "Go / few"], ["action(trigger, Go, flat, lookup(CNT, N = 0) < 10)", "Go / flat"], ["action(trigger, Go, flat, lookup(CNT, N = 0) > 10)", "no link: "],
    ["action(infobox, lookup(PI, N = 0), raw|By lookup(T, N = 1))", "O'Brien / By &lt;b&gt;x"], ["action(infobox, L, lookup(PI, N = 0) = \"O'Brien\", raw|x)", "L / x"], ["chain(lookup(PI, N = 0), search|PI = lookup(PI, N = 0))", "O'Brien / search|PI = 'O\\'Brien'"],
    ["chain(lookup(T, N = 1), search|PI = lookup(PI, N = 1))", "<b>x / search|PI = Smith"], ["vis(bar, ST, none, none, count, 10, lookup(PI, N = 0))", {"a": "O'Brien / __PENUMBRA_STRING_LITERAL_#__", "b": "O'Brien / none"}], ["vis(bar, ST, none, none, count, 10, lookup(PI, N = 1))", {"a": "Smith / __PENUMBRA_STRING_LITERAL_#__", "b": "Smith / none"}],
    ["action(toast, By lookup(PI, N = 0), lookup(PI, N = 0) = \"O'Brien\")", {"a": "<p id='undo_text'>By O'Brien</p>"}], ["action(toast, Hi, lookup(PI, N = 0) = Smith)", {"a": "no toast"}], ["action(toast, Hi, lookup(PI, N = 0))", {"a": "no toast"}]];
  // ---- (2026-12-29, strcode) string() works on the text that a person sees of a cell: string(substr, lookup(PI, N = 0), 0, 3) was O&# for O'Brien. The call that takes what it made finds it.
  // In Custom Code (a), in a subtitle or an info box (b) and in a mail (c), which t_mailsum.php holds to this list. The rows are the list's own. SOA: [a tag with such a call in its attribute,
  // what the attribute says]; whatever the cell holds, the tag has that one attribute
  var SOC = {"rows": [
    {"N": "0", "PI": "O&#039;Brien", "T": "R&amp;D costs", "ST": "Open", "WAY": "Open Award", "AMT": "$1500.00", "MIX": "Smith &amp; Sons $1500", "ICON": "On time", "ATT": "&quot; data-leak=&quot;1", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=0\">O&#039;Brien</a>"},
    {"N": "1", "PI": "Smith", "T": "a &lt; b &amp; c", "ST": "Closed", "WAY": "Open", "AMT": "$2500.50", "MIX": "Lee $2500", "ICON": "@@HTML&#128308; R&amp;D late", "ATT": "&#039; data-leak=&#039;1", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=1\">Smith</a>"},
    {"N": "2", "PI": "O&#039;Brien", "T": "&lt;b&gt;x&lt;/b&gt; &amp; y", "ST": "Closed", "WAY": "Open Award", "AMT": "$1500.00", "MIX": "Dean&#039;s $12500 in 2025", "ICON": "On time", "ATT": "it&#039;s \ufdd3u\ufdd4x &amp; co", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=2\">O&#039;Brien</a>"},
    {"N": "3", "PI": "5&quot; pipe", "T": "AT&amp;amp;T", "ST": "Open", "WAY": "Award", "AMT": "$900.00", "MIX": "x", "ICON": "On time", "ATT": "x\ufddc &amp; y", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=3\">x</a>"},
    {"N": "4", "PI": "Dogs&#039; bowl", "T": "&quot;Best&quot; co", "ST": "Open", "WAY": "Smith or Lee", "AMT": "$900.00", "MIX": "x", "ICON": "On time", "ATT": "", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=4\">x</a>"},
    {"N": "5", "PI": "Lee", "T": "Plain title", "ST": "Closed", "WAY": "Closed", "AMT": "$900.00", "MIX": "x", "ICON": "On time", "ATT": " Ann &amp; Co", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=5\">x</a>"},
    {"N": "6", "PI": "O&#039;Hara &amp; &quot;Co&quot;", "T": "Fall &#039;24", "ST": "Closed", "WAY": "Closed", "AMT": "$900.00", "MIX": "x", "ICON": "On time", "ATT": "a;b &amp; c", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=6\">x</a>"},
    {"N": "7", "PI": "Trustees&#039;", "T": "Fall &amp; Co, &quot;Inc&quot;", "ST": "Open", "WAY": "Grant (Phase 2)", "AMT": "$900.00", "MIX": "x", "ICON": "On time", "ATT": " Ann", "LINK": "@@HTML<a href=\"https://x.edu/?a=1&amp;b=7\">x</a>"}],
  "texts": [
    ["what a person sees of a cell"],
    ["string(substr, lookup(PI, N = 0), 0, 3)", "O'B"],
    ["string(substr, lookup(T, N = 0), 0, 3)", "R&D"],
    ["string(substr, lookup(T, N = 1), 0, 5)", "a < b"],
    ["string(substr, lookup(PI, N = 3), 3, 4)", "pipe"],
    ["string(titlecase, lookup(T, N = 0))", "R&D Costs"],
    ["string(uppercase, lookup(T, N = 2))", "<B>X</B> & Y"],
    ["string(uppercase, lookup(T, N = 3))", "AT&AMP;T"],
    ["string(length, lookup(PI, N = 0))", "7"],
    ["string(length, lookup(T, N = 2))", "12"],
    ["string(padend, lookup(PI, N = 0), 12, .)", "O'Brien....."],
    ["string(padstart, lookup(T, N = 0), 12, '*')", "***R&D costs"],
    ["string(regex_replace, lookup(T, N = 0), '[^A-Za-z]', '')", "RDcosts"],
    ["string(regex_replace, lookup(T, N = 0), '^(\\w)&(\\w)', '$2&$1')", "D&R costs"],
    ["string(regex_replace, lookup(T, N = 0), '[&]', '[$&]')", "R[&]D costs"],
    ["string(regex_replace, lookup(T, N = 0), '[&;]', '')", "RD costs"],
    ["string(replace, lookup(T, N = 0), lookup(T, N = 0), x)", "x"],
    ["string(replace, lookup(PI, N = 0), \"'\", -)", "O-Brien"],
    ["string(replace, lookup(T, N = 0), '&', and)", "RandD costs"],
    ["string(split, lookup(T, N = 0), '&', 1)", "R"],
    ["string(split, lookup(T, N = 0), ';', 1)", "R&D costs"],
    ["string(ltrim, lookup(T, N = 4), '\"')", "Best\" co"],
    ["string(rtrim, lookup(PI, N = 6), '\"')", "O'Hara & \"Co"],
    ["string(uppercase, mode(PI))", "O'BRIEN"],
    ["string(uppercase, lookup(ICON, N = 1))", "🔴 R&D LATE"],
    ["string(trim, lookup(ATT, N = 5))", "Ann & Co"],
    ["string(split, lookup(ATT, N = 6), ';', 2)", "b & c"],
    ["one call in another"],
    ["string(concat, string(concat, lookup(PI, N = 1), ' '), lookup(PI, N = 5))", "Smith Lee"],
    ["case(1 = 1, string(concat, lookup(WAY, N = 0), ' '), no)lookup(PI, N = 5)", "Open Award Lee"],
    ["string(uppercase, string(concat, \"case(1 = 1, 'a, b', c) \", lookup(PI, N = 0)))", "A, B O'BRIEN"],
    ["string(trim, lookup(PI, N = 0)) | string(length, case(lookup(N, N = 1) = 1, 'R&amp;D (x)', no))", "O'Brien | 11"],
    ["string(uppercase, string(substr, lookup(T, N = 0), 0, 5))", "R&D C"],
    ["string(length, string(trim, lookup(T, N = 1)))", "9"],
    ["string(replace, string(titlecase, lookup(T, N = 0)), '&', '+')", "R+D Costs"],
    ["string(concat, 'By ', string(uppercase, lookup(PI, N = 0)), '!')", "By O'BRIEN!"],
    ["string(uppercase, case(1 = 1, lookup(PI, N = 0), x))", "O'BRIEN"],
    ["case(1 = 1, string(substr, lookup(T, N = 0), 0, 3), x)", "R&D"],
    ["string(concat, string(trim, lookup(WAY, N = 0)), ' ', string(trim, lookup(WAY, N = 3)))", "Open Award Award"],
    ["found by the call that takes it"],
    ["count(string(trim, string(concat, '<b>', lookup(PI, N = 0), '</b>')))", "0"],
    ["count(PI = string(trim, lookup(PI, N = 0)))", "2"],
    ["count(PI = string(trim, lookup(PI, N = 5)))", "1"],
    ["count(PI = string(trim, lookup(PI, N = 6)))", "1"],
    ["count(PI != string(trim, lookup(PI, N = 0)))", "6"],
    ["count(T = string(replace, lookup(T, N = 1), x, x))", "1"],
    ["count(PI contains string(substr, lookup(PI, N = 0), 0, 3))", "2"],
    ["sum(N, PI = string(trim, lookup(PI, N = 0)))", "2"],
    ["lookup(ST, PI = string(trim, lookup(PI, N = 3)))", "Open"],
    ["count(PI = string(trim, lookup(PI, N = 0)) and ST = Closed)", "1"],
    ["count(PI = string(trim, mode(PI)))", "2"],
    ["count(WAY = string(trim, lookup(WAY, N = 0)))", "2"],
    ["count(WAY != string(trim, lookup(WAY, N = 0)))", "6"],
    ["count(WAY = string(replace, lookup(WAY, N = 0), '/', ' or '))", "2"],
    ["count(PI = string(replace, lookup(PI, N = 0), x, y) or N = 5)", "3"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\", yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = lookup(PI, N = 0), yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) != lookup(PI, N = 5), yes, no)", "yes"],
    ["case(string(substr, lookup(T, N = 1), 0, 5) = 'a < b', yes, no)", "yes"],
    ["case(string(length, lookup(PI, N = 0)) > 7, long, short)", "short"],
    ["case(string(trim, lookup(WAY, N = 0)) = 'Open Award', yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 0)) = 'R&D costs' and 1 = 1, yes, no)", "yes"],
    ["case(string(uppercase, lookup(T, N = 0)) = 'R&D COSTS', yes, no)", "yes"],
    ["count(T = string(replace, lookup(T, N = 0), '&amp;', '&'))", "1"],
    ["lookup(MIX, N = 0) | count(MIX = string(trim, lookup(MIX, N = 0)))", "Smith & Sons $1500 | 1"],
    ["count(PI = string(concat, ' ', lookup(PI, N = 5)))", "1"],
    ["count(PI = string(concat, ' ', lookup(PI, N = 0)))", "2"],
    ["count(ATT = lookup(ATT, N = 7))", "1"],
    ["count(ATT = string(trim, lookup(ATT, N = 5)))", "1"],
    ["count(T = string(trim, lookup(T, N = 7)))", "1"],
    ["count(T = string(trim, lookup(T, N = 2)))", "1"],
    ["count(PI = string(trim, lookup(PI, N = 7)))", "1"],
    ["case(string(trim, lookup(WAY, N = 7)) = 'Grant (Phase 2)', yes, no)", "yes"],
    ["case(string(uppercase, lookup(T, N = 7)) = 'FALL & CO, \"INC\"', yes, no)", "yes"],
    ["case('x' = 'x', string(substr, lookup(T, N = 7), 0, 6), no)", "Fall &"],
    ["case(string(trim, lookup(PI, N = 0)) = string(trim, lookup(PI, N = 2)), yes, no)", "yes"],
    ["round(string(length, lookup(PI, N = 0)), 0)", "7"],
    ["calc(string(length, lookup(PI, N = 0)) + 1)", "8"],
    ["calc(string(regex_replace, lookup(MIX, N = 0), '[^0-9]', '') + 1)", "1,501"],
    ["count(N < string(length, lookup(PI, N = 0)))", "7"],
    ["words of a condition typed in it: a condition, with the cell as one reads it"],
    ["count(string(concat, \"PI = '\", lookup(PI, N = 4), \"' or PI = 'Lee'\"))", "2"],
    ["count(string(concat, \"PI != '\", lookup(PI, N = 7), \"' and PI != 'Lee'\"))", "6"],
    ["count(string(concat, 'PI = \"', lookup(PI, N = 3), '\" or PI = \"Lee\"'))", "2"],
    ["count(string(concat, 'PI = ', lookup(PI, N = 0)))", "2"],
    ["count(string(concat, 'ST = \"', lookup(ST, N = 0), '\"'))", "4"],
    ["count(string(concat, 'ST = ', lookup(ST, N = 0), ' and N > 1'))", "3"],
    ["count(string(concat, 'WAY = \"', lookup(WAY, N = 0), '\"'))", "2"],
    ["count(string(concat, 'PI = \"', lookup(PI, N = 0), '\"'))", "2"],
    ["count(PI = string(concat, lookup(PI, N = 5), ' or ST = Closed'))", "4"],
    ["count(PI = string(concat, lookup(PI, N = 0), ' or ST = Closed'))", "5"],
    ["case(string(concat, lookup(PI, N = 5), ' = Lee'), yes, no)", {"a": "no", "bc": "yes"}],
    ["case(string(concat, lookup(ST, N = 0), ' = Open'), yes, no)", {"a": "no", "bc": "yes"}],
    ["count(string(concat, 'PI = \"', lookup(PI, N = 3), '\"'))", "1"],
    ["count(string(concat, \"PI = '\", lookup(PI, N = 0), \"'\"))", "2"],
    ["case(string(concat, 'x = ', lookup(T, N = 0)), yes, no)", "no"],
    ["count(string(concat, 'T contains ', string(substr, lookup(T, N = 0), 0, 3)))", "1"],
    ["printed as the cell is: no tag of it, and those that are typed stay"],
    ["string(replace, lookup(T, N = 2), x, z)", "<b>z</b> & y"],
    ["string(concat, '<b>', lookup(PI, N = 0), '</b>')", "O'Brien"],
    ["string(replace, lookup(T, N = 0), costs, '<b>costs</b>')", "R&D costs"],
    ["string(uppercase, lookup(ATT, N = 2))", "IT'S UX & CO"],
    ["string(split, lookup(T, N = 2), 'x', 1)", "<b>"],
    ["string(trim, lookup(PI, N = 7))", "Trustees'"],
    ["string(uppercase, lookup(PI, N = 7))", "TRUSTEES'"],
    ["lookup(PI, N = 7)", "Trustees'"],
    ["string(trim, lookup(PI, N = 5));", {"ab": "Lee;", "c": "Lee"}],
    ["string(replace, lookup(PI, N = 0), \"'\", '&#8217;')", "O’Brien"],
    ["string(replace, lookup(PI, N = 0), \"'\", '\"')", "O\"Brien"],
    ["string(regex_replace, lookup(T, N = 2), 'b', 'u')", "<u>x</u> & y"],
    ["string(titlecase, <b>lookup(T, N = 0)</b>)", "R&D Costs"],
    ["string(replace, <b>lookup(PI, N = 0)</b>, '<b>', 'By ')", "By O'Brien"],
    ["string(replace, Dean's lookup(PI, N = 0), \"'\", '')", "Deans OBrien"],
    ["string(replace, Dean&#039;s lookup(PI, N = 0), \"'\", '')", "Deans OBrien"],
    ["string(regex_replace, lookup(T, N = 0), costs, '<b>$&</b>')", "R&D costs"],
    ["string(length, lookup(LINK, N = 1) & lookup(PI, N = 0))", "61"],
    ["web(string(trim, lookup(PI, N = 0)))", {"ab": "O'Brien"}],
    ["as ever: written round the old fault"],
    ["string(replace, lookup(PI, N = 0), '&#039;', '')", "OBrien"],
    ["string(replace, lookup(T, N = 0), '&amp;', and)", "RandD costs"],
    ["string(replace, lookup(T, N = 0), '&amp;', '&')", "R&D costs"],
    ["string(regex_replace, lookup(PI, N = 0), '&#?\\w+;', '')", "OBrien"],
    ["string(regex_replace, lookup(T, N = 0), '&(amp|quot);', ' and ')", "R and D costs"],
    ["string(regex_replace, lookup(T, N = 0), '&amp;?', +)", "R+D costs"],
    ["string(regex_replace, lookup(T, N = 0), '\\&\\w+\\;', and)", "RandD costs"],
    ["string(regex_replace, lookup(PI, N = 0), '[^\\w &#;]', '')", "O'Brien"],
    ["string(replace, string(titlecase, lookup(T, N = 0)), '&Amp;', '&')", "R&D Costs"],
    ["case(string(trim, lookup(PI, N = 0)) = 'O&#039;Brien', yes, no)", "yes"],
    ["case(string(uppercase, 'Fall &amp; Co, &quot;Inc&quot;') = lookup(T, N = 7), yes, no)", "yes"],
    ["as ever: a cell with a tag in it, or without a sign"],
    ["string(concat, string(concat, '<b>', lookup(PI, N = 0), '</b> '), lookup(PI, N = 5))", {"a": "O'Brien Lee", "bc": "O'BrienLee"}],
    ["string(length, lookup(LINK, N = 1))", "46"],
    ["string(substr, lookup(PI, N = 5), 0, 2)", "Le"],
    ["string(length, lookup(T, N = 5))", "11"],
    ["string(uppercase, lookup(T, N = 5))", "PLAIN TITLE"],
    ["string(padend, lookup(PI, N = 5), 5, .)", "Lee.."],
    ["count(ST = string(trim, lookup(ST, N = 0)))", "4"],
    ["case(string(trim, lookup(PI, N = 5)) = Lee, yes, no)", "yes"],
    ["count(WAY = string(concat, Open, ' ', Award))", "0"],
    ["count(T = string(concat, 'R&amp;D', ' costs'))", "0"],
    ["case(string(concat, 'R&amp;D', ' (costs)') = 'R&D (costs)' or 1 = lookup(N, N = 5), yes, no)", "no"],
    ["me(string(trim, lookup(PI, N = 0)))", "O'Brien"],
    ["as ever: a figure beside it, and the same cell elsewhere in the text"],
    ["case(1 = 1, string(concat, string(trim, lookup(AMT, N = 0)), ' ') x, no)", {"a": "$1500.00 x", "bc": "$1,500 x"}],
    ["web(string(padend, lookup(PI, N = 0), 12, ' '))x", {"a": "O'Brien x", "b": "O'Brienx", "c": "x"}],
    ["case(1 = 1, string(trim, lookup(MIX, N = 1)), no) | lookup(MIX, N = 1)", {"a": "Lee $2500 | Lee $2500", "bc": "Lee $2,500 | Lee $2,500"}],
    ["string(trim, string(trim, lookup(MIX, N = 1))) | lookup(MIX, N = 1)", {"a": "Lee $2500 | Lee $2500", "bc": "Lee $2,500 | Lee $2,500"}],
    ["case(1 = 1, string(concat, 'X = ', lookup(AMT, N = 0)), no)", {"a": "X = $1500.00", "bc": "X = $1,500"}],
    ["case(1 = 2, x, string(concat, ' ', lookup(AMT, N = 0)))", {"a": "$1500.00", "bc": "$1,500"}],
    ["web(string(padend, lookup(PI, N = 1), 14, ' '))x", {"a": "Smith x", "b": "Smithx", "c": "x"}],
    ["action(search, string(uppercase, string(padend, lookup(PI, N = 1), 14, ' ')), N = 1)x", {"a": "SMITH x", "b": "SMITHx", "c": "x"}],
    ["action(feedback, string(concat, 'By ', lookup(MIX, N = 1)), Idea)", {"ab": "By Lee $2,500", "c": ""}],
    ["on a button as in the text: its figure has its comma"],
    ["action(search, string(concat, \"count() of \", lookup(PI, N = 0)), N = 1)", {"ab": "8 of O'Brien", "c": ""}],
    ["action(feedback, string(concat, 'By ', lookup(MIX, N = 2)), Idea)", {"ab": "By Dean's $12,500 in 2025", "c": ""}],
    ["action(infobox, string(concat, lookup(MIX, N = 0), ' 2025'), raw|x)", {"ab": "Smith & Sons $1,500 2025", "c": ""}],
    ["lookup(AMT, N = 0) | count(AMT = string(trim, lookup(AMT, N = 0)))", "$1500.00 | 2"],
    ["string(trim, lookup(MIX, N = 2)) | lookup(MIX, N = 2)", {"a": "Dean's $12500 in 2025 | Dean's $12500 in 2025", "bc": "Dean's $12,500 in 2025 | Dean's $12500 in 2025"}],
    ["string(concat, lookup(PI, N = 0), ' ', 1500) | sum(N)", "O'Brien 1500 | 28"]],
  "answers": ["<u>x</u>", "R&D"], "asked": [
    ["a cell beside an answer from outside, which is a text (in Custom Code the cell has its codes then, as ever)"],
    ["string(concat, lookup(PI, N = 0), ' ', data(prompt1))", {"a": "O&#039;Brien <u>x</u>"}],
    ["string(uppercase, string(concat, lookup(T, N = 0), ' ', data(prompt1)))", {"a": "R&AMP;D COSTS <U>X</U>"}],
    ["string(replace, lookup(PI, N = 0), \"'\", data(prompt1))", {"a": "O<u>x</u>Brien"}],
    ["string(concat, lookup(PI, N = 0), ' ', data(prompt2))", {"a": "O&#039;Brien R&D", "bc": "O'Brien R&D"}],
    ["string(uppercase, string(concat, data(prompt2), ' ', lookup(PI, N = 0)))", {"a": "R&D O&#039;BRIEN", "bc": "R&D O'BRIEN"}],
    ["string(replace, lookup(T, N = 0), data(prompt2), x)", "x costs"]]};
  var SOA = [["<i title=\"string(trim, lookup(ATT, N = 0))\">z</i>", "\" data-leak=\"1"], ["<i title='string(uppercase, lookup(ATT, N = 1))'>z</i>", "' DATA-LEAK='1"], ["<i title=\"case(1 = 1, string(replace, lookup(ATT, N = 0), leak, x), no)\">z</i>", "\" data-x=\"1"], ["<i title=\"string(split, lookup(ATT, N = 0), ' ', 1)\">z</i>", "\""], ["<i title=\"string(uppercase, lookup(ATT, N = 2))\">z</i>", "IT'S UX & CO"], ["<i title=\"string(padend, string(trim, lookup(ATT, N = 0)), 18, .)\">z</i>", "\" data-leak=\"1...."], ["<i title=\"string(concat, string(substr, lookup(ATT, N = 0), 0, 3), lookup(ATT, N = 0))\">z</i>", "\" d\" data-leak=\"1"], ["<i title=\"string(trim, string(replace, lookup(ATT, N = 0), data(prompt1), x))\">z</i>"], ["<i title=\"case(1 = 1, string(replace, string(concat, lookup(ATT, N = 0), ' ', data(prompt1)), '<', ''), no)\">z</i>"], ["<i title='string(replace, string(concat, data(prompt1), lookup(ATT, N = 1)), <, x)'>z</i>"]];
  // ...and its print sign for sign, with codes that no cell has from the server: &#128308; and a page's mark written as one. "more": rows behind those of SOC, [N, T]
  // SOK: what a link, a chain and an info box keep, where a mark of the engine left in is seen; "asked": beside an answer to a prompt, where a cell's tag must not come out in a subtitle
  var SOR = {"more": [
    ["100", "@@HTML&#128308; Late"],
    ["101", "@@HTMLSmith&#160;Lee"],
    ["102", "@@HTMLDon&#146;t stop"],
    ["103", "@@HTML<a href=\"https://x.edu/?a=1&amp;b=N\" title=\"View\">P24-0012</a>"],
    ["104", "&lt;5"],
    ["105", "&amp;#64979;a href=//x.edu&amp;#64980;click"],
    ["106", "@@HTML&#64979;b&#64980;Bold"],
    ["107", "@@HTML&#64979;b&#64980;x &amp; y&#64979;/b&#64980;"],
    ["108", "@@HTML&#10004;"],
    ["109", "@@HTMLDean&#146;s Office &#150; R&amp;D"],
    ["110", "x &lt;5 and y &gt;3"],
    ["111", "C:\\My Docs\\"],
    ["112", "- 5"],
    ["113", "=SUM(A1) &amp; &#039;x&#039;"],
    ["114", "Wolf &amp; Hill study"],
    ["115", "Not Funded"],
    ["116", "&amp;#64981; onmouseover=&amp;#64981;alert(1)"],
    ["117", "@@HTML&#x2;x&#x3;y &amp; z&#65500;"],
    ["118", "@@HTML&#233;tude &amp; &#8212; plan"],
    ["119", "@@HTMLLate &#128308;"],
    ["120", "@@HTML&#8195;Ann &amp; Co"],
    ["121", "Smith/O&#039;Brien"],
    ["122", "Smith/Lee"],
    ["123", "O&#039;Brien &amp; Lee"],
    ["124", "12/01/2025 09:00 AM"],
    ["125", "Lee; Dogs&#039; bowl"],
    ["126", "&quot;Best&quot; &amp; &lt;b&gt;last&lt;/b&gt;"],
    ["127", "one; two; three"],
    ["128", "Salt or sugar"],
    ["129", "Smith or O&#039;Brien"],
    ["130", "/path/x"],
    ["131", "&quot;Best one&quot;"],
    ["132", "either or"],
    ["133", "Or else"],
    ["134", "empty"],
    ["135", "and"],
    ["136", "#"],
    ["137", "OR"],
    ["138", "R&amp;D and Ops"],
    ["139", "a/&lt;b&gt;/c &amp; d"]],
  "texts": [
    ["a code of a character that the page uses as a mark is no tag"],
    ["string(titlecase, string(replace, lookup(T, N = 105), '&amp;', '&'))", {"a": "\ufdd3A Href=//X.Edu\ufdd4Click", "bc": "&#64979;A Href=//X.Edu&#64980;Click"}],
    ["string(trim, lookup(T, N = 106))", {"a": "\ufdd3b\ufdd4Bold", "bc": "&#64979;b&#64980;Bold"}],
    ["string(trim, lookup(T, N = 107))", {"a": "\ufdd3b\ufdd4x &amp; y\ufdd3/b\ufdd4", "bc": "&#64979;b&#64980;x &amp; y&#64979;/b&#64980;"}],
    ["<i title=\"string(trim, string(replace, lookup(T, N = 116), '&amp;', '&'))\">z</i>", {"a": "<i title=\"\ufdd5 onmouseover=\ufdd5alert(1)\">z</i>", "bc": "<i title=\"&#64981; onmouseover=&#64981;alert(1)\">z</i>"}],
    ["string(uppercase, lookup(T, N = 107))", {"a": "\ufdd3B\ufdd4X &amp; Y\ufdd3/B\ufdd4", "bc": "&#64979;B&#64980;X &amp; Y&#64979;/B&#64980;"}],
    ["string(replace, lookup(T, N = 117), 'x', '&')", {"a": "&amp;#&amp;2;&amp;&amp;#&amp;3;y &amp; zￜ", "bc": "&#&2;&&#&3;y &amp; z&#65500;"}],
    ["string(concat, string(trim, lookup(T, N = 107)), lookup(PI, N = 0))", {"a": "\ufdd3b\ufdd4x &amp; y\ufdd3/b\ufdd4O'Brien", "bc": "&#64979;b&#64980;x &amp; y&#64979;/b&#64980;O&#039;Brien"}],
    ["string(trim, string(concat, '&#64979;u&#64980;q', lookup(PI, N = 0)))", {"a": "\ufdd3u\ufdd4qO'Brien", "bc": "&#64979;u&#64980;qO&#039;Brien"}],
    ["string(padend, lookup(T, N = 107), 30, .)", {"a": "\ufdd3b\ufdd4x &amp; y\ufdd3/b\ufdd4", "bc": "&#64979;b&#64980;x &amp; y&#64979;/b&#64980;"}],
    ["a condition with and / or: each part on its own"],
    ["case(string(trim, lookup(T, N = 115)) != 'Not Funded' and count() > 1, yes, no)", "no"],
    ["case(count() > 1 and string(trim, lookup(T, N = 115)) != 'Not Funded', yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 115)) != 'Not Funded' or count() > 1000, yes, no)", "no"],
    ["case(count() > 1000 or string(trim, lookup(T, N = 115)) != 'Not Funded', yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 0)) != string(trim, lookup(PI, N = 0)) and string(trim, lookup(ST, N = 0)) = 'Open', yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 0)) != 'O&#039;Brien' and count() > 1, yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 0)) != \"O'Brien\" and string(trim, lookup(ST, N = 0)) = 'Open', yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 104)) != '<5' and 1 = 1, yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and count() > 1, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and string(trim, lookup(ST, N = 0)) = 'Open', yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) != lookup(T, N = 115) and count() > 1, yes, no)", "no"],
    ["case(string(trim, lookup(ST, N = 0)) != 'Open' and count() > 1, yes, no)", "no"],
    ["case(string(trim, lookup(ST, N = 0)) = 'Open' and count() > 1, yes, no)", "yes"],
    ["case(string(trim, lookup(ST, N = 0)) = 'Open' and string(trim, lookup(T, N = 115)) != 'Not Funded', yes, no)", "no"],
    ["case(string(lowercase, lookup(ST, N = 0)) = 'open' and string(trim, lookup(PI, N = 0)) = \"O'Brien\" or 1 = 2, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) != 'Not Funded', yes, no)", "no"],
    ["a code of another character stays the code it is"],
    ["string(replace, lookup(T, N = 100), '&#128308; ', '')", "Late"],
    ["string(replace, lookup(T, N = 101), '&#160;', ' ')", "Smith Lee"],
    ["string(regex_replace, lookup(T, N = 100), '&#128308;\\s*', '')", "Late"],
    ["case(string(split, lookup(T, N = 100), ' ', 1) = '&#128308;', red, other)", "red"],
    ["string(split, lookup(T, N = 100), '&#128308;', 2)", "Late"],
    ["string(ltrim, lookup(T, N = 100), '&#128308;')", {"ab": " Late", "c": "Late"}],
    ["case(string(trim, lookup(T, N = 108)) = '&#10004;', done, open)", "done"],
    ["string(replace, string(concat, lookup(T, N = 5), ' &#8212; ', lookup(ST, N = 0)), '&#8212;', '-')", "Plain title - Open"],
    ["string(split, string(concat, lookup(T, N = 5), '&#124;', lookup(ST, N = 0)), '&#124;', 2)", "Open"],
    ["string(trim, string(concat, '&#160;', lookup(T, N = 0), '&#160;'))", {"a": "&nbsp;R&amp;D costs&nbsp;", "bc": "&#160;R&amp;D costs&#160;"}],
    ["string(titlecase, lookup(T, N = 118))", {"a": "éTude &amp; — Plan", "bc": "&#233;Tude &amp; &#8212; Plan"}],
    ["string(replace, lookup(T, N = 118), '&#8212;', '-')", {"a": "étude &amp; - plan", "bc": "&#233;tude &amp; - plan"}],
    ["string(concat, lookup(T, N = 118), '!')", {"a": "étude &amp; — plan!", "bc": "&#233;tude &amp; &#8212; plan!"}],
    ["string(trim, lookup(T, N = 118)) and string(trim, lookup(T, N = 119))", {"a": "étude &amp; — plan and Late 🔴", "bc": "&#233;tude &amp; &#8212; plan and Late &#128308;"}],
    ["string(substr, lookup(T, N = 119), 0, 2)", "La"],
    ["string(replace, string(replace, lookup(T, N = 118), '&#8212;', '&#8211;'), '&#8211;', '+')", {"a": "étude &amp; + plan", "bc": "&#233;tude &amp; + plan"}],
    ["string(regex_replace, lookup(T, N = 118), '&#8212;|&#233;', '')", "tude &amp;  plan"],
    ["...&#146; too, an apostrophe to a browser alone"],
    ["string(trim, lookup(T, N = 102))", {"a": "Don’t stop", "bc": "Don&#146;t stop"}],
    ["string(replace, lookup(T, N = 102), '&#146;', '&rsquo;')", {"a": "Don’t stop", "bc": "Don&rsquo;t stop"}],
    ["string(trim, lookup(T, N = 109))", {"a": "Dean’s Office – R&amp;D", "bc": "Dean&#146;s Office &#150; R&amp;D"}],
    ["string(trim, string(concat, 'Dean&#146;s ', lookup(T, N = 5)))", {"a": "Dean’s Plain title", "bc": "Dean&#146;s Plain title"}],
    ["a pattern of the signs of a tag or a code that was typed beside the cell"],
    ["string(regex_replace, <b>lookup(T, N = 0)</b>, '[^\\x20-\\x7E]', '')", "<b>R&amp;D costs</b>"],
    ["string(regex_replace, lookup(T, N = 0)&nbsp;x, '[^\\x20-\\x7E]', '')", "R&amp;D costs&nbsp;x"],
    ["string(regex_replace, lookup(T, N = 103) lookup(PI, N = 0), '[^\\x20-\\x7E]', '')", {"a": "<a href=\"https://x.edu/?a=1&amp;b=N\" title=\"View\">P24-0012</a> O'Brien", "bc": "<a href=\"https://x.edu/?a=1&amp;b=N\" title=\"View\">P24-0012</a> O&#039;Brien"}],
    ["string(regex_replace, <b>lookup(T, N = 0)</b>, '\\x3c[^\\x3e]+\\x3e', '')", "R&amp;D costs"],
    ["string(regex_replace, <b>lookup(T, N = 0)</b>, '[^\\x00-\\x7F]', '')", "<b>R&amp;D costs</b>"],
    ["string(regex_replace, lookup(T, N = 5) & lookup(T, N = 0), '[!-/]', '')", "Plain title  RD costs"],
    ["string(regex_replace, <b>lookup(T, N = 0)</b>, '\\x3cb\\x3e', '')", {"a": "R&amp;D costs", "bc": "R&amp;D costs</b>"}],
    ["string(regex_replace, lookup(T, N = 103) lookup(T, N = 114), '[^\\x20-\\x7E]', '')", "<a href=\"https://x.edu/?a=1&amp;b=N\" title=\"View\">P24-0012</a> Wolf &amp; Hill study"],
    ["string(regex_replace, lookup(T, N = 0), '[^\\x20-\\x7E]', '')", "R&amp;D costs"],
    ["string(regex_replace, <b>lookup(T, N = 0)</b>, '[^A-Za-z ]', '')", "bRD costsb"],
    ["string(regex_replace, <b>lookup(T, N = 0)</b>, '\\s.*$', '')", {"a": "<b>R&amp;D</b>", "bc": "<b>R&amp;D"}],
    ["a /pattern/ with a code in it, typed"],
    ["case(string(trim, lookup(T, N = 0)) = /R&amp;D/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = /&#039;/, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 0)) = /R&D/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = /O'B/, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 0)) != /&amp;/, yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 0)) = /&amp;/, yes, no)", "no"],
    ["a code with a \\ in it, in a pattern"],
    ["string(regex_replace, lookup(PI, N = 0), '&\\#039;', '')", "OBrien"],
    ["string(regex_replace, lookup(T, N = 0), '\\&amp\\;', 'and')", "RandD costs"],
    ["string(regex_replace, lookup(PI, N = 0), '\\&\\#039\\;', '')", "OBrien"],
    ["and / or put in for a sign is no word of a condition"],
    ["case(string(replace, lookup(T, N = 0), '&', 'and') = 'RandD costs', yes, no)", "yes"],
    ["case(string(replace, lookup(T, N = 0), '&amp;', 'and') = 'RandD costs', yes, no)", "yes"],
    ["case(string(replace, lookup(T, N = 0), '&', '+') = 'R+D costs', yes, no)", "yes"],
    ["case(string(replace, lookup(T, N = 0), '&', ' or ') = 'R or D costs', yes, no)", "yes"],
    ["a code taken apart: a class, a list"],
    ["string(regex_replace, lookup(PI, N = 0), '[&#;0-9]', '')", "OBrien"],
    ["string(regex_replace, lookup(PI, N = 0), '[&#0-9;]', '')", "OBrien"],
    ["string(regex_replace, lookup(PI, N = 0), '&|;|#039', '')", "OBrien"],
    ["...in two steps"],
    ["string(replace, string(replace, lookup(PI, N = 0), '&#039', ''), ';', '')", "OBrien"],
    ["string(replace, string(replace, lookup(PI, N = 0), '&', ''), '#039;', '')", "OBrien"],
    ["string(replace, string(replace, lookup(PI, N = 0), '#039;', ''), '&', '')", "OBrien"],
    ["a date's format"],
    ["date_format(2025-07-01, string(concat, 'YYYY [', lookup(PI, N = 0), ']'))", {"a": "__P2ADU7BRAM_0TRIADG_07/01/2025IT2RAM07/01/2025_1__", "bc": "2025 O&#039;Brien"}],
    ["date_format(2025-07-01, string(trim, YYYY [lookup(WAY, N = 0)]))", {"a": "__P2ADU7BRAM_0TRIADG_07/01/2025IT2RAM07/01/2025_1__", "bc": "2025 Open Award"}],
    ["words beside it, in a condition"],
    ["case(Dr. string(trim, lookup(WAY, N = 0)) = 'Dr. Open Award', yes, no)", {"ac": "no", "b": "yes"}],
    ["case(string(trim, lookup(WAY, N = 0)) string(trim, lookup(ST, N = 0)) = 'Open Award Open', yes, no)", {"ac": "no", "b": "yes"}],
    ["case(string(trim, lookup(PI, N = 7))! != lookup(T, N = 2), lookup(T, N = 4), '<br>')", {"ab": "<br>", "c": "&quot;Best&quot; co"}],
    ["case(Dr. string(trim, lookup(PI, N = 0)) = 'Dr. O&#039;Brien', yes, no)", {"ac": "no", "b": "yes"}],
    ["case(Dr. string(trim, lookup(PI, N = 0)) = \"Dr. O'Brien\", yes, no)", "no"],
    ["a pattern of tags"],
    ["string(regex_replace, lookup(T, N = 110), '<[^>]+>', '')", "x &lt;5 and y &gt;3"],
    ["string(regex_replace, <b>lookup(T, N = 110)</b>, '<[^>]+>', '')", "x &lt;5 and y &gt;3"],
    ["string(regex_replace, lookup(T, N = 103), '<\\/?\\w+[^>]*>', '')", "P24-0012"],
    ["string(regex_replace, lookup(T, N = 110), '[<>]', '')", "x 5 and y 3"],
    ["string(regex_replace, lookup(T, N = 110), '<\\d', 'less')", "x less and y &gt;3"],
    ["a cell that fills up"],
    ["string(padstart, lookup(PI, N = 6), 20, lookup(PI, N = 4))", {"a": "Dogs' bO'Hara &amp; \"Co\"", "bc": "Dogs&#039; bO&#039;Hara &amp; &quot;Co&quot;"}],
    ["string(padend, x, 6, lookup(PI, N = 0))", {"a": "xO'Bri", "bc": "xO&#039;Bri"}],
    ["string(padend, x, 4, lookup(T, N = 0))", "xR&amp;D"],
    ["string(padend, lookup(PI, N = 0), 12, .)", {"a": "O'Brien.....", "bc": "O&#039;Brien....."}],
    ["a cell with a \\ at its end"],
    ["case(string(trim, lookup(T, N = 111)) = 'C:\\My Docs\\', yes, no)", {"a": "", "bc": "yes"}],
    ["a figure with a blank in it"],
    ["case(string(trim, lookup(T, N = 112)) != - 5, yes, no)", {"ab": "no", "c": "yes"}],
    ["case(string(trim, lookup(T, N = 112)) = '- 5', yes, no)", {"ab": "yes", "c": "no"}],
    ["a cell that has a call in it"],
    ["count(T = string(trim, lookup(T, N = 113)))", {"a": "1", "bc": "0"}],
    ["a step that writes the subtitle"],
    ["action(trigger, Go, \"subtitle|string(trim, lookup(T, N = 2))\")", {"ab": "<a href=\"#\" class=\"snippet-action\" data-action-name=\"trigger\" data-action-value=\"subtitle|&lt;b&gt;x&lt;/b&gt; &amp; y\">Go</a>", "c": ""}],
    ["a cell that fills up"],
    ["string(padend, lookup(PI, N = 0), 10, '<i>')x", {"a": "O'Brien<i>x</i>", "bc": "O&#039;Brien<i>x"}],
    ["string(padend, lookup(PI, N = 0), 13, '&nbsp;')x", {"a": "O'Brien&nbsp;x", "bc": "O&#039;Brien&nbsp;x"}],
    ["and / or put in for a sign is no word of a condition"],
    ["count(WAY = string(replace, lookup(WAY, N = 1), Open, 'Smith or Lee'))", "7"],
    ["count(WAY = string(replace, lookup(WAY, N = 4), 'x', '='))", "1"],
    ["a pattern of tags"],
    ["string(regex_replace, lookup(T, N = 0), '(?<x>&)', '[$<x>]')", "R[&amp;]D costs"],
    ["string(regex_replace, lookup(T, N = 0), '(?<=R)&', ' and ')", "R and D costs"],
    ["...in two steps"],
    ["case(lookup(MIX, N = 0) = string(uppercase, 'smith &amp; sons $1500'), yes, no)", "yes"],
    ["a code of another character stays the code it is"],
    ["string(trim, lookup(T, N = 120))", {"a": " Ann &amp; Co", "bc": "&#8195;Ann &amp; Co"}],
    ["string(replace, lookup(ICON, N = 1), '🔴', 'x')", "x R&amp;D late"],
    ["a cell with a link: the whole call goes on as ever"],
    ["string(replace, lookup(LINK, N = 0), lookup(PI, N = 0), profile)", "<a href=\"https://x.edu/?a=1&amp;b=0\">profile</a>"],
    ["string(replace, lookup(LINK, N = 0), string(trim, lookup(PI, N = 0)), profile)", "<a href=\"https://x.edu/?a=1&amp;b=0\">profile</a>"],
    ["string(replace, lookup(LINK, N = 0) by lookup(PI, N = 0), '&#039;', '')", "<a href=\"https://x.edu/?a=1&amp;b=0\">OBrien</a> by OBrien"],
    ["string(regex_replace, lookup(LINK, N = 0) by lookup(PI, N = 0), '&#039;', '')", "<a href=\"https://x.edu/?a=1&amp;b=0\">OBrien</a> by OBrien"],
    ["string(substr, lookup(PI, N = 0) lookup(LINK, N = 0), 0, 12)", {"a": "O'Brien", "bc": "O&#039;Brien"}],
    ["string(split, lookup(LINK, N = 0) by lookup(PI, N = 0), 'by', 1)", {"a": "<a href=\"https://x.edu/?a=1&amp;b=0\">O'Brien</a>", "bc": "<a href=\"https://x.edu/?a=1&amp;b=0\">O&#039;Brien</a>"}],
    ["a list in a cell, made a condition"],
    ["count(PI = string(replace, lookup(T, N = 121), '/', ' or '))", "6"],
    ["count(PI = string(replace, lookup(T, N = 122), '/', ' or '))", "7"],
    ["sum(N, PI = string(replace, lookup(T, N = 121), '/', ' or '))", "376"],
    ["count(PI = string(replace, lookup(T, N = 121), '/', ' or PI = '))", "3"],
    ["count(PI != string(replace, lookup(T, N = 121), '/', ' and PI != '))", "45"],
    ["count(PI = string(uppercase, string(replace, lookup(T, N = 121), '/', ' or ')))", "6"],
    ["count(PI = string(uppercase, string(replace, lookup(T, N = 122), '/', ' or ')))", "7"],
    ["count(PI = string(regex_replace, lookup(T, N = 125), '\\s*;\\s*', ' or '))", "3"],
    ["count(PI = string(replace, lookup(T, N = 123), ' & ', ' or '))", "9"],
    ["count(PI = string(replace, lookup(T, N = 123), ' &amp; ', ' or '))", "9"],
    ["count(PI = string(replace, lookup(T, N = 123), '&', 'or'))", "9"],
    ["count(T = string(replace, lookup(T, N = 0), '&', ' and '))", "0"],
    ["count(T = string(replace, lookup(T, N = 0), '&', 'And'))", "0"],
    ["action(search, Go, PI = string(replace, lookup(T, N = 121), '/', ' or '))", {"a": "<a href=\"#\" class=\"snippet-action\" data-action-name=\"search\" data-action-value=\"PI = Smith or O'Brien\">Go</a>", "b": "<a href=\"#\" class=\"snippet-action\" data-action-name=\"search\" data-action-value=\"PI = Smith or O&#39;Brien\">Go</a>", "c": ""}],
    ["...made a /pattern/, and a typed one that is about codes"],
    ["count(PI = /^(string(replace, lookup(T, N = 121), '/', '|'))$/)", "3"],
    ["sum(N, PI = /^(string(replace, lookup(T, N = 121), '/', '|'))$/)", "3"],
    ["lookup(ST, PI = /^(string(replace, lookup(T, N = 121), '/', '|'))$/)", "Open"],
    ["count(PI = /string(replace, lookup(T, N = 121), '/', '|')/)", "3"],
    ["count(PI = /^(string(replace, lookup(T, N = 122), '/', '|'))$/)", "2"],
    ["count(PI = /^(string(trim, lookup(PI, N = 0)))$/)", "2"],
    ["count(PI = /^(lookup(PI, N = 0))$/)", "0"],
    ["case(lookup(PI, N = 0) = /^(string(replace, lookup(T, N = 121), '/', '|'))$/, yes, no)", {"a": "no", "bc": "yes"}],
    ["case(Smith = /^(string(replace, lookup(T, N = 121), '/', '|'))$/, yes, no)", {"a": "no", "bc": "yes"}],
    ["case(lookup(PI, N = 1) != /^(string(replace, lookup(T, N = 121), '/', '|'))$/, yes, no)", {"a": "yes", "bc": "no"}],
    ["case(string(trim, lookup(PI, N = 0)) = /&#?\\w+;/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) != /&#?\\w+;/, yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 0)) = /amp;/, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 5)) = /amp;/, yes, no)", "no"],
    ["a pattern that takes whole codes"],
    ["string(regex_replace, lookup(PI, N = 0), '&[#0-9;]+', '')", "OBrien"],
    ["string(regex_replace, lookup(PI, N = 0), '\\W+\\d+;', '')", "OBrien"],
    ["string(regex_replace, lookup(PI, N = 0), '&|#|;|039', '')", "OBrien"],
    ["string(regex_replace, lookup(PI, N = 0), '&.{5}', '')", "OBrien"],
    ["string(regex_replace, lookup(T, N = 0), '&[a-z;]+', and)", "RandD costs"],
    ["string(regex_replace, lookup(T, N = 0), '[&]amp;', and)", "RandD costs"],
    ["string(regex_replace, lookup(T, N = 126), '&|;|quot|amp|lt|gt', '')", "Best  blast/b"],
    ["string(regex_replace, lookup(T, N = 126), '&lt;[^&]*&gt;', '')", {"a": "\"Best\" &amp; last", "bc": "&quot;Best&quot; &amp; last"}],
    ["string(regex_replace, lookup(T, N = 126), '&lt;[^;]*;', '')", {"a": "\"Best\" &amp; last", "bc": "&quot;Best&quot; &amp; last"}],
    ["string(regex_replace, lookup(T, N = 126), '&quot;([^&]*)&quot;', '<i>$1</i>')", "<i>Best</i> &amp; &lt;b&gt;last&lt;/b&gt;"],
    ["string(regex_replace, lookup(PI, N = 0), '&#', '')", "O039;Brien"],
    ["string(regex_replace, lookup(PI, N = 0), '&#\\d+', '')", "O;Brien"],
    ["...one that is about the text a person sees"],
    ["string(regex_replace, lookup(T, N = 0), '&.*$', '')", "R"],
    ["string(regex_replace, lookup(T, N = 0), '^.*;', '')", "R&amp;D costs"],
    ["string(regex_replace, lookup(T, N = 127), '^.*;', '')", {"ab": " three", "c": "three"}],
    ["string(regex_replace, lookup(T, N = 0), '\\S+;', '')", "R&amp;D costs"],
    ["string(regex_replace, lookup(PI, N = 0), '\\w+;', '')", {"a": "O'Brien", "bc": "O&#039;Brien"}],
    ["string(regex_replace, lookup(T, N = 0), '[&;]', '')", "RD costs"],
    ["string(regex_replace, lookup(PI, N = 0), '\\W+', '')", "OBrien"],
    ["string(regex_replace, lookup(T, N = 0), '^(.{0,3}).*$', '$1')", "R&amp;D"],
    ["string(regex_replace, lookup(T, N = 123), '&\\s*', '')", {"a": "O'Brien Lee", "bc": "O&#039;Brien Lee"}],
    ["a piece of a code"],
    ["string(split, lookup(T, N = 0), 'amp;', 2)", "D costs"],
    ["string(split, lookup(PI, N = 0), '039;', 2)", "Brien"],
    ["string(split, lookup(PI, N = 0), '&#', 1)", "O"],
    ["string(regex_replace, lookup(T, N = 0), '^.*amp;', '')", "D costs"],
    ["string(replace, string(replace, lookup(PI, N = 0), '&#', ''), '039;', '')", "OBrien"],
    ["string(replace, string(replace, lookup(PI, N = 0), '039;', ''), '&#', '')", "OBrien"],
    ["string(replace, string(replace, lookup(T, N = 4), '&', ''), 'quot;', '')", "Best co"],
    ["string(replace, lookup(T, N = 0), 'amp;', '')", {"a": "R&amp;D costs", "bc": "R&D costs"}],
    ["string(ltrim, string(ltrim, lookup(T, N = 4), '&'), 'quot;')", {"a": "Best\" co", "bc": "Best&quot; co"}],
    ["string(regex_replace, string(regex_replace, lookup(PI, N = 0), ';', ''), '&#039', '')", "OBrien"],
    ["string(replace, string(replace, lookup(PI, N = 0), ';', ''), '&#039', '')", "OBrien"],
    ["string(replace, lookup(T, N = 3), '&amp', x)", "ATx;T"],
    ["a code with a \\ in it, in a pattern"],
    ["string(regex_replace, lookup(T, N = 0), 'R\\&amp\\;D', x)", "x costs"],
    ["...in two steps"],
    ["string(trim, lookup(PI, N = 0)) has count(PI = string(trim, string(trim, lookup(PI, N = 0))))", {"a": "O'Brien has 2", "bc": "O&#039;Brien has 2"}],
    ["string(trim, case(1 = 1, 'it\\'s string(uppercase, \"a, b\")', no)) string(trim, 'x, y')", "it's A, B x, y"],
    ["a piece of a code"],
    ["string(regex_replace, lookup(PI, N = 0), '&#039', '')", "OBrien"],
    ["string(regex_replace, string(regex_replace, lookup(PI, N = 0), '&', ''), '#039;', '')", "OBrien"],
    ["string(regex_replace, string(regex_replace, lookup(T, N = 4), '&', ''), 'quot;', '')", "Best co"],
    ["a pattern that takes whole codes"],
    ["string(regex_replace, lookup(PI, N = 0), '[^\\w &#;]', '')", {"a": "O'Brien", "bc": "O&#039;Brien"}],
    ["string(regex_replace, lookup(MIX, N = 0), '&[a-z;]+|\\s+', '_')", {"a": "Smith___Sons_$1500", "bc": "Smith___Sons_$1,500"}],
    ["...one that is about the text a person sees"],
    ["string(regex_replace, lookup(T, N = 0), '\\W\\w+\\W', '')", "Rcosts"],
    ["string(regex_replace, lookup(PI, N = 0), '\\S*#\\S*', '')", {"a": "O'Brien", "bc": "O&#039;Brien"}],
    ["string(regex_replace, lookup(T, N = 0), '&\\w+\\W', '')", "Rcosts"],
    ["...made a /pattern/, and a typed one that is about codes"],
    ["case(string(trim, lookup(T, N = 0)) = /R&amp.D/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = /&#039/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = /#039;/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = /[&#;]/, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 0)) = /&\\w+;/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = /\\&\\#\\d+\\;/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = /&(#\\d+|\\w+);/, yes, no)", "yes"],
    ["words beside it, in a condition"],
    ["count(WAY = string(replace, WAY = lookup(WAY, N = 0), 'WAY = ', ''))", "2"],
    ["count(PI = string(concat, '\"', lookup(PI, N = 0), '\"'))", "2"],
    ["count(T != string(replace, lookup(T, N = 0), '&', ' and '))", "48"],
    ["count(T != string(replace, lookup(T, N = 121), '/', ' and '))", "5"],
    ["count(T != string(replace, lookup(T, N = 128), '/', ' or '))", "48"],
    ["count(PI != string(concat, '\"', lookup(PI, N = 0), '\"'))", "46"],
    ["count(PI contains string(concat, '\"', lookup(PI, N = 0), '\"'))", "2"],
    ["a pattern that takes whole codes"],
    ["string(regex_replace, lookup(PI, N = 0), '&#039(;|x)B', '')", "Orien"],
    ["the code of an icon counts by its letters"],
    ["string(substr, lookup(T, N = 100), 10)", "Late"],
    ["string(substr, lookup(T, N = 100), 0, 9)", {"a": "🔴", "bc": "&#128308;"}],
    ["string(ltrim, lookup(T, N = 100), '&#;0123456789 ')", "Late"],
    ["string(padend, lookup(T, N = 100), 12, '.')", {"a": "🔴 Late", "bc": "&#128308; Late"}],
    ["string(length, lookup(T, N = 100))", "14"],
    ["string(substr, lookup(ICON, N = 1), 10)", "R&amp;D late"],
    ["a day and its time beside < and >"],
    ["case(string(trim, lookup(T, N = 124)) > '01/01/2026', new, old)", {"ab": "new", "c": "old"}],
    ["case(string(trim, lookup(T, N = 124)) < '01/01/2026', new, old)", "old"],
    ["case('01/01/2026' > string(trim, lookup(T, N = 124)), old, new)", "new"],
    ["case(string(trim, lookup(T, N = 124)) = '12/01/2025 09:00 AM', yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 124)) != '12/01/2025 09:00 AM', yes, no)", "no"],
    ["...made a /pattern/, and a typed one that is about codes"],
    ["case(string(concat, lookup(PI, N = 0), ', Ann') = /&#?\\w+;/, yes, no)", "yes"],
    ["case(string(concat, 'x or ', lookup(PI, N = 0), ', Ann') = /&#?\\w+;/, yes, no)", "yes"],
    ["case(string(trim, lookup(MIX, N = 0)) = /&#?\\w+;/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and more, yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and 1500 = '$1500.00', yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" or Open = /^Xp/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) != \"O'Brien\" or Open = /^op/i, yes, no)", "yes"],
    ["case((1 = 1 or string(trim, lookup(PI, N = 0)) = \"O'Brien\") and 1 = 2, yes, no)", {"ab": "yes", "c": "no"}],
    ["a condition of case(): each comparison on its own, whatever stands beside it"],
    ["case(string(trim, lookup(T, N = 115)) != 'Not Funded' and (count() > 3), yes, no)", "no"],
    ["case((count() > 3) and string(trim, lookup(T, N = 115)) != 'Not Funded', yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and (count() > 3), yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and (1 = 2 or 2 = 2), yes, no)", "yes"],
    ["case((count() > 3 or count() < 1) and string(trim, lookup(T, N = 115)) != 'Not Funded', yes, no)", {"ab": "yes", "c": "no"}],
    ["case(string(trim, lookup(T, N = 115)) != 'Not Funded' and count(PI = Smith), yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 124)) != '' and string(trim, lookup(T, N = 115)) != 'Not Funded', yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 0)) and count() > 1, yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and lookup(WAY, N = 100) = 'Open Award', yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 115)) != '' and lookup(WAY, N = 100) != '', both, not both)", "not both"],
    ["case(lookup(WAY, N = 100) = string(trim, lookup(T, N = 0)), same, changed)", "changed"],
    ["case(lookup(WAY, N = 100) != string(trim, lookup(T, N = 0)), changed, same)", "changed"],
    ["case(string(trim, lookup(T, N = 0)) = lookup(WAY, N = 100), same, changed)", "changed"],
    ["case(string(split, lookup(T, N = 7), ',', 1) != string(split, lookup(T, N = 4), '\"', 1), yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) != empty and count() > 1, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and \"Open\" != string(trim, lookup(ST, N = 0)), yes, no)", "no"],
    ["case(string(trim, lookup(WAY, N = 0)) = true, yes, no)", "no"],
    ["case(string(trim, lookup(WAY, N = 0)) != true, yes, no)", "yes"],
    ["case(string(uppercase, 'R&D costs') = string(uppercase, lookup(T, N = 0)), yes, no)", "yes"],
    ["case(Open Award != string(trim, lookup(WAY, N = 0)), yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 0)) = O'Brien and count() > 1, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and '$1,500.00' > 900, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and 'b' > 'a', yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and '07' = 7, yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and '$1,500.00' <= 1500, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and Open, yes, no)", {"ab": "no", "c": "yes"}],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and ST, yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and ST != lookup(WAY, N = 100), yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and ST = lookup(WAY, N = 100), yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and lookup(WAY, N = 100) = /^$/, yes, no)", {"ac": "yes", "b": "no"}],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and lookup(WAY, N = 100) != /^$/, yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 115)) <> 'Open' and count() > 1, yes, no)", "yes"],
    ["case(string(trim, lookup(WAY, N = 100)) = empty and string(trim, lookup(PI, N = 0)) = \"O'Brien\", yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' or 1 = 1 and 1 = 2, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and lookup(T, N = 5) = /Plain and title|Plain title/, yes, no)", {"ab": "no", "c": "yes"}],
    ["case(string(trim, lookup(T, N = 131)) = 'Best one' and count() > 1, yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 131)) = '\"Best one\"' and count() > 1, yes, no)", "yes"],
    ["case((string(trim, lookup(PI, N = 0)) = \"O'Brien\") and count() > 1, yes, no)", {"ab": "no", "c": "yes"}],
    ["case((\"O'Brien\" = string(trim, lookup(PI, N = 0))) and count() > 1, yes, no)", {"ab": "no", "c": "yes"}],
    ["case((string(trim, lookup(PI, N = 0)) != \"O'Brien\"), yes, no)", {"ab": "yes", "c": "no"}],
    ["case(string(substr, lookup(T, N = 130), 0, 4) = '/pat' and string(trim, lookup(PI, N = 0)) = \"O'Brien\", yes, no)", "yes"],
    ["a code at the end of a line"],
    ["case(1 = 1, string(trim, lookup(PI, N = 0)), no)2500", {"a": "O'Brien2500", "bc": "O&#039;Brien2500"}],
    ["case(1 = 1, string(trim, lookup(WAY, N = 0)), no)2500", "Open Award2500"],
    ["a condition of case(): each comparison on its own, whatever stands beside it"],
    ["case(string(trim, lookup(T, N = 129)) = \"Smith or O'Brien\" and count() > 1, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and 'a and b' = 'a and b', yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and \"a or b\" = \"a or b\", yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = O'Brien and 'b' = 'b', yes, no)", {"ab": "no", "c": "yes"}],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and (500.00) = (500), yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and Open contains 'Op', yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and 'empty' != '', yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = 'O\\'Brien' and count() > 1, yes, no)", "yes"],
    ["case(string(trim, lookup(WAY, N = 0)) = 'OPEN AWARD' and count() > 1, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) <> 'Not Funded' and count() > 1, yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and 1500 >= '$1,500.00', yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and '$1,500.00' < 1500, yes, no)", "no"],
    ["case(string(uppercase, lookup(T, N = 118)) = 'étude & — plan' and count() > 1, yes, no)", "yes"],
    ["case(string(concat, ' ', lookup(T, N = 0)) = 'R&D costs' and count() > 1, yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and 2 => 1, yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and 'x' = lookup(T, N = 5), yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and lookup(AMT, N = 1) > 900, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and lookup(PI, N = 0) = \"O'Brien\", yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 115)) = 'Not Funded' and ST contains 'Op', yes, no)", {"ab": "no", "c": "yes"}],
    ["case(string(trim, lookup(T, N = 115)) = 'x y' or ST = 'Open', yes, no)", {"ab": "no", "c": "yes"}],
    ["case(WAY = string(trim, lookup(WAY, N = 0)), yes, no)", {"ab": "no", "c": "yes"}],
    ["case({ST} = 'Open' and # = 1 and string(trim, lookup(WAY, N = 0)) = 'Open Award', yes, no)", {"ab": "no", "c": "yes"}],
    ["words beside it, in a condition"],
    ["count(PI = string(replace, lookup(T, N = 121), '/', ' or ')) and count(PI = lookup(T, N = 129))", "6 and 0"],
    ["count(PI = string(replace, lookup(WAY, N = 4), '/', ' or '))", "7"],
    ["count(PI = string(trim, string(replace, lookup(T, N = 121), '/', ' or ')))", "6"],
    ["count(PI = string(trim, case(1 = 1, string(replace, lookup(T, N = 121), '/', ' or '), no)))", "6"],
    ["a code at the end of a line"],
    ["string(replace, lookup(PI, N = 7), \"'\", '&rsquo;')", {"a": "Trustees’", "bc": "Trustees&rsquo;"}],
    ["string(concat, lookup(PI, N = 0), '&hellip;')", {"a": "O'Brien…", "bc": "O&#039;Brien&hellip;"}],
    ["case(1 = 1, string(concat, lookup(PI, N = 0), '&hellip;'), no)", {"a": "O'Brien…", "bc": "O&#039;Brien&hellip;"}],
    ["string(trim, lookup(PI, N = 0)) R&D;", {"a": "O'Brien R&amp;D;", "b": "O&#039;Brien R&D;", "c": "O&#039;Brien R&D"}],
    ["a code typed in a button's label"],
    ["action(trigger, string(replace, lookup(WAY, N = 0), ' ', '&nbsp;'), \"subtitle|x\")", {"a": "<a href=\"#\" class=\"snippet-action\" data-action-name=\"trigger\" data-action-value=\"subtitle|x\">Open&nbsp;Award</a>", "b": "<a href=\"#\" class=\"snippet-action\" data-action-name=\"trigger\" data-action-value=\"subtitle|x\">Open Award</a>", "c": ""}],
    ["...in two steps"],
    ["string(concat, string(trim, lookup(PI, N = 0)), 'count(N = 1)')", {"a": "O'Brien1", "b": "O&#039;Brien1", "c": "O&#039;Briencount(N = 1)"}],
    ["Total count(PI = string(trim, lookup(MIX, N = 0))", {"a": "", "bc": "Total count(PI = Smith &amp; Sons $1,500"}],
    ["a condition of case(): each comparison on its own, whatever stands beside it"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" or 'N/A' <> \"N/A\", yes, no)", "yes"],
    ["case('07030' <= string(substr, lookup(T, N = 128), 0, 7) and string(trim, lookup(PI, N = 0)) != \"O'Brien\", yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" or string(trim, lookup(WAY, N = 100)), yes, no)", {"ac": "yes", "b": "no"}],
    ["case(string(trim, lookup(WAY, N = 100)) or string(trim, lookup(PI, N = 0)) = \"O'Brien\", yes, no)", {"ac": "yes", "b": "no"}],
    ["case(string(trim, lookup(WAY, N = 100)) or \"O'Brien\" = string(trim, lookup(PI, N = 0)) or string(trim, lookup(WAY, N = 100)), yes, no)", {"ac": "yes", "b": "no"}],
    ["case(\"O'Brien\" = string(trim, lookup(PI, N = 0)) or string(trim, lookup(WAY, N = 100)), yes, no)", {"ac": "yes", "b": "no"}],
    ["case(string(trim, lookup(WAY, N = 100)) and string(trim, lookup(PI, N = 0)) = \"O'Brien\", yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and lookup(ST, N = 0) != OR and 1 = 1, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and lookup(ST, N = 0) = OR, yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and string(substr, lookup(WAY, N = 0), 0, 5) = 'Open', yes, no)", {"a": "no", "bc": "yes"}],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and string(substr, lookup(WAY, N = 0), 0, 5) = 'Open ', yes, no)", {"ac": "yes", "b": "no"}],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and 'Open ' = string(substr, lookup(WAY, N = 0), 0, 5), yes, no)", {"ac": "yes", "b": "no"}],
    ["case(string(trim, lookup(WAY, N = 7)) != 'Grant (Phase 2)' and count() > 1, yes, no)", "no"],
    ["case(string(trim, lookup(WAY, N = 7)) = 'Grant (Phase 2)' and count() > 1, yes, no)", "yes"],
    ["case('Smith or Lee' != string(trim, lookup(WAY, N = 4)) and count() > 1, yes, no)", "no"],
    ["case(string(trim, lookup(WAY, N = 7)) and count() > 1, yes, no)", "no"],
    ["case(string(trim, lookup(WAY, N = 7)) != 'x' and count() > 1, yes, no) case(lookup(WAY, N = 7) != 'Grant (Phase 2)' and count() > 1, yes, no)", {"ab": "yes no", "c": "yes yes"}],
    ["words beside it, in a condition"],
    ["count(PI = string(trim, string(replace, lookup(T, N = 121), '/', ' or '))) and count(PI = string(trim, lookup(T, N = 129)))", "6 and 0"],
    ["count(PI = string(trim, lookup(T, N = 129))) and count(PI = string(trim, string(replace, lookup(T, N = 121), '/', ' or ')))", "0 and 6"],
    ["a condition of case(): each comparison on its own, whatever stands beside it"],
    ["case(string(trim, lookup(PI, N = 0)) = string(trim, lookup(WAY, N = 100)) or 1 = 1, yes, no)", "yes"],
    ["case(string(trim, lookup(WAY, N = 100)) and string(trim, lookup(PI, N = 0)) != 'y', yes, no)", {"ac": "no", "b": "yes"}],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and Smith = /^(string(replace, lookup(T, N = 122), '/', '|'))$/, yes, no)", {"a": "no", "bc": "yes"}],
    ["...made a /pattern/, and a typed one that is about codes"],
    ["case(string(trim, lookup(PI, N = 0)) = \"/&#0?39;/\", yes, no)", {"ab": "no", "c": "yes"}],
    ["a condition of case(): each comparison on its own, whatever stands beside it"],
    ["case(string(trim, lookup(PI, N = 0)) != \"O'Brien\" and 'N/A' <> \"N/B\", yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and lookup(ST, N = 0) != OR and 1 = 2, yes, no)", {"ab": "yes", "c": "no"}],
    ["case(string(trim, lookup(PI, N = 3)) = '5\" pipe' and Smith = /^(string(replace, lookup(T, N = 121), '/', '|'))$/, yes, no)", {"a": "no", "bc": "yes"}],
    ["case(WAY = /x or string(trim, lookup(PI, N = 0)) = \"O'Brien\", yes, no)", "yes"],
    ["case(\"a, b\" = string(substr, lookup(T, N = 130), 0, 4) or string(uppercase, lookup(T, N = 0)) >= 'R&D COSTS', yes, no)", "yes"],
    ["a code of a character that the page uses as a mark is no tag"],
    ["action(search, Go, PI = string(concat, '<b>', lookup(PI, N = 0), '</b>'))", {"ab": "<a href=\"#\" class=\"snippet-action\" data-action-name=\"search\" data-action-value=\"PI = &lt;b&gt;O&amp;#039;Brien&lt;/b&gt;\">Go</a>", "c": ""}],
    ["words beside it, in a condition"],
    ["count(PI = string(trim, string(replace, lookup(T, N = 121), '/', ' or '))) and count(PI = string(trim, string(trim, lookup(T, N = 129))))", "6 and 0"],
    ["a name that is a word of the condition, or begins or ends with one"],
    ["case(string(trim, lookup(T, N = 132)) = 'either or', yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 132)) != 'either or' or 1 = 2, yes, no)", "no"],
    ["case('or else' = string(trim, lookup(T, N = 133)), yes, no)", "yes"],
    ["case('Or else' = string(trim, lookup(T, N = 133)) and string(trim, lookup(PI, N = 0)) = \"O'Brien\", yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 134)) = 'empty', yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 134)) != 'empty', yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 134)) = empty, yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 134)) != 'empty' and string(trim, lookup(PI, N = 0)) = \"O'Brien\", yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 135)) = 'and', yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and string(trim, lookup(T, N = 135)) = 'and', yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 135)) != 'and' and string(trim, lookup(PI, N = 0)) = \"O'Brien\", yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and string(trim, lookup(T, N = 137)) = 'OR', yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and string(trim, lookup(T, N = 137)) != 'OR', yes, no)", "no"],
    ["case('OR' = string(trim, lookup(T, N = 137)) and 1 = 1, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 137)) = 'or' and string(trim, lookup(PI, N = 0)) = \"O'Brien\", yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 136)) = '#', yes, no)", "yes"],
    ["string(trim, lookup(T, N = 132)) and string(trim, lookup(T, N = 134)) and string(trim, lookup(T, N = 136))", "either or and empty and #"],
    ["count(T = string(trim, lookup(T, N = 132))) and count(T = string(trim, lookup(T, N = 133)))", "1 and 1"],
    ["words beside it, in a condition"],
    ["case(string(concat, 2, ' or') 1 = 1, yes, no)", {"a": "no", "bc": "yes"}],
    ["case(1 = 1 string(uppercase, 'or 3') = 2, yes, no)", {"a": "no", "bc": "yes"}],
    ["case(1 = 1 string(uppercase, 'and 2') = 2, yes, no)", {"a": "no", "bc": "yes"}],
    ["case(string(concat, 'x and ', lookup(PI, N = 0)) contains 'and' and count() > 1, yes, no)", {"ab": "no", "c": "yes"}],
    ["case(string(concat, 'x and ', lookup(PI, N = 0)) contains 'zz' and count() > 1, yes, no)", "no"],
    ["a /pattern/ about codes beside lookup()"],
    ["case(lookup(PI, N = 0) = \"O'Brien\" and lookup(T, N = 1) != /&#039;/, yes, no)", "yes"],
    ["case(lookup(T, N = 0) = \"R&D costs\" or lookup(PI, N = 3) = /R&amp;D/, yes, no)", "yes"],
    ["case(lookup(PI, N = 0) != /zz/ and lookup(T, N = 1) = /&#039;/, yes, no)", "no"],
    ["case(lookup(T, N = 0) = /R&amp;D/, yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and string(trim, lookup(T, N = 0)) = /R&amp;D/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) != 'x' and lookup(PI, N = 0) = /&#039;/, yes, no)", "yes"],
    ["case(lookup(PI, N = 0) != /&#039;/ and string(trim, lookup(PI, N = 0)) != 'x', yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 0)) = 'x' or lookup(T, N = 0) = /&#?\\w+;/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) != 'x' and lookup(PI, N = 0) = \"O'Brien\", yes, no)", "yes"],
    ["case(lookup(T, N = 0) = /R&amp;D/ and string(trim, lookup(PI, N = 0)) != 'x', yes, no)", "no"],
    ["case(string(substr, lookup(PI, N = 0), 0, 6) != 'x' and lookup(PI, N = 0) = /&#039;/, yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 0)) = 'R&D costs' and string(trim, lookup(PI, N = 1)) != /&amp;/, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 0)) != 'R&D costs' and string(trim, lookup(PI, N = 1)) != /&amp;/, yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 1)) != /&amp;/ and string(trim, lookup(T, N = 0)) = 'R&D costs', yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and string(trim, lookup(PI, N = 1)) != /&#?\\w+;/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = \"O'Brien\" and lookup(PI, N = 1) != /&#039;/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 1)) = 'x' or string(trim, lookup(PI, N = 0)) = \"O'Brien\" or string(trim, lookup(PI, N = 1)) = /&amp;/, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 0)) = /&amp;/ and string(trim, lookup(T, N = 0)) = 'R&D costs' and string(trim, lookup(PI, N = 0)) = /&#039;/, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 138)) = /&amp;D and O/ and string(trim, lookup(T, N = 138)) = 'R&D and Ops', yes, no)", {"ab": "no", "c": "yes"}],
    ["case(string(trim, lookup(T, N = 138)) = /&amp;/ and count() > 1, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 138)) != /&amp;/ and count() > 1, yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 0)) = /&#039;|R&D/, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 139)) = 'a/<b>/c & d', yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 0)) contains /&amp;/, yes, no)", {"ab": "no", "c": "yes"}],
    ["case(string(trim, lookup(T, N = 0)) contains /&amp;/ and count() > 1, yes, no)", {"ab": "no", "c": "yes"}],
    ["case(count() > 1 and string(trim, lookup(T, N = 0)) = /^string(substr, lookup(T, N = 0), 0, 3)/, yes, no)", {"a": "no", "bc": "yes"}],
    ["case(string(trim, lookup(T, N = 138)) = 'R&D and Ops' and string(trim, lookup(T, N = 138)) = /&amp;D/ and string(trim, lookup(PI, N = 1)) != /&amp;/, yes, no)", "yes"],
    ["case(lookup(T, N = 0) = 'R&D costs' and string(trim, lookup(T, N = 0)) = /&amp;/, yes, no)", "yes"],
    ["case(string(substr, lookup(PI, N = 0), 0, 6) != 'x' and lookup(PI, N = 0) != /&#039;/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = /&#039;/ and string(trim, lookup(T, N = 0)) != 'x', yes, no)", "yes"],
    ["a /pattern/ in quotes, a blank beside a text without them"],
    ["case(string(trim, lookup(PI, N = 0)) = '/Br/' and 1 = 1, yes, no)", {"ab": "no", "c": "yes"}],
    ["case(string(trim, lookup(PI, N = 0)) != '/Br/' and 1 = 1, yes, no)", {"ab": "yes", "c": "no"}],
    ["case(string(trim, lookup(PI, N = 0)) = \"/^o'/i\", yes, no)", {"ab": "no", "c": "yes"}],
    ["case(string(trim, lookup(PI, N = 1)) = '/^Smi/' and 1 = 1, yes, no)", {"ab": "no", "c": "yes"}],
    ["case(string(trim, lookup(T, N = 0)) = '/cost/' and 1 = 1, yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 0)) contains '/Br/' and 1 = 1, yes, no)", "no"],
    ["case(O'Brien = string(concat, lookup(PI, N = 0), ' ') and 1 = 1, yes, no)", {"ab": "no", "c": "yes"}],
    ["case(string(concat, lookup(PI, N = 0), ' ') = O'Brien and 1 = 1, yes, no)", {"ab": "no", "c": "yes"}],
    ["case(string(concat, lookup(PI, N = 0), ' ') = 'O\\'Brien' and 1 = 1, yes, no)", "no"],
    ["a number right behind a # or a /"],
    ["case(1 = 1, Award #string(concat, calc(count() * 1000), ' (', lookup(ST, N = 0), ')'), none)", "Award #48000 (Open)"],
    ["case(1 = 1, Awards/string(concat, calc(count() * 1000), ', ', lookup(PI, N = 1)), none)", "Awards/48000, Smith"],
    ["a piece of a code in a /pattern/"],
    ["case(string(trim, lookup(PI, N = 0)) = /039;/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = /#039;/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) = /#039/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 0)) != /.#039./, yes, no)", "no"],
    ["string(regex_replace, lookup(PI, N = 0), '#039.', '')", {"a": "O&amp;Brien", "bc": "O&Brien"}],
    ["case(string(trim, lookup(PI, N = 0)) != /039;/, yes, no)", "no"],
    ["case(string(trim, lookup(PI, N = 3)) = /quot;/, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 1)) = /lt;/, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 2)) = /&gt;|GT;/, yes, no)", "yes"],
    ["case(string(trim, lookup(T, N = 0)) = /amp;/, yes, no)", "yes"],
    ["case(string(trim, lookup(PI, N = 1)) = /039;/, yes, no)", "no"],
    ["case(string(trim, lookup(T, N = 0)) = /^Smith|Lt;$/, yes, no)", "no"]]};
  var SOK = {"texts": [
    ["chain(Go, string(concat, 'subtitle|By ', lookup(PI, N = 0)))", "subtitle|By O&#039;Brien"],
    ["chain(Go, string(concat, 'addnote|5|', lookup(PI, N = 0)))", "addnote|5|O&#039;Brien"],
    ["chain(Go, string(concat, 'group_by|', lookup(ST, N = 0)))", "group_by|Open"],
    ["chain(Go, subtitle|By string(trim, lookup(PI, N = 0)))", "subtitle|By O&#039;Brien"],
    ["chain(Go, group_by|string(trim, lookup(ST, N = 0)))", "group_by|Open"],
    ["chain(Go, copy_template|string(trim, lookup(T, N = 0)))", "copy_template|R&amp;D costs"],
    ["action(trigger, Go, string(concat, 'subtitle|By ', lookup(PI, N = 0)))", "subtitle|By O&#039;Brien"],
    ["action(trigger, Go, string(concat, 'prompt|who|', lookup(ST, N = 0)))", "prompt|who|Open"],
    ["action(infobox, Open, raw|By string(trim, lookup(MIX, N = 0)) in 2025)", "raw|By Smith &amp; Sons $1500 in 2025"],
    ["action(infobox, Open, raw|By string(trim, lookup(PI, N = 0)))", "raw|By O&#039;Brien"],
    ["action(infobox, Open, jsontable|[{\"A\": \"string(trim, lookup(ST, N = 0))\"}])", "jsontable|[{\"A\": \"string(trim, lookup(ST, N = 0))\"}]"],
    ["chain(Go, prompt|who|string(trim, lookup(ST, N = 0)))", "prompt|who|Open"],
    ["chain(Go, subtitle|By string(trim, lookup(MIX, N = 0)) in 2025)", "subtitle|By Smith &amp; Sons $1500 in 2025"],
    ["action(infobox, Open, raw|string(concat, lookup(T, N = 5), ' and 1234'))", "raw|Plain title and 1234"],
    ["chain(Go, search|string(trim, lookup(T, N = 0)))", "search|'R&D costs'"],
    ["chain(Go, 'search|PI = string(trim, lookup(PI, N = 0))')", "search|PI = string(trim, lookup(PI, N = 0))"],
    ["chain(Go, prompt|who|string(trim, lookup(PI, N = 0)))", "prompt|who|O'Brien"],
    ["action(trigger, Go, subtitle|string(trim, lookup(T, N = 2)))", "subtitle|&lt;b&gt;x&lt;/b&gt; &amp; y"],
    ["action(trigger, Go, group_by|string(trim, lookup(ST, N = 0)))", "group_by|open"],
    ["chain(Go, subtitle|string(trim, lookup(T, N = 2)))", "subtitle|&lt;b&gt;x&lt;/b&gt; &amp; y"],
    ["layout_switch(A|subtitle|string(trim, lookup(T, N = 2)), B|subtitle|)", {"a": "subtitle|&lt;b&gt;x&lt;/b&gt; &amp; y", "b": ""}]],
  "answers": ["x", "abc"], "asked": [
    ["chain(Go, subtitle|string(concat, data(prompt2), lookup(T, N = 2)))", "subtitle|abc&lt;b&gt;x&lt;/b&gt; &amp; y"],
    ["chain(Go, subtitle|string(trim, lookup(T, N = 2) data(prompt2)))", "subtitle|&lt;b&gt;x&lt;/b&gt; &amp; y abc"],
    ["chain(Go, byline|string(trim, lookup(T, N = 2) data(prompt2)))", "byline|&lt;b&gt;x&lt;/b&gt; &amp; y abc"],
    ["action(trigger, Go, subtitle|string(trim, lookup(T, N = 2) data(prompt2)))", "subtitle|&lt;b&gt;x&lt;/b&gt; &amp; y abc"],
    ["layout_switch(A|subtitle|string(concat, data(prompt2), lookup(T, N = 2)), B|subtitle|)", {"a": "subtitle|abc&lt;b&gt;x&lt;/b&gt; &amp; y", "b": ""}],
    ["action(infobox, Open, raw|string(trim, lookup(T, N = 2) data(prompt2)))", {"a": "raw|&amp;lt;b&amp;gt;x&amp;lt;/b&amp;gt; &amp;amp; y abc", "b": "raw|&lt;b&gt;x&lt;/b&gt; &amp; y abc"}],
    ["string(trim, lookup(T, N = 2) data(prompt2))", {"a": "&amp;lt;b&amp;gt;x&amp;lt;/b&amp;gt; &amp;amp; y abc", "b": "&lt;b&gt;x&lt;/b&gt; &amp; y abc"}]]};
  S.textstrings = async function () {
    var ed = G('snippetEditor'), out = $('#reportSnippetOutput'), cols = Object.keys(SOC.rows[0]), rows = SOC.rows.concat(SOR.more.map(function (r) { var o = {}; cols.forEach(function (c) { o[c] = ''; }); o.N = r[0]; o.T = r[1]; o.PI = 'x' + r[0]; o.ST = 'q'; return o; }));
    var all = function (rs) { return rs.map(function (r) { var m = new Map(); cols.forEach(function (c) { m.set(c, r[c]); }); return m; }); }, maps = all(SOC.rows), more = all(rows), reg = G('_chainRegistry'), ibx = G('_infoboxContentRegistry');
    var raw = async function (e, t) { if (e === 'b') return G('resolveInfoboxSnippet')(t, more, cols).html; ed.setValue(t); out.empty(); await G('renderReportSnippet')(more, true); return out.html(); };
    var kept = async function (e, t) {
      var h = await raw(e, t), d = $('<div>').html(h), l = d.find('.snippet-action').first(), k = l.attr('data-action-name'), v = l.attr('data-action-value'), o = d.find('[data-ls-trigger]').first();
      return k === 'chain' ? (reg[v] || []).join(' ; ') : k === 'infobox' ? (ibx[v] || {}).mode + '|' + (ibx[v] || {}).snippet : l.length ? v : o.length ? o.attr('data-ls-trigger') : h;
    };
    var each = async function (tag, texts, read) {
      var head = '', c = 0; for (var x of texts) for (var e of ['a', 'b']) {
        if (x.length === 1) { head = x[0] + ': '; continue; } var w = typeof x[1] === 'string' ? x[1] : x[1][Object.keys(x[1]).filter(function (k) { return k.indexOf(e) !== -1; })[0]]; if (w === undefined) continue;
        var g = String(await read(e, x[0])).replace(/\r/g, ''); c++; rec(tag + '-' + e + ' ' + head + x[0], g === w, J1(g) + (g === w ? '' : ' wanted ' + J1(w)));
      }
      return c;
    };
    var n = await condTable(SOC, 'SOC'); rec('SOC-all', n > 225, n + ' prints');
    G('allResolvedPrompts = ' + JSON.stringify(SOC.answers));
    try {
      n = await condTable({ rows: SOC.rows, texts: SOC.asked }, 'SOD'); rec('SOD-all', n > 8, n + ' prints'); n = 0;
      for (var x of SOA) for (var e of ['a', 'b']) {
        var h; if (e === 'a') { ed.setValue(x[0]); out.empty(); await G('renderReportSnippet')(maps, true); h = out.html(); } else h = G('resolveInfoboxSnippet')(x[0], maps, cols).html;
        var i = $('<div>').html(h).find('i')[0], has = i ? Array.prototype.map.call(i.attributes, function (a) { return a.name; }).join(' ') : 'no tag', says = i ? i.getAttribute('title') : null; n++;
        rec('SOA-' + e + ' ' + x[0], has === 'title' && (x.length === 1 || says === x[1]) && !/[\x02\uFDD0-\uFDEF]/.test(h), J1([has, says, h]));
      }
      rec('SOA-all', n >= 20, n + ' prints');
      n = await each('SOR', SOR.texts, raw); rec('SOR-all', n > 180, n + ' prints'); n = await each('SOK', SOK.texts, kept); rec('SOK-all', n > 40, n + ' kept');
      G('allResolvedPrompts = ' + JSON.stringify(SOK.answers)); n = await each('SOK', SOK.asked, kept); rec('SOK-asked-all', n > 12, n + ' kept');
    } finally { G('allResolvedPrompts = []'); ed.setValue(''); }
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
  // ---- (2026-12-28, lastquote) the texts of commands, as the search box and a pivot's filters read them: a real click on each, what stands in the box then, how many rows are left
  function cmdEl(id, how) { var e = document.getElementById(id); return !e ? null : how === 'a' ? e.querySelector('.snippet-action') : how === 't' ? e.querySelector('.pnb-toggle-btn') : how === 'l' ? e.querySelectorAll('.pnb-ls-opt')[1] : Array.prototype.filter.call(e.querySelectorAll('button'), function (b) { return /^Mine/.test(b.textContent.trim()); })[0]; }
  function cmdState(id, how) { var e = document.getElementById(id), b = cmdEl(id, how); return how === 't' ? (e.querySelector('.pnb-toggle') || e).getAttribute('data-ts-on') : how === 'l' ? (e.querySelector('.pnb-layout-switch') || e).getAttribute('data-ls-selected') : how === 's' && b ? b.getAttribute('aria-pressed') : null; }
  S.textcmds = async function () {
    var left = function () { return document.querySelectorAll('#resultsTable tbody tr:not(.search-hidden)').length; }, said = function (id, how) { return [String($('#tableSearch').val()), left(), cmdState(id, how)]; };
    async function click(id, how, want) {   // (waits for what is wanted, and a little more, or two seconds)
      var a = cmdEl(id, how); if (!a) return ['nothing to click: ' + ((document.getElementById(id) || {}).textContent || '').slice(0, 120)];
      clickEl(a); await until(function () { var s = said(id, how); return (want[0] === undefined || s[0] === want[0]) && (want[1] === null || s[1] === want[1]) && (want[2] === undefined || s[2] === want[2]) && !G('_chainInProgress') && !G('_pnbMotion') && !G('_pnbHold'); }, 1400); await sleep(100); return said(id, how);
    }
    var ok = function (g, w) { return g[0] === w[0] && (w[1] === null || g[1] === w[1]) && (w[2] === undefined || g[2] === w[2]); }, L = window.__CMDS;
    await until(function () { return document.getElementById('az'); }, 9000); await sleep(500);
    for (var i = 0; i < L.length; i++) {
      var x = L[i], w = [x[3], x[4], x[5]], g = await click('c' + i, x[2], w); rec('CM ' + x[0], ok(g, w), J1(g) + (ok(g, w) ? '' : ' wanted ' + J1(w)));
      if (x[9]) { var nm = document.getElementById('c' + i).textContent.replace(/\s+/g, ' '); rec('CM ' + x[0] + ', the name on it', nm.indexOf(x[9]) !== -1 && !/&|#0|lookup/.test(nm), J1(nm)); }
      if (x[7] !== undefined) { w = [x[6], x[7], x[8]]; g = await click('c' + i, x[2], w); rec('CM ' + x[0] + ', and back', ok(g, w), J1(g) + (ok(g, w) ? '' : ' wanted ' + J1(w))); }
      if ($('#tableSearch').val()) { $('#tableSearch').val('').trigger('input'); JR.runTableSearch(); await until(function () { return left() === 36; }, 1500); await sleep(200); }
    }
    // a condition typed by hand as the command writes it: its toggle is on, the one of another name is not
    var k = L.map(function (x) { return x[0]; }).indexOf('toggle: filter|, which undoes itself'), sm = L.map(function (x) { return x[0]; }).indexOf('toggle stays: Smith');
    $('#tableSearch').val('TITLE = "O\'Brien" and AMOUNT > 5').trigger('input'); JR.runTableSearch(); await sleep(900); var on = [cmdState('c' + k, 't'), cmdState('c' + sm, 't'), left()]; rec('CM toggle: typed by hand it is on too', J1(on) === J1(['1', '0', 5]), J1(on));
    $('#tableSearch').val('').trigger('input'); JR.runTableSearch(); await sleep(400);
    // ...and so is one that a preset, a link or a kept view has from before, \"Smith\" as the step had it: it is on, one click takes it out
    for (i = 0; i < L.length; i++) {
      x = L[i]; if (!x[10]) continue; $('#tableSearch').val(x[10]).trigger('input'); JR.runTableSearch(); await until(function () { return left() === x[4] && cmdState('c' + i, x[2]) === x[5]; }, 1500);
      var k0 = said('c' + i, x[2]), k1 = await click('c' + i, x[2], [x[6], x[7], x[8]]); rec('CM ' + x[0] + ', kept from before', J1([k0, k1]) === J1([[x[10], x[4], x[5]], [x[6], x[7], x[8]]]), J1([k0, k1]));
      if ($('#tableSearch').val()) { $('#tableSearch').val('').trigger('input'); JR.runTableSearch(); await sleep(400); }
    }
    // ...and a snapshot of then beside the rows of now: the same filter. Another one is not
    if (!document.getElementById('snapSearchWarning')) $('body').append('<div id="snapSearchWarning"></div>');
    var snap = function (was, now) {
      $('#tableSearch').val(now); window.__SN = { kind: 'local', meta: { searchTerm: was } }; G('_updateUnifiedSearchWarning(window.__SN)'); var e = document.getElementById('snapSearchWarning'), p = G('_renderContextPairRows')({ searchTerm: was }, { searchTerm: now });
      return [e.style.display === 'none' || !e.textContent ? 'same' : 'differs', /\u2260/.test($('<div>').html(p.gridHtml).text()) ? 'differs' : 'same'].join();
    };
    var sn = [snap('TITLE = \\"Smith\\"', 'TITLE = "Smith"'), snap('TITLE = "Smith"', 'TITLE = "Smith"'), snap('TITLE = \\"Smith\\"', 'TITLE = "Lee"')]; rec('CM a snapshot kept from before', J1(sn) === J1(['same,same', 'same,same', 'differs,differs']), J1(sn));
    $('#tableSearch').val('').trigger('input'); JR.runTableSearch(); await sleep(400);
    // the subtitle and an info box: another engine keeps their steps
    var sub = document.querySelector('#mainReportSubtitle .snippet-action'); if (sub) clickEl(sub); await until(function () { return left() === 6; }, 2000); await sleep(120); g = said('c0', 'a'); rec('CM a chain in the subtitle', g[0] === 'TITLE = "O\'Brien"' && g[1] === 6, J1(g));
    $('#tableSearch').val('').trigger('input'); JR.runTableSearch(); await sleep(400);
    var bx = document.querySelector('#cbox .snippet-action'); if (bx) clickEl(bx); await until(function () { return document.querySelector('.infobox-overlay .infobox-body .snippet-action'); }, 4000); var ib = document.querySelector('.infobox-overlay .infobox-body .snippet-action'); if (ib) clickEl(ib);
    await until(function () { return left() === 6; }, 2000); await sleep(120); g = said('c0', 'a'); rec('CM a chain in an info box', g[0] === 'TITLE = "O\'Brien"' && g[1] === 6, J1(g) + (ib ? '' : ' no link in the box'));
    $('#tableSearch').val(''); JR.runTableSearch();
  };
  S.textpvcmds = async function () {
    var L = window.__CMDS, T = function () { return document.getElementById('pivotResultTable'); };
    var read = function () { return !T() || !$('#pivot-output-container').is(':visible') ? 'no pivot' : Array.prototype.map.call(T().querySelectorAll('tbody tr'), function (r) { return Array.prototype.map.call(r.cells, function (c) { return c.textContent.replace(/\s+/g, ' ').trim(); }); }).filter(function (r) { return /^(?:Rome|New York)/.test(r[0]); }).map(function (r) { return [r[0]].concat(r.slice(1).map(function (v) { return v.replace(/[$,]/g, '').replace(/\.00$/, '') || '0'; }).map(function (v) { return v === '-' ? '0' : v; })).join(' '); }).join(', '); };
    var flt = function () { return ((G('currentPivotSettings') || {}).aggFilters || []); };
    async function out() { if ($('#pivot-output-container').is(':visible')) { $('#exitPivotModeBtn').click(); await until(function () { return !$('#pivot-output-container').is(':visible'); }, 2000); await sleep(200); } }
    async function draw(el) { if (T()) T().remove(); clickEl(el); await until(function () { return read() !== 'no pivot' && read() !== ''; }, 5000); await until(function () { return !G('_pnbMotion') && !G('_pnbHold') && !G('_chainInProgress'); }, 2500); await sleep(250); }
    await until(function () { return document.getElementById('az'); }, 9000); await sleep(500);
    for (var i = 0; i < L.length; i++) {
      var x = L[i], el = cmdEl('c' + i, x[2]); if (!el) { rec('PC ' + x[0], false, 'nothing to click: ' + document.getElementById('c' + i).textContent.slice(0, 200)); continue; }
      await until(function () { return cmdState('c' + i, x[2]) !== '1'; }, 2500); await draw(el); var g = [flt(), read(), x[5] === undefined ? undefined : cmdState('c' + i, x[2])], w = [x[3], x[4], x[5]]; rec('PC ' + x[0], J1(g) === J1(w), J1(g) + (J1(g) === J1(w) ? '' : ' wanted ' + J1(w)));
      await out();
    }
    var sub = document.querySelector('#mainReportSubtitle .snippet-action'); if (sub) await draw(sub); rec('PC a link in the subtitle', J1([flt(), read()]) === J1([['TITLE = "O\'Brien"'], 'New York 0, Rome 6']), J1([flt(), read()])); await out();
    // a pivot kept from before this change has its filter as it was typed, \"Closed\": it is the one of its position still, and the command that Update Snippet writes over
    var ki = L.map(function (x) { return x[0]; }).indexOf('a layout, values in "..."'); await draw(cmdEl('c' + ki, 'l')); window.__RAW = 'STATUS = \\"Closed\\"'; G('currentPivotSettings.aggFilters = [window.__RAW]'); G('penumbraSyncActiveLayout')(); await sleep(250);
    window.__CALLS = G('penumbraListPivotActionCalls')(L[ki][1]); g = [cmdState('c' + ki, 'l'), window.__CALLS.length, G('_pivotCallMatchingCurrentView(window.__CALLS)')]; rec('PC a layout, values in "...", kept from before', J1(g) === J1(['1', 2, 1]), J1(g)); await out();
    // the builder's own Filter cell, and what its Snippet button copies: the text as it was typed there
    var clip = null; try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function (t) { clip = t; return Promise.resolve(); } } }); } catch (e) { clip = 'no clipboard: ' + e.message; }
    await draw(cmdEl('c' + L.map(function (x) { return x[0]; }).indexOf('stays: Smith'), 'a'));
    var cell = document.querySelector('#pivot-agg-table-body .pat-cell-flt'); if (cell) clickEl(cell); await sleep(60); var inp = cell && cell.querySelector('input'); if (inp) { inp.value = "TITLE = 'O\\'Brien'"; $(inp).trigger('blur'); } await sleep(60);
    $('#copyPivotSnippetBtn').click(); await sleep(100); rec('PC the builder copies a filter as it was typed', /\|TITLE = \\'O\\\\'Brien\\''$/.test(String(clip)), String(clip));
    document.getElementById('pivotResultTable').remove(); $('#generatePivotBtn').click(); await until(function () { return read() !== 'no pivot' && read() !== ''; }, 5000); await sleep(250); rec("PC the builder's own Filter cell", J1([flt(), read()]) === J1([['TITLE = "O\'Brien"'], 'New York 0, Rome 6']), J1([flt(), read()]) + (inp ? '' : ' no cell to type in'));
    // the editor loads a command into the builder as it stands there: a prompt in it has no answer yet, and its text is the one the prompt is known by
    var pr = "TITLE = '[PROMPT;type=text;name=\"it\\'s\";forcedefault=O'Brien]'"; document.querySelector('#pivot-agg-table-body tr').setAttribute('data-agg-filter', pr); var f = G('getAggregationFilters')(); rec('PC a prompt without an answer stays as it is', f && f[0] === pr, J1(f)); await out();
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
  // ---- linknum (2026-12-28): a number that somebody typed stays as typed in a link and in string(), one that a call worked out keeps its comma. LN is a list as CQ is, over its own rows; a link
  // reads {what it does|its words}: a chain by its steps, an info box by its text or address, a slideshow by title / subtitle / pages / seconds. %y is this year. LNF: calls over 1,200 rows. What
  // each prints is what it prints as the words of a link, alone and among others, and in a subtitle in string() (not a cell's, a date's or data(): these print otherwise in there, as they
  // always did). t_mailsum.php holds the mail to both lists.
  var LN = {"rows": [{"WHO": "Smith", "AMT": "$1500.00", "QTY": "1000", "DUE": "2025", "PAY": "$1500", "ALN": "93.866", "REF": "\ufdd01234 a", "MIX": "Smith &amp; Sons $1500"}, {"WHO": "Lee", "AMT": "$2500.50", "QTY": "1234", "DUE": "2025", "PAY": "1500.5", "ALN": "93.310", "REF": "\ufdd01234 b", "MIX": "Dean&#039;s fund $2500.50 in 2025"}, {"WHO": "Smith", "AMT": "$10.00", "QTY": "1", "DUE": "2026", "PAY": "9", "ALN": "12.500", "REF": "1234 c", "MIX": "x"}], "texts": [
    ["a number that somebody typed, in the words of a link and in what it does"],
    ["action(search, 'FY 2025', \"DUE = 2025\")", {"ab": "{search DUE = 2025|FY 2025}"}],
    ["action(search, FY 2025, DUE = 2025)", {"ab": "{search DUE = 2025|FY 2025}"}],
    ["action(search, '1234.50, 07030, -1500 and 2025-07-01', \"QTY > 1234.50 and DUE contains 2025-07-01\")", {"ab": "{search QTY > 1234.50 and DUE contains 2025-07-01|1234.50, 07030, -1500 and 2025-07-01}"}],
    ["action(trigger, 'FY 2025', \"filter|DUE = 2025\")", {"ab": "{trigger filter|due = 2025|FY 2025}"}],
    ["action(trigger, 'Year 2025', 'prompt|YEAR|2025')", {"ab": "{trigger prompt|YEAR|2025|Year 2025}"}],
    ["action(feedback, 'FY 2025', 'Idea 2025')", {"ab": "{feedback Idea 2025|FY 2025}"}],
    ["action(infobox, 'FY 2025', 'https://x.y/r?fy=2025&n=1234')", {"ab": "{infobox https://x.y/r?fy=2025&n=1234|FY 2025}"}],
    ["action(infobox, 'FY 2025', 'raw|In 2025: 1234 rows')", {"ab": "{infobox In 2025: 1234 rows|FY 2025}"}],
    ["action(infobox, 'FY 2025', 'tile|1234|2025')", {"ab": "{infobox 1234|2025|FY 2025}"}],
    ["action(infobox, 'FY 2025', 'dict|`2025`')", {"ab": "{off |FY 2025}"}],
    ["chain('FY 2025', \"search|DUE = 2025\", 'subtitle|FY 2025')", {"ab": "{chain search|DUE = 2025 > subtitle|FY 2025|FY 2025}"}],
    ["action(trigger, fullscreen, 'FY 2025', 'Title 2025', 'Sub 2026', false, true, all, 30)", {"a": "{fullscreen Title 2025 / Sub 2026 / all / 30|FY 2025}"}],
    ["a number that a call works out keeps its comma in the words"],
    ["action(search, 'sum(QTY) in 2025', x)", {"ab": "{search x|2,235 in 2025}"}],
    ["action(search, sum(QTY), x)", {"ab": "{search x|2,235}"}],
    ["action(search, 'calc(0 - sum(QTY)) of 5000 in sum(QTY)', x)", {"ab": "{search x|-2,235 of 5000 in 2,235}"}],
    ["action(search, 'sum(QTY) sum(QTY) sum(QTY) sum(QTY) sum(QTY) sum(QTY) in 2025', x)", {"ab": "{search x|2,235 2,235 2,235 2,235 2,235 2,235 in 2025}"}],
    ["action(trigger, 'sum(QTY) in 2025', 'sort|QTY')", {"ab": "{trigger sort|qty|2,235 in 2025}"}],
    ["action(trigger, sum(QTY), 'sort|QTY')", {"ab": "{trigger sort|qty|2,235}"}],
    ["action(feedback, 'sum(QTY) in 2025', x)", {"ab": "{feedback x|2,235 in 2025}"}],
    ["action(feedback, sum(QTY), x)", {"ab": "{feedback x|2,235}"}],
    ["action(infobox, 'sum(QTY) in 2025', 'raw|x')", {"ab": "{infobox x|2,235 in 2025}"}],
    ["action(infobox, sum(QTY), 'raw|x')", {"ab": "{infobox x|2,235}"}],
    ["chain('sum(QTY) in 2025', 'sort|QTY')", {"ab": "{chain sort|QTY|2,235 in 2025}"}],
    ["chain(sum(QTY), 'sort|QTY')", {"ab": "{chain sort|QTY|2,235}"}],
    ["action(trigger, fullscreen, sum(QTY), x)", {"a": "{fullscreen x / / all / 10|2,235}"}],
    ["action(search, case(1 = 1, sum(QTY), 2025), x)", {"ab": "{search x|2,235}"}],
    ["action(search, case(1 = 2, 1, sum(QTY)), x)", {"ab": "{search x|2,235}"}],
    ["action(search, case(1 = 1, 2025, 1), x)", {"ab": "{search x|2025}"}],
    ["action(search, case(1 = 2, 1, 2025), x)", {"ab": "{search x|2025}"}],
    ["action(search, 'case(1 = 1, sum(QTY), 1) in 2025', x)", {"ab": "{search x|2,235 in 2025}"}],
    ["action(infobox, case(1 = 1, sum(QTY), 2025), 'raw|x')", {"ab": "{infobox x|2,235}"}],
    ["action(search, case(1 = 1, case(1 = 1, sum(QTY) and 2025, x), y), x)", {"ab": "{search x|2,235 and 2025}"}],
    ["action(search, 'web(sum(QTY)) and noweb(sum(QTY)) in 2025', x)", {"ab": "{search x|2,235 and 2,235 in 2025}"}],
    ["action(search, round(sum(QTY), 0), x)", {"ab": "{search x|2,235}"}],
    ["action(search, 'fixed(sum(QTY), 2) in 2025', x)", {"ab": "{search x|2,235.00 in 2025}"}],
    ["action(search, 'progress_bar(3, 10) in 2025', x)", {"ab": "{search x|30% in 2025}"}],
    ["action(infobox, string(concat, sum(QTY), ' in 2025'), 'raw|x')", {"ab": "{infobox x|2,235 in 2025}"}],
    ["action(infobox, string(concat, 'So ', string(concat, sum(QTY), ' in ', 2025)), 'raw|x')", {"ab": "{infobox x|So 2,235 in 2025}"}],
    ["...one that lookup() or mode() finds in a cell stays as the cell has it; some links in Custom Code print an amount with a comma, as they did"],
    ["action(search, lookup(DUE, WHO = Lee), x)", {"ab": "{search x|2025}"}],
    ["action(search, 'FY mode(DUE)', x)", {"ab": "{search x|FY 2025}"}],
    ["action(search, 'lookup(AMT, WHO = Lee) in 2025', x)", {"ab": "{search x|$2500.50 in 2025}"}],
    ["action(infobox, lookup(DUE, WHO = Lee), 'raw|x')", {"ab": "{infobox x|2025}"}],
    ["action(infobox, mode(DUE), 'raw|x')", {"ab": "{infobox x|2025}"}],
    ["action(infobox, lookup(ALN, WHO = Lee), 'raw|x')", {"ab": "{infobox x|93.310}"}],
    ["action(infobox, lookup(AMT, WHO = Lee), 'raw|x')", {"a": "{infobox x|$2,500.5}", "b": "{infobox x|$2500.50}"}],
    ["action(feedback, lookup(AMT, WHO = Lee), x)", {"a": "{feedback x|$2,500.5}", "b": "{feedback x|$2500.50}"}],
    ["a cell with a code and an amount in it, Smith &amp; Sons $1500: a call that reads it finds it, and a link has it as people see it (lastquote)"],
    ["count(MIX = lookup(MIX, WHO = Smith))", "1"],
    ["count(QTY > 1 and MIX = lookup(MIX, WHO = Lee))", "1"],
    ["sum(QTY, MIX = lookup(MIX, WHO = Lee))", "1,234"],
    ["lookup(DUE, MIX = lookup(MIX, WHO = Lee))", "2025"],
    ["count(MIX = mode(MIX, WHO = Lee))", "1"],
    ["count(MIX = case(1 = 1, lookup(MIX, WHO = Lee), no))", "1"],
    ["case(lookup(MIX, WHO = Smith) = 'Smith & Sons $1500', yes, no)", "yes"],
    ["case(lookup(MIX, WHO = Lee) = \"Dean's fund $2500.50 in 2025\", yes, no)", "yes"],
    ["case(lookup(MIX, WHO = Smith) = 'Smith &amp; Sons $1500', yes, no)", "yes"],
    ["case(lookup(MIX, WHO = Smith) = string(trim, lookup(MIX, WHO = Smith)), yes, no)", "yes"],
    ["action(search, lookup(MIX, WHO = Lee), x)", {"ab": "{search x|Dean's fund $2500.50 in 2025}"}],
    ["chain(lookup(MIX, WHO = Lee), 'sort|QTY')", {"ab": "{chain sort|QTY|Dean's fund $2500.50 in 2025}"}],
    ["action(feedback, lookup(MIX, WHO = Lee), x)", {"a": "{feedback x|Dean's fund $2,500.5 in 2025}", "b": "{feedback x|Dean's fund $2500.50 in 2025}"}],
    ["action(feedback, Send, lookup(MIX, WHO = Lee))", {"a": "{feedback Dean's fund $2,500.5 in 2025|Send}", "b": "{feedback Dean's fund $2500.50 in 2025|Send}"}],
    ["action(infobox, lookup(MIX, WHO = Lee), 'raw|x')", {"a": "{infobox x|Dean's fund $2,500.5 in 2025}", "b": "{infobox x|Dean's fund $2500.50 in 2025}"}],
    ["action(trigger, fullscreen, lookup(MIX, WHO = Lee), 'See lookup(MIX, WHO = Lee)')", {"a": "{fullscreen See Dean's fund $2,500.5 in 2025 / / all / 10|Dean's fund $2,500.5 in 2025}"}],
    ["action(search, Open, MIX = lookup(MIX, WHO = Lee))", {"ab": "{search MIX = \"Dean's fund $2500.50 in 2025\"|Open}"}],
    ["action(trigger, Open, filter|MIX = lookup(MIX, WHO = Lee))", {"ab": "{trigger filter|mix = 'dean\\'s fund $2500.50 in 2025'|Open}"}],
    ["chain(Open, filter|MIX = lookup(MIX, WHO = Lee))", {"ab": "{chain filter|MIX = 'Dean\\'s fund $2500.50 in 2025'|Open}"}],
    ["action(trigger, Ask, prompt|WHO|lookup(MIX, WHO = Lee))", {"ab": "{trigger prompt|WHO|Dean's fund $2500.50 in 2025|Ask}"}],
    ["string(concat, lookup(MIX, WHO = Lee), ' and 2026')", {"a": "Dean's fund $2500.50 in 2025 and 2026", "bc": "Dean's fund $2,500.5 in 2025 and 2026"}],
    ["what a link does gets the number itself"],
    ["action(search, Over, 'QTY > sum(QTY)')", {"ab": "{search QTY > 2235|Over}"}],
    ["action(trigger, Over, 'filter|QTY > sum(QTY)')", {"ab": "{trigger filter|qty > 2235|Over}"}],
    ["action(infobox, Open, 'https://x.y/r?n=sum(QTY)')", {"ab": "{infobox https://x.y/r?n=2235|Open}"}],
    ["action(search, Over, string(concat, 'QTY > ', sum(QTY)))", {"ab": "{search QTY > 2235|Over}"}],
    ["...and a text for people in there keeps the comma in Custom Code, as it had it"],
    ["action(feedback, Send, 'sum(QTY) in 2025')", {"a": "{feedback 2,235 in 2025|Send}", "b": "{feedback 2235 in 2025|Send}"}],
    ["action(feedback, Send, sum(QTY))", {"a": "{feedback 2,235|Send}", "b": "{feedback 2235|Send}"}],
    ["action(trigger, Say, 'subtitle|sum(QTY) in 2025')", {"a": "{trigger subtitle|2,235 in 2025|Say}", "b": "{trigger subtitle|2235 in 2025|Say}"}],
    ["action(trigger, Say, 'byline|sum(QTY) in 2025')", {"a": "{trigger byline|2,235 in 2025|Say}", "b": "{trigger byline|2235 in 2025|Say}"}],
    ["action(trigger, Copy, 'copy_template|sum(QTY) in 2025')", {"a": "{trigger copy_template|2,235 in 2025|Copy}", "b": "{trigger copy_template|2235 in 2025|Copy}"}],
    ["action(trigger, Note, 'addnote|sum(QTY)|sum(QTY) in 2025')", {"a": "{trigger addnote|2235|2,235 in 2025|Note}", "b": "{trigger addnote|2235|2235 in 2025|Note}"}],
    ["action(trigger, Save, 'snapshot_create|sum(QTY) in 2025')", {"a": "{trigger snapshot_create|2,235 in 2025|Save}", "b": "{trigger snapshot_create|2235 in 2025|Save}"}],
    ["action(trigger, Save, 'snapshot_create_server|sum(QTY) in 2025|for sum(QTY)')", {"a": "{trigger snapshot_create_server|2,235 in 2025|for 2,235|Save}", "b": "{trigger snapshot_create_server|2235 in 2025|for 2235|Save}"}],
    ["action(feedback, Send, 'sum(QTY)|Is it [sum(QTY)] or [sum(QTY), 2025]*|Why [sum(QTY), no]')", {"a": "{feedback 2,235|Is it [2,235] or [2235, 2025]*|Why [2235, no]|Send}", "b": "{feedback 2235|Is it [2235] or [2235, 2025]*|Why [2235, no]|Send}"}],
    ["action(feedback, Send, 'Bug|Why [sum(QTY), no]; Type [sum(QTY)]|Is it')", {"a": "{feedback Bug|Why [2235, no]; Type [2,235]|Is it|Send}", "b": "{feedback Bug|Why [2235, no]; Type [2235]|Is it|Send}"}],
    ["action(feedback, Send, 'Bug|Why; Type [sum(QTY)]|Is it')", {"a": "{feedback Bug|Why; Type [2,235]|Is it|Send}", "b": "{feedback Bug|Why; Type [2235]|Is it|Send}"}],
    ["action(trigger, Say, case(1 = 1, 'subtitle|sum(QTY) in 2025', x))", {"a": "{trigger subtitle|2,235 in 2025|Say}"}],
    ["action(trigger, Say, string(concat, 'subtitle|', sum(QTY), ' in ', 2025))", {"a": "{trigger subtitle|2,235 in 2025|Say}", "b": "{trigger subtitle|2235 in 2025|Say}"}],
    ["action(feedback, Send, \"Bug|What's right?[sum(QTY), no]\")", {"ab": "{feedback Bug|What's right?[2235, no]|Send}"}],
    ["action(feedback, Send, 'Bug|R&D > 5?[sum(QTY), no]*; Type [sum(QTY)]|Is it')", {"a": "{feedback Bug|R&D > 5?[2235, no]*; Type [2,235]|Is it|Send}", "b": "{feedback Bug|R&D > 5?[2235, no]*; Type [2235]|Is it|Send}"}],
    ["action(trigger, Pivot, 'pivot|WHO|none|QTY|sum|nested|nested|asc||||||||QTY < sum(QTY)|Sum / sum(QTY)|Total sum(QTY) in 2025')", {"a": "{trigger pivot|WHO|none|QTY|sum|nested|nested|asc||||||||QTY < 2235|Sum / 2235|Total 2,235 in 2025|Pivot}", "b": "{trigger pivot|WHO|none|QTY|sum|nested|nested|asc||||||||QTY < 2235|Sum / 2235|Total 2235 in 2025|Pivot}"}],
    ["action(trigger, Pivot, 'create_pivot |WHO|none|QTY|sum|||||||||||||Total sum(QTY)')", {"a": "{trigger create_pivot |WHO|none|QTY|sum|||||||||||||Total 2,235|Pivot}"}],
    ["action(feedback, Send, string(concat, sum(QTY), ' in ', 2025))", {"a": "{feedback 2,235 in 2025|Send}", "b": "{feedback 2235 in 2025|Send}"}],
    ["action(trigger, fullscreen, Show, 'sum(QTY) in 2025', sum(QTY))", {"a": "{fullscreen 2,235 in 2025 / 2,235 / all / 10|Show}"}],
    ["action(trigger, fullscreen, case(1 = 1, 'sum(QTY) in 2025', x), case(1 = 1, sum(QTY), x), case(1 = 1, sum(QTY), x))", {"a": "{fullscreen 2,235 / 2,235 / all / 10|2,235 in 2025}"}],
    ["the seconds of a slideshow link: the click read 5,000 as 5"],
    ["action(trigger, fullscreen, Show, T, S, false, true, all, 5000)", {"a": "{fullscreen T / S / all / 5|Show}"}],
    ["action(trigger, fullscreen, Show, T, S, false, true, '1:5000|2:20|3', 20)", {"a": "{fullscreen T / S / 1:5|2:20|3 / 20|Show}"}],
    ["beside a link and around it a number prints as ever"],
    ["2025 action(search, 'FY 2025', x) in 2025", {"ab": "2,025 {search x|FY 2025} in 2,025"}],
    ["web(action(search, 'FY 2025', x) in 2025) 2026", {"ab": "{search x|FY 2025} in 2,025 2,026"}],
    ["action(search, 'web(Total) 2025', x) 2026", {"ab": "{search x|Total 2025} 2,026"}],
    ["1,384.50 and #2025, 7/2025, A2025, 2025.5.1", "1,384.50 and #2025, 7/2025, A2025, 2025.5.1"],
    ["web(In all 12,calc(sum(QTY) / 7) each)", {"ab": "In all 12,319.2857142857143 each"}],
    ["noweb(In all 12,calc(sum(QTY) / 7) each)", {"ab": "In all 12,319.2857142857143 each"}],
    ["...also behind a < that nobody closes"],
    ["DUE < 5000 action(search, 'FY 2025', x) and <b>5000</b>", {"a": "DUE < 5,000 {search x|FY 2025} and 5,000", "b": "DUE < 5000 {search x|FY 2025} and 5,000"}],
    ["N < 5 chain('FY 2025', 'sort|QTY') and sum(QTY) in 2025", {"ab": "N < 5 {chain sort|QTY|FY 2025} and 2,235 in 2,025"}],
    ["DUE < 1500 and sum(QTY)", {"ab": "DUE < 1,500 and 2,235"}],
    ["action(search, '1,384.50 of sum(QTY)', x)", {"ab": "{search x|1,384.50 of 2,235}"}],
    ["<a href=\"https://x.y/\">2025</a> action(search, 2025, x) <b>2025</b> sum(QTY)", {"ab": "2,025 {search x|2025} 2,025 2,235"}],
    ["action(search, '`FY 2025` of 1234', x) `2025`", {"ab": "{search x|FY 2025 of 1234} 2025"}],
    ["a number typed in string() stays as typed, everywhere"],
    ["string(concat, 'FY ', 2026)", "FY 2026"],
    ["string(concat, 2025, ' and ', 07030, ' and ', '1234.50')", "2025 and 07030 and 1234.50"],
    ["string(replace, '2025-2026', '-', ' to ')", "2025 to 2026"],
    ["string(uppercase, 'fy 2025')", "FY 2025"],
    ["string(split, '2025|2026', '|', 2)", "2026"],
    ["string(padstart, count(), 6, 0)", "000003"],
    ["string(uppercase, string(concat, 'fy ', 2025))", "FY 2025"],
    ["case(1 = 1, string(concat, 'FY ', 2025), x)", "FY 2025"],
    ["string(concat, 'FY ', lookup(DUE, WHO = Lee))", "FY 2025"],
    ["string(concat, 'FY ', mode(DUE))", "FY 2025"],
    ["string(concat, 'No ', lookup(ALN, WHO = Lee))", "No 93.310"],
    ["string(concat, 'FY ', now('YYYY'))", "FY %y"],
    ["string(concat, 2025, sum(QTY))", "20252235"],
    ["string(concat, 66, '-1500') 2025", "66-1500 2,025"],
    ["case(1 = 1, 20, 0)string(concat, 2500)", "202500"],
    ["string(uppercase, 'see case(1 = 1, Fall \\'24, no) and case(1 = 1, \\'it\\\\'s\\', no)') end", {"bc": "SEE FALL '24 AND IT'S end"}],
    ["string(concat, \"of case(1 = 1, y, x)\", -1500)", {"bc": "of y-1500"}],
    ["...one that a call worked out keeps its comma in a subtitle and a mail; Custom Code prints what string() makes as it is"],
    ["string(concat, sum(QTY), ' in 2025')", {"a": "2235 in 2025", "bc": "2,235 in 2025"}],
    ["string(concat, 'No ', calc(sum(QTY) * 2))", {"a": "No 4470", "bc": "No 4,470"}],
    ["string(concat, sum(QTY), 2025)", {"a": "22352025", "bc": "22,352,025"}],
    ["string(concat, sum(QTY), sum(QTY))", {"a": "22352235", "bc": "22,352,235"}],
    ["string(concat, count(), calc(0 - sum(QTY)))", {"a": "3-2235", "bc": "3-2,235"}],
    ["string(concat, sum(QTY), ' and ', 2235)", {"a": "2235 and 2235", "bc": "2,235 and 2235"}],
    ["string(concat, fixed(1, 1), ' of ', sum(QTY), ' and ', 2235)", {"a": "1.0 of 2235 and 2235", "bc": "1.0 of 2,235 and 2235"}],
    ["string(concat, fixed(5, 2), ' and ', round(2.5, 2))", "5.00 and 2.50"],
    ["string(split, sum(AMT), '.', 1)", {"a": "4010", "bc": "4,010"}],
    ["string(uppercase, fy 4010 has sum(AMT))", {"a": "FY 4010 HAS 4010.5", "bc": "FY 4010 HAS 4,010.5"}],
    ["string(uppercase, 2235 is sum(QTY))", {"a": "2235 IS 2235", "bc": "2,235 IS 2,235"}],
    ["string(split, calc(0 - sum(AMT)), '.', 1)", {"a": "-4010", "bc": "-4,010"}],
    ["string(uppercase, string(concat, sum(QTY), ' in 2025'))", {"a": "2235 IN 2025", "bc": "2,235 IN 2025"}],
    ["string(concat, lookup(PAY, WHO = Smith), ' in 2025')", {"a": "$1500 in 2025", "bc": "$1,500 in 2025"}],
    ["string(concat, lookup(PAY, WHO = Lee), ' in 2025')", {"a": "1500.5 in 2025", "bc": "1,500.5 in 2025"}],
    ["string(concat, lookup(AMT, WHO = Lee), ' in 2025')", {"a": "$2500.50 in 2025", "bc": "$2,500.5 in 2025"}],
    ["string(concat, 'FY ', mode(AMT))", {"a": "FY $1500.00", "bc": "FY $1,500"}],
    ["string(concat, date_diff(2020-01-01, 2026-01-01, days), ' to 2025')", {"a": "2193 to 2025", "bc": "2,193 to 2025"}],
    ["string(length, string(padstart, x, 1200, y))", {"a": "1200", "bc": "1,200"}],
    ["string(concat, progress_bar(3, 10), 2025)", {"b": "30%2025"}],
    ["string(concat, 'So ', string(concat, sum(QTY), ' in ', 2025))", {"a": "So 2235 in 2025", "bc": "So 2,235 in 2025"}],
    ["string(concat, 'So ', case(1 = 1, sum(QTY), 0), ' in 2025')", {"a": "So 2235 in 2025", "bc": "So 2,235 in 2025"}],
    ["string(uppercase, case(1 = 1, sum(QTY) and 2025, x))", {"a": "2235 AND 2025", "bc": "2,235 AND 2025"}],
    ["string(uppercase, 'about sum(QTY) in 2025')", {"a": "ABOUT SUM(QTY) IN 2025", "bc": "ABOUT 2,235 IN 2025"}],
    ["...and what reads it reads the number"],
    ["calc(string(concat, 1500) * 2)", "3,000"],
    ["calc(string(concat, '07030') + 1)", {"ac": "7,031"}],
    ["calc(case(1 = 1, calc(0 - sum(QTY)), 0) * 2)", "-4,470"],
    ["case(1 = 2, 'Net, all'calc(0 - sum(QTY)), no)", {"bc": "no"}],
    ["case(1 = 1, The dogs'calc(0 - sum(QTY)), 'no')", {"a": "The dogs'-2,235, 'no'", "bc": "The dogs'-2,235"}],
    ["calc(string(concat, '-', 1500) * 2)", "-3,000"],
    ["calc(string(concat, lookup(AMT, WHO = Lee)) * 2)", "5,001"],
    ["case(string(concat, 1500) = 1500, yes, no)", "yes"],
    ["case(sum(QTY) = 2235, yes, no)", "yes"],
    ["count(AMT > avg(AMT))", "2"],
    ["sum(AMT, AMT = calc(1000 + 500))", "1,500"],
    ["sum(QTY, QTY > avg(QTY))", "2,234"],
    ["fixed(string(concat, 1500), 1)", "1,500.0"],
    ["action(search, string(concat, 'FY ', 2025), x)", {"ab": "{search x|FY 2025}"}],
    ["action(search, string(concat, sum(QTY), ' in 2025'), x)", {"a": "{search x|2235 in 2025}", "b": "{search x|2,235 in 2025}"}],
    ["action(search, 'string(concat, 2025, 2026) of 2027', x)", {"ab": "{search x|20252026 of 2027}"}]]};
  var LNF = ["count()", "sum(ID)", "avg(AMT)", "min(AMT)", "max(AMT)", "distinct(ID)", "median(AMT)", "rank(1, AMT)", "percentile(90, AMT)", "stddev(ID)", "calc(count() / 7)", "abs(calc(0 - count()))", "floor(sum(AMT))", "ceil(sum(AMT))", "mod(sum(ID), 100000)", "round(sum(AMT), 1)", "fixed(count(), 2)", "count(ID != 100)", "sum(AMT, ID != 100)", "lookup(AMT, ID = 700)", "lookup(ID, ID = 1100)", "mode(AMT)", "date_format(2025-07-01, YYYY-MM-DD)", "max(DAY)", "now(YYYY)", "data(vw)", "data(count)", "date_diff(2020-01-01, 2026-01-01, days)", "case(1 = 1, sum(ID), 0)", "case(1 = 2, 0, sum(ID))"];
  S.textlinks = async function () {
    var ed = G('snippetEditor'), out = $('#reportSnippetOutput'), head = '', n = 0, y = String(new Date().getFullYear()), mark = /[\uFDD0\uFDD1]/, many = [];
    var mapsOf = function (rows) { return rows.map(function (r) { var m = new Map(); Object.keys(r).forEach(function (c) { m.set(c, r[c]); }); return m; }); }, maps = mapsOf(LN.rows);
    var read = { a: async function (t, m, typed) { ed.setValue(t); out.empty(); await G('renderReportSnippet')(m || maps, typed !== false); return out.html(); }, b: async function (t, m) { return G('resolveInfoboxSnippet')(t, m || maps, Array.from((m || maps)[0].keys())).html; } };
    var does = function (l) {
      var k = l.attr('data-action-name'), v = l.attr('data-action-value') || '', box = G('_infoboxContentRegistry')[v];
      return k === 'fullscreen' ? ['title', 'subtitle', 'chartnum', 'interval'].map(function (n) { return l.attr('data-fs-' + n); }).join(' / ') : k === 'chain' ? G('_chainRegistry')[v].join(' > ') : k === 'infobox' && box ? box.snippet : v;
    };
    var plain = function (html) { return $('<div>').html(html).text().replace(/\s+/g, ' ').trim(); };
    var say = function (html) {
      var d = $('<div>').html(html);
      d.find('.snippet-action, .snippet-action-disabled').each(function () { var l = $(this); l.text('{' + (l.attr('data-action-name') || 'off') + ' ' + does(l) + '|' + l.text() + '}'); });
      return d.text().replace(/\s+/g, ' ').trim();
    };
    await sleep(700);
    for (var x of LN.texts) {
      if (x.length === 1) { head = x[0]; continue; }
      for (var e of ['a', 'b']) {
        var k = typeof x[1] === 'string' ? '' : Object.keys(x[1]).filter(function (k) { return k.indexOf(e) !== -1; })[0]; if (k === undefined) continue;
        var want = (k ? x[1][k] : x[1]).replace('%y', y), h = await read[e](x[0]), got = say(h); n++;
        rec('LN-' + e + ' ' + head + ': ' + x[0], got === want && !mark.test(h + got), J1(got) + (got === want ? '' : ' wanted ' + J1(want)) + (mark.test(h + got) ? ' WITH A MARK' : ''));
      }
    }
    for (var i = 1; i <= 1200; i++) many.push({ ID: String(i), AMT: '$' + (1000 + i) + '.55', DAY: '2025-07-0' + String(1 + i % 9) });
    many = mapsOf(many);
    for (var f of LNF) for (var e of ['a', 'b']) {
      var alone = plain(await read[e](f, many)), w = [f, "'" + f + "'", "'<b>x</b> " + f + "'"], got = [];
      for (var t of w) got.push(plain(await read[e]('action(search, ' + t + ', x)', many)).replace(/^(<b>)?x(<\/b>)? /, ''));
      if (e === 'b' && !/^(?:lookup|mode|date_diff|data)\(/.test(f)) got.push(plain(await read[e]('string(concat, ' + f + ')', many)), plain(await read[e]("string(concat, 'So ', " + f + ')', many)).replace(/^So /, ''));
      n++; rec('LNF-' + e + ' ' + f, alone !== '' && got.every(function (g) { return g === alone; }), J1(alone) + (got.every(function (g) { return g === alone; }) ? '' : ' in a link and string(): ' + J1(got)));
    }
    // what data() measures, with each at 1234 or 1234.567
    var pos = $('#pageInfo'), posWas = pos.text(); if (!pos.length) pos = $('<span id="pageInfo" style="display:none"></span>').appendTo('body'); pos.text('1 - 1234 of 1234');
    var rpp = $('#rowsPerPageSelector'), had = [rpp.val(), window.penumbra_vars.lastAccess, G('lastExecutionTime')], size = ['innerWidth', 'innerHeight'].map(function (k) { var d = Object.getOwnPropertyDescriptor(window, k); Object.defineProperty(window, k, { configurable: true, get: function () { return 1234; } }); return [k, d]; });
    rpp.append('<option value="1234">1234</option>').val('1234'); window.penumbra_vars.lastAccess = 1234; G('lastExecutionTime = 1234.567');
    for (var d of ['vw', 'vh', 'last', 'lastaccess', 'pagerows', 'pagepos', 'executetime', 'count']) {
      var big = d === 'count' ? many : maps, v = d === 'count' ? '1,200' : d === 'executetime' ? '1,234.57' : d === 'pagepos' ? '1 - 1,234 of 1,234' : '1,234', g = [say(await read.a('action(infobox, data(' + d + "), 'raw|x')", big)), plain(await read.b('string(concat, data(' + d + "), ' in 2025')", big))];
      if (d === 'count') g[0] = '';   // Custom Code counts the rows of the page
      rec('LN-data what data(' + d + ') measured, in the words of a link and in string()', J1(g) === J1([d === 'count' ? '' : '{infobox x|' + v + '}', v + ' in 2025']), J1(g));
    }
    size.forEach(function (x) { if (x[1]) Object.defineProperty(window, x[0], x[1]); else delete window[x[0]]; }); rpp.find('option[value="1234"]').last().remove(); rpp.val(had[0]); pos.text(posWas); window.penumbra_vars.lastAccess = had[1]; G('lastExecutionTime = ' + JSON.stringify(had[2]));
    // what comes from outside brings no marks. A cell's makes no worked-out number; and a value is known by how it was written: a tag or a bar's colour in it does not get through
    for (var e of ['a', 'b']) { var c = [plain(await read[e]("action(search, 'lookup(REF, WHO = Lee) 2025', x)")), plain(await read[e]("string(concat, lookup(REF, WHO = Lee), ' in 2025')"))].map(function (s) { return s.replace(/\uFDD0/g, ''); }); rec('LN-cell-' + e + ' a cell with the character of a mark', J1(c) === '["1234 b 2025","1234 b in 2025"]', J1(c)); }
    for (var v of ['\uFDD0<b>1234</b> x', '<b>1\uFDD1234</b> x', '<b>1500</b>']) for (var t of ['data(search)', 'string(uppercase, data(search))', 'case(1 = 1, string(concat, data(search), 2025), x)', "case(1 = 1, date_diff('2000-01-01', '2026-01-01', data(search)), x)"]) for (var e of ['a', 'b']) {
      $('#tableSearch').val(v); var h = await read[e](t); rec('LN-out-' + e + ' ' + t + ' of a search for ' + escape(v), !/<b>/i.test(h) && /&lt;b&gt;/i.test(h), escape(h));
    }
    $('#tableSearch').val('');
    // a prompt may have a name that begins with a word of data(): last-fy. Its answer is not what data(last) measures, and a tag in it prints as text
    for (var x of [['a', "action(infobox, data(last-fy), 'raw|x')", '2025', '{infobox x|2025} and 2,025'], ['b', "string(concat, data(last-fy), ' in 2025')", '2025', '2025 in 2025'], ['b', 'case(1 = 1, data(last-fy), x)', '<b>1500</b>', '<b>1500</b>']]) {
      var ask = '[PROMPT;type=text;name=last-fy;forcedefault=' + x[2] + ']', h; ed.setValue(ask); h = x[0] === 'a' ? await read.a(x[1] + ' and ' + ask, maps, false) : await read.b(x[1]);
      rec('LN-ask-' + x[0] + ' ' + x[1] + ' of the answer ' + x[2], say(h) === x[3], escape(h));
    }
    for (var v of ['', '\uFDD0']) { var h = await read.a("progress_bar(5, 10, '[PROMPT;type=text;name=bar" + v.length + ';forcedefault=' + v + "url(//x.y/z)]')", maps, false); rec('LN-out-a a prompt as the colour of a bar' + (v && ', with the character of a mark'), /50%/.test(h) && h.indexOf('url(') === -1, escape(h)); }
    // a slideshow that opens by itself takes its title and subtitle as they are, and the seconds that were typed
    var took = null, was = Object.getOwnPropertyDescriptor(window, '_pendingAutoloadFullscreen');
    Object.defineProperty(window, '_pendingAutoloadFullscreen', { configurable: true, get: function () { return null; }, set: function (v) { if (v) took = v; } }); window._penumbraAutoloadFired = false;
    await read.a("action(trigger, fullscreen, '', 'sum(QTY) in 2025', sum(QTY), true, true, all, 5000)");
    delete window._pendingAutoloadFullscreen; if (was) Object.defineProperty(window, '_pendingAutoloadFullscreen', was);
    rec('LN-auto a slideshow that opens by itself', !!took && took.title === '2235 in 2025' && took.subtitle === '2235' && took.interval === 5000, J1(took));
    // a report in a frame opens an embedded one in a new tab: a link of another make
    document.body.classList.add('embed-view');
    for (var e of ['a', 'b']) { var l = $('<div>').html(await read[e]("action(infobox, 'sum(QTY) in 2025', 'embed|2025?fy=2026') 2027")), g = l.find('a').text() + l.text().slice(l.find('a').text().length), u = l.find('a').attr('href') || ''; rec('LN-tab-' + e + ' a link that opens a report in a new tab', l.find('a').attr('target') === '_blank' && g === '2,235 in 2025 2,027' && /[=?&]2025\b/.test(u) && /=2026\b/.test(u), J1([g, u])); }
    document.body.classList.remove('embed-view');
    ed.setValue(''); rec('LN-all', n >= 370, n + ' prints');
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
  // ---- (2026-12-29, notelook) a condition on the journal's Notes, on the page's own rows: in a call (Custom Code: a, an info box: b), in format() and rewrite(), also where the layout hides the key
  async function notesThere() {
    var F = function () { return window.Penumbra && window.Penumbra.fields; };
    await until(function () { return !!(F() && F().loaded && F().loaded()) && Object.keys(window._penumbraRowNotes || {}).length > 0; }, 15000); await sleep(600);
  }
  async function noteCalls() {
    var NQ = window.__NQ, ed = G('snippetEditor'), out = $('#reportSnippetOutput'), cols = Object.keys(NQ.rows[0]), head = '', n = 0; await notesThere();
    var maps = G('masterRowData'), say = function (html) { return $('<div>').html(html).text().replace(/\s+/g, ' ').trim(); }; maps.forEach(function (m, i) { m.set('#', String(i + 1)); });   // numbered, as before each run of the Custom Code
    var read = { a: async function (t) { ed.setValue(t); out.empty(); await G('renderReportSnippet')(maps, true); return say(out.html()); }, b: async function (t) { return say(G('resolveInfoboxSnippet')(t, maps, cols).html); } };
    for (var x of NQ.texts) { if (x.length === 1) { head = x[0]; continue; } for (var e of ['a', 'b']) { var got = await read[e](x[0]); n++; rec('NQ-' + e + ' ' + head + ': ' + x[0], got === x[1], J1(got) + (got === x[1] ? '' : ' wanted ' + J1(x[1]))); } }
    ed.setValue(''); rec('NQ-all', n === 2 * NQ.texts.filter(function (x) { return x.length > 1; }).length && n > 11, n + ' prints');
    for (x of NQ.rules) {   // the rows a pivot's value filter counts
      var d = G('processPivotData')(maps, ['ID'], [], 'AMT', ['sum'], [], [x[0]]).data, at = [];
      Object.keys(d).forEach(function (r) { Object.keys(d[r]).forEach(function (c) { var f = (d[r][c]._filteredBuckets || {})[0]; ((f && f.main.values) || []).forEach(function (v) { at.push(String(v).charAt(0)); }); }); });
      rec('NP ' + x[0], at.sort().join(',') === x[1], at.join(',') + ' wanted ' + x[1]);
    }
  }
  async function noteRules(grp) {
    var NQ = window.__NQ, ed = G('snippetEditor'), n = 0; await notesThere();
    var marked = async function (hl) {
      var got = { cell: [], row: [], text: [] }, seen = 0; if (hl) G('_pnbHlApplyNow')(); else await G('renderReportSnippet')(null, false); await sleep(40);
      document.querySelectorAll(grp ? '#groupedResultsContainer table' : '#resultsTable').forEach(function (tb) {
        var hd = Array.prototype.map.call(tb.querySelectorAll('thead th'), function (h) { return h.getAttribute('data-colname'); }); if (hd.indexOf('AMT') === -1) return;
        tb.querySelectorAll('tbody tr').forEach(function (tr) {
          var td = tr.querySelectorAll('td'), am = td[hd.indexOf('AMT')], pi = td[hd.indexOf('PI')]; if (!am || !/^\d00$/.test(am.textContent.trim())) return; var r = am.textContent.trim().charAt(0); seen++;
          if (/rgb\(1, 2, 3\)/.test(pi.outerHTML)) got.cell.push(r); if (/rgb\(4, 5, 6\)/.test(tr.outerHTML)) got.row.push(r); if (/^N /.test(pi.textContent.trim())) got.text.push(r);
        });
      });
      return [seen].concat(['cell', 'row', 'text'].map(function (k) { return got[k].sort().join(','); }));
    }, say = function (t, g, w) { n++; rec(t, J1(g) === J1([6].concat(w)), 'rows; cell, row, text: ' + J1(g) + ' wanted ' + J1(w)); };
    for (var x of NQ.rules.concat(NQ.tables)) {
      ed.setValue('format(cell, PI, ' + x[0] + ', color: rgb(1, 2, 3)) format(row, ' + x[0] + ', background-color: rgb(4, 5, 6))' + (x.length === 3 ? '' : ' rewrite(PI, ' + x[0] + ", 'N {val}')")); say('NR ' + x[0], await marked(), [x[1], x[1], x.length > 2 ? x[2] : x[1]]);
    }
    ed.setValue('format(cell, PI, AMT = 1, color: red)'); await marked();   // no mark is left of them
    for (x of NQ.highlights) {
      G('_pnbReportColOptsFrom')({ columnHighlights: { PI: [{ id: 'h', w: x[0], css: 'color: rgb(1, 2, 3)' }, { id: 'i', w: x[0], css: 'background-color: rgb(4, 5, 6)', row: true }] } }); say('NR highlight ' + x[0], await marked(true), [x[1], x[1], '']);
    }
    G('_pnbReportColOptsFrom')({}); ed.setValue(''); rec('NR-all', n > 3, n + ' conditions');
  }
  S.notecall = async function () { await noteCalls(); };
  S.notecallone = async function () { await noteCalls(); };
  S.notecallown = async function () { await noteCalls(); await noteRules(false); };
  S.notecallnest = async function () { await noteCalls(); await noteRules(false); };
  async function noteHidden() { var h = document.querySelector('#tableHeader th[data-colname="ID"]'); rec('NR-hidden: the key does not show', !h || h.getClientRects().length === 0, ''); await noteRules(false); }
  S.noterule = async function () { await noteRules(false); };
  S.noterulehide = async function () { await noteHidden(); };
  S.noteruleonehide = async function () { await noteHidden(); };
  S.noterulegroup = async function () { await noteRules(true); };
  async function noteCut(grp) {
    var h = document.querySelectorAll((grp ? '#groupedResultsContainer' : '#tableHeader') + ' th[data-colname="STATUS"]'); rec('NR-cut: STATUS does not show', Array.prototype.every.call(h, function (x) { return x.getClientRects().length === 0; }), ''); await noteRules(grp);
    // ...and what rewrite() writes of one
    var ed = G('snippetEditor'), g = {}; ed.setValue("rewrite(PI, '{val}: {STATUS}, {2025}')"); await G('renderReportSnippet')(null, false); await sleep(60);
    document.querySelectorAll((grp ? '#groupedResultsContainer table' : '#resultsTable') + ' tbody tr').forEach(function (tr) { var m = /(\w+: [^,]*, \d*)/.exec(Array.prototype.map.call(tr.querySelectorAll('td'), function (d) { return d.textContent; }).join('|')); if (m) g[m[1]] = 1; });
    rec('NR-cut-text', J1(Object.keys(g).sort()) === J1(['Ann: Open, 12', 'Bea: , 3', 'Kim: Shut, 9', 'Lee: Open, 3', 'Poe: Open, 3', 'Zed: R&D, ']), J1(Object.keys(g).sort())); ed.setValue('');
  }
  S.noterulecut = async function () { await noteCut(false); };
  S.noterulecutgroup = async function () { await noteCut(true); };
  // (2026-12-30, bucketbase) rules on a bucket of a column that the layout hides (STATUS:copies, DUE:month). A hidden column's cells are empty until a rule names the column, and a rule that reads it
  // hides the fault from the next one: each rule here meets the cells as a new table has them, and noterulebucketopen.. draws a report that has the rule from the start. noterulebucketvis: the same shown
  async function noteBuckets(grp, hid) {
    var NQ = window.__NQ, ed = G('snippetEditor'), SEL = grp ? '#groupedResultsContainer table' : '#resultsTable', n = 0; await notesThere();
    var ids = hid.map(function (c) { return document.querySelector('#tableHeader th[data-colname="' + c + '"]').getAttribute('data-column'); }), built = document.querySelectorAll('#resultsTable > tbody > tr > td[data-pnb-lazy]').length;
    rec('NB-built: the hidden cells are empty', built === 6 * hid.length, built + ' empty');
    var fresh = function () { ids.forEach(function (id) { document.querySelectorAll('#resultsTable > tbody > tr > td[data-column="' + id + '"], #groupedResultsContainer tbody > tr > td[data-column="' + id + '"]').forEach(function (td) { td.textContent = ''; td.setAttribute('data-pnb-lazy', ''); G('_pnbLazyCols').add(id); }); }); };
    var marks = function () {
      var g = [0, [], [], []];
      document.querySelectorAll(SEL).forEach(function (tb) {
        var hd = Array.prototype.map.call(tb.querySelectorAll('thead th'), function (h) { return h.getAttribute('data-colname'); }); if (hd.indexOf('AMT') === -1) return;
        tb.querySelectorAll('tbody > tr').forEach(function (tr) {
          var am = tr.cells[hd.indexOf('AMT')], pi = tr.cells[hd.indexOf('PI')]; if (!am || !/^\d00$/.test(am.textContent.trim())) return; var r = am.textContent.trim().charAt(0); g[0]++;
          if (pi.style.color === 'rgb(1, 2, 3)') g[1].push(r); if (tr.style.backgroundColor === 'rgb(4, 5, 6)') g[2].push(r); if (/^N /.test(pi.textContent.trim())) g[3].push(r);
        });
      });
      return [g[0]].concat(g.slice(1).map(function (a) { return a.sort().join(','); }));
    };
    var look = function () { return marks().slice(0, 3).concat(''); };   // (the words of the last rewrite() stay until the next one)
    var draw = async function (text) { ed.setValue(text); await G('renderReportSnippet')(null, false); await sleep(12); }, say = function (t, g, w) { n++; rec(t, J1(g) === J1([6].concat(w)), 'rows; cell, row, text: ' + J1(g) + ' wanted ' + J1(w)); };
    for (var x of NQ.buckets) {
      var c = x[0], w = x[1];
      fresh(); await draw('format(cell, PI, ' + c + ', color: rgb(1, 2, 3)) format(row, ' + c + ', background-color: rgb(4, 5, 6))'); say('NB ' + c, marks(), [w, w, '']);
      fresh(); await draw('rewrite(PI, ' + c + ", 'N {val}')"); say('NB rewrite ' + c, marks(), ['', '', w]); await draw('');
      fresh(); G('_pnbReportColOptsFrom')({ columnHighlights: { PI: [{ id: 'h', w: c, css: 'color: rgb(1, 2, 3)' }, { id: 'i', w: c, css: 'background-color: rgb(4, 5, 6)', row: true }] } }); G('_pnbHlApplyNow')(); say('NB highlight ' + c, look(), [w, w, '']);
      if (!grp) {   // a chart's breakdown that shows two other columns
        var bt = $('<table class="pnb-breakdown"><thead><tr><th data-pnb-bd-col="PI">PI</th><th data-pnb-bd-col="AMT">AMT</th></tr></thead><tbody></tbody></table>').appendTo('body')[0], b = [];
        G('masterRowData').forEach(function (m) { $('<tr><td>' + m.get('PI') + '</td><td>' + m.get('AMT') + '</td></tr>').appendTo(bt.tBodies[0])[0].__pnbBdSrc = m; }); G('applyConditionalFormatting')(true, false, bt);
        Array.prototype.forEach.call(bt.tBodies[0].rows, function (tr, i) { if (tr.style.backgroundColor === 'rgb(4, 5, 6)' && tr.cells[0].style.color === 'rgb(1, 2, 3)') b.push(i + 1); }); $(bt).remove(); n++; rec('NB breakdown ' + c, b.join(',') === w, b.join(',') + ' wanted ' + w);
      }
      G('_pnbReportColOptsFrom')({}); G('_pnbHlApplyNow')();
    }
    // a day set in the journal: the rule on its month is drawn again
    G('_pnbReportColOptsFrom')({ columnHighlights: { PI: [{ id: 'i', w: 'Deadline:month = Jan', css: 'background-color: rgb(4, 5, 6)', row: true }] } }); G('_pnbHlApplyNow')(); say('NB-day before', look(), ['', '1,3', '']);
    window.Penumbra.fields.setField('A-1', 'dl', '2026-08-05'); await until(function () { return marks()[2] === '3'; }, 4000); say('NB-day: the rule follows', look(), ['', '3', '']);
    G('_pnbReportColOptsFrom')({}); G('_pnbHlApplyNow')(); ed.setValue(''); rec('NB-all', n === NQ.buckets.length * (grp ? 3 : 4) + 2, n + ' conditions');
  }
  async function noteBucketOpen(grp) {
    await notesThere(); await sleep(300); var g = [0, [], []];
    document.querySelectorAll((grp ? '#groupedResultsContainer' : '#resultsTable') + ' tbody > tr').forEach(function (tr) { var m = /\b(\d)00\b/.exec(Array.prototype.map.call(tr.cells, function (d) { return d.style.display === 'none' ? '' : d.textContent; }).join(' ')); if (!m) return; g[0]++; if (/color: rgb\(1, 2, 3\)/.test(tr.innerHTML)) g[1].push(m[1]); if (tr.style.backgroundColor === 'rgb(4, 5, 6)') g[2].push(m[1]); });
    g = [g[0], g[1].sort().join(','), g[2].sort().join(',')]; rec('NB-open: a report that opens with the rules', J1(g) === J1([6, '1,3', '1,3,5']), J1(g));
  }
  S.noterulebucket = async function () { await noteBuckets(false, window.__NQ.hide); };
  S.noterulebucketgroup = async function () { await noteBuckets(true, window.__NQ.hide); };
  S.noterulebucketvis = async function () { await noteBuckets(false, []); };
  S.noterulebucketopen = async function () { await noteBucketOpen(false); };
  S.noterulebucketopengroup = async function () { await noteBucketOpen(true); };
  // ...and a column that shows, whose cells are empty on the pages that nobody opened yet: Copy and Excel take the colors of those rows too
  S.noterulebucketpages = async function () {
    await notesThere(); var trs = Array.prototype.slice.call(document.querySelectorAll('#resultsTable > tbody > tr')), late = trs.filter(function (t) { return t.querySelector('td[data-pnb-lazy]'); }).length;
    G('snippetEditor').setValue('format(row, STATUS:copies > 1, background-color: rgb(4, 5, 6))'); await G('renderReportSnippet')(null, false); await sleep(60);
    var lit = trs.map(function (t, i) { return t.style.backgroundColor === 'rgb(4, 5, 6)' ? i + 1 : 0; }).filter(Boolean), w = [1, 3, 5]; for (var i = 232; i <= 240; i++) w.push(i);
    rec('NB-pages: the rows of pages not opened yet', trs.length === 240 && late > 9 && J1(lit) === J1(w), late + ' rows not drawn; ' + J1(lit)); G('snippetEditor').setValue('');
  };
  // (2026-12-30, cmphid) the same rules in a comparison with a snapshot, against the report (notecmpcut) and of two snapshots (notecmpcuttwo): the row is read as it is now, a removed one as it
  // was, and the rows marked are the same with the columns hidden and shown. Row 6 is new, 7 and 8 are gone, 2, 3 and 5 changed. "nested": a table inside a cell, which only a row of the report has
  // read; "word": a word by itself is looked for in the cells shown, here as in the report's own table
  async function noteCompared(two) {
    var NQ = window.__NQ, ed = G('snippetEditor'), BOX = '#snapshotComparisonContainer', n = 0, hid = NQ.hide, TOG = '__JOURNAL_TOGGLE__chk'; await notesThere();
    if (!document.getElementById('manageSnapshotsLightbox')) $('body').append('<div id="manageSnapshotsLightbox"></div><template id="snapshotAnalysisTemplate"><div class="snapshot-analysis"></div></template>');
    var snap = function (name, day, rows) { return { name: name, timestamp: '2026-12-' + day + 'T10:00:00Z', compressedData: G('compressString')(JSON.stringify(rows.map(function (o) { return { rowData: o }; }))) }; };
    var compare = async function (hide) {   // drawn anew with these columns hidden
      document.querySelectorAll('#tableHeader th[data-colname]').forEach(function (h) { var c = h.getAttribute('data-colname'); if (Object.keys(NQ.rows[0]).indexOf(c) !== -1 || c === TOG) h.style.display = hide.indexOf(c) === -1 ? '' : 'none'; });
      var old = document.querySelector(BOX), was = snap('Old', '01', NQ.snapshot);
      if (two) G('runComparisonTwoSnapshots')(was, snap('Later', '05', NQ.rows), ['ID']); else G('runComparisonAndDisplayGrouped')(was, ['ID']);
      await until(function () { var b = document.querySelector(BOX); return !!b && b !== old && b.querySelectorAll('tbody tr').length > 7 && document.body.classList.contains('snapshot-comparison-active'); }, 10000); await sleep(300);
      return Array.prototype.map.call(document.querySelectorAll(BOX + ' table:first-of-type thead th'), function (h) { return h.getAttribute('data-colname'); });
    };
    var each = function (f) {
      document.querySelectorAll(BOX + ' .group-content > table').forEach(function (tb) {
        var hd = Array.prototype.map.call(tb.tHead.querySelectorAll('th'), function (h) { return h.getAttribute('data-colname'); });
        Array.prototype.forEach.call(tb.tBodies[0].rows, function (tr) { if (!tr.classList.contains('search-hidden')) f(tr, tr.cells[hd.indexOf('PI')], G('_readComparisonCellText')(tr.cells[hd.indexOf('AMT')]).charAt(0), tr.cells[hd.indexOf('AMT')]); });
      });
    };
    var marks = function () { var cell = [], row = [], seen = 0; each(function (tr, pi, r) { seen++; if (pi.style.color === 'rgb(1, 2, 3)') cell.push(r); if (tr.style.backgroundColor === 'rgb(4, 5, 6)') row.push(r); }); return [seen, cell.sort().join(','), row.sort().join(',')]; };
    var draw = async function (text) { ed.setValue(text); await G('renderReportSnippet')(null, false); await sleep(15); G('applyConditionalFormatting')(); await sleep(15); };
    var FORMAT = function (c) { return 'format(cell, PI, ' + c + ', color: rgb(1, 2, 3)) format(row, ' + c + ', background-color: rgb(4, 5, 6))'; };
    var say = function (t, g, w, all) { n++; rec(t, J1(g) === J1([all || 8, w, w]), 'rows; cell, row: ' + J1(g) + ' wanted ' + w); };
    var rules = NQ.compared.filter(function (x) { return !(two && x[2] === 'nested'); }), heat = {}, H = ['heatmap(row, 2025)', 'heatmap(cell, AMT|2025, scale=shared)', 'heatmap(cell, AMT|2025, scale=row)'];
    // a rule that the report has already when the comparison opens
    ed.setValue(FORMAT('STATUS = Open')); await G('renderReportSnippet')(null, false); await sleep(60); await compare(hid); say('NC-opened STATUS = Open', marks(), '1,3,5,7'); await draw('');
    for (var way of ['hidden', 'shown']) {
      var hd = await compare(way === 'hidden' ? hid : []); rec('NC-' + way + ': the comparison\'s columns', hid.every(function (c) { return (hd.indexOf(c) === -1) === (way === 'hidden'); }) && hd.indexOf('AMT') !== -1, hd.join(','));
      for (var x of rules) {
        if (way === 'shown' && x[2] === 'word') continue;
        await draw(FORMAT(x[0])); say('NC ' + way + ' ' + x[0], marks(), x[1]);
        if (/^count/.test(x[0])) continue;   // no highlight rule counts
        await draw(''); G('_pnbReportColOptsFrom')({ columnHighlights: { PI: [{ id: 'h', w: x[0], css: 'color: rgb(1, 2, 3)' }, { id: 'i', w: x[0], css: 'background-color: rgb(4, 5, 6)', row: true }] } }); G('_pnbHlApplyNow')(); await sleep(15);
        say('NC ' + way + ' highlight ' + x[0], marks(), x[1]); G('_pnbReportColOptsFrom')({}); G('_pnbHlApplyNow')();
      }
      heat[way] = [];   // a scale over a hidden column
      for (var h of H) { var fills = [], some = 0; await draw(h); each(function (tr, pi, r, am) { var s = [r, tr.style.backgroundColor, am.style.backgroundColor]; if (s[1] || s[2]) some++; fills.push(s.join(' ')); }); heat[way].push([some, fills.sort()]); await draw(''); }
    }
    H.forEach(function (h, i) { rec('NC-heat ' + h, heat.hidden[i][0] > 5 && J1(heat.hidden[i]) === J1(heat.shown[i]), J1([heat.hidden[i], heat.shown[i]])); });
    // a toggle that is compared too ("Compare journal toggle columns"): against the report it is read as it is now, in two snapshots as they hold it; hidden and shown alike
    var kept = [NQ.rows, NQ.snapshot], tog = {}, box1 = $('<input type="checkbox" id="snapIncludeToggles" checked>').appendTo('body'), ticked = function (rows, ids) { return rows.map(function (o) { return Object.assign({}, o, { REVIEWED: ids.indexOf(o.ID) === -1 ? '0' : '1' }); }); };
    NQ.snapshot = ticked(kept[1], ['A-1', 'A-2', 'A-7']); if (two) NQ.rows = ticked(kept[0], ['A-1', 'A-4']);
    for (way of ['hidden', 'shown']) {
      hd = await compare(way === 'hidden' ? [TOG] : []); rec('NC-toggle ' + way, hd.some(function (c) { return /^reviewed$/i.test(c); }) === (way === 'shown'), hd.join(',')); tog[way] = {};
      for (var c of ['Reviewed = ☑', 'Reviewed != checked', 'Reviewed = 1', 'Reviewed != 1 and AMT > 200']) { await draw(FORMAT(c)); tog[way][c] = marks(); await draw(''); }
    }
    Object.keys(tog.shown).forEach(function (c, i) { rec('NC-toggle ' + c, J1(tog.hidden[c]) === J1(tog.shown[c]), 'hidden, shown: ' + J1([tog.hidden[c], tog.shown[c]])); if (!two && i < 2) say('NC-toggle now ' + c, tog.hidden[c], ['1,4', '2,3,5,6,7,8'][i]); });
    if (two) say('NC-toggle now Reviewed = 1', tog.hidden['Reviewed = 1'], '1,4,7'); box1.remove(); NQ.rows = kept[0]; NQ.snapshot = kept[1];
    // the journal's key hidden too: the row is still found, a removed one as well
    await compare(hid.concat(['ID'])); await draw(FORMAT('Stage = Done')); say('NC-key Stage = Done', marks(), '3,4,7'); await draw(FORMAT('STATUS = Open')); say('NC-key STATUS = Open', marks(), '1,3,5,7');
    // the rows in another order, then fewer of them
    clickEl(document.querySelector(BOX + ' th[data-colname="AMT"]')); await sleep(500); clickEl(document.querySelector(BOX + ' th[data-colname="AMT"]')); await sleep(500); await draw(FORMAT('STATUS = Open')); say('NC-sorted STATUS = Open', marks(), '1,3,5,7');
    $('#tableSearch').val('AMT > 200'); var box = document.querySelector(BOX); await G('runTableSearch')(); if (!two) await until(function () { var b = document.querySelector(BOX); return !!b && b !== box; }, 8000); await sleep(500);
    await draw(FORMAT('STATUS != Open')); say('NC-filtered STATUS != Open', marks(), '4,6,8', 6); $('#tableSearch').val(''); ed.setValue('');
    rec('NC-all', n > 60, n + ' conditions');
  }
  S.notecmpcut = async function () { await noteCompared(false); };
  S.notecmpcuttwo = async function () { await noteCompared(true); };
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
