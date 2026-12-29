//FIXTURE-BEGIN
    // The rows of t_filtersrv_*.inc, on the page: a small report of its own, keyed by ID.
    if (/^(names|namesgrp|nestvals|nestband|nestchart|apos|sharedkey|rightside|letters|symbols|speed)$/.test(S)) {
      var P1 = '2026-12-20 09:00:00', put = function (m) { var o = {}; Object.keys(m).forEach(function (k) { o[k] = { v: m[k], by: 'jdoe', at: P1 }; }); return o; };
      var mark = function (ks) { var o = {}; ks.forEach(function (k) { o[k] = { by: 'lee', at: '2026-12-21 09:00:00' }; }); return o; };
      window.__keyOf = function (r) { return r ? r.ID : ''; };
      rows.length = 0; window.__J.counts = {}; window.__J.notes = {}; window.__J.toggles = {}; window.__J.fields = {};
      var v2 = st.viewOptions; v2.journalKeyColumns = ['ID']; v2.journalRowNotes = false; v2.journalToggleWho = true; v2.journalFields = []; v2.journalToggles = [];
      if (/^names/.test(S)) {
        rows.push({ ID: 'P-1', AMT: '1', DEPT: 'A', ACTIVE: '@@JSON[{"PT_ID":"1","STATUS":"Awarded","ROLE":"PI","FLAG":"x","FLAG BY":"zed"}]' },
                  { ID: 'P-2', AMT: '10', DEPT: 'A', ACTIVE: '@@JSON[]' },
                  { ID: 'P-3', AMT: '100', DEPT: 'B', ACTIVE: '@@JSON[{"PT_ID":"2","STATUS":"Done","ROLE":"Co-PI","FLAG":"y","FLAG BY":"lee"}]' });
        v2.journalFields = [{ key: 'status', type: 'pick', label: 'Status', options: [{ id: 'o1', label: 'Not started' }, { id: 'o3', label: 'Done' }] },
                            { key: 'role', type: 'text', label: 'Role', oldLabels: ['PT_ID'] }, { key: 'site', type: 'date', label: 'Site' }];
        v2.journalToggles = [{ key: 'flag', label: 'Flag' }];
        window.__J.fields = { status: put({ 'P-1': 'o3', 'P-2': 'o3' }), role: put({ 'P-1': 'Lead reviewer', 'P-2': 'Lead reviewer' }) };
        window.__J.toggles = { flag: mark(['P-2']) };
        if (S === 'namesgrp') st.groupBy = 'Status';
        else st.columnHighlights = { ID: [{ id: 'h1', w: 'Status = Done', css: 'background-color: #ff0000', row: false }] };
      }
      if (S === 'nestchart') {   // STATUS in two nested tables, PCT and DUE in one; the journal has all three names
        rows.push({ ID: 'P-1', AMT: '1', DEPT: 'A', ACTIVE: '@@JSON[{"PT_ID":"1","STATUS":"Awarded","PCT":"10","DUE":"2026-05-01"}]', PROPS: '@@JSON[{"NO":"9","STATUS":"Pending"}]' },
                  { ID: 'P-2', AMT: '10', DEPT: 'A', ACTIVE: '@@JSON[]', PROPS: '@@JSON[{"NO":"8","STATUS":"Awarded"}]' },
                  { ID: 'P-3', AMT: '100', DEPT: 'B', ACTIVE: '@@JSON[{"PT_ID":"2","STATUS":"Done","PCT":"30","DUE":"2026-06-10"}]', PROPS: '@@JSON[]' });
        v2.journalToggleWho = false;
        v2.journalFields = [{ key: 'status', type: 'pick', label: 'Status', options: [{ id: 'o1', label: 'Not started' }, { id: 'o3', label: 'Done' }] }, { key: 'pct', type: 'text', label: 'Pct' }, { key: 'due', type: 'date', label: 'Due' }];
        window.__J.fields = { status: put({ 'P-1': 'o3', 'P-2': 'o3' }), pct: put({ 'P-1': '7', 'P-2': '50' }), due: put({ 'P-1': '2026-06-20' }) };
      } else if (/^nest/.test(S)) {
        rows.push({ ID: 'P-1', AMT: '1', DEPT: 'A', ACTIVE: '@@JSON[{"PT_ID":"1","STATUS":"Awarded","PCT":"10"},{"PT_ID":"4","STATUS":"Closed","PCT":"5"}]' },
                  { ID: 'P-2', AMT: '10', DEPT: 'A', ACTIVE: '@@JSON[]' },
                  { ID: 'P-3', AMT: '100', DEPT: 'B', ACTIVE: '@@JSON[{"PT_ID":"2","STATUS":"Done","PCT":"30"}]' });
        v2.journalToggleWho = false;
        v2.journalFields = [{ key: 'status', type: 'pick', label: 'Status', oldLabels: ['PT_ID'], options: [{ id: 'o1', label: 'Not started' }, { id: 'o3', label: 'Done' }] }, { key: 'pct', type: 'text', label: 'Pct' }];
        window.__J.fields = { status: put({ 'P-1': 'o3', 'P-2': 'o3' }), pct: put({ 'P-1': '7' }) };
        if (S === 'nestband') { st.groupBy = 'DEPT'; st.groupAgg = { column: 'PCT', type: 'sum' }; }
      }
      if (S === 'apos') {
        rows.push({ ID: 'R1', PI_NAME: 'Lee, Ann', AMT: '1', FLAGNO: '1' }, { ID: 'R2', PI_NAME: 'Lee, Ann', AMT: '10', FLAGNO: '0' }, { ID: 'R3', PI_NAME: 'Smith, Jo', AMT: '100', FLAGNO: '1' });
        v2.journalFields = [{ key: 'rev', type: 'text', label: "Dean's pick", oldLabels: ["PI's reviewer", 'Pick'] }];
        v2.journalToggles = [{ key: 'ok', label: "Dean's OK", oldLabels: ["Chair's OK"] }];
        window.__J.fields = { rev: put({ R1: 'Lee, Ann', R2: 'Smith, Jo' }) }; window.__J.toggles = { ok: mark(['R1']) };
      }
      if (S === 'sharedkey') {
        [['A1', '1'], ['A1', '2'], ['A2', '3'], ['A3', '4'], ['', '5'], ['', '6']].forEach(function (x) { rows.push({ ID: x[0], N: x[1], AMT: '1', DEPT: 'A' }); });
        v2.journalFields = [{ key: 'step', type: 'text', label: 'Next step' }]; v2.journalToggles = [{ key: 'done', label: 'Done' }]; v2.journalRowNotes = true;
        window.__J.fields = { step: put({ A1: 'call', A2: 'mail' }) }; window.__J.toggles = { done: mark(['A1', 'A2']) };
        window.__J.counts = { A1: 1, A2: 1 };
        [['A1', 'budget is late'], ['A2', 'budget is fine']].forEach(function (x, i) { window.__J.notes[x[0]] = [{ ID: 900 + i, REPORT_ID: 7, SCOPE: 'row', ROW_KEY: x[0], NOTE_TEXT: x[1], CREATED_BY: 'pdoe', CREATED_AT: P1, PARENT_ID: null }]; });
      }
      if (S === 'rightside') {
        rows.push({ ID: 'R1', PI_NAME: 'Lee, Ann', END_DATE: '2026-06-30', AMT: '1', FLAGNO: '1', NOTE: 'R&amp;D &lt;50k' }, { ID: 'R2', PI_NAME: 'Lee, Ann', END_DATE: '2026-06-30', AMT: '10', FLAGNO: '0', NOTE: 'x' },
                  { ID: 'R3', PI_NAME: 'Smith, Jo', END_DATE: '2026-06-30', AMT: '100', FLAGNO: '0', NOTE: '' }, { ID: 'R4', PI_NAME: '', END_DATE: '', AMT: '1000', FLAGNO: '1', NOTE: 'y' });
        v2.journalFields = [{ key: 'rev', type: 'lookup', label: 'Reviewer', source: 'FACULTY.NAME:UNITY_ID', strict: false, oldLabels: ['Owner'] }, { key: 'due', type: 'date', label: 'Due' }, { key: 'start', type: 'date', label: 'Start' },
                            { key: 'step', type: 'text', label: 'Next step', oldLabels: ['Next action'] }];
        v2.journalToggles = [{ key: 'done', label: 'Done', oldLabels: ['Complete'] }]; v2.journalRowNotes = true;
        window.__J.fields = { rev: put({ R1: '1\u001fLee, Ann', R2: '2\u001fSmith, Jo', R4: '2\u001fSmith, Jo' }), due: put({ R1: '2026-05-01', R2: '2026-08-01', R4: '2026-07-15' }),
                              start: put({ R1: '2026-04-01', R2: '2026-09-01', R4: '2026-07-01' }), step: put({ R1: 'R&D <50k', R2: 'z' }) };
        window.__J.toggles = { done: mark(['R1', 'R3']) };
      }
      if (S === 'letters' || S === 'symbols') {
        (S === 'symbols' ? ['\u2714\ufe0f', '\u26a0\ufe0f', '', '1\ufe0f\u20e3', '\u845b\udb40\udd00', '\u2714', 'x']
                         : ['?', '', 'Call the PI', '-', '\u5f20\u4f1f', '\u738b\u82b3', 'In Progress', 'A-1', '\u0418\u0432\u0430\u043d \u041f.', 'U.S. Navy', 'Caf\u00e9 12']).forEach(function (x, i) { rows.push({ ID: 'R' + (i + 1), 'NEXT STEP': x, AMT: '1' }); });
        v2.journalFields = [{ key: 'say', type: 'text', label: 'Say' }];
        var say = {}; rows.forEach(function (r) { if (r['NEXT STEP']) say[r.ID] = r['NEXT STEP']; }); window.__J.fields = { say: put(say) };
      }
      if (S === 'speed') { rows.push({ ID: 'Z1', AMT: '1' }, { ID: 'Z2', AMT: '2' }); v2.journalFields = [{ key: 'say', type: 'text', label: 'Say' }]; window.__J.fields = { say: put({ Z1: 'x' }) }; v2.journalRowNotes = true; }
      var nc = Object.keys(rows[0]).length; st.columnOrder = []; for (var ci = 0; ci < nc; ci++) st.columnOrder.push(ci);
      st.visibleColumns = ['#'].concat(st.columnOrder);
    }
