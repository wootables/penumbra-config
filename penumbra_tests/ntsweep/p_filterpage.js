//FIXTURE-BEGIN
    // worker "filterpage": the scenarios of p_filterpage.js. Next step: rows 3 and 23 "Call the PI" (lee, kim), row 7 and 10 others.
    if (/^(text|date)fp_/.test(S)) {
      var fpF = st.viewOptions.journalFields, fpJ = window.__J, fpA = '2026-12-18 09:00:00';
      if (/_(names|chip|click|cards)$/.test(S)) st.viewOptions.journalToggleWho = true;
      if (/_names$/.test(S)) {
        fpF.forEach(function (f) { if (f.key === 'status') f.oldLabels = ['Stage']; if (f.key === 'nextstep') f.oldLabels = ['Todo', 'Step']; });
        fpF.push({ key: 'due', type: 'date', label: 'Due', oldLabels: ['Deadline'] });
        fpF.push({ key: 'reviewer', type: 'lookup', label: 'Reviewer', source: "FACULTY.CONCAT(LNAME, ', ', FNAME):UNITY_ID", strict: false, fromPrompt: 'PI Name', oldLabels: ['Owner'] });
        fpJ.fields.due = {}; fpJ.fields.reviewer = {};
        fpJ.fields.due[K(2)] = { v: '2026-12-25', by: 'lee', at: fpA };
        fpJ.fields.due[K(4)] = { v: '2026-12-28', by: 'kim', at: '2026-12-20 09:00:00' };
        fpJ.fields.reviewer[K(2)] = { v: '001234\u001fSmith, Jane', by: 'lee', at: fpA };
        fpJ.fields.reviewer[K(8)] = { v: '002222\u001fDoe, Pat', by: 'kim', at: fpA };
        st.viewOptions.journalToggles.push({ key: 'toggle2', label: 'Step set by' });   // a name in use: the old "Step"'s who column must not take it
      }
      if (/_counts$/.test(S)) {
        st.reportSnippet = "filter_strip('Type|PROTOCOL TYPE')\n<div id=\"fpTwo\">filter_strip('Kind|PROTOCOL TYPE', 'Quick|*', '+Called|{Next step} = \"Call the PI\"', '+Noted|Notes > 0')</div>\n<div id=\"fpBad\">filter_strip('Step|Next step')</div>";
      }
      if (/_one$/.test(S)) st.reportSnippet = "filter_strip('Type|PROTOCOL TYPE')";   // one strip, nothing of the journal in the snippet
      if (/_list$/.test(S)) st.reportSnippet = '';   // no strip at all: a heading's list alone
      if (/_group$/.test(S)) { st.groupBy = 'Next step'; st.groupAgg = { column: 'Next step', type: 'count' }; st.visibleColumns = [1, 0, 2, 3, 4]; }
      if (/_odd$/.test(S)) {
        window.__FPODD = ['Draft->Final', 'ROI>5%', 'ROI<5%', 'a=b', 'https://x.edu/f?web=1', 'Ask "Jane" if it\'s OK', 'Empty', '{Name}', '/home/x', '<30', 'Smith, Jane', "Don't wait", 'Done', 'OR', '(est)'];
        fpJ.fields.nextstep = {};
        window.__FPODD.forEach(function (v, i) { fpJ.fields.nextstep[K(i)] = { v: v, by: 'lee', at: fpA }; });
      }
      if (/^datefp_palette$/.test(S)) {
        fpF.push({ key: 'nextstep', type: 'text', label: 'Next step' });
        fpJ.fields.nextstep = {};
        fpJ.fields.due = {};
        fpJ.fields.due[K(2)] = { v: '2026-12-25', by: 'lee', at: fpA };
        fpJ.fields.due[K(4)] = { v: '2027-01-05', by: 'lee', at: fpA };
        [0, 1, 3, 5, 8, 9].forEach(function (n) { fpJ.fields.nextstep[K(n)] = { v: 'Call the PI', by: 'lee', at: fpA }; });
        fpF.push({ key: 'filed', type: 'date', label: 'Filed' });   // a date column and Notes with many rows filled
        fpJ.fields.filed = {};
        [0, 1, 3, 5, 8, 9].forEach(function (n) {
          fpJ.fields.filed[K(n)] = { v: '2026-12-1' + n, by: 'lee', at: fpA };
          fpJ.counts[K(n)] = 1; fpJ.notes[K(n)] = [{ ID: 950 + n, REPORT_ID: 7, SCOPE: 'row', ROW_KEY: K(n), NOTE_TEXT: 'Called the PI', CREATED_BY: 'lee', CREATED_AT: fpA, PARENT_ID: null }];
        });
      }
    }
