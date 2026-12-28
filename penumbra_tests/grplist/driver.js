// grplist suite - browser half (2026-10-03). Runs ONE scenario (?scn=) against
// the main.js + js/penumbra_grouplist.js the page loaded and publishes
//   window.__HCRESULT = { scn, chk: {name: bool}, info: {...}, errors: [...] }
// and window.__HCDONE = true. run.py asserts every chk on the candidate (L-*)
// and no page errors (E-*); --control loads the build before (no module), where
// the List checks must go red.
(function () {
  var HC = window.__HC || {};
  var SCN = window.__SCN;
  var R = { scn: SCN, chk: {}, info: {}, notes: [] };
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function frames(n) { var p = Promise.resolve(); for (var i = 0; i < (n || 3); i++) p = p.then(function () { return new Promise(function (r) { requestAnimationFrame(function () { r(); }); }); }); return p; }
  function hides() { return window.__HC_HIDES || 0; }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(20); return fn(); }

  function root() { return document.getElementById('groupedResultsContainer'); }
  function list() { return document.getElementById('pnbGroupList'); }
  function top() { return Array.prototype.slice.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper[data-group-depth="0"]')); }
  function kids(w) { return Array.prototype.slice.call(w.querySelectorAll(':scope > .group-content > .group-wrapper')); }
  function drawn(w) { return getComputedStyle(w).display !== 'none'; }
  function shownTop() { return top().filter(drawn); }
  function items() { return Array.prototype.slice.call(document.querySelectorAll('#pnbGroupList .pnb-gl-item')); }
  function selected() { return document.querySelector('#groupedResultsContainer .group-wrapper.pnb-gl-sel'); }
  // grplist10: the headings of a table that are cut short, to the SUB-PIXEL - the label's
  // last letter past the content box (an ellipsis is drawn for a fraction of a pixel, which
  // the integer scrollWidth never showed), anything clipped, or the absolutely positioned
  // sort icon (main.css ~20670) starting before the label's end
  function cutHeads(ths) {
    return ths.filter(function (h) {
      if (h.scrollWidth > h.clientWidth) { return true; }
      var cs = getComputedStyle(h), hr = h.getBoundingClientRect(), tn = null;
      for (var q = h.childNodes.length - 1; q >= 0; q--) { if (h.childNodes[q].nodeType === 3 && h.childNodes[q].textContent.trim()) { tn = h.childNodes[q]; break; } }
      if (!tn) { return false; }
      var rg = document.createRange(); rg.selectNodeContents(tn);
      var tr = rg.getBoundingClientRect();
      if (tr.right > hr.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth) + 0.01) { return true; }
      var ic = h.querySelector(':scope > .sort-icon');
      return !!ic && ic.getBoundingClientRect().left < tr.right + 2;
    }).map(function (h) { return h.getAttribute('data-colname') + ':' + Math.round(h.getBoundingClientRect().width) + ' ' + h.style.width + '/' + h.style.getPropertyPriority('width'); });
  }
  function keyOf(w) { return w ? w.getAttribute('data-group-key') : null; }
  // pdfnest: what each page of the grouped PDF should be - the innermost groups the search keeps, in order,
  // titled with the groups they sit in and their own count; their rows the search keeps
  // a band's own text without its summary and count - how the PDF reads a band
  function bandName(w) { var h = w.querySelector(':scope > .group-header'); if (!h) { return ''; } var c = h.cloneNode(true);
    Array.prototype.forEach.call(c.querySelectorAll('.group-agg-summary, .group-count'), function (n) { n.parentNode.removeChild(n); }); return String(c.textContent || '').trim(); }
  function expectPages() {
    return Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper.group-leaf'), function (w) { return !w.closest('.search-hidden'); }).map(function (w) {
      var names = [], a = w.parentElement ? w.parentElement.closest('.group-wrapper') : null;
      for (; a; a = a.parentElement ? a.parentElement.closest('.group-wrapper') : null) { names.unshift(bandName(a)); }
      names.push(bandName(w));
      var cel = w.querySelector(':scope > .group-header .group-count'), cnt = cel ? String(cel.textContent || '').trim() : '';
      var rows = w.querySelectorAll(':scope > .group-content > table > tbody > tr:not(.search-hidden)').length;
      return { title: names.join(' \u203A ') + (cnt ? ' (' + cnt + ' ' + (cnt === '1' ? 'item' : 'items') + ')' : ''), rows: rows };
    });
  }
  // The grouped PDF's pages: each page's title (the text at y=30, left) and its tables' body sizes, from the
  // REAL generatePdfContent through a wrapped jsPDF (the document's own text / autoTable / addPage).
  var pdfLibs = false;
  async function capturePdf() {
    if (!pdfLibs) { await HC.loadScript('js/jspdf-2.5.1.umd.min.js'); await HC.loadScript('js/jspdf-autotable-3.5.23.min.js'); pdfLibs = true; }
    var Orig = window.__pnbJsPDF || window.jspdf.jsPDF; window.__pnbJsPDF = Orig;
    var pages = [], cur = null;
    window.jspdf.jsPDF = function () {
      var doc = new (Function.prototype.bind.apply(Orig, [null].concat(Array.prototype.slice.call(arguments))))();
      var oT = doc.text, oA = doc.autoTable, oP = doc.addPage;
      cur = { title: null, tables: [] }; pages.push(cur);
      doc.text = function (tx, x, y) { if (y === 30 && x === 14 && cur && cur.title === null) { cur.title = String(tx); } return oT.apply(this, arguments); };
      doc.autoTable = function (o) { if (cur) { cur.tables.push({ rows: o && o.body ? o.body.length : -1, cols: o && o.head && o.head[0] ? o.head[0].length : 0 }); } return oA.apply(this, arguments); };
      doc.addPage = function () { cur = { title: null, tables: [] }; pages.push(cur); return oP.apply(this, arguments); };
      return doc;
    };
    window.jspdf.jsPDF.API = Orig.API;
    try { await HC.generatePdfContent(); } finally { window.jspdf.jsPDF = Orig; }
    return pages.filter(function (p) { return p.title !== null || p.tables.length; });
  }
  function itemOf(path) { return Array.prototype.filter.call(list().querySelectorAll('.pnb-gl-item'), function (x) { return x.getAttribute('data-path') === path; })[0]; }
  function leavesOf(b) { return Array.prototype.filter.call(b.querySelectorAll('.group-wrapper.group-leaf'), function (w) { return !w.classList.contains('search-hidden'); }); }
  // glmail (2026-10-14): the grouped email's cards, read back from getExportData('html') - each card's band
  // (its name, count pill and summary) and, where it carries its table, the table's header texts, its rows'
  // texts, its footer rows' texts and its footer cells' styles
  function mailCards(html) {
    var dd = document.implementation.createHTMLDocument(''), box = dd.createElement('div'); box.innerHTML = html;
    var txt = function (el) { return String(el.textContent || '').trim(); };
    return Array.prototype.filter.call(box.children, function (x) { return x.tagName === 'DIV'; }).map(function (card) {
      var tbls = Array.prototype.filter.call(card.children, function (x) { return x.tagName === 'TABLE'; });
      var hd = tbls[0], tds = hd ? hd.querySelectorAll('td') : [], sp = tds[0] ? tds[0].querySelectorAll('span') : [];
      var o = { name: sp[0] ? sp[0].textContent : '', count: sp[1] ? sp[1].textContent : '', agg: tds[1] ? tds[1].textContent : '', table: tbls[1] || null };
      if (o.table) {
        var t = o.table;
        o.head = Array.prototype.map.call(t.querySelectorAll(':scope > thead > tr:first-child > th'), txt);
        o.rows = Array.prototype.map.call(t.querySelectorAll(':scope > tbody > tr'), function (tr) { return Array.prototype.map.call(tr.children, txt).join('|'); });
        o.feet = Array.prototype.map.call(t.querySelectorAll(':scope > tfoot > tr'), function (tr) { return Array.prototype.map.call(tr.children, txt); });
        o.footHidden = Array.prototype.filter.call(t.querySelectorAll(':scope > tfoot > tr, :scope > tfoot > tr > td'), function (x) { return x.style.display === 'none'; }).length;
        o.footStyles = Array.prototype.map.call(t.querySelectorAll(':scope > tfoot > tr:first-child > td'), function (x) { return x.getAttribute('style') || ''; });
        o.badges = t.querySelectorAll('.pnb-sum-badge').length;
      }
      return o;
    });
  }
  // the innermost groups the email can carry: the search keeps them and every group they sit in
  function mailLeaves() { return Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper.group-leaf'), function (w) { return !w.closest('.search-hidden'); }); }
  // a band as the email reads it: the name, the count pill, the summary's label + value
  function bandOf(w) {
    var h = w.querySelector(':scope > .group-header'), q = function (s) { return h ? h.querySelector(s) : null; };
    var nm = q('.group-name'), ct = q('.group-count'), al = q('.group-agg-label'), av = q('.group-agg-value');
    return { name: nm ? String(nm.textContent).trim() : '', count: ct ? String(ct.textContent).trim() : '', agg: (al ? al.textContent : '') + (av ? av.textContent : '') };
  }
  // a group's rows on screen: the ones the search keeps and its table shows
  function rowsOf(w) { return Array.prototype.filter.call(w.querySelectorAll(':scope > .group-content > table > tbody > tr'), function (tr) { return !tr.classList.contains('search-hidden') && getComputedStyle(tr).display !== 'none'; }); }
  // glpath: a card's title as the email writes it - the names of the groups it sits in, then its own
  function pathTitle(w) {
    var names = [];
    for (var a = w; a; a = a.parentElement ? a.parentElement.closest('.group-wrapper') : null) { names.unshift(bandOf(a).name); }
    return names.join(' \u203A ');
  }
  // a selected branch's total on screen, each cell's text without its summary badge
  function ptotalTexts(b) {
    var pt = b.querySelector(':scope > .group-content > .pnb-gl-ptotal');
    return pt ? Array.prototype.map.call(pt.querySelectorAll(':scope > .pnb-gl-ptcell'), function (c) {
      var k = c.cloneNode(true); Array.prototype.forEach.call(k.querySelectorAll('.pnb-sum-badge'), function (x) { x.parentNode.removeChild(x); });
      return String(k.textContent || '').trim();
    }) : [];
  }
  function zebraOf(tr) { return tr.classList.contains('zebra-dark') ? 'd' : (tr.classList.contains('zebra-light') ? 'l' : '?'); }
  async function mergeChecks(full) {
    var t0 = top()[0], p0 = t0.getAttribute('data-group-path');
    var leaf0 = selected(), wasOpen = leavesOf(t0).map(function (w) { return w.classList.contains('open'); });
    itemOf(p0).querySelector('.pnb-gl-name').click(); await sleep(150); await frames(4);
    var it = itemOf(p0);
    R.chk.clickSelects = selected() === t0 && t0.classList.contains('pnb-gl-merge') && it.getAttribute('aria-selected') === 'true' && it.getAttribute('aria-expanded') === 'true';
    var lv = leavesOf(t0), c = content(t0);
    var heads = lv.map(function (w) { return w.querySelector(':scope > .group-content > table > thead'); });
    R.info = { leaves: lv.length };
    if (full) {
      R.chk.allLeaves = lv.length >= 2 && lv.every(function (w) { return w.getClientRects().length > 0 && w.querySelector(':scope > .group-header').getClientRects().length === 0; });
      R.chk.oneHead = heads[0].getBoundingClientRect().height > 10 && heads.slice(1).every(function (h) { return h.getBoundingClientRect().height < 1; });
      // glsweep: every sort icon inside its own header cell, and the cell a positioned box
      // (its resize grip, an absolutely placed ::after, is anchored to it); not stuck to
      // the table's top (the whole header is moved instead)
      var icBad = [];
      Array.prototype.forEach.call(heads[0].querySelectorAll('tr:first-child > th'), function (th) {
        if (th.style.display === 'none') { return; }
        var tr = th.getBoundingClientRect(), ic = th.querySelector('.sort-icon, .col-sort-icon'), cs = getComputedStyle(th);
        var ir = ic ? ic.getBoundingClientRect() : null;
        if (cs.position === 'static' || cs.top !== 'auto' || (ir && (ir.left < tr.left - 0.5 || ir.right > tr.right + 0.5))) { icBad.push(th.getAttribute('data-colname')); }
      });
      R.chk.iconsInCells = icBad.length === 0;
      // each column's left edge: the first header's cell = the first row's cell in every group
      var ths = Array.prototype.filter.call(heads[0].querySelectorAll('tr:first-child > th'), function (h) { return h.style.display !== 'none'; });
      var mis = [];
      lv.forEach(function (w, wi) {
        var tr = w.querySelector(':scope > .group-content > table > tbody > tr'); if (!tr) { return; }
        var tds = Array.prototype.filter.call(tr.children, function (td) { return td.style.display !== 'none'; });
        ths.forEach(function (th, i) { if (!tds[i] || Math.abs(tds[i].getBoundingClientRect().left - th.getBoundingClientRect().left) > 1) { mis.push(wi + ':' + i); } });
      });
      R.chk.aligned = ths.length > 10 && mis.length === 0 && t0.querySelector('.group-content > table').getBoundingClientRect().width > c.clientWidth + 40;
      R.chk.noFoot = lv.every(function (w) { var f = w.querySelector(':scope > .group-content > table > tfoot'); return !f || f.getClientRects().length === 0; });
      R.chk.oneScroll = !!c.style.maxHeight && c.scrollHeight > c.clientHeight + 40 && lv.every(function (w) { var lcs = getComputedStyle(content(w)); return lcs.overflowX === 'visible' && lcs.overflowY === 'visible' && lcs.maxHeight === 'none'; });   // no box of their own
      var nRows = lv.reduce(function (a, w) { return a + Array.prototype.filter.call(w.querySelectorAll(':scope > .group-content > table > tbody > tr'), function (tr) { return tr.getClientRects().length > 0; }).length; }, 0);
      var pill = parseInt(String((t0.querySelector(':scope > .group-header .group-count') || {}).textContent || '').replace(/[^0-9]/g, ''), 10);
      R.chk.rowsAll = nRows > 0 && nRows === pill;
      var all = [];
      lv.forEach(function (w) { Array.prototype.forEach.call(w.querySelectorAll(':scope > .group-content > table > tbody > tr'), function (tr) { if (tr.style.display !== 'none') { all.push(zebraOf(tr)); } }); });
      R.chk.stripes = all.length > 2 && all.every(function (z, i) { return z === (i % 2 === 0 ? 'l' : 'd'); });
      R.info.rows = nRows; R.info.pill = pill; R.info.mis = mis.slice(0, 6);
    }
    // scrolled well past the first group: the header is still at the top of the box
    var firstH = content(lv[0]).getBoundingClientRect().height;
    c.scrollTop = Math.min(c.scrollHeight - c.clientHeight, Math.round(firstH + 120)); await frames(4);
    var hr = heads[0].getBoundingClientRect(), cr = c.getBoundingClientRect();
    R.chk.headStays = c.scrollTop > firstH && Math.abs(hr.top - (cr.top + (parseFloat(getComputedStyle(c).borderTopWidth) || 0))) <= 1.5;
    R.info.head = { scroll: c.scrollTop, firstH: firstH, headTop: hr.top, boxTop: cr.top };
    if (!full) { return; }
    // glhs: the box scrolls sideways on the TABLES' width (the total row hidden, so it
    // cannot be what overflows), and scrolled to its end the last column of a later
    // group is on screen - not cut off by its group's clip
    var keepTop = c.scrollTop;
    var ptH = c.querySelector(':scope > .pnb-gl-ptotal'); if (ptH) { ptH.style.display = 'none'; } await frames(2);
    var tw = lv[0].querySelector(':scope > .group-content > table').getBoundingClientRect().width;
    R.chk.hScroll = c.scrollWidth > c.clientWidth + 40 && c.scrollWidth >= Math.floor(tw) - 1;
    c.scrollLeft = c.scrollWidth; await frames(3);
    var lrow = lv[lv.length - 1].querySelector(':scope > .group-content > table > tbody > tr');
    var ltds = lrow ? Array.prototype.filter.call(lrow.children, function (x) { return x.style.display !== 'none'; }) : [];
    var ltd = ltds[ltds.length - 1], lr = ltd ? ltd.getBoundingClientRect() : null, cbr = c.getBoundingClientRect();
    if (lr) { c.scrollTop += lr.top - cbr.top - 60; } await frames(2);   // the row into the box's view
    lr = ltd ? ltd.getBoundingClientRect() : null;
    var hit = lr ? document.elementFromPoint(Math.min(lr.left + lr.width / 2, cbr.right - 20), lr.top + lr.height / 2) : null;
    R.chk.farCols = !!ltd && lr.right <= cbr.right + 1 && lr.left >= cbr.left && !!hit && (hit === ltd || ltd.contains(hit));
    R.info.hs = { sw: c.scrollWidth, cw: c.clientWidth, tw: tw, last: lr && [Math.round(lr.left), Math.round(lr.right)], box: [Math.round(cbr.left), Math.round(cbr.right)], hit: hit && hit.tagName };
    if (ptH) { ptH.style.display = ''; }
    c.scrollLeft = 0; c.scrollTop = keepTop; await frames(2);
    // gltot: the box keeps its scroll through a re-sync
    var bs0 = c.scrollTop, bl0 = c.scrollLeft = 160; await frames(2); bl0 = c.scrollLeft;
    window.Penumbra.groupList.sync(); await frames(2);
    R.chk.boxKeep = bs0 > 0 && bl0 > 0 && Math.abs(c.scrollTop - bs0) <= 1 && Math.abs(c.scrollLeft - bl0) <= 1;
    c.scrollTop = 0; c.scrollLeft = 0; await frames(3);
    // gltot: ONE total for the branch - for a summed column, the sum of its groups' own totals
    var pt = c.querySelector(':scope > .pnb-gl-ptotal');
    var num = function (el) { var v = String(el ? (el.querySelector('strong') || el).textContent : '').replace(/[^0-9.\-]/g, ''); return v === '' ? NaN : parseFloat(v); };
    var sumTd = null; lv.some(function (w) { var f = w.querySelector(':scope > .group-content > table > tfoot td[data-sum-type="sum"]'); if (f) { sumTd = f; } return !!f; });
    var colId = sumTd ? sumTd.getAttribute('data-column') : null, expect = 0;
    lv.forEach(function (w) { var f = w.querySelector(':scope > .group-content > table > tfoot td[data-column="' + colId + '"]'); if (f && !isNaN(num(f))) { expect += num(f); } });
    var got = pt ? num(pt.querySelector('[data-column="' + colId + '"]')) : NaN;
    R.chk.ptotal = !!pt && pt.getClientRects().length > 0 && !!colId && Math.abs(got - expect) < 0.011;
    var cells = pt ? Array.prototype.slice.call(pt.children) : [], pmis = [];
    ths.forEach(function (th, i) { var cl = cells[i]; if (!cl || Math.abs(cl.getBoundingClientRect().left - th.getBoundingClientRect().left) > 1 || Math.abs(cl.getBoundingClientRect().width - th.getBoundingClientRect().width) > 1) { pmis.push(i); } });
    R.chk.ptAligned = cells.length === ths.length && pmis.length === 0;
    var pr = pt ? pt.getBoundingClientRect() : null, cb = c.getBoundingClientRect().top + c.clientTop + c.clientHeight;
    R.chk.ptPinned = !!pr && c.scrollHeight > c.clientHeight + 40 && Math.abs(pr.bottom - cb) <= 1.5;
    R.chk.ptNotTable = t0.querySelectorAll('table').length === leavesOf(t0).length && !!pt && pt.querySelectorAll('table, tfoot, td, tr').length === 0;
    R.info.pt = { expect: expect, got: got, col: colId, mis: pmis.slice(0, 5), bottom: pr && pr.bottom, boxBottom: cb };
    // WCAG 1.3.1 (2026-10-15, moderate): the later tables' headers are collapsed (out of the
    // accessibility tree), so the first table OWNS every later table's row groups - a screen
    // reader reads one table under the one header - and each total cell is a group named by
    // its column's heading
    var tbls0 = lv.map(function (w) { return w.querySelector(':scope > .group-content > table'); });
    var wantOwn = []; tbls0.slice(1).forEach(function (t) { Array.prototype.forEach.call(t.querySelectorAll(':scope > tbody'), function (b) { wantOwn.push(b); }); });
    var ownIds = String(tbls0[0].getAttribute('aria-owns') || '').split(/\s+/).filter(Boolean);
    R.chk.ariaOwns = wantOwn.length >= 1 && ownIds.length === wantOwn.length && ownIds.every(function (id, i) { return document.getElementById(id) === wantOwn[i]; })
      && tbls0.slice(1).every(function (t) { return !t.hasAttribute('aria-owns'); });
    var hl = function (th) { return String(th.textContent || '').replace(/[\u25B2\u25BC\u2B06\u2B07\u2191\u2193]/g, '').replace(/\s+/g, ' ').trim(); };
    var nmBad = [], nmN = 0;
    cells.forEach(function (cl, i) {
      if (!String(cl.textContent || '').trim()) { return; }
      nmN++;
      if (cl.getAttribute('role') !== 'group' || !ths[i] || cl.getAttribute('aria-label') !== hl(ths[i])) { nmBad.push(i + ':' + cl.getAttribute('aria-label')); }
    });
    R.chk.ptNames = nmN >= 2 && nmBad.length === 0;
    R.info.a11y = { own: ownIds.length, want: wantOwn.length, named: nmN, bad: nmBad.slice(0, 4) };
    // its arrow only folds it: the selection stays
    itemOf(p0).querySelector('.pnb-gl-twisty').click(); await frames(3);
    R.chk.foldArrow = itemOf(p0).getAttribute('aria-expanded') === 'false' && selected() === t0;
    // glrefold (2026-11-03): its row unfolds it again, and a second click on the row folds
    // it as the arrow does - the selection stays (and it is left folded, as before)
    itemOf(p0).querySelector('.pnb-gl-name').click(); await frames(3);
    R.chk.rowReopens = itemOf(p0).getAttribute('aria-expanded') === 'true' && selected() === t0;
    itemOf(p0).querySelector('.pnb-gl-name').click(); await frames(3);
    R.chk.rowFolds = itemOf(p0).getAttribute('aria-expanded') === 'false' && selected() === t0 && t0.classList.contains('pnb-gl-merge');
    // the arrow keys pass a branch by; Enter selects it
    var t1 = top()[1], p1 = t1.getAttribute('data-group-path'), l = list(); l.focus();
    window.Penumbra.groupList.select(p1); await frames(3);
    R.chk.keysPass = selected() === t0;
    key(l, 'Enter'); await frames(4);
    R.chk.enterSelects = selected() === t1 && t1.classList.contains('pnb-gl-merge') && !t0.classList.contains('pnb-gl-merge');
    // a group again: no branch drawn, and what the branches opened is closed again
    window.Penumbra.groupList.select(leaf0.getAttribute('data-group-path')); await frames(4);
    var openNow = leavesOf(t0).map(function (w) { return w.classList.contains('open'); });
    R.chk.ptGone = !document.querySelector('#groupedResultsContainer .pnb-gl-ptotal');
    R.chk.ownsGone = !document.querySelector('#groupedResultsContainer table[aria-owns]');   // moderate 2026-10-15
    R.chk.backToLeaf = selected() === leaf0 && !document.querySelector('#groupedResultsContainer .pnb-gl-merge')
      && openNow.every(function (o, i) { return o === wasOpen[i] || leavesOf(t0)[i] === leaf0; });
    R.chk.stripesBack = leavesOf(t0).concat(leavesOf(t1)).every(function (w) { var tr = w.querySelector(':scope > .group-content > table > tbody > tr'); return !tr || zebraOf(tr) === 'l'; });
    // leaving List takes the branch's marks and the header's offset with it
    itemOf(p0).querySelector('.pnb-gl-name').click(); await frames(4);
    await setLayout('stacked'); await frames(3);
    R.chk.exitClean = !document.querySelector('#groupedResultsContainer .pnb-gl-merge, #groupedResultsContainer .pnb-gl-mfirst') && !heads[0].style.transform
      && !content(t0).style.getPropertyValue('--pnb-gl-range');
    R.info.open = { was: wasOpen, now: openNow };
  }
  // glfit: scroll so the frame's top meets the pinned chrome (where the list and band stick)
  async function intoPlace() {
    var base = parseFloat(getComputedStyle(root()).getPropertyValue('--pnb-grp-base')) || 0;
    window.scrollTo(0, root().getBoundingClientRect().top + window.pageYOffset - base); await frames(3);
  }
  function visHeads(t) { return Array.prototype.filter.call(t.querySelectorAll(':scope > thead > tr:first-child > th'), function (h) { return h.style.display !== 'none'; }); }
  function content(w) { return w ? w.querySelector(':scope > .group-content') : null; }
  function isOn() { return document.body.classList.contains('pnb-gl-on'); }
  function countText() { return $('#resultCount').text(); }
  function key(el, k) { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); }
  // A leaf table's shape: showing heading cells, footer cells, and whether the showing
  // columns fill the table (an over-long footer squeezes them into part of it).
  function shape(w) {
    var t = content(w).querySelector(':scope > table');
    var vis = function (c) { return c.style.display !== 'none'; };
    var hd = Array.prototype.filter.call(t.tHead.rows[0].cells, vis);
    var ft = t.tFoot ? Array.prototype.filter.call(t.tFoot.rows[0].cells, vis).length : -1;
    var sum = hd.reduce(function (a, c) { return a + c.getBoundingClientRect().width; }, 0);
    return { head: hd.length, foot: ft, sum: Math.round(sum), width: Math.round(t.getBoundingClientRect().width) };
  }
  function sbTop() { var sb = document.getElementById('pnbStatusBar'); return sb ? sb.getBoundingClientRect().top : innerHeight; }
  async function search(q) {
    $('#tableSearch').val(q);
    HC.runTableSearch();
    if (!(await until(function () { return document.querySelector('#groupedResultsContainer .group-wrapper.search-hidden'); }, 15000)))
      throw new Error('search "' + q + '" hid no group within 15 s');
    await sleep(400); await frames(3);
  }
  // A real-world name for the [Blank] group's filter: the hide-group button writes "!= empty".
  function notThis(w) { var k = keyOf(w); return k === '[Blank]' ? 'H_GROUP != empty' : "H_GROUP != '" + k + "'"; }
  // Switch the layout the way a layout-only Apply does, without the dialog.
  async function setLayout(v) { HC.setLayout(v); $(document).trigger('penumbra:groupLayoutChanged'); await frames(3); }
  // In Stacked: close every group, then open exactly these (by a real band click).
  async function onlyOpen(ws) {
    $('#collapseAllGroups').trigger('click'); await sleep(50);
    for (var i = 0; i < ws.length; i++) { $(ws[i].querySelector(':scope > .group-header')).trigger('click'); await sleep(120); }
    await frames(2);
  }
  var pdfReady = false;
  async function pdf() {
    if (!pdfReady) {
      await HC.loadScript('js/jspdf-2.5.1.umd.min.js');
      await HC.loadScript('js/jspdf-autotable-3.5.23.min.js');
      var api = window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API;
      if (!api || !api.autoTable) throw new Error('pdf: jsPDF / autotable did not load');
      var orig = api.autoTable;
      api.autoTable = function (o) { window.__pdfTables.push(JSON.stringify({ head: o && o.head, body: o && o.body, foot: o && o.foot })); return orig.apply(this, arguments); };
      pdfReady = true;
    }
    window.__pdfTables = [];
    await HC.generatePdfContent();
    return window.__pdfTables.join('\n');
  }
  function exportsText() { return ['csv', 'tsv', 'json'].map(function (f) { return HC.getExportData(f).content; }).join('\n#####\n'); }
  function setPcs(id, v) { $('#' + id + ' .pcs-selected').attr('data-value', v).text(v); }
  // Seed the dialog with the grouping on screen, as Configure Grouping does.
  function seedDialog() {
    setPcs('groupingColumnSelector', 'H_GROUP'); setPcs('groupingColumnSelector2', ''); setPcs('groupingColumnSelector3', '');
    $('#groupAggCheckbox').prop('checked', true); setPcs('groupAggColumn', 'H_AMT'); $('#groupAggType').val('sum');
    $('#groupSortSelect').val('label|asc'); $('#groupLimitDir').val('top'); $('#groupLimitN').val(''); $('#groupLimitMinRows').val('');
    $('#groupLimitOther').prop('checked', true); $('#groupStartDepth').val('0');
  }

  // ---- cmpgsort (2026-10-23): a sorted grouped view, a snapshot comparison, its Clear ----------------
  function J(x) { return JSON.stringify(x); }
  function leaves() { return Array.prototype.slice.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper.group-leaf')); }
  function leafTbody(w) { var t = w.querySelector(':scope > .group-content > table'); return t ? (t.tBodies[0] || null) : null; }
  // a leaf's rows' V_ID (column 0), in the order its table holds them
  function idsIn(w) {
    var tb = leafTbody(w);
    return tb ? Array.prototype.map.call(tb.rows, function (r) { var td = r.querySelector(':scope > td[data-column="0"]'); return td ? String(td.textContent).trim() : '?'; }) : null;
  }
  // every leaf's V_IDs, by its path
  function leafIds() { var o = {}; leaves().forEach(function (w) { o[w.getAttribute('data-group-path') || keyOf(w)] = idsIn(w); }); return o; }
  // a leaf's V_AMOUNT (column 2) in order: ascending (dir 1) or descending (-1)
  function amountsSorted(w, dir) {
    var tb = leafTbody(w); if (!tb) return false;
    var v = Array.prototype.map.call(tb.rows, function (r) { var td = r.querySelector(':scope > td[data-column="2"]'); return td ? parseFloat(String(td.textContent).replace(/[$,\s]/g, '')) : NaN; });
    for (var i = 1; i < v.length; i++) { if (isNaN(v[i]) || isNaN(v[i - 1]) || (v[i] - v[i - 1]) * dir < 0) return false; }
    return v.length > 0;
  }
  // the grouped view's sort marks: column:aria-sort[:rank] of every marked heading, in page order
  function gMarks() {
    return Array.prototype.map.call(document.querySelectorAll('#groupedResultsContainer th.sorted'), function (t) {
      var r = t.querySelector('.sort-rank');
      return t.getAttribute('data-colname') + ':' + t.getAttribute('aria-sort') + (r ? ':' + r.textContent : '');
    });
  }
  // a heading of the first group's table (a click there sorts every group's table)
  function gTh(name) { var w = leaves()[0]; return w ? w.querySelector(':scope > .group-content > table > thead th[data-colname="' + name + '"]') : null; }
  function clickTh(th, shift) { if (!th) return false; th.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: !!shift })); return true; }
  function sortNow() { return J((HC.getSort() || []).map(function (c) { return [String(c.colIdentifier), String(c.colIndex), c.direction]; })); }
  function flatIds() { return Array.prototype.map.call(document.querySelectorAll('#resultsTable > tbody > tr'), function (r) { var td = r.querySelector(':scope > td[data-column="0"]'); return td ? String(td.textContent).trim() : '?'; }); }
  // every leaf table's shown rows alternate light / dark from its first (applyZebraStriping)
  function stripesOk() {
    return leaves().every(function (w) {
      var tb = leafTbody(w), n = 0; if (!tb) return false;
      return Array.prototype.every.call(tb.rows, function (r) {
        if (r.style.display === 'none') return true;
        var want = (n++ % 2 === 0) ? 'zebra-light' : 'zebra-dark';
        return r.classList.contains(want) && !r.classList.contains(want === 'zebra-light' ? 'zebra-dark' : 'zebra-light');
      });
    });
  }
  function cmpOn() { return document.body.classList.contains('snapshot-comparison-active'); }
  // the real compare engine (as the compare scenario runs it) against a snapshot of the live rows: two dropped
  // (New Rows) and one invented (Removed Rows)
  async function cmpOpen() {
    if (!document.getElementById('snapshotAnalysisTemplate') && window.__SNAPTPL) { $('body').append(window.__SNAPTPL); }
    if (!document.getElementById('action_overlay')) { $('body').append('<div id="action_overlay"></div>'); }
    if (!document.getElementById('manageSnapshotsLightbox')) { $('body').append('<div id="manageSnapshotsLightbox"></div>'); }
    var rows = HC.getMaster().slice(2).map(function (m) { var o = {}; m.forEach(function (v, k) { if (k !== '#') o[k] = v; }); return { rowData: o }; });
    var fake = {}; Object.keys(rows[0].rowData).forEach(function (k) { fake[k] = 'zz-gone'; });
    rows.push({ rowData: fake });
    HC.runComparisonAndDisplayGrouped({ compressedData: HC.compressString(JSON.stringify(rows)), name: 'harness' });
    var ok = await until(function () { return cmpOn() && document.querySelectorAll('#snapshotComparisonContainer > .group-wrapper').length === 3; }, 20000);
    await sleep(400); await frames(3);
    return ok;
  }
  // the comparison's Clear (the control bar's link): done when the Apply it runs has regrouped
  async function cmpClear() {
    var n0 = window.__REBUILDS || 0;
    $('#removeGroupingLink').trigger('click');
    var ok = await until(function () { return !cmpOn() && (window.__REBUILDS || 0) > n0 && top().length === 6 && !document.getElementById('snapshotComparisonContainer'); }, 20000);
    await sleep(400); await frames(4);
    return ok;
  }

  // ---- rgsort (2026-10-23): a sort made in the grouped view, then a regular regroup or Remove Grouping ----------
  function fTh(name) { return document.querySelector('#tableHeader > th[data-colname="' + name + '"]'); }
  // the flat table's sort marks: column:aria-sort[:rank] of every marked heading, in page order
  function fMarks() {
    return Array.prototype.map.call(document.querySelectorAll('#tableHeader > th.sorted'), function (t) {
      var r = t.querySelector('.sort-rank');
      return t.getAttribute('data-colname') + ':' + t.getAttribute('aria-sort') + (r ? ':' + r.textContent : '');
    });
  }
  function cellOf(r, col) { var td = r.querySelector(':scope > td[data-column="' + col + '"]'); return td ? String(td.textContent).trim() : ''; }
  function amt(r) { return parseFloat(cellOf(r, '2').replace(/[$,\s]/g, '')); }
  function flatRows() { return Array.prototype.slice.call(document.querySelectorAll('#resultsTable > tbody > tr')); }
  // the flat rows on screen: the page applyPagination shows, the ones the search keeps
  function flatShown() { return flatRows().filter(function (r) { return r.style.display !== 'none' && !r.classList.contains('search-hidden'); }); }
  // rows in order by a chain of [key(row), dir] levels (dir 1 ascending, -1 descending); text compares as the sort does
  function inOrder(rows, levels) {
    for (var i = 1; i < rows.length; i++) {
      for (var k = 0; k < levels.length; k++) {
        var a = levels[k][0](rows[i - 1]), b = levels[k][0](rows[i]);
        var c = (typeof a === 'number' && typeof b === 'number') ? (a - b) : String(a).localeCompare(String(b), undefined, { sensitivity: 'base' });
        if (c * levels[k][1] > 0) return false;   // the earlier row sorts after the later one
        if (c !== 0) break;
      }
    }
    return rows.length > 1;
  }
  // the grouping dialog's Apply of the grouping on screen (its layout kept: a regroup, never the layout-only switch)
  async function applyGrp(levels) {
    seedDialog();
    if (levels && levels[1]) setPcs('groupingColumnSelector2', levels[1]);
    $('#groupLayout').val(HC.getLayout() === 'list' ? 'list' : 'stacked');
    $('#groupingLightbox').show();
    var n0 = window.__REBUILDS || 0, h0 = hides();
    $('#confirmGroupingBtn').trigger('click');
    var ok = await until(function () { return (window.__REBUILDS || 0) > n0 && hides() > h0; }, 20000);
    await sleep(300); await frames(4);
    return ok;
  }
  // Remove Grouping (the control bar's link): done when its restore has put the loading overlay down
  async function removeGrp() {
    var h0 = hides();
    $('#removeGroupingLink').trigger('click');
    var ok = await until(function () { return !$('#groupedResultsContainer').is(':visible') && $('#resultsTable').is(':visible') && hides() > h0; }, 20000);
    await sleep(300); await frames(4);
    return ok;
  }

  // ---- rgpaths (2026-10-23): the rest of the paths that redraw a view ------------------------------------------
  // a search typed in the grouped view and run (runTableSearch's grouped branch): done when it has ended - a cleared
  // one rebuilds the groups first
  async function searchGrouped(q) {
    var fired = 0, n0 = window.__REBUILDS || 0;
    $(document).on('penumbra:groupedSearched.rpx', function () { fired++; });
    $('#tableSearch').val(q);
    HC.runTableSearch();
    var ok = await until(function () { return fired > 0 && (q !== '' || (window.__REBUILDS || 0) > n0); }, 15000);
    $(document).off('penumbra:groupedSearched.rpx');
    await sleep(300); await frames(3);
    return ok;
  }
  // the first group's visible headings, in order
  function gHeadNames() {
    var w = leaves()[0], t = w ? w.querySelector(':scope > .group-content > table') : null;
    return t ? visHeads(t).map(function (h) { return h.getAttribute('data-colname'); }) : [];
  }
  // a pivot taking the page from the flat table, as generating one does: the page's sort set aside (sortCriteria = []
  // and the flat headings' marks cleared, the flat table still up), the flat table hidden, a pivot table shown with
  // its exit button; then the pivot's own sort, when given (a click on one of its headings sets these: its levels
  // count the pivot's cells)
  async function fakePivot(sort) {
    HC.setSort([]); HC.updateHeaderIcons();
    $('#resultsTable').hide(); $('#paginationControls').hide();
    $('#pivot-output-container').html('<table id="pivotResultTable"><thead><tr><th data-row-field="V_ID">V_ID</th><th>North</th></tr></thead>'
      + '<tbody><tr><td>x</td><td>1</td></tr></tbody></table>').show();
    $('#exitPivotModeBtn').show();
    if (sort) HC.setSort(sort);
    await frames(2);
  }
  // the pivot's exit button: done when the flat table is back and the overlay down
  async function exitPivot() {
    var h0 = hides();
    $('#exitPivotModeBtn').trigger('click');
    var ok = await until(function () { return hides() > h0 && $('#resultsTable').is(':visible') && !$('#pivot-output-container').is(':visible'); }, 20000);
    await sleep(300); await frames(4);
    return ok;
  }
  // a comparison's Clear that leaves the flat table (no grouping comes back): done when the overlay is down
  async function cmpClearFlat() {
    var h0 = hides();
    $('#removeGroupingLink').trigger('click');
    var ok = await until(function () {
      return !cmpOn() && $('#resultsTable').is(':visible') && !document.getElementById('snapshotComparisonContainer') && hides() > h0;
    }, 20000);
    await sleep(400); await frames(4);
    return ok;
  }
  // the A-vs-B renderer (runComparisonTwoSnapshots: two stored snapshots, neither side live) on the live rows as B and,
  // as A, the same rows without the first two and with one row B lacks
  async function cmpOpenAb() {
    if (!document.getElementById('snapshotAnalysisTemplate') && window.__SNAPTPL) { $('body').append(window.__SNAPTPL); }
    if (!document.getElementById('action_overlay')) { $('body').append('<div id="action_overlay"></div>'); }
    if (!document.getElementById('manageSnapshotsLightbox')) { $('body').append('<div id="manageSnapshotsLightbox"></div>'); }
    var all = HC.getMaster().map(function (m) { var o = {}; m.forEach(function (v, k) { if (k !== '#') o[k] = v; }); return o; });
    var fake = {}; Object.keys(all[0]).forEach(function (k) { fake[k] = 'zz-gone'; });
    var snap = function (rows, name, age) {
      return { name: name, timestamp: Date.now() - age * 86400000, searchTerm: '', prompts: [], tables: '', notes: '', columnNames: Object.keys(all[0]),
               compressedData: HC.compressString(JSON.stringify(rows.map(function (r) { return { rowData: r }; }))) };
    };
    HC.runComparisonTwoSnapshots(snap(all.slice(2).concat([fake]), 'A', 5), snap(all, 'B', 1), ['V_ID']);
    var ok = await until(function () { return cmpOn() && document.querySelectorAll('#snapshotComparisonContainer > .group-wrapper').length >= 2; }, 20000);
    await sleep(400); await frames(3);
    return ok;
  }
  function idOf(r) { return cellOf(r, '0'); }
  function nameOf(r) { return cellOf(r, '1'); }

  async function boot() {
    if (!(await until(function () {
      return window.__queryDone >= 1 && hides() >= 1 && top().length >= 6 && $('#groupedResultsContainer').is(':visible');
    }, 150000))) throw new Error('boot: the grouped report never finished loading (150 s)');
    await sleep(400); await frames(4);
  }

  var S = {
    // The stored List report opens as a list with the first group on the right.
    boot: async function () {
      // glfit: the fit is for the group SCROLLED INTO PLACE - measured there
      await intoPlace();
      var r = root(), l = list(), sh = shownTop(), sel = selected(), c = content(sel);
      var gt = r.querySelector(':scope > .group-grand-total');
      var sb = document.getElementById('pnbStatusBar'), sbH = sb ? sb.getBoundingClientRect().height : 0;
      var want = innerHeight - sbH - 12;
      // grplist3: the All groups total sits under the LIST, so the group itself
      // reaches the bottom line, and the list leaves room for the total under it
      var gtH = gt ? gt.getBoundingClientRect().height + parseFloat(getComputedStyle(gt).marginTop) : 0;
      var selBottom = sel ? sel.getBoundingClientRect().bottom + parseFloat(getComputedStyle(sel).marginBottom) : 0;
      R.chk.on = isOn();
      R.chk.items = items().length === 6;
      R.chk.oneGroup = sh.length === 1 && sh[0] === top()[0];
      R.chk.open = !!(sel && sel.classList.contains('open') && c && getComputedStyle(c).display === 'block');
      R.chk.fit = !!(c && c.style.maxHeight && Math.abs(selBottom - want) <= 3);
      // max-height is a CAP (six names are short): list + total reach the same line
      R.chk.listFit = !!(l && l.style.maxHeight && Math.abs(l.getBoundingClientRect().top + parseFloat(l.style.maxHeight) + gtH - want) <= 3);
      var gr = gt ? gt.getBoundingClientRect() : null, lr = l ? l.getBoundingClientRect() : null, sr = sel ? sel.getBoundingClientRect() : null;
      R.chk.barUnderList = !!(gr && lr && sr && Math.abs(gr.left - lr.left) <= 2 && gr.top >= lr.bottom - 1 && gr.top - lr.bottom <= 12 && gr.right <= sr.left + 1);
      // ... and its one-line width must not widen the list's column (that took ~160px
      // from the table): the list is as wide with the total as without it
      var lw1 = lr ? lr.width : 0, lw2 = -1;
      if (gt && l) { var d0 = gt.style.display; gt.style.display = 'none'; lw2 = l.getBoundingClientRect().width; gt.style.display = d0; }
      R.chk.barListWidth = !!(gr && lr && Math.abs(gr.width - lr.width) <= 2 && Math.abs(lw1 - lw2) <= 1);
      var gtBottom = gr ? gr.bottom : 0;
      // round 4 (grplist4): ONE FRAME - the container is the bordered unit (clip, never a
      // scroll container), the list has no card of its own, the group's rule meets the list's
      // edge, and the frame's bottom is the fit line; the total is flush under the list; the
      // selected band has no blank where the chevron was
      var rcs = getComputedStyle(r), lcs = l ? getComputedStyle(l) : null, rr = r.getBoundingClientRect();
      R.chk.frame = !!(l && sel && parseFloat(rcs.borderTopWidth) >= 1 && parseFloat(rcs.borderTopLeftRadius) > 0
        && parseFloat(rcs.columnGap) === 0 && rcs.overflowX === 'clip' && parseFloat(lcs.borderLeftWidth) === 0
        && Math.abs(sr.left - lr.right) <= 1.5 && Math.abs(rr.bottom - want) <= 1);
      R.chk.barFlush = !!(gr && lr && gr.top - lr.bottom <= 1 && parseFloat(getComputedStyle(gt).marginTop) === 0);
      var chev = sel && sel.querySelector(':scope > .group-header .group-chevron');
      R.chk.bandClean = !!chev && getComputedStyle(chev).display === 'none';
      // round 5 (grplist5, 2026-10-08): the selected row is flush with the frame's top and
      // the divider (no 4px pad, no reserved gutter); the band is the row's height and
      // colour and the row's right edge is that colour too (one tab and its page); the
      // row's name, the total's label and the band start at one inset; the keyboard ring
      // is not drawn while the list has no focus
      var srow = l && l.querySelector('.pnb-gl-item[aria-selected="true"]'), band = sel && sel.querySelector(':scope > .group-header');
      var srr = srow ? srow.getBoundingClientRect() : null, br = band ? band.getBoundingClientRect() : null;
      var scs = srow ? getComputedStyle(srow) : null, bcs = band ? getComputedStyle(band) : null;
      var nm = srow && srow.querySelector('.pnb-gl-name'), gh = gt && gt.querySelector('.group-header');
      // glhead (2026-11-17): the list's HEADER is its first row now - flush with the frame's top,
      // the selected (first) row flush under it
      var lhd = l && l.querySelector(':scope > .pnb-gl-head'), hdr = lhd ? lhd.getBoundingClientRect() : null;
      R.chk.rowFlush = !!(srr && lr && hdr && Math.abs(hdr.top - lr.top) <= 1 && Math.abs(srr.top - hdr.bottom) <= 1
        && Math.abs(srr.right - lr.right) <= 1 && parseFloat(lcs.paddingTop) === 0);
      // ... level with the selected band: one line across the frame under both
      R.chk.headBand = !!(hdr && br && Math.abs(hdr.top - br.top) <= 1 && Math.abs(hdr.bottom - br.bottom) <= 0.5);
      // ... names the grouping as its column heading reads (the raw name when the column has no
      // heading), counts the groups, keys the pill; the tree's label says the same to a reader
      var hth = r.querySelector('table > thead > tr:first-child > th[data-colname="H_GROUP"]');
      var htx = (hth ? String(hth.textContent || '').replace(/[\u25B2\u25BC\u2B06\u2B07\u2191\u2193]/g, '').replace(/\s+/g, ' ').trim() : '') || 'H_GROUP';
      var hp = lhd && lhd.querySelector('.pnb-gl-hpath'), hn = lhd && lhd.querySelector('.pnb-gl-hn'), hpill = lhd && lhd.querySelector('.pnb-gl-hpill');
      var tlab = l ? (l.getAttribute('aria-label') || '') : '';
      R.chk.headText = !!(hp && hp.textContent === htx && hn && hn.textContent === '6 groups' && hpill && hpill.textContent === 'Rows'
        && lhd.getAttribute('aria-hidden') === 'true' && tlab.indexOf('Groups by ' + htx + ', 6 groups') === 0);
      // ... one line per cell however narrow the list (an ellipsis, never a wrap), no taller than the band,
      // nothing spilling past the list's edge - as drawn, and with the list squeezed to 110px (under its 200px floor: the fixture's names are short)
      var oneLine = function () {
        var h2 = lhd.getBoundingClientRect();
        return lhd.children.length >= 3 && Array.prototype.every.call(lhd.children, function (x) {
          return x.getClientRects().length === 1 && getComputedStyle(x).whiteSpace === 'nowrap'; })
          && h2.height <= br.height + 0.5 && lhd.scrollWidth <= lhd.clientWidth + 1;
      };
      var ol1 = !!(lhd && br) && oneLine(), ol2 = false, w0 = l ? l.style.width : '', mw0 = l ? l.style.minWidth : '';
      if (lhd && br) { l.style.minWidth = '0'; l.style.width = '110px'; await frames(2); ol2 = oneLine(); R.info.headNarrow = { w: l.getBoundingClientRect().width, sw: lhd.scrollWidth, cw: lhd.clientWidth, h: lhd.getBoundingClientRect().height }; l.style.width = w0; l.style.minWidth = mw0; await frames(2); }
      R.chk.headOneLine = ol1 && ol2;
      R.info.head = { text: lhd && lhd.innerText, label: tlab, want: htx, top: hdr && hdr.top, bottom: hdr && hdr.bottom, h: hdr && hdr.height,
                      bandTop: br && br.top, bandBottom: br && br.bottom, rowTop: srr && srr.top };
      // glhead (2026-11-17): the band is 3.5em now (a row is 3em) - a little taller than the table's
      // header row under it; it was the row's height
      var bfs = bcs ? parseFloat(bcs.fontSize) : 0;
      R.chk.bandTint = !!(scs && bcs && scs.backgroundColor === bcs.backgroundColor && scs.borderRightColor === scs.backgroundColor
        && Math.abs(parseFloat(bcs.height) - 3.5 * bfs) <= 1 && br.height > srr.height + 0.4 * bfs);
      // glfoot (2026-11-17): the All groups footer is 3.5em too - the list's top and foot match
      var ghs = gh ? getComputedStyle(gh) : null;
      R.chk.footTall = !!(ghs && Math.abs(parseFloat(ghs.height) - 3.5 * parseFloat(ghs.fontSize)) <= 1);
      // gltint (2026-11-17): the list's column is one pane on a shade of its own - the list, its
      // header and the All groups footer share it, it is not the frame's surface, and the selected
      // row still takes the band's colour
      var lbg = l ? getComputedStyle(l).backgroundColor : '', fbg = getComputedStyle(r).backgroundColor;
      R.chk.paneTint = !!(lbg && lhd && ghs && lbg !== fbg && !/rgba\(0, 0, 0, 0\)|transparent/.test(lbg)
        && getComputedStyle(lhd).backgroundColor === lbg && ghs.backgroundColor === lbg && scs && bcs && scs.backgroundColor === bcs.backgroundColor);
      R.info.pane = { list: lbg, frame: fbg, head: lhd && getComputedStyle(lhd).backgroundColor, foot: ghs && ghs.backgroundColor };
      var inset = nm && lr ? nm.getBoundingClientRect().left - lr.left : -1;
      R.chk.oneInset = !!(bcs && gh && inset > 0 && Math.abs(inset - parseFloat(bcs.paddingLeft)) <= 1
        && Math.abs(inset - parseFloat(getComputedStyle(gh).paddingLeft)) <= 1);
      var act = l && l.querySelector('.pnb-gl-item.is-active');
      R.chk.ringOff = !!act && document.activeElement !== l && getComputedStyle(act).outlineStyle === 'none';
      // round 6 (grplist6, 2026-10-08): one vocabulary - the selected row's pill, the band's
      // and the footer's are one size and one colour (an unselected row's pill is that size
      // in another colour); the footer's label is the row's size, not uppercase; and the
      // bullet that separated Expand/Collapse All from Configure Grouping is not drawn
      var pS = srow && srow.querySelector('.pnb-gl-count'), pB = band && band.querySelector('.group-count'), pG = gh && gh.querySelector('.group-count');
      var other = l && l.querySelector('.pnb-gl-item[aria-selected="false"] .pnb-gl-count');
      var cs = function (e) { return e ? getComputedStyle(e) : null; };
      var a = cs(pS), b = cs(pB), g = cs(pG), o = cs(other), gn = gh && cs(gh.querySelector('.group-name'));
      R.chk.onePill = !!(a && b && g && o && a.fontSize === b.fontSize && b.fontSize === g.fontSize && o.fontSize === a.fontSize
        && a.backgroundColor === b.backgroundColor && b.backgroundColor === g.backgroundColor && o.backgroundColor !== a.backgroundColor
        && a.paddingLeft === b.paddingLeft && b.paddingLeft === g.paddingLeft
        && gn && gn.textTransform === 'none' && Math.abs(parseFloat(gn.fontSize) - parseFloat(a.fontSize) / 0.9) <= 0.1);
      var sep = document.getElementById('removeGroupingSep');
      R.chk.noSep = !!sep && sep.getClientRects().length === 0;
      // glfit: a list that fits has no bar - the divider is the table's edge, no second rule
      var bsel = selected();
      R.chk.noEdgeWhileFits = !root().classList.contains('pnb-gl-lscroll') && !!bsel && (parseFloat(getComputedStyle(bsel).borderLeftWidth) || 0) === 0;
      // glsweep: on a dark theme the edge is drawn even beside a list that fits, in the
      // table's own grid colour (the divider is --border-color, a shade off the page there)
      document.body.classList.add('is-dark'); window.Penumbra.groupList.sync(); await frames(2);
      var dtd = content(bsel).querySelector('table > tbody > tr > td'), dcs = getComputedStyle(bsel);
      R.chk.darkEdge = parseFloat(dcs.borderLeftWidth) === 1 && !!dtd && dcs.borderLeftColor === getComputedStyle(dtd).borderRightColor;
      document.body.classList.remove('is-dark'); window.Penumbra.groupList.sync(); await frames(2);
      R.info.round6 = { pS: a && [a.fontSize, a.backgroundColor, a.paddingLeft], pB: b && [b.fontSize, b.backgroundColor, b.paddingLeft],
                        pG: g && [g.fontSize, g.backgroundColor, g.paddingLeft], other: o && [o.fontSize, o.backgroundColor],
                        gn: gn && [gn.fontSize, gn.textTransform], sep: sep && sep.getClientRects().length };
      R.info.round5 = { rowTop: srr && srr.top, listTop: lr && lr.top, rowRight: srr && srr.right, listRight: lr && lr.right,
                        rowBg: scs && scs.backgroundColor, bandBg: bcs && bcs.backgroundColor, rowH: srr && srr.height, bandH: br && br.height,
                        inset: inset, bandPad: bcs && bcs.paddingLeft, ghPad: gh && getComputedStyle(gh).paddingLeft, ring: act && getComputedStyle(act).outlineStyle };
      R.info.frame = { bt: rcs.borderTopWidth, rad: rcs.borderTopLeftRadius, gap: rcs.columnGap, ov: rcs.overflowX, lb: lcs && lcs.borderLeftWidth,
                       selLeft: sr && sr.left, listRight: lr && lr.right, rBottom: rr.bottom, want: want, gtGap: gr && lr && (gr.top - lr.bottom) };
      // the row's OWN display: it sits inside the (closed) dialog, so :visible says nothing
      R.chk.row = $('#groupLayoutRow').css('display') !== 'none';
      R.chk.linksHidden = !$('#expandAllGroups').is(':visible') && !$('#collapseAllGroups').is(':visible') && $('#configureGroupingBtn').is(':visible');
      R.chk.grid = !!(l && sh[0] && l.getBoundingClientRect().right <= sh[0].getBoundingClientRect().left + 1);
      R.chk.count = /in 6 groups/.test(countText());
      R.chk.selectedAria = !!(items()[0] && items()[0].getAttribute('aria-selected') === 'true');
      // round 2: the dialog's Layout field says what is on screen (every programmatic
      // Apply reads it), and short names keep the list near its 200px floor
      R.chk.fieldSynced = $('#groupLayout').val() === 'list';
      var lw = l ? l.getBoundingClientRect().width : 0;
      R.chk.listAuto = lw >= 199 && lw < 400;
      // a sync with nothing new leaves the rows alone (one re-drawn between a
      // mousedown and its mouseup loses the click)
      var i0 = items()[0];
      window.Penumbra.groupList.sync(); await frames(2);
      R.chk.stableRows = !!i0 && items()[0] === i0;
      R.info = Object.assign(R.info, { maxH: c && c.style.maxHeight, gtBottom: gtBottom, want: want, listBottom: l && l.getBoundingClientRect().bottom,
                 cTop: c && c.getBoundingClientRect().top, rTop: r.getBoundingClientRect().top, count: countText(), items: items().length });
    },
    // ~120 groups: the list is longer than the window. It scrolls inside itself, and it
    // must not stretch the grid rows - the total bar stays right under the LIST
    // (grplist3), on screen.
    many: async function () {
      await intoPlace();   // glfit
      var r = root(), l = list(), sel = selected(), c = content(sel);
      var gt = r.querySelector(':scope > .group-grand-total');
      var sb = document.getElementById('pnbStatusBar'), sbH = sb ? sb.getBoundingClientRect().height : 0;
      var want = innerHeight - sbH - 12;
      var gap = gt ? gt.getBoundingClientRect().top - l.getBoundingClientRect().bottom : -1;
      R.chk.longList = items().length >= 60;
      R.chk.listScrolls = !!(l && l.scrollHeight > l.clientHeight + 40);
      // in the LIST's column (grplist4: with the frame, a bar under the group would also sit
      // 0px below the list's line - the column is what tells them apart)
      var gr2 = gt ? gt.getBoundingClientRect() : null, lr2 = l.getBoundingClientRect(), sr2 = sel ? sel.getBoundingClientRect() : null;
      R.chk.barUnderList = gap >= 0 && gap <= 12 && gr2.bottom <= want + 3 && Math.abs(gr2.left - lr2.left) <= 2 && !!sr2 && gr2.right <= sr2.left + 1;
      // a small group is shorter than its cap: the cap is set and nothing is clipped
      R.chk.capped = !!(c && c.style.maxHeight && c.scrollHeight <= c.clientHeight + 1);
      // glfit: the list scrolls, so its bar stands beside the table - the group has its own left rule
      R.chk.edgeWhileScrolls = r.classList.contains('pnb-gl-lscroll') && !!sel && parseFloat(getComputedStyle(sel).borderLeftWidth) === 1;
      var etd = c ? c.querySelector('table > tbody > tr > td') : null;
      R.chk.edgeColour = !!etd && getComputedStyle(sel).borderLeftColor === getComputedStyle(etd).borderRightColor;   // glsweep
      // gltot: a re-sync (any resize of the page) keeps the list where it is scrolled, and
      // a click on a row leaves that row where it was (it went to the list's bottom edge)
      l.scrollTop = 900; await frames(2); var ls0 = l.scrollTop;
      window.Penumbra.groupList.sync(); await frames(2);
      R.chk.listKeep = ls0 > 800 && Math.abs(list().scrollTop - ls0) <= 1;
      var lr0 = list().getBoundingClientRect();
      var vis0 = items().filter(function (it) { var q = it.getBoundingClientRect(); return q.top >= lr0.top && q.bottom <= lr0.bottom; });
      var tgt = vis0[Math.floor(vis0.length / 2)], tp = tgt.getAttribute('data-path'), y0 = tgt.getBoundingClientRect().top;
      tgt.click(); await frames(4);
      var tgt2 = itemOf(tp);
      R.chk.rowStays = !!tgt2 && tgt2.classList.contains('is-active') && Math.abs(tgt2.getBoundingClientRect().top - y0) <= 1;
      // glhead (2026-11-17): the arrow keys walk a scrolled list up without a row going under the
      // pinned header (the list's scroll-padding-top is the header's height)
      var L0 = list(); L0.focus(); key(L0, 'End'); await frames(3);
      var under = [], walked = 0;
      for (var u = 0; u < 25; u++) {
        key(list(), 'ArrowUp'); await frames(1); walked++;
        var aa = list().querySelector('.pnb-gl-item.is-active'), hh = list().querySelector(':scope > .pnb-gl-head');
        if (!aa || !hh || aa.getBoundingClientRect().top < hh.getBoundingClientRect().bottom - 0.5) { under.push(u); }
      }
      R.chk.underHead = under.length === 0 && walked === 25 && list().scrollTop > 0;
      var underInfo = { under: under, st: list().scrollTop, sp: list().style.scrollPaddingTop };
      R.info = { boxMax: c && c.style.maxHeight, boxSH: c && c.scrollHeight, boxCH: c && c.clientHeight, items: items().length, gap: gap, gtBottom: gt && gt.getBoundingClientRect().bottom, want: want, listH: l && l.clientHeight, listSH: l && l.scrollHeight, underHead: underInfo };
    },
    // A click on the third name shows that group; the first one stays open, hidden.
    click: async function () {
      items()[2].click(); await frames(3);
      var t = top();
      R.chk.shown = shownTop().length === 1 && shownTop()[0] === t[2];
      R.chk.aria = items()[2].getAttribute('aria-selected') === 'true' && items().filter(function (x) { return x.getAttribute('aria-selected') === 'true'; }).length === 1;
      R.chk.keepOpen = t[0].classList.contains('open');
      R.chk.fitMoved = !!content(t[2]).style.maxHeight && !content(t[0]).style.maxHeight;
      R.info = { sel: keyOf(selected()), first: keyOf(t[0]) };
    },
    // The arrow keys walk the list and the selection follows.
    keys: async function () {
      var l = list(); l.focus(); var t = top();
      key(l, 'ArrowDown'); await frames(2); key(l, 'ArrowDown'); await frames(3);
      R.chk.down = keyOf(selected()) === keyOf(t[2]);
      key(l, 'End'); await frames(3); R.chk.end = keyOf(selected()) === keyOf(t[5]);
      key(l, 'Home'); await frames(3); R.chk.home = keyOf(selected()) === keyOf(t[0]);
      key(l, 'ArrowUp'); await frames(3); R.chk.upStays = keyOf(selected()) === keyOf(t[0]);
      R.chk.shownFollows = shownTop().length === 1 && shownTop()[0] === t[0];
    },
    // A search that removes the selected group moves the selection to the first group it keeps.
    search: async function () {
      var t = top(); var w = t[2];
      items()[2].click(); await frames(3);
      // 1. a search removes a group that is already HIDDEN here: the page does not change
      //    size, so only the search's own event can bring the list up to date
      var w4 = t[4], w4path = w4.getAttribute('data-group-path');
      // the CONTRACT: the grouped search announces itself (the module listens for it)
      var fired = 0; $(document).on('penumbra:groupedSearched.zztest', function () { fired++; });
      var bodyH0 = document.body.getBoundingClientRect().height, rb0 = window.__REBUILDS || 0;
      await search(notThis(w4));
      R.chk.searchEvent = fired >= 1;
      R.info.bodyH = [bodyH0, document.body.getBoundingClientRect().height]; R.info.rebuilds = (window.__REBUILDS || 0) - rb0;
      R.chk.listFollows = items().length === 5 && !items().some(function (x) { return x.getAttribute('data-path') === w4path; });
      // 2. ... and then removes the SELECTED group too
      await search(notThis(w4) + ' and ' + notThis(w));
      await until(function () { return w.classList.contains('search-hidden'); }, 15000); await frames(3);
      var kept = top().filter(function (x) { return !x.classList.contains('search-hidden'); });
      R.chk.moved = !!selected() && selected() !== w && selected() === kept[0];
      R.chk.items4 = items().length === 4;
      R.chk.count = /in 4 of 6 groups/.test(countText());
      R.chk.oneShown = shownTop().length === 1;
      R.info = { count: countText(), sel: keyOf(selected()), removed: keyOf(w) };
    },
    // The bands above the selected group are its headings: a click does not collapse it;
    // the hide-group x still filters it out through the search.
    band: async function () {
      var sel = selected(), k = keyOf(sel);
      // a REAL click (the a11y layer's keyboard activation dispatches one too). Watched:
      // the module's re-sync would re-open a collapsed group a frame later, so "open
      // afterwards" alone would not prove the click guard - it must never close at all.
      var lost = false;
      var mo = new MutationObserver(function () { if (!sel.classList.contains('open')) lost = true; });
      mo.observe(sel, { attributes: true, attributeFilter: ['class'] });
      sel.querySelector(':scope > .group-header .group-name').click(); await frames(3);
      mo.disconnect();
      R.chk.noToggle = !lost && sel.classList.contains('open') && getComputedStyle(content(sel)).display === 'block';
      var x = sel.querySelector(':scope > .group-header .group-hide');
      R.chk.hasHide = !!x;
      if (x) {
        x.click();
        await until(function () { return sel.classList.contains('search-hidden'); }, 15000); await sleep(300); await frames(3);
        R.chk.hideWorks = sel.classList.contains('search-hidden') && keyOf(selected()) !== k && /H_GROUP != /.test($('#tableSearch').val());
      }
    },
    // The email embed in List == Stacked with only that group open.
    email: async function () {
      items()[2].click(); await frames(3);
      var a = HC.getExportData('html').content;
      await setLayout('stacked');
      await onlyOpen([top()[2]]);
      var b = HC.getExportData('html').content;
      R.chk.stackedNow = !isOn();
      R.chk.same = a === b && a.length > 100;
      R.info = { lenList: a.length, lenStacked: b.length };
    },
    // The PDF and the exports are the same in either layout.
    pdf: async function () {
      items()[2].click(); await frames(3);
      var a = await pdf();
      await setLayout('stacked');
      var b = await pdf();
      R.chk.same = a === b && a.length > 100;
      R.info = { lenList: a.length, lenStacked: b.length };
    },
    exports: async function () {
      window.Penumbra.groupList.select(top()[2].getAttribute('data-group-path')); await frames(3);
      var csv = HC.getExportData('csv').content;
      var lines = String(csv).split(/\r?\n/).filter(function (x) { return x.length; }).length;
      R.chk.allRows = lines === window.__CSV_LINES_EXPECTED;
      R.info.csvLines = lines;
      var a = exportsText();
      await setLayout('stacked');
      var b = exportsText();
      R.chk.same = a === b && a.length > 100;
      R.info.len = a.length;
    },
    // The saved state carries groupLayout only when List.
    save: async function () {
      var s1 = HC.buildStateObject();
      R.chk.listSaved = !!(s1 && s1.groupLayout === 'list');
      await setLayout('stacked');
      var s2 = HC.buildStateObject();
      R.chk.stackedOmits = !!(s2 && !('groupLayout' in s2) && s2.groupBy === 'H_GROUP');
    },
    // Stored Stacked. A layout-only Apply flips in place (no regroup); a real change regroups.
    layoutonly: async function () {
      R.chk.startsStacked = !isOn() && shownTop().length === 6;
      seedDialog(); $('#groupLayout').val('list'); $('#groupingLightbox').show();
      var n0 = window.__REBUILDS || 0;
      $('#confirmGroupingBtn').trigger('click'); await sleep(200); await frames(4);
      R.chk.noRegroup = (window.__REBUILDS || 0) === n0;
      R.chk.listOn = isOn() && shownTop().length === 1;
      R.chk.closed = !$('#groupingLightbox').is(':visible');
      seedDialog(); $('#groupSortSelect').val('label|desc'); $('#groupLayout').val('stacked'); $('#groupingLightbox').show();
      $('#confirmGroupingBtn').trigger('click');
      await until(function () { return (window.__REBUILDS || 0) > n0; }, 15000); await sleep(400); await frames(4);
      R.chk.regroup = (window.__REBUILDS || 0) === n0 + 1;
      R.chk.stackedAgain = !isOn() && shownTop().length === 6;
      R.info = { rebuilds0: n0, rebuilds: window.__REBUILDS };
    },
    // All 20 columns: the selected table gets the width its text needs and scrolls sideways.
    wide: async function () {
      var c = content(selected()), t = c.querySelector(':scope > table');
      R.chk.minWidth = !!t.style.minWidth;
      R.chk.scrolls = c.scrollWidth > c.clientWidth + 40;
      var th = t.querySelector('thead th');
      R.chk.headerSticky = getComputedStyle(th).position === 'sticky';
      // round 7 (grplist7, 2026-10-08): no heading is cut short - every drawn th shows its
      // whole text and sort icon (nothing clipped: scrollWidth within clientWidth), and the
      // '#' column in particular is at least as wide as "#" + its icon + padding
      var ths = Array.prototype.filter.call(t.querySelectorAll(':scope > thead > tr:first-child > th'), function (h) { return h.style.display !== 'none'; });
      // grplist8: the sort icon is absolutely positioned (main.css ~20670), so a clipped
      // header does not always show in scrollWidth - the icon must also start after the
      // label's last letter (a toggle column's 6px padding put it over the label, live)
      var cut = cutHeads(ths);
      var hash = ths.filter(function (h) { return h.getAttribute('data-colname') === '#'; })[0];
      R.chk.headsFit = ths.length > 0 && cut.length === 0 && !!hash && hash.getBoundingClientRect().width >= 40;
      R.info = { sw: c.scrollWidth, cw: c.clientWidth, minW: t.style.minWidth, cut: cut, hashW: hash && hash.getBoundingClientRect().width, hashStyleW: hash && hash.style.width };
    },
    // Stacked with all 20 columns (stackfit, 2026-10-13 - until then: squeezed, no
    // sideways scroll). ONE screen-only rule gives every group's table the width its
    // headings need: each box scrolls sideways on its own and the columns line up.
    widestacked: async function () {
      function rule() { var el = document.getElementById('pnbGroupStackFit'); return el ? el.textContent : ''; }
      function ruleW() { var m = /min-width: (\d+)px/.exec(rule()); return m ? +m[1] : 0; }
      var ws = top();
      // grpjoin (2026-11-17): Stacked reads as one connected table - no gap between groups, each after the first
      // overlapping the one above by its 1px rule, square corners but the first group's top two and the last's bottom two
      var vis = ws.filter(function (w) { return !w.classList.contains('search-hidden'); });
      var jcs = vis.map(function (w) { return getComputedStyle(w); }), jr = vis.map(function (w) { return w.getBoundingClientRect(); });
      var joined = vis.length >= 3 && jcs.every(function (s) { return parseFloat(s.marginBottom) === 0; });
      for (var ji = 1; ji < jr.length; ji++) { if (Math.abs(jr[ji].top - (jr[ji - 1].bottom - 1)) > 0.5) { joined = false; } }
      var jl = jcs.length - 1, rad = function (s, k) { return parseFloat(s[k]); };
      R.chk.stackJoin = joined && rad(jcs[0], 'borderTopLeftRadius') > 0 && rad(jcs[0], 'borderTopRightRadius') > 0 && rad(jcs[0], 'borderBottomLeftRadius') === 0
        && rad(jcs[jl], 'borderBottomLeftRadius') > 0 && rad(jcs[jl], 'borderBottomRightRadius') > 0 && rad(jcs[jl], 'borderTopLeftRadius') === 0
        && jcs.slice(1, jl).every(function (s) { return rad(s, 'borderTopLeftRadius') === 0 && rad(s, 'borderBottomRightRadius') === 0; });
      R.info.join = { n: vis.length, mb: jcs.map(function (s) { return s.marginBottom; }).slice(0, 4), tops: jr.map(function (r) { return Math.round(r.top); }).slice(0, 4),
                      bots: jr.map(function (r) { return Math.round(r.bottom); }).slice(0, 4), r0: jcs[0] && jcs[0].borderRadius, rl: jcs[jl] && jcs[jl].borderRadius };
      $(ws[0].querySelector(':scope > .group-header')).trigger('click'); await sleep(200); await frames(3);
      var c = content(ws[0]), t = c.querySelector(':scope > table');
      var w0 = ruleW(), el = document.getElementById('pnbGroupStackFit');
      R.chk.stackRule = w0 > 0 && !t.style.minWidth;
      R.chk.screenOnly = !!(el && el.sheet && el.sheet.cssRules.length === 1 && el.sheet.cssRules[0].media && el.sheet.cssRules[0].media.mediaText === 'screen');
      R.chk.scrolls = c.scrollWidth > c.clientWidth + 40;
      R.chk.headerSticky = getComputedStyle(t.querySelector('thead th')).position === 'sticky';
      // stackfit2: no heading cut short - '#' and its sort icon included
      var vths = visHeads(t), cut = cutHeads(vths), hash = vths.filter(function (h) { return h.getAttribute('data-colname') === '#'; })[0];
      R.chk.headsFit = vths.length > 0 && cut.length === 0 && !!hash && hash.getBoundingClientRect().width >= 40;
      R.info.cut = cut; R.info.hashW = hash && hash.getBoundingClientRect().width;
      $(ws[1].querySelector(':scope > .group-header')).trigger('click'); await sleep(200); await frames(3);
      var t2 = content(ws[1]).querySelector(':scope > table');
      var tw = t.getBoundingClientRect().width, tw2 = t2.getBoundingClientRect().width;
      // wider than the box by more than its vertical scrollbar, and the same in both groups
      R.chk.aligned = tw > c.clientWidth + 40 && Math.abs(tw - tw2) <= 1;
      // stackfit3: the body ResizeObserver now syncs in Stacked too - one sync, with the
      // style invalidated first (a real resize), stays cheap. (2026-12-06) That was "under 4 ms", and 3.4 to 5.9 ms is what this
      // page's own layout takes with no sync at all, so the machine decided. Now what the sync ADDS, with two groups open: less
      // than one more layout of the same page (timed in turns with it, the best turn of each: a busy moment hits both), nothing
      // written when nothing changed, and one group's headings read, not every group's
      var sync = window.Penumbra.groupList.sync, heads = visHeads(t).length, reads = 0, SY = { plain: 1e9, sync: 1e9 };
      function turn(fn) { var s0 = performance.now(); for (var k = 0; k < 30; k++) { document.body.style.paddingBottom = (k % 2) + 'px'; fn(); } return (performance.now() - s0) / 30; }
      for (var q = 0; q < 10; q++) { SY.plain = Math.min(SY.plain, turn(function () { return t.getClientRects().length; })); SY.sync = Math.min(SY.sync, turn(sync)); }
      document.body.style.paddingBottom = ''; await frames(3);
      var EP = Element.prototype, gcs = window.getComputedStyle, gcr = EP.getClientRects, gbr = EP.getBoundingClientRect, mo = new MutationObserver(function () { });
      window.getComputedStyle = function () { reads++; return gcs.apply(window, arguments); };
      EP.getClientRects = function () { reads++; return gcr.apply(this, arguments); }; EP.getBoundingClientRect = function () { reads++; return gbr.apply(this, arguments); };
      mo.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
      try { for (var k = 0; k < 10; k++) { sync(); } } finally { window.getComputedStyle = gcs; EP.getClientRects = gcr; EP.getBoundingClientRect = gbr; }
      SY.writes = mo.takeRecords().length; mo.disconnect();
      SY.reads = reads / 10; SY.heads = heads; SY.plain = +SY.plain.toFixed(2); SY.sync = +SY.sync.toFixed(2);
      R.chk.syncCheap = heads > 10 && SY.sync < 2 * SY.plain && SY.writes === 0 && SY.reads > heads && SY.reads <= 4 * heads;
      // a bigger font needs more width: re-measured on the density change
      HC.applyDensity('easy-read'); await sleep(300); await frames(4);
      var wE = ruleW();
      R.chk.followsDensity = wE > w0;
      // every group closed: the rule is KEPT while the columns are the same (no squeezed
      // frame on the next open) ...
      await onlyOpen([]); await frames(3);
      R.chk.keptClosed = wE > 0 && ruleW() === wE;
      // ... and DROPPED when they changed (here the density, part of the signature)
      HC.applyDensity('compact'); await sleep(300); await frames(4);
      var wDrop = ruleW();
      R.chk.dropsStale = wDrop === 0 && wE > 0;
      await onlyOpen([ws[0]]); await frames(3);
      R.chk.reopens = ruleW() > 0 && ruleW() < wE;
      // List sizes its one table itself: the rule stands down
      var wOpen = ruleW();
      await setLayout('list'); await frames(3);
      R.chk.listOwns = wOpen > 0 && rule() === '';
      R.info = { sync: SY, sw: c.scrollWidth, cw: c.clientWidth, w0: w0, wE: wE, tw: tw, tw2: tw2, rule: rule().slice(0, 200) };
    },
    // Stacked, the default columns: the need is under the box, so the table still fits
    // it edge to edge - no sideways scroll (stackfit).
    fitstacked: async function () {
      var w = top()[0];
      $(w.querySelector(':scope > .group-header')).trigger('click'); await sleep(200); await frames(3);
      var c = content(w), t = c.querySelector(':scope > table');
      var el = document.getElementById('pnbGroupStackFit'), m = el ? /min-width: (\d+)px/.exec(el.textContent) : null;
      R.chk.measured = !!m && +m[1] > 0 && +m[1] < c.clientWidth;
      R.chk.fits = c.scrollWidth <= c.clientWidth + 1;
      R.chk.tableFills = Math.abs(t.getBoundingClientRect().width - c.clientWidth) <= 2;
      // glgap: the group buttons stand 24px off the search box's column (the harness's
      // header is not index.php's grid, so the rule is read, not the drawn gap)
      R.chk.btnGap = getComputedStyle(document.getElementById('resultsHeader')).columnGap === '24px';   // glsweep: the grid's gap
      var fcut = cutHeads(visHeads(t));
      R.chk.headsFit = visHeads(t).length > 0 && fcut.length === 0;
      // stackfit3: a heading the shares cut short ('#' given a sliver in every group), the
      // FIRST group short (no vertical scrollbar - it is the one measured) and a second one
      // tall: the held widths fit the TALL box, so neither group scrolls sideways
      var ws = top();
      ws.forEach(function (g) { var h = g.querySelector(':scope > .group-content > table > thead > tr > th[data-colname="#"]'); if (h) { h.style.width = '0.2%'; } });
      content(ws[0]).style.maxHeight = '40px';
      $(ws[1].querySelector(':scope > .group-header')).trigger('click'); await sleep(200);
      $(document).trigger('penumbra:columns-changed'); await frames(4);
      var c0 = content(ws[0]), c1 = content(ws[1]);
      var txt3 = (document.getElementById('pnbGroupStackFit') || {}).textContent || '';
      R.chk.heldRule = /th\[data-colname="#"\] \{ box-sizing: border-box !important; width: \d+px/.test(txt3)
        && c0.scrollHeight > c0.clientHeight && c1.scrollHeight > c1.clientHeight;
      // the measured box must be the short one: give it NO bar (all its rows shown) and re-measure
      c0.style.maxHeight = 'none'; $(document).trigger('penumbra:columns-changed'); await frames(4);
      R.chk.mixedHeights = c0.scrollHeight <= c0.clientHeight + 1 && c1.scrollHeight > c1.clientHeight
        && c0.scrollWidth <= c0.clientWidth + 1 && c1.scrollWidth <= c1.clientWidth + 1;
      var m0 = cutHeads(visHeads(c0.querySelector(':scope > table'))), m1 = cutHeads(visHeads(c1.querySelector(':scope > table')));
      R.chk.mixedHeads = m0.length === 0 && m1.length === 0;
      var mixedInfo = { sw0: c0.scrollWidth, cw0: c0.clientWidth, sw1: c1.scrollWidth, cw1: c1.clientWidth, cut0: m0, cut1: m1, rule: txt3.slice(0, 160) };
      R.info = { sw: c.scrollWidth, cw: c.clientWidth, rule: el ? el.textContent.slice(0, 300) : null, cut: fcut, mixed: mixedInfo };
    },
    // stackfit2: a width set past the box is drawn as asked, the table grows and scrolls
    // further, and a drag is bounded by the tool's max only (not by the box).
    wideresize: async function () {
      var host = window.Penumbra && window.Penumbra.colWidthsHost, cw = window.Penumbra && window.Penumbra.colWidths;
      var w = top()[0];
      $(w.querySelector(':scope > .group-header')).trigger('click'); await sleep(200); await frames(3);
      var c = content(w), t = c.querySelector(':scope > table'), tw0 = t.getBoundingClientRect().width;
      var name = visHeads(t).map(function (h) { return h.getAttribute('data-colname'); }).filter(function (n) { return /^[VH]_/.test(n); })[0];
      // the drag's bound is read at the press, BEFORE any width grew the table: the box no longer caps it
      var max0 = (cw && cw.groupMaxFor) ? cw.groupMaxFor(name.toUpperCase()) : 0;
      host.setUser(name, 1900);
      // the worst order: the tool lays out (synchronously - main.js raises this for a breakdown)
      // BEFORE the module has grown the table for the new width. It must not scale it down.
      document.dispatchEvent(new CustomEvent('penumbra:breakdown-opened'));
      await sleep(200); await frames(5);
      var gs = document.getElementById('pnbColWidthGroupStyle'), gtxt = gs ? gs.textContent : '';
      R.chk.toolExact = gtxt.indexOf('th[data-colname="' + name + '"]{box-sizing:border-box!important;width:1900px!important') >= 0;
      var th = t.querySelector(':scope > thead > tr > th[data-colname="' + name + '"]');
      R.chk.drawnExact = !!th && Math.abs(th.getBoundingClientRect().width - 1900) <= 2;
      var tw1 = t.getBoundingClientRect().width;
      R.chk.grows = tw1 > tw0 + 1200;
      R.chk.scrollsMore = c.scrollWidth > c.clientWidth + 1500;
      R.chk.dragUncapped = max0 === host.max;
      var others = visHeads(t).filter(function (h) { return h !== th; }), pcut = cutHeads(others);
      R.chk.headsFitPinned = others.length > 0 && pcut.length === 0;
      R.info = { name: name, tw0: tw0, tw1: tw1, sw: c.scrollWidth, cw: c.clientWidth, thW: th && th.getBoundingClientRect().width,
                 max0: max0, hostMax: host.max, cut: pcut, gcss: gtxt.slice(0, 160) };
      host.setUser(name, null); await frames(3);
    },
    // stackfit2: a snapshot comparison in Stacked - its groups get their own rule (by
    // key), scroll sideways and cut no heading; the regular groups' rule is not theirs.
    widecmp: async function () {
      function cws() { return Array.prototype.slice.call(document.querySelectorAll('#snapshotComparisonContainer > .group-wrapper')); }
      if (!document.getElementById('snapshotAnalysisTemplate') && window.__SNAPTPL) { $('body').append(window.__SNAPTPL); }
      if (!document.getElementById('action_overlay')) { $('body').append('<div id="action_overlay"></div>'); }
      if (!document.getElementById('manageSnapshotsLightbox')) { $('body').append('<div id="manageSnapshotsLightbox"></div>'); }
      var master = HC.getMaster();
      var rows = master.slice(2).map(function (m) { var o = {}; m.forEach(function (v, k) { if (k !== '#') o[k] = v; }); return { rowData: o }; });
      var fake = {}; Object.keys(rows[0].rowData).forEach(function (k) { fake[k] = 'zz-gone'; });
      rows.push({ rowData: fake });
      HC.runComparisonAndDisplayGrouped({ compressedData: HC.compressString(JSON.stringify(rows)), name: 'harness' });
      await until(function () { return document.body.classList.contains('snapshot-comparison-active') && cws().length === 3; }, 20000);
      await sleep(400); await frames(4);
      R.chk.cmpStacked = !isOn();
      var g = cws()[0];
      if (!g.classList.contains('open')) { $(g.querySelector(':scope > .group-header')).trigger('click'); await sleep(200); }
      await frames(4);
      var c = content(g), t = c ? c.querySelector(':scope > table') : null;
      var el = document.getElementById('pnbGroupStackFit'), txt = el ? el.textContent : '';
      var key = keyOf(g);
      R.chk.cmpRule = txt.indexOf('#snapshotComparisonContainer') >= 0 && txt.indexOf('[data-group-key="' + key) >= 0;
      R.chk.cmpScrolls = !!c && c.scrollWidth > c.clientWidth + 40;
      var cc = t ? cutHeads(visHeads(t)) : ['no table'];
      R.chk.cmpHeadsFit = !!t && visHeads(t).length > 0 && cc.length === 0;
      // the regular rule needs data-group-path, which a comparison group has not
      R.chk.gridUntouched = !g.hasAttribute('data-group-path');
      R.info = { key: key, sw: c && c.scrollWidth, cw: c && c.clientWidth, cut: cc, rule: txt.slice(0, 300) };
    },
    // Nested: the first branch is open in the list with its groups; a click on another
    // branch folds it open; a click on one of its groups shows that branch + group.
    nested: async function () {
      var t = top();
      R.chk.items9 = items().length === 9;
      var drawnAll = Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper'), drawn);
      R.chk.path = drawnAll.length === 2 && drawnAll[0] === t[0] && drawnAll[1] === kids(t[0])[0];
      var b2 = items().filter(function (x) { return x.getAttribute('data-path') === t[2].getAttribute('data-group-path'); })[0];
      b2.click(); await frames(3);
      // the list is re-drawn on every change: look the branch's row up again
      var b2now = items().filter(function (x) { return x.getAttribute('data-path') === t[2].getAttribute('data-group-path'); })[0];
      R.chk.folds = items().length === 12 && !!b2now && b2now.getAttribute('aria-expanded') === 'true';
      var leafPath = kids(t[2])[0].getAttribute('data-group-path');
      items().filter(function (x) { return x.getAttribute('data-path') === leafPath; })[0].click(); await frames(3);
      drawnAll = Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper'), drawn);
      R.chk.pathMoved = drawnAll.length === 2 && drawnAll[0] === t[2] && drawnAll[1] === kids(t[2])[0];
      var h0 = parseFloat(getComputedStyle(root()).getPropertyValue('--pnb-grp-h0')) || 0;
      // round 4 (grplist4): ONE BAND - the outer band is not drawn; the selected group's own
      // band carries the path as a crumb (a ::before, nothing in the band's DOM), and with
      // the outer band hidden (h0 = 0) that band sticks at the base, not a band's height under it
      var leaf = kids(t[2])[0], band = leaf.querySelector(':scope > .group-header');
      // on screen, not computed display: a band inside a hidden (.pnb-gl-off) wrapper still computes to flex
      var bandsDrawn = Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper > .group-header'), function (b) { return b.getClientRects().length > 0; });
      R.chk.oneBand = bandsDrawn.length === 1 && bandsDrawn[0] === band;
      var crumbTxt = String(getComputedStyle(band, '::before').content || '');
      R.chk.crumb = leaf.classList.contains('pnb-gl-deep') && crumbTxt.indexOf(keyOf(t[2])) >= 0 && crumbTxt.indexOf('›') >= 0
        && band.querySelectorAll(':scope > *').length === band.querySelectorAll(':scope > .group-hide, :scope > .group-chevron, :scope > .group-name, :scope > .group-count, :scope > .group-agg-summary').length;
      var base = parseFloat(getComputedStyle(root()).getPropertyValue('--pnb-grp-base')) || 0;
      R.chk.bandTop = Math.abs(parseFloat(getComputedStyle(band).top) - base) <= 1;
      R.info.band = { drawn: bandsDrawn.length, crumb: crumbTxt, top: getComputedStyle(band).top, base: base, h0: h0 };
      var l = list(); l.focus(); key(l, 'ArrowLeft'); await frames(3);
      R.chk.leftToBranch = !!l.querySelector('.pnb-gl-item.is-active') && l.querySelector('.pnb-gl-item.is-active').getAttribute('data-path') === t[2].getAttribute('data-group-path');
      var sh = shape(kids(t[2])[0]);
      R.chk.footer = sh.foot === sh.head;
      R.chk.fills = Math.abs(sh.sum - sh.width) <= 4;
      R.info = Object.assign(R.info, { items: items().length, h0: h0, shape: sh });
    },
    // Stacked, nested: a search removes the FIRST outer group; a band opened afterwards must
    // still measure the real band height (a hidden first band measured 0).
    nstick: async function () {
      var t = top();
      await search(notThis(t[0]));
      $(t[1].querySelector(':scope > .group-header')).trigger('click'); await sleep(200); await frames(3);
      var h0 = parseFloat(getComputedStyle(root()).getPropertyValue('--pnb-grp-h0')) || 0;
      R.chk.h0 = h0 > 0;
      // Stacked too: an inner group's footer has one cell per showing column, and its columns fill the table
      var leaf = kids(t[1])[0];
      $(leaf.querySelector(':scope > .group-header')).trigger('click'); await sleep(200); await frames(3);
      var sh = shape(leaf);
      R.chk.footer = sh.foot === sh.head;
      R.chk.fills = Math.abs(sh.sum - sh.width) <= 4;
      R.info = { h0: h0, firstHidden: t[0].classList.contains('search-hidden'), shape: sh };
    },
    // crumbclick (2026-10-14): three levels, the selected group's crumb names two groups;
    // a click on a name goes to that group in the list (unfolded, active, list focused)
    // and leaves the table on the group being read; a click on the group's own name does not.
    n3crumb: async function () {
      var sel = selected(), band = sel.querySelector(':scope > .group-header');
      var crumbTxt = String(getComputedStyle(band, '::before').content || '');
      var t0 = top()[0], mid = kids(t0)[0];
      R.chk.twoNames = (crumbTxt.match(/\u203A/g) || []).length === 2;
      R.chk.pointer = getComputedStyle(band, '::before').cursor === 'pointer';
      // where the names are, measured independently of the module: the crumb starts after
      // the hide-group x and its gap; the canvas measures in the ::before's own font
      var pcs = getComputedStyle(band, '::before'), bcs = getComputedStyle(band), br = band.getBoundingClientRect();
      var hx = band.querySelector(':scope > .group-hide'), hr = hx && hx.getClientRects()[0];
      var left = hr ? hr.right + parseFloat(bcs.columnGap) : br.left + parseFloat(bcs.paddingLeft);
      var cx = document.createElement('canvas').getContext('2d'); cx.font = pcs.font;
      // the names as DRAWN (a group's text can differ from its key)
      var parts = crumbTxt.replace(/^"|"$/g, '').split(' \u203A ');
      var n0 = parts[0], n1 = String(parts[1] || '').replace(/ ?\u203A$/, ''), sepW = cx.measureText(' \u203A ').width;
      var x0 = left + cx.measureText(n0).width / 2, x1 = left + cx.measureText(n0).width + sepW + cx.measureText(n1).width - 2;   // near its END
      var y = br.top + br.height / 2;
      function clickAt(x) { var el = document.elementFromPoint(x, y); el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window })); }
      function activeRow() { var a = list().querySelector('.pnb-gl-item.is-active'); return a ? a.getAttribute('data-path') : null; }
      var leaf0 = selected(), rows0 = content(leaf0).querySelectorAll('tbody tr').length;
      // first collapse the root branch in the list and move the active row away
      var otherBranch = top()[1].getAttribute('data-group-path');
      window.Penumbra.groupList.select(otherBranch); await frames(3);
      clickAt(x0); await frames(4);
      var rootRow = list().querySelector('.pnb-gl-item[data-path="' + t0.getAttribute('data-group-path').replace(/"/g, '\\"') + '"]');
      R.chk.rootGoes = activeRow() === t0.getAttribute('data-group-path') && document.activeElement === list();
      R.chk.rootOpen = !!rootRow && rootRow.getAttribute('aria-expanded') === 'true';
      // glmerge: the crumb SELECTS that group - all its rows as one table
      R.chk.rootShown = selected() === t0 && t0.classList.contains('pnb-gl-merge') && rows0 > 0;
      // back on the group, the crumb's second name
      var leafPath = leaf0.getAttribute('data-group-path');
      window.Penumbra.groupList.select(leafPath); await frames(4);
      clickAt(x1); await frames(4);
      R.chk.midGoes = activeRow() === mid.getAttribute('data-group-path') && selected() === mid;
      // the group's own name is not part of the crumb
      window.Penumbra.groupList.select(leafPath); await frames(4);
      window.Penumbra.groupList.select(otherBranch); await frames(3);
      var gn = band.querySelector(':scope > .group-name'), gr = gn.getBoundingClientRect();
      clickAt(gr.left + gr.width / 2); await frames(3);
      R.chk.nameNot = activeRow() === otherBranch && selected() === leaf0;
      // a crumb cut short by its ellipsis: the group's name starts where the crumb is
      // clipped, so a click just inside the name must not reach the hidden crumb text
      var clip = document.createElement('style');
      clip.textContent = 'body.pnb-gl-on #groupedResultsContainer .group-wrapper.pnb-gl-sel.pnb-gl-deep > .group-header::before { max-width: 30px !important; }';
      document.head.appendChild(clip); await frames(2);
      var gr2 = gn.getBoundingClientRect();
      clickAt(gr2.left + 4); await frames(3);
      R.chk.clipped = activeRow() === otherBranch && gr2.left < left + cx.measureText(n0).width + sepW + cx.measureText(n1).width;
      clip.parentNode.removeChild(clip);
      // nothing was added to the band: the exports read its text
      R.chk.bandDom = band.querySelectorAll(':scope > *').length === band.querySelectorAll(':scope > .group-hide, :scope > .group-chevron, :scope > .group-name, :scope > .group-count, :scope > .group-agg-summary').length;
      R.info = { crumb: crumbTxt, x0: x0, x1: x1, left: left, active: activeRow(), font: pcs.font };
    },
    // glmerge (2026-10-14): a click on a branch's row shows ALL its rows as one table -
    // one header kept at the top of one scroll box, the columns aligned, no per-group
    // totals, the stripes running on; its arrow only folds it; the arrow keys pass a
    // branch by, Enter selects it; a group again puts everything back.
    nmerge: async function () { await mergeChecks(true); },
    nmergejs: async function () { await mergeChecks(false); },
    // pdfnest (2026-10-14): the grouped PDF prints only the innermost groups, each titled with the groups
    // it sits in ("Outer \u203A Inner (n items)"); an outer group got a page of its own before - every band
    // under it run together in its title, over an empty table
    npdf: async function () {
      var leaves = expectPages(), pg = await capturePdf();
      R.chk.noBranchPages = pg.length === leaves.length && pg.every(function (p) { return p.tables.length === 1 && p.tables[0].rows > 0; });
      R.chk.pathTitles = pg.length === leaves.length && pg.every(function (p, i) { return p.title === leaves[i].title; });
      R.chk.rowsMatch = pg.length === leaves.length && pg.every(function (p, i) { return p.tables[0] && p.tables[0].rows === leaves[i].rows; });
      R.info = { pages: pg.slice(0, 4).map(function (p) { return p.title + ' :: ' + p.tables.map(function (x) { return x.rows; }).join(','); }),
                 want: leaves.slice(0, 4).map(function (l) { return l.title + ' :: ' + l.rows; }) };
      // collapsed or open, the same paper
      $('#collapseAllGroups').trigger('click'); await sleep(200); await frames(3);
      var pc = await capturePdf();
      R.chk.collapsedSame = JSON.stringify(pc) === JSON.stringify(pg);
      // an outer group the search hid (a search on its summary hides IT, not its groups): none of its groups printed
      var t0 = top()[0]; t0.classList.add('search-hidden');
      var ph = await capturePdf(), k0 = bandName(t0);
      t0.classList.remove('search-hidden');
      R.chk.hiddenOuter = ph.length === pg.length - kids(t0).length && ph.every(function (p) { return p.title.indexOf(k0 + ' \u203A ') !== 0; });
      R.info.hidden = { pages: ph.length, all: pg.length, inT0: kids(t0).length };
    },
    // three levels: "A \u203A B \u203A C (n items)"
    n3pdf: async function () {
      var leaves = expectPages(), pg = await capturePdf();
      R.chk.pathTitles3 = pg.length === leaves.length && leaves.length > 0 && pg.every(function (p, i) { return p.title === leaves[i].title && (p.title.match(/\u203A/g) || []).length === 2; });
      // glpath: and the email's cards (Stacked) the same paths
      var m3 = mailCards(HC.getExportData('html').content), w3 = mailLeaves().map(pathTitle);
      R.chk.mailPath3 = m3.length === w3.length && w3.length > 0 && m3.every(function (c, i) { return c.name === w3[i] && (c.name.match(/\u203A/g) || []).length === 2; });
      R.info = { pages: pg.slice(0, 3).map(function (p) { return p.title; }), want: leaves.slice(0, 3).map(function (l) { return l.title; }),
                 mail: m3.slice(0, 3).map(function (c) { return c.name; }) };
    },
    // one level: every group is innermost - a plain title, one page each, as always
    pdf1: async function () {
      var leaves = expectPages(), pg = await capturePdf();
      R.chk.plainTitles = pg.length === leaves.length && pg.every(function (p, i) { return p.title === leaves[i].title && p.title.indexOf('\u203A') < 0; });
      R.chk.onePagePerGroup = pg.length === top().length && pg.every(function (p) { return p.tables.length === 1; });
      // glpath: so are the email's cards - one level has nothing above it (a guard)
      var mc = mailCards(HC.getExportData('html').content);
      R.chk.mailPlain = mc.length === top().length && mc.length > 0 && mc.every(function (c, i) { return c.name === bandOf(top()[i]).name && c.name.indexOf('\u203A') < 0; });
      R.info = { pages: pg.slice(0, 3).map(function (p) { return p.title; }), want: leaves.slice(0, 3).map(function (l) { return l.title; }) };
    },
    // glmail (2026-10-14): with a branch selected in List, the email and Copy as HTML carry it as the screen
    // draws it - ONE card: its band, the first group's header, every group's rows in order, its total - and the
    // groups around it stay header-only cards. A group of it selected, and Stacked, are as before.
    nmail: async function () {
      var GL = window.Penumbra.groupList, t0 = top()[0], p0 = t0.getAttribute('data-group-path');
      itemOf(p0).querySelector('.pnb-gl-name').click(); await sleep(150); await frames(4);
      var lv = leavesOf(t0), n = mailLeaves().length;
      var m = mailCards(HC.getExportData('html').content), mt = m.filter(function (c) { return c.table; }), c0 = mt[0];
      R.chk.oneCard = lv.length >= 2 && selected() === t0 && mt.length === 1 && m.length === n - lv.length + 1;
      var b = bandOf(t0);
      R.chk.band = !!c0 && b.agg.length > 0 && c0.name === b.name && c0.count === b.count && c0.agg === b.agg;
      // its total: the screen's, once - shown, and without the summary badges
      var pt = ptotalTexts(t0);
      R.chk.foot = !!c0 && pt.length > 1 && c0.feet.length === 1 && JSON.stringify(c0.feet[0]) === JSON.stringify(pt) && c0.footHidden === 0 && !c0.badges;
      R.info = { cards: m.length, withTable: mt.length, leaves: n, inBranch: lv.length, band: b, pt: pt,
                 card: c0 ? { name: c0.name, count: c0.count, agg: c0.agg, rows: c0.rows.length, feet: c0.feet, hidden: c0.footHidden, badges: c0.badges } : null };
      // a group of it selected: its own card, as before - its band, its rows, its footer - titled with the
      // group above it (glpath)
      GL.select(lv[1].getAttribute('data-group-path')); await frames(4);
      var ml = mailCards(HC.getExportData('html').content), lt = ml.filter(function (c) { return c.table; }), l0 = lt[0], bl = bandOf(lv[1]);
      R.chk.leafOwn = selected() === lv[1] && ml.length === n && lt.length === 1 && l0.name === b.name + ' \u203A ' + bl.name && l0.count === bl.count
        && l0.rows.length === rowsOf(lv[1]).length && l0.feet.length === 1;
      // ... and the branch's total looks as that group's own footer does, cell for cell
      R.chk.footLook = R.chk.foot && !!l0 && c0.footStyles.length > 1 && c0.footStyles.length === l0.footStyles.length
        && c0.footStyles.every(function (st, i) { return st === l0.footStyles[i]; });
      R.info.leaf = l0 ? { name: l0.name, rows: l0.rows.length, feet: l0.feet.length, st0: [c0 && c0.footStyles[1], l0.footStyles[1]] } : null;
      // Stacked with the branch's groups open: a card per group (a guard) - their rows, in order, are the
      // branch card's, and the first one's header is its header. Switched FROM the branch selected (a group
      // of it selected last would leave no branch for Stacked to pick up)
      GL.selectGroup(t0); await frames(4);
      R.info.reselected = selected() === t0 && t0.classList.contains('pnb-gl-merge');
      await setLayout('stacked');
      await onlyOpen([t0].concat(lv));
      var ms = mailCards(HC.getExportData('html').content), st = ms.filter(function (c) { return c.table; });
      R.chk.stackedCards = R.info.reselected && !isOn() && ms.length === n && st.length === lv.length;
      var cat = []; st.forEach(function (c) { cat = cat.concat(c.rows); });
      R.chk.rows = !!c0 && c0.rows.length > lv.length && JSON.stringify(c0.rows) === JSON.stringify(cat) && c0.head.length > 3
        && JSON.stringify(c0.head) === JSON.stringify(st[0] ? st[0].head : null);
      R.info.stacked = { cards: ms.length, withTable: st.length, rows: cat.length };
    },
    // emailnine (2026-12-06): Hide Empty Columns hides a column of the selected outer group (V_DATE, emptied in its rows): its total
    // stays, one cell under each heading that shows. The total came with a cell for the hidden heading too, and the list draws none
    // that does not match its headings: it was gone, on the screen only (the email had its own way around it: emailfix A6)
    nempty: async function () {
      var t0 = top()[1], p0 = t0.getAttribute('data-group-path'), name = bandOf(t0).name;   // (the first is the blank one)
      itemOf(p0).querySelector('.pnb-gl-name').click(); await sleep(150); await frames(4);
      var pt = function () { return content(t0).querySelector(':scope > .pnb-gl-ptotal'); };
      var heads = function () { return Array.prototype.filter.call(leavesOf(t0)[0].querySelectorAll(':scope > .group-content > table > thead > tr:first-child > th'), function (th) { return getComputedStyle(th).display !== 'none'; }); };
      var cells = function () { var p = pt(); return p ? Array.prototype.slice.call(p.querySelectorAll(':scope > .pnb-gl-ptcell')) : []; };
      // each cell under its own heading, and what the total says by heading
      var lined = function () { var h = heads(), c = cells(); return c.length > 1 && c.length === h.length && c.every(function (x, i) { return Math.abs(x.getBoundingClientRect().left - h[i].getBoundingClientRect().left) < 1.5; }); };
      var said = function () { var h = heads(), o = {}; ptotalTexts(t0).forEach(function (s, i) { if (s && h[i]) { o[h[i].getAttribute('data-colname') || '#'] = s; } }); return o; };
      var h0 = heads().length, s0 = said(), M = HC.getMaster(), emptied = 0;
      R.chk.before = selected() === t0 && lined() && /\d/.test(s0.V_AMOUNT || '');
      M.forEach(function (m) { if (String(m.get('H_GROUP')) === name) { m.set('V_DATE', ''); emptied++; } });
      window.Penumbra.naCols.set('blank'); await sleep(150); await frames(5);
      var s1 = said(), h1 = heads();
      R.info = { name: name, emptied: emptied, heads: [h0, h1.length], cells: cells().length, said: [s0, s1] };
      R.chk.hides = emptied > 3 && h1.length === h0 - 1 && !h1.some(function (th) { return th.getAttribute('data-colname') === 'V_DATE'; });
      R.chk.total = !!pt() && pt().getClientRects().length > 0 && lined() && s1.V_AMOUNT === s0.V_AMOUNT;
      var c0 = mailCards(HC.getExportData('html').content).filter(function (c) { return c.table; })[0];
      R.chk.mail = !!c0 && c0.feet.length === 1 && c0.feet[0].length === c0.head.length && JSON.stringify(c0.feet[0]) === JSON.stringify(ptotalTexts(t0));
      window.Penumbra.naCols.set(null); await sleep(150); await frames(5);
      R.chk.back = heads().length === h0 && lined() && said().V_AMOUNT === s0.V_AMOUNT;
    },
    // bandrest (2026-12-25): a branch above a split level (H_GROUP, then H_NL split at its new line: a row under each of its
    // two words). Its tables hold a row once per word; its total row counts each row once, as its pill and its own summary do
    // (bandonce), on the screen and in the card it gives the email. The build before it added every copy
    nmergesplit: async function () {
      var t0 = top()[1], p0 = t0.getAttribute('data-group-path'), name = bandOf(t0).name;   // (the first is the blank one)
      itemOf(p0).querySelector('.pnb-gl-name').click(); await sleep(150); await frames(4);
      var num = function (s) { var v = String(s == null ? '' : s).replace(/[^0-9.\-]/g, ''); return v === '' ? NaN : parseFloat(v); };
      var near = function (a, b) { return Math.abs(a - b) < 0.011; };
      var fx = window.__rowsFixture.filter(function (r) { return r.H_GROUP === name; });
      var sum = function (c) { return Math.round(fx.reduce(function (a, r) { return a + num(r[c]); }, 0) * 100) / 100; };
      var wantA = sum('H_AMT'), wantM = sum('V_AMOUNT');
      var lv = leavesOf(t0), shown = lv.reduce(function (a, w) { return a + rowsOf(w).length; }, 0), b = bandOf(t0);
      var heads = function () { return Array.prototype.filter.call(lv[0].querySelectorAll(':scope > .group-content > table > thead > tr:first-child > th'), function (th) { return getComputedStyle(th).display !== 'none'; }); };
      var byHead = function (cells) { var h = heads(), o = {}; cells.forEach(function (s, i) { if (s && h[i]) { o[h[i].getAttribute('data-colname') || '#'] = s; } }); return o; };
      var s0 = byHead(ptotalTexts(t0));
      // the premise: the branch's tables list more rows than it holds, and its own band counts and sums it once
      R.chk.splitRows = selected() === t0 && lv.length >= 2 && fx.length > 20 && shown > fx.length && num(b.count) === fx.length && near(num(b.agg), wantA);
      R.chk.splitTotal = near(num(s0.H_AMT), wantA) && near(num(s0.V_AMOUNT), wantM);
      // a Distinct on the split column itself: every value of it, as before (a copy holds the row's whole cell, not its piece)
      var dist = Object.keys(fx.reduce(function (o, r) { o[String(r.H_NL).replace(/\s+/g, ' ').trim()] = 1; return o; }, {})).length;
      R.chk.splitDistinct = dist > 5 && num(s0.H_NL) === dist;
      var c0 = mailCards(HC.getExportData('html').content).filter(function (c) { return c.table; })[0], m0 = c0 && c0.feet.length === 1 ? byHead(c0.feet[0]) : {};
      R.chk.splitMail = !!c0 && near(num(m0.H_AMT), wantA) && near(num(m0.V_AMOUNT), wantM);
      R.info = { name: name, rows: fx.length, shown: shown, leaves: lv.length, band: b, want: { H_AMT: wantA, V_AMOUNT: wantM, H_NL: dist }, total: s0, mail: m0 };
    },
    // glpath (2026-10-14): every card is titled with the groups it sits in, as the List crumb and the PDF
    // titles are - a nested group selected in List (its own card), the header-only cards, and all of Stacked
    npath: async function () {
      var GL = window.Penumbra.groupList, t1 = top()[1], lf = kids(t1)[1];
      GL.select(lf.getAttribute('data-group-path')); await frames(4);
      var want = mailLeaves().map(pathTitle);
      var m = mailCards(HC.getExportData('html').content), mt = m.filter(function (c) { return c.table; });
      R.chk.listLeafPath = selected() === lf && mt.length === 1 && mt[0].name === pathTitle(lf) && (mt[0].name.match(/\u203A/g) || []).length === 1;
      R.chk.listAllPaths = want.length > 6 && m.length === want.length && m.every(function (c, i) { return c.name === want[i]; });
      await setLayout('stacked');
      var ms = mailCards(HC.getExportData('html').content);
      R.chk.stackedPaths = !isOn() && ms.length === want.length && ms.every(function (c, i) { return c.name === want[i]; });
      R.info = { sel: pathTitle(lf), got: mt[0] ? mt[0].name : null, list: m.slice(0, 3).map(function (c) { return c.name; }),
                 stacked: ms.slice(0, 3).map(function (c) { return c.name; }), want: want.slice(0, 3), n: [m.length, ms.length, want.length] };
    },
    // glmail, three levels: a middle group's card is titled with the group above it, as its crumb is; a
    // middle group the search hid takes its groups out of the card AND out of the cards; a branch the search
    // leaves one group of is still the branch's card (the screen still draws its band and total)
    n3mail: async function () {
      var GL = window.Penumbra.groupList, t0 = top()[0], mids = kids(t0), m1 = mids[1];
      GL.selectGroup(m1); await frames(4);
      var n = mailLeaves().length, lv = leavesOf(m1);
      var m = mailCards(HC.getExportData('html').content), mt = m.filter(function (c) { return c.table; }), c0 = mt[0];
      var want = bandOf(t0).name + ' \u203A ' + bandOf(m1).name;
      R.chk.pathName = selected() === m1 && lv.length >= 2 && mt.length === 1 && m.length === n - lv.length + 1 && c0.name === want;
      R.info = { name: c0 && c0.name, want: want, cards: m.length, withTable: mt.length, leaves: n, inBranch: lv.length };
      // a middle group the search hid: neither in the outer group's card nor a card of its own
      mids[0].classList.add('search-hidden');
      GL.selectGroup(t0); await frames(4);
      var n2 = mailLeaves().length, drawnL = leavesOf(t0).filter(function (w) { return !mids[0].contains(w); });
      var m2 = mailCards(HC.getExportData('html').content), mt2 = m2.filter(function (c) { return c.table; }), c2 = mt2[0];
      var wantRows = drawnL.reduce(function (a, w) { return a + rowsOf(w).length; }, 0), pt2 = ptotalTexts(t0);
      R.chk.hiddenMid = selected() === t0 && n2 === n - leavesOf(mids[0]).length && mt2.length === 1 && m2.length === n2 - drawnL.length + 1
        && c2.rows.length === wantRows && pt2.length > 1 && JSON.stringify(c2.feet[0] || null) === JSON.stringify(pt2);
      R.info.hidden = { cards: m2.length, withTable: mt2.length, leaves: n2, drawn: drawnL.length, rows: c2 && c2.rows.length, wantRows: wantRows };
      mids[0].classList.remove('search-hidden');
      // a branch the search leaves ONE group of: still the branch's band, its total under the one group's rows
      var gk = kids(m1); gk.slice(1).forEach(function (w) { w.classList.add('search-hidden'); });
      GL.selectGroup(m1); await frames(4);
      var m3 = mailCards(HC.getExportData('html').content), mt3 = m3.filter(function (c) { return c.table; }), c3 = mt3[0], pt3 = ptotalTexts(m1);
      R.chk.oneLeaf = selected() === m1 && gk.length >= 2 && mt3.length === 1 && c3.name === want && c3.count === bandOf(m1).count
        && c3.rows.length === rowsOf(gk[0]).length && pt3.length > 1 && JSON.stringify(c3.feet[0] || null) === JSON.stringify(pt3);
      R.info.one = { name: c3 && c3.name, rows: c3 && c3.rows.length, want: rowsOf(gk[0]).length, pt: pt3, feet: c3 && c3.feet };
      gk.forEach(function (w) { w.classList.remove('search-hidden'); });
    },
    // glsweep (2026-10-14): the bug sweep of a selected branch
    nsweep: async function () {
      var GL = window.Penumbra.groupList, t0 = top()[0], p0 = t0.getAttribute('data-group-path');
      // (the build before glsweep has neither: its checks go red one by one, not the scenario)
      var mT = function (x) { return GL.mergeTables ? GL.mergeTables(x) : null; }, sG = function (w) { return GL.selectGroup ? GL.selectGroup(w) : false; };
      var wasOpen = {}; Array.prototype.forEach.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper.group-leaf'), function (w) { wasOpen[w.getAttribute('data-group-path')] = w.classList.contains('open'); });
      itemOf(p0).querySelector('.pnb-gl-name').click(); await sleep(150); await frames(4);
      var c = content(t0), lv = leavesOf(t0), tbls = lv.map(function (w) { return w.querySelector(':scope > .group-content > table'); });
      // the branch's tables, in order, for any of them - and null for a table outside it
      var mt = mT(tbls[1]), outside = top()[1].querySelector('.group-wrapper.group-leaf > .group-content > table');
      R.chk.mergeTables = !!mt && mt.length === tbls.length && mt.every(function (x, i) { return x === tbls[i]; }) && mT(outside) === null;
      // main.js's striping pass restarts in every group; the layout re-stripes after it
      HC.applyZebraStriping(); await frames(2);
      var zz = []; lv.forEach(function (w) { Array.prototype.forEach.call(w.querySelectorAll(':scope > .group-content > table > tbody > tr'), function (tr) { if (tr.style.display !== 'none') { zz.push(zebraOf(tr)); } }); });
      R.chk.stripesAfterMain = zz.length > 2 && zz.every(function (s, i) { return s === (i % 2 ? 'd' : 'l'); });
      // a scroll into view stays clear of the header and the total
      var head = tbls[0].tHead, pt = c.querySelector(':scope > .pnb-gl-ptotal');
      R.chk.scrollPad = parseFloat(c.style.scrollPaddingTop) === Math.ceil(head.getBoundingClientRect().height) && !!pt
        && parseFloat(c.style.scrollPaddingBottom) === Math.ceil(pt.getBoundingClientRect().height);
      // the total's badge opens the type menu; a pick (Average) rebuilds the groups' footers in place, with no
      // event - the total follows
      var badge = pt ? pt.querySelector('.pnb-sum-badge') : null, bcell = badge ? badge.closest('.pnb-gl-ptcell') : null;
      var bid = bcell ? bcell.getAttribute('data-column') : null;
      if (badge) { badge.click(); }
      await frames(2);
      var menu = document.querySelector('.sp-sumtype-menu');
      R.chk.badgeMenu = !!menu && !!badge && badge.classList.contains('is-open');
      var opt = menu ? menu.querySelector('.sp-sumtype-opt[data-type="avg"]') : null;
      if (opt) { opt.click(); }
      await sleep(150); await frames(5);
      var pt2 = c.querySelector(':scope > .pnb-gl-ptotal'), cell2 = pt2 && bid !== null ? pt2.querySelector('.pnb-gl-ptcell[data-column="' + bid + '"]') : null;
      var vals = []; tbls.forEach(function (x) { Array.prototype.forEach.call(x.querySelectorAll(':scope > tbody > tr:not(.search-hidden) > td[data-column="' + bid + '"]'), function (td) { var v = parseFloat(String(td.textContent).replace(/[^0-9.\-]/g, '')); if (!isNaN(v)) { vals.push(v); } }); });
      var avg = vals.reduce(function (a, b) { return a + b; }, 0) / (vals.length || 1);
      var got = cell2 ? parseFloat(String((cell2.querySelector('strong') || cell2).textContent).replace(/[^0-9.\-]/g, '')) : NaN;
      R.chk.totalFollows = !!cell2 && cell2.getAttribute('data-sum-type') === 'avg' && Math.abs(got - avg) < 0.011;
      R.info.avg = { want: avg, got: got, n: vals.length, type: cell2 && cell2.getAttribute('data-sum-type') };
      // a row grows (hover expand, a wrap): the header's range follows - at the box's end the header is still at its top
      var tr2 = lv[1].querySelector(':scope > .group-content > table > tbody > tr');
      var grow = document.createElement('div'); grow.style.height = '300px'; tr2.cells[2].appendChild(grow);
      await frames(4);
      c.scrollTop = c.scrollHeight; await frames(4);
      var hr = head.getBoundingClientRect(), cr = c.getBoundingClientRect();
      R.chk.rangeFollows = c.scrollTop > 300 && Math.abs(hr.top - (cr.top + c.clientTop)) <= 1.5;
      R.info.range = { scroll: c.scrollTop, head: hr.top, box: cr.top };
      grow.parentNode.removeChild(grow); await frames(3); c.scrollTop = 0; await frames(2);
      // a band's note button is not swallowed by the band's guard
      var band = t0.querySelector(':scope > .group-header'), nbtn = document.createElement('button');
      nbtn.className = 'journal-pvnote-btn'; band.insertBefore(nbtn, band.querySelector(':scope > .group-name'));
      var heard = false, lis = function (e) { if (e.target === nbtn) { heard = true; } e.stopPropagation(); };
      band.addEventListener('click', lis, false);
      nbtn.click(); await frames(1);
      band.removeEventListener('click', lis, false); nbtn.parentNode.removeChild(nbtn);
      R.chk.noteBtn = heard;
      // selectGroup: an innermost group, then the branch again
      sG(lv[1]); await frames(3);
      var s1 = selected() === lv[1];
      sG(t0); await frames(3);
      R.chk.selectGroup = s1 && selected() === t0 && t0.classList.contains('pnb-gl-merge');
      // a rebuild (a search keystroke, a regroup) draws a NEW box for the branch: it is put back where it was
      c = content(t0); c.scrollTop = 400; await frames(2);
      var top0 = c.scrollTop;
      HC.rebuildGroupedView(); await sleep(300); await frames(6);
      var t0b = top()[0], cb = content(t0b);
      R.chk.rebuildKeeps = top0 > 300 && t0b !== t0 && selected() === t0b && Math.abs(cb.scrollTop - top0) <= 1;
      R.info.rebuild = { before: top0, after: cb.scrollTop, same: t0b === t0 };
      // ... and what the branch opened is closed again once it is not drawn (kept by path, across the rebuild)
      var other = top()[1].querySelector('.group-wrapper.group-leaf');
      GL.select(other.getAttribute('data-group-path')); await frames(4);
      R.chk.closedAfterRebuild = leavesOf(top()[0]).every(function (w) { return !w.classList.contains('open') || wasOpen[w.getAttribute('data-group-path')]; });
      // a snapshot preview puts the container back from its saved HTML: one total, and the list's keys work
      itemOf(top()[0].getAttribute('data-group-path')).querySelector('.pnb-gl-name').click(); await sleep(150); await frames(4);
      var rr = root(); rr.innerHTML = rr.innerHTML;
      $(document).trigger('penumbra:groupedRendered'); await sleep(100); await frames(5);
      R.chk.oneTotal = rr.querySelectorAll('.pnb-gl-ptotal').length === 1;
      var l = list(), a0 = l.querySelector('.pnb-gl-item.is-active'); l.focus();
      key(l, 'ArrowDown'); await frames(3);
      var a1 = list().querySelector('.pnb-gl-item.is-active');
      R.chk.listKeys = !!a0 && !!a1 && a0.getAttribute('data-path') !== a1.getAttribute('data-path');
      // print: the stylesheet's print rules applied - every group's header and band drawn, no parent total
      itemOf(top()[0].getAttribute('data-group-path')).querySelector('.pnb-gl-name').click(); await sleep(150); await frames(4);
      function printRules(onp) { Array.prototype.forEach.call(document.styleSheets, function (sh) { if (!/penumbra_grouplist\.css/.test(sh.href || '')) { return; } Array.prototype.forEach.call(sh.cssRules, function (ru) { if (ru.media && /^print$|^all$/.test(ru.media.mediaText) && ru.__pnbPrint !== false) { if (onp && ru.media.mediaText === 'print') { ru.media.mediaText = 'all'; ru.__pnbPrint = true; } else if (!onp && ru.__pnbPrint) { ru.media.mediaText = 'print'; ru.__pnbPrint = false; } } }); }); }
      printRules(true); await frames(3);
      var t0c = top()[0], lvc = leavesOf(t0c), ptc = t0c.querySelector(':scope > .group-content > .pnb-gl-ptotal');
      R.chk.printAll = lvc.length >= 2 && lvc.every(function (w) { var h = w.querySelector(':scope > .group-content > table > thead'), b = w.querySelector(':scope > .group-header'); return h.getBoundingClientRect().height > 10 && b.getClientRects().length > 0; })
        && (!ptc || getComputedStyle(ptc).display === 'none');
      printRules(false); await frames(3);
    },
    // glsweep: a search on a group's summary hides a MIDDLE group and its rows, not the groups inside it -
    // the first group drawn is the 'first' (its header shown), and the hidden ones are not in the branch's tables
    n3hidden: async function () {
      var t0 = top()[0], p0 = t0.getAttribute('data-group-path'), mids = kids(t0);
      mids[0].classList.add('search-hidden');
      itemOf(p0).querySelector('.pnb-gl-name').click(); await sleep(150); await frames(4);
      var first = t0.querySelector('.group-wrapper.pnb-gl-mfirst');
      var head = first ? first.querySelector(':scope > .group-content > table > thead') : null;
      R.chk.firstDrawn = !!first && !mids[0].contains(first) && !!head && head.getBoundingClientRect().height > 10;
      var GLh = window.Penumbra.groupList, mt = first && GLh.mergeTables ? GLh.mergeTables(first.querySelector(':scope > .group-content > table')) : null;
      R.chk.hiddenOut = !!mt && mt.length > 1 && mt.every(function (x) { return !mids[0].contains(x); });
      R.info = { mids: mids.length, first: first && first.getAttribute('data-group-path'), tables: mt && mt.length };
      mids[0].classList.remove('search-hidden');
    },
    // (the email is not Stacked's any more - it carries the branch as ONE card: glmail, see nmail)
    nmergeexp: async function () {
      var t0 = top()[0], p0 = t0.getAttribute('data-group-path');
      itemOf(p0).querySelector('.pnb-gl-name').click(); await sleep(150); await frames(4);
      var pa = await pdf(), xa = exportsText();
      await setLayout('stacked');
      await onlyOpen([t0].concat(leavesOf(t0)));
      var pb = await pdf(), xb = exportsText();
      R.chk.pdf = pa === pb && pa.length > 100;
      R.chk.exports = xa === xb && xa.length > 100;
      R.info = { pdf: [pa.length, pb.length], exp: [xa.length, xb.length] };
    },
    // A window under 900px is Stacked; widening it brings the list back.
    narrow: async function () {
      R.chk.stackedNarrow = !isOn() && !list() && shownTop().length === 6;
      window.__FAKEW = 1500; window.dispatchEvent(new Event('resize')); await sleep(100); await frames(4);
      R.chk.listWide = isOn() && !!list() && shownTop().length === 1;
    },
    // &grouplist=off: Stacked, and no Layout choice offered.
    kill: async function () {
      R.chk.off = !isOn() && !list() && shownTop().length === 6;
      R.chk.rowHidden = $('#groupLayoutRow').css('display') === 'none';
    },
    // A tall block above the grouped view (the docked admin console was ~2,100px on the
    // user's screen, 2026-10-03): no room to fit, so the box keeps the stacked 425px - and
    // so does the list (it fell back to a cramped 150px).
    tallabove: async function () {
      var tall = document.createElement('div'); tall.id = 'zzTallAbove'; tall.style.height = '2100px';
      var tv = document.getElementById('table-view-container'); tv.parentNode.insertBefore(tall, tv);
      window.dispatchEvent(new Event('resize')); await sleep(100); await frames(4);
      var sel = selected(), c = content(sel), l = list();
      // glfit (2026-10-14): the room is the window's once the page is scrolled to the frame
      // (the list and band stick under --pnb-grp-base) - not the 425px cap any more
      var base = parseFloat(getComputedStyle(root()).getPropertyValue('--pnb-grp-base')) || 0;
      var sbH = (function () { var sb = document.getElementById('pnbStatusBar'); return sb ? sb.getBoundingClientRect().height : 0; })();
      var bmh = c ? parseFloat(c.style.maxHeight) || 0 : 0, lmh = l ? parseFloat(l.style.maxHeight) || 0 : 0;
      R.chk.boxFits = bmh > 425 + 100;
      R.chk.listFits = lmh > 425 + 100;
      // scrolled so the frame's top meets the pinned chrome: the group ends at the fit line
      window.scrollTo(0, root().getBoundingClientRect().top + window.pageYOffset - base); await frames(3);
      var want = innerHeight - sbH - 12, end = sel.getBoundingClientRect().bottom + parseFloat(getComputedStyle(sel).marginBottom) + (parseFloat(getComputedStyle(root()).borderBottomWidth) || 0);
      R.chk.inPlace = Math.abs(end - want) <= 2 && sel.getBoundingClientRect().top >= base - 1;
      // a window too short for MIN_FIT keeps the stacked cap
      var saveH = Object.getOwnPropertyDescriptor(window, 'innerHeight');
      Object.defineProperty(window, 'innerHeight', { configurable: true, get: function () { return base + 180; } });
      window.Penumbra.groupList.sync(); await frames(2);
      R.chk.tinyCap = !content(selected()).style.maxHeight && getComputedStyle(content(selected())).maxHeight === '425px';
      var tl = list(), tinyList = tl ? parseFloat(tl.style.maxHeight) || 0 : 0;
      R.chk.listFloor = tinyList === 425;   // (2026-12-27, faultfix3) and the list beside it: no check since glfit wrote this scene anew, so its fault (listfloor150) showed nowhere
      if (saveH) { Object.defineProperty(window, 'innerHeight', saveH); } else { delete window.innerHeight; }
      window.Penumbra.groupList.sync(); await frames(2);
      R.info = { boxMaxH: bmh, listMaxH: lmh, tinyList: tinyList, base: base, end: end, want: want, top: sel.getBoundingClientRect().top };
    },
    // A fault inside the module falls back to Stacked and STAYS there (no retry loop).
    broken: async function () {
      var l = list();
      Object.defineProperty(l, 'textContent', { configurable: true, set: function () { throw new Error('zz test fault'); } });
      items()[1].click(); await frames(3);
      R.chk.fellBack = !isOn() && !list() && shownTop().length === 6;
      $(document).trigger('penumbra:groupedRendered'); await frames(3);
      R.chk.staysStacked = !isOn() && !list() && shownTop().length === 6;
    },
    // Remove Grouping takes the list with it and resets the layout.
    exit: async function () {
      R.chk.onBefore = isOn();
      // The grid rule must give way to .hide()'s inline display:none AT ONCE, in the
      // same task - not only after the module's teardown a frame later.
      var r0 = root(), prev = r0.style.display;
      r0.style.display = 'none';
      R.chk.cssGuard = getComputedStyle(r0).display === 'none';
      r0.style.display = prev;
      await frames(3);
      await HC.removeGrouping();
      await until(function () { return root().style.display === 'none'; }, 10000); await sleep(200); await frames(4);
      R.chk.gone = !isOn() && !list() && getComputedStyle(root()).display === 'none';
      R.chk.reset = HC.getLayout() === 'stacked';
      R.chk.fieldReset = $('#groupLayout').val() === 'stacked';
    },

    // ---- round 2 (grplist2) ----------------------------------------------------------
    // A long text column: the table fits its box FIRST, as in Stacked (the text wraps);
    // the first build sized it to the widest text and scrolled sideways.
    longtext: async function () {
      var c = content(selected()), t = c.querySelector(':scope > table');
      var mw = parseFloat(t.style.minWidth) || 0;
      R.chk.minByHeadings = mw > 0 && mw < c.clientWidth;
      R.chk.fits = c.scrollWidth <= c.clientWidth + 1;
      R.chk.tableFills = Math.abs(t.getBoundingClientRect().width - c.clientWidth) <= 2;
      var row = t.tBodies[0] && t.tBodies[0].rows[0];
      R.chk.wraps = !!row && row.getBoundingClientRect().height > 40;
      R.info = { minW: t.style.minWidth, cw: c.clientWidth, sw: c.scrollWidth, tw: Math.round(t.getBoundingClientRect().width), rowH: row && Math.round(row.getBoundingClientRect().height) };
    },
    // All 20 columns scroll sideways; narrowing them in the column-width tool shrinks
    // the needed width - and the scroll - instead of re-spreading it; clearing the
    // widths brings it back.
    pinnarrow: async function () {
      var host = window.Penumbra && window.Penumbra.colWidthsHost;
      var c = content(selected()), t = c.querySelector(':scope > table');
      var mw0 = parseFloat(t.style.minWidth) || 0, sw0 = c.scrollWidth, cw = c.clientWidth;
      R.chk.scrollsFirst = sw0 > cw + 40;
      var names = Array.prototype.filter.call(t.querySelectorAll(':scope > thead > tr > th[data-colname]'), function (th) {
        return th.style.display !== 'none' && /^[VH]_/.test(th.getAttribute('data-colname'));
      }).map(function (th) { return th.getAttribute('data-colname'); });
      names.forEach(function (n) { host.setUser(n, 50); });
      await sleep(200); await frames(5);
      c = content(selected()); t = c.querySelector(':scope > table');
      var mw1 = parseFloat(t.style.minWidth) || 0, sw1 = c.scrollWidth;
      var th0 = t.querySelector(':scope > thead > tr > th[data-colname="' + names[0] + '"]');
      R.chk.pinDrawn = !!th0 && Math.abs(th0.getBoundingClientRect().width - 50) <= 2;
      // grplist9: with a pin the tool writes the FREE columns' shares as % !important, so
      // the module's widths must be inline !important or the headings are cut (seen live)
      var free = Array.prototype.filter.call(t.querySelectorAll(':scope > thead > tr > th[data-colname]'), function (h) {
        return h.style.display !== 'none' && !/^[VH]_/.test(h.getAttribute('data-colname'));
      });
      var cutP = cutHeads(free);
      R.chk.headsFitPinned = free.length > 0 && cutP.length === 0;
      R.info.cutPinned = cutP; R.info.freeW = free.map(function (h) { return h.getAttribute('data-colname') + ':' + Math.round(h.getBoundingClientRect().width) + ' ' + h.style.width + '/' + h.style.getPropertyPriority('width'); });
      R.chk.shrinks = mw1 > 0 && mw1 < mw0 - 300;
      R.chk.noScroll = sw1 <= c.clientWidth + 1;
      // grplist2b: before the tool's first pass (a frame after a render; never in a
      // background tab) its stylesheet is not there and main.css's generic th
      // max-width (350px) is all there is to read - a set width must still count as
      // what was asked, never more (seen live: four 40px columns counted as 1,400px)
      var gs = document.getElementById('pnbColWidthGroupStyle'), gsText = gs ? gs.textContent : null;
      if (gs) { gs.textContent = ''; }
      window.Penumbra.groupList.sync(); await frames(2);
      var tNoRule = content(selected()).querySelector(':scope > table');
      var mwNoRule = parseFloat(tNoRule.style.minWidth) || 0;
      // grplist7: less what widenHeads added for a heading the percentages cut short (with
      // no rule the pinned columns are not held at 50px, so '#' gets a sliver) - the
      // headings' SUM is what must not exceed what was asked
      var grew = parseFloat(tNoRule.getAttribute('data-pnb-gl-grew')) || 0;
      R.chk.noRuleYet = !!gs && mwNoRule > 0 && mwNoRule - grew <= mw1 + 2;
      if (gs) { gs.textContent = gsText; }
      window.Penumbra.groupList.sync(); await frames(2);
      R.info.mwNoRule = mwNoRule; R.info.grew = grew;
      names.forEach(function (n) { host.setUser(n, null); });
      await sleep(200); await frames(5);
      c = content(selected()); t = c.querySelector(':scope > table');
      var mw2 = parseFloat(t.style.minWidth) || 0;
      R.chk.restores = Math.abs(mw2 - mw0) <= 2 && c.scrollWidth > c.clientWidth + 40;
      R.info = { cutPinned: R.info.cutPinned, freeW: R.info.freeW, n: names.length, mw: [mw0, mw1, mw2], mwNoRule: R.info.mwNoRule, grew: R.info.grew, sw: [sw0, sw1, c.scrollWidth], cw: cw, th0: th0 && Math.round(th0.getBoundingClientRect().width) };
    },
    // grplist9: ONLY '#' pinned (a saved layout, seen live): the tool then writes every
    // other column's share as `width: N% !important`, so the module's widths must be
    // inline !important or the free headings are cut short.
    pinhash: async function () {
      var host = window.Penumbra && window.Penumbra.colWidthsHost;
      host.setUser('#', 80); await sleep(300); await frames(5);
      var c = content(selected()), t = c.querySelector(':scope > table');
      var ths = Array.prototype.filter.call(t.querySelectorAll(':scope > thead > tr:first-child > th'), function (h) { return h.style.display !== 'none'; });
      var cut = cutHeads(ths);
      var hash = ths.filter(function (h) { return h.getAttribute('data-colname') === '#'; })[0];
      var gs = document.getElementById('pnbColWidthGroupStyle');
      R.chk.toolRule = !!gs && /!important/.test(gs.textContent) && /%!important/.test(gs.textContent);
      R.chk.pinDrawn = !!hash && Math.abs(hash.getBoundingClientRect().width - 80) <= 2;
      R.chk.headsFit = ths.length > 0 && cut.length === 0;
      R.chk.important = ths.some(function (h) { return h.style.getPropertyPriority('width') === 'important'; });
      R.info = { cut: cut, hashW: hash && Math.round(hash.getBoundingClientRect().width), minW: t.style.minWidth, grew: t.getAttribute('data-pnb-gl-grew'),
                 widths: ths.slice(0, 6).map(function (h) { return h.getAttribute('data-colname') + ':' + Math.round(h.getBoundingClientRect().width) + ' ' + h.style.width + '/' + h.style.getPropertyPriority('width'); }) };
      host.setUser('#', null); await sleep(200); await frames(5);
      R.chk.toolClears = !gs.textContent;
      // ... and once the pin is gone the headings still fit (the frozen widths went back
      // to their percentages and the fit ran again) - measured late, after the tool's
      // own pass and the fit it schedules
      await sleep(900); await frames(5);
      var ths2 = Array.prototype.filter.call(content(selected()).querySelector(':scope > table').querySelectorAll(':scope > thead > tr:first-child > th'), function (h) { return h.style.display !== 'none'; });
      var cut2 = cutHeads(ths2);
      R.chk.headsFitAfter = cut2.length === 0;
      R.info.cutAfter = cut2;
    },
    // &colwidths=flat: the tool does not draw the grouped view, so a width set there
    // is not this table's - it fits by its headings (grplist2b).
    pinflat: async function () {
      var host = window.Penumbra && window.Penumbra.colWidthsHost;
      R.chk.viewsOff = !document.documentElement.classList.contains('pnb-colw-views');
      ['V_ID', 'V_NAME', 'V_AMOUNT', 'V_DATE'].forEach(function (n) { host.setUser(n, 600); });
      await sleep(200); await frames(5);
      var c = content(selected()), t = c.querySelector(':scope > table');
      var mw = parseFloat(t.style.minWidth) || 0;
      R.chk.ignoresPins = mw > 0 && mw < 1000;
      R.chk.fits = c.scrollWidth <= c.clientWidth + 1;
      R.info = { minW: t.style.minWidth, cw: c.clientWidth, sw: c.scrollWidth, html: document.documentElement.className };
    },
    // The list follows the report's density: the bands' font size, rows sized in em.
    density: async function () {
      function bandFs() { return getComputedStyle(document.querySelector('#groupedResultsContainer .group-wrapper > .group-header')).fontSize; }
      function listFs() { return list() ? getComputedStyle(list()).fontSize : ''; }
      function itemH() { return items()[0] ? items()[0].getBoundingClientRect().height : 0; }
      var fs0 = listFs(), b0 = bandFs(), h0 = itemH();
      R.chk.standard = !!fs0 && fs0 === b0;
      HC.applyDensity('compact'); await sleep(300); await frames(4);
      var fsC = listFs(), bC = bandFs(), hC = itemH();
      R.chk.compact = fsC === '10px' && bC === '10px';
      HC.applyDensity('easy-read'); await sleep(300); await frames(4);
      var fsE = listFs(), bE = bandFs(), hE = itemH();
      R.chk.easy = fsE === '14px' && bE === '14px';
      R.chk.rowsFollow = hC > 0 && hC < h0 && h0 < hE;
      R.info = { fs: [fs0, fsC, fsE], band: [b0, bC, bE], h: [h0, hC, hE] };
    },
    // Longer group names widen the list, up to 420px; a longer one ends in an
    // ellipsis, its full text on hover.
    listwidth: async function () {
      var l = list(), lw = l.getBoundingClientRect().width;
      R.chk.capped = lw >= 400 && lw <= 421;
      var nm = Array.prototype.slice.call(l.querySelectorAll('.pnb-gl-name'));
      var longOne = nm.filter(function (x) { return x.textContent.length > 60; })[0];
      var shortOnes = nm.filter(function (x) { return x.textContent.length <= 60; });
      R.chk.shortFull = shortOnes.length === 5 && shortOnes.every(function (x) { return x.scrollWidth <= x.clientWidth + 1; });
      R.chk.longClipped = !!longOne && longOne.scrollWidth > longOne.clientWidth + 10 && longOne.title === longOne.textContent;
      R.chk.groupBeside = !!selected() && selected().getBoundingClientRect().left >= l.getBoundingClientRect().right;
      R.info = { lw: Math.round(lw), names: nm.map(function (x) { return [x.textContent.length, x.scrollWidth, x.clientWidth]; }) };
    },
    // group_by|...|layout=list|stacked through the trigger path every snippet control
    // uses (executeChainStep -> the .snippet-action handler). Stored Stacked, summed.
    trigger: async function () {
      var steps = 0;
      $(document).on('penumbra:stepComplete.zzt', function () { steps++; });
      function state() { return HC.buildStateObject() || {}; }
      async function fire(cmd) {
        var s0 = steps;
        HC.executeChainStep(cmd);
        if (!(await until(function () { return steps > s0; }, 15000))) throw new Error('trigger "' + cmd + '": no stepComplete in 15 s');
        await sleep(150); await frames(4);
      }
      R.chk.startsStacked = !isOn() && shownTop().length === 6;
      // 1. only the layout differs: the layout-only shortcut, and the step completes
      var n0 = window.__REBUILDS || 0;
      await fire('group_by|H_GROUP|H_AMT|sum|layout=list');
      R.chk.listOn = isOn() && HC.getLayout() === 'list' && shownTop().length === 1;
      R.chk.layoutOnlyStep = (window.__REBUILDS || 0) === n0;
      R.chk.aggKept = !!state().groupAgg && state().groupAgg.column === 'H_AMT';
      // 2. a regroup that names no layout keeps the one on screen
      await fire('group_by|H_GROUP2|H_AMT|sum');
      R.chk.keepsList = isOn() && state().groupBy === 'H_GROUP2';
      // 3. ... even when a cancelled dialog left its Layout field on Stacked
      $('#groupLayout').val('stacked');
      await fire('group_by|H_GROUP|H_AMT|sum');
      R.chk.cancelIgnored = isOn() && state().groupBy === 'H_GROUP';
      // 4. an unknown layout is ignored; the positions after it still count
      await fire('group_by|H_GROUP|layout=sideways|H_AMT|sum');
      R.chk.junkIgnored = isOn() && !!state().groupAgg && state().groupAgg.column === 'H_AMT';
      // 5. back to Stacked
      await fire('group_by|H_GROUP|H_AMT|sum|layout=stacked');
      R.chk.toStacked = !isOn() && HC.getLayout() === 'stacked' && shownTop().length === 6;
      $(document).off('penumbra:stepComplete.zzt');
      R.info = { steps: steps, rebuilds: (window.__REBUILDS || 0) - n0, groupBy: state().groupBy, agg: state().groupAgg };
    },
    // grplist3: the dialog's Layout choice is one click on a radio over the hidden field.
    // Opening the dialog shows the layout on screen; Reset repaints it to Stacked.
    radio: async function () {
      function checked() { var x = document.querySelector('#groupLayoutRow input[name="groupLayoutChoice"]:checked'); return x ? x.value : null; }
      $('#configureGroupingBtn').trigger('click'); await sleep(400);
      R.chk.opened = $('#groupingLightbox').css('display') !== 'none';
      R.chk.openShowsList = checked() === 'list' && $('#groupLayout').val() === 'list';
      document.querySelector('#groupLayoutRow input[value="stacked"]').click();
      R.chk.clickSets = $('#groupLayout').val() === 'stacked';
      var n0 = window.__REBUILDS || 0;
      $('#confirmGroupingBtn').trigger('click'); await sleep(300); await frames(4);
      R.chk.appliedStacked = !isOn() && HC.getLayout() === 'stacked' && (window.__REBUILDS || 0) === n0;
      $('#configureGroupingBtn').trigger('click'); await sleep(400);
      R.chk.reopenShowsStacked = checked() === 'stacked';
      document.querySelector('#groupLayoutRow input[value="list"]').click();
      $('#resetGroupingBtn').trigger('click'); await sleep(200);
      R.chk.resetRepaints = checked() === 'stacked' && $('#groupLayout').val() === 'stacked';
      R.info = { checked: checked(), field: $('#groupLayout').val(), layout: HC.getLayout() };
    },
    // grplistcmp (2026-10-13): a snapshot COMPARISON is listed too. Its groups (New /
    // Removed / Unchanged Rows) sit one level down, in #snapshotComparisonContainer,
    // with no data-group-path. The real compare engine runs against a snapshot made from
    // the live rows: two dropped (New Rows) and one invented (Removed Rows).
    compare: async function () {
      function cws() { return Array.prototype.slice.call(document.querySelectorAll('#snapshotComparisonContainer > .group-wrapper')); }
      function cShown() { return cws().filter(drawn); }
      // the compare engine starts by fading the snapshot manager out and runs from its
      // callback: the harness has no manager, and an empty set never calls back
      if (!document.getElementById('snapshotAnalysisTemplate') && window.__SNAPTPL) { $('body').append(window.__SNAPTPL); }
      // ... and show_text() draws into index.php's toast dock
      if (!document.getElementById('action_overlay')) { $('body').append('<div id="action_overlay"></div>'); }
      if (!document.getElementById('manageSnapshotsLightbox')) { $('body').append('<div id="manageSnapshotsLightbox"></div>'); }
      window.__cerr = []; var _ce = console.error; console.error = function () { window.__cerr.push(Array.prototype.map.call(arguments, function (a) { return String(a && a.stack || a); }).join(' ').slice(0, 400)); return _ce.apply(console, arguments); };
      var master = HC.getMaster();
      var rows = master.slice(2).map(function (m) {
        var o = {}; m.forEach(function (v, k) { if (k !== '#') o[k] = v; }); return { rowData: o };
      });
      var fake = {}; Object.keys(rows[0].rowData).forEach(function (k) { fake[k] = 'zz-gone'; });
      rows.push({ rowData: fake });
      HC.runComparisonAndDisplayGrouped({ compressedData: HC.compressString(JSON.stringify(rows)), name: 'harness' });
      await until(function () { return document.body.classList.contains('snapshot-comparison-active') && cws().length === 3 && isOn() && items().length === 3; }, 20000);
      await sleep(400); await frames(4);
      if (items().length !== 3) throw new Error('compare: no 3-row list ' + JSON.stringify({ cmp: document.body.classList.contains('snapshot-comparison-active'),
        cws: cws().length, items: items().length, on: isOn(), layout: HC.getLayout(), rootKids: Array.prototype.map.call(root().children, function (k) { return k.id || k.className; }),
        rootDisp: root().style.display, count: countText(), errs: window.__errors.slice(0, 3), toast: $('#undo_text').text().slice(0, 300), cerr: (window.__cerr || []).slice(0, 3) }));
      var l = list(), sel = selected(), c = content(sel);
      var lr = l ? l.getBoundingClientRect() : null, sr = sel ? sel.getBoundingClientRect() : null;
      var want = innerHeight - (function () { var sb = document.getElementById('pnbStatusBar'); return sb ? sb.getBoundingClientRect().height : 0; })() - 12;
      R.chk.cmpOn = document.body.classList.contains('snapshot-comparison-active') && isOn();
      R.chk.cmpItems = items().length === 3 && items().map(function (i) { return i.getAttribute('data-path'); }).join('|') === cws().map(keyOf).join('|');
      R.chk.cmpOne = cShown().length === 1 && cShown()[0] === sel && sel.classList.contains('open') && !!c && getComputedStyle(c).display === 'block';
      // the right-hand pane: the group starts at the list's right edge, level with it, and
      // its box reaches the fit line
      R.chk.cmpPane = !!(lr && sr && Math.abs(sr.left - lr.right) <= 1.5 && Math.abs(sr.top - lr.top) <= 1.5);
      R.chk.cmpVisible = $('#snapshotComparisonContainer').is(':visible');
      // the count's "N of M categories" counts groups the SEARCH kept, not the ones drawn
      var sv = $('#tableSearch').val();
      $('#tableSearch').val('H_GROUP != nothing'); HC.updateComparisonResultCount(5);
      var ct = countText(); $('#tableSearch').val(sv);
      R.chk.cmpCount = / 3 of 3 categories/.test(ct);
      // the big group (Unchanged Rows, the third name): its box reaches the fit line
      items()[2].click(); await frames(4); await intoPlace();   // glfit: measured scrolled into place
      var bs = selected(), bc = content(bs), br = bs ? bs.getBoundingClientRect() : null;
      R.chk.cmpFit = !!(bs === cws()[2] && bc && bc.style.maxHeight && Math.abs(br.bottom + parseFloat(getComputedStyle(bs).marginBottom) - want) <= 3);
      // the divider runs the frame's full height beside a group taller than the list: the
      // container's ::after (column 1, row 3) fills from the list's bottom to the group's -
      // only when the comparison's box spans the three rows like a regular group does
      var ac = getComputedStyle(root(), '::after'), lb = list().getBoundingClientRect().bottom;
      var divH = parseFloat(ac.height) || 0;
      R.info.div = [Math.round(lb), Math.round(divH), Math.round(br.bottom), ac.borderRightWidth];
      R.chk.cmpDivider = br.bottom - lb > 50 && Math.abs(lb + divH - br.bottom) <= 2 && parseFloat(ac.borderRightWidth) >= 1;
      // a click on the second name shows that group alone
      items()[1].click(); await frames(3);
      R.chk.cmpClick = cShown().length === 1 && cShown()[0] === cws()[1] && selected() === cws()[1];
      // Configure Grouping > Apply with the comparison's own column: only the layout
      // applies - flipped in place, no regroup, the comparison stays
      var n0 = window.__REBUILDS || 0;
      setPcs('groupingColumnSelector', '__SNAP_TYPE'); setPcs('groupingColumnSelector2', ''); setPcs('groupingColumnSelector3', '');
      $('#groupLayout').val('stacked'); $('#groupingLightbox').show();
      $('#confirmGroupingBtn').trigger('click'); await sleep(300); await frames(4);
      R.chk.cmpApplyStacked = !isOn() && HC.getLayout() === 'stacked' && document.body.classList.contains('snapshot-comparison-active')
        && cws().length === 3 && !$('#groupingLightbox').is(':visible') && (window.__REBUILDS || 0) === n0;
      $('#groupLayout').val('list'); $('#groupingLightbox').show();
      $('#confirmGroupingBtn').trigger('click'); await sleep(300); await frames(4);
      R.chk.cmpApplyList = isOn() && HC.getLayout() === 'list' && document.body.classList.contains('snapshot-comparison-active')
        && cShown().length === 1 && (window.__REBUILDS || 0) === n0;
      $('#groupLayout').val('list'); $('#groupingLightbox').show();
      $('#confirmGroupingBtn').trigger('click'); await sleep(300);
      var toasts = document.body.innerText;
      R.chk.cmpNotice = /only the Layout choice/.test(toasts) && isOn();
      // the search re-runs the comparison from scratch (a NEW container): still a list
      var box0 = document.getElementById('snapshotComparisonContainer');
      $('#tableSearch').val(''); HC.runTableSearch();
      await until(function () { var b = document.getElementById('snapshotComparisonContainer'); return b && b !== box0 && cws().length === 3; }, 20000);
      await sleep(400); await frames(4);
      R.chk.cmpRerun = document.getElementById('snapshotComparisonContainer') !== box0 && isOn() && items().length === 3 && cShown().length === 1;
      // Clear: back to the report's own List grouping
      $('#removeGroupingLink').trigger('click');
      await until(function () { return !document.body.classList.contains('snapshot-comparison-active') && top().length === 6 && isOn(); }, 20000);
      await sleep(400); await frames(4);
      R.chk.cmpClear = !document.body.classList.contains('snapshot-comparison-active') && isOn() && items().length === 6 && shownTop().length === 1;
      R.info = { div: R.info.div, items: items().map(function (i) { return i.getAttribute('data-path'); }), keys: cws().map(keyOf), count: ct, layout: HC.getLayout(),
                 pane: lr && sr ? [Math.round(lr.right), Math.round(sr.left), Math.round(lr.top), Math.round(sr.top), Math.round(sr.bottom), Math.round(want)] : null,
                 rebuilds: (window.__REBUILDS || 0) - n0, fitB: br ? [Math.round(br.bottom), Math.round(want), bc && bc.style.maxHeight] : null,
                 toast: (toasts.match(/NOTICE[^\n]{0,120}/g) || []).slice(0, 3), cmpAfter: document.body.classList.contains('snapshot-comparison-active') };
    },
    // cmpgsort (2026-10-23): a sort made in the grouped view orders every group's table, never the flat rows. A
    // comparison's Clear puts the grouping back through the dialog's Apply - a regroup of the flat rows - and the
    // groups came back unsorted and unmarked while the page's sort still held it (the next click went straight to
    // descending, a repaint with no table marked an order the rows did not have). Stacked here.
    cmpsort: async function () {
      var flat0 = J(flatIds()), n0 = leaves().length;
      // a click on V_AMOUNT in the grouped view: every group's table ascending, every group's heading marked
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s0 = sortNow(), ids0 = J(leafIds()), m0 = gMarks();
      R.chk.sorted0 = s0 === J([['V_AMOUNT', '2', 'asc']]) && leaves().every(function (w) { return amountsSorted(w, 1); })
        && m0.length >= n0 && m0.every(function (x) { return x === 'V_AMOUNT:ascending'; });
      R.chk.flatKept0 = J(flatIds()) === flat0;
      var on1 = await cmpOpen(), cl1 = await cmpClear();
      var ids1 = J(leafIds()), m1 = gMarks(), s1 = sortNow(), st1 = stripesOk(), rn1 = HC.getResortNext();
      R.chk.cleared = on1 && cl1 && leaves().length === n0;
      R.chk.rowsBack = ids1 === ids0;
      R.chk.marksBack = J(m1) === J(m0);
      R.chk.sortKept = s1 === s0;
      R.chk.stripes = st1;
      R.chk.flatAfter = J(flatIds()) === flat0;
      // the restore's request is spent by its own Apply (rgsort, 2026-10-23: or there is none - every Apply re-sorts,
      // and the flag went: the hook answers 'missing')
      R.chk.consumed = rn1 === false || rn1 === 'missing';
      // a repaint with no table (the journal's, after a render) marks the page's sort: the rows must have it
      HC.updateHeaderIcons();
      R.chk.repaint = J(gMarks()) === J(m0) && J(leafIds()) === ids0;
      // the next click on the sorted column: descending, every group
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s2 = sortNow(), m2 = gMarks();
      R.chk.nextDesc = s2 === J([['V_AMOUNT', '2', 'desc']]) && leaves().every(function (w) { return amountsSorted(w, -1); })
        && m2.length === m0.length && m2.every(function (x) { return x === 'V_AMOUNT:descending'; });
      // the grouped view sorted by V_NAME descending; a comparison sorted by a heading of its own (cmpsort keeps the
      // report's sort for its end); Clear: the grouped view's own sort back - on its rows and headings too
      clickTh(gTh('V_NAME')); await sleep(200);
      clickTh(gTh('V_NAME')); await sleep(200);
      var s3 = sortNow(), ids3 = J(leafIds()), m3 = gMarks();
      var on3 = await cmpOpen();
      var cth = document.querySelector('#snapshotComparisonContainer > .group-wrapper thead th[data-colname="V_STATUS"]');
      clickTh(cth); await sleep(250);
      var s3c = sortNow();
      var cl3 = await cmpClear();
      R.chk.cmpPutBack = s3 === J([['V_NAME', '1', 'desc']]) && m3.length >= n0 && on3 && !!cth && s3c !== s3 && cl3
        && sortNow() === s3 && J(leafIds()) === ids3 && J(gMarks()) === J(m3);
      R.info = { s0: s0, s1: s1, s2: s2, s3: s3, s3c: s3c, after3: sortNow(), leaves: n0, m0n: m0.length, m1: m1.slice(0, 2), m1n: m1.length,
                 m3n: m3.length, stripes: st1, resortNext: rn1, same1: ids1 === ids0 };
    },
    // cmpgsort: the List layout - with no sort on, the Clear's regroup is drawn as it always was; a two-level sort
    // comes back with both levels, ranked in every group, and the group the list shows is drawn by it
    cmpsortlist: async function () {
      var on0 = await cmpOpen(), cl0 = await cmpClear();
      var tb0 = window.__RGV_TB || [], now0 = document.querySelectorAll('#groupedResultsContainer table > tbody');
      R.chk.noSortSame = on0 && cl0 && sortNow() === '[]' && tb0.length > 0 && tb0.length === now0.length
        && Array.prototype.every.call(now0, function (tb, i) { return tb === tb0[i]; }) && gMarks().length === 0;
      clickTh(gTh('V_STATUS')); await sleep(200);
      clickTh(gTh('V_AMOUNT'), true); await sleep(200);
      var s1 = sortNow(), ids1 = leafIds(), m1 = gMarks();
      var on1 = await cmpOpen(), cl1 = await cmpClear();
      var sel = selected(), path = sel ? (sel.getAttribute('data-group-path') || keyOf(sel)) : null;
      var shown = sel ? rowsOf(sel).map(function (r) { var td = r.querySelector(':scope > td[data-column="0"]'); return td ? String(td.textContent).trim() : '?'; }) : [];
      R.chk.multiBack = s1 === J([['V_STATUS', '5', 'asc'], ['V_AMOUNT', '2', 'asc']]) && on1 && cl1 && sortNow() === s1 && J(leafIds()) === J(ids1);
      R.chk.multiMarks = m1.length > 0 && J(gMarks()) === J(m1) && m1.some(function (x) { return /:1$/.test(x); }) && m1.some(function (x) { return /:2$/.test(x); });
      R.chk.shownSorted = isOn() && !!path && !!ids1[path] && shown.length > 1 && J(shown) === J(ids1[path]);
      R.info = { noSort: [on0, cl0, tb0.length, now0.length, gMarks().length], s1: s1, now: sortNow(), m1: m1.slice(0, 2), m1n: m1.length,
                 marksNow: gMarks().length, path: path, shown: shown.slice(0, 4), want: path && ids1[path] ? ids1[path].slice(0, 4) : null };
    },
    // cmpgsort: nested (H_GROUP, H_GROUP2), Stacked - every innermost group's table comes back sorted
    ncmpsort: async function () {
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s0 = sortNow(), ids0 = J(leafIds()), m0 = gMarks(), n0 = leaves().length;
      var desc0 = leaves().every(function (w) { return amountsSorted(w, -1); });
      var on = await cmpOpen(), cl = await cmpClear();
      R.chk.nestBack = s0 === J([['V_AMOUNT', '2', 'desc']]) && desc0 && on && cl && n0 > 6 && leaves().length === n0 && J(leafIds()) === ids0;
      R.chk.nestMarks = m0.length >= n0 && J(gMarks()) === J(m0);
      R.info = { s0: s0, now: sortNow(), desc0: desc0, leaves: [n0, leaves().length], m0n: m0.length, marksNow: gMarks().length };
    },
    // cmpgsort: the Apply first waits for its rows (a big fill: penumbraPrepareRows answers with a promise and the
    // handler runs again) - the request survives the wait
    cmpsortprep: async function () {
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s0 = sortNow(), ids0 = J(leafIds()), m0 = gMarks();
      var on = await cmpOpen();
      window.__PREPS = 0; window.__FORCE_PREP = true;
      var cl = await cmpClear();
      window.__FORCE_PREP = false;
      R.chk.prepRan = on && cl && (window.__PREPS || 0) >= 1;
      R.chk.prepBack = s0 === J([['V_AMOUNT', '2', 'asc']]) && sortNow() === s0 && J(leafIds()) === ids0;
      R.chk.prepMarks = m0.length > 0 && J(gMarks()) === J(m0);
      R.info = { s0: s0, now: sortNow(), preps: window.__PREPS || 0, m0n: m0.length, marksNow: gMarks().length };
    },
    // cmpgsort, the review: (1) a pivot's sort left behind - a comparison opened from a pivot keeps it, and its levels
    // count the pivot's cells ('North::Sum' at cell 2, which is V_AMOUNT's number here) - is not applied to the restored
    // groups: they stand as the regroup draws them (the flat order: every group's IDs ascending), unmarked. (2) A re-sort
    // that throws leaves the Apply's own steps to run: the group actions shown, the step complete, no page error.
    // Both GUARDS: the build before never re-sorts.
    cmpsortpivot: async function () {
      HC.setSort([{ colIdentifier: 'North::Sum', colIndex: 2, direction: 'asc' }]);
      var on = await cmpOpen(), cl = await cmpClear();
      var flatOrder = leaves().length > 0 && leaves().every(function (w) { var a = idsIn(w); return !!a && a.every(function (x, i) { return i === 0 || x > a[i - 1]; }); });
      R.chk.pivotLeft = on && cl && flatOrder && gMarks().length === 0;
      HC.setSort([]);
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s2 = sortNow(), on2 = await cmpOpen();
      var steps = 0, e0 = window.__errors.length;
      $(document).on('penumbra:stepComplete.cgx', function () { steps++; });
      window.__THROWN = 0; window.__THROW_SORT = true;
      var cl2 = await cmpClear();
      window.__THROW_SORT = false;
      $(document).off('penumbra:stepComplete.cgx');
      R.chk.throwContained = s2 === J([['V_AMOUNT', '2', 'asc']]) && on2 && cl2 && steps >= 1 && $('#groupActionsContainer').is(':visible')
        && window.__errors.length === e0;
      R.info = { on: on, cl: cl, flatOrder: flatOrder, marks: gMarks().length, s2: s2, on2: on2, cl2: cl2, steps: steps, thrown: window.__THROWN || 0,
                 actions: $('#groupActionsContainer').is(':visible'), errs: window.__errors.slice(e0, e0 + 2) };
    },
    // rgsort (2026-10-23): a sort made in the grouped view orders every group's table, never the flat rows. A regular
    // regroup - the grouping dialog's Apply, which the status-bar chip, the header menu's group-by and a group_by
    // trigger all go through - draws the groups from the flat rows: they came back unsorted and unmarked while the
    // page's sort still held it (the next click went straight to descending, a repaint with no table marked an order
    // the rows did not have). Stacked: the dialog's Apply, then the menu's group-by (another column), then a trigger.
    rgapply: async function () {
      var flat0 = J(flatIds()), n0 = leaves().length;
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s0 = sortNow(), ids0 = J(leafIds()), m0 = gMarks();
      R.chk.sorted0 = s0 === J([['V_AMOUNT', '2', 'asc']]) && leaves().every(function (w) { return amountsSorted(w, 1); })
        && m0.length >= n0 && m0.every(function (x) { return x === 'V_AMOUNT:ascending'; });
      var ap = await applyGrp();
      var ids1 = J(leafIds()), m1 = gMarks();
      R.chk.applyRan = ap && leaves().length === n0;
      R.chk.rowsBack = ids1 === ids0;
      R.chk.marksBack = J(m1) === J(m0);
      R.chk.sortKept = sortNow() === s0;
      R.chk.stripes = stripesOk();
      R.chk.flatKept = J(flatIds()) === flat0;
      // a repaint with no table (the journal's, after a render) marks the page's sort: the rows must have it
      HC.updateHeaderIcons();
      R.chk.repaint = J(gMarks()) === J(m0) && J(leafIds()) === ids0;
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s2 = sortNow(), m2 = gMarks();
      R.chk.nextDesc = s2 === J([['V_AMOUNT', '2', 'desc']]) && leaves().every(function (w) { return amountsSorted(w, -1); })
        && m2.length === m0.length && m2.every(function (x) { return x === 'V_AMOUNT:descending'; });
      // the header menu's group-by (the status-bar chip's too): another column, its groups drawn by the sort
      if (!window.Penumbra || typeof window.Penumbra.groupByColumn !== 'function') throw new Error('rgapply: window.Penumbra.groupByColumn is missing');
      var n3 = window.__REBUILDS || 0, h3 = hides();
      window.Penumbra.groupByColumn('V_STATUS');
      var gb = await until(function () { return (window.__REBUILDS || 0) > n3 && hides() > h3; }, 20000); await sleep(300); await frames(4);
      var lv3 = leaves(), m3 = gMarks();
      R.chk.menuSorted = gb && lv3.length === 3 && lv3.every(function (w) { return amountsSorted(w, -1); }) && sortNow() === s2;
      R.chk.menuMarks = m3.length >= lv3.length && m3.every(function (x) { return x === 'V_AMOUNT:descending'; });
      // a group_by trigger (a snippet's action, a chain step): back to H_GROUP, still sorted
      var steps = 0; $(document).on('penumbra:stepComplete.rgx', function () { steps++; });
      var n4 = window.__REBUILDS || 0;
      HC.executeChainStep('group_by|H_GROUP|H_AMT|sum');
      var tg = await until(function () { return steps > 0 && (window.__REBUILDS || 0) > n4; }, 20000); await sleep(300); await frames(4);
      $(document).off('penumbra:stepComplete.rgx');
      var lv4 = leaves(), m4 = gMarks();
      R.chk.triggerSorted = tg && lv4.length === n0 && lv4.every(function (w) { return amountsSorted(w, -1); }) && sortNow() === s2;
      R.chk.triggerMarks = m4.length >= lv4.length && m4.every(function (x) { return x === 'V_AMOUNT:descending'; });
      R.info = { s0: s0, s2: s2, now: sortNow(), leaves: [n0, lv3.length, lv4.length], m0n: m0.length, m1: m1.slice(0, 2), m1n: m1.length,
                 m3: m3.slice(0, 2), m3n: m3.length, m4n: m4.length, same1: ids1 === ids0, stripes: R.chk.stripes, gb: gb, tg: tg, steps: steps, layout: HC.getLayout() };
    },
    // rgsort: the List layout - with no sort on, the Apply's regroup is drawn as it always was (GUARD); a two-level
    // sort comes back with both levels, ranked in every group, and the group the list shows is drawn by it
    rglist: async function () {
      var ap0 = await applyGrp();
      var tb0 = window.__RGV_TB || [], now0 = document.querySelectorAll('#groupedResultsContainer table > tbody');
      R.chk.noSortSame = ap0 && sortNow() === '[]' && tb0.length > 0 && tb0.length === now0.length
        && Array.prototype.every.call(now0, function (tb, i) { return tb === tb0[i]; }) && gMarks().length === 0;
      clickTh(gTh('V_STATUS')); await sleep(200);
      clickTh(gTh('V_AMOUNT'), true); await sleep(200);
      var s1 = sortNow(), ids1 = leafIds(), m1 = gMarks();
      var ap1 = await applyGrp();
      var sel = selected(), path = sel ? (sel.getAttribute('data-group-path') || keyOf(sel)) : null;
      var shown = sel ? rowsOf(sel).map(function (r) { return cellOf(r, '0'); }) : [];
      R.chk.multiBack = s1 === J([['V_STATUS', '5', 'asc'], ['V_AMOUNT', '2', 'asc']]) && ap1 && isOn() && sortNow() === s1 && J(leafIds()) === J(ids1);
      R.chk.multiMarks = m1.length > 0 && J(gMarks()) === J(m1) && m1.some(function (x) { return /:1$/.test(x); }) && m1.some(function (x) { return /:2$/.test(x); });
      R.chk.shownSorted = !!path && !!ids1[path] && shown.length > 1 && J(shown) === J(ids1[path]);
      R.info = { noSort: [ap0, tb0.length, now0.length], s1: s1, now: sortNow(), m1: m1.slice(0, 2), m1n: m1.length, marksNow: gMarks().length,
                 path: path, shown: shown.slice(0, 4), want: path && ids1[path] ? ids1[path].slice(0, 4) : null, layout: HC.getLayout() };
    },
    // rgsort: nested (H_GROUP, H_GROUP2), Stacked - every innermost group's table comes back sorted
    nrgapply: async function () {
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s0 = sortNow(), ids0 = J(leafIds()), m0 = gMarks(), n0 = leaves().length;
      var desc0 = leaves().every(function (w) { return amountsSorted(w, -1); });
      var ap = await applyGrp(['H_GROUP', 'H_GROUP2']);
      R.chk.nestBack = s0 === J([['V_AMOUNT', '2', 'desc']]) && desc0 && ap && n0 > 6 && leaves().length === n0 && sortNow() === s0 && J(leafIds()) === ids0;
      R.chk.nestMarks = m0.length >= n0 && J(gMarks()) === J(m0);
      R.info = { s0: s0, now: sortNow(), desc0: desc0, leaves: [n0, leaves().length], m0n: m0.length, marksNow: gMarks().length, groupBy: (HC.buildStateObject() || {}).groupBy };
    },
    // rgsort: the Apply first waits for its rows (a big fill: penumbraPrepareRows answers with a promise and the
    // handler runs again) - the sort comes back on the groups the second run draws
    rgprep: async function () {
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s0 = sortNow(), ids0 = J(leafIds()), m0 = gMarks();
      window.__PREPS = 0; window.__FORCE_PREP = true;
      var ap = await applyGrp();
      window.__FORCE_PREP = false;
      R.chk.prepRan = ap && (window.__PREPS || 0) >= 1;
      R.chk.prepBack = s0 === J([['V_AMOUNT', '2', 'asc']]) && sortNow() === s0 && J(leafIds()) === ids0;
      R.chk.prepMarks = m0.length > 0 && J(gMarks()) === J(m0);
      R.info = { s0: s0, now: sortNow(), preps: window.__PREPS || 0, m0n: m0.length, marksNow: gMarks().length };
    },
    // rgsort: (1) a pivot's sort left behind - its levels count the pivot's cells ('North::Sum' at cell 2, V_AMOUNT's
    // number here) - is not applied to the regrouped groups: they stand in the flat order, unmarked (GUARD). (2) With a
    // pivot on screen the Apply leaves it first and then groups (its other branch): a sort that names a report column
    // by its number and name - a pivot sorted by its V_ID rows, cell 0 - comes back on the groups. (3) A re-sort that
    // throws leaves the Apply's own steps to run (GUARD).
    rgpivot: async function () {
      HC.setSort([{ colIdentifier: 'North::Sum', colIndex: 2, direction: 'asc' }]);
      var ap1 = await applyGrp();
      var flatOrder = leaves().length > 0 && leaves().every(function (w) { var a = idsIn(w); return !!a && a.every(function (x, i) { return i === 0 || x > a[i - 1]; }); });
      R.chk.pivotLeft = ap1 && flatOrder && gMarks().length === 0;
      // a pivot on screen, as a pivot leaves the page (the grouped view gone), sorted by its first cell's column
      if (!document.getElementById('exitPivotModeBtn')) throw new Error('rgpivot: the harness has no #exitPivotModeBtn');
      $('body').removeClass('group-mode-active');
      $('#groupedResultsContainer').empty().hide(); $('#resultsTable').hide();
      $('#pivot-output-container').html('<table id="pivotResultTable"><thead><tr><th data-row-field="V_ID">V_ID</th></tr></thead><tbody><tr><td>x</td></tr></tbody></table>').show();
      HC.setSort([{ colIdentifier: 'V_ID', colIndex: 0, direction: 'desc' }]);
      var ap2 = await applyGrp();
      var lv = leaves(), m2 = gMarks();
      R.chk.pivotBranch = ap2 && !$('#pivot-output-container').is(':visible') && lv.length === 6
        && lv.every(function (w) { var a = idsIn(w); return !!a && a.length > 1 && a.every(function (x, i) { return i === 0 || x < a[i - 1]; }); })
        && m2.length >= lv.length && m2.every(function (x) { return x === 'V_ID:descending'; });
      HC.setSort([]);
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s3 = sortNow(), steps = 0, e0 = window.__errors.length;
      $(document).on('penumbra:stepComplete.rgx', function () { steps++; });
      window.__THROWN = 0; window.__THROW_SORT = true;
      var ap3 = await applyGrp();
      window.__THROW_SORT = false;
      $(document).off('penumbra:stepComplete.rgx');
      R.chk.throwContained = s3 === J([['V_AMOUNT', '2', 'asc']]) && ap3 && steps >= 1 && $('#groupActionsContainer').is(':visible') && window.__errors.length === e0;
      R.info = { ap: [ap1, ap2, ap3], flatOrder: flatOrder, pivotShown: $('#pivot-output-container').is(':visible'), leaves: lv.length, m2: m2.slice(0, 2), m2n: m2.length,
                 ids: lv[0] ? (idsIn(lv[0]) || []).slice(0, 4) : null, s3: s3, steps: steps, thrown: window.__THROWN || 0, errs: window.__errors.slice(e0, e0 + 2) };
    },
    // rgsort: Remove Grouping after a sort made in the grouped view. The flat rows never had it: they came back in
    // their own order, unmarked, while the page's sort still held it. Now: every row in the sort, page 1 its first
    // rows, the heading marked, the sort kept, and the next click on the column descends. Then a flat sort carried
    // into a grouping (GUARD: the groups are drawn from the sorted rows) and replaced there: Remove Grouping draws the
    // flat rows by the new sort, the old one's mark gone.
    rgremove: async function () {
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s0 = sortNow();
      var rm = await removeGrp();
      var rows = flatRows(), shown = flatShown();
      var want = rows.slice().sort(function (a, b) { return amt(a) - amt(b); }).slice(0, 200);
      R.chk.removed = rm && rows.length === 300 && !document.body.classList.contains('group-mode-active');
      R.chk.flatSorted = inOrder(rows, [[amt, 1]]);
      R.chk.flatMarks = J(fMarks()) === J(['V_AMOUNT:ascending']);
      R.chk.flatSortKept = s0 === J([['V_AMOUNT', '2', 'asc']]) && sortNow() === s0;
      // 200 rows a page: page 1 is the sort's first 200
      R.chk.pageSorted = shown.length === 200 && shown.every(function (r, i) { return r === want[i]; });
      HC.updateHeaderIcons();
      R.chk.flatRepaint = J(fMarks()) === J(['V_AMOUNT:ascending']) && inOrder(flatRows(), [[amt, 1]]);
      clickTh(fTh('V_AMOUNT')); await sleep(250);
      R.chk.flatNextDesc = sortNow() === J([['V_AMOUNT', '2', 'desc']]) && inOrder(flatRows(), [[amt, -1]]) && J(fMarks()) === J(['V_AMOUNT:descending']);
      var ap = await applyGrp();
      var lv = leaves(), m1 = gMarks();
      R.chk.regroupFromFlat = ap && lv.length === 6 && lv.every(function (w) { return amountsSorted(w, -1); }) && m1.length >= 6 && m1.every(function (x) { return x === 'V_AMOUNT:descending'; });
      clickTh(gTh('V_NAME')); await sleep(200);
      var rm2 = await removeGrp();
      var nm = function (r) { return cellOf(r, '1'); };
      R.chk.staleGone = rm2 && sortNow() === J([['V_NAME', '1', 'asc']]) && inOrder(flatRows(), [[nm, 1]]) && J(fMarks()) === J(['V_NAME:ascending']);
      R.info = { s0: s0, now: sortNow(), rows: rows.length, first: rows.slice(0, 5).map(amt), shown: shown.length, marks: fMarks(), m1: m1.slice(0, 2), m1n: m1.length,
                 names: flatRows().slice(0, 4).map(nm) };
    },
    // rgsort: no sort on at Remove Grouping - a flat sort carried into the grouping and cleared there (a heading's
    // third click): the flat rows come back in the report's own order, unmarked (they kept the flat sort's order and
    // marks while the page had no sort); the next click on the column sorts it ascending (GUARD)
    rgremoff: async function () {
      var rm0 = await removeGrp();
      var flat0 = J(flatIds());
      clickTh(fTh('V_NAME')); await sleep(250);
      var ap = await applyGrp();
      clickTh(gTh('V_NAME')); await sleep(200);
      clickTh(gTh('V_NAME')); await sleep(200);
      var s1 = sortNow();
      var rm = await removeGrp();
      R.chk.offNatural = rm0 && ap && s1 === '[]' && rm && sortNow() === '[]' && J(flatIds()) === flat0;
      R.chk.offUnmarked = fMarks().length === 0;
      var marks1 = fMarks();
      clickTh(fTh('V_NAME')); await sleep(250);
      var nm = function (r) { return cellOf(r, '1'); };
      R.chk.offNextAsc = sortNow() === J([['V_NAME', '1', 'asc']]) && inOrder(flatRows(), [[nm, 1]]) && J(fMarks()) === J(['V_NAME:ascending']);
      R.info = { s1: s1, now: sortNow(), marks1: marks1, marks: fMarks(), first: flatIds().slice(0, 4) };
    },
    // rgsort: the List layout, a two-level sort (V_STATUS ascending, then V_AMOUNT descending): Remove Grouping draws
    // the flat rows by both levels, ranked
    rgremlist: async function () {
      clickTh(gTh('V_STATUS')); await sleep(200);
      clickTh(gTh('V_AMOUNT'), true); await sleep(200);
      clickTh(gTh('V_AMOUNT'), true); await sleep(200);
      var s1 = sortNow(), on1 = isOn();
      var rm = await removeGrp();
      var st = function (r) { return cellOf(r, '5'); };
      R.chk.listGone = on1 && rm && !isOn();
      R.chk.multiFlat = s1 === J([['V_STATUS', '5', 'asc'], ['V_AMOUNT', '2', 'desc']]) && sortNow() === s1 && inOrder(flatRows(), [[st, 1], [amt, -1]]);
      R.chk.multiFlatMarks = J(fMarks()) === J(['V_AMOUNT:descending:2', 'V_STATUS:ascending:1']);
      R.info = { s1: s1, now: sortNow(), marks: fMarks(), first: flatRows().slice(0, 4).map(function (r) { return st(r) + ' ' + amt(r); }) };
    },
    // rgsort: a search typed in the grouped view, then Remove Grouping (which runs it over the flat rows): the rows it
    // keeps are in the sort, and page 1 shows its first ones
    rgremsearch: async function () {
      var fired = 0; $(document).on('penumbra:groupedSearched.rgx', function () { fired++; });
      $('#tableSearch').val("V_STATUS = 'Open'");
      HC.runTableSearch();
      var sr = await until(function () { return fired > 0; }, 15000); await sleep(300); await frames(3);
      $(document).off('penumbra:groupedSearched.rgx');
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s0 = sortNow();
      var rm = await removeGrp();
      var fs = await until(function () { return !!document.querySelector('#resultsTable > tbody > tr.search-hidden'); }, 15000); await sleep(600); await frames(3);
      var kept = flatRows().filter(function (r) { return !r.classList.contains('search-hidden'); }), shown = flatShown();
      var want = kept.slice().sort(function (a, b) { return amt(a) - amt(b); });
      R.chk.searchSorted = sr && rm && fs && s0 === J([['V_AMOUNT', '2', 'asc']]) && kept.length > 20 && kept.length < 300
        && kept.every(function (r) { return cellOf(r, '5') === 'Open'; }) && inOrder(kept, [[amt, 1]])
        && shown.length === Math.min(200, kept.length) && shown.every(function (r, i) { return r === want[i]; });
      R.chk.searchMarks = J(fMarks()) === J(['V_AMOUNT:ascending']) && sortNow() === s0;
      R.info = { sr: sr, rm: rm, fs: fs, kept: kept.length, shown: shown.length, search: $('#tableSearch').val(), marks: fMarks(), first: kept.slice(0, 4).map(amt) };
    },
    // rgsort GUARDS (green on the build before too): (1) a pivot's sort left behind is not applied to the flat rows -
    // they come back in the report's own order, unmarked; (2) a flat re-sort that throws leaves Remove Grouping's own
    // steps to run: the flat table shown and paged, the group actions hidden, the overlay down, no page error
    rgremguard: async function () {
      var flat0 = J(flatIds());
      HC.setSort([{ colIdentifier: 'North::Sum', colIndex: 2, direction: 'asc' }]);
      var rm1 = await removeGrp();
      R.chk.pivotLeftFlat = rm1 && J(flatIds()) === flat0 && fMarks().length === 0;
      HC.setSort([]);
      var ap = await applyGrp();
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s2 = sortNow(), e0 = window.__errors.length + window.__rejections.length;
      window.__THROWN = 0; window.__THROW_SORT = true;
      var rm2 = await removeGrp();
      window.__THROW_SORT = false;
      R.chk.throwFlat = ap && s2 === J([['V_AMOUNT', '2', 'asc']]) && rm2 && !$('#groupActionsContainer').is(':visible')
        && $('#paginationControls').is(':visible') && flatShown().length === 200 && (window.__errors.length + window.__rejections.length) === e0;
      R.info = { rm: [rm1, rm2], ap: ap, flat: J(flatIds()) === flat0, marks: fMarks(), s2: s2, thrown: window.__THROWN || 0,
                 errs: window.__errors.concat(window.__rejections).slice(e0, e0 + 2) };
    },
    // rgpaths (2026-10-23): a search typed in the grouped view and cleared. The clear rebuilds the groups from the flat
    // rows, which a sort made in the grouped view never orders: they came back unsorted and unmarked while the page's
    // sort still held it. With no sort on, the groups stand as the rebuild draws them (GUARD). Stacked.
    rpsearch: async function () {
      var n0 = leaves().length;
      var c0 = await searchGrouped("V_STATUS = 'Open'"), z0 = await searchGrouped('');
      var tb0 = window.__RGV_TB || [], now0 = document.querySelectorAll('#groupedResultsContainer table > tbody');
      R.chk.noSortSame = c0 && z0 && sortNow() === '[]' && tb0.length > 0 && tb0.length === now0.length
        && Array.prototype.every.call(now0, function (tb, i) { return tb === tb0[i]; }) && gMarks().length === 0;
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s0 = sortNow(), ids0 = J(leafIds()), m0 = gMarks();
      var c1 = await searchGrouped("V_STATUS = 'Open'");
      var hid = document.querySelectorAll('#groupedResultsContainer tbody tr.search-hidden').length;
      var z1 = await searchGrouped('');
      var ids1 = J(leafIds()), m1 = gMarks();
      R.chk.cleared = c1 && z1 && hid > 0 && leaves().length === n0 && !document.querySelector('#groupedResultsContainer tbody tr.search-hidden');
      R.chk.clearSorted = s0 === J([['V_AMOUNT', '2', 'asc']]) && ids1 === ids0 && leaves().every(function (w) { return amountsSorted(w, 1); });
      R.chk.clearMarks = m0.length >= n0 && J(m1) === J(m0);
      R.chk.clearStripes = stripesOk();
      R.chk.clearSortKept = sortNow() === s0;
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var m2 = gMarks();
      R.chk.clearNextDesc = sortNow() === J([['V_AMOUNT', '2', 'desc']]) && leaves().every(function (w) { return amountsSorted(w, -1); })
        && m2.length === m0.length && m2.every(function (x) { return x === 'V_AMOUNT:descending'; });
      R.info = { s0: s0, now: sortNow(), leaves: n0, hid: hid, c: [c0, z0, c1, z1], noSort: [tb0.length, now0.length], m0n: m0.length, m1: m1.slice(0, 2),
                 m1n: m1.length, same: ids1 === ids0, first: leaves()[0] ? (idsIn(leaves()[0]) || []).slice(0, 4) : null };
    },
    // rgpaths: the List layout, a two-level sort, a search typed and cleared: both levels back, ranked, and the group
    // the list shows drawn by them
    rpsearchlist: async function () {
      clickTh(gTh('V_STATUS')); await sleep(200);
      clickTh(gTh('V_AMOUNT'), true); await sleep(200);
      var s1 = sortNow(), ids1 = leafIds(), m1 = gMarks();
      var c = await searchGrouped("V_STATUS = 'Open'"), z = await searchGrouped('');
      var sel = selected(), path = sel ? (sel.getAttribute('data-group-path') || keyOf(sel)) : null;
      var shown = sel ? rowsOf(sel).map(idOf) : [];
      R.chk.listBack = s1 === J([['V_STATUS', '5', 'asc'], ['V_AMOUNT', '2', 'asc']]) && c && z && isOn() && sortNow() === s1 && J(leafIds()) === J(ids1);
      R.chk.listMarks = m1.length > 0 && J(gMarks()) === J(m1) && m1.some(function (x) { return /:1$/.test(x); }) && m1.some(function (x) { return /:2$/.test(x); });
      R.chk.listShown = !!path && !!ids1[path] && shown.length > 1 && J(shown) === J(ids1[path]);
      R.info = { s1: s1, now: sortNow(), c: [c, z], m1: m1.slice(0, 2), m1n: m1.length, marksNow: gMarks().length, path: path,
                 shown: shown.slice(0, 4), want: path && ids1[path] ? ids1[path].slice(0, 4) : null, layout: HC.getLayout() };
    },
    // rgpaths: _pnbApplyColumnLayout's grouped rebuild - the header menu's move and hide (window.Penumbra.headerMenu, as
    // the menu runs them), Settings > Columns (its Apply), and a hide of the sorted column itself: every time, the
    // groups come back in the page's sort, marked. Stacked.
    rplayout: async function () {
      var hm = window.Penumbra && window.Penumbra.headerMenu;
      if (!hm || typeof hm.layout !== 'function' || typeof hm.applyLayout !== 'function') throw new Error('rplayout: window.Penumbra.headerMenu is missing');
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s0 = sortNow(), ids0 = J(leafIds()), m0 = gMarks(), n0 = leaves().length;
      var asc = function () { return J(leafIds()) === ids0 && leaves().every(function (w) { return amountsSorted(w, 1); }); };
      var place = function (lay, col, after) {
        var i = -1; lay.cols.forEach(function (c, k) { if (c.colName === col) i = k; });
        var me = lay.cols.splice(i, 1)[0], j = -1;
        lay.cols.forEach(function (c, k) { if (c.colName === after) j = k; });
        lay.cols.splice(j + 1, 0, me);
        return lay;
      };
      var shownOff = function (lay, col) { lay.cols.forEach(function (c) { if (c.colName === col) c.visible = false; }); return lay; };
      // the header menu's move: V_NAME after V_STATUS
      var r1 = window.__REBUILDS || 0;
      var mv = hm.applyLayout(place(hm.layout(), 'V_NAME', 'V_STATUS')); await sleep(300); await frames(4);
      var hn = gHeadNames();
      R.chk.moveRan = mv && (window.__REBUILDS || 0) > r1 && hn.indexOf('V_NAME') > hn.indexOf('V_STATUS') && leaves().length === n0;
      R.chk.moveSorted = asc();
      R.chk.moveMarks = m0.length >= n0 && J(gMarks()) === J(m0);
      // ...its hide: V_DATE
      var r2 = window.__REBUILDS || 0;
      var hd = hm.applyLayout(shownOff(hm.layout(), 'V_DATE')); await sleep(300); await frames(4);
      R.chk.hideSorted = hd && (window.__REBUILDS || 0) > r2 && gHeadNames().indexOf('V_DATE') < 0 && asc();
      R.chk.hideMarks = J(gMarks()) === J(m0);
      // Settings > Columns: V_LINK unticked, Apply
      $('#settingsPanel').addClass('is-open');
      window.Penumbra.refreshSettingsColumns();
      var box = $('#spColumnList .sp-col-item[data-colname="V_LINK"] .sp-col-check');
      box.prop('checked', false).trigger('change');
      var r3 = window.__REBUILDS || 0, h3 = hides();
      $('#spApply').prop('disabled', false).trigger('click');
      var ap = await until(function () { return (window.__REBUILDS || 0) > r3 && hides() > h3; }, 20000); await sleep(300); await frames(4);
      R.chk.panelSorted = box.length === 1 && ap && gHeadNames().indexOf('V_LINK') < 0 && asc();
      R.chk.panelMarks = J(gMarks()) === J(m0);
      // the sorted column itself hidden: the rows keep its order, its (hidden) heading its mark, the page its sort
      var r4 = window.__REBUILDS || 0;
      var ha = hm.applyLayout(shownOff(hm.layout(), 'V_AMOUNT')); await sleep(300); await frames(4);
      var hth = gTh('V_AMOUNT');
      R.chk.hiddenSortKept = ha && (window.__REBUILDS || 0) > r4 && gHeadNames().indexOf('V_AMOUNT') < 0 && asc() && sortNow() === s0
        && !!hth && hth.getAttribute('aria-sort') === 'ascending';
      R.info = { s0: s0, now: sortNow(), leaves: n0, heads: gHeadNames(), m0n: m0.length, marksNow: gMarks().length, box: box.length, ap: ap,
                 rebuilds: window.__REBUILDS || 0, first: leaves()[0] ? (idsIn(leaves()[0]) || []).slice(0, 4) : null };
    },
    // rgpaths: a Custom Sort Order saved for the grouping column (its editor's Save) rebuilds the groups to put the
    // bands in that order: each group's rows came back in the flat order, unmarked. Stacked.
    rpcso: async function () {
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s0 = sortNow(), ids0 = leafIds(), m0 = gMarks(), n0 = leaves().length;
      var want = ['West', 'Central', 'East', 'South', 'North'];
      // the editor's fields (index.php builds them; the harness has none): the column, its values in order, Save
      $('#rpCsoFixture').remove();
      $('body').append('<div id="rpCsoFixture" style="display:none"><select id="csColumnSelect"><option value="H_GROUP">H_GROUP</option></select>'
        + '<select id="csPresetSelect"><option value="">Custom</option></select><ul id="csValuesList">'
        + want.map(function (v) { return '<li><span class="cs-val-text">' + v + '</span></li>'; }).join('')
        + '</ul><button id="csSaveBtn" type="button">Save</button></div>');
      $('#csColumnSelect').val('H_GROUP');
      var r0 = window.__REBUILDS || 0;
      $('#csSaveBtn').trigger('click'); await sleep(300); await frames(4);
      var keys = top().map(keyOf).filter(function (k) { return k !== '[Blank]'; });
      R.chk.bandsOrdered = (window.__REBUILDS || 0) > r0 && J(keys) === J(want) && leaves().length === n0;
      // each group's rows as before the rebuild (by its path: the bands themselves moved)
      var ids1 = leafIds(), same = Object.keys(ids0).length === Object.keys(ids1).length
        && Object.keys(ids0).every(function (k) { return J(ids1[k]) === J(ids0[k]); });
      R.chk.csoSorted = s0 === J([['V_AMOUNT', '2', 'asc']]) && same && leaves().every(function (w) { return amountsSorted(w, 1); });
      R.chk.csoMarks = m0.length >= n0 && J(gMarks()) === J(m0);
      R.chk.csoSortKept = sortNow() === s0;
      R.info = { s0: s0, now: sortNow(), keys: top().map(keyOf), leaves: [n0, leaves().length], m0n: m0.length, marksNow: gMarks().length,
                 first: leaves()[0] ? (idsIn(leaves()[0]) || []).slice(0, 4) : null };
    },
    // rgpaths: the report journal on (a toggle column keyed by V_ID); a second toggle column configured: the group
    // tables lack it, so the journal's pass rebuilds them from the flat rows (paintGroupedJournal) - and its repaint
    // marked the page's sort on groups drawn in the flat order. Stacked.
    rpjournal: async function () {
      var jcol = function () {
        var w = leaves()[0], t = w ? w.querySelector(':scope > .group-content > table > thead') : null;
        return t ? t.querySelectorAll('th[data-column^="__JOURNAL_TOGGLE__"]').length : -1;
      };
      if (!window.Penumbra || typeof window.Penumbra.applyJournalToggles !== 'function') throw new Error('rpjournal: window.Penumbra.applyJournalToggles is missing');
      window.__STEP = 'rpjournal: the journal column in the groups';
      var j0 = await until(function () { return jcol() === 1; }, 15000); await sleep(400);
      window.__STEP = 'rpjournal: frames after the column'; await frames(3);
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s0 = sortNow(), ids0 = J(leafIds()), m0 = gMarks(), n0 = leaves().length;
      var r0 = window.__REBUILDS || 0;
      window._penumbraJournalToggles.push({ key: 'toggle2', label: 'Checked' });
      window.Penumbra.applyJournalToggles();
      window.__STEP = 'rpjournal: the rebuild';
      var rb = await until(function () { return (window.__REBUILDS || 0) > r0 && jcol() === 2; }, 15000); await sleep(500);
      window.__STEP = 'rpjournal: frames after the rebuild'; await frames(4);
      window.__STEP = 'rpjournal: checks';
      R.chk.jrnRebuilt = j0 && rb && leaves().length === n0;
      R.chk.jrnSorted = s0 === J([['V_AMOUNT', '2', 'asc']]) && J(leafIds()) === ids0 && leaves().every(function (w) { return amountsSorted(w, 1); });
      R.chk.jrnMarks = m0.length >= n0 && J(gMarks()) === J(m0);
      R.chk.jrnStripes = stripesOk();
      R.info = { j0: j0, rb: rb, jcol: jcol(), s0: s0, now: sortNow(), leaves: [n0, leaves().length], m0n: m0.length, marksNow: gMarks().length,
                 rebuilds: [r0, window.__REBUILDS || 0], first: leaves()[0] ? (idsIn(leaves()[0]) || []).slice(0, 4) : null };
    },
    // rgpaths (the review): a flat sort carried into a grouping, then turned off in the grouped view (a click there
    // marks only the group tables, so the flat headings keep its marks). Every rebuild clones the flat headings: the
    // groups came back marked with no sort on - after the search cleared, and after the grouping dialog's Apply.
    rpmarksoff: async function () {
      var rm = await removeGrp();
      clickTh(fTh('V_AMOUNT')); await sleep(250);
      var fm = J(fMarks()) === J(['V_AMOUNT:ascending']);
      var ap = await applyGrp();
      var m1 = gMarks();
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var off = sortNow() === '[]' && gMarks().length === 0 && J(fMarks()) === J(['V_AMOUNT:ascending']);
      var c = await searchGrouped("V_STATUS = 'Open'"), z = await searchGrouped('');
      var m2 = gMarks();
      R.chk.offSearchUnmarked = rm && fm && ap && m1.length >= 6 && off && c && z && sortNow() === '[]' && m2.length === 0;
      var ap2 = await applyGrp();
      var m3 = gMarks();
      R.chk.offApplyUnmarked = ap2 && sortNow() === '[]' && m3.length === 0;
      R.info = { rm: rm, fm: fm, ap: [ap, ap2], m1n: m1.length, off: off, c: [c, z], m2: m2.slice(0, 2), m2n: m2.length, m3n: m3.length, now: sortNow() };
    },
    // rgpaths: a pivot's exit. Generating a pivot sets the page's sort aside (sortCriteria = [], the flat marks
    // cleared) while the flat rows keep the order a flat sort put them in; a sort made on the pivot stayed in
    // sortCriteria with the pivot's cells' numbers. Now the flat rows come back in the page's sort (none: the
    // report's own order), page 1 its first rows; the pivot's own sort goes with it (a repaint marks nothing, a
    // Shift+click starts the sort afresh) unless it names a report column by number and name (a row field: carries on).
    rppivot: async function () {
      if (!document.getElementById('exitPivotModeBtn')) throw new Error('rppivot: the harness has no #exitPivotModeBtn');
      var rm = await removeGrp();
      var flat0 = flatIds();
      // 1. a flat sort, a pivot with no sort of its own, its exit
      clickTh(fTh('V_NAME')); await sleep(250);
      var named = inOrder(flatRows(), [[nameOf, 1]]) && J(fMarks()) === J(['V_NAME:ascending']);
      await fakePivot(null);
      var ex1 = await exitPivot();
      var shown1 = flatShown().map(idOf);
      R.chk.exitNatural = rm && named && ex1 && sortNow() === '[]' && J(flatIds()) === J(flat0);
      R.chk.exitUnmarked = fMarks().length === 0;
      R.chk.exitPage = shown1.length === 200 && J(shown1) === J(flat0.slice(0, 200));
      // 2. a flat sort, a pivot sorted by one of its own cells ('North::Sum' at cell 2: V_AMOUNT's number here), its exit
      clickTh(fTh('V_NAME')); await sleep(250);
      await fakePivot([{ colIdentifier: 'North::Sum', colIndex: 2, direction: 'asc' }]);
      var ex2 = await exitPivot();
      var after2 = sortNow();
      R.chk.pivotSortGone = ex2 && after2 === '[]' && J(flatIds()) === J(flat0) && fMarks().length === 0;
      HC.updateHeaderIcons();
      var rep2 = fMarks();
      R.chk.pivotRepaint = rep2.length === 0;
      clickTh(fTh('V_AMOUNT'), true); await sleep(250);
      R.chk.pivotShiftClick = sortNow() === J([['V_AMOUNT', '2', 'asc']]) && inOrder(flatRows(), [[amt, 1]]) && J(fMarks()) === J(['V_AMOUNT:ascending']);
      // 3. a pivot sorted by a row field that is a report column (V_ID, cell 0): the flat rows sorted by it, marked
      await fakePivot([{ colIdentifier: 'V_ID', colIndex: 0, direction: 'desc' }]);
      var ex3 = await exitPivot();
      R.chk.rowFieldKept = ex3 && sortNow() === J([['V_ID', '0', 'desc']]) && inOrder(flatRows(), [[idOf, -1]]) && J(fMarks()) === J(['V_ID:descending']);
      // 4. a search typed: the exit's other branch runs it - the rows it keeps are in the report's own order, paged
      await fakePivot(null);
      $('#tableSearch').val("V_STATUS = 'Open'");
      var ex4 = await exitPivot();
      var fs = await until(function () { return !!document.querySelector('#resultsTable > tbody > tr.search-hidden'); }, 15000); await sleep(600); await frames(3);
      var kept = flatRows().filter(function (r) { return !r.classList.contains('search-hidden'); }).map(idOf);
      var keptWant = flat0.filter(function (x) { return kept.indexOf(x) >= 0; });
      var shown4 = flatShown().map(idOf);
      R.chk.exitSearch = ex4 && fs && sortNow() === '[]' && kept.length > 20 && kept.length < 300 && J(kept) === J(keptWant)
        && shown4.length === Math.min(200, kept.length) && J(shown4) === J(keptWant.slice(0, shown4.length)) && fMarks().length === 0;
      // 5. GUARD: the exit button with no pivot on screen - a chart breakdown's "View in table" clicks it from any
      //    view - drops no sort, here a saved one whose number no longer names its column (V_NAME saved at 5)
      $('#tableSearch').val('');
      HC.setSort([{ colIdentifier: 'V_NAME', colIndex: 5, direction: 'asc' }]);
      var ex5 = await exitPivot();
      R.chk.noPivotKeeps = ex5 && sortNow() === J([['V_NAME', '5', 'asc']]);
      R.info = { rm: rm, ex: [ex1, ex2, ex3, ex4, ex5], named: named, after2: after2, rep2: rep2, now: sortNow(), marks: fMarks(), first: flatIds().slice(0, 4),
                 shown1: shown1.slice(0, 3), kept: kept.length, fs: fs };
    },
    // rgpaths: a comparison's Clear that leaves the flat table. (1) A sort made in the grouped view, a comparison, and
    // the grouping cannot come back (its column gone from the result set: the record is pointed at one): the flat rows
    // never had the sort - now they do, page 1 its first rows, marked. (2) A pivot sorted by one of its own cells, a
    // comparison taking over from it, Clear: the pivot's sort went with it - the report's own order, unmarked, and a
    // repaint marks nothing. (3) GUARD: a flat sort through a comparison and its Clear stays. Stacked.
    rpcmpflat: async function () {
      var flat0 = flatIds();
      clickTh(gTh('V_AMOUNT')); await sleep(200);
      var s0 = sortNow();
      var on1 = await cmpOpen();
      var rec = HC.getPreCmp();
      if (rec && typeof rec === 'object') rec.column = 'ZZ_GONE';
      var cl1 = await cmpClearFlat();
      var rows = flatRows(), shown = flatShown();
      var want = rows.slice().sort(function (a, b) { return amt(a) - amt(b); }).slice(0, 200);
      R.chk.goneFlat = on1 && !!rec && rec.column === 'ZZ_GONE' && cl1 && !document.body.classList.contains('group-mode-active') && rows.length === 300;
      R.chk.goneSorted = inOrder(rows, [[amt, 1]]) && shown.length === 200 && shown.every(function (r, i) { return r === want[i]; });
      R.chk.goneMarks = J(fMarks()) === J(['V_AMOUNT:ascending']);
      R.chk.goneSortKept = s0 === J([['V_AMOUNT', '2', 'asc']]) && sortNow() === s0;
      var marks1 = fMarks(), first1 = rows.slice(0, 4).map(amt);
      clickTh(fTh('V_NAME')); await sleep(250);
      var named = sortNow() === J([['V_NAME', '1', 'asc']]) && inOrder(flatRows(), [[nameOf, 1]]);
      await fakePivot([{ colIdentifier: 'North::Sum', colIndex: 2, direction: 'asc' }]);
      var on2 = await cmpOpen(), cl2 = await cmpClearFlat();
      var after2 = sortNow();
      R.chk.pivotCmpGone = named && on2 && cl2 && after2 === '[]' && J(flatIds()) === J(flat0) && fMarks().length === 0;
      HC.updateHeaderIcons();
      var rep2 = fMarks();
      R.chk.pivotCmpRepaint = rep2.length === 0;
      // ...and the A-vs-B renderer, which tears a pivot down the same way
      clickTh(fTh('V_NAME')); await sleep(250);
      var named2 = sortNow() === J([['V_NAME', '1', 'asc']]) && inOrder(flatRows(), [[nameOf, 1]]);
      await fakePivot([{ colIdentifier: 'North::Sum', colIndex: 2, direction: 'asc' }]);
      var onAb = await cmpOpenAb(), clAb = await cmpClearFlat();
      var afterAb = sortNow();
      HC.updateHeaderIcons();
      R.chk.abPivotGone = named2 && onAb && clAb && afterAb === '[]' && J(flatIds()) === J(flat0) && fMarks().length === 0;
      clickTh(fTh('V_NAME')); await sleep(250);
      var on3 = await cmpOpen(), cl3 = await cmpClearFlat();
      R.chk.flatKept = on3 && cl3 && sortNow() === J([['V_NAME', '1', 'asc']]) && inOrder(flatRows(), [[nameOf, 1]]) && J(fMarks()) === J(['V_NAME:ascending']);
      R.info = { on: [on1, on2, onAb, on3], cl: [cl1, cl2, clAb, cl3], rec: rec && rec.column, s0: s0, marks1: marks1, first1: first1, named: [named, named2],
                 after2: after2, afterAb: afterAb,
                 rep2: rep2, now: sortNow(), marks: fMarks(), first: flatIds().slice(0, 4) };
    },
    // (grpcnt, 2026-10-31, the user: "if the split by already knows the number of values, all columns should already
    // know the number of values and state it in the column dropdown") each level picker's column states its count of
    // values after its name, blanks left out as Split by's count leaves them; level 2 too; the item's text stays the
    // column (the picker reads it); a nested table's sub-columns state none
    colcount: async function () {
      $('#configureGroupingBtn').trigger('click'); await sleep(400);
      $('#groupingColumnSelector .pcs-selected').trigger('click'); await sleep(150);
      function item(lv, c) { return document.querySelector('#groupingColumnSelector' + lv + ' .pcs-item[data-value="' + c + '"]'); }
      function want(c) { var s = new Set(); (window.__rowsFixture || []).forEach(function (r) { var v = r[c]; if (v == null) return; v = String(v); if (/[^ \t\n\r\0\x0B]/.test(v)) s.add(v); }); return s.size; }
      function words(n) { return n.toLocaleString('en-US') + (n === 1 ? ' value' : ' values'); }
      var g = item('', 'H_GROUP'), g2 = item('2', 'H_GROUP2'), nl = item('', 'H_NULL'), fl = item('', 'H_FLAG');
      var nested = Array.prototype.slice.call(document.querySelectorAll('#groupingColumnSelector .pcs-item-nested'));
      var after = g ? getComputedStyle(g, '::after').content : '';
      R.info = { g: g && g.getAttribute('data-count'), g2: g2 && g2.getAttribute('data-count'), nl: nl && nl.getAttribute('data-count'), fl: fl && fl.getAttribute('data-count'),
                 want: [want('H_GROUP'), want('H_GROUP2'), want('H_NULL'), want('H_FLAG')], rows: (window.__rowsFixture || []).length,
                 nested: nested.length, nestedCounted: nested.filter(function (x) { return x.hasAttribute('data-count'); }).length, after: after, text: g && g.textContent };
      R.chk.countShown = !!g && g.getAttribute('data-count') === words(want('H_GROUP')) && !!fl && fl.getAttribute('data-count') === words(want('H_FLAG'));
      R.chk.countLevel2 = !!g2 && g2.getAttribute('data-count') === words(want('H_GROUP2'));
      R.chk.blanksOut = !!nl && nl.getAttribute('data-count') === words(want('H_NULL')) && (window.__rowsFixture || []).some(function (r) { return r.H_NULL === ''; });
      R.chk.countDrawn = /values/.test(after || '');
      R.chk.textKept = !!g && g.textContent === 'H_GROUP';
      R.chk.nestedNone = nested.length > 0 && nested.every(function (x) { return !x.hasAttribute('data-count'); });
    },
    // grplist3: the Layout ? tip shows its text. The shared popover was wired only by
    // the pivot / viz / snapshot / Tag Generator dialogs - this one showed nothing.
    tip: async function () {
      $('#configureGroupingBtn').trigger('click'); await sleep(400);
      var ic = document.querySelector('#groupLayoutRow .bld-help-icon[data-tip="group-layout"]');
      if (ic) { ic.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true, relatedTarget: document.body })); }
      await until(function () { var p = document.querySelector('.bld-help-pop.open'); return !!p && /Stacked/.test(p.textContent); }, 5000);
      var p = document.querySelector('.bld-help-pop.open');
      var t = p ? p.textContent.replace(/\s+/g, ' ') : '';
      R.chk.tipShows = /Stacked/.test(t) && /\bList\b/.test(t);
      R.chk.tipDescribes = /All groups total/.test(t) && /fills the rest of the window/.test(t);
      R.info = { icon: !!ic, text: t.slice(0, 220) };
      // (tipaud, 2026-10-31, the user: the Layout tip told readers about snippet buttons) the snippet line is for those who
      // can edit the report: an editor sees it, a reader who cannot gets the tip without it
      R.chk.tipEditorSnippet = /snippet button/i.test(t);
      if (ic) ic.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, cancelable: true, relatedTarget: document.body }));
      await until(function () { return !document.querySelector('.bld-help-pop.open'); }, 3000);
      window.penumbra_vars.canEditReport = false;
      if (ic) ic.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true, relatedTarget: document.body }));
      await until(function () { var q2 = document.querySelector('.bld-help-pop.open'); return !!q2 && /Stacked/.test(q2.textContent); }, 5000);
      var p2 = document.querySelector('.bld-help-pop.open'), t2 = p2 ? p2.textContent.replace(/\s+/g, ' ') : '';
      window.penumbra_vars.canEditReport = true;
      R.info.reader = t2.slice(0, 260);
      R.chk.tipReaderNoSnippet = /Stacked/.test(t2) && /their own view/.test(t2) && !/snippet/i.test(t2);
    },
    // The grouping dialog's Copy Snippet writes the layout option for List (only), and
    // the caption says so.
    copysnip: async function () {
      function last() { return window.__clip[window.__clip.length - 1] || ''; }
      seedDialog(); $('#groupLayout').val('list'); $('#groupingLightbox').show();
      window.__clip = [];
      $('#copyGroupSnippetBtn').trigger('click'); await sleep(150);
      var a = last();
      R.chk.writesList = a.indexOf('group_by|H_GROUP|H_AMT|sum|layout=list') !== -1 && a.indexOf('Group by H_GROUP (list)') !== -1;
      seedDialog(); $('#groupLayout').val('stacked'); $('#groupingLightbox').show();
      $('#copyGroupSnippetBtn').trigger('click'); await sleep(150);
      var b = last();
      R.chk.stackedPlain = b.indexOf('group_by|H_GROUP|H_AMT|sum') !== -1 && b.indexOf('layout=') === -1 && b.indexOf('(list)') === -1;
      R.info = { a: a, b: b, clipErr: window.__clipErr || null };
    },
    // (bdlay, 2026-10-31) Board, the grouping's third layout, through the trigger path and the dialog's Copy Snippet.
    // No card view in this harness: the board draws nothing here - the layout is kept (the dialog's field, the state a
    // Save writes) and List stands down, the groups Stacked. Stored as List.
    trigboard: async function () {
      var steps = 0;
      $(document).on('penumbra:stepComplete.zzb', function () { steps++; });
      function state() { return HC.buildStateObject() || {}; }
      function last() { return window.__clip[window.__clip.length - 1] || ''; }
      async function fire(cmd) {
        var s0 = steps;
        HC.executeChainStep(cmd);
        if (!(await until(function () { return steps > s0; }, 15000))) throw new Error('trigger "' + cmd + '": no stepComplete in 15 s');
        await sleep(150); await frames(4);
      }
      await fire('group_by|H_GROUP|H_AMT|sum|layout=board');
      R.chk.boardKept = HC.getLayout() === 'board' && !isOn() && shownTop().length === 6 && $('#groupLayout').val() === 'board';
      R.chk.boardSaved = state().groupLayout === 'board';
      seedDialog(); $('#groupLayout').val('board'); $('#groupingLightbox').show();
      window.__clip = [];
      $('#copyGroupSnippetBtn').trigger('click'); await sleep(150);
      var a = last();
      R.chk.copyWritesBoard = a.indexOf('group_by|H_GROUP|H_AMT|sum|layout=board') !== -1 && a.indexOf('Group by H_GROUP (board)') !== -1;
      $('#groupingLightbox').hide();
      await fire('group_by|H_GROUP|H_AMT|sum|layout=stacked');
      R.chk.boardLeft = HC.getLayout() === 'stacked' && !state().groupLayout && !isOn() && shownTop().length === 6;
      $(document).off('penumbra:stepComplete.zzb');
      R.info = { steps: steps, layout: HC.getLayout(), saved: state().groupLayout, a: a, clipErr: window.__clipErr || null };
    },
    // layout_switch / toggle_switch positions that name a layout: selected / on only in
    // that layout, the best match wins, and a click that changes only the layout ends
    // its step (the shortcut used to leave chains waiting 15 s).
    'switch': async function () {
      if (!(await until(function () {
        return document.querySelectorAll('#reportSnippetOutput .pnb-layout-switch').length === 2 && document.querySelector('#reportSnippetOutput .pnb-toggle');
      }, 15000))) throw new Error('switch: the snippet controls never rendered');
      HC.penumbraSyncActiveLayout(); await frames(2);
      function sws() { return document.querySelectorAll('#reportSnippetOutput .pnb-layout-switch'); }
      function selOf(sw) { var o = sw.querySelectorAll('.pnb-ls-opt'); for (var i = 0; i < o.length; i++) { if (o[i].classList.contains('is-selected')) return i; } return -1; }
      function tsOn() { var t = document.querySelector('#reportSnippetOutput .pnb-toggle'); return !!t && t.getAttribute('data-ts-on') === '1'; }
      R.chk.listSel = selOf(sws()[0]) === 1;
      R.chk.bestMatch = selOf(sws()[1]) === 1;
      R.chk.toggleOn = tsOn();
      var steps = 0, n0 = window.__REBUILDS || 0;
      $(document).on('penumbra:stepComplete.zzt', function () { steps++; });
      sws()[0].querySelectorAll('.pnb-ls-opt')[0].click();
      await until(function () { return !isOn() && steps > 0; }, 8000); await sleep(1100); await frames(3);
      R.chk.stackedNow = !isOn() && HC.getLayout() === 'stacked';
      R.chk.noRegroup = (window.__REBUILDS || 0) === n0;
      R.chk.stepDone = steps >= 1;
      R.chk.stackedSel = selOf(sws()[0]) === 0;
      R.chk.plainSel = selOf(sws()[1]) === 0;
      R.chk.toggleOff = !tsOn();
      // the toggle's ON side: one command, group_by|H_GROUP|H_AMT|sum|layout=list
      document.querySelector('#reportSnippetOutput .pnb-toggle-btn').click();
      await until(function () { return isOn(); }, 8000); await sleep(1100); await frames(3);
      R.chk.toggleBack = isOn() && tsOn() && selOf(sws()[0]) === 1;
      $(document).off('penumbra:stepComplete.zzt');
      R.info = { steps: steps, rebuilds: (window.__REBUILDS || 0) - n0, sel: [selOf(sws()[0]), selOf(sws()[1])], ts: tsOn(), out: $('#reportSnippetOutput').text().slice(0, 120) };
    }
  };

  (async function () {
    try {
      window.__STEP = 'boot';
      await boot();
      window.__STEP = 'scenario';
      if (!S[SCN]) throw new Error('unknown scenario ' + SCN);
      R.info0 = { groups: top().length, on: isOn() };
      await S[SCN]();
      await sleep(50);
    } catch (e) {
      R.fatal = String((e && e.stack) || e);
    }
    R.errors = window.__errors.concat(window.__rejections).slice(0, 10);
    R.hookErr = [window.__HC_ERR, window.__HC_ERR2, window.__HC_ERR3, window.__HC_ERR4, window.__HC_ERR5].filter(Boolean).join('; ');
    R.missing = window.__HC_MISSING || [];
    window.__HCRESULT = R;
    window.__HCDONE = true;
    document.getElementById('out').textContent = 'DONE';
  })();
})();