//FIXTURE-END

  var G = function (n) { return JR.get(n); };
  // the values are in: they come by a request of their own, late on a busy machine (the driver's wait is skipped while the module loads)
  async function valuesIn() {
    var sr = window.__STORED || {}, vo = sr.viewOptions || (sr.state && sr.state.viewOptions) || {};
    if (!(vo.journalFields || []).length) return;
    var ok = function () { var PF = window.Penumbra && window.Penumbra.fields; return !!(PF && PF.loaded && PF.loaded()); };
    await until(ok, 5000);
    if (!ok()) { R.lateFields = true; window.Penumbra.loadJournalToggles(); await until(ok, 30000); }   // run_probe.py's hook runs main.js while the page is still read, so the answer can land before the add-on's file has run (in the app main.js waits for the ready event, after it)
    if (!ok()) rec('VALUES-IN', false, 'the values never came');
    else if (R.lateFields) rec('VALUES-LATE', true, 'the values were in only after a second ask');
    await sleep(300);
  }
  // what a count() in an infobox prints, over the report's rows
  function counts(list) { return list.map(function (q) { window.__Q = q; return G('(function () { var c = Array.from(masterRowData[0].keys()); return resolveInfoboxSnippet(window.__Q, masterRowData, c).html; })()'); }).join(' '); }
  // the rows a filter typed in the search box keeps, by ID (and N)
  async function kept(q) { return (await search(q)).map(function (i) { return FX[i].ID + (FX[i].N ? '/' + FX[i].N : ''); }).join(' '); }
  async function list(pre, cases) { for (var i = 0; i < cases.length; i++) { var g = await kept(cases[i][1]); rec(pre + cases[i][0], g === cases[i][2], cases[i][1] + ' -> ' + g + (g === cases[i][2] ? '' : '   want ' + cases[i][2])); } }

  S.names = async function () { await valuesIn();
    await list('PD1-', [['pick', 'Status = Done', 'P-1 P-2'], ['pickne', 'Status != Done', 'P-3'], ['empty', 'Status = empty', 'P-3'], ['braces', '{Status} = Done', 'P-1 P-2'],
      ['text', 'Role = "Lead reviewer"', 'P-1 P-2'], ['toggle', 'Flag = \u2611', 'P-2'], ['toggleoff', 'Flag = unchecked', 'P-1 P-3'], ['by', 'Flag by = lee', 'P-2'],
      ['sub', 'ACTIVE.STATUS = Done', 'P-3'], ['subbraces', '{ACTIVE.STATUS} = Awarded', 'P-1'], ['subby', '{ACTIVE.FLAG BY} = lee', 'P-3'],
      ['row', '__ROW ACTIVE.STATUS = Done and ACTIVE.ROLE = "Co-PI"', 'P-3'], ['rowmix', '__ROW Status = Done and ACTIVE.ROLE = "PI"', 'P-1'],
      ['other', 'PT_ID = 2', 'P-3'], ['otherempty', 'PT_ID = empty', 'P-2'], ['word', 'Awarded', 'P-1']]);
    await search('');
    var vn = G('buildVirtualColumnNames()').join(',');
    rec('PD1-list', vn === 'PT_ID,ACTIVE.PT_ID,ACTIVE.STATUS,ACTIVE.ROLE,ACTIVE.FLAG,ACTIVE.FLAG BY', vn);   // (PT_ID: an old name of Role's, so it is known both ways)
    var raw = window.Penumbra.journalNestedNames ? window.Penumbra.journalNestedNames().join(',') : 'none';
    rec('PD1-raw', raw === 'PT_ID,STATUS,ROLE,FLAG,FLAG BY', raw);
    var lit = flatRows().filter(function (tr) { return /255, 0, 0/.test(getComputedStyle(tr.querySelector('td[data-column="0"]')).backgroundColor); }).map(function (tr) { return FX[rowIndexOf(tr)].ID; }).join(' ');
    var dbg = lit === 'P-1 P-2' ? '' : ' | mod ' + !!window.PenumbraColFmt + ' on ' + G('_pnbColOptOn()') + ' rules ' + G('JSON.stringify(reportColumnHighlights)') + ' raw ' + G('JSON.stringify(_pnbReportColOptsRaw)') + ' | ' + flatRows().map(function (tr) {
      return Array.prototype.map.call(tr.children, function (td) { return (td.getAttribute('data-column') || '') + '=' + getComputedStyle(td).backgroundColor + '/' + td.className; }).join(' ; '); }).join(' || ').slice(0, 1500);
    rec('PD1-hl', lit === 'P-1 P-2', 'lit: ' + lit + dbg);
    var cl = ['count(Status = Done)', 'count(ACTIVE.STATUS = Done)', 'count(Flag = checked)', 'count(Status = empty)'], cs = counts(cl);
    rec('PD1-count', cs === '2 1 1 1', cl.join('  ') + ' -> ' + cs);
    // the setup renames the column: the nested STATUS has its bare name back, the rows' own readings with it
    var keepF = window._penumbraJournalFields;
    window._penumbraJournalFields = keepF.map(function (f) { return f.key === 'status' ? Object.assign({}, f, { label: 'Progress', oldLabels: ['Status'] }) : f; });
    var a = await kept('STATUS = Done'), b = await kept('Progress = Done'), n3 = await kept('ACTIVE.STATUS = Done');
    window._penumbraJournalFields = keepF;
    var c = await kept('Status = Done');
    rec('PD1-renamed-own', n3 === 'P-3', 'renamed: ACTIVE.STATUS -> ' + n3);
    rec('PD1-renamed', a === 'P-3' && b === 'P-1 P-2' && c === 'P-1 P-2', 'renamed: STATUS -> ' + a + ', Progress -> ' + b + '; named back: Status -> ' + c);
    window._penumbraJournalHidden = true;
    var d = await kept('STATUS = Done');
    window._penumbraJournalHidden = false;
    rec('PD1-off', d === 'P-3', 'journal off: STATUS = Done -> ' + d);
  };
  // ---- the second reader's: a VALUE by the bare name is still the nested table's, a condition by it the journal's ----
  // what a line of the report's text prints (the snippet engine of the body)
  async function body(t) {
    window.__CODE = t;
    G('(function () { snippetEditor = { getValue: function () { return window.__CODE; }, setValue: function () { }, on: function () { }, refresh: function () { }, getWrapperElement: function () { return document.createElement("div"); } }; })()');
    await G('renderReportSnippet')(null, false); await sleep(150);
    return document.getElementById('reportSnippetOutput').textContent.replace(/\s+/g, ' ').trim();
  }
  S.nestvals = async function () { await valuesIn();
    var L = [['distinct(STATUS)', '3'], ['mode(STATUS)', 'Awarded'], ['sum(PCT)', '45'], ['avg(PCT)', '15'], ['max(PCT)', '30'], ['min(PCT)', '5'], ['median(PCT)', '10'], ['rank(1, PCT)', '30'], ['percentile(50, PCT)', '10'], ['lookup(STATUS, ID = P-3)', 'Done'],
      ['sum(PCT, PCT > 9)', '40'], ['sum(PCT, PT_ID = 1)', '10'], ['sum(PCT, DEPT = B)', '30'], ['sum(PCT, STATUS = Done)', '15'], ['sum(AMT, STATUS = Done)', '11'], ['count(STATUS = Done)', '2'], ['count(PT_ID = 1)', '1'], ['sum(ACTIVE.PCT)', '45'], ['count(ACTIVE.STATUS = Done)', '1'], ["sum(PCT, 'PCT > 9')", '40'], ["sum(AMT, 'STATUS = Done')", '11'], ["sum(AMT, 'PT_ID = 2')", '100'], ["sum(AMT, 'ACTIVE.STATUS = Done')", '100']], bad = [], i, g;   // the last four: (2026-12-27, condquote)

    for (i = 0; i < L.length; i++) { g = await body('is ' + L[i][0] + ' so'); if (g !== 'is ' + L[i][1] + ' so') bad.push(L[i][0] + ' -> ' + g); }
    rec('PD1-body', !bad.length, bad.length ? bad.join('  ') : L.length + ' values in the report text');
    var cs = counts(L.map(function (x) { return x[0]; }).filter(function (x) { return !/^lookup/.test(x); })), ws = L.filter(function (x) { return !/^lookup/.test(x[0]); }).map(function (x) { return x[1]; }).join(' ');
    rec('PD1-infobox', cs === ws, cs + (cs === ws ? '' : '   want ' + ws));
    // a filter's chips, saved by the bare name
    // the journal's column in capitals: its label is the nested column's very name
    var kf = window._penumbraJournalFields; window._penumbraJournalFields = kf.map(function (f) { return f.key === 'pct' ? Object.assign({}, f, { label: 'PCT' }) : f; });
    g = await body('is sum(PCT) and max(PCT) so'); var g2 = counts(['sum(PCT)']); window._penumbraJournalFields = kf;
    rec('PD1-capitals', g === 'is 45 and 30 so' && g2 === '45', g + ' / ' + g2);
    g = await body('filter_strip(State|STATUS)');
    rec('PD1-strip', g === 'StateAwarded1Closed1Done1', g);
    var chip = document.querySelector('#reportSnippetOutput [data-fs-val="Awarded"]'); if (chip) chip.click(); await sleep(900);
    g = (document.getElementById('tableSearch') || {}).value;
    rec('PD1-chip', /ACTIVE\.STATUS/.test(g), g);
    await search('');
    // no row in the filter: 0, not "not a number"
    await search('ID = nobody'); g = await body('is sum(PCT) so'); rec('PD1-norows', g === 'is 0 so', g); await search('');
    // a repaint of the journal's columns, and a filter: the nested cells are not read again for it
    await kept('STATUS = Done');
    var s1 = G('_pnbNestedScan()'), c1 = G('getVirtualColumnsForRow(masterRowData[0])');
    window.Penumbra.applyJournalToggles(); window.Penumbra.refreshJournalRowFeatures(); await sleep(400);
    await kept('STATUS = "Not started"'); await kept('STATUS = Done');
    rec('PD1-kept', G('_pnbNestedScan()') === s1 && G('masterRowData[0]._virtualColsCache') === c1, 'one reading of the nested cells: ' + (G('_pnbNestedScan()') === s1) + ' ' + (G('masterRowData[0]._virtualColsCache') === c1));
    // a snapshot, a report not saved yet and one whose journal is switched off on the page show no journal column: the name is the nested
    // table's there, and ACTIVE.STATUS, as a chip or a grouping wrote it while the column was shown, is still known
    var bare = 'PT_ID,ACTIVE.PT_ID,STATUS,ACTIVE.STATUS,PCT,ACTIVE.PCT', list3 = [['STATUS = Awarded', 'P-1'], ['STATUS = Done', 'P-3'], ['PCT > 9', 'P-1 P-3'], ['ACTIVE.STATUS = Done', 'P-3']];
    async function three(id, on, off) {
      on(); var o = [], vn = G('buildVirtualColumnNames()').join(',');
      for (var k = 0; k < list3.length; k++) { var r = await kept(list3[k][0]); if (r !== list3[k][1]) o.push(list3[k][0] + ' -> ' + r); }
      if (vn !== bare) o.push('names ' + vn);
      off(); var back = await kept('STATUS = Done');
      rec(id, !o.length && back === 'P-1 P-2', (o.join('  ') || 'the nested names, bare and with their table') + '; after it STATUS = Done -> ' + back);
    }
    await three('PD1-snapshot', function () { G('isViewingSnapshot = true'); }, function () { G('isViewingSnapshot = false'); });
    var rid = window.Penumbra.journalReportId;
    await three('PD1-unsaved', function () { window.Penumbra.journalReportId = ''; }, function () { window.Penumbra.journalReportId = rid; });
    await three('PD1-switchedoff', function () { window._penumbraJournalHidden = true; }, function () { window._penumbraJournalHidden = false; });
    await search('');
  };
  // a chart's own filter knows no journal column: by the bare name it is the nested tables', as saved. A click on the chart hands its
  // text to the table's search, where the bare name is the journal's: with the table's name in it
  S.nestchart = async function () { await valuesIn();
    var bad = [], L = [['Pct > 5', 'P-1 P-3'], ['PCT = 10', 'P-1'], ['{Pct} = 30 or AMT = 10', 'P-2 P-3'], ['(PCT > 20 or PCT < 5) and DEPT = B', 'P-3'], ['Status = Awarded', 'P-1 P-2'], ['Status != Awarded', 'P-3'], ['STATUS = Done', 'P-3'],
      ['Status = empty', ''], ['Status != empty', 'P-1 P-2 P-3'], ['ACTIVE.STATUS = Awarded', 'P-1'], ['Due:ym = "Jun 2026"', 'P-3'], ['Due:ym != "Jun 2026"', 'P-1 P-2'], ['AMT > 5', 'P-2 P-3']];
    L.forEach(function (x) {
      window.__Q = x[0];
      var g = G('(function () { var c = _pnbWithVirtualCols(Array.from(masterRowData[0].keys())), a = safeParseFilter(window.__Q, c).ast; return masterRowData.filter(function (m) { return evaluateParsedQuery(m, a, c); }).map(function (m) { return m.get("ID"); }).join(" "); })()');
      if (g !== x[1]) bad.push(x[0] + ' -> ' + g + '   want ' + x[1]);
    });
    rec('PD1-chart', !bad.length, bad.join('  ') || L.length + ' filters of a chart');
    var text = function (q) { window.__Q = q; return G('typeof _pnbLentText === "function" ? _pnbLentText(window.__Q) : window.__Q'); };
    var t = text('PCT > 5 and NOTE = "PCT > 5" and { Pct }=7 and Due:ym = \'Jun 2026\' and SPCT = 1 and ACTIVE.PCT = 2 and Pct contains 1 and NOTE = /PCT = 1/'),
        w = '{ACTIVE.PCT} > 5 and NOTE = "PCT > 5" and {ACTIVE.PCT} = 7 and {ACTIVE.DUE:ym} = \'Jun 2026\' and SPCT = 1 and {ACTIVE.PCT} = 2 and {ACTIVE.PCT} contains 1 and NOTE = /PCT = 1/';
    rec('PD1-charttext', t === w, t);
    var a = await kept(text('(PCT > 5) AND DEPT = "A"')), b = await kept(text('(Due:ym = "Jun 2026")')), c = await kept('PCT > 5');
    rec('PD1-chartsearch', a === 'P-1' && b === 'P-3' && c === 'P-1 P-2', 'the chart\'s filter in the table: ' + a + ' / ' + b + '; typed there PCT > 5 -> ' + c);
    await search('');
    // a filter strip by a name two nested tables have, and the journal took: a group of chips for each table
    var fs = await body('filter_strip(State|STATUS)');
    rec('PD1-strip-two', fs === 'State (ACTIVE)Awarded1Done1State (PROPS)Awarded1Pending1', fs);
  };
  S.nestband = async function () { await valuesIn();
    await until(function () { return bandNames().length > 0; }, 8000); await sleep(500);
    var g = Array.prototype.map.call(document.querySelectorAll('#groupedResultsContainer > .group-wrapper > .group-header'), function (h) { return h.textContent.replace(/\s+/g, ' ').trim(); }).join(' | ');
    rec('PD1-band', g === 'A2Sum of PCT: 7100% of total | B1', g);   // the server's twin: D1-band-sum
  };
  S.apos = async function () { await valuesIn();
    await list('PT3-apos', [['now', "{PI_NAME} = {Dean's pick}", 'R1'], ['old', "{PI_NAME} = {PI's reviewer}", 'R1'], ['oldne', "{PI_NAME} != {PI's reviewer}", 'R2 R3'], ['oldplain', '{PI_NAME} = {Pick}', 'R1'], ['toggle', "{FLAGNO} = {Chair's OK}", 'R1 R2'],
      ['left', "{PI's reviewer} = {PI_NAME}", 'R1'], ['bare', "PI_NAME = {Dean's pick}", 'R1']]);
    await search('');
  };
  S.namesgrp = async function () { await valuesIn();
    await until(function () { return bandNames().length > 0; }, 8000);
    var ids = function (n) { return bandRowIdx(n).map(function (i) { return FX[i].ID; }).join(','); };
    var got = bandNames().map(function (n) { return n + ': ' + ids(n); }).join(' | ');
    rec('PD1-group', got === 'Done: P-1,P-2 | [Blank]: P-3', got);
  };
  S.sharedkey = async function () { await valuesIn();
    var off = 'A1/1 A1/2 A3/4 /5 /6';
    await list('PN10-', [['contains', 'Notes contains budget', 'A2/3'], ['eq', 'Notes = budget', 'A2/3'], ['gt', 'Notes > 0', 'A2/3'], ['empty', 'Notes = empty', off], ['word', 'budget', 'A2/3']]);
    await list('PX2-', [['on', 'Done = \u2611', 'A2/3'], ['off', 'Done = \u2610', off], ['offword', 'Done = unchecked', off], ['noton', 'Done != checked', off], ['notoff', 'Done != unchecked', 'A2/3'],
      ['num', 'Done > 0', 'A2/3'], ['num0', 'Done < 1', off], ['isempty', 'Done = empty', off], ['notempty', 'Done != empty', 'A2/3'], ['by', 'Done by = lee', 'A2/3'], ['value', 'Next step = empty', off], ['valueword', 'call', ''], ['ownword', 'mail', 'A2/3']]);
    await search('');
    var cl = ['count(Done = unchecked)', 'count(Done = checked)', 'count(Notes contains budget)', 'count(Notes > 0)', 'count(Notes = empty)'], cs = counts(cl);
    rec('PX2-count', cs === '5 1 1 1 5', cl.join('  ') + ' -> ' + cs);
    cs = counts(["sum(N, 'Next step = mail')", "sum(N, \"Next step = 'mail'\")", "sum(N, 'Next step mail')"]); rec('PX2-sum', cs === '3 3 0', 'a whole condition in quotes: ' + cs);   // (2026-12-27, condquote)
    // a snapshot shows no journal column: a plain word reads neither its texts nor the notes there
    G('isViewingSnapshot = true'); var w = [await kept('mail'), await kept('budget')]; G('isViewingSnapshot = false'); w.push(await kept('mail'));
    rec('PX2-snapshotword', w.join('|') === '||A2/3', 'in a snapshot: mail -> ' + w[0] + ', budget -> ' + w[1] + '; live again: mail -> ' + w[2]);
    await search('');
  };
  S.rightside = async function () { await valuesIn();
    await list('PT3-', [['eq', '{PI_NAME} = {Reviewer}', 'R1'], ['ne', '{PI_NAME} != {Reviewer}', 'R2 R3 R4'], ['dates', '{Due} < {Start}', 'R2'], ['data', '{END_DATE} < {Due}', 'R2'], ['ge', '{Due} >= {Start}', 'R1 R4'],
      ['left', '{Reviewer} = {PI_NAME}', 'R1'], ['toggle', '{FLAGNO} = {Done}', 'R1 R2'], ['toggleleft', '{Done} = {FLAGNO}', 'R1 R2'], ['old', '{PI_NAME} = {Owner}', 'R1'], ['oldtoggle', '{FLAGNO} = {Complete}', 'R1 R2'],
      ['oldboth', '({PI_NAME} = {Owner} or {PI_NAME} = nobody)', 'R1'], ['typed', 'NOTE = {Next step}', 'R1 R3'], ['by', '{Done by} = {Done by} and Done = checked', 'R1 R3'], ['data2', '{PI_NAME} = {PI_NAME}', 'R1 R2 R3 R4']]);
    var cl = ['count({PI_NAME} = {Reviewer})', 'count({Due} >= {Start})'], cs = counts(cl);
    rec('PT3-count', cs === '1 2', cl.join('  ') + ' -> ' + cs);
  };
  S.letters = async function () { await valuesIn();
    var zw = '\u5f20\u4f1f', wf = '\u738b\u82b3';
    var cases = [['q', '= ?', 'R1'], ['dash', '= -', 'R4'], ['zh', '= ' + zw, 'R5'], ['zhq', '= "' + wf + '"', 'R6'], ['zhne', '!= ' + zw, 'R1 R2 R3 R4 R6 R7 R8 R9 R10 R11'], ['empty', '= empty', 'R2'], ['quotes', '= ""', 'R2'], ['word', '= In-Progress', 'R7'],
      ['word2', '= inprogress', 'R7'], ['code', '= A1', 'R8'], ['dots', '= "US Navy"', 'R10'], ['accent', '= cafe-12', 'R11'], ['ru', '= "\u0438\u0432\u0430\u043d-\u043f"', 'R9'], ['nomatch', '= "**"', ''], ['mixzh', '= "' + zw + '-"', 'R5']];
    await list('PT8-d-', cases.map(function (c) { return [c[0], 'NEXT STEP ' + c[1], c[2]]; }));
    await list('PT8-j-', cases.map(function (c) { return [c[0], 'Say ' + c[1], c[2]]; }));
    await list('PT8-', [['global', '= ' + zw, 'R5']]);
  };
  // a symbol's drawing marks are no letters: U+FE0F after a check mark and after a warning sign, a keycap's frame, a name's written form
  S.symbols = async function () { await valuesIn();
    var cases = [['mark', '= \u2714\ufe0f', 'R1'], ['markq', '= "\u26a0\ufe0f"', 'R2'], ['markne', '!= \u2714\ufe0f', 'R2 R3 R4 R5 R6 R7'], ['keycap', '= 1', 'R4'], ['form', '= \u845b', 'R5']];
    await list('PT8-d-', cases.map(function (c) { return [c[0], 'NEXT STEP ' + c[1], c[2]]; }));
    await list('PT8-j-', cases.map(function (c) { return [c[0], 'Say ' + c[1], c[2]]; }));
  };
  // the plain-word search over 50,000 rows of 20 columns (numbers to compare between two builds; no verdict)
  S.speed = async function () {
    var paq = G('parseAdvancedQuery'), epq = G('evaluateParsedQuery'), i, c, W = ['Alpha', 'Bravo', 'In Progress', 'Closed', '12/31/2026', '$1,234.00', '', 'Smith, Jane', 'A-1', 'x'], cols = [], rows = [];
    for (c = 0; c < 20; c++) cols.push('C' + c);
    for (i = 0; i < 50000; i++) { var m = new Map(); for (c = 0; c < 20; c++) m.set(cols[c], c === 0 ? 'Row ' + i : W[(i * 7 + c * 3) % W.length]); m.set('ID', 'Z' + i); rows.push(m); }
    var out = [];
    [['word', 'zebra'], ['eqword', '= zebra'], ['named', 'C3 = zebra'], ['namedhit', 'C3 = "In-Progress"'], ['right', '{C3} = {C4}'], ['journal', 'Say = zebra']].forEach(function (t) {
      var q = paq(t[1], cols.concat(['ID', 'Say'])), best = 1e9, n = 0;
      for (var k = 0; k < 5; k++) { var t0 = performance.now(); n = 0; for (var r = 0; r < rows.length; r++) if (epq(rows[r], q, cols)) n++; best = Math.min(best, performance.now() - t0); }
      out.push(t[0] + ' ' + best.toFixed(0) + ' ms (' + n + ')');
    });
    rec('SPEED', true, out.join('  '));
  };
