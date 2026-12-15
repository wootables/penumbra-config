// snapkeep suite - page half (2026-12-14). A snapshot keeps its own layout: see run.py.
(function () {
  var SCN = window.__SCN;
  var R = { scn: SCN, chk: {}, info: {} };
  var KEY = 'penumbra_data_snapshots';
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(25); return fn(); }
  function bodyRows() { var tb = document.querySelector('#resultsTable tbody'); return tb ? tb.rows.length : 0; }
  function heads() { return Array.prototype.slice.call(document.querySelectorAll('#tableHeader th')); }
  function shown() { return heads().filter(function (t) { return t.style.display !== 'none'; }).map(function (t) { return t.getAttribute('data-colname'); }); }
  function th(name) { return heads().filter(function (t) { return t.getAttribute('data-colname') === name; })[0]; }
  function firstName() { var t = th('V_NAME'), tr = document.querySelector('#resultsTable tbody tr'); var i = heads().indexOf(t); return tr && tr.children[i] ? tr.children[i].textContent.trim() : null; }
  function panel() { return document.getElementById('snapshotHeaderPanel'); }
  function pill() { var p = panel(), d = p && p.querySelector('.pnb-snaphdr-dirty'); return d ? !d.hidden : 'absent'; }
  function chip() { var p = panel(), k = p && p.querySelector('.pnb-snaphdr-kept'); return k ? !k.hidden : 'absent'; }
  function rec(ts) { return JSON.parse(localStorage.getItem(KEY) || '[]').filter(function (s) { return String(s.timestamp) === String(ts); })[0]; }
  function snapRows() { return window.__rowsFixture.slice(0, 40).map(function (r) { return { rowData: r }; }); }
  async function boot() {
    if (!(await until(function () { return window.__queryDone >= 1 && (window.__HC_HIDES || 0) >= 1 && bodyRows() > 0; }, 200000))) throw new Error('boot: never loaded');
    await sleep(600);
    window.__toasts = [];
    window.show_text = function (h) { window.__toasts.push(String(h)); };
    if (!window.__pnbSnap) throw new Error('no snapshot hook');
    R.info.live = bodyRows();
  }
  async function open(snap) {
    var hides = window.__HC_HIDES;
    window.__pnbSnap.load(snap);
    if (!(await until(function () { return window.__HC_HIDES > hides && bodyRows() === 40 && panel(); }, 60000))) throw new Error('snapshot never shown: rows ' + bodyRows() + ' panel ' + !!panel());
    await sleep(1400);   // the kept layout is laid 700 ms after the view
  }
  async function leave() {
    var hides = window.__HC_HIDES, live = R.info.live;
    $('#snapshotCautionIcon').trigger('click');
    if (!(await until(function () { return window.__HC_HIDES > hides && bodyRows() === live; }, 120000))) throw new Error('never left the snapshot');
    await sleep(400);
  }
  async function sortBy(name) { $(th(name)).trigger('click'); await sleep(1500); }
  async function hide(name) {
    var all = heads().filter(function (t) { return t.getAttribute('data-column') !== '#'; });
    window.__pnbSnap.acl({
      order: all.map(function (t) { return t.getAttribute('data-colname'); }),
      visible: all.filter(function (t) { return t.style.display !== 'none' && t.getAttribute('data-colname') !== name; }).map(function (t) { return t.getAttribute('data-colname'); }),
      isNumVisible: true
    });
    await sleep(1500);
  }
  var S = {
    kloc: async function () {
      await boot();
      var TS = 1790000000000;
      localStorage.setItem(KEY, JSON.stringify([{ name: 'zz keep', timestamp: TS, compressedData: JSON.stringify(snapRows()), reportShortId: 'zz' }]));
      await open(rec(TS));
      var cols0 = shown(), name0 = firstName();
      R.info.open = { cols: cols0, name0: name0, pill: pill(), chip: chip() };
      R.chk.setup = cols0.indexOf('V_NAME') > -1 && cols0.indexOf('V_STATUS') > -1;
      R.chk.quietAtOpen = pill() === false && chip() === false;
      await sortBy('V_NAME'); await sortBy('V_NAME');   // desc: not the order it opened in
      var name1 = firstName();
      R.info.sorted = { name1: name1, pill: pill() };
      R.chk.pillOnSort = pill() === true && name1 !== name0;
      panel().querySelector('.pnb-snaphdr-undo').click(); await sleep(1500);
      R.info.discarded = { name: firstName(), pill: pill() };
      R.chk.discardBack = pill() === false && firstName() === name0;
      await hide('V_STATUS');
      R.chk.pillOnHide = pill() === true && shown().indexOf('V_STATUS') === -1;
      await sortBy('V_NAME'); await sortBy('V_NAME');
      var nameK = firstName(), colsK = shown();
      panel().querySelector('.pnb-snaphdr-keep').click(); await sleep(1300);
      var r1 = rec(TS);
      R.info.kept = r1 && r1.view;
      R.chk.keepWrites = !!(r1 && r1.view && r1.view.lay && r1.view.lay.visible.indexOf('V_STATUS') === -1 && r1.view.lay.order.indexOf('V_STATUS') > -1 &&
        JSON.stringify(r1.view.sort) === JSON.stringify([['V_NAME', 'desc']]) && r1.compressedData === JSON.stringify(snapRows()));
      R.chk.chipAfterKeep = pill() === false && chip() === true;
      await leave();
      await open(rec(TS));
      R.info.reopen = { cols: shown(), name: firstName(), pill: pill(), chip: chip() };
      R.chk.reopenApplied = shown().join(' ') === colsK.join(' ') && firstName() === nameK;
      R.chk.reopenQuiet = pill() === false && chip() === true;
      panel().querySelector('.pnb-snaphdr-unkeep').click(); await sleep(1300);
      var r2 = rec(TS);
      R.chk.unkeepClears = !!r2 && !('view' in r2) && chip() === false;
    },
    kgrp: async function () {
      await boot();
      var TS = 1790000000001;
      var grouped = function () { return $('#groupedResultsContainer').is(':visible') && document.querySelectorAll('#groupedResultsContainer .group-header').length > 0; };
      localStorage.setItem(KEY, JSON.stringify([{ name: 'zz grp', timestamp: TS, compressedData: JSON.stringify(snapRows()), reportShortId: 'zz' }]));
      await open(rec(TS));
      R.chk.setup = pill() === false && !grouped() && !!(window.Penumbra && window.Penumbra.groupByColumn);
      window.Penumbra.groupByColumn('V_STATUS');
      await until(grouped, 20000); await sleep(1500);
      R.info.grouped = { grouped: grouped(), pill: pill() };
      R.chk.pillOnGroup = grouped() && pill() === true;
      panel().querySelector('.pnb-snaphdr-undo').click();
      await until(function () { return !grouped() && bodyRows() === 40; }, 20000); await sleep(1500);
      R.chk.discardUngroups = !grouped() && bodyRows() === 40 && pill() === false;
      window.Penumbra.groupByColumn('V_STATUS');
      await until(grouped, 20000); await sleep(1500);
      panel().querySelector('.pnb-snaphdr-keep').click(); await sleep(1300);
      var r1 = rec(TS);
      R.info.kept = r1 && r1.view && r1.view.grp;
      R.chk.keepWritesGroup = !!(r1 && r1.view && r1.view.grp && JSON.stringify(r1.view.grp.levels) === JSON.stringify(['V_STATUS']) && !r1.view.pvt && r1.view.lay);
      R.chk.chipAfterKeep = pill() === false && chip() === true;
      // out of the snapshot and back in: grouped again, nothing unsaved
      var hides = window.__HC_HIDES;
      $('#snapshotCautionIcon').trigger('click');
      await until(function () { return window.__HC_HIDES > hides && !panel(); }, 60000); await sleep(1200);
      window.__pnbSnap.load(rec(TS));
      await until(function () { return !!panel(); }, 60000);
      await until(grouped, 20000); await sleep(2500);
      R.info.reopen = { grouped: grouped(), pill: pill(), chip: chip() };
      R.chk.reopenGrouped = grouped() && pill() === false && chip() === true;
      // a kept grouping on a column the snapshot lacks: the table, no error
      var list = JSON.parse(localStorage.getItem(KEY)); list[0].view.grp.levels = ['NOT_A_COLUMN']; localStorage.setItem(KEY, JSON.stringify(list));
      hides = window.__HC_HIDES;
      $('#snapshotCautionIcon').trigger('click');
      await until(function () { return window.__HC_HIDES > hides && !panel(); }, 60000); await sleep(1200);
      window.__pnbSnap.load(rec(TS));
      await until(function () { return !!panel(); }, 60000); await sleep(3000);
      R.chk.missingColumnFlat = !grouped() && bodyRows() === 40;
    },
    ksrv: async function () {
      await boot();
      var posts = [], answer = { status: 'success' };
      var real = $.ajax;
      $.ajax = function (o) {
        if (o && typeof o.data === 'string' && o.data.indexOf('update_view') > -1) {
          posts.push(JSON.parse(o.data));
          var d = $.Deferred(); setTimeout(function () { d.resolve(answer); }, 30); return d.promise();
        }
        return real.apply(this, arguments);
      };
      window._pnbSnapSrvView = { '77': { ready: true, can: true, view: null } };
      var mk = function (id) { return { name: 'zz srv ' + id, timestamp: 1790000000000, serverId: id, compressedData: JSON.stringify(snapRows()), reportShortId: 'zz' }; };
      await open(mk(77));
      R.chk.setup = pill() === false && chip() === false;
      var name0 = firstName();
      await sortBy('V_NAME'); await sortBy('V_NAME');
      R.chk.pillOnSort = pill() === true && firstName() !== name0;
      // refused by the server: still unsaved, no chip
      answer = { status: 'error', message: 'Only the snapshot creator or an admin can change its layout.' };
      panel().querySelector('.pnb-snaphdr-keep').click(); await sleep(900);
      R.chk.refusedStaysUnsaved = pill() === true && chip() === false && posts.length === 1;
      answer = { status: 'success' };
      panel().querySelector('.pnb-snaphdr-keep').click(); await sleep(900);
      var p = posts[posts.length - 1], pv = null;
      try { pv = JSON.parse(p.view); } catch (e) { }
      R.info.post = p && { action: p.action, snap_id: p.snap_id, sort: pv && pv.sort };
      R.chk.keepPosts = posts.length === 2 && p.action === 'update_view' && String(p.snap_id) === '77' && !!pv && JSON.stringify(pv.sort) === JSON.stringify([['V_NAME', 'desc']]) &&
        localStorage.getItem(KEY) === null;
      R.chk.chipAfterKeep = pill() === false && chip() === true;
      await leave();
      // a reader who may not change it
      window._pnbSnapSrvView['78'] = { ready: true, can: false, view: { lay: { order: ['V_NAME', 'V_ID', 'V_STATUS'], visible: ['V_NAME', 'V_ID'], isNumVisible: true }, sort: [['V_NAME', 'desc']] } };
      await open(mk(78));
      var sh = shown().filter(function (n) { return n !== '#'; });
      R.info.reader = { cols: sh.slice(0, 4), pill: pill(), chip: chip(), x: !!panel().querySelector('.pnb-snaphdr-unkeep') };
      R.chk.readerApplied = sh[0] === 'V_NAME' && sh[1] === 'V_ID' && sh.indexOf('V_STATUS') === -1;
      R.chk.readerNoControls = pill() === 'absent' && chip() === true && !panel().querySelector('.pnb-snaphdr-unkeep') && !panel().querySelector('.pnb-snaphdr-keep');
      await leave();
      // the column is not there (or a protected report): nothing
      window._pnbSnapSrvView['79'] = { ready: false, can: false, view: null };
      await open(mk(79));
      await sortBy('V_NAME');
      R.chk.notReadyNothing = pill() === 'absent' && chip() === 'absent';
    }
  };
  (async function () {
    try {
      if (!S[SCN]) throw new Error('unknown scenario ' + SCN);
      await S[SCN]();
    } catch (e) { R.fatal = String((e && e.stack) || e); R.chk.__fatal = R.fatal; }
    R.errors = window.__errors.concat(window.__rejections).slice(0, 10);
    if (R.fatal) R.errors.push('driver: ' + R.fatal.slice(0, 300));
    window.__HCRESULT = R; window.__HCDONE = true;
    var o = document.getElementById('out'); if (o) o.textContent = 'DONE';
  })();
})();
