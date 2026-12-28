//FIXTURE-BEGIN
    // the words of config.php's total_exemptions (the harness has none)
    if (/^text_sum/.test(S)) window.penumbra_vars.totalExemptions = ['TOTAL', 'AMOUNT', 'COUNT', 'AMT', 'CNT', 'COST'];
    // (sched) the form's report: the toggle was "Reviewed" and is "Complete", the text column was "Next step" and is "Follow-up"
    if (/^text_form/.test(S)) {
      st.viewOptions.journalToggles = [{ key: 'toggle1', label: 'Complete', oldLabels: ['Reviewed'] }];
      st.viewOptions.journalFields[1].label = 'Follow-up'; st.viewOptions.journalFields[1].oldLabels = ['Todo', 'Next step', 'Title'];
      if (S === 'text_form_who') st.viewOptions.journalToggleWho = true;
    }
    // a text column whose key holds "count" (it was called "Account" first), with check numbers in it; the toggle beside it too
    if (/^text_sum/.test(S)) {
      st.viewOptions.journalFields.push({ key: 'account', type: 'text', label: 'Check no', oldLabels: ['Account'] });
      window.__J.fields.account = {}; ['1041', '1042', '2026'].forEach(function (v, i) { window.__J.fields.account[K(i)] = { v: v, by: 'lee', at: '2026-12-18 09:00:00' }; });
      st.viewOptions.journalToggles = [{ key: 'toggle1', label: 'Reviewed' }, { key: 'count_me', label: 'Count me' }]; window.__J.toggles.count_me = {}; window.__J.toggles.count_me[K(2)] = { by: 'pat', at: '2026-10-01 09:00:00' };
      st.viewOptions.journalToggleWho = true;
      if (S === 'text_sum_saved') st.columnSummaries = { '__JOURNAL_FIELD__ACCOUNT': 'sum' };
    }
    if (/^text_pdf/.test(S)) {
      window.__LONG = 'Waiting on the sponsor: they asked for a revised budget justification, two letters of support and a data plan; Jane will send all of it on Monday and call the program officer the day after to be sure it arrived before the deadline.';
      window.__J.fields.nextstep = {}; [0, 1, 2].forEach(function (i) { window.__J.fields.nextstep[K(i)] = { v: window.__LONG, by: 'lee', at: '2026-12-18 09:00:00' }; });
      window.__J.fields.nextstep[K(3)] = { v: 'Call the PI', by: 'lee', at: '2026-12-18 09:00:00' };
      window.__J.fields.nextstep[K(4)] = { v: 'Send the revised budget to the sponsor and wait for the program officer to answer it before the next deadline in May', by: 'lee', at: '2026-12-18 09:00:00' };
      window.__URL = 'https://example.edu/' + new Array(31).join('abcdefghij'); window.__HUGE = 'Huge. ' + new Array(31).join(window.__LONG + ' ').trim();
      if (/^text_pdf_lines/.test(S)) {   // (setaside) names with more than one line: a column's own text, HTML cells, a split column's values, a Mode
        rows.forEach(function (r, i) { r['TITLE'] = ['@@HTML<div>Unit A</div>\n<div>Unit B</div>\n<div>Unit C</div>', 'First line\nSecond line', 'One line', '@@HTML<b>Dept</b><br>Room 5'][i % 4]; r['STATUS'] = ['Alpha\nBeta; Gamma', 'Gamma', 'Delta\n\nEps'][i % 3]; });
      }
      if (S === 'text_pdf') { window.__J.fields.nextstep[K(5)] = { v: window.__URL, by: 'lee', at: '2026-12-18 09:00:00' }; window.__J.fields.nextstep[K(6)] = { v: window.__HUGE, by: 'lee', at: '2026-12-18 09:00:00' }; }
      st.groupBy = (S === 'text_pdf_mode') ? 'PROTOCOL TYPE' : S === 'text_pdf_lines' ? 'TITLE' : S === 'text_pdf_lines_split' ? 'STATUS:dsemi' : S === 'text_pdf_lines_deep' ? 'STATUS,TITLE' : 'Next step'; st.visibleColumns = [1, 0, 2, 3, 4, 5];
      st.groupAgg = (S === 'text_pdf_mode') ? { column: 'Next step', type: 'mode' } : S === 'text_pdf_lines_split' ? { column: 'TITLE', type: 'mode' } : { column: 'AMOUNT', type: 'sum' };
    }
