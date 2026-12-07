// copyhtml suite - browser half (2026-09-30). After the load path settles:
// goes to the scenario's page, copies through the Copy dialog's own button
// (format = html), and publishes window.__HCRESULT / window.__HCDONE for run.py:
// what the clipboard received and the toast, which rows the copy touched, the
// page state before and after, the email path's HTML (getExportData('html')
// with no opts - one page by design) and the ORACLE - the old one-page copy
// taken after switching Rows to All, which is what "every page, as displayed"
// means. Big strings travel as SHA-256 + length; a mismatch ships a snippet.
(function () {
  var HC = window.__HC || {};
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function hides() { return window.__HC_HIDES || 0; }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(20); return fn(); }
  async function sha(s) {
    if (s == null) return null;
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('').slice(0, 16);
  }
  function parse(html) { var d = document.createElement('div'); d.innerHTML = html || ''; return d; }
  function bodyRows(html) {
    var t = parse(html).querySelector('table');
    return t ? Array.prototype.map.call(t.querySelectorAll(':scope > tbody > tr'), function (tr) { return tr.outerHTML; }) : [];
  }
  function footRows(html) {
    var t = parse(html).querySelector('table');
    return t ? Array.prototype.map.call(t.querySelectorAll(':scope > tfoot > tr'), function (tr) { return tr.textContent.replace(/\s+/g, ' ').trim(); }) : [];
  }
  function noteText(html) {
    var kids = parse(html).children;
    var last = kids.length ? kids[kids.length - 1] : null;
    return (last && last.tagName === 'DIV') ? last.textContent : '';
  }
  function firstDiff(a, b) {
    a = a || ''; b = b || '';
    var n = Math.min(a.length, b.length), i = 0;
    while (i < n && a.charCodeAt(i) === b.charCodeAt(i)) i++;
    return { at: i, a: a.slice(Math.max(0, i - 80), i + 160), b: b.slice(Math.max(0, i - 80), i + 160) };
  }
  // Everything the copy must put back: every row's inline display, the stripe of
  // every DISPLAYED row (an off-page row's stripe is never seen and is re-set
  // whenever it is shown), the tfoot rows, the page label and page number.
  function state() {
    var tb = document.querySelector('#resultsTable tbody');
    var rows = tb ? tb.rows : [];
    var disp = [], zebra = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      disp.push(r.style.display || '-');
      if (r.style.display !== 'none') zebra.push(i + (r.classList.contains('zebra-dark') ? 'd' : (r.classList.contains('zebra-light') ? 'l' : '?')));
    }
    var foot = Array.prototype.map.call(document.querySelectorAll('#resultsTable tfoot tr'), function (tr) { return tr.className + '=' + (tr.style.display || '-'); });
    return JSON.stringify({ disp: disp.join(','), zebra: zebra.join(','), foot: foot, page: $('#pageInfo').text(),
                            cur: HC.getPage ? HC.getPage() : null, rpp: $('#rowsPerPageSelector').val(),
                            dataHidden: document.body.classList.contains('pnb-data-hidden') });
  }

  (async function () {
    var R = { scn: window.__SCN };
    try {
      var S = window.__SCN;
      // A load that never finishes must FAIL the scenario, not carry on: on a
      // busy machine it once did, and the copy of an empty table then read as
      // three failed cap asserts instead of one timeout.
      if (!(await until(function () { return window.__queryDone >= 1 && hides() >= 1; }, 150000))) throw new Error('boot: the report never finished loading (150 s)');
      await sleep(500);
      if ((S === 'group' || S === 'gcap') && !(await until(function () { return $('#groupedResultsContainer').is(':visible'); }, 30000))) throw new Error('group: the grouped view never appeared (30 s)');
      // (emailnine, 2026-12-06) big groups show their first rows (js/penumbra_groupcap.js, here 50: &groupcap=50): both opened, the rows
      // on screen counted, and every row of the copy below told by its first two cells
      var gRows = function () { return Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .group-leaf > .group-content > table > tbody > tr'), function (r) { return r.offsetParent !== null; }); };
      var allRows = function (html) { return Array.prototype.map.call(parse(html).querySelectorAll('tbody > tr'), function (r) { return r.cells.length > 3 ? r.cells[0].textContent.trim() + '|' + r.cells[1].textContent.trim() : ''; }).filter(Boolean); };
      if (S === 'gcap') {
        $('#groupedResultsContainer .group-leaf:not(.open) > .group-header').each(function () { this.click(); });
        await sleep(400);
        window.Penumbra.groupCap.sync();
        R.cap = { groups: document.querySelectorAll('#groupedResultsContainer .group-leaf.open').length, capped: document.querySelectorAll('.group-content[data-pnb-gcap="50"]').length, shown: gRows().length };
      }
      if (S === 'p2' || S === 'fmt' || S === 'cap') HC.setPage(2);
      // rpp25: page 2 then 3, so rows 25-49 keep page 2's stripes (row 25 "light")
      // while Rows = All stripes row 25 dark - the copy must re-stripe them.
      if (S === 'rpp25') { HC.setPage(2); HC.setPage(3); }
      await sleep(200);
      var tb = document.querySelector('#resultsTable tbody');
      var rows = tb ? tb.rows : [];
      var sv = 0, dv = 0;
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].classList.contains('search-hidden') || rows[i].classList.contains('journal-note-child')) continue;
        sv++;
        if (rows[i].style.display !== 'none') dv++;
      }
      R.searchVisible = sv;
      R.displayed = dv;
      R.pageInfo = $('#pageInfo').text();
      R.before = state();

      // --- the copy, through the dialog's own button ---------------------------
      // run.py reads the browser's LayoutCount just before and just after (L-*):
      // let the load's deferred timers (the a11y nudge, 1.5 s) pass first.
      await sleep(1200);
      var touched = new Set();
      var mo = new MutationObserver(function (ms) { ms.forEach(function (m) { if (m.target.tagName === 'TR') touched.add(m.target); }); });
      if (tb) mo.observe(tb, { attributes: true, attributeFilter: ['style'], subtree: true });
      window.__clipHtml = []; window.__toasts = [];
      $('input[name="copyFormat"][value="html"]').prop('checked', true);
      window.__HC_PRECOPY = true;
      if (!(await until(function () { return window.__HC_GO; }, 60000))) throw new Error('metrics: no GO from run.py');
      var t0 = performance.now();
      $('#confirmCopyBtn').trigger('click');
      R.copyMs = Math.round(performance.now() - t0);
      window.__HC_COPIED = true;
      mo.takeRecords().forEach(function (m) { if (m.target.tagName === 'TR') touched.add(m.target); });
      mo.disconnect();
      R.touched = touched.size;
      if (!(await until(function () { return window.__HC_METRICS_TAKEN; }, 60000))) throw new Error('metrics: run.py never read them');
      R.lastRun = HC.lastRun ? HC.lastRun() : null;
      R.after = state();
      if (!(await until(function () { return window.__clipHtml.length > 0 && window.__toasts.length > 0; }, 30000))) {
        throw new Error('copy: no clipboard write + toast within 30 s (toasts: ' + JSON.stringify(window.__toasts || []).slice(0, 200) + ')');
      }
      var copyHtml = window.__clipHtml[0] || null;
      R.clipErr = window.__clipErr || '';
      R.toast = (window.__toasts[0] || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
      R.copyLen = copyHtml ? copyHtml.length : 0;
      R.copyHash = await sha(copyHtml);
      var copyRows = bodyRows(copyHtml);
      R.copyRowCount = copyRows.length;
      R.copyFoot = footRows(copyHtml);
      R.note = noteText(copyHtml);

      if (S === 'gcap') {
        R.cap.rows = allRows(copyHtml); R.cap.distinct = new Set(R.cap.rows).size; R.cap.rows = R.cap.rows.length;
        R.cap.after = { capped: document.querySelectorAll('.group-content[data-pnb-gcap="50"]').length, shown: gRows().length };
        // the oracle: the same copy once every row is shown (the bar's own Show all)
        $('#groupedResultsContainer .pnb-gcap-all').each(function () { this.click(); });
        await sleep(400);
        R.cap.all = { capped: document.querySelectorAll('.group-content[data-pnb-gcap]').length, shown: gRows().length };
        var shownHtml = HC.getExportData('html', { allPages: true, budget: 50 * 1024 * 1024, notice: 'copy' }).content;
        R.cap.same = copyHtml === shownHtml;
        if (!R.cap.same) R.cap.diff = firstDiff(copyHtml, shownHtml);
      }
      // --- the email embed's path: getExportData('html'), no opts --------------
      var emailHtml = HC.getExportData('html').content;
      R.emailHash = await sha(emailHtml);
      // (2026-12-06) emailplus (198fa4b): a group's heading names the font the page draws it in (Outlook drew the group names in Times New
      // Roman). For run.py's G-group and M-group: the heading cells, how many of them name that font, and the HTML with exactly that
      // declaration taken off exactly those cells, which has to be the baseline's still, byte for byte.
      var gName = S === 'group' ? $('#groupedResultsContainer .group-header .group-name')[0] : null;
      var gFont = gName ? getComputedStyle(gName).fontFamily : '';
      async function heads(html) {
        var tds = Array.prototype.filter.call(new DOMParser().parseFromString(html || '', 'text/html').querySelectorAll('td'), function (td) { return td.style.padding === '14px 20px'; });
        return { font: gFont, cells: tds.length, named: tds.filter(function (td) { return gFont && td.style.fontFamily === gFont; }).length,
                 plain: await sha((html || '').replace(/(<td style="padding: 14px 20px;[^">]*;) font-family: ([^;">]*);(?=">)/g, function (m, rest, font) { return font === gFont ? rest : m; })) };
      }
      if (S === 'group') { R.copyHeads = await heads(copyHtml); R.emailHeads = await heads(emailHtml); }
      // (2026-11-15) mailfoot (2026-11-14): the emailed table ends on its totals row, never the pager's link. The body is
      // still compared byte for byte with the baseline; the foot is checked for what it must and must not hold.
      R.emailBodyHash = await sha(emailHtml.replace(/<tfoot[\s\S]*?<\/tfoot>/gi, ''));
      R.emailFoot = footRows(emailHtml);
      R.emailPagerLink = /View Last Page|View First Page/.test(emailHtml);
      R.emailRowCount = bodyRows(emailHtml).length;
      R.afterEmail = state();

      // --- the ORACLE: the old one-page copy with Rows = All (changes the page -
      // so it runs last). Grouped: the no-opts copy of the same view.
      if (S !== 'group' && S !== 'gcap') { $('#rowsPerPageSelector').val('all'); HC.applyPagination(); }
      var oracleHtml = HC.getExportData('html').content;
      R.oracleHash = await sha(oracleHtml);
      R.oracleLen = oracleHtml.length;
      var oracleRows = bodyRows(oracleHtml);
      R.oracleRowCount = oracleRows.length;
      R.oracleFoot = footRows(oracleHtml);
      R.copyEqOracle = (copyHtml === oracleHtml);
      if (!R.copyEqOracle) R.diff = firstDiff(copyHtml, oracleHtml);
      R.prefixOk = copyRows.length > 0 && copyRows.every(function (h, k) { return h === oracleRows[k]; });
      // (2026-11-29) grpasis 85bf638 (2026-11-25): Copy As-Is of a Stacked grouping copies the screen's layout - for one
      // level, the email's cards (the no-opts copy) and then the All groups band, which the screen draws with a summary.
      // What follows the no-opts copy, read as cards, and the band the page draws, for run.py's G-group.
      if (S === 'group') {
        R.copyStartsOracle = !!copyHtml && copyHtml.indexOf(oracleHtml) === 0;
        var tail = R.copyStartsOracle ? copyHtml.slice(oracleHtml.length) : '', tb2 = new DOMParser().parseFromString(tail, 'text/html').body;
        var tcards = Array.prototype.slice.call(tb2.children);
        R.tail = { len: tail.length, cards: tcards.length, rows: tb2.querySelectorAll('tr').length, tables: tb2.querySelectorAll('table').length,
                   text: (tb2.textContent || '').replace(/[\s\u00a0]+/g, ' ').trim() };
        var gh = $('#groupedResultsContainer > .group-grand-total:visible > .group-header');
        R.grand = gh.length ? { name: gh.find('.group-name').first().text().trim(), count: gh.find('.group-count').first().text().trim(),
                                value: gh.find('.group-agg-value').first().text().trim() } : null;
      }
    } catch (e) {
      R.fatal = String((e && e.stack) || e);
    }
    R.errors = window.__errors.concat(window.__rejections).slice(0, 10);
    R.hookErr = [window.__HC_ERR, window.__HC_ERR2].filter(Boolean).join('; ');
    window.__HCRESULT = R;
    window.__HCDONE = true;
    document.getElementById('out').textContent = 'DONE';
  })();
})();
