// jlazy suite - browser half (2026-12-09). Runs ONE scenario (?scn=) against whichever main.js / penumbra_find.js the
// page loaded and publishes
//   window.__HCRESULT = { scn, fp: {...}, cen: {...}, w, info, errors } and window.__HCDONE = true.
// run.py loads the same scenario on the build BEFORE jlazy (every journal cell drawn) and on the build under test, and
// requires identical fingerprints (fp); the census (cen) and the quiet pass's writes (w) are asserted on the build under
// test alone.
//
// Fingerprints:
//   <step>        the flat table as displayed - every element, attribute and text of the head, the rows on screen and
//                 the totals footer; a row nobody sees keeps only its cells' skeleton (data-column / style / class) -
//                 and the totals footer again WHOLE (foot: worked out on every page, shown on the last one only) -
//                 or the grouped view / the cards, whole. The marks (data-pnb-lazy, data-pnb-jlz) are left out.
//   <step>:j      every row's journal cells (className, display, data-jsig, data-field-value, innerHTML) AFTER A FILL:
//                 a row whose cells wait is cloned and the clone drawn (Penumbra.journalLazyRow), so the page itself is
//                 not touched and the steps after see it as it was. A cell still waiting after that fill shows WAITING.
//   exports / copies / the cards' copy / Find's matches, whole (a digest, its length and a sample).
// Census (per step): journal cells waiting on a row on screen, rows marked jlz on screen, marked rows with a cell drawn,
// cells never drawn (no data-jsig) in the rows the search keeps (after a read of them all), the grouped view's waiting
// cells, the lazy registry's journal columns, the rows off the page still EMPTY.
(function () {
  var HC = window.__HC || {};
  var SCN = window.__SCN;
  var R = { scn: SCN, fp: {}, cen: {}, info: {}, notes: [] };
  function P() { return window.Penumbra || {}; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function hides() { return window.__HC_HIDES || 0; }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(20); return fn(); }
  async function sha(s) {
    if (s == null) return null;
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s)));
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('').slice(0, 16);
  }
  async function big(s) {
    s = (s == null) ? '' : String(s);
    return { sha: await sha(s), len: s.length, head: s.slice(0, 160), tail: s.slice(-160) };
  }
  function clickEl(el) { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); }
  function isJ(c) { return typeof c === 'string' && c.indexOf('__JOURNAL') === 0; }
  function T() { return document.getElementById('resultsTable'); }
  function bodyRows() { return Array.prototype.slice.call(document.querySelectorAll('#resultsTable > tbody > tr')); }
  function shownRow(tr) { return tr.style.display !== 'none' && !tr.classList.contains('search-hidden'); }
  function colId(name) { return isJ(name) ? name : String(window.__COLS.indexOf(name)); }

  // ---- fingerprints ---------------------------------------------------------------------------------------------
  function fpDom(root, opaqueHiddenRows) {
    var out = [];
    if (!root) return ['<missing>'];
    (function walk(el, depth, inHiddenRow) {
      for (var n = el.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) { var t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (t) out.push(depth + ' #' + t); continue; }
        if (n.nodeType !== 1) continue;
        var tag = n.tagName.toLowerCase();
        var col = n.getAttribute('data-column');
        var opaque = tag === 'td' && col !== '#' && inHiddenRow;
        var attrs = [];
        for (var i = 0; i < n.attributes.length; i++) {
          var a = n.attributes[i];
          if (a.name === 'data-pnb-lazy' || a.name === 'data-pnb-jlz') continue;   // the build under test's marks
          if (opaque && a.name !== 'data-column' && a.name !== 'style' && a.name !== 'class') continue;
          attrs.push(a.name + '=' + a.value);
        }
        attrs.sort();
        out.push(depth + ' <' + tag + (attrs.length ? ' ' + attrs.join(' ') : '') + '>' + (opaque ? ' [opaque]' : ''));
        if (!opaque) walk(n, depth + 1, inHiddenRow || (opaqueHiddenRows && tag === 'tr' && (n.style.display === 'none' || n.classList.contains('search-hidden'))));
      }
    })(root, 0, false);
    return out;
  }
  // foot: the totals row whole - it shows on the last page only (elsewhere a "View Last Page" link row), and its
  // cells are worked out on every page
  function fpFlat() {
    return { table: fpDom(T(), true), foot: fpDom(document.querySelector('#resultsTable > tfoot'), false),
             count: $('#resultCount').text(), page: $('#pageInfo').text() };
  }
  function fpGrouped() { return { groups: fpDom(document.getElementById('groupedResultsContainer'), false), count: $('#resultCount').text() }; }
  function fpJ() {
    var rows = bodyRows(), out = [], ctx = null, waitRows = 0, filled = 0;
    var lr = P().journalLazyRow, lc = P().journalLazyCtx;
    for (var r = 0; r < rows.length; r++) {
      var tr = rows[r], src = tr;
      if (tr.querySelector(':scope > td[data-pnb-lazy][data-column^="__JOURNAL"]')) {
        waitRows++;
        if (lr && lc) {
          if (!ctx) ctx = lc();
          src = tr.cloneNode(true);
          filled += lr(src, ctx, null) || 0;
        }
      }
      var cells = src.querySelectorAll(':scope > td[data-column^="__JOURNAL"]'), parts = [];
      for (var i = 0; i < cells.length; i++) {
        var c = cells[i];
        parts.push([c.getAttribute('data-column'), c.className, c.style.display, c.getAttribute('data-jsig'), c.getAttribute('data-field-value'),
                    c.hasAttribute('data-pnb-lazy') ? 'WAITING' : '', c.innerHTML].join(' ~ '));
      }
      var hash = src.querySelector(':scope > td[data-column="#"]');
      out.push((hash ? hash.textContent.trim() : '?') + (shownRow(tr) ? '' : ' (off)') + ' || ' + parts.join(' || '));
    }
    (R.info.jfill = R.info.jfill || []).push([waitRows, filled]);
    return out;
  }
  // ---- census ---------------------------------------------------------------------------------------------------
  function census() {
    var rows = bodyRows(), vis = Object.create(null);
    document.querySelectorAll('#resultsTable > thead > tr#tableHeader > th').forEach(function (th) { if (th.style.display !== 'none') vis[th.getAttribute('data-column')] = 1; });
    var c = { rows: rows.length, shown: 0, off: 0, offEmpty: 0, jCells: 0, jWait: 0, jWaitShown: 0, jWaitFull: 0,
              jUndrawn: 0, jUndrawnKept: 0, jlz: 0, jlzShown: 0, jlzBad: 0, firstWait: -1, dWait: 0, dWaitShownVis: 0,
              gCells: 0, gWait: 0, reg: null };
    for (var r = 0; r < rows.length; r++) {
      var tr = rows[r], shown = shownRow(tr), kept = !tr.classList.contains('search-hidden');
      if (shown) c.shown++; else c.off++;
      var jc = tr.querySelectorAll(':scope > td[data-column^="__JOURNAL"]'), w = 0, und = 0, empty = 0;
      for (var i = 0; i < jc.length; i++) {
        var td = jc[i];
        c.jCells++;
        if (!td.hasAttribute('data-pnb-lazy')) continue;
        w++; c.jWait++;
        if (td.innerHTML !== '') c.jWaitFull++; else empty++;
        if (shown) c.jWaitShown++;
        if (!td.hasAttribute('data-jsig')) { und++; c.jUndrawn++; if (kept) c.jUndrawnKept++; }
      }
      if (w && c.firstWait < 0) c.firstWait = r;
      var mark = tr.hasAttribute('data-pnb-jlz');
      if (mark) { c.jlz++; if (shown) c.jlzShown++; if (w !== jc.length) c.jlzBad++; }
      // a row off the page as the pass left it: every journal cell waiting, never drawn, EMPTY - and the row marked
      if (!shown && jc.length && w === jc.length && und === jc.length && empty === jc.length && mark) c.offEmpty++;
      for (var k = 0; k < tr.cells.length; k++) {
        var d = tr.cells[k];
        if (!d.hasAttribute('data-pnb-lazy') || isJ(d.getAttribute('data-column'))) continue;
        c.dWait++;
        if (shown && vis[d.getAttribute('data-column')]) c.dWaitShownVis++;
      }
    }
    var g = document.querySelectorAll('#groupedResultsContainer td');
    for (var j = 0; j < g.length; j++) { c.gCells++; if (g[j].hasAttribute('data-pnb-lazy')) c.gWait++; }
    try { var s = HC.lazyCols ? HC.lazyCols() : null; c.reg = s ? Array.from(s).filter(isJ).sort() : null; } catch (e) { c.reg = 'n/a'; }
    return c;
  }
  function snap(name) { R.fp[name] = fpFlat(); R.fp[name + ':j'] = fpJ(); R.cen[name] = census(); }
  function snapG(name) { R.fp[name] = fpGrouped(); R.fp[name + ':j'] = fpJ(); R.cen[name] = census(); }
  function snapC(name) { R.fp[name] = fpDom(document.getElementById('pnbCardsHost'), false); R.cen[name] = census(); }

  // ---- driving the page as a user does --------------------------------------------------------------------------
  async function boot() {
    var n = window.__NROWS;
    if (!(await until(function () {
      return window.__queryDone >= 1 && hides() >= 1 && document.querySelectorAll('#resultsTable > tbody > tr').length >= n;
    }, 150000))) throw new Error('boot: the report never finished loading (150 s)');
    await until(function () { return !window.__jPending; }, 20000);
    if (!(await until(function () { return document.querySelectorAll('#tableHeader > th[data-column^="__JOURNAL"]').length >= 13; }, 20000)))
      throw new Error('boot: the journal columns never came (' + document.querySelectorAll('#tableHeader > th[data-column^="__JOURNAL"]').length + ' of 13)');
    if (SCN === 'savedgroup' || SCN === 'savedjgroup') {
      if (!(await until(function () { return $('#groupedResultsContainer').is(':visible') && document.querySelectorAll('#groupedResultsContainer .group-wrapper').length > 0; }, 20000)))
        throw new Error('boot: the report saved grouped never showed its groups');
    }
    await sleep(1200);   // the toggles' and the notes' passes, the totals, the derived views
    // the page gets animation frames (work the modules put on a frame, the column widths' header stamps among it)
    var framed = await new Promise(function (res) {
      var t = setTimeout(function () { res(false); }, 3000);
      requestAnimationFrame(function () { requestAnimationFrame(function () { clearTimeout(t); res(true); }); });
    });
    if (!framed) throw new Error('boot: the page gets no animation frames (a tab in the background)');
  }
  async function settle() { await sleep(450); }
  async function page(p) { HC.setPage(p); await settle(); }
  async function search(q) {
    var before = hides();
    $('#tableSearch').val(q);
    HC.runTableSearch();
    await until(function () { return hides() > before; }, 30000);
    await sleep(500);
  }
  async function clickSort(name) {
    var th = document.querySelector('#tableHeader > th[data-column="' + colId(name) + '"]');
    if (!th) throw new Error('sort: no heading for ' + name);
    $(th).trigger('click');
    await sleep(900);   // < 500 rows: the sort runs in line; the re-page and the journal's pass follow
  }
  async function rowsPer(v) { $('#rowsPerPageSelector').val(v).trigger('change'); await sleep(700); }
  function pickIn(id, want) {
    var items = document.querySelectorAll('#' + id + ' .pcs-dropdown .pcs-item'), hit = null, seen = [];
    for (var i = 0; i < items.length; i++) {
      var v = items[i].getAttribute('data-value') || '';
      seen.push(v);
      if (want.some(function (w) { return v.toLowerCase() === w.toLowerCase(); })) hit = items[i];
    }
    if (!hit) throw new Error('#' + id + ' offers none of ' + want.join(' / ') + ' (offers: ' + seen.join(', ') + ')');
    clickEl(document.querySelector('#' + id + ' .pcs-selected'));
    clickEl(hit);
  }
  // Who and When on every column, off and on: the panel's boxes are not on this page (2026-12-28, whowhen)
  function whoAll(on) {
    var H = window.Penumbra.journalHost, plain = function (d) { d = $.extend({}, d); delete d.who; delete d.when; return d; };
    window._penumbraJournalToggleWho = on; window._penumbraJournalToggles = (window._penumbraJournalToggles || []).map(plain); window._penumbraJournalFields = (window._penumbraJournalFields || []).map(plain);
    H.resetSearchCols(); H.apply(); H.derived();
  }
  async function groupVia(opener, want) {
    var before = hides();
    clickEl(document.getElementById(opener));
    await sleep(150);
    pickIn('groupingColumnSelector', want);
    await sleep(60);
    clickEl(document.getElementById('confirmGroupingBtn'));
    await until(function () { return hides() > before && document.querySelectorAll('#groupedResultsContainer .group-wrapper').length > 0; }, 30000);
    await sleep(1000);
  }
  async function ungroup() {
    var before = hides();
    clickEl(document.getElementById('removeGroupingLink'));
    await until(function () { return hides() > before && !$('#groupedResultsContainer').is(':visible'); }, 30000);
    await sleep(800);
  }
  async function filterBy(col, values) {
    var hm = P().headerMenu, before = hides();
    if (!hm || !hm.filterApply) throw new Error('filter: no Penumbra.headerMenu.filterApply');
    var info = hm.filterInfo ? hm.filterInfo(col) : null;
    R.fp['offers:' + col + ':' + (values ? values.join('|') : 'none')] = info;
    if (!hm.filterApply(col, values)) throw new Error('filter: filterApply(' + col + ') refused (box: ' + $('#tableSearch').val() + ')');
    await until(function () { return hides() > before; }, 30000);
    await sleep(700);
    R.fp['box:' + col + ':' + (values ? values.join('|') : 'none')] = String($('#tableSearch').val());
  }
  async function copyAs(format) {
    $('input[name="copyFormat"][value="' + format + '"]').prop('checked', true);
    var n = window.__clip.length;
    $('#confirmCopyBtn').trigger('click');
    await until(function () { return window.__clip.length > n; }, 15000);
    return window.__clip[window.__clip.length - 1] || '';
  }
  // Find (Ctrl+F): the bar's matches - which row, which column, what text - as the module lists them
  function F() { return P().find || null; }
  function findInput() { return document.querySelector('#pnbFindBar .pnb-find-input'); }
  async function openFind() {
    // the page leaves the focus in a text box (the SQL editor's): Ctrl+F there is the browser's own find
    var fa = document.activeElement;
    if (fa && fa !== document.body && fa.blur) fa.blur();
    var ev = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true });
    (document.activeElement || document.body).dispatchEvent(ev);
    await until(function () { return !!findInput(); }, 5000);
    await sleep(150);
    if (!findInput()) {
      // why not: what Find's own key handler looks at
      var h = P().findHost, why = ['find module ' + !!F(), 'host ' + !!h], a = document.activeElement;
      try { why.push('flat view ' + h.flatActive()); } catch (e) { why.push('flat view: ' + e); }
      try { why.push('busy ' + h.busy()); } catch (e) { why.push('busy: ' + e); }
      why.push('focus ' + (a ? a.tagName + '#' + a.id + '.' + String(a.className).slice(0, 40) : 'none'));
      why.push('shown: ' + Array.prototype.filter.call(document.querySelectorAll('[id$="Lightbox"], .infobox-overlay, .modal-prompt-overlay, .context-submenu, #settingsPanel.is-open'),
        function (el) { return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); }).map(function (el) { return el.id || el.className; }).join(','));
      throw new Error('find: Ctrl+F opened no bar (' + why.join('; ') + ')');
    }
  }
  async function findSettle() {
    await until(function () { var s = F()._state(); return !s.scanning && !s.typing; }, 30000);
    await sleep(200);
  }
  async function findQ(q) {
    var i = findInput();
    i.focus(); i.value = q; i.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(30);
    await findSettle();
    var s = F()._state();
    return { n: s.n, cur: s.cur, count: s.count, more: s.more,
             hits: F()._hits().map(function (h) { return [h.ri, h.col, h.name, h.raw, h.pos, h.kind, h.view, h.sub, h.rows]; }) };
  }
  async function findNext(times) {
    for (var k = 0; k < times; k++) {
      findInput().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true, cancelable: true }));
      await sleep(220);
    }
    await findSettle();
    await sleep(300);
  }
  var J = window.__JCOLS;   // T1 B1 O1 T2 B2 O2 F1 FB1 FO1 F2 FB2 FO2 NN
  var T1 = J[0], F1 = J[6], F2 = J[9], NN = J[12];

  var S = {
    boot: async function () { snap('load'); },
    // A pass with nothing new for the rows off the page writes nothing there (the jlz skip): one mark of a row on
    // the page flips in the state (as a refresh landing would), the journal's pass runs; every write it makes is
    // counted by where its row is.
    quiet: async function () {
      var tr = bodyRows().filter(shownRow)[3];
      var key = tr ? tr.querySelector(':scope > td[data-column="0"]').textContent.trim() : null;
      if (!key) throw new Error('quiet: no row on the page');
      var st = window._penumbraToggleState || {}; st.k1 = st.k1 || {};
      var w = { off: 0, shown: 0, other: 0, offKinds: {} };
      function take(ms) {
        ms.forEach(function (m) {
          var t = m.target.nodeType === 1 ? m.target : m.target.parentNode;
          var row = (t && t.closest) ? t.closest('#resultsTable > tbody > tr') : null;
          if (!row) { w.other++; return; }
          if (shownRow(row)) { w.shown++; return; }
          w.off++;
          var k = m.type + ':' + (m.attributeName || '');
          w.offKinds[k] = (w.offKinds[k] || 0) + 1;
        });
      }
      var mo = new MutationObserver(take);
      mo.observe(T().tBodies[0], { subtree: true, attributes: true, childList: true, characterData: true });
      if (Object.prototype.hasOwnProperty.call(st.k1, key)) delete st.k1[key]; else st.k1[key] = { by: 'zed', at: '2026-12-09 12:00:00' };
      P().applyJournalToggles();
      await sleep(900);
      take(mo.takeRecords());
      mo.disconnect();
      R.w = w; R.info.quietKey = key;
      snap('after');
    },
    pages: async function () {
      await page(2); snap('p2');
      await page(3); snap('p3');
      await page(8); snap('p8');
      await page(1); snap('p1');
    },
    rowsall: async function () { await rowsPer('all'); snap('all'); },
    search: async function () {
      await search('Alpha'); snap('s1');
      await page(2); snap('s2');
      await search(''); snap('s3');
    },
    sorttoggle: async function () {
      await clickSort(T1); snap('asc');
      await page(2); snap('asc2');
      await clickSort(T1); snap('desc');
      await page(3); snap('desc3');
    },
    sortpick: async function () {
      await clickSort(F1); snap('asc');
      await page(4); snap('asc4');
      await clickSort(F1); snap('desc');
    },
    sortdate: async function () {
      await clickSort(F2); snap('asc');
      await page(2); snap('asc2');
      await clickSort(F2); snap('desc');
    },
    sortnotes: async function () {
      await clickSort(NN); snap('asc');
      await page(2); snap('asc2');
    },
    group: async function () {
      await groupVia('groupTableBtn', ['Done', T1]); snapG('done');
      await groupVia('configureGroupingBtn', ['Progress', F1]); snapG('prog');
      await ungroup(); snap('flat');
      await page(2); snap('flat2');
    },
    savedgroup: async function () {
      snapG('load');
      await ungroup(); snap('flat');
      await page(3); snap('flat3');
    },
    savedjgroup: async function () { snapG('load'); },
    // a journal pass that has to build the groups again (Who / When back on while grouped): the flat rows off the page
    // wait as the pass leaves them, the hidden columns' cells included - the groups are cloned from them
    groupwho: async function () {
      await page(3);
      await groupVia('groupTableBtn', ['Progress', F1]); snapG('g');
      whoAll(false); await sleep(1200); snapG('off');
      whoAll(true); await sleep(1200); snapG('on');
      await ungroup(); snap('flat');
      await page(5); snap('flat5');
    },
    filter: async function () {
      await filterBy('Progress', ['Waiting on PI']); snap('f1');
      await page(2); snap('f2');
      await filterBy('Progress', null); snap('f0');
      await filterBy('Done by', ['kim']); snap('g1');
    },
    find: async function () {
      await openFind();
      R.fp.pick = await findQ('Waiting on PI');
      R.fp.note = await findQ('Budget revised');
      await findNext(6); snap('step');
      R.fp.who = await findQ('kim');
      R.fp.day = await findQ('2026-11');
    },
    exports: async function () {
      R.fp.csv = await big(HC.getExportData('csv').content);
      R.fp.tsv = await big(HC.getExportData('tsv').content);
      R.fp.json = await big(HC.getExportData('json').content);
      R.cen['read:exports'] = census();
      await page(2); snap('p2');
    },
    // One copy format per page load: an earlier format's fill would hide a later one's gap.
    copyhtml: async function () { R.fp.out = await big(await copyAs('html')); R.cen['read:copy'] = census(); await page(2); snap('p2'); },
    copycsv: async function () { R.fp.out = await big(await copyAs('csv')); R.cen['read:copy'] = census(); },
    // the Copy dialog's own template naming every journal column by its LABEL, the hidden Flagged by / Flagged on too:
    // the copy fills the columns its placeholders name (penumbraFillLazyColumnsByName - a label through
    // journalSentinelFor), and reads a pick list's, a date's and a who / when cell's text
    copytpl: async function () {
      $('#customTemplateInput').val('{V_ID}|{Done}|{Done by}|{Done on}|{Flagged}|{Flagged by}|{Flagged on}|{Progress}|{Progress by}|{Progress on}|{Due}|{Due set by}|{Due set on}|{Notes}');
      R.fp.out = await big(await copyAs('custom'));
      R.cen['read:copy'] = census();
    },
    copytsv: async function () { R.fp.out = await big(await copyAs('tsv')); R.cen['read:copy'] = census(); },
    copyjson: async function () { R.fp.out = await big(await copyAs('json')); R.cen['read:copy'] = census(); },
    cards: async function () {
      var C = P().cards;
      if (!C) throw new Error('cards: no Penumbra.cards');
      C.setReport({ title: 'V_NAME', sub: ['V_ID'], pill: '__JOURNAL_FIELD__STATUS', fields: ['V_AMOUNT', '__JOURNAL_FIELD__DUE', 'V_TEAM'] });
      C.set('cards');
      await sleep(900);
      R.info.cardsReport = C.report();
      snapC('c1');
      await page(2); await sleep(500); snapC('c2');
      var h = C.copyHtml({});
      if (h && typeof h.then === 'function') h = await h;
      R.fp.copy = await big(typeof h === 'string' ? h : JSON.stringify(h));
      R.cen['read:cardscopy'] = census();
    },
    split: async function () {
      snap('load');
      await page(2); snap('p2');
      await clickSort(F1); snap('sort');
      await page(5); snap('sort5');
    },
    whoflip: async function () {
      whoAll(false); await sleep(1000); snap('off');
      whoAll(true); await sleep(1000); snap('on');
      await page(2); snap('on2');
      await page(6); snap('on6');
    },
    fmt: async function () {
      snap('load');
      await page(2); snap('p2');
      await page(5); snap('p5');
    },
    mixed: async function () {
      snap('load');
      await page(10); snap('p10');
      await clickSort(F2); await page(9); snap('sort9');
      R.fp.csv = await big(HC.getExportData('csv').content);
      R.cen['read:exports'] = census();
      await rowsPer('all'); snap('all');
    },
    killswitch: async function () {
      snap('load');
      await page(2); snap('p2');
    },
    // (notesum, 2026-12-09) The note counts land after the toggles' answer has built the totals (harness.html holds
    // them two frames and 400 ms): the Notes total (count_filled) must follow them, and stay right on a page turn and
    // a sort. No fingerprint: the race is older than jlazy, so the build before has it too; run.py reads R.nsum on
    // the build under test alone (N-latenotes).
    latenotes: async function () {
      var want = 0, cnt = window.__J.counts;
      Object.keys(cnt).forEach(function (k) { if (cnt[k] > 0) want++; });
      R.nsum = { want: String(want), before: window.__jNotesFootBefore || null, load: window.__jNotesFoot() };
      R.cen.load = census();
      await page(2); R.nsum.p2 = window.__jNotesFoot();
      await clickSort(T1); R.nsum.sort = window.__jNotesFoot();
    },
    // (2026-12-16, hssweep) whole columns copied (js/penumbra_cellsel.js): a toggle, its who and when, a pick list, a date, a data
    // column, and the Notes, with the rows off the page never drawn, then the same once every row has been on screen; a report that leaves notes
    // out of copies: all but them
    copycols: async function () {
      var want = [T1, '__JOURNAL_BY__k1', '__JOURNAL_ON__k1', '__JOURNAL_FIELD__status', '__JOURNAL_FIELD__due', window.__COLS[0], '__JOURNAL_NOTES'];
      var a = await takeCols(want); R.cen['read:cols'] = census();
      await rowsPer('all'); await settle(); var b = await takeCols(want);
      var one1 = takeOne('__JOURNAL_FIELD__status'), said = window.__said.slice();
      var was = window._penumbraJournalNotesExport; window._penumbraJournalNotesExport = false; var c = await takeCols(want), cs = window.__said.slice(); window._penumbraJournalNotesExport = was;   // the report's "include notes in copies" off
      R.cols = { same: a.text === b.text, picked: a.picked, lines: a.text.split('\r\n').length, head: a.text.split('\r\n')[0], waited: a.waited, n: window.__NROWS,
        // of the rows past the first page, those with a value, a column
        filled: a.text.split('\r\n').slice(26).reduce(function (m, L) { L.split('\t').forEach(function (v, i) { if (v && v !== '""') { m[i] = (m[i] || 0) + 1; } }); return m; }, []),
        one: one1.split('\r\n').length, said: said, noNotes: c.text.split('\r\n')[0], noNotesSaid: cs, noNotesSame: c.text === a.text.split('\r\n').map(function (L) { var x = L.split('\t'); x.splice(5, 1); return x.join('\t'); }).join('\r\n') };
    },
    // ...one pick-list column of 5,200 rows: drawing it draws every journal cell of them, 67,600, so "Preparing ..." goes up
    copybig: async function () {
      var got = '', w0 = navigator.clipboard;
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { write: function (items) { return items[0].getType('text/plain').then(function (b) { return b.text(); }).then(function (t) { got = t; }); }, writeText: function (t) { got = t; return Promise.resolve(); } } });
      window.__HC_SHOWS = [];
      var a = await takeCols(['__JOURNAL_FIELD__status']); if (a.text) { got = a.text; }
      await until(function () { return !!got; }, 60000); await sleep(300);
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: w0 });
      R.big = { shows: window.__HC_SHOWS.slice(), lines: got.split('\r\n').length, waited: a.waited, n: window.__NROWS };
    }
  };
  // the headings picked with Ctrl+click, then what Ctrl+C puts on the clipboard
  window.__said = []; (function () { var f = window.show_text; window.show_text = function (m) { window.__said.push(String(m).replace(/<[^>]+>/g, '')); return f ? f.apply(this, arguments) : undefined; }; })();
  function press(th) { ['mousedown', 'mouseup', 'click'].forEach(function (t) { var b = th.getBoundingClientRect(); th.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window, button: 0, buttons: t === 'mousedown' ? 1 : 0, ctrlKey: true, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2 })); }); }
  async function takeCols(names) {
    var C = P().cellSel; C.clear(); window.__said.length = 0;
    names.forEach(function (k) { press(document.querySelector('#tableHeader > th[data-column="' + colId(k) + '"]')); }); await sleep(60);
    var c = C.columns(), waited = document.querySelectorAll('#resultsTable > tbody td[data-pnb-lazy]').length, dt = new DataTransfer(), ev = new ClipboardEvent('copy', { clipboardData: dt, bubbles: true, cancelable: true });
    document.dispatchEvent(ev); return { text: dt.getData('text/plain'), picked: c && c.n, waited: waited };
  }
  function takeOne(name) {
    var got = '', f = document.execCommand;
    document.execCommand = function (c) { if (c !== 'copy') { return f.apply(document, arguments); } var dt = new DataTransfer(), ev = new ClipboardEvent('copy', { clipboardData: dt, bubbles: true, cancelable: true }); document.dispatchEvent(ev); got = dt.getData('text/plain'); return true; };
    try { P().cellSel.copyColumnOf(document.querySelector('#tableHeader > th[data-column="' + name + '"]')); } finally { document.execCommand = f; }
    return got;
  }

  (async function () {
    try {
      await boot();
      if (!S[SCN]) throw new Error('unknown scenario ' + SCN);
      R.cen0 = census();
      await S[SCN]();
      await sleep(50);
    } catch (e) {
      R.fatal = String((e && e.stack) || e);
    }
    R.errors = window.__errors.concat(window.__rejections).slice(0, 10);
    R.hookErr = [window.__HC_ERR, window.__HC_ERR2].filter(Boolean).join('; ');
    R.missing = window.__HC_MISSING || [];
    R.clipErr = window.__clipErr || '';
    R.posts = (window.__J && window.__J.posts) ? window.__J.posts.length : 0;
    window.__HCRESULT = R;
    window.__HCDONE = true;
    document.getElementById('out').textContent = 'DONE';
  })();
})();
