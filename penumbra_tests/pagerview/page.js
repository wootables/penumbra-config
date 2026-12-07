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

  window.PVT = {
    state: state, settled: settled, until: until, sleep: sleep, quickRow: quickRow, quickClose: quickClose,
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
