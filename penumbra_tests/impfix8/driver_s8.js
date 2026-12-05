// impfix8 page checks, family s: the REAL main.js in the scratchrows harness (the hiddencols fixture: 300 rows, V_* shown,
// H_* hidden; the status bar's Data card adds rows to this view by a replay of the last answer), with the row limiter
// (*limit: 200 rows, limit on) and the status bar's lead segment (#sbRowLimitWarn). window.__HC_DATA = the rows the
// render got.
(function () {
  var SCN = window.__SCN;
  var R = { scn: SCN, chk: {}, info: {}, notes: [] };
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(20); return fn(); }
  var TSV3 = 'V_ID\tV name\tH_AMT\tEXTRA\r\nP-1\tPasted One\t$1,234.50\tx\r\nP-2\tPasted Two\t(12)\ty\r\nP-3\tPasted Three\tn/a\tz\r\n';
  var TSV2 = 'V_ID\tV_NAME\r\nQ-1\tSecond One\r\nQ-2\tSecond Two\r\n';
  function $1(s) { return document.querySelector(s); }
  function ov() { return $1('#pnbPasteOverlay'); }   // (addrows) the one Add rows dialog
  function scratchTrs() { return document.querySelectorAll('#resultsTable tbody tr.pnb-scratch-row'); }
  function bodyTrs() { return document.querySelectorAll('#resultsTable tbody tr').length; }
  function toast() { var t = $1('#action_overlay'); return t ? t.textContent.replace(/\s+/g, ' ') : ''; }
  function stamp() { var s = $1('#importTimestamps .pnb-scratch-ts'); return s ? s.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function rowByNum(n) {
    var trs = document.querySelectorAll('#resultsTable tbody tr');
    for (var i = 0; i < trs.length; i++) { if (trs[i].cells[0] && trs[i].cells[0].textContent === String(n)) return trs[i]; }
    return null;
  }
  async function openCard() {
    if (!$1('#sbDataSeg').classList.contains('sb-open')) $1('#sbDataSeg').click();
    await sleep(80);
  }
  async function cardButton(sel) {
    await openCard();
    await until(function () { return !!$1('#sbDataPop ' + sel); }, 2000);
    return $1('#sbDataPop ' + sel);
  }
  async function typeInto(text) {
    // (2026-12-03, rowsgrid) the dialog opens on a grid under the report's columns: the block is pasted into its first
    // cell (column names on the first line -> filled by name). No grid (no report's columns): the paste box, as before.
    var cell = $1('#pnbRowsGridWrap:not([hidden]) .pnb-grid-in');
    if (cell) {
      var gdt = new DataTransfer();
      gdt.setData('text/plain', text);
      cell.dispatchEvent(new ClipboardEvent('paste', { clipboardData: gdt, bubbles: true, cancelable: true }));
      await sleep(350);
      return;
    }
    var ta = $1('#pnbScratchText');
    ta.value = text;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(350);
  }
  async function addRows(tsv, expectTotal) {
    var b = await cardButton('.pnb-scratch-open');
    if (!b) throw new Error('no Add rows button in the Data card');
    b.click();
    if (!(await until(function () { return !!ov(); }, 2000))) throw new Error('no dialog');
    await typeInto(tsv);
    var go = $1('#pnbPasteGo');
    if (!go || go.disabled) throw new Error('Add button disabled: ' + ($1('#pnbScratchPlan') || {}).textContent);
    go.click();
    // (a wrong count is left for the scenario's checks to report, not thrown)
    if (!(await until(function () { return scratchTrs().length === expectTotal; }, 15000))) R.notes.push('rows: ' + scratchTrs().length + ' not ' + expectTotal);
    await sleep(300);
  }
  async function boot() {
    if (!(await until(function () { return window.__queryDone >= 1 && (window.__HC_HIDES || 0) >= 1; }, 150000))) throw new Error('boot: never loaded');
    await sleep(600);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  function gridCols() { var o = ov(); return o ? ($(o).data('gridCols') || null) : null; }
  function gridLine(i) {
    var tr = document.querySelectorAll('#pnbRowsGrid > tbody > tr')[i];
    return tr ? Array.prototype.map.call(tr.querySelectorAll('.pnb-grid-in'), function (x) { return x.value; }) : null;
  }
  function headOrder() {
    return Array.prototype.map.call(document.querySelectorAll('#tableHeader th[data-colname]'), function (th) {
      return th.getAttribute('data-colname') + (th.style.display === 'none' ? '(h)' : '');
    });
  }
  async function openAdd() {
    var b = await cardButton('.pnb-scratch-open');
    if (!b) return false;
    b.click();
    return await until(function () { return !!ov() && !!$1('#pnbRowsGrid'); }, 3000);
  }
  async function closeAdd() {
    var c = ov() && ov().querySelector('.pnb-paste-cancel');
    if (c) c.click();
    await until(function () { return !ov(); }, 2000);
    await sleep(120);
  }
  function limIcon() { return !!$1('#resultCount span[title^="Row limit"]'); }
  function sbWarn() { var w = $1('#sbRowLimitWarn'); return (w && w.style.display !== 'none') ? (w.getAttribute('title') || 'shown') : ''; }
  var lastRow = function () { var D = window.__HC_DATA || []; return D[D.length - 1] || {}; };

  var S = {
    // C4: grouped (the flat table hidden), the grid follows the columns as shown: V_STATUS moved first, V_AMOUNT hidden
    gorder: async function () {
      await until(function () { return document.querySelectorAll('#groupedResultsContainer .group-wrapper').length > 0; }, 15000);
      await sleep(300);
      R.info.head = headOrder();
      if (!(await openAdd())) throw new Error('no grid');
      var gc = gridCols() || [];
      R.info.grid = gc.slice(0, 8);
      R.chk.gridOrder = gc.slice(0, 6).join(',') === 'V_STATUS,V_ID,V_NAME,V_DATE,V_LINK,V_AMOUNT';
      // a line copied from a group table (its cells in the order shown), pasted without its column names
      await typeInto('Open\tG-9\tName Nine\t1/2/2026\tx\r\n');
      var go = $1('#pnbPasteGo');
      if (!go || go.disabled) throw new Error('Add disabled: ' + ($1('#pnbPasteStatus') || {}).textContent);
      var n0 = (window.__HC_DATA || []).length;
      go.click();
      await until(function () { return (window.__HC_DATA || []).length === n0 + 1; }, 15000);
      await sleep(300);
      var r = lastRow();
      R.info.added = { V_ID: r.V_ID, V_NAME: r.V_NAME, V_STATUS: r.V_STATUS, V_AMOUNT: r.V_AMOUNT, V_DATE: r.V_DATE };
      R.chk.pastedPlace = r.V_ID === 'G-9' && r.V_NAME === 'Name Nine' && r.V_STATUS === 'Open' && r.V_DATE === '1/2/2026' && (r.V_AMOUNT === '' || r.V_AMOUNT == null);
    },
    // C4: lines left in the grid by a close come back under their own columns after the columns move
    keptorder: async function () {
      if (!(await openAdd())) throw new Error('no grid');
      var c0 = gridCols().slice();
      R.info.c0 = c0.slice(0, 7);
      var ins = document.querySelectorAll('#pnbRowsGrid > tbody > tr:first-child .pnb-grid-in');
      function setIn(col, v) { var el = ins[c0.indexOf(col)]; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }
      setIn('V_ID', 'K-1'); setIn('V_NAME', 'Kept Name'); setIn('V_STATUS', 'Pending');
      await sleep(150);
      await closeAdd();
      // the view's columns move: V_STATUS to the front (where a drag leaves the header)
      var hd = $1('#tableHeader'), vs = hd.querySelector('th[data-colname="V_STATUS"]'), vi = hd.querySelector('th[data-colname="V_ID"]');
      hd.insertBefore(vs, vi);
      if (!(await openAdd())) throw new Error('no grid 2');
      var c1 = gridCols().slice(), l1 = gridLine(0) || [];
      R.info.c1 = c1.slice(0, 7); R.info.l1 = l1.slice(0, 7); R.info.status = ($1('#pnbPasteStatus') || {}).textContent;
      R.chk.orderMoved = c1[0] === 'V_STATUS' && c1[1] === 'V_ID';
      R.chk.keptByName = l1[c1.indexOf('V_ID')] === 'K-1' && l1[c1.indexOf('V_NAME')] === 'Kept Name' && l1[c1.indexOf('V_STATUS')] === 'Pending';
      R.chk.keptNote = /The rows you typed earlier are back/.test(R.info.status || '');
      var go = $1('#pnbPasteGo');
      if (go && !go.disabled) {
        var n0 = (window.__HC_DATA || []).length;
        go.click();
        await until(function () { return (window.__HC_DATA || []).length === n0 + 1; }, 15000);
        await sleep(300);
      }
      var r = lastRow();
      R.info.added = { V_ID: r.V_ID, V_NAME: r.V_NAME, V_STATUS: r.V_STATUS };
      R.chk.keptAdded = r.V_ID === 'K-1' && r.V_NAME === 'Kept Name' && r.V_STATUS === 'Pending';
    },
    // C5: grouped, a run the limiter capped at 200 + 2 rows added: the warning stays
    glimit: async function () {
      await until(function () { return document.querySelectorAll('#groupedResultsContainer .group-wrapper').length > 0; }, 15000);
      await sleep(400);
      R.info.before = { count: ($1('#resultCount') || {}).textContent, icon: limIcon(), sb: sbWarn(), on: $1('#toggleLimitBtn').classList.contains('is-active') };
      R.chk.iconBefore = limIcon() && !!sbWarn();
      await addRows('V_ID\tV_NAME\tH_GROUP\r\nL-1\tLimit One\tNorth\r\nL-2\tLimit Two\tSouth\r\n', 2);
      await until(function () { return document.querySelectorAll('#groupedResultsContainer tr.pnb-scratch-row').length === 2; }, 15000);
      await sleep(600);
      R.info.after = { count: ($1('#resultCount') || {}).textContent, icon: limIcon(), sb: sbWarn() };
      R.chk.countHasAdded = /^\s*202 total rows/.test(($1('#resultCount') || {}).textContent || '');
      R.chk.iconAfter = limIcon() && !!sbWarn();
    },
    // C5: pivot, the same + 1 row added: the status bar's warning stays
    plimit: async function () {
      await until(function () { return !!$1('#pivotResultTable td[data-row-key]'); }, 15000);
      await sleep(500);
      R.info.before = { count: ($1('#resultCount') || {}).innerHTML.slice(0, 400), sb: sbWarn(), on: $1('#toggleLimitBtn').classList.contains('is-active') };
      R.chk.warnBefore = /pivot may be built from a partial result/.test(sbWarn());
      await addRows('V_ID\tH_GROUP\tH_GROUP2\tV_STATUS\tH_AMT\r\nP-1\tNorth\tTier 1\tOpen\t100\r\n', 1);
      await until(function () { return !!$1('#pivotResultTable [data-pnb-scratch]'); }, 15000);
      await sleep(800);
      R.info.after = { count: ($1('#resultCount') || {}).innerHTML.slice(0, 400), sb: sbWarn() };
      R.chk.sourceHasAdded = /201 source transactions/.test(($1('#resultCount') || {}).innerHTML || '');
      R.chk.warnAfter = /pivot may be built from a partial result/.test(sbWarn());
    },
    // the flat count (metricsweep4): the control for the two above
    flimit: async function () {
      await sleep(400);
      R.info.before = { count: ($1('#resultCount') || {}).textContent, icon: limIcon(), sb: sbWarn() };
      R.chk.iconBefore = limIcon() && !!sbWarn();
      await addRows(TSV2, 2);
      await sleep(500);
      R.info.after = { count: ($1('#resultCount') || {}).textContent, icon: limIcon(), sb: sbWarn() };
      R.chk.iconAfter = limIcon() && !!sbWarn();
    }
  };
  (async function () {
    try {
      await boot();
      if (!S[SCN]) throw new Error('unknown scenario ' + SCN);
      await S[SCN]();
    } catch (e) { R.fatal = String((e && e.stack) || e); }
    R.errors = (window.__errors || []).concat(window.__rejections || []).slice(0, 10);
    R.hookErr = [window.__HC_ERR, window.__HC_ERR2].filter(Boolean).join('; ');
    window.__HCRESULT = R; window.__HCDONE = true;
    document.getElementById('out').textContent = 'DONE';
  })();
})();
