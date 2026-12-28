//FIXTURE-BEGIN
    // (underhead) groups in each layout, two levels, all folded, a total, tall rows, nothing marked yet
    if (/uh(stack|list|board|bands|moved)/.test(S)) { st.groupBy = 'PROTOCOL TYPE'; st.visibleColumns = [1, 0, 2, 3, 4, 5]; st.groupStartDepth = 3; st.groupLayout = /list/.test(S) ? 'list' : /board/.test(S) ? 'board' : 'stacked'; }
    if (/uh(stack|list|board)/.test(S)) st.groupAgg = { column: 'AMOUNT', type: 'sum' };
    if (/nest/.test(S)) { st.groupBy = 'STATUS,PROTOCOL TYPE'; st.visibleColumns = [4, 1, 0, 2, 3, 5]; }
    // the first group's name on a few lines (each level's bands park below the FIRST band of the level above), the last one's on more
    if (/wrap/.test(S)) (function () { var v = []; rows.forEach(function (r) { if (v.indexOf(r['PROTOCOL TYPE']) < 0) v.push(r['PROTOCOL TYPE']); }); v.sort(); rows.forEach(function (r) { var i = v.indexOf(r['PROTOCOL TYPE']); if (i === 0 || i === v.length - 1) r['PROTOCOL TYPE'] += new Array(i ? 40 : 24).join(' a long name of a group'); }); })();
    if (/uhbands/.test(S)) { st.groupBy = 'TITLE'; st.visibleColumns = [2, 1, 0, 3, 4]; st.groupStartDepth = 0; rows.forEach(function (r, i) { r['TITLE'] = 'Group ' + (10 + i); }); }
    if (/uhmoved/.test(S)) { window.__J.toggles.toggle1 = {}; st.groupBy = 'Reviewed'; }
    if (/uhstackpin/.test(S)) rows.forEach(function (r, i) { r['TITLE'] = new Array(60).join('long words of a title ') + i; });
    if (/uhtall/.test(S)) rows.forEach(function (r, i) { if (i % 5 === 2) r['TITLE'] = new Array(60).join('long words of a title ') + i; });
    if (/keep/.test(S)) rows.forEach(function (r, i) { r['TITLE'] = new Array(60).join('long words of a title ') + i; });   // (tallfocus) every row taller than the view
