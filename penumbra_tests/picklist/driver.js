// picklist suite - browser half (2026-11-11, PICKLIST_SPEC.md). Runs ONE scenario (?scn=) against the main.js and
// js/penumbra_fields.js the page loaded, on jrowfeat's 36-row fixture (key PROTOCOL NO. + PROTOCOL TYPE, one toggle
// "Reviewed", row notes on) with a "Progress" pick list: Not started (o1), Waiting on PI (o2, once "Waiting"), Done (o3),
// Withdrawn (o4, retired). The fake server (harness.html) holds K3 = Waiting on PI, K5 = Done, K7 = Withdrawn.
// (2026-12-19) The text* scenarios add "Next step" (key nextstep, once "Todo"), a text column (TEXT_LOOKUP_SPEC.md part A).
// (2026-12-20) textfix / lookupfix / datefix: the sweep's fixes (TEXT_LOOKUP_SPEC.md section 16).
// Publishes window.__JRRESULT = { scn, asserts, errors, ... } and window.__JRDONE = true for run.py.
(function () {
  var JR = window.__JR || {};
  var SCN = window.__SCN;
  var FX = window.__rowsFixture;
  var R = { scn: SCN, asserts: [] };
  var SENT = '__JOURNAL_FIELD__status', TSENT = '__JOURNAL_TOGGLE__toggle1';
  function rec(id, ok, detail) { R.asserts.push({ id: id, ok: !!ok, detail: String(detail == null ? '' : detail) }); }
  // (2026-12-25) A wait goes in steps of 20 ms. Each step comes after what the page had to do by then, so on a busy PC, where the
  // page needs longer, a wait is longer too. One timer of 300 ms fired after 300 ms, answered and drawn or not: TU-undo,
  // XF-signin-save, KF-again and TB-conflict were red now and then.
  async function sleep(ms) { for (var n = Math.ceil(ms / 20) || 1; n > 0; n--) await new Promise(function (r) { setTimeout(r, Math.min(ms, 20)); }); }
  function hides() { return window.__JR_HIDES || 0; }
  async function until(fn, ms) { for (var n = Math.ceil(ms / 20); n > 0 && !fn(); n--) await sleep(20); return fn(); }
  function clickEl(el) { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, detail: 1 })); }
  function keyEl(el, key, extra) {
    var o = { key: key, bubbles: true, cancelable: true };
    for (var k in (extra || {})) o[k] = extra[k];
    el.dispatchEvent(new KeyboardEvent('keydown', o));
  }
  function keyOf(i) { return window.__keyOf(FX[i]); }
  var K = { 1: keyOf(0), 3: keyOf(2), 5: keyOf(22), 7: keyOf(6) };
  var LBL = { o1: 'Not started', o2: 'Waiting on PI', o3: 'Done', o4: 'Withdrawn' };
  function serverVal(rk) { var m = (window.__J.fields || {}).status || {}; return m[rk] ? m[rk].v : null; }
  function wantLabel(rk) { var v = serverVal(rk); return v ? LBL[v] : ''; }
  function rowIndexOf(tr) {
    var a = tr.getAttribute('data-row-index');
    if (a !== null && a !== '') return parseInt(a, 10);
    var h = tr.querySelector(":scope > td[data-column='#']");
    return h ? parseInt(h.textContent, 10) - 1 : NaN;
  }
  function flatRows() { return Array.prototype.slice.call(document.querySelectorAll('#resultsTable > tbody > tr')); }
  function flatCellFor(rk) {
    var bs = document.querySelectorAll('#resultsTable .journal-field-cell');
    for (var i = 0; i < bs.length; i++) if (bs[i].getAttribute('data-row-key') === rk) return bs[i];
    return null;
  }
  function anyCellFor(rk, scope) {
    var bs = (scope || document).querySelectorAll('.journal-field-cell');
    for (var i = 0; i < bs.length; i++) if (bs[i].getAttribute('data-row-key') === rk && bs[i].getClientRects().length) return bs[i];
    return null;
  }
  function menuEl() { return document.querySelector('.pnb-hm[role="menu"]'); }
  function menuLabels() {
    var m = menuEl();
    return m ? Array.prototype.map.call(m.querySelectorAll('.pnb-hm-item'), function (it) { return (it.querySelector('.pnb-hm-label') || it).textContent.trim(); }) : null;
  }
  function menuItem(label) {
    var m = menuEl(), its = m ? m.querySelectorAll('.pnb-hm-item') : [];
    for (var i = 0; i < its.length; i++) if ((its[i].querySelector('.pnb-hm-label') || its[i]).textContent.trim() === label) return its[i];
    return null;
  }
  async function pick(btn, label) {
    clickEl(btn);
    await until(function () { return !!menuItem(label); }, 3000);
    var it = menuItem(label);
    if (!it) return false;
    clickEl(it);
    await sleep(250);
    return true;
  }
  function lastPost() { var p = window.__J.fieldPosts || []; return p.length ? p[p.length - 1] : null; }
  function toastText() { var t = document.getElementById('action_overlay'); return t ? t.textContent : ''; }
  // (2026-12-25) The page holds what the server has: the journal's state was asked for and every answer is in (0; undefined:
  // not asked for yet), and each of the report's columns has its values. The 15 s are only for a build that never gets there
  // (a mutant).
  function valuesIn() {
    if (window.__jPending !== 0) return false;
    var F = window.Penumbra && window.Penumbra.fields, all = window.__J.fields || {};
    if (!F || !F.valueOf) return true;   // the build before pick lists
    return (window.__STORED.viewOptions.journalFields || []).every(function (f) {
      var m = all[f.key] || {};
      return Object.keys(m).every(function (rk) { return F.valueOf(f.key, rk) === m[rk].v; });
    });
  }
  async function boot() {
    await until(function () { return window.__queryDone >= 1 && hides() >= 1; }, 60000);
    await sleep(300);
    await until(valuesIn, 15000);
    await sleep(700);
    // (2026-12-23, ntsweep) the values in too: on a busy machine a scenario began before they were (a save is refused then)
    var PF = window.Penumbra && window.Penumbra.fields;
    if (PF && PF.loaded && PF._internals && PF._internals.defs().length && PF.ready() !== false) {
      await until(function () { return PF.loaded(); }, 4000);
      if (!PF.loaded()) { window.Penumbra.loadJournalToggles(); await until(function () { return PF.loaded(); }, 8000); }
    }
  }
  function onRow(rk) { return ' for row ' + String(rk).split('\u241F').join(' \u00B7 '); }   // (ntsweep) a message names its row by the key
  async function search(q) {
    $('#tableSearch').val(q);
    if (JR.runTableSearch) JR.runTableSearch();
    await sleep(400);
    return flatRows().filter(function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none'; }).map(rowIndexOf);
  }
  function bandNames() {
    return Array.prototype.map.call(document.querySelectorAll('#groupedResultsContainer > .group-wrapper > .group-header .group-name'), function (n) { return n.textContent.trim(); });
  }
  function bandOf(name) {
    var ws = document.querySelectorAll('#groupedResultsContainer > .group-wrapper');
    for (var i = 0; i < ws.length; i++) { var n = ws[i].querySelector(':scope > .group-header .group-name'); if (n && n.textContent.trim() === name) return ws[i]; }
    return null;
  }
  function bandRowIdx(name) {
    var w = bandOf(name);
    return w ? Array.prototype.map.call(w.querySelectorAll('.group-content > table > tbody > tr[data-row-index]'), rowIndexOf) : [];
  }

  var S = {};
  // The column, its cells and what they show; the toggles' as before; the readers main.js asks.
  S.flat = async function () {
    var hdr = document.getElementById('tableHeader');
    var cols = Array.prototype.map.call(hdr.children, function (th) { return th.getAttribute('data-column'); });
    var ti = cols.indexOf(TSENT), fi = cols.indexOf(SENT), ni = cols.indexOf('__JOURNAL_NOTES');
    var th = hdr.querySelector('th[data-column="' + SENT + '"]');
    rec('F-head', fi > ti && fi < ni && th && th.textContent.replace(/[▲▼]/g, '').trim() === 'Progress' && th.classList.contains('journal-field-col'),
        'header: ' + cols.join(',') + ' | text ' + (th ? th.textContent : 'none'));
    var bad = [], n = 0;
    flatRows().forEach(function (tr) {
      var idx = rowIndexOf(tr), rk = keyOf(idx), tds = tr.querySelectorAll(':scope > td[data-column="' + SENT + '"]');
      if (tds.length !== 1) { bad.push('row ' + (idx + 1) + ': ' + tds.length + ' cells'); return; }
      var b = tds[0].querySelector('.journal-field-cell');
      var txt = tds[0].textContent.trim(), want = wantLabel(rk);
      if (!b || b.getAttribute('data-row-key') !== rk) bad.push('row ' + (idx + 1) + ': key');
      if (txt !== want) bad.push('row ' + (idx + 1) + ': "' + txt + '" want "' + want + '"');
      if ((tds[0].getAttribute('data-field-value') || '') !== (serverVal(rk) || '')) bad.push('row ' + (idx + 1) + ': data-field-value');
      n++;
    });
    rec('F-cells', !bad.length && n === 36, bad.slice(0, 5).join('; ') || n + ' rows');
    var c3 = flatCellFor(K[3]), c7 = flatCellFor(K[7]), c1 = flatCellFor(K[1]);
    var p3 = c3 && c3.querySelector('.pnb-pick-pill');
    rec('F-pill', p3 && p3.getAttribute('data-pick-color') === 'amber' && c7 && c7.classList.contains('is-retired') && c1 && c1.classList.contains('is-empty')
        && /Progress, row .*: Waiting on PI, set by lee/.test(c3.getAttribute('aria-label') || ''),
        (c3 ? c3.outerHTML.slice(0, 300) : 'no K3 cell'));
    // the toggles as before
    var tb3 = document.querySelector('#resultsTable .journal-toggle-box[data-row-key="' + CSS.escape(K[3]) + '"]');
    var tb1 = document.querySelector('#resultsTable .journal-toggle-box[data-row-key="' + CSS.escape(K[1]) + '"]');
    rec('F-toggles', tb3 && tb3.getAttribute('aria-checked') === 'true' && tb1 && tb1.getAttribute('aria-checked') === 'false'
        && document.querySelectorAll('#resultsTable td[data-column="' + TSENT + '"] .journal-field-cell').length === 0,
        'K3 ' + (tb3 && tb3.getAttribute('aria-checked')) + ' K1 ' + (tb1 && tb1.getAttribute('aria-checked')));
    // what main.js's readers get
    var P = window.Penumbra, master = JR.master ? JR.master() : null;
    var m3 = master && master[2], m1 = master && master[0], m7 = master && master[6];
    var v3 = P.journalSearchColumnValue(m3, 'PROGRESS'), v1 = P.journalSearchColumnValue(m1, SENT.toUpperCase());
    rec('F-resolver', v3 && v3.kind === 'text' && v3.value === 'Waiting on PI' && typeof v3.mapWant === 'function' && v1 && v1.value === '',
        JSON.stringify(v3) + ' / ' + JSON.stringify(v1));
    var lab = P.journalToggleGroupLabel('PROGRESS');
    rec('F-labeller', !!lab && lab(m3) === 'Waiting on PI' && lab(m7) === 'Withdrawn' && lab(m1) === '[Blank]' && P.journalToggleGroupLabel(SENT) !== null,
        lab ? [lab(m3), lab(m7), lab(m1)].join(' | ') : 'no labeller');
    rec('F-values', JSON.stringify(P.journalFieldValues('PROGRESS')) === JSON.stringify(['Not started', 'Waiting on PI', 'Done'])
        && P.journalFieldValues('REVIEWED') === null && JSON.stringify(P.journalToggleValues('PROGRESS')) === 'null',
        JSON.stringify(P.journalFieldValues('PROGRESS')));
    rec('F-friendly', P.journalFriendlyCol(SENT) === 'Progress' && P.journalColKind('Progress') === 'field' && P.journalColKind('Status') === null, P.journalFriendlyCol(SENT) + ' / ' + P.journalColKind('Progress') + ' / the real STATUS column: ' + P.journalColKind('Status'));
    var td3 = c3 && c3.closest('td');
    rec('F-export', td3 && P.journalExportCell(td3) === null && td3.textContent.trim() === 'Waiting on PI', 'export cell ' + (td3 && P.journalExportCell(td3)));
    // the toggle readers never see the field
    var tv = P.journalSearchColumnValue(m3, 'REVIEWED');
    rec('F-isolation', tv && tv.kind === 'toggle' && tv.on === true && !Object.prototype.hasOwnProperty.call(window._penumbraToggleState, 'status')
        && !(window._penumbraJournalToggles || []).some(function (t) { return t.key === 'status'; }),
        JSON.stringify(tv) + ' toggle state keys ' + Object.keys(window._penumbraToggleState).join(','));
  };
  // The picker: the options that can be picked, Clear; a pick saved with the value the page showed as prev.
  S.pick = async function () {
    var c1 = flatCellFor(K[1]);
    clickEl(c1);
    await until(function () { return !!menuEl(); }, 3000);
    var labels = menuLabels();
    var clr = menuItem('Clear');
    rec('P-menu', JSON.stringify(labels) === JSON.stringify(['Not started', 'Waiting on PI', 'Done', 'Clear']) && clr && clr.getAttribute('aria-disabled') === 'true'
        && c1.getAttribute('aria-expanded') === 'true', JSON.stringify(labels));
    clickEl(menuItem('Done'));
    await until(function () { return (window.__J.fieldPosts || []).length > 0; }, 3000);
    await sleep(200);
    var post = lastPost(), cell = flatCellFor(K[1]);
    rec('P-save', post && post.toggle_key === 'status' && post.row_key === K[1] && post.value === 'o3' && post.prev === null
        && JSON.stringify(post.key_cols) === JSON.stringify(['PROTOCOL NO.', 'PROTOCOL TYPE']),
        JSON.stringify(post));
    rec('P-shows', cell && cell.textContent.trim() === 'Done' && serverVal(K[1]) === 'o3' && window._penumbraFieldState.status[K[1]].v === 'o3' && cell === c1,
        (cell ? cell.textContent : 'no cell') + ' | same element ' + (cell === c1));
    await pick(flatCellFor(K[1]), 'Clear');
    await sleep(200);
    post = lastPost();
    rec('P-clear', post && post.value === null && post.prev === 'o3' && flatCellFor(K[1]).textContent.trim() === '' && serverVal(K[1]) === null, JSON.stringify(post));
    // picking what the row holds sends nothing
    var n = window.__J.fieldPosts.length;
    clickEl(flatCellFor(K[5]));
    await until(function () { return !!menuItem('Done'); }, 3000);
    var dn = menuItem('Done');
    rec('P-checked', dn && dn.getAttribute('aria-checked') === 'true', dn ? dn.outerHTML.slice(0, 200) : 'none');
    clickEl(dn);
    await sleep(300);
    rec('P-same', window.__J.fieldPosts.length === n, 'posts ' + n + ' -> ' + window.__J.fieldPosts.length);
  };
  // Someone changed the row since the page loaded: not saved, theirs shown, "Set ... anyway" sends theirs as prev.
  S.conflict = async function () {
    window.__J.fields.status[K[3]] = { v: 'o1', by: 'pat', at: '2026-11-11 10:42:00' };
    await pick(flatCellFor(K[3]), 'Done');
    await sleep(300);
    var post = lastPost(), cell = flatCellFor(K[3]);
    rec('C-refused', post && post.prev === 'o2' && post.value === 'o3' && serverVal(K[3]) === 'o1' && cell.textContent.trim() === 'Not started',
        JSON.stringify(post) + ' | cell ' + cell.textContent);
    var any = document.querySelector('.pnb-field-anyway');
    rec('C-toast', !!any && /Set Done anyway/.test(any.textContent) && /changed to Not started by pat/.test(toastText()), toastText().slice(0, 300));
    if (any) clickEl(any);
    await sleep(400);
    post = lastPost();
    rec('C-anyway', post && post.prev === 'o1' && post.value === 'o3' && serverVal(K[3]) === 'o3' && flatCellFor(K[3]).textContent.trim() === 'Done', JSON.stringify(post));
  };
  // A refused save puts the value back and says why.
  S.failure = async function () {
    window.__FIELD_FAIL = true;
    await pick(flatCellFor(K[1]), 'Done');
    await sleep(300);
    rec('X-revert', flatCellFor(K[1]).textContent.trim() === '' && !window._penumbraFieldState.status[K[1]] && /need an update/.test(toastText()), toastText().slice(0, 200));
  };
  // Filter: = / != / empty / an old option label.
  S.filter = async function () {
    var a = await search('Progress = "Waiting on PI"');
    var b = await search('Progress = Waiting');
    var c = await search('Progress = empty');
    var d = await search('Progress != Done');
    rec('S-equals', a.length === 1 && a[0] === 2, JSON.stringify(a));
    rec('S-oldlabel', b.length === 1 && b[0] === 2, JSON.stringify(b));
    rec('S-empty', c.length === 33, c.length + ' rows');
    rec('S-notequals', d.length === 35 && d.indexOf(22) < 0, d.length + ' rows');
  };
  // Saved grouped by the pick list: bands in option order, [Blank] last; a pick moves the row.
  S.group = async function () {
    await until(function () { return bandNames().length >= 4; }, 5000);
    var names = bandNames();
    rec('G-order', JSON.stringify(names) === JSON.stringify(['Waiting on PI', 'Done', 'Withdrawn', '[Blank]']), JSON.stringify(names));
    var blank = bandOf('[Blank]'), c1 = anyCellFor(K[1], blank);
    if (!c1) { var cnt = blank && blank.querySelector('.group-header'); if (cnt) clickEl(cnt); await sleep(300); c1 = anyCellFor(K[1], bandOf('[Blank]')); }
    rec('G-cell', !!c1, c1 ? 'found K1 in [Blank]' : 'K1 not shown in [Blank]');
    if (c1) await pick(c1, 'Done');
    await until(function () { return bandRowIdx('Done').indexOf(0) >= 0; }, 4000);
    rec('G-moves', bandRowIdx('Done').indexOf(0) >= 0 && bandRowIdx('[Blank]').indexOf(0) < 0, 'Done band rows ' + JSON.stringify(bandRowIdx('Done')));
  };
  // A sort on the column: the options' order, the blanks after them.
  S.sort = async function () {
    var th = document.querySelector('#tableHeader th[data-column="' + SENT + '"]');
    clickEl(th);
    await sleep(600);
    var seq = flatRows().map(function (tr) { var c = tr.querySelector('td[data-column="' + SENT + '"]'); return c ? c.textContent.trim() : '?'; });
    rec('O-order', JSON.stringify(seq.slice(0, 4)) === JSON.stringify(['Waiting on PI', 'Done', 'Withdrawn', '']), JSON.stringify(seq.slice(0, 6)));
  };
  // Hover history: field_history's events, the option labels as they were.
  S.hist = async function () {
    var c3 = flatCellFor(K[3]);
    c3.focus();
    await until(function () { var p = document.getElementById('pnbFieldHistPop'); return p && p.style.display !== 'none' && /to Waiting/.test(p.textContent); }, 3000);
    var p = document.getElementById('pnbFieldHistPop');
    rec('H-pop', p && /Waiting on PI, set by lee/.test(p.textContent) && /not set to Waiting/.test(p.textContent), p ? p.textContent.slice(0, 200) : 'none');
    rec('H-asked', (window.__ajaxLog || []).some(function (u) { return /action=field_history&report_id=jrfix&row_key=/.test(u) && /toggle_key=status/.test(u); }), (window.__ajaxLog || []).filter(function (u) { return /history/.test(u); }).join(' '));
  };
  // Up / Down between the column's cells; Alt+Down opens the picker.
  S.kbd = async function () {
    var c1 = flatCellFor(K[1]);
    c1.focus();
    keyEl(c1, 'ArrowDown');
    await sleep(80);
    var nxt = document.activeElement;
    rec('K-down', nxt && nxt.classList.contains('journal-field-cell') && nxt.getAttribute('data-row-key') === keyOf(1), nxt ? nxt.getAttribute('data-row-key') : 'none');
    keyEl(nxt, 'ArrowDown', { altKey: true });
    await until(function () { return !!menuEl(); }, 2000);
    rec('K-open', !!menuEl(), JSON.stringify(menuLabels()));
  };
  // The who / when columns read the pick list's values.
  S.who = async function () {
    var r3 = flatRows()[2];
    var by = r3.querySelector('td[data-column="__JOURNAL_BY__status"]'), on = r3.querySelector('td[data-column="__JOURNAL_ON__status"]');
    rec('W-cells', by && by.textContent === 'lee' && on && on.textContent === '2026-11-11', (by ? by.textContent : 'no by') + ' / ' + (on ? on.textContent : 'no on'));
    var tby = r3.querySelector('td[data-column="__JOURNAL_BY__toggle1"]');
    rec('W-toggle', tby && tby.textContent === 'pat', tby ? tby.textContent : 'no toggle by');
  };
  // The table has no FIELD_VALUE yet: cells disabled with the reason, Add pick list says what to run.
  S.notready = async function () {
    if (window.Penumbra.syncJournalRowConfigUI) window.Penumbra.syncJournalRowConfigUI();
    await sleep(200);
    var c3 = flatCellFor(K[3]);
    rec('N-cell', c3 && c3.disabled && /need an update/.test(c3.getAttribute('title') || ''), c3 ? c3.getAttribute('title') : 'none');
    clickEl(document.getElementById('journalAddFieldBtn'));
    await sleep(300);
    rec('N-add', /ALTER TABLE NC_REPORTING\.PENUMBRA_JOURNAL_TOGGLE ADD \(FIELD_VALUE/.test($('#journalFieldStatus').text()) && window._penumbraJournalFields.length === 1,
        $('#journalFieldStatus').text().slice(0, 200));
    // (2026-12-19) + Add text: the same words, and nothing added
    $('#journalFieldStatus').html('');
    var addT = document.getElementById('journalAddTextBtn');
    if (addT) clickEl(addT);
    await sleep(300);
    rec('N-addtext', !!addT && /ALTER TABLE NC_REPORTING\.PENUMBRA_JOURNAL_TOGGLE ADD \(FIELD_VALUE/.test($('#journalFieldStatus').text()) && window._penumbraJournalFields.length === 1,
        (addT ? '' : 'no + Add text | ') + $('#journalFieldStatus').text().slice(0, 200));
  };
  // A report with no pick list: no column, the toggles as before.
  S.nofields = async function () {
    rec('Z-none', !document.querySelector('[data-column^="__JOURNAL_FIELD__"]') && document.querySelectorAll('#resultsTable .journal-toggle-box[aria-checked="true"]').length === 2,
        document.querySelectorAll('[data-column^="__JOURNAL_FIELD__"]').length + ' field cells');
  };
  // The setup editor: add a pick list, rename an option (its old name kept), retire one some rows hold, remove one none
  // hold, the save writes them and the restore reads them back.
  S.setup = async function () {
    if (window.Penumbra.syncJournalRowConfigUI) window.Penumbra.syncJournalRowConfigUI();
    await sleep(200);
    var lst = document.getElementById('journalFieldList');
    rec('E-render', lst && lst.querySelectorAll('.journal-field-def').length === 1 && lst.querySelectorAll('.journal-field-opt:not(.is-retired)').length === 3
        && /Retired: 1 row/.test(lst.textContent), lst ? lst.textContent.replace(/\s+/g, ' ').slice(0, 200) : 'no list');
    clickEl(document.getElementById('journalAddFieldBtn'));
    await until(function () { return (window._penumbraJournalFields || []).length === 2; }, 3000);
    await sleep(300);
    var f2 = window._penumbraJournalFields[1];
    rec('E-add', f2 && f2.label === 'Status 2' && f2.options.length === 3 && f2.key !== 'status' && f2.key !== 'toggle1'
        && document.querySelector('#tableHeader th[data-column="__JOURNAL_FIELD__' + f2.key + '"]'),
        JSON.stringify(f2));
    var o1 = lst.querySelector('.journal-field-def[data-key="status"] li[data-id="o1"] .journal-field-opt-label');
    o1.value = 'Queued';
    $(o1).trigger('change');
    await sleep(200);
    var d1 = window._penumbraJournalFields[0];
    rec('E-rename', d1.options[0].label === 'Queued' && JSON.stringify(d1.options[0].oldLabels) === '["Not started"]', JSON.stringify(d1.options[0]));
    clickEl(lst.querySelector('.journal-field-def[data-key="status"] li[data-id="o2"] .journal-field-opt-remove'));
    await sleep(200);
    d1 = window._penumbraJournalFields[0];
    var o2 = d1.options.filter(function (o) { return o.id === 'o2'; })[0];
    rec('E-retire', o2 && o2.retired === true && flatCellFor(K[3]).textContent.trim() === 'Waiting on PI' && flatCellFor(K[3]).classList.contains('is-retired'),
        JSON.stringify(o2));
    clickEl(document.querySelector('#journalFieldList .journal-field-def[data-key="status"] li[data-id="o1"] .journal-field-opt-remove'));
    await sleep(200);
    d1 = window._penumbraJournalFields[0];
    // (2026-11-18, optkeep) a saved option is retired, never deleted; only one added on this page and never saved is deleted
    var o1r = d1.options.filter(function (o) { return o.id === 'o1'; })[0];
    rec('E-remove-saved', !!o1r && o1r.retired === true && /in the report as saved/.test($('#journalFieldStatus').text()),
        JSON.stringify(o1r) + ' | ' + $('#journalFieldStatus').text().slice(0, 160));
    clickEl(document.querySelector('#journalFieldList .journal-field-def[data-key="status"] .journal-field-opt-add'));
    await sleep(200);
    d1 = window._penumbraJournalFields[0];
    var nid = d1.options.filter(function (o) { return !o.retired; }).pop().id;   // the option just added
    clickEl(document.querySelector('#journalFieldList .journal-field-def[data-key="status"] li[data-id="' + nid + '"] .journal-field-opt-remove'));
    await sleep(200);
    d1 = window._penumbraJournalFields[0];
    rec('E-remove', !d1.options.some(function (o) { return o.id === nid; }) && /never saved/.test($('#journalFieldStatus').text()),
        nid + ' ' + JSON.stringify(d1.options.map(function (o) { return o.id; })));
    if (JR.buildStateObject) {
      var cm = document.querySelector('.CodeMirror');
      if (cm && cm.CodeMirror) cm.CodeMirror.setValue('SELECT * FROM JR_FIXTURE');
      else $('#sqlQuery').val('SELECT * FROM JR_FIXTURE');
      var st = JR.buildStateObject();
      var jf = st && st.viewOptions && st.viewOptions.journalFields;
      rec('E-save', jf && jf.length === 2 && jf[0].key === 'status' && jf[0].options.some(function (o) { return o.id === 'o2' && o.retired === true; })
          && jf[1].type === 'pick', String(JSON.stringify(jf || (st ? st.viewOptions : 'no state'))).slice(0, 300));
    } else rec('E-save', false, 'buildStateObject not hooked');
    var clean = JR.penumbraCleanJournalFields ? JR.penumbraCleanJournalFields([
        { key: 'toggle1', type: 'pick', label: 'Clash' }, { key: 'Stage!', type: 'pick', label: '', options: [{ id: 'o1', label: 'A', color: 'pink' }, { id: 'x', label: 'B' }, { id: 'o1', label: 'dup' }] },
        { key: 'later', type: 'multi', label: 'Later' }], [{ key: 'toggle1' }]) : null;   // (2026-11-12) 'date' is a type now; (2026-12-19) 'text' and 'lookup' too
    rec('E-clean', clean && clean.length === 1 && clean[0].key === 'stage' && clean[0].label === 'Status' && clean[0].options.length === 1 && clean[0].options[0].color === '',
        JSON.stringify(clean));
  };

  // ---- phase 2 (2026-11-11): the row's menu, a heading's bulk set, cards -------------------------------------------
  function rclick(el) {
    var r = el.getBoundingClientRect();
    el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window, button: 2, buttons: 2,
      clientX: Math.round(r.left + Math.min(8, r.width / 2)), clientY: Math.round(r.top + r.height / 2) }));
  }
  function actItem(act, root) { root = root || menuEl(); return root ? root.querySelector('.pnb-hm-item[data-act="' + act + '"]') : null; }
  function itemLabel(it) { return it ? (it.querySelector('.pnb-hm-label') || it).textContent.trim() : null; }
  function subEl() { var s = document.querySelectorAll('.pnb-hm.pnb-hm-sub'); return s.length ? s[s.length - 1] : null; }
  function subLabels() { var m = subEl(); return m ? Array.prototype.map.call(m.querySelectorAll('.pnb-hm-item'), itemLabel) : null; }
  function subItem(label) { var m = subEl(), its = m ? m.querySelectorAll('.pnb-hm-item') : []; for (var i = 0; i < its.length; i++) if (itemLabel(its[i]) === label) return its[i]; return null; }
  function closeMenu() { var CM = window.Penumbra.colMenu; if (CM && CM.close) CM.close(); }
  function bulkPosts() { return (window.__J.fieldPosts || []).filter(function (p) { return p && p.values; }); }
  function keptRows() { return flatRows().filter(function (tr) { return !tr.classList.contains('search-hidden'); }); }
  function headTh() { return document.querySelector('#tableHeader th[data-column="' + SENT + '"]'); }
  S.rowmenu = async function () {
    var tr = flatCellFor(K[1]).closest('tr'), td = null;
    Array.prototype.forEach.call(tr.cells, function (c) { var d = c.getAttribute('data-column') || ''; if (!td && d && d !== '#' && d.indexOf('__JOURNAL') !== 0) td = c; });
    rclick(td);
    await until(function () { return !!actItem('field-status'); }, 3000);
    var it = actItem('field-status');
    rec('R-item', it && itemLabel(it) === 'Progress' && it.getAttribute('aria-haspopup') === 'menu', it ? it.outerHTML.slice(0, 200) : JSON.stringify(menuLabels()));
    if (!it) return;
    clickEl(it);
    await until(function () { return !!subItem('Done'); }, 3000);
    rec('R-sub', JSON.stringify(subLabels()) === JSON.stringify(['Not started', 'Waiting on PI', 'Done', 'Clear']), JSON.stringify(subLabels()));
    if (subItem('Done')) clickEl(subItem('Done'));
    await until(function () { return (window.__J.fieldPosts || []).length > 0; }, 3000);
    await sleep(250);
    var post = lastPost();
    rec('R-save', post && post.row_key === K[1] && post.value === 'o3' && post.prev === null && flatCellFor(K[1]).textContent.trim() === 'Done', JSON.stringify(post));
    closeMenu();
    await sleep(100);
    rclick(headTh());
    await until(function () { return !!menuEl(); }, 3000);
    await sleep(100);
    rec('R-head', !document.querySelector('.pnb-hm-item[data-act^="field-"]') && !!actItem('fieldBulk'), JSON.stringify(menuLabels()));
  };
  S.bulk = async function () {
    var asked = [];
    window.confirm = function (m) { asked.push(m); return true; };
    rclick(headTh());
    await until(function () { return !!actItem('fieldBulk'); }, 3000);
    var it = actItem('fieldBulk'), first = menuEl() ? menuEl().querySelector('.pnb-hm-item') : null, n = keptRows().length;
    rec('B-item', it && itemLabel(it) === 'Set Progress for ' + n + ' shown rows' && first === it, (it ? itemLabel(it) : 'none') + ' | rows ' + n + ' | first ' + (first ? first.getAttribute('data-act') : '-'));
    if (!it) return;
    clickEl(it);
    await until(function () { return !!subItem('Done'); }, 3000);
    rec('B-sub', JSON.stringify(subLabels()) === JSON.stringify(['Not started', 'Waiting on PI', 'Done', 'Clear']), JSON.stringify(subLabels()));
    if (subItem('Done')) clickEl(subItem('Done'));
    await until(function () { return bulkPosts().length > 0; }, 3000);
    await sleep(300);
    var bp = bulkPosts()[0], ks = bp ? Object.keys(bp.values) : [];
    rec('B-confirm', asked.length === 1 && asked[0].indexOf('Set Progress to Done on ' + (n - 1) + ' rows?') === 0 && asked[0].indexOf('(1 already is Done.)') > 0
        && asked[0].indexOf('lee') > 0 && asked[0].indexOf('pat') > 0 && asked[0].indexOf('kim') < 0, JSON.stringify(asked));
    rec('B-post', bp && bp.toggle_key === 'status' && ks.length === n && ks.every(function (k) { return bp.values[k] === 'o3'; })
        && JSON.stringify(bp.key_cols) === JSON.stringify(['PROTOCOL NO.', 'PROTOCOL TYPE']), bp ? ks.length + ' keys' : 'no post');
    await until(function () { return /DONE:/.test(toastText()); }, 3000);
    var tt = toastText();
    rec('B-toast', tt.indexOf('DONE: ' + (n - 1) + ' rows set to Done (1 already was).') >= 0 && serverVal(K[3]) === 'o3' && flatCellFor(K[3]).textContent.trim() === 'Done', tt);
    var undo = document.querySelector('#action_overlay .pnb-field-anyway');
    if (undo) clickEl(undo);
    await until(function () { return bulkPosts().length > 1; }, 3000);
    await sleep(300);
    var up = bulkPosts()[1];
    rec('B-undo', up && up.values[K[3]] === 'o2' && up.values[K[7]] === 'o4' && up.values[K[1]] === null && !(K[5] in up.values) && serverVal(K[3]) === 'o2' && serverVal(K[1]) === null,
        up ? JSON.stringify({ k3: up.values[K[3]], k7: up.values[K[7]], k1: up.values[K[1]], k5: K[5] in up.values, n: Object.keys(up.values).length }) : 'no undo post');
    closeMenu();
    await search('Progress = empty');
    var m = keptRows().length;
    rclick(headTh());
    await until(function () { return !!actItem('fieldBulk'); }, 3000);
    rec('B-filtered', m > 0 && m < n && itemLabel(actItem('fieldBulk')) === 'Set Progress for ' + m + ' shown rows', itemLabel(actItem('fieldBulk')) + ' | kept ' + m);
    closeMenu();
    // an option named with markup: the menu and the toast write it as text
    var f0 = window._penumbraJournalFields[0];
    window._penumbraJournalFields = [{ key: f0.key, type: 'pick', label: f0.label, options: f0.options.map(function (o) { return o.id === 'o1' ? { id: 'o1', label: '<b>Bold</b>', color: o.color } : o; }) }];
    await sleep(200);
    rclick(headTh());
    await until(function () { return !!actItem('fieldBulk'); }, 3000);
    clickEl(actItem('fieldBulk'));
    await until(function () { return !!subItem('<b>Bold</b>'); }, 3000);
    var nb = bulkPosts().length;
    if (subItem('<b>Bold</b>')) clickEl(subItem('<b>Bold</b>'));
    await until(function () { return bulkPosts().length > nb && /DONE:/.test(toastText()); }, 3000);
    await sleep(300);
    rec('B-escape', toastText().indexOf('set to <b>Bold</b>') >= 0 && !document.querySelector('#action_overlay b'), toastText());
  };
  S.cards = async function () {
    var C = window.Penumbra.cards, PS = SENT.toUpperCase();
    if (!C) { rec('D-pill', false, 'no card view in the page'); return; }
    C.setReport({ title: 'PROTOCOL NO.', pill: PS, fields: [PS, 'PROTOCOL TYPE'] });
    C.set('cards');
    await until(function () { return document.querySelectorAll('#pnbCardsHost .pnb-card').length > 0; }, 6000);
    await sleep(300);
    function cardOf(rk) {
      var b = document.querySelector('#pnbCardsHost .pnb-card-pill .journal-field-cell[data-row-key="' + CSS.escape(rk) + '"]');
      return b ? b.closest('.pnb-card') : null;
    }
    var c1 = cardOf(K[1]), pill = c1 ? c1.querySelector('.pnb-card-pill.has-field > .journal-field-cell') : null;
    var after = pill ? getComputedStyle(pill, '::after').content : '';
    rec('D-pill', pill && pill.classList.contains('is-empty') && after.indexOf('+ Progress') >= 0, (pill ? pill.outerHTML.slice(0, 160) : 'no pill; cards ' + document.querySelectorAll('#pnbCardsHost .pnb-card').length) + ' | ' + after);
    if (!pill) return;
    clickEl(pill);
    await until(function () { return !!menuItem('Done'); }, 3000);
    var det0 = !!document.querySelector('#pnbCardDetails:not([hidden])');
    if (menuItem('Done')) clickEl(menuItem('Done'));
    await until(function () { return (window.__J.fieldPosts || []).length > 0; }, 3000);
    await sleep(500);
    var post = lastPost();
    rec('D-pick', post && post.row_key === K[1] && post.value === 'o3' && !det0, JSON.stringify(post) + ' | details ' + det0);
    c1 = cardOf(K[1]);
    var p2 = c1 ? c1.querySelector('.pnb-card-pill .journal-field-cell') : null;
    rec('D-shows', p2 && p2.textContent.trim() === 'Done' && !p2.classList.contains('is-empty'), p2 ? p2.outerHTML.slice(0, 200) : 'no card');
    var fb = c1 ? c1.querySelector('.pnb-card-fields dd .journal-field-cell') : null;
    rec('D-field', fb && fb.textContent.trim() === 'Done' && fb.getAttribute('data-row-key') === K[1], fb ? fb.outerHTML.slice(0, 160) : 'none');
    var other = Array.prototype.filter.call(document.querySelectorAll('#pnbCardsHost .pnb-card'), function (c) {
      var b = c.querySelector('.pnb-card-pill .journal-field-cell'); return b && b.classList.contains('is-empty');
    })[0];
    rec('D-empty', other && !!other.querySelector('.pnb-card-fields dd .journal-field-cell.is-empty'), other ? other.querySelector('.pnb-card-fields') && other.querySelector('.pnb-card-fields').innerHTML.slice(0, 200) : 'no empty card');
    rclick(c1);
    await until(function () { return !!menuEl(); }, 3000);
    await sleep(150);
    rec('D-menu', !!actItem('field-status'), JSON.stringify(menuLabels()));
    closeMenu();
    await sleep(100);
    C.openDetails(c1);
    // the window's list of fields (its head carries the pill too: the list's own copy is the check)
    await until(function () { return !!document.querySelector('#pnbCardDetails .pnb-cdet-fields dd .journal-field-cell'); }, 3000);
    var db = document.querySelector('#pnbCardDetails .pnb-cdet-fields dd .journal-field-cell');
    rec('D-details', db && db.getAttribute('data-row-key') === K[1] && db.textContent.trim() === 'Done', db ? db.outerHTML.slice(0, 160) : 'none');
    // (2026-11-12) its label: the list's name, not the internal one (the card's options, chips and fields share it)
    var ddt = db ? db.closest('dd') : null; ddt = ddt ? ddt.previousElementSibling : null;
    rec('D-label', !!ddt && ddt.textContent.trim() === 'Progress', ddt ? ddt.outerHTML.slice(0, 160) : 'no dt');
  };

  // ---- date columns (2026-11-12, DATE_SPEC.md phase 3a) --------------------------------------------------------------
  // The fixture's "Due" (once "Deadline"): K3 three days ago (lee), K23 in two days (kim), K7 in nine (pat), K10 a value
  // that is not a day; every other row empty.
  var DSENT = '__JOURNAL_FIELD__due', K10 = keyOf(9);
  function dIso(n) { return window.__dIso(n); }
  function dLong(iso) { return window.moment(iso, 'YYYY-MM-DD').format('ddd, MMM D, YYYY'); }
  function dCell(rk, scope) {
    var bs = (scope || document).querySelectorAll('.journal-field-cell[data-toggle-key="due"]');
    for (var i = 0; i < bs.length; i++) if (bs[i].getAttribute('data-row-key') === rk && bs[i].getClientRects().length) return bs[i];
    return null;
  }
  function dServer(rk) { var m = (window.__J.fields || {}).due || {}; return m[rk] ? m[rk].v : null; }
  function box() { return document.getElementById('pnbDateBox'); }
  function boxIn() { return document.getElementById('pnbDateBoxIn'); }
  function boxSays() { var s = document.getElementById('pnbDateBoxSays'); return s ? s.textContent : ''; }
  function typeBox(v) { var i = boxIn(); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }
  function posts() { return (window.__J.fieldPosts || []).length; }
  S.date = async function () {
    var th = document.querySelector('#tableHeader th[data-column="' + DSENT + '"]');
    rec('T-head', !!th && th.textContent.trim().indexOf('Due') === 0 && /date column/.test(th.getAttribute('title') || ''), th ? th.outerHTML.slice(0, 200) : 'no head');
    var c3 = dCell(K[3]), c10 = dCell(K10), c1 = dCell(K[1]), al3 = c3 ? c3.getAttribute('aria-label') : '';
    rec('T-cells', !!c3 && c3.classList.contains('is-date') && c3.textContent.trim() === dIso(-3) && al3.indexOf(dLong(dIso(-3)) + ' (3 days ago)') >= 0 && /set by lee/.test(al3)
        && !!c10 && c10.textContent.trim() === '(not a date)' && c10.classList.contains('is-unknown') && !!c1 && c1.classList.contains('is-empty') && c1.textContent.trim() === '',
        [c3 && c3.outerHTML.slice(0, 300), c10 && c10.textContent, c1 && c1.className].join(' | '));
    var F = window.Penumbra.fields;
    rec('T-resolver', F.labelOf('due', K[3]) === dIso(-3) && F.optionOrder('Due') === null && F.valuesFor('Due') === null && F.mapWant('due') === null
        && F.isDateCol('Due') && F.isDateCol(DSENT) && !F.isDateCol('Progress') && F.typeOf('due') === 'date' && F.typeOf('status') === 'pick',
        JSON.stringify([F.labelOf('due', K[3]), F.optionOrder('Due'), F.valuesFor('Due'), F.isDateCol('Due'), F.typeOf('due')]));
    var hk = JR._pnbHlKind;
    rec('T-hlkind', !!hk && hk('Due') === 'date' && hk(DSENT) === 'date' && hk('Progress') === 'text', hk ? [hk('Due'), hk(DSENT), hk('Progress')].join(',') : 'not hooked');
    var H = window.Penumbra.journalHost, rv = function (s) { return (H && H.resolveDate) ? H.resolveDate(s) : 'no resolveDate'; };
    var want = [['2026-11-21', '2026-11-21'], ['11/21/2026', '2026-11-21'], ['21-Nov-26', '2026-11-21'], ['TODAY+14', dIso(14)], ['today', dIso(0)], ['tomorrow', dIso(1)],
                ['2 weeks from now', dIso(14)], ['2026-11', null], ['2026', null], ['this fiscal year', null], ['banana', null], ['1899-12-31', null], ['', null]];
    var bad = want.filter(function (w) { return rv(w[0]) !== w[1]; }).map(function (w) { return w[0] + ' -> ' + rv(w[0]); });
    rec('T-resolve', !bad.length, bad.join('; ') || 'all ' + want.length + ' as expected');
    clickEl(c1);
    await until(function () { return !!actItem('date-pick'); }, 3000);
    var labels = menuLabels(), today = actItem('date-today'), clr = actItem('pick-clear');
    var note = today && today.querySelector('.pnb-hm-note') ? today.querySelector('.pnb-hm-note').textContent : '';
    rec('T-menu', JSON.stringify(labels) === JSON.stringify(['Today', 'Tomorrow', 'In a week', 'Pick a date…', 'Clear']) && !!clr && clr.getAttribute('aria-disabled') === 'true'
        && note === window.moment().format('ddd, MMM D') && today.getAttribute('role') === 'menuitemradio' && today.getAttribute('aria-checked') === 'false',
        JSON.stringify(labels) + ' note ' + note);
    if (today) clickEl(today);
    await until(function () { return posts() > 0; }, 3000);
    await sleep(300);
    var p = lastPost();
    rec('T-save', !!p && p.toggle_key === 'due' && p.row_key === K[1] && p.value === dIso(0) && p.prev === null && dServer(K[1]) === dIso(0), JSON.stringify(p));
    c1 = dCell(K[1]);
    rec('T-shows', !!c1 && c1.textContent.trim() === dIso(0) && /\(today\)/.test(c1.getAttribute('aria-label') || ''), c1 ? c1.outerHTML.slice(0, 300) : 'no cell');
    clickEl(c1);
    await until(function () { return !!actItem('date-today'); }, 3000);
    var nm = menuEl() && menuEl().querySelector('.pnb-hm-name') ? menuEl().querySelector('.pnb-hm-name').textContent : '';
    rec('T-checked', !!actItem('date-today') && actItem('date-today').getAttribute('aria-checked') === 'true' && nm === 'Due: ' + window.moment().format('MMM D, YYYY')
        && actItem('pick-clear').getAttribute('aria-disabled') !== 'true', nm);
    if (actItem('pick-clear')) clickEl(actItem('pick-clear'));
    await until(function () { return posts() > 1; }, 3000);
    await sleep(300);
    p = lastPost(); c1 = dCell(K[1]);
    rec('T-clear', !!p && p.value === null && p.prev === dIso(0) && !!c1 && c1.classList.contains('is-empty'), JSON.stringify(p));
    var hi = window.Penumbra.fields.headerItem(th);
    rec('T-headbulk', !!hi && hi.act === 'fieldBulk' && /^Set Due for \d+ shown rows$/.test(hi.label) && !hi.disabled, 'phase 3b: the heading sets many rows: ' + JSON.stringify(hi));
    // a row's right-click: Due > the cell's items; a pick saves the row's day
    closeMenu();
    await sleep(100);
    var rtr = dCell(K[5]).closest('tr'), rtd = null;
    Array.prototype.forEach.call(rtr.cells, function (cc) { var dc = cc.getAttribute('data-column') || ''; if (!rtd && dc && dc !== '#' && dc.indexOf('__JOURNAL') !== 0) rtd = cc; });
    rclick(rtd);
    await until(function () { return !!actItem('field-due'); }, 3000);
    var di = actItem('field-due');
    if (di) { clickEl(di); await until(function () { return !!subItem('Tomorrow'); }, 3000); }
    var sl = subLabels(), rn0 = posts();
    if (subItem('Tomorrow')) clickEl(subItem('Tomorrow'));
    await until(function () { return posts() > rn0; }, 3000);
    await sleep(250);
    var rp = lastPost();
    rec('T-rowmenu', !!di && itemLabel(di) === 'Due' && JSON.stringify(sl) === JSON.stringify(['Today', 'Tomorrow', 'In a week', 'Pick a date…', 'Clear'])
        && !!rp && rp.row_key === K[5] && rp.value === dIso(1) && rp.prev === dIso(2), JSON.stringify([sl, rp]));
  };
  S.datebox = async function () {
    clickEl(dCell(K[1]));
    await until(function () { return !!actItem('date-pick'); }, 3000);
    clickEl(actItem('date-pick'));
    await until(function () { return !!box(); }, 3000);
    await sleep(100);
    rec('X-opens', !!box() && document.activeElement === boxIn() && boxIn().value === '' && /Empty: Save clears Due on this row/.test(boxSays())
        && box().getAttribute('role') === 'dialog' && !!document.querySelector('#pnbDateBox label[for="pnbDateBoxIn"]'),
        boxSays() + ' | active ' + (document.activeElement && (document.activeElement.id || document.activeElement.className)));
    if (!box()) return;
    // the keys a phrase needs reach the box: a handler that cancels a keypress (the datepicker's constrainInput) eats the key
    var blocked = 'TODAY+14 next/'.split('').filter(function (ch) {
      var ev = new KeyboardEvent('keypress', { key: ch, charCode: ch.charCodeAt(0), keyCode: ch.charCodeAt(0), which: ch.charCodeAt(0), bubbles: true, cancelable: true });
      return !boxIn().dispatchEvent(ev);
    });
    rec('X-keys', blocked.length === 0, 'blocked: ' + JSON.stringify(blocked.join('')));
    var saveB = box().querySelector('.pnb-datebox-save');
    typeBox('TODAY+14'); await sleep(50);
    rec('X-phrase', boxSays() === dLong(dIso(14)) + ' (in 14 days)' && !saveB.disabled, boxSays());
    typeBox('banana'); await sleep(50);
    var n0 = posts();
    keyEl(boxIn(), 'Enter'); await sleep(200);
    rec('X-bad', boxSays() === 'Not a date' && saveB.disabled && !!box() && posts() === n0, boxSays());
    typeBox('next friday'); await sleep(50);
    // (2026-11-19, promptfix2 A3) next <weekday> = the first such day AFTER today (strtotime's reading, all engines agree):
    // on a Thursday 'next friday' is tomorrow; it was the Friday of next week.
    var _d0 = window.moment(), nf = _d0.clone().add(((5 - _d0.day() + 7) % 7) || 7, 'days').format('YYYY-MM-DD');
    rec('X-nextfri', boxSays().indexOf(dLong(nf)) === 0, boxSays() + ' | the grammar\'s next friday ' + nf);
    typeBox('TODAY+14'); await sleep(50);   // a phrase is saved as its day (DD4)
    keyEl(boxIn(), 'Enter');
    await until(function () { return posts() > n0; }, 3000); await sleep(300);
    var p = lastPost();
    rec('X-save', !!p && p.toggle_key === 'due' && p.row_key === K[1] && p.value === dIso(14) && !box() && document.activeElement === dCell(K[1])
        && dCell(K[1]).textContent.trim() === dIso(14), JSON.stringify(p) + ' | active ' + (document.activeElement && document.activeElement.className));
    var n1 = posts();
    window.Penumbra.fields.openDateBox('due', K[3], dCell(K[3]));
    await until(function () { return !!box(); }, 2000);
    rec('X-current', !!boxIn() && boxIn().value === dIso(-3) && boxSays() === dLong(dIso(-3)) + ' (3 days ago)', boxIn() ? boxIn().value + ' | ' + boxSays() : 'no box');
    if (boxIn()) keyEl(boxIn(), 'Escape');
    await sleep(150);
    rec('X-escape', !box() && posts() === n1 && document.activeElement === dCell(K[3]), 'active ' + (document.activeElement && document.activeElement.outerHTML.slice(0, 120)));
    window.Penumbra.fields.openDateBox('due', K[3], dCell(K[3]));
    await until(function () { return !!box(); }, 2000);
    typeBox(''); await sleep(50);
    clickEl(box().querySelector('.pnb-datebox-save'));
    await until(function () { return posts() > n1; }, 3000); await sleep(300);
    p = lastPost();
    rec('X-clear', !!p && p.row_key === K[3] && p.value === null && p.prev === dIso(-3) && !box(), JSON.stringify(p));
    window.Penumbra.fields.openDateBox('due', K[5], dCell(K[5]));
    await until(function () { return !!box(); }, 2000);
    var cal = box() ? box().querySelector('.pnb-datebox-cal') : null;
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    await sleep(100);
    rec('X-outside', !box(), box() ? 'still open' : 'closed');
    rec('X-calendar', !!cal && cal.getAttribute('aria-label') === 'Open the calendar', cal ? cal.outerHTML.slice(0, 160) : 'no calendar button');
    window.Penumbra.fields.openDateBox('due', K[5], null);
    await until(function () { return !!box(); }, 2000);
    var r = box() ? box().getBoundingClientRect() : { left: -1, top: -1, right: 0 };
    rec('X-centred', r.left > 50 && r.top > 8 && r.right < window.innerWidth - 8, JSON.stringify([r.left, r.top, r.right, window.innerWidth]));
    if (boxIn()) keyEl(boxIn(), 'Escape');
  };
  S.datefilter = async function () {
    var a = await search('Due < TODAY'), b = await search('Due >= TODAY and Due <= TODAY+3'), c = await search('Deadline < TODAY');
    var d = await search('Due > TODAY+7'), e = await search('Due = empty');
    var mon = dIso(2).slice(0, 7), mWant = [[2, dIso(-3)], [22, dIso(2)], [6, dIso(9)]].filter(function (x) { return x[1].slice(0, 7) === mon; })
        .map(function (x) { return x[0]; }).sort(function (x, y) { return x - y; });
    var mGot = (await search('Due = ' + mon)).sort(function (x, y) { return x - y; });
    rec('Y-month', JSON.stringify(mGot) === JSON.stringify(mWant), JSON.stringify([mon, mGot, mWant]));
    // (3b) a period of the column: Due:ym = 'Nov 2026'; the builder's buckets, its value list and its calendar
    var mlab = window.moment(dIso(2), 'YYYY-MM-DD').format('MMM YYYY');
    var bWant = [[2, dIso(-3)], [22, dIso(2)], [6, dIso(9)]].filter(function (x) { return window.moment(x[1], 'YYYY-MM-DD').format('MMM YYYY') === mlab; })
        .map(function (x) { return x[0]; }).sort(function (x, y) { return x - y; });
    var bGot = (await search("Due:ym = '" + mlab + "'")).sort(function (x, y) { return x - y; });
    rec('Y-bucket', JSON.stringify(bGot) === JSON.stringify(bWant), JSON.stringify([mlab, bGot, bWant]));
    var API = window._penumbraSearchAPI, bv = (API.getBucketVariants('Due') || []).map(function (v) { return v.sx; });
    rec('Y-bucketvars', bv.indexOf(':ym') >= 0 && bv.indexOf(':fy') >= 0 && bv.indexOf(':hour') < 0 && (API.getBucketVariants('PROTOCOL NO.') || []).every(function (v) { return v.sx !== ':ym'; }), JSON.stringify(bv));
    var di = API.getColumnDateInfo('Due'), dx = API.getColumnDateInfo('__JOURNAL_FIELD__due'), dn = API.getColumnDateInfo('Progress');
    rec('Y-calendar', !!di && di.isDate && di.jqFormat === 'yy-mm-dd' && !!dx && dx.isDate && !!dn && !dn.isDate, JSON.stringify([di, dx, dn]));
    var bl = API._computeColumnAutocompleteValues('Due:ym') || [];
    rec('Y-bucketlist', [dIso(-3), dIso(2), dIso(9)].every(function (d) { return bl.indexOf(window.moment(d, 'YYYY-MM-DD').format('MMM YYYY')) >= 0; }), JSON.stringify(bl));
    await search('');
    rec('Y-overdue', JSON.stringify(a) === '[2]', JSON.stringify(a));
    rec('Y-soon', JSON.stringify(b) === '[22]', JSON.stringify(b));
    rec('Y-oldname', JSON.stringify(c) === '[2]', JSON.stringify(c));
    rec('Y-later', JSON.stringify(d) === '[6]', JSON.stringify(d));
    rec('Y-empty', e.length === FX.length - 4 && e.indexOf(2) < 0 && e.indexOf(9) < 0, e.length + ' rows');
    clickEl(document.querySelector('#tableHeader th[data-column="' + DSENT + '"]'));
    await sleep(600);
    var seq = flatRows().map(function (tr) { var cc = tr.querySelector('td[data-column="' + DSENT + '"]'); return cc ? cc.textContent.trim() : '?'; });
    var days = seq.filter(function (t) { return /^\d{4}-\d{2}-\d{2}$/.test(t); });
    rec('Y-sort', JSON.stringify(days) === JSON.stringify([dIso(-3), dIso(2), dIso(9)]), JSON.stringify(seq.slice(0, 8)) + ' ... ' + JSON.stringify(seq.slice(-3)));
  };
  S.dategroup = async function () {
    await until(function () { return bandNames().length >= 4; }, 5000);
    var names = bandNames(), i3 = names.indexOf(dIso(-3)), i2 = names.indexOf(dIso(2)), i9 = names.indexOf(dIso(9));
    rec('Q-bands', i3 >= 0 && i3 < i2 && i2 < i9 && names.indexOf('(not a date)') >= 0 && names[names.length - 1] === '[Blank]', JSON.stringify(names));
    var blank = bandOf('[Blank]'), c1 = dCell(K[1], blank);
    if (!c1) { var cnt = blank && blank.querySelector('.group-header'); if (cnt) clickEl(cnt); await sleep(300); c1 = dCell(K[1], bandOf('[Blank]')); }
    if (c1) { clickEl(c1); await until(function () { return !!actItem('date-tomorrow'); }, 3000); if (actItem('date-tomorrow')) clickEl(actItem('date-tomorrow')); }
    await until(function () { return bandRowIdx(dIso(1)).indexOf(0) >= 0; }, 4000);
    rec('Q-moves', bandRowIdx(dIso(1)).indexOf(0) >= 0 && bandRowIdx('[Blank]').indexOf(0) < 0, JSON.stringify(bandNames()));
  };
  S.datesetup = async function () {
    if (window.Penumbra.syncJournalRowConfigUI) window.Penumbra.syncJournalRowConfigUI();
    await sleep(200);
    var lst = document.getElementById('journalFieldList'), addD = document.getElementById('journalAddDateBtn');
    var dd = lst ? lst.querySelector('.journal-field-def.is-date[data-key="due"]') : null, kept = lst ? lst.querySelector('.journal-field-def.is-kept[data-kept-key="owner"]') : null;
    rec('V-render', !!dd && /Date/.test(dd.textContent) && dd.querySelector('.journal-field-def-label').value === 'Due' && !!kept && /multi column this page cannot edit/.test(kept.textContent)
        && !!addD && addD.previousElementSibling === document.getElementById('journalAddFieldBtn') && !addD.disabled,
        (lst ? lst.textContent.replace(/\s+/g, ' ').slice(0, 300) : 'no list') + ' | button ' + (addD ? addD.outerHTML : 'none'));
    if (!addD) return;
    clickEl(addD);
    await until(function () { return (window._penumbraJournalFields || []).length === 3; }, 3000);
    await sleep(300);
    var f3 = (window._penumbraJournalFields || [])[2];
    rec('V-add', !!f3 && f3.type === 'date' && f3.label === 'Due 2' && !f3.options && f3.key !== 'due' && f3.key !== 'owner'
        && !!document.querySelector('#tableHeader th[data-column="__JOURNAL_FIELD__' + (f3 && f3.key) + '"]'), JSON.stringify(f3));
    if (!f3) return;
    var in3 = lst.querySelector('.journal-field-def[data-key="' + f3.key + '"] .journal-field-def-label');
    in3.value = 'Follow-up';
    $(in3).trigger('change');
    await sleep(200);
    f3 = window._penumbraJournalFields[2];
    rec('V-rename', f3.label === 'Follow-up' && JSON.stringify(f3.oldLabels) === '["Due 2"]', JSON.stringify(f3));
    var cm = document.querySelector('.CodeMirror');
    if (cm && cm.CodeMirror) cm.CodeMirror.setValue('SELECT * FROM JR_FIXTURE'); else $('#sqlQuery').val('SELECT * FROM JR_FIXTURE');
    // the save keeps a def's last 10 old names (twelve renames): the date branch's own work, not the catch-all clone's
    var dueDef = (window._penumbraJournalFields || []).filter(function (f) { return f.key === 'due'; })[0], dueOld = dueDef && dueDef.oldLabels;
    var twelve = ['Deadline', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11'];
    if (dueDef) dueDef.oldLabels = twelve.slice();
    var st = JR.buildStateObject ? JR.buildStateObject() : null, jf = st && st.viewOptions && st.viewOptions.journalFields, byKey = {};
    if (dueDef) dueDef.oldLabels = dueOld;
    (jf || []).forEach(function (f) { byKey[f.key] = f; });
    rec('V-save', !!jf && jf.length === 4 && !!byKey.status && byKey.status.type === 'pick' && byKey.status.options.length === 4
        && JSON.stringify(byKey.due) === JSON.stringify({ key: 'due', type: 'date', label: 'Due', oldLabels: twelve.slice(-10) })
        && !!byKey[f3.key] && byKey[f3.key].type === 'date' && !byKey[f3.key].options
        && JSON.stringify(byKey.owner) === JSON.stringify({ key: 'owner', type: 'multi', label: 'Owner', autofill: 'PEOPLE.NAME' }),
        String(JSON.stringify(jf)).slice(0, 500));
    var C = JR.penumbraCleanJournalFields, KP = JR.penumbraKeptJournalFields, many = [];
    for (var i = 1; i <= 5; i++) { many.push({ key: 'p' + i, type: 'pick', label: 'P' + i, options: [] }); many.push({ key: 'd' + i, type: 'date', label: 'D' + i }); }
    var cl = C ? C(many, []) : null;
    rec('V-caps', !!cl && cl.filter(function (f) { return f.type === 'pick'; }).length === 4 && cl.filter(function (f) { return f.type === 'date'; }).length === 4
        && cl.every(function (f) { return f.type !== 'date' || (f.label && !f.options); }), cl ? cl.map(function (f) { return f.key; }).join(',') : 'not hooked');
    var kp = KP ? KP([{ key: 'a', type: 'multi', label: 'A' }, { key: 'due', type: 'multi' }, { key: 'toggle1', type: 'multi' }, { key: '__x', type: 'multi' },
                      { key: 'Bad Key', type: 'multi' }, { key: 'p', type: 'pick' }, { key: 'd', type: 'date' }, { key: 'b', type: 7 }, { key: 'c', type: 'multi', options: [1, 2] }],
                     [{ key: 'due' }], [{ key: 'toggle1' }]) : null;
    rec('V-kept', !!kp && JSON.stringify(kp.map(function (f) { return f.key; })) === '["a","c"]' && JSON.stringify(kp[1].options) === '[1,2]', JSON.stringify(kp));
    clickEl(lst.querySelector('.journal-field-def[data-key="due"] .journal-field-def-remove'));
    await until(function () { return !document.querySelector('#tableHeader th[data-column="' + DSENT + '"]'); }, 3000);
    var gone = !(window._penumbraJournalFields || []).some(function (f) { return f.key === 'due'; }) && !document.querySelector('#tableHeader th[data-column="' + DSENT + '"]');
    var undo = document.querySelector('#journalFieldStatus .journal-field-undo');
    if (undo) clickEl(undo);
    await until(function () { return !!dCell(K[3]); }, 3000);
    var back = (window._penumbraJournalFields || []).filter(function (f) { return f.key === 'due'; })[0];
    rec('V-remove', gone && !!back && back.type === 'date' && JSON.stringify(back.oldLabels) === '["Deadline"]' && !!dCell(K[3]) && dCell(K[3]).textContent.trim() === dIso(-3),
        JSON.stringify(back) + ' gone=' + gone);
    for (var k = 0; k < 3; k++) { if (!addD.disabled) { clickEl(addD); await sleep(400); } }
    var nd = (window._penumbraJournalFields || []).filter(function (f) { return f.type === 'date'; }).length;
    rec('V-cap-btn', nd === 4 && addD.disabled && !document.getElementById('journalAddFieldBtn').disabled, nd + ' date columns; button ' + (addD.disabled ? 'off' : 'on'));
  };
  S.datewho = async function () {
    var heads = Array.prototype.map.call(document.querySelectorAll('#tableHeader th'), function (h) { return h.textContent.replace(/[▲▼]/g, '').trim(); });
    rec('W2-heads', heads.indexOf('Due set by') >= 0 && heads.indexOf('Due set on') >= 0 && heads.indexOf('Progress by') >= 0 && heads.indexOf('Due by') < 0, JSON.stringify(heads));
    var a = await search('Due set by = lee'), b = await search('Due set on = 2026-11-11');
    await search('');
    rec('W2-search', JSON.stringify(a) === '[2]' && JSON.stringify(b.slice().sort(function (x, y) { return x - y; })) === '[2,22]', JSON.stringify([a, b]));
  };

  // ---- date columns, phase 3b (2026-11-12, DATE_SPEC.md 7) -------------------------------------------------------------
  function dHead() { return document.querySelector('#tableHeader th[data-column="' + DSENT + '"]'); }
  function mon(iso) { return window.moment(iso, 'YYYY-MM-DD').format('MMM YYYY'); }
  // The heading's "Set Due for N shown rows >": the cell's quick days, Pick a date... and Clear, each asked first
  S.datebulk = async function () {
    var asked = [];
    window.confirm = function (m) { asked.push(m); return true; };
    var n = keptRows().length;
    async function openBulk() {
      closeMenu(); await sleep(100);
      rclick(dHead());
      await until(function () { return !!actItem('fieldBulk'); }, 3000);
      var it = actItem('fieldBulk');
      if (it) { clickEl(it); await until(function () { return !!subItem('Tomorrow'); }, 3000); }
      return it;
    }
    var it = await openBulk();
    rec('L-item', !!it && itemLabel(it) === 'Set Due for ' + n + ' shown rows' && it.getAttribute('aria-disabled') !== 'true',
        it ? itemLabel(it) + ' | ' + it.outerHTML.slice(0, 160) : JSON.stringify(menuLabels()));
    if (!it) return;
    rec('L-sub', JSON.stringify(subLabels()) === JSON.stringify(['Today', 'Tomorrow', 'In a week', 'Pick a date…', 'Clear']), JSON.stringify(subLabels()));
    var b0 = bulkPosts().length;
    clickEl(subItem('Tomorrow'));
    await until(function () { return bulkPosts().length > b0; }, 3000);
    await sleep(300);
    var bp = bulkPosts()[b0], ks = bp ? Object.keys(bp.values) : [];
    rec('L-confirm', asked.length === 1 && asked[0].indexOf('Set Due to ' + dLong(dIso(1)) + ' on ' + n + ' rows?') === 0
        && asked[0].indexOf('This replaces dates set by ') > 0 && ['lee', 'kim', 'pat', 'odd'].every(function (w) { return asked[0].indexOf(w) > 0; }), JSON.stringify(asked));
    rec('L-post', !!bp && bp.toggle_key === 'due' && ks.length === n && ks.every(function (k) { return bp.values[k] === dIso(1); }), bp ? ks.length + ' keys, ' + JSON.stringify(bp.values[K[1]]) : 'no post');
    await until(function () { return /DONE:/.test(toastText()); }, 3000);
    var tt = toastText();
    rec('L-toast', tt.indexOf('DONE: ' + n + ' rows set to ' + dLong(dIso(1)) + '.') >= 0 && dServer(K[3]) === dIso(1) && !!dCell(K[3]) && dCell(K[3]).textContent.trim() === dIso(1), tt);
    var undo = document.querySelector('#action_overlay .pnb-field-anyway');
    if (undo) clickEl(undo);
    await until(function () { return bulkPosts().length > b0 + 1; }, 3000);
    await sleep(300);
    var up = bulkPosts()[b0 + 1];
    rec('L-undo', !!up && up.values[K[3]] === dIso(-3) && up.values[K[5]] === dIso(2) && up.values[K[1]] === null && dServer(K[3]) === dIso(-3) && dServer(K[1]) === null,
        up ? JSON.stringify({ k3: up.values[K[3]], k5: up.values[K[5]], k1: up.values[K[1]] }) : 'no undo post');
    // Pick a date... for every row: the box names the rows, a phrase is fixed, the save asks first
    await openBulk();
    var a0 = asked.length, b1 = bulkPosts().length;
    if (subItem('Pick a date…')) clickEl(subItem('Pick a date…'));
    await until(function () { return !!box(); }, 3000);
    await sleep(100);
    var lbl = box() ? box().querySelector('#pnbDateBoxLbl').textContent : '', says0 = boxSays();
    if (boxIn()) { typeBox('TODAY+14'); await sleep(50); keyEl(boxIn(), 'Enter'); }
    await until(function () { return bulkPosts().length > b1; }, 3000);
    await sleep(300);
    var bx = bulkPosts()[b1], bxk = bx ? Object.keys(bx.values) : [];
    rec('L-box', lbl === 'Due for ' + n + ' rows' && says0 === 'Empty: Save clears Due on these ' + n + ' rows.' && !box()
        && asked.length === a0 + 1 && asked[a0].indexOf('Set Due to ' + dLong(dIso(14)) + ' on ' + n + ' rows?') === 0
        && !!bx && bxk.length === n && bxk.every(function (k) { return bx.values[k] === dIso(14); }), JSON.stringify([lbl, says0, asked.slice(a0), bx ? bxk.length : 'no post']));
    // the same day again: nothing to change, nothing asked (the toasts so far closed first: three show at once)
    Array.prototype.forEach.call(document.querySelectorAll('#action_overlay .pnb-toast-x'), function (x) { clickEl(x); });
    await sleep(400);
    await openBulk();
    var a1 = asked.length, b2 = bulkPosts().length;
    if (subItem('Pick a date…')) clickEl(subItem('Pick a date…'));
    await until(function () { return !!box(); }, 3000);
    if (boxIn()) { typeBox(dIso(14)); await sleep(50); keyEl(boxIn(), 'Enter'); }
    await until(function () { return /already have/.test(toastText()); }, 3000);
    rec('L-already', asked.length === a1 && bulkPosts().length === b2 && toastText().indexOf('All ' + n + ' rows already have Due ' + dLong(dIso(14)) + '.') >= 0, toastText() + ' | asked ' + (asked.length - a1));
    await openBulk();
    var a2 = asked.length, b3 = bulkPosts().length;
    if (subItem('Clear')) clickEl(subItem('Clear'));
    await until(function () { return bulkPosts().length > b3; }, 3000);
    await sleep(300);
    var cp = bulkPosts()[b3], cpk = cp ? Object.keys(cp.values) : [];
    rec('L-clear', asked.length === a2 + 1 && asked[a2].indexOf('Clear Due on ' + n + ' rows?') === 0 && !!cp && cpk.length === n && cpk.every(function (k) { return cp.values[k] === null; })
        && !!dCell(K[3]) && dCell(K[3]).classList.contains('is-empty'), JSON.stringify([asked.slice(a2), cp ? cpk.length : 'no post']));
    closeMenu();
  };
  // Grouped by Due:ym (Year > Month): the periods a day allows, a band per month in order, a row moving band
  S.datebands = async function () {
    var gv = (window.Penumbra.headerMenu.groupVariants('Due') || []).map(function (v) { return v.token; });
    var bv = (window._penumbraSearchAPI.getBucketVariants('Due') || []).map(function (v) { return v.sx; });
    rec('M-variants', JSON.stringify(gv) === JSON.stringify(['Due:year', 'Due:fy', 'Due:yq', 'Due:fyq', 'Due:ym', 'Due:quarter', 'Due:fquarter', 'Due:month', 'Due:monthnum', 'Due:dow'])
        && bv.indexOf(':ym') >= 0 && bv.indexOf(':year') >= 0 && bv.indexOf(':hour') < 0, JSON.stringify([gv, bv]));
    await until(function () { return bandNames().length >= 3; }, 5000);
    var names = bandNames(), want = [];
    [dIso(-3), dIso(2), dIso(9)].forEach(function (d) { if (want.indexOf(mon(d)) < 0) want.push(mon(d)); });
    var at = want.map(function (m) { return names.indexOf(m); });
    rec('M-bands', at.every(function (x, i) { return x >= 0 && (i === 0 || x > at[i - 1]); }) && names.indexOf('(not a date)') >= 0 && names[names.length - 1] === '[Blank]'
        && names.length === want.length + 2, JSON.stringify([names, want]));
    rec('M-rows', bandRowIdx(mon(dIso(-3))).indexOf(2) >= 0 && bandRowIdx(mon(dIso(9))).indexOf(6) >= 0 && bandRowIdx('(not a date)').indexOf(9) >= 0
        && bandRowIdx('[Blank]').indexOf(0) >= 0, JSON.stringify([bandRowIdx(mon(dIso(-3))), bandRowIdx(mon(dIso(9))), bandRowIdx('(not a date)')]));
    // K1 (no day) set to a day 40 days on: its month's band, a moment later
    var far = dIso(40);
    window.Penumbra.fields.setField(K[1], 'due', far);
    await until(function () { return bandRowIdx(mon(far)).indexOf(0) >= 0; }, 5000);
    rec('M-moves', bandRowIdx(mon(far)).indexOf(0) >= 0 && bandRowIdx('[Blank]').indexOf(0) < 0, JSON.stringify(bandNames()));
  };
  // Due:ym as a second level (PROTOCOL TYPE, then the month): its bands are months
  S.datenest = async function () {
    var sel = '#groupedResultsContainer .group-wrapper[data-group-depth="1"]';
    await until(function () { return document.querySelectorAll(sel).length > 0; }, 5000);
    var names = [];
    Array.prototype.forEach.call(document.querySelectorAll(sel), function (w) {
      var n = w.querySelector(':scope > .group-header .group-name'), t = n ? n.textContent.trim() : '';
      if (names.indexOf(t) < 0) names.push(t);
    });
    var ok = [dIso(-3), dIso(2), dIso(9)].map(mon).concat(['(not a date)', '[Blank]']);
    rec('N-nested', names.length > 1 && names.indexOf(mon(dIso(-3))) >= 0 && names.indexOf('[Blank]') >= 0 && names.every(function (t) { return ok.indexOf(t) >= 0; }), JSON.stringify(names));
  };
  // A card's pill and field are the cell's button; the card's menu has Due >
  S.datecards = async function () {
    var C = window.Penumbra.cards, PS = DSENT.toUpperCase();
    if (!C) { rec('DC-pill', false, 'no card view in the page'); return; }
    // The harness writes the card view in with document.write, so the journal's first answer can land before
    // penumbra_fields.js runs (index.php's defer order rules that out): asked once more
    if (!window.Penumbra.fields.loaded()) {
      window.Penumbra.journalHost.reload({ quiet: true });
      await until(function () { return window.Penumbra.fields.loaded(); }, 5000);
      await sleep(300);
    }
    C.setReport({ title: 'PROTOCOL NO.', pill: PS, fields: [PS, 'PROTOCOL TYPE'] });
    C.set('cards');
    await until(function () { return document.querySelectorAll('#pnbCardsHost .pnb-card').length > 0; }, 6000);
    await sleep(300);
    function cardOf(rk) {
      var b = document.querySelector('#pnbCardsHost .pnb-card-pill .journal-field-cell[data-toggle-key="due"][data-row-key="' + CSS.escape(rk) + '"]');
      return b ? b.closest('.pnb-card') : null;
    }
    function pillOf(rk) { var c = cardOf(rk); return c ? c.querySelector('.pnb-card-pill.has-field > .journal-field-cell') : null; }
    var p1 = pillOf(K[1]), p3 = pillOf(K[3]), after = p1 ? getComputedStyle(p1, '::after').content : '';
    rec('DC-pill', !!p1 && p1.classList.contains('is-empty') && after.indexOf('+ Due') >= 0 && !!p3 && p3.textContent.trim() === dIso(-3),
        (p1 ? p1.outerHTML.slice(0, 160) : 'no pill') + ' | ' + after + ' | ' + (p3 ? p3.textContent : 'no K3 pill'));
    if (!p1) return;
    clickEl(p1);
    await until(function () { return !!menuItem('Tomorrow'); }, 3000);
    var labs = menuLabels(), n0 = posts();
    if (menuItem('Tomorrow')) clickEl(menuItem('Tomorrow'));
    await until(function () { return posts() > n0; }, 3000);
    await sleep(500);
    var post = lastPost(), p1b = pillOf(K[1]), c1 = cardOf(K[1]);
    var fb = c1 ? c1.querySelector('.pnb-card-fields dd .journal-field-cell') : null;
    rec('DC-pick', JSON.stringify(labs) === JSON.stringify(['Today', 'Tomorrow', 'In a week', 'Pick a date…', 'Clear']) && !!post && post.row_key === K[1] && post.value === dIso(1)
        && !!p1b && p1b.textContent.trim() === dIso(1) && !!fb && fb.textContent.trim() === dIso(1), JSON.stringify([labs, post, p1b ? p1b.textContent : null, fb ? fb.textContent : null]));
    c1.scrollIntoView({ block: 'center' });
    await sleep(250);
    rclick(c1);
    await until(function () { return !!actItem('field-due'); }, 3000);
    var di = actItem('field-due');
    if (di) { clickEl(di); await until(function () { return !!subItem('Pick a date…'); }, 3000); }
    if (subItem('Pick a date…')) clickEl(subItem('Pick a date…'));
    await until(function () { return !!box(); }, 3000);
    await sleep(100);
    // the box sits at the card's own button (the table's cell is laid out of sight), and Escape gives it the focus back
    var r = box() ? box().getBoundingClientRect() : null, v = boxIn() ? boxIn().value : null, pb = pillOf(K[1]), pr = pb ? pb.getBoundingClientRect() : null;
    var atPill = !!r && !!pr && Math.abs(r.left - Math.max(8, Math.min(pr.left, window.innerWidth - r.width - 8))) < 2
        && (Math.abs(r.top - (pr.bottom + 4)) < 2 || Math.abs(r.bottom - (pr.top - 4)) < 2);
    if (boxIn()) keyEl(boxIn(), 'Escape');
    await sleep(150);
    rec('DC-menu', !!di && itemLabel(di) === 'Due' && v === dIso(1) && atPill && !box() && document.activeElement === pillOf(K[1]),
        JSON.stringify([di ? itemLabel(di) : null, v, r && [r.left, r.top, r.bottom], pr && [pr.left, pr.top, pr.bottom], !!box(), document.activeElement && document.activeElement.className]));
  };

  // ---- text columns (2026-12-19, TEXT_LOOKUP_SPEC.md part A) ------------------------------------------------------------
  // The fixture's "Next step" (once "Todo"): K3 and K23 "Call the PI" (lee, kim), K7 an accented text (pat), K10 a text
  // with markup in it (odd); every other row empty. A cell's click opens the text box at once (TL12); a row's menu has
  // Edit... and Clear, the heading's bulk set Set... and Clear.
  var XSENT = '__JOURNAL_FIELD__nextstep', CALL = 'Call the PI', RESUME = 'R\u00e9sum\u00e9 review with the dean', MARK = 'Wait for the <b>sponsor</b> & reply';
  var ELL = '\u2026', LQ = '\u201C', RQ = '\u201D';
  function xCell(rk, scope) {
    var bs = (scope || document).querySelectorAll('.journal-field-cell[data-toggle-key="nextstep"]');
    for (var i = 0; i < bs.length; i++) if (bs[i].getAttribute('data-row-key') === rk && bs[i].getClientRects().length) return bs[i];
    return null;
  }
  function xText(el) { if (!el) return null; var v = el.querySelector('.pnb-text-val'); return v ? v.textContent : el.textContent.trim(); }
  function xServer(rk) { var m = (window.__J.fields || {}).nextstep || {}; return m[rk] ? m[rk].v : null; }
  function xHead() { return document.querySelector('#tableHeader th[data-column="' + XSENT + '"]'); }
  function xBox() { return document.getElementById('pnbTextBox'); }
  function xIn() { return document.getElementById('pnbTextBoxIn'); }
  function xSays() { var s = document.getElementById('pnbTextBoxSays'); return s ? s.textContent : ''; }
  function xType(v) { var i = xIn(); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }
  var KC = { Enter: 13, Escape: 27, ArrowDown: 40, ArrowUp: 38, Tab: 9 };
  function xKey(key, el, extra) { var o = { keyCode: KC[key] || 0, which: KC[key] || 0 }; for (var k in (extra || {})) o[k] = extra[k]; keyEl(el || xIn(), key, o); }
  function xList() {   // the box's suggestions as shown, or null when the list is closed
    var u = xBox() ? xBox().querySelector('ul.ui-autocomplete') : null;
    if (!u || !u.getClientRects().length || getComputedStyle(u).display === 'none') return null;
    return Array.prototype.map.call(u.querySelectorAll('li.ui-menu-item'), function (li) { return li.textContent; });
  }
  function xToastsX() { Array.prototype.forEach.call(document.querySelectorAll('#action_overlay .pnb-toast-x'), function (x) { clickEl(x); }); }
  function xRowTd(rk) {
    var tr = xCell(rk).closest('tr'), td = null;
    Array.prototype.forEach.call(tr.cells, function (c) { var d = c.getAttribute('data-column') || ''; if (!td && d && d !== '#' && d.indexOf('__JOURNAL') !== 0) td = c; });
    return td;
  }
  // where placeDateBox puts a box of r's size at the anchor's rect ar: under it (over it near the bottom), in the window
  function boxAt(r, ar) {
    if (!r || !ar) return false;
    var vw = window.innerWidth, vh = window.innerHeight, left = ar.left, top = ar.bottom + 4;
    if (top + r.height > vh - 8) top = ar.top - r.height - 4;
    left = Math.max(8, Math.min(left, vw - r.width - 8)); top = Math.max(8, Math.min(top, vh - r.height - 8));
    return Math.abs(r.left - left) < 2 && Math.abs(r.top - top) < 2;
  }
  function rectOf(el) { var r = el ? el.getBoundingClientRect() : null; return r ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : null; }
  function srt(a) { return a.slice().sort(function (x, y) { return x - y; }); }
  // The column, its cells, what main.js's readers get; a click opens the box (no menu); the save, a same-text save, the
  // row menu's Edit... and Clear, the heading's bulk item; hover history quotes the texts.
  S.text = async function () {
    var SEP = (window.Penumbra.journalHost || {}).KEY_SEP || '\u241F';
    var th = xHead();
    rec('TX-head', !!th && th.textContent.replace(/[\u25B2\u25BC]/g, '').trim() === 'Next step' && /^Next step \(shared text column\)/.test(th.getAttribute('title') || '')
        && th.classList.contains('journal-field-col'), th ? th.outerHTML.slice(0, 240) : 'no head');
    var bad = [], n = 0;
    flatRows().forEach(function (tr) {
      var idx = rowIndexOf(tr), rk = keyOf(idx), tds = tr.querySelectorAll(':scope > td[data-column="' + XSENT + '"]');
      if (tds.length !== 1) { bad.push('row ' + (idx + 1) + ': ' + tds.length + ' cells'); return; }
      var b = tds[0].querySelector('.journal-field-cell'), want = xServer(rk) || '';
      if (!b || b.getAttribute('data-row-key') !== rk || !b.classList.contains('is-text')) bad.push('row ' + (idx + 1) + ': cell');
      else if (xText(b) !== want) bad.push('row ' + (idx + 1) + ': "' + xText(b) + '" want "' + want + '"');
      if ((tds[0].getAttribute('data-field-value') || '') !== want) bad.push('row ' + (idx + 1) + ': data-field-value');
      n++;
    });
    var c3 = xCell(K[3]), c1 = xCell(K[1]), al3 = c3 ? c3.getAttribute('aria-label') || '' : '', after = c1 ? getComputedStyle(c1, '::after').content : '';
    rec('TX-cells', !bad.length && n === 36 && /^Next step, row .*: Call the PI, set by lee on .+\. Press Enter to change it\.$/.test(al3) && c3.getAttribute('aria-haspopup') === 'dialog'
        && !!c1 && c1.classList.contains('is-empty') && after.indexOf('Add text') >= 0, (bad.slice(0, 5).join('; ') || n + ' rows') + ' | ' + al3 + ' | ' + after);
    // on paper the whole text, wrapped: a print rule after the cell's one-line cut undoes it (no box opens on paper)
    var cutAt = -1, prnAt = -1, prn = null, at = 0;
    for (var si = 0; si < document.styleSheets.length; si++) {
      var rs; try { rs = document.styleSheets[si].cssRules; } catch (eS) { continue; }
      for (var ri = 0; ri < rs.length; ri++, at++) {
        var r = rs[ri];
        if (r.selectorText === '.journal-field-cell.is-text > .pnb-text-val') cutAt = at;
        if (r.media && /\bprint\b/.test(r.media.mediaText)) for (var qi = 0; qi < r.cssRules.length; qi++) {
          if (r.cssRules[qi].selectorText === '.journal-field-cell.is-text > .pnb-text-val') { prn = r.cssRules[qi].style; prnAt = at; }
        }
      }
    }
    rec('TX-print', cutAt >= 0 && prnAt > cutAt && !!prn && prn.whiteSpace === 'normal' && prn.overflow === 'visible' && prn.textOverflow === 'clip',
        JSON.stringify([cutAt, prnAt, prn ? [prn.whiteSpace, prn.overflow, prn.textOverflow] : null]));
    var c10 = xCell(K10);
    rec('TX-safe', !!c10 && xText(c10) === MARK && !c10.querySelector('b') && c10.getAttribute('data-field-value') === MARK, c10 ? c10.innerHTML.slice(0, 200) : 'no K10 cell');
    var F = window.Penumbra.fields, vals = F.valuesFor('Next step');
    rec('TX-resolver', F.labelOf('nextstep', K[3]) === CALL && F.labelOf('nextstep', K[1]) === '' && F.optionOrder('Next step') === null && F.mapWant('nextstep') === null
        && JSON.stringify(vals) === JSON.stringify([CALL, RESUME, MARK]) && JSON.stringify(F.valuesFor('Todo')) === JSON.stringify(vals) && JSON.stringify(F.valuesFor(XSENT)) === JSON.stringify(vals)
        && !F.isDateCol('Next step') && F.typeOf('nextstep') === 'text' && F.typeOf('status') === 'pick',
        JSON.stringify([F.labelOf('nextstep', K[3]), F.optionOrder('Next step'), vals, F.valuesFor('Todo'), F.typeOf('nextstep')]));
    var hk = JR._pnbHlKind;
    rec('TX-hlkind', !!hk && hk('Next step') === 'text' && hk(XSENT) === 'text', hk ? [hk('Next step'), hk(XSENT)].join(',') : 'not hooked');
    // hover / focus history: the texts quoted, as they were
    c3.focus();
    await until(function () { var p = document.getElementById('pnbFieldHistPop'); return p && p.style.display !== 'none' && /Email the dept/.test(p.textContent); }, 3000);
    var hp = document.getElementById('pnbFieldHistPop'), ht = hp ? hp.textContent : '';
    rec('TX-hist', /^Call the PI, set by lee on /.test(ht) && ht.indexOf('not set to ' + LQ + 'Email the dept' + RQ) >= 0 && ht.indexOf(LQ + 'Email the dept' + RQ + ' to ' + LQ + CALL + RQ) >= 0
        && (window.__ajaxLog || []).some(function (u) { return /action=field_history/.test(u) && /toggle_key=nextstep/.test(u); }), ht.slice(0, 260));
    // a click: the box at once, no menu
    var n0 = posts();
    clickEl(c1);
    await until(function () { return !!xBox(); }, 3000);
    await sleep(100);
    var lbl = xBox() ? xBox().querySelector('#pnbTextBoxLbl').textContent : '';
    rec('TX-click', !!xBox() && !menuEl() && document.activeElement === xIn() && xIn().value === '' && xSays() === 'Empty: Save clears Next step on this row.'
        && lbl === 'Next step for row ' + K[1].split(SEP).join(' \u00B7 ') && xCell(K[1]).getAttribute('aria-expanded') === 'true' && xBox().getAttribute('role') === 'dialog'
        && xIn().getAttribute('maxlength') === '500' && (!hp || hp.style.display === 'none') && boxAt(xBox().getBoundingClientRect(), xCell(K[1]).getBoundingClientRect()),
        JSON.stringify([lbl, xSays(), !!menuEl(), document.activeElement && (document.activeElement.id || document.activeElement.className), rectOf(xBox()), rectOf(xCell(K[1]))]));
    if (!xBox()) return;
    xType('Email the sponsor'); await sleep(50);
    xKey('Enter');
    await until(function () { return posts() > n0; }, 3000); await sleep(300);
    var p = lastPost(); c1 = xCell(K[1]);
    rec('TX-save', !!p && p.toggle_key === 'nextstep' && p.row_key === K[1] && p.value === 'Email the sponsor' && p.prev === null && xServer(K[1]) === 'Email the sponsor'
        && !xBox() && document.activeElement === c1 && xText(c1) === 'Email the sponsor' && !c1.classList.contains('is-empty') && c1.getAttribute('aria-expanded') === 'false'
        && window._penumbraFieldState.nextstep[K[1]].v === 'Email the sponsor',
        JSON.stringify(p) + ' | active ' + (document.activeElement && document.activeElement.className));
    // Save with the row's own text (all of it selected when the box opens): nothing sent
    var n1 = posts();
    clickEl(xCell(K[3]));
    await until(function () { return !!xBox(); }, 3000);
    var v3 = xIn() ? xIn().value : null, selAll = !!xIn() && xIn().selectionStart === 0 && xIn().selectionEnd === CALL.length;
    if (xBox()) clickEl(xBox().querySelector('.pnb-textbox-save'));
    await sleep(300);
    rec('TX-same', v3 === CALL && selAll && !xBox() && posts() === n1, JSON.stringify([v3, selAll, !!xBox(), posts() - n1]));
    // a row's right-click: Next step > Edit... opens the box at the row's cell; Escape gives the cell the focus back
    closeMenu(); await sleep(100);
    rclick(xRowTd(K[3]));
    await until(function () { return !!actItem('field-nextstep'); }, 3000);
    var ei = actItem('field-nextstep');
    if (ei) { clickEl(ei); await until(function () { return !!subItem('Edit' + ELL); }, 3000); }
    var sl = subLabels(), ed = subItem('Edit' + ELL), note = ed && ed.querySelector('.pnb-hm-note') ? ed.querySelector('.pnb-hm-note').textContent : '';
    if (ed) clickEl(ed);
    await until(function () { return !!xBox(); }, 3000);
    await sleep(100);
    var ev = xIn() ? xIn().value : null, atCell = xBox() ? boxAt(xBox().getBoundingClientRect(), xCell(K[3]).getBoundingClientRect()) : false, focusIn = document.activeElement === xIn();
    if (xIn()) xKey('Escape');
    await sleep(150);
    rec('TX-edit', !!ei && itemLabel(ei) === 'Next step' && JSON.stringify(sl) === JSON.stringify(['Edit' + ELL, 'Clear']) && note === CALL && ev === CALL && atCell && focusIn
        && !xBox() && document.activeElement === xCell(K[3]) && posts() === n1,
        JSON.stringify([ei ? itemLabel(ei) : null, sl, note, ev, atCell, focusIn, !!xBox(), document.activeElement && document.activeElement.className]));
    // ... and Clear clears the row
    closeMenu(); await sleep(100);
    rclick(xRowTd(K[5]));
    await until(function () { return !!actItem('field-nextstep'); }, 3000);
    var ri = actItem('field-nextstep');
    if (ri) { clickEl(ri); await until(function () { return !!subItem('Clear'); }, 3000); }
    var rn0 = posts();
    if (subItem('Clear')) clickEl(subItem('Clear'));
    await until(function () { return posts() > rn0; }, 3000); await sleep(250);
    var rp = lastPost();
    rec('TX-rowmenu', !!rp && rp.toggle_key === 'nextstep' && rp.row_key === K[5] && rp.value === null && rp.prev === CALL && !!xCell(K[5]) && xCell(K[5]).classList.contains('is-empty') && xServer(K[5]) === null,
        JSON.stringify(rp));
    closeMenu();
    var hi = F.headerItem(xHead());
    rec('TX-headbulk', !!hi && hi.act === 'fieldBulk' && hi.label === 'Set Next step for ' + keptRows().length + ' shown rows' && !hi.disabled, JSON.stringify(hi));
  };
  // The box: what it says as the text grows, the caps (characters and bytes), the column's texts suggested (starts with
  // first, accents and case ignored, 8 at most) and taken with the keys, Escape twice, a paste of lines, Clear, Cancel, a
  // click elsewhere, the focus kept inside, someone else's change since the page loaded.
  S.textbox = async function () {
    var F = window.Penumbra.fields, I = F._internals || {};
    clickEl(xCell(K[3]));
    await until(function () { return !!xBox(); }, 3000);
    await sleep(100);
    var clr = xBox() ? xBox().querySelector('.pnb-textbox-clear') : null;
    rec('TB-opens', !!xBox() && xIn().value === CALL && xIn().selectionStart === 0 && xIn().selectionEnd === CALL.length && xSays() === CALL.length + ' of 500 characters'
        && !!clr && !clr.disabled && !!document.querySelector('#pnbTextBox label[for="pnbTextBoxIn"]') && xBox().getAttribute('aria-labelledby') === 'pnbTextBoxLbl'
        && xIn().getAttribute('aria-describedby') === 'pnbTextBoxSays', JSON.stringify([xIn() && xIn().value, xSays(), clr && clr.disabled]));
    if (!xBox()) return;
    var saveB = xBox().querySelector('.pnb-textbox-save'), n0 = posts();
    xType(new Array(501).join('x')); await sleep(30);   // 500 characters: the most it holds
    var s500 = xSays(), ok500 = !saveB.disabled;
    xType(new Array(502).join('x')); await sleep(30);   // 501: a script (or a paste the box let through) passes maxlength
    var s501 = xSays();
    xKey('Enter'); await sleep(200);
    rec('TB-count', s500 === '500 of 500 characters' && ok500 && s501 === 'Too long to save: 501 characters, and Next step holds at most 500.' && saveB.disabled
        && document.getElementById('pnbTextBoxSays').classList.contains('is-bad') && !!xBox() && posts() === n0, JSON.stringify([s500, s501, saveB.disabled, posts() - n0]));
    xType(new Array(401).join('\u20AC')); await sleep(30);   // 400 euro signs: 400 characters, 1,200 bytes
    var sB = xSays();
    xKey('Enter'); await sleep(200);
    rec('TB-bytes', sB === 'Too long to save: 1,200 bytes, and a value holds at most 1,000 (some characters take 2 to 4).' && saveB.disabled && !!xBox() && posts() === n0, sB);
    // suggestions from the first character: those that start with it, then those that hold it, each most used first
    xType('w');
    await until(function () { return !!xList(); }, 2000); await sleep(50);
    var lw = xList();
    rec('TB-order', JSON.stringify(lw) === JSON.stringify([MARK, RESUME]) && !saveB.disabled && xSays() === '1 of 500 characters', JSON.stringify([lw, xSays()]));
    xType('RESUME');
    await until(function () { var l = xList(); return !!l && l[0] === RESUME; }, 2000); await sleep(50);
    var lr = xList();
    rec('TB-fold', JSON.stringify(lr) === JSON.stringify([RESUME]), JSON.stringify(lr));
    xType('wait');
    await until(function () { var l = xList(); return !!l && l.length === 1 && l[0] === MARK; }, 2000); await sleep(50);
    var ul = xBox().querySelector('ul.ui-autocomplete');
    rec('TB-suggest', JSON.stringify(xList()) === JSON.stringify([MARK]) && !!ul && !ul.querySelector('b') && ul.parentNode === xBox(), ul ? ul.innerHTML.slice(0, 200) : 'no list');
    var many = [];
    for (var i = 0; i < 12; i++) many.push({ v: (i % 2 ? 'x' : '') + 'abc ' + i, n: 12 - i });
    var s8 = I.textSuggest ? I.textSuggest('nextstep', ' ABC ', many) : null;
    rec('TB-eight', !!s8 && JSON.stringify(s8) === JSON.stringify(['abc 0', 'abc 2', 'abc 4', 'abc 6', 'abc 8', 'abc 10', 'xabc 1', 'xabc 3'])
        && I.textSuggest('nextstep', '  ', many).length === 0 && I.textSuggest('nextstep', 'zzz', many).length === 0, JSON.stringify(s8));
    // Down reaches the suggestion, Enter takes it (and saves nothing), Enter again saves it
    xKey('ArrowDown'); await sleep(80);
    var reached = xIn().value;
    xKey('Enter'); await sleep(150);
    var took = { open: !!xBox(), list: xList(), v: xIn() ? xIn().value : null, sent: posts() - n0 };
    if (xIn()) xKey('Enter');
    await until(function () { return posts() > n0; }, 3000); await sleep(300);
    var pp = lastPost();
    rec('TB-pick', reached === MARK && took.open && !took.list && took.v === MARK && took.sent === 0
        && !!pp && pp.row_key === K[3] && pp.value === MARK && pp.prev === CALL && !xBox() && xText(xCell(K[3])) === MARK, JSON.stringify([reached, took, pp]));
    // Escape closes the list first (what was typed comes back), the box second; nothing is sent
    var n1 = posts();
    clickEl(xCell(K[5]));
    await until(function () { return !!xBox(); }, 3000);
    xType('ca');
    await until(function () { return !!xList(); }, 2000); await sleep(50);
    xKey('ArrowDown'); await sleep(80);
    var dv = xIn().value;
    xKey('Escape'); await sleep(120);
    var e1 = { open: !!xBox(), list: xList(), v: xIn() ? xIn().value : null };
    if (xIn()) xKey('Escape');
    await sleep(150);
    rec('TB-escape', dv === CALL && e1.open && !e1.list && e1.v === 'ca' && !xBox() && posts() === n1 && document.activeElement === xCell(K[5]),
        JSON.stringify([dv, e1, !!xBox(), posts() - n1, document.activeElement && document.activeElement.className]));
    // an input method's Enter (isComposing; Safari: keyCode 229 with key 'Enter') ends its word and saves nothing; its
    // Escape drops the word and leaves the box open; the page's own Escape never hears it
    var nI = posts(), pageEsc = 0, onEsc = function (ev) { if (ev.key === 'Escape') pageEsc++; };
    document.addEventListener('keydown', onEsc);
    clickEl(xCell(K[5]));
    await until(function () { return !!xBox(); }, 3000);
    xType('\u5BA1\u67E5');   // two CJK characters, as an IME leaves them
    xKey('Enter', null, { isComposing: true }); await sleep(150);
    var i1 = { open: !!xBox(), sent: posts() - nI };
    if (xIn()) keyEl(xIn(), 'Enter', { keyCode: 229, which: 229 });   // (a box the first Enter closed: TB-ime alone goes red)
    await sleep(150);
    var i2 = { open: !!xBox(), sent: posts() - nI };
    if (xIn()) xKey('Escape', null, { isComposing: true });
    await sleep(150);
    var i3 = { open: !!xBox(), v: xIn() ? xIn().value : null, page: pageEsc };
    if (xIn()) xKey('Escape');
    await sleep(150);
    document.removeEventListener('keydown', onEsc);
    rec('TB-ime', i1.open && i1.sent === 0 && i2.open && i2.sent === 0 && i3.open && i3.v === '\u5BA1\u67E5' && i3.page === 0 && !xBox() && posts() === nI,
        JSON.stringify([i1, i2, i3, !!xBox(), posts() - nI]));
    // a paste of lines is one line; one line is left to the browser; the ends are trimmed when saved
    var n2 = posts();
    clickEl(xCell(K[1]));
    await until(function () { return !!xBox(); }, 3000);
    var dt = new DataTransfer(); dt.setData('text/plain', 'Line one\r\nLine\ttwo\u2028three');
    xIn().setSelectionRange(0, xIn().value.length);
    var pe = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    xIn().dispatchEvent(pe);
    await sleep(50);
    var pv = xIn().value, ps = xSays();
    var dt2 = new DataTransfer(); dt2.setData('text/plain', 'one line');
    var pe2 = new ClipboardEvent('paste', { clipboardData: dt2, bubbles: true, cancelable: true });
    xIn().dispatchEvent(pe2);
    rec('TB-paste', pe.defaultPrevented && pv === 'Line one Line two three' && ps === pv.length + ' of 500 characters' && !pe2.defaultPrevented, JSON.stringify([pv, ps, pe.defaultPrevented, pe2.defaultPrevented]));
    xType('   ' + pv + '  \u00A0'); await sleep(30);
    xKey('Enter');
    await until(function () { return posts() > n2; }, 3000); await sleep(250);
    var tp = lastPost();
    rec('TB-trim', !!tp && tp.row_key === K[1] && tp.value === 'Line one Line two three' && tp.prev === null && xText(xCell(K[1])) === 'Line one Line two three', JSON.stringify(tp));
    // Clear: the row's text goes; on an empty row the button is off
    var n3 = posts();
    clickEl(xCell(K[3]));
    await until(function () { return !!xBox(); }, 3000);
    clickEl(xBox().querySelector('.pnb-textbox-clear'));
    await until(function () { return posts() > n3; }, 3000); await sleep(250);
    var cp = lastPost();
    rec('TB-clear', !!cp && cp.row_key === K[3] && cp.value === null && cp.prev === MARK && !xBox() && xCell(K[3]).classList.contains('is-empty'), JSON.stringify(cp));
    clickEl(xCell(K[3]));
    await until(function () { return !!xBox(); }, 3000);
    var cb = xBox() ? xBox().querySelector('.pnb-textbox-clear') : null;
    rec('TB-clear-off', !!cb && cb.disabled && cb.getAttribute('title') === 'Nothing is set on this row.' && xSays() === 'Empty: Save clears Next step on this row.', cb ? cb.outerHTML : 'no box');
    // Cancel: nothing sent, the focus back on the cell
    var n4 = posts();
    if (xIn()) { xType('never saved'); await sleep(30); }
    if (xBox()) clickEl(xBox().querySelector('.pnb-textbox-cancel'));
    await sleep(150);
    rec('TB-cancel', !xBox() && posts() === n4 && document.activeElement === xCell(K[3]) && xCell(K[3]).classList.contains('is-empty'), 'active ' + (document.activeElement && document.activeElement.className));
    // a click elsewhere: Cancel
    clickEl(xCell(K[7]));
    await until(function () { return !!xBox(); }, 3000);
    if (xIn()) { xType('not this'); await sleep(30); }
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    await sleep(120);
    rec('TB-outside', !xBox() && posts() === n4 && xText(xCell(K[7])) === RESUME, xBox() ? 'still open' : 'closed');
    // Tab and Shift+Tab stay in the box
    clickEl(xCell(K[7]));
    await until(function () { return !!xBox(); }, 3000);
    var cancelB = xBox().querySelector('.pnb-textbox-cancel');
    cancelB.focus();
    xKey('Tab', cancelB); await sleep(30);
    var wrapped = document.activeElement === xIn();
    xKey('Tab', xIn(), { shiftKey: true }); await sleep(30);
    var back = document.activeElement === cancelB;
    xKey('Escape', document.activeElement); await sleep(150);
    rec('TB-tab', wrapped && back && !xBox(), JSON.stringify([wrapped, back, !!xBox()]));
    // someone else changed the row since the page loaded: not saved, theirs shown (quoted), "Use mine anyway" sends theirs as prev
    window.__J.fields.nextstep[K10] = { v: 'Waiting on the dean', by: 'pat', at: '2026-12-19 08:15:00' };
    var n5 = posts();
    clickEl(xCell(K10));
    await until(function () { return !!xBox(); }, 3000);
    xType('Send the draft'); await sleep(30);
    xKey('Enter');
    await until(function () { return posts() > n5; }, 3000); await sleep(300);
    var cf = lastPost(), any = [].slice.call(document.querySelectorAll('#action_overlay .pnb-field-anyway[data-run^="pnbFieldAnyway"]')).pop() || null;   // (sweepfix FU4) the conflict's own button, whatever it reads: an earlier save's Undo toast may show too
    rec('TB-conflict', !!cf && cf.prev === MARK && cf.value === 'Send the draft' && xServer(K10) === 'Waiting on the dean' && xText(xCell(K10)) === 'Waiting on the dean'
        && !!any && any.textContent === 'Use mine anyway' && toastText().indexOf('Next step' + onRow(K10) + ' was changed to ' + LQ + 'Waiting on the dean' + RQ + ' by pat') >= 0,
        toastText().slice(0, 300));
    if (any) clickEl(any);
    await until(function () { return posts() > n5 + 1; }, 3000); await sleep(300);
    var ca = lastPost();
    rec('TB-anyway', !!ca && ca.row_key === K10 && ca.prev === 'Waiting on the dean' && ca.value === 'Send the draft' && xServer(K10) === 'Send the draft' && xText(xCell(K10)) === 'Send the draft',
        JSON.stringify(ca));
  };
  // The heading's "Set Next step for N shown rows >": Set... (the box for every row, asked first) and Clear; Undo; the same
  // text again changes nothing; too long is refused in the box; markup in the text stays text.
  S.textbulk = async function () {
    var asked = [];
    window.confirm = function (m) { asked.push(m); return true; };
    var n = keptRows().length;
    async function openBulk() {
      closeMenu(); await sleep(100);
      rclick(xHead());
      await until(function () { return !!actItem('fieldBulk'); }, 3000);
      var it = actItem('fieldBulk');
      if (it) { clickEl(it); await until(function () { return !!subItem('Clear'); }, 3000); }
      return it;
    }
    async function setAll(text) {
      await openBulk();
      if (subItem('Set' + ELL)) clickEl(subItem('Set' + ELL));
      await until(function () { return !!xBox(); }, 3000);
      await sleep(80);
      var info = { lbl: xBox() ? xBox().querySelector('#pnbTextBoxLbl').textContent : '', says: xSays(), clear: !!xBox() && !xBox().querySelector('.pnb-textbox-clear').disabled, v: xIn() ? xIn().value : null };
      if (xIn() && text != null) { xType(text); await sleep(30); xKey('Enter'); }
      return info;
    }
    var it = await openBulk();
    rec('TU-item', !!it && itemLabel(it) === 'Set Next step for ' + n + ' shown rows' && it.getAttribute('aria-disabled') !== 'true', it ? itemLabel(it) : JSON.stringify(menuLabels()));
    if (!it) return;
    rec('TU-sub', JSON.stringify(subLabels()) === JSON.stringify(['Set' + ELL, 'Clear']), JSON.stringify(subLabels()));
    var b0 = bulkPosts().length;
    var info = await setAll('Follow up in January');
    await until(function () { return bulkPosts().length > b0; }, 3000); await sleep(300);
    rec('TU-box', info.lbl === 'Next step for ' + n + ' rows' && info.says === 'Empty: Save clears Next step on these ' + n + ' rows.' && info.clear && info.v === '' && !xBox(), JSON.stringify(info));
    var bp = bulkPosts()[b0], ks = bp ? Object.keys(bp.values) : [];
    rec('TU-confirm', asked.length === 1 && asked[0].indexOf('Set Next step to ' + LQ + 'Follow up in January' + RQ + ' on ' + n + ' rows?') === 0
        && asked[0].indexOf('This replaces values set by ') > 0 && ['lee', 'kim', 'pat', 'odd'].every(function (w) { return asked[0].indexOf(w) > 0; }), JSON.stringify(asked));
    rec('TU-post', !!bp && bp.toggle_key === 'nextstep' && ks.length === n && ks.every(function (k) { return bp.values[k] === 'Follow up in January'; })
        && JSON.stringify(bp.key_cols) === JSON.stringify(['PROTOCOL NO.', 'PROTOCOL TYPE']), bp ? ks.length + ' keys, ' + JSON.stringify(bp.values[K[1]]) : 'no post');
    await until(function () { return /DONE:/.test(toastText()); }, 3000);
    var tt = toastText();
    rec('TU-toast', tt.indexOf('DONE: ' + n + ' rows set to ' + LQ + 'Follow up in January' + RQ + '.') >= 0 && xServer(K[3]) === 'Follow up in January' && xText(xCell(K[3])) === 'Follow up in January', tt);
    var undo = document.querySelector('#action_overlay .pnb-field-anyway');
    if (undo) clickEl(undo);
    await until(function () { return bulkPosts().length > b0 + 1; }, 3000); await sleep(300);
    var up = bulkPosts()[b0 + 1];
    rec('TU-undo', !!up && up.values[K[3]] === CALL && up.values[K[5]] === CALL && up.values[K[7]] === RESUME && up.values[K10] === MARK && up.values[K[1]] === null
        && xServer(K[3]) === CALL && xServer(K[1]) === null && xText(xCell(K10)) === MARK && xCell(K[1]).classList.contains('is-empty'),
        up ? JSON.stringify({ k3: up.values[K[3]], k7: up.values[K[7]], k10: up.values[K10], k1: up.values[K[1]] }) : 'no undo post');
    // the same text twice: the second changes nothing and asks nothing (the toasts so far closed first)
    xToastsX(); await sleep(400);
    var a1 = asked.length, b2 = bulkPosts().length;
    await setAll('Same for all');
    await until(function () { return bulkPosts().length > b2; }, 3000); await sleep(300);
    xToastsX(); await sleep(400);
    var a2 = asked.length, b3 = bulkPosts().length;
    await setAll('Same for all');
    await until(function () { return /already have/.test(toastText()); }, 3000);
    rec('TU-already', a2 === a1 + 1 && asked.length === a2 && bulkPosts().length === b3
        && toastText().indexOf('All ' + n + ' rows already have Next step ' + LQ + 'Same for all' + RQ + '.') >= 0, toastText() + ' | asked ' + (asked.length - a2));
    // too long: refused in the box, nothing asked
    xToastsX(); await sleep(400);
    var a3 = asked.length, b4 = bulkPosts().length;
    await setAll(null);
    if (xIn()) { xType(new Array(502).join('y')); await sleep(30); xKey('Enter'); await sleep(200); }
    rec('TU-long', !!xBox() && xBox().querySelector('.pnb-textbox-save').disabled && /^Too long to save: 501 characters/.test(xSays()) && asked.length === a3 && bulkPosts().length === b4, xSays());
    if (xIn()) xKey('Escape');
    await sleep(150);
    // Clear, asked first
    var it2 = await openBulk(), a4 = asked.length, b5 = bulkPosts().length;
    if (it2 && subItem('Clear')) clickEl(subItem('Clear'));
    await until(function () { return bulkPosts().length > b5; }, 3000); await sleep(300);
    var cp = bulkPosts()[b5], cpk = cp ? Object.keys(cp.values) : [];
    rec('TU-clear', asked.length === a4 + 1 && asked[a4].indexOf('Clear Next step on ' + n + ' rows?') === 0 && !!cp && cpk.length === n && cpk.every(function (k) { return cp.values[k] === null; })
        && xCell(K[3]).classList.contains('is-empty'), JSON.stringify([asked.slice(a4), cp ? cpk.length : 'no post']));
    // markup in the text: the question, the toast and the cells write it as text
    xToastsX(); await sleep(400);
    var b6 = bulkPosts().length, SAFE = 'Ask <i>Bob</i> & co';
    await setAll(SAFE);
    await until(function () { return bulkPosts().length > b6 && /DONE:/.test(toastText()); }, 3000); await sleep(300);
    var asIs = Array.prototype.some.call(document.querySelectorAll('#action_overlay *, #resultsTable .journal-field-cell *'), function (e) { return e.tagName === 'I' && e.textContent === 'Bob'; });
    rec('TU-escape', toastText().indexOf('set to ' + LQ + SAFE + RQ) >= 0 && !asIs && asked[asked.length - 1].indexOf(LQ + SAFE + RQ) > 0 && xText(xCell(K[3])) === SAFE,
        toastText() + ' | element ' + asIs);
    closeMenu();
  };
  // The filters read the text: = (and an old name), contains (accents and case ignored), empty, !=; the builder's value
  // list is the texts rows hold; a sort on the column orders them A to Z.
  S.textfilter = async function () {
    var a = await search('Next step = "Call the PI"'), b = await search('Next step contains pi'), c = await search('Next step contains resume');
    var m = await search('Next step contains sponsor'), d = await search('Todo = "Call the PI"'), e = await search('Next step = empty'), f = await search('Next step != "Call the PI"');
    await search('');
    rec('TF-equals', JSON.stringify(srt(a)) === '[2,22]', JSON.stringify(a));
    rec('TF-contains', JSON.stringify(srt(b)) === '[2,22]', JSON.stringify(b));
    rec('TF-fold', JSON.stringify(c) === '[6]', JSON.stringify(c));
    rec('TF-markup', JSON.stringify(m) === '[9]', JSON.stringify(m));
    rec('TF-oldname', JSON.stringify(srt(d)) === '[2,22]', JSON.stringify(d));
    rec('TF-empty', e.length === FX.length - 4 && [2, 22, 6, 9].every(function (x) { return e.indexOf(x) < 0; }), e.length + ' rows');
    rec('TF-notequals', f.length === FX.length - 2 && f.indexOf(2) < 0 && f.indexOf(22) < 0 && f.indexOf(6) >= 0 && f.indexOf(0) >= 0, f.length + ' rows');
    var API = window._penumbraSearchAPI, vl = (API && API.getColumnAutocompleteValues) ? (API.getColumnAutocompleteValues('Next step') || []) : null;
    rec('TF-values', !!vl && JSON.stringify(vl.slice(0, 3)) === JSON.stringify([CALL, RESUME, MARK]), JSON.stringify(vl));
    clickEl(xHead());
    await sleep(600);
    var seq = flatRows().map(function (tr) { var cc = tr.querySelector('td[data-column="' + XSENT + '"] .journal-field-cell'); return cc ? xText(cc) : '?'; });
    var texts = seq.filter(function (t) { return t; });
    rec('TF-sort', JSON.stringify(texts) === JSON.stringify([CALL, CALL, RESUME, MARK]), JSON.stringify(seq.slice(0, 6)) + ' ... ' + JSON.stringify(seq.slice(-6)));
  };
  // Saved grouped by Next step: a band per text, [Blank] last, the band's name text; a row typed into moves band
  S.textgroup = async function () {
    await until(function () { return bandNames().length >= 4; }, 5000);
    var names = bandNames();
    rec('TG-bands', JSON.stringify(names) === JSON.stringify([CALL, RESUME, MARK, '[Blank]']), JSON.stringify(names));
    var gw = bandOf(MARK), gn = gw ? gw.querySelector(':scope > .group-header .group-name') : null;
    rec('TG-safe', !!gn && gn.textContent.trim() === MARK && !gn.querySelector('b'), gn ? gn.innerHTML.slice(0, 200) : 'no band');
    var blank = bandOf('[Blank]'), c1 = xCell(K[1], blank);
    if (!c1) { var hd = blank && blank.querySelector('.group-header'); if (hd) clickEl(hd); await sleep(300); c1 = xCell(K[1], bandOf('[Blank]')); }
    if (c1) {
      clickEl(c1);
      await until(function () { return !!xBox(); }, 3000);
      if (xIn()) { xType(CALL); await sleep(30); xKey('Enter'); }
    }
    await until(function () { return bandRowIdx(CALL).indexOf(0) >= 0; }, 5000);
    rec('TG-moves', !!c1 && bandRowIdx(CALL).indexOf(0) >= 0 && bandRowIdx('[Blank]').indexOf(0) < 0, JSON.stringify([!!c1, bandRowIdx(CALL), bandNames()]));
  };
  // The editor: the text column's row, + Add text (Next step 2), a rename keeps the old name, the save writes each type
  // as it is, the cleaner's caps and defaults, a text column no longer kept as unknown, remove and Undo, the cap.
  S.textsetup = async function () {
    if (window.Penumbra.syncJournalRowConfigUI) window.Penumbra.syncJournalRowConfigUI();
    await sleep(200);
    var lst = document.getElementById('journalFieldList'), addD = document.getElementById('journalAddDateBtn'), addT = document.getElementById('journalAddTextBtn');
    var tdf = lst ? lst.querySelector('.journal-field-def.is-text[data-key="nextstep"]') : null, kept = lst ? lst.querySelector('.journal-field-def.is-kept[data-kept-key="owner"]') : null;
    rec('TS-render', !!tdf && tdf.querySelector('.journal-field-def-type').textContent === 'Text' && tdf.querySelector('.journal-field-def-label').value === 'Next step'
        && /up to 500 characters/.test(tdf.querySelector('.journal-field-def-type').title) && !tdf.querySelector('.journal-field-opt') && !!kept && /multi column this page cannot edit/.test(kept.textContent)
        && !!addT && addT.previousElementSibling === addD && !addT.disabled && addT.textContent === 'Text',   // (2026-12-24, jopts) one of what + Add column offers
        (lst ? lst.textContent.replace(/\s+/g, ' ').slice(0, 300) : 'no list') + ' | button ' + (addT ? addT.outerHTML : 'none'));
    if (!addT) return;
    clickEl(addT);
    await until(function () { return (window._penumbraJournalFields || []).length === 3; }, 3000);
    await sleep(300);
    var f3 = (window._penumbraJournalFields || [])[2];
    rec('TS-add', !!f3 && f3.type === 'text' && f3.label === 'Next step 2' && !f3.options && f3.key !== 'nextstep' && f3.key !== 'owner'
        && !!document.querySelector('#tableHeader th[data-column="__JOURNAL_FIELD__' + (f3 && f3.key) + '"]') && /Added a text column called Next step 2/.test($('#journalFieldStatus').text()),
        JSON.stringify(f3) + ' | ' + $('#journalFieldStatus').text().slice(0, 160));
    if (!f3) return;
    var in3 = lst.querySelector('.journal-field-def[data-key="' + f3.key + '"] .journal-field-def-label');
    in3.value = 'Waiting on';
    $(in3).trigger('change');
    await sleep(200);
    f3 = window._penumbraJournalFields[2];
    rec('TS-rename', f3.type === 'text' && f3.label === 'Waiting on' && JSON.stringify(f3.oldLabels) === '["Next step 2"]' && !f3.options
        && !!document.querySelector('#tableHeader th[data-column="__JOURNAL_FIELD__' + f3.key + '"]'), JSON.stringify(f3));
    var cm = document.querySelector('.CodeMirror');
    if (cm && cm.CodeMirror) cm.CodeMirror.setValue('SELECT * FROM JR_FIXTURE'); else $('#sqlQuery').val('SELECT * FROM JR_FIXTURE');
    // the save keeps a def's last 10 old names (twelve renames): the text branch's own work, not the catch-all clone's
    var nsDef = (window._penumbraJournalFields || []).filter(function (fd) { return fd.key === 'nextstep'; })[0], nsOld = nsDef && nsDef.oldLabels;
    var twelve = ['Todo', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11'];
    if (nsDef) nsDef.oldLabels = twelve.slice();
    var st = JR.buildStateObject ? JR.buildStateObject() : null, jf = st && st.viewOptions && st.viewOptions.journalFields, byKey = {};
    if (nsDef) nsDef.oldLabels = nsOld;
    (jf || []).forEach(function (fd) { byKey[fd.key] = fd; });
    rec('TS-save', !!jf && jf.length === 4 && !!byKey.status && byKey.status.type === 'pick' && byKey.status.options.length === 4
        && JSON.stringify(byKey.nextstep) === JSON.stringify({ key: 'nextstep', type: 'text', label: 'Next step', oldLabels: twelve.slice(-10) })
        && JSON.stringify(byKey[f3.key]) === JSON.stringify({ key: f3.key, type: 'text', label: 'Waiting on', oldLabels: ['Next step 2'] })
        && JSON.stringify(byKey.owner) === JSON.stringify({ key: 'owner', type: 'multi', label: 'Owner', autofill: 'PEOPLE.NAME' }),
        String(JSON.stringify(jf)).slice(0, 600));
    var C = JR.penumbraCleanJournalFields, KP = JR.penumbraKeptJournalFields, many = [];
    for (var i = 1; i <= 5; i++) {
      many.push({ key: 'p' + i, type: 'pick', label: 'P' + i, options: [] });
      many.push({ key: 'd' + i, type: 'date', label: 'D' + i });
      many.push({ key: 't' + i, type: 'text', label: i === 1 ? '' : 'T' + i, options: [{ id: 'o1', label: 'x' }], oldLabels: i === 2 ? ['Old T2'] : undefined });
    }
    var cl = C ? C(many, []) : null, tx = cl ? cl.filter(function (fd) { return fd.type === 'text'; }) : [];
    rec('TS-caps', !!cl && tx.length === 4 && cl.filter(function (fd) { return fd.type === 'pick'; }).length === 4 && cl.filter(function (fd) { return fd.type === 'date'; }).length === 4
        && tx.every(function (fd) { return fd.label && !fd.options; }) && tx[0].key === 't1' && tx[0].label === 'Next step' && JSON.stringify(tx[1].oldLabels) === '["Old T2"]'
        && tx.map(function (fd) { return fd.key; }).join(',') === 't1,t2,t3,t4', cl ? JSON.stringify(tx) : 'not hooked');
    var kp = KP ? KP([{ key: 't', type: 'text', label: 'T' }, { key: 'a', type: 'multi', label: 'A' }, { key: 'nextstep', type: 'multi' }], [{ key: 'nextstep' }], []) : null;
    rec('TS-kept', !!kp && JSON.stringify(kp.map(function (fd) { return fd.key; })) === '["a"]', JSON.stringify(kp));
    clickEl(lst.querySelector('.journal-field-def[data-key="nextstep"] .journal-field-def-remove'));
    await until(function () { return !xHead(); }, 3000);
    var gone = !(window._penumbraJournalFields || []).some(function (fd) { return fd.key === 'nextstep'; }) && !xHead();
    var undo = document.querySelector('#journalFieldStatus .journal-field-undo');
    if (undo) clickEl(undo);
    await until(function () { return !!xCell(K[3]); }, 3000);
    var back = (window._penumbraJournalFields || []).filter(function (fd) { return fd.key === 'nextstep'; })[0];
    rec('TS-remove', gone && !!back && back.type === 'text' && JSON.stringify(back.oldLabels) === '["Todo"]' && !back.options && !!xCell(K[3]) && xText(xCell(K[3])) === CALL,
        JSON.stringify(back) + ' gone=' + gone);
    for (var k = 0; k < 3; k++) { var bt = document.getElementById('journalAddTextBtn'); if (bt && !bt.disabled) { clickEl(bt); await sleep(400); } }
    var tl = (window._penumbraJournalFields || []).filter(function (fd) { return fd.type === 'text'; }).map(function (fd) { return fd.label; });
    var bt2 = document.getElementById('journalAddTextBtn');
    // (an old name stays taken, so an old filter still means its column: Next step 2 was renamed, so 3 and 4 come next)
    rec('TS-cap-btn', JSON.stringify(tl) === JSON.stringify(['Next step', 'Waiting on', 'Next step 3', 'Next step 4']) && !!bt2 && bt2.disabled
        && !document.getElementById('journalAddDateBtn').disabled && !document.getElementById('journalAddFieldBtn').disabled, JSON.stringify(tl) + '; button ' + (bt2 && bt2.disabled ? 'off' : 'on'));
  };
  // Who / when on: "Next step set by" / "set on", as a date column's
  S.textwho = async function () {
    var heads = Array.prototype.map.call(document.querySelectorAll('#tableHeader th'), function (h) { return h.textContent.replace(/[\u25B2\u25BC]/g, '').trim(); });
    rec('TW-heads', heads.indexOf('Next step set by') >= 0 && heads.indexOf('Next step set on') >= 0 && heads.indexOf('Progress by') >= 0 && heads.indexOf('Next step by') < 0, JSON.stringify(heads));
    var r3 = flatRows()[2], by = r3.querySelector('td[data-column="__JOURNAL_BY__nextstep"]'), on = r3.querySelector('td[data-column="__JOURNAL_ON__nextstep"]');
    rec('TW-cells', !!by && by.textContent === 'lee' && !!on && on.textContent === '2026-12-18', (by ? by.textContent : 'no by') + ' / ' + (on ? on.textContent : 'no on'));
    var a = await search('Next step set by = lee'), b = await search('Next step set on = 2026-12-17');
    await search('');
    rec('TW-search', JSON.stringify(a) === '[2]' && JSON.stringify(srt(b)) === '[6,9]', JSON.stringify([a, b]));
    // a server snapshot's columns by the names the server gives them (snapjcols): "NEXT STEP SET BY", an old name's too
    var so = window.Penumbra.journalSnapOnlyCol, sn = so ? ['NEXT STEP', 'NEXT STEP SET BY', 'Next step set on', 'TODO SET BY', 'NEXT STEP SET BY_2', 'NEXT STEP BY', 'PROGRESS BY', 'PROGRESS SET BY'].map(so) : null;
    rec('TW-snap', !!sn && JSON.stringify(sn) === JSON.stringify([true, true, true, true, true, false, true, false]), JSON.stringify(sn));
  };
  // A card's pill is the cell's button: the box at once, at the pill; the card's menu has Next step > Edit... / Clear
  S.textcards = async function () {
    var C = window.Penumbra.cards, PS = XSENT.toUpperCase();
    if (!C) { rec('TC-pill', false, 'no card view in the page'); return; }
    if (!window.Penumbra.fields.loaded()) {   // see S.datecards
      window.Penumbra.journalHost.reload({ quiet: true });
      await until(function () { return window.Penumbra.fields.loaded(); }, 5000);
      await sleep(300);
    }
    C.setReport({ title: 'PROTOCOL NO.', pill: PS, fields: [PS, 'PROTOCOL TYPE'] });
    C.set('cards');
    await until(function () { return document.querySelectorAll('#pnbCardsHost .pnb-card').length > 0; }, 6000);
    await sleep(300);
    function cardOf(rk) {
      var b = document.querySelector('#pnbCardsHost .pnb-card-pill .journal-field-cell[data-toggle-key="nextstep"][data-row-key="' + CSS.escape(rk) + '"]');
      return b ? b.closest('.pnb-card') : null;
    }
    function pillOf(rk) { var c = cardOf(rk); return c ? c.querySelector('.pnb-card-pill.has-field > .journal-field-cell') : null; }
    var p1 = pillOf(K[1]), p3 = pillOf(K[3]), p10 = pillOf(K10), after = p1 ? getComputedStyle(p1, '::after').content : '';
    rec('TC-pill', !!p1 && p1.classList.contains('is-empty') && after.indexOf('+ Next step') >= 0 && !!p3 && xText(p3) === CALL && !!p10 && xText(p10) === MARK && !p10.querySelector('b'),
        (p1 ? p1.outerHTML.slice(0, 200) : 'no pill') + ' | ' + after + ' | ' + (p3 ? p3.textContent : 'no K3 pill'));
    if (!p1) return;
    p1.scrollIntoView({ block: 'center' });
    await sleep(250);
    p1 = pillOf(K[1]);
    var n0 = posts();
    clickEl(p1);
    await until(function () { return !!xBox(); }, 3000);
    await sleep(100);
    var atPill = xBox() ? boxAt(xBox().getBoundingClientRect(), p1.getBoundingClientRect()) : false, noMenu = !menuEl(), r1 = rectOf(xBox()), pr1 = rectOf(p1);
    if (xIn()) { xType('From the card'); await sleep(30); xKey('Enter'); }
    await until(function () { return posts() > n0; }, 3000); await sleep(500);
    var post = lastPost(), p1b = pillOf(K[1]), c1 = cardOf(K[1]), fb = c1 ? c1.querySelector('.pnb-card-fields dd .journal-field-cell') : null;
    rec('TC-box', atPill && noMenu && !!post && post.row_key === K[1] && post.value === 'From the card' && post.prev === null && !!p1b && xText(p1b) === 'From the card' && !!fb && xText(fb) === 'From the card',
        JSON.stringify([atPill, noMenu, r1, pr1, post, p1b ? p1b.textContent : null, fb ? fb.textContent : null]));
    if (!c1) return;
    c1.scrollIntoView({ block: 'center' });
    await sleep(250);
    rclick(c1);
    await until(function () { return !!actItem('field-nextstep'); }, 3000);
    var di = actItem('field-nextstep');
    if (di) { clickEl(di); await until(function () { return !!subItem('Edit' + ELL); }, 3000); }
    var sl = subLabels();
    if (subItem('Edit' + ELL)) clickEl(subItem('Edit' + ELL));
    await until(function () { return !!xBox(); }, 3000);
    await sleep(100);
    // the box sits at the card's own button (the table's cell is laid out of sight), and Escape gives it the focus back
    var v = xIn() ? xIn().value : null, pb = pillOf(K[1]), atPill2 = (xBox() && pb) ? boxAt(xBox().getBoundingClientRect(), pb.getBoundingClientRect()) : false, r2 = rectOf(xBox()), pr2 = rectOf(pb);
    if (xIn()) xKey('Escape');
    await sleep(150);
    rec('TC-menu', !!di && itemLabel(di) === 'Next step' && JSON.stringify(sl) === JSON.stringify(['Edit' + ELL, 'Clear']) && v === 'From the card' && atPill2 && !xBox() && document.activeElement === pillOf(K[1]),
        JSON.stringify([di ? itemLabel(di) : null, sl, v, atPill2, r2, pr2, !!xBox(), document.activeElement && document.activeElement.className]));
  };

  // ---- (2026-12-19, TEXT_LOOKUP_SPEC.md part B) lookup columns ---------------------------------------------------------
  // A "Reviewer" lookup column (once "Owner") looking up from the report's "PI Name" prompt, whose source has a value column:
  // a pick stores its ID, U+001F, its label. K3 Smith, Jane (001234, lee), K23 Smith, John (004321, kim) and K7 Smith, John
  // (009999, pat) - two people of one name - and K10 a label typed by hand with markup in it (odd). The fake
  // get_autofill_values.php (run.py) answers from six people; window.__LOOKUP_MODE gives its refusals, a slow answer, 60 rows.
  var LSENT = '__JOURNAL_FIELD__reviewer', US = '\u001f', JANE = 'Smith, Jane', JOHN = 'Smith, John', WHO = 'Dr. <b>Who</b> & co', WAY = 'Smithers, Waylon';
  var LSRC = "FACULTY.CONCAT(LNAME, ', ', FNAME):UNITY_ID", LK3 = 'Type at least 3 characters to search...';
  function lCell(rk, scope) {
    var bs = (scope || document).querySelectorAll('.journal-field-cell[data-toggle-key="reviewer"]');
    for (var i = 0; i < bs.length; i++) if (bs[i].getAttribute('data-row-key') === rk && bs[i].getClientRects().length) return bs[i];
    return null;
  }
  function lRowTd(rk) {
    var tr = lCell(rk).closest('tr'), td = null;
    Array.prototype.forEach.call(tr.cells, function (c) { var d = c.getAttribute('data-column') || ''; if (!td && d && d !== '#' && d.indexOf('__JOURNAL') !== 0) td = c; });
    return td;
  }
  function lServer(rk) { var m = (window.__J.fields || {}).reviewer || {}; return m[rk] ? m[rk].v : null; }
  function lHead() { return document.querySelector('#tableHeader th[data-column="' + LSENT + '"]'); }
  function lAsks() { return window.__J_LOOKUPS || []; }
  function lLast() { var a = lAsks(); return a.length ? a[a.length - 1] : null; }
  function lLabel(v) { v = String(v || ''); var i = v.indexOf(US); return i < 0 ? v : v.substring(i + 1); }
  function lBad() { var s = document.getElementById('pnbTextBoxSays'); return !!s && s.classList.contains('is-bad'); }
  function lSaveOff() { var b = xBox() ? xBox().querySelector('.pnb-textbox-save') : null; return !!b && b.disabled; }
  async function lOpen(rk) { var c = lCell(rk); if (c) clickEl(c); await until(function () { return !!xBox(); }, 3000); await sleep(80); }
  // types the term and waits for its answer (or for the box to have gone: a sign-in answer closes it)
  async function lSearch(term) {
    var n = lAsks().length;
    xType(term);
    await until(function () { return lAsks().length > n || !xBox(); }, 3000);
    await until(function () { return !xBox() || !xBox().classList.contains('is-busy'); }, 4000);
    await sleep(150);
  }
  async function lDown(n) { for (var i = 0; i < n; i++) { xKey('ArrowDown'); await sleep(60); } }
  async function lCloseBox() { for (var i = 0; i < 2 && xBox(); i++) { xKey('Escape'); await sleep(120); } }

  // The column, its cells (the label; the ID in the accessible name, no title), what main.js's readers get, history; a
  // click opens the box; three characters ask the report's saved lookup (jfield); a pick of one of two people of one
  // name stores that one's ID; the row's own pick saves nothing; the row menu; the heading's bulk item.
  S.lookup = async function () {
    var SEP = (window.Penumbra.journalHost || {}).KEY_SEP || '\u241F', F = window.Penumbra.fields, JH = window.Penumbra.journalHost;
    var th = lHead();
    rec('LC-head', !!th && th.textContent.replace(/[\u25B2\u25BC]/g, '').trim() === 'Reviewer' && /^Reviewer \(shared lookup column\)/.test(th.getAttribute('title') || '')
        && th.classList.contains('journal-field-col'), th ? th.outerHTML.slice(0, 240) : 'no head');
    var bad = [], n = 0;
    flatRows().forEach(function (tr) {
      var idx = rowIndexOf(tr), rk = keyOf(idx), tds = tr.querySelectorAll(':scope > td[data-column="' + LSENT + '"]');
      if (tds.length !== 1) { bad.push('row ' + (idx + 1) + ': ' + tds.length + ' cells'); return; }
      var b = tds[0].querySelector('.journal-field-cell'), v = lServer(rk) || '';
      if (!b || b.getAttribute('data-row-key') !== rk || !b.classList.contains('is-lookup') || !b.classList.contains('is-text')) bad.push('row ' + (idx + 1) + ': cell');
      else if (xText(b) !== lLabel(v)) bad.push('row ' + (idx + 1) + ': "' + xText(b) + '" want "' + lLabel(v) + '"');
      if ((tds[0].getAttribute('data-field-value') || '') !== v) bad.push('row ' + (idx + 1) + ': data-field-value');
      n++;
    });
    var c3 = lCell(K[3]), c1 = lCell(K[1]), al3 = c3 ? c3.getAttribute('aria-label') || '' : '', after = c1 ? getComputedStyle(c1, '::after').content : '';
    rec('LC-cells', !bad.length && n === 36 && /^Reviewer, row .*: Smith, Jane \(ID 001234\), set by lee on .+\. Press Enter to change it\.$/.test(al3) && !!c3 && !c3.hasAttribute('title')
        && c3.getAttribute('aria-haspopup') === 'dialog' && !!c1 && c1.classList.contains('is-empty') && after.indexOf('Add Reviewer') >= 0,
        (bad.slice(0, 5).join('; ') || n + ' rows') + ' | ' + al3 + ' | ' + after);
    var c10 = lCell(K10), al10 = c10 ? c10.getAttribute('aria-label') || '' : '';
    rec('LC-safe', !!c10 && xText(c10) === WHO && !c10.querySelector('b') && al10.indexOf(': ' + WHO + ', set by odd') > 0 && al10.indexOf('(ID') < 0, c10 ? c10.innerHTML.slice(0, 200) + ' | ' + al10 : 'no K10 cell');
    var P = window.Penumbra, master = JR.master ? JR.master() : null, m3 = master && master[2], m1 = master && master[0];
    var sv3 = P.journalSearchColumnValue(m3, 'REVIEWER'), glab = P.journalToggleGroupLabel('REVIEWER'), td3 = c3 && c3.closest('td');
    rec('LC-readers', !!sv3 && sv3.kind === 'text' && sv3.value === JANE && !sv3.mapWant && !!glab && glab(m3) === JANE && glab(m1) === '[Blank]' && P.journalFriendlyCol(LSENT) === 'Reviewer'
        && P.journalColKind('Reviewer') === 'field' && P.journalColKind('Owner') === 'field' && !!td3 && P.journalExportCell(td3) === null && td3.textContent.trim() === JANE,
        JSON.stringify([sv3, glab ? [glab(m3), glab(m1)] : null, P.journalFriendlyCol(LSENT), td3 ? td3.textContent : null]));
    var vals = F.valuesFor('Reviewer');
    rec('LC-resolver', F.labelOf('reviewer', K[3]) === JANE && F.labelOf('reviewer', K[5]) === JOHN && F.labelOf('reviewer', K[1]) === '' && F.valueOf('reviewer', K[5]) === '004321' + US + JOHN
        && F.optionOrder('Reviewer') === null && F.mapWant('reviewer') === null && F.typeOf('reviewer') === 'lookup' && F.isLookupCol('Reviewer') && F.isLookupCol('Owner')
        && F.isTextCol('Reviewer') && !F.isLookupCol('Progress') && JSON.stringify(vals) === JSON.stringify([JOHN, WHO, JANE]) && JSON.stringify(F.valuesFor('Owner')) === JSON.stringify(vals)
        && (!JR._pnbHlKind || JR._pnbHlKind('Reviewer') === 'text'),
        JSON.stringify([F.labelOf('reviewer', K[3]), F.valueOf('reviewer', K[5]), vals, F.typeOf('reviewer'), JR._pnbHlKind ? JR._pnbHlKind('Reviewer') : '-']));
    // hover / focus history: the summary names the ID, each change quotes the labels
    c3.focus();
    await until(function () { var p = document.getElementById('pnbFieldHistPop'); return p && p.style.display !== 'none' && /Doe, Pat/.test(p.textContent); }, 3000);
    var hp = document.getElementById('pnbFieldHistPop'), ht = hp ? hp.textContent : '';
    rec('LC-hist', /^Smith, Jane \(ID 001234\), set by lee on /.test(ht) && ht.indexOf('not set to ' + LQ + 'Doe, Pat' + RQ) >= 0 && ht.indexOf(LQ + 'Doe, Pat' + RQ + ' to ' + LQ + JANE + RQ) >= 0
        && ht.indexOf(US) < 0 && (window.__ajaxLog || []).some(function (u) { return /action=field_history/.test(u) && /toggle_key=reviewer/.test(u); }), ht.slice(0, 260));
    // a click: the box at once (no menu), its placeholder; under three characters nothing is asked
    var n0 = posts(), a0 = lAsks().length;
    clickEl(c1);
    await until(function () { return !!xBox(); }, 3000);
    await sleep(100);
    var lbl = xBox() ? xBox().querySelector('#pnbTextBoxLbl').textContent : '', ph = xIn() ? xIn().getAttribute('placeholder') : null, s0 = xSays();
    xType('sm'); await sleep(450);
    rec('LC-click', !!xBox() && xBox().classList.contains('is-lookup') && !menuEl() && document.activeElement === xIn() && ph === LK3 && s0 === 'Empty: Save clears Reviewer on this row.'
        && lbl === 'Reviewer for row ' + K[1].split(SEP).join(' \u00B7 ') && lCell(K[1]).getAttribute('aria-expanded') === 'true' && xSays() === LK3 && lAsks().length === a0 && !xList()
        && boxAt(xBox().getBoundingClientRect(), lCell(K[1]).getBoundingClientRect()),
        JSON.stringify([lbl, ph, s0, xSays(), lAsks().length - a0, !!menuEl()]));
    if (!xBox()) return;
    // three: the saved lookup, by its key (the server reads the source from the report); twins show their IDs
    await lSearch('smi');
    var q = lLast(), l1 = xList();
    rec('LC-search', !!q && q.jfield === 'reviewer' && q.short_id === String(JH.reportId() || '') && q.short_id !== '' && q.term === 'smi' && !('table' in q) && !('column' in q)
        && JSON.stringify(l1) === JSON.stringify([JANE, JOHN + ' (ID 004321)', JOHN + ' (ID 009999)', WAY]) && xSays() === 'Pick a match, or keep typing.' && !lBad(),
        JSON.stringify([q, l1, xSays()]));
    // the second of the two people called Smith, John: Down three times, Enter takes it (nothing sent), Enter again saves it
    await lDown(3);
    var reached = xIn() ? xIn().value : null, twin = xSays();
    xKey('Enter'); await sleep(150);
    var took = { open: !!xBox(), list: xList(), says: xSays(), sent: posts() - n0 };
    if (xIn()) xKey('Enter');
    await until(function () { return posts() > n0; }, 3000); await sleep(300);
    var p = lastPost(); c1 = lCell(K[1]);
    rec('LC-pick', reached === JOHN && twin === 'More than one match reads that: pick one from the list, or Save keeps the name with no ID.' && took.open && !took.list && took.says === 'From the list (ID 009999).' && took.sent === 0,
        JSON.stringify([reached, twin, took]));
    rec('LC-save', !!p && p.toggle_key === 'reviewer' && p.row_key === K[1] && p.value === '009999' + US + JOHN && p.prev === null && lServer(K[1]) === '009999' + US + JOHN
        && !xBox() && document.activeElement === c1 && xText(c1) === JOHN && /: Smith, John \(ID 009999\), set by harness/.test(c1.getAttribute('aria-label') || '')
        && window._penumbraFieldState.reviewer[K[1]].v === '009999' + US + JOHN, JSON.stringify(p) + ' | ' + (c1 ? c1.getAttribute('aria-label') : 'no cell'));
    // the row's own value (its ID kept): Save sends nothing; the box reads it as the row's
    var n1 = posts();
    clickEl(lCell(K[5]));
    await until(function () { return !!xBox(); }, 3000); await sleep(80);
    var v5 = xIn() ? xIn().value : null, s5 = xSays();
    if (xBox()) clickEl(xBox().querySelector('.pnb-textbox-save'));
    await sleep(300);
    rec('LC-same', v5 === JOHN && s5 === 'From the list (ID 004321).' && !xBox() && posts() === n1 && lServer(K[5]) === '004321' + US + JOHN, JSON.stringify([v5, s5, !!xBox(), posts() - n1]));
    // a row's right-click: Reviewer > Edit... (its note the label) and Clear
    closeMenu(); await sleep(100);
    rclick(lRowTd(K[3]));
    await until(function () { return !!actItem('field-reviewer'); }, 3000);
    var ei = actItem('field-reviewer');
    if (ei) { clickEl(ei); await until(function () { return !!subItem('Clear'); }, 3000); }
    var sl = subLabels(), ed = subItem('Edit' + ELL), note = ed && ed.querySelector('.pnb-hm-note') ? ed.querySelector('.pnb-hm-note').textContent : '';
    var rn0 = posts();
    if (subItem('Clear')) clickEl(subItem('Clear'));
    await until(function () { return posts() > rn0; }, 3000); await sleep(250);
    var rp = lastPost();
    rec('LC-rowmenu', !!ei && itemLabel(ei) === 'Reviewer' && JSON.stringify(sl) === JSON.stringify(['Edit' + ELL, 'Clear']) && note === JANE
        && !!rp && rp.row_key === K[3] && rp.value === null && rp.prev === '001234' + US + JANE && lCell(K[3]).classList.contains('is-empty'), JSON.stringify([sl, note, rp]));
    closeMenu();
    var hi = F.headerItem(lHead());
    rec('LC-headbulk', !!hi && hi.act === 'fieldBulk' && hi.label === 'Set Reviewer for ' + keptRows().length + ' shown rows' && !hi.disabled, JSON.stringify(hi));
  };

  // The box: a label typed that matches nothing (kept as typed), one typed exactly as one match (picked, its ID), strict
  // (Save waits for a pick; two of one name are no pick), the first 50 of more, the endpoint's refusals said in the box,
  // the sign-in run out (the dialog, no box), a search overtaken or the box closed (aborted, nothing shown late), Escape
  // twice, too long, someone else's change, and the page's helpers for the value's two parts and the answer.
  S.lookupbox = async function () {
    var F = window.Penumbra.fields, I = F._internals || {}, JH = window.Penumbra.journalHost, def = F.defByName('Reviewer');
    // typed, matching nothing: kept as typed (no ID)
    var n0 = posts();
    await lOpen(K[3]);
    await lSearch('Nobody here');
    var t1 = { says: xSays(), bad: lBad(), list: xList() };
    xKey('Enter');
    await until(function () { return posts() > n0; }, 3000); await sleep(250);
    var p1 = lastPost();
    rec('LB-typed', t1.says === 'Not in the list: Save keeps it as typed.' && !t1.bad && !t1.list && !!p1 && p1.row_key === K[3] && p1.value === 'Nobody here' && p1.prev === '001234' + US + JANE
        && xText(lCell(K[3])) === 'Nobody here', JSON.stringify([t1, p1]));
    // typed exactly as one match: that match, with its ID
    var n1 = posts();
    await lOpen(K[1]);
    await lSearch(JANE);
    var t2 = xSays();
    xKey('Enter');
    await until(function () { return posts() > n1; }, 3000); await sleep(250);
    var p2 = lastPost();
    rec('LB-exact', t2 === 'From the list (ID 001234).' && !!p2 && p2.row_key === K[1] && p2.value === '001234' + US + JANE && p2.prev === null, JSON.stringify([t2, p2]));
    // strict: a label that matches nothing, or two people, cannot be saved; a pick can
    if (def) def.strict = true;
    var n2 = posts();
    await lOpen(K10);
    await lSearch('Nobody');
    var s1 = { says: xSays(), bad: lBad(), off: lSaveOff() };
    xKey('Enter'); await sleep(200);
    var s1b = { open: !!xBox(), sent: posts() - n2 };
    await lSearch(JOHN);
    var s2 = { says: xSays(), bad: lBad(), off: lSaveOff() };
    await lDown(2);
    xKey('Enter'); await sleep(150);
    var s3 = { says: xSays(), off: lSaveOff(), open: !!xBox() };
    if (xIn()) xKey('Enter');
    await until(function () { return posts() > n2; }, 3000); await sleep(250);
    var p3 = lastPost();
    rec('LB-strict', s1.says === 'Not in the list: only a value picked from the list can be saved.' && s1.bad && s1.off && s1b.open && s1b.sent === 0
        && s2.says === 'More than one match reads that: pick one from the list.' && s2.bad && s2.off, JSON.stringify([s1, s1b, s2]));
    rec('LB-strict-pick', s3.says === 'From the list (ID 009999).' && !s3.off && s3.open && !!p3 && p3.row_key === K10 && p3.value === '009999' + US + JOHN && p3.prev === WHO,
        JSON.stringify([s3, p3]));
    if (def) def.strict = false;
    // more than 50: the first 50 listed, the box says how many
    window.__LOOKUP_MODE = 'many';
    await lOpen(K[1]);
    await lSearch('smith');
    var lm = xList() || [];
    rec('LB-many', lm.length === 50 && lm[0] === 'Smith 01' && xSays() === 'Pick a match, or keep typing (the first 50 of 60 are listed).', lm.length + ' | ' + xSays());
    await lCloseBox();
    // the endpoint's refusals, said in the box (a saved column's: no hint about saving)
    window.__LOOKUP_MODE = '404';
    await lOpen(K[1]);
    await lSearch('smi');
    var e404 = { says: xSays(), bad: lBad(), open: !!xBox() };
    window.__LOOKUP_MODE = '403scope';
    await lSearch('smit');
    var e403 = { says: xSays(), bad: lBad(), open: !!xBox() };
    await lCloseBox();
    rec('LB-refused', e404.open && e404.bad && e404.says === 'This lookup column is not available on this report now. Reload the page.'
        && e403.open && e403.bad && e403.says === 'Access Denied: this table is not in your report or grant scope.', JSON.stringify([e404, e403]));
    // the sign-in run out: no answer, a page of HTML, "Access Denied." (a 403, or in a good answer) - the sign-in dialog is asked for,
    // and the box keeps its text ((2026-12-23, ntsweep) it closed; the dialog opening hides it, see ntsweep's text_cards / text_kept)
    var signins = 0, origSE = JH.sessionExpired;
    JH.sessionExpired = function () { signins++; };
    var gone = [];
    for (var mi = 0; mi < 4; mi++) {
      window.__LOOKUP_MODE = ['signin', 'html', '403', 'payload'][mi];
      await lOpen(K[1]);
      await lSearch('smi');
      gone.push(!xBox());
      await lCloseBox();
    }
    JH.sessionExpired = origSE;
    window.__LOOKUP_MODE = '';
    rec('LB-signin', signins === 4 && gone.length === 4 && !gone.some(Boolean), JSON.stringify([signins, gone]));
    // a search overtaken by the next (the first aborted, its answer never shown); the box closed with one on its way
    window.__LOOKUP_MODE = 'slow';
    var ab0 = window.__J_LOOKUP_ABORTS || 0;
    await lOpen(K[1]);
    var na = lAsks().length, spinOf = function () { var sp = xBox() ? xBox().querySelector('.pnb-lookup-spin') : null; return sp ? getComputedStyle(sp).display : 'none (no spinner)'; };
    xType('smi');
    await until(function () { return lAsks().length > na; }, 3000);
    await sleep(200);
    var busy = { cls: !!xBox() && xBox().classList.contains('is-busy'), says: xSays(), spin: spinOf() };
    await lSearch('smithe');
    await until(function () { return !!xList(); }, 3000); await sleep(150);
    var ov = { list: xList(), aborts: (window.__J_LOOKUP_ABORTS || 0) - ab0 }, idle = { cls: !!xBox() && xBox().classList.contains('is-busy'), spin: spinOf() };
    rec('LB-busy', busy.cls && busy.says === 'Searching\u2026' && busy.spin === 'block' && !idle.cls && idle.spin === 'none', JSON.stringify([busy, idle]));
    xType('smit');
    await until(function () { return lAsks().length > na + 2; }, 3000); await sleep(100);
    await lCloseBox();
    await sleep(1000);
    var cl = { aborts: (window.__J_LOOKUP_ABORTS || 0) - ab0, box: !!xBox(), errs: window.__errors.length };
    window.__LOOKUP_MODE = '';
    rec('LB-abort', JSON.stringify(ov.list) === JSON.stringify([WAY]) && ov.aborts === 1 && cl.aborts === 2 && !cl.box, JSON.stringify([ov, cl]));
    // Escape closes the list first (what was typed comes back), the box second; nothing is sent
    var n4 = posts();
    await lOpen(K[5]);
    await lSearch('smi');
    await lDown(1);
    var dv = xIn() ? xIn().value : null;
    xKey('Escape'); await sleep(120);
    var e1 = { open: !!xBox(), list: xList(), v: xIn() ? xIn().value : null };
    if (xIn()) xKey('Escape');
    await sleep(150);
    rec('LB-escape', dv === JANE && e1.open && !e1.list && e1.v === 'smi' && !xBox() && posts() === n4 && document.activeElement === lCell(K[5]),
        JSON.stringify([dv, e1, !!xBox(), posts() - n4]));
    // a label of 501 characters: refused in the box
    await lOpen(K[1]);
    xType(new Array(502).join('z')); await sleep(60);
    var lg = { says: xSays(), off: lSaveOff() };
    xKey('Enter'); await sleep(200);
    rec('LB-long', lg.says === 'Too long to save: 501 characters, and Reviewer holds at most 500.' && lg.off && !!xBox() && posts() === n4, JSON.stringify(lg));
    await lCloseBox();
    // someone else changed the row since the page loaded: not saved, their label shown (quoted), "Use mine anyway"
    window.__J.fields.reviewer[K[7]] = { v: '002222' + US + 'Doe, Pat', by: 'pat', at: '2026-12-19 08:15:00' };
    var n5 = posts();
    await lOpen(K[7]);
    await lSearch('Jones, Ann');
    var jo = xSays();
    xKey('Enter');
    await until(function () { return posts() > n5; }, 3000); await sleep(300);
    var cf = lastPost(), any = [].slice.call(document.querySelectorAll('#action_overlay .pnb-field-anyway[data-run^="pnbFieldAnyway"]')).pop() || null;   // (sweepfix FU4) the conflict's own button, whatever it reads: an earlier save's Undo toast may show too
    rec('LB-conflict', jo === 'From the list (ID 003333).' && !!cf && cf.prev === '009999' + US + JOHN && cf.value === '003333' + US + 'Jones, Ann' && lServer(K[7]) === '002222' + US + 'Doe, Pat'
        && xText(lCell(K[7])) === 'Doe, Pat' && !!any && any.textContent === 'Use mine anyway' && toastText().indexOf('Reviewer' + onRow(K[7]) + ' was changed to ' + LQ + 'Doe, Pat' + RQ + ' by pat') >= 0
        && toastText().indexOf(US) < 0, jo + ' | ' + JSON.stringify(cf) + ' | ' + toastText().slice(0, 300));
    // the page's own helpers: the two parts, and an answer as the box's items
    var big = new Array(201).join('i'), v1 = I.lkValue ? [I.lkValue('001234', JANE), I.lkValue('', 'X'), I.lkValue('X', 'X'), I.lkValue(big + 'i', 'X'), I.lkValue(big, new Array(800).join('a')),
      I.lkValue(big, new Array(801).join('a')), I.lkValue(' 0012\u0007 ', ' Smith,\tJane ')] : null;
    // (2026-12-30, lkbounds) an ID the server would refuse (server.php LK-id: the same two lists) is left out and the label saved alone
    var idOk = ['001234', 'jsmith', 'JD-00012/B', 'A&B', "O'Brien, Pat", 'j.smith+x@ncsu.edu', 'NCSU\\jsmith', '00 12', 'Jos\u00e9 Ruiz', 'e\u03017', '\u674e\u660e', '#1 (50%) = {a|b}~^*!?;:$_[2]', '-', '0'],
      idBad = ['x<b>', '<', 'a>b', 'a"b', 'a`b', '0012\u200b34', '0012\ufeff34', '\u200b001234', '001234\u00ad', '0012\u00a034', '0012\u300034', '0012\u200934', '00\u206012',
        '00\u200d12', '00\u316412', '00\u280012', '00\ufe0f12', '00\udb40\udc4112', '00\u200f12'], idw = [];
    if (I.lkValue) {
      idOk.forEach(function (x) { if (I.lkValue(x, JANE) !== x + US + JANE || !I.undoable({ type: 'lookup' }, x + US + JANE)) idw.push('left out ' + x); });
      idBad.forEach(function (x) { if (I.lkValue(x, JANE) !== JANE || I.undoable({ type: 'lookup' }, x + US + JANE)) idw.push('kept ' + JSON.stringify(x)); });
      if (I.lkValue('001234', 'x<b> "y"') !== '001234' + US + 'x<b> "y"' || !I.undoable({ type: 'lookup' }, '001234' + US + 'x<b> "y"')) idw.push('the label');
    }
    var it = I.lookupItems ? I.lookupItems([{ label: ' Smith, Jane ', value: '001234' }, 'Doe, Pat', { label: JOHN, value: '004321' }, { label: JOHN, value: '004321' }, { label: JOHN, value: '009999' },
      { label: 'X', value: 'X' }, { label: '', value: '9' }, null, { label: 'Line\nbreak', value: 7 }]) : null;
    rec('LB-parts', !!v1 && v1[0] === '001234' + US + JANE && v1[1] === 'X' && v1[2] === 'X' && v1[3] === 'X' && v1[4] === big + US + new Array(800).join('a') && v1[5] === new Array(801).join('a')
        && v1[6] === '0012' + US + 'Smith, Jane' && JSON.stringify(I.lkParts('a' + US + 'b')) === '{"id":"a","label":"b"}' && JSON.stringify(I.lkParts('b')) === '{"id":"","label":"b"}'
        && !!it && JSON.stringify(it.map(function (o) { return [o.label, o.pnbId, !!o.pnbDup]; })) === JSON.stringify([[JANE, '001234', false], ['Doe, Pat', '', false], [JOHN, '004321', true], [JOHN, '009999', true],
           ['X', '', false], ['Line break', '7', false]]) && !idw.length, idw.join('; ') + ' ' + JSON.stringify([v1 && v1.map(function (s) { return s.length > 40 ? s.length + ' chars' : s; }), it]));
    // (2026-12-30, lkbounds) spaces are no characters: "a  " is three to jQuery UI and one to a search, and is not sent; "a b" is
    await lCloseBox();
    await lOpen(K[5]);
    var m0 = lAsks().length;
    xType('a  '); await sleep(700);
    var sh1 = { asks: lAsks().length - m0, says: xSays(), busy: xBox().classList.contains('is-busy'), list: xList() };
    xType('  \u00a0sm'); await sleep(700);
    var sh2 = { asks: lAsks().length - m0, says: xSays() };
    await lSearch('Nobody here');
    var sh3 = { asks: lAsks().length - m0, says: xSays() };
    rec('LB-short', sh1.asks === 0 && sh1.says === LK3 && !sh1.busy && !sh1.list && sh2.asks === 0 && sh2.says === LK3 && sh3.asks === 1 && sh3.says === 'Not in the list: Save keeps it as typed.',
      JSON.stringify([sh1, sh2, sh3]));
    await lCloseBox();
  };

  // The heading's "Set Reviewer for N shown rows >": Set... (the box, a pick asked first by its label), every row's key
  // with the pick's ID, the toast; Undo puts back each row's own value, IDs and all.
  S.lookupbulk = async function () {
    var asked = [];
    window.confirm = function (m) { asked.push(m); return true; };
    var n = keptRows().length;
    closeMenu(); await sleep(100);
    rclick(lHead());
    await until(function () { return !!actItem('fieldBulk'); }, 3000);
    var it = actItem('fieldBulk');
    if (it) { clickEl(it); await until(function () { return !!subItem('Clear'); }, 3000); }
    var sl = subLabels();
    if (subItem('Set' + ELL)) clickEl(subItem('Set' + ELL));
    await until(function () { return !!xBox(); }, 3000);
    await sleep(80);
    var info = { lbl: xBox() ? xBox().querySelector('#pnbTextBoxLbl').textContent : '', says: xSays(), lk: !!xBox() && xBox().classList.contains('is-lookup') };
    var b0 = bulkPosts().length;
    if (xIn()) { await lSearch('smi'); await lDown(2); xKey('Enter'); await sleep(150); }
    var picked = xSays();
    if (xIn()) xKey('Enter');
    await until(function () { return bulkPosts().length > b0; }, 3000); await sleep(300);
    rec('LU-box', !!it && itemLabel(it) === 'Set Reviewer for ' + n + ' shown rows' && JSON.stringify(sl) === JSON.stringify(['Set' + ELL, 'Clear']) && info.lk
        && info.lbl === 'Reviewer for ' + n + ' rows' && info.says === 'Empty: Save clears Reviewer on these ' + n + ' rows.' && picked === 'From the list (ID 004321).' && !xBox(),
        JSON.stringify([it ? itemLabel(it) : null, sl, info, picked]));
    var bp = bulkPosts()[b0], ks = bp ? Object.keys(bp.values) : [], want = '004321' + US + JOHN;
    rec('LU-confirm', asked.length === 1 && asked[0].indexOf('Set Reviewer to ' + LQ + JOHN + RQ + ' on ' + (n - 1) + ' rows? (1 already has it.)') === 0
        && asked[0].indexOf('This replaces values set by ') > 0 && ['lee', 'pat', 'odd'].every(function (w) { return asked[0].indexOf(w) > 0; }) && asked[0].indexOf(US) < 0, JSON.stringify(asked));
    rec('LU-post', !!bp && bp.toggle_key === 'reviewer' && ks.length === n && ks.every(function (k) { return bp.values[k] === want; }) && lServer(K[3]) === want && xText(lCell(K[3])) === JOHN
        && toastText().indexOf('set to ' + LQ + JOHN + RQ) >= 0 && toastText().indexOf(US) < 0, (bp ? ks.length + ' keys, ' + JSON.stringify(bp.values[K[1]]) : 'no post') + ' | ' + toastText().slice(0, 200));
    var undo = document.querySelector('#action_overlay .pnb-field-anyway');
    if (undo) clickEl(undo);
    await until(function () { return bulkPosts().length > b0 + 1; }, 3000); await sleep(300);
    var up = bulkPosts()[b0 + 1];
    rec('LU-undo', !!up && up.values[K[3]] === '001234' + US + JANE && up.values[K[7]] === '009999' + US + JOHN && up.values[K10] === WHO && up.values[K[1]] === null && !(K[5] in up.values)
        && lServer(K[3]) === '001234' + US + JANE && lServer(K[7]) === '009999' + US + JOHN && xText(lCell(K[3])) === JANE && lCell(K[1]).classList.contains('is-empty'),
        up ? JSON.stringify({ k3: up.values[K[3]], k7: up.values[K[7]], k10: up.values[K10], k1: up.values[K[1]], k5: up.values[K[5]] }) : 'no undo post');
    closeMenu();
  };

  // The filters read the label: = (two people of one name are one value there), contains, never the ID, an old name, empty,
  // !=; the builder's values are the labels; a sort orders the labels A to Z.
  S.lookupfilter = async function () {
    var a = await search('Reviewer = "Smith, John"'), b = await search('Reviewer contains smith'), c = await search('Reviewer contains 004321');
    var d = await search('Owner = "Smith, Jane"'), e = await search('Reviewer = empty'), f = await search('Reviewer != "Smith, John"'), m = await search('Reviewer contains who');
    await search('');
    rec('LF-equals', JSON.stringify(srt(a)) === '[6,22]', JSON.stringify(a));
    rec('LF-contains', JSON.stringify(srt(b)) === '[2,6,22]' && JSON.stringify(m) === '[9]', JSON.stringify([b, m]));
    rec('LF-noid', c.length === 0 && JSON.stringify(srt(b)) === '[2,6,22]', JSON.stringify([c, b]));   // the ID is in no filter's text; the labels are
    rec('LF-oldname', JSON.stringify(d) === '[2]', JSON.stringify(d));
    rec('LF-empty', e.length === FX.length - 4 && f.length === FX.length - 2 && f.indexOf(6) < 0 && f.indexOf(22) < 0 && f.indexOf(2) >= 0 && f.indexOf(0) >= 0, e.length + ' / ' + f.length + ' rows');
    var API = window._penumbraSearchAPI, vl = (API && API.getColumnAutocompleteValues) ? (API.getColumnAutocompleteValues('Reviewer') || []) : null;
    rec('LF-values', !!vl && JSON.stringify(vl.slice(0, 3)) === JSON.stringify([JOHN, WHO, JANE]) && !vl.some(function (v) { return String(v).indexOf(US) >= 0; }), JSON.stringify(vl));
    clickEl(lHead());
    await sleep(600);
    var seq = flatRows().map(function (tr) { var cc = tr.querySelector('td[data-column="' + LSENT + '"] .journal-field-cell'); return cc ? xText(cc) : '?'; });
    rec('LF-sort', JSON.stringify(seq.filter(function (t) { return t; })) === JSON.stringify([WHO, JANE, JOHN, JOHN]), JSON.stringify(seq.slice(0, 6)) + ' ... ' + JSON.stringify(seq.slice(-6)));
  };

  // Saved grouped by Reviewer: a band per label (two people of one name in one band), [Blank] last; a row picked into moves
  S.lookupgroup = async function () {
    await until(function () { return bandNames().length >= 4; }, 5000);
    var names = bandNames();
    rec('LG-bands', JSON.stringify(names) === JSON.stringify([WHO, JANE, JOHN, '[Blank]']) && JSON.stringify(srt(bandRowIdx(JOHN))) === '[6,22]', JSON.stringify([names, bandRowIdx(JOHN)]));
    var blank = bandOf('[Blank]'), c1 = lCell(K[1], blank);
    if (!c1) { var hd = blank && blank.querySelector('.group-header'); if (hd) clickEl(hd); await sleep(300); c1 = lCell(K[1], bandOf('[Blank]')); }
    if (c1) {
      clickEl(c1);
      await until(function () { return !!xBox(); }, 3000);
      if (xIn()) { await lSearch(JANE); xKey('Enter'); }
    }
    await until(function () { return bandRowIdx(JANE).indexOf(0) >= 0; }, 5000);
    rec('LG-moves', !!c1 && bandRowIdx(JANE).indexOf(0) >= 0 && bandRowIdx('[Blank]').indexOf(0) < 0 && lServer(K[1]) === '001234' + US + JANE, JSON.stringify([!!c1, bandRowIdx(JANE), bandNames()]));
  };

  // The editor: the lookup's row (Look up from: the SQL's prompts with autofill=, a prompt that reads another's answer not
  // offered, Custom...), + Add lookup (Reviewer 2, the first prompt's source), another prompt, Custom... by SQL grant (TL5),
  // {name} refused (TL7), strict, Try it (the saved lookup by key, an unsaved one by its source, a refusal's hint), the
  // save writes every part, a rename keeps them, the cleaner, the kept types, the encrypted report (TL10), the parse.
  S.lookupsetup = async function () {
    var F = window.Penumbra.fields, I = F._internals || {}, JH = window.Penumbra.journalHost, pv = window.penumbra_vars;
    var SQLP = "SELECT * FROM JR_FIXTURE WHERE PI = '[PROMPT;name=pi;label=PI Name;autofill=" + LSRC + "]'\n"
             + "AND DEPT = '[PROMPT;name=dept;label=Dept;autofill=DEPTS.DEPT_NAME:DEPT_ID|COLLEGE = '{college}']'\n"
             + "AND SPONSOR = '[PROMPT;name=sp;label=Sponsor;autofill=SPONSORS.NAME]'";
    var cm = document.querySelector('.CodeMirror');
    if (cm && cm.CodeMirror) cm.CodeMirror.setValue(SQLP); else $('#sqlQuery').val(SQLP);
    if (window.Penumbra.syncJournalRowConfigUI) window.Penumbra.syncJournalRowConfigUI();
    F.render();
    await sleep(250);
    var lst = document.getElementById('journalFieldList'), addT = document.getElementById('journalAddTextBtn'), addL = document.getElementById('journalAddLookupBtn');
    var rdef = lst ? lst.querySelector('.journal-field-def.is-lookup[data-key="reviewer"]') : null, sel = rdef ? rdef.querySelector('.journal-lookup-from') : null;
    var opts = sel ? Array.prototype.map.call(sel.options, function (o) { return [o.textContent, o.disabled, o.selected]; }) : null;
    rec('LS-render', !!rdef && rdef.querySelector('.journal-field-def-type').textContent === 'Lookup' && rdef.querySelector('.journal-field-def-label').value === 'Reviewer'
        && JSON.stringify(opts) === JSON.stringify([['PI Name: FACULTY.CONCAT(LNAME, \', \', FNAME)', false, true], ['Dept: DEPTS.DEPT_NAME (reads another prompt\'s answer)', true, false],
           ['Sponsor: SPONSORS.NAME', false, false], ['Custom' + ELL, false, false]])
        && rdef.querySelector('.journal-lookup-custom').hidden && !rdef.querySelector('.journal-lookup-strict-in').checked && rdef.textContent.indexOf('cannot use {name} here') >= 0
        && !!addL && addL.previousElementSibling === addT && !addL.disabled && addL.textContent === 'Lookup',
        JSON.stringify(opts) + ' | ' + (rdef ? rdef.textContent.replace(/\s+/g, ' ').slice(0, 200) : 'no row') + ' | ' + (addL ? addL.outerHTML : 'no button'));
    if (!addL) return;
    clickEl(addL);
    await until(function () { return (window._penumbraJournalFields || []).length === 3; }, 3000);
    await sleep(300);
    var f3 = (window._penumbraJournalFields || [])[2];
    rec('LS-add', !!f3 && f3.type === 'lookup' && f3.label === 'Reviewer 2' && f3.source === LSRC && f3.strict === false && f3.fromPrompt === 'PI Name' && !f3.options && f3.key !== 'reviewer'
        && !!document.querySelector('#tableHeader th[data-column="__JOURNAL_FIELD__' + (f3 && f3.key) + '"]') && /Added a lookup column called Reviewer 2, looking up from the PI Name prompt/.test($('#journalFieldStatus').text()),
        JSON.stringify(f3) + ' | ' + $('#journalFieldStatus').text().slice(0, 200));
    if (!f3) return;
    var k3 = f3.key, d3 = function () { return lst.querySelector('.journal-field-def[data-key="' + k3 + '"]'); };
    var def3 = function () { return (window._penumbraJournalFields || []).filter(function (fd) { return fd.key === k3; })[0] || {}; };
    // another prompt: its source copied, its name kept
    var s3 = d3().querySelector('.journal-lookup-from');
    s3.value = 'p2'; $(s3).trigger('change');
    await sleep(200);
    rec('LS-from', def3().source === 'SPONSORS.NAME' && def3().fromPrompt === 'Sponsor' && /It looks up from the Sponsor prompt now\. Try it, then save the report to keep it\./.test($('#journalFieldStatus').text())
        && $('#journalFieldStatus').text().indexOf('Rows keep') < 0, JSON.stringify(def3()) + ' | ' + $('#journalFieldStatus').text());
    // the saved column's new source: its rows keep their values; Try it asks by the source on screen, then by key once it is the saved one again
    var rs = lst.querySelector('.journal-field-def[data-key="reviewer"] .journal-lookup-from');
    rs.value = 'p2'; $(rs).trigger('change');
    await sleep(200);
    var keepMsg = $('#journalFieldStatus').text(), tr1 = lst.querySelector('.journal-field-def[data-key="reviewer"] .journal-lookup-try-in'), na = lAsks().length;
    tr1.value = 'smi'; $(tr1).trigger('input');
    await until(function () { return lAsks().length > na; }, 3000); await sleep(200);
    var q1 = lLast();
    rs = lst.querySelector('.journal-field-def[data-key="reviewer"] .journal-lookup-from');
    rs.value = 'p0'; $(rs).trigger('change');
    await sleep(200);
    tr1 = lst.querySelector('.journal-field-def[data-key="reviewer"] .journal-lookup-try-in'); na = lAsks().length;
    tr1.value = 'smi'; $(tr1).trigger('input');
    await until(function () { return lAsks().length > na; }, 3000); await sleep(250);
    var q2 = lLast(), says = lst.querySelector('.journal-field-def[data-key="reviewer"] .journal-lookup-try-says').textContent;
    var tl = Array.prototype.map.call(lst.querySelectorAll('.journal-field-def[data-key="reviewer"] .journal-lookup-try-list li'), function (li) { return li.textContent; });
    rec('LS-keep', keepMsg.indexOf('Rows keep the values they hold. New picks come from the new lookup.') >= 0 && !!q1 && q1.table === 'SPONSORS' && q1.column === 'NAME' && q1.valueColumn === ''
        && !q1.jfield && q1.term === 'smi' && !!q2 && q2.jfield === 'reviewer' && !('table' in q2) && says === '4 matches:' && JSON.stringify(tl) === JSON.stringify([JANE + ' (ID 001234)', JOHN + ' (ID 004321)', JOHN + ' (ID 009999)', WAY + ' (ID 007777)']),
        JSON.stringify([keepMsg.slice(0, 160), q1, q2, says, tl]));
    // Try it on the new (unsaved) column; a refusal of an unsaved lookup says to save first
    window.__LOOKUP_MODE = '403scope';
    var tr3 = d3().querySelector('.journal-lookup-try-in'); na = lAsks().length;
    tr3.value = 'acme'; $(tr3).trigger('input');
    await until(function () { return lAsks().length > na; }, 3000); await sleep(250);
    window.__LOOKUP_MODE = '';
    var q3 = lLast(), s3t = d3().querySelector('.journal-lookup-try-says');
    rec('LS-try', !!q3 && q3.table === 'SPONSORS' && !q3.jfield && q3.short_id === String(JH.reportId() || '') && s3t.classList.contains('is-bad')
        && s3t.textContent === 'Access Denied: this table is not in your report or grant scope. A lookup not saved yet is checked against the report as saved: save the report, then try again.',
        JSON.stringify(q3) + ' | ' + s3t.textContent);
    // Custom...: written out, for someone whose SQL grants cover its table; a prompt's own text from anyone; {name}, not a lookup
    async function custom(text) {
      var sx = d3().querySelector('.journal-lookup-from');
      sx.value = 'custom'; $(sx).trigger('change');
      await sleep(100);
      var inp = d3().querySelector('.journal-lookup-src');
      inp.value = text; $(inp).trigger('change');
      await sleep(200);
      var bx = d3() ? d3().querySelector('.journal-lookup-src') : null;
      custom.box = [bx ? bx.value : null, bx === inp];   // (sweepfix FU10) the box after: as typed (the same box) when refused
      return $('#journalFieldStatus').text();
    }
    var m1 = await custom('PEOPLE.NAME:UNITY_ID');
    var b1 = custom.box;
    var c1 = { src: def3().source, from: def3().fromPrompt, msg: m1 };
    var keepAdmin = [pv.isGlobalAdmin, pv.sqlGrantTables];
    pv.isGlobalAdmin = false; pv.sqlGrantTables = ['AWARD', 'SPONSORS'];
    var m2 = await custom('PS_PERSONAL_DATA.SSN');
    var b2 = custom.box;
    var c2 = { src: def3().source, msg: m2 };
    var m3 = await custom('nc_reporting.sponsors.NAME:ID');
    var c3 = { src: def3().source, msg: m3 };
    var m4 = await custom("DEPTS.DEPT_NAME:DEPT_ID|COLLEGE = '{college}'");
    var b4 = custom.box;
    var m5 = await custom('not a lookup at all');
    var b5 = custom.box;
    var m6 = await custom("FACULTY.CONCAT(LNAME, ', ', FNAME):UNITY_ID");
    var c6 = { src: def3().source, from: def3().fromPrompt };
    pv.sqlGrantTables = [];
    F.render(); await sleep(150);
    var cOpt = d3().querySelector('.journal-lookup-from option[value="custom"]'), cNote = d3().textContent;
    pv.isGlobalAdmin = keepAdmin[0]; pv.sqlGrantTables = keepAdmin[1];
    F.render(); await sleep(150);
    rec('LS-custom', c1.src === 'PEOPLE.NAME:UNITY_ID' && !c1.from && /It looks up PEOPLE\.NAME now/.test(c1.msg) && c3.src === 'nc_reporting.sponsors.NAME:ID' && /It looks up nc_reporting\.sponsors\.NAME now/.test(c3.msg)
        && c6.src === LSRC && c6.from === 'PI Name', JSON.stringify([c1, c3, c6]));
    rec('LS-custom-no', c2.src === 'PEOPLE.NAME:UNITY_ID' && c2.msg === 'A custom lookup needs an SQL grant for its table. Use one of the report\'s prompts, or ask an administrator. The lookup is unchanged.'
        && !!cOpt && cOpt.disabled && cNote.indexOf('A custom lookup needs an SQL grant for its table.') >= 0, JSON.stringify([c2, !!cOpt && cOpt.disabled]));
    rec('LS-named', m4.indexOf('cannot use {name} here') >= 0 && m4.indexOf('The lookup is unchanged.') >= 0 && m5.indexOf('That is not a lookup a prompt could read.') === 0, JSON.stringify([m4, m5]));
    rec('LS-custom-keep', !!b2 && b2[0] === 'PS_PERSONAL_DATA.SSN' && b2[1] && !!b4 && b4[0] === "DEPTS.DEPT_NAME:DEPT_ID|COLLEGE = '{college}'" && b4[1] && !!b5 && b5[0] === 'not a lookup at all' && b5[1]
        && !!b1 && b1[0] === 'PEOPLE.NAME:UNITY_ID', JSON.stringify([b1, b2, b4, b5]));
    // strict
    var st3 = d3().querySelector('.journal-lookup-strict-in');
    st3.checked = true; $(st3).trigger('change');
    await sleep(150);
    rec('LS-strict', def3().strict === true && /Only a value picked from the list can be saved in Reviewer 2 now/.test($('#journalFieldStatus').text())
        && /, only values from the list$/.test(d3().querySelector('.jrc-facts').textContent), JSON.stringify(def3()) + ' | ' + $('#journalFieldStatus').text() + ' | ' + d3().querySelector('.jrc-facts').textContent);
    // a rename keeps the source, strict, the prompt; the save writes every part (each type as it is)
    var in3 = d3().querySelector('.journal-field-def-label');
    in3.value = 'Approver'; $(in3).trigger('change');
    await sleep(200);
    var r3 = (window._penumbraJournalFields || []).filter(function (fd) { return fd.key === k3; })[0];
    if (cm && cm.CodeMirror) cm.CodeMirror.setValue(SQLP); else $('#sqlQuery').val(SQLP);
    var rvDef = (window._penumbraJournalFields || []).filter(function (fd) { return fd.key === 'reviewer'; })[0], rvOld = rvDef && rvDef.oldLabels;
    var twelve = ['Owner', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10', 'R11'];
    if (rvDef) rvDef.oldLabels = twelve.slice();
    var stt = JR.buildStateObject ? JR.buildStateObject() : null, jf = stt && stt.viewOptions && stt.viewOptions.journalFields, byKey = {};
    if (rvDef) rvDef.oldLabels = rvOld;
    (jf || []).forEach(function (fd) { byKey[fd.key] = fd; });
    var sv = byKey[k3], rv = byKey.reviewer;
    rec('LS-rename', !!r3 && r3.type === 'lookup' && r3.label === 'Approver' && JSON.stringify(r3.oldLabels) === '["Reviewer 2"]' && r3.source === LSRC && r3.strict === true && r3.fromPrompt === 'PI Name'
        && !r3.options, JSON.stringify(r3));
    rec('LS-save', !!jf && jf.length === 3 && !!byKey.status && byKey.status.type === 'pick' && byKey.status.options.length === 4
        && JSON.stringify(rv) === JSON.stringify({ key: 'reviewer', type: 'lookup', label: 'Reviewer', source: LSRC, strict: false, fromPrompt: 'PI Name', oldLabels: twelve.slice(-10) })
        && JSON.stringify(sv) === JSON.stringify({ key: k3, type: 'lookup', label: 'Approver', source: LSRC, strict: true, fromPrompt: 'PI Name', oldLabels: ['Reviewer 2'] }),
        String(JSON.stringify(jf)).slice(0, 700));
    var tryOn = async function (key, term) {
      var el = lst.querySelector('.journal-field-def[data-key="' + key + '"] .journal-lookup-try-in'), n0 = lAsks().length;
      if (!el) return null;
      el.value = term; $(el).trigger('input');
      await until(function () { return lAsks().length > n0; }, 3000); await sleep(150);
      return lAsks().length > n0 ? lLast() : null;
    };
    // (sweepfix FU1) a save of this report, its body as main.js sends it (the page reads which report it saved)
    var svBody = function (o) { return JSON.stringify($.extend({ short_id: String(JH.reportId() || ''), title: 'JR fixture', state_data: '{}' }, o || {})); };
    $(document).trigger('ajaxSuccess', [{}, { url: 'save_server_state.php', data: svBody() }, { status: 'error', message: 'Not saved.' }]);
    var qa = await tryOn(k3, 'smit');
    // ...and a Bulk settings batch (this report among its reports), a save of another report: neither saves this page's columns
    $(document).trigger('ajaxSuccess', [{}, { url: 'save_server_state.php', data: svBody({ bulk_batch: 'bsTEST1' }) }, { status: 'success' }]);
    var qx = await tryOn(k3, 'smith');
    $(document).trigger('ajaxSuccess', [{}, { url: 'save_server_state.php', data: svBody({ short_id: 'another-report' }) }, { status: 'success' }]);
    var qy = await tryOn(k3, 'smit');
    $(document).trigger('ajaxSuccess', [{}, { url: 'save_server_state.php', data: svBody() }, { status: 'success' }]);
    var qb = await tryOn(k3, 'smith');
    rec('LS-saved', !!qa && !qa.jfield && qa.table === 'FACULTY' && !!qb && qb.jfield === k3 && !('table' in qb), JSON.stringify([qa, qb]));
    rec('LS-saved-only', !!qx && !qx.jfield && qx.table === 'FACULTY' && !!qy && !qy.jfield && qy.table === 'FACULTY', JSON.stringify([qx, qy]));
    // the cleaner: four lookups, the label's default, the source trimmed, strict a flag, the prompt's name; the kept types leave a lookup out
    var C = JR.penumbraCleanJournalFields, KP = JR.penumbraKeptJournalFields, many = [];
    for (var i = 1; i <= 5; i++) many.push({ key: 'l' + i, type: 'lookup', label: i === 1 ? '' : 'L' + i, source: i === 2 ? '  PEOPLE.NAME  ' : (i === 3 ? 7 : 'PEOPLE.NAME'), strict: i === 4 ? 'yes' : undefined,
                                            fromPrompt: i === 1 ? '  PI Name  ' : (i === 2 ? 7 : undefined), options: [{ id: 'o1', label: 'x' }] });
    var cl = C ? C(many, []) : null, lk = cl ? cl.filter(function (fd) { return fd.type === 'lookup'; }) : [];
    rec('LS-caps', !!cl && lk.length === 4 && lk.map(function (fd) { return fd.key; }).join(',') === 'l1,l2,l3,l4' && lk[0].label === 'Reviewer' && lk[1].source === 'PEOPLE.NAME' && lk[2].source === ''
        && lk[3].strict === true && lk[0].strict === false && lk[0].fromPrompt === 'PI Name' && !('fromPrompt' in lk[1]) && lk.every(function (fd) { return !fd.options; }), cl ? JSON.stringify(lk) : 'not hooked');
    var kp = KP ? KP([{ key: 'lk', type: 'lookup', label: 'L', source: 'PEOPLE.NAME' }, { key: 'm', type: 'multi', label: 'M' }], [], []) : null;
    rec('LS-kept', !!kp && JSON.stringify(kp.map(function (fd) { return fd.key; })) === '["m"]', JSON.stringify(kp));
    // an encrypted report: no lookup can be added (the server could neither check nor run it)
    var encOrig = JH.encrypted;
    JH.encrypted = function () { return true; };
    F.render(); await sleep(150);
    var addE = document.getElementById('journalAddLookupBtn'), nE = (window._penumbraJournalFields || []).length;
    var encAt = addE ? [addE.getAttribute('aria-disabled'), addE.getAttribute('title'), addE.disabled] : null;   // (in reach: its click says why)
    if (addE) clickEl(addE);
    await sleep(300);
    var encMsg = $('#journalFieldStatus').text(), encN = (window._penumbraJournalFields || []).length;
    JH.encrypted = encOrig;
    F.render(); await sleep(150);
    var addB = document.getElementById('journalAddLookupBtn');
    rec('LS-enc', !!encAt && encAt[0] === 'true' && encAt[1] === 'A lookup column needs a report the server can read.' && encAt[2] === false
        && encMsg.indexOf('A lookup column needs a report the server can read.') >= 0 && encN === nE && !!addB && !addB.hasAttribute('aria-disabled') && !addB.hasAttribute('title'),
        JSON.stringify([encAt, encMsg, encN - nE, addB && addB.outerHTML]));
    // remove, and Undo: the source, strict and the prompt come back with it
    clickEl(lst.querySelector('.journal-field-def[data-key="reviewer"] .journal-field-def-remove'));
    await until(function () { return !lHead(); }, 3000);
    var gone = !(window._penumbraJournalFields || []).some(function (fd) { return fd.key === 'reviewer'; }) && !lHead();
    var undo = document.querySelector('#journalFieldStatus .journal-field-undo');
    if (undo) clickEl(undo);
    await until(function () { return !!lCell(K[3]); }, 3000);
    var back = (window._penumbraJournalFields || []).filter(function (fd) { return fd.key === 'reviewer'; })[0];
    rec('LS-remove', gone && !!back && back.type === 'lookup' && back.source === LSRC && back.strict === false && back.fromPrompt === 'PI Name' && JSON.stringify(back.oldLabels) === '["Owner"]'
        && !back.options && !!lCell(K[3]) && xText(lCell(K[3])) === JANE, JSON.stringify(back) + ' gone=' + gone);
    // four at most (Reviewer 2 was renamed: an old name stays taken, so 3 and 4 come next)
    for (var k = 0; k < 3; k++) { var bt = document.getElementById('journalAddLookupBtn'); if (bt && !bt.disabled) { clickEl(bt); await sleep(400); } }
    var ll = (window._penumbraJournalFields || []).filter(function (fd) { return fd.type === 'lookup'; }).map(function (fd) { return fd.label; }), bt2 = document.getElementById('journalAddLookupBtn');
    rec('LS-cap-btn', JSON.stringify(ll) === JSON.stringify(['Reviewer', 'Approver', 'Reviewer 3', 'Reviewer 4']) && !!bt2 && bt2.disabled && !document.getElementById('journalAddTextBtn').disabled,
        JSON.stringify(ll) + '; button ' + (bt2 && bt2.disabled ? 'off' : 'on'));
    // the page's reading of an autofill= text: the server's (report_auth.php penumbraAutofillParse), case by case
    var CS = window.__LK_CASES || { cases: [], serverOnly: [] }, pbad = [];
    var norm = function (x) { return x ? { table: x.table, column: x.column, valueColumn: x.valueColumn || '', condition: x.condition || '', isExpression: !!x.isExpression } : null; };
    CS.cases.forEach(function (c) { var g = norm(JH.parseAutofill(c.src)); if (JSON.stringify(g) !== JSON.stringify(c.want)) pbad.push(JSON.stringify(c.src) + ' -> ' + JSON.stringify(g)); });
    CS.serverOnly.forEach(function (c) { var g = JH.parseAutofill(c.src); if (g !== null) pbad.push(JSON.stringify(c.src) + ' (the server\'s only) -> ' + JSON.stringify(g)); });
    rec('LS-parse', CS.cases.length === 25 && CS.serverOnly.length === 2 && !pbad.length, pbad.join('; ') || 'all ' + (CS.cases.length + CS.serverOnly.length) + ' as the server reads them');
    // (sweepfix MD2) a date prompt's autofill= is the range of its days (its MIN and MAX), not values to pick: not offered, a
    // date-range prompt's neither
    var SQLD = "SELECT * FROM JR_FIXTURE WHERE D = '[PROMPT;name=dd;label=Due Date;type=Date;autofill=AWARD.START_DATE]'\n"
             + "AND R = '[PROMPT;name=dr;label=Award Period;type=date-range;autofill=AWARD.END_DATE]'\n"
             + "AND S = '[PROMPT;name=sp;label=Sponsor;autofill=SPONSORS.NAME]'";
    if (cm && cm.CodeMirror) cm.CodeMirror.setValue(SQLD); else $('#sqlQuery').val(SQLD);
    if (window.Penumbra.syncJournalRowConfigUI) window.Penumbra.syncJournalRowConfigUI();
    F.render(); await sleep(250);
    var dsel = lst.querySelector('.journal-field-def[data-key="reviewer"] .journal-lookup-from');
    var dopts = dsel ? Array.prototype.map.call(dsel.options, function (o) { return o.textContent; }) : null;
    if (cm && cm.CodeMirror) cm.CodeMirror.setValue(SQLP); else $('#sqlQuery').val(SQLP);
    if (window.Penumbra.syncJournalRowConfigUI) window.Penumbra.syncJournalRowConfigUI();
    F.render(); await sleep(150);
    rec('LS-dateprompt', !!dopts && dopts.indexOf('Sponsor: SPONSORS.NAME') >= 0 && !dopts.some(function (t) { return /^(Due Date|Award Period)/.test(t); }), JSON.stringify(dopts));
  };

  // Who / when on: "Reviewer set by" / "set on" (a text column's words, TL8); the searches read them; a snapshot's columns
  S.lookupwho = async function () {
    var heads = Array.prototype.map.call(document.querySelectorAll('#tableHeader th'), function (h) { return h.textContent.replace(/[\u25B2\u25BC]/g, '').trim(); });
    rec('LW-heads', heads.indexOf('Reviewer set by') >= 0 && heads.indexOf('Reviewer set on') >= 0 && heads.indexOf('Progress by') >= 0 && heads.indexOf('Reviewer by') < 0, JSON.stringify(heads));
    var r3 = flatRows()[2], by = r3.querySelector('td[data-column="__JOURNAL_BY__reviewer"]'), on = r3.querySelector('td[data-column="__JOURNAL_ON__reviewer"]');
    rec('LW-cells', !!by && by.textContent === 'lee' && !!on && on.textContent === '2026-12-18', (by ? by.textContent : 'no by') + ' / ' + (on ? on.textContent : 'no on'));
    var a = await search('Reviewer set by = lee'), b = await search('Reviewer set on = 2026-12-17');
    await search('');
    rec('LW-search', JSON.stringify(a) === '[2]' && JSON.stringify(srt(b)) === '[6,9]', JSON.stringify([a, b]));
    var so = window.Penumbra.journalSnapOnlyCol, sn = so ? ['REVIEWER', 'REVIEWER SET BY', 'Reviewer set on', 'OWNER SET BY', 'REVIEWER SET BY_2', 'REVIEWER BY'].map(so) : null;
    rec('LW-snap', !!sn && JSON.stringify(sn) === JSON.stringify([true, true, true, true, true, false]), JSON.stringify(sn));
  };

  // A card's pill is the lookup cell's button: the label, "+ Reviewer" when empty; the box at once, at the pill; a pick
  S.lookupcards = async function () {
    var C = window.Penumbra.cards, PS = LSENT.toUpperCase();
    if (!C) { rec('LD-pill', false, 'no card view in the page'); return; }
    if (!window.Penumbra.fields.loaded()) {   // see S.datecards
      window.Penumbra.journalHost.reload({ quiet: true });
      await until(function () { return window.Penumbra.fields.loaded(); }, 5000);
      await sleep(300);
    }
    C.setReport({ title: 'PROTOCOL NO.', pill: PS, fields: [PS, 'PROTOCOL TYPE'] });
    C.set('cards');
    await until(function () { return document.querySelectorAll('#pnbCardsHost .pnb-card').length > 0; }, 6000);
    await sleep(300);
    function pillOf(rk) {
      var b = document.querySelector('#pnbCardsHost .pnb-card-pill .journal-field-cell[data-toggle-key="reviewer"][data-row-key="' + CSS.escape(rk) + '"]');
      var c = b ? b.closest('.pnb-card') : null;
      return c ? c.querySelector('.pnb-card-pill.has-field > .journal-field-cell') : null;
    }
    var p1 = pillOf(K[1]), p5 = pillOf(K[5]), p10 = pillOf(K10), after = p1 ? getComputedStyle(p1, '::after').content : '';
    rec('LD-pill', !!p1 && p1.classList.contains('is-empty') && after.indexOf('+ Reviewer') >= 0 && !!p5 && xText(p5) === JOHN && !!p10 && xText(p10) === WHO && !p10.querySelector('b'),
        (p1 ? p1.outerHTML.slice(0, 200) : 'no pill') + ' | ' + after + ' | ' + (p5 ? p5.textContent : 'no K23 pill'));
    if (!p1) return;
    p1.scrollIntoView({ block: 'center' });
    await sleep(250);
    p1 = pillOf(K[1]);
    var n0 = posts();
    clickEl(p1);
    await until(function () { return !!xBox(); }, 3000);
    await sleep(100);
    var atPill = xBox() ? boxAt(xBox().getBoundingClientRect(), p1.getBoundingClientRect()) : false, noMenu = !menuEl();
    if (xIn()) { await lSearch('Doe, Pat'); xKey('Enter'); }
    await until(function () { return posts() > n0; }, 3000); await sleep(500);
    var post = lastPost(), p1b = pillOf(K[1]);
    rec('LD-box', atPill && noMenu && !!post && post.row_key === K[1] && post.value === '002222' + US + 'Doe, Pat' && post.prev === null && !!p1b && xText(p1b) === 'Doe, Pat',
        JSON.stringify([atPill, noMenu, post, p1b ? p1b.textContent : null]));
  };

  // ---- (2026-12-20, TEXT_LOOKUP_SPEC.md section 16) the sweep's fixes ----------------------------------------------------
  // textfix: the text column (K3, K23 "Call the PI", K7 accented, K10 markup); lookupfix: the lookup column (K3 Jane, K23 /
  // K7 the two Johns, K10 typed by hand); datefix: the date column. Rows 2, 4, 5 and 6 hold nothing in any of them.
  var E2 = keyOf(1), E4 = keyOf(3), E5 = keyOf(4), E6 = keyOf(5);
  function toastBtn(label) {   // the newest toast button that reads label
    var bs = document.querySelectorAll('#action_overlay .pnb-field-anyway');
    for (var i = bs.length - 1; i >= 0; i--) if (bs[i].textContent === label) return bs[i];
    return null;
  }
  function toastWith(txt) {   // the newest toast that holds txt
    var ps = document.querySelectorAll('#action_overlay p');
    for (var i = ps.length - 1; i >= 0; i--) if (ps[i].textContent.indexOf(txt) >= 0) return ps[i];
    return null;
  }
  function activeCol() { var a = document.activeElement; return a ? (a.getAttribute('data-column') || a.id || a.tagName) : null; }
  async function xOpen(rk) { var c = xCell(rk); if (c) clickEl(c); await until(function () { return !!xBox(); }, 3000); await sleep(80); }
  async function xSaveAs(rk, text) {   // the row's box, the text typed, Enter: the save it sent (null: none)
    var n = posts();
    await xOpen(rk);
    if (xIn()) { xTypeIf(text); await sleep(30); xKeyIf('Enter'); }
    await until(function () { return posts() > n; }, 3000); await sleep(300);
    return posts() > n ? lastPost() : null;
  }
  async function xBulkBox() {   // the heading's Set... box
    closeMenu(); await sleep(100);
    rclick(xHead());
    await until(function () { return !!actItem('fieldBulk'); }, 3000);
    var it = actItem('fieldBulk');
    if (it) { clickEl(it); await until(function () { return !!subItem('Set' + ELL); }, 3000); }
    var si = subItem('Set' + ELL);
    if (si) clickEl(si);
    await until(function () { return !!xBox(); }, 3000); await sleep(80);
  }
  function xTypeIf(v) { if (xIn()) xType(v); }
  function xKeyIf(k) { if (xIn()) xKey(k); }   // (a box a build did not open: the check says so, the scenario goes on)
  async function quietReload(done) { window.Penumbra.journalHost.reload({ quiet: true }); await until(done, 4000); await sleep(200); }

  S.textfix = async function () {
    var F = window.Penumbra.fields, I = F._internals, JH = window.Penumbra.journalHost;
    // SJ3: a direction control goes; a text of characters that show nothing is empty (a joiner inside a text stays)
    var C = I.cleanText;
    var cl = [C('a\u202Eb\u2066c\u2069'), C('\u200B'), C(' \u200B\uFEFF\u2060 '), C('\u200D\uD83D\uDE00'), C('x\u200By'), C('\u3164\u115F'), C('\uDB40\uDC20\u2800'), C('\u00AD')];
    rec('XF-clean', JSON.stringify(cl) === JSON.stringify(['abc', '', '', '\u200D\uD83D\uDE00', 'x\u200By', '', '', '']), JSON.stringify(cl));
    var n0 = posts();
    await xOpen(E2);
    if (xIn()) { xTypeIf('\u200B\u2060'); await sleep(30); }
    var zw = { says: xSays() };
    if (xIn()) xKeyIf('Enter');
    await sleep(250);
    zw.open = !!xBox(); zw.sent = posts() - n0;
    await lCloseBox();
    var pd = await xSaveAs(E2, 'Go\u202E ahead');
    rec('XF-clean-box', zw.says === 'Empty: Save clears Next step on this row.' && !zw.open && zw.sent === 0 && !!pd && pd.value === 'Go ahead' && pd.prev === null && xServer(E2) === 'Go ahead',
        JSON.stringify([zw, pd]));
    // FU2: someone's text a quiet reload brought in under an open box: its save sends the text the box opened on (a conflict)
    xToastsX(); await sleep(50);
    var n1 = posts();
    await xOpen(K[7]);
    var v1 = xIn() ? xIn().value : null;
    window.__J.fields.nextstep[K[7]] = { v: 'Theirs now', by: 'pat', at: '2026-12-20 08:00:00' };
    await quietReload(function () { return F.valueOf('nextstep', K[7]) === 'Theirs now'; });
    var open1 = !!xBox();
    if (xIn()) { xTypeIf('Mine now'); await sleep(30); xKeyIf('Enter'); }
    await until(function () { return posts() > n1; }, 3000); await sleep(300);
    var pp = lastPost();
    rec('XF-prev', v1 === RESUME && open1 && !!pp && pp.row_key === K[7] && pp.prev === RESUME && pp.value === 'Mine now' && xServer(K[7]) === 'Theirs now' && xText(xCell(K[7])) === 'Theirs now'
        && !!toastBtn('Use mine anyway') && toastText().indexOf('was changed to ' + LQ + 'Theirs now' + RQ + ' by pat') >= 0, JSON.stringify([v1, open1, pp]) + ' | ' + toastText().slice(-240));
    // FU4: a text replaced or cleared: the toast names what the row held and offers it back; Undo sends it, this save's as prev
    xToastsX(); await sleep(50);
    var pu = await xSaveAs(K10, 'Sent the reply');
    var ut = toastText(), ub = toastBtn('Undo'), nU = posts();
    if (ub) clickEl(ub);
    await until(function () { return posts() > nU; }, 3000); await sleep(300);
    var pb = lastPost(), dn = toastWith('UNDONE');
    rec('XF-undo', !!pu && pu.prev === MARK && pu.value === 'Sent the reply' && ut.indexOf('Saved ' + LQ + 'Sent the reply' + RQ + ' in Next step' + onRow(K10) + '. It was ' + LQ + MARK + RQ + '.') >= 0 && !!ub
        && posts() === nU + 1 && !!pb && pb.row_key === K10 && pb.value === MARK && pb.prev === 'Sent the reply' && xServer(K10) === MARK && xText(xCell(K10)) === MARK
        && !!dn && dn.textContent.indexOf('UNDONE: Next step' + onRow(K10) + ' is ' + LQ + MARK + RQ + ' again.') >= 0 && !dn.querySelector('.pnb-field-anyway'),
        JSON.stringify([pu, pb]) + ' | ' + ut.slice(-200) + ' | ' + (dn ? dn.textContent : 'no UNDONE toast'));
    xToastsX(); await sleep(50);
    var nC = posts();
    await xOpen(K[3]);
    var clr = xBox() ? xBox().querySelector('.pnb-textbox-clear') : null;
    if (clr) clickEl(clr);
    await until(function () { return posts() > nC; }, 3000); await sleep(300);
    var pc = lastPost(), ct = toastText(), cb = toastBtn('Undo');
    if (cb) clickEl(cb);
    await until(function () { return posts() > nC + 1; }, 3000); await sleep(300);
    var pcb = lastPost();
    rec('XF-undo-clear', !!pc && pc.value === null && pc.prev === CALL && ct.indexOf('Cleared Next step' + onRow(K[3]) + '. It was ' + LQ + CALL + RQ + '.') >= 0 && !!cb
        && posts() === nC + 2 && !!pcb && pcb.value === CALL && pcb.prev === null && xServer(K[3]) === CALL, JSON.stringify([pc, pcb]) + ' | ' + ct.slice(-200));
    // ...not for a text the row held from before a rule (the server would not take it as a new one), nor for a first text
    xToastsX(); await sleep(50);
    window.__J.fields.nextstep[K[5]] = { v: 'Old\u202Etext', by: 'kim', at: '2026-12-01 09:00:00' };
    await quietReload(function () { return F.valueOf('nextstep', K[5]) === 'Old\u202Etext'; });
    var ph = await xSaveAs(K[5], 'Replaced it'), phU = !!toastBtn('Undo');
    xToastsX(); await sleep(50);
    var pe = await xSaveAs(E4, 'Brand new'), peU = !!toastBtn('Undo');
    var U = I.undoable || function () { return null; }, und = [U({ type: 'text' }, 'ok'), U({ type: 'text' }, 'a\u202Eb'), U({ type: 'text' }, '\u200B'), U({ type: 'text' }, ''),
                               U({ type: 'lookup' }, '001234\u001fSmith, Jane'), U({ type: 'lookup' }, '00\u202E12\u001fSmith, Jane'), U({ type: 'lookup' }, 'Typed by hand')];
    rec('XF-undo-not', !!ph && ph.prev === 'Old\u202Etext' && ph.value === 'Replaced it' && !phU && !!pe && pe.prev === null && pe.value === 'Brand new' && !peU
        && JSON.stringify(und) === '[true,false,false,false,true,false,true]', JSON.stringify([ph, phU, pe, peU, und]));
    // ...and the history card quotes a text whole (it cut at 80)
    var LONG = 'Ask the sponsor about the budget ' + new Array(9).join('and the timeline ') + 'by Friday';
    window.__HIST_EVENTS = { nextstep: [
      { by: 'kim', at: '2026-12-18 09:00:00', from: null, to: LONG, from_label: null, to_label: null, bulk: false },
      { by: 'lee', at: '2026-12-19 09:00:00', from: LONG, to: 'Short one', from_label: null, to_label: null, bulk: false }] };
    var hc = xCell(E6);   // scrolled to first: a focus that scrolls the page closes the card (and the one waiting to open); (ntsweep) a row whose card was not open yet: an open card's history is asked for again after a reload
    if (hc) { hc.scrollIntoView({ block: 'center' }); await sleep(200); hc.focus(); }
    await until(function () { var p = document.getElementById('pnbFieldHistPop'); return !!p && p.style.display !== 'none' && p.textContent.indexOf('Short one') >= 0; }, 3000);
    var hp = document.getElementById('pnbFieldHistPop'), ht = hp ? hp.textContent : '';
    window.__HIST_EVENTS = null;
    if (hc) hc.blur();
    await sleep(100);
    rec('XF-hist', LONG.length > 150 && ht.indexOf(LQ + LONG + RQ) >= 0, LONG.length + ' | ' + ht.slice(0, 500));
    // FU3: a save that failed: the toast's Edit it again opens the box with the text, the row's value it started from kept
    xToastsX(); await sleep(50);
    window.__FIELD_FAIL = true;
    var pf = await xSaveAs(K[3], 'Retry me');
    var fb = { cell: xText(xCell(K[3])), btn: toastBtn('Edit it again'), err: toastText() };
    window.__FIELD_FAIL = false;
    if (fb.btn) clickEl(fb.btn);
    await until(function () { return !!xBox(); }, 3000); await sleep(150);
    var re = { v: xIn() ? xIn().value : null, says: xSays(), stays: !!fb.btn && document.contains(fb.btn) && !fb.btn.disabled };
    var nR = posts();
    if (xIn()) xKeyIf('Enter');
    await until(function () { return posts() > nR; }, 3000); await sleep(300);
    var pr = lastPost();
    rec('XF-again', !!pf && pf.value === 'Retry me' && pf.prev === CALL && fb.cell === CALL && !!fb.btn && fb.err.indexOf('ERROR: Pick lists need an update to the journal tables first.') >= 0
        && re.v === 'Retry me' && re.says === 'Not saved yet: Save tries again. 8 of 500 characters' && re.stays
        && !!pr && pr.value === 'Retry me' && pr.prev === CALL && xServer(K[3]) === 'Retry me', JSON.stringify([pf, fb.cell, !!fb.btn, re, pr]) + ' | ' + fb.err.slice(-200));
    // ...the sign-in ran out under it, as main.js's page-wide net reads that (the net opens the sign-in dialog)
    var SL = I.signInLost || function () { return null; }, hdr = function (v) { return function (n) { return String(n).toLowerCase() === 'x-penumbra-auth' ? v : null; }; };
    var sl = [SL({ status: 403, getResponseHeader: hdr('expired'), responseText: '{"status":"error"}' }, 'error'),
              SL({ status: 0, getResponseHeader: hdr(null), responseText: '' }, 'error'),
              SL({ status: 200, getResponseHeader: hdr(null), responseText: '<!DOCTYPE html><html><body>Sign in</body></html>' }, 'parsererror'),
              SL({ status: 302, getResponseHeader: hdr(null), responseText: '  <html><head>' }, 'error'),
              SL({ status: 403, getResponseHeader: hdr(null), responseText: '{"status":"error","message":"You cannot edit this journal."}' }, 'error'),
              SL({ status: 0, statusText: 'abort', getResponseHeader: hdr(null) }, 'abort'),
              SL({ status: 500, getResponseHeader: hdr(null), responseText: '{"status":"error"}' }, 'error'),
              SL(null, 'error')];
    rec('XF-signin', JSON.stringify(sl) === '[true,true,true,false,false,false,false,false]', JSON.stringify(sl));
    xToastsX(); await sleep(50);
    var ajax0 = jQuery.ajax;
    jQuery.ajax = function (a, b) {
      var o = (typeof a === 'string') ? jQuery.extend({ url: a }, b || {}) : (a || {});
      if (!/manage_journal\.php\?action=set_field\b/.test(String(o.url || ''))) return ajax0.apply(this, arguments);
      var d = jQuery.Deferred();
      setTimeout(function () { d.reject({ status: 0, statusText: 'error', responseText: '', getResponseHeader: function () { return null; } }, 'error', ''); }, 20);
      var pz = d.promise(); pz.abort = function () { }; return pz;
    };
    try {
      await xOpen(K[7]);
      if (xIn()) { xTypeIf('Lost sign-in'); await sleep(30); xKeyIf('Enter'); }
      await sleep(400);
    } finally { jQuery.ajax = ajax0; }
    var st = toastText(), sb = toastBtn('Edit it again');
    rec('XF-signin-save', st.indexOf('Not saved: your sign-in has expired. Sign in again, then try once more.') >= 0 && !!sb && xText(xCell(K[7])) === 'Theirs now', st.slice(-240));
    // FU9: Escape on the list puts back what was typed, not the text of the list's last search (a few keys behind)
    await lCloseBox();
    if (F.valueOf('nextstep', K10) !== MARK) {   // its own row's text (XF-undo put it back; a build without Undo did not)
      window.__J.fields.nextstep[K10] = { v: MARK, by: 'harness', at: '2026-12-20 09:00:00' };
      await quietReload(function () { return F.valueOf('nextstep', K10) === MARK; });
    }
    await xOpen(E6);
    xTypeIf('wai');
    await until(function () { var l = xList(); return !!l && l.length === 1 && l[0] === MARK; }, 2000); await sleep(50);
    xTypeIf('wait');   // typed on: the list is still the one for "wai" (its next search waits for the typing to stop)
    xKeyIf('ArrowDown');
    var reached9 = (xIn() ? xIn().value : null);
    xKeyIf('Escape');
    var back9 = xIn() ? xIn().value : null, list9 = xList();
    await sleep(200);
    // FU7: Down past the last match: the text typed back, and the line says it again (it named the match left)
    xTypeIf('wait');
    await until(function () { var l = xList(); return !!l && l.length === 1 && l[0] === MARK; }, 2000); await sleep(80);
    var says0 = xSays();
    xKeyIf('ArrowDown'); await sleep(80);
    var v1a = (xIn() ? xIn().value : null), says1 = xSays();
    xKeyIf('ArrowDown'); await sleep(80);
    var v2a = (xIn() ? xIn().value : null), says2 = xSays();
    await lCloseBox();
    rec('XF-arrows', reached9 === MARK && back9 === 'wait' && !list9 && says0 === '4 of 500 characters' && v1a === MARK && says1 === MARK.length + ' of 500 characters'
        && v2a === 'wait' && says2 === '4 of 500 characters', JSON.stringify([reached9, back9, list9, says0, v1a, says1, v2a, says2]));
    // MD3: sorted, a text column sorts as a text column of the data does: empty cells first, its dates as dates
    var DK = [keyOf(10), keyOf(11), keyOf(12)], DT = ['3/1/2026', '12/5/2025', '1/15/2026'];
    DK.forEach(function (rk, i) { window.__J.fields.nextstep[rk] = { v: DT[i], by: 'kim', at: '2026-12-20 09:00:00' }; });
    await quietReload(function () { return F.valueOf('nextstep', DK[2]) === DT[2]; });
    clickEl(xHead());
    await sleep(700);
    var seq = flatRows().map(function (tr) { var cc = tr.querySelector('td[data-column="' + XSENT + '"] .journal-field-cell'); return cc ? xText(cc) : '?'; });
    var di = ['12/5/2025', '1/15/2026', '3/1/2026'].map(function (t) { return seq.indexOf(t); }), ff = -1;
    for (var q = 0; q < seq.length && ff < 0; q++) if (seq[q]) ff = q;
    rec('XF-sort', di[0] >= 0 && di[0] < di[1] && di[1] < di[2] && ff > 0 && seq.slice(ff).every(function (t) { return !!t; }), JSON.stringify(seq));
    // FU12: the heading's box, closed: the focus back on the heading (it fell to the page)
    var asked = [];
    window.confirm = function (m) { asked.push(m); return true; };
    await xBulkBox();
    var bo = !!xBox();
    if (xIn()) xKeyIf('Escape');
    await sleep(150);
    rec('XF-head', bo && !xBox() && document.activeElement === xHead(), JSON.stringify([bo, !!xBox(), activeCol()]));
    // FU3: the heading's Set... that failed: Edit it again opens the box for those rows with the text
    xToastsX(); await sleep(50);
    window.__BULK_FAIL = true;
    var nB = bulkPosts().length;
    await xBulkBox();
    var lb0 = xBox() ? xBox().querySelector('#pnbTextBoxLbl').textContent : '';
    if (xIn()) { xTypeIf('All of them'); await sleep(30); xKeyIf('Enter'); }
    await until(function () { return bulkPosts().length > nB; }, 3000); await sleep(300);
    var bf = { btn: toastBtn('Edit it again'), err: toastText() };
    window.__BULK_FAIL = false;
    if (bf.btn) clickEl(bf.btn);
    await until(function () { return !!xBox(); }, 3000); await sleep(150);
    var br = { lbl: xBox() ? xBox().querySelector('#pnbTextBoxLbl').textContent : '', v: xIn() ? xIn().value : null, says: xSays() };
    if (xIn()) xKeyIf('Enter');
    await until(function () { return bulkPosts().length > nB + 1; }, 3000); await sleep(300);
    var bp = bulkPosts()[bulkPosts().length - 1], vals = bp ? Object.keys(bp.values || {}).map(function (k) { return bp.values[k]; }) : [];
    rec('XF-again-bulk', !!bf.btn && bf.err.indexOf('ERROR: The values could not be saved (harness).') >= 0 && /^Next step for \d+ rows$/.test(lb0) && br.lbl === lb0 && br.v === 'All of them'
        && br.says === 'Not saved yet: Save tries again. 11 of 500 characters' && !!bp && vals.length > 1 && vals.every(function (v) { return v === 'All of them'; }) && asked.length === 2,
        JSON.stringify([bf.err.slice(-160), lb0, br, vals.length, asked.length]));
  };

  S.lookupfix = async function () {
    var F = window.Penumbra.fields, I = F._internals, JH = window.Penumbra.journalHost;
    // FU6: two matches of one name each say their ID (jQuery UI reads out a match's aria-label, else its name: the same twice)
    await lOpen(E2);
    await lSearch('smi');
    await until(function () { return !!xList(); }, 3000); await sleep(50);
    var al = Array.prototype.map.call(xBox() ? xBox().querySelectorAll('ul.ui-autocomplete li.ui-menu-item') : [], function (li) { return li.getAttribute('aria-label'); });
    await lDown(2);
    await sleep(250);   // jQuery UI writes its live region 100 ms after the focus
    var lrs = Array.prototype.filter.call(document.querySelectorAll('[role="status"]'), function (x) { return x.classList.contains('ui-helper-hidden-accessible') && x.textContent; });
    var lrt = lrs.length ? lrs[lrs.length - 1].textContent : '';
    await lCloseBox();
    rec('KF-twins', JSON.stringify(al) === JSON.stringify([null, JOHN + ' (ID 004321)', JOHN + ' (ID 009999)', null]) && lrt === JOHN + ' (ID 004321)', JSON.stringify([al, lrt]));
    // FU7: Down past the last match: the line says the text typed again (it named the match left)
    await lOpen(E2);
    await lSearch('Smith, Ja');
    await until(function () { var l = xList(); return !!l && l.length === 1; }, 3000); await sleep(50);
    var ls0 = xSays();
    await lDown(1);
    var ls1 = xSays();
    await lDown(1);
    var ls2 = xSays(), lv2 = xIn() ? xIn().value : null;
    await lCloseBox();
    rec('KF-arrows', ls1 === 'From the list (ID 001234).' && lv2 === 'Smith, Ja' && ls2 === ls0 && ls0 !== ls1, JSON.stringify([ls0, ls1, lv2, ls2]));
    // FU8: Enter before the matches came: the save waits for them, and a name typed as one match's keeps its ID
    window.__LOOKUP_MODE = 'slow';
    var nA = posts(), qa0 = lAsks().length;
    await lOpen(E2);
    xTypeIf('Doe, Pat');
    await until(function () { return lAsks().length > qa0; }, 3000);
    xKeyIf('Enter'); await sleep(150);
    var w8 = { open: !!xBox(), sent: posts() - nA, says: xSays() };
    await until(function () { return posts() > nA; }, 3000); await sleep(300);
    var p8 = lastPost();
    window.__LOOKUP_MODE = '';
    rec('KF-early', w8.open && w8.sent === 0 && w8.says === 'Saves when the matches arrive\u2026' && !!p8 && p8.row_key === E2 && p8.value === '002222' + US + 'Doe, Pat' && p8.prev === null && !xBox(),
        JSON.stringify([w8, p8]));
    // ...Enter while the search waits for the typing to stop: it goes now, the save after it
    var nB2 = posts(), qb0 = lAsks().length;
    await lOpen(E4);
    xTypeIf('Jones, Ann');
    xKeyIf('Enter');
    var asked8 = lAsks().length - qb0;
    await until(function () { return posts() > nB2; }, 3000); await sleep(300);
    var p8b = lastPost();
    rec('KF-early-now', asked8 === 1 && !!p8b && p8b.row_key === E4 && p8b.value === '003333' + US + 'Jones, Ann' && p8b.prev === null, JSON.stringify([asked8, p8b]));
    // ...typing on drops the save that waited
    window.__LOOKUP_MODE = 'slow';
    var nC2 = posts(), qc0 = lAsks().length;
    await lOpen(E5);
    xTypeIf('Smithers, Waylon');
    await until(function () { return lAsks().length > qc0; }, 3000);
    xKeyIf('Enter'); await sleep(80);
    xTypeIf('Smithers, Way');
    await sleep(1500);
    var c8 = { sent: posts() - nC2, open: !!xBox() };
    window.__LOOKUP_MODE = '';
    await lCloseBox();
    rec('KF-early-typed', c8.sent === 0 && c8.open, JSON.stringify(c8));
    // ...a strict column's text that reads as two people: the list opens, nothing is saved
    var rdef = (window._penumbraJournalFields || []).filter(function (fd) { return fd.key === 'reviewer'; })[0];
    if (rdef) rdef.strict = true;
    window.__LOOKUP_MODE = 'slow';
    var nD = posts(), qd0 = lAsks().length;
    await lOpen(E5);
    xTypeIf('Smith, John');
    await until(function () { return lAsks().length > qd0; }, 3000);
    xKeyIf('Enter');
    await until(function () { return !!xList(); }, 3000); await sleep(150);
    var d8 = { sent: posts() - nD, list: xList(), says: xSays(), bad: lBad() };
    window.__LOOKUP_MODE = '';
    await lCloseBox();
    if (rdef) rdef.strict = false;
    rec('KF-early-strict', d8.sent === 0 && !!d8.list && d8.list.length === 2 && d8.says === 'More than one match reads that: pick one from the list.' && d8.bad, JSON.stringify(d8));
    // FU5: a report with a password: the box says why it cannot search (it said "Reload the page"), and asks nothing
    var encOrig = JH.encrypted, qe0 = lAsks().length;
    JH.encrypted = function () { return true; };
    await lOpen(E6);
    xTypeIf('smi');
    await until(function () { return lBad(); }, 2000); await sleep(100);
    var enc = { says: xSays(), bad: lBad(), asks: lAsks().length - qe0, open: !!xBox() };
    JH.encrypted = encOrig;
    await lCloseBox();
    rec('KF-enc', enc.says === 'This report has a password, so its lookup columns cannot look anything up: the server cannot read the report. Save keeps it as typed, with no ID.' && enc.bad && enc.asks === 0 && enc.open,
        JSON.stringify(enc));
    // FU3: a lookup's save that failed: Edit it again opens the box on the pick, its ID kept
    xToastsX(); await sleep(50);
    window.__FIELD_FAIL = true;
    var nG = posts();
    await lOpen(E6);
    await lSearch('Doe, Pat');
    xKeyIf('Enter');
    await until(function () { return posts() > nG; }, 3000); await sleep(300);
    var gpost = lastPost(), gb = toastBtn('Edit it again');
    window.__FIELD_FAIL = false;
    if (gb) clickEl(gb);
    await until(function () { return !!xBox(); }, 3000); await sleep(150);
    var gre = { v: xIn() ? xIn().value : null, says: xSays() }, nG2 = posts();
    if (xIn()) xKeyIf('Enter');
    await until(function () { return posts() > nG2; }, 3000); await sleep(300);
    var gp2 = lastPost();
    rec('KF-again', !!gpost && gpost.value === '002222' + US + 'Doe, Pat' && !!gb && gre.v === 'Doe, Pat' && gre.says === 'Not saved yet (ID 002222): Save tries again.'
        && posts() === nG2 + 1 && !!gp2 && gp2.value === '002222' + US + 'Doe, Pat' && gp2.prev === null && lServer(E6) === '002222' + US + 'Doe, Pat', JSON.stringify([gpost, gre, gp2]));
    // FU11: a load's redraw of the editor waits while someone is in one of its boxes, and comes once they leave it
    if (window.Penumbra.syncJournalRowConfigUI) window.Penumbra.syncJournalRowConfigUI();
    F.render(); await sleep(200);
    var lst = document.getElementById('journalFieldList');
    for (var el0 = lst; el0 && el0 !== document.body; el0 = el0.parentElement) if (getComputedStyle(el0).display === 'none') el0.style.display = 'block';
    var lin = lst ? lst.querySelector('.journal-field-def[data-key="reviewer"] .journal-field-def-label') : null;
    if (lin) { lin.focus(); lin.value = 'Reviewer (typing)'; }
    window.__J.fields.status[E2] = { v: 'o1', by: 'kim', at: '2026-12-20 09:00:00' };   // someone's pick: the load draws the editor again (its retired counts)
    await quietReload(function () { return F.valueOf('status', E2) === 'o1'; });
    var kept = { same: !!lin && document.contains(lin), v: lin ? lin.value : null, focus: !!lin && document.activeElement === lin };
    if (lin) { lin.value = 'Reviewer'; lin.blur(); }
    await sleep(200);
    var redrawn = !!lin && !document.contains(lin) && !!lst.querySelector('.journal-field-def[data-key="reviewer"] .journal-field-def-label');
    rec('KF-editor', kept.same && kept.v === 'Reviewer (typing)' && kept.focus && redrawn, JSON.stringify([kept, redrawn]));
    // MD5: a lookup's prompt as it is saved and read back: 100 characters at most, never half an emoji
    var LBL = new Array(100).join('A') + '\uD83D\uDE00' + new Array(21).join('B'), A99 = new Array(100).join('A');
    var SQLL = "SELECT * FROM JR_FIXTURE WHERE PI = '[PROMPT;name=pi;label=" + LBL + ";autofill=" + LSRC + "]'";
    var cm = document.querySelector('.CodeMirror');
    if (cm && cm.CodeMirror) cm.CodeMirror.setValue(SQLL); else $('#sqlQuery').val(SQLL);
    if (window.Penumbra.syncJournalRowConfigUI) window.Penumbra.syncJournalRowConfigUI();
    F.render(); await sleep(250);
    var addL = document.getElementById('journalAddLookupBtn'), nF = (window._penumbraJournalFields || []).length;
    if (addL) clickEl(addL);
    await until(function () { return (window._penumbraJournalFields || []).length > nF; }, 3000); await sleep(300);
    var nf = (window._penumbraJournalFields || [])[nF] || {};
    var stt = JR.buildStateObject ? JR.buildStateObject() : null, sj = (stt && stt.viewOptions && stt.viewOptions.journalFields) || [];
    var sv = sj.filter(function (fd) { return fd.key === nf.key; })[0] || {};
    var cl5 = JR.penumbraCleanJournalFields ? JR.penumbraCleanJournalFields(sj, []) : [], cv = cl5.filter(function (fd) { return fd.key === nf.key; })[0] || {};
    rec('KF-fromprompt', nf.type === 'lookup' && nf.fromPrompt === A99 && sv.fromPrompt === A99 && cv.fromPrompt === A99 && !!I.fpClip && I.fpClip(LBL) === A99 && I.fpClip('  x  ') === 'x'
        && I.fpClip(new Array(121).join('c')).length === 100, JSON.stringify([nf.label, nf.fromPrompt, sv.fromPrompt, cv.fromPrompt]).slice(0, 500));
    // FU13: each lookup column's Try it its own: a second column's search no longer cancels the first's ("Searching..." for good)
    var tA = lst.querySelector('.journal-field-def[data-key="reviewer"] .journal-lookup-try-in'), tB = lst.querySelector('.journal-field-def[data-key="' + nf.key + '"] .journal-lookup-try-in');
    var sayOf = function (k) { var e = lst.querySelector('.journal-field-def[data-key="' + k + '"] .journal-lookup-try-says'); return e ? e.textContent : null; };
    var nT = lAsks().length;
    if (tA && tB) { tA.value = 'jones'; $(tA).trigger('input'); tB.value = 'doe, p'; $(tB).trigger('input'); }
    await until(function () { return sayOf('reviewer') === '1 match:' && sayOf(nf.key) === '1 match:'; }, 3000); await sleep(150);
    rec('KF-try-each', !!tA && !!tB && sayOf('reviewer') === '1 match:' && sayOf(nf.key) === '1 match:' && lAsks().length - nT === 2,
        JSON.stringify([sayOf('reviewer'), sayOf(nf.key), lAsks().length - nT]));
    // FU5: the report's Save refuses a password while it has lookup columns, before anything is sealed or sent; without one it saves
    window.confirm = function () { return true; }; window.alert = function () { };
    var dlg = document.getElementById('saveStateLightbox');
    if (!dlg) { dlg = document.createElement('div'); dlg.id = 'saveStateLightbox'; document.body.appendChild(dlg); }
    dlg.style.display = 'block';
    var dlgEl = function (tag, id, at) {
      var el = document.getElementById(id);
      if (!el) { el = document.createElement(tag); el.id = id; dlg.appendChild(el); }
      if (at.type) el.setAttribute('type', at.type);
      if ('value' in at) el.value = at.value;
      if ('checked' in at) el.checked = at.checked;
      if ('text' in at) el.textContent = at.text;
      return el;
    };
    dlgEl('input', 'serverSaveIdInput', { value: String(JH.reportId() || 'jrfix') });
    dlgEl('input', 'serverSaveTitleInput', { value: 'JR fixture' });
    dlgEl('input', 'serverSaveOverwriteCheckbox', { type: 'checkbox', checked: true });
    dlgEl('input', 'serverSaveAuthorized', { value: 'public' });
    dlgEl('input', 'reportTagsInput', { value: '' });
    var pwT = dlgEl('input', 'enableReportPassword', { type: 'checkbox', checked: true });
    dlgEl('input', 'serverSavePassword', { type: 'password', value: 'harness-pw-1' });
    dlgEl('input', 'serverSavePasswordConfirm', { type: 'password', value: 'harness-pw-1' });
    dlgEl('div', 'serverSaveStatus', { text: '' });
    var sBtn = dlgEl('button', 'confirmServerSaveBtn', { type: 'button', text: 'Save' });
    var ajax1 = jQuery.ajax, saves = [];
    jQuery.ajax = function (a, b) {
      var o = (typeof a === 'string') ? jQuery.extend({ url: a }, b || {}) : (a || {});
      if (!/save_server_state\.php/.test(String(o.url || ''))) return ajax1.apply(this, arguments);
      saves.push(String(o.data || '').slice(0, 80));
      var pz = jQuery.Deferred().promise(); pz.abort = function () { }; return pz;   // never answers: nothing after the request runs
    };
    var r1 = null, r2 = null;
    try {
      clickEl(sBtn);
      await until(function () { return /password/.test($('#serverSaveStatus').text()) || saves.length > 0; }, 5000); await sleep(200);
      r1 = { says: $('#serverSaveStatus').text(), bad: $('#serverSaveStatus').hasClass('save-error'), sent: saves.length, focus: document.activeElement === pwT };
      pwT.checked = false;
      clickEl(sBtn);
      await until(function () { return saves.length > 0; }, 5000); await sleep(200);
      r2 = { sent: saves.length, says: $('#serverSaveStatus').text() };
    } finally { jQuery.ajax = ajax1; }
    rec('KF-pwsave', !!r1 && r1.says === 'A report with a password cannot have lookup columns: the server could not read their lookups. Remove Reviewer, ' + nf.label
        + ' in View Options > Report Journal, or save without a password.' && r1.bad && r1.sent === 0 && r1.focus, JSON.stringify(r1));
    rec('KF-pwsave-off', !!r2 && r2.sent === 1, JSON.stringify(r2));
  };

  S.datefix = async function () {
    var F = window.Penumbra.fields;
    // FU2: someone's date a quiet reload brought in under an open box: its save sends the date the box opened on (a conflict)
    var n0 = posts();
    clickEl(dCell(K[3]));
    await until(function () { return !!actItem('date-pick'); }, 3000);
    clickEl(actItem('date-pick'));
    await until(function () { return !!box(); }, 3000); await sleep(80);
    window.__J.fields.due[K[3]] = { v: dIso(4), by: 'pat', at: '2026-12-20 08:00:00' };
    await quietReload(function () { return F.valueOf('due', K[3]) === dIso(4); });
    var open1 = !!box();
    if (boxIn()) { typeBox(dIso(6)); await sleep(50); keyEl(boxIn(), 'Enter'); }
    await until(function () { return posts() > n0; }, 3000); await sleep(300);
    var pp = lastPost();
    rec('DF-prev', open1 && !!pp && pp.row_key === K[3] && pp.prev === dIso(-3) && pp.value === dIso(6) && dServer(K[3]) === dIso(4),
        JSON.stringify([open1, pp, dServer(K[3])]) + ' | ' + toastText().slice(-200));
    // FU12: the heading's Pick a date..., closed: the focus back on the heading (it fell to the page)
    closeMenu(); await sleep(100);
    rclick(dHead());
    await until(function () { return !!actItem('fieldBulk'); }, 3000);
    var it = actItem('fieldBulk');
    if (it) { clickEl(it); await until(function () { return !!subItem('Pick a date' + ELL); }, 3000); }
    var pk = subItem('Pick a date' + ELL);
    if (pk) clickEl(pk);
    await until(function () { return !!box(); }, 3000); await sleep(80);
    var open2 = !!box();
    if (boxIn()) keyEl(boxIn(), 'Escape');
    await sleep(150);
    rec('DF-head', open2 && !box() && document.activeElement === dHead(), JSON.stringify([open2, !!box(), activeCol()]));
  };

  (async function () {
    try {
      await boot();
      if (!S[SCN]) throw new Error('unknown scenario ' + SCN);
      await S[SCN]();
      await sleep(50);
    } catch (e) {
      R.fatal = String((e && e.stack) || e);
    }
    R.errors = window.__errors.concat(window.__rejections).slice(0, 10);
    R.hookErr = [window.__JR_ERR, window.__JR_ERR2].filter(Boolean).join('; ');
    R.missing = window.__JR_MISSING || [];
    window.__JRRESULT = R;
    window.__JRDONE = true;
    var o = document.getElementById('out'); if (o) o.textContent = 'DONE';
  })();
})();
