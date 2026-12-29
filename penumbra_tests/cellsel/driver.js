// cellsel suite - browser half (2026-10-09). Runs ONE scenario (?scn=) against
// the main.js + js/penumbra_cellsel.js the page loaded and publishes
//   window.__HCRESULT = { scn, chk: {name: bool}, info: {...}, errors: [...] }
// and window.__HCDONE = true. run.py asserts every chk on the candidate (L-*)
// and no page errors (E-*); --control loads an EMPTY module, where every L
// check must go red. Checks named sane* are harness sanity (green either way).
(function () {
  var HC = window.__HC || {};
  var SCN = window.__SCN;
  var R = { scn: SCN, chk: {}, info: {}, notes: [] };
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function frames(n) { var p = Promise.resolve(); for (var i = 0; i < (n || 3); i++) p = p.then(function () { return new Promise(function (r) { requestAnimationFrame(function () { r(); }); }); }); return p; }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(20); return fn(); }
  function CS() { return (window.Penumbra && window.Penumbra.cellSel) || null; }

  function T() { return document.getElementById('resultsTable'); }
  function shownRows() {
    return Array.prototype.filter.call(T().tBodies[0].rows, function (tr) {
      return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && tr.getClientRects().length;
    });
  }
  function colId(name) {
    var th = document.querySelector('#tableHeader th[data-colname="' + name + '"]');
    return th ? th.getAttribute('data-column') : null;
  }
  function cell(r, name) { var tr = shownRows()[r]; return tr ? tr.querySelector('td[data-column="' + colId(name) + '"]') : null; }
  function hashCell(r) { var tr = shownRows()[r]; return tr ? tr.querySelector('td[data-column="#"]') : null; }
  function txt(td) { return (td.innerText || '').replace(/ /g, ' ').trim(); }
  function painted() { return Array.prototype.slice.call(document.querySelectorAll('table td.pnb-csel')); }
  function count() { return CS() ? CS().count() : 0; }
  function seg() { return document.getElementById('pnbCellSelReadout'); }
  function segShown() { var s = seg(); return !!(s && !s.hidden && s.getClientRects().length); }
  function val(k) { var b = seg() && seg().querySelector('.pnb-csel-v[data-k="' + k + '"]'); return b ? b.textContent : null; }

  function center(el) { var b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }
  function mouse(type, el, o) {
    o = o || {};
    var c = center(el);
    var ev = new MouseEvent(type, {
      bubbles: true, cancelable: true, view: window, button: 0,
      buttons: (type === 'mouseup' || type === 'click') ? 0 : 1,
      clientX: c.x, clientY: c.y, shiftKey: !!o.shift, ctrlKey: !!o.ctrl, metaKey: !!o.meta
    });
    el.dispatchEvent(ev);
    return ev;
  }
  // (2026-12-16, hssweep) ...at a place of its own: on el, the pointer at x, y
  function at(type, el, x, y, o) {
    o = o || {};
    var ev = new MouseEvent(type, { bubbles: true, cancelable: true, view: window, button: 0, buttons: (type === 'mouseup' || type === 'click') ? 0 : 1, clientX: x, clientY: y, shiftKey: !!o.shift, ctrlKey: !!o.ctrl, metaKey: !!o.meta });
    el.dispatchEvent(ev);
    return ev;
  }
  // The nearest element holding both (where a real click lands after a drag).
  function common(a, b) { var n = a; while (n && !n.contains(b)) n = n.parentNode; return n; }
  // A drag through cells: press on the first, move over each, release on the last
  // and the click the browser would send to their common ancestor.
  async function drag(cells, o) {
    o = o || {};
    mouse('mousedown', cells[0], o);
    for (var i = 0; i < cells.length; i++) mouse('mousemove', cells[i], o);
    var last = cells[cells.length - 1];
    mouse('mouseup', last, o);
    var target = cells.reduce(function (acc, c) { return common(acc, c); });
    var ck = mouse('click', target, o);
    await sleep(10);
    return ck;
  }
  async function click(el, o) { mouse('mousedown', el, o); mouse('mouseup', el, o); var ck = mouse('click', el, o); await sleep(10); return ck; }

  function money(t) { var m = /^(-)?\$([\d,]+\.\d\d)$/.exec(String(t).trim()); return m ? Math.round(parseFloat(m[2].replace(/,/g, '')) * 100) * (m[1] ? -1 : 1) : null; }
  function fmtCents(c) { var s = (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return (c < 0 ? '-' : '') + '$' + s; }

  function search(q) {
    $('#tableSearch').val(q);
    HC.runTableSearch();
  }
  async function clearSearch() {
    search('');
    await until(function () { return !T().querySelector('tbody tr.search-hidden'); }, 15000);
    await sleep(200); await frames(2);
  }

  function copyEvent() {
    var dt = new DataTransfer();
    var ev = new ClipboardEvent('copy', { clipboardData: dt, bubbles: true, cancelable: true });
    document.dispatchEvent(ev);
    return { prevented: ev.defaultPrevented, text: dt.getData('text/plain'), html: dt.getData('text/html') };
  }

  var MODE = /^g/.test(SCN) ? 'grouped' : (/^p/.test(SCN) ? 'pivot' : 'flat');
  async function boot() {
    if (!(await until(function () {
      if (!(window.__queryDone >= 1 && (window.__HC_HIDES || 0) >= 1)) return false;
      if (MODE === 'grouped') return $('#groupedResultsContainer').is(':visible') && document.querySelectorAll('#groupedResultsContainer .group-content > table tbody td').length > 0;
      if (MODE === 'pivot') return !!document.querySelector('#pivotResultTable tbody td') && $('#pivot-output-container').is(':visible');
      return T() && T().tBodies[0] && T().tBodies[0].rows.length >= 200 && colId('V_AMOUNT') !== null;
    }, 150000))) throw new Error('boot: the report never finished loading (150 s, ' + MODE + ')');
    await sleep(400); await frames(4);
  }

  var S = {
    // ---- round 2: the grouped view -------------------------------------
    // A drag in one group's table; it never reaches into another group; Ctrl+click
    // adds a cell of another group; the copy writes both, a blank line between.
    // glsweep: the List layout's selected outer group draws its groups as ONE table - stood in
    // here (window.Penumbra.groupList.mergeTables; the List module is not loaded): two group
    // tables are one grid - a drag, a Shift+click and Ctrl+A run on from one into the other,
    // and a copy is one table.
    gmerge: async function () {
      var t0 = gtabs()[0], t1 = gtabs()[1];
      R.chk.saneTables = gtabs().length === 6 && !!t0 && !!t1;
      window.Penumbra.groupList = { mergeTables: function (t) { return (t === t0 || t === t1) ? [t0, t1] : null; } };
      function shown(t) { return Array.prototype.filter.call(t.tBodies[0].rows, function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && tr.getClientRects().length; }); }
      var n0 = shown(t0).length, a = gcell(t0, 0, 'V_AMOUNT'), z = gcell(t1, 0, 'V_AMOUNT');
      mouse('mousedown', a); mouse('mousemove', z); mouse('mouseup', z); await sleep(10);
      var pd = painted();
      R.chk.mDrag = count() === n0 + 1 && pd.some(function (td) { return td.closest('table') === t1; });
      R.info.drag = { count: count(), n0: n0 };
      await click(a);
      await click(gcell(t1, 1, 'V_AMOUNT'), { shift: true });
      R.chk.mShift = count() === n0 + 2;
      await click(a);
      key('a', { ctrl: true }); await sleep(20);
      var want = 0;
      [t0, t1].forEach(function (t) { shown(t).forEach(function (tr) { Array.prototype.forEach.call(tr.cells, function (td) { if (td.style.display !== 'none' && td.getAttribute('data-column') !== '#') { want++; } }); }); });
      var pa = painted();
      R.chk.mAll = count() === want && pa.some(function (td) { return td.closest('table') === t1; });
      R.info.all = { count: count(), want: want };
      var p = CS().payload();
      R.chk.mCopyOne = !!p && p.tables === 1;
      window.Penumbra.groupList = undefined;
    },
    gdrag: async function () {
      var t0 = gtabs()[0], t1 = gtabs()[1];
      var a = gcell(t0, 0, 'V_AMOUNT'), b = gcell(t0, 1, 'V_AMOUNT'), c = gcell(t0, 2, 'V_AMOUNT');
      R.chk.saneTables = gtabs().length === 6 && !!a && !!c;
      await drag([a, b, c]);
      var cents = [a, b, c].map(function (x) { return money(txt(x)); });
      R.chk.gCount3 = count() === 3 && painted().length === 3;
      R.chk.gSum = val('sum') === fmtCents(cents[0] + cents[1] + cents[2]);
      // the pointer wanders into the next group's table: the block stays in its own, whose last row in sight is the nearest (2026-12-17,
      // hssweep: it kept the two rows a quick move had stopped on)
      mouse('mousedown', a); mouse('mousemove', b); mouse('mousemove', gcell(t1, 0, 'V_AMOUNT')); mouse('mouseup', gcell(t1, 0, 'V_AMOUNT'));
      await sleep(10);
      var bx0 = t0.parentNode, end0 = bx0.getBoundingClientRect().top + bx0.clientTop + bx0.clientHeight - 1, n0 = Array.prototype.filter.call(t0.tBodies[0].rows, function (tr) { return tr.getBoundingClientRect().top <= end0; }).length;
      R.info.own = [count(), n0];
      R.chk.gStaysInTable = count() === n0 && n0 > 2 && painted().every(function (td) { return td.closest('table') === t0; });
      // Ctrl+click a cell of the next group
      await click(gcell(t1, 0, 'V_AMOUNT'), { ctrl: true });
      R.chk.gCtrlOther = count() === n0 + 1;
      var p = CS().payload();
      R.chk.gCopyTwoTables = !!p && p.tables === 2 && p.text.split('\r\n\r\n').length === 2;
      R.info.copy = p && p.text;
      // the group's totals row is not a cell to select: a press there clears
      var ft = t0.tFoot && t0.tFoot.querySelector('td[data-column="' + colId('V_AMOUNT') + '"]');
      mouse('mousedown', ft); mouse('mouseup', ft);
      R.chk.gFootClears = !!ft && count() === 0;
      // click-to-filter in the grouped view: the click that ends a drag does not filter
      document.body.classList.add('pnb-click-filter');
      var s1 = gcell(t0, 0, 'V_STATUS'), s2 = gcell(t0, 1, 'V_STATUS');
      mouse('mousedown', s1); mouse('mousemove', s2); mouse('mousemove', s1); mouse('mouseup', s1); mouse('click', s1);
      await sleep(30);
      R.chk.gDragNoFilter = $('#tableSearch').val() === '' && count() === 1;
      // a re-render of the grouped view clears it
      await drag([gcell(t0, 0, 'V_ID'), gcell(t0, 1, 'V_ID')]);
      var had = count();
      $('#groupedResultsContainer').append('<div class="zz-x"></div>');
      await sleep(30);
      R.chk.gClearOnRebuild = had === 2 && count() === 0;
    },
    // nested groups: a drag inside an inner group's table
    gndrag: async function () {
      var t = gtabs()[0];
      R.chk.saneNested = gtabs().length > 6;
      await drag([gcell(t, 0, 'V_NAME'), gcell(t, 1, 'V_AMOUNT')]);
      R.chk.gnBlock = count() === 4 && val('count') === '4';
    },

    // ---- round 2: the pivot ---------------------------------------------
    // value cells: a 3 x 3 block, its sum, its copy
    pdrag: async function () {
      var keys = pkeys();
      R.chk.saneKeys = keys.join() === 'Closed,Open,Pending';
      var a = pcell(0, 'Closed'), z = pcell(2, 'Pending');
      await drag([a, pcell(1, 'Open'), z]);
      var want = 0;
      for (var r = 0; r <= 2; r++) keys.forEach(function (k) { want += num(txt(pcell(r, k))); });
      R.chk.pCount9 = count() === 9;
      R.chk.pSum = !!CS().stats() && Math.abs(CS().stats().raw.sum - want) < 1e-6;
      var p = CS().payload();
      R.chk.pCopy3x3 = !!p && p.rows === 3 && p.cols === 3 && p.text.split('\r\n')[0].split('\t')[0] === txt(a);
      R.chk.pOutline = a.classList.contains('pnb-csel-t') && a.classList.contains('pnb-csel-l') && !a.classList.contains('pnb-csel-r') && z.classList.contains('pnb-csel-b') && z.classList.contains('pnb-csel-r');
      R.info.p = { want: want, got: CS().stats() && CS().stats().raw, text: p && p.text };
    },
    // a label spanning three rows: dragging from it to its first leaf's value covers
    // all three rows; it counts once; its chevron is not part of its text
    pspan: async function () {
      var lab = plabel(0, '0');
      R.chk.saneRowspan = !!lab && lab.rowSpan === 3;
      await drag([lab, plabel(0, '1'), pcell(0, 'Closed')]);
      R.chk.pSpanCount = count() === 1 + 3 + 3;
      var p = CS().payload(), lines = p ? p.text.split('\r\n') : [];
      R.chk.pSpanOnce = lines.length === 3 && lines[0].split('\t')[0] === '[Blank]' && lines[1].split('\t')[0] === '' && lines[2].split('\t')[0] === '';
      R.chk.pNoChevron = !!p && p.text.indexOf('◀') < 0 && p.text.indexOf('▶') < 0;
      // the last frozen label column (its own separator shadow) shows the tint too
      var selT = plabel(0, '1'), offT = plabel(5, '1');
      R.chk.pStickyTint = !!selT && !!offT && selT.classList.contains('pnb-csel') && selT.classList.contains('pivot-last-sticky') &&
        getComputedStyle(selT).boxShadow !== getComputedStyle(offT).boxShadow && /rgba?\(/.test(getComputedStyle(selT).boxShadow);
      R.info.sticky = [getComputedStyle(selT).boxShadow, getComputedStyle(offT).boxShadow];
      R.info.span = p && p.text;
      // across a group boundary: the next group's first leaf row (the hidden summary row is skipped)
      await drag([pcell(0, 'Closed'), pcell(3, 'Closed')]);
      R.chk.pSkipsHiddenSummary = count() === 4;
      R.info.rows4 = [0, 1, 2, 3].map(function (r) { return prow(r).getAttribute('data-pivot-row'); });
    },
    // the Grand Total row
    ptotal: async function () {
      var ft = document.querySelector('#pivotResultTable tfoot tr');
      var f = function (k) { return ft.querySelector('td[data-col-key="' + k + '"]'); };
      await drag([f('Closed'), f('Open'), f('Pending')]);
      R.chk.pFootCount = count() === 3;
      R.chk.pFootSum = !!CS().stats() && Math.abs(CS().stats().raw.sum - (num(txt(f('Closed'))) + num(txt(f('Open'))) + num(txt(f('Pending'))))) < 1e-6;
      var gl = ft.querySelector('td[colspan]');
      await drag([gl, f('Closed')]);
      R.chk.pFootLabel = count() === 2 && val('count') === '2';
      // from the body down into the Grand Total row
      await drag([pcell(0, 'Closed'), f('Closed')]);
      R.chk.pBodyToFoot = count() === prows().length + 1;
      R.info.pf = { count: count(), rows: prows().length, gl: gl && gl.colSpan, foot: (CS().payload() || {}).text };
    },
    // a label's click still expands / collapses; the click that ends a drag does not;
    // a collapse clears the selection
    pclick: async function () {
      var lab = plabel(0, '0'), tog = lab.querySelector('.pivot-collapse-toggle');
      mouse('mousedown', lab); mouse('mousemove', plabel(0, '1')); mouse('mousemove', lab); mouse('mouseup', lab); mouse('click', lab);
      await sleep(50);
      R.chk.pDragNoToggle = tog.getAttribute('aria-expanded') === 'true' && count() === 1;
      await drag([pcell(0, 'Closed'), pcell(1, 'Closed')]);
      var had = count();
      $(tog).trigger('click');
      await sleep(80);
      R.chk.pClearOnCollapse = had === 2 && count() === 0 && tog.getAttribute('aria-expanded') === 'false';
      // and a plain click on the label toggles it back (nothing swallows it)
      await sleep(20);
      var before = plabel(0, '0').querySelector('.pivot-collapse-toggle').getAttribute('aria-expanded');
      await click(plabel(0, '0'));
      await sleep(80);
      R.chk.sanePlainToggles = plabel(0, '0').querySelector('.pivot-collapse-toggle').getAttribute('aria-expanded') !== before;
    },
    // ---- round 3: the keyboard -------------------------------------------
    keys: async function () {
      var docSeen = [];
      document.addEventListener('keydown', function (e) { docSeen.push(e.key); }, true);   // main.js's hotkeys listen here
      var a = cell(0, 'V_NAME');
      mouse('mousedown', a); mouse('mouseup', a); mouse('click', a);
      R.chk.activeOnPress = a.getAttribute('tabindex') === '-1' && a.classList.contains('pnb-csel-active') && CS().active() === a;
      R.chk.noRingAfterClick = !document.body.classList.contains('pnb-csel-kb');
      a.focus();   // the browser focuses a tabindex cell on a real press; a synthetic one does not
      var ev = key('ArrowDown');
      R.chk.downMoves = document.activeElement === cell(1, 'V_NAME') && ev.defaultPrevented;
      R.chk.oldTiGone = R.chk.activeOnPress && !a.hasAttribute('tabindex') && !a.classList.contains('pnb-csel-active');
      R.chk.kbRing = document.body.classList.contains('pnb-csel-kb');
      key('ArrowRight');
      R.chk.rightMoves = document.activeElement === cell(1, 'V_AMOUNT');
      key('ArrowDown', { shift: true }); key('ArrowDown', { shift: true });
      R.chk.shiftExtends = count() === 3 && document.activeElement === cell(1, 'V_AMOUNT');
      key('ArrowRight', { shift: true });
      R.chk.shiftRight = count() === 6 && segShown() && val('count') === '6';
      key('ArrowLeft');
      R.chk.plainClears = count() === 0 && document.activeElement === cell(1, 'V_NAME');
      var last = shownRows().length - 1;
      docSeen.length = 0;
      key('ArrowDown', { ctrl: true });
      R.chk.ctrlDownEdge = document.activeElement === cell(last, 'V_NAME');
      R.chk.ctrlNotPage = docSeen.indexOf('ArrowDown') < 0;
      var sb = document.getElementById('pnbStatusBar').getBoundingClientRect().top;
      var cr = document.activeElement.getBoundingClientRect();
      R.chk.revealed = cr.bottom <= sb + 1 && cr.top >= 0;
      R.info.reveal = { cell: [Math.round(cr.top), Math.round(cr.bottom)], sb: Math.round(sb), y: Math.round(scrollY) };
      key('Home', { ctrl: true });
      R.chk.ctrlHome = document.activeElement === cell(0, 'V_ID');
      key('End', { ctrl: true });
      R.chk.ctrlEnd = document.activeElement === cell(last, 'V_STATUS');
      key('Home');
      var h1 = document.activeElement === cell(last, 'V_ID');
      key('End');
      R.chk.homeEnd = h1 && document.activeElement === cell(last, 'V_STATUS');
      key('Home', { ctrl: true });
      ev = key('ArrowUp');
      R.chk.edgeStays = document.activeElement === cell(0, 'V_ID') && ev.defaultPrevented;
      key('a', { ctrl: true });
      R.chk.ctrlA = count() === shownRows().length * 6;
      key('Escape');
      var esc1 = count() === 0 && document.activeElement === cell(0, 'V_ID');
      key('Escape');
      R.chk.escTwice = esc1 && document.activeElement !== cell(0, 'V_ID');
      // nothing focused: the arrows are the page's
      document.activeElement && document.activeElement.blur && document.activeElement.blur();
      ev = key('ArrowDown');
      R.chk.arrowsFreeWhenUnfocused = !ev.defaultPrevented;
      // Ctrl+C with no block copies the active cell
      cell(2, 'V_AMOUNT').focus();
      mouse('mousedown', cell(2, 'V_AMOUNT')); mouse('mouseup', cell(2, 'V_AMOUNT'));
      cell(2, 'V_AMOUNT').focus();
      var cp = copyEvent();
      R.chk.copyActive = cp.prevented && cp.text === txt(cell(2, 'V_AMOUNT'));
      // the table is a Tab stop; arriving by keyboard lands on the active cell
      R.chk.tabStop = T().getAttribute('tabindex') === '0';
      blurAll(); key('Tab'); T().focus();
      R.chk.tabInto = document.activeElement === cell(2, 'V_AMOUNT');
      // Shift+Tab out of a cell rests on the table (the next Shift+Tab leaves)
      T().focus();
      R.chk.shiftTabRests = document.activeElement === T();
      // a mouse press on a heading focuses the table and stays there
      blurAll();
      // (hssweep) the row numbers' one: a column's heading takes the focus itself
      var th = document.querySelector('#tableHeader th[data-column="#"]');
      mouse('mousedown', th); T().focus(); mouse('mouseup', th);
      R.chk.mouseFocusStays = document.activeElement === T();
      R.chk.noRingAfterMouse = !document.body.classList.contains('pnb-csel-kb');
    },
    // a grid read before a search is not trusted after it
    kstale: async function () {
      var a = cell(0, 'V_ID');
      mouse('mousedown', a); mouse('mouseup', a); a.focus();
      copyEvent();   // reads the grid with nothing watching
      search('Open');
      await until(function () { return T().querySelector('tbody tr.search-hidden'); }, 15000); await sleep(300);
      var b = cell(0, 'V_ID'), want = cell(1, 'V_ID');
      mouse('mousedown', b); mouse('mouseup', b); b.focus();
      key('ArrowDown');
      R.chk.freshAfterSearch = document.activeElement === want;
      R.info = { got: document.activeElement && txt(document.activeElement), want: txt(want) };
    },
    gkeys: async function () {
      var t0 = gtabs()[0], t1 = gtabs()[1];
      var rows0 = Array.prototype.filter.call(t0.tBodies[0].rows, function (tr) { return tr.style.display !== 'none'; }).length;
      var a = gcell(t0, rows0 - 1, 'V_AMOUNT');
      mouse('mousedown', a); mouse('mouseup', a); a.focus();
      key('ArrowDown');
      R.chk.gCross = document.activeElement === gcell(t1, 0, 'V_AMOUNT');
      key('ArrowUp');
      R.chk.gCrossBack = document.activeElement === a;
      var ev = key('ArrowDown', { shift: true });
      R.chk.gShiftNoCross = document.activeElement === a && ev.defaultPrevented && count() === 0;
      var box = document.getElementById('groupedResultsContainer');
      R.chk.gTabStop = box.getAttribute('tabindex') === '0';
      blurAll(); key('Tab'); box.focus();
      R.chk.gTabInto = document.activeElement === a;   // the active cell
    },
    pkeys: async function () {
      var c0 = pcell(0, 'Closed');
      mouse('mousedown', c0); mouse('mouseup', c0); c0.focus();
      key('ArrowLeft');
      var t1 = document.activeElement === plabel(0, '1');
      key('ArrowLeft');
      R.chk.pLeftToLabels = t1 && document.activeElement === plabel(0, '0');
      key('ArrowDown');
      R.chk.pDownFromSpan = document.activeElement === plabel(3, '0');   // past its 3 rows and the hidden summary row
      key('ArrowRight');
      key('ArrowUp');
      R.chk.pUpIntoGroup = document.activeElement === plabel(2, '1');
      key('End', { ctrl: true });
      var ae = document.activeElement;
      R.chk.pCtrlEndFoot = !!ae && !!ae.closest('tfoot') && ae.classList.contains('pivot-grand-total');
      key('ArrowUp', { shift: true });
      R.chk.pShiftUpFromFoot = count() === 2;
      R.chk.pTabStop = document.getElementById('pivot-output-container').getAttribute('tabindex') === '0';
    },
    // ---- round 4: the snapshot comparison and breakdown tables -----------
    // A comparison group as main.js renders it (~95520-95670): '#', the hidden
    // __SNAP_TYPE, a changed cell holding the new value + the was / now pair.
    gsnap: async function () {
      function chg(was, now) {
        return '<td data-column="0" class="snap-cell-modified" title="Was: ' + was + '"><span class="snap-ba-now-only">' + now + '</span>' +
          '<span class="snap-ba-pair"><span class="snap-ba-label">[was:]</span> <span class="snap-ba-was-val">' + was + '</span><br>' +
          '<span class="snap-ba-label">[now:]</span> <span class="snap-ba-now-val">' + now + '</span></span></td>';
      }
      function row(n, amt, name) { return '<tr><td data-column="#">' + n + '</td><td data-column="__SNAP_TYPE" style="display:none">Modified Rows</td>' + amt + '<td data-column="1">' + name + '</td></tr>'; }
      var wrap = document.createElement('div'); wrap.id = 'snapshotComparisonContainer';
      wrap.innerHTML = '<div class="group-wrapper open"><div class="group-content" style="display:block"><table><thead><tr>' +
        '<th data-column="#" data-colname="#">#</th><th data-column="__SNAP_TYPE" data-colname="__SNAP_TYPE" style="display:none">__SNAP_TYPE</th>' +
        '<th data-column="0" data-colname="AMT">AMT</th><th data-column="1" data-colname="NAME">NAME</th></tr></thead><tbody>' +
        row(1, chg('5', '10'), 'Ann') + row(2, '<td data-column="0">20</td>', 'Bo') + row(3, chg('1', '30'), 'Cy') + '</tbody></table></div></div>';
      document.getElementById('groupedResultsContainer').prepend(wrap);
      await frames(2);
      var t = wrap.querySelector('table');
      var c = function (r, col) { return t.tBodies[0].rows[r].querySelector('td[data-column="' + col + '"]'); };
      await drag([c(0, '0'), c(1, '0'), c(2, '0')]);
      R.chk.snapNowSum = count() === 3 && !!CS().stats() && CS().stats().raw.sum === 60;
      // "Show both": the same sum, and the copy is the new values
      document.body.classList.add('snap-show-before-after');
      await frames(2);
      R.chk.saneBothShown = getComputedStyle(c(0, '0').querySelector('.snap-ba-pair')).display !== 'none';
      await drag([c(0, '0'), c(1, '0'), c(2, '0')]);
      R.chk.snapBothSum = !!CS().stats() && CS().stats().raw.sum === 60;
      var p = CS().payload();
      R.chk.snapCopyNow = !!p && p.text === '10\r\n20\r\n30';
      // '#' and the hidden __SNAP_TYPE stay out: AMT..NAME over 3 rows = 6
      await drag([c(0, '0'), c(2, '1')]);
      R.chk.snapBlock = count() === 6 && CS().payload().cols === 2;
      // (2026-12-16, headsel) its columns by their headings: the new values, with the headings
      var hh = t.tHead.querySelectorAll('th');
      await drag([hh[2], hh[3]]);
      var pc = copyEvent();
      R.chk.snapCols = count() === 6 && pc.prevented && pc.text === 'AMT\tNAME\r\n10\tAnn\r\n20\tBo\r\n30\tCy';
      R.info = { stats: CS().stats(), copy: p && p.text, cols: pc.text };
    },
    // A real breakdown: a plain click on a pivot value cell opens it in an infobox.
    pdrill: async function () {
      // the Grand Total cell: every source row (a single cell holds only a few here)
      await click(document.querySelector('#pivotResultTable tfoot td[data-grand-total]'));
      var ok = await until(function () { return document.querySelector('.infobox-overlay table.infobox-drill-table tbody tr'); }, 8000);
      R.chk.saneDrillOpen = !!ok;
      if (!ok) return;
      var dt = document.querySelector('.infobox-overlay table.infobox-drill-table'), ov = dt.closest('.infobox-overlay');
      var heads = Array.prototype.map.call(dt.tHead.rows[0].cells, function (th) { return th.textContent.replace(/[▲▼]/g, '').trim(); });
      var amt = heads.indexOf('V_AMOUNT'), nm = heads.indexOf('V_NAME');
      var d = function (r, ci) { return dt.tBodies[0].rows[r].cells[ci]; };
      R.chk.saneDrillCols = heads[0] === '#' && amt > 0 && dt.tBodies[0].rows.length >= 3;
      R.chk.drillTabStop = dt.getAttribute('tabindex') === '0';
      await drag([d(0, amt), d(1, amt), d(2, amt)]);
      var want = num(txt(d(0, amt))) + num(txt(d(1, amt))) + num(txt(d(2, amt)));
      R.chk.drillSum = count() === 3 && Math.abs(CS().stats().raw.sum - want) < 1e-6;
      var s = seg(), sr = s && s.getBoundingClientRect();
      var hit = sr ? document.elementFromPoint(sr.left + sr.width / 2, sr.top + sr.height / 2) : null;
      R.chk.drillReadoutOnTop = !!s && s.parentNode === document.body && s.classList.contains('pnb-csel-float-top') && !!hit && s.contains(hit) &&
        (+getComputedStyle(s).zIndex) > (+getComputedStyle(ov).zIndex);
      // the '#' column stays out
      await drag([d(0, 0), d(1, amt)]);
      R.chk.drillHashOut = count() === 0;
      await drag([d(0, 1), d(1, amt)]);
      R.chk.drillNoHashInBlock = count() === 2 * amt && painted().every(function (td) { return td.cellIndex > 0; });
      // Esc clears the block and leaves the dialog open
      key('Escape');
      R.chk.escKeepsDialog = count() === 0 && document.body.contains(ov) && getComputedStyle(ov).display !== 'none';
      // the keyboard in a breakdown
      var a = d(0, amt); mouse('mousedown', a); mouse('mouseup', a); a.focus();
      key('ArrowDown');
      R.chk.drillArrow = document.activeElement === d(1, amt);
      key('Home', { ctrl: true });
      R.chk.drillCtrlHomeSkipsHash = document.activeElement === d(0, 1);
      d(1, amt).focus(); mouse('mousedown', d(1, amt)); mouse('mouseup', d(1, amt)); d(1, amt).focus();
      blurAll(); key('Tab'); dt.focus();
      R.chk.drillTabInto = document.activeElement === d(1, amt);
      R.info = { heads: heads, want: want, z: [s && getComputedStyle(s).zIndex, getComputedStyle(ov).zIndex] };
    },
    gprobe: async function () { probe('#groupedResultsContainer'); },
    gnprobe: async function () { probe('#groupedResultsContainer'); },
    pprobe: async function () { probe('#pivot-output-container'); },
    pfprobe: async function () { probe('#pivot-output-container'); },
    // The module is there, the readout is not, and the number reader / stats.
    boot: async function () {
      var cs = CS();
      R.chk.api = !!cs;
      R.chk.noReadout = !segShown();
      if (!cs) return;
      var P = cs._parse, st = cs._stats;
      function v(s) { var p = P(s); return p ? p.v : null; }
      var cases = {
        money: v('$1,234.50') === 1234.5 && P('$1,234.50').cur && P('$1,234.50').dec === 2,
        parens: v('(1,234)') === -1234,
        negDollar: v('-$5') === -5 && v('$-5') === -5,
        pct: v('12%') === 12 && P('12%').pct,
        lead0: P('00123') === null && v('0.5') === 0.5 && v('0') === 0,
        text: P('ID-1001') === null && P('1/2/2023') === null && P('1,23') === null && P('') === null && P('-') === null && P('$') === null && P('abc') === null,
        year: v('2023') === 2023,
        nbsp: v(' 1,000 ') === 1000
      };
      Object.keys(cases).forEach(function (k) { R.chk['parse_' + k] = cases[k] === true; });
      var a = st(['$1.00', '$2.50', 'x', '', '  ']);
      R.chk.statsMoney = a.count === 3 && a.numbers === 2 && a.sum === '$3.50' && a.avg === '$1.75' && a.min === '$1.00' && a.max === '$2.50';
      var b = st(['1', '2']);
      R.chk.statsAvgDec = b.sum === '3' && b.avg === '1.5' && st(['1', '2', '2']).avg === '1.67';
      var c = st(['$1.00', '2']);
      R.chk.statsMixedNoDollar = c.sum === '3.00';
      var d = st(['a', 'b']);
      R.chk.statsTextOnly = d.count === 2 && d.sum === undefined;
      var e = st(['0.1', '0.2']);
      R.chk.statsFloat = e.sum === '0.3';
      var f = st(['$-0.004', '$0.004']);
      R.chk.statsNoNegZero = f.sum === '$0.000';
      R.info = { a: a, b: b, c: c, d: d, e: e, f: f };
    },

    // A drag down one money column, then a 2 x 2 block with a text column.
    drag: async function () {
      var a = cell(0, 'V_AMOUNT'), b = cell(1, 'V_AMOUNT'), c = cell(2, 'V_AMOUNT');
      await drag([a, b, c]);
      var cents = [a, b, c].map(function (x) { return money(txt(x)); });
      var sum = cents[0] + cents[1] + cents[2];
      R.chk.count3 = count() === 3;
      R.chk.painted3 = painted().length === 3 && painted().indexOf(a) >= 0 && painted().indexOf(c) >= 0;
      R.chk.readout = segShown();
      R.chk.inBar = !!(seg() && seg().parentNode && seg().parentNode.id === 'pnbStatusBar' && seg().nextElementSibling && seg().nextElementSibling.id === 'sbUserSeg');
      R.chk.sum = val('sum') === fmtCents(sum);
      R.chk.countVal = val('count') === '3';
      R.chk.min = val('min') === fmtCents(Math.min.apply(null, cents));
      R.chk.max = val('max') === fmtCents(Math.max.apply(null, cents));
      R.chk.avg = val('avg') === fmtCents(Math.round(sum / 3));
      // the outline: top + sides on the first, sides only in the middle, bottom + sides on the last
      function edges(td) { return ['t', 'b', 'l', 'r'].filter(function (k) { return td.classList.contains('pnb-csel-' + k); }).join(''); }
      R.chk.outline = edges(a) === 'tlr' && edges(b) === 'lr' && edges(c) === 'blr';
      R.info.edges = [edges(a), edges(b), edges(c)];
      R.chk.dragClassOff = !document.body.classList.contains('pnb-csel-drag');
      R.chk.noNativeSel = window.getSelection().isCollapsed;
      R.info.first = { sum: val('sum'), want: fmtCents(sum), avg: val('avg'), cents: cents };
      // a new plain drag replaces it: V_NAME row 0 -> V_AMOUNT row 1 = 4 cells, 2 numbers
      var n0 = cell(0, 'V_NAME'), a1 = cell(1, 'V_AMOUNT');
      await drag([n0, cell(0, 'V_AMOUNT'), a1]);
      R.chk.block4 = count() === 4 && painted().length === 4;
      R.chk.textCounted = val('count') === '4' && val('sum') === fmtCents(cents[0] + cents[1]);
      R.chk.oldGone = painted().indexOf(c) < 0;
      R.info.second = { count: count(), sum: val('sum'), cnt: val('count') };
    },

    // A drag that never leaves its cell is the browser's text selection.
    inside: async function () {
      var a = cell(3, 'V_NAME');
      mouse('mousedown', a);
      var rg = document.createRange(); rg.selectNodeContents(a);
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(rg);
      mouse('mousemove', a); mouse('mousemove', a);
      mouse('mouseup', a); mouse('click', a);
      await sleep(10);
      R.chk.noBlock = count() === 0 && painted().length === 0 && !segShown();
      R.chk.textSelKept = !window.getSelection().isCollapsed;
      // and the '#' column never starts one
      window.getSelection().removeAllRanges();
      await drag([hashCell(0), cell(0, 'V_ID'), cell(1, 'V_ID')]);
      R.chk.hashIgnored = count() === 0;
      // a press on a link inside a cell is the link's
      var ln = cell(0, 'V_LINK').querySelector('a');
      mouse('mousedown', ln); mouse('mousemove', cell(1, 'V_LINK')); mouse('mouseup', cell(1, 'V_LINK'));
      R.chk.linkIgnored = count() === 0;
      R.info = { count: count(), hasLink: !!ln };
    },

    // Click-to-filter keeps the plain click and loses every selection gesture.
    filter: async function () {
      document.body.classList.add('pnb-click-filter');
      await click(cell(0, 'V_STATUS'));
      R.chk.sanePlainFilters = $('#tableSearch').val() !== '';
      R.info.plain = $('#tableSearch').val();
      await clearSearch();
      // a drag that goes out and comes back to its first cell: the click lands on that cell
      var a = cell(0, 'V_STATUS'), b = cell(1, 'V_STATUS');
      mouse('mousedown', a); mouse('mousemove', b); mouse('mousemove', a); mouse('mouseup', a); mouse('click', a);
      await sleep(30);
      R.chk.dragNoFilter = $('#tableSearch').val() === '' && count() === 1;
      if ($('#tableSearch').val() !== '') await clearSearch();   // (a mutant filtered: carry on)
      // Shift+click from an anchor set with the filter off
      document.body.classList.remove('pnb-click-filter');
      await click(cell(0, 'V_NAME'));
      document.body.classList.add('pnb-click-filter');
      await click(cell(2, 'V_STATUS'), { shift: true });
      R.chk.shiftNoFilter = $('#tableSearch').val() === '';
      R.chk.shiftRect = count() === 3 * (cols().indexOf('V_STATUS') - cols().indexOf('V_NAME') + 1);
      if ($('#tableSearch').val() !== '') await clearSearch();
      // Ctrl+click one more cell
      await click(cell(5, 'V_ID'), { ctrl: true });
      R.chk.ctrlNoFilter = $('#tableSearch').val() === '';
      R.chk.ctrlAdds = count() === 3 * (cols().indexOf('V_STATUS') - cols().indexOf('V_NAME') + 1) + 1;
      if ($('#tableSearch').val() !== '') await clearSearch();
      // Ctrl on a link is the link's (open in a new tab)
      var n = count();
      mouse('mousedown', cell(6, 'V_LINK').querySelector('a'), { ctrl: true });
      R.chk.ctrlLinkIgnored = count() === n;
      // a plain click afterwards filters again (nothing left swallowing clicks)
      await sleep(20);
      await click(cell(4, 'V_STATUS'));
      R.chk.plainAfterFilters = $('#tableSearch').val() !== '';
      R.info.after = { search: $('#tableSearch').val(), count: count() };
    },

    // Shift+click and Shift+Ctrl+click
    shift: async function () {
      await click(cell(1, 'V_NAME'));
      await click(cell(3, 'V_DATE'), { shift: true });
      R.chk.rect9 = count() === 9 && painted().length === 9;
      var had9 = count();
      await click(cell(5, 'V_ID'));
      R.chk.plainClears = had9 === 9 && count() === 0;
      await click(cell(8, 'V_AMOUNT'), { shift: true });
      R.chk.fromNewAnchor = count() === 4 * 3;
      await click(cell(10, 'V_ID'), { ctrl: true });          // one more cell, and the new anchor
      R.chk.ctrlAnchors = count() === 12 + 1;
      await click(cell(11, 'V_ID'), { shift: true, ctrl: true });   // + the block 10..11 (10 already in)
      R.chk.shiftCtrlAdds = count() === 12 + 2;
      // Esc clears
      var hadEsc = count();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      R.chk.escClears = hadEsc === 14 && count() === 0 && painted().length === 0 && !segShown();
      R.info = { count: count() };
    },

    // A hidden column between two shown ones is skipped.
    hidcol: async function () {
      await drag([cell(0, 'V_NAME'), cell(1, 'V_DATE')]);
      var p = CS() && CS().payload();
      R.chk.skipHiddenCol = count() === 4 && !!p && p.cols === 2;
      R.chk.noHiddenTint = !document.querySelector('#resultsTable td.pnb-csel[style*="display: none"]');
      R.info = { count: count(), cols: p && p.cols };
    },

    // Rows a search hides are skipped; a change to the rows clears; a benign one does not.
    search: async function () {
      search('Open');
      await until(function () { return T().querySelector('tbody tr.search-hidden'); }, 15000); await sleep(300); await frames(2);
      var rows = shownRows();
      R.chk.saneSearched = rows.length > 5 && rows.length < 200;
      // the shown rows 0..4 sit among hidden ones
      var a = cell(0, 'V_AMOUNT'), e = cell(4, 'V_AMOUNT');
      var gapRows = Array.prototype.indexOf.call(T().tBodies[0].rows, e.parentNode) - Array.prototype.indexOf.call(T().tBodies[0].rows, a.parentNode) + 1;
      await drag([a, cell(2, 'V_AMOUNT'), e]);
      R.chk.skipHiddenRows = count() === 5 && painted().every(function (td) { return !td.parentNode.classList.contains('search-hidden'); });
      R.info.gapRows = gapRows;
      // a class that leaves the display alone (a journal badge) and a cell style (a format pass)
      a.parentNode.classList.add('zz-benign'); a.style.color = 'rgb(1, 2, 3)';
      await sleep(30);
      R.chk.keepOnBenign = count() === 5;
      // the search changes: cleared
      var hadS = count();
      search('Closed');
      await until(function () { return count() === 0; }, 5000);
      R.chk.clearOnSearch = hadS === 5 && count() === 0 && painted().length === 0 && !segShown();
      await clearSearch();
      // a row moved (a sort): cleared
      await drag([cell(0, 'V_AMOUNT'), cell(1, 'V_AMOUNT')]);
      var had = count();
      var tb = T().tBodies[0]; tb.appendChild(tb.rows[0]);
      await sleep(30);
      R.chk.clearOnRowMove = had === 2 && count() === 0;
      // a column hidden: cleared
      await drag([cell(0, 'V_AMOUNT'), cell(1, 'V_AMOUNT')]);
      had = count();
      var th = document.querySelector('#tableHeader th[data-colname="V_DATE"]'); th.style.display = 'none';
      await sleep(30);
      R.chk.clearOnColHide = had === 2 && count() === 0;
      th.style.display = '';
      R.info.had = had;
    },

    // Ctrl+C: tab-separated text + an HTML table, the formula guard, leading zeros.
    copy: async function () {
      var names = cols();
      var i0 = names.indexOf('V_NAME'), i1 = names.indexOf('V_STATUS');
      // fixture rows 1 and 2 are the first two shown rows? find them by content
      var rF = rowWith('V_STATUS', '=SUM(A1)'), rZ = rowWith('V_NAME', '00123');
      R.info.rows = [rF, rZ];
      await drag([cell(rF, 'V_NAME'), cell(rZ, 'V_STATUS')]);
      var c = copyEvent();
      var lines = c.text.split('\r\n');
      R.chk.prevented = c.prevented;
      R.chk.twoLines = lines.length === 2;
      R.chk.fiveCols = lines.every(function (l) { return l.split('\t').length === i1 - i0 + 1; });
      var first = lines[0].split('\t'), second = (lines[1] || '').split('\t');
      R.chk.formulaGuard = first[first.length - 1] === "'=SUM(A1)";
      R.chk.leadZero = second[0] === '00123';
      R.chk.amountText = first[1] === txt(cell(rF, 'V_AMOUNT'));
      R.chk.htmlTable = /^<table>/.test(c.html) && (c.html.match(/<tr>/g) || []).length === 2;
      R.chk.htmlTextFmt = (c.html.match(/mso-number-format/g) || []).length === 2;
      R.info.text = c.text.slice(0, 300); R.info.html = c.html.slice(0, 300);
      // the user's own text selection wins
      var rg = document.createRange(); rg.selectNodeContents(cell(rF, 'V_NAME'));
      window.getSelection().removeAllRanges(); window.getSelection().addRange(rg);
      R.chk.nativeWins = !copyEvent().prevented;
      window.getSelection().removeAllRanges();
      // focus in a text box: not ours
      $('#tableSearch').trigger('focus');
      R.chk.inputWins = !copyEvent().prevented;
      $('#tableSearch').trigger('blur');
      // no selection: not ours
      CS().clear();
      R.chk.noSelNoCopy = !copyEvent().prevented;
      // two blocks: their bounding box, the cells between empty
      await click(cell(0, 'V_ID'));
      await click(cell(0, 'V_ID'), { ctrl: true });
      await click(cell(2, 'V_DATE'), { ctrl: true });
      var p = CS().payload(), ls = p.text.split('\r\n');
      R.chk.bbox = p.rows === 3 && p.cols === names.indexOf('V_DATE') - names.indexOf('V_ID') + 1 && ls[1].replace(/\t/g, '') === '' && ls[0].split('\t')[0] === txt(cell(0, 'V_ID'));
      R.info.bbox = p.text;
      // a readout value copies itself, and pressing it keeps the selection
      await drag([cell(0, 'V_AMOUNT'), cell(1, 'V_AMOUNT')]);
      var btn = seg().querySelector('.pnb-csel-v[data-k="sum"]');
      mouse('mousedown', btn); mouse('mouseup', btn); btn.click();
      await sleep(30);
      R.chk.readoutKeeps = count() === 2;
      R.chk.valueCopy = window.__clip[window.__clip.length - 1] === btn.textContent;
    },

    // No status bar drawn (an embedded report): a floating readout.
    float: async function () {
      document.getElementById('pnbStatusBar').style.display = 'none';
      await drag([cell(0, 'V_AMOUNT'), cell(1, 'V_AMOUNT')]);
      var s = seg();
      R.chk.floats = !!(s && s.parentNode === document.body && s.classList.contains('pnb-csel-float') && segShown());
      R.chk.floatSum = !!val('sum');
    },

    // (2026-11-24, cselmenu) Median / Distinct / Numbers; Ctrl+Space and Shift+Space from the active cell; "on screen only"
    // when a column's selection leaves rows off screen; the status bar's pick of figures (Show in the status bar)
    lines: async function () {
      var S = CS();
      var st = S._stats(['1', '2', '3', '10', 'x', 'x', ''], null), st2 = S._stats(['5', '1', '3'], null);
      R.info.st = [st.median, st2.median, st.distinct];
      R.chk.statMedianEven = st.median === '2.5' && st2.median === '3';
      R.chk.statDistinct = st.distinct === 5 && st.numbers === 4 && st.count === 6;
      // Ctrl+Space: the active cell's column, its rows on screen; Shift+Space: its row
      try { localStorage.removeItem('penumbra_cellsel_stats'); } catch (e0) { }
      S.clear();
      var td = cell(2, 'V_AMOUNT');
      S.activate(td); await frames(2);
      key(' ', { ctrl: true }); await sleep(80);
      var wantCol = shownRows().filter(function (tr) { return !!tr.querySelector('td[data-column="' + colId('V_AMOUNT') + '"]'); }).length;
      R.info.col = { count: count(), want: wantCol, active: S.active() === td };
      R.chk.ctrlSpaceColumn = wantCol > 3 && count() === wantCol && S.active() === td && segShown();
      key(' ', { shift: true }); await sleep(80);
      var wantRow = Array.prototype.filter.call(td.parentNode.cells, function (c) { return c.getAttribute('data-column') !== '#' && c.style.display !== 'none' && c.getClientRects().length > 0; }).length;
      R.info.row = { count: count(), want: wantRow };
      R.chk.shiftSpaceRow = wantRow > 2 && count() === wantRow && S.active() === td;
      R.chk.noPageNoteRow = !(seg() && seg().querySelector('.pnb-csel-page'));
      S.clear();
      // rows off screen (as a page's): a column's selection says so; two cells do not
      // (the harness draws 200 of its rows: the rest are off screen already) - the count before, then 5 more hidden
      S.selectColumn(cell(0, 'V_AMOUNT')); await sleep(50);
      var off0 = S.offScreen(), n0 = off0 ? off0.n : 0;
      S.clear();
      var rs = shownRows(), hid = rs.slice(8, 13);
      hid.forEach(function (tr) { tr.style.display = 'none'; });
      await sleep(50);
      S.selectColumn(cell(0, 'V_AMOUNT')); await sleep(80);
      var pg = seg() && seg().querySelector('.pnb-csel-page');
      var want = (n0 + 5).toLocaleString('en-US');
      R.info.page = { text: pg && pg.textContent, title: pg && pg.getAttribute('title'), off: S.offScreen(), n0: n0 };
      R.chk.pageNote = !!pg && /^(on screen|this page) only$/.test(pg.textContent) && (pg.getAttribute('title') || '').indexOf(want + ' more rows are not on screen') === 0
        && !!S.offScreen() && S.offScreen().n === n0 + 5;
      S.clear();
      await drag([cell(0, 'V_AMOUNT'), cell(1, 'V_AMOUNT')]); await sleep(50);
      R.chk.noPageNotePart = segShown() && !seg().querySelector('.pnb-csel-page');
      S.clear();
      hid.forEach(function (tr) { tr.style.display = ''; });
      await sleep(50);
      // the status bar's pick: Median on (an extra), then off; the last figure cannot go
      await drag([cell(0, 'V_AMOUNT'), cell(1, 'V_AMOUNT'), cell(2, 'V_AMOUNT')]); await sleep(50);
      var before = !seg().querySelector('.pnb-csel-median');
      S.toggleStat('median'); await sleep(30);
      var md = seg().querySelector('.pnb-csel-median');
      R.chk.pickMedian = before && !!md && md.classList.contains('pnb-csel-extra') && JSON.parse(localStorage.getItem('penumbra_cellsel_stats') || '[]').indexOf('median') >= 0;
      var figs = S.figures().map(function (f) { return f.k; });
      R.info.figs = figs;
      R.chk.figuresAll = ['sum', 'avg', 'count', 'min', 'max', 'median', 'distinct', 'numbers'].every(function (k) { return figs.indexOf(k) >= 0; });
      ['sum', 'avg', 'count', 'min', 'max', 'median'].forEach(function (k) { S.toggleStat(k); });
      var left = JSON.parse(localStorage.getItem('penumbra_cellsel_stats') || '[]');
      R.info.left = left;
      R.chk.pickLastStays = left.length === 1 && left[0] === 'median' && !!seg().querySelector('.pnb-csel-median');
      try { localStorage.removeItem('penumbra_cellsel_stats'); } catch (e1) { }
      S.clear();
    },
    // (2026-11-24, cselsweep) the bug sweep's fixes: a % cell's stored value x 100, pivot labels no numbers, money
    // averages in cents, Hide Empty Columns (its stylesheet) skipped by the arrows and the copy and clearing a selection,
    // Esc in a box keeps the selection, the cell last clicked kept for Quick actions, a line selected takes the focus,
    // a drag inside one cell redoes nothing, Excel text / line breaks in the copy, Ctrl+A by its key code, the tip a
    // segment only while it shows, no divider before the profile cell with nothing between
    sweep: async function () {
      var S = CS();
      S.clear();
      function fakeTd(attrs) { var t = document.createElement('td'); for (var k in attrs) t.setAttribute(k, attrs[k]); return t; }
      var pst = S._stats(['0%', '0%'], [fakeTd({ 'data-pnb-raw': '0.004' }), fakeTd({ 'data-pnb-raw': '0.004' })]);
      R.info.pct = pst.raw;
      R.chk.pctTimes100 = !!pst.raw && Math.abs(pst.raw.sum - 0.8) < 1e-9;
      // (2026-12-17, hssweep) ...a value kept as the report wrote it, money or a percentage, is a value too
      var mst = S._stats(['$19,446', '$62,810', '($51)'], [fakeTd({ 'data-pnb-raw': '$19,445.61' }), fakeTd({ 'data-pnb-raw': '$62,809.98' }), fakeTd({ 'data-pnb-raw': '($51.40)' })]);
      var wst = S._stats(['0%', '13%'], [fakeTd({ 'data-pnb-raw': '0.004%' }), fakeTd({ 'data-pnb-raw': '12.5%' })]);
      R.info.kept = [mst.raw, mst.sum, wst.raw];
      R.chk.keptMoney = !!mst.raw && Math.abs(mst.raw.sum - 82204.19) < 1e-6 && mst.sum === '$82,204';
      R.chk.keptPercent = !!wst.raw && Math.abs(wst.raw.sum - 12.504) < 1e-9;
      var lst = S._stats(['2024', '5'], [fakeTd({ 'data-row-field': '0' }), fakeTd({})]);
      R.info.lab = [lst.count, lst.numbers, lst.sum];
      R.chk.pivotLabelNotNumber = lst.count === 2 && lst.numbers === 1 && lst.sum === '5';
      var cst = S._stats(['$10', '$11'], null);
      R.info.cents = [cst.avg, cst.median];
      R.chk.avgCents = cst.avg === '$10.50' && cst.median === '$10.50';
      // Hide Empty Columns
      var ths = Array.prototype.filter.call(document.querySelectorAll('#tableHeader th[data-column]'), function (th) {
        return /^\d+$/.test(th.getAttribute('data-column')) && th.style.display !== 'none' && th.getClientRects().length; });
      var A = ths[0].getAttribute('data-column'), B = ths[1].getAttribute('data-column'), Cc = ths[2].getAttribute('data-column');
      function cid(r, id) { var tr = shownRows()[r]; return tr ? tr.querySelector('td[data-column="' + id + '"]') : null; }
      var st = document.createElement('style');
      st.textContent = 'table[data-pnb-na~="' + B + '"] > * > tr > [data-column="' + B + '"] { display: none !important; }';
      document.head.appendChild(st);
      await drag([cid(1, A), cid(2, Cc)]); await sleep(50);
      var before = count();
      T().setAttribute('data-pnb-na', B); await sleep(80);
      R.info.na = { cols: [A, B, Cc], before: before, after: count() };
      R.chk.naClears = before === 6 && count() === 0;
      S.activate(cid(2, A)); await frames(2);
      key('ArrowRight'); await sleep(50);
      R.info.naStep = { active: S.active() && S.active().getAttribute('data-column'), want: Cc, focus: document.activeElement === S.active() };
      R.chk.naArrowSkips = !!S.active() && S.active() === cid(2, Cc) && document.activeElement === S.active();
      S.clear();
      await drag([cid(1, A), cid(2, Cc)]); await sleep(50);
      var pl = S.payload();
      R.info.naCopy = pl && { cols: pl.cols, cells: pl.cells, count: count() };
      R.chk.naCopySkips = !!pl && pl.cols === 2 && pl.cells === 4 && count() === 4;
      S.clear();
      T().removeAttribute('data-pnb-na'); st.remove(); await sleep(50);
      // Esc typed in a box is the box's; on the page it clears
      await drag([cid(0, A), cid(1, A)]); await sleep(30);
      var inp = document.createElement('input'); document.body.appendChild(inp); inp.focus();
      key('Escape'); await sleep(30);
      R.info.esc = { inBox: count() };
      R.chk.escInputKeeps = count() === 2;
      inp.blur(); inp.remove(); blurAll();
      key('Escape'); await sleep(30);
      R.chk.escBodyClears = count() === 0;
      // a press elsewhere drops the active cell; recent() keeps it (Quick actions' rows); a line selected takes the focus
      var rc = cid(3, A);
      S.activate(rc); await frames(1);
      mouse('mousedown', document.body); mouse('mouseup', document.body);
      R.info.recent = { active: !!S.active(), recent: !!(S.recent && S.recent() === rc) };
      R.chk.recentKept = !S.active() && !!S.recent && S.recent() === rc;
      blurAll();
      var nrow = S.selectRow(S.recent ? S.recent() : null); await sleep(30);
      R.info.lineFocus = { n: nrow, focus: document.activeElement === rc };
      R.chk.lineFocuses = nrow > 2 && document.activeElement === rc;
      S.clear();
      // a drag still inside the same cell: nothing redone (no attribute writes, the readout's nodes kept)
      var a0 = cid(0, A), a1 = cid(1, A);
      mouse('mousedown', a0); mouse('mousemove', a0); mouse('mousemove', a1);
      var n1 = seg() && seg().firstChild, recs = 0, mo = new MutationObserver(function (l) { recs += l.length; });
      mo.observe(T(), { attributes: true, subtree: true });
      mouse('mousemove', a1); mouse('mousemove', a1);
      await sleep(0);
      mo.disconnect();
      var same = !!n1 && seg().firstChild === n1;
      mouse('mouseup', a1); mouse('click', common(a0, a1)); await sleep(20);
      R.info.dragSame = { recs: recs, same: same, count: count() };
      R.chk.dragSameNoRewrite = same && recs === 0 && count() === 2;
      S.clear();
      // the copy for Excel: 1E5 kept text, a line break kept in its cell
      var c0 = cid(5, A), c1 = cid(6, A), h0 = c0.innerHTML, h1 = c1.innerHTML;
      c0.textContent = '1E5'; c1.innerHTML = 'line one<br>line two';
      await drag([c0, c1]); await sleep(30);
      var ph = S.payload();
      R.info.xl = ph && ph.html.slice(0, 400);
      R.chk.copySciText = !!ph && ph.html.indexOf("mso-number-format:'\\@'\">1E5<") >= 0;
      R.chk.copyBrSameCell = !!ph && ph.html.indexOf('line one<br style="mso-data-placement:same-cell">line two') >= 0;
      S.clear(); c0.innerHTML = h0; c1.innerHTML = h1; await sleep(30);
      // Ctrl+A by its key code (another keyboard layout's letter)
      S.activate(cid(0, A)); await frames(1);
      var ev = new KeyboardEvent('keydown', { key: '\u0444', code: 'KeyA', ctrlKey: true, bubbles: true, cancelable: true });
      document.activeElement.dispatchEvent(ev); await sleep(30);
      R.info.ctrlA = { count: count(), prevented: ev.defaultPrevented };
      R.chk.ctrlAByCode = count() > 10 && ev.defaultPrevented;
      S.clear();
      // the tip: a segment (a divider) only while it shows; nothing shown between the spring and the profile cell: no divider
      var H = S._hint; H.reset(); await sleep(350); await frames(3);
      var he = H.el();
      var shownSeg = !!he && !he.hidden && he.classList.contains('sb-seg');
      await drag([cid(0, A), cid(1, A)]); await sleep(350);
      var hidNoSeg = !!he && he.hidden && !he.classList.contains('sb-seg');
      R.info.hintSeg = { shownSeg: shownSeg, hidNoSeg: hidNoSeg };
      R.chk.hintSegOnlyShown = shownSeg && hidNoSeg;
      S.clear(); await sleep(350); await frames(2);
      if (he) { he.hidden = true; he.classList.remove('sb-seg'); }
      var spr = document.createElement('div'); spr.className = 'sb-spring'; var cs0 = document.getElementById('sbColsSeg');
      if (cs0) { cs0.parentNode.insertBefore(spr, cs0.nextSibling); }   // the app's bar has one (the harness's does not)
      // both orders the two can take: the readout alone between the spring and the profile cell (the tip taken out),
      // then the tip (hidden, no sb-seg) before the readout
      var u = document.getElementById('sbUserSeg'), ro = seg();
      function noDiv() { var d = getComputedStyle(u, '::before'); return d.display === 'none' || d.content === 'none' || d.content === 'normal'; }
      var hp = he && he.parentNode, hn = he && he.nextSibling;
      if (he && hp) { hp.removeChild(he); }
      if (ro) { u.parentNode.insertBefore(ro, u); }
      var d1 = noDiv();
      if (he && ro) { ro.parentNode.insertBefore(he, ro); }
      var d2 = noDiv();
      if (he && hp) { hp.insertBefore(he, hn && hn.parentNode === hp ? hn : u); }
      R.info.divider = { readoutAlone: d1, tipThenReadout: d2, ro: !!ro, he: !!he };
      R.chk.noIdleDivider = !!u && !!ro && d1 && d2;
      spr.remove();
      H.reset();
    },
    // (2026-11-24, cselhint) the idle hint where the readout will show ("Drag across cells for Sum, Average, Count"):
    // shown with no readout, hidden while it shows, back when it clears, counted once per selection, retired after
    // three, the x hides it for good, none without the bar or without a number on screen, fewer words when short
    hint: async function () {
      var H = CS()._hint, sb = document.getElementById('pnbStatusBar');
      function el() { return document.getElementById('pnbCellSelHint'); }
      function hShown() { var h = el(); return !!(h && !h.hidden && h.getClientRects().length && !h.classList.contains('pnb-csel-hint-clip')); }
      async function settle() { await sleep(350); await frames(3); }
      CS().clear(); H.reset(); await settle();
      var h0 = el();
      R.info.start = { has: !!h0, cls: h0 && h0.className, text: h0 && h0.textContent, next: h0 && h0.nextElementSibling && h0.nextElementSibling.id };
      R.chk.hintShown = hShown() && /Drag across cells for Sum, Average, Count/.test(h0.textContent) && h0.parentNode === sb &&
        !!h0.nextElementSibling && h0.nextElementSibling.id === 'sbUserSeg';
      await drag([cell(0, 'V_AMOUNT'), cell(1, 'V_AMOUNT')]); await settle();
      R.chk.hintHidesOnReadout = segShown() && !hShown();
      R.chk.hintCounts = H.state().n === 1;
      var c3 = cell(3, 'V_AMOUNT');
      mouse('mousedown', c3, { ctrl: true }); mouse('mouseup', c3, { ctrl: true }); mouse('click', c3, { ctrl: true }); await settle();
      R.info.afterCtrl = { count: count(), state: H.state() };
      R.chk.hintOnce = count() === 3 && H.state().n === 1;
      CS().clear(); await settle();
      R.chk.hintBack = hShown() && !segShown();
      await drag([cell(0, 'V_AMOUNT'), cell(2, 'V_AMOUNT')]); await settle();
      CS().clear(); await settle();
      var twice = hShown() && H.state().n === 2;
      await drag([cell(1, 'V_AMOUNT'), cell(2, 'V_AMOUNT')]); await settle();
      CS().clear(); await settle();
      R.info.retire = { twice: twice, state: H.state(), el: !!el() };
      R.chk.hintRetires = twice && H.state().n === 3 && !el();
      // the x: gone for good
      H.reset(); await settle();
      var shownAgain = hShown();
      el().querySelector('.pnb-csel-hint-x').click(); await settle();
      R.chk.hintXOff = shownAgain && H.state().off === 1 && !el();
      // no bar drawn (an embedded report): none
      H.reset(); await settle();
      sb.style.display = 'none'; H.sync(); await settle();
      var noBar = !!el() && el().hidden;   // the module hid it (inside a hidden bar it would not show anyway)
      sb.style.display = ''; H.sync(); await settle();
      R.chk.hintNoBar = noBar && hShown();
      // short of room: fewer words, then the sign, then invisible - never wider than the room
      var rightWas = sb.style.right, seq = [], okRoom = true;
      for (var w = 2400; w >= 200; w -= 20) {
        sb.style.right = (window.innerWidth - w) + 'px';
        await frames(2); await sleep(20);
        for (var late = 0; late < 6 && !el().classList.contains('pnb-csel-hint-clip') && el().scrollWidth - el().clientWidth > 1; late++) { await frames(1); }   // (Firefox answers a frame or two later)
        var h = el(), t = h.querySelector('.pnb-csel-hint-t');
        var k = h.classList.contains('pnb-csel-hint-clip') ? 4 : h.classList.contains('pnb-csel-hint-sig-only') ? 3 :
          (t.textContent === 'Drag across cells for Sum, Average, Count' ? 0 : t.textContent === 'Drag cells to sum' ? 1 : t.textContent === 'Drag to sum' ? 2 : -1);
        if (k !== 4 && h.scrollWidth - h.clientWidth > 1) okRoom = false;
        if (!seq.length || seq[seq.length - 1][1] !== k) seq.push([w, k]);
      }
      sb.style.right = rightWas; await settle();
      R.info.fitSeq = seq;
      var ks = seq.map(function (x) { return x[1]; });
      R.chk.hintFitSteps = ks[0] === 0 && ks.indexOf(-1) < 0 && ks.every(function (k, i) { return !i || k > ks[i - 1]; }) && ks.length >= 3 && okRoom;
      R.chk.hintFitBack = hShown() && /Drag across cells for Sum, Average, Count/.test(el().textContent);
      // (2026-12-06, mackeys) its keys: a Mac's on a Mac (Select this column keeps Control), in the tip and in what its x says;
      // Windows' own before and after
      async function words() {   // the tip drawn anew: its title, then the toast its x shows
        H.reset(); await settle();
        var h = el(), b = h && h.querySelector('.pnb-csel-hint-btn'), t = (b && b.getAttribute('title')) || '', said = [], st0 = window.show_text;
        window.show_text = function (m) { said.push(String(m)); };
        try { if (h) h.querySelector('.pnb-csel-hint-x').click(); } finally { window.show_text = st0; }
        return [t, said.join(' ')];
      }
      function winWords(w) { return /Shift\+click extends it, Ctrl\+click adds cells\. /.test(w[0]) && /\(Ctrl\+Space\)/.test(w[0]) && /Ctrl\+C copies them/.test(w[0]) && /\(F1\)/.test(w[1]); }
      var win = await words(), mac, win2;
      Object.defineProperty(navigator, 'platform', { value: 'MacIntel', configurable: true });
      try { mac = await words(); } finally { delete navigator.platform; }
      win2 = await words();
      R.info.hintKeys = { win: win, mac: mac };
      R.chk.hintWin = winWords(win) && winWords(win2);
      R.chk.hintMac = /Shift\+click extends it, Cmd\+click adds cells\. /.test(mac[0]) && /\(Shift\+Space\)/.test(mac[0]) && /\(Control\+Space\)/.test(mac[0]) && /Cmd\+C copies them/.test(mac[0]) &&
        !/Ctrl/.test(mac[0]) && /\(fn\+F1\)/.test(mac[1]);
      H.reset(); await settle();
      // a table of text alone: no hint (nothing to sum)
      shownRows().slice(0, 10).forEach(function (tr) { Array.prototype.forEach.call(tr.cells, function (td) { if (td.getAttribute('data-column') !== '#') td.textContent = 'abc'; }); });
      H.sync(); await settle();
      R.chk.hintTextOnly = !hShown();
    },

    // 2026-10-12 csfit: a crowded bar gives way to the readout, one step at a
    // time (the muted "no nesting" chip - csfit2; Data, Load to icons; the profile
    // cell; Min + Max; Average). The
    // harness bar gets the real segments' shape, then is narrowed 10 px at a
    // time (a window resize does not move innerWidth here: the bar's own width, wider than the window at first: the harness readout + profile cell alone take 900 px).
    crowd: async function () {
      var FIT = ['pnb-csel-fit-nest', 'pnb-csel-fit-data', 'pnb-csel-fit-load', 'pnb-csel-fit-user', 'pnb-csel-fit-minmax', 'pnb-csel-fit-avg'];
      var sb = document.getElementById('pnbStatusBar'), user = document.getElementById('sbUserSeg');
      function segHtml(id, lab, v) {
        return '<div class="sb-seg sb-click" id="' + id + '"><svg class="sb-ico" viewBox="0 0 14 14"><circle cx="7" cy="7" r="6"/></svg>' +
          '<span class="sb-lab">' + lab + '</span><span class="sb-val">' + v + '</span><span class="sb-chip">+4 sources</span><span class="sb-caret">^</span></div>';
      }
      sb.insertAdjacentHTML('afterbegin', '<div class="sb-seg sb-lead"><span id="sbRows">1,234 rows (5,678 source transactions)</span></div>' +
        segHtml('sbDataSeg', 'Data', '2026-10-12 09:15 (imported 3 hours ago)') + segHtml('sbLoadSeg', 'Queried in', '1.24 s + 0.31 s render'));
      sb.insertBefore(Object.assign(document.createElement('div'), { className: 'sb-spring' }), user);
      user.innerHTML = '<span class="sb-ava">AB</span><span class="sb-uname">A Rather Long Display Name</span>';
      document.getElementById('sbColsSeg').insertAdjacentHTML('beforeend', '<span class="sb-chip sb-off" id="sbNested">no nesting</span>');
      var nested = document.getElementById('sbNested'), dataLab = document.querySelector('#sbDataSeg .sb-lab'), nestFirst = null;
      function setW(w) { sb.style.right = (window.innerWidth - w) + "px"; }
      // main.js collapses Data / Load itself on a bar resize (sb-collapse-*, off the
      // profile cell) - csfit2: while the readout shows the module lifts those, so
      // the "no nesting" chip really goes first; they come back when it clears
      var MAIN = ['sb-collapse-data', 'sb-collapse-load'], okMainLifted = true;
      function mainOn() { return MAIN.some(function (c) { return sb.classList.contains(c); }); }
      function on(i) { return sb.classList.contains(FIT[i]); }
      function n() { var k = 0; while (k < FIT.length && on(k)) k++; return k; }
      function prefix() { var k = n(); for (var i = k; i < FIT.length; i++) if (on(i)) return false; return true; }
      function shown(el) { return !!(el && el.getClientRects().length); }
      function item(k) { return seg() && seg().querySelector('.pnb-csel-' + k); }
      function short() {
        var right = sb.getBoundingClientRect().right;
        return Array.prototype.some.call(sb.children, function (c) { return c.getClientRects().length && c.getBoundingClientRect().right - right > 1; });
      }
      setW(2200);
      await drag([cell(0, 'V_AMOUNT'), cell(1, 'V_AMOUNT'), cell(2, 'V_AMOUNT')]);
      await frames(3);
      R.info.kids = Array.prototype.map.call(sb.children, function (c) { var b = c.getBoundingClientRect(); return (c.id || c.className) + ':' + Math.round(b.left) + '-' + Math.round(b.right); }).concat(['bar:' + Math.round(sb.getBoundingClientRect().right), 'iw:' + window.innerWidth, 'cls:' + sb.className]);
      R.chk.inBar = !!(seg() && seg().parentNode === sb && segShown());
      R.chk.wideNone = n() === 0 && prefix() && shown(user) && ['sum', 'avg', 'count', 'min', 'max'].every(function (k) { return shown(item(k)); });
      var rec = [], okPrefix = true, okMono = true, okRoom = true, okMin = true, okKeep = true, okUser = true, last = 0, lastFree = 0;
      for (var w = 2200; w >= 200; w -= 10) {
        setW(w);
        await frames(3);
        var k = n();
        if (!prefix()) okPrefix = false;
        if (mainOn()) okMainLifted = false;
        if (k < last) okMono = false;
        last = k;
        if (k < FIT.length && short()) okRoom = false;
        // minimal: one step fewer would not fit
        if (k > 0) {
          sb.classList.remove(FIT[k - 1]);
          if (!short()) okMin = false;
          sb.classList.add(FIT[k - 1]);
        }
        if (!shown(item('sum')) || !shown(item('count'))) okKeep = false;
        if (shown(user) !== (k < 4)) okUser = false;
        // the first step taken is the "no nesting" chip, Data still whole
        if (k >= 1 && nestFirst === null) nestFirst = !shown(nested) && shown(dataLab);
        if (k === 0) lastFree = w;
        if (!rec.length || rec[rec.length - 1].k !== k) rec.push({ w: w, k: k, cls: sb.className });
      }
      R.info.steps = rec;
      R.chk.prefixOrder = okPrefix;
      R.chk.monotonic = okMono;
      R.chk.allSteps = last === FIT.length && rec.length === FIT.length + 1;
      R.chk.noOverflowWithRoom = okRoom;
      R.chk.minimal = okMin;
      R.chk.sumCountStay = okKeep;
      R.chk.userAtStep4 = okUser;
      R.chk.nestFirst = nestFirst === true;
      R.chk.mainLifted = okMainLifted;
      R.chk.narrowSumCount = !shown(item('avg')) && !shown(item('min')) && !shown(item('max'));
      setW(2200);
      await frames(3);
      R.chk.growRestores = n() === 0 && shown(user) && shown(item('min')) && shown(item('avg'));
      // a segment growing (its text changed) re-fits; shrinking back un-fits
      setW(lastFree);
      await frames(3);
      var v = document.querySelector('#sbDataSeg .sb-val'), was = v.textContent, n0 = n();
      v.textContent = was + ' - and a much longer freshness note than before';
      await frames(4);
      var grown = n();
      v.textContent = was;
      await frames(4);
      R.info.content = { w: lastFree, n0: n0, grown: grown, back: n() };
      R.chk.refitOnContent = n0 === 0 && grown >= 1;
      R.chk.refitBack = n() === 0;
      // clearing the selection puts every step back
      setW(400);
      await frames(3);
      var before = n();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      R.chk.clearRestores = before >= 4 && count() === 0 && n() === 0 && FIT.every(function (c) { return !sb.classList.contains(c); }) && shown(user);
      // ... and hands back main.js's own Data / Load state: at 400 px the profile
      // cell overflows without them (with them too, here), so both are on again (no resize needed)
      R.info.handBack = sb.className;
      R.chk.handBack = MAIN.every(function (c) { return sb.classList.contains(c); });
      // and stays put once cleared: a resize with no readout adds nothing
      setW(300);
      await frames(3);
      R.chk.idleNoFit = FIT.every(function (c) { return !sb.classList.contains(c); }) && shown(user);
      // a real count ("3 nested") is never the step: it stays on a crowded bar
      nested.classList.remove('sb-off'); nested.textContent = '3 nested';
      await drag([cell(0, 'V_AMOUNT'), cell(1, 'V_AMOUNT'), cell(2, 'V_AMOUNT')]);
      await frames(3);
      R.info.nestCount = { cls: sb.className, shown: shown(nested) };
      R.chk.nestCountStays = segShown() && sb.classList.contains(FIT[0]) && shown(nested);
    },

    // &cellsel=off: the module stands down for the page.
    off: async function () {
      R.chk.saneOffNoApi = !CS();
    },

    // (2026-12-05, delhide) Delete - or Backspace, a Mac's delete key - with a whole column selected asks the column menu to
    // offer to hide it: Penumbra.colMenu.offerHide({ T, col, at }) (js/penumbra_colmenu.js is not loaded here: a stand-in
    // records the calls and answers as told; the colmenu suite's mdelhide runs the real one). The key is taken only when the
    // offer is made. Any other selection (a row, part of a column, a block, the whole table), a modified key, an IME's key or
    // a box being typed in: no call, the key left alone. Each "no call" check also asks that the selection was there.
    delhide: async function () {
      var S = CS(), stub = dhStub(), amt = colId('V_AMOUNT'), td = cell(2, 'V_AMOUNT');
      var nCol = shownRows().filter(function (tr) { return !!tr.querySelector('td[data-column="' + amt + '"]'); }).length;
      async function colSel(at) { S.clear(); S.activate(at || td); await frames(1); key(' ', { ctrl: true }); await sleep(60); return count(); }
      // Ctrl+Space, Delete: one call (this table, this column, the active cell) and the key taken
      var n1 = await colSel(), d1 = stub.del();
      R.info.del = { n: n1, want: nCol, calls: d1.n, col: d1.o && d1.o.col, prevented: d1.ev.defaultPrevented };
      R.chk.delCalls = nCol > 3 && n1 === nCol && d1.n === 1 && d1.o.T === T() && d1.o.col === amt && d1.o.at === td && d1.ev.defaultPrevented;
      // Backspace the same
      var n2 = await colSel(), d2 = stub.del('Backspace');
      R.chk.delBackspace = n2 === nCol && d2.n === 1 && !!d2.o && d2.o.col === amt && d2.ev.defaultPrevented;
      // no offer made (false): the key goes on, the selection stays
      stub.ret = false;
      var n3 = await colSel(), d3 = stub.del();
      stub.ret = true;
      R.chk.delFalseGoesOn = n3 === nCol && d3.n === 1 && !d3.ev.defaultPrevented && count() === nCol;
      // with Ctrl, Shift, Cmd or Alt; an IME's key: no call, nothing taken, the selection kept
      var n4 = await colSel();
      var mods = [{ ctrlKey: true }, { shiftKey: true }, { metaKey: true }, { altKey: true }].map(function (o) { var d = stub.del('Delete', o); return d.n === 0 && !d.ev.defaultPrevented; });
      R.info.mods = mods;
      R.chk.delModsIgnored = n4 === nCol && mods.every(Boolean) && count() === nCol;
      var n5 = await colSel(), d5 = stub.del('Delete', { isComposing: true });
      R.chk.delComposingIgnored = n5 === nCol && d5.n === 0 && !d5.ev.defaultPrevented && count() === nCol;
      // the active cell's row (Shift+Space): no call
      S.clear(); S.activate(td); await frames(1); key(' ', { shift: true }); await sleep(60);
      var wantRow = Array.prototype.filter.call(td.parentNode.cells, function (c) { return c.getAttribute('data-column') !== '#' && c.style.display !== 'none' && c.getClientRects().length > 0; }).length;
      var nr = count(), d6 = stub.del();
      R.chk.delRowIgnored = wantRow > 2 && nr === wantRow && d6.n === 0 && !d6.ev.defaultPrevented;
      // part of the column (three cells, Shift+Down twice): no call - a line is the whole column
      S.clear(); S.activate(td); await frames(1); key('ArrowDown', { shift: true }); key('ArrowDown', { shift: true }); await sleep(40);
      var np = count(), d7 = stub.del();
      R.info.part = { n: np, calls: d7.n };
      R.chk.delPartIgnored = np === 3 && d7.n === 0 && !d7.ev.defaultPrevented;
      // a block over two columns: no call
      S.clear(); S.activate(td); await frames(1); key('ArrowRight', { shift: true }); key('ArrowDown', { shift: true }); await sleep(40);
      var nb = count(), d8 = stub.del();
      R.chk.delBlockIgnored = nb === 4 && d8.n === 0 && !d8.ev.defaultPrevented;
      // the whole table (Ctrl+A): no call
      S.clear(); S.activate(td); await frames(1); key('a', { ctrl: true }); await sleep(60);
      var na = count(), d9 = stub.del();
      R.info.all = { n: na, calls: d9.n };
      R.chk.delAllIgnored = na > nCol && d9.n === 0 && !d9.ev.defaultPrevented;
      // the column selected, then a box being typed in: Delete there is the box's
      var n10 = await colSel();
      var inp = document.createElement('input'); document.body.appendChild(inp); inp.focus();
      var d10 = stub.del();
      R.chk.delInBoxIgnored = n10 === nCol && d10.n === 0 && !d10.ev.defaultPrevented && count() === nCol;
      inp.remove(); blurAll();
      // the heading's Select this column (selectFrom): a column line too
      S.clear();
      var th = document.querySelector('#tableHeader th[data-column="' + amt + '"]');
      var nh = S.selectFrom(th, 'col'); await sleep(60);
      var d11 = stub.del();
      R.info.heading = { n: nh, active: !!S.active(), calls: d11.n };
      R.chk.delFromHeading = nh === nCol && d11.n === 1 && !!d11.o && d11.o.col === amt && !!S.active() && d11.o.at === S.active();
      // no column menu: the key goes on, no error
      var n12 = await colSel();
      stub.off();
      var d12 = stub.del();
      R.chk.delNoMenuGoesOn = n12 === nCol && !d12.ev.defaultPrevented && count() === nCol;
      S.clear();
    },
    // ...in a grouped view: the call names the group's own table
    gdelhide: async function () {
      var S = CS(), stub = dhStub(), t0 = gtabs()[0], amt = colId('V_AMOUNT'), td = gcell(t0, 1, 'V_AMOUNT');
      S.clear(); S.activate(td); await frames(1); key(' ', { ctrl: true }); await sleep(60);
      var n = count(), d = stub.del();
      R.info.g = { n: n, calls: d.n, own: !!d.o && d.o.T === t0, prevented: d.ev.defaultPrevented };
      R.chk.gDelCalls = n > 1 && d.n === 1 && d.o.T === t0 && d.o.col === amt && d.o.at === td && d.ev.defaultPrevented;
      S.clear();
    },

    // ======================================================================
    // (2026-12-16, headsel) WHOLE COLUMNS FROM THEIR HEADINGS. A drag from one heading to another (or down onto a cell)
    // selects the columns between; a press that stays on its heading is still the sort; the copy takes every row.
    hdrag: async function () {
      var ids0 = firstIds(8), n = shownRows().length;
      await drag([hd('V_NAME'), hd('V_AMOUNT'), hd('V_DATE')]); await sleep(30);
      R.info.first = { count: count(), rows: n, hot: hot() };
      R.chk.hdSelects = n === 200 && count() === 600 && painted().every(function (td) { return inCols(td, ['V_NAME', 'V_AMOUNT', 'V_DATE']); }) && painted().length === 600;
      R.chk.hdNoSort = count() === 600 && firstIds(8) === ids0;
      R.chk.hdHeads = hot() === 'V_NAME,V_AMOUNT,V_DATE' && hd('V_NAME').classList.contains('pnb-csel-th-b');
      R.chk.hdTintSeen = /inset/.test(getComputedStyle(hd('V_AMOUNT')).boxShadow) && getComputedStyle(hd('V_AMOUNT')).boxShadow !== getComputedStyle(hd('V_STATUS')).boxShadow;
      // a heading that is the brand colour takes the tint that keeps its text readable: darker behind light text, lighter in Gruvbox
      var bc = document.body.className, shade = function (t) { document.body.className = bc + ' ' + t; var v = getComputedStyle(hd('V_AMOUNT')).boxShadow; document.body.className = bc; return v; };
      R.chk.hdBrandTint = ['dark-blue', 'midnight', 'wolfpack', 'wolfpack-dark', 'solarized-light', 'neon-pulse', 'amethyst'].every(function (t) { return shade('theme-' + t).indexOf('rgba(0, 0, 0, 0.25)') >= 0; }) &&
        shade('theme-gruvbox').indexOf('rgba(255, 255, 255, 0.35)') >= 0 && !/rgba\((0, 0, 0, 0\.25|255, 255, 255, 0\.35)\)/.test(shade('theme-ember'));
      // the sorted heading: its own fill (the white veil where that is the fill, nothing else) and the bar, over the dark themes' own !important rule
      var sorted = function (t) { hd('V_AMOUNT').classList.add('sorted'); var v = shade(t); hd('V_AMOUNT').classList.remove('sorted'); return v; };
      var bar = /0px -3px 0px 0px inset/, wide = /[^,(]*\([^()]*\) 0px 0px 0px \d{3,}(\.\d+)?px inset/, wash = function (v) { var m = wide.exec(v); return m ? m[0].replace(/ 0px 0px 0px .*$/, '').trim() : ''; };
      R.info.sorted = [sorted('theme-midnight is-dark'), sorted('theme-dark-blue is-dark'), sorted('theme-ember')];
      R.chk.hdSortedBar = R.info.sorted.every(function (v) { return bar.test(v); }) && wash(R.info.sorted[0]) === 'rgba(0, 0, 0, 0)' && wash(R.info.sorted[2]) === 'rgba(0, 0, 0, 0)' && wash(R.info.sorted[1]) === 'rgba(255, 255, 255, 0.2)';
      // on screen only: no rule of it outside @media screen (or High Contrast's)
      var out = []; Array.prototype.forEach.call(document.styleSheets, function (sh) { var L; try { L = sh.cssRules; } catch (e) { return; }
        (function walk(list, med) { Array.prototype.forEach.call(list, function (r) { if (r.selectorText) { if (/pnb-csel-th\b/.test(r.selectorText) && !/screen|forced-colors/.test(med)) { out.push(med + ' ' + r.selectorText); } } else if (r.cssRules) { walk(r.cssRules, med + ' ' + (r.media ? r.media.mediaText : '')); } }); })(L, ''); });
      R.info.unscreened = out; R.chk.hdPrintOff = out.length === 0;
      var want = 0; for (var r = 0; r < n; r++) { want += money(txt(cell(r, 'V_AMOUNT'))); }
      var pg = seg() && seg().querySelector('.pnb-csel-page');
      R.info.page = pg && [pg.textContent, pg.title];
      R.chk.hdFigures = segShown() && val('sum') === fmtCents(want) && val('count') === '600' && !!pg && /A copy of the columns takes every row/.test(pg.title);
      R.chk.hdFocus = !!CS().active() && document.activeElement === CS().active() && inCols(CS().active(), ['V_NAME']);
      // a plain click on a heading is the sort, and ends the selection
      await click(hd('V_NAME')); await sorted(ids0);
      R.info.sorted = [ids0, firstIds(8)];
      R.chk.hdPlainSorts = firstIds(8) !== ids0 && count() === 0 && hot() === '';
      // ...a press that moves about inside its own heading too
      var ids1 = firstIds(8), h0 = hd('V_NAME');
      mouse('mousedown', h0); mouse('mousemove', h0); mouse('mousemove', h0.firstElementChild || h0); mouse('mouseup', h0); mouse('click', h0); await sorted(ids1);
      R.chk.hdWobbleSorts = firstIds(8) !== ids1 && count() === 0;
      // out to the next heading and back: one column, and the click (on the heading itself now) is not the sort
      var ids2 = firstIds(8);
      mouse('mousedown', h0); mouse('mousemove', hd('V_AMOUNT')); mouse('mousemove', h0); mouse('mouseup', h0); mouse('click', h0); await sleep(400);
      R.info.back = { count: count(), same: firstIds(8) === ids2 };
      R.chk.hdBackOwn = count() === n && hot() === 'V_NAME' && firstIds(8) === ids2;
      // right to left; out and back in again
      await drag([hd('V_DATE'), hd('V_AMOUNT'), hd('V_NAME')]);
      R.chk.hdBackward = count() === 600 && hot() === 'V_NAME,V_AMOUNT,V_DATE' && inCols(CS().active(), ['V_DATE']);
      await drag([hd('V_NAME'), hd('V_DATE'), hd('V_STATUS'), hd('V_AMOUNT')]);
      R.chk.hdShrinks = count() === 400 && hot() === 'V_NAME,V_AMOUNT' && painted().length === 400;
      // down onto the cells: whole columns still
      await drag([hd('V_AMOUNT'), cell(0, 'V_AMOUNT'), cell(7, 'V_DATE')]);
      R.chk.hdOnCell = count() === 400 && hot() === 'V_AMOUNT,V_DATE' && !!CS().columns() && CS().columns().n === 2;
      // the row numbers' heading is none of it; nor the right button; nor a press with Shift (a sort level, as ever)
      CS().clear();
      await drag([hd('#'), hd('V_ID'), hd('V_NAME')]);
      var fromHash = count();
      await drag([hd('V_ID'), hd('V_NAME')]);
      var ok = count() === 400;
      CS().clear();
      var dn = new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window, button: 2, buttons: 2 });
      hd('V_ID').dispatchEvent(dn); mouse('mousemove', hd('V_NAME')); mouse('mouseup', hd('V_NAME'));
      R.info.not = { hash: fromHash, right: count() };
      R.chk.hdNotHash = ok && fromHash === 0;
      R.chk.hdNotRight = ok && count() === 0;
      // a control inside a heading (a journal toggle's box for all rows) keeps its press
      var btn = document.createElement('button'); btn.textContent = 'x'; hd('V_ID').appendChild(btn);
      CS().clear();
      mouse('mousedown', btn); mouse('mousemove', hd('V_NAME')); mouse('mouseup', hd('V_NAME'));
      var fromBtn = count(); btn.remove();
      await drag([hd('V_ID'), hd('V_NAME')]);
      R.chk.hdNotControl = fromBtn === 0 && count() === 400;
      // a cell drag on to a heading is a block of cells, as before (the pointer over the headings is not in the table's rows; hssweep:
      // it takes the rows up to the first)
      await drag([cell(2, 'V_NAME'), cell(1, 'V_AMOUNT'), hd('V_AMOUNT')]);
      R.info.up = count(); R.chk.hdCellsStay = count() === 6 && hot() === '' && CS().columns() === null;
      // a search takes the selection, and the headings' tint with it
      await drag([hd('V_NAME'), hd('V_AMOUNT')]);
      var had = hot();
      search('Open'); await until(function () { return count() === 0; }, 8000);
      R.chk.hdClears = had === 'V_NAME,V_AMOUNT' && count() === 0 && hot() === '' && painted().length === 0;
      await clearSearch();
    },
    // Ctrl+click (Cmd on a Mac) on a heading: the column joins, or leaves; a drag on from one that joined adds a range
    hctrl: async function () {
      var ids0 = firstIds(8), n = shownRows().length, C = { ctrl: true };
      await click(hd('V_ID'), C); await click(hd('V_STATUS'), C); await sleep(300);
      R.info.add = { count: count(), hot: hot() };
      R.chk.hcAdds = count() === 2 * n && hot() === 'V_ID,V_STATUS' && firstIds(8) === ids0;
      R.chk.hcActive = inCols(CS().active(), ['V_STATUS']) && document.activeElement === CS().active();
      await click(hd('V_DATE'), { meta: true });
      R.chk.hcMeta = count() === 3 * n && hot() === 'V_ID,V_DATE,V_STATUS';
      // one taken out of the middle of a run; the active cell's own column taken out: another one of the selection's is active
      await drag([hd('V_ID'), hd('V_DATE')]);
      await click(hd('V_NAME'), C);
      R.info.out = { count: count(), hot: hot() };
      R.chk.hcRemoves = count() === 3 * n && hot() === 'V_ID,V_AMOUNT,V_DATE' && painted().every(function (td) { return !inCols(td, ['V_NAME']); }) && firstIds(8) === ids0;
      await click(hd('V_ID'), C);
      var act = CS().active();
      R.info.act = act && act.getAttribute('data-column');
      R.chk.hcActiveMoves = count() === 2 * n && !!act && act.classList.contains('pnb-csel') && document.activeElement === act;
      // the last one out: nothing selected, and still no sort
      await click(hd('V_AMOUNT'), C); await click(hd('V_DATE'), C); await sleep(300);
      R.chk.hcLastClears = count() === 0 && hot() === '' && firstIds(8) === ids0;
      // dragging on
      await click(hd('V_ID'), C);
      mouse('mousedown', hd('V_DATE'), C); mouse('mousemove', hd('V_LINK'), C); mouse('mousemove', hd('V_STATUS'), C); mouse('mouseup', hd('V_STATUS'), C); mouse('click', hd('V_DATE').parentNode, C); await sleep(20);
      R.chk.hcDragOn = count() === 4 * n && hot() === 'V_ID,V_DATE,V_LINK,V_STATUS' && firstIds(8) === ids0;
      // cells and a column together are not "whole columns": no columns menu, and the copy is the cells
      await drag([cell(0, 'V_ID'), cell(1, 'V_ID')]);
      await click(hd('V_AMOUNT'), C);
      var p = copyEvent();
      R.info.mixed = { count: count(), cols: CS().columns(), head: p.text.slice(0, 60) };
      R.chk.hcMixed = count() === n + 2 && CS().columns() === null && p.prevented && p.text.indexOf('V_AMOUNT') < 0;
      // Shift and a drag over the headings: none of it
      CS().clear();
      mouse('mousedown', hd('V_ID'), { shift: true }); mouse('mousemove', hd('V_NAME'), { shift: true }); mouse('mouseup', hd('V_NAME'), { shift: true });
      var sh = count();
      await drag([hd('V_ID'), hd('V_NAME')]);
      R.chk.hcShiftDragNot = sh === 0 && count() === 2 * n;
      // Shift+click a heading adds a sort level, and ends the selection
      await click(hd('V_STATUS')); await sorted(ids0);
      var ids1 = firstIds(8);
      await drag([hd('V_ID'), hd('V_NAME')]);
      await click(hd('V_NAME'), { shift: true }); await sorted(ids1);
      var pairs = shownRows().map(function (tr, i) { return txt(cell(i, 'V_STATUS')) + '|' + txt(cell(i, 'V_NAME')); });
      R.info.shift = pairs.slice(0, 4);
      R.chk.hcShiftSorts = count() === 0 && pairs.every(function (x, i) { return !i || pairs[i - 1].toLowerCase() <= x.toLowerCase(); });
    },
    // the copy of whole columns: their headings and every row the filter keeps, on every page
    hcopy: async function () {
      var said = [], st0 = window.show_text; window.show_text = function (m) { said.push(String(m)); };
      var fix = window.__rowsFixture, byId = {}; fix.forEach(function (r) { byId[r.V_ID] = r; });
      function linkText(v) { return />([^<]*)<\/a>/.exec(v)[1]; }
      await drag([hd('V_ID'), hd('V_NAME'), hd('V_LINK')]);
      var off = Array.prototype.filter.call(T().tBodies[0].rows, function (tr) { return tr.style.display === 'none' || !tr.getClientRects().length; });
      var lazyWas = off.filter(function (tr) { return tr.querySelector('td[data-pnb-lazy]'); }).length;
      var info = CS().columns(), p = copyEvent(), L = p.text.split('\r\n');
      R.info.all = { lines: L.length, head: L[0], last: L[L.length - 1], off: off.length, lazyWas: lazyWas, said: said.slice(-1)[0], info: info && { n: info.n, rows: info.rows, off: info.off, cut: info.cut, kind: info.kind } };
      R.chk.saneOffPage = off.length === 100 && lazyWas === 100;
      R.chk.hyAll = p.prevented && L.length === 301 && L[0] === 'V_ID\tV_NAME\tV_AMOUNT\tV_DATE\tV_LINK' &&
        fix.every(function (r, i) { return L[i + 1] === [r.V_ID, r.V_NAME, r.V_AMOUNT, r.V_DATE, linkText(r.V_LINK)].join('\t'); });
      R.chk.hySaid = said.slice(-1)[0] === 'Copied 5 columns with their headings: all 300 rows';
      R.chk.hyInfo = !!info && info.n === 5 && info.rows === 300 && info.off === 100 && info.cut === 0 && info.kind === 'flat' && info.lists.length === 1 &&
        info.lists[0].cols.map(function (c) { return c.id + '=' + c.name; }).join() === '0=V_ID,1=V_NAME,2=V_AMOUNT,3=V_DATE,4=V_LINK' && info.has(cell(3, 'V_DATE')) && !info.has(cell(3, 'V_STATUS'));
      var box = document.createElement('div'); box.innerHTML = p.html;
      var tb = box.querySelectorAll('table');
      R.chk.hyHtml = tb.length === 1 && tb[0].rows.length === 301 && tb[0].rows[0].cells.length === 5 && tb[0].rows[0].cells[0].tagName === 'TH' && tb[0].rows[300].cells[0].textContent === 'ID-1300';
      // lines inside a cell read the same on this page and on another (undrawn, they ran together)
      var two = '<div>one</div><div>two</div>', c1 = cell(3, 'V_NAME'), c2 = off[7].querySelector('td[data-column="' + colId('V_NAME') + '"]'), w1 = c1.innerHTML, w2 = c2.innerHTML;
      c1.innerHTML = two; c2.innerHTML = two;
      var at = p.text.split('\r\n').length, two2 = CS()._columnsPayload().text;
      R.info.lines = [at, (two2.match(/\tone two\t/g) || []).length];
      R.chk.hyAlike = (two2.match(/\tone two\t/g) || []).length === 2 && two2.indexOf('onetwo') < 0;
      // a " in a value: the text has it as Copy as TSV writes it (quoted, doubled: a paste of the text alone reads it back), the table as it is
      c1.textContent = '"Smart" Grid'; var q = CS()._columnsPayload();
      R.chk.hyQuotes = q.text.indexOf('\t"""Smart"" Grid"\t') > 0 && q.html.indexOf('<td>&quot;Smart&quot; Grid</td>') > 0;
      c1.innerHTML = w1; c2.innerHTML = w2;
      // only the columns asked for were written into the other pages' rows
      var far = off[60];
      R.info.far = { name: far.cells.length, date: !!far.querySelector('td[data-column="' + colId('V_DATE') + '"][data-pnb-lazy]'), st: !!far.querySelector('td[data-column="' + colId('V_STATUS') + '"][data-pnb-lazy]') };
      R.chk.hyOnlyThose = !far.querySelector('td[data-column="' + colId('V_DATE') + '"][data-pnb-lazy]') && !!far.querySelector('td[data-column="' + colId('V_STATUS') + '"][data-pnb-lazy]');
      // in the order on screen, however they were picked
      CS().clear();
      await click(hd('V_STATUS'), { ctrl: true }); await click(hd('V_ID'), { ctrl: true });
      L = copyEvent().text.split('\r\n');
      R.chk.hyOrder = L.length === 301 && L[0] === 'V_ID\tV_STATUS' && L[300] === 'ID-1300\t' + fix[299].V_STATUS;
      // Ctrl+Space's column, and the menu's Select this column, the same
      CS().clear(); CS().activate(cell(4, 'V_NAME')); await frames(1); key(' ', { ctrl: true }); await sleep(30);
      L = copyEvent().text.split('\r\n');
      R.chk.hyCtrlSpace = L.length === 301 && L[0] === 'V_NAME' && L[300] === fix[299].V_NAME && said.slice(-1)[0] === 'Copied 1 column with its heading: all 300 rows';
      // a row, and a block of cells: as before, no heading
      CS().clear(); CS().activate(cell(4, 'V_NAME')); await frames(1); key(' ', { shift: true }); await sleep(30);
      var row = copyEvent().text;
      await drag([cell(0, 'V_NAME'), cell(2, 'V_AMOUNT')]);
      L = copyEvent().text.split('\r\n');
      R.chk.hyCells = row.split('\r\n').length === 1 && row.indexOf(txt(cell(4, 'V_ID')) + '\t') === 0 && L.length === 3 && L[0] === txt(cell(0, 'V_NAME')) + '\t' + txt(cell(0, 'V_AMOUNT'));
      // a menu's Copy this column, from a heading or a cell, whatever is selected
      CS().clear(); window.__clip.length = 0; said.length = 0;
      var cpd = copyCatch(function () { return CS().copyColumnOf(hd('V_STATUS')); }); await sleep(30);
      R.info.one = { ret: cpd.ret, lines: cpd.text.split('\r\n').length, said: said.slice(-1)[0], clip: window.__clip.length };
      R.chk.hyOneHead = cpd.ret === true && cpd.text.split('\r\n').length === 301 && cpd.text.indexOf('V_STATUS\r\n') === 0 && count() === 0 && said.slice(-1)[0] === 'Copied 1 column with its heading: all 300 rows';
      cpd = copyCatch(function () { return CS().copyColumnOf(cell(5, 'V_AMOUNT')); }); await sleep(30);
      R.chk.hyOneCell = cpd.ret === true && cpd.text.split('\r\n')[0] === 'V_AMOUNT' && cpd.text.split('\r\n')[300] === fix[299].V_AMOUNT && CS().copyColumnOf(hashCell(2)) === false;
      // an older main.js on the page (no fillCells): the cells on screen, as before
      await drag([hd('V_ID'), hd('V_NAME')]);
      var A = window.Penumbra.headerMenu, f0 = A.fillCells;
      delete A.fillCells;
      var pOld = copyEvent(); A.fillCells = f0;
      R.chk.hyOldMain = pOld.prevented && pOld.text.split('\r\n').length === 200 && pOld.text.indexOf('V_ID') < 0;
      // many rows to write first (fillCells' promise): the write waits for them; refused by the browser: by a copy of our own
      function slow() { A.fillCells = function (rows, ids) { var x = f0(rows, ids); return Promise.resolve(x).then(function () { return sleep(80); }); }; }
      var w0 = navigator.clipboard.write;
      slow(); window.__clip.length = 0; said.length = 0;
      CS().clear(); await drag([hd('V_ID'), hd('V_STATUS')]);
      var pw = copyEvent(), early = window.__clip.length; await sleep(500);
      var cw = window.__clip[0] || '';
      R.info.wait = { prevented: pw.prevented, early: early, clip: window.__clip.length, head: cw.slice(0, 80), said: said.slice() };
      R.chk.hyWaits = early === 0 && window.__clip.length === 1 && cw.indexOf('[html]<table><tr><th>V_ID</th>') === 0 && (cw.match(/<tr>/g) || []).length === 301 && said.join() === 'Copied 6 columns with their headings: all 300 rows';
      navigator.clipboard.write = function () { return Promise.reject(new Error('NotAllowedError')); };
      window.__clip.length = 0; said.length = 0;
      var pr = null, once = function (e) { setTimeout(function () { }, 0); pr = e; };
      document.addEventListener('copy', once, true);
      CS().columns().copy(); await sleep(500);
      document.removeEventListener('copy', once, true);
      R.info.refused = { clip: window.__clip.length, said: said.slice() };
      R.chk.hyRefused = said.join() === 'Copied 6 columns with their headings: all 300 rows' && (window.__clip.length === 1 ? window.__clip[0].split('\r\n').length === 301 : true);
      navigator.clipboard.write = w0; A.fillCells = f0;
      // a filter: the rows it keeps, on every page of them, and the notice says so
      search('Open'); await until(function () { return !!T().querySelector('tbody tr.search-hidden'); }, 15000); await sleep(300); await frames(2);
      var kept = Array.prototype.filter.call(T().tBodies[0].rows, function (tr) { return !tr.classList.contains('search-hidden'); }).length;
      said.length = 0;
      await drag([hd('V_ID'), hd('V_NAME')]);
      var pf = copyEvent(), Lf = pf.text.split('\r\n'), ci = CS().columns();
      R.info.filter = { kept: kept, lines: Lf.length, said: said.slice(-1)[0], cut: ci && ci.cut };
      R.chk.hyFilter = kept > 20 && kept < 300 && Lf.length === kept + 1 && Lf.slice(1).every(function (x) { var a = x.split('\t'); return byId[a[0]] && byId[a[0]].V_NAME === a[1]; }) &&
        said.slice(-1)[0] === 'Copied 2 columns with their headings: all ' + kept + ' rows that match the filter' && ci.cut === 300 - kept;
      await clearSearch();
      // the heading as a download writes it: no sort mark
      var ids0 = firstIds(8);
      await click(hd('V_NAME')); await sorted(ids0);
      await drag([hd('V_NAME'), hd('V_AMOUNT')]);
      L = copyEvent().text.split('\r\n');
      R.info.sortedHead = L[0];
      R.chk.hyHeadSorted = L.length === 301 && L[0] === 'V_NAME\tV_AMOUNT' && L.slice(1, 12).every(function (x, i) { return x === txt(cell(i, 'V_NAME')) + '\t' + txt(cell(i, 'V_AMOUNT')); });
      window.show_text = st0;
    },
    // a cell read off the screen reads as it does on it
    hwalk: async function () {
      var W = CS()._walk, td = cell(3, 'V_NAME'), out = [];
      var cases = ['plain text', 'a<br>b', '<div>one</div><div>two</div>', '<div>one</div>two<div>three</div>', '<span>a</span> <span>b</span>', '  <b>x</b>\n   y ', '<span style="display:none">no</span>yes',
        '<a href="#">link</a>', '<p>p1</p><p>p2</p>', '<ul><li>l1</li><li>l2</li></ul>', 'x<span class="sr-only">hidden by class</span>y', '<button type="button">btn</button>', '<div><div>deep</div></div>tail',
        '<span style="white-space:pre-wrap">a\n  b</span>', '<svg width="4" height="4"><title>t</title></svg>pic', 'a&nbsp;b'];
      var was = td.innerHTML;
      function norm(s) { return s.replace(/\u00a0/g, ' ').replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\n{2,}/g, '\n').trim(); }
      cases.forEach(function (x) {
        td.innerHTML = x;
        var a = norm(td.innerText), b = norm(W(td));
        if (a !== b) { out.push([x, a, b]); }
      });
      td.innerHTML = was;
      R.info.walk = out;
      R.chk.hwAlike = out.length === 0;
    },
    // the keys on whole columns
    hkeys: async function () {
      var n = shownRows().length, S0 = CS(), stub = dhStub();
      await drag([hd('V_NAME'), hd('V_AMOUNT')]);
      key('ArrowRight', { shift: true }); await sleep(20);
      R.chk.hkGrows = count() === 3 * n && hot() === 'V_NAME,V_AMOUNT,V_DATE' && !!S0.columns();
      key('ArrowLeft', { shift: true }); key('ArrowLeft', { shift: true }); await sleep(20);
      R.info.shrunk = { count: count(), hot: hot() };
      R.chk.hkShrinks = count() === n && hot() === 'V_NAME';
      key('ArrowRight', { shift: true, ctrl: true }); await sleep(20);
      R.info.edge = { count: count(), hot: hot() };
      R.chk.hkEdge = count() === 5 * n && hot() === 'V_NAME,V_AMOUNT,V_DATE,V_LINK,V_STATUS';
      // Delete: one question for them all (the column menu's), the key taken
      await drag([hd('V_ID'), hd('V_NAME')]); await click(hd('V_DATE'), { ctrl: true });
      var d = stub.del();
      R.info.del = { n: d.n, cols: d.o && d.o.cols, col: d.o && d.o.col };
      R.chk.hkDelete = d.n === 1 && d.o.T === T() && !!d.o.cols && d.o.cols.join() === [colId('V_ID'), colId('V_NAME'), colId('V_DATE')].join() && d.o.col === colId('V_ID') && d.o.at === S0.active() && d.ev.defaultPrevented;
      // down from whole columns: a block of cells again, from the active cell
      await drag([hd('V_NAME'), hd('V_AMOUNT')]);
      key('ArrowDown', { shift: true }); await sleep(20);
      R.info.down = { count: count(), hot: hot() };
      R.chk.hkDown = count() === 4 && hot() === '' && S0.columns() === null;
      // Esc
      await drag([hd('V_NAME'), hd('V_AMOUNT')]);
      var had = count();
      key('Escape'); await sleep(20);
      R.chk.hkEsc = had === 2 * n && count() === 0 && hot() === '' && painted().length === 0;
      // the arrow keys go on from the active cell: the first one under the heading the drag began on
      await drag([hd('V_AMOUNT'), hd('V_DATE')]);
      key('ArrowDown'); await sleep(20);
      R.chk.hkOn = count() === 0 && S0.active() === cell(1, 'V_AMOUNT') && document.activeElement === cell(1, 'V_AMOUNT');
      stub.off();
    },
    // a hidden column between two headings is no part of it
    hhid: async function () {
      var n = shownRows().length;
      await drag([hd('V_NAME'), hd('V_DATE')]);
      var c = CS().columns(), L = copyEvent().text.split('\r\n');
      R.info.h = { count: count(), cols: c && c.lists[0].cols, head: L[0] };
      R.chk.hhSkips = count() === 2 * n && c && c.n === 2 && L[0] === 'V_NAME\tV_DATE' && L.length === 301 && L[300] === window.__rowsFixture[299].V_NAME + '\t' + window.__rowsFixture[299].V_DATE;
    },
    // 3,000 rows on one page: the tint near the window only, following the scroll; the figures when the drag ends
    // The last frozen column's cells show the tint and keep the column's right edge (main.js draws it by a rule with two ids, which hid the tint).
    hfrz: async function () {
      var FF = window.Penumbra.flatFreeze; FF.set(3, null); await sleep(80);
      var cols = FF.pick(3), last = cols[2] && cols[2].th.getAttribute('data-colname'), all = Array.prototype.slice.call(document.querySelectorAll('#tableHeader th[data-colname]')).filter(function (th) { return th.getClientRects().length; }).map(function (th) { return th.getAttribute('data-colname'); });
      var i = all.indexOf(last), bs = function (el) { return getComputedStyle(el).boxShadow; }, edge = /2px 0px 4px 0px(?! inset)/, wide = /0px 0px 0px \d{3,}(\.\d+)?px inset/;
      R.info.frz = { last: last, css: FF.state().css.length, paused: FF.state().paused, was: bs(cell(2, last)) };
      R.chk.saneFrozen = !!last && i > 0 && getComputedStyle(hd(last)).position === 'sticky' && edge.test(bs(cell(2, last))) && !wide.test(bs(cell(2, last))) && edge.test(bs(hd(last)));
      await drag([hd(all[i - 1]), hd(last), hd(all[i + 1])]); await sleep(30);
      R.info.now = [bs(cell(2, last)), bs(hd(last)), bs(cell(2, all[i + 1]))];
      R.chk.hfCells = count() === 3 * shownRows().length && wide.test(bs(cell(2, last))) && edge.test(bs(cell(2, last)));
      R.chk.hfHead = wide.test(bs(hd(last))) && edge.test(bs(hd(last)));
      R.chk.hfOthers = wide.test(bs(cell(2, all[i + 1]))) && !edge.test(bs(cell(2, all[i + 1])));
      CS().clear(); await sleep(30);
      R.chk.hfBack = bs(cell(2, last)) === R.info.frz.was;
      FF.set(0, null);
    },
    hbig: async function () {
      var rows = T().tBodies[0].rows;
      R.chk.saneRows = rows.length === 3000;
      mouse('mousedown', hd('V_ID'));
      var t0 = performance.now();
      ['V_NAME', 'V_AMOUNT', 'V_DATE', 'V_LINK', 'V_STATUS'].forEach(function (k) { mouse('mousemove', hd(k)); });
      var ms = performance.now() - t0, lightHid = !segShown(), during = painted().length;
      mouse('mouseup', hd('V_STATUS')); mouse('click', hd('V_STATUS').parentNode); await sleep(60);
      R.info.drag = { ms: Math.round(ms), during: during, after: painted().length, count: count(), lightHid: lightHid, seg: segShown() };
      R.chk.hbLight = lightHid && segShown() && val('count') === (18000).toLocaleString('en-US');
      R.chk.hbCount = count() === 18000 && hot().split(',').length === 6;
      R.chk.hbNear = during > 100 && during < 4000 && painted().length < 4000 && rows[0].cells[1].classList.contains('pnb-csel') && !rows[2900].querySelector('td.pnb-csel');
      // the last row in sight: tinted within a frame or two; the first ones no more; a rim only on the outside
      rows[2990].scrollIntoView({ block: 'center' }); await frames(4); await sleep(60);
      var mid = rows[2990].querySelector('td[data-column="' + colId('V_AMOUNT') + '"]');
      R.info.far = { mid: mid.className, first: rows[0].cells[1].className, n: painted().length };
      R.chk.hbFollows = mid.classList.contains('pnb-csel') && !rows[0].cells[1].classList.contains('pnb-csel') && painted().length < 4000;
      R.chk.hbRim = !painted().some(function (td) { return td.classList.contains('pnb-csel-t'); }) && !mid.classList.contains('pnb-csel-l') && !mid.classList.contains('pnb-csel-t') && !mid.classList.contains('pnb-csel-b') &&
        rows[2990].querySelector('td[data-column="' + colId('V_STATUS') + '"]').classList.contains('pnb-csel-r') && rows[2999].querySelector('td[data-column="' + colId('V_ID') + '"]').classList.contains('pnb-csel-b');
      var p = copyEvent();
      R.chk.hbCopy = p.text.split('\r\n').length === 3001;
      // a small selection after a big one is tinted whole, and the scrolling no longer matters
      CS().clear();
      R.chk.hbClears = painted().length === 0 && count() === 0 && hot() === '';
      rows[5].scrollIntoView({ block: 'center' }); await frames(3); await sleep(40);
      R.chk.hbStops = painted().length === 0;
      await drag([cell(0, 'V_ID'), cell(1, 'V_NAME')]);
      R.chk.hbSmall = painted().length === 4;
    },
    // ---- the grouped view: a group's own columns
    ghcols: async function () {
      var said = [], st0 = window.show_text; window.show_text = function (m) { said.push(String(m)); };
      var t0 = gtabs()[0], t1 = gtabs()[1], h = function (t, k) { return t.tHead.querySelector('th[data-colname="' + k + '"]'); };
      var n0 = t0.tBodies[0].rows.length, n1 = t1.tBodies[0].rows.length, i0 = gfirst(t0);
      R.chk.saneTables = gtabs().length === 6 && n0 > 5 && n1 > 5;
      await drag([h(t0, 'V_NAME'), h(t0, 'V_AMOUNT')]); await sleep(300);
      R.info.one = { count: count(), want: 2 * n0, hot: hot() };
      R.chk.ghOwn = count() === 2 * n0 && hot() === 'V_NAME,V_AMOUNT' && painted().every(function (td) { return td.closest('table') === t0; }) && gfirst(t0) === i0;
      var p = copyEvent(), L = p.text.split('\r\n');
      R.info.said = said.slice(-1)[0];
      R.chk.ghCopy = L.length === n0 + 1 && L[0] === 'V_NAME\tV_AMOUNT' && said.slice(-1)[0] === 'Copied 2 columns with their headings: all ' + n0 + ' rows of this group' && CS().columns().kind === 'group';
      // the pointer on into the next group: the block stays in its own
      // (hssweep) and goes by the pointer's place along its headings, over the next one's headings and over its cells
      mouse('mousedown', h(t0, 'V_NAME')); mouse('mousemove', h(t0, 'V_DATE')); mouse('mousemove', h(t1, 'V_STATUS')); var s1 = [count(), hot()];
      mouse('mousemove', gcell(t1, 2, 'V_AMOUNT')); var s2 = [count(), hot()]; mouse('mouseup', gcell(t1, 2, 'V_AMOUNT')); await sleep(20);
      R.info.stays = [s1, s2, n0];
      R.chk.ghStays = s1.join() === [5 * n0, 'V_NAME,V_AMOUNT,V_DATE,V_LINK,V_STATUS'].join() && s2.join() === [2 * n0, 'V_NAME,V_AMOUNT'].join() && painted().every(function (td) { return td.closest('table') === t0; });
      // Ctrl+click a heading there: both
      CS().clear();
      await drag([h(t0, 'V_NAME'), h(t0, 'V_AMOUNT')]); await click(h(t1, 'V_NAME'), { ctrl: true }); await sleep(20);
      p = copyEvent(); var B = p.text.split('\r\n\r\n'), c = CS().columns();
      R.info.two = { count: count(), said: said.slice(-1)[0], c: c && [c.n, c.tables, c.rows] };
      R.chk.ghTwo = count() === 2 * n0 + n1 && !!c && c.tables === 2 && B.length === 2 && B[1].indexOf('V_NAME\r\n') === 0 && B[1].split('\r\n').length === n1 + 1 && / of 2 groups$/.test(said.slice(-1)[0]);
      // ...Delete asks once, for both (hssweep: it did nothing)
      var stub = dhStub(), dd = stub.del(); stub.off();
      R.info.del = { n: dd.n, lists: dd.o && dd.o.lists && dd.o.lists.map(function (l) { return [l.T === t0 ? 0 : (l.T === t1 ? 1 : -1), l.cols.map(function (k) { return k.id; }).join()]; }) };
      R.chk.ghDelete = dd.n === 1 && dd.ev.defaultPrevented && JSON.stringify(R.info.del.lists) === JSON.stringify([[0, colId('V_NAME') + ',' + colId('V_AMOUNT')], [1, colId('V_NAME')]]);
      // a List layout's groups drawn as one table are one
      window.Penumbra.groupList = { mergeTables: function (t) { return (t === t0 || t === t1) ? [t0, t1] : null; } };
      CS().clear();
      await drag([h(t0, 'V_NAME'), h(t0, 'V_AMOUNT')]); await sleep(20);
      p = copyEvent();
      R.info.merged = { count: count(), lines: p.text.split('\r\n').length };
      var mer = count();
      await drag([h(t0, 'V_NAME'), gcell(t1, 2, 'V_DATE')]); await sleep(20);   // ...and the pointer in the second one's rows is in it too
      R.info.merged2 = count();
      R.chk.ghMerged = mer === 2 * (n0 + n1) && p.text.split('\r\n').length === n0 + n1 + 1 && count() === 3 * (n0 + n1);
      // ...and a column copied from a row of the second one is the whole list's
      var mc = copied(function () { return CS().copyColumnOf(gcell(t1, 2, 'V_NAME')); }), ml = String((mc && mc.text) || mc).split('\r\n');
      R.info.mergedMenu = [ml.length, ml[0], n0, n1];
      R.chk.ghMergedMenu = ml.length === n0 + n1 + 1 && ml[0] === 'V_NAME';
      window.Penumbra.groupList = undefined;
      CS().clear();
      // a plain click on a group's heading is still its sort
      await click(h(gtabs()[0], 'V_NAME')); await until(function () { return gfirst(gtabs()[0]) !== i0; }, 5000);
      R.chk.ghSorts = gfirst(gtabs()[0]) !== i0 && count() === 0;
      window.show_text = st0;
    },
    // ---- the pivot: a value column, a label column, both
    phcols: async function () {
      var said = [], st0 = window.show_text; window.show_text = function (m) { said.push(String(m)); };
      var keys = pkeys(), ths = Array.prototype.slice.call(pT().tHead.querySelectorAll('th')), n = prows().length;
      function ph(t) { return ths.filter(function (th) { return th.textContent.replace(/[\u25b2\u25bc\u25b6\u25c0]/g, '').trim() === t; })[0]; }
      R.info.heads = ths.map(function (th) { return [th.textContent.trim(), th.colSpan, th.rowSpan, th.getAttribute('data-row-field')].join('|'); });
      var f0 = txt(prow(0)), a = ph('Closed'), b = ph('Pending');
      R.chk.saneHeads = keys.join() === 'Closed,Open,Pending' && !!a && !!b;
      await drag([a, ph('Open'), b]); await sleep(300);
      R.info.v = { count: count(), rows: n, hot: hot() };
      R.chk.phValues = count() === 3 * n && painted().every(function (td) { return !td.closest('tfoot') && td.hasAttribute('data-col-key'); }) && txt(prow(0)) === f0 && !!CS().columns() && CS().columns().kind === 'pivot';
      var p = copyEvent(), L = p.text.split('\r\n');
      R.info.copy = { lines: L.length, head: L[0], said: said.slice(-1)[0] };
      R.chk.phCopy = L.length === n + 1 && L[0] === 'Closed\tOpen\tPending' && L[1] === [txt(pcell(0, 'Closed')), txt(pcell(0, 'Open')), txt(pcell(0, 'Pending'))].join('\t') && said.slice(-1)[0] === 'Copied 3 columns with their headings: ' + n + ' rows';
      // from a label's heading into the values: the labels, each once
      var l1 = ths.filter(function (th) { return th.getAttribute('data-row-field') === '0'; })[0];
      await drag([l1, a]); await sleep(50);
      L = copyEvent().text.split('\r\n');
      R.info.lab = { count: count(), head: L[0], l1: L[1], l2: L[2], hot: hot() };
      R.chk.phLabels = !!l1 && L.length === n + 1 && L[0].split('\t').length === 3 && L[0].split('\t')[2] === 'Closed' && L[1].split('\t')[0] === '[Blank]' && L[2].split('\t')[0] === '';
      // ...the last frozen one selected: the edge beside the frozen labels stays
      var ls = ths.filter(function (th) { return th.hasAttribute('data-row-field'); }), le = ls[ls.length - 1], had = !!le && le.classList.contains('pivot-last-sticky');
      if (le && !had) { le.classList.add('pivot-last-sticky'); }
      var eb = le ? getComputedStyle(le).boxShadow : '';
      R.info.edge = { had: had, shadow: eb.slice(0, 260) };
      R.chk.phEdge = !!le && le.classList.contains('pnb-csel-th') && /rgba\(0, 0, 0, 0\.15\) 2px 0px 4px/.test(eb) && /inset/.test(eb);
      if (le && !had) { le.classList.remove('pivot-last-sticky'); }
      window.show_text = st0;
    },
    // ...two totals a value: the value's heading stands over both columns, each total's over its own
    p2hcols: async function () {
      var ths = Array.prototype.slice.call(pT().tHead.querySelectorAll('th')), n = prows().length;
      function words(th) { return th.textContent.replace(/[\u25b2\u25bc]/g, '').trim(); }
      R.info.heads = ths.map(function (th) { return [words(th), th.colSpan, th.rowSpan, th.parentNode.rowIndex].join('|'); });
      var top = ths.filter(function (th) { return words(th) === 'Open'; })[0], subs = ths.filter(function (th) { return th.parentNode === pT().tHead.rows[pT().tHead.rows.length - 1] && !th.hasAttribute('data-row-field'); });
      R.chk.saneTwo = !!top && top.colSpan === 2 && subs.length >= 6;
      await click(top, { ctrl: true }); await sleep(30);
      R.info.over = { count: count(), hot: hot() };
      R.chk.p2Over = count() === 2 * n && top.classList.contains('pnb-csel-th') && subs.filter(function (th) { return th.classList.contains('pnb-csel-th'); }).length === 2;
      var head = copyEvent().text.split('\r\n')[0];
      R.info.head = head;
      R.chk.p2Names = /^Open-[^\t]+\tOpen-[^\t]+$/.test(head) && head.split('\t')[0] !== head.split('\t')[1];
      // one of its two taken out: the value's own heading is no longer whole
      var mine = subs.filter(function (th) { return th.classList.contains('pnb-csel-th'); });
      await click(mine[0], { ctrl: true }); await sleep(30);
      R.info.part = { count: count(), hot: hot() };
      R.chk.p2Part = count() === n && !top.classList.contains('pnb-csel-th') && mine[1].classList.contains('pnb-csel-th') && !mine[0].classList.contains('pnb-csel-th');
      // a drag from a total's heading to the next value's
      CS().clear();
      await drag([subs[0], subs[1], subs[2]]); await sleep(30);
      R.chk.p2Drag = count() === 3 * n;
    },
    // a breakdown's columns
    pdhcols: async function () {
      await click(document.querySelector('#pivotResultTable tfoot td[data-grand-total]'));
      var ok = await until(function () { return document.querySelector('.infobox-overlay table.infobox-drill-table tbody tr'); }, 8000);
      R.chk.saneOpen = !!ok;
      if (!ok) return;
      var dt = document.querySelector('.infobox-overlay table.infobox-drill-table'), hs = Array.prototype.slice.call(dt.tHead.rows[0].cells), n = dt.tBodies[0].rows.length;
      var names = hs.map(function (th) { return th.textContent.replace(/[\u25b2\u25bc]/g, '').trim(); }), f0 = txt(dt.tBodies[0].rows[0]);
      await drag([hs[1], hs[2], hs[3]]); await sleep(300);
      var p = copyEvent(), L = p.text.split('\r\n');
      R.info.d = { count: count(), n: n, head: L[0], lines: L.length, names: names.slice(0, 4) };
      R.chk.pdColumns = count() === 3 * n && CS().columns().kind === 'drill' && txt(dt.tBodies[0].rows[0]) === f0;
      R.chk.pdCopy = L.length === n + 1 && L[0] === names.slice(1, 4).join('\t');
      CS().clear();
      await drag([hs[0], hs[1]]);
      var none = count();
      await drag([hs[2], dt.tBodies[0].rows[0].cells[0]]);   // back over the row numbers (no name of their own here): left out
      R.info.back = [none, count(), CS().columns() && CS().columns().n];
      R.chk.pdHashOut = none === 0 && count() === 2 * n && !!CS().columns() && CS().columns().n === 2 && copyEvent().text.split('\r\n')[0] === names.slice(1, 3).join('\t');
      // frozen columns: the last one's cells show the tint beside its right edge
      CS().clear(); window.Penumbra.flatFreeze.set(2, null); window.Penumbra.flatFreeze.breakdown.apply(); await sleep(80); await frames(3);
      var fz = hs.filter(function (th) { return getComputedStyle(th).left !== 'auto'; }).length, td = dt.tBodies[0].rows[0].cells[fz - 1], bs = function () { return td ? getComputedStyle(td).boxShadow : ''; };
      var b0 = bs(); await drag([hs[1], hs[2]]); await sleep(30); var b1 = bs();
      R.info.bdFrz = [fz, b0, b1];
      R.chk.pdFrozen = fz === 2 && /2px 0px 4px 0px(?! inset)/.test(b0) && !/\d{3,}(\.\d+)?px inset/.test(b0) && /2px 0px 4px 0px(?! inset)/.test(b1) && /\d{3,}(\.\d+)?px inset/.test(b1);
      window.Penumbra.flatFreeze.set(0, null);
    },

    // (2026-12-16, hssweep) The bug sweep of whole columns. What a Copy-a-column puts on the clipboard, through the copy event
    // a click on a menu's item allows
    hfix: async function () {
      var said = [], st0 = window.show_text; window.show_text = function (m) { said.push(String(m)); };
      // the card view keeps the table on the page, invisible: a link's text was left out with it (blank rows)
      var tdn = cell(3, 'V_NAME'), was = tdn.innerHTML, n = window.__rowsFixture.length;
      tdn.innerHTML = '<span style="visibility:hidden">no</span>yes';
      var g1 = copied(function () { return CS().copyColumnOf(cell(0, 'V_LINK')); }), n1 = copied(function () { return CS().copyColumnOf(tdn); });
      T().style.visibility = 'hidden';
      var g2 = copied(function () { return CS().copyColumnOf(T().querySelector('td[data-column="' + colId('V_LINK') + '"]')); }), n2 = copied(function () { return CS().copyColumnOf(tdn); });
      T().style.visibility = '';
      R.info.cards = { lines: [g1.split('\r\n').length, g2.split('\r\n').length], blanks: g2.split('\r\n').filter(function (x) { return !x.trim(); }).length, name: [n1.split('\r\n')[4], n2.split('\r\n')[4]] };
      R.chk.hxInvisible = g1.split('\r\n').length === n + 1 && g2 === g1 && R.info.cards.blanks === 0;
      R.chk.hxHiddenPart = n1.split('\r\n')[4] === 'yes' && n2 === n1;
      tdn.innerHTML = was;
      // Esc with the focus on a heading (a right-click puts it there) clears the selection; with none it is nobody's
      await drag([hd('V_NAME'), hd('V_AMOUNT')]); await sleep(30);
      hd('V_AMOUNT').setAttribute('tabindex', '0'); hd('V_AMOUNT').focus();
      var c0 = count(), on = document.activeElement === hd('V_AMOUNT'), e1 = key('Escape'); await sleep(20);
      var c1 = count(), e2 = key('Escape'); await sleep(20); key('Escape'); await sleep(20);
      R.info.esc = { c: [c0, c1], on: on, taken: [e1.defaultPrevented, e2.defaultPrevented] };
      R.chk.hxEscHead = c0 === 400 && on && c1 === 0 && e1.defaultPrevented;   // (the second one is main.js's: the console)
      // ...not a heading of something else on the page
      await drag([hd('V_NAME'), hd('V_AMOUNT')]); await sleep(30);
      var box = document.createElement('table'); box.innerHTML = '<thead><tr><th tabindex="0">x</th></tr></thead>'; document.body.appendChild(box);
      box.querySelector('th').focus(); key('Escape'); await sleep(20);
      R.chk.hxEscOther = count() === 400; box.remove();
      // after the Esc the next Shift+arrow starts at the active cell, not at the corner of the columns that were selected
      CS().active().focus(); key('Escape'); await sleep(20);
      CS().active().focus(); key('ArrowDown', { shift: true }); await sleep(20);
      R.info.after = { n: count(), cols: painted().map(function (td) { return td.getAttribute('data-column'); }).join() };
      R.chk.hxFresh = count() === 2 && painted().every(function (td) { return inCols(td, ['V_NAME']); });
      // the blocks a link keeps say they are whole columns, and one made from them is whole columns again: a copy takes every row
      CS().clear();
      await drag([hd('V_NAME'), hd('V_AMOUNT')]); await click(hd('V_STATUS'), { ctrl: true }); await sleep(30);
      var bl = CS().blocks(), L0 = copyEvent().text; CS().clear();
      var m = CS().select(bl.map(function (x) { return { a: x.a, b: x.a.parentNode.cells[x.b.cellIndex], cols: x.cols }; })); await sleep(30);
      R.info.link = { cols: bl.map(function (x) { return x.cols; }), n: m, hot: hot(), same: copyEvent().text === L0 };
      R.chk.hxBlocks = bl.length === 2 && bl.every(function (x) { return x.cols === true; }) && m === 600 && hot() === 'V_NAME,V_AMOUNT,V_STATUS' && !!CS().columns() && CS().columns().n === 3 && copyEvent().text === L0;
      await drag([cell(0, 'V_NAME'), cell(2, 'V_AMOUNT')]); await sleep(20);
      var b2 = CS().blocks(), k2 = CS().select([{ a: b2[0].a, b: b2[0].b, cols: b2[0].cols }]);
      R.chk.hxBlockCells = b2.length === 1 && b2[0].cols === false && k2 === 6 && hot() === '';
      window.show_text = st0;
    },
    // ...a column of every group (Quick actions names no group): each row once, those the filter keeps
    ghfix: async function () {
      var said = [], st0 = window.show_text; window.show_text = function (m) { said.push(String(m)); };
      var ts = gtabs(), h = function (t, k) { return t.tHead.querySelector('th[data-colname="' + k + '"]'); }, n = window.__rowsFixture.length;
      var lens = ts.map(function (t) { return t.tBodies[0].rows.length; }), sum = lens.reduce(function (a, b) { return a + b; }, 0);
      R.chk.saneTables = ts.length === 6 && sum === n;
      function lines(x) { return x.split('\r\n'); }
      var all = lines(copied(function () { return CS().copyColumnOf(h(ts[1], 'V_ID'), true); })), s1 = said.slice(-1)[0], own = lines(copied(function () { return CS().copyColumnOf(h(ts[1], 'V_ID')); })), s2 = said.slice(-1)[0];
      var want = []; ts.forEach(function (t) { Array.prototype.forEach.call(t.tBodies[0].rows, function (tr) { want.push(window.__rowsFixture[+tr.getAttribute('data-row-index')].V_ID); }); });
      R.info.all = { lens: lens, lines: [all.length, own.length], said: [s1, s2] };
      R.chk.gxAll = all.length === n + 1 && all[0] === 'V_ID' && all.slice(1).join() === want.join() && s1 === 'Copied 1 column with its heading: all ' + n + ' rows';
      R.chk.gxOwn = own.length === lens[1] + 1 && own.slice(1).join() === want.slice(lens[0], lens[0] + lens[1]).join() && s2 === 'Copied 1 column with its heading: all ' + lens[1] + ' rows of this group';
      // a filter that leaves the first group nothing: the others' rows, and it says which
      var r0 = Array.prototype.slice.call(ts[0].tBodies[0].rows); r0.forEach(function (tr) { tr.classList.add('search-hidden'); });
      var flt = lines(copied(function () { return CS().copyColumnOf(h(ts[0], 'V_ID'), true); })), s3 = said.slice(-1)[0];
      R.info.flt = { lines: flt.length, said: s3 };
      R.chk.gxFilter = flt.length === n - lens[0] + 1 && flt.slice(1).join() === want.slice(lens[0]).join() && s3 === 'Copied 1 column with its heading: all ' + (n - lens[0]) + ' rows that match the filter';
      r0.forEach(function (tr) { tr.classList.remove('search-hidden'); });
      // a row standing in two groups (a list's each value) once; where one of its two is filtered out, the other
      var twin = ts[2].tBodies[0].rows[1], ix = twin.getAttribute('data-row-index'), src = ts[0].tBodies[0].rows[0].getAttribute('data-row-index');
      twin.setAttribute('data-row-index', src);
      var once = lines(copied(function () { return CS().copyColumnOf(h(ts[0], 'V_ID'), true); }));
      r0[0].classList.add('search-hidden');
      var other = lines(copied(function () { return CS().copyColumnOf(h(ts[0], 'V_ID'), true); })), s4 = said.slice(-1)[0];
      r0[0].classList.remove('search-hidden'); twin.setAttribute('data-row-index', ix);
      R.info.once = { lines: [once.length, other.length], said: s4 };
      R.chk.gxOnce = once.length === n && other.length === n && !/filter/.test(s4);
      window.show_text = st0;
    },
    // (2026-12-16, hssweep, round two) The table leaves the page with columns of it selected and no press that clears them (Quick
    // actions: Rows per page: None, Show as cards): they go with it - their Sum stayed in the status bar, Ctrl+C copied them
    hgone: async function () {
      var sl = $('#rowsPerPageSelector'), rw = T().parentNode;
      async function sel() { await drag([hd('V_NAME'), hd('V_AMOUNT')]); await sleep(40); return count(); }
      function gone() { return count() === 0 && !segShown() && !CS().columns() && !copyEvent().prevented && hot() === ''; }
      var n0 = await sel(), bar0 = segShown(), opt = sl.find('option[value="none"]').length;
      sl.val('none').trigger('change'); await sleep(150); await frames(3);
      R.info.none = { n: n0, bar: bar0, opt: opt, hid: document.body.classList.contains('pnb-data-hidden'), inert: T().inert, left: count() };
      R.chk.hgNone = n0 === 400 && bar0 && T().inert === true && gone();
      sl.val('200').trigger('change'); await sleep(250); await frames(3);
      // the card view: the table stays laid out under it, invisible (css/penumbra_cards.css), the page's class says so
      var n1 = await sel(), st = document.createElement('style'); st.textContent = 'body.pnb-cards-on #resultsTable { visibility: hidden; }'; document.head.appendChild(st);
      document.body.classList.add('pnb-cards-on'); await sleep(60);
      R.info.cards = { n: n1, left: count() };
      R.chk.hgCards = n1 === 400 && gone();
      document.body.classList.remove('pnb-cards-on'); st.remove(); await sleep(40); for (var wb = 0; wb < 30 && getComputedStyle(T()).visibility === 'hidden'; wb++) { await frames(1); } await frames(3);
      // its box closed, nothing said about it: its size says so
      var n2 = await sel(); rw.style.display = 'none'; await sleep(120); await frames(4);
      R.info.box = { n: n2, left: count() };
      R.chk.hgBox = n2 === 400 && gone();
      rw.style.display = ''; await sleep(60);
      // another class on the page, the table narrower, its window resized: they stay, the copy too
      var n3 = await sel(), w0 = rw.style.width; document.body.classList.add('zz-any'); rw.style.width = '640px'; window.dispatchEvent(new Event('resize')); await sleep(150); await frames(4);
      R.info.stays = { n: n3, left: count() };
      R.chk.hgStays = n3 === 400 && count() === 400 && segShown() && copyEvent().text.split('\r\n').length === window.__rowsFixture.length + 1;
      document.body.classList.remove('zz-any'); rw.style.width = w0; CS().clear();
    },
    // ...every group closed (Collapse all groups); Delete with columns of several groups: one question, each group's columns named
    ghgone: async function () {
      var ts = gtabs(), h = function (t, k) { return t.tHead.querySelector('th[data-colname="' + k + '"]'); }, S0 = CS(), stub = dhStub();
      await drag([h(ts[1], 'V_NAME'), h(ts[1], 'V_AMOUNT')]); await sleep(30);
      var n0 = count(), w2 = ts[3].closest('.group-wrapper'), hb = w2.querySelector('.group-header');
      $(hb).trigger('click'); await sleep(500); await frames(3);
      R.info.other = { n: n0, left: count(), closed: !ts[3].getClientRects().length };
      R.chk.ggOther = n0 === 2 * ts[1].tBodies[0].rows.length && !ts[3].getClientRects().length && count() === n0;
      $('#collapseAllGroups').trigger('click'); await sleep(600); await frames(3);
      R.info.all = { left: count(), closed: !ts[1].getClientRects().length };
      R.chk.ggAll = !ts[1].getClientRects().length && count() === 0 && !segShown() && !copyEvent().prevented;
      $('#expandAllGroups').trigger('click'); await sleep(600); ts = gtabs();
      await drag([h(ts[0], 'V_NAME'), h(ts[0], 'V_AMOUNT')]); await click(h(ts[1], 'V_NAME'), { ctrl: true }); await click(h(ts[1], 'V_DATE'), { ctrl: true }); await sleep(30);
      var d = stub.del(), L = (d.o && d.o.lists) || [], ids = function (t) { var x = L.filter(function (y) { return y.T === t; })[0]; return x ? x.cols.map(function (c) { return c.id; }).join() : null; };
      R.info.del = { n: d.n, lists: L.length, ids: [ids(ts[0]), ids(ts[1])], at: d.o && d.o.at === S0.active(), taken: d.ev.defaultPrevented };
      R.chk.ggDel = d.n === 1 && L.length === 2 && ids(ts[0]) === [colId('V_NAME'), colId('V_AMOUNT')].join() && ids(ts[1]) === [colId('V_NAME'), colId('V_DATE')].join() && d.o.at === S0.active() && d.ev.defaultPrevented;
      stub.off(); S0.clear();
    },
    // ...a column the report leaves out of copies (the journal's Notes: main.js journalNotesSkip, stood in for V_NAME here): whole
    // columns are copied without it and the notice says so; alone nothing is copied; a block of cells takes it as it shows
    hnotes: async function () {
      var said = [], st0 = window.show_text, P = window.Penumbra, was = P.journalNotesSkip, n = window.__rowsFixture.length, NO = 'This report leaves the Notes column out of copies.';
      window.show_text = function (m) { said.push(String(m)); };
      var skip = true, nm = colId('V_NAME'); P.journalNotesSkip = function (v) { return skip && String(v) === nm; };
      await drag([hd('V_NAME'), hd('V_AMOUNT')]); await sleep(30);
      var tip = function () { var p = seg().querySelector('.pnb-csel-page'); return p ? p.title : null; }, t2 = tip();
      var c = CS().columns(), e = copyEvent(), L = e.text.split('\r\n');
      R.info.two = { n: c && c.n, copies: c && c.copies, notes: c && c.notes, lines: L.length, head: L[0], said: said.slice(-1)[0] };
      R.chk.hnTwo = !!c && c.n === 2 && c.copies === 1 && c.notes === 1 && e.prevented && L.length === n + 1 && L[0] === 'V_AMOUNT' && L[1] === txt(cell(0, 'V_AMOUNT')) && said.slice(-1)[0] === 'Copied 1 column with its heading: all ' + n + ' rows. ' + NO;
      R.chk.hnHtml = e.html.indexOf('V_NAME') < 0 && e.html.indexOf('V_AMOUNT') > 0;
      CS().clear(); CS().selectFrom(hd('V_NAME'), 'col'); await sleep(30); said.length = 0;
      R.info.tips = [t2, tip()];
      R.chk.hnTip = / A copy of the columns takes every row\.$/.test(t2 || '') && /covers them all\.$/.test(tip() || '');   // (alone there is no copy of it)
      var c1 = CS().columns(), e1 = copyEvent(), m1 = copied(function () { return CS().copyColumnOf(cell(0, 'V_NAME')); });
      R.info.one = { copies: c1 && c1.copies, prevented: e1.prevented, text: e1.text, menu: m1, said: said.slice() };
      R.chk.hnAlone = !!c1 && c1.n === 1 && c1.copies === 0 && !e1.prevented && e1.text === '' && m1 === '' && said.length === 2 && said[0] === NO && said[1] === NO;
      await drag([cell(0, 'V_NAME'), cell(1, 'V_AMOUNT')]); await sleep(20);
      var e2 = copyEvent();
      R.chk.hnCells = e2.prevented && e2.text.split('\r\n').length === 2 && e2.text.split('\r\n')[0].split('\t')[0] === txt(cell(0, 'V_NAME'));
      skip = false; await drag([hd('V_NAME'), hd('V_AMOUNT')]); await sleep(30); said.length = 0;
      var e3 = copyEvent(), c3 = CS().columns();
      R.chk.hnKept = c3.copies === 2 && c3.notes === 0 && e3.text.split('\r\n')[0] === 'V_NAME\tV_AMOUNT' && said.slice(-1)[0] === 'Copied 2 columns with their headings: all ' + n + ' rows';
      P.journalNotesSkip = was; window.show_text = st0; CS().clear();
    },
    // (2026-12-16, hssweep) The engine's review. ...a column moved between two selections: the next one's first key (its Ctrl+C)
    // cleared it. One moved under a selection takes it along: the places it is named by hold other cells
    hmove: async function () {
      var n = shownRows().length, A = window.Penumbra.headerMenu;
      // (now: before the watcher has had its turn - a key or a press right after the move)
      async function move(a, before, now) {
        var l = A.layout(), cs = l.cols, i = cs.findIndex(function (c) { return c.colName === a; }), x = cs.splice(i, 1)[0];
        cs.splice(cs.findIndex(function (c) { return c.colName === before; }), 0, x); A.applyLayout(l); if (!now) { await sleep(400); await frames(2); }
      }
      await drag([hd('V_NAME'), hd('V_AMOUNT')]); key('c', { ctrl: true }); var c0 = count(); CS().clear();
      await move('V_STATUS', 'V_NAME');
      R.chk.saneMoved = c0 === 2 * n && cols().indexOf('V_STATUS') === cols().indexOf('V_NAME') - 1;
      await drag([hd('V_NAME'), hd('V_AMOUNT')]); key('c', { ctrl: true }); await sleep(20);
      var L = copyEvent().text.split('\r\n');
      R.info.copy = { count: count(), head: L[0], lines: L.length };
      R.chk.mvCopy = count() === 2 * n && L[0] === 'V_NAME\tV_AMOUNT' && L.length === window.__rowsFixture.length + 1;
      await move('V_STATUS', 'V_DATE', true); var k0 = count(); key('ArrowRight', { shift: true }); var k1 = [count(), hot(), CS().columns() === null]; await sleep(20);
      R.info.key = { before: k0, at: k1, count: count(), hot: hot() };
      R.chk.mvKey = k0 === 2 * n && k1[0] <= 2 && k1[1] === '' && k1[2] && hot() === '' && count() <= 2;
      await sleep(400); CS().clear(); await drag([hd('V_NAME'), hd('V_AMOUNT')]); await move('V_STATUS', 'V_NAME', true); var p0 = count();
      mouse('mousedown', hd('V_DATE'), { ctrl: true }); mouse('mouseup', hd('V_DATE'), { ctrl: true }); mouse('click', hd('V_DATE'), { ctrl: true }); var p1 = [count(), hot()]; await sleep(400);
      R.info.press = { before: p0, at: p1, count: count(), hot: hot() };
      R.chk.mvPress = p0 === 2 * n && p1[0] === n && p1[1] === 'V_DATE' && hot() === 'V_DATE' && count() === n && copyEvent().text.split('\r\n')[0] === 'V_DATE';
      CS().clear();
    },
    // ...a date or a time with a leading zero is no text for Excel; a code with one is
    hdates: async function () {
      var v = ['01/05/2024', '05-JAN-24', '01/2024', '08:15 AM', '01/05/2024 9:15 AM', '05-JAN-2024 08:15', '11/05/2024', '11/05/24', '5-12-2024', '10/2024', '2024-05-01',
        '00123', '0123-45', '01-02', '07/2024 award', '0.75', '01/05/2024-B', '05-12-9876', '11-23-4567', '12-3456', '1-5', '3/4', '10-12-24', '12-34567'], nd = 11;   // (the last ones: an ID, a range, a fraction)
      v.forEach(function (t, i) { cell(i, 'V_NAME').textContent = t; });
      CS().selectFrom(hd('V_NAME'), 'col'); await sleep(20);
      var d = new DOMParser().parseFromString(copyEvent().html, 'text/html'), tds = Array.prototype.slice.call(d.querySelectorAll('td'), 0, v.length);
      var got = tds.map(function (x) { return (/@/.test(x.getAttribute('style') || '') ? 'T ' : '') + x.textContent; });
      R.info.got = got;
      R.chk.dtDates = got.slice(0, nd).join('|') === v.slice(0, nd).join('|');
      R.chk.dtCodes = got.slice(nd).join('|') === ['T 00123', 'T 0123-45', 'T 01-02', 'T 07/2024 award', '0.75', 'T 01/05/2024-B', 'T 05-12-9876', 'T 11-23-4567', 'T 12-3456', 'T 1-5', 'T 3/4', 'T 10-12-24', '12-34567'].join('|');
      CS().clear();
    },
    // ...Shift+arrow keeps the other columns (or cells) picked with Ctrl, and the rows on screen; a block made with the arrow keys
    // goes with a search as any other
    hgrow: async function () {
      var n = shownRows().length, box = document.getElementById('results-wrapper');
      await click(hd('V_ID'), { ctrl: true }); await click(hd('V_AMOUNT'), { ctrl: true }); await click(hd('V_LINK'), { ctrl: true }); await sleep(20);
      var h0 = hot(); box.scrollTop = 1500; await sleep(80); var s0 = box.scrollTop;
      key('ArrowRight', { shift: true }); await sleep(30); var h1 = hot(), s1 = box.scrollTop;
      key('ArrowLeft', { shift: true }); await sleep(30); var h2 = hot();
      key('ArrowLeft', { shift: true }); await sleep(30); var h3 = hot();
      key('Home', { shift: true }); await sleep(30); var h4 = hot();
      key('End', { shift: true }); await sleep(30); var h5 = hot();
      R.info.cols = [h0, h1, h2, h3, h4, h5, s0, s1, count()];
      R.chk.gwOthers = h0 === 'V_ID,V_AMOUNT,V_LINK' && h1 === 'V_ID,V_AMOUNT,V_LINK,V_STATUS' && h2 === h0 && h3 === 'V_ID,V_AMOUNT,V_DATE,V_LINK';
      R.chk.gwEdges = h4 === 'V_ID,V_NAME,V_AMOUNT,V_DATE,V_LINK' && h5 === 'V_ID,V_AMOUNT,V_LINK,V_STATUS';
      R.chk.gwRows = s0 > 1000 && Math.abs(s1 - s0) <= 1;
      CS().clear(); box.scrollTop = 0; await sleep(80);
      await drag([cell(1, 'V_NAME'), cell(2, 'V_AMOUNT')]); await click(cell(5, 'V_NAME'), { ctrl: true }); await sleep(20);
      var c0 = count(); key('ArrowDown', { shift: true }); await sleep(20); var c1 = count(); key('ArrowRight', { shift: true }); await sleep(20);
      R.info.cells = [c0, c1, count()];
      R.chk.gwCells = c0 === 5 && c1 === 6 && count() === 8;
      CS().clear(); CS().activate(cell(2, 'V_NAME')); key('ArrowDown'); key('ArrowDown', { shift: true }); key('ArrowRight', { shift: true }); await sleep(20);
      var b0 = count(); search('Open'); await until(function () { return !!T().querySelector('tbody tr.search-hidden'); }, 8000); await sleep(150);
      R.info.search = [b0, count(), painted().length];
      R.chk.gwSearch = b0 === 4 && count() === 0 && painted().length === 0;
      await clearSearch();
    },
    // ...the totals row drawn again under the same rows leaves the columns picked; a row moved does not
    hfoot: async function () {
      var n = shownRows().length, t = T();
      function foot() { var f = document.createElement('tfoot'), r = t.tBodies[0].rows[0].cloneNode(false); r.innerHTML = t.tHead.rows[0].innerHTML.replace(/<th/g, '<td').replace(/<\/th>/g, '</td>'); f.appendChild(r); return f; }
      if (t.tFoot) { t.tFoot.remove(); } t.appendChild(foot()); await sleep(60);
      await drag([hd('V_NAME'), hd('V_AMOUNT')]); var c0 = count();
      t.replaceChild(foot(), t.tFoot); await sleep(80); var c1 = count();
      t.tFoot.remove(); await sleep(60); t.appendChild(foot()); await sleep(80); var c2 = count();
      t.tBodies[0].appendChild(t.tBodies[0].rows[3]); await sleep(80);
      R.info.foot = [c0, c1, c2, count()];
      R.chk.ftStays = c0 === 2 * n && c1 === c0 && c2 === c0;
      R.chk.ftRows = count() === 0;
      await drag([hd('V_NAME'), hd('V_AMOUNT')]); var c3 = count(), b = t.tBodies[0], nb = b.cloneNode(true); t.replaceChild(nb, b); await sleep(80);
      R.chk.ftBody = c3 === 2 * n && count() === 0;
    },
    // ...the report grouped with columns selected (a key, Quick actions): no copy of a cell carries their tint
    hleave: async function () {
      var n = shownRows().length;
      await drag([hd('V_NAME'), hd('V_AMOUNT')]); key('ArrowRight', { shift: true }); var c0 = count();
      window.Penumbra.groupByColumn('V_STATUS');
      await until(function () { return gtabs().length > 1 && gtabs()[0].getClientRects().length; }, 12000); await sleep(400);
      var q = function (s) { return document.querySelectorAll(s).length; };
      R.info.left = [c0, gtabs().length, count(), q('td.pnb-csel'), q('th.pnb-csel-th'), q('td.pnb-csel-active')];
      R.chk.lvClean = c0 === 3 * n && gtabs().length > 1 && count() === 0 && q('td.pnb-csel') === 0 && q('th.pnb-csel-th') === 0 && q('td.pnb-csel-active') === 0;
    },
    // ...in the middle of a drag: Esc ends it, along the headings and over cells; a search lands; the release never came
    hbreak: async function () {
      var n = shownRows().length, i0 = firstIds(6), esc = 0, see = function (e) { if (e.key === 'Escape') { esc++; } };
      document.addEventListener('keydown', see);
      function left() { return document.querySelectorAll('.pnb-csel, .pnb-csel-th, .pnb-csel-dragin, .pnb-csel-dragcols').length + (document.body.classList.contains('pnb-csel-drag') ? 1 : 0); }
      mouse('mousedown', hd('V_NAME')); mouse('mousemove', hd('V_DATE')); var c0 = count(), cur = getComputedStyle(hd('V_DATE')).cursor, ev = key('Escape'); await sleep(20);
      var c1 = count(); mouse('mousemove', hd('V_AMOUNT')); mouse('mousemove', hd('V_DATE')); var c2 = count(); mouse('mouseup', hd('V_DATE')); mouse('click', hd('V_DATE').parentNode); await sleep(250);
      R.info.heads = [c0, c1, c2, count(), ev.defaultPrevented, esc, left(), cur];
      R.chk.bkHeads = c0 === 3 * n && c1 === 0 && c2 === 0 && count() === 0 && ev.defaultPrevented && esc === 0 && left() === 0 && firstIds(6) === i0;
      R.chk.bkCursor = cur === 'cell' && getComputedStyle(hd('V_DATE')).cursor !== 'cell' && !document.querySelector('table.pnb-csel-dragin');
      // ...the focus elsewhere (a pivot's box: its headings take none)
      var bt = document.createElement('button'); document.body.appendChild(bt); mouse('mousedown', hd('V_NAME')); mouse('mousemove', hd('V_DATE')); c0 = count(); bt.focus(); ev = key('Escape'); await sleep(20);
      R.info.other = [c0, count(), ev.defaultPrevented, esc]; R.chk.bkElse = c0 === 3 * n && count() === 0 && ev.defaultPrevented && esc === 0;
      mouse('mouseup', hd('V_DATE')); mouse('click', hd('V_DATE').parentNode); bt.remove(); await sleep(40);
      mouse('mousedown', cell(2, 'V_NAME')); mouse('mousemove', cell(5, 'V_DATE')); c0 = count(); ev = key('Escape'); await sleep(20);
      c1 = count(); mouse('mousemove', cell(6, 'V_DATE')); mouse('mousemove', cell(5, 'V_DATE')); c2 = count(); mouse('mouseup', cell(5, 'V_DATE')); mouse('click', T().tBodies[0]); await sleep(60);
      R.info.cells = [c0, c1, c2, count(), ev.defaultPrevented, esc, left()];
      R.chk.bkCells = c0 === 12 && c1 === 0 && c2 === 0 && count() === 0 && ev.defaultPrevented && esc === 0 && left() === 0;
      mouse('mousedown', cell(2, 'V_NAME')); mouse('mousemove', cell(5, 'V_DATE')); c0 = count(); search('Open');
      await until(function () { return !!T().querySelector('tbody tr.search-hidden'); }, 8000); await sleep(120);
      c1 = count(); mouse('mousemove', cell(6, 'V_DATE')); c2 = count(); mouse('mouseup', cell(6, 'V_DATE')); mouse('click', T().tBodies[0]); await sleep(40);
      R.info.search = [c0, c1, c2, count(), left()];
      R.chk.bkSearch = c0 === 12 && c1 === 0 && c2 === 0 && count() === 0 && left() === 0;
      await clearSearch();
      mouse('mousedown', cell(2, 'V_NAME')); mouse('mousemove', cell(5, 'V_DATE')); await sleep(10);   // (no release)
      await click(cell(9, 'V_ID'), { ctrl: true }); var din = document.querySelectorAll('.pnb-csel-dragin').length, nc = count();
      mouse('mousedown', cell(2, 'V_NAME')); mouse('mousemove', cell(5, 'V_DATE')); await sleep(10);
      await click(cell(8, 'V_ID')); var a = CS().active() === cell(8, 'V_ID'); c1 = left(); await click(hd('V_NAME')); await sorted(i0);
      R.info.lost = [c1, a, left(), firstIds(6) !== i0, din, nc];
      R.chk.bkLost = din === 0 && nc === 13 && c1 === 0 && a && left() === 0 && firstIds(6) !== i0;
      document.removeEventListener('keydown', see);
    },
    // ...the pointer off the headings: the columns go by its place along them
    hslip: async function () {
      var n = shownRows().length, b = function (k) { return hd(k).getBoundingClientRect(); }, mid = function (k) { return b(k).left + b(k).width / 2; }, up = b('V_NAME').top - 12;
      mouse('mousedown', hd('V_NAME')); at('mousemove', document.body, mid('V_AMOUNT'), up); var r = [hot()];
      at('mousemove', document.body, mid('V_LINK'), up - 40); r.push(hot()); at('mousemove', document.body, mid('V_AMOUNT'), up); r.push(hot());
      mouse('mousemove', cell(3, 'V_DATE')); r.push(hot()); at('mouseup', document.body, mid('V_DATE'), up); at('click', document.body, mid('V_DATE'), up); await sleep(30);
      R.info.slip = [r, count()];
      R.chk.slFollows = r.join('|') === 'V_NAME,V_AMOUNT|V_NAME,V_AMOUNT,V_DATE,V_LINK|V_NAME,V_AMOUNT|V_NAME,V_AMOUNT,V_DATE' && count() === 3 * n;
      // on the row numbers' heading, in one go from the third column: the first one too
      CS().clear(); mouse('mousedown', hd('V_AMOUNT')); mouse('mousemove', document.querySelector('#tableHeader th[data-column="#"]')); var hn = hot(); mouse('mouseup', hd('V_ID')); mouse('click', hd('V_ID').parentNode); await sleep(20);
      R.info.hash = [hn, count()];
      R.chk.slHash = hn === 'V_ID,V_NAME,V_AMOUNT' && count() === 3 * n;
      // rows scrolled under them: the same
      var box = document.getElementById('results-wrapper'); CS().clear(); box.scrollTop = 1200; await sleep(80); up = b('V_NAME').top - 12;
      mouse('mousedown', hd('V_NAME')); at('mousemove', document.body, mid('V_DATE'), up); await sleep(300); var s = hot(); at('mouseup', document.body, mid('V_DATE'), up); await sleep(20);
      R.info.scrolled = [s, box.scrollTop];
      R.chk.slScrolled = s === 'V_NAME,V_AMOUNT,V_DATE' && box.scrollTop === 1200;
      CS().clear(); box.scrollTop = 0;
    },
    // ...the edges of the table's box: a drag held past the right one, the bottom one, the headings goes on adding
    hedge: async function () {
      var box = document.getElementById('results-wrapper'), w0 = box.style.cssText;
      box.style.width = '430px'; box.style.maxWidth = '430px'; box.style.height = '420px'; box.style.maxHeight = '420px'; box.style.overflow = 'scroll'; box.scrollLeft = 0; box.scrollTop = 0; await sleep(200); await frames(3);
      var r = box.getBoundingClientRect(), bars = [box.offsetWidth - box.clientWidth, box.offsetHeight - box.clientHeight], hy = hd('V_ID').getBoundingClientRect().top + 8;
      R.chk.saneBars = bars[0] > 8 && bars[1] > 8 && box.scrollWidth > box.clientWidth + 40;
      async function hold(x, y, ms) { for (var t = Date.now(), i = 0; Date.now() - t < ms; i++) { at('mousemove', document.elementFromPoint(x, y) || document.body, x + (i % 2), y); await sleep(25); } }
      mouse('mousedown', hd('V_ID')); await hold(r.right - 4, hy, 1600); var end = hot(), sl = box.scrollLeft; at('mouseup', box, r.right - 4, hy); await sleep(20);
      R.info.right = [end, sl, box.scrollWidth - box.clientWidth, bars];
      R.chk.edRight = sl > 40 && /,V_STATUS$/.test(end);
      // (cells too: at the edge the pointer is on the box's scroll bar)
      CS().clear(); box.scrollLeft = 0; await sleep(80); var y3 = cell(3, 'V_ID').getBoundingClientRect().top + 8;
      mouse('mousedown', cell(1, 'V_ID')); mouse('mousemove', cell(3, 'V_ID')); var mid = null, mx = box.scrollWidth - box.clientWidth;
      for (var hi = 0; hi < 60 && box.scrollLeft < mx * 0.35; hi++) { at('mousemove', box, r.right - 4 + hi % 2, y3); await sleep(16); }
      await frames(1); mid = [box.scrollLeft, mx, (function () { var q = document.elementFromPoint(r.left + box.clientWidth - 4, y3), t = q && q.closest('td'); return t ? t.classList.contains('pnb-csel') : null; })()];
      await hold(r.right - 4, y3, 1200); var rc = CS().cells(), lastc = rc.length ? rc[rc.length - 1].getAttribute('data-column') : null; sl = box.scrollLeft; at('mouseup', box, r.right - 4, y3); await sleep(20);
      R.info.rightCells = [rc.length, lastc, sl, mid];
      R.chk.edRightCells = mid[0] < mx && mid[2] === true && sl > 40 && lastc === colId('V_STATUS') && rc.length === 18;
      CS().clear(); box.scrollLeft = 0; box.scrollTop = 0; await sleep(80);
      var c = cell(1, 'V_ID'), cx = c.getBoundingClientRect().left + 10; mouse('mousedown', c); mouse('mousemove', cell(3, 'V_ID')); await hold(cx, r.bottom - 5, 1300);
      var nb = count(), st = box.scrollTop, seen = shownRows().filter(function (tr) { return tr.getBoundingClientRect().bottom < r.bottom - bars[1] - 4; }).length; at('mouseup', box, cx, r.bottom - 5); await sleep(20);
      R.info.bottom = [nb, st, seen];
      R.chk.edBottom = st > 100 && nb >= seen - 2 && nb > 15;
      CS().clear(); box.scrollTop = 2000; await sleep(100); var he = hd('V_ID').getBoundingClientRect().bottom, low = shownRows().filter(function (tr) { return tr.getBoundingClientRect().top > he + 60; })[0], lc = low.cells[1], li = shownRows().indexOf(low);
      mouse('mousedown', lc); mouse('mousemove', low.previousElementSibling.cells[1]); await hold(cx, he - 8, 900);
      var nu = count(), su = box.scrollTop, first = shownRows().filter(function (tr) { return tr.getBoundingClientRect().bottom > he + 2; })[0]; at('mouseup', box, cx, he - 8); await sleep(20);
      R.info.top = [nu, su, li, shownRows().indexOf(first)];
      R.chk.edTop = su < 1900 && nu >= li - shownRows().indexOf(first) - 1;
      CS().clear(); box.style.cssText = w0;
    },
    // ...the arrow keys under headings that stay on top: the cell they reach is in sight
    hsight: async function () {
      var box = document.getElementById('results-wrapper'); box.scrollTop = 2000; await sleep(100);
      var he = function () { return hd('V_NAME').getBoundingClientRect().bottom; }, low = shownRows().filter(function (tr) { return tr.getBoundingClientRect().top > he() + 10; })[0], bad = [], d = [];
      CS().activate(low.cells[2]);
      for (var i = 0; i < 10; i++) { key('ArrowUp'); await sleep(15); var y = Math.round(CS().active().getBoundingClientRect().top - he()); d.push(y); if (y < -1) { bad.push(i); } }
      R.info.up = [d, box.scrollTop];
      R.chk.siUp = bad.length === 0 && box.scrollTop < 1900;
      // the box at its end, its last rows below the window: the page goes on
      var w0 = box.style.cssText; CS().clear(); ['height', 'min-height', 'max-height'].forEach(function (k) { box.style.setProperty(k, '1300px', 'important'); }); await sleep(100); window.scrollTo(0, 0); box.scrollTop = box.scrollHeight; await sleep(100);
      var sb = document.getElementById('pnbStatusBar'), foot = function () { return (sb && sb.getClientRects().length) ? Math.min(window.innerHeight, sb.getBoundingClientRect().top) : window.innerHeight; };
      var vis = shownRows().filter(function (tr) { var q = tr.getBoundingClientRect(); return q.bottom < foot() - 10 && q.top > 100; }), off = []; CS().activate(vis[vis.length - 1].cells[2]);
      for (i = 0; i < 6; i++) { key('ArrowDown'); await sleep(15); off.push(Math.round(foot() - CS().active().getBoundingClientRect().bottom)); }
      R.info.down = [off, window.scrollY, box.scrollHeight - box.clientHeight - box.scrollTop];
      R.chk.siDown = off.every(function (x) { return x >= -1; }) && window.scrollY > 60;
      CS().clear(); box.style.cssText = w0; window.scrollTo(0, 0);
    },
    // ...a press on a heading is the browser's own (its focus with it), but marks no text: none of the headings' words can be, until the
    // release, wherever that is - the table's cells stay as they are; a control in a heading is left alone
    hpress: async function () {
      var s = getSelection(), w = document.createTreeWalker(cell(2, 'V_NAME'), NodeFilter.SHOW_TEXT).nextNode(), us = function (k) { return getComputedStyle(hd(k)).userSelect; }, on = function () { return document.querySelectorAll('.pnb-csel-press').length; };
      s.removeAllRanges(); var rg = document.createRange(); rg.setStart(w, 0); rg.setEnd(w, 1); s.addRange(rg);
      cell(0, 'V_ID').setAttribute('tabindex', '-1'); cell(0, 'V_ID').focus(); var u0 = us('V_NAME');
      var ev = mouse('mousedown', hd('V_NAME')), n0 = s.rangeCount, held = [us('V_NAME'), us('V_DATE'), getComputedStyle(cell(2, 'V_NAME')).userSelect], f = document.activeElement; mouse('mouseup', hd('V_NAME')); var free = us('V_NAME');
      R.info.press = [ev.defaultPrevented, n0, u0, held, free, f.tagName];
      R.chk.prHead = !ev.defaultPrevented && n0 === 0 && u0 !== 'none' && held[0] === 'none' && held[1] === 'none' && held[2] !== 'none' && free === u0 && f === cell(0, 'V_ID');
      mouse('mousedown', hd('V_NAME')); mouse('mousemove', hd('V_DATE')); var d = [on(), getComputedStyle(cell(2, 'V_NAME')).userSelect, document.querySelectorAll('.pnb-csel-dragin').length]; mouse('mouseup', document.body); d.push(on());
      mouse('mousedown', hd('V_NAME')); mouse('mousemove', hd('V_DATE')); d.push(on()); key('Escape'); d.push(on()); mouse('mouseup', document.body); CS().clear();
      mouse('mousedown', hd('V_NAME')); d.push(on()); document.body.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, buttons: 0, clientX: 5, clientY: 5 })); d.push(on());
      R.info.ends = d;
      R.chk.prEnds = d.join() === [1, d[1], 0, 0, 1, 0, 1, 0].join() && d[1] !== 'none';
      var own = document.createElement('button'); own.textContent = 'x'; hd('V_DATE').appendChild(own); var e2 = mouse('mousedown', own), c2 = on(); mouse('mouseup', own); own.remove();
      R.chk.prControl = !e2.defaultPrevented && c2 === 0;
    },
    // ...a block of cells dragged up on to the headings in one go has every row up to the first, and goes on along them; the page stays
    hup: async function () {
      var b = function (k) { return hd(k).getBoundingClientRect(); }, box = document.getElementById('results-wrapper'), y0 = window.scrollY, r = [];
      mouse('mousedown', cell(12, 'V_AMOUNT')); mouse('mousemove', cell(9, 'V_AMOUNT')); mouse('mousemove', hd('V_AMOUNT')); await frames(4); r.push(count());
      mouse('mousemove', hd('V_LINK')); await frames(4); r.push(count()); mouse('mouseup', hd('V_LINK')); CS().clear();
      mouse('mousedown', cell(12, 'V_AMOUNT')); mouse('mousemove', cell(9, 'V_AMOUNT')); at('mousemove', document.body, b('V_AMOUNT').left + 20, b('V_AMOUNT').top - 14); await frames(4); r.push(count()); mouse('mouseup', document.body);
      R.info.up = [r, window.scrollY - y0, box.scrollTop];
      R.chk.upRows = r[0] === 13 && r[2] === 13;
      R.chk.upAlong = r[1] === 39;
      R.chk.upStill = window.scrollY === y0 && box.scrollTop === 0;
      CS().clear();
    },
    // ...and off the rows it is at the row and the column nearest the pointer: held well below the last one it takes them all (a scroll's
    // last step brings several at once), let go before the next frame too; on the row numbers the first column, beside the table the
    // last, at the pointer's row. The page stays
    hlow: async function () {
      var box = document.getElementById('results-wrapper'), w0 = box.style.cssText, n = shownRows().length, y0 = window.scrollY, r = [], i;
      box.style.height = box.style.maxHeight = '420px'; box.style.overflow = 'auto'; box.scrollTop = 0; await sleep(200); await frames(3);
      var b = box.getBoundingClientRect(), x = cell(2, 'V_AMOUNT').getBoundingClientRect().left + 12, far = b.bottom + 230;
      R.chk.saneLow = n > 40 && box.scrollHeight > box.clientHeight + 800;
      mouse('mousedown', cell(2, 'V_AMOUNT')); mouse('mousemove', cell(4, 'V_AMOUNT'));
      for (var t = Date.now(); Date.now() - t < 1500;) { at('mousemove', document.body, x + (r.length % 2), far); await sleep(25); }
      var rc = CS().cells(); r.push(rc.length, rc.length && shownRows().indexOf(rc[rc.length - 1].parentNode), new Set(rc.map(function (c) { return c.cellIndex; })).size, window.scrollY - y0);
      at('mouseup', document.body, x, far); CS().clear(); R.info.held = r;
      R.chk.lwHeld = r[0] === n - 2 && r[1] === n - 1 && r[2] === 1 && r[3] === 0;
      // ...the end in sight: past it in one step, and let go at once
      box.scrollTop = box.scrollHeight; await sleep(120);
      mouse('mousedown', cell(n - 6, 'V_AMOUNT')); mouse('mousemove', cell(n - 5, 'V_AMOUNT')); await frames(3); var one = count(); at('mousemove', document.body, x, far); at('mouseup', document.body, x, far);
      R.info.go = [one, count()]; R.chk.lwGo = one === 2 && count() === 6; CS().clear();
      // ...sideways: on the row numbers, then past the right end
      box.scrollTop = 0; await sleep(120); var cs = cols(), ia = cs.indexOf('V_AMOUNT'), hc = hashCell(6), T6 = cell(6, 'V_ID').getBoundingClientRect(), right = T().getBoundingClientRect().right;
      mouse('mousedown', cell(3, 'V_AMOUNT')); mouse('mousemove', cell(4, 'V_AMOUNT')); mouse('mousemove', hc); await frames(3); var s1 = [count(), CS().cells()[0].getAttribute('data-column')];
      at('mousemove', document.body, right + 60, T6.top + 8); await frames(3); var s2 = [count()]; at('mouseup', document.body, right + 60, T6.top + 8);
      R.info.side = [s1, s2, cs.join(), hc && hc.getClientRects().length, right, b.right];
      R.chk.lwHash = s1[0] === 4 * (ia + 1) && s1[1] === colId(cs[0]);
      R.chk.lwBeside = s2[0] === 4 * (cs.length - ia);
      CS().clear(); box.style.cssText = w0;
    },
    // ...under what floats over the table (the strip of floating buttons, put over its last column): the cell there, and the heading
    hstrip: async function () {
      var h = hd('V_STATUS'), q = h.getBoundingClientRect(), s = document.createElement('div'), n = shownRows().length, r = [], x = q.left + q.width / 2;
      s.style.cssText = 'position:fixed;z-index:9997;left:' + q.left + 'px;width:' + q.width + 'px;top:' + (q.top - 10) + 'px;height:260px;background:#777'; document.body.appendChild(s);
      var a = cell(1, 'V_AMOUNT'), z = cell(4, 'V_STATUS').getBoundingClientRect(), y = z.top + z.height / 2, on = document.elementFromPoint(x, y) === s && document.elementFromPoint(x, q.top + q.height / 2) === s;
      mouse('mousedown', a); mouse('mousemove', cell(2, 'V_LINK')); r.push(count()); at('mousemove', s, x, y); await frames(3); r.push(count()); at('mouseup', s, x, y); await sleep(10); CS().clear();
      mouse('mousedown', a); mouse('mousemove', cell(2, 'V_LINK')); at('mousemove', s, x, y); at('mouseup', s, x, y); await sleep(10); r.push(count()); CS().clear();
      mouse('mousedown', hd('V_AMOUNT')); mouse('mousemove', hd('V_LINK')); r.push(hot()); at('mousemove', s, x, q.top + q.height / 2); r.push(hot()); at('mouseup', s, x, q.top + q.height / 2); await sleep(10); r.push(count());
      R.info.strip = [on, r, n]; R.chk.saneOver = on && r[0] === 6;
      R.chk.stCells = r[1] === 16 && r[2] === 16;
      R.chk.stHeads = /V_LINK$/.test(r[3]) && r[4] === 'V_AMOUNT,V_DATE,V_LINK,V_STATUS' && r[5] === 4 * n;
      CS().clear(); s.remove();
    },
    // ...a group: its last rows too, held well below its box, and the page does not run on
    ghlow: async function () {
      var t = gtabs()[0], bx = t.parentNode, n = t.tBodies[0].rows.length, c = gcell(t, 4, 'V_AMOUNT'), y0 = window.scrollY, i;
      var x = c.getBoundingClientRect().left + 12, out = [], far;
      R.chk.saneBox = bx.scrollHeight > bx.clientHeight + 100 && n > 12;
      for (var d = 50; d <= 290; d += 48) {
        bx.scrollTop = 0; await sleep(100); far = bx.getBoundingClientRect().bottom + d;
        mouse('mousedown', c); mouse('mousemove', gcell(t, 6, 'V_AMOUNT'));
        for (i = 0; i < 40; i++) { at('mousemove', document.body, x + i % 2, far); await sleep(20); }
        out.push([count(), window.scrollY - y0]); at('mouseup', document.body, x, far); CS().clear();
      }
      R.info.low = [n, out];
      R.chk.glAll = out.every(function (o) { return o[0] === n - 4; });
      R.chk.glPage = out.every(function (o) { return o[1] === 0; });
    },
    // ...the figures follow what the selected cells hold (one written again, a journal box ticked), not what others do, and wait for a
    // drag to end; cells in another order in their rows are a column moved, and the selection goes
    hfigs: async function () {
      var want = function () { var t = 0; shownRows().forEach(function (tr, i) { t += num(txt(cell(i, 'V_AMOUNT'))) || 0; }); return '$' + t.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }, n = shownRows().length;
      CS().selectFrom(hd('V_AMOUNT'), 'col'); await sleep(60); R.chk.saneSum = val('sum') === want() && count() === n;
      var s0 = val('sum'), v0 = CS().version(); cell(2, 'V_NAME').textContent = 'else'; cell(5, 'V_STATUS').innerHTML = '<b>x</b>'; await sleep(350); var v1 = CS().version();
      cell(2, 'V_AMOUNT').textContent = '$1,000,000.00'; cell(3, 'V_AMOUNT').textContent = '$7.00'; await sleep(350); var v2 = CS().version();
      R.info.text = [s0, val('sum'), want(), v1 - v0, v2 - v1];
      R.chk.fgText = val('sum') === want() && val('sum') !== s0 && v2 - v1 === 1 && count() === n;
      R.chk.fgElse = v1 === v0;
      for (var i = 0; i < 4; i++) { cell(i, 'V_STATUS').classList.add('journal-toggle-col'); cell(i, 'V_STATUS').innerHTML = '<button type="button" class="journal-toggle-box" aria-checked="false"></button>'; }
      CS().clear(); await sleep(200); CS().selectFrom(hd('V_STATUS'), 'col'); await sleep(60); var b0 = val('sum'), bx = cell(1, 'V_STATUS').firstElementChild;
      bx.setAttribute('aria-checked', 'true'); bx.classList.add('is-on'); await sleep(350);
      R.info.box = [b0, val('sum')];
      R.chk.fgBox = b0 === '0' && val('sum') === '1';
      CS().clear(); mouse('mousedown', cell(1, 'V_AMOUNT')); mouse('mousemove', cell(4, 'V_AMOUNT')); var d0 = val('sum'); cell(2, 'V_AMOUNT').textContent = '$5.00'; await sleep(300); var d1 = val('sum'), c1 = count();
      mouse('mouseup', cell(4, 'V_AMOUNT')); await sleep(350); var t4 = 0; for (i = 1; i < 5; i++) { t4 += num(txt(cell(i, 'V_AMOUNT'))); }
      R.info.drag = [d0, d1, c1, val('sum'), t4];
      R.chk.fgDrag = d1 === d0 && c1 === 4 && Math.abs(num(val('sum')) - t4) < 0.01;
      CS().selectFrom(hd('V_NAME'), 'col'); await sleep(60); var c0 = count(), k = cols().indexOf('V_STATUS') + 1;
      Array.prototype.forEach.call(T().rows, function (tr) { if (tr.cells.length > k) { tr.insertBefore(tr.cells[k], tr.cells[1]); } }); await sleep(350);
      R.info.moved = [c0, count(), painted().length, hot(), cols().join()];
      R.chk.fgMoved = c0 === n && cols()[0] === 'V_STATUS' && count() === 0 && painted().length === 0 && !segShown();
    },
    // ...a column of a pivot picked from its Grand Total row: Shift+arrow grows it as from any other
    phfoot: async function () {
      var f = document.querySelector('#pivotResultTable tfoot td[data-col-key="Closed"]'), n = prows().length, r = [];
      CS().activate(f); key(' ', { ctrl: true }); r.push(count()); key('ArrowRight', { shift: true }); r.push(count()); key('End', { shift: true }); r.push(count()); key('ArrowLeft', { shift: true }); r.push(count());
      R.info.foot = [r, n, CS().active() === f];
      R.chk.pfGrows = r.join() === [n, 2 * n, 4 * n, 3 * n].join() && CS().active() === f;
      CS().clear();
    },
    // ...over a group's headings at their own place there is nothing above: the page stays
    ghedge: async function () {
      var t = gtabs()[1], bx = t.parentNode, h = t.tHead.querySelector('th[data-colname="V_NAME"]');
      bx.scrollTop = 0; window.scrollBy(0, bx.getBoundingClientRect().top - 260); await sleep(200);
      var b = h.getBoundingClientRect(), y0 = window.scrollY, p0 = Math.round(b.top), c = gcell(t, 3, 'V_NAME');
      R.chk.saneScrolled = y0 > 100 && bx.scrollTop === 0 && bx.scrollHeight > bx.clientHeight + 100 && b.top > 200 && Math.abs(t.tHead.getBoundingClientRect().top - b.top) < 2;
      mouse('mousedown', c); mouse('mousemove', gcell(t, 2, 'V_NAME'));
      for (var i = 0; i < 24; i++) { at('mousemove', h, b.left + 20 + i % 2, b.top + 6); await sleep(25); }
      R.info.edge = [y0, window.scrollY, p0, Math.round(h.getBoundingClientRect().top), count()];
      R.chk.geStill = Math.abs(window.scrollY - y0) <= 1 && Math.abs(h.getBoundingClientRect().top - p0) <= 1 && count() === 4;
      at('mouseup', h, b.left + 20, b.top + 6); CS().clear();
      // the arrow keys: the group's box at its top and gone up under the page's own bar, whose edge its headings keep to: the page
      // comes down for the rows above
      bx.scrollTop = 0; window.scrollBy(0, bx.getBoundingClientRect().top - 12); await sleep(200);
      var over = [], at0 = h.getBoundingClientRect().top - bx.getBoundingClientRect().top, rw = Array.prototype.slice.call(t.tBodies[0].rows).filter(function (tr) { return tr.getBoundingClientRect().top > h.getBoundingClientRect().bottom + 40; })[0], k0 = rw.rowIndex;
      CS().activate(gcell(t, Array.prototype.indexOf.call(t.tBodies[0].rows, rw), 'V_NAME'));
      for (i = 0; i < k0; i++) { key('ArrowUp'); await frames(2); if (CS().active().closest('table') === t)   /* (main.js moves such a heading a frame after the page) */ { over.push(Math.round(CS().active().getBoundingClientRect().top - h.getBoundingClientRect().bottom)); } }
      R.info.up = [Math.round(at0), k0, over, bx.scrollTop];
      R.chk.geUp = at0 > 60 && over.length >= 3 && over.every(function (x) { return x >= -1; });
      CS().clear();
      // ...and below its last row nothing more
      var last = gcell(t, t.tBodies[0].rows.length - 1, 'V_NAME'); bx.scrollTop = bx.scrollHeight; window.scrollBy(0, last.getBoundingClientRect().bottom - window.innerHeight / 2); await sleep(200);
      y0 = window.scrollY; var lb = last.getBoundingClientRect(), low = window.innerHeight - 4;
      mouse('mousedown', gcell(t, t.tBodies[0].rows.length - 3, 'V_NAME')); mouse('mousemove', last);
      for (i = 0; i < 24; i++) { at('mousemove', document.elementFromPoint(lb.left + 20, low) || document.body, lb.left + 20 + i % 2, low); await sleep(25); }
      R.info.down = [y0, window.scrollY, count(), document.documentElement.scrollHeight - window.innerHeight];
      R.chk.geDown = R.info.down[3] > y0 + 200 && window.scrollY === y0 && count() === 3;
      at('mouseup', document.body, lb.left + 20, low); CS().clear();
    },
    // ...a pivot value whose label is '#' is a column; Shift+arrow after a heading over two columns keeps both
    p2hash: async function () {
      var ths = Array.prototype.slice.call(pT().tHead.querySelectorAll('th')), n = prows().length;
      function words(th) { return th.textContent.replace(/[\u25b2\u25bc]/g, '').trim(); }
      var top = ths.filter(function (th) { return words(th) === 'Open'; })[0]; R.chk.saneHash = !!top && top.colSpan === 2 && ths.filter(function (th) { return words(th) === '#'; }).length >= 3;
      await click(top, { ctrl: true }); await sleep(30); var L = copyEvent().text.split('\r\n');
      R.info.copy = [L[0], L[1], count(), 2 * n];
      R.chk.p2Hash = count() === 2 * n && L[0].split('\t').length === 2 && L[1].split('\t').length === 2 && L[1].split('\t')[0] !== '';
      CS().clear(); var b = top.getBoundingClientRect();
      at('mousedown', top, b.right - 14, b.top + 8, { ctrl: true }); at('mouseup', top, b.right - 14, b.top + 8, { ctrl: true }); at('click', top, b.right - 14, b.top + 8, { ctrl: true }); await sleep(30);
      var c0 = count(); key('ArrowRight', { shift: true }); await sleep(20); var c1 = count(); key('ArrowLeft', { shift: true }); await sleep(20); var c2 = count(); key('ArrowLeft', { shift: true }); await sleep(20);
      R.info.grow = [c0, c1, c2, count(), n];
      R.chk.p2Grow = c0 === 2 * n && c1 === 3 * n && c2 === 2 * n && count() === 3 * n;
      // a drag along the upper headings that slips above them keeps to those: each takes its two columns; on the lower ones one each
      CS().clear(); var next = top.nextElementSibling, nb = next.getBoundingClientRect(), lows = ths.filter(function (th) { return th.colSpan === 1 && th.getBoundingClientRect().top > nb.top + 5; }), lo = lows.filter(function (th) { return th.getBoundingClientRect().left >= nb.left - 2; })[0], lb = lo.getBoundingClientRect(), s = [];
      mouse('mousedown', top); mouse('mousemove', next); s.push(count()); at('mousemove', document.body, nb.left + 14, nb.top - 7); s.push(count()); at('mousemove', document.body, lb.left + 14, lb.top + 8); s.push(count()); mouse('mouseup', document.body);
      R.info.slip = [s, words(next), next.colSpan, words(lo)];
      R.chk.p2Slip = next.colSpan === 2 && s.join() === [4 * n, 4 * n, 3 * n].join();
    },
    // ...a breakdown sorted by its row numbers and another column: the first is still no column
    pdhash: async function () {
      await click(document.querySelector('#pivotResultTable tfoot td[data-grand-total]'));
      var ok = await until(function () { return document.querySelector('.infobox-overlay table.infobox-drill-table tbody tr'); }, 8000);
      if (!ok) { R.chk.saneRank = false; return; }
      var dt = document.querySelector('.infobox-overlay table.infobox-drill-table'), hs = function () { return Array.prototype.slice.call(dt.tHead.rows[0].cells); }, n = dt.tBodies[0].rows.length;
      await click(hs()[0]); await sleep(150); await click(hs()[2], { shift: true }); await sleep(250);
      R.info.head = [hs()[0].textContent.trim(), hs()[2].textContent.trim()];
      R.chk.saneRank = /^#\s*\S*1/.test(hs()[0].textContent.trim());
      await drag([hs()[2], hs()[0]]); await sleep(30); var L = copyEvent().text.split('\r\n'), c = CS().columns();
      R.info.cols = [L[0], c && c.n, count(), n];
      R.chk.pdRank = !!c && c.n === 2 && count() === 2 * n && L[0].split('\t').length === 2 && !/^#/.test(L[0]);
    },
    // ...the row labels of a wide pivot stay at its left: the cell the Left arrow reaches comes out from under them
    p2side: async function () {
      var t = pT(), box = t.parentElement, w0; while (box && !/auto|scroll/.test(getComputedStyle(box).overflowX)) { box = box.parentElement; }
      w0 = box.style.cssText; box.style.setProperty('width', '430px', 'important'); box.style.setProperty('max-width', '430px', 'important'); await sleep(150); await frames(3);
      var labs = Array.prototype.filter.call(t.tHead.rows[0].cells, function (c) { return /pivot-sticky-col/.test(c.className) && c.getBoundingClientRect().width; }), lab = labs[labs.length - 1];
      // (the second label column's place, as main.js sets it from the first one's width)
      t.querySelectorAll('.pivot-sticky-col-2').forEach(function (c) { c.style.left = (labs[0].getBoundingClientRect().width - 1) + 'px'; }); await frames(2);
      var edge = function () { return lab.getBoundingClientRect().right; }, tr = prow(1), cs = Array.prototype.filter.call(tr.cells, function (c) { return getComputedStyle(c).position !== 'sticky' && c.getClientRects().length; }), off = [];
      box.scrollLeft = 0; await sleep(60); R.chk.saneSide = labs.length === 2 && cs.length > 3 && box.scrollWidth > box.clientWidth + 200 && cs[cs.length - 1].getBoundingClientRect().left > box.getBoundingClientRect().right;
      CS().activate(cs[0]); for (var i = 1; i < cs.length; i++) { key('ArrowRight'); await sleep(12); } var far = box.scrollLeft;
      for (i = cs.length - 2; i >= 0; i--) { key('ArrowLeft'); await sleep(12); var a = CS().active(); if (a !== cs[i]) { off.push('not cell ' + i); } off.push(Math.round(a.getBoundingClientRect().left - edge())); }
      R.info.side = [cs.length, far, box.scrollLeft, off];
      R.chk.sdSeen = far > 150 && off.every(function (x) { return x >= -1; });
      CS().clear(); box.style.cssText = w0;
    },
    // ...a breakdown's totals row sticks to the lower edge of its box, over the last rows there: a drag held below it or on it takes
    // them all, and the cell the Down arrow reaches is in sight
    pdlow: async function () {
      await click(document.querySelector('#pivotResultTable tfoot td[data-grand-total]'));
      var ok = await until(function () { return document.querySelector('.infobox-overlay table.infobox-drill-table tbody tr'); }, 8000);
      if (!ok) { R.chk.saneLong = false; return; }
      var dt = document.querySelector('.infobox-overlay table.infobox-drill-table'), b = dt.tBodies[0].rows, n = b.length, ft = dt.tFoot.rows[0].cells[2], sc = dt.parentElement, i;
      while (sc && !(sc.scrollHeight > sc.clientHeight + 100 && /auto|scroll/.test(getComputedStyle(sc).overflowY))) { sc = sc.parentElement; }
      var f0 = ft.getBoundingClientRect(), x = b[2].cells[3].getBoundingClientRect().left + 10;
      R.chk.saneLong = !!sc && n > 40 && getComputedStyle(ft).position === 'sticky' && f0.bottom < b[n - 1].getBoundingClientRect().top;
      async function hold(y, ms) { for (var t = Date.now(), k = 0; Date.now() - t < ms || (sc.scrollTop < sc.scrollHeight - sc.clientHeight - 2 && Date.now() - t < 20000); k++) { at('mousemove', document.elementFromPoint(x, y) || document.body, x + k % 2, y); await sleep(20); } at('mouseup', document.elementFromPoint(x, y) || document.body, x, y); }
      mouse('mousedown', b[2].cells[2]); mouse('mousemove', b[4].cells[3]); await hold(f0.bottom + 260, 800);
      var c = CS().cells(); R.info.below = [n, c.length, c.length && c[c.length - 1].parentNode.rowIndex - b[0].rowIndex, Math.round(sc.scrollTop), sc.scrollHeight - sc.clientHeight];
      R.chk.pwAll = c.length === 2 * (n - 2) && c[c.length - 1].parentNode === b[n - 1];
      CS().clear(); sc.scrollTop = sc.scrollHeight - sc.clientHeight - 150; await sleep(120);
      var y0 = ft.getBoundingClientRect().top, vis = Array.prototype.filter.call(b, function (r) { return r.getBoundingClientRect().bottom < y0 - 60; }).pop(), k0 = Array.prototype.indexOf.call(b, vis);
      mouse('mousedown', vis.cells[2]); mouse('mousemove', b[k0 + 1].cells[3]); await hold(y0 + 12, 700);
      c = CS().cells(); R.info.on = [k0, c.length, Math.round(sc.scrollTop)];
      R.chk.pwOn = c.length === 2 * (n - k0);
      // ...let go on it at once: up to the last row in sight, not the one it hides
      CS().clear(); sc.scrollTop = 0; await sleep(100); sc.scrollTop = b[20].getBoundingClientRect().bottom - ft.getBoundingClientRect().top; await sleep(120); y0 = ft.getBoundingClientRect().top;
      mouse('mousedown', b[17].cells[2]); mouse('mousemove', b[18].cells[2]); at('mousemove', ft, x, y0 + 14); at('mouseup', ft, x, y0 + 14);
      c = CS().cells(); R.info.seen = [Math.round(b[20].getBoundingClientRect().bottom - y0), c.length && c[c.length - 1].parentNode.rowIndex - b[0].rowIndex];
      R.chk.pwSeen = c.length > 0 && c[c.length - 1].parentNode === b[20];
      CS().clear(); sc.scrollTop = 0; await sleep(120); CS().activate(b[0].cells[2]); var under = [];
      for (i = 0; i < 30; i++) { key('ArrowDown'); await sleep(10); under.push(Math.round(CS().active().getBoundingClientRect().bottom - ft.getBoundingClientRect().top)); }
      R.info.keys = [CS().active().parentNode.rowIndex - b[0].rowIndex, Math.max.apply(null, under), Math.round(sc.scrollTop)];
      R.chk.pwDown = R.info.keys[0] === 30 && R.info.keys[1] <= 1 && sc.scrollTop > 100;
      CS().clear();
    },
    // ...a pivot's row field folded away (every group above it closed) is no column of the selection
    phfix: async function () {
      var keys = pkeys(), ths = Array.prototype.slice.call(pT().tHead.querySelectorAll('th'));
      function lab(i) { return ths.filter(function (th) { return th.getAttribute('data-row-field') === String(i); })[0]; }
      function ph(t) { return ths.filter(function (th) { return th.textContent.replace(/[\u25b2\u25bc\u25b6\u25c0]/g, '').trim() === t; })[0]; }
      await drag([lab(0), ph('Closed')]); await sleep(30);
      var L0 = copyEvent().text.split('\r\n');
      // every group of the first level closed, one by one
      for (var guard = 0, tg; guard < 30 && (tg = pT().querySelector('tbody td[data-row-field="0"] .pivot-collapse-toggle[aria-expanded="true"]')); guard++) { $(tg).trigger('click'); await sleep(30); }
      R.info.closed = guard;
      await sleep(400);
      var folded = lab(1).classList.contains('pivot-row-field-minimized'), w = lab(1).getBoundingClientRect().width;
      R.info.fold = { folded: folded, w: w, rows: prows().length, wide: L0[0].split('\t').length };
      R.chk.saneFolded = folded && w < 2 && L0[0].split('\t').length === 3;
      await drag([lab(0), ph('Closed')]); await sleep(30);
      var c = CS().columns(), L = copyEvent().text.split('\r\n');
      R.info.cols = { n: c && c.n, head: L[0], l1: L[1], count: count() };
      R.chk.pxFolded = !!c && c.n === 2 && L[0].split('\t').length === 2 && L[0].split('\t')[1] === 'Closed' && L.length === prows().length + 1;
      // the arrows go straight from the label to the first value
      CS().clear(); var first = prow(0).querySelector('td[data-row-field="0"]') || prow(0).cells[0];
      CS().activate(first); key('ArrowRight'); await sleep(30);
      var to = CS().active();
      R.info.to = to && [to.getAttribute('data-col-key'), to.getAttribute('data-row-field')];
      R.chk.pxArrow = !!to && to.getAttribute('data-col-key') === 'Closed';
      CS().clear();
    },
    // ...a breakdown closed with its columns selected takes them along; a dialog's sample table is not "all" its rows
    pdhfix: async function () {
      var said = [], st0 = window.show_text; window.show_text = function (m) { said.push(String(m)); };
      await click(document.querySelector('#pivotResultTable tfoot td[data-grand-total]'));
      var ok = await until(function () { return document.querySelector('.infobox-overlay table.infobox-drill-table tbody tr'); }, 8000);
      R.chk.saneOpen = !!ok;
      if (!ok) return;
      var dt = document.querySelector('.infobox-overlay table.infobox-drill-table'), ov = dt.closest('.infobox-overlay'), hs = dt.tHead.rows[0].cells, n = dt.tBodies[0].rows.length;
      await drag([hs[1], hs[2]]); await sleep(60);
      copyEvent(); var s1 = said.slice(-1)[0];
      R.chk.pxAll = s1 === 'Copied 2 columns with their headings: all ' + n + ' rows';
      var had = count(), shown = segShown(), bd = ov.querySelector('.close-infobox, .infobox-close, .modal-close, [aria-label="Close"], .close-btn');
      R.info.close = bd ? bd.className : ov.innerHTML.slice(0, 300);
      if (bd) { bd.click(); } else { ov.remove(); }
      await until(function () { return !document.body.contains(dt); }, 3000); await sleep(60);
      var p = copyEvent();
      R.info.closed = { had: had, shown: shown, gone: !document.body.contains(dt), now: count(), seg: segShown(), taken: p.prevented };
      R.chk.pxClosed = had === 2 * n && shown && !document.body.contains(dt) && count() === 0 && !segShown() && !p.prevented && !CS().columns();
      // Add rows' first 5 rows, Table Info's: not a breakdown
      var d = document.createElement('div'); d.className = 'modal-prompt-overlay infobox-overlay'; d.style.cssText = 'position:fixed;left:50px;top:50px;z-index:100000;background:#fff;';
      d.innerHTML = '<table class="infobox-drill-table"><thead><tr><th>A</th><th>B</th></tr></thead><tbody>' + [1, 2, 3, 4, 5].map(function (i) { return '<tr><td>a' + i + '</td><td>b' + i + '</td></tr>'; }).join('') + '</tbody></table>';
      document.body.appendChild(d); await sleep(60);
      var st = d.querySelector('table'); await drag([st.tHead.rows[0].cells[0], st.tHead.rows[0].cells[1]]); await sleep(40);
      var q = copyEvent(), s2 = said.slice(-1)[0];
      R.info.sample = { count: count(), said: s2 };
      R.chk.pxSample = count() === 10 && q.text.split('\r\n').length === 6 && s2 === 'Copied 2 columns with their headings: 5 rows';
      // (2026-12-28, faultfix4) the module looks again over the frames after a drag: let them pass, or one of them sees the table go and the watch on its size (hg-size) is not needed
      await frames(8);
      d.remove(); await sleep(60);
      R.chk.pxSampleGone = count() === 0 && !segShown();
      window.show_text = st0;
    },

    // Every row on one page: a 300 x 6 drag stays quick.
    big: async function () {
      var rows = shownRows();
      R.chk.saneAll = rows.length === 300;
      var t0 = performance.now();
      await drag([cell(0, 'V_ID'), cell(150, 'V_AMOUNT'), cell(299, 'V_STATUS')]);
      var ms = performance.now() - t0;
      R.chk.bigCount = count() === 300 * 6;
      R.chk.bigFast = ms < 1500;
      var t1 = performance.now(); var p = CS().payload(); var ms2 = performance.now() - t1;
      R.chk.bigCopy = p.rows === 300 && p.cols === 6 && ms2 < 1500;
      R.info = { dragMs: Math.round(ms), copyMs: Math.round(ms2) };
    }
  };
  function blurAll() { var a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); }
  // round 3: a key on whatever has the focus (as the browser sends it)
  function key(k, o) {
    o = o || {};
    var ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, shiftKey: !!o.shift, ctrlKey: !!o.ctrl, metaKey: !!o.meta });
    (document.activeElement || document.body).dispatchEvent(ev);
    return ev;
  }
  // (2026-12-16, hssweep) the text fn() puts on the clipboard by execCommand('copy') (a click on a menu's item)
  function copied(fn) {
    var got = '', f = document.execCommand;
    document.execCommand = function (c) {
      if (c !== 'copy') return f.apply(document, arguments);
      var dt = new DataTransfer(), ev = new ClipboardEvent('copy', { clipboardData: dt, bubbles: true, cancelable: true });
      document.dispatchEvent(ev); got = dt.getData('text/plain'); return true;
    };
    try { fn(); } finally { document.execCommand = f; }
    return got;
  }
  // (2026-12-05, delhide) a stand-in column menu: offerHide records its calls and answers st.ret; del() presses a key
  // (Delete unless named) on whatever has the focus, with any KeyboardEvent options: { ev, n: the calls it made, o: the first }
  function dhStub() {
    var st = { ret: true, calls: [] };
    window.Penumbra.colMenu = { offerHide: function (o) {
      var l = (o.lists || []).filter(function (x) { return x.T === o.at.closest('table'); })[0];   // (hssweep)
      st.calls.push(l ? { lists: o.lists, at: o.at, T: l.T, col: l.cols[0] && l.cols[0].id, cols: l.cols.map(function (c) { return c.id; }) } : o); return st.ret;
    }, isOpen: function () { return false; } };
    st.del = function (k, o) {
      st.calls.length = 0;
      var ev = new KeyboardEvent('keydown', Object.assign({ key: k || 'Delete', bubbles: true, cancelable: true }, o || {}));
      (document.activeElement || document.body).dispatchEvent(ev);
      return { ev: ev, n: st.calls.length, o: st.calls[0] || null };
    };
    st.off = function () { delete window.Penumbra.colMenu; };
    return st;
  }
  // (2026-12-16, headsel) a heading by its name; the headings tinted, by name; the first rows by V_ID; a sort settled; is a
  // cell in one of these columns; a copy a click makes of its own: what it put on the clipboard (the app's own copy event)
  function hd(name) { return document.querySelector('#tableHeader th[data-colname="' + name + '"]'); }
  function hot() { return Array.prototype.map.call(document.querySelectorAll('th.pnb-csel-th'), function (th) { return th.getAttribute('data-colname') || th.textContent.replace(/[\u25b2\u25bc]/g, '').trim(); }).join(); }
  function firstIds(n) { return shownRows().slice(0, n).map(function (tr) { return txt(tr.querySelector('td[data-column="' + colId('V_ID') + '"]')); }).join(); }
  function gfirst(t) { return Array.prototype.slice.call(t.tBodies[0].rows, 0, 6).map(function (tr) { return txt(tr.querySelector('td[data-column="' + colId('V_ID') + '"]')); }).join(); }
  async function sorted(was) { await until(function () { return firstIds(8) !== was; }, 6000); await sleep(120); await frames(2); }
  function inCols(td, names) { return !!td && names.map(colId).indexOf(td.getAttribute('data-column')) >= 0; }
  function copyCatch(run) {
    var got = { text: '', html: '', ret: null }, f = document.execCommand;
    document.execCommand = function (c) {   // a headless page has no user activation: the copy event the browser would send
      if (c !== 'copy') { return f.apply(document, arguments); }
      var dt = new DataTransfer(), ev = new ClipboardEvent('copy', { clipboardData: dt, bubbles: true, cancelable: true });
      document.dispatchEvent(ev); got.text = dt.getData('text/plain'); got.html = dt.getData('text/html');
      return true;
    };
    try { got.ret = run(); } finally { document.execCommand = f; }
    return got;
  }
  // round 2 helpers: the grouped view's tables, the pivot's rows and cells
  function gtabs() { return Array.prototype.slice.call(document.querySelectorAll('#groupedResultsContainer .group-content > table')); }
  function gcell(t, r, name) {
    var rows = Array.prototype.filter.call(t.tBodies[0].rows, function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none'; });
    return rows[r] ? rows[r].querySelector('td[data-column="' + colId(name) + '"]') : null;
  }
  function pT() { return document.getElementById('pivotResultTable'); }
  function prows() { return Array.prototype.filter.call(pT().tBodies[0].rows, function (tr) { return tr.style.display !== 'none' && tr.getClientRects().length; }); }
  function prow(r) { return prows()[r]; }
  function pcell(r, k) { return prow(r).querySelector('td[data-col-key="' + k + '"]'); }
  function plabel(r, lvl) { return prow(r).querySelector('td[data-row-field="' + lvl + '"]'); }
  function pkeys() { var s = []; prow(0).querySelectorAll('td[data-col-key]').forEach(function (td) { s.push(td.getAttribute('data-col-key')); }); return s; }
  function num(t) { return parseFloat(String(t).replace(/[$,]/g, '')); }
  function probe(sel) {
    var box = document.querySelector(sel), tabs = box.querySelectorAll("table");
    R.info.tables = tabs.length;
    R.info.ids = Array.prototype.map.call(tabs, function (t) { return (t.id || "") + "." + t.className + " parent=" + t.parentNode.className; }).slice(0, 6);
    var t = tabs[0];
    R.info.head = t.tHead ? t.tHead.outerHTML.slice(0, 2500) : null;
    R.info.body = Array.prototype.slice.call(t.tBodies[0].rows, 0, 6).map(function (r) { return r.outerHTML.slice(0, 1400); });
    R.info.foot = t.tFoot ? t.tFoot.outerHTML.slice(0, 1500) : null;
    R.info.nbody = t.tBodies[0].rows.length;
    R.info.wrapper = box.innerHTML.slice(0, 1500);
  }
  function cols() { return Array.prototype.filter.call(document.querySelectorAll('#tableHeader th'), function (th) { return th.style.display !== 'none' && th.getAttribute('data-column') !== '#'; }).map(function (th) { return th.getAttribute('data-colname'); }); }
  function rowWith(name, text) { var rs = shownRows(); for (var i = 0; i < rs.length; i++) { var td = rs[i].querySelector('td[data-column="' + colId(name) + '"]'); if (td && txt(td) === text) return i; } return -1; }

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
    R.hookErr = [window.__HC_ERR, window.__HC_ERR2].filter(Boolean).join('; ');
    R.missing = window.__HC_MISSING || [];
    window.__HCRESULT = R;
    window.__HCDONE = true;
    document.getElementById('out').textContent = 'DONE';
  })();
})();
