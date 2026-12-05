// impfix8 page checks, family b: the REAL main.js (hooked: window.__HC.psb = populateSelectorBox, .menu =
// showImportMoreOptions, .shown = _xlsxShownValues, .clearToasts) in the impgrant harness: every manage_imports.php
// request in window.__imports, answered by window.__IMPORT_ANSWER (ok:false -> the error callback with its status).
(function () {
  var SCN = window.__SCN;
  var R = { scn: SCN, chk: {}, info: {}, notes: [] };
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(20); return fn(); }
  var TSV = 'ID\tNAME\tAMT\r\n4\tDee\t1,500\r\n5\tEd\tTBD\r\n';
  function paste(text, target) {
    var dt = new DataTransfer(); dt.setData('text/plain', text);
    var ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    (target || document.body).dispatchEvent(ev);
    return ev;
  }
  function ov() { return document.getElementById('pnbPasteOverlay'); }
  function closeOv() { var o = ov(); if (o) { var c = o.querySelector('.pnb-paste-cancel'); if (c) c.click(); } if (ov()) ov().remove(); }
  function reqs(a) { return window.__imports.filter(function (b) { return b.action === a; }); }
  function toast() { var t = document.getElementById('action_overlay'); return t ? t.textContent.replace(/\s+/g, ' ').trim() : ''; }
  async function go() { document.getElementById('pnbPasteGo').click(); await sleep(150); }
  function pickAppend(target) {
    var r = ov().querySelector('input[name="pnbPasteMode"][value="append"]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true }));
    if (target) { var s = document.getElementById('pnbPasteTarget'); s.value = target; s.dispatchEvent(new Event('change', { bubbles: true })); }
  }
  function sideItem(name) { return document.querySelector('#tableSelectorContent .selector-item[data-type="imported"][data-value="' + name + '"]'); }
  // open an import's menu and click one of its actions
  function act(name, action) {
    document.querySelectorAll('.context-submenu').forEach(function (m) { m.remove(); });
    var it = sideItem(name);
    if (!it) return 'no item ' + name;
    window.__HC.menu(it, $(it), { pageX: 10, pageY: 10, preventDefault: function () {}, stopPropagation: function () {} });
    var b = document.querySelector('.context-submenu .submenu-item[data-action="' + action + '"]');
    if (!b) return 'no action ' + action;
    b.click();
    document.querySelectorAll('.context-submenu').forEach(function (m) { m.remove(); });
    return '';
  }
  function seed(m) {
    window._penumbraImportMeta = window._penumbraImportMeta || {};
    window._penumbraImportIds = window._penumbraImportIds || {};
    window._penumbraImportedData = window._penumbraImportedData || {};
    for (var k in m) {
      window._penumbraImportMeta[k] = m[k];
      if (m[k].id) window._penumbraImportIds[k] = m[k].id;
      window._penumbraImportedData[k] = [{ ID: '1', NAME: 'Ada' }, { ID: '2', NAME: 'Bob' }];
    }
    window.__HC.psb();
  }
  async function boot() {
    if (!(await until(function () { return window.__queryDone >= 1 && (window.__HC_HIDES || 0) >= 1; }, 150000))) throw new Error('boot: never loaded');
    await sleep(400);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  var S = {
    // B8: a spreadsheet's whole number of 16 digits keeps them (toPrecision(15) made 1234567890123456 ...460)
    xlsx: async function () {
      if (!window.XLSX) window.XLSX = { SSF: null };   // no SheetJS in the harness: no number formats to read
      var wb = { SheetNames: ['S'], Sheets: { S: { '!ref': 'A1:A6',
        A1: { t: 'n', v: 1234567890123456 }, A2: { t: 'n', v: 0.1 + 0.2 }, A3: { t: 'n', v: 9007199254740993 },
        A4: { t: 'n', v: 12345.678 }, A5: { t: 'n', v: -1234567890123456 }, A6: { t: 's', v: 'x' } } } };
      window.__HC.shown(wb);
      var c = wb.Sheets.S;
      R.info.v = [c.A1.v, c.A2.v, c.A3.v, c.A4.v, c.A5.v, c.A6.v].map(String);
      R.chk.bigId = c.A1.v === 1234567890123456 && c.A5.v === -1234567890123456;
      R.chk.floatTail = c.A2.v === 0.3 && c.A4.v === 12345.678;
      R.chk.pastSafe = c.A3.v === 9007199254740990;   // past 2^53 the file holds no exact digits: the 15 shown, as before
      R.chk.text = c.A6.v === 'x' && c.A6.t === 's';
    },
    // S5/B6: Duplicate lists the copy and says SUCCESS once the server made it
    dup: async function () {
      seed({ ZZ_A: { id: 5, filename: 'a.csv', row_count: 2, mine: true }, ZZ_LOCAL: { id: null, filename: 'l.csv', row_count: 2, mine: true } });
      if (!sideItem('ZZ_A')) throw new Error('ZZ_A not listed');
      var meta = function (n) { return window._penumbraImportMeta[n]; };
      // 1. refused with an error status (the import limit, 400)
      window.__HC.clearToasts();
      window.__IMPORT_ANSWER = function (b) {
        if (b.action === 'duplicate') return { ok: false, status: 400, json: { status: 'error', message: 'You already have 100 imports (the maximum).' } };
        return { ok: true, json: { status: 'success', data: [] } };
      };
      var e1 = act('ZZ_A', 'import-duplicate');
      var early = !!meta('ZZ_A_2') || !!sideItem('ZZ_A_2') || /SUCCESS/.test(toast());
      R.info.early = { meta: meta('ZZ_A_2') || null, side: !!sideItem('ZZ_A_2'), toast: toast(), err: e1 };
      await until(function () { return reqs('duplicate').length >= 1 && /ERROR/.test(toast()); }, 3000);
      await sleep(150);
      R.info.r1 = { meta: meta('ZZ_A_2') || null, side: !!sideItem('ZZ_A_2'), toast: toast(), req: reqs('duplicate')[0] };
      R.chk.noEarlyListing = !early;
      R.chk.refuseNoPhantom = !meta('ZZ_A_2') && !sideItem('ZZ_A_2') && !window._penumbraImportedData.ZZ_A_2;
      R.chk.refuseSaid = /ERROR: You already have 100 imports \(the maximum\)\./.test(toast());
      // 2. refused with a 200 answer that says error
      window.__HC.clearToasts();
      window.__IMPORT_ANSWER = function (b) {
        if (b.action === 'duplicate') return { ok: true, json: { status: 'error', message: 'An import named ZZ_A_2 already exists.' } };
        return { ok: true, json: { status: 'success', data: [] } };
      };
      act('ZZ_A', 'import-duplicate');
      await until(function () { return reqs('duplicate').length >= 2; }, 3000);
      await sleep(250);
      R.info.r2 = { meta: meta('ZZ_A_2') || null, side: !!sideItem('ZZ_A_2'), toast: toast() };
      R.chk.refuse200NoPhantom = !meta('ZZ_A_2') && !sideItem('ZZ_A_2');
      R.chk.refuse200Said = /ERROR: An import named ZZ_A_2 already exists\./.test(toast()) && !/SUCCESS/.test(toast());
      // 3. made
      delete window._penumbraImportMeta.ZZ_A_2; delete window._penumbraImportedData.ZZ_A_2; delete window._penumbraImportIds.ZZ_A_2;
      window.__HC.psb();
      window.__HC.clearToasts();
      window.__IMPORT_ANSWER = function (b) {
        if (b.action === 'duplicate') return { ok: true, json: { status: 'success', id: 77, row_count: 2, filename: 'ZZ_A_2.csv' } };
        return { ok: true, json: { status: 'success', data: [] } };
      };
      act('ZZ_A', 'import-duplicate');
      await until(function () { return !!sideItem('ZZ_A_2'); }, 3000);
      await sleep(150);
      var m3 = meta('ZZ_A_2');
      R.info.r3 = { meta: m3 || null, toast: toast(), req: reqs('duplicate')[2] };
      R.chk.successListed = !!m3 && m3.id === 77 && window._penumbraImportIds.ZZ_A_2 === 77 && !!sideItem('ZZ_A_2') && reqs('duplicate')[2].new_name === 'ZZ_A_2';
      R.chk.successSaid = /SUCCESS: Duplicated "ZZ_A" as "ZZ_A_2"\./.test(toast());
      R.chk.successRows = !!window._penumbraImportedData.ZZ_A_2 && window._penumbraImportedData.ZZ_A_2.length === 2;
      // 4. an import this page alone holds (no ID): copied here, at once, no request
      window.__HC.clearToasts();
      var n0 = reqs('duplicate').length;
      act('ZZ_LOCAL', 'import-duplicate');
      var m4 = meta('ZZ_LOCAL_2');
      R.info.r4 = { meta: m4 || null, toast: toast() };
      R.chk.localAtOnce = !!m4 && m4.id === null && !!sideItem('ZZ_LOCAL_2') && reqs('duplicate').length === n0 && /SUCCESS: Duplicated "ZZ_LOCAL" as "ZZ_LOCAL_2"\./.test(toast());
    },
    // C3: rows added to an import, a value that is not a number in a number column: said with the count
    appendnote: async function () {
      seed({ ZZ_LIST: { id: 5, filename: 'a.csv', row_count: 3, mine: true } });
      penumbra_vars.isGlobalAdmin = true;
      window.__HC.psb();
      window.__IMPORT_ANSWER = function (b) {
        if (b.action === 'append') return { ok: true, json: { status: 'success', id: 5, before_count: 3, row_count: 5, added: 2, new_columns: [], missing: [],
          text_columns: window.__TEXTCOLS || [], token: 'T1' } };
        return { ok: true, json: { status: 'success', data: [] } };
      };
      window.__TEXTCOLS = ['AMT'];
      window.__HC.clearToasts();
      paste(TSV);
      if (!ov()) throw new Error('no dialog');
      pickAppend('ZZ_LIST'); await go();
      await until(function () { return /ADDED/.test(toast()); }, 3000);
      var t1 = toast();
      R.info.t1 = t1;
      R.chk.textNote = /ADDED: 2 rows to ZZ_LIST \(now 5\)\..*AMT is a number column and now holds a value that is not a number, so reports read it as text\./.test(t1);
      closeOv();
      window.__TEXTCOLS = [];
      window.__HC.clearToasts();
      paste(TSV);
      if (!ov()) throw new Error('no dialog 2');
      pickAppend('ZZ_LIST'); await go();
      await until(function () { return /ADDED/.test(toast()); }, 3000);
      var t2 = toast();
      R.info.t2 = t2;
      R.chk.plainQuiet = /ADDED: 2 rows to ZZ_LIST \(now 5\)\./.test(t2) && !/number column/.test(t2);
      closeOv();
    }
  };
  (async function () {
    try {
      await boot();
      if (!S[SCN]) throw new Error('unknown scenario ' + SCN);
      await S[SCN]();
    } catch (e) { R.fatal = String((e && e.stack) || e); }
    R.errors = window.__errors.concat(window.__rejections).slice(0, 10);
    R.hookErr = [window.__HC_ERR, window.__HC_ERR2].filter(Boolean).join('; ');
    window.__HCRESULT = R; window.__HCDONE = true;
    document.getElementById('out').textContent = 'DONE';
  })();
})();