//FIXTURE-END
  // (review) The values are in before a scenario starts. The runner runs main.js while the page is still being read (in the app it waits
  // for all of it), so on a busy machine their answer could land before js/penumbra_fields.js had run, and no row had a value: asked
  // for once more then, as p_filtersrv.js does.
  var fpBoot = boot;
  boot = async function () {
    await fpBoot();
    var PF = window.Penumbra && window.Penumbra.fields;
    if (!PF || !PF.loaded || PF.loaded() || !(window._penumbraJournalFields || []).length) return;
    window.Penumbra.loadJournalToggles(); await until(function () { return PF.loaded(); }, 30000); await sleep(400);
  };
  function fpRows() { return srt(flatRows().filter(function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none'; }).map(rowIndexOf)); }
  async function fpSearch(q) { $('#tableSearch').val(q); JR.runTableSearch(); await sleep(420); return fpRows(); }
  function fpBox() { return String($('#tableSearch').val() || ''); }
  function fpGrpRows() {   // the rows the grouped view shows, whatever is folded
    return srt(Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .group-content > table > tbody > tr[data-row-index]'), function (tr) {
      return !tr.classList.contains('search-hidden') && !tr.closest('.group-wrapper.search-hidden'); }).map(rowIndexOf));
  }
  async function fpGroupCount(q) {   // what the builder's count line says, and what the grouped view then shows: 'rows in bands'
    var c = window._penumbraSearchAPI.countMatchingRows(q);
    $('#tableSearch').val(q); JR.runTableSearch(); await sleep(700);
    var bands = Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer > .group-wrapper'), function (w) { return !w.classList.contains('search-hidden') && getComputedStyle(w).display !== 'none'; }).length;
    return { said: c.matching + ' in ' + c.groups, shown: fpGrpRows().length + ' in ' + bands };
  }
  function fpChips(strip) {   // a strip's numbers: { value or button label: n }
    var o = {};
    Array.prototype.forEach.call(strip ? strip.querySelectorAll('.pnb-fs-chip') : [], function (c) {
      var n = c.querySelector('.pnb-fs-n'); if (!n) return;
      var k = c.hasAttribute('data-fs-val') ? c.getAttribute('data-fs-val') : c.textContent.replace(n.textContent, '');
      o[k.trim()] = parseInt(n.textContent.replace(/\D/g, ''), 10);
    });
    return o;
  }
  function fpSum(o) { return Object.keys(o).reduce(function (a, k) { return a + o[k]; }, 0); }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  // ---- table-7: the who / when columns under a column's old names --------------------------------------------------------------
  S.textfp_names = async function () {
    var P = window.Penumbra, bad = [], seen = [];
    var t = [['Stage by', 'Progress by', '= lee'], ['Todo set by', 'Next step set by', '= lee'], ['Owner set by', 'Reviewer set by', '= lee'], ['Deadline set by', 'Due set by', '= kim'],
             ['Todo set on', 'Next step set on', '>= 2026-12-01'], ['Deadline set on', 'Due set on', '>= 2026-12-19']];
    for (var i = 0; i < t.length; i++) {
      var o = await fpSearch('{' + t[i][0] + '} ' + t[i][2]), n = await fpSearch('{' + t[i][1] + '} ' + t[i][2]);
      if (!n.length || !same(o, n)) bad.push(t[i][0] + ' ' + JSON.stringify(o) + ' want ' + JSON.stringify(n)); else seen.push(t[i][0] + ' ' + n.join());
    }
    rec('NAMES-rows', !bad.length, bad.join(' | ') || seen.join(' | '));
    var lab = P.journalToggleGroupLabel('TODO SET BY'), m = JR.master();
    rec('NAMES-group', !!lab && lab(m[2]) === 'lee' && lab(m[0]) === '[Blank]', lab ? lab(m[2]) + ' / ' + lab(m[0]) : 'no labeller');
    rec('NAMES-inuse', P.journalColKind('Step set by') === 'toggle' && P.journalSentinelFor('Step set by') === '__JOURNAL_TOGGLE__toggle2', P.journalColKind('Step set by') + ' ' + P.journalSentinelFor('Step set by'));
    var c = window._penumbraSearchBuilder.parseCondition('{Todo set by} = lee');
    rec('NAMES-builder', c.column === 'Next step set by' && c.operator === 'equals' && c.value === 'lee', JSON.stringify(c));
    rec('NAMES-list', P.journalOldNames('__JOURNAL_BY__nextstep').indexOf('Todo set by') >= 0 && P.journalOldNames('__JOURNAL_FIELD__nextstep').indexOf('Todo') >= 0, JSON.stringify([P.journalOldNames('__JOURNAL_BY__nextstep'), P.journalOldNames('__JOURNAL_FIELD__nextstep')]));
    await fpSearch('');
  };

  // ---- table-5: the counts of the strip and of a heading's value list ----------------------------------------------------------
  S.textfp_counts = async function () {
    var one = document.querySelector('#reportSnippetOutput .pnb-fstrip'), A = window.Penumbra.headerMenu, bad = [], ok = [];
    function first() { return fpChips(document.querySelector('#reportSnippetOutput .pnb-fstrip')); }
    function menu() { var o = {}, i = A.filterInfo('PROTOCOL TYPE'); (i ? i.values : []).forEach(function (e) { o[e.v] = e.n; }); return o; }
    rec('CNT-drawn', !!one && fpSum(first()) === 36, JSON.stringify(first()));
    var qs = ["Next step = 'Call the PI'", "{Next step} = 'Call the PI'", "{Todo} = 'Call the PI'", 'Notes > 0', 'Reviewed = 1', 'Progress != Done', '"Call the PI"', "Next step != empty and STATUS != zzz"];
    for (var i = 0; i < qs.length; i++) {
      var r = await fpSearch(qs[i]); await sleep(150);
      var s = first(), h = menu();
      if (!r.length || fpSum(s) !== r.length || fpSum(h) !== r.length) bad.push(qs[i] + ': ' + r.length + ' rows, strip ' + JSON.stringify(s) + ', heading ' + JSON.stringify(h)); else ok.push(qs[i] + ' ' + r.length);
    }
    rec('CNT-counts', !bad.length, bad.join(' | ') || ok.join(' | '));
    // a value set in a cell, and one that comes from elsewhere: the numbers follow (a plain word reads the texts too)
    await fpSearch('"Call the PI"'); await sleep(150);
    var a0 = first(), m0 = menu();
    clickEl(xCell(K[3])); await until(function () { return !!xBox(); }, 3000); await sleep(60);
    xType('Something else'); xKey('Enter'); await sleep(900);
    var a1 = first(), m1 = menu();
    rec('CNT-set', a0.Exempt === 1 && a1.Exempt === 0 && a1.Expedited === 1 && m0.Exempt === 1 && m1.Exempt === 0, JSON.stringify([a0, a1, m0, m1]) + ' cell ' + xText(xCell(K[3])));
    var zero = Array.prototype.filter.call(document.querySelectorAll('#reportSnippetOutput .pnb-fstrip')[0].querySelectorAll('.pnb-fs-chip'), function (c) { return c.getAttribute('data-fs-val') === 'Exempt'; })[0];
    rec('CNT-zero', !!zero && zero.classList.contains('pnb-fs-zero') && zero.getAttribute('aria-pressed') !== 'true', zero ? zero.className : 'no chip');
    [0, 1, 3].forEach(function (n) { window.__J.fields.nextstep[keyOf(n)] = { v: 'Call the PI', by: 'kim', at: '2026-12-23 09:30:00' }; });
    await quietReload(function () { return xText(xCell(keyOf(0))) === 'Call the PI'; }); await sleep(700);
    var a2 = first(), m2 = menu();
    rec('CNT-late', a2.Exempt === 3 && a2.Expedited === 1 && m2.Exempt === 3, JSON.stringify([a2, m2]));
    // a button on such a column; a strip on one stays refused
    await fpSearch(''); await sleep(200);
    var two = document.querySelector('#fpTwo'), t2 = fpChips(two), txt = document.getElementById('reportSnippetOutput').textContent;
    rec('CNT-button', t2.Called === 4 && t2.Noted === 1, JSON.stringify(t2) + ' ' + (two ? two.textContent.slice(0, 120) : ''));
    rec('CNT-refused', /filter_strip: column NEXT STEP is not in this report/i.test(txt), (/\[filter_strip[^\]]*\]/g.exec(txt) || [''])[0]);
    var btn = two && Array.prototype.filter.call(two.querySelectorAll('.pnb-fs-chip'), function (c) { return /Called/.test(c.textContent); })[0];
    if (btn) { clickEl(btn); await sleep(600); }
    rec('CNT-press', !!btn && same(fpRows(), [0, 1, 3, 22]), fpBox() + ' -> ' + JSON.stringify(fpRows()));
    await fpSearch('');
  };

  // ...one strip and a snippet that names no such column: nothing draws it again, its numbers follow all the same
  S.textfp_one = async function () {
    function strip() { return document.querySelector('#reportSnippetOutput .pnb-fstrip'); }
    await fpSearch('"Call the PI"'); await sleep(150);
    var el = strip(), a0 = fpChips(el);
    clickEl(xCell(K[3])); await until(function () { return !!xBox(); }, 3000); await sleep(60);
    xType('Something else'); xKey('Enter'); await sleep(900);
    var a1 = fpChips(strip());
    rec('ONE-set', a0.Exempt === 1 && a0.Expedited === 1 && a1.Exempt === 0 && a1.Expedited === 1, JSON.stringify([a0, a1]) + ' cell ' + xText(xCell(K[3])));
    var zero = Array.prototype.filter.call(strip().querySelectorAll('.pnb-fs-chip'), function (c) { return c.getAttribute('data-fs-val') === 'Exempt'; })[0];
    rec('ONE-zero', !!zero && zero.classList.contains('pnb-fs-zero'), zero ? zero.className : 'no chip');
    rec('ONE-same', !!el && strip() === el, 'the strip itself was ' + (strip() === el ? 'kept' : 'drawn again'));
    [0, 1, 3].forEach(function (n) { window.__J.fields.nextstep[keyOf(n)] = { v: 'Call the PI', by: 'kim', at: '2026-12-23 09:30:00' }; });
    await quietReload(function () { return xText(xCell(keyOf(0))) === 'Call the PI'; }); await sleep(700);
    var a2 = fpChips(strip());
    rec('ONE-late', a2.Exempt === 3 && a2.Expedited === 1, JSON.stringify(a2));
    await fpSearch('');
  };

  // (a new finding, on the old build alone: two words of a column's name typed, then the column picked from the list)
  S.textfp_two = async function () {
    var box = document.getElementById('tableSearch'), names = [];
    async function pick(before, v) {
      box.focus(); $(box).val(before); box.setSelectionRange(before.length, before.length);
      $(box).trigger($.Event('keydown', { keyCode: 32, which: 32, ctrlKey: true }));
      var li = null;
      await until(function () { li = Array.prototype.filter.call(document.querySelectorAll('.ui-autocomplete li'), function (l) { return l.offsetParent && l.textContent.trim().indexOf(v) === 0; })[0]; return !!li; }, 2000);
      names = Array.prototype.map.call(document.querySelectorAll('.ui-autocomplete li'), function (l) { return l.offsetParent ? l.textContent.trim() : ''; }).filter(Boolean).slice(0, 8);
      if (!li) return null;
      $(li).trigger('mouseenter'); $(li.firstChild || li).trigger('mousemove'); $(li).trigger('click'); await sleep(80); $(box).autocomplete('close');
      return box.value;
    }
    var a = await pick('next', 'Next step'), b = await pick('next st', 'Next step'), n = names.slice(), c = await pick('protocol ty', 'PROTOCOL TYPE');
    var r = await fpSearch(String(b) + "= 'Call the PI'"), r2 = await fpSearch(String(c) + '= Exempt');
    rec('TWO-words', a === 'Next step ' && b === 'Next step ' && c === 'PROTOCOL TYPE ', JSON.stringify([a, b, c]) + ' list ' + n.join(' / ') + ' rows ' + JSON.stringify([r, r2]));
    await fpSearch('');
  };

  // (2026-12-25, setaside) a value picked from the list (Ctrl+Space) where the box ends with a column and its sign written together, with
  // the sign alone, with the column's name alone, or with part of a value after it: the value goes after the sign, and nothing before it goes
  async function gluePick(before, v) {
    var box = document.getElementById('tableSearch');
    box.focus(); $(box).val(before); box.setSelectionRange(before.length, before.length);
    $(box).trigger($.Event('keydown', { keyCode: 32, which: 32, ctrlKey: true }));
    var li = null;
    await until(function () { li = Array.prototype.filter.call(document.querySelectorAll('.ui-autocomplete li'), function (l) { return l.offsetParent && l.textContent.trim() === v; })[0]; return !!li; }, 1500);
    if (!li) { $(box).autocomplete('close'); return null; }
    $(li).trigger('mouseenter'); $(li.firstChild || li).trigger('mousemove'); $(li).trigger('click'); await sleep(60); $(box).autocomplete('close');
    return box.value;
  }
  S.textfp_glued = async function () {
    var box = document.getElementById('tableSearch'), bad = [], out = [];
    var pick = gluePick;
    var cases = [
      ['STATUS=', 'Approved', 'STATUS= Approved'], ['STATUS!=', 'Approved', 'STATUS!= Approved'], ['STATUS=App', 'Approved', 'STATUS= Approved'], ['status=', 'Approved', 'status= Approved'],
      ['STATUS =', 'Approved', 'STATUS = Approved'], ['STATUS !=', 'Approved', 'STATUS != Approved'], ['STATUS =App', 'Approved', 'STATUS = Approved'], ['STATUS = ', 'Approved', 'STATUS = Approved'], ['STATUS contains', 'Approved', 'STATUS contains Approved'],
      ['STATUS', 'Approved', 'STATUS Approved'], ['(STATUS', 'Approved', '(STATUS Approved'], ['STATUS ', 'Approved', 'STATUS Approved'],
      ['PROTOCOL TYPE=', 'Exempt', 'PROTOCOL TYPE= Exempt'], ['PROTOCOL TYPE', 'Exempt', 'PROTOCOL TYPE Exempt'], ['{PROTOCOL TYPE}=', 'Exempt', '{PROTOCOL TYPE}= Exempt'], ['"PROTOCOL TYPE"=', 'Exempt', '"PROTOCOL TYPE"= Exempt'], ['"PROTOCOL TYPE"', 'Exempt', '"PROTOCOL TYPE" Exempt'], ['{PROTOCOL TYPE}', 'Exempt', '{PROTOCOL TYPE} Exempt'],
      ['TITLE a and STATUS=', 'Approved', 'TITLE a and STATUS= Approved'], ['TITLE a and (STATUS!=Ap', 'Approved', 'TITLE a and (STATUS!= Approved'], ["TITLE = 'one and two' and STATUS=", 'Approved', "TITLE = 'one and two' and STATUS= Approved"],
      ['Next step=', 'Call the PI', "Next step= 'Call the PI'"], ['Next step', 'Call the PI', "Next step 'Call the PI'"], ['STATUS = Appr', 'Approved', 'STATUS = Approved'], ['STATUS Appr', 'Approved', 'STATUS Approved'],
      ["Next step = 'Call the PI'", 'Résumé review with the dean', "Next step = 'Résumé review with the dean'"], ['Next step = Call the', 'Call the PI', "Next step = 'Call the PI'"]
    ];
    for (var i = 0; i < cases.length; i++) {
      var g = await pick(cases[i][0], cases[i][1]); out.push(JSON.stringify([cases[i][0], g]));
      if (g !== cases[i][2]) bad.push(JSON.stringify(cases[i][0]) + ' gave ' + JSON.stringify(g) + ', wanted ' + JSON.stringify(cases[i][2]));
    }
    rec('GLUE-box', !bad.length, bad.length ? '\n' + bad.join('\n') : cases.length + ' forms');
    // what the filter finds with it
    var n = [];
    for (var j = 0, qs = [['STATUS!=', 'Approved', 'STATUS != Approved'], ['PROTOCOL TYPE=', 'Exempt', 'PROTOCOL TYPE = Exempt'], ['PROTOCOL TYPE !=', 'Exempt', 'PROTOCOL TYPE != Exempt'], ['Next step!=', 'Call the PI', "Next step != 'Call the PI'"], ['Next step=', 'Call the PI', "Next step = 'Call the PI'"]]; j < qs.length; j++) {
      var w = await fpSearch(qs[j][2]), t = await pick(qs[j][0], qs[j][1]), h = t === null ? null : await fpSearch(t); n.push(JSON.stringify([qs[j][0], w, h])); if (JSON.stringify(w) !== JSON.stringify(h)) bad.push(qs[j][0]);
    }
    rec('GLUE-rows', !bad.length, n.join(' '));
    await fpSearch('');
    // a date's bucket: its own values are listed, and one goes after the sign
    var bk = await pick('{APPROVAL DATE:fy}=', 'FY26'), bk2 = await pick('{APPROVAL DATE:fy} !=', 'FY26'), bk3 = await pick('{APPROVAL DATE:fy}', 'FY26');
    rec('GLUE-bucket', bk === '{APPROVAL DATE:fy}= FY26' && bk2 === '{APPROVAL DATE:fy} != FY26' && bk3 === '{APPROVAL DATE:fy} FY26', JSON.stringify([bk, bk2, bk3]));
    // the scheduler's box: a recipient's own value, and what stands before its brace in a pattern
    var t = document.createElement('input'); t.type = 'text'; t.id = 'glueBox'; document.body.insertBefore(t, document.body.firstChild);
    window._penumbraSearchBuilder.attachFilterAutocomplete('#glueBox', { includeRecipientVars: true });
    var keep = box; box = t;
    async function pickVar(before) {
      box.focus(); $(box).val(before); box.setSelectionRange(before.length, before.length); $(box).trigger($.Event('keydown', { keyCode: 32, which: 32, ctrlKey: true })); var li = null;
      await until(function () { li = Array.prototype.filter.call(document.querySelectorAll('.ui-autocomplete li'), function (l) { return l.offsetParent && l.textContent.trim().indexOf('{EMAIL}') === 0; })[0]; return !!li; }, 1500);
      if (!li) { $(box).autocomplete('close'); return null; }
      $(li).trigger('mouseenter'); $(li.firstChild || li).trigger('mousemove'); $(li).trigger('click'); await sleep(60); $(box).autocomplete('close'); return box.value;
    }
    var v = [await pickVar('STATUS='), await pickVar('STATUS != '), await pickVar('PROTOCOL TYPE'), await pickVar('STATUS=/^{EM'), await pickVar('STATUS = /^{EM')];
    rec('GLUE-variable', JSON.stringify(v) === JSON.stringify(['STATUS= {EMAIL}', 'STATUS != {EMAIL}', 'PROTOCOL TYPE {EMAIL}', 'STATUS= /^{EMAIL}', 'STATUS = /^{EMAIL}']), JSON.stringify(v));
    t.remove(); box = keep;
  };
  // (2026-12-25, setaside) ...and a value that = must have whole (Empty, ROI>5%) is written after STATUS= as it is after STATUS =
  S.textfp_glued_odd = async function () {
    var bad = [], n = 0;
    for (var i = 0; i < window.__FPODD.length; i++) {
      for (var j = 0; j < 2; j++) {
        var v = window.__FPODD[i], o = ['=', '!='][j], g = await gluePick('Next step' + o, v), w = await gluePick('Next step ' + o, v); n++;
        if (!g || !w || g.replace(o, ' ' + o) !== w) bad.push(v + ': ' + g + ' / ' + w);
      }
    }
    var e = await gluePick('Next step!=', 'Empty');
    rec('GLUE-odd', !bad.length && n === 30 && e === 'Next step!= //Empty//', bad.join(' | ') || n + ' picked, ' + e);
  };

  // ...of a one-word date column (Due:fy=): the bucket's values are listed, not the days
  S.datefp_glued = async function () {
    var box = document.getElementById('tableSearch'), got = {};
    for (var q of ['Due:fy=', 'Due:fy =', 'Due:fy', 'Due:fy=FY', '(Due:fy!=']) {
      box.focus(); $(box).val(q); $(box).trigger($.Event('keydown', { keyCode: 32, which: 32, ctrlKey: true })); await sleep(500);
      var l = Array.prototype.filter.call(document.querySelectorAll('.ui-autocomplete li'), function (x) { return x.offsetParent; }); if (l.length) { $(l[0]).trigger('mouseenter'); $(l[0].firstChild || l[0]).trigger('mousemove'); $(l[0]).trigger('click'); await sleep(60); }
      got[q] = box.value; $(box).autocomplete('close');
    }
    rec('GLUE-due', /^Due:fy= FY\d\d$/.test(got['Due:fy=']) && /^Due:fy = FY\d\d$/.test(got['Due:fy =']) && /^Due:fy FY\d\d$/.test(got['Due:fy']) && /^Due:fy= FY\d\d$/.test(got['Due:fy=FY']) && /^\(Due:fy!= FY\d\d$/.test(got['(Due:fy!=']), JSON.stringify(got));
    await fpSearch('');
  };

  // ...and a heading's list where the report has no strip: opened, a value set in a cell, opened again
  S.textfp_list = async function () {
    function menu() { var o = {}, i = window.Penumbra.headerMenu.filterInfo('PROTOCOL TYPE'); (i ? i.values : []).forEach(function (e) { o[e.v] = e.n; }); return o; }
    await fpSearch('"Call the PI"'); await sleep(150);
    var m0 = menu();
    clickEl(xCell(K[3])); await until(function () { return !!xBox(); }, 3000); await sleep(60);
    xType('Something else'); xKey('Enter'); await sleep(900);
    var m1 = menu();
    rec('LIST-set', !document.querySelector('.pnb-fstrip') && m0.Exempt === 1 && m0.Expedited === 1 && m1.Exempt === 0 && m1.Expedited === 1, JSON.stringify([m0, m1]) + ' cell ' + xText(xCell(K[3])));
    await fpSearch('');
  };

  // ...the filter builder's count line in a view grouped by a text column, with a summary of it
  S.textfp_group = async function () {
    await until(function () { return bandNames().length > 2; }, 8000); await sleep(300);
    var names = bandNames(), bad = [], out = [];
    var qs = ["PROTOCOL TYPE = Exempt", "Next step = 'Call the PI'", "Next step = empty", "Count of Next step > 1", "PROTOCOL TYPE = Exempt and Count of Next step >= 1", "Count of Next step = 0"];
    for (var i = 0; i < qs.length; i++) {
      var g = await fpGroupCount(qs[i]);
      out.push(qs[i] + ': said ' + g.said + ', shown ' + g.shown);
      if (g.said !== g.shown || / in 0$/.test(g.shown)) bad.push(out[out.length - 1]);
    }
    rec('GRP-count', !bad.length, (bad.length ? 'WRONG ' + bad.join(' | ') : out.join(' | ')) + ' of ' + names.length + ' bands');
  };

  // ---- table-6: the status bar's grouping list, a band's X ------------------------------------------------------------------------
  S.textfp_chip = async function () {
    var P = window.Penumbra;
    async function open() { document.getElementById('sbGroup').click(); await sleep(150); var o = {}; Array.prototype.forEach.call(document.querySelectorAll('#sbGrpCols .sb-grp-col'), function (b) { o[b.textContent.trim()] = b; }); return o; }
    function cur() { return String(JR.get('currentGroupingColumn') || ''); }
    async function x(name) { var w = bandOf(name), b = w && w.querySelector('.group-hide'); if (!b) return null; $('#tableSearch').val(''); clickEl(b); await sleep(700); var r = fpGrpRows(), q = fpBox(); $('#tableSearch').val(''); JR.runTableSearch(); await sleep(500); return { q: q, n: r.length, gone: srt([].concat(r)).length }; }
    var c = await open();
    rec('CHIP-list', !!c['Next step'] && !!c.Progress && !!c.Reviewed && !c.Notes, Object.keys(c).join(' | '));
    clickEl(c['Next step']); await until(function () { return bandNames().length > 1; }, 6000); await sleep(400);
    rec('CHIP-name', cur() === 'Next step' && bandNames().indexOf('Call the PI') >= 0, cur() + ' ' + bandNames().join(' | '));
    var x1 = await x('Call the PI'), x2 = await x('[Blank]');
    rec('X-text', !!x1 && x1.n === 34 && x1.q === "{Next step} != 'Call the PI'", JSON.stringify(x1));
    rec('X-blank', !!x2 && x2.n === 4 && x2.q === '{Next step} != empty', JSON.stringify(x2));
    c = await open();
    rec('CHIP-on', !!c['Next step'] && c['Next step'].classList.contains('sb-grp-active') && !c.Progress.classList.contains('sb-grp-active'), Object.keys(c).filter(function (k) { return c[k].classList.contains('sb-grp-active'); }).join());
    document.getElementById('sbGroup').click(); await sleep(100);
    // a report saved with the internal name, as the list used to write it: marked, its X works, picking it again changes nothing
    P.groupByColumn('__JOURNAL_FIELD__nextstep'); await sleep(900);
    if (cur() !== '__JOURNAL_FIELD__nextstep') { P.groupByColumn('PROTOCOL TYPE'); await sleep(900); P.groupByColumn('__JOURNAL_FIELD__nextstep'); await sleep(900); }
    var was = cur(), x3 = await x('Call the PI');
    c = await open();
    var on = !!c['Next step'] && c['Next step'].classList.contains('sb-grp-active');
    document.getElementById('sbGroup').click(); await sleep(100);
    rec('X-saved', !!x3 && x3.n === 34 && on, was + ' ' + JSON.stringify(x3) + ' marked ' + on);
    var g1 = await fpGroupCount('PROTOCOL TYPE = Exempt'), g2 = await fpGroupCount('Next step != empty'); await fpSearch('');
    rec('GRP-saved', cur() === '__JOURNAL_FIELD__nextstep' && g1.said === g1.shown && g2.said === g2.shown && !/ in 0$/.test(g1.shown + g2.shown), JSON.stringify([g1, g2]));
    // a toggle, a who column, a pick list
    var bad = [], out = [], t = [['Reviewed', 'Checked', 34, "Reviewed != 'Checked'"], ['Next step set by', 'lee', 35, "{Next step set by} != 'lee'"], ['Progress', 'Done', 35, "Progress != 'Done'"]];
    for (var i = 0; i < t.length; i++) {
      c = await open(); if (!c[t[i][0]]) { bad.push('no ' + t[i][0]); continue; }
      clickEl(c[t[i][0]]); await sleep(1000);
      var r = await x(t[i][1]); out.push(t[i][0] + ' ' + JSON.stringify(r));
      if (!r || r.n !== t[i][2] || r.q !== t[i][3]) bad.push(out[out.length - 1]);
    }
    rec('X-others', !bad.length, bad.join(' | ') || out.join(' | '));
  };

  // ---- table-4: odd values, picked in the filter box, typed in the builder, and as bands ------------------------------------------
  S.textfp_odd = async function () {
    var V = window.__FPODD, box = document.getElementById('tableSearch'), bad = [], out = [], SB = window._penumbraSearchBuilder;
    async function pickVal(before, v) {
      box.focus(); $(box).val(before); box.setSelectionRange(before.length, before.length);
      $(box).trigger($.Event('keydown', { keyCode: 32, which: 32, ctrlKey: true }));
      var li = null;
      await until(function () { li = Array.prototype.filter.call(document.querySelectorAll('.ui-autocomplete li'), function (l) { return l.offsetParent && l.textContent.trim() === v; })[0]; return !!li; }, 1500);
      if (!li) return null;
      $(li).trigger('mouseenter'); $(li.firstChild || li).trigger('mousemove'); $(li).trigger('click'); await sleep(60);
      return box.value;
    }
    for (var i = 0; i < V.length; i++) {
      var q = await pickVal('{Next step} = ', V[i]); $(box).autocomplete('close');
      if (q === null) { bad.push(V[i] + ': not in the list'); continue; }
      JR.runTableSearch(); await sleep(200);
      var r = fpRows(), b = SB.conditionToSyntax('Next step', 'equals', V[i]);
      out.push(q);
      if (r.indexOf(i) < 0 || r.length > 2 || (b !== q)) bad.push(q + ' -> ' + JSON.stringify(r) + ' want ' + i + (b !== q ? ' builder ' + b : ''));
    }
    rec('VAL-pick', !bad.length, bad.join(' | ') || out.join(' | '));
    // "contains", and a value picked over selected text (bare, and inside quotes)
    bad = []; out = [];
    var c1 = await pickVal('{Next step} ', 'OR'); $(box).autocomplete('close'); JR.runTableSearch(); await sleep(200); var r1 = fpRows();
    var c2 = await pickVal('{Next step} ', 'Ask "Jane" if it\'s OK'); $(box).autocomplete('close'); JR.runTableSearch(); await sleep(200); var r2 = fpRows();
    rec('VAL-contains', !!c1 && !!c2 && same(r1, [13]) && same(r2, [5]), c1 + ' ' + JSON.stringify(r1) + ' | ' + c2 + ' ' + JSON.stringify(r2));
    var sel = $(box).autocomplete('option', 'select');
    function over(text, a, z, d, v) { $(box).val(text); box.focus(); box.setSelectionRange(a, z); $(box).data('sb-smart-sel', { start: a, end: z, leftDelim: d, rightDelim: d }); sel.call(box, {}, { item: { value: v, category: 'value' } }); return box.value; }
    var o1 = over('{Next step} = Done and STATUS != zzz', 14, 18, '', 'Draft->Final'), o2 = over("{Next step} = 'Smith, Jane'", 15, 26, "'", "Don't wait"), o3 = over("{Next step} = 'Smith, Jane'", 15, 26, "'", 'Draft->Final'), o4 = over("{Next step} = 'Smith, Jane' and STATUS != zzz", 15, 26, "'", 'Empty');
    var o5 = over('{Next step} = Done and STATUS != zzz', 14, 18, '', 'ROI>5%');
    var k1 = await fpSearch(o1), k2 = await fpSearch(o2), k3 = await fpSearch(o3), k4 = await fpSearch(o4), k5 = await fpSearch(o5);
    rec('VAL-over', same(k1, [0]) && same(k2, [11]) && same(k3, [0]) && same(k4, [6]) && same(k5, [1]), [o1, k1, o2, k2, o3, k3, o4, k4, o5, k5].map(String).join(' | '));
    // a column picked: its name as the filter reads it (table-6); an ordinary one and a period of one as before
    function col(text, item) { $(box).val(text); box.focus(); box.setSelectionRange(text.length, text.length); $(box).removeData('sb-smart-sel'); sel.call(box, {}, { item: item }); return box.value; }
    var n1 = col('Is', { value: 'Is it <30?', category: 'visible' }), n2 = col('STATUS = x and a', { value: 'a=b', category: 'hidden' }), n3 = col('PRO', { value: 'PROTOCOL TYPE', category: 'visible' }), n4 = col('AW', { value: '{AWARD DATE:fy}', bucket: true, category: 'visible' });
    await sleep(150); $(box).autocomplete('close');
    rec('NAM-pick', n1 === "'Is it <30?' " && n2 === "STATUS = x and 'a=b' " && n3 === 'PROTOCOL TYPE ' && n4 === '{AWARD DATE:fy} ', [n1, n2, n3, n4].join('|'));
    // the bands' X
    $('#tableSearch').val(''); JR.runTableSearch(); await sleep(200);
    window.Penumbra.groupByColumn('Next step'); await until(function () { return bandNames().length > 10; }, 8000); await sleep(300);
    bad = []; out = [];
    for (var j = 0; j < V.length; j++) {
      var w = bandOf(V[j]), hb = w && w.querySelector('.group-hide');
      if (!hb) { bad.push(V[j] + ': no band'); continue; }
      $('#tableSearch').val(''); clickEl(hb); await sleep(300);
      var g = fpGrpRows(), gone = []; for (var z = 0; z < 36; z++) if (g.indexOf(z) < 0) gone.push(z);
      out.push(fpBox() + ' hides ' + gone);
      if (!same(gone, [j])) bad.push(out[out.length - 1] + ' want ' + j);
      $('#tableSearch').val(''); JR.runTableSearch(); await sleep(200);
    }
    rec('VAL-x', !bad.length, bad.join(' | ') || out.join(' | '));
  };

  // ---- (review) a filter typed without spaces, or with a sign before a pattern: opened in the builder and applied untouched, it keeps
  // the same rows; and the same text from Quick actions ("Filter this report for AMOUNT>2000") is the condition, not a phrase -------------
  S.textfp_typed = async function () {
    var SBC = '#sbConditionsContainer .sb-condition-row', bad = [], out = [], P = window.PenumbraPalette;
    async function through(q) {   // the filter box's builder icon, then its Filter button
      var was = await fpSearch(q);
      clickEl(document.getElementById('searchBuilderIcon'));
      if (!(await until(function () { var l = document.getElementById('searchBuilderLightbox'); return !!l && l.getClientRects().length > 0 && !!document.querySelector(SBC) && !$('#sbSubmitBtn').prop('disabled'); }, 5000))) return { was: was, now: [], box: 'no builder' };
      await sleep(300);
      $('#sbSubmitBtn').click(); await sleep(600);
      return { was: was, now: fpRows(), box: fpBox() };
    }
    var qs = ['AMOUNT>2000', '"STATUS"=Closed', '#>30', '!= /Approved/', '!= //Closed//', "{Next step} = 'Call the PI' and AMOUNT>1100"];
    for (var i = 0; i < qs.length; i++) {
      var r = await through(qs[i]);
      out.push(qs[i] + ' (' + r.was.length + ') -> ' + r.box + ' (' + r.now.length + ')');
      if (!r.was.length || r.was.length === 36 || !same(r.was, r.now)) bad.push(out[out.length - 1]);
    }
    rec('TYP-builder', !bad.length, bad.join(' | ') || out.join(' | '));
    await fpSearch('');
    async function quick(t) {
      P.open(t, null, ''); await sleep(500);
      var inp = document.getElementById('pnbPaletteInput'); if (inp) { inp.value = t; inp.dispatchEvent(new Event('input', { bubbles: true })); await sleep(350); }
      var it = Array.prototype.filter.call(document.querySelectorAll('.pnb-pal-it'), function (e) { return /^\s*Filter(?: this report for|:)/.test(e.textContent); })[0];   // (a condition is offered as "Filter: AMOUNT > 2000")
      if (!it) return 'no row: ' + JSON.stringify(P.rows()).slice(0, 200);
      clickEl(it); await sleep(700);
      var o = fpBox() + ' (' + fpRows().length + ')'; await fpSearch(''); return o;
    }
    var q1 = await quick('AMOUNT>2000'), q2 = await quick('Call the PI');
    rec('TYP-quick', /^AMOUNT > 2000 \(9\)$/.test(q1) && /^'Call the PI' \(\d+\)$/.test(q2), q1 + ' | ' + q2);
  };

  // ---- (review) a filter opened in the builder. Applied untouched it is the text it was typed as; with one row changed, only that row is
  // written anew. One condition in parentheses, a group that ends in a quoted value and a column this report does not have included -------
  S.textfp_rows = async function () {
    var SBC = '#sbConditionsContainer .sb-condition-row', bad = [], out = [], PO = null, noop = function () {}, amt = String(JR.master()[5].get('AMOUNT'));
    if (!window.PenumbraPresets) window.PenumbraPresets = { NS: { SEARCH: 'search' }, reportId: function () { return '7'; }, list: function () { return []; }, save: function () { return true; }, remove: noop, getPin: function () { return null; }, setPin: noop,
      create: function (o) { PO = o; return { setLoaded: noop, refresh: noop, close: noop, open: noop, destroy: noop, setLabel: noop, loaded: function () { return null; } }; } };
    async function open(q) {
      await fpSearch(q); clickEl(document.getElementById('searchBuilderIcon'));
      var on = await until(function () { var l = document.getElementById('searchBuilderLightbox'); return !!l && l.getClientRects().length > 0 && !!document.querySelector(SBC) && !$('#sbSubmitBtn').prop('disabled'); }, 5000);
      await sleep(250); return on ? $(SBC).length : 0;
    }
    async function go() { $('#sbSubmitBtn').click(); await sleep(500); return fpBox(); }
    var qs = [["AMOUNT = //" + amt + "//", 1], ["(STATUS = Closed) and (AMOUNT>2000)", 2, 'STATUS = Closed and AMOUNT>2000'], ["(STATUS = 'Closed' or STATUS = 'In Review') and AMOUNT>1100", 3], ["({Next step} = \"Call the PI\" or AMOUNT > 2000 and STATUS != //Closed//)", 3],
      ["STATUS = '{STATUS}'", 1], ["NOCOL = 5 or STATUS = Closed", 2], ["\"Call the PI\"", 1], ["STATUS != ''", 1], ["((STATUS = Closed) or (AMOUNT > 2000))", 0]];
    for (var i = 0; i < qs.length; i++) {
      var q = qs[i][0], want = qs[i][2] || q, was = await fpSearch(q), n = await open(q), pre = $('#sbQueryPreview').text(), box = n ? await go() : fpBox(), now = fpRows();
      if (!n) { $('#searchBuilderLightbox').find('.sb-close, .lightbox-close, #sbCloseBtn, #sbCancelBtn').first().click(); await sleep(200); }
      out.push(q + ' [' + n + '] ' + box + ' ' + was.length + '/' + now.length + ' preview ' + pre);
      if (n !== qs[i][1] || box !== want || !same(was, now)) bad.push(out[out.length - 1]);
    }
    rec('ROW-asis', !bad.length, bad.join(' | ') || out.join(' | '));
    async function change(q, n, what) { if (!(await open(q))) return 'no builder'; what($(SBC).eq(n)); await sleep(150); return go(); }
    var c1 = await change("(STATUS = 'Closed' or STATUS = //In Review//) and AMOUNT > 1100", 2, function ($r) { $r.find('.sb-value-input').first().val('2000').trigger('input').trigger('change'); });
    var c2 = await change("AMOUNT = //2000// and STATUS = \"Closed\"", 0, function ($r) { $r.find('.sb-op-select').val('gt').trigger('change'); });
    var c3 = await change("AMOUNT = //2000// and STATUS = \"Closed\"", 1, function ($r) { $r.find('.sb-value-input').first().val('Open').trigger('input').trigger('change'); $r.find('.sb-value-input').first().val('Closed').trigger('input').trigger('change'); });
    // a saved filter: each condition carries its text, and opens on it again; one saved before that is written from its boxes, as ever
    var sq = "AMOUNT = //" + amt + "// and STATUS != 'Closed'", st = (await open(sq)) && PO && PO.getState(), s1 = '', s2 = '', s0 = st ? JSON.stringify(st.conditions) : 'none', kept = !!st && st.conditions[0].src === 'AMOUNT = //' + amt + '//';
    if (st) {
      await go(); await open('STATUS = Closed'); PO.applyState(JSON.parse(JSON.stringify(st))); await sleep(200); s1 = await go();
      await open('STATUS = Closed'); st.conditions.forEach(function (c) { delete c.src; }); PO.applyState(st); await sleep(200); s2 = await go();
    }
    rec('ROW-saved', kept && s1 === sq && s2 === 'AMOUNT = ' + amt + ' and STATUS != Closed', s0 + ' | ' + s1 + ' | ' + s2);
    rec('ROW-changed', c1 === "(STATUS = 'Closed' or STATUS = //In Review//) and AMOUNT > 2000" && c2 === "AMOUNT > 2000 and STATUS = \"Closed\"" && c3 === "AMOUNT = //2000// and STATUS = \"Closed\"", [c1, c2, c3].join(' | '));
  };

  // ---- table-6: Find in one column, and the filter's own marks ---------------------------------------------------------------------
  S.textfp_find = async function () {
    var F = window.Penumbra.find, res = [];
    var t = [['__JOURNAL_FIELD__nextstep', 'Call the', [2, 22]], ['__JOURNAL_FIELD__status', 'Done', null], ['PROTOCOL TYPE', 'Expedited', null]];
    for (var i = 0; i < t.length; i++) {
      F.openIn(t[i][0]);
      var inp = document.querySelector('.pnb-find-bar input, #pnbFindBar input, input.pnb-find-input') || document.activeElement;
      inp.value = t[i][1]; inp.dispatchEvent(new Event('input', { bubbles: true }));
      await until(function () { var s = F._state(); return s.n > 0 && !s.scanning && !s.typing; }, 4000); await sleep(900);
      var s = F._state();
      res.push({ col: t[i][0], n: s.n, promo: s.promo });
      if (i === 0) {
        var go = Array.prototype.filter.call(document.querySelectorAll('button'), function (b) { return /^Filter to \d/.test(b.textContent.trim()) && !b.hidden && b.offsetParent; })[0];
        rec('FIND-button', !!go && !!s.promo && s.promo.n === 2, JSON.stringify(s.promo) + ' button ' + (go ? go.textContent : 'none'));
        if (go) { clickEl(go); await sleep(700); }
        rec('FIND-filter', same(fpRows(), [2, 22]), fpBox() + ' -> ' + JSON.stringify(fpRows()));
        F.close(); await fpSearch('');
      }
    }
    rec('FIND-others', !!res[1].promo && res[1].promo.n === res[1].n && !!res[2].promo && res[2].promo.n === 12 && /^"PROTOCOL TYPE" contains /.test(res[2].promo.q), JSON.stringify(res));
    F.close();
    // the marks of the filter itself
    function marked() { var h = CSS.highlights && CSS.highlights.get('pnb-filter'), o = []; if (h) h.forEach(function (r) { var td = r.startContainer.parentElement.closest('td'); o.push((td ? td.getAttribute('data-column') : '?') + ':' + r.toString()); }); return o; }
    var qs = ["Next step contains Call", "{Next step} = 'Call the PI'", '{Todo} = //Call the PI//', '{__JOURNAL_FIELD__nextstep} contains Call'], bad = [], out = [];
    for (var q = 0; q < qs.length; q++) { await fpSearch(qs[q]); await sleep(300); var m = marked(); out.push(qs[q] + ' ' + m.join(',')); if (m.length !== 2 || !m.every(function (x) { return x.indexOf('__JOURNAL_FIELD__nextstep:') === 0; })) bad.push(out[out.length - 1]); }
    rec('FIND-marks', !!(window.CSS && CSS.highlights) && !bad.length, bad.join(' | ') || out.join(' | '));
    await fpSearch('PROTOCOL TYPE = Expedited'); await sleep(300);
    rec('FIND-marks-data', marked().length === 12, marked().length + ' marks');
    await fpSearch('');
  };

  // ---- integrations-3: Click to filter ------------------------------------------------------------------------------------------------
  S.textfp_click = async function () {
    document.body.classList.add('pnb-click-filter');
    function td(col, i) { return flatRows().filter(function (tr) { return rowIndexOf(tr) === i; })[0].querySelector(':scope > td[data-column="' + col + '"]'); }
    async function reset(q) { $('#tableSearch').val(q || ''); JR.runTableSearch(); await sleep(300); }
    async function click(el) { window.getSelection().removeAllRanges(); clickEl(el); await sleep(600); return [fpBox(), fpRows()]; }
    async function enter(el) { el.focus(); keyEl(el, 'Enter', { keyCode: 13, which: 13 }); await sleep(600); return [fpBox(), fpRows()]; }
    await reset('STATUS != zzz');
    var a = await click(td('__JOURNAL_BY__nextstep', 2)); await reset('');
    var b = await enter(td('__JOURNAL_BY__nextstep', 2)); await reset('');
    var p = await click(td('__JOURNAL_BY__status', 2)); await reset('');
    rec('CLK-by', /^\{Next step set by\} = \/\/lee\/\/$/.test(a[0]) && a[1].indexOf(2) >= 0 && a[1].length < 5, JSON.stringify(a));
    rec('CLK-by-enter', b[0] === a[0] && same(a[1], b[1]) && b[1].length > 0, JSON.stringify(b));
    rec('CLK-by-pick', p[0] === '{Progress by} = //lee//' && p[1].length > 0, JSON.stringify(p));
    var on = td('__JOURNAL_ON__nextstep', 2), c = await click(on); await reset('');
    rec('CLK-on', c[1].indexOf(2) >= 0 && /^\{Next step set on\} = /.test(c[0]), JSON.stringify(c) + ' cell ' + on.textContent);
    // a cell with its own control: nothing, by the mouse in the room beside it or by Enter
    var keep = 'STATUS != zzz', bad = [], out = [], cells = [['__JOURNAL_FIELD__nextstep', 2], ['__JOURNAL_FIELD__status', 2], ['__JOURNAL_TOGGLE__toggle1', 2], ['__JOURNAL_NOTES', 2]];
    for (var i = 0; i < cells.length; i++) {
      await reset(keep); var e1 = await click(td(cells[i][0], cells[i][1])); await reset(keep); var e2 = await enter(td(cells[i][0], cells[i][1]));
      out.push(cells[i][0] + ' ' + e1[0] + ' / ' + e2[0]);
      if (e1[0] !== keep || e2[0] !== keep || e1[1].length !== 36 || e2[1].length !== 36) bad.push(out[out.length - 1]);
      keyEl(document.activeElement || document.body, 'Escape', { keyCode: 27, which: 27 }); await sleep(80);
    }
    rec('CLK-own', !bad.length, bad.join(' | ') || out.join(' | '));
    await reset('');
    var d = await click(td($('#tableHeader th[data-colname="PROTOCOL TYPE"]').attr('data-column'), 20));
    rec('CLK-data', d[0] === 'PROTOCOL TYPE = //Expedited//' && d[1].length === 12, JSON.stringify(d));
    // a card's who / when value takes the same way (H.cellFilter)
    await reset(''); JR._pnbCellFilter('__JOURNAL_BY__NEXTSTEP', 'kim'); await sleep(500);
    rec('CLK-card', fpBox() === '{Next step set by} = //kim//' && same(fpRows(), [22]), fpBox() + ' ' + JSON.stringify(fpRows()));
    // in a dashboard's frame: the dashboard gets the name its tiles know, and its own condition works here
    await reset(''); var ov = JR.get('_penumbraUrlOverrides'), via = ov.via, sent = [], T = window.PenumbraTiles;
    Object.defineProperty(window, 'parent', { value: { postMessage: function (m) { sent.push(m); } }, configurable: true, writable: true }); ov.via = 'dashboard 12';
    await click(td('__JOURNAL_BY__nextstep', 22));
    ov.via = via; delete window.parent; Object.defineProperty(window, 'parent', { value: window, configurable: true, writable: true });
    var m = sent.filter(function (x) { return x.type === 'penumbra:xfilter'; })[0] || {}, cond = T.strip.colRef(String(m.col).toUpperCase()) + ' = /^(?:' + T.strip.encode(String(m.value)) + ')$/';
    var ds = T.splitSearch(cond), rt = JR.get('penumbraRouteDashSearch')(JSON.stringify({ p: '', f: ds.fragments.map(function (f) { return [f.col || '', f.text]; }) }), JR.penumbraFlatSearchColumns($('#tableHeader th[data-column]').map(function () { return $(this).attr('data-colname'); }).get()));
    var dr = rt.text ? await fpSearch(rt.text) : [];
    rec('CLK-dash', m.col === 'Next step set by' && m.value === 'kim' && fpBox() === rt.text && same(dr, [22]), JSON.stringify(m) + ' ' + cond + ' -> ' + JSON.stringify(rt) + ' ' + JSON.stringify(dr));
    await reset(''); document.body.classList.remove('pnb-click-filter');
  };

  // ---- integrations-9, x-2: Quick actions' comparisons ---------------------------------------------------------------------------------
  S.datefp_palette = async function () {
    var P = window.PenumbraPalette, out = {}, i;
    async function rows(q) {
      var inp = document.getElementById('pnbPaletteInput');
      if (!inp) { P.open(q, null, ''); await sleep(500); inp = document.getElementById('pnbPaletteInput'); }
      inp.value = q; inp.dispatchEvent(new Event('input', { bubbles: true })); await sleep(350);
      return P.rows().filter(function (r) { return /^Filter: /.test(r.text); })[0] || null; }
    var qs = ['Due < 2026-12-31', 'Notes > 2', 'Next step > 5', 'Progress > 5', 'PROTOCOL TYPE > 5', 'AMOUNT > 5'];
    for (i = 0; i < qs.length; i++) out[qs[i]] = await rows(qs[i]);
    rec('PAL-all', true, JSON.stringify(P.rows()).slice(0, 300));
    rec('PAL-date', !!out[qs[0]] && !out[qs[0]].off, JSON.stringify(out[qs[0]]));
    out.dates = await rows('Filed < 2026-12-31');
    var dc = document.querySelectorAll('#resultsTable tbody td[data-column="__JOURNAL_FIELD__filed"]');
    rec('PAL-dates', !!out.dates && !out.dates.off, JSON.stringify(out.dates) + ' cells ' + Array.prototype.map.call(dc, function (c) { return c.textContent; }).slice(0, 6).join('|'));
    rec('PAL-notes', !!out[qs[1]] && !out[qs[1]].off, JSON.stringify(out[qs[1]]));
    rec('PAL-text', !!out[qs[2]] && out[qs[2]].off && /holds text/.test(out[qs[2]].why), JSON.stringify(out[qs[2]]));
    rec('PAL-few', !!out[qs[3]] && !out[qs[3]].off, JSON.stringify(out[qs[3]]));
    rec('PAL-data', !!out[qs[4]] && out[qs[4]].off && !!out[qs[5]] && !out[qs[5]].off, JSON.stringify([out[qs[4]], out[qs[5]]]));
  };
  // ---- what the filter fixer named besides (patch_late.py): appended to ag/filterpage/p_filterpage.js, whose helpers it uses ----
  S.textfp_late = async function () {
    var box = document.getElementById('tableSearch');
    // a group's X beside an "or": what is in the box goes in parentheses first
    document.getElementById('sbGroup').click(); await sleep(150);
    var it = Array.prototype.filter.call(document.querySelectorAll('#sbGrpCols .sb-grp-col'), function (b) { return b.textContent.trim() === 'Next step'; })[0];
    clickEl(it); await until(function () { return bandNames().length > 1; }, 6000); await sleep(400);
    $(box).val('PROTOCOL TYPE = Exempt or PROTOCOL TYPE != Exempt'); JR.runTableSearch(); await sleep(500);
    var n0 = bandNames(), b = bandOf('Call the PI'), h = b && b.querySelector('.group-hide'); if (h) clickEl(h); await sleep(800);
    var gone = bandOf('Call the PI'), left = !gone || !gone.getClientRects().length;   // a band the filter empties is hidden
    rec('X-or', !!h && n0.indexOf('Call the PI') >= 0 && left && box.value === "(PROTOCOL TYPE = Exempt or PROTOCOL TYPE != Exempt) and {Next step} != 'Call the PI'", JSON.stringify([n0, left, box.value]));
    $(box).val(''); JR.runTableSearch(); await sleep(300); JR.removeGrouping(); await sleep(300);
    // a value picked over a part of a pattern goes in as text
    var q = 'Next step = /^(?:Call the PI|Bee)$/', at = q.indexOf('Bee'), sel = jQuery(box).autocomplete('option', 'select');
    box.focus(); $(box).val(q); $(box).data('sb-smart-sel', { start: at, end: at + 3, leftDelim: '|', rightDelim: ')' }); box.setSelectionRange(at, at + 3);
    sel.call(box, jQuery.Event('autocompleteselect'), { item: { label: 'C++ (new)', value: 'C++ (new)', category: 'value' } });
    var v1 = box.value;
    // ...and as it is where there is no pattern
    q = 'Next step = (Call|Bee)'; at = q.indexOf('Bee'); $(box).val(q); $(box).data('sb-smart-sel', { start: at, end: at + 3, leftDelim: '|', rightDelim: ')' }); box.setSelectionRange(at, at + 3);
    sel.call(box, jQuery.Event('autocompleteselect'), { item: { label: 'C++ (new)', value: 'C++ (new)', category: 'value' } });
    rec('PICK-pattern', v1 === 'Next step = /^(?:Call the PI|C\\+\\+ \\(new\\))$/' && box.value === 'Next step = (Call|C++ (new))', JSON.stringify([v1, box.value]));
    $(box).val(''); $(box).autocomplete('close');
    // STATE = OR in the filter builder: a value, not a joiner
    var sp = window._sbSplit ? window._sbSplit('PROTOCOL TYPE = OR and Next step = x') : null;
    if (sp) rec('SPLIT-or', JSON.stringify(sp.map(function (x) { return [x.joiner, x.text]; })) === JSON.stringify([['', 'PROTOCOL TYPE = OR'], ['and', 'Next step = x']]), JSON.stringify(sp));
  };
  // Click to filter on: the look of a cell that filters (pointer, outline) is not a journal box's cell's, and still the others'
  S.textfp_css = async function () {
    document.body.classList.add('pnb-click-filter');
    var sel = [], look = function (rules) { Array.prototype.forEach.call(rules || [], function (r) {
      if (r.cssRules && !r.selectorText) return look(r.cssRules);
      if (r.selectorText && r.selectorText.indexOf('pnb-click-filter') >= 0 && r.selectorText.indexOf('.nested-json') < 0 && r.selectorText.indexOf('td.pnb-cflt') < 0 && (r.style.cursor === 'pointer' || /outline: *2px/.test(r.style.cssText))) sel.push(r.selectorText.replace(/:hover/g, '').replace(/#groupedResultsContainer/g, '#resultsTable'));
    }); };
    Array.prototype.forEach.call(document.styleSheets, function (s) { try { look(s.cssRules); } catch (e) { } });
    function hit(c) { return sel.map(function (s) { return c.matches(s) ? 1 : 0; }).join(''); }
    function cell(cls, no) { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody td' + cls), function (c) { return c.childNodes.length && !(no && c.matches(no)); })[0]; }
    var own = ['.journal-field-col', '.journal-toggle-col', '.journal-notes-col'].map(function (c) { var x = cell(c); return x ? hit(x) : 'none'; });
    var who = cell('.journal-who-col'), data = cell('', "[data-column='#'], .journal-field-col, .journal-toggle-col, .journal-notes-col, .journal-who-col, .cell-contains-nested-table");
    rec('CLK-look', sel.length === 2 && own.every(function (x) { return x === '00'; }) && !!data && hit(data) === '11' && (!who || hit(who) === '11'), JSON.stringify([sel.length, own, who ? hit(who) : 'no who', data ? hit(data) : 'no data cell']));
    document.body.classList.remove('pnb-click-filter');
  };
  // > and < in Quick actions on a column its Ranges list has nothing for (AMOUNT is hidden here, no cell of it is drawn): numbers are
  // not "text", words are
  S.datefp_few = async function () {
    var P = window.PenumbraPalette, H = window.Penumbra.headerMenu, fb = H.filterBuckets;
    H.filterBuckets = function (c) { return /^(AMOUNT|PROTOCOL TYPE)$/i.test(String(c)) ? null : fb.apply(this, arguments); };   // as for a column its Ranges list has nothing for
    ['AMOUNT', 'PROTOCOL TYPE'].forEach(function (n) {
      var th = Array.prototype.filter.call(document.querySelectorAll('#tableHeader th[data-colname]'), function (t) { return t.getAttribute('data-colname').toUpperCase() === n; })[0];
      Array.prototype.forEach.call(document.querySelectorAll('#resultsTable tbody td[data-column="' + th.getAttribute('data-column') + '"]'), function (c, i) { if (i > 1) c.textContent = ''; });
    });
    async function row(q) {
      var inp = document.getElementById('pnbPaletteInput');
      if (!inp) { P.open(q, null, ''); await sleep(500); inp = document.getElementById('pnbPaletteInput'); }
      inp.value = q; inp.dispatchEvent(new Event('input', { bubbles: true })); await sleep(350);
      return P.rows().filter(function (r) { return /^Filter: /.test(r.text); })[0] || null; }
    var a = await row('AMOUNT > 5'), b = await row('PROTOCOL TYPE > 5');
    H.filterBuckets = fb;
    rec('PAL-two-numbers', !!a && !a.off, JSON.stringify(a));
    rec('PAL-two-words', !!b && b.off && /holds text/.test(b.why), JSON.stringify(b));
  };
//FIXTURE-BEGIN
    // patch_ints.py and patch_opts.py on the page (2026-12-23, ntsweep): Notes beside a nested table's NOTES, an added row's notes, bands while rows
    // share a key, the values' answer before js/penumbra_fields.js, a saved state's details, a shared link's notice, a band's light
    if (/^in_/.test(S)) {
      var P1 = '2026-12-20 09:00:00', put = function (m) { var o = {}; Object.keys(m).forEach(function (k) { o[k] = { v: m[k], by: 'jdoe', at: P1 }; }); return o; };
      var mark = function (ks) { var o = {}; ks.forEach(function (k) { o[k] = { by: 'lee', at: '2026-12-21 09:00:00' }; }); return o; };
      var nts = function (m) { Object.keys(m).forEach(function (k, i) { window.__J.counts[k] = 1; window.__J.notes[k] = [{ ID: 900 + i, REPORT_ID: 7, SCOPE: 'row', ROW_KEY: k, NOTE_TEXT: m[k], CREATED_BY: 'pdoe', CREATED_AT: P1, PARENT_ID: null }]; }); };
      window.__keyOf = function (r) { return r ? r.ID : ''; };
      rows.length = 0; window.__J.counts = {}; window.__J.notes = {}; window.__J.toggles = {}; window.__J.fields = {};
      var v2 = st.viewOptions; v2.journalKeyColumns = ['ID']; v2.journalRowNotes = true; v2.journalToggleWho = false; v2.journalFields = []; v2.journalToggles = [];
      if (S === 'in_notes' || S === 'in_nested') {
        rows.push({ ID: 'P-1', AMT: '1', ACTIVE: '@@JSON[{"PT_ID":"1","NOTES":"alpha","FLAG":"x"}]' }, { ID: 'P-2', AMT: '10', ACTIVE: '@@JSON[]' }, { ID: 'P-3', AMT: '100', ACTIVE: '@@JSON[{"PT_ID":"2","NOTES":"gamma","FLAG":""}]' });
        nts({ 'P-1': 'budget is late', 'P-2': 'alpha is late' });
        if (S === 'in_nested') v2.journalRowNotes = false;
      } else if (S === 'in_paste') {
        rows.push({ ID: 'A1', AMT: '1' }, { ID: 'A2', AMT: '2' }, { ID: 'A3', AMT: '3' }); nts({ A1: 'budget is late' });
        v2.journalToggles = [{ key: 'flag', label: 'Flag' }]; window.__J.toggles = { flag: mark(['A1']) };
      } else if (S === 'in_oldnest') {   // the pick list was Status once; a nested table has a STATUS
        rows.push({ ID: 'P-1', AMT: '1', ACTIVE: '@@JSON[{"PT_ID":"1","STATUS":"Closed"},{"PT_ID":"4","STATUS":"Awarded"}]' }, { ID: 'P-2', AMT: '10', ACTIVE: '@@JSON[]' }, { ID: 'P-3', AMT: '100', ACTIVE: '@@JSON[{"PT_ID":"2","STATUS":"Done"}]' });
        v2.journalFields = [{ key: 'status', type: 'pick', label: 'Stage', oldLabels: ['Status'], options: [{ id: 'o1', label: 'Not started' }, { id: 'o3', label: 'Done' }] }];
        window.__J.fields = { status: put({ 'P-1': 'o3', 'P-2': 'o3' }) }; st.groupBy = 'STATUS';
      } else {   // P-1 is the key of two rows
        rows.push({ ID: 'P-1', AMT: '1' }, { ID: 'P-1', AMT: '2' }, { ID: 'P-2', AMT: '4' }, { ID: 'P-3', AMT: '8' });
        v2.journalFields = [{ key: 'status', type: 'pick', label: 'Status', options: [{ id: 'o1', label: 'Not started' }, { id: 'o3', label: 'Done' }] }, { key: 'step', type: 'text', label: 'Next step' }]; v2.journalToggles = [{ key: 'flag', label: 'Flag' }];
        window.__J.fields = { status: put({ 'P-1': 'o3', 'P-2': 'o3' }), step: put({ 'P-2': 'Call', 'P-3': 'Mail' }) }; window.__J.toggles = { flag: mark(['P-1', 'P-2']) };
        if (S === 'in_late') { rows.splice(1, 1); st.groupBy = 'Next step'; }
        if (/w$/.test(S)) v2.journalToggleWho = true;
      }
      if (S === 'in_state') document.body.insertAdjacentHTML('beforeend', '<select id="savedStatesListSelector" multiple></select><div id="savedStateDetails"></div><button id="deleteSelectedStateBtn"></button>');
      var nc = Object.keys(rows[0]).length; st.columnOrder = []; for (var ci = 0; ci < nc; ci++) st.columnOrder.push(ci);
      st.visibleColumns = ['#'].concat(st.columnOrder);
    }
//FIXTURE-END

  var G = function (n) { return JR.get(n); };
  async function valuesIn() {   // the values come by a request of their own, late on a busy machine
    var PF = function () { return window.Penumbra && window.Penumbra.fields; }, ok = function () { return !!(PF() && PF().loaded && PF().loaded()); };
    await until(ok, 5000); if (!ok()) { window.Penumbra.loadJournalToggles(); await until(ok, 20000); }
    if (!ok()) rec('VALUES-IN', false, 'the values never came');
    await sleep(300);
  }
  async function kept(q) { return (await search(q)).map(function (i) { return FX[i].ID; }).join(' '); }
  async function keeps(id, list) { for (var i = 0; i < list.length; i++) { var g = await kept(list[i][0]); rec(id, g === list[i][1], list[i][0] + ' -> ' + (g || 'none') + (g === list[i][1] ? '' : '  WANTED ' + (list[i][1] || 'none'))); } }
  // the report's Notes column reads the journal's notes in every row, also in those whose nested table has a NOTES column of its own
  S.in_notes = async function () {
    await keeps('IN-notes', [['Notes contains late', 'P-1 P-2'], ['Notes contains alpha', 'P-2'], ['Notes > 0', 'P-1 P-2'], ['Notes = empty', 'P-3'], ['ACTIVE.NOTES contains alpha', 'P-1'], ['ACTIVE.NOTES contains gamma', 'P-3']]);
  };
  // ...and with no notes column in the journal, NOTES is the nested table's
  S.in_nested = async function () { await keeps('IN-nested', [['NOTES contains alpha', 'P-1'], ['NOTES contains late', ''], ['FLAG = x', 'P-1']]); };
  S.in_paste = async function () {
    // the last row (A3) stands in for an added row that repeats A1's key
    G('(function () { masterRowData[2].set("ID", "A1"); _pnbScratchFrom = 2; _pnbScratch = { total: masterRowData.length, batches: [] }; return 1; })()');
    var is = G('window.Penumbra.rowIsPasted(masterRowData[2])'), q = G('parseAdvancedQuery'), e = G('evaluateParsedQuery'), cols = ['ID', 'AMT', 'Notes', 'Flag'];
    function has(i, s) { return !!e(G('masterRowData[' + i + ']'), q(s, cols), cols); }
    var got = ['Notes contains budget', 'Notes > 0', 'Flag = checked', 'budget'].map(function (s) { return (has(0, s) ? 1 : 0) + '' + (has(2, s) ? 1 : 0); }).join(' ');
    rec('IN-paste', is === true && got === '10 10 10 10', 'pasted ' + is + '; the noted row and the added one, by four filters: ' + got);
  };
  async function bands(id, name, want) {   // grouped once the values are in: a view grouped at load gets them by the regroup, which reads the cells
    await valuesIn(); window.Penumbra.groupByColumn(name); await until(function () { return bandNames().length > 0; }, 8000);
    var ok = function () { return bandNames().map(function (n) { return n + ': ' + bandRowIdx(n).map(function (i) { return FX[i].ID + '/' + FX[i].AMT; }).join(' '); }).join(' | '); };
    await until(function () { return ok() === want; }, 2500); rec(id, ok() === want, ok() + (ok() === want ? '' : '  WANTED ' + want));
  }
  S.in_bandf = function () { return bands('IN-band-pick', 'Status', 'Done: P-2/4 | [Blank]: P-1/1 P-1/2 P-3/8'); };
  S.in_bandt = function () { return bands('IN-band-toggle', 'Flag', 'Checked: P-2/4 | Unchecked: P-1/1 P-1/2 P-3/8'); };
  S.in_bandfw = function () { return bands('IN-band-pick-by', 'Status by', '[Blank]: P-1/1 P-1/2 P-3/8 | jdoe: P-2/4'); };
  S.in_bandtw = function () { return bands('IN-band-toggle-by', 'Flag by', '[Blank]: P-1/1 P-1/2 P-3/8 | lee: P-2/4'); };
  // the values' answer before js/penumbra_fields.js has run: it takes them when it comes
  // a grouping by the list's old name is the nested column's: its groups in their own order, not in the list's (Done first)
  S.in_oldnest = async function () { await valuesIn(); await until(function () { return bandNames().length > 0; }, 8000); await sleep(300);
    var g = bandNames().map(function (n) { return n + ': ' + bandRowIdx(n).map(function (i) { return FX[i].ID; }).join(','); }).join(' | ');
    rec('IN-old-nested', g === 'Awarded: P-1 | Closed: P-1 | Done: P-3 | [Blank]: P-2' || g === '[Blank]: P-2 | Awarded: P-1 | Closed: P-1 | Done: P-3', g);
  };
  S.in_late = async function () {
    await valuesIn(); await until(function () { return bandNames().length > 0; }, 8000);
    var P = window.Penumbra; P.fields = undefined; window._penumbraFieldState = {};
    P.loadJournalToggles(); await until(function () { return P.fieldsAnswer; }, 4000); await sleep(400);
    var had = !!P.fieldsAnswer, s = document.createElement('script'); s.src = 'penumbra_fields.js?late=1'; document.head.appendChild(s);
    await until(function () { return P.fields && P.fields.loaded(); }, 4000); await sleep(1200);
    var L = P.fields, v = L ? [L.labelOf('step', 'P-2'), L.labelOf('step', 'P-3'), L.labelOf('status', 'P-1')].join(',') : 'no add-on';
    rec('IN-late-values', L && L.loaded() && v === 'Call,Mail,Done', 'kept ' + had + ': ' + v);
    rec('IN-late-bands', bandNames().join(',') === 'Call,Mail,[Blank]', bandNames().join(','));
    rec('IN-late-once', !P.fieldsAnswer, 'left over: ' + !!P.fieldsAnswer);
    // an answer for the report the page has left is not taken
    P.fieldsAnswer = { rid: 'another', resp: { status: 'success', toggles: {}, fields: { step: { 'P-2': { v: 'Wrong', by: 'x', at: '2026-12-20 09:00:00' } } }, field_ready: true }, seq: 9999 }; P.fields = undefined;
    s = document.createElement('script'); s.src = 'penumbra_fields.js?late=2'; document.head.appendChild(s); await until(function () { return P.fields; }, 4000); await sleep(400);
    rec('IN-late-other', P.fields.labelOf('step', 'P-2') !== 'Wrong', P.fields.labelOf('step', 'P-2'));
  };
  // Saved states: a state's details name the journal's columns by its own labels
  S.in_state = async function () {
    var J = { key: 'loc', type: 'text', label: 'City, State' }, st = { reportTitle: 'T', groupBy: '__JOURNAL_FIELD__due:ym,__JOURNAL_FIELD__loc,Next step', visibleColumns: ['#', 0, '__JOURNAL_FIELD__due', '__JOURNAL_NOTES', '__JOURNAL_TOGGLE__chk', '__JOURNAL_BY__chk', '__JOURNAL_ON__loc', '__JOURNAL_BY__st', '__JOURNAL_FIELD__gone'],
      columnOrder: [1, '__JOURNAL_FIELD__loc'], sortCriteria: [{ colIdentifier: '__JOURNAL_FIELD__loc', direction: 'desc' }, { colIdentifier: 'AMT', direction: 'asc' }],
      viewOptions: { journalToggles: [{ key: 'chk', label: 'Checked <b>' }], journalFields: [{ key: 'due', type: 'date', label: 'Due' }, J, { key: 'st', type: 'pick', label: 'Stage' }] } };
    localStorage.setItem('savedQueries', JSON.stringify([{ name: 's1', url: location.pathname + '?state=' + encodeURIComponent(G('compressString')(JSON.stringify(st))) }]));
    var sel = document.getElementById('savedStatesListSelector'); sel.innerHTML = '<option value="s1" selected>s1</option>'; $(sel).trigger('change'); await sleep(150);
    var d = document.getElementById('savedStateDetails'), t = d.textContent.replace(/\s+/g, ' ');
    rec('IN-state-group', /Grouped \(Due:ym, City, State, Next step\)/.test(t), t.slice(0, 200));
    rec('IN-state-cols', t.indexOf('#, 0, Due, Notes, Checked <b>, Checked <b> by, City, State set on, Stage by, a removed column') > 0 && !d.querySelector('.dm-detail-cols b'), t.slice(0, 420));
    rec('IN-state-order', t.indexOf('1, City, State') > 0 && t.indexOf('City, State (desc), AMT (asc)') > 0, t.slice(200, 640));
    rec('IN-state-clean', !/__JOURNAL/.test(t), t);
    localStorage.removeItem('savedQueries');
  };
  // an opened shared link: a journal column named by its label is no missing column; one that is gone still is
  S.in_link = async function () {
    await valuesIn();
    G('(function () { _pnbViewLink = { m: "flat" }; _pnbViewLinkMissing = ["NEXT STEP", "Status", "OLD COL"]; _pnbViewLinkNote(); return 1; })()'); await sleep(200);
    var t = toastText();
    rec('IN-link', /no longer in this report: OLD COL\./.test(t), t.slice(0, 260));
    document.getElementById('action_overlay').innerHTML = '';
    G('(function () { _pnbViewLinkMissing = ["NEXT STEP"]; _pnbViewLinkNote(); return 1; })()'); await sleep(200);
    rec('IN-link-none', /Opened a shared view/.test(toastText()) && !/no longer in this report/.test(toastText()), toastText().slice(0, 260));
  };
  // the light on a group's heading shows in the default theme, whose heading is painted by a picture over it
  S.in_light = async function () {
    st0(); var h = document.createElement('div'); h.id = 'groupedResultsContainer'; h.innerHTML = '<div class="group-wrapper"><div class="group-header">x</div></div>';
    var gc = document.getElementById('groupedResultsContainer') || document.body.appendChild(h); if (!gc.querySelector('.group-header')) gc.innerHTML = h.innerHTML;
    var g = gc.querySelector('.group-header'), a = getComputedStyle(g).backgroundImage; g.classList.add('journal-band-flash'); var b = getComputedStyle(g).backgroundImage, c = getComputedStyle(g).backgroundColor;
    rec('IN-light', /gradient/.test(a) && b === 'none' && !/rgba\(0, 0, 0, 0\)|transparent/.test(c), 'picture ' + a.slice(0, 60) + ' -> ' + b + ', colour ' + c);
  };
  function st0() { document.body.className = document.body.className.replace(/\btheme-\S+/g, ''); }
