//FIXTURE-BEGIN
    // cards probes (ntsweep). Names: text... has the text column "Next step"; ...grp... is grouped by it, ...grpnest... under
    // PROTOCOL TYPE, ...sum... by the pick list with Count of Next step; board / list: the grouping's layout; hl: a highlight rule
    var LONG = 'Ask the department for the signed subcontract, then send the budget to the sponsor and wait for the reply before the end of the month';
    window.__LONG = LONG;
    if (/grp/.test(S) && /^text/.test(S)) { st.groupBy = 'Next step'; st.visibleColumns = [1, 0, 2, 3, 4]; }
    if (/grp/.test(S) && /^cards/.test(S)) { st.groupBy = 'Progress'; st.visibleColumns = [1, 0, 2, 3, 4]; }
    if (/grp/.test(S) && /^date/.test(S)) { st.groupBy = 'Due'; st.visibleColumns = [1, 0, 2, 3, 4]; }
    if (/nest/.test(S)) { st.groupBy = 'PROTOCOL TYPE,Next step'; st.visibleColumns = [1, 0, 2, 3, 4]; }
    if (/sum/.test(S)) { st.groupBy = 'Progress'; st.groupAgg = { column: 'Next step', type: 'count' }; }
    if (/tick/.test(S)) st.groupBy = 'Reviewed';
    if (/board/.test(S)) st.groupLayout = 'board';
    if (/list/.test(S)) st.groupLayout = 'list';
    if (/^lookup.*wrap/.test(S)) window.__J.fields.reviewer[K(2)] = { v: '001234\u001f' + LONG, by: 'lee', at: '2026-12-18 09:00:00' };
    else if (/wrap|pdf/.test(S)) window.__J.fields.nextstep[K(2)] = { v: LONG, by: 'lee', at: '2026-12-18 09:00:00' };
    if (/hl/.test(S)) {
      st.columnHighlights = { '__JOURNAL_FIELD__NEXTSTEP': [
        { id: 'r1', w: 'NEXT STEP != empty', css: 'background-color: var(--pnb-hl-red, #fbd9d6); color: var(--accent-danger, #c62828)', row: false },
        { id: 'r2', w: 'NEXT STEP = empty', css: 'background-color: var(--pnb-hl-blue, #d6e5fa)', row: false }],
        '__JOURNAL_FIELD__STATUS': [{ id: 'r3', w: 'PROGRESS != empty', css: 'background-color: var(--pnb-hl-green, #d3eedb)', row: false }],
        '__JOURNAL_FIELD__DUE': [{ id: 'r4', w: 'DUE != empty', css: 'background-color: var(--pnb-hl-amber, #fbe8a6)', row: false }, { id: 'r5', w: 'DUE = empty', css: 'background-color: var(--pnb-hl-blue, #d6e5fa)', row: false }],
        '__JOURNAL_FIELD__REVIEWER': [{ id: 'r6', w: 'REVIEWER != empty', css: 'background-color: var(--pnb-hl-amber, #fbe8a6)', row: false }, { id: 'r7', w: 'REVIEWER = empty', css: 'background-color: var(--pnb-hl-blue, #d6e5fa)', row: false }] };
    }
    // a lane with more cards than a lane draws: 230 rows of one text, 24 rows after them without one, two more groups open
    if (/big/.test(S)) {
      for (var b_ = 37; b_ <= 290; b_++) {
        rows.push({ 'PROTOCOL NO.': String(30000 + b_), 'PROTOCOL TYPE': 'Exempt', 'TITLE': 'Extra study ' + b_, 'APPROVAL DATE': '3/' + (1 + b_ % 27) + '/2026', 'STATUS': 'Approved', 'AMOUNT': '$' + (1000 + b_) + '.00' });
        if (b_ <= 266) window.__J.fields.nextstep[K(b_ - 1)] = { v: 'Call the PI', by: 'lee', at: '2026-12-18 09:00:00' };
      }
      window.__J.fields.nextstep[K(1)] = { v: 'Another step', by: 'lee', at: '2026-12-18 09:00:00' };
    }
    // multi: every row stands in two groups, its own type and "Shared" (a grouping split at ";"); the values again under the new keys
    if (/multi/.test(S)) {
      rows.forEach(function (r) { r['PROTOCOL TYPE'] = r['PROTOCOL TYPE'] + '; Shared'; });
      window.__J.fields.nextstep = {};
      window.__J.fields.nextstep[K(2)] = { v: 'Call the PI', by: 'lee', at: '2026-12-18 09:00:00' };
      window.__J.fields.nextstep[K(22)] = { v: 'Call the PI', by: 'kim', at: '2026-12-18 09:30:00' };
      st.groupBy = 'PROTOCOL TYPE:dsemi,Next step'; st.visibleColumns = [1, 0, 2, 3, 4];
    }
    // colpill: ordinary columns with long and short values, for a card's title and pill (setaside)
    if (/colpill/.test(S)) { rows[2]['TITLE'] = LONG; rows[2]['STATUS'] = 'Approved'; rows[3]['TITLE'] = 'Supercalifragilisticexpialidocious_and_' + new Array(12).join('unbroken'); }