//FIXTURE-END
  // ---- the scheduled task form (integrations-5) ----
  function $sel() { return $('#schedColumnSelector'); }
  function boxes() { return $sel().find('input[type=checkbox]').map(function () { return { v: this.value, on: this.checked, off: this.disabled, gone: $(this).closest('label').hasClass('sched-col-gone'), ign: $(this).closest('label').find('.pnb-col-ignore').attr('aria-pressed') === 'true', shown: !!this.getClientRects().length }; }).get(); }
  function box(v) { return boxes().filter(function (b) { return b.v === v; }); }
  var POSTS = [];
  function openTask(cols, type) {
    var o = { change_mode: 'custom', change_columns: cols, skip_no_change: true, snap_skip_no_change: true };
    $('#schedTaskId').val('');
    JR.openSchedulerForm({ ID: 5, TASK_TYPE: type || 'SNAPSHOT', CRON_EXPRESSION: '0 8 * * 1', STATUS: 'ACTIVE', OPTIONS: JSON.stringify(o), RECIPIENTS: '', OWNER_ID: 'jdoe', TASK_NAME: 'T' }, null);
  }
  function saveTask() {   // Save's own request, caught: the options it would write
    var base = $.post, got = null;
    $.post = function (u, d) { if (/manage_schedule/.test(u) && d && d.options !== undefined) got = d; else if (/manage_schedule/.test(u) && d && /save|add|update/.test(String(d.action))) got = d; return $.Deferred().reject({ status: 500, responseText: '' }, 'error', '').promise(); };   // (refused: the button is free again)
    try { $('#saveTaskBtn').trigger('click'); } finally { $.post = base; }
    if (!got) return null;
    var o = got.options || got.OPTIONS || got.task_options; if (typeof o === 'string') { try { o = JSON.parse(o); } catch (e) { } }
    return { raw: got, cols: o && o.change_columns ? o.change_columns.slice().sort() : (o ? o.change_columns : null) };
  }
  var J2 = function (x) { return JSON.stringify(x); };
  async function shot(n) { window.__SHOT = n; await until(function () { return !window.__SHOT; }, 8000); }
  S.text_form = async function () {
    rec('I5-harness', !!JR.openSchedulerForm && $('#schedColumnSelector').length === 1 && window.Penumbra.journalCurrentNameOf('Next step') === 'Follow-up' && window.Penumbra.journalCurrentNameOf('Reviewed') === 'Complete', J2({ f: !!JR.openSchedulerForm, a: window.Penumbra.journalCurrentNameOf('Next step'), b: window.Penumbra.journalCurrentNameOf('Reviewed') }));
    openTask(['PROTOCOL NO.', 'NEXT STEP', '!REVIEWED']); await sleep(300);
    var b = boxes(), f = box('FOLLOW-UP')[0], c = box('COMPLETE')[0];
    rec('I5-watched: the renamed column a task watches is ticked under its name now', f && f.on && !f.gone && box('NEXT STEP').length === 0, J2(b));
    rec('I5-ignored: the renamed column it ignores has its button pressed', c && c.ign && !c.on && c.off && box('REVIEWED').length === 0, J2(c));
    rec('I5-none-gone: nothing is marked as gone', $sel().find('.sched-col-gone').length === 0, $sel().find('.sched-col-gone').text());
    var s = saveTask();
    rec('I5-save: Save writes both, under the names now', s && J2(s.cols) === J2(['!COMPLETE', 'FOLLOW-UP', 'PROTOCOL NO.']), J2(s && (s.cols || s.raw)));
    // columns the report no longer returns: both kinds are listed, and written back
    openTask(['PROTOCOL NO.', 'GONE_COL', '!OLD_COL', ' !Old Two ']); await sleep(300);
    var g = box('GONE_COL')[0], o = box('OLD_COL')[0], o2 = box('OLD TWO')[0];
    rec('I5-gone: a watched column the result lacks is listed, ticked', g && g.gone && g.on, J2(g));
    $('#schedColumnSelector').closest('div').parents().add('#schedColumnSelector').filter(function () { return $(this).css('display') === 'none'; }).css('display', 'block');
    $sel()[0].scrollIntoView({ block: 'center' }); $sel()[0].scrollTop = 9999; await sleep(100); await shot('form_gone');
    rec('I5-gone-ignored: an ignored one is listed too, its button pressed', o && o.gone && o.ign && !o.on && o.shown && o2 && o2.ign, J2([o, o2]) + ' ' + $sel().find('.sched-col-gone').text());
    s = saveTask(); rec('I5-gone-save: Save keeps both', s && J2(s.cols) === J2(['!OLD TWO', '!OLD_COL', 'GONE_COL', 'PROTOCOL NO.']), J2(s && (s.cols || s.raw)));
    var $row = $sel().find('input[value="OLD_COL"]').closest('label'); $row.find('.pnb-col-ignore').trigger('click'); await sleep(50);
    s = saveTask(); rec('I5-release: its button pressed again, it is neither ignored nor watched', box('OLD_COL')[0] && !box('OLD_COL')[0].on && !box('OLD_COL')[0].off && s && J2(s.cols) === J2(['!OLD TWO', 'GONE_COL', 'PROTOCOL NO.']), J2([box('OLD_COL')[0], s && s.cols]));
    // the data's own TITLE, though the text column was once called that
    openTask(['TITLE', '!STATUS']); await sleep(300);
    s = saveTask(); rec('I5-data: a name the list has is that column, not the one once called so', box('TITLE')[0].on && !box('FOLLOW-UP')[0].on && s && J2(s.cols) === J2(['!STATUS', 'TITLE']), J2(s && s.cols));
    // a list with no journal column and nothing gone opens and saves as ever
    openTask(['PROTOCOL NO.', 'STATUS', '!TITLE']); await sleep(300);
    s = saveTask(); rec('I5-plain: columns the report has', box('STATUS')[0].on && box('TITLE')[0].ign && $sel().find('.sched-col-gone').length === 0 && s && J2(s.cols) === J2(['!TITLE', 'PROTOCOL NO.', 'STATUS']), J2(s && s.cols));
    // the current name, and an old name twice: one row
    openTask(['FOLLOW-UP', 'NEXT STEP', 'TODO', '!COMPLETE']); await sleep(300);
    s = saveTask(); rec('I5-once: the column under two of its names is one entry', s && J2(s.cols) === J2(['!COMPLETE', 'FOLLOW-UP']), J2(s && s.cols));
    // another task type of the same form
    openTask(['PROTOCOL NO.', 'NEXT STEP', '!REVIEWED', '!GONE'], 'DROP_FILE'); await sleep(300);
    rec('I5-drop: a file drop\'s form too', box('FOLLOW-UP')[0].on && box('COMPLETE')[0].ign && box('GONE')[0] && box('GONE')[0].ign, J2(boxes().filter(function (x) { return x.on || x.ign; })));
    // the form when the table on the page has no journal headings (or none at all): what was saved is what Save writes
    var $j = $('#tableHeader th').filter(function () { return /^__JOURNAL/.test($(this).attr('data-colname') || ''); }).detach();
    openTask(['PROTOCOL NO.', 'NEXT STEP', '!REVIEWED']); await sleep(300);
    s = saveTask(); rec('I5-nohead: with no journal headings on the table both names stay as saved', s && J2(s.cols) === J2(['!REVIEWED', 'NEXT STEP', 'PROTOCOL NO.']), J2([$j.length, s && s.cols]));
    var $all = $('#tableHeader th').detach(); openTask(['PROTOCOL NO.', '!REVIEWED', '!STATUS']); await sleep(300);
    s = saveTask(); rec('I5-notable: with no table at all, all three', s && J2(s.cols) === J2(['!REVIEWED', '!STATUS', 'PROTOCOL NO.']), J2([$all.length, s && s.cols]));
    // text that is markup in a name stays text
    openTask(['!<IMG SRC=X ONERROR=ALERT(1)>']); await sleep(200);
    rec('I5-escape: a name with markup in it is text', $sel().find('img').length === 0 && /<IMG SRC=X/.test($sel().text()), $sel().find('.sched-col-gone').html());
  };
  S.text_form_who = async function () {
    openTask(['PROTOCOL NO.', 'COMPLETE BY', 'FOLLOW-UP SET ON']); await sleep(300);
    var s = saveTask();
    rec('I5-who: a who / when column stands for its column, as the runner reads it', box('COMPLETE')[0].on && box('FOLLOW-UP')[0].on && $sel().find('.sched-col-gone').length === 0 && s && J2(s.cols) === J2(['COMPLETE', 'FOLLOW-UP', 'PROTOCOL NO.']), J2([s && s.cols, $sel().find('.sched-col-gone').text()]));
    openTask(['COMPLETE', '!COMPLETE BY', '!REVIEWED ON']); await sleep(300);
    s = saveTask(); rec('I5-who-ignored: an ignored one leaves its column watched, and stays as saved', box('COMPLETE')[0].on && !box('COMPLETE')[0].ign && s && J2(s.cols) === J2(['!COMPLETE BY', '!REVIEWED ON', 'COMPLETE']), J2([box('COMPLETE')[0], s && s.cols]));
    openTask(['REVIEWED BY', 'PROTOCOL NO.']); await sleep(300);
    rec('I5-who-old: ...under its old name too', box('COMPLETE')[0].on && $sel().find('.sched-col-gone').length === 0, $sel().find('.sched-col-gone').text());
  };
  // ---- a column's default summary (outputs-2, the page's half) ----
  function foot() { var o = {}; $('#resultsTable tfoot td, #resultsTable tfoot th').each(function () { var c = $(this).attr('data-column') || $(this).attr('data-colname'); var t = $(this).text().replace(/\s+/g, ' ').trim(); if (t) o[c || $(this).index()] = t; }); return o; }
  S.text_sum = async function () {
    var g = function (n) { return JR.penumbraInheritedSummaryForName(n, null); }, f = foot();
    rec('O2-page: a text column has no built-in total, whatever its first name was', g('__JOURNAL_FIELD__ACCOUNT') === null && g('__JOURNAL_BY__ACCOUNT') === null && g('__JOURNAL_ON__ACCOUNT') === null && g('__JOURNAL_NOTES') === null, J2([g('__JOURNAL_FIELD__ACCOUNT'), g('__JOURNAL_BY__ACCOUNT'), g('__JOURNAL_ON__ACCOUNT')]));
    rec('O2-page-foot: ...and none under it on the table', !Object.keys(f).some(function (k) { return /account/i.test(k); }), J2(f));
    rec('O2-page-keep: a toggle and a data column keep theirs', g('__JOURNAL_TOGGLE__COUNT_ME') === 'sum' && g('AMOUNT') === 'sum' && g('STATUS') === null, J2([g('__JOURNAL_TOGGLE__COUNT_ME'), g('AMOUNT'), g('STATUS')]));
    JR._pnbSumWrite('__JOURNAL_FIELD__ACCOUNT', 'sum', ''); await sleep(100);
    rec('O2-page-pick: a Sum somebody picks is theirs', JR.penumbraResolveSummaryForName('__JOURNAL_FIELD__ACCOUNT', null) === 'sum', String(JR.penumbraResolveSummaryForName('__JOURNAL_FIELD__ACCOUNT', null)));
    JR._pnbSumWrite('__JOURNAL_FIELD__ACCOUNT', null, ''); await sleep(100);
    rec('O2-page-default: back to the default is none', !JR.penumbraResolveSummaryForName('__JOURNAL_FIELD__ACCOUNT', null), String(JR.penumbraResolveSummaryForName('__JOURNAL_FIELD__ACCOUNT', null)));
  };
  S.text_sum_saved = async function () {
    var f = foot(); rec('O2-page-saved: a Sum saved with the report shows', Object.keys(f).some(function (k) { return /account/i.test(k) && /4,?109/.test(f[k]); }), J2(f));
  };
  // ---- the page's PDF (outputs-9) ----
  function addScript(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  async function pdfDraws() {   // every doc.text of the build: page, x, y, its width in the font of the moment, the text
    if (!window.jspdf) { await addScript('js/jspdf-2.5.1.umd.min.js'); await addScript('js/jspdf-autotable-3.5.23.min.js'); }
    var C = window.jspdf.jsPDF, out = [], tables = [], inTable = 0;
    window.jspdf.jsPDF = function (o) {
      var d = new C(o), t = d.text, at = d.autoTable; out.length = 0; tables.length = 0;
      d.text = function (txt, x, y, op) { var a = op && op.align; (Array.isArray(txt) ? txt : [txt]).forEach(function (l, i) { out.push({ p: d.internal.getCurrentPageInfo().pageNumber, x: x, y: y + i * 10, w: d.getTextWidth(String(l)), t: String(l), a: a || inTable }); }); return t.apply(d, arguments); };
      d.autoTable = function (s) { tables.push({ p: d.internal.getCurrentPageInfo().pageNumber, y: s.startY, n: s.body.length }); inTable = 1; try { return at.apply(d, arguments); } finally { inTable = 0; } };
      d.__W = d.internal.pageSize.getWidth(); window.__PDFW = d.__W; window.__PDFH = d.internal.pageSize.getHeight(); return d;
    };
    try { await JR._pnbGeneratePdf({}); } finally { window.jspdf.jsPDF = C; }
    return { out: out, tables: tables };
  }
  function heads(r) {   // per table: the heading's runs above it, whether one leaves the page or covers another
    return r.tables.map(function (tb, i) {
      var from = i ? r.tables[i - 1] : null, hs = r.out.filter(function (d) { return !d.a && d.x >= 13 && ((d.p === tb.p && d.y < tb.y) || (d.p < tb.p && (!from || d.p > from.p) && d.p > 1)); });
      hs = hs.filter(function (d) { return d.p > 1; });
      var ok = true; hs.forEach(function (d, a) { if (d.x + d.w > window.__PDFW - 13.5 || d.y > window.__PDFH - 10) ok = false; hs.forEach(function (e, b) { if (b > a && e.p === d.p && Math.abs(e.y - d.y) < 8 && e.x < d.x + d.w && d.x < e.x + e.w) ok = false; }); });
      var last = Math.max.apply(null, hs.filter(function (d) { return d.p === tb.p; }).map(function (d) { return d.y; }));
      return { ok: ok, text: hs.map(function (d) { return d.t.trim(); }).join(' ').replace(/\s+/g, ' '), gap: tb.y - last, start: tb.y, n: hs.length, runs: hs };
    });
  }
  S.text_pdf = async function () {
    var r = await pdfDraws(), h = heads(r), L = h.filter(function (x) { return x.text.indexOf('Waiting on the sponsor') === 0; })[0], C1 = h.filter(function (x) { return x.text.indexOf('Call the PI') === 0; })[0], M = h.filter(function (x) { return x.text.indexOf('Send the revised') === 0; })[0];
    rec('O9-page-long: the whole name, its count and the summary, nothing over anything', L && L.ok && L.text.indexOf(window.__LONG + ' (3 items)') === 0 && /Sum of AMOUNT: \$?[\d,.]+$/.test(L.text), J2(L).slice(0, 900));
    rec('O9-page-gap: the table starts 10 under the last line', L && Math.abs(L.gap - 10) < 0.01 && L.start > 50, J2(L && [L.gap, L.start]));
    rec('O9-page-short: a short one as before: one line at 30, the table at 40', C1 && C1.ok && C1.start === 40 && C1.runs.every(function (d) { return d.y === 30; }) && C1.runs[0].x === 14, J2(C1));
    rec('O9-page-between: a name that fits the page but not beside its summary', M && M.ok && /in May \(1 item\) Sum of AMOUNT: \$[\d,.]+$/.test(M.text) && M.start === 51, J2(M));
    var U = h.filter(function (x) { return x.text.indexOf('https://') === 0; })[0], B = h.filter(function (x) { return x.text.indexOf('Huge.') === 0; })[0];
    rec('O9-page-word: a name of one long word', U && U.ok && U.text.replace(/ /g, '').indexOf(window.__URL + '(1item)SumofAMOUNT:') === 0, J2(U).slice(0, 700));
    rec('O9-page-break: a name longer than a page goes on over the break, then the summary, then the table', B && B.ok && B.runs[0].p < B.runs[B.runs.length - 1].p && B.text.indexOf(window.__HUGE + ' (1 item) Sum of AMOUNT:') === 0 && Math.abs(B.gap - 10) < 0.01, J2(B && [B.ok, B.n, B.gap, B.start, B.runs[0].p, B.runs[B.runs.length - 1].p, B.text.slice(-120)]));
    rec('O9-page-others: every other group\'s heading', h.length >= 6 && h.every(function (x) { return x.ok; }), J2(h.map(function (x) { return [x.ok, x.text.slice(0, 40), x.start]; })));
  };
  // (2026-12-25, setaside) a name of several lines: one line on the band and in the PDF, nothing over the table
  async function pdfLines(id, want, count) {
    var r = await pdfDraws(), h = heads(r), names = Array.prototype.map.call(document.querySelectorAll('#groupedResultsContainer .group-leaf > .group-header .group-name'), function (n) { return n.textContent; });
    rec(id + '-names: the bands', J2(names) === J2(want), J2(names));
    rec(id + '-pdf: the same names, a line each', h.length === count && h.every(function (x) { return x.ok && x.start === 40 && x.gap === 10 && x.runs.every(function (d) { return d.y === 30 && !/[\r\n]/.test(d.t); }); }), J2(h.map(function (x) { return [x.ok, x.start, x.gap, x.runs.map(function (d) { return d.t; })]; })));
    return h.map(function (x) { return x.text; });
  }
  S.text_pdf_lines = async function () {
    var t = await pdfLines('LN', ['Dept Room 5', 'First line Second line', 'One line', 'Unit A Unit B Unit C'], 4);
    rec('LN-count: with the count after the name', /^Dept Room 5 \(9 items\) Sum of AMOUNT: /.test(t[0]) && /^Unit A Unit B Unit C \(9 items\)/.test(t[3]), J2(t));
  };
  S.text_pdf_lines_split = async function () {
    var t = await pdfLines('LNS', ['Alpha\nBeta', 'Delta\n\nEps', 'Gamma'], 3);
    rec('LNS-mode: a Mode with a line break in it', /^Alpha Beta \(12 items\) Mode of TITLE: Unit A Unit B Unit C$/.test(t[0]), J2(t));
  };
  S.text_pdf_lines_deep = async function () {
    var n = ['Dept Room 5', 'First line Second line', 'One line', 'Unit A Unit B Unit C'], t = await pdfLines('LND', n.concat(n, n), 12);
    rec('LND-path: the group above it too', t[0].indexOf('Alpha Beta; Gamma \u203A Dept Room 5 (3 items)') === 0 && t[4].indexOf('Delta Eps \u203A Dept Room 5') === 0, J2(t.slice(0, 5)));
  };
  S.text_pdf_mode = async function () {
    var r = await pdfDraws(), h = heads(r), X = h.filter(function (x) { return x.text.indexOf('Exempt') === 0; })[0];
    rec('O9-page-longsum: a summary longer than the page (the Mode of a text column) wraps', X && X.ok && X.text.indexOf(window.__LONG) > 0 && Math.abs(X.gap - 10) < 0.01, J2(X).slice(0, 900));
    rec('O9-page-longsum-others', h.every(function (x) { return x.ok; }), J2(h.map(function (x) { return [x.ok, x.text.slice(0, 60)]; })));
  };