//FIXTURE-END
  window.__R = R;   // (for the harness: the driver runs; without it a scenario of more than 12 s is opened again, four times)
  // ---- a box or a card the keyboard goes to stands clear of what is pinned over the rows (2026-12-27, underhead) ---------------
  // The table's heading, the bands, the controls bar, the report's header; below, the All groups line and the status bar. Real keys
  // (the runner sends what __CDPREQ lists). Every wait is counted in steps, not by the clock.
  async function uhTill(f, steps) { for (var i = 0; i < steps && !f(); i++) await sleep(20); return !!f(); }
  async function uhCdp(list) { window.__CDPREQ = list; await uhTill(function () { return !window.__CDPREQ; }, 400); }
  var UHC = { Tab: 9, End: 35, Home: 36, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
  function uhKey(t, n, mods) { return ['Input.dispatchKeyEvent', { type: t, key: n, code: n, windowsVirtualKeyCode: UHC[n], nativeVirtualKeyCode: UHC[n], modifiers: mods || 0 }]; }
  async function uhFrames(n) { for (var i = 0; i < n; i++) await new Promise(function (r) { var d = 0, go = function () { if (!d) { d = 1; r(); } }; requestAnimationFrame(go); setTimeout(go, 120); }); }
  // one key (mods 8: with Shift); true: the focus went on
  async function uhPress(n, mods) { var was = document.activeElement; await uhCdp([uhKey('rawKeyDown', n, mods), uhKey('keyUp', n, mods)]); var on = await uhTill(function () { return document.activeElement !== was; }, 25); await uhFrames(2); return on; }
  // the focus put on el by a key's own handler, with no scroll of the browser's: as Safari has it, which sends the focus event first
  async function uhByKey(el) {
    var f = function (e) { window.removeEventListener('keydown', f, true); e.preventDefault(); e.stopPropagation(); el.focus({ preventScroll: true }); };
    window.addEventListener('keydown', f, true); await uhPress('ArrowUp'); return document.activeElement === el;
  }
  async function uhMouse(x, y) { var m = function (t) { return ['Input.dispatchMouseEvent', { type: t, x: Math.round(x), y: Math.round(y), button: t === 'mouseMoved' ? 'none' : 'left', clickCount: t === 'mouseMoved' ? 0 : 1 }]; }; await uhCdp([m('mouseMoved'), m('mousePressed'), m('mouseReleased')]); await uhFrames(2); }
  // How many pixels of el, down its middle, something else covers (or are out of the window), and what
  function uhCover(el) {
    var r = el.getBoundingClientRect(), x = Math.round(r.left + r.width / 2), n = 0, by = {};
    for (var y = Math.ceil(r.top); y < r.bottom - 1; y++) {
      var e = document.elementFromPoint(x, y + 0.5);
      if (e && (e === el || el.contains(e) || e.contains(el))) continue;
      n++; e = e ? e.closest('th, .group-header, .group-grand-total, #resultsHeader, #reportHeaderContainer, #pnbStatusBar') || e : null;
      by[e ? e.tagName + (e.id ? '#' + e.id : '') : 'the window'] = 1;
    }
    return { n: n, by: Object.keys(by).join('+') };
  }
  function uhPage() { return document.scrollingElement; }
  function uhWrap() { return document.getElementById('results-wrapper'); }
  function uhShown(el) { return el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'; }
  function uhBoxes(sel) { return Array.prototype.filter.call(document.querySelectorAll(sel), uhShown); }
  var UHB = '.journal-toggle-box[data-toggle-key="toggle1"]', UHT = '.journal-field-cell[data-toggle-key="nextstep"]';
  // The page as on a report: a header, a controls bar and a status bar of a report's heights. Toasts and history cards out of the way.
  async function uhStage(dock) {
    var s = document.createElement('style');
    if (dock) { var k = document.createElement('div'); k.id = 'snapAnalysisDock'; k.style.cssText = 'display: block !important; height: 60px; background: #dcd;'; document.getElementById('resultsHeader').insertAdjacentElement('beforebegin', k); }
    s.textContent = '#reportHeaderContainer { height: 150px !important; } #resultsHeader { height: 53px !important; } #pnbStatusBar { position: fixed; left: 0; right: 0; bottom: 0; height: 30px; background: #ccd; z-index: 1100; }'
      + ' #results-wrapper { width: auto !important; height: auto !important; } #out, .pnb-toast-card, .journal-hist-pop, #groupingLightbox, #settingsPanel, #settingsPanelOverlay, #view-options-tab { display: none !important; }';
    document.head.appendChild(s);
    JR.get('updateStickyHeaderOffset()'); JR.get('updateContainerHeight()'); window.scrollTo(0, 0); await sleep(250);
  }
  // From `from`, n times the same key: what was covered on the way (outside `scope` nothing counts). see(el): something wrong with its place
  async function uhWalk(id, from, key, mods, n, scope, see) {
    var bad = [], odd = [], i, k = 0;
    from.focus({ preventScroll: true }); from.scrollIntoView({ block: 'center' }); await uhFrames(2);
    for (i = 0; i < n; i++) {
      if (!await uhPress(key, mods)) break;
      var a = document.activeElement; if (!a.closest(scope) || a.closest('thead') || a.matches('.group-content, .pnb-cards-grid')) continue;   // (Firefox: a box that scrolls)
      k++; var c = uhCover(a); if (c.n > 1) bad.push(i + ': ' + c.n + ' px by ' + c.by); var w = see ? see(a) : ''; if (w) odd.push(i + ': ' + w);
    }
    rec(id, k > 4 && !bad.length, k + ' places, ' + bad.length + ' covered' + (bad.length ? ': ' + bad.slice(0, 6).join('; ') : ''));
    return { odd: odd, n: k };
  }
  // its row whole, under the heading (a row not drawn whole there, or cut by the box)
  function uhRowCut(a) { var q = a.closest('tr').getBoundingClientRect(), w = a.closest('.group-content') || uhWrap(), h = w.querySelector('thead th').getBoundingClientRect().bottom; return q.top < h - 1.5 ? 'its row begins ' + Math.round(h - q.top) + ' px under the heading' : ''; }

  // ---- the flat table ----
  S.textuhflat = async function () {
    await uhStage(); var w = uhWrap(), b = uhBoxes('#resultsTable ' + UHB), t = uhBoxes('#resultsTable ' + UHT);
    var up = await uhWalk('UH-flat-up', b[30], 'ArrowUp', 0, 28, '#resultsTable', uhRowCut);
    rec('UH-flat-row', up.n > 20 && !up.odd.length, up.odd.length + ' of ' + up.n + ' rows cut' + (up.odd.length ? ': ' + up.odd.slice(0, 4).join('; ') : ''));
    await uhWalk('UH-flat-down', b[1], 'ArrowDown', 0, 12, '#resultsTable');
    await uhWalk('UH-flat-text', t[16], 'ArrowUp', 0, 14, '#resultsTable');
    await uhWalk('UH-flat-tab', b[10], 'Tab', 8, 34, '#resultsTable');
  };
  // what stays as it was: a box in view, a heading, a cell of a selection, a mouse, a script
  S.textuhstill = async function () {
    await uhStage(); var w = uhWrap(), b = uhBoxes('#resultsTable ' + UHB), out, at, i, th = document.querySelector('#resultsTable thead th').getBoundingClientRect().height;
    uhPage().scrollTop = uhPage().scrollHeight; w.scrollTop = 500; await sleep(80);
    var foot = function () { return w.getBoundingClientRect().top + th; }, half = function () { var h = null; b.forEach(function (x) { if (!h && x.getBoundingClientRect().bottom > foot() + 4) h = x; }); w.scrollTop += h.getBoundingClientRect().top - foot() + 8; return h; };
    var mid = b.filter(function (x) { return x.getBoundingClientRect().top > foot() + 60; })[0]; mid.focus({ preventScroll: true }); out = [Math.round(w.scrollTop)];
    for (i = 0; i < 3; i++) { await uhPress('Tab'); out.push(Math.round(w.scrollTop)); }
    for (i = 0; i < 3; i++) { await uhPress('Tab', 8); out.push(Math.round(w.scrollTop)); }
    await uhPress('ArrowDown'); out.push(Math.round(w.scrollTop)); await uhPress('ArrowUp'); out.push(Math.round(w.scrollTop));
    rec('UH-still-view', document.activeElement === mid && out.every(function (x) { return x === out[0]; }), 'the table at ' + out.join(' '));
    // Tab over the headings, and over what stands in one
    var hs = Array.prototype.filter.call(document.querySelectorAll('#resultsTable thead [tabindex="0"], #resultsTable thead button'), uhShown), n = 0; hs[0].focus({ preventScroll: true }); out = [Math.round(w.scrollTop)];
    for (i = 0; i < 6; i++) { await uhPress('Tab'); if (document.activeElement.closest('thead')) { n++; out.push(Math.round(w.scrollTop)); } }
    rec('UH-still-heading', n > 4 && document.querySelector('#resultsTable thead button') !== null && out.every(function (x) { return x === out[0]; }), n + ' places in the headings, the table at ' + out.join(' '));
    // a cell the selection's own keys go to (js/penumbra_cellsel.js shows it by its own rule); the table's box itself (Firefox has it in the Tab order)
    var h = half(), ok, td = Array.prototype.filter.call(h.closest('tr').cells, function (x) { return uhShown(x) && !x.querySelector('button'); })[0]; td.setAttribute('tabindex', '-1'); await sleep(60); at = Math.round(w.scrollTop);
    ok = await uhByKey(td); rec('UH-still-cell', ok && td.getBoundingClientRect().top < foot() - 3 && Math.round(w.scrollTop) === at, Math.round(foot() - td.getBoundingClientRect().top) + ' px under the heading, the table at ' + at + ', then ' + Math.round(w.scrollTop));
    w.setAttribute('tabindex', '-1'); ok = await uhByKey(w); rec('UH-still-table', ok && Math.round(w.scrollTop) === at, 'the table at ' + at + ', then ' + Math.round(w.scrollTop));
    // by a script, with the key up again; by the mouse, though the key's release never came
    b[20].focus({ preventScroll: true }); h = half(); await sleep(60); await uhPress('ArrowLeft'); at = Math.round(w.scrollTop); h.focus({ preventScroll: true }); await uhFrames(2);
    rec('UH-still-script', document.activeElement === h && uhCover(h).n > 3 && Math.round(w.scrollTop) === at, uhCover(h).n + ' px covered, the table at ' + at + ', then ' + Math.round(w.scrollTop));
    h.blur(); await uhCdp([uhKey('rawKeyDown', 'ArrowDown')]); await sleep(40); h = half(); await sleep(60); at = Math.round(w.scrollTop); var r = h.getBoundingClientRect(), cv = uhCover(h).n; await uhMouse(r.left + r.width / 2, r.bottom - 3); await uhCdp([uhKey('keyUp', 'ArrowDown')]);
    rec('UH-still-mouse', document.activeElement === h && cv > 3 && Math.round(w.scrollTop) === at, cv + ' px covered, the table at ' + at + ', then ' + Math.round(w.scrollTop));
    // Safari sends the focus event before it scrolls: the box is far out of sight then
    out = []; n = 0;
    for (var s = [[900, 3], [0, 30], [600, 1], [300, 35]], j = 0; j < s.length; j++) { w.scrollTop = s[j][0]; await sleep(40); ok = await uhByKey(b[s[j][1]]); var c = uhCover(b[s[j][1]]); if (c.n > 1 || !ok) n++; out.push('box ' + s[j][1] + ' from ' + s[j][0] + ': ' + c.n); }
    rec('UH-late', !n, 'covered: ' + out.join(', '));
  };
  // a row taller than 90 px: its box comes out, not the whole row; what is taller than the table's view: its beginning
  S.textuhtall = async function () {
    await uhStage(); var w = uhWrap(), b = uhBoxes('#resultsTable ' + UHB), at = [], ok = true, i, q, foot = function () { return document.querySelector('#resultsTable thead th').getBoundingClientRect().bottom; }, y = function (x) { return Math.round(x.getBoundingClientRect().top - foot()); };
    await uhWalk('UH-tall-up', b[24], 'ArrowUp', 0, 22, '#resultsTable');
    var tall = b.filter(function (x) { return x.closest('tr').offsetHeight > 90; }).slice(1, 5);
    for (i = 0; i < tall.length; i++) { w.scrollTop = 0; await sleep(30); w.scrollTop += y(tall[i]) + 10; await sleep(40); ok = await uhByKey(tall[i]) && ok; at.push(y(tall[i])); }
    q = tall[0].closest('tr'); rec('UH-tall-place', ok && tall.length === 4 && at.every(function (x) { return x >= 6 && x <= 10; }), 'a row of ' + q.offsetHeight + ' px, its box ' + Math.round(tall[0].getBoundingClientRect().top - q.getBoundingClientRect().top) + ' px down it; px under the heading: ' + at.join(' '));
    b[8].style.height = '1200px'; w.scrollTop = 0; await sleep(30); w.scrollTop += y(b[8]) - 300; await sleep(40); i = y(b[8]); ok = await uhByKey(b[8]);
    rec('UH-tall-top', ok && i > 200 && y(b[8]) >= 0 && y(b[8]) < 30, 'a box of ' + b[8].offsetHeight + ' px began ' + i + ' px under the heading, then ' + y(b[8]));
  };
  // a pivot (the markup of a real one): a group's label, with its button, spans the group's rows and is pinned below the heading while they go by
  S.textuhpivot = async function () {
    await uhStage(); var out = document.getElementById('pivot-output-container'), h = '', g, i, N; JR.get('removeContainerization()');
    for (g = 0; g < 16; g++) for (i = 0, N = g === 3 ? 14 : 3; i < N; i++) h += '<tr class="zebra-light">' + (i ? '' : '<td rowspan="' + N + '" class="pivot-sticky-col" data-row-field="0" style="vertical-align: top;"><div class="pivot-row-sticky-text">Unit ' + g + '<span class="pivot-collapse-toggle pivot-collapse-toggle-right pivot-group-expanded" data-group-key="g' + g + '" data-group-level="0" role="button" tabindex="0" aria-expanded="true">\u25C0</span></div></td>') + '<td class="pivot-sticky-col-2 pivot-last-sticky" data-row-field="1">Type ' + i + '</td><td>' + (g * 100 + i) + '</td></tr>';
    out.innerHTML = '<table id="pivotResultTable" class="is-nested-pivot"><thead><tr><th class="pivot-sticky-col" data-row-field="0"><div style="height: 32px;">Unit</div></th><th class="pivot-sticky-col-2 pivot-last-sticky" data-row-field="1">Type</th><th>Amount</th></tr></thead><tbody>' + h + '</tbody></table>';
    document.getElementById('table-view-container').style.display = 'none'; out.style.display = 'block'; JR.get('applyContainerization()'); JR.get('updateStickyHeaderOffset()'); JR.get('updateContainerHeight()'); uhWrap().style.maxHeight = '230px'; await sleep(200);
    var w = uhWrap(), f = uhBoxes('#pivotResultTable .pivot-collapse-toggle'), under = function (e) { return Math.round(e.getBoundingClientRect().top - document.querySelector('#pivotResultTable thead th').getBoundingClientRect().bottom); }, at, was, ok;
    await uhWalk('UH-pivot-up', f[15], 'Tab', 8, 15, '#pivotResultTable tbody');
    // the end of its rows has pushed the label under the heading: it comes out from there, and the table goes no further
    var group = async function (n, d) { f[0].focus({ preventScroll: true }); w.scrollTop = 0; await uhFrames(2); w.scrollTop = under(f[n].closest('tr')) + d; await uhFrames(3); at = Math.round(w.scrollTop); was = uhCover(f[3]).n; ok = await uhByKey(f[3]); return Math.round(w.scrollTop); };
    var now = await group(4, -6); rec('UH-pivot-near', ok && was > 5 && uhCover(f[3]).n < 2 && now < at && at - now < 60, was + ' px covered, then ' + uhCover(f[3]).n + '; the table at ' + at + ', then ' + now);
    now = await group(4, -20); rec('UH-pivot-half', ok && was > 1 && was < 12 && uhCover(f[3]).n < 2, was + ' px covered, then ' + uhCover(f[3]).n + '; the table at ' + at + ', then ' + now);
    now = await group(3, 120); rec('UH-still-label', ok && was < 2 && now === at, 'its first row ' + -under(f[3].closest('tr')) + ' px above the heading, the label ' + under(f[3]) + ' px below it; the table at ' + at + ', then ' + now);
  };
  // a phone's width: the header and the controls bar go off with the page, and no room is kept for them; a comparison's dock stays
  S.textuhstackphone = async function () {
    await uhStage(true); await uhCdp([['Emulation.setDeviceMetricsOverride', { width: 420, height: 760, deviceScaleFactor: 1, mobile: false }]]); await sleep(300); if (window.stackHeaders) window.stackHeaders(); JR.get('updateStickyHeaderOffset()'); await sleep(200);
    var b = uhBoxes('#groupedResultsContainer ' + UHB), at = [], w = await uhWalk('UH-phone-up', b[24], 'ArrowUp', 0, 22, '#groupedResultsContainer', function (a) { at.push(Math.round(a.getBoundingClientRect().top)); return ''; });
    var hi = Math.min.apply(null, at); rec('UH-phone-place', document.body.classList.contains('pnb-chrome-free') && hi < 203, 'the header is ' + getComputedStyle(document.getElementById('reportHeaderContainer')).position + ', the highest box at ' + hi);
  };

  // ---- grouped ----
  S.textuhstack = async function () {
    await uhStage(); var b = uhBoxes('#groupedResultsContainer ' + UHB);
    var up = await uhWalk('UH-stack-up', b[34], 'ArrowUp', 0, 34, '#groupedResultsContainer', uhRowCut);
    rec('UH-stack-row', up.n > 25 && !up.odd.length, up.odd.length + ' of ' + up.n + ' rows cut' + (up.odd.length ? ': ' + up.odd.slice(0, 4).join('; ') : ''));
    await uhWalk('UH-stack-down', b[0], 'ArrowDown', 0, 35, '#groupedResultsContainer');
    await uhWalk('UH-stack-tab', b[9], 'Tab', 8, 34, '#groupedResultsContainer');
  };
  // Safari's order, far away: nothing has scrolled yet, and the header may not stand at the window's top yet. The groups' boxes themselves stay
  S.textuhstacklate = async function () {
    await uhStage(); var se = uhPage(), b = uhBoxes('#groupedResultsContainer ' + UHB), out = [], n = 0, ok, c;
    for (var s = [[2000, 3], [0, 30], [1500, 1], [300, 35], [0, 14]], j = 0; j < s.length; j++) { se.scrollTop = s[j][0]; await sleep(60); ok = await uhByKey(b[s[j][1]]); await uhFrames(1); c = uhCover(b[s[j][1]]); if (c.n > 1 || !ok) n++; out.push('box ' + s[j][1] + ' from ' + s[j][0] + ': ' + c.n + (c.n ? ' by ' + c.by : '')); }
    rec('UH-stacklate', !n, 'covered: ' + out.join(', '));
    var g = b[14].closest('.group-content'); g.setAttribute('tabindex', '-1'); se.scrollTop += g.getBoundingClientRect().top - 100; await sleep(60); var at = Math.round(se.scrollTop); ok = await uhByKey(g);
    rec('UH-still-group', ok && Math.round(se.scrollTop) === at, 'the page at ' + at + ', then ' + Math.round(se.scrollTop));
  };
  // a row taller than its group's box: its text is pinned in the box, and what is in view there stays (Tab along the row)
  S.textuhstackpin = async function () {
    await uhStage(); var b = uhBoxes('#groupedResultsContainer ' + UHB)[2], g = b.closest('.group-content'), row = b.closest('tr'), n = 0, i, out, at = function () { return Math.round(g.scrollTop) + '/' + Math.round(uhPage().scrollTop); };
    row.scrollIntoView({ block: 'start' }); await uhFrames(3); g.scrollTop += Math.round(row.offsetHeight / 3); await uhFrames(6); await sleep(200); b.focus({ preventScroll: true }); await uhFrames(3); out = [at()];
    for (i = 0; i < 3; i++) { await uhPress('Tab'); var a = document.activeElement; if (a.closest('tr') === row && a.closest('.pnb-stick-cell') && uhCover(a).n < 2) n++; out.push(at()); }
    rec('UH-still-pinned', n === 3 && row.offsetHeight > g.clientHeight && out.every(function (x) { return x === out[0]; }), n + ' places in a row of ' + row.offsetHeight + ' px, its box ' + g.clientHeight + '; the group and the page at ' + out.join(' '));
  };
  S.textuhstacknest = async function () { await uhStage(); var t = uhBoxes('#groupedResultsContainer ' + UHT); await uhWalk('UH-nest-up', t[33], 'ArrowUp', 0, 33, '#groupedResultsContainer'); };
  // a long group's bar, "Showing the first N of M rows" (js/penumbra_groupcap.js), pinned at the foot of its box
  S.textuhstackcap = async function () {
    var s = document.createElement('style'); s.textContent = '#groupedResultsContainer .group-content > .pnb-gcap-bar { position: sticky; bottom: 0; z-index: 3; height: 34px; background: #eee; }'; document.head.appendChild(s);
    await uhStage(); uhBoxes('#groupedResultsContainer .group-content').forEach(function (g) { var d = document.createElement('div'); d.className = 'pnb-gcap-bar'; d.innerHTML = '<button type="button" class="pnb-gcap-btn">Show 15 more</button>'; g.appendChild(d); });
    var b = uhBoxes('#groupedResultsContainer ' + UHB), g = b[14].closest('.group-content'), at, ok;
    await uhWalk('UH-more-down', b[0], 'ArrowDown', 0, 34, '#groupedResultsContainer');
    uhPage().scrollTop += g.getBoundingClientRect().top - 300; g.scrollTop = 60; await sleep(80); at = Math.round(g.scrollTop) + ' ' + Math.round(uhPage().scrollTop); ok = await uhByKey(g.querySelector('.pnb-gcap-btn'));
    rec('UH-still-more', ok && at === Math.round(g.scrollTop) + ' ' + Math.round(uhPage().scrollTop), 'the group and the page at ' + at + ', then ' + Math.round(g.scrollTop) + ' ' + Math.round(uhPage().scrollTop));
  };
  // bands of unlike heights: a table's heading parks below the first band, whatever its own is; the last band reaches further down than that
  async function uhWrapped(id, n) {
    var s = document.createElement('style'); s.textContent = '#groupedResultsContainer tbody td, #groupedResultsContainer tbody td * { white-space: nowrap !important; max-width: 14em; overflow: hidden; }'; document.head.appendChild(s);   // (the rows on one line)
    await uhStage(); var b = uhBoxes('#groupedResultsContainer ' + UHB), hs = uhBoxes('#groupedResultsContainer .group-leaf > .group-header').map(function (h) { return Math.round(h.getBoundingClientRect().height); });
    await uhWalk(id + '-up', b[34], 'ArrowUp', 0, n, '#groupedResultsContainer'); await uhWalk(id + '-tab', b[34], 'Tab', 8, n, '#groupedResultsContainer');
    rec(id + '-bands', Math.max.apply(null, hs) > hs[0] && hs[0] > Math.min.apply(null, hs) + 20, 'bands of ' + hs.join(' ') + ' px');
  }
  S.textuhstackwrap = async function () { await uhWrapped('UH-wrap', 34); };
  S.textuhstacknestwrap = async function () { await uhWrapped('UH-nestwrap', 30); };
  // the folded groups' names, by Shift+Tab: under the controls bar, with no room kept for their own band
  S.textuhbands = async function () {
    await uhStage(); var ns = uhBoxes('#groupedResultsContainer .group-header .group-name'), low = [], base = 203;
    var w = await uhWalk('UH-bands-tab', ns[ns.length - 1], 'Tab', 8, 80, '#groupedResultsContainer', function (a) { low.push(Math.round(a.getBoundingClientRect().top - base)); return ''; });
    var least = Math.min.apply(null, low); rec('UH-bands-place', w.n > 40 && least >= 0 && least < 30, 'the highest ' + least + ' px under the controls bar');
  };
  async function uhPick(re) { await sleep(300); var it = Array.prototype.filter.call(document.querySelectorAll('.pnb-gl-item'), function (x) { return re.test(x.textContent); })[0]; if (it) clickEl(it); await sleep(500); }
  S.textuhlist = async function () {
    await uhStage(); document.body.style.paddingBottom = '700px'; await uhPick(/Exempt/); var b = uhBoxes('#groupedResultsContainer ' + UHB), se = uhPage(), box = b[0].closest('.group-content'); se.scrollTop += box.getBoundingClientRect().top - 250; await sleep(200);
    var at = Math.round(se.scrollTop), moved = [], see = function () { if (Math.abs(se.scrollTop - at) > 1) { moved.push(Math.round(se.scrollTop)); at = Math.round(se.scrollTop); } return ''; };
    b[0].focus({ preventScroll: true }); var n = 0, bad = 0, i;
    for (i = 0; i < 17; i++) { if (!await uhPress('ArrowDown')) break; n++; if (uhCover(document.activeElement).n > 1) bad++; see(); }
    for (i = 0; i < 17; i++) { if (!await uhPress('ArrowUp')) break; n++; if (uhCover(document.activeElement).n > 1) bad++; see(); }
    rec('UH-list-boxes', n > 30 && !bad, n + ' places, ' + bad + ' covered'); rec('UH-list-page', n > 30 && !moved.length, 'the page at ' + at + (moved.length ? ', moved to ' + moved.join(' ') : '') + ', the group from ' + Math.round(box.getBoundingClientRect().top) + ' to ' + Math.round(box.getBoundingClientRect().bottom) + ' of ' + innerHeight);
    // Tab into the List's names, their upper edge a little under the controls bar: the page stays where it is
    var names = document.getElementById('pnbGroupList'); se.scrollTop += 60; await sleep(100); uhBoxes('#groupedResultsContainer .group-header [tabindex="0"], #groupedResultsContainer .group-header button')[0].focus({ preventScroll: true }); at = Math.round(se.scrollTop);
    for (i = 0; i < 3 && !document.activeElement.closest('#pnbGroupList'); i++) await uhPress('Tab', 8);
    rec('UH-list-names', !!document.activeElement.closest('#pnbGroupList') && Math.round(se.scrollTop) === at, 'focus on ' + (document.activeElement.id || document.activeElement.className) + ', which begins at ' + Math.round(names.getBoundingClientRect().top) + ', the page at ' + at + ', then ' + Math.round(se.scrollTop));
  };
  S.textuhlistnest = async function () { await uhStage(); await uhPick(/Approved/); var b = uhBoxes('#groupedResultsContainer ' + UHB); await uhWalk('UH-branch-up', b[b.length - 1], 'ArrowUp', 0, 26, '#groupedResultsContainer');
    // the total pinned at the foot of a picked branch (js/penumbra_grouplist.js): its summary's button is in sight already
    var m = document.querySelector('.pnb-gl-merge > .group-content'), d = m.querySelector(':scope > .pnb-gl-ptotal'); if (!d) { d = document.createElement('div'); d.className = 'pnb-gl-ptotal'; d.style.height = '34px'; m.appendChild(d); m.style.scrollPaddingBottom = '34px'; }
    var x = document.createElement('button'); x.type = 'button'; x.textContent = 'Sum'; d.appendChild(x); m.scrollTop = 60; await sleep(80); var at = Math.round(m.scrollTop) + ' ' + Math.round(uhPage().scrollTop), ok = await uhByKey(x);
    rec('UH-still-total', ok && at === Math.round(m.scrollTop) + ' ' + Math.round(uhPage().scrollTop), 'the branch and the page at ' + at + ', then ' + Math.round(m.scrollTop) + ' ' + Math.round(uhPage().scrollTop));
  };
  // a row that is the first of a new group: the reader is taken to it, and it stood under the report's header
  S.textuhmoved = async function () {
    await uhStage(); var gc = document.getElementById('groupedResultsContainer'), box = gc.querySelector('.group-content'), se = uhPage(), b = null;
    box.scrollTop = 600; await sleep(80);
    uhBoxes('#groupedResultsContainer ' + UHB).forEach(function (x) { if (!b && x.getBoundingClientRect().top > box.getBoundingClientRect().top + 120) b = x; });
    se.scrollTop += box.getBoundingClientRect().top - 150; await sleep(200); var rk = b.getAttribute('data-row-key'); clickEl(b);
    var now = function () { return uhBoxes('#groupedResultsContainer ' + UHB).filter(function (x) { return x.getAttribute('data-row-key') === rk; })[0]; }, was = b.closest('.group-wrapper');
    await uhTill(function () { var x = now(); return x && !was.isConnected && x.getAttribute('aria-checked') === 'true'; }, 250); await sleep(400);
    var x = now(), g = x.closest('.group-wrapper').querySelector('.group-header'), c = uhCover(x), d = uhCover(g);
    rec('UH-moved', /Checked/.test(g.textContent) && !/Unchecked/.test(g.textContent) && c.n < 2 && d.n < 2, g.querySelector('.group-name').textContent.trim() + ': its row covered ' + c.n + ' px ' + c.by + ', its name ' + d.n + ' px ' + d.by);
  };

  // ---- rows taller than the view (2026-12-27, tallfocus): the app puts a cell's content into a box it pins, and what it takes along keeps the focus ----
  var UHP = '.pnb-stick-cell';
  // the plain table's scroll box put up by the app itself (which then listens to its scrolling), and in the window
  async function uhFlat() { JR.get('removeContainerization()'); JR.get('applyContainerization()'); uhPage().scrollTop = uhPage().scrollHeight; await uhFrames(2); }
  // its row's cells are pinned (that comes a frame after the scroll, or a moment later where the page scrolled); the table put to where row tr began dy px above it, till f says so
  async function uhPinned(el) { var tr = el.closest('tr'), ok = await uhTill(function () { return tr.querySelector(UHP); }, 100); await uhFrames(1); return ok; }
  async function uhInto(tr, dy, f) { var w = uhWrap(); w.scrollTop += tr.getBoundingClientRect().top - w.getBoundingClientRect().top + dy; await uhTill(f, 100); await uhFrames(1); }
  // From box `from`, n times the key: the next box has the focus, still has it when its row is pinned, was not told that it went, and is in sight. bare: its own cell stays as it was
  async function uhKeeps(id, scope, from, key, n, bare) {
    var b = uhBoxes(scope + ' ' + UHB), d = key === 'ArrowUp' ? -1 : 1, bad = [], left = 0, i, k = 0, gone = function () { left++; }, view = b[0].closest('.pnb-gl-merge > .group-content') || b[0].closest('.group-content') || uhWrap();
    b[from].focus({ preventScroll: true }); b[from].scrollIntoView({ block: 'center' }); await uhPinned(b[from]);
    for (i = 1; i <= n; i++) {
      var was = b[from + d * (i - 1)], w = b[from + d * i]; if (document.activeElement !== was) was.focus({ preventScroll: true });
      w.addEventListener('blur', gone); await uhPress(key); var pin = await uhPinned(w), on = document.activeElement === w, c = uhCover(w); w.removeEventListener('blur', gone);
      if (pin && w.closest('tr').offsetHeight > view.clientHeight) k++;
      if (!on) bad.push(i + ': lost'); else if (c.n > 1) bad.push(i + ': ' + c.n + ' px by ' + c.by); else if (!!w.closest(UHP) === !!bare || !w.matches(':focus-visible')) bad.push(i + ': ' + (w.closest(UHP) ? 'pinned' : 'not pinned') + (w.matches(':focus-visible') ? '' : ', no ring'));
    }
    rec(id, k === n && !bad.length && !left, k + ' of ' + n + ' rows taller than the view of ' + view.clientHeight + ' px and pinned, ' + bad.length + ' wrong' + (bad.length ? ': ' + bad.slice(0, 6).join('; ') : '') + ', told ' + left + ' times that the focus went');
    return b;
  }
  S.textuhkeep = async function () {
    await uhStage(); await uhFlat(); var b = await uhKeeps('UH-keep-down', '#resultsTable', 1, 'ArrowDown', 7); await uhKeeps('UH-keep-up', '#resultsTable', 30, 'ArrowUp', 7);
    // Tab along such rows: from one place to the next, as they stand in the page
    var all = uhBoxes('#resultsTable tbody [tabindex="0"], #resultsTable tbody button:not([tabindex="-1"]), #resultsTable tbody a[href]'), i = all.indexOf(b[14]), n = 0, out = []; b[14].focus({ preventScroll: true }); b[14].scrollIntoView({ block: 'center' }); await uhPinned(b[14]);
    for (var j = 1; j < 9; j++) { await uhPress('Tab'); await uhPinned(all[i + j]); if (document.activeElement === all[i + j]) n++; else out.push(j + ': on ' + document.activeElement.tagName); }
    rec('UH-keep-tab', i >= 0 && n === 8 && all[i + 8].closest('tr') !== b[14].closest('tr'), n + ' of 8 steps' + (out.length ? '; ' + out.slice(0, 4).join(', ') : ''));
  };
  S.textuhstackkeep = async function () {
    await uhStage(); var b = await uhKeeps('UH-keep-stackdown', '#groupedResultsContainer', 1, 'ArrowDown', 7); await uhKeeps('UH-keep-stackup', '#groupedResultsContainer', 30, 'ArrowUp', 7);
    // a box marked by Space is drawn anew, and its cell pinned again a moment later
    var x = b[20], rk = x.getAttribute('data-row-key'), now = function () { return uhBoxes('#groupedResultsContainer ' + UHB).filter(function (e) { return e.getAttribute('data-row-key') === rk; })[0]; };
    x.focus({ preventScroll: true }); x.scrollIntoView({ block: 'center' }); await uhPinned(x); var cs = x.getAttribute('aria-checked'), sp = { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32, text: ' ' };
    await uhCdp([['Input.dispatchKeyEvent', Object.assign({ type: 'keyDown' }, sp)], ['Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32, nativeVirtualKeyCode: 32 }]]);
    await uhTill(function () { var y = now(); return y && y.getAttribute('aria-checked') !== cs && y.closest(UHP); }, 150); await sleep(900); var y = now(), on = document.activeElement === y, pin = !!y.closest(UHP); await uhPress('ArrowDown');
    var z = document.activeElement; rec('UH-keep-mark', on && pin && y.getAttribute('aria-checked') !== cs && z.matches(UHB) && z.closest('tr') === y.closest('tr').nextElementSibling, 'marked ' + (y.getAttribute('aria-checked') !== cs) + ', pinned ' + pin + ', the focus on it ' + on + ', then on ' + (z.getAttribute('data-row-key') || z.tagName));
    // the history of the box the keyboard has reached comes up beside it and stays, as in any other row (histkeys; uhStage hides these cards)
    Array.prototype.forEach.call(document.querySelectorAll('style'), function (s) { if (s.textContent.indexOf('.journal-hist-pop, ') > 0) s.textContent = s.textContent.replace('.journal-hist-pop, ', ''); });
    var card = function () { var p = document.getElementById('pnbToggleHistPop'); return p && uhShown(p) ? p.getBoundingClientRect() : null; }, up = 0, out = [];
    for (var i = 0; i < 3; i++) {
      await uhPress('ArrowDown'); var e = document.activeElement, tall = false; if (e.matches(UHB)) { tall = await uhPinned(e); await uhTill(card, 100); await sleep(500); }
      var q = card(), r = e.getBoundingClientRect(), by = !!q && q.top <= r.bottom && q.bottom >= r.top; if (tall && by && document.activeElement === e) up++; else out.push((q ? (by ? 'a card' : 'a card elsewhere') : 'no card') + ', focus on ' + document.activeElement.tagName);
    }
    rec('UH-keep-card', up === 3, up + ' of 3 boxes with their history beside them' + (out.length ? ': ' + out.join('; ') : ''));
  };
  S.textuhlistkeep = async function () { await uhStage(); await uhPick(/Exempt/); await uhKeeps('UH-keep-list', '#groupedResultsContainer', 0, 'ArrowDown', 7); };
  // a field in a cell (a report's own): not touched while somebody is in it, pinned once they have gone on; and a button that was added beside the pinned box
  S.textuhkeepfield = async function () {
    await uhStage(); await uhFlat(); var b = uhBoxes('#resultsTable ' + UHB), ks = { INPUT: '<input type="text" class="uhf">', TEXTAREA: '<textarea class="uhf"></textarea>', SELECT: '<select class="uhf"><option>a</option><option>b</option></select>', DIV: '<div class="uhf" contenteditable="true"></div>' }, r = 3, k, bad = [], late = [];
    var cell = function (tr) { return Array.prototype.filter.call(tr.cells, function (x) { return uhShown(x) && !/^__/.test(x.getAttribute('data-column') || '') && x.className.indexOf('row-number') < 0; })[1]; };
    var words = function (f) { return f.isContentEditable ? f.textContent : f.value; };
    for (k in ks) {
      var tr = b[r].closest('tr'), td = cell(tr), f; r += 3; td.innerHTML = 'Before ' + ks[k] + ' after'; f = td.querySelector('.uhf'); f.focus({ preventScroll: true }); if (k !== 'SELECT') await uhCdp([['Input.insertText', { text: 'abc' }]]);
      await uhInto(tr, 200, function () { return tr.querySelector(UHP); }); var pin = tr.querySelectorAll(UHP).length, own = f.parentNode === td, on = document.activeElement === f; if (k !== 'SELECT') await uhCdp([['Input.insertText', { text: 'def' }]]);
      if (!on || !own || pin < 3 || (k !== 'SELECT' && words(f) !== 'abcdef')) bad.push(k + ': focus ' + on + ', left where it was ' + own + ', "' + words(f) + '", ' + pin + ' others pinned');
      b[r + 1].focus({ preventScroll: true }); await uhInto(tr, 260, function () { return f.closest(UHP); }); if (!f.closest(UHP) || td.childNodes.length !== 1 || !/^Before/.test(td.textContent) || !/after$/.test(td.textContent)) late.push(k);
    }
    rec('UH-keep-field', !bad.length, bad.length + ' of 4 kinds wrong' + (bad.length ? ': ' + bad.join('; ') : '')); rec('UH-keep-fieldlater', !late.length, 'not pinned after the focus went on: ' + (late.join(', ') || 'none'));
    var out = []; for (k = 0; k < 2; k++) {
      tr = b[20 + 3 * k].closest('tr'); td = cell(tr); b[0].focus({ preventScroll: true }); await uhInto(tr, 200, function () { return td.querySelector(UHP); }); var d = td.querySelector(UHP), one = document.createElement('button'), two = document.createElement('button'), at = [one, two][k]; one.type = two.type = 'button'; one.textContent = 'one'; two.textContent = 'two'; td.insertBefore(one, d); td.appendChild(two);
      at.focus({ preventScroll: true }); await uhInto(tr, 240, function () { return td.childNodes.length === 1; }); var kids = d ? d.childNodes : []; if (!d || document.activeElement !== at || td.childNodes.length !== 1 || kids[0] !== one || kids[kids.length - 1] !== two) out.push(at.textContent + ': focus on ' + document.activeElement.tagName + ', ' + td.childNodes.length + ' in the cell');
    }
    // somebody is in a field inside the pinned box: what was added beside it is taken in all the same
    tr = b[26].closest('tr'); td = cell(tr); b[0].focus({ preventScroll: true }); await uhInto(tr, 200, function () { return td.querySelector(UHP); }); d = td.querySelector(UHP); f = document.createElement('input'); one = document.createElement('button'); one.type = 'button'; if (d) d.appendChild(f); td.appendChild(one); f.focus({ preventScroll: true }); await uhInto(tr, 240, function () { return td.childNodes.length === 1; });
    if (!d || document.activeElement !== f || one.parentNode !== d || td.childNodes.length !== 1) out.push('in it: focus on ' + document.activeElement.tagName + ', ' + td.childNodes.length + ' in the cell');
    rec('UH-keep-beside', !out.length, out.length + ' of 3 wrong' + (out.length ? ': ' + out.join('; ') : ''));
  };
  // a browser that cannot move a thing with its focus on it (Element.moveBefore): the cell with the focus stays as it was, its row's others are pinned; it is too once the focus has gone on
  S.textuhkeepold = async function () {
    delete Element.prototype.moveBefore; await uhStage(); await uhFlat(); var b = await uhKeeps('UH-keep-old', '#resultsTable', 1, 'ArrowDown', 7, true), f = b[8].closest('tr'); await uhPress('ArrowDown'); await uhInto(f, 200, function () { return b[8].closest(UHP); });
    rec('UH-keep-oldlater', typeof document.body.moveBefore === 'undefined' && document.activeElement === b[9] && !!b[8].closest(UHP), 'the cell the focus has left: ' + (b[8].closest(UHP) ? 'pinned' : 'not pinned'));
    var g = b[14].closest('tr'), td = Array.prototype.filter.call(g.cells, uhShown).pop(); td.setAttribute('tabindex', '-1'); td.focus({ preventScroll: true }); await uhInto(g, 200, function () { return td.querySelector(UHP); });
    rec('UH-keep-oldcell', document.activeElement === td && !!td.querySelector(UHP), 'a cell that has the focus itself: its content ' + (td.querySelector(UHP) ? 'pinned' : 'not pinned'));
  };

  // ---- cards ----
  async function uhCards(board) {
    await uhStage(); var C = window.Penumbra.cards, X = '__JOURNAL_FIELD__nextstep', host = document.getElementById('pnbCardsHost');
    C.setReport({ title: 'PROTOCOL NO.', pill: X.toUpperCase(), fields: [X.toUpperCase(), 'PROTOCOL TYPE', 'TITLE'] }); C.set('cards');
    await uhTill(function () { return !host.hidden && host.querySelector('.pnb-card'); }, 300); await sleep(400);
    return Array.prototype.slice.call((board ? host.querySelector('.pnb-cards-grid') : host).querySelectorAll('.pnb-card'));
  }
  S.textcardsuhflat = async function () {
    var c = await uhCards(), last = c[c.length - 1], out = [], n = 0, N = c.length - 1, ks = [['ArrowLeft', 5, 4], ['ArrowRight', 5, 6], ['Home', 5, 0], ['End', 5, N]], v;
    await uhWalk('UH-cards-up', last, 'ArrowUp', 0, 14, '#pnbCardsHost'); await uhWalk('UH-cards-boxes', uhBoxes('#pnbCardsHost ' + UHT)[45], 'ArrowUp', 0, 24, '#pnbCardsHost');
    // the other keys that go from card to card, to one that stands half under the report's header
    document.body.style.paddingBottom = '900px'; await uhFrames(1);
    for (var i = 0; i < ks.length; i++) {
      c[ks[i][1]].focus({ preventScroll: true }); await uhFrames(1); uhPage().scrollTop += c[ks[i][2]].getBoundingClientRect().top - 120; await uhFrames(2); v = uhCover(c[ks[i][2]]).n;
      await uhPress(ks[i][0]); if (v < 50 || document.activeElement !== c[ks[i][2]] || uhCover(c[ks[i][2]]).n > 1) n++; out.push(ks[i][0] + ' ' + v + ' px, then ' + uhCover(c[ks[i][2]]).n);
    }
    rec('UH-cards-ends', !n, 'covered: ' + out.join(', '));
    // a card taller than the window: its beginning
    var d = c[Math.floor(c.length / 2)]; d.style.minHeight = '1500px'; await sleep(300); uhPage().scrollTop += d.getBoundingClientRect().top - 500; await sleep(150); var was = Math.round(d.getBoundingClientRect().top) - 203; await uhByKey(d); v = Math.round(d.getBoundingClientRect().top) - 203;
    rec('UH-cards-tall', was > 200 && v >= 0 && v < 30, 'a card of ' + d.offsetHeight + ' px began ' + was + ' px under the controls bar, then ' + v);
  };
  S.textcardsuhstack = async function () {
    var c = await uhCards(); await uhWalk('UH-cardbands-up', c[c.length - 1], 'ArrowUp', 0, 14, '#pnbCardsHost'); await uhWalk('UH-cardbands-boxes', uhBoxes('#pnbCardsHost ' + UHT)[45], 'ArrowUp', 0, 24, '#pnbCardsHost');
  };
  // a Board: a lane's cards by the arrows; the page has room to move, and stays
  S.textcardsuhboard = async function () {
    var c = await uhCards(true), se = uhPage(); document.body.style.paddingBottom = '700px'; await sleep(100); var g = c[0].parentElement; se.scrollTop += g.getBoundingClientRect().bottom - (window.innerHeight - 30) + 6; await sleep(150);
    var at = Math.round(se.scrollTop), out = [], bad = 0, i; c[0].focus({ preventScroll: true });
    for (i = 0; i < 5; i++) { await uhPress('ArrowDown'); out.push(Math.round(se.scrollTop)); if (uhCover(document.activeElement).n > 6) bad++; }
    for (i = 0; i < 5; i++) { await uhPress('ArrowUp'); out.push(Math.round(se.scrollTop)); if (uhCover(document.activeElement).n > 6) bad++; }
    var lane = c[0].closest('.pnb-cards-grid'); lane.setAttribute('tabindex', '-1'); lane.scrollTop = 130; await sleep(60); var la = Math.round(lane.scrollTop), ok = await uhByKey(lane);
    rec('UH-still-lane', ok && la > 50 && Math.round(lane.scrollTop) === la, 'the lane at ' + la + ', then ' + Math.round(lane.scrollTop)); c[0].focus({ preventScroll: true });
    rec('UH-board', !bad && document.activeElement === c[0] && out.every(function (x) { return Math.abs(x - at) < 3; }), bad + ' covered, the page at ' + at + ', then ' + out.join(' '));
  };
