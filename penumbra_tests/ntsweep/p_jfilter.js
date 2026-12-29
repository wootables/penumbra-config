//FIXTURE-BEGIN
    // (2026-12-28, jfilter) the right-click filter of journal columns: every kind of column at once
    if (/^date_jf/.test(S)) {
      var jfF = st.viewOptions.journalFields, jfA = '2026-12-18 09:00:00';
      jfF.push({ key: 'nextstep', type: 'text', label: 'Next step' });
      window.__J.fields.nextstep = {};
      window.__J.fields.nextstep[K(2)] = { v: 'Call the PI', by: 'lee', at: jfA };
      window.__J.fields.nextstep[K(22)] = { v: 'Call the PI', by: 'kim', at: '2026-12-20 09:00:00' };
      window.__J.fields.nextstep[K(6)] = { v: 'Ask "Jane" (est) and wait / see', by: 'pat', at: jfA };
      jfF.forEach(function (f) { if (f.key === 'due' || f.key === 'nextstep') { f.who = true; f.when = true; } });
      if (S === 'date_jfname') {   // renamed columns
        jfF.forEach(function (f) { if (f.key === 'status') f.oldLabels = ['Stage']; if (f.key === 'due') f.oldLabels = ['Deadline']; });
        st.viewOptions.journalToggles.forEach(function (x) { if (x.key === 'toggle1') x.oldLabels = ['Seen']; });
      }
      st.reportSnippet = '';
    }
