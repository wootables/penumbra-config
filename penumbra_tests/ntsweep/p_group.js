//FIXTURE-BEGIN
    // group order (table-1): four people, nine rows each; Oracle dates, amounts, a word; Due days (a journal date column)
    if (/^date(gsort|mode|chip)/.test(S)) {
      var PI = ['Adams', 'Baker', 'Clark', 'Dunn'];
      var ORA = { Adams: '30-JAN-26', Baker: '02-DEC-26', Clark: '15-MAR-26', Dunn: '01-DEC-25' };
      var DUE = { Adams: '2026-11-20', Baker: '2026-03-15', Clark: '2026-07-04', Dunn: '2026-01-09' };
      var AMT = { Adams: [20, 20, 20], Baker: [100, 600, 700], Clark: [1, 2, 9000], Dunn: [5, 300, 301] };
      var WORD = { Adams: 'pear', Baker: 'Fig', Clark: 'apple', Dunn: 'fig' };
      rows.forEach(function (r, i) {
        var p = PI[i % 4], n = Math.floor(i / 4);   // n 0..8
        r['TITLE'] = p;
        r['STATUS'] = ['Open', 'Closed', 'Held'][n % 3];
        r['APPROVAL DATE'] = n === 1 ? ORA[p] : '15-DEC-27';
        r['AMOUNT'] = '$' + AMT[p][n % 3].toFixed(2);
        r['PROTOCOL TYPE'] = n < 5 ? WORD[p] : 'zz ' + n;
      });
      window.__J.fields.due = {}; window.__J.fields.status = {};
      rows.forEach(function (r, i) {
        var p = PI[i % 4], n = Math.floor(i / 4), k = window.__keyOf(r);
        if (n === 2) window.__J.fields.due[k] = { v: DUE[p], by: 'lee', at: '2026-11-11 09:00:00' };
        else if (n > 2 && n < 5 + (i % 4)) window.__J.fields.due[k] = { v: '2027-05-0' + (n - 2), by: 'lee', at: '2026-11-11 09:00:00' };
      });
      st.groupBy = 'TITLE'; st.visibleColumns = [0, 1, 2, 3, 4, 5];
    }
    // groups with groups under them, equal numbers, a level split by a delimiter (table-1, the review): four people, nine rows each
    if (S === 'dategties') {
      rows.forEach(function (r, i) {
        var p = ['Adams', 'Baker', 'Clark', 'Dunn'][i % 4], n = Math.floor(i / 4), open = n % 2 === 0;   // n 0..8, an Open row first
        r['TITLE'] = p; r['STATUS'] = open ? 'Open' : 'Closed';
        r['PROTOCOL TYPE'] = (n === 8) ? '' : (p !== 'Adams' ? 'mango' : (open ? 'zebra' : 'apple'));   // Adams: four of each
        r['APPROVAL DATE'] = (p !== 'Adams') ? '500' : (open ? '2026-05-01' : '10');
        r['AMOUNT'] = n > 2 ? '' : '$' + { Adams: [.1, .2, .3], Baker: [.3, .2, .1], Clark: [.7, 0, 0], Dunn: [.1, .1, .1] }[p][n].toFixed(2);
        r['TAGS'] = (p === 'Dunn') ? 'x;y;z' : 'x';
      });
      st.groupBy = 'TITLE'; st.columnOrder = [0, 1, 2, 3, 4, 5, 6]; st.visibleColumns = [0, 1, 2, 3, 4, 5, 6];
    }
    var jfOf = function (k) { return st.viewOptions.journalFields.filter(function (f) { return f.key === k; })[0]; };
    // a comma in a journal column's name (defs-4): saved the way a report of today has it
    if (S === 'commaold' || S === 'commaown') { jfOf('status').label = 'City, State'; jfOf('status').oldLabels = ['Town, State']; st.visibleColumns = [1, 0, 2, 3, 4]; }
    if (S === 'commaold') st.groupBy = 'City, State,STATUS';
    if (S === 'commaown') { rows.forEach(function (r, i) { r['CITY'] = 'c' + i % 2; r['STATE'] = 's' + i % 3; }); st.groupBy = 'CITY,STATE'; st.visibleColumns = [0, 1, 2, 3, 4, 5, 6, 7]; st.columnOrder = [0, 1, 2, 3, 4, 5, 6, 7]; }
    if (S === 'datecomma') { jfOf('due').label = 'Due, final'; st.groupBy = 'Due, final:ym'; st.visibleColumns = [1, 0, 2, 3, 4]; }
    if (S === 'datedbg') { st.groupBy = '__JOURNAL_FIELD__due:ym'; st.visibleColumns = [1, 0, 2, 3, 4]; }
    if (S === 'datedbgb') { st.groupBy = 'Due:ym'; st.visibleColumns = [1, 0, 2, 3, 4]; }
    if (S === 'textwhostats') st.viewOptions.journalToggleWho = true;
    if (S === 'datestats') { window.__J.fields.due = {}; [['2026-03-05', 1], ['2026-03-05', 4], ['2025-12-31', 8], ['2026-10-01', 20]].forEach(function (x) { window.__J.fields.due[K(x[1])] = { v: x[0], by: 'lee', at: '2026-11-11 09:00:00' }; }); }
    // the report's own column NOTES (notes-11)
    if (S === 'noteslist') { rows.forEach(function (r, i) { r['NOTES'] = 'n' + i % 3; }); st.visibleColumns = [0, 1, 2, 3, 4, 5, 6]; st.columnOrder = [0, 1, 2, 3, 4, 5, 6]; }
    // data columns with the names of journal columns, now or once (defs-6)
    if (S === 'datesame') {
      var TXT = ['12/01/2026', '03/02/2026', '11/30/2025', '01/15/2027'], PR = ['Waiting on PI', 'Done', 'Not started'];
      rows.forEach(function (r, i) {
        r['DUE'] = TXT[i % 4]; r['DEADLINE'] = TXT[(i + 1) % 4]; r['PROGRESS'] = PR[i % 3];
        r['TASKS'] = '@@JSON' + JSON.stringify([{ PROGRESS: 'Waiting on PI', STAGE: 'Withdrawn' }, { PROGRESS: 'Done', STAGE: 'Done' }, { PROGRESS: 'Not started', STAGE: 'Waiting on PI' }]);
      });
      jfOf('status').oldLabels = ['Stage'];
      st.columnOrder = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]; st.visibleColumns = ['#', 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
      st.sortCriteria = [{ colIdentifier: 'DUE', direction: 'asc' }];
    }
    // custom code that draws cells (table-11): by the column's old name, and a journal column in rewrite()
    if (S === 'textfmt') {
      st.reportSnippet = "format(cell, Todo, Todo contains 'PI', 'background-color: rgb(255, 0, 0)')\n"
        + "rewrite(TITLE, '{val} ({Next step})')\nrewrite(STATUS, '{Todo}|{Reviewed}|{Progress}|{Notes}|{AMOUNT}')";
      st.visibleColumns = ['#', 0, 1, 2, 3, 4, 5];
    }
