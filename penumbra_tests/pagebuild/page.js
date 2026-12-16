// pagerview suite - page half (2026-12-06). run.py opens a page, calls these and compares what they say.
(function () {
  function one(s) { return document.querySelector(s); }
  function vis(el) { return !!(el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden'); }
  function ls(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return 'unreadable'; } }
  function text(el) { return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(25); return !!fn(); }

  // What someone looking at the page has in front of them
  function state() {
    var trs = document.querySelectorAll('#resultsTable > tbody > tr'), shown = 0, empty = 0, i;
    for (i = 0; i < trs.length; i++) {
      if (trs[i].style.display === 'none' || trs[i].classList.contains('search-hidden')) continue;
      shown++;
      var td = trs[i].querySelector('td[data-column="0"]');
      if (!td || !td.textContent) empty++;   // a row on screen whose cells were never filled
    }
    var pc = one('#paginationControls'), sel = one('#rowsPerPageSelector'), kept = ls('penumbra_report_preferences'), g = one('#pnbGcapRows');
    var notes = Array.prototype.map.call(document.querySelectorAll('.pnb-toast-card'), text);
    return {
      total: trs.length, shown: shown, empty: empty, sel: sel ? sel.value : null, info: text(one('#pageInfo')),
      pager: pc ? getComputedStyle(pc).visibility : 'none',
      view: vis(one('#groupedResultsContainer')) ? 'grouped' : vis(one('#pivot-output-container')) ? 'pivot' : (vis(one('#resultsTable')) ? 'flat' : 'none'),
      hiddenTable: document.body.classList.contains('pnb-data-hidden'),
      notice: notes.filter(function (t) { return t.indexOf("Overwriting 'All' rows") >= 0; }).length,
      loadAll: document.querySelectorAll('.pnb-rows-showall').length,
      noticeText: notes.filter(function (t) { return t.indexOf("Overwriting 'All' rows") >= 0; })[0] || '',
      kept: kept && Object.prototype.hasOwnProperty.call(kept, 'lrfix') ? kept.lrfix : null,
      keptAll: kept, perGroup: g ? (g.hidden ? 'hidden' : 'shown') : 'none', bars: document.querySelectorAll('.pnb-gcap-bar').length,
      chip: text(one('#sbCustomColsDiff')), marked: !!(pc && pc.classList.contains('pnb-user-hidden'))
    };
  }
  // The page has loaded and stopped changing
  async function settled(ms) {
    var ok = await until(function () {
      var o = one('#loadingOverlay');
      return document.querySelectorAll('#resultsTable > tbody > tr').length > 0 && !(o && o.getClientRects().length);
    }, ms || 60000);
    if (!ok) return false;
    var was = '', same = 0, t = Date.now();
    while (same < 5 && Date.now() - t < (ms || 60000)) {
      await sleep(200);
      var o2 = one('#loadingOverlay'), now = JSON.stringify(state()) + !!(o2 && o2.getClientRects().length);
      if (now === was) same++; else { same = 0; was = now; }
    }
    return same >= 5;
  }
  // Quick actions: type q, then the rows that match: [{ id, text, off, why, marked }]
  async function quick(q) {
    var P = window.PenumbraPalette;
    if (!P.isOpen()) { P.open('', null, ''); await until(function () { return one('#pnbPaletteInput'); }, 3000); }
    var inp = one('#pnbPaletteInput');
    inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.value = q; inp.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(350);
    return Array.prototype.map.call(document.querySelectorAll('#pnbPalette .pnb-pal-it'), function (r) {
      var lab = r.querySelector('.pnb-pal-lab'), uh = lab && lab.querySelector('.pnb-pal-uh'), why = r.querySelector('.pnb-pal-why');
      return { id: r.getAttribute('data-id') || '', text: text(uh || lab), off: r.classList.contains('is-off'), why: text(why),
        marked: r.classList.contains('pnb-user-hidden'), tip: lab ? String(lab.getAttribute('title') || '') : '' };
    });
  }
  // ...the one row asked for: an id, or '~first words' of a typed row (it has no id)
  async function quickRow(q, want) {
    var rs = await quick(q), hit = rs.filter(function (r) { return want.charAt(0) === '~' ? (!r.id && r.text.indexOf(want.slice(1)) === 0) : r.id === want; })[0];
    return hit || { id: 'none of ' + rs.length, text: rs.slice(0, 4).map(function (r) { return r.id + '|' + r.text; }).join(' ; ') };
  }
  function quickClose() { if (window.PenumbraPalette && window.PenumbraPalette.isOpen()) window.PenumbraPalette.close(); }

  // A run of the page: what starts it, then the rows it draws. (clear: the notice of the run before is closed first)
  async function again(start) {
    Array.prototype.forEach.call(document.querySelectorAll('.pnb-toast-card .pnb-toast-x'), function (x) { x.click(); });
    await until(function () { return !document.querySelector('.pnb-rows-showall'); }, 3000);
    var q = window.__queryDone, r = window.__pvBuilds;
    await start();
    if (!(await until(function () { return window.__queryDone > q || window.__pvBuilds > r; }, 30000))) return false;
    return settled();
  }
  // each build of the table gives #tableHeader its cells: a replay of the last answer asks the server nothing
  window.__pvBuilds = 0;
  new MutationObserver(function (l) { if (l.some(function (m) { return m.addedNodes.length; })) window.__pvBuilds++; }).observe(one('#tableHeader'), { childList: true });

  // (pagebuild) how many rows have their showing cells written, how many of the rows on screen have not
  function built() {
    var trs = document.querySelectorAll('#resultsTable > tbody > tr'), w = 0, bad = 0, on = 0;
    Array.prototype.forEach.call(trs, function (r) {
      var gap = Array.prototype.some.call(r.cells, function (c) { return c.style.display !== 'none' && c.hasAttribute('data-pnb-lazy'); });
      var shown = r.style.display !== 'none' && !r.classList.contains('search-hidden');
      if (!gap) w++;
      if (shown) { on++; if (gap) bad++; }
    });
    return { rows: trs.length, written: w, shown: on, gaps: bad };
  }
  // ...and the Save dialog's note on rows per page, worked out afresh as a change in the dialog does
  async function warn() {
    var dlg = one('#saveStateLightbox');
    if (!one('#save-tab-server')) { var d = document.createElement('div'); d.id = 'save-tab-server'; d.className = 'active'; dlg.insertBefore(d, dlg.firstChild); }
    window.jQuery('#serverSaveIdInput').val('lrfix').trigger('input');
    await sleep(700);
    var b = one('#pnbRowsSaveWarn'), x = b && b.querySelector('.pnb-rows-savefix');
    return b ? { text: text(b.querySelector('p')), button: text(x), fix: x.getAttribute('data-fix'), to: x.getAttribute('data-to') } : null;
  }
  async function fix() { var x = one('#pnbRowsSaveWarn .pnb-rows-savefix'); if (!x) return false; x.click(); await sleep(500); return true; }
  // a row of "What this save changes" unticked (the harness has no list: its box, made here, is what the handler reads)
  async function untick(k) {
    var i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('data-sc-key', k);
    one('#saveStateLightbox').appendChild(i); i.checked = false;
    window.jQuery(i).trigger('change'); await sleep(500); i.parentNode.removeChild(i);
  }

  // a snapshot that can keep a layout of its own: the server's answer says so (VIEW_READY), the fixture's does not
  if ((window.__PV.state || {}).zzSnapKeeps) {
    var sv = {}; Object.defineProperty(sv, '7', { get: function () { window.__zzKeeps = true; return { ready: true, can: true, view: null }; }, set: function () {} });
    Object.defineProperty(window, '_pnbSnapSrvView', { get: function () { return sv; }, set: function () {}, configurable: true });
  }

  window.PVT = {
    built: built, warn: warn, fix: fix, untick: untick,
    state: state, settled: settled, until: until, sleep: sleep, quickRow: quickRow, quickClose: quickClose,
    // Run again, with no notice left over from the run before
    again: function () { return again(function () { window.jQuery('#executeQuery').trigger('click'); }); },
    // A calculated column of one's own, through its dialog: the last answer is drawn again, nothing is asked
    calc: function () {
      return again(async function () {
        window.PenumbraCalc.openDialog(null);
        await until(function () { return one('#pnbCalcFormula'); }, 3000);
        window.jQuery('#pnbCalcName').val('HALF').trigger('input'); window.jQuery('#pnbCalcFormula').val('{H_NUM} / 2').trigger('input');
        await sleep(400);
        one('#pnbCalcGo').click();
      });
    },
    // A table opened from the console or an import shown: the report is left, the page is that table's
    explore: function () {
      return again(function () {
        var a = document.createElement('a'); a.className = 'pnb-paste-show'; a.setAttribute('data-name', 'ZZT'); a.href = '#';
        document.body.appendChild(a); a.click(); a.parentNode.removeChild(a);
      });
    },
    // Group by a column, as its heading's menu does
    group: async function (c) { window.Penumbra.groupByColumn(c); await sleep(300); return settled(); },
    // Save to Server, the real one (the harness keeps what it sends): the rows per page it writes
    save: async function (id) {
      var n = window.__saves.length;
      window.jQuery('#serverSaveIdInput').val(id || 'lrfix');
      window.jQuery('#confirmServerSaveBtn').prop('disabled', false).trigger('click');
      if (!(await until(function () { return window.__saves.length > n; }, 10000))) return 'no save: ' + text(one('#serverSaveStatus'));
      var s = window.__saves[window.__saves.length - 1].state_data;
      await sleep(300);
      return String((typeof s === 'string' ? JSON.parse(s) : s).rowsPerPage);
    },
    // What the Unsaved changes chip counts as changed this visit (it starts to count once the page has settled)
    unsaved: async function () {
      var c = function () { return window.PenumbraSaveChanges.chip(); };
      if (!(await until(function () { return c().armed; }, 8000))) return 'not counting';
      return c().rows.map(function (r) { return r.key; });
    },
    // A page of the table
    page: async function (n) { for (var i = 1; i < n; i++) { one('#nextPageBtn').click(); await sleep(60); } return settled(); },
    // The snapshot link's header: the two buttons, as the page shows them
    snapHead: function () {
      var b = function (s) { var e = one(s); return e ? (vis(e) ? (e.classList.contains('pnb-user-hidden') ? 'marked' : 'shown') : 'hidden') : 'none'; };
      var c = one('#pnbSnapHdrCompare') || document.body;
      return { compare: b('#pnbSnapHdrCompare'), live: b('#snapshotHeaderPanel a.pnb-snaphdr-live'),   // (snaphdr3) the name is the way to the live report
        note: /hide this from this report's viewers/.test(c.title || ''), ring: getComputedStyle(c).outlineStyle === 'dashed' };
    },
    // Keep as my view, the settings panel's button (a view link's card has one too, but the card is closed by now)
    keepSp: function () {
      var b = one('#spKeepView'), mine = !b;
      if (mine) { b = document.createElement('button'); b.id = 'spKeepView'; document.body.appendChild(b); }
      b.click(); if (mine) b.parentNode.removeChild(b);
    },
    // An editor's View Options box, ticked or not, and that header after it
    box: async function (id, on) { window.jQuery('#' + id).prop('checked', on).trigger('change'); await sleep(300); return window.PVT.snapHead(); },
    errors: function () { return (window.__errors || []).concat((window.__rejections || []).map(function (x) { return 'rejected: ' + x; })); },
    // the Rows list moved, as any control that stands in for it does
    rows: function (v) { window.jQuery('#rowsPerPageSelector').val(v).trigger('change'); },
    click: function (s) { var e = one(s); if (!e) return false; e.click(); return true; },
    // View Options open in the popped-out console: the box lives in another window's document
    popOut: function () {
      var f = document.createElement('iframe'); document.body.appendChild(f);
      var box = document.getElementById('zzViewOptions'), doc = f.contentWindow.document;
      doc.body.appendChild(doc.adoptNode(box));
      window._admPip.win = f.contentWindow;
      return !document.getElementById('viewOptionPagination') && !!window.jQuery('#viewOptionPagination').length;
    },
    run: async function () { var q = window.__queryDone; window.jQuery('#executeQuery').trigger('click'); await until(function () { return window.__queryDone > q; }, 30000); return settled(); }
  };
})();