//FIXTURE-END
  function jfRows() { return srt(flatRows().filter(function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== "none"; }).map(function (t) { return rowIndexOf(t) + 1; })); }
  function jfBox() { return String($('#tableSearch').val() || ''); }
  async function jfClear() { $('#tableSearch').val(''); JR.runTableSearch(); await sleep(350); }
  function jfCell(n, col) { var tr = flatRows().filter(function (t) { return rowIndexOf(t) === n - 1; })[0]; return tr ? tr.querySelector('td[data-column="' + col + '"]') : null; }
  function jfItems() { return Array.prototype.slice.call(document.querySelectorAll('.pnb-hm .pnb-hm-item')); }
  function jfOf(re) { return jfItems().filter(function (x) { return re.test((x.querySelector('.pnb-hm-label') || x).textContent.trim()); })[0] || null; }
  async function jfMenu(el) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(60);
    var b = el.getBoundingClientRect(); if (b.width < 1) return [];
    el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window, clientX: b.left + 6, clientY: b.top + 6, button: 2 }));
    await sleep(200); return jfItems().map(function (x) { return x.textContent.trim(); });
  }
  async function jfFilterMenu(el) { await jfMenu(el); var f = jfOf(/^Filter$/), was; if (f) { was = jfItems(); clickEl(f); await sleep(250); return jfItems().filter(function (x) { return was.indexOf(x) < 0; }).map(function (x) { return x.textContent.trim(); }); } return ['(no Filter list)']; }
  async function jfPick(re) { var i = jfOf(re); if (!i) return '(no item ' + re + ')'; clickEl(i); await sleep(450); return jfBox() + ' -> ' + jfRows().join(); }
  var ST = '__JOURNAL_FIELD__status', DU = '__JOURNAL_FIELD__due', NX = '__JOURNAL_FIELD__nextstep', TG = '__JOURNAL_TOGGLE__toggle1', NO = '__JOURNAL_NOTES';
  var ALL = Array.from({ length: 36 }, function (x, i) { return i + 1; });
  function jfBut() { var a = Array.prototype.slice.call(arguments); return ALL.filter(function (n) { return a.indexOf(n) < 0; }).join(); }
  function jfIs(id, got, want) { rec(id, got === want, got === want ? '' : 'got ' + got + ' | want ' + want); }
  async function jfAlt(el) { var r = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, altKey: true, detail: 1, button: 0, clientX: r.left + 4, clientY: r.top + 4 })); await sleep(450); return jfBox() + ' -> ' + jfRows().join(); }
  async function jfSet(q) { $('#tableSearch').val(q); JR.runTableSearch(); await sleep(400); }
  // a cell: what its Filter list offers, the text each item writes and the rows that leaves (rows counted from 1; 3, 7, 23 hold values)
  S.date_jfcell = async function () {
    var d3 = dIso(-3), d2 = dIso(2), T = 'Filter by value...', P = 'Filter to this page', q = function (v) { return ['Filter to "' + v + '"', 'Exclude "' + v + '"', T]; };
    var cases = [
      ['pick', 3, ST, q('Waiting on PI').concat(P), /^Filter to "/, 'Progress = /^(?:Waiting on PI)$/', '3'],
      ['pick-ex', 3, ST, null, /^Exclude "/, 'Progress != /^(?:Waiting on PI)$/', jfBut(3)],
      ['blank', 1, ST, ['Filter to blanks', 'Exclude blanks', T, P], /^Filter to blanks/, 'Progress = /^(?:)$/', jfBut(3, 7, 23)],
      ['blank-ex', 1, ST, null, /^Exclude blanks/, 'Progress != /^(?:)$/', '3,7,23'],
      ['date', 3, DU, q(d3).concat('On or after ' + d3, 'On or before ' + d3, P), /^Filter to "/, 'Due = /^(?:' + d3 + ')$/', '3'],
      ['date-after', 23, DU, null, /^On or after/, 'Due >= ' + d2, '7,23'],
      ['date-before', 23, DU, null, /^On or before/, 'Due <= ' + d2, '3,23'],
      ['text', 3, NX, q('Call the PI').concat(P), /^Filter to "/, '{Next step} = /^(?:Call the PI)$/', '3,23'],
      ['text-odd', 7, NX, null, /^Filter to "/, '{Next step} = /^(?:Ask "Jane" \\(est\\) and wait \\x2F see)$/', '7'],
      ['text-odd-ex', 7, NX, null, /^Exclude "/, '{Next step} != /^(?:Ask "Jane" \\(est\\) and wait \\x2F see)$/', jfBut(7)],
      ['toggle', 3, TG, ['Filter to checked', 'Filter to unchecked', T, P], /^Filter to checked/, 'Reviewed = /^(?:\u2611)$/', '3,23'],
      ['toggle-un', 3, TG, null, /^Filter to unchecked/, 'Reviewed = /^(?:\u2610)$/', jfBut(3, 23)],
      ['toggle-off', 1, TG, ['Filter to unchecked', 'Filter to checked', T, P], /^Filter to unchecked/, 'Reviewed = /^(?:\u2610)$/', jfBut(3, 23)],
      ['notes', 3, NO, ['Rows with notes', 'Rows without notes', P], /^Rows with notes/, 'Notes != empty', '3'],
      ['notes-none', 1, NO, ['Rows without notes', 'Rows with notes', P], /^Rows without notes/, 'Notes = empty', jfBut(3)],
      ['who', 3, '__JOURNAL_BY__nextstep', q('lee').concat(P), /^Filter to "/, '{Next step set by} = /^(?:lee)$/', '3'],
      ['when', 3, '__JOURNAL_ON__nextstep', q('2026-12-18').concat('On or after 2026-12-18', 'On or before 2026-12-18', P), /^On or before/, '{Next step set on} <= 2026-12-18', '3,7']];
    for (var i = 0; i < cases.length; i++) {
      var k = cases[i], c = jfCell(k[1], k[2]); if (!c) { rec('JF-' + k[0], false, 'no cell'); continue; }
      var l = await jfFilterMenu(c.querySelector('button') || c);
      if (k[3]) jfIs('JF-' + k[0] + '-list', l.join(' | '), k[3].join(' | '));
      jfIs('JF-' + k[0], await jfPick(k[4]), k[5] + ' -> ' + k[6]);
      await jfClear();
    }
  };
  // onto a filter that is there: a second value, both ends of a span, a data column's, an `or`
  S.date_jfadd = async function () {
    var d3 = dIso(-3), d2 = dIso(2), d9 = dIso(9), pick = async function (n, col, re) { var c = jfCell(n, col); if (!c || !c.getClientRects().length) return 'no cell'; await jfFilterMenu(c.querySelector('button') || c); return jfPick(re); };
    await pick(3, ST, /^Exclude "/); jfIs('JA-exclude2', await pick(7, ST, /^Exclude "/), 'Progress != /^(?:Waiting on PI|' + jfCell(7, ST).textContent.trim() + ')$/ -> ' + jfBut(3, 7)); await jfClear();
    await jfSet('Progress = /^(?:Waiting on PI)$/ or Progress = Withdrawn'); var a = jfRows().join(), b = await pick(3, TG, /^Filter to checked/);
    rec('JA-or', /^Reviewed = .* and \(.* or .*\)/.test(b) && b.split(' -> ')[1].split(',').every(function (n) { return a.split(',').indexOf(n) >= 0 && (n === '3' || n === '23'); }), a + ' | ' + b); await jfClear();
    await pick(3, DU, /^On or after/); jfIs('JA-span', await pick(23, DU, /^On or before/), 'Due >= ' + d3 + ' and Due <= ' + d2 + ' -> 3,23');
    jfIs('JA-spanmove', await pick(23, DU, /^On or after/), 'Due >= ' + d2 + ' and Due <= ' + d2 + ' -> 23'); await jfClear();
    await pick(3, TG, /^Filter to checked/); jfIs('JA-flip', await pick(3, TG, /^Filter to unchecked/), 'Reviewed = /^(?:\u2610)$/ -> ' + jfBut(3, 23)); await jfClear();
    // a filter typed by hand for a toggle: the menu takes it over, it does not add a second one
    await jfSet('Reviewed = yes'); jfIs('JA-typed', await pick(3, TG, /^Filter to unchecked/), 'Reviewed = /^(?:\u2610)$/ -> ' + jfBut(3, 23)); await jfClear();
    await jfSet('AMOUNT > 0'); var m = jfRows(), x = await pick(3, ST, /^Filter to "/); jfIs('JA-data', x, 'Progress = /^(?:Waiting on PI)$/ and AMOUNT > 0 -> ' + (m.indexOf(3) >= 0 ? '3' : '')); await jfClear();
    await jfSet('AMOUNT > 0'); var th = document.querySelector('#tableHeader th[data-colname="STATUS"]'), tr = flatRows().filter(function (t) { return rowIndexOf(t) === 2; })[0]; await jfFilterMenu(tr.cells[th.cellIndex]); x = await jfPick(/^Filter to "/); rec('JA-same', /^STATUS = .* and AMOUNT > 0 -> /.test(x), 'a data column is written in the same place: ' + x); await jfClear();
  };
  // a heading: the checklist with its counts, again with what is on ticked, and Notes, which never lists its texts
  S.date_jfhead = async function () {
    var H = function (c) { return document.querySelector('#tableHeader th[data-colname="' + c + '"]'); }, p = function () { return document.querySelector('.pnb-hp'); };
    var open = async function (c) { await jfMenu(H(c)); var f = jfOf(/^Filter by value/); if (!f) return '(no item)'; clickEl(f); await sleep(300); return p() ? Array.prototype.map.call(p().querySelectorAll('.pnb-hp-row'), function (r) { return (r.querySelector('input').checked ? '*' : '') + r.textContent.trim(); }).join(' / ') : 'NO PANEL'; };
    var only = async function (re) { clickEl(p().querySelector('[data-hp="all"]')); await sleep(60); Array.prototype.forEach.call(p().querySelectorAll('.pnb-hp-row'), function (r) { if (re.test(r.textContent.trim())) clickEl(r.querySelector('input')); }); await sleep(60); clickEl(p().querySelector('[data-hp="apply"]')); await sleep(450); return jfBox() + ' -> ' + jfRows().join(); };
    var l = await open(ST); rec('JH-pick', /Waiting on PI1 .*Done1.*\(Blank\)33$/.test(l) && l.split(' / ').length === 4, l);
    jfIs('JH-pick-one', await only(/^Done/), 'Progress = /^(?:Done)$/ -> 23'); l = await open(ST);
    rec('JH-pick-again', l.split(' / ').filter(function (x) { return x[0] === '*'; }).map(function (x) { return x.replace(/\d+$/, ''); }).join() === '*Done', l);
    clickEl(p().querySelector('[data-hp="clear"]') || document.body); await sleep(400); jfIs('JH-clear', jfBox(), ''); await jfClear();
    l = await open(DU); rec('JH-date', l.indexOf(dIso(-3) + '1') >= 0 && /\(Blank\)32$/.test(l), l); await only(/^\(Blank\)/); rec('JH-date-blank', jfRows().length === 32, jfBox() + jfRows().length); await jfClear();
    l = await open(TG); jfIs('JH-toggle', l.replace(/\*/g, ''), 'Checked2 / Unchecked34'); jfIs('JH-toggle-one', await only(/^Unchecked/), 'Reviewed = /^(?:\u2610)$/ -> ' + jfBut(3, 23)); await jfClear();
    l = await open('__JOURNAL_BY__due'); rec('JH-who', /kim1/.test(l) && /\(Blank\)32$/.test(l), l); await jfClear(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(100);
    l = await jfMenu(H(NO)); rec('JH-notes', l.indexOf('Rows with notes') >= 0 && l.indexOf('Rows without notes') >= 0 && !l.some(function (x) { return /^Filter by value|^Group by/.test(x); }), l.join(' | '));
    jfIs('JH-notes-with', await jfPick(/^Rows with notes/), 'Notes != empty -> 3'); await jfMenu(H(NO)); jfIs('JH-notes-swap', await jfPick(/^Rows without notes/), 'Notes = empty -> ' + jfBut(3));
    await jfMenu(H(NO)); rec('JH-notes-tick', jfOf(/^Rows without notes/).getAttribute('aria-checked') === 'true' && jfOf(/^Rows with notes/).getAttribute('aria-checked') === 'false', jfOf(/^Rows without notes/).outerHTML.slice(0, 160));
    jfIs('JH-notes-off', await jfPick(/^Rows without notes/), ' -> ' + ALL.join());
    // while the journal's values are not there, nothing filters by them
    var was = window.Penumbra.journalColUnknown; window.Penumbra.journalColUnknown = function () { return true; };
    await jfMenu(H(ST)); var f = jfOf(/^Filter by value/); rec('JH-unknown', !!f && f.getAttribute('aria-disabled') === 'true' && !!f.getAttribute('title'), f ? f.outerHTML.slice(0, 200) : 'none');
    l = await jfFilterMenu(jfCell(3, ST).querySelector('button')); rec('JH-unknown-cell', !l.some(function (x) { return /^(Filter to|Exclude) ("|blanks)/.test(x); }) || jfItems().filter(function (x) { return /^(Filter to|Exclude) ("|blanks)/.test(x.textContent.trim()); }).every(function (x) { return x.getAttribute('aria-disabled') === 'true'; }), l.join(' | '));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(100); jfIs('JH-unknown-alt', await jfAlt(jfCell(3, ST).querySelector('button')), ' -> ' + ALL.join()); window.Penumbra.journalColUnknown = was;
  };
  S.date_jfgroup = async function () {
    var g = async function (c, sub) { await jfMenu(document.querySelector('#tableHeader th[data-colname="' + c + '"]')); var i = jfOf(/^Group by this column/); if (!i) return 'no Group by'; clickEl(i); await sleep(500); if (sub) { clickEl(jfOf(sub)); await sleep(400); } await sleep(700);
      var r = Array.prototype.map.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper'), function (w) { return (w.querySelector('.group-name') || w).textContent.trim(); }); return r.join(' / '); };
    var a = await g(ST); rec('JG-pick', /Waiting on PI/.test(a) && /\[Blank\]/.test(a) && a.split(' / ').length === 4, a); if (JR.removeGrouping) JR.removeGrouping(); await sleep(500);
    a = await g(TG); rec('JG-toggle', /Checked/.test(a) && /Unchecked/.test(a) && a.split(' / ').length === 2, a); if (JR.removeGrouping) JR.removeGrouping(); await sleep(500);
    a = await g(DU, /^By Year/i); rec('JG-date', a.indexOf(dIso(-3).slice(0, 4)) >= 0 && a.indexOf(dIso(-3)) < 0, a);
  };
  // Alt+click: the cell's value into the filter, its box or button untouched
  S.date_jfalt = async function () {
    var t = [['pick', 3, ST, 'Progress = /^(?:Waiting on PI)$/ -> 3'], ['toggle', 3, TG, 'Reviewed = /^(?:\u2611)$/ -> 3,23'], ['notes', 3, NO, 'Notes != empty -> 3'], ['notes-none', 1, NO, 'Notes = empty -> ' + jfBut(3)], ['date', 3, DU, 'Due = /^(?:' + dIso(-3) + ')$/ -> 3'], ['toggle-off', 1, TG, 'Reviewed = /^(?:\u2610)$/ -> ' + jfBut(3, 23)]];
    for (var i = 0; i < t.length; i++) {
      var b = jfCell(t[i][1], t[i][2]).querySelector('button'), on = b.getAttribute('aria-checked'), n = (window.__J.fieldPosts || []).length + (window.__J.posts || []).length;
      jfIs('JL-' + t[i][0], await jfAlt(b), t[i][3]);
      rec('JL-' + t[i][0] + '-still', b.getAttribute('aria-checked') === on && (window.__J.fieldPosts || []).length + (window.__J.posts || []).length === n && !actItem('date-pick') && !document.querySelector('#pnbDateBox'), 'on ' + on);
      await jfClear();
    }
  };
  // a filter under a column's old name, or written another way, gives way to the pick as its own would; a selection's values
  S.date_jfname = async function () {
    var d3 = dIso(-3), d2 = dIso(2), A = window.Penumbra.headerMenu, C = '\u2611', U = '\u2610', pick = async function (n, col, re) { var c = jfCell(n, col); if (!c) return 'no cell'; await jfFilterMenu(c.querySelector('button') || c); return jfPick(re); };
    var many = async function (pairs, ex) { A.filterAddMany(pairs, ex); await sleep(400); return jfBox() + ' -> ' + jfRows().join(); };
    // (only rows 3, 7, 23 hold values: the other rows are taken away by the pick, whatever is on screen)
    await jfSet('Reviewed != /^(?:' + C + ')$/'); jfIs('JN-left-out', await many([[TG, C]], false), 'Reviewed = /^(?:' + C + ')$/ -> 3,23');
    jfIs('JN-sel-ex', await many([[TG, C]], true), 'Reviewed = /^(?:' + U + ')$/ -> ' + jfBut(3, 23)); await jfClear();
    await jfSet('Reviewed = yes'); jfIs('JN-sel-typed', await many([[TG, U]], false), 'Reviewed = /^(?:' + U + ')$/ -> ' + jfBut(3, 23)); await jfClear();
    jfIs('JN-sel-two', await many([[ST, 'Done'], [ST, 'Waiting on PI'], [TG, C]], false), 'Reviewed = /^(?:' + C + ')$/ and Progress = /^(?:Done|Waiting on PI)$/ -> 3,23'); await jfClear();
    await jfSet('Seen = /^(?:' + C + ')$/'); jfIs('JN-toggle', await pick(3, TG, /^Filter to unchecked/), 'Reviewed = /^(?:' + U + ')$/ -> ' + jfBut(3, 23)); await jfClear();
    await jfSet('Stage = /^(?:Done|Waiting on PI)$/'); jfIs('JN-pick', await pick(3, ST, /^Filter to "/), 'Progress = /^(?:Done|Waiting on PI)$/ -> 3,23');
    await jfClear(); await jfSet('Stage = /^(?:Done)$/'); jfIs('JN-pick-sel', await many([[ST, 'Waiting on PI']], false), 'Progress = /^(?:Done|Waiting on PI)$/ -> 3,23');
    await jfClear(); await jfSet('Stage = /^(?:Done)$/'); await jfMenu(document.querySelector('#tableHeader th[data-colname="' + ST + '"]')); clickEl(jfOf(/^Filter by value/)); await sleep(300);
    var on = Array.prototype.filter.call(document.querySelectorAll('.pnb-hp .pnb-hp-row'), function (r) { return r.querySelector('input').checked; }).map(function (r) { return r.textContent.trim().replace(/\d+$/, ''); }).join(); jfIs('JN-ticked', on, 'Done');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(100); await jfClear();
    await jfSet('Deadline >= ' + d3); jfIs('JN-date', await pick(23, DU, /^On or after/), 'Due >= ' + d2 + ' -> 7,23'); await jfClear();
    await jfSet('Deadline >= ' + d2 + ' and AMOUNT > -1'); rec('JN-date-to', /^Due >= .* and Due <= .* and AMOUNT > -1 -> 23$/.test(await pick(23, DU, /^On or before/)), jfBox() + ' -> ' + jfRows().join()); await jfClear();
    // Filter by value ticks the mark that stays where the other one is left out
    await jfSet('Reviewed != /^(?:' + C + ')$/'); await jfMenu(document.querySelector('#tableHeader th[data-colname="' + TG + '"]')); clickEl(jfOf(/^Filter by value/)); await sleep(300);
    on = Array.prototype.filter.call(document.querySelectorAll('.pnb-hp .pnb-hp-row'), function (r) { return r.querySelector('input').checked; }).map(function (r) { return r.textContent.trim().replace(/\d+$/, ''); }).join(); jfIs('JN-left-tick', on, 'Unchecked');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(100); await jfClear();
    // another column's old name, and a word that only looks like it, stay as they are
    await jfSet('Stage = Done and Seen = yes'); jfIs('JN-others', await pick(23, DU, /^Filter to "/), 'Due = /^(?:' + d2 + ')$/ and Stage = Done and Seen = yes -> 23'); await jfClear();
    var N = ['Notes > 0', '{Notes} != empty', 'notes != Empty', 'Notes >= 1'];
    for (var i = 0; i < N.length; i++) { await jfSet(N[i]); await jfMenu(document.querySelector('#tableHeader th[data-colname="' + NO + '"]')); var tk = jfOf(/^Rows with notes/).getAttribute('aria-checked'), g = await jfPick(/^Rows without notes/); jfIs('JN-notes' + (i + 1), tk + ' ' + g, 'true Notes = empty -> ' + jfBut(3)); await jfClear(); }
    await jfSet('Notes = budget'); await jfMenu(document.querySelector('#tableHeader th[data-colname="' + NO + '"]')); jfIs('JN-notes-word', await jfPick(/^Rows with notes/), 'Notes = budget and Notes != empty -> ' + jfRows().join()); await jfClear();
  };
  // journal cells in a selection: read again as they change, and nothing to filter by while they are not loaded; Alt+click then marks nothing
  S.date_jfsel = async function () {
    var P = window.Penumbra, was = P.cellSel, unk = P.journalColUnknown, sel = [jfCell(3, ST), jfCell(7, ST)];
    P.cellSel = { cells: function () { return sel; }, version: function () { return 1; }, columns: function () { return null; }, stats: function () { return null; }, count: function () { return 2; }, active: function () { return null; }, recent: function () { return null; }, copy: function () { return true; } };
    var pick = async function () { await jfFilterMenu(sel[0].querySelector('button') || sel[0]); var i = jfOf(/^Filter to the selected values/); if (!i) return 'none'; if (i.getAttribute('aria-disabled') === 'true') return 'off'; var x = await jfPick(/^Filter to the selected values/); await jfClear(); return x; };
    var two = 'Progress = /^(?:Waiting on PI|' + sel[1].textContent.trim() + ')$/ -> 3,7'; jfIs('JS-sel', await pick(), two);
    sel = [jfCell(23, ST), jfCell(7, ST)]; await sleep(350); jfIs('JS-again', await pick(), 'Progress = /^(?:Done|' + sel[1].textContent.trim() + ')$/ -> 7,23');
    var th = document.querySelector('#tableHeader th[data-colname="STATUS"]'); sel = [jfCell(3, ST).parentNode.cells[th.cellIndex], jfCell(3, ST)]; await sleep(350); var a = await pick(); rec('JS-mixed', /STATUS/.test(a) && /Progress = /.test(a), a);
    P.journalColUnknown = function () { return true; }; await sleep(350); jfIs('JS-wait', await pick(), 'off');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(100); P.cellSel = was;
    var b = jfCell(1, TG).querySelector('button'), n = (window.__J.posts || []).length; jfIs('JS-alt', await jfAlt(b), ' -> ' + ALL.join());
    rec('JS-alt-still', b.getAttribute('aria-checked') === 'false' && (window.__J.posts || []).length === n, b.outerHTML.slice(0, 160)); await jfAlt(jfCell(3, ST).querySelector('button')); rec('JS-alt-list', !actItem('date-pick') && !document.querySelector('.journal-field-menu:not([hidden])') , '');
    P.journalColUnknown = unk;
  };
