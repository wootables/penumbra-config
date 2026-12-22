// nestsort suite - the custom ORDER's & page (2026-12-21, sumdec2). amp.html is harness.html with its own fixture
// (amp_fixture.json, run.py writes it): six rows whose TEAM cells hold & as query.php sends them (encoded: "R&amp;D"),
// one of them a text that SPELLS an entity (AT&amp;T), and TAGS = TEAM|Zeta. ?scn= picks the stored state: a flat sort,
// a grouping, a level split by | - each with the order saved as Load from Data saved it (the cells as they came:
// "R&amp;D"), as typed (as the cells read: "R&D") or mixed - and the Custom Sort dialog (ampDialog). Each order check
// compares the rows' or bands' order with the one the fixture names. Publishes window.__HCRESULT / __HCDONE.
(function () {
  var HC = window.__HC || {};
  var FX = window.__FX;
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(20); return fn(); }
  function eq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function idOf(tr) { var n = parseInt(tr.cells[0].textContent, 10); return n > 0 ? FX.rows[n - 1].V_ID : null; }
  function flat() { var tb = document.querySelector('#resultsTable > tbody'); return Array.prototype.map.call(tb ? tb.rows : [], idOf); }
  function bands() {
    return Array.prototype.map.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper[data-group-depth="0"]'), function (w) {
      var m = []; Array.prototype.forEach.call(w.querySelectorAll('tbody tr'), function (tr) { var i = idOf(tr); if (i) m.push(i); });
      m.sort(); return m.join('+');
    });
  }
  function orphans() { return document.querySelectorAll('#csValuesList li.cs-val-orphan').length; }
  async function run() {
    var R = { scn: window.__SCN, chk: {} };
    try {
      if (!FX) throw new Error('amp_fixture.json did not load (window.__FX unset)');
      await until(function () { return window.__queryDone > 0 && (window.__HC_HIDES || 0) > 0; }, 20000);
      await sleep(500);
      var S = window.__SCN;
      if (/^ampFlat/.test(S)) {
        R.order = flat();
        R.chk.order = eq(R.order, FX.want.flat);
      } else if (/^ampGroup/.test(S) || /^ampSplit/.test(S)) {
        await until(function () { return document.querySelectorAll('#groupedResultsContainer .group-wrapper').length > 0; }, 10000);
        await sleep(300);
        R.order = bands();
        R.chk.order = eq(R.order, /^ampSplit/.test(S) ? FX.want.split : FX.want.group);
      } else if (S === 'ampDialog') {
        // Load from Data: the values as the cells read them
        var cells = Array.prototype.map.call(document.querySelectorAll('#resultsTable > tbody tr'), function (tr) { return tr.cells[2].textContent; });
        R.values = HC.distinct ? HC.distinct('TEAM') : null;
        R.cells = cells;
        R.chk.values = !!R.values && eq(R.values.slice().sort(), cells.slice().sort());
        // the list's "not in data" flags: a typed order, then one saved by the old Load from Data (the cells encoded)
        if (HC.render) {
          HC.render(FX.orders.typed); R.typedOrphans = orphans();
          HC.render(FX.orders.loaded); R.loadedOrphans = orphans();
          // Load from Data on that old list: only the value it does not list yet (Mid) is added - none twice
          $('#csLoadFromDataBtn').trigger('click');
          await sleep(200);
          R.topUp = HC.listValues ? HC.listValues() : null;
        }
        R.chk.flagsTyped = R.typedOrphans === 0;
        R.chk.flagsLoaded = R.loadedOrphans === 0;
        R.chk.topUp = eq(R.topUp, FX.orders.loaded.concat(['Mid']));
      }
    } catch (e) { R.fatal = String((e && e.stack) || e); }
    R.errors = (window.__errors || []).concat(window.__rejections || []);
    R.hookErr = window.__HC_ERR || null;
    window.__HCRESULT = R; window.__HCDONE = true;
  }
  run();
})();