//FIXTURE-END
  window.__R = R;   // (for the harness, when a scenario runs out of time)
  var XS = '__JOURNAL_FIELD__nextstep', PSC = '__JOURNAL_FIELD__status';
  async function cdp(list) { window.__CDPREQ = list; await until(function () { return !window.__CDPREQ; }, 8000); await sleep(60); }
  async function view(w, h) { await cdp([['Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }]]); await sleep(150); }
  async function realKey(key, code, vk, text, mods) {
    var o = { key: key, code: code || key, windowsVirtualKeyCode: vk || 0, modifiers: mods || 0 };
    var d = Object.assign({ type: text ? 'keyDown' : 'rawKeyDown' }, o); if (text) d.text = text;
    await cdp([['Input.dispatchKeyEvent', d], ['Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, o)]]);
  }
  async function kEnter() { await realKey('Enter', 'Enter', 13, '\r'); }
  async function kTab(back) { await realKey('Tab', 'Tab', 9, '', back ? 8 : 0); }
  async function kDown() { await realKey('ArrowDown', 'ArrowDown', 40, ''); }
  async function realText(t) { await cdp([['Input.insertText', { text: t }]]); }
  async function realClick(el) {
    var r = el.getBoundingClientRect(), x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2);
    await cdp([['Input.dispatchMouseEvent', { type: 'mouseMoved', x: x, y: y }], ['Input.dispatchMouseEvent', { type: 'mousePressed', x: x, y: y, button: 'left', clickCount: 1 }], ['Input.dispatchMouseEvent', { type: 'mouseReleased', x: x, y: y, button: 'left', clickCount: 1 }]]);
  }
  async function shot(name) { if (!document.querySelector('#pnbCardDetails:not([hidden])') && hostC() && hostC().getBoundingClientRect().top > 200) { hostC().scrollIntoView(); await sleep(150); } return cdp([['shot', name]]); }
  async function tap(el) {
    var r = el.getBoundingClientRect(), pt = { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    await cdp([['Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] }], ['Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }]]);
  }
  async function swipe(el, dy) {   // a finger moved up by dy over el, in steps
    var r = el.getBoundingClientRect(), x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height * 0.75), l = [['Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x, y: y }] }]];
    for (var i = 1; i <= 10; i++) l.push(['Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x, y: Math.round(y - dy * i / 10) }] }]);
    l.push(['Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }]);
    await cdp(l); await sleep(500);
  }
  function histShown() { var h = document.getElementById('pnbFieldHistPop'); return !!h && getComputedStyle(h).display !== 'none' && h.getClientRects().length > 0; }
  function sc() { return document.scrollingElement; }
  function hostC() { return document.getElementById('pnbCardsHost'); }
  function allCards() { return Array.prototype.slice.call(hostC().querySelectorAll('.pnb-card')); }
  function cardOfRow(i) { return hostC() ? hostC().querySelector('.pnb-card[data-row="' + i + '"]') : null; }
  function wOf(name) { var ws = document.querySelectorAll('#groupedResultsContainer .group-wrapper'); for (var i = 0; i < ws.length; i++) { var n = ws[i].querySelector(':scope > .group-header .group-name'); if (n && n.textContent.trim() === name) return ws[i]; } return null; }
  async function openBand(name) { var w = wOf(name); if (w && !w.classList.contains('open')) { clickEl(w.querySelector(':scope > .group-header')); await until(function () { return w.classList.contains('open'); }, 1000); await sleep(450); } return w; }
  function laneOf(name) { var ls = hostC().querySelectorAll('.pnb-cards-lane'); for (var i = 0; i < ls.length; i++) { var n = ls[i].querySelector('.pnb-cards-grpname'); if (n && n.textContent.trim() === name) return ls[i]; } return null; }
  function desc(el) { if (!el) return 'null'; var c = el.closest && el.closest('.pnb-card'); return el.tagName + '.' + String(el.className).slice(0, 40) + (c ? ' row ' + c.getAttribute('data-row') : '') + (el.isConnected ? '' : ' GONE'); }
  function top_(el) { return el ? Math.round(el.getBoundingClientRect().top) : null; }
  function pathsNow() { return Array.prototype.map.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper'), function (w) { return w.getAttribute('data-group-path') + (w.classList.contains('open') ? '*' : ''); }).join(' | '); }
  // the harness's own page parts under and over the cards out of the way: the page is the cards, as in the app
  function tidy() {
    // the harness gives the table's box a height of its own; in the app it is as tall as its table, and the cards take its place
    var rw = document.getElementById('results-wrapper'); if (rw) { rw.style.height = 'auto'; rw.style.width = 'auto'; }
    // (the harness's link notes stand over the boxes' buttons: not what is tried here)
    if (!document.getElementById('noToasts')) { var ns = document.createElement('style'); ns.id = 'noToasts'; ns.textContent = '#action_overlay .pnb-toast-card { display: none !important; }'; document.head.appendChild(ns); }
    var keep = ['pnbCardsHost', 'groupedResultsContainer', 'table-view-container', 'pnbStatusBar', 'action_overlay', 'tableSearchContainer', 'pivot-output-container', 'pnbCardDetails', 'resultsHeader', 'resultCount'];
    Array.prototype.forEach.call(document.body.children, function (c) {
      if (/^(SCRIPT|STYLE|LINK)$/.test(c.tagName) || keep.indexOf(c.id) >= 0 || c.contains(hostC())) return;
      if (c.id === 'paginatorContainer') { c.style.position = 'absolute'; return; }
      if (getComputedStyle(c).position !== 'fixed' && c.offsetHeight > 0) c.style.display = 'none';
    });
  }
  async function goCards(cfg, size) {
    var C = window.Penumbra.cards;
    C.setReport(cfg);
    C.set('cards');
    if (size) C.setSize(size);
    await until(function () { return hostC() && !hostC().hidden && (allCards().length || hostC().querySelector('.group-wrapper, .pnb-cards-lane')); }, 6000);
    tidy();
    await sleep(500);
  }
  async function bandsUp() { await until(function () { return document.querySelectorAll('#groupedResultsContainer .group-wrapper').length >= 3; }, 8000); await sleep(300); }
  function fieldBtn(card, key) { return card ? card.querySelector('.journal-field-cell[data-toggle-key="' + key + '"]') : null; }
  function watchScroll(el, log) { var f = function () { log.push(Math.round(performance.now() - log.t0) + ':' + Math.round(el.scrollTop)); }; el.addEventListener('scroll', f, true); return function () { el.removeEventListener('scroll', f, true); }; }
  // a card in view of the band / lane, whose Next step is empty
  function visCard(root, key, lo, hi) { var cs = root.querySelectorAll('.pnb-card'); for (var i = 0; i < cs.length; i++) { var r = cs[i].getBoundingClientRect(), b = fieldBtn(cs[i], key); if (r.top >= lo && r.bottom <= hi && b && b.classList.contains('is-empty')) return cs[i]; } return null; }
  var CFG = { title: 'PROTOCOL NO.', pill: XS.toUpperCase(), fields: [XS.toUpperCase(), 'PROTOCOL TYPE', 'TITLE'] };
  function act() { return document.activeElement; }
  function rowAt(el) { var c = el && el.closest && el.closest('#pnbCardsHost .pnb-card'); return c ? +c.getAttribute('data-row') : null; }
  function said() { var l = document.querySelectorAll('[role="status"][aria-live="polite"].sr-only'), o = []; Array.prototype.forEach.call(l, function (x) { if (x.textContent.trim()) o.push(x.textContent.trim()); }); return o.join(' / '); }
  function boxIn() { return document.getElementById('pnbTextBoxIn'); }
  async function kbText(btn, txt) { btn.focus({ preventScroll: true }); await sleep(60); await kEnter(); await until(boxIn, 3000); await sleep(120); await realText(txt); await sleep(60); await kEnter(); await sleep(60); }
  async function msText(btn, txt) { await realClick(btn); await until(boxIn, 3000); await sleep(120); await realText(txt); await sleep(60); await realClick(document.querySelector('#pnbTextBox .pnb-textbox-save')); await sleep(60); }
  // a value the reader set moves its row 800 ms later: the group's name for that row, then the redraws and the spoken line's own wait
  function grpName(i) { var trs = document.querySelectorAll('#groupedResultsContainer tr[data-row-index="' + i + '"]'), w = trs.length ? trs[trs.length - 1].closest('.group-wrapper') : null, n = w && w.querySelector(':scope > .group-header .group-name'); return n ? n.textContent.trim() : null; }
  async function movedTo(i, name) { var ok = await until(function () { return grpName(i) === name; }, 4000); await sleep(700); return ok; }
  function flash(el, cls) { return !!el && el.classList.contains(cls || 'journal-row-flash'); }
  function inView(el, box) { if (!el) return false; var r = el.getBoundingClientRect(), t = 0, b = window.innerHeight; if (box) { var br = box.getBoundingClientRect(); t = Math.max(t, br.top); b = Math.min(b, br.bottom); } return r.top >= t - 2 && r.bottom <= b + 2 && r.height > 0; }
  function headOfBand(w) { return w ? w.querySelector(':scope > .group-header') : null; }
  function setServer(i, v) { var m = window.__J.fields.nextstep; if (v) m[keyOf(i)] = { v: v, by: 'kim', at: '2026-12-23 09:00:00' }; else delete m[keyOf(i)]; }

  // layouts-2, layouts-3, layouts-4 on Stacked
  S.textcardsgrpstack = async function () {
    var C = window.Penumbra.cards;
    await bandsUp(); await view(1200, 640); await goCards(CFG);
    await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300);
    // someone else's change first: nothing of the reader's
    sc().scrollTop = 700; await sleep(150);
    var ref = visCard(hostC(), 'nextstep', 150, 640), rrow = rowAt(ref), rt = top_(ref), st0 = sc().scrollTop, far = 34;
    setServer(far, 'Call the PI');
    await quietReload(function () { return grpName(far) === 'Call the PI'; });
    await movedTo(far, 'Call the PI');
    var grew = cardOfRow(far) ? 1 : 0;
    rec('ST-quiet-place', st0 > 300 && sc().scrollTop > 300 && Math.abs(top_(cardOfRow(rrow)) - rt) <= 3 + (grew ? 400 : 0), 'page ' + st0 + ' -> ' + sc().scrollTop + ', card ' + rrow + ' top ' + rt + ' -> ' + top_(cardOfRow(rrow)));
    rec('ST-quiet-silent', !/Moved/.test(said()) && !hostC().querySelector('.pnb-card.journal-row-flash'), said());
    // the mouse, a group that is there: the card before stays where it was
    sc().scrollTop = 700; await sleep(150);
    var card = visCard(hostC(), 'nextstep', 200, 640), row = rowAt(card), prow = rowAt(card.previousElementSibling), pt = top_(card.previousElementSibling);
    st0 = sc().scrollTop;
    await msText(fieldBtn(card, 'nextstep'), 'Call the PI');
    var ok = await movedTo(row, 'Call the PI');
    rec('ST-ms-place', ok && Math.abs(top_(cardOfRow(prow)) - pt) <= 3, 'moved ' + ok + ' page ' + st0 + ' -> ' + sc().scrollTop + ', card before ' + prow + ' top ' + pt + ' -> ' + top_(cardOfRow(prow)));
    rec('ST-ms-say', said() === 'Moved to Call the PI', said());
    // the mouse, a new group: it opens and shows the card
    sc().scrollTop = 700; await sleep(2400);
    card = visCard(hostC(), 'nextstep', 200, 640); row = rowAt(card);
    await msText(fieldBtn(card, 'nextstep'), 'Zebra crossing');
    ok = await movedTo(row, 'Zebra crossing');
    var w = wOf('Zebra crossing'), mc = cardOfRow(row);
    rec('ST-new-open', ok && w && w.classList.contains('open') && inView(mc) && inView(headOfBand(w)), 'moved ' + ok + ' ' + pathsNow() + ' card ' + desc(mc) + ' top ' + top_(mc) + ' head ' + top_(headOfBand(w)));
    rec('ST-new-lit', flash(mc) && flash(headOfBand(w), 'journal-band-flash'), 'card ' + (mc ? mc.className : 'none') + ' head ' + (w ? headOfBand(w).className : 'none'));
    rec('ST-new-say', said() === 'Moved to Zebra crossing', said());
    await shot('st_new');
    // the keyboard: the focus stays with the card's own button, in view
    sc().scrollTop = 700; await sleep(2400);
    rec('ST-lit-ends', !hostC().querySelector('.journal-row-flash, .journal-band-flash'), hostC().querySelectorAll('.journal-row-flash, .journal-band-flash').length + ' still lit');
    card = visCard(hostC(), 'nextstep', 200, 640); row = rowAt(card);
    await kbText(fieldBtn(card, 'nextstep'), 'Call the PI');
    ok = await movedTo(row, 'Call the PI');
    rec('ST-kb-focus', ok && rowAt(act()) === row && act() === fieldBtn(cardOfRow(row), 'nextstep'), 'moved ' + ok + ' row ' + row + ' focus ' + desc(act()));
    rec('ST-kb-view', inView(cardOfRow(row)) && act().matches(':focus-visible'), 'top ' + top_(cardOfRow(row)) + ' visible ring ' + act().matches(':focus-visible'));
    rec('ST-kb-say', said() === 'Moved to Call the PI', said());
    // a closed group that is there: the focus on its heading
    var cw = wOf('Call the PI'); clickEl(headOfBand(cw)); await until(function () { return !cw.classList.contains('open'); }, 1500); await sleep(500);
    sc().scrollTop = 500; await sleep(150);
    card = visCard(hostC(), 'nextstep', 200, 640); row = rowAt(card);
    await kbText(fieldBtn(card, 'nextstep'), 'Call the PI');
    ok = await movedTo(row, 'Call the PI');
    cw = wOf('Call the PI');
    rec('ST-closed', ok && !cw.classList.contains('open') && act() === cw.querySelector(':scope > .group-header .group-name') && inView(headOfBand(cw)) && said() === 'Moved to Call the PI', 'moved ' + ok + ' focus ' + desc(act()) + ' ' + act().textContent.slice(0, 40) + ' said ' + said());
    rec('ST-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
  };
  // a mouse's and a finger's reader on Stacked: the page stays where they are working, no history card opens by itself
  S.textcardsgrpstackptr = async function () {
    await bandsUp(); await view(1200, 640); await goCards(CFG);
    await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300);
    sc().scrollTop = 900; await sleep(150);
    var card = visCard(hostC(), 'nextstep', 200, 640), row = rowAt(card), prow = rowAt(card.previousElementSibling), pt = top_(card.previousElementSibling), st0 = sc().scrollTop;
    // clicked, typed, Enter
    await realClick(fieldBtn(card, 'nextstep')); await until(boxIn, 3000); await sleep(120); await realText('Call the PI'); await sleep(60); await kEnter();
    var ok = await movedTo(row, 'Call the PI');
    rec('SP-enter-place', ok && Math.abs(top_(cardOfRow(prow)) - pt) <= 3 && !inView(cardOfRow(row)), 'moved ' + ok + ' page ' + st0 + ' -> ' + sc().scrollTop + ', card before top ' + pt + ' -> ' + top_(cardOfRow(prow)) + ', the moved one at ' + top_(cardOfRow(row)));
    var hov = document.querySelector('#pnbCardsHost .journal-field-cell:hover');   // (the mouse rests where the card was: the one that took its place shows its history, as in the table)
    rec('SP-enter-focus', act() === cardOfRow(row) && (!histShown() || (!!hov && rowAt(hov) !== row)), desc(act()) + (histShown() ? ' history card open' : '') + ', under the mouse row ' + rowAt(hov));
    // a finger (the mouse out of the way: a card sliding under it would show its history)
    await cdp([['Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 }]]); await sleep(500);
    await cdp([['Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 }]]);
    sc().scrollTop = 600; await sleep(200);
    card = visCard(hostC(), 'nextstep', 200, 640); row = rowAt(card); prow = rowAt(card.previousElementSibling); pt = top_(card.previousElementSibling); st0 = sc().scrollTop;
    await tap(fieldBtn(card, 'nextstep')); await until(boxIn, 3000); await sleep(150);
    var open = !!boxIn(); await realText('Call the PI'); await sleep(60); await tap(document.querySelector('#pnbTextBox .pnb-textbox-save'));
    ok = await movedTo(row, 'Call the PI');
    rec('SP-tap', open && ok && !boxIn() && Math.abs(top_(cardOfRow(prow)) - pt) <= 3 && !histShown(), 'box ' + open + ' moved ' + ok + ' page ' + st0 + ' -> ' + sc().scrollTop + ', card before top ' + pt + ' -> ' + top_(cardOfRow(prow)) + (histShown() ? ' history card open' : '') + ', focus ' + desc(act()) + ', under the pointer row ' + rowAt(document.querySelector('#pnbCardsHost .journal-field-cell:hover')));
    rec('SP-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
  };
  // the same on a Board: a finger edits, scrolls a lane and slides the board; a mouse drags over a card's text
  S.textcardsgrpboardptr = async function () {
    await bandsUp(); await view(700, 640); await goCards(CFG);
    await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300);
    function grid(n) { return laneOf(n).querySelector('.pnb-cards-grid'); }
    var bd = function () { return hostC().querySelector('.pnb-cards-board'); };
    await cdp([['Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 }]]);
    bd().scrollLeft = 9999; await sleep(200);
    var g0 = grid('[Blank]').scrollTop; await swipe(grid('[Blank]'), 160); var g1 = grid('[Blank]').scrollTop;
    rec('BP-swipe', g1 > g0 + 80 && !boxIn() && !document.querySelector('#pnbCardDetails:not([hidden])'), 'lane ' + g0 + ' -> ' + g1);
    var gr = grid('[Blank]').getBoundingClientRect(), card = visCard(grid('[Blank]'), 'nextstep', gr.top + 10, gr.bottom), row = rowAt(card), bl = bd().scrollLeft, prow = rowAt(card.previousElementSibling), pt = top_(card.previousElementSibling);
    await tap(fieldBtn(card, 'nextstep')); await until(boxIn, 3000); await sleep(150);
    var open = !!boxIn(); await realText('Call the PI'); await sleep(60); await tap(document.querySelector('#pnbTextBox .pnb-textbox-save'));
    var ok = await movedTo(row, 'Call the PI');
    rec('BP-tap', open && ok && !boxIn() && Math.abs(bd().scrollLeft - Math.min(bl, bd().scrollWidth - bd().clientWidth)) <= 1 && Math.abs(top_(cardOfRow(prow)) - pt) <= 3 && !histShown() && said() === 'Moved to Call the PI', 'box ' + open + ' moved ' + ok + ' board ' + bl + ' -> ' + bd().scrollLeft + ' of ' + (bd().scrollWidth - bd().clientWidth) + ' card before top ' + pt + ' -> ' + top_(cardOfRow(prow)) + (histShown() ? ' history card open' : '') + ' said ' + said());
    rec('BP-focus', act() === cardOfRow(row), desc(act()));
    rec('BP-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
  };
  // the same on a nested grouping: a new inner band in an open outer one
  S.textcardsgrpnest = async function () {
    await bandsUp(); await view(1200, 640); await goCards(CFG);
    await openBand('Exempt');
    var ow = wOf('Exempt'), inner = Array.prototype.filter.call(ow.querySelectorAll('.group-wrapper'), function (w) { return w.querySelector('.group-name').textContent.trim() === '[Blank]'; })[0];
    if (inner && !inner.classList.contains('open')) { clickEl(headOfBand(inner)); await sleep(600); }
    var card = visCard(inner, 'nextstep', 100, 3000); card.scrollIntoView({ block: 'center' }); await sleep(200);
    var row = rowAt(card);
    await kbText(fieldBtn(card, 'nextstep'), 'Zebra crossing');
    var ok = await movedTo(row, 'Zebra crossing'), w = cardOfRow(row) ? cardOfRow(row).closest('.group-wrapper') : null;
    rec('NE-new', ok && !!w && w.getAttribute('data-group-path') === 'Exempt|||Zebra crossing' && w.classList.contains('open') && inView(cardOfRow(row)), 'moved ' + ok + ' ' + pathsNow() + ' top ' + top_(cardOfRow(row)));
    rec('NE-focus', act() === fieldBtn(cardOfRow(row), 'nextstep') && !!act(), desc(act()));
    rec('NE-say', said() === 'Moved to Zebra crossing', said());
  };
  // layouts-2 and layouts-4 in the List's own scrolling box
  S.textcardsgrplist = async function () {
    var GL = window.Penumbra.groupList;
    await bandsUp(); await view(1200, 640); await goCards(CFG);
    GL.select('[Blank]'); await sleep(600);
    function box() { return document.querySelector('.group-wrapper.pnb-gl-sel > .group-content'); }
    function vis(lo) { var br = box().getBoundingClientRect(); return visCard(box(), 'nextstep', br.top + (lo || 5), br.bottom + 400); }
    box().scrollTop = 420; await sleep(150);
    var b0 = box().scrollTop, ref = vis(), rrow = rowAt(ref), rt = top_(ref);
    setServer(34, 'Call the PI');
    await quietReload(function () { return grpName(34) === 'Call the PI'; });
    await movedTo(34, 'Call the PI');
    rec('LI-quiet-place', b0 > 300 && Math.abs(top_(cardOfRow(rrow)) - rt) <= 3, 'box ' + b0 + ' -> ' + box().scrollTop + ', card top ' + rt + ' -> ' + top_(cardOfRow(rrow)));
    box().scrollTop = 420; await sleep(150);
    var card = vis(60), row = rowAt(card), prow = rowAt(card.previousElementSibling), pt = top_(card.previousElementSibling), ps = sc().scrollTop;
    b0 = box().scrollTop;
    await msText(fieldBtn(card, 'nextstep'), 'Call the PI');
    var ok = await movedTo(row, 'Call the PI');
    rec('LI-ms-place', ok && Math.abs(top_(cardOfRow(prow)) - pt) <= 3 && sc().scrollTop === ps, 'moved ' + ok + ' box ' + b0 + ' -> ' + box().scrollTop + ', card before top ' + pt + ' -> ' + top_(cardOfRow(prow)) + ', page ' + ps + ' -> ' + sc().scrollTop);
    rec('LI-say', said() === 'Moved to Call the PI', said());
    // a group no value had before, with the picked one left as it is
    box().scrollTop = 420; await sleep(150);
    card = vis(60); row = rowAt(card); prow = rowAt(card.previousElementSibling); pt = top_(card.previousElementSibling); b0 = box().scrollTop;
    await msText(fieldBtn(card, 'nextstep'), 'Zebra crossing');
    ok = await movedTo(row, 'Zebra crossing');
    rec('LI-new-place', ok && GL.state().selPath === '[Blank]' && Math.abs(top_(cardOfRow(prow)) - pt) <= 3, 'moved ' + ok + ' picked ' + GL.state().selPath + ' box ' + b0 + ' -> ' + box().scrollTop + ', card before top ' + pt + ' -> ' + top_(cardOfRow(prow)));
    // the keyboard: on the card now in that place
    box().scrollTop = 420; await sleep(150);
    card = vis(60); row = rowAt(card); var at = Array.prototype.indexOf.call(card.parentNode.children, card);
    await kbText(fieldBtn(card, 'nextstep'), 'Call the PI');
    ok = await movedTo(row, 'Call the PI');
    var fc = act().closest ? act().closest('.pnb-card') : null;
    rec('LI-kb-focus', ok && !!fc && Array.prototype.indexOf.call(fc.parentNode.children, fc) === at && inView(fc, box()), 'moved ' + ok + ' place ' + at + ' focus ' + desc(act()) + ' at ' + (fc ? Array.prototype.indexOf.call(fc.parentNode.children, fc) : '-') + ' top ' + top_(fc) + ' box top ' + top_(box()));
    rec('LI-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
  };
  // the List with a branch picked: the cards of every group under it, in the branch's own scrolling box
  S.textcardsgrpnestlist = async function () {
    var GL = window.Penumbra.groupList;
    await bandsUp(); await view(1200, 640); await goCards(CFG);
    clickEl(document.querySelector('.pnb-gl-item[data-path="Exempt"] .pnb-gl-name') || document.querySelector('.pnb-gl-item[data-path="Exempt"]')); await sleep(800);   // (a branch is picked by its name)
    function box() { return document.querySelector('.group-wrapper.pnb-gl-sel > .group-content'); }
    function vis(lo) { var br = box().getBoundingClientRect(); return visCard(box(), 'nextstep', br.top + (lo || 5), br.bottom + 400); }
    // someone else's change, in another branch: the box stays where it was
    box().scrollTop = 250; await sleep(150);
    var ref = vis(60), rrow = rowAt(ref), rt = top_(ref), far = +document.querySelector('.group-wrapper[data-group-path="Expedited|||[Blank]"] tbody tr[data-row-index]').getAttribute('data-row-index');
    setServer(far, 'Call the PI');
    await quietReload(function () { return grpName(far) === 'Call the PI'; }); await sleep(700);
    rec('LN-quiet-place', grpName(far) === 'Call the PI' && !ref.isConnected && box().scrollTop > 200 && Math.abs(top_(cardOfRow(rrow)) - rt) <= 3, 'box ' + box().scrollTop + ', card ' + rrow + ' top ' + rt + ' -> ' + top_(cardOfRow(rrow)) + (ref.isConnected ? ' not drawn again' : ''));
    box().scrollTop = 250; await sleep(150);   // (not near its end: the box cannot scroll past that)
    var card = vis(60), row = rowAt(card), prow = rowAt(card.previousElementSibling), pt = top_(card.previousElementSibling), b0 = box().scrollTop;
    await msText(fieldBtn(card, 'nextstep'), 'Call the PI');
    var ok = await movedTo(row, 'Call the PI');
    rec('LN-ms-place', b0 > 200 && ok && GL.state().selPath === 'Exempt' && Math.abs(top_(cardOfRow(prow)) - pt) <= 3, 'moved ' + ok + ' picked ' + GL.state().selPath + ' box ' + b0 + ' -> ' + box().scrollTop + ', card before top ' + pt + ' -> ' + top_(cardOfRow(prow)));
    rec('LN-say', said() === 'Moved to Call the PI', said());
    box().scrollTop = 420; await sleep(2400);
    card = vis(60); row = rowAt(card);
    await kbText(fieldBtn(card, 'nextstep'), 'Call the PI');
    ok = await movedTo(row, 'Call the PI');
    rec('LN-kb', ok && !!cardOfRow(row) && act() === fieldBtn(cardOfRow(row), 'nextstep') && inView(cardOfRow(row), box()) && flash(cardOfRow(row)), 'moved ' + ok + ' focus ' + desc(act()) + ' top ' + top_(cardOfRow(row)) + ' box ' + top_(box()) + ' ' + (cardOfRow(row) || {}).className);
    rec('LN-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
  };
  // layouts-4 on a Board
  S.textcardsgrpboard = async function () {
    await bandsUp(); await view(1200, 640); await goCards(CFG);
    await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300);
    function grid(n) { return laneOf(n).querySelector('.pnb-cards-grid'); }
    function vis() { var g = grid('[Blank]').getBoundingClientRect(); return visCard(grid('[Blank]'), 'nextstep', g.top + 40, g.bottom); }
    var bd = function () { return hostC().querySelector('.pnb-cards-board'); };
    grid('[Blank]').scrollTop = 420; await sleep(150);
    var card = vis(), row = rowAt(card), prow = rowAt(card.previousElementSibling), pt = top_(card.previousElementSibling), g0 = grid('[Blank]').scrollTop;
    await kbText(fieldBtn(card, 'nextstep'), 'Call the PI');
    var ok = await movedTo(row, 'Call the PI'), ln = laneOf('Call the PI');
    rec('BD-kb-focus', ok && !!cardOfRow(row) && ln.contains(act()) && act() === fieldBtn(cardOfRow(row), 'nextstep'), 'moved ' + ok + ' row ' + row + ' focus ' + desc(act()));
    rec('BD-kb-view', inView(cardOfRow(row), grid('Call the PI')) && ln.getBoundingClientRect().left >= bd().getBoundingClientRect().left - 2, 'card top ' + top_(cardOfRow(row)) + ' lane left ' + Math.round(ln.getBoundingClientRect().left));
    rec('BD-say', said() === 'Moved to Call the PI', said());
    rec('BD-lit', flash(cardOfRow(row)) && flash(ln.querySelector('.pnb-cards-lanehead'), 'journal-band-flash') && hostC().querySelectorAll('.pnb-cards-lanehead.journal-band-flash').length === 1, (cardOfRow(row) || {}).className + ' | ' + ln.querySelector('.pnb-cards-lanehead').className);
    var bg = getComputedStyle(ln.querySelector('.pnb-cards-lanehead')).backgroundColor, bg2 = getComputedStyle(laneOf('[Blank]').querySelector('.pnb-cards-lanehead')).backgroundColor;
    rec('BD-lit-seen', bg !== bg2, bg + ' | ' + bg2);
    rec('BD-lane-place', Math.abs(top_(cardOfRow(prow)) - pt) <= 3, 'lane ' + g0 + ' -> ' + grid('[Blank]').scrollTop + ', card before top ' + pt + ' -> ' + top_(cardOfRow(prow)));
    await shot('bd_moved');
    // Tab goes on from there, not from the first card
    await kTab(); await sleep(80);
    rec('BD-tab', ln.contains(act()) || rowAt(act()) !== 0, desc(act()));
    // the mouse: the board does not slide, the lane keeps its place
    await sleep(2300);
    grid('[Blank]').scrollTop = 420; bd().scrollLeft = 200; await sleep(200);
    var bl0 = bd().scrollLeft, ps0 = sc().scrollTop;
    card = vis(); row = rowAt(card); prow = rowAt(card.previousElementSibling); pt = top_(card.previousElementSibling); g0 = grid('[Blank]').scrollTop;
    await msText(fieldBtn(card, 'nextstep'), 'Call the PI');
    ok = await movedTo(row, 'Call the PI');
    rec('BD-ms-place', ok && bd().scrollLeft === bl0 && sc().scrollTop === ps0 && Math.abs(top_(cardOfRow(prow)) - pt) <= 3, 'moved ' + ok + ' board ' + bl0 + ' -> ' + bd().scrollLeft + ' page ' + ps0 + ' -> ' + sc().scrollTop + ' card before top ' + pt + ' -> ' + top_(cardOfRow(prow)));
    // a new lane (it opens, as the table's new band does) and a closed one
    grid('[Blank]').scrollTop = 420; await sleep(150);
    card = vis(); row = rowAt(card);
    await kbText(fieldBtn(card, 'nextstep'), 'Zebra crossing');
    ok = await movedTo(row, 'Zebra crossing');
    rec('BD-new', ok && !laneOf('Zebra crossing').classList.contains('is-closed') && act() === fieldBtn(cardOfRow(row), 'nextstep') && said() === 'Moved to Zebra crossing', 'moved ' + ok + ' focus ' + desc(act()) + ' said ' + said());
    clickEl(laneOf('Call the PI').querySelector('.pnb-cards-grptoggle')); await until(function () { return laneOf('Call the PI').classList.contains('is-closed'); }, 2000); await sleep(400);
    grid('[Blank]').scrollTop = 420; await sleep(150);
    card = vis(); row = rowAt(card);
    await kbText(fieldBtn(card, 'nextstep'), 'Call the PI');
    ok = await movedTo(row, 'Call the PI'); ln = laneOf('Call the PI');
    rec('BD-closed', ok && ln.classList.contains('is-closed') && act() === ln.querySelector('.pnb-cards-grptoggle') && said() === 'Moved to Call the PI' && flash(ln.querySelector('.pnb-cards-lanehead'), 'journal-band-flash'), 'moved ' + ok + ' focus ' + desc(act()) + ' said ' + said() + ' head ' + ln.querySelector('.pnb-cards-lanehead').className);
    // a value that keeps its lane says nothing; someone else's change neither, and the focus stays on its card
    await sleep(2400);
    clickEl(laneOf('Call the PI').querySelector('.pnb-cards-grptoggle')); await sleep(600);
    grid('[Blank]').scrollTop = 200; await sleep(150);
    card = vis(); row = rowAt(card); var fb = fieldBtn(card, 'nextstep'); fb.focus({ preventScroll: true }); await kTab(true); await kTab(); await sleep(60);
    var line = document.getElementById('pnbCardsSaid'); if (line) line.textContent = '';
    var d0 = desc(act());
    setServer(33, 'Zebra crossing');
    await quietReload(function () { return grpName(33) === 'Zebra crossing'; });
    await movedTo(33, 'Zebra crossing');
    rec('BD-quiet-focus', rowAt(act()) === row && desc(act()) === d0, d0 + ' -> ' + desc(act()));
    rec('BD-quiet-silent', !/Moved/.test(said()) && !hostC().querySelector('.journal-row-flash'), said());
    rec('BD-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
  };
  // a lane with more cards than it draws
  S.textcardsgrpboardbig = async function () {
    await bandsUp(); await view(1200, 640); await goCards(CFG);
    var names = Array.prototype.map.call(document.querySelectorAll('#groupedResultsContainer > .group-wrapper > .group-header .group-name'), function (n) { return n.textContent.trim(); });
    for (var i = 0; i < names.length; i++) await openBand(names[i]);
    await sleep(500);
    var ln = laneOf('Call the PI'), drawn0 = ln.querySelectorAll('.pnb-card').length;
    function g() { return laneOf('[Blank]').querySelector('.pnb-cards-grid'); }
    g().scrollTop = 99999; await sleep(200);
    var cs = g().querySelectorAll('.pnb-card'), card = cs[cs.length - 3], row = rowAt(card);
    await kbText(fieldBtn(card, 'nextstep'), 'Call the PI');
    var ok = await movedTo(row, 'Call the PI'); ln = laneOf('Call the PI');
    var rowsIn = wOf('Call the PI').querySelectorAll('tr[data-row-index]'), at = Array.prototype.map.call(rowsIn, function (t) { return +t.getAttribute('data-row-index'); }).indexOf(row);
    rec('BB-past', drawn0 < rowsIn.length && at >= drawn0, 'lane draws ' + drawn0 + ' of ' + rowsIn.length + ', the card is number ' + (at + 1));
    rec('BB-focus', ok && !!cardOfRow(row) && act() === fieldBtn(cardOfRow(row), 'nextstep') && inView(cardOfRow(row), ln.querySelector('.pnb-cards-grid')), 'moved ' + ok + ' drawn ' + ln.querySelectorAll('.pnb-card').length + ' focus ' + desc(act()));
    rec('BB-say', said() === 'Moved to Call the PI', said());
  };
  // x-2: a lane's summary follows
  S.textcardsgrpboardsum = async function () {
    await bandsUp(); await view(1200, 640); await goCards(CFG);
    await openBand('[Blank]'); await sleep(300);
    function sumOf(n) { var a = laneOf(n).querySelector('.pnb-cards-grpagg'); return a ? a.textContent.replace(/\s+/g, ' ').trim() : null; }
    // (2026-12-25, bandrest) the band as its lane says it: the figure, then its share after a dot ("2 \u00b7 40% of total"). The summary's whole
    // text runs the two together ("240% of total"), and so did the lane
    function bandSum(n) {
      var a = headOfBand(wOf(n)).querySelector('.group-agg-summary');
      function part(c) { var e = a.querySelector('.group-agg-' + c); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }
      return a ? (part('label') + ' ' + part('value')).trim() + (part('share') ? ' \u00b7 ' + part('share') : '') : null;
    }
    var s0 = sumOf('[Blank]'), card = laneOf('[Blank]').querySelectorAll('.pnb-card')[1], row = rowAt(card), c0 = card;
    await kbText(fieldBtn(card, 'nextstep'), 'Email the sponsor');
    await until(function () { return bandSum('[Blank]') !== s0; }, 3000); await sleep(200);
    rec('SM-lane', !!s0 && bandSum('[Blank]') !== s0 && sumOf('[Blank]') === bandSum('[Blank]'), 'lane ' + s0 + ' -> ' + sumOf('[Blank]') + ', band ' + bandSum('[Blank]'));
    rec('SM-same-cards', c0.isConnected && act() === fieldBtn(c0, 'nextstep'), (c0.isConnected ? 'same card' : 'drawn again') + ' focus ' + desc(act()));
    var s1 = sumOf('[Blank]'); setServer(30, 'Someone else');
    await quietReload(function () { return bandSum('[Blank]') !== s1; }); await sleep(500);
    rec('SM-quiet', sumOf('[Blank]') === bandSum('[Blank]') && sumOf('[Blank]') !== s1, 'lane ' + sumOf('[Blank]') + ' band ' + bandSum('[Blank]'));
  };
  function pillOf(root) { return root ? root.querySelector('.pnb-card-pill') : null; }
  function bgOf(el) { return el ? getComputedStyle(el).backgroundColor : null; }
  function detEl() { return document.getElementById('pnbCardDetails'); }
  function hintOf(btn) { var c = getComputedStyle(btn, '::after'); return { t: c.content.replace(/"/g, '').replace(/\s+/g, ' '), o: +c.opacity, c: c.color }; }   // Firefox writes a space between its parts
  var RED = 'rgb(251, 217, 214)', AMBER = 'rgb(251, 232, 166)', BLUE = 'rgb(214, 229, 250)';
  // layouts-6 (colours) and layouts-4 on flat cards (a rule on the column draws the cards again after each save)
  S.textcardshl = async function () {
    var C = window.Penumbra.cards;
    await view(1200, 640); await goCards(CFG); await sleep(600);
    var c3 = cardOfRow(2), c1 = cardOfRow(0), p3 = pillOf(c3), p1 = pillOf(c1), dd = c3.querySelector('dd');
    var td3 = document.querySelector('#resultsTable tr[data-row-index="2"] td[data-column="' + XS + '"]') || Array.prototype.filter.call(document.querySelectorAll('#resultsTable td.journal-field-col'), function (t) { return t.querySelector('[data-toggle-key="nextstep"]') && t.querySelector('[data-row-key="' + CSS.escape(keyOf(2)) + '"]'); })[0];
    rec('HL-cell', td3 && td3.style.backgroundColor.indexOf('--pnb-hl-red') > 0, td3 ? td3.getAttribute('style') : 'no cell');
    rec('HL-pill', bgOf(p3) === RED && p3.classList.contains('is-ruled') && getComputedStyle(p3.querySelector('.pnb-text-val')).color === 'rgb(198, 40, 40)', bgOf(p3) + ' ' + p3.className + ' text ' + getComputedStyle(p3.querySelector('.pnb-text-val')).color);
    var h1 = hintOf(p1.querySelector('.journal-field-cell'));
    rec('HL-empty', bgOf(p1) === BLUE && h1.t === '+ Next step' && h1.o >= 0.6 && p1.getBoundingClientRect().width > 40, bgOf(p1) + ' hint ' + JSON.stringify(h1));
    await shot('hl_flat');
    // a redraw and a theme change leave it as it is
    C.redraw(); await sleep(150);
    var a = bgOf(pillOf(cardOfRow(2)));
    document.body.classList.add('theme-probe'); await sleep(600);
    var b = bgOf(pillOf(cardOfRow(2))), b2 = pillOf(cardOfRow(2)).className; C.redraw(); await sleep(150);
    var c = bgOf(pillOf(cardOfRow(2)));
    document.body.classList.remove('theme-probe'); await sleep(400);
    rec('HL-same', a === RED && b === RED && c === RED, 'redraw ' + a + ', theme ' + b + ' ' + b2 + ', redraw ' + c);
    // the details window
    C.openDetails(cardOfRow(2)); await sleep(500);
    var dp = pillOf(detEl());
    rec('HL-details', bgOf(dp) === RED, bgOf(dp) + ' ' + (dp ? dp.className : 'no pill'));
    C.closeDetails(); await sleep(300);
    // the keyboard, on the fifth card's own button, reached with Tab
    var card = cardOfRow(4), btn = card.querySelector('dd .journal-field-cell'), log = [];
    btn.focus({ preventScroll: true }); await kTab(true); await kTab(); await sleep(60);
    btn = act(); var d0 = desc(btn), inDd = !!btn.closest('dd');
    await kbText(btn, 'Call the PI');
    var foc = []; for (var q = 0; q < 16; q++) { await sleep(100); var d = desc(act()); if (foc[foc.length - 1] !== d) foc.push(d); }
    rec('HL-redrawn', !card.isConnected, card.isConnected ? 'the card was not drawn again' : 'drawn again');
    rec('HL-focus', rowAt(act()) === 4 && act().classList.contains('journal-field-cell') && !!act().closest('dd') === inDd, d0 + ' -> ' + foc.join(' > '));
    rec('HL-quiet-line', !/Moved/.test(said()), said());
    // the arrows' own stop: the card itself, by its row
    cardOfRow(7).focus({ preventScroll: true }); await sleep(60); C.redraw(); await sleep(80);
    rec('HL-card-focus', rowAt(act()) === 7 && act().classList.contains('pnb-card'), desc(act()));
    // sorted anew: the reader stays at the place, not with the record
    var place = allCards().indexOf(cardOfRow(7)), sel = document.getElementById('pnbCardsSort');
    cardOfRow(7).focus({ preventScroll: true });
    window.Penumbra.cards.sortPick('TITLE'); await sleep(900);
    rec('HL-sort-place', !act().closest || !act().closest('#pnbCardsHost') || allCards().indexOf(act().closest('.pnb-card')) === place, 'place ' + place + ' focus ' + desc(act()) + ' at ' + allCards().indexOf(act().closest('.pnb-card')));
    rec('HL-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
  };
  // layouts-6 on a date's and a lookup's pill: a value, an empty one, after a theme change, in the details window
  function hlOther(id, key, hint) {
    return async function () {
      var C = window.Penumbra.cards, COL = ('__JOURNAL_FIELD__' + key).toUpperCase();
      await view(1200, 640); await goCards({ title: 'PROTOCOL NO.', pill: COL, fields: [COL, 'TITLE'] }); await sleep(600);
      function now() { return [2, 22, 0].map(function (i) { return bgOf(pillOf(cardOfRow(i))); }).join(' '); }
      var want = AMBER + ' ' + AMBER + ' ' + BLUE, a = now(), h = hintOf(pillOf(cardOfRow(0)).querySelector('.journal-field-cell'));
      document.body.classList.add('theme-probe'); await sleep(600); var b = now(); document.body.classList.remove('theme-probe'); await sleep(300);
      C.openDetails(cardOfRow(2)); await sleep(500); var d = bgOf(pillOf(detEl()));
      rec(id + '-pill', a === want && b === want && d === AMBER, a + ' | theme ' + b + ' | details ' + d);
      rec(id + '-hint', h.t === hint && h.o >= 0.6, JSON.stringify(h));
      if (key === 'reviewer') {
        C.closeDetails(); await sleep(300); C.setSize('large'); await sleep(400);
        var v = pillOf(cardOfRow(2)).querySelector('.pnb-text-val'), cs = getComputedStyle(v), n = Math.round(v.getBoundingClientRect().height / (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3));
        rec(id + '-wrap', v.textContent === window.__LONG && n > 1 && v.scrollWidth <= v.clientWidth + 1, n + ' lines: ' + v.textContent);
      }
      rec(id + '-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
    };
  }
  S.datecardshl = async function () { await hlOther('HD', 'due', '+ Due')(); };
  S.lookupcardshlwrap = async function () { await hlOther('HK', 'reviewer', '+ Reviewer')(); };
  // a pick list keeps its option's own colours, whatever a rule says
  S.textcardshlpick = async function () {
    var C = window.Penumbra.cards;
    await view(1200, 640); await goCards({ title: 'PROTOCOL NO.', pill: PSC.toUpperCase(), fields: [PSC.toUpperCase(), 'TITLE'] }); await sleep(600);
    function look() { var p = pillOf(cardOfRow(2)); return { bg: bgOf(p), ruled: p.classList.contains('is-ruled'), opt: bgOf(p.querySelector('.pnb-pick-pill')) }; }
    var td = Array.prototype.filter.call(document.querySelectorAll('#resultsTable td.journal-field-col'), function (t) { return t.querySelector('[data-toggle-key="status"][data-row-key="' + CSS.escape(keyOf(2)) + '"]'); })[0];
    var a = look(); document.body.classList.add('theme-probe'); await sleep(600); var b = look(); document.body.classList.remove('theme-probe'); await sleep(400);
    rec('HP-plain', /--pnb-hl-green/.test(td.style.backgroundColor) && a.bg === 'rgba(0, 0, 0, 0)' && !a.ruled && JSON.stringify(a) === JSON.stringify(b), 'cell ' + td.style.backgroundColor + ' first ' + JSON.stringify(a) + ' after a theme change ' + JSON.stringify(b));
  };
  // layouts-5: a long text, whole where the card shows its content whole
  S.textcardswrap = async function () {
    var C = window.Penumbra.cards, LONG = window.__LONG;
    await view(1200, 640); await goCards(CFG);
    function lines(el) { var v = el && el.querySelector('.pnb-text-val'); if (!v) return null; var cs = getComputedStyle(v), lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3; return { n: Math.round(v.getBoundingClientRect().height / lh), cut: v.scrollWidth > v.clientWidth + 1, all: v.textContent === LONG }; }
    function both(root) { return [lines(pillOf(root)), lines(root.querySelector('dd'))]; }
    function whole(b) { return b.every(function (x) { return x && x.n > 1 && !x.cut && x.all; }); }
    function one(b) { return b.every(function (x) { return x && x.n === 1; }); }
    // the harness opens with Consistent Row Height off: on first, as a report opens
    document.body.classList.remove('disable-auto-expand'); window.dispatchEvent(new Event('resize')); await sleep(300);
    var r = {}, sizes = ['compact', 'standard', 'large', 'xl'];
    for (var i = 0; i < sizes.length; i++) { C.setSize(sizes[i]); await sleep(350); r[sizes[i]] = sizes[i] === 'compact' ? [lines(pillOf(cardOfRow(2)))] : both(cardOfRow(2)); if (i > 1) await shot('wrap_' + sizes[i]); }
    rec('WR-large', whole(r.large), JSON.stringify(r.large)); rec('WR-xl', whole(r.xl), JSON.stringify(r.xl));
    rec('WR-small-one', one(r.compact) && one(r.standard), JSON.stringify([r.compact, r.standard]));
    // Show all on a Medium card
    C.setSize('standard'); await sleep(300);
    var card = cardOfRow(2); card.classList.add('is-open'); await sleep(50); r.open = both(card); card.classList.remove('is-open');
    rec('WR-showall', whole(r.open), JSON.stringify(r.open));
    // Consistent Row Height off
    document.body.classList.add('disable-auto-expand'); window.dispatchEvent(new Event('resize')); await sleep(400);
    r.off = both(cardOfRow(2)); C.setSize('compact'); await sleep(300); r.offS = [lines(pillOf(cardOfRow(2)))];
    rec('WR-crh-off', whole(r.off) && one(r.offS), JSON.stringify([r.off, r.offS]));
    C.setSize('standard'); await sleep(300);
    // the details window
    document.body.classList.remove('disable-auto-expand'); await sleep(200);
    C.openDetails(cardOfRow(2)); await sleep(500);
    var dp = lines(pillOf(detEl())), dd = lines(Array.prototype.filter.call(detEl().querySelectorAll('dd'), function (d) { return d.querySelector('[data-toggle-key="nextstep"]'); })[0]);
    var tt = detEl().querySelector('.pnb-cdet-card .pnb-card-title'), th = tt ? tt.getBoundingClientRect().height : 0;
    rec('WR-details-title', th > 0 && th < 34, 'title ' + (tt ? tt.textContent.trim() : 'none') + ' ' + Math.round(th) + 'px tall');
    rec('WR-details', !!dp && !dp.cut && dp.all && !!dd && dd.n >= 1 && !dd.cut && dd.all, JSON.stringify([dp, dd]) + ' window ' + Math.round(detEl().querySelector('.pnb-cdet-box').getBoundingClientRect().width));
    await shot('wrap_details');
    C.closeDetails(); await sleep(300);
    // a saved text that makes a card taller: the cards pack again, none over another
    C.setSize('large'); await sleep(400);
    function over() { var cs = allCards().map(function (c) { var q = c.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom, c.getAttribute('data-row')]; }), bad = []; for (var x = 0; x < cs.length; x++) for (var y = x + 1; y < cs.length; y++) if (cs[x][0] < cs[y][2] - 1 && cs[y][0] < cs[x][2] - 1 && cs[x][1] < cs[y][3] - 1 && cs[y][1] < cs[x][3] - 1) bad.push(cs[x][4] + '/' + cs[y][4]); return bad; }
    var h0 = cardOfRow(4).getBoundingClientRect().height;
    cardOfRow(4).scrollIntoView({ block: 'center' }); await sleep(200);
    await msText(fieldBtn(cardOfRow(4), 'nextstep'), LONG); await sleep(700);
    var h1 = cardOfRow(4).getBoundingClientRect().height, ov = over();
    rec('WR-pack', h1 > h0 + 10 && !ov.length && whole(both(cardOfRow(4))), 'height ' + Math.round(h0) + ' -> ' + Math.round(h1) + ' over ' + ov.join(' ') + ' ' + JSON.stringify(both(cardOfRow(4))));
    await shot('wrap_saved');
  };
  // layouts-8 and layouts-6 in the cards' PDF: the pill's lines, its box and its colours, as jsPDF is told to draw them
  S.textcardshlpdf = async function () {
    var C = window.Penumbra.cards, LONG = window.__LONG;
    await view(1200, 640); await goCards({ title: 'PROTOCOL NO.', sub: ['TITLE'], pill: XS.toUpperCase(), fields: ['PROTOCOL TYPE'] }); await sleep(600);
    // a subtitle long enough to reach the pill
    var tt = Array.prototype.filter.call(document.querySelectorAll('#resultsTable > tbody > tr > td'), function (t) { return /study 3$/.test(t.textContent.trim()); })[0];
    tt.textContent = 'A study with a long name of its own, which runs on past the middle of the page and on to the right of it: study 3'; C.redraw(); await sleep(300);
    // on paper: the text whole and in its rule's colours, an empty one not there
    window.dispatchEvent(new Event('beforeprint')); await sleep(100);
    var sheet = document.getElementById('pnbCardsPrint');
    function pr(no) { return sheet ? sheet.querySelector('.pnb-cp-page[data-at="' + no + '"]') : null; }
    var pp3 = pr(2) && pr(2).querySelector('.pnb-card-pill'), pp1 = pr(0) && pr(0).querySelector('.pnb-card-pill');
    rec('PD-print', !!pp3 && pp3.textContent.trim() === LONG && /--pnb-hl-red/.test(pp3.getAttribute('style') || '') && !!pr(0) && !pp1, (pp3 ? pp3.outerHTML.slice(0, 160) : 'no pill') + ' | empty: ' + (pp1 ? pp1.outerHTML.slice(0, 160) : 'none'));
    window.dispatchEvent(new Event('afterprint')); await sleep(100);
    var J = window.jspdf && window.jspdf.jsPDF;
    if (!J) { rec('PD-lib', false, 'no jsPDF'); return; }
    var doc = new J({ unit: 'pt', format: 'letter' }), log = [], page = 0;
    ['text', 'roundedRect', 'setFillColor', 'setTextColor', 'addPage', 'setFontSize'].forEach(function (k) { var o = doc[k]; doc[k] = function () { log.push([k, Array.prototype.slice.call(arguments)]); return o.apply(doc, arguments); }; });
    var ok = C.pdfPages(doc), pages = [], cur = null;
    log.forEach(function (l) { if (l[0] === 'addPage') { cur = []; pages.push(cur); } else if (cur) cur.push(l); });
    // one card's page: the pill's box, its fill, its lines (centred), the title and the subtitle
    function pageOf(no) { for (var i = 0; i < pages.length; i++) if (pages[i].some(function (l) { return l[0] === 'text' && String(l[1][0]).indexOf('Card ' + no + ' of') === 0; })) return pages[i]; return []; }
    function read(pg) {
      var o = { lines: [], box: null, fill: null, ink: null, texts: [] }, fill = null, ink = null, size = 0;
      pg.forEach(function (l) {
        if (l[0] === 'setFillColor') fill = l[1].slice(0, 3); else if (l[0] === 'setTextColor') ink = l[1].slice(0, 3); else if (l[0] === 'setFontSize') size = l[1][0];
        else if (l[0] === 'roundedRect') { o.box = l[1].slice(0, 6); o.style = l[1][6]; o.fill = l[1][6] === 'F' ? fill : null; }
        else if (l[0] === 'text' && l[1][3] && l[1][3].align === 'center') { o.lines.push([String(l[1][0]), l[1][1], l[1][2]]); o.ink = ink; }
        else if (l[0] === 'text') o.texts.push({ t: [].concat(l[1][0]), x: l[1][1], y: l[1][2], size: size });
      });
      return o;
    }
    var p3 = read(pageOf(3)), p23 = read(pageOf(23)), p1 = read(pageOf(1)), LH8 = 1.3 * 8;
    var txt = p3.lines.map(function (l) { return l[0].trim(); }).join(' ');
    rec('PD-lines', ok && txt === LONG && p3.lines.length > 1, p3.lines.length + ' lines: ' + txt);
    rec('PD-box', !!p3.box && Math.abs(p3.box[3] - (p3.lines.length * LH8 + 4)) < 0.1 && p3.lines.every(function (l, i) { return l[2] > p3.box[1] && l[2] < p3.box[1] + p3.box[3] && (!i || Math.abs(l[2] - p3.lines[i - 1][2] - LH8) < 0.1); }) && Math.abs(p3.box[4] - (LH8 + 4) / 2) < 0.1, JSON.stringify(p3.box));
    var B = p3.box || [0, 0, 0, 0], over = p3.texts.filter(function (t) { return t.y > B[1] && t.y - t.size * 0.7 < B[1] + B[3] && t.t.some(function (s) { doc.setFontSize(t.size); return t.x < B[0] + B[2] && t.x + doc.getTextWidth(s) > B[0]; }); });
    rec('PD-clear', !!p3.box && !over.length && p3.texts.some(function (t) { return /study 3/.test(t.t.join(' ')); }), 'under the pill: ' + JSON.stringify(over));
    rec('PD-one', p23.lines.length === 1 && p23.lines[0][0] === 'Call the PI' && Math.abs(p23.box[3] - (LH8 + 4)) < 0.1 && Math.abs(p23.lines[0][2] - (p23.box[1] + 2 + LH8 * 0.78)) < 0.1, JSON.stringify([p23.box, p23.lines]));
    rec('PD-colour', JSON.stringify(p3.fill) === '[251,217,214]' && JSON.stringify(p3.ink) === '[198,40,40]' && JSON.stringify(p23.fill) === '[251,217,214]', 'fill ' + JSON.stringify(p3.fill) + ' ink ' + JSON.stringify(p3.ink));
    rec('PD-empty', !p1.box && !p1.lines.length, JSON.stringify([p1.box, p1.lines]));
  };
  // layouts-11: what the cards' Sort by list offers
  S.textcardssort = async function () {
    var C = window.Penumbra.cards;
    // the status bar's Sort by row, as index.php writes it (the harness has no status bar card)
    var bar = document.createElement('div'); bar.style.cssText = 'position:fixed;right:4px;bottom:4px;z-index:9';
    bar.innerHTML = '<div class="sb-cards-row" id="sbCardsSortRow" hidden><label for="pnbCardsSort">Sort by</label><select id="pnbCardsSort" class="pnb-cards-sortsel" hidden><option value="">None</option></select><button type="button" id="pnbCardsSortDir" hidden></button></div>';
    document.body.appendChild(bar);
    await view(1200, 640); await goCards(CFG); C.redraw(); await sleep(200);
    function sel() { return document.getElementById('pnbCardsSort'); }
    function labels() { return Array.prototype.map.call(sel().options, function (o) { return o.textContent.trim(); }); }
    var l0 = labels();
    rec('SO-list', ['Next step', 'Progress', 'Reviewed', 'PROTOCOL NO.'].every(function (x) { return l0.some(function (y) { return y.toLowerCase() === x.toLowerCase(); }); }) && !l0.some(function (x) { return /note|hidden/i.test(x); }), l0.join(' | '));
    function optOf(name) { return Array.prototype.filter.call(sel().options, function (o) { return o.textContent.trim().replace(/ \(hidden\)$/, '').toLowerCase() === name; })[0]; }
    async function choose(o) { sel().value = o.value; sel().dispatchEvent(new Event('change', { bubbles: true })); await sleep(900); }
    var o = optOf('next step');
    if (o) await choose(o); else { var th = document.querySelector('#tableHeader th[data-column="' + XS + '"]'); clickEl(th); await sleep(900); }
    var shown = allCards().map(function (c) { return (c.querySelector('.pnb-text-val') || {}).textContent || ''; }), vals = shown.filter(Boolean), cur = sel().options[sel().selectedIndex];
    // (the blank ones stand together, at one end, and the values in order)
    var vat = shown.indexOf(vals[0]);
    rec('SO-sorts', vals.length >= 4 && vals.join('|') === vals.slice().sort(function (a, b) { return a.localeCompare(b); }).join('|') && shown.slice(vat, vat + vals.length).every(Boolean), 'first at ' + vat + ': ' + vals.join(' | '));
    rec('SO-shown', cur && cur.textContent.trim() === 'Next step', cur ? cur.textContent : 'none chosen');
    // sorted by the Notes column, which the list does not offer: named, and not as a hidden one
    var nth = document.querySelector('#tableHeader th[data-column="__JOURNAL_NOTES"]'), HM2 = window.Penumbra.headerMenu, nk = nth ? nth.getAttribute('data-colname') || nth.getAttribute('data-column') : null;
    if (nth && nth.style.display !== 'none' && HM2 && HM2.sort) {
      HM2.sort(nth, 'asc'); await sleep(900); C.redraw(); await sleep(200);
      cur = sel().options[sel().selectedIndex];
      rec('SO-notes', cur && /note/i.test(cur.textContent) && !/hidden/i.test(cur.textContent), (cur ? cur.textContent : 'none chosen') + ' | ' + nk + ' keys ' + JSON.stringify(HM2.sortKeys()));
    } else rec('SO-notes', false, 'no Notes heading: ' + Array.prototype.map.call(document.querySelectorAll('#tableHeader th'), function (h) { return h.getAttribute('data-column'); }).join(','));
    // a tick column, then the column hidden while the cards are sorted by it
    var ro = optOf('reviewed');
    if (ro) { await choose(ro); var tk = allCards().slice(0, 40).map(function (c) { return +c.getAttribute('data-row'); }); rec('SO-toggle', (tk[0] === 2 && tk[1] === 22) || (tk[34] === 2 && tk[35] === 22) || (tk[0] === 22 && tk[1] === 2), tk.join(',')); }
    else rec('SO-toggle', false, 'Reviewed is not in the list');
    o = optOf('next step'); if (o) await choose(o);
    var hth = document.querySelector('#tableHeader th[data-column="' + XS + '"]');
    window.Penumbra.fields; var HMx = window.Penumbra.headerMenu || null, hid = false;
    rclick(hth); await until(function () { return !!menuEl(); }, 2000);
    var hi = Array.prototype.filter.call(document.querySelectorAll('.pnb-hm [data-act]'), function (x) { return /^hide/.test(x.getAttribute('data-act')); })[0];
    if (hi) { clickEl(hi); hid = await until(function () { return hth.style.display === 'none' || !hth.isConnected || document.querySelector('#tableHeader th[data-column="' + XS + '"]').style.display === 'none'; }, 3000); await sleep(900); }
    cur = sel().options[sel().selectedIndex];
    rec('SO-hidden', hid && cur && cur.textContent.trim() === 'Next step (hidden)', 'hidden ' + hid + ' item ' + (hi ? hi.getAttribute('data-act') : 'none') + ' shows ' + (cur ? cur.textContent : 'none') + ' | ' + labels().join(' | '));
  };
  // layouts-2's fault on flat cards: a highlight rule on the column draws them again after each save, a theme packs them again
  S.textcardsflathl = async function () {
    var C = window.Penumbra.cards;
    await view(1200, 640); await goCards(CFG); await sleep(700);
    sc().scrollTop = 700; await sleep(150);
    var ref = visCard(hostC(), 'nextstep', 60, 640), row = rowAt(ref), t0 = top_(ref), st0 = sc().scrollTop;
    C.redraw(); await sleep(250);
    rec('FL-redraw', st0 === 700 && Math.abs(top_(cardOfRow(row)) - t0) <= 3, 'page ' + st0 + ' -> ' + sc().scrollTop + ', card ' + row + ' top ' + t0 + ' -> ' + top_(cardOfRow(row)));
    sc().scrollTop = 700; await sleep(150);
    await msText(fieldBtn(cardOfRow(row), 'nextstep'), 'Call the PI'); await sleep(1500);
    rec('FL-save', !ref.isConnected && /Call the PI/.test(cardOfRow(row).textContent) && Math.abs(top_(cardOfRow(row)) - t0) <= 3, (ref.isConnected ? 'not drawn again' : 'drawn again') + ', page ' + sc().scrollTop + ', card top ' + t0 + ' -> ' + top_(cardOfRow(row)));
    sc().scrollTop = 700; await sleep(150); t0 = top_(cardOfRow(row));
    document.body.classList.add('theme-probe'); await sleep(700);
    rec('FL-theme', Math.abs(top_(cardOfRow(row)) - t0) <= 3, 'page ' + sc().scrollTop + ', card top ' + t0 + ' -> ' + top_(cardOfRow(row)));
    document.body.classList.remove('theme-probe'); await sleep(500);
    // a page of another length, and another page (the harness has no page buttons: its rows are swapped as applyPagination does): from the top
    var rps = document.getElementById('rowsPerPageSelector'); sc().scrollTop = 700; await sleep(150); rps.value = '25'; $(rps).trigger('change'); await sleep(900);
    var y25 = sc().scrollTop, n25 = allCards().length, trs = document.querySelectorAll('#resultsTable > tbody > tr'), q;
    function page(lo, hi) { for (q = 0; q < trs.length; q++) trs[q].style.display = (q >= lo && q < hi) ? '' : 'none'; C.paged(); }
    page(0, 18); await sleep(400); sc().scrollTop = 400; await sleep(150);
    var y0 = sc().scrollTop, first = rowAt(allCards()[0]);
    page(18, 36); await sleep(400);
    rec('FL-page', n25 === 25 && y25 === 0 && y0 > 60 && rowAt(allCards()[0]) !== first && sc().scrollTop === 0, '25 rows: ' + n25 + ' cards at ' + y25 + '; next page: ' + y0 + ' -> ' + sc().scrollTop + ', first card ' + first + ' -> ' + rowAt(allCards()[0]));
    rec('FL-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
  };
  // and on Stacked, a band opened and closed
  S.textcardsgrpfold = async function () {
    await bandsUp(); await view(1200, 640); await goCards(CFG);
    await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300);
    var w = wOf('Wait for the <b>sponsor</b> & reply');
    sc().scrollTop = 280; await sleep(150);
    var h = headOfBand(w), t0 = top_(h), y0 = sc().scrollTop;
    clickEl(h); await sleep(900);
    var t1 = top_(h), y1 = sc().scrollTop, n = w.querySelectorAll('.pnb-card').length;
    clickEl(h); await sleep(900);
    rec('SF-fold', y0 === 280 && n === 1 && Math.abs(t1 - t0) <= 3 && Math.abs(top_(h) - t0) <= 3, 'heading top ' + t0 + ' -> open ' + t1 + ' -> closed ' + top_(h) + ', page ' + y0 + ' -> ' + y1 + ' -> ' + sc().scrollTop + ', cards ' + n);
  };
  // a note being typed on a Board's card while someone else's value draws the board again: the typing goes on in it
  S.textcardsgrpboardnote = async function () {
    await bandsUp(); await view(1400, 760); await goCards(CFG); await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300);
    var card = null; laneOf('[Blank]').querySelectorAll('.pnb-card').forEach(function (c) { var b = c.querySelector('.journal-rownote-addbtn'), r = c.getBoundingClientRect(); if (!card && b && r.top > 80 && r.bottom < 700 && rowAt(c) !== 34) card = c; });
    var row = rowAt(card);
    await realClick(card.querySelector('.journal-rownote-addbtn')); await sleep(300);
    await realText('Half a '); await sleep(100);
    setServer(34, 'Call the PI');
    await quietReload(function () { return grpName(34) === 'Call the PI'; });
    await sleep(900);
    var a = document.activeElement, inp = cardOfRow(row).querySelector('.journal-rownote-input');
    rec('BN-focus', !card.isConnected && !!inp && a === inp, (card.isConnected ? 'not drawn again ' : '') + 'focus ' + desc(a));
    await realText('note'); await sleep(100);
    inp = cardOfRow(row).querySelector('.journal-rownote-input');
    rec('BN-text', !!inp && inp.textContent === 'Half a note', inp ? JSON.stringify(inp.textContent) : 'no box');
    rec('BN-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
  };
  // a pick list: picked with the keys from a card's pill, then from the card's own menu; the same card keeps the focus
  async function menuTo(label) { for (var i = 0; i < 12; i++) { var a = document.activeElement; if (a && a.closest && a.closest('.pnb-hm') && itemLabel(a) === label) return true; await kDown(); await sleep(40); } return false; }
  S.cardsgrpboardpick = async function () {
    await bandsUp(); await view(1400, 760); await goCards({ title: 'PROTOCOL NO.', pill: PSC.toUpperCase(), fields: ['PROTOCOL TYPE', 'TITLE'] }); await openBand('Done'); await openBand('[Blank]'); await sleep(300);
    var cs = laneOf('[Blank]').querySelectorAll('.pnb-card'), row = rowAt(cs[2]);
    fieldBtn(cs[2], 'status').focus(); await sleep(60); await kEnter(); await until(menuEl, 3000); await sleep(100);
    var on = await menuTo('Done'); await kEnter();
    var ok = await until(function () { return grpName(row) === 'Done'; }, 4000); await sleep(700);
    rec('PK-key', on && ok && rowAt(act()) === row && act() === fieldBtn(cardOfRow(row), 'status') && !!laneOf('Done') && laneOf('Done').contains(act()), 'on ' + on + ' moved ' + ok + ' focus ' + desc(act()) + ' wanted row ' + row);
    rec('PK-say', said() === 'Moved to Done', said());
    cs = laneOf('[Blank]').querySelectorAll('.pnb-card'); row = rowAt(cs[3]);
    cs[3].focus(); await sleep(60); await realKey('F10', 'F10', 121, '', 8); await until(menuEl, 3000); await sleep(150);
    var it = actItem('field-status'); if (it) { it.focus(); await sleep(60); await realKey('ArrowRight', 'ArrowRight', 39, ''); await until(function () { return !!subItem('Done'); }, 2000); await sleep(60); }
    on = await menuTo('Done'); await kEnter();
    ok = await until(function () { return grpName(row) === 'Done'; }, 4000); await sleep(700);
    rec('PK-menu', !!it && on && ok && act() === cardOfRow(row), 'item ' + !!it + ' on ' + on + ' moved ' + ok + ' focus ' + desc(act()) + ' wanted row ' + row);
    rec('PK-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
  };
  // a column the cards do not show, set from the card's own menu: the card and its lane are lit, it is said, the card keeps the focus
  S.cardsgrpboardoff = async function () {
    await bandsUp(); await view(1400, 760); await goCards({ title: 'PROTOCOL NO.', fields: ['PROTOCOL TYPE', 'TITLE'] }); await openBand('Done'); await openBand('[Blank]'); await sleep(300);
    var cs = laneOf('[Blank]').querySelectorAll('.pnb-card'), row = rowAt(cs[3]), none = !fieldBtn(cs[3], 'status');
    cs[3].focus(); await sleep(60); await realKey('F10', 'F10', 121, '', 8); await until(menuEl, 3000); await sleep(150);
    var it = actItem('field-status'); if (it) { it.focus(); await sleep(60); await realKey('ArrowRight', 'ArrowRight', 39, ''); await until(function () { return !!subItem('Done'); }, 2000); await sleep(60); }
    var on = await menuTo('Done'); await kEnter();
    var ok = await until(function () { return grpName(row) === 'Done'; }, 4000); await sleep(700);
    var c2 = cardOfRow(row), lh = laneOf('Done').querySelector('.pnb-cards-lanehead');
    rec('MO-say', none && on && ok && said() === 'Moved to Done', 'field on the card ' + !none + ' item ' + !!it + ' on ' + on + ' moved ' + ok + ' said ' + said());
    rec('MO-lit', !!c2 && /journal-row-flash/.test(c2.className) && /journal-band-flash/.test(lh.className), (c2 ? c2.className : 'no card') + ' | ' + lh.className);
    rec('MO-focus', !!c2 && act() === c2, desc(act()) + ' wanted row ' + row);
    rec('MO-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
  };
  // ...on Stacked: from the details window (its button), then from the card's menu (Edit...), each time a value no row had
  S.textcardsgrpstackoff = async function () {
    await bandsUp(); await view(1200, 700); await goCards({ title: 'PROTOCOL NO.', fields: ['PROTOCOL TYPE', 'TITLE'] }); await openBand('[Blank]'); await sleep(300);
    sc().scrollTop = 300; await sleep(200);
    var card = Array.prototype.filter.call(hostC().querySelectorAll('.pnb-card'), function (c) { var r = c.getBoundingClientRect(); return r.top > 150 && r.bottom < 690; })[0], row = rowAt(card), none = !fieldBtn(card, 'nextstep');
    clickEl(card.querySelector('.pnb-card-title')); await until(function () { return detEl() && detEl().getClientRects().length > 0; }, 3000); await sleep(300);
    var b = fieldBtn(detEl(), 'nextstep'), y0 = sc().scrollTop;
    b.focus(); await sleep(60); await kEnter(); await until(boxIn, 3000); await sleep(120); await realText('Zebra crossing'); await sleep(60); await kEnter();
    var ok = await movedTo(row, 'Zebra crossing'), w = wOf('Zebra crossing'), c2 = cardOfRow(row), b2 = fieldBtn(detEl(), 'nextstep');
    rec('DW-window', none && ok && detEl().getClientRects().length > 0 && +detEl().querySelector('.pnb-cdet-card').getAttribute('data-row') === row && !!b2 && act() === b2, 'field on the card ' + !none + ' moved ' + ok + ' focus ' + desc(act()));
    rec('DW-band', !!w && w.classList.contains('open') && !!c2 && w.contains(c2), pathsNow());
    rec('DW-say', said() === 'Moved to Zebra crossing', said());
    rec('DW-lit', !!c2 && /journal-row-flash/.test(c2.className), c2 ? c2.className : 'no card');
    rec('DW-view', inView(c2), 'card top ' + top_(c2) + ', page ' + y0 + ' -> ' + sc().scrollTop);
    await realKey('Escape', 'Escape', 27, ''); await sleep(400);
    rec('DW-close', detEl().getClientRects().length === 0 && act() === cardOfRow(row), desc(act()));
    // the card's menu
    card = Array.prototype.filter.call(wOf('[Blank]').querySelectorAll('.pnb-card'), function (c) { var r = c.getBoundingClientRect(); return r.top > 100 && r.bottom < 690; })[0]; row = rowAt(card);
    card.focus({ preventScroll: true }); await sleep(60); await realKey('F10', 'F10', 121, '', 8); await until(menuEl, 3000); await sleep(150);
    var it = actItem('field-nextstep'); if (it) { it.focus(); await sleep(60); await realKey('ArrowRight', 'ArrowRight', 39, ''); await until(function () { return !!subItem('Edit\u2026'); }, 2000); await sleep(60); await menuTo('Edit\u2026'); await kEnter(); }
    var up = await until(boxIn, 3000); await sleep(120); await realText('Alpha team'); await sleep(60); await kEnter(); await sleep(200);
    var mid = desc(act());
    ok = await movedTo(row, 'Alpha team'); w = wOf('Alpha team'); c2 = cardOfRow(row);
    rec('MN-band', !!it && up && ok && !!w && w.classList.contains('open') && !!c2 && w.contains(c2) && inView(c2), 'item ' + !!it + ' box ' + !!up + ' moved ' + ok + ' ' + pathsNow() + ' card top ' + top_(c2));
    rec('MN-say', said() === 'Moved to Alpha team', said());
    rec('MN-focus', !!c2 && act() === c2, 'after the save ' + mid + ', after the regroup ' + desc(act()) + ' wanted row ' + row);
    rec('MN-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
  };
  // a Board whose cards do not show the column, the value set in the details window: said, and the card and its lane lit behind it
  S.textcardsgrpboardwin = async function () {
    await bandsUp(); await view(1400, 760); await goCards({ title: 'PROTOCOL NO.', fields: ['PROTOCOL TYPE', 'TITLE'] }); await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300);
    var cs = laneOf('[Blank]').querySelectorAll('.pnb-card'), row = rowAt(cs[3]), none = !fieldBtn(cs[3], 'nextstep');
    clickEl(cs[3].querySelector('.pnb-card-title')); await until(function () { return detEl() && detEl().getClientRects().length > 0; }, 3000); await sleep(300);
    fieldBtn(detEl(), 'nextstep').focus(); await sleep(60); await kEnter(); await until(boxIn, 3000); await sleep(120); await realText('Call the PI'); await sleep(60); await kEnter();
    var ok = await movedTo(row, 'Call the PI'), c2 = cardOfRow(row), lh = laneOf('Call the PI').querySelector('.pnb-cards-lanehead');
    rec('WB-say', none && ok && said() === 'Moved to Call the PI', 'field on the card ' + !none + ' moved ' + ok + ' said ' + said());
    rec('WB-lit', !!c2 && /journal-row-flash/.test(c2.className) && /journal-band-flash/.test(lh.className), (c2 ? c2.className : 'no card') + ' | ' + lh.className);
    rec('WB-window', detEl().getClientRects().length > 0 && +detEl().querySelector('.pnb-cdet-card').getAttribute('data-row') === row && act() === fieldBtn(detEl(), 'nextstep'), desc(act()));
    rec('WB-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
  };
  // a date, on Stacked: its new group opens and shows the card, the focus on its button
  S.datecardsgrpstack = async function () {
    await bandsUp(); await view(1200, 640); await goCards({ title: 'PROTOCOL NO.', pill: '__JOURNAL_FIELD__DUE', fields: ['PROTOCOL TYPE', 'TITLE'] });
    await openBand('[Blank]'); await sleep(300);
    sc().scrollTop = 500; await sleep(150);
    var card = visCard(hostC(), 'due', 150, 640), row = rowAt(card), was = grpName(row);
    fieldBtn(card, 'due').focus({ preventScroll: true }); await sleep(60); await kEnter(); await until(menuEl, 3000); await sleep(100);
    var on = await menuTo('Tomorrow'); if (!on) { var its = menuLabels(); } await kEnter();
    var ok = await until(function () { return grpName(row) !== was; }, 4000); await sleep(700);
    var g = grpName(row), w = wOf(g);
    rec('DT-open', on && ok && !!w && w.classList.contains('open') && inView(cardOfRow(row)), 'on ' + on + ' ' + JSON.stringify(its || '') + ' moved ' + ok + ' to ' + g + ' top ' + top_(cardOfRow(row)) + ' page ' + sc().scrollTop);
    rec('DT-focus', act() === fieldBtn(cardOfRow(row), 'due') && said() === 'Moved to ' + g, desc(act()) + ' said ' + said());
    rec('DT-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
  };
  // both at once: grouped by the column, with a highlight rule on it (the rule's pass draws the cards before and after the regroup)
  async function ruled(board) {
    await bandsUp(); await view(1200, 640); await goCards(CFG);
    var id = board ? 'GB' : 'GH', root = null;
    await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300); if (!board) { sc().scrollTop = 700; await sleep(150); }
    root = board ? laneOf('[Blank]') : hostC();
    var card = visCard(root, 'nextstep', 150, 640), row = rowAt(card), prev = card.previousElementSibling, prow = rowAt(prev), p0 = getComputedStyle(card.querySelector('.pnb-card-pill')).backgroundColor;
    fieldBtn(card, 'nextstep').focus({ preventScroll: true }); await sleep(60);
    await kEnter(); await until(boxIn, 3000); await sleep(120); await realText('Call the PI'); await sleep(60); await kEnter();
    await sleep(500);   // the rule's pass, before the regroup
    var mid = desc(act()), midok = act() === fieldBtn(cardOfRow(row), 'nextstep');
    var ok = await movedTo(row, 'Call the PI'); await sleep(400);
    var c2 = cardOfRow(row), p1 = c2 ? getComputedStyle(c2.querySelector('.pnb-card-pill')).backgroundColor : '';
    rec(id + '-pill', ok && p0 === 'rgb(214, 229, 250)' && p1 === 'rgb(251, 217, 214)', 'moved ' + ok + ' ' + p0 + ' -> ' + p1);
    rec(id + '-focus', midok && act() === fieldBtn(c2, 'nextstep') && inView(c2), 'before the regroup ' + mid + ', after ' + desc(act()) + ' wanted row ' + row + ' top ' + top_(c2));
    rec(id + '-say', said() === 'Moved to Call the PI', said());
    rec(id + '-errs', !(window.__errors || []).length, JSON.stringify(window.__errors));
  }
  S.textcardsgrphlstack = async function () { await ruled(false); };
  S.textcardsgrphlboard = async function () { await ruled(true); };
  // ---- the review of these fixes (names ending in q: a search typed) --------------------------------------------------
  async function filterNow(q) { $('#tableSearch').val(q); JR.runTableSearch(); await sleep(1100); }
  function noErrs(id) { rec(id + '-errs', !(window.__errors || []).length, JSON.stringify(window.__errors)); }
  // a note box opened with the keys on the n-th card of the cards under root that takes a note and has no Next step; its row
  async function writeOn(root, n, txt, row) {
    var card = row != null ? cardOfRow(row) : Array.prototype.filter.call(root.querySelectorAll('.pnb-card'), function (c) { return c.querySelector('.journal-rownote-addbtn') && fieldBtn(c, 'nextstep').classList.contains('is-empty'); })[n];
    card.scrollIntoView({ block: 'center' }); await sleep(200);
    card.querySelector('.journal-rownote-addbtn').focus({ preventScroll: true }); await sleep(60); await kEnter(); await sleep(300); await realText(txt); await sleep(150);
    return rowAt(card);
  }
  function noteIn(row) { var c = cardOfRow(row); return c ? c.querySelector('.journal-rownote-input') : null; }
  async function other(i, v) { setServer(i, v); await quietReload(function () { return grpName(i) === v; }); await sleep(900); }
  // the search in groups drawn again 0.7 s late, as on a big report (the timers set right after each rebuild); returns what puts it back
  function lateSearch() {
    var st = window.setTimeout, slow = false;
    window.setTimeout = function () { var a = Array.prototype.slice.call(arguments); if (slow) a[1] = (a[1] || 0) + 700; return st.apply(window, a); };
    $(document).on('penumbra:groupedRendered.late', function () { slow = true; st(function () { slow = false; }, 60); });
    return function () { $(document).off('.late'); window.setTimeout = st; };
  }
  // the value takes its record out of the search (Next step = empty): its group's heading does not show at all, so the card now in its place takes the focus
  S.textcardsgrpstackfilterq = async function () {
    await bandsUp(); await view(1200, 640); await goCards(CFG); await openBand('[Blank]'); await sleep(300); await filterNow('NEXT STEP = empty');
    sc().scrollTop = 500; await sleep(150);
    for (var i = 0; i < 2; i++) {
      var card = i ? act().closest('.pnb-card') : visCard(hostC(), 'nextstep', 200, 640), row = rowAt(card), next = card ? rowAt(card.nextElementSibling) : null, y0 = sc().scrollTop;
      if (card) await kbText(fieldBtn(card, 'nextstep'), 'Call the PI');
      var ok = !!card && await movedTo(row, 'Call the PI'); await sleep(900);
      rec(i ? 'RA-again' : 'RA-focus', ok && !cardOfRow(row) && rowAt(act()) === next && Math.abs(sc().scrollTop - y0) < 200, 'row ' + row + ' moved ' + ok + ', wanted row ' + next + ', focus ' + desc(act()) + ', page ' + y0 + ' -> ' + sc().scrollTop);
    }
    noErrs('RA');
  };
  // groups that take over four seconds to draw (here: the clock moved on)
  S.textcardsgrpstackslow = async function () {
    var C = window.Penumbra.cards, r0 = C.regroup, d0 = Date.now;
    C.regroup = function () { var o = r0.apply(this, arguments); Date.now = function () { return d0() + 5000; }; setTimeout(function () { Date.now = d0; }, 0); return o; };
    await bandsUp(); await view(1200, 640); await goCards(CFG); await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300); sc().scrollTop = 700; await sleep(150);
    var card = visCard(hostC(), 'nextstep', 200, 640), row = rowAt(card);
    await kbText(fieldBtn(card, 'nextstep'), 'Call the PI');
    var ok = await movedTo(row, 'Call the PI');
    rec('RB-focus', ok && !!cardOfRow(row) && act() === fieldBtn(cardOfRow(row), 'nextstep'), 'moved ' + ok + ' row ' + row + ' focus ' + desc(act()));
    noErrs('RB');
  };
  // a note being written while someone else's value draws the groups again: Stacked, then a List (there a reply: what it answers is kept too)
  S.textcardsgrpstacknote = async function () {
    await bandsUp(); await view(1200, 640); await goCards(CFG); await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300);
    var row = await writeOn(wOf('[Blank]'), 3, 'My long note'), t0 = top_(cardOfRow(row)), was = cardOfRow(row);
    await other(34, 'Call the PI');
    rec('RC-text', !was.isConnected && !!noteIn(row) && noteIn(row).textContent === 'My long note' && act() === noteIn(row) && Math.abs(top_(cardOfRow(row)) - t0) <= 3, 'box ' + (noteIn(row) ? JSON.stringify(noteIn(row).textContent) : 'gone') + ' focus ' + desc(act()) + ' top ' + t0 + ' -> ' + top_(cardOfRow(row)));
    await realText(' goes on'); await sleep(100);
    rec('RC-goeson', !!noteIn(row) && noteIn(row).textContent === 'My long note goes on', noteIn(row) ? JSON.stringify(noteIn(row).textContent) : 'gone');
    noErrs('RC');
  };
  S.textcardsgrplistreply = async function () {
    await bandsUp(); await view(1200, 900); await goCards(CFG); window.Penumbra.groupList.select('Call the PI'); await sleep(600);
    var b = cardOfRow(2).querySelector('.journal-rownote-reply-btn'); b.focus(); await sleep(60); await kEnter(); await sleep(400); await realText('Thanks, I will'); await sleep(150);
    var to = function () { var i = noteIn(2), d = i && $(i.closest('.journal-rownote-inline')).data('replyTo'); return d ? String(d.id) : 'none'; }, r0 = to();
    await other(34, 'Call the PI');
    rec('RR-reply', r0 !== 'none' && to() === r0 && noteIn(2).textContent === 'Thanks, I will' && act() === noteIn(2), 'answers ' + r0 + ' -> ' + to() + ', focus ' + desc(act()));
    var pb = cardOfRow(2).querySelector('.journal-rownote-post'); window.__J.posts.length = 0; pb.focus(); await sleep(60); await kEnter(); await sleep(500);
    rec('RR-post', window.__J.posts.some(function (x) { return x && x.action === 'add' && String(x.parent_id) === r0; }), JSON.stringify(window.__J.posts).slice(0, 700));
    noErrs('RR');
  };
  // ...with a search typed, which runs a moment after the groups are drawn: the keys pressed until then are the note's
  S.textcardsgrpstacknoteq = async function () {
    var seen = [];
    await bandsUp(); await view(1200, 640); await goCards(CFG); await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300); await filterNow('study');
    var row = await writeOn(wOf('[Blank]'), 3, 'My long note'), back = lateSearch();
    $(document).one('penumbra:groupedRendered', function () { Promise.resolve().then(function () { seen.push(act() === noteIn(row) ? 'the note' : desc(act())); }); });   // (once the regroup's own run is over: a key may come next, before any frame)
    await other(34, 'Call the PI'); await sleep(900); back();
    rec('RN-keys', seen.join() === 'the note', 'right after the groups were drawn the focus was on ' + seen.join());
    rec('RN-text', !!noteIn(row) && noteIn(row).textContent === 'My long note' && act() === noteIn(row), 'box ' + (noteIn(row) ? JSON.stringify(noteIn(row).textContent) : 'gone') + ' focus ' + desc(act()));
    noErrs('RN');
  };
  // ...its card far down a group, which shows because of the search alone (the groups are drawn whole first, 200 cards of each)
  S.textcardsgrpstackbigq = async function () {
    await bandsUp(); await view(1200, 640); await goCards(CFG);
    var names = Array.prototype.map.call(document.querySelectorAll('#groupedResultsContainer > .group-wrapper > .group-header .group-name'), function (n) { return n.textContent.trim(); }), mid = '';
    for (var i = 0; i < names.length; i++) await openBand(names[i]);
    await sleep(500); await filterNow('TITLE /study 26/');
    var row = await writeOn(null, 0, 'Half a thought', 262); act().blur(); await sleep(60);
    $(document).one('penumbra:groupedRendered', function () { Promise.resolve().then(function () { mid = wOf('Call the PI').querySelectorAll('.pnb-card').length + ' cards, its own ' + (cardOfRow(row) ? 'with them' : 'not'); }); });
    await other(34, 'Call the PI'); await sleep(900);
    rec('RH-kept', /its own not/.test(mid) && !!noteIn(row) && noteIn(row).textContent === 'Half a thought', 'before the search ran: ' + mid + '; box ' + (noteIn(row) ? JSON.stringify(noteIn(row).textContent) : 'closed'));
    noErrs('RH');
  };
  // ...its own row moved, to a group that is closed: the box is folded away, its text comes back with the next one
  S.textcardsgrpstackgone = async function () {
    await bandsUp(); await view(1200, 640); await goCards(CFG); await openBand('[Blank]'); await sleep(400);
    var row = await writeOn(wOf('[Blank]'), 3, 'Before it went');
    await other(row, 'Call the PI');
    var gone = !cardOfRow(row), left = document.querySelectorAll('.is-composing').length;
    await openBand('Call the PI'); await sleep(300); await writeOn(null, 0, '', row);
    rec('RQ-kept', gone && left === 0 && !!noteIn(row) && noteIn(row).textContent === 'Before it went', 'card gone ' + gone + ', boxes left ' + left + ', the next one: ' + (noteIn(row) ? JSON.stringify(noteIn(row).textContent) : 'none'));
    noErrs('RQ');
  };
  // a row in two groups: the focus goes with the copy it was on
  S.textcardsgrpnestmulti = async function () {
    await bandsUp(); await view(1200, 700); await goCards(CFG);
    async function openPath(p) { var parts = p.split('|||'), at = ''; for (var i = 0; i < parts.length; i++) { at = at ? at + '|||' + parts[i] : parts[i]; var w = document.querySelector('#groupedResultsContainer .group-wrapper[data-group-path="' + CSS.escape(at) + '"]'); if (w && !w.classList.contains('open')) { clickEl(headOfBand(w)); await sleep(450); } } }
    await openPath('Exempt|||Call the PI'); await openPath('Exempt|||[Blank]'); await openPath('Shared|||Call the PI'); await openPath('Shared|||[Blank]'); await sleep(300);
    var card = Array.prototype.filter.call(document.querySelector('.group-wrapper[data-group-path="Shared|||[Blank]"]').querySelectorAll('.pnb-card'), function (c) { return fieldBtn(c, 'nextstep').classList.contains('is-empty') && rowAt(c) < 18; })[2], row = rowAt(card);
    card.scrollIntoView({ block: 'center' }); await sleep(200);
    await kbText(fieldBtn(card, 'nextstep'), 'Call the PI');
    var ok = await until(function () { var trs = document.querySelectorAll('#groupedResultsContainer tr[data-row-index="' + row + '"]'); return trs.length === 2 && Array.prototype.every.call(trs, function (tr) { return /Call the PI$/.test(tr.closest('.group-wrapper').getAttribute('data-group-path')); }); }, 4000); await sleep(700);
    var fw = act().closest('.group-wrapper');
    rec('RD-copy', ok && rowAt(act()) === row && !!fw && fw.getAttribute('data-group-path') === 'Shared|||Call the PI' && inView(act()), 'moved ' + ok + ' row ' + row + ' focus ' + desc(act()) + ' in ' + (fw ? fw.getAttribute('data-group-path') : '-') + ' top ' + top_(act()));
    noErrs('RD');
  };
  // a second change while the first regroup waits for its search: the place and the focus
  S.textcardsgrpstacktwiceq = async function () {
    await bandsUp(); await view(1200, 640); await goCards(CFG); await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300); await filterNow('study'); sc().scrollTop = 500; await sleep(150);
    var card = visCard(hostC(), 'nextstep', 100, 640), row = rowAt(card), y0 = top_(card), log = [], back = lateSearch();
    card.focus({ preventScroll: true }); await sleep(60); await realKey('Shift', 'ShiftLeft', 16, ''); fieldBtn(card, 'nextstep').focus({ preventScroll: true }); await sleep(100);
    $(document).on('penumbra:groupedRendered.rv', function () { log.push('drawn'); if (log.length === 1) setTimeout(function () { setServer(33, 'Call the PI'); window.Penumbra.journalHost.reload({ quiet: true }); }, -640); });   // (60 ms after the first)
    $(document).on('penumbra:groupedSearched.rv', function () { log.push('searched'); });
    setServer(34, 'Call the PI'); window.Penumbra.journalHost.reload({ quiet: true });
    await sleep(4500); $(document).off('.rv'); back();
    rec('RU-place', grpName(33) === 'Call the PI' && grpName(34) === 'Call the PI' && Math.abs(top_(cardOfRow(row)) - y0) <= 3, 'card top ' + y0 + ' -> ' + top_(cardOfRow(row)) + ', ' + log.join(' '));
    rec('RU-focus', act() === fieldBtn(cardOfRow(row), 'nextstep'), 'row ' + row + ' focus ' + desc(act()));
    noErrs('RU');
  };
  // a note being written on the second of a row's two cards: a plain redraw and a regroup leave it there
  S.textcardsgrpnestmultinote = async function () {
    await bandsUp(); await view(1200, 700); await goCards(CFG);
    async function openPath(p) { var parts = p.split('|||'), at = ''; for (var i = 0; i < parts.length; i++) { at = at ? at + '|||' + parts[i] : parts[i]; var w = document.querySelector('#groupedResultsContainer .group-wrapper[data-group-path="' + CSS.escape(at) + '"]'); if (w && !w.classList.contains('open')) { clickEl(headOfBand(w)); await sleep(450); } } }
    await openPath('Exempt|||Call the PI'); await openPath('Exempt|||[Blank]'); await openPath('Shared|||Call the PI'); await openPath('Shared|||[Blank]'); await sleep(300);
    function at() { var i = document.querySelector('#pnbCardsHost .is-composing .journal-rownote-input'), w = i && i.closest('.group-wrapper'); return i ? (w ? w.getAttribute('data-group-path') : '-') + ' row ' + rowAt(i) + ' ' + JSON.stringify(i.textContent) + (act() === i ? '' : ' not focused') + ' top ' + top_(i) : 'no box'; }
    await writeOn(document.querySelector('.group-wrapper[data-group-path="Shared|||[Blank]"]'), 3, 'My long note'); var p0 = at();
    window.Penumbra.cards.redraw(); await sleep(500); var p1 = at();
    await other(34, 'Call the PI'); var p2 = at();
    rec('RM-redraw', /^Shared/.test(p0) && p1 === p0, p0 + ' -> ' + p1);
    rec('RM-regroup', /^Shared/.test(p0) && p2 === p0, p0 + ' -> ' + p2);
    noErrs('RM');
  };
  // a List under a report's header, the page scrolled to its frame: a resize, someone else's value and the reader's own (cards, then tables)
  async function listPage(tag, cards) {
    var GL = window.Penumbra.groupList, out = [[], [], []], bad = [0, 0, 0], hs = [40, 480], vals = [34, 33], i, p0;
    await bandsUp(); await view(1200, 900); if (cards) await goCards(CFG); else { tidy(); await sleep(300); }
    var hd = document.createElement('div'); hd.style.cssText = 'height:0;overflow:hidden'; document.body.insertBefore(hd, document.body.firstChild);
    GL.select('[Blank]'); await sleep(900);
    function box() { return document.querySelector('.group-wrapper.pnb-gl-sel > .group-content'); }
    function end() { sc().scrollTop = 5000; }
    function item(r) { return cards ? cardOfRow(r) : box().querySelector('tr[data-row-index="' + r + '"]'); }
    function note(k, h, x) { out[k].push(h + ': ' + Math.round(p0) + ' -> ' + Math.round(sc().scrollTop) + (x || '')); if (p0 < h || Math.abs(sc().scrollTop - p0) > 3) bad[k]++; }
    for (i = 0; i < hs.length; i++) {
      hd.style.height = hs[i] + 'px'; await sleep(400); end(); await sleep(200); p0 = sc().scrollTop;
      $(window).trigger('resize'); await sleep(400); note(0, hs[i]);
      end(); await sleep(200); p0 = sc().scrollTop;
      await other(vals[i], 'Call the PI'); note(1, hs[i], grpName(vals[i]) === 'Call the PI' ? '' : ' not moved');
      end(); box().scrollTop = 200; await sleep(200); p0 = sc().scrollTop;
      var br = box().getBoundingClientRect(), l = Array.prototype.filter.call(box().querySelectorAll(cards ? '.pnb-card' : 'tbody tr[data-row-index]'), function (c) { var r = c.getBoundingClientRect(), b = c.querySelector('.journal-field-cell[data-toggle-key="nextstep"]'); return r.top > br.top + 120 && r.bottom < br.bottom - 60 && b && b.classList.contains('is-empty'); });
      var id = function (x) { return +(x.getAttribute('data-row') || x.getAttribute('data-row-index')); }, row = id(l[4]), prow = id(l[3]), t0 = top_(l[3]);
      await msText(l[4].querySelector('.journal-field-cell[data-toggle-key="nextstep"]'), 'Call the PI');
      await until(function () { return grpName(row) === 'Call the PI'; }, 4000); await sleep(900);
      note(2, hs[i], ' row ' + prow + ' top ' + t0 + ' -> ' + top_(item(prow)) + (grpName(row) === 'Call the PI' ? '' : ' not moved')); if (Math.abs(top_(item(prow)) - t0) > 3) bad[2]++;
    }
    rec(tag + '-measure', !bad[0], out[0].join(', ')); rec(tag + '-regroup', !bad[1], out[1].join(', ')); rec(tag + '-own', !bad[2], out[2].join(', '));
    noErrs(tag);
  }
  S.textcardsgrplistpage = async function () { await listPage('LP', true); };
  S.textgrplistpage = async function () { await listPage('LT', false); };
  // ---- patch_ints.py and patch_opts.py (ntsweep): run after p_cards.js, with its helpers ----
  // the table, grouped by a text column: a value set from a row's right-click menu opens and lights the row's new group, also while the
  // column is hidden, whose cells are not drawn
  S.textgrphid = async function () {
    await bandsUp(); await view(1200, 700);
    var none = wOf('[Blank]'), rows;
    async function set(row, txt) {
      var tr = document.querySelector('#groupedResultsContainer tr[data-row-index="' + row + '"]');
      rclick(tr.querySelector('td:not(.journal-field-col):not([style*="none"])')); await until(function () { return !!actItem('field-nextstep'); }, 3000); await sleep(100);
      var it = actItem('field-nextstep'); if (!it) return 'no item in the menu';
      clickEl(it); await until(function () { return !!subItem('Edit\u2026'); }, 2500); if (!subItem('Edit\u2026')) return 'no submenu: ' + JSON.stringify(subLabels()); clickEl(subItem('Edit\u2026'));
      await until(boxIn, 3000); await sleep(120); await realText(txt); await sleep(60); await kEnter();
      var lit = false, w; await until(function () { w = wOf(txt); if (w && w.querySelector('.journal-band-flash')) lit = true; return lit && grpName(row) === txt; }, 4000); await sleep(500);
      var t2 = document.querySelectorAll('#groupedResultsContainer tr[data-row-index="' + row + '"]'); t2 = t2[t2.length - 1];
      return grpName(row) + (w ? (w.classList.contains('open') ? ' open' : ' closed') : ' none') + ', row shown ' + !!(t2 && t2.getClientRects().length) + ', lit ' + lit;
    }
    if (!none.classList.contains('open')) { clickEl(none.querySelector(':scope > .group-header')); await sleep(500); }
    var still = 0, sy = window.scrollY; for (var k = 0; k < 80 && still < 6; k++) { await sleep(50); still = window.scrollY === sy ? still + 1 : 0; sy = window.scrollY; }   // the page glides to an opened band, and a scroll closes a menu
    rows = none.querySelectorAll('tr[data-row-index]');
    var a = +rows[1].getAttribute('data-row-index'), b = +rows[3].getAttribute('data-row-index');
    var r1 = await set(a, 'Zebra crossing');
    rec('HID-shown', r1 === 'Zebra crossing open, row shown true, lit true', r1);
    function shownTh() { return Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper.open th[data-column="' + XS + '"]'), function (h) { return h.getClientRects().length; })[0]; }
    var hth = shownTh(), hi = null;
    if (hth) { rclick(hth); await until(function () { return !!menuEl(); }, 2000); hi = Array.prototype.filter.call(document.querySelectorAll('.pnb-hm [data-act]'), function (x) { return /^hide/.test(x.getAttribute('data-act')); })[0]; if (hi) { clickEl(hi); await sleep(1200); } }
    var hid = !!hi && !shownTh(), r2 = await set(b, 'Alpha team');
    rec('HID-hidden', hid && r2 === 'Alpha team open, row shown true, lit true', 'hidden ' + hid + ': ' + r2);
  };
  // the cards' PDF: a field and the big number wear a Highlight rule's swatch, whose colour is a variable with its value in it
  S.textcardshlpdfield = async function () {
    var C = window.Penumbra.cards, J = window.jspdf && window.jspdf.jsPDF; if (!J) { rec('PF-lib', false, 'no jsPDF'); return; }
    async function pagesOf(cfg) {
      await goCards(cfg); await sleep(400);
      var doc = new J({ unit: 'pt', format: 'letter' }), log = [], fill = null, ink = null, out = [];
      ['text', 'rect', 'roundedRect', 'setFillColor', 'setTextColor'].forEach(function (k) { var o = doc[k]; doc[k] = function () { log.push([k, Array.prototype.slice.call(arguments)]); return o.apply(doc, arguments); }; });
      C.pdfPages(doc);
      log.forEach(function (l) { if (l[0] === 'setFillColor') fill = l[1].slice(0, 3); else if (l[0] === 'setTextColor') ink = l[1].slice(0, 3); else if (l[0] === 'text') out.push({ t: [].concat(l[1][0]).join(' ').trim(), ink: ink }); else out.push({ box: l[0], fill: fill }); });
      return out;
    }
    function at(o, txt) { for (var i = 0; i < o.length; i++) if (o[i].t === txt) { var b = null; for (var j = i - 1; j >= 0 && !o[j].t; j--) b = o[j]; return { ink: o[i].ink, fill: b && b.fill }; } return null; }
    var f = at(await pagesOf({ title: 'PROTOCOL NO.', fields: [XS.toUpperCase(), 'PROTOCOL TYPE'] }), 'Call the PI');
    rec('PF-field', !!f && JSON.stringify(f.ink) === '[198,40,40]' && JSON.stringify(f.fill) === '[251,217,214]', JSON.stringify(f));
    var g = at(await pagesOf({ title: 'PROTOCOL NO.', big: XS.toUpperCase(), fields: ['PROTOCOL TYPE'] }), 'Call the PI');
    rec('PF-big', !!g && JSON.stringify(g.ink) === '[198,40,40]', JSON.stringify(g));
  };
  // ---- patch_live_more.py (ntsweep): run after p_cards.js, with its helpers. A note being written on a card in the groups when a step empties
  // the groups: Remove Grouping, another Group by, a pivot, the report run again, a snapshot ----
  async function heldNote(txt) {
    await bandsUp(); await view(1200, 640); await goCards(CFG); await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300);
    return writeOn(wOf('[Blank]'), 3, txt);
  }
  // the text in the row's box: open in its card, or (its card drawn anew, or its group closed) back when the box is opened again
  async function textOf(row) {
    if (noteIn(row)) return 'open: ' + noteIn(row).textContent;
    if (!cardOfRow(row)) return 'no card';
    await writeOn(null, 0, '', row); return 'kept: ' + (noteIn(row) ? noteIn(row).textContent : 'nothing');
  }
  function bandOfRow(row) { var tr = document.querySelector('#groupedResultsContainer tr[data-row-index="' + row + '"]'), w = tr && tr.closest('.group-wrapper'); return w ? w.querySelector(':scope > .group-header .group-name').textContent.trim() : ''; }
  // Remove Grouping: into the row's flat card, the caret where it was
  S.textcardsgrpstackungroup = async function () {
    var row = await heldNote('My long note');
    for (var i = 0; i < 9; i++) await realKey('ArrowLeft', 'ArrowLeft', 37, '');
    JR.removeGrouping(); await until(function () { return !document.body.classList.contains('group-mode-active') && !!cardOfRow(row); }, 5000); await sleep(900);
    var had = act() === noteIn(row); await realText('very '); await sleep(120);
    rec('HO-ungroup', await textOf(row) === 'open: My very long note', await textOf(row) + ', focus in it ' + had + ', now ' + desc(act()));
    noErrs('HO1');
  };
  // another Group by, by a column's menu or the dialog
  S.textcardsgrpstackother = async function () {
    var row = await heldNote('My long note'), was = document.querySelector('#groupedResultsContainer .group-wrapper');
    window.Penumbra.groupByColumn('PROTOCOL TYPE'); await until(function () { return !was.isConnected && !!document.querySelector('#groupedResultsContainer .group-wrapper'); }, 5000); await sleep(900);
    await openBand(bandOfRow(row)); await sleep(500);
    rec('HO-other', / My long note$/.test(await textOf(row)), 'in ' + bandOfRow(row) + ': ' + await textOf(row));
    noErrs('HO2');
  };
  // a pivot in the groups' place, then back to the rows
  S.textcardsgrpstackpivot = async function () {
    var row = await heldNote('My long note');
    JR.get('_leaveGroupModeForPivot')(); window.Penumbra.cards.sync(); await sleep(300);
    $('#resultsTable').show(); JR.applyPagination(); await until(function () { return !!cardOfRow(row); }, 4000); await sleep(600);
    rec('HO-pivot', / My long note$/.test(await textOf(row)), await textOf(row));
    noErrs('HO3');
  };
  // the report run again: its rows cleared, then there again
  S.textcardsgrpstackrerun = async function () {
    var row = await heldNote('My long note'), rows = JR.master();
    JR.get('clearResultsUI')({ keepTitle: true }); await sleep(300);
    JR.put('masterRowData', rows); JR.rebuildTableFromMasterData(); $('#resultsTable').show(); JR.applyPagination(); await until(function () { return !!cardOfRow(row); }, 4000); await sleep(600);
    rec('HO-rerun', / My long note$/.test(await textOf(row)), await textOf(row));
    noErrs('HO4');
  };
  // a snapshot opened: the box is not kept with the groups' markup, and its text is there when the report is back
  S.textcardsgrpstacksnap = async function () {
    var row = await heldNote('My long note'), rows = JR.master(), snap;
    snap = { name: 'Old', timestamp: '2026-12-01T10:00:00Z', compressedData: JR.get('compressString')(JSON.stringify(rows.slice(0, 5).map(function (m) { var o = {}; m.forEach(function (v, k) { o[k] = v; }); return { rowData: o }; }))) };
    JR.get('loadSnapshotData')(snap); await until(function () { return JR.get('isViewingSnapshot') === true; }, 6000); await sleep(900);
    var st = JR.get('originalDataBeforeSnapshot'), dead = !!st && /is-composing/.test(String(st.groupedHTML));
    rec('HO-snap-markup', !!st && !dead, 'the view kept ' + (st ? 'has ' + (dead ? 'an' : 'no') + ' open box in it' : 'is none'));
    var api = JR.get('restoreOriginalData'); api(); await until(function () { return !JR.get('isViewingSnapshot'); }, 6000); await sleep(1500);
    if (document.body.classList.contains('group-mode-active')) { await openBand('Call the PI'); await openBand('[Blank]'); await sleep(500); }
    rec('HO-snap', / My long note$/.test(await textOf(row)), 'grouped ' + document.body.classList.contains('group-mode-active') + ': ' + await textOf(row));
    noErrs('HO5');
  };
  // ...Run pressed for real: the groups are emptied before the rows are cleared
  async function openAgain() { await openBand('Call the PI'); await openBand('[Blank]'); await sleep(500); }
  function tickOf(row) { var i = noteIn(row), b = i && i.closest('.journal-rownote-panel, .journal-rownote-inline').querySelector('.journal-rownote-private'); return b ? b.checked : null; }
  async function runIt() {
    var q = window.__queryDone, d = JR.get('_pnbRgvDone');
    $('#executeQuery').click(); await until(function () { return window.__queryDone > q; }, 15000);
    await until(function () { return JR.get('_pnbRgvDone') !== d; }, 6000); await until(function () { return !window.__jPending; }, 5000); await sleep(900);
  }
  S.textcardsgrpstackrun = async function () {
    var row = await heldNote('My long note'), was = cardOfRow(row);
    await runIt(); await openAgain();
    rec('HO-run', !was.isConnected && / My long note$/.test(await textOf(row)), 'drawn anew ' + !was.isConnected + ': ' + await textOf(row));
    noErrs('HO6');
  };
  // a List, the note ticked Private: its text and its tick
  async function listNote(txt) {
    window.Penumbra.journalPrivate.setReady(true);   // (the harness's own answers do not say that notes can be private)
    await bandsUp(); await view(1200, 900); await goCards(CFG); window.Penumbra.groupList.select('[Blank]'); await sleep(600);
    var row = await writeOn(document.querySelector('#groupedResultsContainer .group-wrapper.pnb-gl-sel > .group-content'), 1, txt), i = noteIn(row), b = i && i.closest('.journal-rownote-panel, .journal-rownote-inline').querySelector('.journal-rownote-private');
    if (b && !b.checked) { b.checked = true; b.dispatchEvent(new Event('change', { bubbles: true })); window.Penumbra.journalPrivate.setPref(false); }   // (this note's alone: not what the next box starts with)
    await sleep(120); return row;
  }
  S.textcardsgrplistrun = async function () {
    var row = await listNote('Only for me'), was = cardOfRow(row), t0 = tickOf(row), s;
    await runIt(); window.Penumbra.groupList.select('[Blank]'); await sleep(700); s = await textOf(row);
    rec('HO-list-run', t0 === true && !was.isConnected && / Only for me$/.test(s) && tickOf(row) === true, 'ticked ' + t0 + ' -> ' + tickOf(row) + ', drawn anew ' + !was.isConnected + ': ' + s);
    noErrs('HO7');
  };
  // a List made a Board in the grouping dialog; Stacked groups made one with another Group by (they are drawn anew, the Board already picked)
  async function toLanes(tag, row, levels) {
    var was = cardOfRow(row), t0 = tickOf(row), txt = noteIn(row).textContent, s;
    if (!document.getElementById('groupLayout')) $('body').append('<input type="hidden" id="groupLayout" value="list">');   // (the harness's dialog lacks it)
    window.__SPEC = { v: 1, levels: levels || (JR.get('currentGroupingColumns') || []).slice(), agg: null, sort: 'label|asc', limit: null, startDepth: 0 };
    JR.get('_groupApplySnapshotToDialog(window.__SPEC)'); $('#groupLayout').val('board'); $('#confirmGroupingBtn').click();
    await until(function () { return !!hostC().querySelector('.pnb-cards-board .pnb-cards-lane'); }, 6000); await sleep(900);
    for (var i = 0, sh; i < 9 && (sh = hostC().querySelector('.pnb-cards-lane.is-closed .pnb-cards-grptoggle')); i++) { clickEl(sh); await sleep(350); }   // (lanes come closed, as their groups do)
    s = await textOf(row);
    rec(tag, !was.isConnected && !!hostC().querySelector('.pnb-cards-board') && s.slice(-txt.length - 1) === ' ' + txt && tickOf(row) === t0, 'ticked ' + t0 + ' -> ' + tickOf(row) + ', a board ' + !!hostC().querySelector('.pnb-cards-board') + ': ' + s);
  }
  S.textcardsgrplistlanes = async function () { var row = await listNote('Only for me'); await toLanes('HO-lanes', row); rec('HO-lanes-tick', tickOf(row) === true, 'ticked ' + tickOf(row)); noErrs('HO8'); };
  S.textcardsgrpstacklanes = async function () { await toLanes('HO-lanes-other', await heldNote('My long note'), ['PROTOCOL TYPE']); noErrs('HO11'); };
  // a comparison with a snapshot, and of two of them, in the groups' place; then back to the report's own groups
  function snapOf(n, name) { return { name: name, timestamp: '2026-12-0' + n + 'T10:00:00Z', compressedData: JR.get('compressString')(JSON.stringify(JR.master().slice(0, 5 * n).map(function (m) { var o = {}; m.forEach(function (v, k) { o[k] = v; }); return { rowData: o }; }))) }; }
  async function compared(tag, go) {
    var row = await heldNote('My long note'), was = cardOfRow(row), cmp;
    if (!document.getElementById('manageSnapshotsLightbox')) $('body').append('<div id="manageSnapshotsLightbox"></div><template id="snapshotAnalysisTemplate"><div class="snapshot-analysis"></div></template>');   // (the harness lacks the dialog that fades out first, and the card's markup)
    go(); await until(function () { return document.body.classList.contains('snapshot-comparison-active') && !!document.getElementById('snapshotComparisonContainer'); }, 8000); await sleep(900);
    cmp = document.body.classList.contains('snapshot-comparison-active');
    $('#ungroupBtn').click(); await until(function () { return !document.body.classList.contains('snapshot-comparison-active') && document.body.classList.contains('group-mode-active'); }, 8000); await sleep(1200);   // (its Clear)
    if (document.body.classList.contains('group-mode-active')) await openAgain();
    rec(tag, cmp && !was.isConnected && / My long note$/.test(await textOf(row)), 'compared ' + cmp + ', grouped ' + document.body.classList.contains('group-mode-active') + ': ' + await textOf(row));
  }
  S.textcardsgrpstackcmp = async function () { await compared('HO-cmp', function () { JR.get('runComparisonAndDisplayGrouped')(snapOf(1, 'Old'), ['PROTOCOL NO.']); }); noErrs('HO9'); };
  S.textcardsgrpstackcmptwo = async function () { await compared('HO-cmp-two', function () { JR.get('runComparisonTwoSnapshots')(snapOf(1, 'Old'), snapOf(2, 'New'), ['PROTOCOL NO.']); }); noErrs('HO10'); };
  // ...and an answer that comes while the rows are away (2026-12-24, patch_live_fr.py): Post or Save pressed, then Run, and the server's word before
  // the rows are there again. The held box counted as a closed one: a text that was not saved came back twice, what was typed after Save was lost
  function late() {
    var real = jQuery.ajax, held = [], q = [], wait = true;   // every add and edit waits until it is told, the report's query too
    jQuery.ajax = function (a, b) {
      var o = typeof a === 'string' ? jQuery.extend({ url: a }, b || {}) : (a || {}), body = null, me = this, ar = arguments, d = jQuery.Deferred(), p = d.promise();
      p.abort = function () {};
      if (wait && /query\.php/.test(String(o.url || ''))) { q.push(function () { real.apply(me, ar).done(function () { d.resolve.apply(d, arguments); }); }); return p; }
      if (/manage_journal\.php/.test(String(o.url || '')) && typeof o.data === 'string') { try { body = JSON.parse(o.data); } catch (e) { body = null; } }
      if (!body || !/^(add|edit)$/.test(body.action)) return real.apply(this, arguments);
      held.push({ body: body, d: d }); return p;
    };
    return {
      held: held,
      sent: async function (go) { var n = held.length; clickEl(go); await until(function () { return held.length > n; }, 3000); await sleep(40); return held[n]; },
      no: async function (h) { h.d.reject({ status: 500, responseJSON: { status: 'error', message: 'busy' }, responseText: '{"status":"error","message":"busy"}' }, 'error'); await sleep(260); },
      ok: async function (h) {   // the note as the server has it from then on
        var J = window.__J, b = h.body, k = b.row_key;
        if (b.action === 'add') { (J.notes[k] = J.notes[k] || []).push({ ID: 990 + held.length, REPORT_ID: 7, SCOPE: 'row', ROW_KEY: k, NOTE_TEXT: b.note_text, CREATED_BY: 'lee', CREATED_AT: '2026-10-04 09:00:00', PARENT_ID: b.parent_id || null }); J.counts[k] = J.notes[k].length; }
        else Object.keys(J.notes).forEach(function (r) { J.notes[r].forEach(function (x) { if (String(x.ID) === String(b.note_id)) x.NOTE_TEXT = b.note_text; }); });
        h.d.resolve({ status: 'success', mention_results: [] }, 'success', { status: 200 }); await sleep(260);
      },
      away: async function () { $('#executeQuery').click(); await until(function () { return q.length && !document.querySelector('#groupedResultsContainer .group-wrapper'); }, 6000); await sleep(150); return !!q.length && !document.querySelector('.pnb-card'); },
      back: async function () {
        var n = window.__queryDone, g = JR.get('_pnbRgvDone'); wait = false; q.splice(0).forEach(function (f) { f(); });
        await until(function () { return window.__queryDone > n; }, 15000); await until(function () { return JR.get('_pnbRgvDone') !== g; }, 6000); await until(function () { return !window.__jPending; }, 5000); await sleep(900);
        await openAgain();
      }
    };
  }
  function postOf(row) { return cardOfRow(row).querySelector('.journal-rownote-post'); }
  function toastNow() { var o = document.getElementById('action_overlay'); return o ? o.textContent.replace(/\s+/g, ' ').trim() : ''; }
  var HELDSAY = 'busy What you wrote is kept in the row\u2019s notes.';
  // a post that fails meanwhile: said, and the text is in the box again, once; then one that is saved: the box is empty
  S.textcardsgrpstackrunpost = async function () {
    var row = await heldNote('My long note'), L = late(), h = await L.sent(postOf(row)), gone = await L.away(), s, t;
    await L.no(h); t = toastNow(); await L.back(); s = await textOf(row);
    rec('HO-fail', gone && /NOT SAVED: busy Your note is kept as a draft: open the row.s notes to post it again\./.test(t) && / My long note$/.test(s), 'the rows away ' + gone + ', said ' + JSON.stringify(t.slice(-200)) + '; ' + s);   // (with no rows its card is gone: the box closed, and its text is the row's draft)
    h = await L.sent(postOf(row)); rec('HO-fail-once', h.body.action === 'add' && h.body.note_text === 'My long note', JSON.stringify(h.body.note_text));
    gone = false; L = late(); gone = await L.away(); await L.ok(h); await L.back(); s = await textOf(row);
    rec('HO-land', gone && !/My long note/.test(s), s);
    noErrs('HO12');
  };
  // ...and while the box waits, off the page, for its row's next card (a pivot takes the groups' place): the words say that, and it is there again with the text
  S.textcardsgrpstackheldpost = async function () {
    var row = await heldNote('My long note'), L = late(), h = await L.sent(postOf(row)), n = 0, s, t;
    JR.get('_leaveGroupModeForPivot')(); n = window.Penumbra.cards.heldNotes().length; await L.no(h); t = toastNow(); window.Penumbra.cards.sync(); await sleep(300);
    $('#resultsTable').show(); JR.applyPagination(); await until(function () { return !!cardOfRow(row); }, 4000); await sleep(600); s = await textOf(row);
    rec('HO-held', n === 1 && t.replace(/'/g, '\u2019').indexOf('NOT SAVED: ' + HELDSAY) >= 0 && / My long note$/.test(s), n + ' box waits, said ' + JSON.stringify(t.slice(-200)) + '; ' + s);
    h = await L.sent(postOf(row)); rec('HO-held-once', h.body.action === 'add' && h.body.note_text === 'My long note', JSON.stringify(h.body.note_text));
    noErrs('HO16');
  };
  // words typed after Post, and the post is saved while the rows are away: those words alone are in the box
  S.textcardsgrpstackrunmore = async function () {
    var row = await heldNote('My long note'), L = late(), h = await L.sent(postOf(row)), gone, s;
    noteIn(row).focus(); await realKey('End', 'End', 35, ''); await realText(' and more'); await sleep(120); gone = await L.away(); await L.ok(h); await L.back(); s = await textOf(row);
    rec('HO-since', gone && /: ?My long note and more$/.test(s) && (h.body.note_text === 'My long note'), s);
    noErrs('HO13');
  };
  // an edit saved meanwhile, words typed since: the box still edits that note
  S.textcardsgrpstackrunedit = async function () {
    penumbra_vars.currentUserKey = 'lee';   // (the harness has nobody signed in)
    await bandsUp(); await view(1200, 640); await goCards(CFG); await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300);
    var L = late(), row = 2, h, gone, s, c = cardOfRow(row), e = c && c.querySelector('.journal-rownote-item[data-note-id="902"] .journal-rownote-edit-btn');
    if (!e) { rec('HO-edit', false, 'no Edit on the note: ' + (c ? c.textContent.replace(/\s+/g, ' ').slice(0, 300) : 'no card')); return; }
    clickEl(e); await sleep(300); noteIn(row).focus(); await realKey('End', 'End', 35, ''); await realText(' Then call.'); await sleep(120); h = await L.sent(postOf(row));
    await realText(' Or write.'); await sleep(120); gone = await L.away(); await L.ok(h); await L.back(); s = await textOf(row);
    c = cardOfRow(row).querySelector('.journal-rownote-reply-banner');
    rec('HO-edit', gone && h.body.action === 'edit' && /Follow up next week\. Then call\. Or write\.$/.test(s) && !!c && /^Editing your note/.test(c.textContent) && postOf(row).textContent === 'Save', 'sent ' + JSON.stringify(h.body.note_text) + '; ' + s + ', ' + (c ? JSON.stringify(c.textContent) : 'no line over the box') + ', button ' + postOf(row).textContent);
    noErrs('HO14');
  };
  // a Shared note's save that fails while the rows are away: its text is in the box again, once, and it starts from the text it was opened on
  S.textcardsgrpstackrunshared = async function () {
    window._penumbraJournalNotesMode = 'shared';
    await quietReload(function () { return true; }); await bandsUp(); await view(1200, 900); await goCards($.extend(true, {}, CFG, { size: 'large' }));   // (edited in place; a smaller card opens its window)
    await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300);
    var L = late(), row = 2, base = 'Follow up next week.', h, gone, s, t, n;
    function sbox() { var c = cardOfRow(row); return c ? c.querySelector('.pnb-sharednote-input') : null; }
    function saveOf() { return cardOfRow(row).querySelector('.pnb-sharednote-save'); }
    async function openS() { var b = cardOfRow(row) && cardOfRow(row).querySelector('.pnb-sharednote-editbtn'); if (!sbox() && b) { clickEl(b); await sleep(400); } return sbox(); }
    if (!await openS()) { rec('HO-shared', false, 'no box: ' + (cardOfRow(row) ? cardOfRow(row).textContent.replace(/\s+/g, ' ').slice(0, 400) : 'no card')); return; }
    sbox().focus(); await realKey('End', 'End', 35, ''); await realText(' Then sign.'); await sleep(120); h = await L.sent(saveOf()); gone = await L.away();
    await L.no(h); t = toastNow(); await L.back(); await openS(); s = sbox() ? sbox().textContent : 'no box';
    rec('HO-shared', gone && h.body.base_text === base && s === base + ' Then sign.' && /NOT SAVED: busy Your text is kept: open the row.s note to save again\./.test(t), 'sent ' + JSON.stringify(h.body) + ', said ' + JSON.stringify(t.slice(-200)) + '; the box ' + JSON.stringify(s));
    if (!sbox()) return;
    // ...and while the box waits, off the page, for the row's next card
    h = await L.sent(saveOf()); JR.get('_leaveGroupModeForPivot')(); n = window.Penumbra.cards.heldNotes().length; await L.no(h); t = toastNow(); window.Penumbra.cards.sync(); await sleep(300);
    $('#resultsTable').show(); JR.applyPagination(); await until(function () { return !!cardOfRow(row); }, 4000); await sleep(600); s = sbox() ? sbox().textContent : 'no box';
    rec('HO-shared-held', n === 1 && t.replace(/'/g, '\u2019').indexOf('NOT SAVED: ' + HELDSAY) >= 0 && s === base + ' Then sign.', n + ' box waits, said ' + JSON.stringify(t.slice(-200)) + '; the box ' + JSON.stringify(s));
    if (!sbox()) return;
    h = await L.sent(saveOf());
    rec('HO-shared-next', h.body.action === 'edit' && h.body.base_text === base && h.body.note_text === base + ' Then sign.', JSON.stringify(h.body));
    noErrs('HO15');
  };
  // ---- answers that reach a box while it waits off the page (2026-12-24, patch_live_fr2.py) ----
  // the box is held; what comes meanwhile; the rows are drawn again (skip: without this row, which is there again after it)
  async function heldWhile(row, go, skip) {
    var rows = JR.master(), n;
    JR.get('_leaveGroupModeForPivot')(); n = window.Penumbra.cards.heldNotes().length; await go();
    if (skip) { JR.put('masterRowData', rows.filter(function (m, i) { return i !== row; })); JR.rebuildTableFromMasterData(); }
    window.Penumbra.cards.sync(); await sleep(300); $('#resultsTable').show(); JR.applyPagination(); await until(function () { return !!document.querySelector('.pnb-card'); }, 4000); await sleep(600);
    if (skip) { JR.put('masterRowData', rows); JR.rebuildTableFromMasterData(); JR.applyPagination(); await sleep(600); }
    await until(function () { return !!cardOfRow(row); }, 4000); await sleep(300); return n;
  }
  // a post that lands: the box is empty; words typed since stay
  S.textcardsgrpstackheldland = async function () {
    var row = await heldNote('My long note'), L = late(), h = await L.sent(postOf(row)), n = await heldWhile(row, function () { return L.ok(h); }), s = noteIn(row) ? noteIn(row).textContent : '';
    rec('HO-held-land', n === 1 && s === '' && !/NOT SAVED/.test(toastNow()), n + ' box waits; the box now ' + JSON.stringify(s));
    noErrs('HO17');
  };
  S.textcardsgrpstackheldsince = async function () {
    var row = await heldNote('My long note'), L = late(), h = await L.sent(postOf(row)), n, s;
    noteIn(row).focus(); await realKey('End', 'End', 35, ''); await realText(' and more'); await sleep(120);
    n = await heldWhile(row, function () { return L.ok(h); }); s = await textOf(row);
    rec('HO-held-since', n === 1 && /: ?My long note and more$/.test(s) && h.body.note_text === 'My long note', n + ' box waits; ' + s);
    noErrs('HO18');
  };
  // an edit that is saved, words typed since: the box still edits that note
  S.textcardsgrpstackheldedit = async function () {
    penumbra_vars.currentUserKey = 'lee';
    await bandsUp(); await view(1200, 640); await goCards(CFG); await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300);
    var L = late(), row = 2, h, n, s, c = cardOfRow(row), e = c && c.querySelector('.journal-rownote-item[data-note-id="902"] .journal-rownote-edit-btn');
    if (!e) { rec('HO-held-edit', false, 'no Edit on the note'); return; }
    clickEl(e); await sleep(300); noteIn(row).focus(); await realKey('End', 'End', 35, ''); await realText(' Then call.'); await sleep(120); h = await L.sent(postOf(row)); await realText(' Or write.'); await sleep(120);
    n = await heldWhile(row, function () { return L.ok(h); }); s = await textOf(row); c = cardOfRow(row).querySelector('.journal-rownote-reply-banner');
    rec('HO-held-edit', n === 1 && h.body.action === 'edit' && /Follow up next week\. Then call\. Or write\.$/.test(s) && !!c && /^Editing your note/.test(c.textContent) && postOf(row).textContent === 'Save', n + ' box waits, sent ' + JSON.stringify(h.body.note_text) + '; ' + s + ', ' + (c ? JSON.stringify(c.textContent) : 'no line over the box'));
    noErrs('HO19');
  };
  // Private words sent, Reply on a note everyone reads, the post fails while the box waits: the line is under the box when it is back
  S.textcardsgrpstackheldreply = async function () {
    window.Penumbra.journalPrivate.setReady(true); penumbra_vars.currentUserKey = 'lee';
    await bandsUp(); await view(1200, 640); await goCards(CFG); await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300);
    var L = late(), row = await writeOn(null, 0, 'My secret', 2), i = noteIn(row), p, b, h, n, l;
    if (!i) { rec('HO-held-private', false, 'no box'); return; }
    p = i.closest('.journal-rownote-inline'); b = p.querySelector('.journal-rownote-private'); b.checked = true; b.dispatchEvent(new Event('change', { bubbles: true })); window.Penumbra.journalPrivate.setPref(false);
    h = await L.sent(postOf(row)); clickEl(p.querySelector('.journal-rownote-item[data-note-id="902"] .journal-rownote-reply-btn')); await sleep(120);
    n = await heldWhile(row, function () { return L.no(h); }); l = cardOfRow(row).querySelector('.journal-rownote-privline');
    rec('HO-held-private', n === 1 && h.body['private'] === 1 && !!l && !l.hidden && /^What you wrote was going to be private\. Everyone who can open the report will see it as a reply here/.test(l.textContent), n + ' box waits, sent private ' + h.body['private'] + ', the line ' + JSON.stringify(l ? (l.hidden ? 'hidden' : l.textContent) : 'none') + '; ' + await textOf(row));
    noErrs('HO20');
  };
  // a reply in a private thread that is made visible to everyone, and read again, while the box waits: said under it as soon as it is back
  S.textcardsgrpstackheldflip = async function () {
    window.Penumbra.journalPrivate.setReady(true); penumbra_vars.currentUserKey = 'lee';
    var K = null; Object.keys(window.__J.notes).forEach(function (k) { window.__J.notes[k].forEach(function (x) { if (String(x.ID) === '902') { K = k; x.IS_PRIVATE = '1'; } }); });
    window.Penumbra.loadJournalRowNotes(); await sleep(60); await until(function () { return !window.__jPending; }, 4000); await sleep(200); window.Penumbra.journalPrivate.setReady(true); await bandsUp();   // (the harness's own answers say it is not)
    await view(1200, 640); await goCards(CFG); await openBand('Call the PI'); await openBand('[Blank]'); await until(function () { return !!cardOfRow(2); }, 4000); await sleep(300);
    var row = 2, c = cardOfRow(row), n, a, l;
    clickEl(c.querySelector('.journal-rownote-item[data-note-id="902"] .journal-rownote-reply-btn')); await sleep(300); noteIn(row).focus(); await realText('Between us'); await sleep(120); l = c.querySelector('.journal-rownote-privline'); a = l && !l.hidden ? l.textContent : '';
    noteIn(row).blur(); await sleep(1300);   // (the box looks at its mentions, and at this line, 650 ms after the last key: that look is over)
    n = await heldWhile(row, async function () { window.__J.notes[K].forEach(function (x) { if (String(x.ID) === '902') x.IS_PRIVATE = '0'; }); window.Penumbra.loadJournalRowNotes(); await until(function () { return !window.__jPending; }, 4000); await sleep(200); window.Penumbra.journalPrivate.setReady(true); });
    l = cardOfRow(row).querySelector('.journal-rownote-privline'); l = l && !l.hidden ? l.textContent : '';
    rec('HO-held-flip', n === 1 && /^Replying in a private thread/.test(a) && l === 'This thread is visible to everyone now: everyone who can open the report will see your reply.', n + ' box waits, before ' + JSON.stringify(a) + ', back ' + JSON.stringify(l) + '; ' + await textOf(row));
    noErrs('HO21');
  };
  // somebody else saved the Shared note first: said in a toast, for nobody sees the box. Its row not drawn, the next Save is asked again as that one was (it wrote
  // over their note); its row drawn, the words are over the box, with their text, and Save again replaces it
  function sharedOf(row) {
    var f = { box: function () { var c = cardOfRow(row); return c ? c.querySelector('.pnb-sharednote-input') : null; }, save: function () { return cardOfRow(row).querySelector('.pnb-sharednote-save'); },
      open: async function () { var b = cardOfRow(row) && cardOfRow(row).querySelector('.pnb-sharednote-editbtn'); if (!f.box() && b) { clickEl(b); await sleep(400); } return f.box(); } };
    return f;
  }
  async function conflict(tag, skip, end) {
    window._penumbraJournalNotesMode = 'shared';
    await quietReload(function () { return true; }); await bandsUp(); await view(1200, 900); await goCards($.extend(true, {}, CFG, { size: 'large' })); await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300);
    var L = late(), row = 2, base = 'Follow up next week.', f = sharedOf(row), h, n, t, s, w, theirs = null;
    if (!await f.open()) { rec(tag, false, 'no box'); return; }
    f.box().focus(); await realKey('End', 'End', 35, ''); await realText(' Then sign.'); await sleep(120); h = await L.sent(f.save());
    n = await heldWhile(row, async function () {
      Object.keys(window.__J.notes).forEach(function (k) { window.__J.notes[k].forEach(function (x) { if (String(x.ID) === '902') { x.NOTE_TEXT = 'Ann was here.'; x.CREATED_BY = 'ann'; x.AUTHOR_NAME = 'Ann Bee'; x.UPDATED_AT = '2026-10-05 10:00:00'; theirs = x; } }); });
      h.d.reject({ status: 409, responseJSON: { status: 'error', conflict: true, message: 'This note was changed meanwhile.', current: $.extend({}, theirs) }, responseText: '{}' }, 'error'); await sleep(400); t = toastNow();
    }, skip);
    if (skip) await f.open();
    s = f.box() ? f.box().textContent : 'no box'; w = cardOfRow(row).querySelector('.pnb-sharednote-status'); w = w ? w.textContent : '';
    if (!f.box()) { rec(tag, false, 'no box after it; said ' + JSON.stringify(t)); return; }
    h = await L.sent(f.save()); end(n, t, s, w, h.body, base);
  }
  S.textcardsgrpstackheldtheirs = async function () {
    await conflict('HO-theirs', true, function (n, t, s, w, b, base) {
      rec('HO-theirs', n === 1 && /NOT SAVED: Changed by Ann Bee .*\. What you wrote is kept in the row.s notes\./.test(t) && s === base + ' Then sign.', n + ' box waits, said ' + JSON.stringify(t.slice(-200)) + '; the box ' + JSON.stringify(s));
      rec('HO-theirs-next', b.action === 'edit' && b.base_text === base && b.note_text === base + ' Then sign.', 'the next Save: ' + JSON.stringify(b));
    });
    noErrs('HO22');
  };
  S.textcardsgrpstackheldtheirshere = async function () {
    await conflict('HO-theirs-here', false, function (n, t, s, w, b, base) {
      rec('HO-theirs-here', n === 1 && s === base + ' Then sign.' && /^Changed by Ann Bee .*: theirs is shown above\. Save again to replace it with yours, or Cancel to keep theirs\.$/.test(w) && b.base_text === 'Ann was here.', 'over the box ' + JSON.stringify(w) + '; the box ' + JSON.stringify(s) + '; the next Save: ' + JSON.stringify(b));
    });
    noErrs('HO23');
  };
  // ---- (notebtns) the buttons under a narrow card's note box: whole words, inside the card, in any font -----------------------------
  function brokenWords(el) {   // the words of el that stand on more than one line
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n, out = [], r = document.createRange(), m, rx, tops;
    while ((n = w.nextNode())) for (rx = /\S+/g; (m = rx.exec(n.nodeValue));) {
      r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); tops = {};
      Array.prototype.forEach.call(r.getClientRects(), function (q) { if (q.width > 0) tops[Math.round(q.top)] = 1; });
      if (Object.keys(tops).length > 1) out.push(m[0]);
    }
    return out;
  }
  function btnLook(panel, box) {
    var P = panel.getBoundingClientRect(), I = panel.querySelector(box).getBoundingClientRect(), o = { w: Math.round(P.width), broken: [], out: [], at: {} };
    panel.querySelectorAll('.journal-attach-btn, .journal-rownote-inlinecancel, .journal-rownote-post').forEach(function (b) {
      var r = b.getBoundingClientRect(), t = b.textContent.trim(); if (!r.width) return;
      o.broken = o.broken.concat(brokenWords(b)); if (r.left < P.left - 0.5 || r.right > P.right + 0.5) o.out.push(t);
      o.at[t] = { l: Math.round(r.left - P.left), r: Math.round(r.right - P.left), y: Math.round((r.top + r.bottom) / 2 - I.bottom), h: Math.round(r.height) };
    });
    o.wide = I.width >= P.width - 4; return o;
  }
  function narrow(px, mono) {
    var s = document.getElementById('narrowCards') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'narrowCards' }));
    s.textContent = '#pnbCardsHost .pnb-cards-grid { grid-template-columns: repeat(auto-fill, ' + px + 'px) !important; }' + (mono ? ' #pnbCardsHost *, #pnbCardsHost button { font-family: Consolas, "Courier New", monospace !important; }' : '');
  }
  S.textcardsbtns = async function () {
    var bad = [], one = [], two = [], lone = [], c, p, k, L, last;
    for (k of [['standard', 236, 1], ['standard', 220, 1], ['standard', 220, 0], ['standard', 170, 1]]) {
      narrow(k[1], k[2]); await view(1200, 900); await goCards(CFG, k[0]);
      c = Array.prototype.filter.call(document.querySelectorAll('#pnbCardsHost .pnb-card'), function (x) { return x.querySelector('.journal-rownote-addbtn'); })[3]; c.scrollIntoView({ block: 'center' }); await sleep(150);
      await realClick(c.querySelector('.journal-rownote-addbtn')); await sleep(300); p = c.querySelector('.journal-rownote-inline.is-composing'); L = btnLook(p, '.journal-rownote-input'); last = k.join('/') + ' ' + JSON.stringify(L);
      if (L.broken.length || L.out.length || !L.wide || !L.at.Attach || !L.at.Cancel || !L.at.Post) bad.push(last);
      if (k[1] >= 220) one.push(L.at.Attach.y === L.at.Post.y && L.at.Cancel.y === L.at.Post.y && L.at.Attach.l <= 1 && L.at.Attach.r < L.at.Cancel.l && L.at.Cancel.r < L.at.Post.l && L.at.Post.r >= L.w - 2 ? '' : last);
      else two.push(L.at.Attach.y < L.at.Post.y && L.at.Attach.l <= 1 && L.at.Post.r >= L.w - 2 ? '' : last);   // narrower than a card is today: a second line, nothing cut
      await shot('btns_' + k.join('_'));
      clickEl(p.querySelector('.journal-rownote-inlinecancel')); await sleep(200);
    }
    rec('BW-words', !bad.length, bad.join(' | ') || last); rec('BW-oneline', !one.join(''), one.join('') || 'all on one line'); rec('BW-twolines', !two.join(''), two.join(' ') || last);
    // a reply with a file on the narrowest card: every other part has a line of its own, in the order they had
    narrow(220, 1); await goCards(CFG, 'standard'); c = document.querySelector('#pnbCardsHost .journal-rownote-reply-btn').closest('.pnb-card'); c.scrollIntoView({ block: 'center' }); await sleep(150);
    clickEl(c.querySelector('.journal-rownote-reply-btn')); await sleep(300); p = c.querySelector('.journal-rownote-inline.is-composing');
    var f = p.querySelector('.journal-attach-input'), dt = new DataTransfer(); dt.items.add(new File(['x'], 'A rather long name of a signed subcontract.pdf', { type: 'application/pdf' })); f.files = dt.files; f.dispatchEvent(new Event('change', { bubbles: true })); await sleep(300);
    var W = p.getBoundingClientRect().width, at = ['.journal-rownote-reply-banner', '.journal-rownote-input', '.journal-attach-btn', '.journal-attach-selected'].map(function (s) { var e = p.querySelector(s), r = e.getBoundingClientRect(); return { s: s.slice(9), t: Math.round(r.top), b: Math.round(r.bottom), full: r.width >= W - 4, h: r.height > 4 }; });
    rec('BW-parts', at.every(function (x, i) { return x.h && (!i || x.t >= at[i - 1].b) && (i === 2 || x.full); }) && !btnLook(p, '.journal-rownote-input').out.length, JSON.stringify(at));
    await shot('btns_reply_file');
    clickEl(p.querySelector('.journal-rownote-inlinecancel')); await sleep(200);
    // a private note: the tick above the box, who will see it under the buttons
    window.Penumbra.journalPrivate.setReady(true); c = Array.prototype.filter.call(document.querySelectorAll('#pnbCardsHost .pnb-card'), function (x) { return x.querySelector('.journal-rownote-addbtn'); })[8]; c.scrollIntoView({ block: 'center' }); await sleep(150);
    clickEl(c.querySelector('.journal-rownote-addbtn')); await sleep(300); p = c.querySelector('.journal-rownote-inline.is-composing'); var pt = p.querySelector('.journal-private-toggle input'); if (pt && !pt.checked) clickEl(pt); await sleep(200);
    at = ['.journal-private-toggle', '.journal-rownote-input', '.journal-attach-btn', '.journal-rownote-privline'].map(function (s) { var e = p.querySelector(s), r = e ? e.getBoundingClientRect() : { width: 0, height: 0, top: 0, bottom: 0 }; return { s: s.slice(9), t: Math.round(r.top), b: Math.round(r.bottom), h: r.height > 4 }; });
    rec('BW-private', at.every(function (x, i) { return x.h && (!i || x.t >= at[i - 1].b); }) && !btnLook(p, '.journal-rownote-input').broken.length, JSON.stringify(at));
    await shot('btns_private');
    clickEl(p.querySelector('.journal-rownote-inlinecancel')); await sleep(200);
    // ...and in the bigger cards and the details window, where the buttons stand beside the box: the same box, ticked or not
    narrow(1, 0); document.getElementById('narrowCards').remove(); bad = []; at = [];
    for (k of ['large', 'xl', 'details']) {
      if (k !== 'details') await goCards(CFG, k); c = Array.prototype.filter.call(document.querySelectorAll('#pnbCardsHost .pnb-card'), function (x) { return x.querySelector('.journal-rownote-addbtn'); })[1]; c.scrollIntoView({ block: 'center' }); await sleep(150);
      if (k === 'details') { window.Penumbra.cards.openDetails(c); await sleep(500); c = document.getElementById('pnbCardDetails'); }
      clickEl(c.querySelector('.journal-rownote-addbtn')); await sleep(300); p = c.querySelector('.journal-rownote-inline.is-composing'); pt = p.querySelector('.journal-private-toggle input');
      var see = function () { return ['.journal-rownote-input', '.journal-rownote-post', '.journal-rownote-privline'].map(function (s) { var r = p.querySelector(s).getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width) }; }); }, s0, s1;
      if (pt.checked) clickEl(pt); await sleep(120); s0 = see(); clickEl(pt); await sleep(120); s1 = see(); last = k + ' ' + JSON.stringify([s0, s1]); at.push(k + ' box ' + s1[0].w);
      if (!s1[2].w || s1[0].w !== s0[0].w || s1[1].w !== s0[1].w || s1[2].t < s1[0].b || s1[2].t < s1[1].b || s1[2].w < p.getBoundingClientRect().width - 4) bad.push(last);
      clickEl(p.querySelector('.journal-rownote-inlinecancel')); await sleep(200);
    }
    rec('BW-privline', !bad.length, bad.join(' | ') || at.join(', '));
    noErrs('BW');
  };
  // ---- (cardbox) a note box in a card that fitted without it: the card is shown whole, so the box's buttons never go under its end --------
  var CFG6 = { title: 'PROTOCOL NO.', pill: XS.toUpperCase(), fields: [XS.toUpperCase(), 'PROTOCOL TYPE', 'TITLE', 'APPROVAL DATE', 'STATUS', 'AMOUNT'] };
  var BOXTXT = ['First line. ', 'And then a good deal more, so that the box grows line by line as the text goes on. ', 'And on, and on, until it has pushed the three buttons well down the card, under the end of a card that is kept to its height. '];
  function boxLook(c) {   // foot: how far above the card's end the lowest button ends; over: the cards that stand over this one
    var C = c.getBoundingClientRect(), i = c.querySelector('.journal-note-input'), pill = c.querySelector(':scope > .pnb-card-more'), f = [];
    c.querySelectorAll('.journal-attach-btn, .journal-rownote-inlinecancel, .journal-rownote-post, .journal-rownote-privline, .pnb-sharednote-save, .pnb-sharednote-cancel').forEach(function (b) { var r = b.getBoundingClientRect(); if (r.height) f.push(Math.round(C.bottom - r.bottom)); });
    return { card: Math.round(C.height), box: i ? Math.round(i.getBoundingClientRect().height) : 0, foot: f.length ? Math.min.apply(null, f) : null, cut: c.classList.contains('is-clipped'), pill: pill ? pill.textContent : '',
      over: Array.prototype.filter.call(c.parentNode.children, function (x) { if (x === c || !x.classList.contains('pnb-card')) return false; var q = x.getBoundingClientRect(); return q.left < C.right - 1 && q.right > C.left + 1 && q.top < C.bottom - 1 && q.bottom > C.top + 1; }).length };
  }
  function boxOk(L) { return L.box > 0 && L.foot >= 0 && !L.cut && !L.over; }
  function boxCards(sel) { return Array.prototype.filter.call(document.querySelectorAll('#pnbCardsHost .pnb-card'), function (x) { return x.querySelector(sel) && !x.querySelector('.journal-rownote-item, .pnb-sharednote-text') && !x.classList.contains('is-clipped'); }); }
  async function boxOpen(c, sel) { c.scrollIntoView({ block: 'center' }); await sleep(150); clickEl(c.querySelector(sel)); await until(function () { return act() && act().classList.contains('journal-note-input'); }, 2000); await sleep(200); }
  async function boxType(times) { var out = [], t; for (t of BOXTXT) { await realText(new Array((times || 1) + 1).join(t)); await sleep(150); out.push(boxLook(act().closest('.pnb-card'))); } return out; }
  S.textcardsbox = async function () {
    document.body.classList.remove('disable-auto-expand'); await view(1300, 900);   // Consistent Row Height on, as a report opens
    var opens = [], grows = [], shrinks = [], closes = [], last = '', k, n = 1, c, L, h0;
    for (k of [['standard', 236, 1, 1, 1], ['standard', 236, 0, 1], ['large', 0, 0, 2], ['xl', 0, 0, 4]]) {
      if (k[1]) narrow(k[1], k[2]); else if (document.getElementById('narrowCards')) document.getElementById('narrowCards').remove();
      await goCards(k[4] ? $.extend({}, CFG6, { sub: ['TITLE', 'STATUS'] }) : CFG6, k[0]); window.dispatchEvent(new Event('resize')); await sleep(250);   // (the first: fuller, so that opening the box is enough)
      c = boxCards('.journal-rownote-addbtn')[n++]; L = boxLook(c); h0 = L.card; if (L.pill) opens.push(k + ' was cut before'); await boxOpen(c, '.journal-rownote-addbtn');
      L = boxLook(c); if (!boxOk(L) || (k[4] && L.pill !== 'Show less')) opens.push(k + ' ' + JSON.stringify(L));
      L = await boxType(k[3]); if (!L.every(boxOk) || L[2].box < L[0].box + 60 || (L[2].card > 520 && L[2].pill !== 'Show less')) grows.push(k + ' ' + JSON.stringify(L)); else last += k[0] + ' ' + L[2].card + '/' + L[2].box + ' ';
      await shot('box_' + k.join('_'));
      await realKey('a', 'KeyA', 65, '', 2); await realKey('Delete', 'Delete', 46, ''); await sleep(200);
      if (act().textContent.trim()) shrinks.push('not emptied'); L = boxLook(c); if (!boxOk(L) || L.box > 100 || (L.pill && L.card < 300)) shrinks.push(k + ' ' + JSON.stringify(L));
      clickEl(c.querySelector('.journal-rownote-inlinecancel')); await sleep(200);
      L = boxLook(c); if (L.box || L.pill || L.cut || L.over || Math.abs(L.card - h0) > 1 || c.classList.contains('is-open')) closes.push(k + ' was ' + h0 + ' ' + JSON.stringify(L));
    }
    rec('CB-opens', !opens.length, opens.join(' | ')); rec('CB-grows', !grows.length, grows.join(' | ') || last); rec('CB-shrinks', !shrinks.length, shrinks.join(' | ')); rec('CB-closes', !closes.length, closes.join(' | '));
    noErrs('CB');
  };
  S.textcardsboxmore = async function () {
    document.body.classList.remove('disable-auto-expand'); await view(1300, 900); narrow(236, 1); await goCards(CFG6, 'standard'); window.dispatchEvent(new Event('resize')); await sleep(250);
    var c = boxCards('.journal-rownote-addbtn')[1], L, i, p; await boxOpen(c, '.journal-rownote-addbtn'); L = await boxType();
    // Show less is the reader's own: the card is cut, and stays so whatever measures it again; back in the box, it is whole
    c.scrollIntoView({ block: 'end' }); await sleep(150); if (!c.querySelector(':scope > .pnb-card-more')) rec('CB-less', false, 'no Show less: ' + JSON.stringify(boxLook(c)));
    else {
      await realClick(c.querySelector(':scope > .pnb-card-more')); await sleep(150); L = [boxLook(c)];
      window.dispatchEvent(new Event('resize')); await sleep(250); L.push(boxLook(c)); p = c.querySelector('.journal-rownote-status'); p.textContent = 'x'; await sleep(150); p.textContent = ''; await sleep(150); L.push(boxLook(c));
      rec('CB-less', L.every(function (x) { return x.cut && x.pill === 'Show all' && x.card <= 330 && x.box > 0; }), JSON.stringify(L));
    }
    c.scrollIntoView({ block: 'center' }); await sleep(150); c.querySelector('.journal-rownote-input').focus(); await sleep(200); L = boxLook(c); rec('CB-again', boxOk(L) && L.pill === 'Show less', JSON.stringify(L));
    // the cards drawn again under it: whole still, the text in it
    L = [boxLook(c)]; i = c.getAttribute('data-row'); window.Penumbra.cards.refresh ? window.Penumbra.cards.refresh() : window.Penumbra.cards.setReport(CFG6); await sleep(500); c = cardOfRow(i); L.push(boxLook(c));
    rec('CB-redraw', boxOk(L[1]) && /^First line/.test(c.querySelector('.journal-rownote-input').textContent), JSON.stringify(L)); clickEl(c.querySelector('.journal-rownote-inlinecancel')); await sleep(200);
    // Private ticked where the box had just fitted: the line that says who will see the note
    window.Penumbra.journalPrivate.setReady(true); narrow(236, 0); await goCards(CFG, 'standard'); c = boxCards('.journal-rownote-addbtn')[4]; await boxOpen(c, '.journal-rownote-addbtn'); p = c.querySelector('.journal-private-toggle input'); if (p.checked) clickEl(p); await sleep(150);
    i = c.querySelector('.journal-rownote-input'); var cs = getComputedStyle(c), room = parseFloat(cs.maxHeight) + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) - c.scrollHeight; i.style.minHeight = (i.offsetHeight + room - 3) + 'px'; await sleep(250); L = [boxLook(c)];
    clickEl(p); await sleep(250); L.push(boxLook(c));
    rec('CB-private', !L[0].pill && boxOk(L[0]) && boxOk(L[1]) && L[1].card > L[0].card + 8 && L[1].pill === 'Show less', JSON.stringify(L)); await shot('box_private'); narrow(236, 1); clickEl(c.querySelector('.journal-rownote-inlinecancel')); await sleep(200);
    // a reply, on a card with notes
    await goCards(CFG6, 'standard'); window.dispatchEvent(new Event('resize')); await sleep(250);
    c = document.querySelector('#pnbCardsHost .pnb-card:not(.is-clipped) .journal-rownote-reply-btn').closest('.pnb-card'); await boxOpen(c, '.journal-rownote-reply-btn'); L = [boxLook(c)].concat(await boxType()); rec('CB-reply', L.every(boxOk) && L[3].pill === 'Show less', JSON.stringify(L));
    clickEl(c.querySelector('.journal-rownote-inlinecancel')); await sleep(200);
    // Consistent Row Height off: no card is cut, but the next one stood over a box that grew
    document.body.classList.add('disable-auto-expand'); await goCards(CFG6, 'standard'); window.dispatchEvent(new Event('resize')); await sleep(250); c = boxCards('.journal-rownote-addbtn')[6]; await boxOpen(c, '.journal-rownote-addbtn'); L = [boxLook(c)].concat(await boxType());
    rec('CB-off', L.every(boxOk) && !L[3].pill && L[3].card > L[1].card + 30, JSON.stringify(L)); clickEl(c.querySelector('.journal-rownote-inlinecancel')); await sleep(200);
    noErrs('CBM');
  };
  S.textcardsboxshared = async function () {   // a Shared note, edited in place on the bigger cards: typed longer, and pulled longer by its handle
    window._penumbraJournalNotesMode = 'shared'; document.body.classList.remove('disable-auto-expand'); await view(1300, 900);
    var bad = [], pull = [], k, n = 1, c, L, i;
    for (k of ['large', 'xl']) {
      await goCards(CFG6, k); window.dispatchEvent(new Event('resize')); await sleep(250); c = boxCards('.pnb-sharednote-editbtn')[n++]; await boxOpen(c, '.pnb-sharednote-editbtn'); await realText(BOXTXT.join('') + BOXTXT.join('')); await sleep(200);
      L = await boxType(); if (!L.every(boxOk)) bad.push(k + ' ' + JSON.stringify(L)); await shot('box_shared_' + k); clickEl(c.querySelector('.pnb-sharednote-cancel')); await sleep(250);
      c = boxCards('.pnb-sharednote-editbtn')[n++]; await boxOpen(c, '.pnb-sharednote-editbtn'); i = act(); L = [boxLook(c)]; i.style.height = '215px'; await sleep(200); L.push(boxLook(c)); i.style.maxHeight = 'none'; i.style.height = '420px'; await sleep(200); L.push(boxLook(c));
      if (!L.every(boxOk) || L[2].pill !== 'Show less') pull.push(k + ' ' + JSON.stringify(L)); clickEl(c.querySelector('.pnb-sharednote-cancel')); await sleep(250);
    }
    rec('CB-shared', !bad.length, bad.join(' | ')); rec('CB-handle', !pull.length, pull.join(' | '));
    noErrs('CBS');
  };
  S.textcardsgrpboardbox = async function () {   // a lane of a Board
    document.body.classList.remove('disable-auto-expand'); await bandsUp(); await view(1300, 900); narrow(1, 1); document.getElementById('narrowCards').textContent = '#pnbCardsHost *, #pnbCardsHost button { font-family: Consolas, "Courier New", monospace !important; }';
    await goCards(CFG6, 'standard'); window.dispatchEvent(new Event('resize')); await sleep(300);
    if (laneOf('[Blank]').classList.contains('is-closed')) { clickEl(laneOf('[Blank]').querySelector('.pnb-cards-grptoggle')); await until(function () { return allCards().length > 5; }, 3000); await sleep(300); }
    var c = boxCards('.journal-rownote-addbtn')[1], L; if (!c) { rec('CB-board', false, 'no card'); return; }
    await boxOpen(c, '.journal-rownote-addbtn'); L = [boxLook(c)].concat(await boxType()); rec('CB-board', L.every(boxOk) && L[3].pill === 'Show less' && !!c.closest('.pnb-cards-lane'), JSON.stringify(L)); await shot('box_board');
    clickEl(c.querySelector('.journal-rownote-inlinecancel')); await sleep(200);
    noErrs('CBB');
  };

  // (2026-12-25, setaside) a column hidden, shown again and moved, and a grouped column's own order set, while cards show: the first card in
  // sight stays where it is (Stacked, List); where the groups change places the page does. It went to the top of the page
  function firstCard(box) { var t = 0, b = window.innerHeight; if (box) { var br = box.getBoundingClientRect(); t = Math.max(t, br.top); b = Math.min(b, br.bottom); } return allCards().filter(function (c) { var r = c.getBoundingClientRect(); return r.height > 0 && r.bottom > t + 1 && r.top < b - 1; })[0] || null; }
  async function keeps(id, box, act) {
    var at = function (x) { return x ? top_(x) - (box ? top_(box()) : 0) : null; };   // (in a List: in its box, which itself moves with what stands over it)
    var c = firstCard(box && box()), row = rowAt(c), t0 = at(c), h0 = c ? Math.round(c.getBoundingClientRect().height) : 0, p0 = sc().scrollTop, b0 = box ? box().scrollTop : 0;
    var did = await act(row); await sleep(60); var t1 = at(cardOfRow(row)); await sleep(700); var t2 = at(cardOfRow(row));
    rec(id, did && t0 !== null && t1 !== null && Math.abs(t1 - t0) <= 2 && Math.abs(t2 - t0) <= 2 && (box ? b0 > 200 : p0 > 300), 'card ' + row + ' (' + h0 + ' px) top ' + t0 + ' -> ' + t1 + ' -> ' + t2 + ', page ' + p0 + ' -> ' + sc().scrollTop + (box ? ', box ' + b0 + ' -> ' + box().scrollTop : '') + (did ? '' : ' NOT DONE'));
  }
  function colsNow() { return window.Penumbra.headerMenu.layout().cols.filter(function (c) { return c.visible; }).map(function (c) { return c.colName; }); }
  async function setCol(name, on) {   // through Column Organization, as a reader does it: its tick, then Apply
    window.Penumbra.headerMenu.openSettings();
    var it = null; await until(function () { it = Array.prototype.filter.call(document.querySelectorAll('#spColumnList .sp-col-item'), function (e) { return e.getAttribute('data-colname') === name; })[0]; return !!it; }, 4000);
    var ck = it && it.querySelector('.sp-col-check'); if (!ck) return false;
    if (ck.checked !== on) ck.click(); await sleep(120);
    var ap = document.getElementById('spApply'), h0 = window.__JR_HIDES || 0; if (!ap || ap.disabled) return false; ap.click();
    await until(function () { return (window.__JR_HIDES || 0) > h0; }, 6000); return colsNow().indexOf(name) >= 0 === on;
  }
  async function keepAll(id, box, seek) {
    var G = function (n) { return window.__JR.get ? window.__JR.get(n) : null; };
    await seek(); await keeps(id + '-hide', box, function () { return setCol('TITLE', false); });
    await seek(); await keeps(id + '-show', box, function () { return setCol('TITLE', true); });
    // from a card's own row, the heading's menu way: Hide this column and its Undo
    await seek(); await keeps(id + '-menu', box, async function (row) {
      var th = document.querySelector('#tableHeader th[data-colname="PROTOCOL TYPE"]'), L = window.Penumbra.headerMenu.layout();
      L.cols.forEach(function (c) { if (c.colName === 'PROTOCOL TYPE') c.visible = false; });
      var at = window.Penumbra.colMenu.place(); window.Penumbra.headerMenu.applyLayout(L); window.Penumbra.colMenu.keep(at); await sleep(20);
      return !!th && colsNow().indexOf('PROTOCOL TYPE') < 0;
    });
    // with a sort on and a search typed: the groups are drawn whole, and filtered again a moment later
    $('#tableSearch').val('Study or Extra or a or e'); window.__JR.runTableSearch(); await sleep(700);
    await seek(); await keeps(id + '-search', box, function () { return setCol('APPROVAL DATE', false); });
    $('#tableSearch').val(''); window.__JR.runTableSearch(); await sleep(700);
  }
  S.textcardsgrpkeep = async function () {
    await bandsUp(); await view(1200, 640); await goCards({ title: 'PROTOCOL NO.', pill: XS.toUpperCase(), fields: 'auto' }); await openBand('Call the PI'); await openBand('[Blank]'); await sleep(300);
    await keepAll('CK', null, async function () { sc().scrollTop = 900; await sleep(200); });
    // the groups drawn again in another order (a sort of theirs, with a limit on): the page stays where it was, it does not go after a card
    window.__JR.put('currentGroupLimit', { n: 4, minRows: 0, dir: 'top', other: false });
    sc().scrollTop = 700; await sleep(200); var o0 = pathsNow(), p0 = sc().scrollTop, w0 = wOf('[Blank]');
    window.Penumbra.groupMenu.sort('label', 'desc'); await sleep(900);
    rec('CK-order', pathsNow() !== o0 && !w0.isConnected && p0 === 700 && Math.abs(sc().scrollTop - p0) <= 2, 'page ' + p0 + ' -> ' + sc().scrollTop + ' ' + o0 + ' then ' + pathsNow());
    noErrs('CK');
  };
  S.textcardsgrplistkeep = async function () {
    await bandsUp(); await view(1200, 640); await goCards({ title: 'PROTOCOL NO.', pill: XS.toUpperCase(), fields: 'auto' }); var GL = window.Penumbra.groupList;
    await until(function () { return GL.state().on; }, 4000); GL.select('[Blank]'); await sleep(600);
    var box = function () { return document.querySelector('.group-wrapper.pnb-gl-sel > .group-content'); };
    await keepAll('CL', box, async function () { box().scrollTop = 420; await sleep(200); });
    noErrs('CL');
  };
  // (2026-12-25, setaside) the List layout, a branch picked, its groups' rows drawn as one table: a value saved in a row takes the row to
  // another group, and the rows above it stay where they are (they moved by one row: the box that scrolls is the branch's, not the group's)
  S.textgrpnestlisttab = async function () {
    var GL = window.Penumbra.groupList; tidy(); window.__JR.put('userColumnSummaries', { STATUS: 'count' });   // (so that the branch has a total)
    await bandsUp(); await view(1200, 640);
    clickEl(document.querySelector('.pnb-gl-item[data-path="Exempt"] .pnb-gl-name') || document.querySelector('.pnb-gl-item[data-path="Exempt"]')); await sleep(900);   // (a branch is picked by its name)
    function box() { return document.querySelector('.group-wrapper.pnb-gl-sel > .group-content'); }
    function trs() { return Array.prototype.slice.call(box().querySelectorAll('tbody tr[data-row-index]')).filter(function (r) { return r.getClientRects().length; }); }
    function trOf(i) { return trs().filter(function (r) { return +r.getAttribute('data-row-index') === i; })[0] || null; }
    function idx(r) { return r ? +r.getAttribute('data-row-index') : -1; }
    function cellOf(r) { return r.querySelector('.journal-field-cell[data-toggle-key="nextstep"]'); }
    // a row without a value in the middle of the box, and the one before it, in the same group
    function pick() { var br = box().getBoundingClientRect(), l = trs(); for (var i = 1; i < l.length; i++) { var r = l[i].getBoundingClientRect(), c = cellOf(l[i]); if (r.top > br.top + 120 && r.bottom < br.bottom - 60 && c && c.classList.contains('is-empty') && l[i - 1].parentNode === l[i].parentNode) return [l[i], l[i - 1]]; } return []; }
    function inBox(r) { if (!r) return false; var q = r.getBoundingClientRect(), br = box().getBoundingClientRect(); return q.height > 0 && q.top >= br.top - 1 && q.bottom <= Math.min(br.bottom, window.innerHeight) + 1; }
    rec('LB-branch', GL.state().selPath === 'Exempt' && GL.mergeTables(box().querySelector('table')) !== null && box().scrollHeight > box().clientHeight + 300, GL.state().selPath + ' box ' + box().scrollHeight + '/' + box().clientHeight + ' rows ' + trs().length);
    async function own(id, how, v, top) {
      box().scrollTop = top; await sleep(250);
      var two = pick(), row = idx(two[0]), prow = idx(two[1]), pt = top_(two[1]), b0 = box().scrollTop, p0 = sc().scrollTop, h = Math.round(two[0].getBoundingClientRect().height);
      await how(cellOf(two[0]), v); var ok = await movedTo(row, v);
      rec(id, ok && b0 > 100 && Math.abs(top_(trOf(prow)) - pt) <= 2 && sc().scrollTop === p0, 'row ' + row + ' (' + h + ' px) moved ' + ok + ', row ' + prow + ' top ' + pt + ' -> ' + top_(trOf(prow)) + ', box ' + b0 + ' -> ' + box().scrollTop + ', page ' + p0 + ' -> ' + sc().scrollTop);
      return { row: row, prow: prow };
    }
    await own('LB-mouse', msText, 'Call the PI', 220);
    await own('LB-mouse2', msText, 'Call the PI', 220);
    var k = await own('LB-key', kbText, 'Call the PI', 220), f = act().closest ? act().closest('tr[data-row-index]') : null;
    rec('LB-key-focus', !!f && f.parentNode === trOf(k.prow).parentNode && inBox(f), 'focus ' + desc(act()) + ' row ' + idx(f) + ' top ' + top_(f) + ' box ' + top_(box()));
    // someone else's value, in the branch: nothing moves
    box().scrollTop = 220; await sleep(250);
    var two = pick(), far = idx(two[0]), prow = idx(two[1]), pt = top_(two[1]);
    await other(far, 'Call the PI');
    rec('LB-quiet', grpName(far) === 'Call the PI' && Math.abs(top_(trOf(prow)) - pt) <= 2, 'row ' + prow + ' top ' + pt + ' -> ' + top_(trOf(prow)) + ', box ' + box().scrollTop);
    // a group no value had before, first in the branch, out of sight above: the row is shown there, under the branch's heading, and the page stays
    box().scrollTop = 260; await sleep(250); two = pick(); var nrow = idx(two[0]), p0 = sc().scrollTop;
    await msText(cellOf(two[0]), 'Aardvark first'); var ok = await movedTo(nrow, 'Aardvark first'), hd = box().querySelector('.pnb-gl-mfirst > .group-content > table > thead');
    rec('LB-new', ok && inBox(trOf(nrow)) && top_(trOf(nrow)) >= Math.round(hd.getBoundingClientRect().bottom) - 1 && sc().scrollTop === p0 && GL.state().selPath === 'Exempt', 'moved ' + ok + ' row ' + nrow + ' top ' + top_(trOf(nrow)) + ' heading to ' + Math.round(hd.getBoundingClientRect().bottom) + ' box ' + top_(box()) + '..' + Math.round(box().getBoundingClientRect().bottom) + ' scroll ' + box().scrollTop + ', page ' + p0 + ' -> ' + sc().scrollTop);
    // ...one with a row above it: the box goes up to the row and not further, and the heading, which stays in sight, is not over it
    box().scrollTop = 260; await sleep(250); two = pick(); nrow = idx(two[0]); p0 = sc().scrollTop;
    await msText(cellOf(two[0]), 'Aardvark second'); ok = await movedTo(nrow, 'Aardvark second'); hd = box().querySelector('.pnb-gl-mfirst > .group-content > table > thead'); var ht = Math.round(hd.getBoundingClientRect().bottom);
    rec('LB-new-mid', ok && inBox(trOf(nrow)) && Math.abs(top_(trOf(nrow)) - ht) <= 2 && box().scrollTop > 20 && sc().scrollTop === p0, 'moved ' + ok + ' row ' + nrow + ' top ' + top_(trOf(nrow)) + ' heading to ' + ht + ' box ' + top_(box()) + ' scroll ' + box().scrollTop + ', page ' + p0 + ' -> ' + sc().scrollTop);
    // ...and one that is last in it, out of sight below: over the branch's total (2026-12-27, underhead: and over the status bar, under
    // which this box reaches in a low window; the page gives way by what that takes, 8 px of room with it, and no further)
    box().scrollTop = 0; await sleep(250); two = [trs()[0]]; nrow = idx(two[0]); p0 = sc().scrollTop;
    await msText(cellOf(two[0]), 'Zebra last'); ok = await movedTo(nrow, 'Zebra last'); var tot = box().querySelector('.pnb-gl-ptotal'), tt = tot && tot.getClientRects().length ? Math.round(tot.getBoundingClientRect().top) : null;
    var st = document.getElementById('pnbStatusBar').getBoundingClientRect().top, rb = trOf(nrow) ? trOf(nrow).getBoundingClientRect().bottom : 9999;
    rec('LB-new-last', ok && inBox(trOf(nrow)) && tt !== null && Math.abs(Math.round(rb) - tt) <= 2 && rb <= st + 1 && (sc().scrollTop === p0 || Math.abs(rb + 8 - st) <= 1.5), 'moved ' + ok + ' row ' + nrow + ' top ' + top_(trOf(nrow)) + ' total at ' + tt + ' status bar at ' + Math.round(st) + ' box ' + top_(box()) + '..' + Math.round(box().getBoundingClientRect().bottom) + ' scroll ' + box().scrollTop + ', page ' + p0 + ' -> ' + sc().scrollTop);
    noErrs('LB');
  };
  // (2026-12-25, setaside) an ordinary column as a card's pill, in the details window (and the printed cards, which share its look): a long
  // value leaves the title its room, as a journal column's does, and a long title leaves a short pill whole on its line
  S.textcardscolpill = async function () {
    var C = window.Penumbra.cards;
    async function look(cfg, row) {
      await goCards(cfg); await sleep(200); C.openDetails(cardOfRow(row)); await sleep(500);
      var top = detEl().querySelector('.pnb-cdet-card .pnb-card-top'), t = top.querySelector('.pnb-card-title'), p = top.querySelector('.pnb-card-pill');
      var rg = document.createRange(); rg.selectNodeContents(p); var pr = p.getBoundingClientRect(), tr = t.getBoundingClientRect(), full = top.getBoundingClientRect(), ink = rg.getBoundingClientRect();
      var lh = function (e) { var cs = getComputedStyle(e); return parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3; };
      var o = { w: Math.round(full.width), tw: Math.round(tr.width), tl: Math.round(tr.height / lh(t)), pw: Math.round(pr.width), pl: Math.round((pr.height - 4) / lh(p)), cut: ink.right > pr.right + 1 || ink.left < pr.left - 1, over: pr.right > full.right + 1 || tr.right > pr.left + 1, txt: p.textContent.length };
      await shot('colpill_' + row + '_' + cfg.pill.slice(0, 3)); C.closeDetails(); await sleep(250); return o;
    }
    await view(1200, 640);
    var a = await look({ title: 'PROTOCOL NO.', pill: 'TITLE', fields: ['PROTOCOL TYPE'] }, 2);
    rec('CP-long', a.tl === 1 && a.tw >= a.w * 0.35 && a.pw <= a.w * 0.64 && a.pl > 1 && !a.cut && !a.over, JSON.stringify(a));
    var b = await look({ title: 'PROTOCOL NO.', pill: 'TITLE', fields: ['PROTOCOL TYPE'] }, 3);
    rec('CP-unbroken', b.tl === 1 && b.tw >= b.w * 0.35 && b.pw <= b.w * 0.64 && b.pl > 1 && !b.cut && !b.over, JSON.stringify(b));
    var c = await look({ title: 'TITLE', pill: 'STATUS', fields: ['PROTOCOL TYPE'] }, 2);
    rec('CP-short', c.pl === 1 && !c.cut && !c.over && c.tl > 1, JSON.stringify(c));
    var d = await look({ title: 'PROTOCOL NO.', pill: 'STATUS', fields: ['PROTOCOL TYPE'] }, 2);
    rec('CP-both-short', d.pl === 1 && d.tl === 1 && !d.cut && !d.over && d.pw < 120, JSON.stringify(d));
    noErrs('CP');
  };