//FIXTURE-END

  // ---- shared helpers of these scenarios ----
  var G = function (n) { return JR.get(n); };
  function kids(el) { return Array.prototype.filter.call(el ? el.children : [], function (c) { return c.classList.contains('group-wrapper'); }); }
  function labelOf(w) { return w.getAttribute('data-group-key') || (w.querySelector('.group-name') || {}).textContent; }
  function top0() { return kids(document.getElementById('groupedResultsContainer')); }
  function tree() { return top0().map(function (w) { return { l: w.hasAttribute('data-group-other') ? '(Other)' : labelOf(w), kids: kids(w.querySelector(':scope > .group-content')).map(labelOf) }; }); }
  // one grouping applied through the dialog's own form and button
  async function group(levels, agg, sort, limit, depth) {
    window.__SPEC = { v: 1, levels: levels, agg: agg || null, sort: sort || 'label|asc', limit: limit || null, startDepth: depth || 0 };
    G('_groupApplySnapshotToDialog(window.__SPEC)');
    G("currentGroupSort = { key: window.__SPEC.sort.split('|')[0], dir: window.__SPEC.sort.split('|')[1] }");
    var done = G('_pnbRgvDone');
    $('#confirmGroupingBtn').click();
    await until(function () { return G('_pnbRgvDone') !== done; }, 8000);
    await sleep(250);
    return tree();
  }
  var J1 = function (v) { return JSON.stringify(v); };
  var CUR = function () { return (G('currentGroupingColumns') || []).slice(); };
  function bands() { return top0().filter(function (w) { return w.getClientRects().length > 0; }).map(labelOf); }
  async function box(q) { $('#tableSearch').val(q); JR.runTableSearch(); await sleep(450); return bands(); }
  function kept() { return flatRows().filter(function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none'; }).map(function (tr) { return rowIndexOf(tr) + 1; }).sort(function (a, b) { return a - b; }); }
  async function rerun(grouped) {
    var q = window.__queryDone, d = G('_pnbRgvDone');
    $('#executeQuery').click();
    await until(function () { return window.__queryDone > q; }, 15000);
    if (grouped) await until(function () { return G('_pnbRgvDone') !== d; }, 6000);
    await until(function () { return !window.__jPending; }, 5000);
    await sleep(900);
  }

  S.dategsort = async function () {
    var names = function (t) { return t.map(function (g) { return g.l; }); };
    var t = await group(['TITLE'], { column: 'Due', type: 'min' }, 'summary|asc');
    rec('GO-due', J1(names(t)) === J1(['Dunn', 'Baker', 'Clark', 'Adams']), 'earliest Due, low-high: ' + J1(names(t)));
    t = await group(['TITLE'], { column: 'Due', type: 'min' }, 'summary|asc', { n: 2, dir: 'top', other: true });
    rec('GO-due-top2', J1(names(t)) === J1(['Dunn', 'Baker', '(Other)']), 'Top 2: ' + J1(names(t)));
    t = await group(['TITLE'], { column: 'APPROVAL DATE', type: 'min' }, 'summary|desc');
    rec('GO-oracle', J1(names(t)) === J1(['Baker', 'Clark', 'Adams', 'Dunn']), 'earliest APPROVAL DATE (30-JAN-26 ...), high-low: ' + J1(names(t)));
    t = await group(['TITLE'], { column: 'AMOUNT', type: 'median' }, 'summary|desc');
    rec('GO-median', J1(names(t)) === J1(['Baker', 'Dunn', 'Adams', 'Clark']), 'Median of AMOUNT 600 / 300 / 20 / 2: ' + J1(names(t)));
    t = await group(['TITLE'], { column: 'AMOUNT', type: 'range' }, 'summary|desc');
    rec('GO-range', J1(names(t)) === J1(['Clark', 'Baker', 'Dunn', 'Adams']), 'Range 8999 / 600 / 296 / 0: ' + J1(names(t)));
    t = await group(['TITLE'], { column: 'AMOUNT', type: 'stddev' }, 'summary|asc');
    rec('GO-stddev', J1(names(t)) === J1(['Adams', 'Dunn', 'Baker', 'Clark']), 'Std Dev, low-high: ' + J1(names(t)));
    t = await group(['TITLE'], { column: 'Due', type: 'count_blank' }, 'summary|asc');
    rec('GO-blank', J1(names(t)) === J1(['Dunn', 'Clark', 'Baker', 'Adams']), 'Blank of Due 3 / 4 / 5 / 6: ' + J1(names(t)));
    t = await group(['TITLE'], { column: 'PROTOCOL TYPE', type: 'mode' }, 'summary|asc');
    rec('GO-mode', J1(names(t)) === J1(['Clark', 'Baker', 'Dunn', 'Adams']), 'Mode: apple, Fig, fig, pear (a tie by name): ' + J1(names(t)));
    t = await group(['STATUS'], null, 'count|desc');
    rec('GO-count-tie2', J1(names(t)) === J1(['Closed', 'Held', 'Open']), 'twelve rows each, Open met first: ' + J1(names(t)));
    t = await group(['STATUS'], null, 'count|desc', { n: 1, dir: 'top', other: false });
    rec('GO-count-tie-top1', J1(names(t)) === J1(['Closed']), 'Top 1 of those: ' + J1(names(t)));
    t = await group(['TITLE'], null, 'count|desc');
    rec('GO-count-tie', J1(names(t)) === J1(['Adams', 'Baker', 'Clark', 'Dunn']), 'nine rows each: ' + J1(names(t)));
    // two levels
    t = await group(['TITLE', 'STATUS'], { column: 'AMOUNT', type: 'sum' }, 'summary|desc');
    var bad = [];
    t.forEach(function (g) {
      var sum = {};
      FX.forEach(function (r) { if (r.TITLE === g.l) sum[r.STATUS] = (sum[r.STATUS] || 0) + parseFloat(r.AMOUNT.slice(1)); });
      var want = Object.keys(sum).sort(function (a, b) { return (sum[b] - sum[a]) || (a < b ? -1 : 1); });
      if (J1(want) !== J1(g.kids)) bad.push(g.l + ': ' + J1(g.kids) + ' want ' + J1(want));
    });
    rec('GO-inner-sum', !bad.length && J1(names(t)) === J1(['Clark', 'Baker', 'Dunn', 'Adams']), J1(names(t)) + ' ' + (bad.join('; ') || 'inner levels by their sums'));
    t = await group(['TITLE', 'STATUS'], null, 'label|desc');
    rec('GO-inner-za', J1(names(t)) === J1(['Dunn', 'Clark', 'Baker', 'Adams']) && t.every(function (g) { return J1(g.kids) === J1(['Open', 'Held', 'Closed']); }), J1(t));
    t = await group(['TITLE', 'STATUS'], null, 'label|asc');
    var offered = G('getColumnsForGrouping()') || {};
    rec('GO-no-notes', !(offered.visible || []).concat(offered.hidden || []).some(function (n) { return /^notes$/i.test(n); }), 'offered: ' + J1(offered.visible));
    rec('GO-inner-az', t.every(function (g) { return J1(g.kids) === J1(['Closed', 'Held', 'Open']); }) && J1(names(t)) === J1(['Adams', 'Baker', 'Clark', 'Dunn']), J1(t));
    // each person has one word five times and four others once: by the number of rows, neither the order by name nor that turned round
    t = await group(['TITLE', 'PROTOCOL TYPE'], { column: 'AMOUNT', type: 'sum' }, 'count|asc');
    var t2 = await group(['TITLE', 'PROTOCOL TYPE'], { column: 'AMOUNT', type: 'sum' }, 'count|desc'), ONCE = ['zz 5', 'zz 6', 'zz 7', 'zz 8'], WD = { Adams: 'pear', Baker: 'Fig', Clark: 'apple', Dunn: 'fig' };
    rec('GO-inner-count', t.length === 4 && t2.length === 4 && t.every(function (g) { return J1(g.kids) === J1(ONCE.concat([WD[g.l]])); }) && t2.every(function (g) { return J1(g.kids) === J1([WD[g.l]].concat(ONCE)); }),
        'fewer rows first: ' + J1(t) + ' more rows first: ' + J1(t2));
    // the marks landing after the groups were ranked: out of order at any level draws them again
    t = await group(['TITLE', 'STATUS'], { column: 'Due', type: 'min' }, 'summary|asc');
    var F = window._penumbraFieldState, n0 = names(t), k0 = window.__keyOf(FX[0]);   // an Adams row, Open
    rec('GO-state', !!(F && F.due), 'field state keys ' + J1(Object.keys(F || {})) + ', Adams first: ' + J1(t));
    if (F && F.due) {
      F.due[k0] = { v: '2025-01-01', by: 'x', at: '2026-01-01 00:00:00' };
      G('_jBandRankFor = null');
      var c0 = document.querySelector('#groupedResultsContainer .journal-field-cell');
      rec('GO-info', true, 'cell ' + (c0 ? c0.outerHTML.slice(0, 160) : 'none'));
    }
  };

  // table-1, the review: a group is ranked on what its band shows, whatever levels are under it; equal as shown is equal
  S.dategties = async function () {
    var full = function (t) { return t.map(function (g) { return g.l + (g.kids.length ? '[' + g.kids.join(' ') + ']' : ''); }).join(' '); }, GM = window.Penumbra.groupMenu;
    var REST = ' Baker[Closed Open] Clark[Closed Open] Dunn[Closed Open]', c = [
      ['GT-mode-asc', ['TITLE', 'STATUS'], ['PROTOCOL TYPE', 'mode'], 'summary|asc', null, 'Adams[Closed Open]' + REST],
      ['GT-mode-desc', ['TITLE', 'STATUS'], ['PROTOCOL TYPE', 'mode'], 'summary|desc', null, 'Adams[Open Closed]' + REST],
      ['GT-mode-top1', ['TITLE', 'STATUS'], ['PROTOCOL TYPE', 'mode'], 'summary|asc', { n: 1, dir: 'top', other: false }, 'Adams[Closed Open]'],
      ['GT-mintext-asc', ['TITLE', 'STATUS'], ['APPROVAL DATE', 'min'], 'summary|asc', null, 'Adams[Closed Open]' + REST],
      ['GT-mintext-desc', ['TITLE', 'STATUS'], ['APPROVAL DATE', 'min'], 'summary|desc', null, 'Adams[Open Closed]' + REST],
      ['GT-cents', ['TITLE'], ['AMOUNT', 'sum'], 'summary|asc', null, 'Dunn Adams Baker Clark'],
      ['GT-split-sum', ['TITLE', 'TAGS:dsemi'], ['AMOUNT', 'sum'], 'summary|asc', null, 'Dunn[x y z] Adams[x] Baker[x] Clark[x]'],   // (2026-12-24, bandonce) a band above a split reads each row once
      ['GT-split-count', ['TITLE', 'TAGS:dsemi'], ['AMOUNT', 'sum'], 'count|desc', null, 'Adams[x] Baker[x] Clark[x] Dunn[x y z]']];
    for (var i = 0; i < c.length; i++) {
      var t = full(await group(c[i][1], { column: c[i][2][0], type: c[i][2][1] }, c[i][3], c[i][4]));
      rec(c[i][0], t === c[i][5], t + (t === c[i][5] ? '' : '   want ' + c[i][5]));
    }
    // the chip counts a row once, as the count beside the name does
    await group(['TITLE', 'TAGS:dsemi'], { column: 'AMOUNT', type: 'sum' }, 'label|desc');
    GM.sort('count', 'desc'); await sleep(200);
    var ch = full(tree()), pills = top0().map(function (w) { return (w.querySelector('.group-count') || {}).textContent; });
    rec('GT-split-chip', ch === c[7][5] && J1(pills) === J1(['9', '9', '9', '9']), ch + ' counts ' + J1(pills));
    GM.sort('summary', 'asc'); await sleep(200);
    ch = full(tree());
    rec('GT-split-chip-sum', ch === c[6][5], ch);
  };

  // table-9 and table x-1: a filter on the group summary, by the page and by the builder's count
  S.datemode = async function () {
    await group(['TITLE'], { column: 'PROTOCOL TYPE', type: 'mode' }, 'label|asc');
    var L = '{Mode of PROTOCOL TYPE}', W = { Adams: 'pear', Baker: 'Fig', Clark: 'apple', Dunn: 'fig' };
    var one = async function (id, q, want) {
      var b = await box(q), pv = G('_previewGroupedAggMatch(' + J1(q) + ')');
      rec(id, J1(b) === J1(want), q + ' keeps ' + J1(b) + ', want ' + J1(want));
      rec(id + '-n', !!pv && pv.groups === want.length, 'the builder: ' + J1(pv) + ', want ' + want.length + ' groups');
    };
    await one('GM-eq', L + " = 'pear'", ['Adams']);
    await one('GM-case', L + ' = FIG', ['Baker', 'Dunn']);
    await one('GM-ne', L + ' != pear', ['Baker', 'Clark', 'Dunn']);
    await one('GM-contains', L + ' contains ea', ['Adams']);
    await one('GM-regex', L + ' = /^(?:apple|pear)$/', ['Adams', 'Clark']);
    // every other operator: what the row filter says of a cell holding the band's value
    var DIF = [];
    ['> fig', '<= pear', '= //Fig//', '!= //Fig//', '= empty', '!= empty', '!= /^f/', '= 1-5'].forEach(function (q) {
      window.__CQ = q;
      Object.keys(W).forEach(function (p) {
        window.__CV = W[p];
        var c = G("(function () { var x = parseAdvancedQuery('{V} ' + window.__CQ, ['V'])[0], m = new Map([['V', window.__CV]]); return [evaluateParsedQuery(m, [x], ['V']), _pnbGroupSummaryTextTest(window.__CV, x)]; })()");
        if (!c || c[0] !== c[1]) DIF.push(q + ' on ' + W[p] + ': ' + J1(c));
      });
    });
    rec('GM-as-a-cell', !DIF.length, DIF.length ? DIF.join('; ') : 'eight conditions on four values, the same answer as on a cell');
    // each value the filter box offers finds its groups
    await box('');
    var vals = G('_pnbGroupSummaryValues()'), off = [];
    for (var vi = 0; vi < vals.length; vi++) {
      var fb = await box(L + " = '" + vals[vi] + "'"), fw = Object.keys(W).filter(function (p) { return W[p].toLowerCase() === vals[vi].toLowerCase(); });
      if (J1(fb) !== J1(fw) || !fw.length) off.push(vals[vi] + ' keeps ' + J1(fb));
    }
    rec('GM-offered', vals.length >= 3 && !off.length, 'values offered: ' + J1(vals) + (off.length ? '; ' + off.join('; ') : ', each finds its groups'));
    await box('');
    await group(['TITLE'], { column: 'AMOUNT', type: 'median' }, 'label|asc');
    await one('GM-median', '{Median of AMOUNT} > 100', ['Baker', 'Dunn']);
    await box('');
    await group(['TITLE'], { column: 'AMOUNT', type: 'range' }, 'label|asc');
    await one('GM-range', '{Range of AMOUNT} >= 600', ['Baker', 'Clark']);
    await box('');
    await group(['TITLE'], { column: 'AMOUNT', type: 'stddev' }, 'label|asc');
    await one('GM-stddev', '{Std Dev of AMOUNT} = 0', ['Adams']);
    await box('');
    await group(['TITLE'], { column: 'Due', type: 'count_blank' }, 'label|asc');
    await one('GM-blank', '{Blank of Due} > 4', ['Adams', 'Baker']);
    await box('');
    await group(['TITLE'], { column: 'Due', type: 'min' }, 'label|asc');
    await one('GM-date', '{Min of Due} < 2026-05-01', ['Baker', 'Dunn']);
    await box('');
  };

  // the status bar chip's sort, and the summaries worked out again after a value is cleared
  S.datechip = async function () {
    var names = function (t) { return t.map(function (g) { return g.l; }); }, GM = window.Penumbra.groupMenu;
    var t = await group(['TITLE'], { column: 'Due', type: 'min' }, 'label|asc');
    GM.sort('summary', 'asc'); await sleep(200);
    rec('GC-due', J1(names(tree())) === J1(['Dunn', 'Baker', 'Clark', 'Adams']), 'the chip, earliest Due low-high: ' + J1(names(tree())));
    t = await group(['TITLE'], { column: 'PROTOCOL TYPE', type: 'mode' }, 'label|asc');
    GM.sort('summary', 'asc'); await sleep(200);
    rec('GC-mode', J1(names(tree())) === J1(['Clark', 'Baker', 'Dunn', 'Adams']), 'the chip, Mode low-high: ' + J1(names(tree())));
    GM.sort('count', 'desc'); await sleep(200);
    rec('GC-count-tie', J1(names(tree())) === J1(['Adams', 'Baker', 'Clark', 'Dunn']), 'the chip, nine rows each: ' + J1(names(tree())));
    t = await group(['TITLE', 'STATUS'], { column: 'AMOUNT', type: 'sum' }, 'label|asc', null, 3);
    GM.sort('summary', 'desc'); await sleep(200);
    var c = tree(), want = await group(['TITLE', 'STATUS'], { column: 'AMOUNT', type: 'sum' }, 'summary|desc', null, 3);
    rec('GC-inner', J1(c) === J1(want), 'the chip ' + J1(c) + ' the dialog ' + J1(want));
    // limit 2, then the chip
    t = await group(['TITLE'], { column: 'Due', type: 'min' }, 'summary|asc', { n: 2, dir: 'top', other: true });
    GM.sort('label', 'asc'); await sleep(200);
    rec('GC-info-limit', true, 'Top 2 by earliest Due ' + J1(names(t)) + ', then the chip by label: ' + J1(names(tree())));
    // Adams: Held 2026-11-20, Open 2027-05-01, Closed 2027-05-02; Open's only date cleared
    t = await group(['TITLE', 'STATUS'], { column: 'Due', type: 'min' }, 'summary|asc', null, 3);
    var ad = t.filter(function (g) { return g.l === 'Adams'; })[0];
    rec('GC-before', !!ad && J1(ad.kids) === J1(['Held', 'Open', 'Closed']) && t[3] === ad, J1(t));
    var rk = window.__keyOf(FX[12]), cell = null;
    Array.prototype.forEach.call(document.querySelectorAll('#groupedResultsContainer td[data-column="__JOURNAL_FIELD__due"] .journal-field-cell'), function (b) { if (b.getAttribute('data-row-key') === rk) cell = cell || b; });
    var ok = cell ? await pick(cell, 'Clear') : false;
    await sleep(1200);
    ad = tree().filter(function (g) { return g.l === 'Adams'; })[0];
    rec('GC-after', ok && !!ad && J1(ad.kids) === J1(['Open', 'Held', 'Closed']), 'cell ' + (cell ? 'found' : 'none') + ', cleared ' + ok + ': ' + J1(tree()) + ' server ' + J1(window.__J.fields.due[rk] || null));
  };

  // defs-4: a comma in a journal column's name, in a report saved before the fix
  S.commaold = async function () {
    var ALL = ['Waiting on PI', 'Done', 'Withdrawn', '[Blank]'], INT = ['__JOURNAL_FIELD__status', 'STATUS'];
    var note = toastText(), covers = [], lo = document.getElementById('loadingOverlay');
    if (lo) new MutationObserver(function () { covers.push(lo.textContent); }).observe(lo, { childList: true, subtree: true, characterData: true });
    rec('CL-open', J1(CUR()) === J1(INT) && J1(bands()) === J1(ALL), J1(CUR()) + ' ' + J1(tree()));
    // the header menu's "Restore default grouped view" is for another view than the one the report opens with
    var rst = function () { return window.Penumbra.colMenu.groupViewItems().some(function (x) { return x.act === 'restoreDefault'; }); }, r0 = rst();
    window.__GS = JSON.stringify(G('currentGroupSort')); G("currentGroupSort = { key: 'count', dir: 'desc' }");
    var r1 = rst(); G('currentGroupSort = JSON.parse(window.__GS)');
    rec('CL-restore', r0 === false && r1 === true, 'offered as opened: ' + r0 + ', with another sort: ' + r1 + ' (saved ' + J1((window._reportDefaultGroup || {}).groupBy) + ')');
    rec('CL-quiet', !/dropped|removed|no longer|not in/i.test(note), 'notices: ' + note.slice(0, 300));
    // nobody changed anything: the grouping as saved and the one on screen compare as one (the unsaved chip, the kept view)
    window.__ST0 = JR.buildStateObject();
    var sm = G("[{ groupBy: 'City, State,STATUS' }, { groupBy: 'Town, State, STATUS' }, window.__ST0].map(function (s) { return _pnbMyViewGroupParts(_pnbMyViewGroupOf(s)).by; })");
    rec('CL-same', sm[0] === sm[2] && sm[1] === sm[2] && !!sm[2], 'as saved, by the old name, on screen: ' + J1(sm));
    await rerun(true);
    var cw = covers.filter(function (c) { return /Re-grouping/.test(c); })[0] || '';
    rec('CL-cover', /Re-grouping by City, State, STATUS\.\.\./.test(cw), 'the cover: ' + (cw || J1(covers.slice(0, 3))).slice(-160));
    rec('CL-run', J1(CUR()) === J1(INT) && J1(bands()) === J1(ALL), 'after Run: ' + J1(CUR()) + ' ' + J1(bands()) + ' ' + toastText().slice(0, 200));
    // the dialog on it
    G('_groupPopulateLevels(getColumnsForGrouping(), currentGroupingColumns)');
    var l1 = $('#groupingColumnSelector .pcs-selected').text().trim(), l2 = $('#groupingColumnSelector2 .pcs-dropdown').text();
    rec('CL-dialog', l1 === 'City, State' && l2.indexOf('City, State') === -1 && $('#groupingColumnSelector2 .pcs-selected').text().trim() === 'STATUS',
        'level 1 "' + l1 + '", level 2 "' + $('#groupingColumnSelector2 .pcs-selected').text().trim() + '", its list has it: ' + (l2.indexOf('City, State') !== -1));
    // what the dialog hands on (its Apply, a preset, Copy Snippet's levels joined by commas)
    var lv0 = G('_groupLevelsFromDialog()'), it = $('#groupingColumnSelector .pcs-item').filter(function () { return $(this).attr('data-value') === 'City, State'; })[0];
    if (it) it.click();   // ...and with the entry picked from the list, whose value is the name itself
    var lv1 = G('_groupLevelsFromDialog()');
    rec('CL-dialog-levels', J1(lv0) === J1(INT) && !!it && lv1[0] === INT[0], 'the dialog\'s levels: ' + J1(lv0) + ', picked from the list ' + (it ? '' : '(not there) ') + J1(lv1));
    // grouped anew by the name in the list, run, saved
    JR.removeGrouping(); await sleep(400);
    var t = await group(['City, State']);
    rec('CL-new', J1(CUR()) === J1([INT[0]]) && J1(bands()) === J1(ALL), J1(CUR()) + ' ' + J1(bands()));
    var st = JR.buildStateObject();
    rec('CL-state', st.groupBy === INT[0], 'saved as ' + st.groupBy);
    await rerun(true);
    rec('CL-new-run', J1(CUR()) === J1([INT[0]]) && J1(bands()) === J1(ALL), 'after Run: ' + J1(CUR()) + ' ' + J1(bands()));
    rec('CL-old-name', J1(G('penumbraGroupLevelsOf("Town, State,STATUS")')) === J1(INT) && J1(G('penumbraGroupLevelsOf("STATUS,Town,State")')) === J1(['STATUS', INT[0]])
        && J1(G('penumbraGroupLevelsOf("TITLE, STATUS")')) === J1(['TITLE', 'STATUS']) && J1(G('penumbraGroupLevelsOf("City")')) === J1(['City']),
        [G('penumbraGroupLevelsOf("Town, State,STATUS")'), G('penumbraGroupLevelsOf("STATUS,Town,State")'), G('penumbraGroupLevelsOf("TITLE, STATUS")')].map(J1).join(' '));
    var w = G("_pnbMyViewGroupWords({ by: '__JOURNAL_FIELD__status:ym,STATUS' })"), l = G("_pnbViewLinkDescribe({ m: 'group', g: { by: '__JOURNAL_FIELD__status,STATUS' } }, [], null)");
    rec('CL-words', /^City, State \(.+\) > STATUS$/.test(w || ''), w);
    rec('CL-link-info', true, 'a link says (the worker "dash"): ' + J1(l));
    // Quick actions' / a snippet's own grouping
    JR.removeGrouping(); await sleep(400);
    var d = G('_pnbRgvDone');
    window.__SP2 = { v: 1, levels: ['STATUS', 'City, State'], agg: null, sort: 'label|asc', limit: null, startDepth: 0 };
    window.Penumbra.groupApi.apply(window.__SP2);
    await until(function () { return G('_pnbRgvDone') !== d; }, 8000); await sleep(300);
    rec('CL-api', J1(CUR()) === J1([INT[1], INT[0]]) && J1(bands()) === J1(['Approved', 'Closed']), J1(CUR()) + ' ' + J1(tree()));
    // js/penumbra_groupapply.js compares the levels it asked for with the ones on screen: another name read as "could not be applied"
    rec('CL-api-same', J1(window.__SP2.levels) === J1(CUR()), 'asked for ' + J1(window.__SP2.levels) + ', on screen ' + J1(CUR()));
  };
  // ...where the report has columns CITY and STATE, "City, State" is those two
  S.commaown = async function () {
    rec('CO-two', J1(CUR().map(function (c) { return c.toUpperCase(); })) === J1(['CITY', 'STATE']) && J1(bands()) === J1(['c0', 'c1']), J1(CUR()) + ' ' + J1(tree()));
    await rerun(true);
    rec('CO-run', J1(CUR().map(function (c) { return c.toUpperCase(); })) === J1(['CITY', 'STATE']), 'after Run ' + J1(CUR()) + ' ' + J1(bands()));
  };
  // ...a date column's, by month
  S.datecomma = async function () {
    await until(function () { return bands().length > 2; }, 5000);
    var b = bands();
    rec('CD-open', J1(CUR()) === J1(['__JOURNAL_FIELD__due:ym']) && b.length > 1 && b[b.length - 1] === '[Blank]', J1(CUR()) + ' ' + J1(b));
    await rerun(true);
    rec('CD-run', J1(CUR()) === J1(['__JOURNAL_FIELD__due:ym']) && J1(bands()) === J1(b) && b.length > 1, 'after Run ' + J1(CUR()) + ' ' + J1(bands()));
    G('_groupPopulateLevels(getColumnsForGrouping(), currentGroupingColumns)');
    rec('CD-dialog', $('#groupingColumnSelector .pcs-selected').text().trim() === 'Due, final', $('#groupingColumnSelector .pcs-selected').text().trim() + ' | value ' + $('#groupingColumnSelector .pcs-selected').attr('data-value'));
  };

  var dbg = async function () {
    var o = [], t0 = Date.now(), all = function () { return Array.prototype.map.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper'), function (w) { return labelOf(w) + '/' + w.getClientRects().length + '/' + w.querySelectorAll('tr[data-row-index]').length; }); };
    for (var i = 0; i < 12; i++) { o.push((Date.now() - t0) + ':' + bands().length); await sleep(400); }
    var tok = CUR()[0], P = window.Penumbra, L = P.journalFieldBucketLabel(tok), m = JR.master(), F = P.fields;
    rec('DBG', true, J1(CUR()) + ' ' + o.join(' ') + ' col ' + (document.querySelector('#groupedResultsContainer .group-wrapper') || document.body).getAttribute('data-group-col') + ' errs ' + J1(window.__errors));
    rec('DBG-label', true, (L ? J1([L(m[2]), L(m[6]), L(m[9]), L(m[0])]) : 'none') + ' type ' + F.typeOf('due') + ' isDateCol ' + F.isDateCol(tok.split(':')[0]) + ' labelOf ' + J1([K[1], K[3], K[7], K[10]].map(function (k) { return F.labelOf('due', k); }))
      + ' spec ' + J1(G('pivotParseFieldToken(' + J1(tok) + ')')) + ' names ' + J1(P.journalSearchColumnNames()));
    rec('DBG-bands', true, J1(all()) + ' state ' + J1((window._penumbraFieldState || {}).due || null).slice(0, 300));
    window.__ORD = $('#tableHeader th').filter(function () { return this.style.display !== 'none'; }).map(function () { return $(this).data('column'); }).get();
    G('rebuildGroupedView(window.__ORD)'); await sleep(900);
    rec('DBG-again', true, 'drawn again by hand: ' + J1(all()));
  };
  S.datedbg = dbg; S.datedbgb = dbg;

  // notes-11
  S.noteslist = async function () {
    var c = G('getColumnsForGrouping()') || {}, all = (c.visible || []).concat(c.hidden || []);
    rec('NL-offered', all.filter(function (n) { return /^notes$/i.test(n); }).length === 1 && all.indexOf('NOTES') !== -1, J1(all));
    rec('NL-info', true, 'heading ' + $('#tableHeader th[data-colname="__JOURNAL_NOTES"]').length + ', whole answer ' + J1(c).slice(0, 700));
    var t = await group(['NOTES']);
    rec('NL-group', J1(bands()) === J1(['n0', 'n1', 'n2']), J1(CUR()) + ' ' + J1(bands()));
  };

  // defs-6
  S.datesame = async function () {
    var col = function (name) { return flatRows().map(function (tr) { return FX[parseInt((tr.querySelector("td[data-column='#']") || {}).textContent, 10) - 1]; }); };
    var runs = function (name) { var o = [], m = JR.master(); m.forEach(function (r) { var v = r.get(name); if (o[o.length - 1] !== v) o.push(v); }); return o; };
    var shown = function (name) {
      var th = document.querySelector('#tableHeader th[data-colname="' + name + '"]'), id = th && th.getAttribute('data-column'), o = [];
      flatRows().forEach(function (tr) { var td = tr.querySelector('td[data-column="' + id + '"]'), v = td ? td.textContent.trim() : '?'; if (o[o.length - 1] !== v) o.push(v); });
      return o;
    };
    var sort = async function (name, dir) { G('penumbraHeaderSort(document.querySelector(\'#tableHeader th[data-colname="' + name + '"]\'), "' + dir + '")'); await sleep(500); };
    var DAYS = ['11/30/2025', '03/02/2026', '12/01/2026', '01/15/2027'];
    rec('DS-saved', J1(shown('DUE')) === J1(DAYS), 'saved sort by DUE: ' + J1(shown('DUE')));
    await sort('DUE', 'desc');
    rec('DS-desc', J1(shown('DUE')) === J1(DAYS.slice().reverse()), J1(shown('DUE')));
    await sort('DEADLINE', 'asc');
    rec('DS-old', J1(shown('DEADLINE')) === J1(DAYS), 'a column with its old name: ' + J1(shown('DEADLINE')));
    await sort('PROGRESS', 'asc');
    rec('DS-pick', J1(shown('PROGRESS')) === J1(['Done', 'Not started', 'Waiting on PI']), J1(shown('PROGRESS')));
    await sort('__JOURNAL_FIELD__status', 'asc');
    var o = shown('__JOURNAL_FIELD__status').filter(Boolean);
    rec('DS-journal', J1(o) === J1(['Waiting on PI', 'Done', 'Withdrawn']), 'the journal\'s own, in its options\' order: ' + J1(shown('__JOURNAL_FIELD__status')));
    await sort('__JOURNAL_FIELD__due', 'asc');
    rec('DS-journal-day', !!G("getCustomSortComparator('__JOURNAL_FIELD__due')") && !G("getCustomSortComparator('DUE')"), J1(shown('__JOURNAL_FIELD__due')));
    // a table inside a cell with such a column: PROGRESS, which the data has too, and STAGE (an old name of it), which it has not
    var innerBy = async function (name, at) {
      var cont = document.querySelector('#resultsTable .nested-json-container'), hs = cont ? cont.querySelectorAll('.nested-json-header .nested-json-cell') : [], hp = null;
      Array.prototype.forEach.call(hs, function (h) { if (h.textContent.indexOf(name) !== -1) hp = h; });
      if (hp) { $(hp).trigger('click'); await sleep(400); }
      cont = document.querySelector('#resultsTable .nested-json-container');
      return cont ? Array.prototype.map.call(cont.querySelectorAll('.nested-json-row'), function (r) { return (r.querySelectorAll('.nested-json-cell')[at] || {}).textContent; }) : [];
    };
    var i1 = await innerBy('PROGRESS', 0);
    rec('DS-inner', J1(i1.filter(function (x) { return !/PROGRESS/.test(x); })) === J1(['Done', 'Not started', 'Waiting on PI']), 'inner table by PROGRESS: ' + J1(i1));
    var i2 = await innerBy('STAGE', 1);
    rec('DS-inner-only', J1(i2.filter(function (x) { return !/STAGE/.test(x); })) === J1(['Done', 'Waiting on PI', 'Withdrawn']), 'inner table by STAGE: ' + J1(i2));
    // bands of the data column by its own order, and of the journal's by its options'
    var t = await group(['PROGRESS']);
    rec('DS-bands', J1(bands()) === J1(['Done', 'Not started', 'Waiting on PI']), J1(CUR()) + ' ' + J1(bands()));
    t = await group(['__JOURNAL_FIELD__status']);
    rec('DS-bands-journal', J1(bands()) === J1(['Waiting on PI', 'Done', 'Withdrawn', '[Blank]']), J1(CUR()) + ' ' + J1(bands()));
  };

  // table-11
  S.textfmt = async function () {
    var td = function (i, name) {
      var th = document.querySelector('#tableHeader th[data-colname="' + name + '"]'), id = th && th.getAttribute('data-column'), out = null;
      flatRows().forEach(function (tr) { if (rowIndexOf(tr) === i) out = tr.querySelector('td[data-column="' + id + '"]'); });
      return out;
    };
    var N = '__JOURNAL_FIELD__nextstep', red = flatRows().map(rowIndexOf).filter(function (i) { var c = td(i, N); return c && /rgb\(255, 0, 0\)/.test(c.getAttribute('style') || ''); });
    rec('TF-format', J1(red) === J1([2, 22]), 'coloured rows ' + J1(red));
    var t3 = td(2, 'TITLE'), t10 = td(9, 'TITLE'), t1 = td(0, 'TITLE');
    rec('TF-rewrite', t3 && t3.textContent.trim() === FX[2].TITLE + ' (Call the PI)' && t1.textContent.trim() === FX[0].TITLE + ' ()', (t3 && t3.textContent) + ' | ' + (t1 && t1.textContent));
    rec('TF-markup', t10 && t10.textContent.trim() === FX[9].TITLE + ' (Wait for the <b>sponsor</b> & reply)' && !t10.querySelector('b'), t10 && t10.innerHTML);
    var s3 = td(2, 'STATUS'), s1 = td(0, 'STATUS');
    rec('TF-kinds', s3 && s3.textContent.trim() === 'Call the PI|1|Waiting on PI||' + FX[2].AMOUNT && s1.textContent.trim() === '|0|||' + FX[0].AMOUNT, (s3 && s3.textContent) + ' ## ' + (s1 && s1.textContent));
    // the value changes: the cells follow
    var ok = await pick(flatCellFor(K[1]), 'Done');
    await sleep(1500);
    s1 = td(0, 'STATUS');
    rec('TF-follows', ok && s1.textContent.trim() === '|0|Done||' + FX[0].AMOUNT, 'picked ' + ok + ': ' + s1.textContent);
    var h = G("_pnbCopyColumnHeader('todo', true)"), h2 = G("_pnbCopyColumnHeader('Todo')");
    rec('TF-copy-col', h && h.length === 1 && h.data('colname') === N && h2 && h2.data('colname') === N, 'copy(column) by the old name: ' + (h && h.length) + ' ' + (h && h.data('colname')));
    var line = G("_tplRenderHeaderLine('{TITLE},{Todo},{Next step},{REVIEWED}')");
    rec('TF-header-line', line === 'TITLE,Next step,Next step,Reviewed', 'a download\'s header line: ' + line);
  };

  // table-2: the stats' numbers, and each click's filter
  async function stats(col, tag, want) {
    var A = window.Penumbra.headerMenu, p = A.colProfile(col), lab = window.Penumbra.journalLabelOf(col), ref = window.Penumbra.filterColName ? window.Penumbra.filterColName(col) : '{' + lab + '}', all = kept();
    rec(tag + '-numbers', p && p.rows === 36 && p.values === want.values && p.empty === 36 - want.values && p.unique === want.unique && J1(p.top[0]) === J1(want.top),
        J1({ rows: p.rows, values: p.values, empty: p.empty, unique: p.unique, top: p.top, date: p.date, len: p.len, num: p.num }));
    if (!p || !p.top || !p.top.length) { ['empty', 'filled', 'once', 'top', 'dup-many'].forEach(function (k) { rec(tag + '-' + k, false, 'no values, no line to click'); }); return; }
    if (want.date) rec(tag + '-ends', !!p.date && J1(p.date) === J1(want.date), J1(p.date) + ' want ' + J1(want.date));
    var click = async function (id, fn, rows) {
      $('#tableSearch').val(''); JR.runTableSearch(); await sleep(250);
      var r = fn(); await sleep(500);
      var q = $('#tableSearch').val(), k = kept();
      rec(tag + '-' + id, r !== false && (rows ? J1(k) === J1(rows) : k.length > 0 && k.length <= filled.length) && q.indexOf('__JOURNAL') === -1 && (q.indexOf(ref + ' ') === 0 || q.indexOf(ref.replace(/([}'"]?)$/, ':copies$1') + ' ') === 0), q + ' keeps ' + J1(k) + (k.length > 8 ? '' : ' want ' + J1(rows)));
    };
    var filled = want.rows, blank = all.filter(function (i) { return filled.indexOf(i) === -1; });
    await click('empty', function () { return A.filterApply(col, ['']); }, blank);
    await click('filled', function () { return A.filterDuplicates(col, 'filled'); }, filled);
    await click('once', function () { return A.filterDuplicates(col, 'once'); }, want.once);
    await click('top', function () { return A.filterAdd(col, p.top[0].v, false); }, want.topRows);
    if (p.dup && p.dup.list) await click('dup', function () { return A.filterApply(col, p.dup.list); }, want.dup);
    await click('dup-many', function () { return A.filterDuplicates(col); }, want.dup);
    for (var i = 0; i < p.top.length; i++) await click('top' + i, (function (v) { return function () { return A.filterAdd(col, v, false); }; })(p.top[i].v), want.each[i] || null);
    if (p.ends) { await click('min', function () { return A.filterApply(col, p.ends.min); }, want.min); await click('max', function () { return A.filterApply(col, p.ends.max); }, want.max); }
    $('#tableSearch').val(''); JR.runTableSearch(); await sleep(250);
  }
  S.textstats = async function () {
    await stats('__JOURNAL_FIELD__nextstep', 'TS', { values: 4, unique: 3, top: { v: 'Call the PI', n: 2 }, rows: [3, 7, 10, 23], once: [7, 10], topRows: [3, 23], dup: [3, 23], each: [[3, 23], [7], [10]] });
    await stats('__JOURNAL_FIELD__status', 'TP', { values: 3, unique: 3, top: { v: 'Done', n: 1 }, rows: [3, 7, 23], once: [3, 7, 23], topRows: [23], dup: [], each: [[23], [3], [7]] });
    // beside a filter that is there already; a value after a value; the real menu's own lines
    var A = window.Penumbra.headerMenu, N = '__JOURNAL_FIELD__nextstep';
    $('#tableSearch').val('STATUS = Approved'); JR.runTableSearch(); await sleep(300);
    A.filterAdd(N, 'Call the PI', false); await sleep(300); var q1 = $('#tableSearch').val();
    A.filterAdd(N, 'R\u00e9sum\u00e9 review with the dean', false); await sleep(400);
    var q2 = $('#tableSearch').val(), k2 = kept();
    rec('TS-beside', J1(k2) === J1([3, 7, 23]) && / and STATUS = Approved$/.test(q2) && (q2.match(/next step/gi) || []).length === 1, q1 + ' -> ' + q2 + ' keeps ' + J1(k2));
    A.filterApply(N, null); await sleep(400);
    rec('TS-off', /^STATUS = Approved\s*$/.test($('#tableSearch').val()), 'no values: ' + $('#tableSearch').val());
    $('#tableSearch').val(''); JR.runTableSearch(); await sleep(250);
    var th = document.querySelector('#tableHeader th[data-colname="' + N + '"]'), b = th.getBoundingClientRect();
    th.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window, clientX: b.left + 10, clientY: b.top + 8, button: 2 }));
    await until(function () { return !!menuItem('Column stats'); }, 3000);
    var mi = menuItem('Column stats'); if (mi) { clickEl(mi); await sleep(500); }
    var its = Array.prototype.slice.call(document.querySelectorAll('.pnb-hm .pnb-hm-item, .pnb-hm .pnb-hm-info')), txt = its.map(function (x) { return x.textContent.trim(); });
    var line = its.filter(function (x) { return /^Call the PI/.test(x.textContent.trim()); })[0];
    rec('TS-menu', !!line && txt.some(function (x) { return /^With a value\s*4$/.test(x); }) && txt.some(function (x) { return /^Empty\s*32$/.test(x); }), J1(txt.slice(-14)));
    if (line) { clickEl(line); await sleep(500); }
    rec('TS-menu-click', J1(kept()) === J1([3, 23]), $('#tableSearch').val() + ' keeps ' + J1(kept()));
    $('#tableSearch').val(''); JR.runTableSearch(); await sleep(200);
    // a column of the data as before
    A.filterAdd('STATUS', 'Closed', false); await sleep(300);
    rec('TS-data', /^'?STATUS'? = /i.test($('#tableSearch').val()) && kept().length === 9, $('#tableSearch').val() + ' keeps ' + kept().length);
    $('#tableSearch').val(''); JR.runTableSearch(); await sleep(200);
  };
  // the who and when columns
  S.textwhostats = async function () {
    await stats('__JOURNAL_BY__nextstep', 'TW', { values: 4, unique: 4, top: { v: 'kim', n: 1 }, rows: [3, 7, 10, 23], once: [3, 7, 10, 23], topRows: [23], dup: [], each: [[23], [3], [10], [7]] });
    await stats('__JOURNAL_BY__toggle1', 'TX', { values: 2, unique: 2, top: { v: 'lee', n: 1 }, rows: [3, 23], once: [3, 23], topRows: [23], dup: [], each: [[23], [3]] });
    var p = window.Penumbra.headerMenu.colProfile('__JOURNAL_ON__nextstep');
    rec('TO-info', true, J1(p));
    if (p && p.top.length) await stats('__JOURNAL_ON__nextstep', 'TO', { values: 4, unique: p.unique, top: p.top[0], rows: [3, 7, 10, 23], once: p.unique === 4 ? [3, 7, 10, 23] : [], topRows: null, dup: p.unique === 4 ? [] : [3, 7, 10, 23], each: [] });
    else rec('TO-numbers', false, 'no values');
  };
  S.lookupstats = async function () {
    await stats('__JOURNAL_FIELD__reviewer', 'LS', { values: 4, unique: 3, top: { v: 'Smith, John', n: 2 }, rows: [3, 7, 10, 23], once: [3, 10], topRows: [7, 23], dup: [7, 23], each: [[7, 23], [10], [3]] });
  };
  S.datestats = async function () {
    await stats('__JOURNAL_FIELD__due', 'DT', { values: 4, unique: 3, top: { v: '2026-03-05', n: 2 }, rows: [2, 5, 9, 21], once: [9, 21], topRows: [2, 5], dup: [2, 5], each: [[2, 5], [9], [21]],
      date: { min: '2025-12-31', max: '2026-10-01' }, min: [9], max: [21] });
  };
  // The harness writes the page's scripts in with document.write: the journal's first answer can land before penumbra_fields.js runs
  // (index.php's defer order rules that out) and no value is there. Asked once more, as the picklist suite does.
  Object.keys(S).forEach(function (k) {
    var f = S[k];
    if (!/^(date(gsort|mode|chip|comma|same|dbgb?|stats)|comma(old|own)|noteslist|textfmt|textstats|textwhostats|lookupstats)$/.test(k)) return;
    S[k] = async function () {
      var F = window.Penumbra.fields, was = F && F.loaded();
      if (F && !was) { await until(function () { return F.loaded(); }, 1500); }
      if (F && !F.loaded()) { window.Penumbra.journalHost.reload({ quiet: true }); await until(function () { return F.loaded(); }, 5000); await sleep(1200); }
      rec('ready-' + k, !F || F.loaded(), 'values there at once: ' + was);
      return f.apply(this, arguments);
    };
  });
